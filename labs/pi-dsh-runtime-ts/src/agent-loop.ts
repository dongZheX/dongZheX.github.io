/**
 * Pi-Agent Event-Driven Core Runtime mounted as a swappable DeepSeek Harness (Cordis) Plugin.
 *
 * Bridges BOTH worlds cleanly:
 *   - From Pi-Agent (`pi-agent-core` / `AgentSession`):
 *       1. Minimalist event-driven loop emitting typed `RuntimeEvent`s.
 *       2. Explicit `steer(text)` vs `followUp(text)` concurrency semantics:
 *          - `steer()`: injected immediately at the next safe tool-call boundary AND re-checked
 *            after HITL approval resolves (prevents post-steer unauthorized writes!).
 *          - `followUp()`: deferred strictly until the current turn converges (`end_turn`).
 *       3. Deterministic ordered append after parallel read-only tool calls (protects KV Cache!).
 *   - From DeepSeek Harness (`dsh` / Cordis):
 *       1. ToolRegistry, PiAiGateway, SessionTree, and AgentRuntime are all Cordis Services.
 *       2. Uses real Cordis `ctx.effect(setup)` returning a disposer for automatic HMR cleanup.
 *       3. Every step emits into an Append-Only Trajectory stream for deterministic replay.
 */

import type { CordisContext, CordisPlugin, Disposer } from "./cordis.ts";
import type { ChatMessage, PiAiGateway, TokenUsage, ToolCallRequest, ToolSchema } from "./pi-ai.ts";
import type { JsonlSessionTree } from "./session-tree.ts";
import { DynamicTaskBoard } from "./task-board.ts";

export interface ToolExecutionContext {
  signal: AbortSignal;
  session: JsonlSessionTree;
  taskBoard: DynamicTaskBoard;
  runIsolatedSubAgent: (opts: {
    purpose: string;
    rawPayload: string;
    summarize: (raw: string) => string;
  }) => Promise<{ summary: string; rawCharsIsolated: number; summaryChars: number }>;
}

export interface RegisteredTool {
  schema: ToolSchema;
  execute: (args: Record<string, unknown>, ctx: ToolExecutionContext) => Promise<string>;
}

export class ToolRegistry {
  private readonly tools = new Map<string, RegisteredTool>();

  register(tool: RegisteredTool): Disposer {
    this.tools.set(tool.schema.name, tool);
    return () => {
      if (this.tools.get(tool.schema.name) === tool) {
        this.tools.delete(tool.schema.name);
      }
    };
  }

  get(name: string): RegisteredTool | undefined {
    return this.tools.get(name);
  }

  listSchemas(): ToolSchema[] {
    return Array.from(this.tools.values()).map((t) => t.schema);
  }
}

export type ApprovalHandler = (req: {
  toolName: string;
  args: Record<string, unknown>;
  reason: string;
}) => Promise<boolean>;

export type RuntimeEvent =
  | { type: "turn_start"; turnId: number; trigger: "prompt" | "follow_up"; text: string }
  | { type: "thinking"; text: string }
  | { type: "assistant_text"; text: string }
  | { type: "tool_start"; call: ToolCallRequest; parallelGroupSize: number }
  | { type: "tool_end"; call: ToolCallRequest; output: string; durationMs: number }
  | { type: "tool_skipped_by_steer"; call: ToolCallRequest; steerText: string }
  | { type: "hitl_decision"; toolName: string; approved: boolean; args: Record<string, unknown> }
  | { type: "steer_injected"; text: string; nodeId: string }
  | { type: "follow_up_queued"; text: string }
  | { type: "subagent_isolated"; purpose: string; rawChars: number; summaryChars: number }
  | { type: "usage"; usage: TokenUsage }
  | { type: "turn_end"; turnId: number; finalAnswer: string; leafId: string | null };

export interface TrajectoryRecord {
  seq: number;
  timestamp: string;
  event: RuntimeEvent;
}

export class AgentRuntime {
  private readonly ctx: CordisContext;
  private readonly model: string;
  private readonly maxStepsPerTurn: number;
  readonly taskBoard = new DynamicTaskBoard();
  private readonly steerQueue: string[] = [];
  private readonly followUpQueue: string[] = [];
  private readonly trajectory: TrajectoryRecord[] = [];
  private readonly subscribers = new Set<(event: RuntimeEvent) => void>();
  private approvalHandler: ApprovalHandler = async () => true;

  private running = false;
  private turnSeq = 0;
  private abortController: AbortController | null = null;

  constructor(ctx: CordisContext, opts: { model?: string; maxStepsPerTurn?: number } = {}) {
    this.ctx = ctx;
    this.model = opts.model ?? "deepseek-chat";
    this.maxStepsPerTurn = opts.maxStepsPerTurn ?? 12;
  }

  setApprovalHandler(handler: ApprovalHandler): void {
    this.approvalHandler = handler;
  }

  subscribe(listener: (event: RuntimeEvent) => void): Disposer {
    this.subscribers.add(listener);
    return () => this.subscribers.delete(listener);
  }

  isRunning(): boolean {
    return this.running;
  }

