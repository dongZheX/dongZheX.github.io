# `rag-three-way-ts` — 工业级三路召回 RAG 引擎（纯 TypeScript / 零 Python）

配套深度教程：[《工业级 RAG 实战教程（TS 版）：从传统检索、三路召回到 Anthropic 上下文检索与 Agentic RAG》](../../posts/rag-industrial-ts-guide.html)

## 核心特性（面向真实生产与面试考点）

1. **Small-to-Big（父子切片）+ Anthropic Contextual Retrieval**：
   - `src/chunker.ts` 按 Markdown 章节层级生成 `ParentChunk` 与 `ChildChunk`。
   - 入库期为每个 Child 拼接文档级上下文前缀（附带 `AnthropicContextualizer` 真实 Prompt Caching 实现与 `estimatePromptCacheSavings()` 成本测算）。
2. **真正的三路异构并发召回 + ACL 前置门禁（Pre-Filter）**：
   - **路 1（语义路）**：`src/vector-store.ts` 稠密向量检索（可插拔 `OpenAICompatibleEmbedder` / 离线 `LocalSemanticEmbedder`）。
   - **路 2（字面路）**：`src/bm25-store.ts` 基于 Node 原生 `node:sqlite` **FTS5** 的真实 BM25 引擎，内置中英文双字 N-gram + 精确错误码保留分词器（`ERR-50304`、`v2.4.1` 永不丢失）。
   - **路 3（关系路）**：`src/graph-store.ts` 实体链接（含别名）+ 2-hop BFS 子图遍历，解决跨文档多跳问题（`OrderService -> PaymentGateway -> RedisCluster-B`）。
   - **ACL Pre-Filter**：三路均在 Top-K 排序**之前**完成 `tenantId + allowedRoles + updatedAt` 过滤，杜绝 Post-Filter 导致的越权或 Top-K 饥饿。
3. **生产高可用与融合精排漏斗**：
   - `Promise.all` 并发扇出 + 每路独立 `AbortSignal.timeout` 超时熔断，单路故障优雅降级。
   - 自适应加权 **RRF**（附带反面教材 `naiveScoreSumFusion` 对比原始分直接相加的灾难）。
   - **Cross-Encoder 精排**（支持接入 Cohere / BGE-Reranker HTTP API + 本地交互式精排模拟）+ **Lost-in-the-Middle** 位置重排 + 带引用的 XML `ContextPack`。
4. **可量化离线评测闭环（`src/eval.ts`）**：
   - 一键对比 4 组消融配置的 `Recall@3`、`MRR`、`NDCG@5` 与 `ACL Violations`。

## 快速运行（需要 Node >= 22.6，零外部依赖）

```bash
cd labs/rag-three-way-ts
npm run demo   # 运行 4 个真实生产场景 + 成本测算 + 消融评测
npm run eval   # 单独运行 Recall@3 / MRR / NDCG@5 消融对比表
npm test       # 运行全套自动化测试
```
