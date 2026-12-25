/**
 * Realistic Industrial Business Plugin: E-Commerce After-Sales Operations
 * (Order Lookup + Logistics Intercept + Saga Cancel-Intercept + Risk Control + Isolated Log Sub-Agent + HITL Refund)
 *
 * Uses real Cordis `ctx.effect(() => tools.register(...))` semantics and demonstrates
 * post-steer Saga state reconciliation (warning about already-committed ORD-A101 intercept!).
 */

import type { ToolRegistry } from "../agent-loop.ts";
import type { CordisPlugin } from "../cordis.ts";
import { PrefixCacheTracker } from "../pi-ai.ts";
import type { ModelRequest, ModelStreamEvent, PiAiProvider } from "../pi-ai.ts";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const FAKE_GATEWAY_LOG_BLOB = Array.from({ length: 160 }, (_, idx) => {
  if (idx === 112) {
    return `[2026-12-25T10:14:22.411Z] ERROR PaymentGateway orderId=ORD-B902 code=ERR-50304 msg="RedisCluster-B OOM noeviction on idempotency lock" latencyMs=4812`;
  }
  if (idx === 113) {
    return `[2026-12-25T10:14:22.905Z] WARN  PaymentGateway orderId=ORD-B902 retry=1 outcome=duplicate_blocked`;
  }
  return `[2026-12-25T10:14:${String(idx % 60).padStart(2, "0")}.100Z] INFO  PaymentGateway worker=${idx % 8} status=200 latencyMs=${18 + (idx % 12)}`;
}).join("\n");

export const ecommerceToolsPlugin: CordisPlugin<{ simulatedIoDelayMs?: number }> = {
  name: "ecommerce-after-sales-tools",
  inject: ["tools"],
  apply(ctx, config) {
    const tools = ctx.service<ToolRegistry>("tools");
    const ioDelay = config?.simulatedIoDelayMs ?? 15;

    ctx.effect(() =>
      tools.register({
        schema: {
          name: "get_order_detail",
          description: "只读查询订单详情（金额、商品、支付状态）",
          parameters: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
          mutating: false,
        },
        async execute(args) {
          await delay(ioDelay);
          const id = String(args.orderId);
          if (id === "ORD-A101") {
            return JSON.stringify({ orderId: id, amountCny: 1299, status: "SHIPPED", carrier: "SF-Express" });
          }
          return JSON.stringify({ orderId: id, amountCny: 688, status: "PAID_PENDING_SHIP", carrier: "JD-Logistics" });
        },
      }),
    );

    ctx.effect(() =>
      tools.register({
        schema: {
          name: "check_logistics_status",
          description: "只读查询物流轨迹与是否可拦截",
          parameters: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
          mutating: false,
        },
        async execute(args) {
          await delay(ioDelay);
          const id = String(args.orderId);
          return JSON.stringify({
            orderId: id,
            interceptable: true,
            hub: id === "ORD-A101" ? "北京顺义分拨中心" : "上海嘉定待出库仓",
          });
        },
      }),
    );

    ctx.effect(() =>
      tools.register({
        schema: {
          name: "check_risk_control",
          description: "只读查询风控标签与异常赔付风险",
          parameters: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
          mutating: false,
        },
        async execute(args) {
          await delay(ioDelay);
          return JSON.stringify({ orderId: String(args.orderId), riskLevel: "LOW", autoRefundEligible: false });
        },
      }),
    );

    ctx.effect(() =>
      tools.register({
        schema: {
          name: "scan_payment_logs_isolated",
          description: "启动上下文隔离 Sub-Agent 扫描大体积支付网关日志，只回传精炼根因摘要",
          parameters: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
          mutating: false,
        },
        async execute(args, execCtx) {
          await delay(ioDelay);
          const orderId = String(args.orderId);
          const res = await execCtx.runIsolatedSubAgent({
            purpose: `排查 ${orderId} 支付网关异常日志`,
            rawPayload: FAKE_GATEWAY_LOG_BLOB,
            summarize: (raw) => {
              const errorLines = raw
                .split("\n")
                .filter((l) => l.includes("ERROR") || l.includes("WARN"));
              return `隔离 Sub-Agent 已扫描 ${raw.length} 字符原始日志，定位 2 条异常：\n${errorLines.join("\n")}\n根因：RedisCluster-B 内存满导致幂等锁报 ERR-50304。`;
            },
          });
          return JSON.stringify(res);
        },
      }),
    );

    ctx.effect(() =>
      tools.register({
        schema: {
          name: "intercept_shipment",
          description: "写操作：通知仓库拦截包裹出库",
          parameters: { type: "object", properties: { orderId: { type: "string" } }, required: ["orderId"] },
          mutating: true,
        },
        async execute(args) {
          await delay(ioDelay);
          const orderId = String(args.orderId);
          return JSON.stringify({ orderId, intercepted: true, ticketId: `INT-${orderId}-09` });
        },
      }),
    );

    ctx.effect(() =>
      tools.register({
        schema: {
          name: "cancel_intercept",
          description: "Saga 反向补偿写操作：撤销此前已提交的物流拦截，恢复包裹正常派送",
          parameters: { type: "object", properties: { orderId: { type: "string" }, ticketId: { type: "string" } }, required: ["orderId", "ticketId"] },
          mutating: true,
        },
        async execute(args) {
          await delay(ioDelay);
          return JSON.stringify({ orderId: String(args.orderId), ticketId: String(args.ticketId), resumedDelivery: true });
        },
      }),
    );

    ctx.effect(() =>
      tools.register({
        schema: {
          name: "issue_refund",
          description: "高危资金写操作：向原支付渠道发起退款（需 HITL 人工审批确认）",
          parameters: {
            type: "object",
            properties: { orderId: { type: "string" }, amountCny: { type: "number" } },
            required: ["orderId", "amountCny"],
          },
          mutating: true,
          requiresApproval: true,
        },
        async execute(args) {
          await delay(ioDelay);
          return JSON.stringify({
            orderId: String(args.orderId),
            refundedCny: args.amountCny,
            refundTxn: "RF-998271",
            status: "SUCCESS",
          });
        },
      }),
    );
  },
};