  getTrajectory(): readonly TrajectoryRecord[] {
    return this.trajectory;
  }

  private emitEvent(event: RuntimeEvent): void {
    const rec: TrajectoryRecord = {
      seq: this.trajectory.length + 1,
      timestamp: new Date().toISOString(),
      event,
    };
    this.trajectory.push(rec);
    this.ctx.emit("runtime/event", event);
    for (const sub of this.subscribers) {
      sub(event);
    }
  }

  steer(text: string): void {
    this.steerQueue.push(text);
    this.taskBoard.cancelPending(`已因用户 steer 转向取消：${text}`);
  }

  followUp(text: string): void {
    this.followUpQueue.push(text);
    this.emitEvent({ type: "follow_up_queued", text });
  }

  abort(): void {
    this.abortController?.abort(new Error("Aborted by caller"));
  }

  async prompt(userText: string): Promise<{ answers: string[]; leafId: string | null }> {
    if (this.running) {
      throw new Error("AgentRuntime is already running a turn. Use steer() to interrupt or followUp() to queue.");
    }

    const session = this.ctx.service<JsonlSessionTree>("session");
    const answers: string[] = [];

    this.running = true;
    this.abortController = new AbortController();

    try {
      let nextInput: { text: string; trigger: "prompt" | "follow_up" } | undefined = {
        text: userText,
        trigger: "prompt",
      };

      while (nextInput) {
        const answer = await this.executeSingleTurn(nextInput.text, nextInput.trigger);
        answers.push(answer);

        const queued = this.followUpQueue.shift();
        if (queued) {
          nextInput = { text: queued, trigger: "follow_up" };
        } else {
          nextInput = undefined;
        }
      }

      return { answers, leafId: session.getLeafId() };
    } finally {
      this.running = false;
      this.abortController = null;
    }
  }

  private async executeSingleTurn(userText: string, trigger: "prompt" | "follow_up"): Promise<string> {
    const gateway = this.ctx.service<PiAiGateway>("llm");
    const tools = this.ctx.service<ToolRegistry>("tools");
    const session = this.ctx.service<JsonlSessionTree>("session");

    const turnId = ++this.turnSeq;
    this.emitEvent({ type: "turn_start", turnId, trigger, text: userText });

    session.append({
      type: trigger === "follow_up" ? "follow_up" : "message",
      message: { role: "user", content: userText, meta: { trigger } },
    });

    let finalAnswer = "";
    let converged = false;

    for (let step = 0; step < this.maxStepsPerTurn; step++) {
      this.abortController?.signal.throwIfAborted();

      const messages: ChatMessage[] = session.compileActiveMessages();
      const schemas = tools.listSchemas();

      let assistantText = "";
      const toolCalls: ToolCallRequest[] = [];
      let stopReason: "end_turn" | "tool_use" | "aborted" = "end_turn";

      for await (const ev of gateway.stream({
        model: this.model,
        messages,
        tools: schemas,
        signal: this.abortController?.signal,
      })) {
        if (ev.type === "thinking_delta") {
          this.emitEvent({ type: "thinking", text: ev.text });
        } else if (ev.type === "text_delta") {
          assistantText += ev.text;
          this.emitEvent({ type: "assistant_text", text: ev.text });
        } else if (ev.type === "tool_call") {
          toolCalls.push(ev.call);
        } else if (ev.type === "done") {
          stopReason = ev.stopReason;
          this.emitEvent({ type: "usage", usage: ev.usage });
        }
      }

      session.append({
        type: "message",
        message: {
          role: "assistant",
          content: assistantText,
          toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
        },
      });

      if (stopReason !== "tool_use" || toolCalls.length === 0) {
        finalAnswer = assistantText;
        if (this.steerQueue.length > 0) {
          this.flushSteerIntoSession(session);
          continue;
        }
        converged = true;
        break;
      }

      const allReadOnly = toolCalls.every((c) => !tools.get(c.name)?.schema.mutating);

      if (allReadOnly && toolCalls.length > 1 && this.steerQueue.length === 0) {
        // Execute read-only tools concurrently, then append results in DETERMINISTIC
        // declaration order to preserve replay determinism and KV Prefix Cache stability!
        const results = await Promise.all(
          toolCalls.map((call) => this.executeToolOnly(call, tools, session, toolCalls.length)),
        );
        for (const r of results) {
          this.recordToolOutcome(r.call, r.output, r.durationMs, session);
        }
        if (this.steerQueue.length > 0) {
          this.flushSteerIntoSession(session);
        }
      } else {
        for (const call of toolCalls) {
          if (this.steerQueue.length > 0) {
            const steerPreview = this.steerQueue[0]!;
            this.emitEvent({ type: "tool_skipped_by_steer", call, steerText: steerPreview });
            session.append({
              type: "message",
              message: {
                role: "tool",
                toolCallId: call.id,
                toolName: call.name,
                content: `[SKIPPED_BY_STEER] 因用户中途发起转向指令，已跳过该待执行工具调用。`,
              },
            });
            continue;
          }

          const res = await this.executeToolOnly(call, tools, session, 1);
          this.recordToolOutcome(res.call, res.output, res.durationMs, session);
        }

        if (this.steerQueue.length > 0) {
          this.flushSteerIntoSession(session);
        }
      }
    }

    // Graceful boundary if maxStepsPerTurn was reached without natural convergence
    if (!converged) {
      finalAnswer = `[MAX_STEPS_REACHED] 已达到单轮最大步数上限 (${this.maxStepsPerTurn})，安全中止并保留当前会话树状态。`;
      session.append({
        type: "message",
        message: { role: "assistant", content: finalAnswer, meta: { maxStepsReached: true } },
      });
    }

    this.emitEvent({ type: "turn_end", turnId, finalAnswer, leafId: session.getLeafId() });
    return finalAnswer;
  }

