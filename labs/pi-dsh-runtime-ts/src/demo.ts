import { agentRuntimePlugin, ToolRegistry } from "./agent-loop.ts";
import type { AgentRuntime } from "./agent-loop.ts";
import { CordisRoot } from "./cordis.ts";
import { PiAiGateway } from "./pi-ai.ts";
import { EcommerceScenarioProvider, ecommerceToolsPlugin } from "./plugins/ecommerce-ops.ts";
import { JsonlSessionTree } from "./session-tree.ts";
import { evaluateSubAgentDecision } from "./task-board.ts";

async function main(): Promise<void> {
  console.log("=== Industrial Pi-Agent + DeepSeek Harness (Cordis) Runtime Demo ===\n");

  // 1. Cordis Spatial Composability: register consumer plugins BEFORE providers exist!
  const root = new CordisRoot();
  const ctx = root.createContext();

  const runtimeScope = ctx.plugin(agentRuntimePlugin, { model: "deepseek-chat" });
  const toolsPluginScope = ctx.plugin(ecommerceToolsPlugin, { simulatedIoDelayMs: 25 });

  console.log("[Cordis Boot #1 - Before services provided]");
  console.table(root.getPluginStatuses());

  // Now provide services in ANY order -> Cordis automatically activates PENDING scopes!
  const gateway = new PiAiGateway();
  gateway.registerProvider("ecommerce-scenario", new EcommerceScenarioProvider(), true);

  ctx.provide("tools", new ToolRegistry());
  ctx.provide("llm", gateway);
  ctx.provide(
    "session",
    new JsonlSessionTree({
      sessionId: "demo-ops-001",
      systemPrompt: "你是工业级电商售后排障 Agent，严格遵循只读并发、写操作审慎、大日志隔离原则。",
    }),
  );

  console.log("[Cordis Boot #2 - After services provided (Auto Topological Activation)]");
  console.table(root.getPluginStatuses());

  const runtime = ctx.service<AgentRuntime>("runtime");
  const session = ctx.service<JsonlSessionTree>("session");

  // 2. Evaluate real business task decomposition decisions
  console.log("--- 工业级任务拆分判定（何时拆 Sub-Agent vs 留主循环）---");
  const d1 = evaluateSubAgentDecision({
    taskName: "查订单 + 查物流 + 查风控（3 个独立只读接口）",
    expectedRawOutputChars: 600,
    dependsOnLiveUserDialogue: false,
    independentParallelBranches: 3,
    canUseCheaperModel: false,
    requiresIsolatedSandbox: false,
  });
  const d2 = evaluateSubAgentDecision({
    taskName: "扫描 18KB 支付网关原始日志定位 ERR-50304",
    expectedRawOutputChars: 18500,
    dependsOnLiveUserDialogue: false,
    independentParallelBranches: 1,
    canUseCheaperModel: true,
    requiresIsolatedSandbox: false,
  });
  console.log("Case A (订单/物流/风控):", d1.strategy, "->", d1.reasons[0]);
  console.log("Case B (18KB 原始日志):", d2.strategy, "->", d2.reasons[0], "\n");

  // 3. Live Run: mid-flight `steer()` + deferred `followUp()` + Isolated Sub-Agent
  runtime.taskBoard.add("并行核查 ORD-A101 订单/物流/风控");
  runtime.taskBoard.add("拦截 ORD-A101 物流并提交退款审批");

  let injectedSteer = false;
  runtime.subscribe((ev) => {
    if (ev.type === "tool_start") {
      console.log(
        `  [Tool Start] ${ev.call.name}(${JSON.stringify(ev.call.arguments)}) parallelGroup=${ev.parallelGroupSize}`,
      );
      // Mid-flight interruption while intercept_shipment(ORD-A101) is executing!
      if (ev.call.name === "intercept_shipment" && ev.call.arguments.orderId === "ORD-A101" && !injectedSteer) {
        injectedSteer = true;
        console.log("  >>> [USER STEER MID-FLIGHT] 等一下！别退 ORD-A101 了，改拦截 ORD-B902 并查支付超时日志！");
        runtime.steer("等一下！别退 ORD-A101 了，改为拦截 ORD-B902 物流并查支付超时日志！");
        console.log("  >>> [USER FOLLOW-UP QUEUED] 处理完后顺便整理成客服话术发我");
        runtime.followUp("处理完后顺便整理成客服话术发我");
      }
    } else if (ev.type === "tool_skipped_by_steer") {
      console.log(`  [Skipped by Steer] 安全跳过过时写操作: ${ev.call.name}(${JSON.stringify(ev.call.arguments)})`);
    } else if (ev.type === "subagent_isolated") {
      console.log(
        `  [Isolated Sub-Agent] ${ev.purpose}: ${ev.rawChars} chars 脏日志隔离 -> 仅回传 ${ev.summaryChars} chars 摘要`,
      );
    } else if (ev.type === "usage") {
      console.log(
        `  [KV Prefix Cache] input=${ev.usage.inputTokens} tok, cached=${ev.usage.cachedPrefixTokens} tok (${(ev.usage.prefixCacheHitRatio * 100).toFixed(1)}% hit)`,
      );
    } else if (ev.type === "turn_end") {
      console.log(`  [Turn #${ev.turnId} Converged] ${ev.finalAnswer}\n`);
    }
  });

  console.log("--- 运行真实多轮会话（并发只读 -> 中途 steer 急停转向 -> 隔离 Sub-Agent -> 排队 followUp）---");
  await runtime.prompt("帮我查一下订单 ORD-A101 的物流和风控，没问题的话拦截包裹并退款。");

  // 4. Branch / Time-Travel (`/fork`) on the JSONL Session Tree
  const forkBase = session.getPath().find((n) => n.type === "message" && n.message?.role === "user");
  if (forkBase) {
    console.log(`--- JSONL Tree /fork 演练：从节点 ${forkBase.id} 分叉探索另一条退款审批分支 ---`);
    session.checkout(forkBase.id);
    runtime.setApprovalHandler(async (req) => {
      console.log(`  [HITL Approval Gate] 拦截高危写操作 ${req.toolName}(${JSON.stringify(req.args)}) -> 人工拒绝`);
      return false;
    });
    await runtime.prompt("直接对 ORD-A101 发起 1299 元原路退款（测试 HITL 门禁）");
  }

  console.log("--- JSONL Session Tree (`/tree`) ---");
  console.log(session.renderAsciiTree(), "\n");

  // 5. Cordis Temporal Composability: disposing tool plugin cleanly removes all 6 tools!
  const toolRegistry = ctx.service<ToolRegistry>("tools");
  console.log(`[Temporal Composability] Unloading plugin "${toolsPluginScope.name}"...`);
  console.log(`  Tools before dispose: ${toolRegistry.listSchemas().length}`);
  toolsPluginScope.dispose();
  console.log(`  Tools after dispose : ${toolRegistry.listSchemas().length} (zero leaks!)`);
  runtimeScope.dispose();
}

await main();
