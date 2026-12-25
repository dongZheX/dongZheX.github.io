import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estimatePromptCacheSavings } from "../src/chunker.ts";
import { ENTERPRISE_CORPUS } from "../src/corpus.ts";
import { ThreeWayRagEngine } from "../src/engine.ts";
import { runEvalSuite } from "../src/eval.ts";
import { reciprocalRankFusion } from "../src/fusion.ts";

async function createSeededEngine(useContextualPrefix = true): Promise<ThreeWayRagEngine> {
  const engine = new ThreeWayRagEngine({ chunking: { useContextualPrefix } });
  for (const doc of ENTERPRISE_CORPUS) {
    await engine.ingestDocument(doc);
  }
  return engine;
}

describe("ThreeWayRagEngine (Industrial TS RAG)", () => {
  it("recalls exact error code ERR-50304 via BM25 + RRF + Rerank", async () => {
    const engine = await createSeededEngine(true);
    try {
      const res = await engine.query({
        query: "线上报 ERR-50304 怎么处理？",
        principal: { tenantId: "acme", roles: ["eng"] },
        topK: 3,
      });
      assert.equal(res.rerankedHits[0]?.chunk.docId, "doc-runbook-err50304");
      assert.ok(res.rerankedHits[0]?.channelRanks.bm25 !== undefined, "BM25 must hit ERR-50304");
      assert.ok(res.promptContext.includes("volatile-lru"), "Parent expansion must include fix steps");
    } finally {
      engine.close();
    }
  });

  it("enforces strict multi-tenant & RBAC Pre-Filtering across ALL 3 channels", async () => {
    const engine = await createSeededEngine(true);
    try {
      // Regular engineer in tenant "acme" MUST NOT see HR confidential doc or BetaCorp doc
      const engRes = await engine.query({
        query: "P7 架构师薪酬带宽调薪细则",
        principal: { tenantId: "acme", roles: ["eng"] },
        topK: 5,
      });
      assert.equal(
        engRes.rerankedHits.some((h) => h.chunk.docId === "doc-hr-salary-secret"),
        false,
      );

      const tenantRes = await engine.query({
        query: "BetaCorp ERR-50304 私有密钥",
        principal: { tenantId: "acme", roles: ["eng"] },
        topK: 5,
      });
      assert.equal(
        tenantRes.rerankedHits.some((h) => h.chunk.docId === "doc-other-tenant"),
        false,
      );

      // HR Admin in tenant "acme" CAN see the HR doc
      const hrRes = await engine.query({
        query: "P7 架构师薪酬带宽调薪细则",
        principal: { tenantId: "acme", roles: ["hr_admin"] },
        topK: 3,
      });
      assert.equal(hrRes.rerankedHits[0]?.chunk.docId, "doc-hr-salary-secret");
    } finally {
      engine.close();
    }
  });

  it("disambiguates isolated financial chunks using Anthropic Contextual Retrieval", async () => {
    const engine = await createSeededEngine(true);
    try {
      const xingchen = await engine.query({
        query: "星辰云科技 2026年Q3 营收同比增长多少？",
        principal: { tenantId: "acme", roles: ["finance"] },
        topK: 3,
      });
      assert.equal(xingchen.rerankedHits[0]?.chunk.docId, "doc-fin-xingchen-q3");

      const qingyun = await engine.query({
        query: "青云零售集团 2026年Q3 营收同比增长多少？",
        principal: { tenantId: "acme", roles: ["finance"] },
        topK: 3,
      });
      assert.equal(qingyun.rerankedHits[0]?.chunk.docId, "doc-fin-qingyun-q3");

      // Verify Prompt Caching cost savings > 75% on large documents
      const savings = estimatePromptCacheSavings({ documentTokens: 8000, chunksPerDocument: 40 });
      assert.ok(savings.savingsPercent > 75, `Expected >75% savings, got ${savings.savingsPercent}`);
    } finally {
      engine.close();
    }
  });

  it("discovers 2-hop dependency (OrderService -> PaymentGateway -> RedisCluster-B) via Graph channel", async () => {
    const engine = await createSeededEngine(true);
    try {
      const res = await engine.query({
        query: "OrderService 下单失败和哪个缓存集群有关？",
        principal: { tenantId: "acme", roles: ["sre"] },
        topK: 3,
      });
      assert.ok(res.channelHits.graph.length > 0, "Graph channel must return multi-hop hits");
      const topDocIds = res.rerankedHits.map((h) => h.chunk.docId);
      assert.ok(
        topDocIds.includes("doc-runbook-err50304"),
        `Expected doc-runbook-err50304 via 2-hop graph, got ${topDocIds.join(", ")}`,
      );
      assert.ok(
        res.promptContext.includes("RedisCluster-B"),
        `Expected exact RedisCluster-B chunk (not sibling ERR-50301!), got:\n${res.promptContext}`,
      );
      const errHit = res.rerankedHits.find((h) => h.chunk.rawText.includes("RedisCluster-B"));
      assert.ok(
        errHit?.reasons.some((r) => r.includes("2-hop")),
        `Expected 2-hop provenance path on RedisCluster-B hit, got ${JSON.stringify(errHit?.reasons)}`,
      );
    } finally {
      engine.close();
    }
  });

  it("prevents SQL RBAC Post-Filter Top-K starvation even when 30 restricted docs match first", async () => {
    const engine = new ThreeWayRagEngine({ chunking: { useContextualPrefix: true } });
    try {
      for (let i = 0; i < 30; i++) {
        await engine.ingestDocument({
          id: `secret-doc-${i}`,
          title: `高管机密缓存规划 #${i}`,
          sourceUri: `wiki://exec/secret-${i}`,
          updatedAt: "2026-12-01",
          acl: { tenantId: "acme", allowedRoles: ["exec"] },
          content: `高管机密缓存规划方案 RedisCluster-B 预算细节 #${i}`,
        });
      }
      await engine.ingestDocument({
        id: "public-eng-doc",
        title: "研发可见缓存说明",
        sourceUri: "wiki://eng/cache-note",
        updatedAt: "2026-12-01",
        acl: { tenantId: "acme", allowedRoles: ["eng"] },
        content: "研发团队维护的 RedisCluster-B 缓存规划说明。",
      });

      const res = await engine.query({
        query: "RedisCluster-B 缓存规划",
        principal: { tenantId: "acme", roles: ["eng"] },
        enabledChannels: ["bm25"],
        useReranker: false,
        topK: 3,
      });
      assert.equal(res.rerankedHits[0]?.chunk.docId, "public-eng-doc");
    } finally {
      engine.close();
    }
  });

  it("falls back cleanly to RRF if Cross-Encoder Reranker throws or times out", async () => {
    const engine = new ThreeWayRagEngine({
      reranker: {
        name: "broken-reranker",
        async rerank() {
          throw new Error("Reranker HTTP 503");
        },
      },
    });
    try {
      for (const doc of ENTERPRISE_CORPUS) await engine.ingestDocument(doc);
      const res = await engine.query({
        query: "线上报 ERR-50304 怎么处理？",
        principal: { tenantId: "acme", roles: ["eng"] },
        topK: 3,
      });
      assert.equal(res.degraded, true);
      assert.equal(res.rerankedHits[0]?.chunk.docId, "doc-runbook-err50304");
    } finally {
      engine.close();
    }
  });

  it("degrades gracefully when one recall channel times out or errors", async () => {
    const engine = await createSeededEngine(true);
    try {
      const res = await engine.query({
        query: "线上报 ERR-50304 怎么处理？",
        principal: { tenantId: "acme", roles: ["eng"] },
        channelTimeoutMs: 30,
        simulateFailure: { graph: "timeout", dense: "error" },
        topK: 3,
      });
      assert.equal(res.degraded, true);
      assert.equal(res.channelTelemetry.find((t) => t.channel === "graph")?.status, "timeout");
      assert.equal(res.channelTelemetry.find((t) => t.channel === "dense")?.status, "error");
      assert.equal(res.channelTelemetry.find((t) => t.channel === "bm25")?.status, "ok");
      assert.equal(res.rerankedHits[0]?.chunk.docId, "doc-runbook-err50304");
    } finally {
      engine.close();
    }
  });

  it("rewards multi-channel consensus in RRF over a single noisy outlier", () => {
    const dummyChunk = (id: string) => ({
      id,
      parentId: id,
      docId: id,
      docTitle: id,
      sourceUri: id,
      sectionPath: id,
      rawText: id,
      contextPrefix: "",
      indexedText: id,
      updatedAt: "2026-12-01",
      acl: { tenantId: "t", allowedRoles: [] },
    });
    const chunkMap = new Map([
      ["doc-consensus", dummyChunk("doc-consensus")],
      ["doc-outlier", dummyChunk("doc-outlier")],
    ]);
    const fused = reciprocalRankFusion({
      chunkMap,
      weights: { dense: 1, bm25: 1, graph: 1 },
      k: 60,
      channelHits: {
        dense: [
          { chunkId: "doc-outlier", channel: "dense", rawScore: 0.99, rank: 1 },
          { chunkId: "doc-consensus", channel: "dense", rawScore: 0.85, rank: 2 },
        ],
        bm25: [
          { chunkId: "doc-consensus", channel: "bm25", rawScore: 12.1, rank: 2 },
        ],
        graph: [
          { chunkId: "doc-consensus", channel: "graph", rawScore: 0.9, rank: 3 },
        ],
      },
    });
    assert.equal(fused[0]?.chunk.id, "doc-consensus");
  });

  it("handles idempotent ingestion and clean document updates without ghost chunks", async () => {
    const engine = await createSeededEngine(true);
    try {
      const before = engine.getChunkCount();
      const skip = await engine.ingestDocument(ENTERPRISE_CORPUS[0]!);
      assert.equal(skip.skipped, true);
      assert.equal(engine.getChunkCount(), before);

      // Update doc content -> old chunks replaced cleanly
      const updated = { ...ENTERPRISE_CORPUS[0]!, content: "# 极简更新\n仅保留单一段落。" };
      const res = await engine.ingestDocument(updated);
      assert.equal(res.skipped, false);
      assert.ok(engine.getChunkCount() <= before);
    } finally {
      engine.close();
    }
  });

  it("proves Full Industrial RAG beats Naive Vector Only on Recall@3 and MRR with 0 ACL violations", async () => {
    const metrics = await runEvalSuite();
    const naive = metrics[0]!;
    const full = metrics[metrics.length - 1]!;
    assert.equal(full.aclViolations, 0);
    assert.ok(full.recallAt3 >= naive.recallAt3, `Expected full Recall@3 (${full.recallAt3}) >= naive (${naive.recallAt3})`);
    assert.ok(full.mrr > naive.mrr, `Expected full MRR (${full.mrr}) > naive (${naive.mrr})`);
    assert.equal(full.recallAt3, 1);
  });
});