export class EcommerceScenarioProvider implements PiAiProvider {
  readonly protocol = "local-scenario" as const;
  private readonly cacheTracker = new PrefixCacheTracker();

  async *stream(req: ModelRequest): AsyncGenerator<ModelStreamEvent> {
    const msgs = req.messages;
    const last = msgs[msgs.length - 1]!;
    const lastContent = last.content;

    const emitDone = (stopReason: "end_turn" | "tool_use", outChars: number): ModelStreamEvent => ({
      type: "done",
      stopReason,
      usage: this.cacheTracker.measure(msgs, outChars, req.tools),
    });

    if (last.role === "user" && lastContent.includes("客服话术")) {
      yield { type: "thinking_delta", text: "基于前面已核实的拦截工单、Saga 状态与日志结论，整理简明客服安抚话术..." };
      const text =
        "【建议客服话术】您好！我们已第一时间帮您拦截订单 ORD-B902 出库（工单号 INT-ORD-B902-09），并排查到支付超时系下游缓存集群临时波动（ERR-50304）所致，未产生重复扣款。另外，因订单 ORD-A101 先前已发拦截指令但未发起退款，请您确认是否需要撤销拦截（INT-ORD-A101-09）恢复正常派送。";
      yield { type: "text_delta", text };
      yield emitDone("end_turn", text.length);
      return;
    }

    if (last.role === "user" && lastContent.includes("[STEER 中途转向]")) {
      yield {
        type: "thinking_delta",
        text: "收到用户中途 steer 转向：停止处理 ORD-A101 退款，改为拦截 ORD-B902 物流并启用上下文隔离 Sub-Agent 扫描大日志。",
      };
      yield {
        type: "tool_call",
        call: { id: "tc_intercept_b", name: "intercept_shipment", arguments: { orderId: "ORD-B902" } },
      };
      yield {
        type: "tool_call",
        call: { id: "tc_scan_b", name: "scan_payment_logs_isolated", arguments: { orderId: "ORD-B902" } },
      };
      yield emitDone("tool_use", 90);
      return;
    }

    if (last.role === "tool" && last.toolName === "scan_payment_logs_isolated") {
      // Dynamically read exact isolated byte/char metrics (zero hardcoded mismatch!)
      let rawChars = 0;
      let summaryChars = 0;
      try {
        const parsed = JSON.parse(lastContent) as { rawCharsIsolated?: number; summaryChars?: number };
        rawChars = parsed.rawCharsIsolated ?? 0;
        summaryChars = parsed.summaryChars ?? 0;
      } catch {
        // fallback
      }
      const text =
        `已按转向指令完成处理：1) 未对 ORD-A101 执行退款；2) 已成功拦截 ORD-B902 物流出库（工单 INT-ORD-B902-09）；` +
        `3) 通过上下文隔离 Sub-Agent 扫描 ${rawChars.toLocaleString()} 字符原始日志，定位根因 RedisCluster-B ERR-50304（主会话仅摄入 ${summaryChars} 字符摘要，零污染）；` +
        `4) ⚠️ Saga 半提交对账提醒：转向发生前 ORD-A101 已提交物流拦截（工单 INT-ORD-A101-09），是否需要调用 cancel_intercept 恢复派送？`;
      yield { type: "text_delta", text };
      yield emitDone("end_turn", text.length);
      return;
    }

    if (last.role === "user" && lastContent.includes("原路退款")) {
      yield { type: "thinking_delta", text: "退款属于高危资金写操作，触发 HITL 审批门禁..." };
      yield {
        type: "tool_call",
        call: { id: "tc_refund_a", name: "issue_refund", arguments: { orderId: "ORD-A101", amountCny: 1299 } },
      };
      yield emitDone("tool_use", 60);
      return;
    }

    if (last.role === "tool" && last.toolName === "issue_refund") {
      const denied = lastContent.includes("HITL_DENIED");
      const skipped = lastContent.includes("SKIPPED_BY_STEER");
      const text = skipped
        ? "审批等待期间收到用户 steer 转向指令，已安全取消 ORD-A101 退款，未产生资金变动。"
        : denied
          ? "人工审批未通过，已终止对 ORD-A101 的 1299 元退款操作，账户资金安全未受影响。"
          : "人工审批已通过，订单 ORD-A101 的 1299 元退款已提交原路返回（流水号 RF-998271）。";
      yield { type: "text_delta", text };
      yield emitDone("end_turn", text.length);
      return;
    }

    if (last.role === "user" && lastContent.includes("ORD-A101")) {
      yield {
        type: "thinking_delta",
        text: "采用工业级务实拆分：先在同一轮内并发调用 3 个无依赖只读工具（订单/物流/风控），不拆无意义的 Sub-Agent，保住 KV Prefix Cache。",
      };
      yield {
        type: "tool_call",
        call: { id: "tc_ord_a", name: "get_order_detail", arguments: { orderId: "ORD-A101" } },
      };
      yield {
        type: "tool_call",
        call: { id: "tc_log_a", name: "check_logistics_status", arguments: { orderId: "ORD-A101" } },
      };
      yield {
        type: "tool_call",
        call: { id: "tc_rsk_a", name: "check_risk_control", arguments: { orderId: "ORD-A101" } },
      };
      yield emitDone("tool_use", 120);
      return;
    }

    if (
      last.role === "tool" &&
      (last.toolName === "check_risk_control" ||
        last.toolName === "check_logistics_status" ||
        last.toolName === "get_order_detail")
    ) {
      yield {
        type: "thinking_delta",
        text: "只读核查完成（金额 1299 元、可拦截、低风控），接下来顺序执行拦截与审批退款...",
      };
      yield {
        type: "tool_call",
        call: { id: "tc_int_a", name: "intercept_shipment", arguments: { orderId: "ORD-A101" } },
      };
      yield {
        type: "tool_call",
        call: { id: "tc_ref_a", name: "issue_refund", arguments: { orderId: "ORD-A101", amountCny: 1299 } },
      };
      yield emitDone("tool_use", 95);
      return;
    }

    const fallback = `已收到请求：${lastContent}`;
    yield { type: "text_delta", text: fallback };
    yield emitDone("end_turn", fallback.length);
  }
}
