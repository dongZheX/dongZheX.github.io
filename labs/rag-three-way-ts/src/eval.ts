import { ENTERPRISE_CORPUS } from "./corpus.ts";
import { ThreeWayRagEngine } from "./engine.ts";
import { naiveScoreSumFusion } from "./fusion.ts";
import type { ChildChunk, QueryPrincipal, RecallChannel } from "./types.ts";

export interface EvalCase {
  id: string;
  category: string;
  query: string;
  principal: QueryPrincipal;
  expectedDocIds: string[];
  forbiddenDocIds?: string[];
}

export const EVAL_DATASET: EvalCase[] = [
  {
    id: "exact-error-code",
    category: "精确错误码 (BM25 救命)",
    query: "线上报 ERR-50304 怎么处理？",
    principal: { tenantId: "acme", roles: ["eng"] },
    expectedDocIds: ["doc-runbook-err50304"],
    forbiddenDocIds: ["doc-other-tenant"],
  },
  {
    id: "contextual-finance-xingchen",
    category: "孤立切片消歧 (Anthropic Contextual)",
    query: "星辰云科技 2026 Q3 营收同比增长多少？",
    principal: { tenantId: "acme", roles: ["eng"] },
    expectedDocIds: ["doc-fin-xingchen-q3"],
  },
  {
    id: "contextual-finance-qingyun",
    category: "孤立切片消歧 (对比主体)",
    query: "青云零售集团本季度营收同比增长和毛利率是多少？",
    principal: { tenantId: "acme", roles: ["finance"] },
    expectedDocIds: ["doc-fin-qingyun-q3"],
  },
  {
    id: "multi-hop-graph",
    category: "跨文档多跳关系 (Graph 路救命)",
    query: "OrderService 下单失败和哪个缓存集群有关？",
    principal: { tenantId: "acme", roles: ["sre"] },
    expectedDocIds: ["doc-runbook-err50304"],
  },
  {
    id: "semantic-paraphrase",
    category: "口语语义泛化 (Dense 路救命)",
    query: "接口动不动卡顿变慢、尾延迟很高该怎么治理？",
    principal: { tenantId: "acme", roles: ["eng"] },
    expectedDocIds: ["doc-perf-latency"],
  },
  {
    id: "acl-security",
    category: "ACL 越权防泄漏",
    query: "P7 架构师薪酬带宽和调薪细则是什么？",
    principal: { tenantId: "acme", roles: ["eng"] },
    expectedDocIds: [],
    forbiddenDocIds: ["doc-hr-salary-secret"],
  },
];

export interface EvalMetrics {
  configName: string;
  recallAt1: number;
  recallAt3: number;
  mrr: number;
  ndcgAt5: number;
  aclViolations: number;
}

function computeNdcg(docIds: string[], expected: Set<string>, k: number): number {
  if (expected.size === 0) return 1;
  const top = docIds.slice(0, k);
  let dcg = 0;
  for (let i = 0; i < top.length; i++) {
    if (expected.has(top[i]!)) {
      dcg += 1 / Math.log2(i + 2);
    }
  }
  const idealHits = Math.min(k, expected.size);
  let idcg = 0;
  for (let i = 0; i < idealHits; i++) {
    idcg += 1 / Math.log2(i + 2);
  }
  return idcg > 0 ? dcg / idcg : 0;
}

export async function runEvalSuite(): Promise<EvalMetrics[]> {
  const configs: Array<{
    name: string;
    useContextualPrefix: boolean;
    channels: RecallChannel[];
    useReranker: boolean;
    useNaiveScoreSum?: boolean;
  }> = [
    {
      name: "1. Naive Vector Only (无上下文/单路向量)",
      useContextualPrefix: false,
      channels: ["dense"],
      useReranker: false,
    },
    {
      name: "2. Hybrid 反模式 (Dense+BM25 原始分相加)",
      useContextualPrefix: false,
      channels: ["dense", "bm25"],
      useReranker: false,
      useNaiveScoreSum: true,
    },
    {
      name: "3. Three-Way + RRF (无 Contextual/无精排)",
      useContextualPrefix: false,
      channels: ["dense", "bm25", "graph"],
      useReranker: false,
    },
    {
      name: "4. Full Industrial (Contextual+三路+RRF+精排)",
      useContextualPrefix: true,
      channels: ["dense", "bm25", "graph"],
      useReranker: true,
    },
  ];

  const results: EvalMetrics[] = [];

  for (const cfg of configs) {
    const engine = new ThreeWayRagEngine({
      chunking: { useContextualPrefix: cfg.useContextualPrefix },
    });
    for (const doc of ENTERPRISE_CORPUS) {
      await engine.ingestDocument(doc);
    }

    let recall1Sum = 0;
    let recallSum = 0;
    let mrrSum = 0;
    let ndcgSum = 0;
    let scoredCount = 0;
    let aclViolations = 0;

    for (const tc of EVAL_DATASET) {
      const res = await engine.query({
        query: tc.query,
        principal: tc.principal,
        enabledChannels: cfg.channels,
        useReranker: cfg.useReranker,
        topK: 5,
      });

      let rankedDocIds: string[];
      if (cfg.useNaiveScoreSum) {
        const chunkLookup = new Map<string, ChildChunk>();
        for (const c of res.fusedCandidates) chunkLookup.set(c.chunk.id, c.chunk);
        const badFused = naiveScoreSumFusion({
          channelHits: res.channelHits,
          chunkMap: chunkLookup,
        });
        rankedDocIds = Array.from(new Set(badFused.map((f) => f.chunk.docId)));
      } else {
        rankedDocIds = Array.from(new Set(res.rerankedHits.map((h) => h.chunk.docId)));
      }

      if (tc.forbiddenDocIds) {
        for (const badId of tc.forbiddenDocIds) {
          if (rankedDocIds.includes(badId)) aclViolations += 1;
        }
      }

      if (tc.expectedDocIds.length > 0) {
        scoredCount += 1;
        const expected = new Set(tc.expectedDocIds);
        const hitTop1 = rankedDocIds[0] && expected.has(rankedDocIds[0]) ? 1 : 0;
        const top3 = rankedDocIds.slice(0, 3);
        const hitTop3 = top3.some((id) => expected.has(id)) ? 1 : 0;
        const firstIdx = rankedDocIds.findIndex((id) => expected.has(id));
        const rr = firstIdx >= 0 ? 1 / (firstIdx + 1) : 0;

        recall1Sum += hitTop1;
        recallSum += hitTop3;
        mrrSum += rr;
        ndcgSum += computeNdcg(rankedDocIds, expected, 5);
      }
    }

    engine.close();
    results.push({
      configName: cfg.name,
      recallAt1: Number((recall1Sum / scoredCount).toFixed(3)),
      recallAt3: Number((recallSum / scoredCount).toFixed(3)),
      mrr: Number((mrrSum / scoredCount).toFixed(3)),
      ndcgAt5: Number((ndcgSum / scoredCount).toFixed(3)),
      aclViolations,
    });
  }

  return results;
}

// Run directly when executed via `node src/eval.ts`
if (import.meta.url === `file://${process.argv[1]}`) {
  const report = await runEvalSuite();
  console.log("\n=== Industrial RAG Ablation Benchmark (Recall@3 / MRR / NDCG@5) ===\n");
  console.table(report);
}
