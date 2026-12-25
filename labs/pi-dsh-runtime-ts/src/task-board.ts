/**
 * Industrial Business Task Decomposition & Sub-Agent Boundary Engine.
 *
 * Directly addresses a classic senior interview weakness:
 *   "Textbook Plan-and-Execute splits everything upfront into rigid steps or spawns a Sub-Agent
 *    per step — breaking KV Prefix Cache, losing shared context, and collapsing when users
 *    change requirements mid-session."
 *
 * Industrial rules encoded here:
 *   1. Default to ONE single coherent Agent loop + Dynamic Todo Board (mutable on steer/tool results).
 *   2. Spawn a Sub-Agent ONLY when at least one of the 4 hard architectural boundaries applies:
 *      - Context Isolation (expected raw output > 4,000 chars / noisy log/repo search)
 *      - Independent Parallel Fan-Out (multiple mutually-independent read branches)
 *      - Model Tiering (cheap fast model for bulk extraction/classification)
 *      - Privilege / Sandbox Boundary (untrusted code or isolated read-only credentials)
 */

export type TodoStatus = "pending" | "in_progress" | "blocked_hitl" | "completed" | "cancelled";

export interface DynamicTodoItem {
  id: string;
  title: string;
  status: TodoStatus;
  owner: "main_agent" | "sub_agent";
  note?: string;
}

export interface SubAgentDecisionInput {
  taskName: string;
  expectedRawOutputChars: number;
  dependsOnLiveUserDialogue: boolean;
  independentParallelBranches: number;
  /** True when each parallel branch requires multi-step reasoning/exploration (not single API read). */
  requiresMultiStepExploration?: boolean;
  canUseCheaperModel: boolean;
  requiresIsolatedSandbox: boolean;
}

export interface SubAgentDecision {
  strategy: "keep_in_main_loop" | "parallel_tool_calls" | "spawn_sub_agent";
  reasons: string[];
  kvCacheImpact: "high_hit_preserved" | "isolated_ephemeral_context";
}

export function evaluateSubAgentDecision(input: SubAgentDecisionInput): SubAgentDecision {
  // Hard architectural boundaries that MUST NEVER be overridden even during live user dialogue:
  // 1. Untrusted sandbox / privilege isolation
  // 2. Massive raw output (>= 4,000 chars) that would poison the main session window
  const hardSpawnReasons: string[] = [];
  if (input.requiresIsolatedSandbox) {
    hardSpawnReasons.push("权限/沙盒硬边界：不可信负载必须隔离在只读/受限 Sub-Agent 沙盒，绝不可进入带写权限的主循环");
  }
  if (input.expectedRawOutputChars >= 4000) {
    hardSpawnReasons.push(
      `上下文隔离硬边界：原始工具输出约 ${input.expectedRawOutputChars} 字符，必须由 Sub-Agent 消化后只回传精炼摘要`,
    );
  }
  if (hardSpawnReasons.length > 0) {
    return {
      strategy: "spawn_sub_agent",
      reasons: hardSpawnReasons,
      kvCacheImpact: "isolated_ephemeral_context",
    };
  }

  // Soft / optimization Sub-Agent boundaries (applied when decoupled from live user back-and-forth)
  const softSpawnReasons: string[] = [];
  if (input.independentParallelBranches >= 2 && input.requiresMultiStepExploration) {
    softSpawnReasons.push(
      `多步独立并行探索：${input.independentParallelBranches} 条支线各自需多轮推理且互不依赖，适合并发派发 Sub-Agent 并行探索`,
    );
  }
  if (input.canUseCheaperModel && !input.dependsOnLiveUserDialogue) {
    softSpawnReasons.push("异构模型成本路由：机械化提取/归类子任务可路由给轻量 Flash Sub-Agent 降本");
  }
  if (softSpawnReasons.length > 0 && !input.dependsOnLiveUserDialogue) {
    return {
      strategy: "spawn_sub_agent",
      reasons: softSpawnReasons,
      kvCacheImpact: "isolated_ephemeral_context",
    };
  }

  if (input.independentParallelBranches >= 2) {
    return {
      strategy: "parallel_tool_calls",
      reasons: [
        `存在 ${input.independentParallelBranches} 个单步无依赖只读查询，直接在主循环内用 Parallel Tool Calls (Promise.all) 并发完成，既降延迟又保住主会话 KV Prefix Cache`,
      ],
      kvCacheImpact: "high_hit_preserved",
    };
  }

  return {
    strategy: "keep_in_main_loop",
    reasons: [
      input.dependsOnLiveUserDialogue
        ? "强依赖与用户实时多轮交互/确认，拆子 Agent 会导致传话失真与上下文割裂"
        : "上下文体量可控且依赖主会话连续状态，保留在单循环 + Dynamic Todo 中可最大化 KV Prefix Cache 命中率",
    ],
    kvCacheImpact: "high_hit_preserved",
  };
}

export class DynamicTaskBoard {
  private readonly items: DynamicTodoItem[] = [];
  private seq = 0;

  add(title: string, owner: DynamicTodoItem["owner"] = "main_agent"): DynamicTodoItem {
    const item: DynamicTodoItem = {
      id: `T${++this.seq}`,
      title,
      status: "pending",
      owner,
    };
    this.items.push(item);
    return item;
  }

  update(id: string, status: TodoStatus, note?: string): DynamicTodoItem | undefined {
    const found = this.items.find((i) => i.id === id);
    if (!found) return undefined;
    found.status = status;
    if (note !== undefined) found.note = note;
    return found;
  }

  /** Called when a mid-flight `steer()` pivots business goals: cancels obsolete pending tasks! */
  cancelPending(reason: string): DynamicTodoItem[] {
    const cancelled: DynamicTodoItem[] = [];
    for (const item of this.items) {
      if (item.status === "pending" || item.status === "blocked_hitl") {
        item.status = "cancelled";
        item.note = reason;
        cancelled.push(item);
      }
    }
    return cancelled;
  }

  snapshot(): DynamicTodoItem[] {
    return this.items.map((i) => ({ ...i }));
  }
}
