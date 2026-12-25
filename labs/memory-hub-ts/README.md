# `memory-hub-ts` — 高可用工业级 Local-First Agent MemoryHub（纯 TypeScript + HTTP HA + MCP）

配套深度教程：[《Agent Memory 工业级实战（TS 版）：从短期上下文、遗忘曲线到高可用 MemoryHub 与 MCP 记忆中枢》](../../posts/agent-memory-hub-ts-guide.html)

## 高可用（HA）与安全治理架构亮点

1. **崩溃安全的原子落盘 Markdown 唯一真理源（`src/markdown-store.ts`）**：
   - 采用 `.tmp.<pid>.<rand>` → `fsyncSync()` → 原子 `renameSync()` 落盘 `items/mem-*.md`，断电/崩溃绝不产生半截损坏文件；
   - 支持**乐观并发控制（CAS `version` / `expectedVersion`）**，多 Agent 并发写冲突精准抛出 `VersionConflictError`（HTTP `409 Conflict`）。
2. **SQLite WAL 并发投影 + `/readyz` 自动自愈重建（`src/index-engine.ts` + `src/hub.ts`）**：
   - 文件模式自动开启 `PRAGMA journal_mode = WAL; synchronous = NORMAL; busy_timeout = 5000`；
   - SQL 层 `json_each` 严格执行 **Tenant / Project / Fail-Closed Private Pre-Filter**，杜绝跨租户 Top-K 饥饿；
   - `/readyz` 探针自动比对 Markdown 源文件数与 SQLite 索引数，发现漂移立即触发全量自愈重建。
3. **写时 + 读时双检 ContextFirewall（`src/firewall.ts`）**：
   - **写时脱敏**：API Key / Token / 手机号在落盘 Markdown 前即完成脱敏（明文永不进 Git）；
   - **写时隔离**：疑似 Prompt Injection 直接进入 `status: "quarantined"`，绝不允许覆盖合法记忆（防 SUPERSEDE DoS）；
   - **读时防逃逸**：XML 严格转义输出 `<memory_context_pack>`。
4. **真·双时间轴冲突消解（`src/consolidation.ts`）**：
   - 同时维护**事件生效时间轴**（`validFrom` / `validUntil`）与**系统事务时间轴**（`createdAt` / `expiredAt`），且 `asOf` 历史审计查询严格只读不污染状态。
5. **高可用弹性与容灾（`src/ha-resilience.ts` + `src/http-server.ts`）**：
   - 写操作 **`Idempotency-Key`** 幂等去重；
   - 每路召回独立 **CircuitBreaker**（`CLOSED → OPEN → HALF_OPEN` 单探测锁），向量/Hopfield 异常自动降级到 BM25；
   - **SHA-256 校验快照导出与恢复**（`/v1/snapshot` & `/v1/restore`）；
   - 零依赖 HTTP HA 服务（`/healthz`、`/readyz`、`/metrics` Prometheus 指标）+ **加固版 MCP JSON-RPC 2.0 stdio Server**。

## 快速运行（Node >= 22.18 原生直跑，零外部依赖）

```bash
cd labs/memory-hub-ts
npm test        # 10 项全套单测（原子落盘、Pre-Filter、写时脱敏隔离、双时间轴、归一化 MMR、熔断、HTTP HA、MCP）
npm run demo    # 全链路演示 + 实时 HTTP /readyz & /metrics 输出
npm run serve   # 启动本地高可用 HTTP API 服务 (默认 127.0.0.1:4321)
npm run mcp     # 启动标准 MCP JSON-RPC 2.0 stdio Server（可直接接入 Claude Code / Cursor / Codex）
```
