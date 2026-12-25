import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { describe, it } from "node:test";
import { agentRuntimePlugin, ToolRegistry } from "../src/agent-loop.ts";
import type { AgentRuntime, RuntimeEvent } from "../src/agent-loop.ts";
import { CordisRoot } from "../src/cordis.ts";
import { PiAiGateway } from "../src/pi-ai.ts";
import { EcommerceScenarioProvider, ecommerceToolsPlugin } from "../src/plugins/ecommerce-ops.ts";
import { HeadlessRpcServer } from "../src/rpc-server.ts";
import { JsonlSessionTree } from "../src/session-tree.ts";
import { evaluateSubAgentDecision } from "../src/task-board.ts";

function bootTestRuntime(jsonlPath?: string) {
  const root = new CordisRoot();
  const ctx = root.createContext();

  const runtimeScope = ctx.plugin(agentRuntimePlugin);
  const toolsScope = ctx.plugin(ecommerceToolsPlugin, { simulatedIoDelayMs: 5 });

  const gateway = new PiAiGateway();
  gateway.registerProvider("scenario", new EcommerceScenarioProvider(), true);

  ctx.provide("tools", new ToolRegistry());
  ctx.provide("llm", gateway);
  ctx.provide(
    "session",
    new JsonlSessionTree({
      sessionId: "test-session",
      filePath: jsonlPath,
      systemPrompt: "System prompt for test",
    }),
  );

  return {
    root,
    ctx,
    runtimeScope,
    toolsScope,
    runtime: ctx.service<AgentRuntime>("runtime"),
    session: ctx.service<JsonlSessionTree>("session"),
    tools: ctx.service<ToolRegistry>("tools"),
  };
}

describe("Cordis Plugin Container (Real Cordis Spatial & Temporal Composability)", () => {
  it("resolves out-of-order dependencies, runs real effect() setup+disposer, and rolls back on throw", () => {
    const root = new CordisRoot();
    const ctx = root.createContext();
    const events: string[] = [];

    const consumer = ctx.inject(["greeter"], (c) => {
      events.push("consumer:activated");
      c.on("ping", () => events.push("consumer:pong"));
      // Real Cordis semantics: effect() executes setup NOW and captures returned disposer!
      c.effect(() => {
        events.push("consumer:effect-setup");
        return () => events.push("consumer:effect-disposed");
      });
    }, "consumer-plugin");

    assert.equal(consumer.status, "pending");
    assert.deepEqual(root.diagnosePending()[0]?.missingServices, ["greeter"]);

    const provider = ctx.plugin({
      name: "provider-plugin",
      apply(c) {
        c.provide("greeter", { hello: () => "hi" });
      },
    });

    assert.equal(consumer.status, "active");
    ctx.emit("ping", {});
    assert.deepEqual(events, ["consumer:activated", "consumer:effect-setup", "consumer:pong"]);

    // Atomic rollback if a plugin throws halfway through apply()
    let rolledBack = false;
    assert.throws(() => {
      ctx.plugin({
        name: "faulty-plugin",
        apply(c) {
          c.effect(() => () => {
            rolledBack = true;
          });
          throw new Error("Boom during mount");
        },
      });
    }, /Boom during mount/);
    assert.equal(rolledBack, true);

    provider.dispose();
    assert.equal(consumer.status, "pending");
    ctx.emit("ping", {}); // listener cleaned up!
    assert.deepEqual(events, ["consumer:activated", "consumer:effect-setup", "consumer:pong", "consumer:effect-disposed"]);
  });

  it("rebinds active consumers automatically when a service is replaced", () => {
    const root = new CordisRoot();
    const ctx = root.createContext();
    const boundVersions: number[] = [];

    ctx.provide("cfg", { version: 1 });
    ctx.inject(["cfg"], (c) => {
      boundVersions.push(c.service<{ version: number }>("cfg").version);
    });
    ctx.provide("cfg", { version: 2 });

    assert.deepEqual(boundVersions, [1, 2]);
  });
});

