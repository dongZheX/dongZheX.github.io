import type { SourceDocument } from "./types.ts";

/**
 * Realistic multi-tenant enterprise knowledge base corpus designed to stress-test
 * EVERY classic RAG failure mode:
 *  1. Exact alphanumeric error codes (`ERR-50304` vs `ERR-50309`) -> tests BM25 lexical recall.
 *  2. Isolated financial chunks ("营收同比增长 3%") -> tests Anthropic Contextual Retrieval.
 *  3. Multi-hop microservice dependency chain (`OrderService -> PaymentGateway -> RedisCluster-B`)
 *     -> tests Entity Knowledge Graph 2-hop recall.
 *  4. Confidential HR salary bands & separate tenant docs -> tests ACL Pre-Filter isolation.
 *  5. Paraphrased conceptual troubleshooting -> tests Dense Vector semantic recall.
 */
export const ENTERPRISE_CORPUS: SourceDocument[] = [
  {
    id: "doc-runbook-generic",
    title: "线上服务异常通用排查手册",
    sourceUri: "wiki://sre/generic-incident-runbook",
    updatedAt: "2026-08-10",
    acl: { tenantId: "acme", allowedRoles: ["eng", "sre", "support"], classification: "internal" },
    content: `# 通用故障响应流程
当线上服务出现 5xx 报错、接口超时或响应卡顿时，请先检查监控大盘 QPS、CPU 与下游依赖耗时。

## 常见服务异常排查步骤
1. 查看网关日志与分布式链路追踪 TraceId，确认错误发生在入口网关还是核心业务服务。
2. 检查数据库连接池与缓存命中率，确认是否存在慢查询或连接池耗尽。
3. 若影响范围超过 5% 流量，立即触发熔断降级开关并通知值班 SRE。`,
  },
  {
    id: "doc-runbook-err50304",
    title: "支付网关错误码速查与应急处置",
    sourceUri: "wiki://sre/payment-error-codes",
    updatedAt: "2026-11-18",
    acl: { tenantId: "acme", allowedRoles: ["eng", "sre", "support"], classification: "internal" },
    entities: [
      { id: "PaymentGateway", name: "PaymentGateway", type: "service", aliases: ["支付网关"] },
      { id: "RedisCluster-B", name: "RedisCluster-B", type: "component", aliases: ["Redis-B", "幂等缓存集群"] },
      { id: "ERR-50304", name: "ERR-50304", type: "error_code", aliases: ["50304"] },
    ],
    relations: [
      { from: "PaymentGateway", to: "RedisCluster-B", relation: "depends_on_idempotency_cache", weight: 1.2 },
      { from: "RedisCluster-B", to: "ERR-50304", relation: "triggers_on_oom", weight: 1.3 },
    ],
    content: `# 错误码目录
## ERR-50301 渠道签名校验失败
上游收单机构公钥轮换未同步导致，执行 \`ops sync-cert --channel=unionpay\` 即可恢复。

## ERR-50304 幂等锁写入被拒
当 RedisCluster-B 内存水位达到 maxmemory 且淘汰策略为 noeviction 时，支付网关写入幂等锁会直接抛出 ERR-50304。
应急处置：立即将 RedisCluster-B 的淘汰策略切换为 volatile-lru，并执行 \`redis-cli --cluster rebalance\` 释放过期幂等键（TTL=15m），切勿直接重启支付网关。

## ERR-50309 异步回调验签超时
第三方回调网络抖动导致，开启补偿队列自动重试即可。`,
  },
  {
    id: "doc-arch-order",
    title: "核心交易下单链路架构说明",
    sourceUri: "wiki://arch/order-checkout-flow",
    updatedAt: "2026-10-05",
    acl: { tenantId: "acme", allowedRoles: ["eng", "sre"], classification: "internal" },
    entities: [
      { id: "OrderService", name: "OrderService", type: "service", aliases: ["订单服务", "下单服务"] },
      { id: "PaymentGateway", name: "PaymentGateway", type: "service", aliases: ["支付网关"] },
      { id: "InventoryService", name: "InventoryService", type: "service", aliases: ["库存服务"] },
    ],
    relations: [
      { from: "OrderService", to: "InventoryService", relation: "reserves_sku", weight: 1.0 },
      { from: "OrderService", to: "PaymentGateway", relation: "invokes_sync_charge", weight: 1.25 },
    ],
    content: `# 交易下单链路
## 同步调用拓扑
用户提交订单后，OrderService 首先调用 InventoryService 预占库存，随后同步调用 PaymentGateway 发起扣款请求。
注意：OrderService 本身不直连缓存集群，所有幂等防重逻辑全部下沉至下游支付组件处理。`,
  },
  {
    id: "doc-fin-xingchen-q3",
    title: "星辰云科技 2026 年 Q3 季度财报摘要",
    sourceUri: "docs://finance/xingchen-2026-q3",
    updatedAt: "2026-11-02",
    acl: { tenantId: "acme", allowedRoles: ["eng", "finance", "exec"], classification: "internal" },
    metadata: { subject: "星辰云科技", period: "2026年Q3" },
    entities: [{ id: "XingChenCloud", name: "星辰云科技", type: "company", aliases: ["星辰云"] }],
    content: `# 核心财务表现
## 季度增长指标
本季度整体营收同比增长 3.2%，达到 18.4 亿元；毛利率维持在 64.5%，主要受益于 GPU 推理集群利用率提升与提示词缓存成本下降。

## 现金流与投入
研发费用占总收入比例为 21%，经营性现金流净流入 4.1 亿元。`,
  },
  {
    id: "doc-fin-qingyun-q3",
    title: "青云零售集团 2026 年 Q3 季度财报摘要",
    sourceUri: "docs://finance/qingyun-2026-q3",
    updatedAt: "2026-11-03",
    acl: { tenantId: "acme", allowedRoles: ["eng", "finance", "exec"], classification: "internal" },
    metadata: { subject: "青云零售集团", period: "2026年Q3" },
    entities: [{ id: "QingYunRetail", name: "青云零售集团", type: "company", aliases: ["青云零售"] }],
    content: `# 核心财务表现
## 季度增长指标
本季度整体营收同比增长 14.8%，达到 42.6 亿元；毛利率受生鲜履约补贴影响回落至 22.1%。

## 门店扩张
华东区域新增直营仓 19 座，同店客单价提升 5.4%。`,
  },
  {
    id: "doc-perf-latency",
    title: "高并发网关毛刺与延迟治理指南",
    sourceUri: "wiki://sre/p99-latency-optimization",
    updatedAt: "2026-12-01",
    acl: { tenantId: "acme", allowedRoles: ["eng", "sre"], classification: "internal" },
    entities: [{ id: "EdgeProxy", name: "EdgeProxy", type: "component", aliases: ["边缘代理"] }],
    content: `# 尾延迟优化实践
## 消除 P99 响应抖动
当接口出现偶发慢响应与高延迟毛刺时，常见根因包括：Node.js 事件循环被大 JSON 同步序列化阻塞、下游多路检索采用串行 await 而非并发 Promise.allSettled，以及未配置单路超时熔断导致长尾拖死整个请求。
推荐方案：对多路外部 I/O 统一采用并行扇出 + AbortSignal.timeout 单路超时降级，并在上游开启连接复用（Keep-Alive）。`,
  },
  {
    id: "doc-hr-salary-secret",
    title: "2026 年研发职级薪酬带宽与调薪细则（机密）",
    sourceUri: "hr://confidential/2026-comp-bands",
    updatedAt: "2026-12-10",
    acl: { tenantId: "acme", allowedRoles: ["hr_admin", "exec"], classification: "confidential" },
    content: `# P7-P9 薪酬带宽
## 核心岗位年薪范围
P7 架构师年度现金总包区间为 95万–130万，股票期权按 4 年归属；调薪窗口为每年 4 月。本文件严禁向普通研发与客服角色暴露。`,
  },
  {
    id: "doc-other-tenant",
    title: "BetaCorp 专属支付网关故障手册",
    sourceUri: "wiki://betacorp/payment-runbook",
    updatedAt: "2026-12-12",
    acl: { tenantId: "beta", allowedRoles: ["eng"], classification: "confidential" },
    content: `# BetaCorp ERR-50304 处置
BetaCorp 环境下 ERR-50304 对应私有密钥过期，需联系 BetaCorp 运维团队（不应被 acme 租户检索到）。`,
  },
];
