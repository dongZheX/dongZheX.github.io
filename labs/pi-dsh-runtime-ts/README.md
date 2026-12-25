# `pi-dsh-runtime-ts` — Pi-Agent × DeepSeek Harness (Cordis) 工业级 Agent Runtime（纯 TypeScript）

配套深度教程：[《Agent Runtime 深度实战（TS 版）：Pi-Agent、DeepSeek Harness (DSH) 与真实业务的会话任务拆分》](../../posts/pi-agent-runtime-dsh-guide.html)

## 架构亮点：融合两大开源标杆的核心设计

1. **DeepSeek Harness (`dsh`) / Cordis 插件元框架（`src/cordis.ts`）**：
   - **空间可组合性**：`ctx.provide()` / `ctx.inject()`，哪怕 `agentRuntimePlugin` 先于 `llm`/`tools`/`session` 注册，也会安全停留在 `PENDING` 并在依赖齐备时自动激活。
   - **时间可组合性**：`ctx.effect()` 追踪全部注册副作用，插件卸载或热重载时 LIFO 反向释放，零内存与监听器泄漏。
2. **Pi-Agent (`pi-mono`) 极简运行时原语**：
   - `src/pi-ai.ts`：统一线协议网关 + **KV Prefix Cache 命中率追踪器**。
   - `src/session-tree.ts`：物理 Append-Only `.jsonl` + 逻辑 `id`/`parentId` 分叉树，支持 `/fork`、`/tree` 与非破坏性 `compact()`。
   - `src/agent-loop.ts`：完整实现 **`steer()`（安全工具边界急停转向）** 与 **`followUp()`（当前轮收敛后排队执行）**，并把整个 Agent Loop 本身打包为可热插拔的 Cordis 插件。
   - `src/rpc-server.ts`：Pi `--mode rpc` 风格的 JSON-Lines 无头协议（`dsh-pi-agent` 桥接同款思想）。
3. **真实业务会话任务拆分（`src/task-board.ts` + `src/plugins/ecommerce-ops.ts`）**：
   - 拒绝僵化静态 Plan-and-Execute；以单循环 + Dynamic Todo + 并行只读 Tool Call + 4 条 Sub-Agent 判定法则（上下文隔离 / 独立并行 / 异构模型 / 权限沙盒）+ 高危写操作 HITL 审批门禁落地完整电商售后排障流程。

## 快速运行（Node >= 22.6，零外部依赖）

```bash
cd labs/pi-dsh-runtime-ts
npm run demo   # 完整演练 Cordis 拓扑启动 -> 并发只读 -> 中途 steer 转向 -> 隔离 Sub-Agent -> followUp -> /fork -> 插件热卸载
npm test       # 运行全套自动化测试
```