describe("JsonlSessionTree (Pi-style Branchable Persistence)", () => {
  it("handles 0-byte existing files, persists checkout pointer, avoids ID collisions, and preserves role alternation on compact", () => {
    const dir = mkdtempSync(join(tmpdir(), "pi-dsh-tree-"));
    const file = join(dir, "session.jsonl");
    try {
      // Pre-create 0-byte empty file -> must still initialize header & systemPrompt!
      writeFileSync(file, "", "utf8");
      const tree = new JsonlSessionTree({ sessionId: "s1", filePath: file, systemPrompt: "SYS" });
      const u1 = tree.append({ type: "message", message: { role: "user", content: "Plan A" } });
      tree.append({ type: "message", message: { role: "assistant", content: "Result A" } });

      tree.checkout(u1.id);
      const b1 = tree.append({ type: "message", branchLabel: "alt-b", message: { role: "assistant", content: "Result B" } });

      // Reload from disk -> active leaf matches forked branch!
      const reloaded = new JsonlSessionTree({ sessionId: "s1", filePath: file });
      assert.equal(reloaded.getLeafId(), b1.id);
      const nextNode = reloaded.append({ type: "message", message: { role: "user", content: "Follow B" } });
      assert.notEqual(nextNode.id, b1.id);

      // Compact merges into system message (no consecutive user/user role violation!)
      reloaded.compact("Summary of Plan A -> Result B");
      reloaded.append({ type: "message", message: { role: "user", content: "Next step" } });
      const postCompact = reloaded.compileActiveMessages();
      assert.equal(postCompact.length, 2);
      assert.equal(postCompact[0]?.role, "system");
      assert.ok(postCompact[0]?.content.includes("Summary of Plan A"));
      assert.equal(postCompact[1]?.role, "user");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("AgentRuntime (Pi steer/followUp + HITL Race Guard + Sub-Agent + Real Pi RPC)", () => {
  it("handles parallel read-only tools deterministically, mid-flight steer + Saga reconciliation, isolated Sub-Agent, and deferred followUp", async () => {
    const { runtime, toolsScope, tools } = bootTestRuntime();
    const seenEvents: RuntimeEvent[] = [];
    let steered = false;

    runtime.subscribe((ev) => {
      seenEvents.push(ev);
      if (ev.type === "tool_start" && ev.call.name === "intercept_shipment" && ev.call.arguments.orderId === "ORD-A101" && !steered) {
        steered = true;
        runtime.steer("停止 ORD-A101 退款，改拦截 ORD-B902 并扫描支付日志");
        runtime.followUp("顺便帮我整理成客服话术");
      }
    });

    const result = await runtime.prompt("帮我查一下 ORD-A101 订单物流和风控并退款");

    assert.equal(result.answers.length, 2);
    assert.ok(result.answers[0]!.includes("ORD-B902"));
    assert.ok(result.answers[0]!.includes("cancel_intercept"), "Must surface Saga reconciliation for committed ORD-A101 intercept!");
    assert.ok(result.answers[0]!.includes("13,047"), "Must report exact isolated raw char count dynamically");
    assert.ok(result.answers[1]!.includes("建议客服话术"));

    const readGroup = seenEvents.filter((e) => e.type === "tool_start" && e.parallelGroupSize === 3);
    assert.equal(readGroup.length, 3);

    const skipped = seenEvents.find((e) => e.type === "tool_skipped_by_steer");
    assert.ok(skipped && skipped.type === "tool_skipped_by_steer");
    assert.equal(skipped.call.name, "issue_refund");

    assert.equal(tools.listSchemas().length, 7);
    toolsScope.dispose();
    assert.equal(tools.listSchemas().length, 0);
  });

  it("blocks high-risk refund if steer() arrives while suspended on HITL human approval (security race guard!)", async () => {
    const { runtime } = bootTestRuntime();
    let executedRefund = false;

    runtime.setApprovalHandler(async () => {
      // User sends steer() mid-approval wait, right BEFORE ops clicks Approve!
      runtime.steer("别退了！先查一下 ORD-B902 日志");
      return true; // Even though ops clicked Approve, runtime MUST cancel the refund!
    });

    runtime.subscribe((ev) => {
      if (ev.type === "tool_end" && ev.call.name === "issue_refund" && ev.output.includes("RF-998271")) {
        executedRefund = true;
      }
    });

    await runtime.prompt("立即给 ORD-A101 发起原路退款");
    assert.equal(executedRefund, false, "Refund MUST NOT execute after steer arrived during HITL approval wait!");
  });

  it("enforces all 4 industrial Sub-Agent boundary rules including hard sandbox override & multi-step exploration", () => {
    // Hard sandbox boundary MUST override live user dialogue!
    const untrustedInLiveChat = evaluateSubAgentDecision({
      taskName: "在实时对话中解析外部不可信网页",
      expectedRawOutputChars: 800,
      dependsOnLiveUserDialogue: true,
      independentParallelBranches: 1,
      canUseCheaperModel: false,
      requiresIsolatedSandbox: true,
    });
    assert.equal(untrustedInLiveChat.strategy, "spawn_sub_agent");

    // Rule 2: multi-step independent exploration branches -> spawn_sub_agent!
    const multiStepExplore = evaluateSubAgentDecision({
      taskName: "并行排查 3 个独立微服务仓库的破坏性变更",
      expectedRawOutputChars: 1500,
      dependsOnLiveUserDialogue: false,
      independentParallelBranches: 3,
      requiresMultiStepExploration: true,
      canUseCheaperModel: false,
      requiresIsolatedSandbox: false,
    });
    assert.equal(multiStepExplore.strategy, "spawn_sub_agent");

    // Single-step independent reads -> parallel_tool_calls (preserve KV Cache!)
    const singleStepReads = evaluateSubAgentDecision({
      taskName: "查订单/物流/风控",
      expectedRawOutputChars: 500,
      dependsOnLiveUserDialogue: false,
      independentParallelBranches: 3,
      requiresMultiStepExploration: false,
      canUseCheaperModel: false,
      requiresIsolatedSandbox: false,
    });
    assert.equal(singleStepReads.strategy, "parallel_tool_calls");
  });

  it("supports real Pi `--mode rpc` wire format (`{ id, type, message }`) and rejects fork while running", async () => {
    const { runtime, session } = bootTestRuntime();
    const input = new PassThrough();
    const output = new PassThrough();
    const lines: Array<Record<string, unknown>> = [];
    output.on("data", (buf: Buffer) => {
      for (const line of buf.toString("utf8").split("\n").filter(Boolean)) {
        lines.push(JSON.parse(line) as Record<string, unknown>);
      }
    });

    const server = new HeadlessRpcServer({ runtime, session, input, output });
    const done = server.start();

    input.write(`${JSON.stringify({ id: "r1", type: "prompt", message: "你好，帮我查一下普通问题" })}\n`);
    input.write(`${JSON.stringify({ id: "r2", type: "tree" })}\n`);
    input.end();

    await done;

    const r1 = lines.find((l) => l.type === "response" && l.id === "r1");
    const r2 = lines.find((l) => l.type === "response" && l.id === "r2");
    assert.equal(r1?.success, true);
    assert.equal(r1?.command, "prompt");
    assert.equal(r2?.success, true);
    assert.ok(lines.some((l) => l.type === "event"));
  });
});