  private flushSteerIntoSession(session: JsonlSessionTree): void {
    while (this.steerQueue.length > 0) {
      const steerText = this.steerQueue.shift()!;
      const node = session.append({
        type: "steer",
        message: {
          role: "user",
          content: `[STEER 中途转向] ${steerText}`,
          meta: { steer: true },
        },
      });
      this.emitEvent({ type: "steer_injected", text: steerText, nodeId: node.id });
    }
  }

  private async executeToolOnly(
    call: ToolCallRequest,
    tools: ToolRegistry,
    session: JsonlSessionTree,
    parallelGroupSize: number,
  ): Promise<{ call: ToolCallRequest; output: string; durationMs: number }> {
    const start = Date.now();
    this.emitEvent({ type: "tool_start", call, parallelGroupSize });

    const tool = tools.get(call.name);
    let output: string;

    if (!tool) {
      output = `Error: Tool "${call.name}" is not registered.`;
    } else if (tool.schema.requiresApproval) {
      const approved = await this.approvalHandler({
        toolName: call.name,
        args: call.arguments,
        reason: tool.schema.description,
      });
      this.emitEvent({ type: "hitl_decision", toolName: call.name, approved, args: call.arguments });

      // CRITICAL SECURITY RACE GUARD:
      // While suspended waiting on human approval, user may have aborted or sent `steer()`!
      // Re-verify BOTH abort signal and steerQueue BEFORE executing any mutating write!
      this.abortController?.signal.throwIfAborted();
      if (this.steerQueue.length > 0) {
        const steerPreview = this.steerQueue[0]!;
        this.emitEvent({ type: "tool_skipped_by_steer", call, steerText: steerPreview });
        output = `[SKIPPED_BY_STEER] 审批等待期间收到用户中途转向指令，已安全取消敏感操作 ${call.name}，未发生资金/状态变更。`;
      } else if (!approved) {
        output = `[HITL_DENIED] 人工审批拒绝执行敏感操作 ${call.name}，请勿重试该写操作并告知用户。`;
      } else {
        output = await this.invokeToolSafely(tool, call, session);
      }
    } else {
      output = await this.invokeToolSafely(tool, call, session);
    }

    return { call, output, durationMs: Date.now() - start };
  }

  private recordToolOutcome(
    call: ToolCallRequest,
    output: string,
    durationMs: number,
    session: JsonlSessionTree,
  ): void {
    session.append({
      type: "message",
      message: {
        role: "tool",
        toolCallId: call.id,
        toolName: call.name,
        content: output,
      },
    });
    this.emitEvent({ type: "tool_end", call, output, durationMs });
  }

  private async invokeToolSafely(
    tool: RegisteredTool,
    call: ToolCallRequest,
    session: JsonlSessionTree,
  ): Promise<string> {
    try {
      return await tool.execute(call.arguments, {
        signal: this.abortController?.signal ?? new AbortController().signal,
        session,
        taskBoard: this.taskBoard,
        runIsolatedSubAgent: async ({ purpose, rawPayload, summarize }) => {
          // Ephemeral Sub-Agent isolation: rawPayload NEVER enters the parent session JSONL!
          const summary = summarize(rawPayload);
          this.emitEvent({
            type: "subagent_isolated",
            purpose,
            rawChars: rawPayload.length,
            summaryChars: summary.length,
          });
          // Store lightweight metadata audit entry (avoid duplicating full summary body twice!)
          session.append({
            type: "subagent_summary",
            data: { purpose, rawCharsIsolated: rawPayload.length, summaryChars: summary.length },
          });
          return {
            summary,
            rawCharsIsolated: rawPayload.length,
            summaryChars: summary.length,
          };
        },
      });
    } catch (err) {
      return `Error executing ${call.name}: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
}

/**
 * Cordis Plugin packaging for `AgentRuntime` using real Cordis `ctx.effect(setup)` semantics.
 */
export const agentRuntimePlugin: CordisPlugin<{ model?: string; maxStepsPerTurn?: number }> = {
  name: "dsh-pi-agent-runtime",
  inject: ["llm", "tools", "session"],
  apply(ctx, config) {
    const runtime = new AgentRuntime(ctx, config);
    ctx.provide("runtime", runtime);
    ctx.effect(() => () => {
      runtime.abort();
    });
  },
};
