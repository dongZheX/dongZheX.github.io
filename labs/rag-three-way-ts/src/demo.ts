import { estimatePromptCacheSavings } from "./chunker.ts";
import { ENTERPRISE_CORPUS } from "./corpus.ts";
import { ThreeWayRagEngine } from "./engine.ts";
import { runEvalSuite } from "./eval.ts";

async function main(): Promise<void> {
  console.log("=== Industrial Three-Way Recall RAG Demo (TypeScript / Zero-Python) ===\n");

  const engine = new ThreeWayRagEngine({
    chunking: { useContextualPrefix: true },
  });

  let totalParents = 0;
  let totalChildren = 0;
  for (const doc of ENTERPRISE_CORPUS) {
    const stat = await engine.ingestDocument(doc);
    totalParents += stat.parentCount;
    totalChildren += stat.childCount;
  }
  console.log(
    `[Ingest] Indexed ${ENTERPRISE_CORPUS.length} docs -> ${totalParents} parent chunks, ${totalChildren} contextual child chunks.`,
  );

  // Verify idempotency (second ingest skips unchanged docs)
  const dup = await engine.ingestDocument(ENTERPRISE_CORPUS[0]!);
  console.log(`[Idempotency] Re-ingesting "${dup.docId}" -> skipped=${dup.skipped}\n`);

  // Scenario 1: Exact Error Code (BM25 dominates)
  const q1 = await engine.query({
    query: "线上报 ERR-50304 怎么处理？",
    principal: { tenantId: "acme", roles: ["eng"] },
    topK: 3,
  });
  console.log("--- Scenario 1: 精确错误码检索 (ERR-50304) ---");
  console.log("Intent Tags:", q1.intentTags, "| Weights:", q1.appliedWeights);
  console.log("Top-1:", q1.rerankedHits[0]?.chunk.docTitle, "| Score:", q1.rerankedHits[0]?.rerankScore);
  console.log("Channels:", q1.rerankedHits[0]?.channelRanks, "\n");

  // Scenario 2: Anthropic Contextual Retrieval Disambiguation
  const q2 = await engine.query({
    query: "星辰云科技 2026 Q3 营收同比增长多少？",
    principal: { tenantId: "acme", roles: ["eng"] },
    topK: 2,
  });
  console.log("--- Scenario 2: Anthropic Contextual Retrieval 孤立切片消歧 ---");
  console.log("Top-1:", q2.rerankedHits[0]?.chunk.docTitle, "| Score:", q2.rerankedHits[0]?.rerankScore);
  console.log("Prepended Context:", q2.rerankedHits[0]?.chunk.contextPrefix.trim());

  const cacheCalc = estimatePromptCacheSavings({
    documentTokens: 8000,
    chunksPerDocument: 40,
  });
  console.log(
    `Prompt Caching 成本对比 (8k token 文档 / 40 切片): 无缓存 $${cacheCalc.withoutCacheUsd.toFixed(4)} -> 有缓存 $${cacheCalc.withCacheUsd.toFixed(4)} (节省 ${cacheCalc.savingsPercent.toFixed(1)}%)\n`,
  );

  // Scenario 3: Multi-hop Graph Recall
  const q3 = await engine.query({
    query: "OrderService 下单失败和哪个缓存集群有关？",
    principal: { tenantId: "acme", roles: ["sre"] },
    topK: 3,
  });
  console.log("--- Scenario 3: 跨文档 2-hop 知识图谱召回 ---");
  for (const hit of q3.rerankedHits.slice(0, 2)) {
    console.log(`- ${hit.chunk.docTitle} (${hit.chunk.sectionPath}) | rerank=${hit.rerankScore}`);
    console.log(`  Reasons: ${hit.reasons.join(" ; ")}`);
  }
  console.log("");

  // Scenario 4: Fault Tolerance — Graph Channel Timeout Degradation
  const q4 = await engine.query({
    query: "线上报 ERR-50304 怎么处理？",
    principal: { tenantId: "acme", roles: ["eng"] },
    channelTimeoutMs: 40,
    simulateFailure: { graph: "timeout" },
    topK: 2,
  });
  console.log("--- Scenario 4: 单路超时优雅降级 (Promise.allSettled + AbortSignal.timeout) ---");
  console.log("Degraded:", q4.degraded, "| Telemetry:", q4.channelTelemetry);
  console.log("Still served Top-1:", q4.rerankedHits[0]?.chunk.docTitle, "\n");

  engine.close();

  // Ablation benchmark
  const report = await runEvalSuite();
  console.log("--- Ablation Benchmark ---");
  console.table(report);
}

await main();
