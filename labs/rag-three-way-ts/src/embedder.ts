import type { Embedder } from "./types.ts";

/**
 * Bilingual semantic concept clusters so offline local embeddings genuinely capture
 * synonym / paraphrase similarity (e.g., "接口慢/卡顿" <-> "latency/P99超时")
 * without requiring an external API key during local development or CI tests.
 */
const SEMANTIC_CONCEPTS: ReadonlyArray<readonly string[]> = [
  ["超时", "卡顿", "慢", "延迟", "timeout", "latency", "p99", "slow", "挂起", "耗时", "响应慢"],
  ["熔断", "降级", "限流", "雪崩", "circuit", "breaker", "fallback", "throttle", "过载", "保护"],
  ["营收", "收入", "财报", "业绩", "revenue", "earnings", "quarter", "q1", "q2", "q3", "q4", "增长", "同比"],
  ["毛利", "利润", "成本", "margin", "profit", "cost", "现金流", "费用"],
  ["支付", "扣款", "清结算", "网关", "payment", "gateway", "checkout", "pay", "收单", "交易"],
  ["退款", "售后", "退货", "撤单", "refund", "return", "cancel", "冲正"],
  ["风控", "欺诈", "黑名单", "反作弊", "risk", "fraud", "audit", "拦截", "安全"],
  ["缓存", "redis", "雪崩", "穿透", "击穿", "cache", "cluster", "内存", "ttl"],
  ["权限", "隔离", "租户", "鉴权", "acl", "rbac", "tenant", "role", "越权", "机密", "薪资", "薪酬"],
  ["发布", "部署", "回滚", "灰度", "deploy", "rollback", "canary", "release", "上线"],
  ["数据库", "索引", "锁表", "慢查询", "postgres", "mysql", "sqlite", "fts5", "pgvector", "sql"],
  ["物流", "发货", "运单", "快递", "logistics", "shipment", "tracking", "拦截"],
  ["订单", "下单", "库存", "order", "inventory", "sku", "创建订单"],
  ["星辰", "xingchen", "星辰云", "云业务"],
  ["青云", "qingyun", "青云零售", "零售业务"],
  ["故障", "报错", "异常", "排查", "修复", "error", "err", "incident", "runbook", "排障"],
];

function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function normalizeVector(vec: Float32Array): Float32Array {
  let normSq = 0;
  for (let i = 0; i < vec.length; i++) {
    const v = vec[i]!;
    normSq += v * v;
  }
  if (normSq === 0) return vec;
  const inv = 1 / Math.sqrt(normSq);
  for (let i = 0; i < vec.length; i++) {
    vec[i] = vec[i]! * inv;
  }
  return vec;
}

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i]! * b[i]!;
  }
  return dot;
}

/**
 * Deterministic 256-dim dense semantic embedder for offline demos & unit tests.
 * - First 64 dims: concept-cluster semantic features (captures paraphrasing & cross-lingual semantics).
 * - Remaining 192 dims: hashed character n-grams (excluding pure opaque error-code suffixes so it
 *   faithfully exhibits real dense embedders' weakness on exact alphanumeric IDs like `ERR-50304`).
 */
export class LocalSemanticEmbedder implements Embedder {
  readonly name = "local-semantic-embedder-256d";
  readonly dimensions = 256;

  async embed(texts: string[], signal?: AbortSignal): Promise<Float32Array[]> {
    signal?.throwIfAborted();
    return texts.map((text) => this.embedOne(text));
  }

  private embedOne(raw: string): Float32Array {
    const vec = new Float32Array(this.dimensions);
    const lower = raw.toLowerCase();

    // 1. Semantic concept projections (strong signal for paraphrased meaning)
    for (let c = 0; c < SEMANTIC_CONCEPTS.length; c++) {
      const terms = SEMANTIC_CONCEPTS[c]!;
      let hits = 0;
      for (const term of terms) {
        if (lower.includes(term)) hits += 1;
      }
      if (hits > 0) {
        const w = 1.6 + Math.log1p(hits);
        const d1 = (c * 3) % 64;
        const d2 = (c * 3 + 1) % 64;
        const d3 = (c * 3 + 2) % 64;
        vec[d1] = (vec[d1] ?? 0) + w;
        vec[d2] = (vec[d2] ?? 0) + w * 0.65;
        vec[d3] = (vec[d3] ?? 0) - w * 0.35;
      }
    }

    // 2. Smooth lexical/n-gram projections into dims [64..255]
    // Strip exact digit sequences so dense vectors behave realistically like real Bi-Encoders
    // (good at topic semantics, weaker at distinguishing ERR-50304 vs ERR-50309).
    const smoothed = lower.replace(/\d+/g, "#");
    const tokens = smoothed.match(/[a-z_#]{2,}|[\u4e00-\u9fff]{2,}/g) ?? [];
    for (const tok of tokens) {
      if (/^[\u4e00-\u9fff]+$/.test(tok)) {
        for (let i = 0; i < tok.length - 1; i++) {
          const bg = tok.slice(i, i + 2);
          const idx = 64 + (fnv1aHash(bg) % 192);
          const sign = (fnv1aHash(`s:${bg}`) & 1) === 0 ? 1 : -1;
          vec[idx] = (vec[idx] ?? 0) + sign * 0.45;
        }
      } else {
        const idx = 64 + (fnv1aHash(tok) % 192);
        const sign = (fnv1aHash(`s:${tok}`) & 1) === 0 ? 1 : -1;
        vec[idx] = (vec[idx] ?? 0) + sign * 0.55;
      }
    }

    return normalizeVector(vec);
  }
}

/**
 * Production OpenAI-compatible Embeddings adapter (works with OpenAI, SiliconFlow BGE-M3,
 * DeepSeek/vLLM, Ollama). Includes AbortSignal propagation for timeout safety.
 */
export class OpenAICompatibleEmbedder implements Embedder {
  readonly name: string;
  readonly dimensions: number;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(opts: { apiKey: string; model?: string; baseUrl?: string; dimensions?: number }) {
    this.apiKey = opts.apiKey;
    this.model = opts.model ?? "text-embedding-3-small";
    this.baseUrl = (opts.baseUrl ?? "https://api.openai.com/v1").replace(/\/$/, "");
    this.dimensions = opts.dimensions ?? 1536;
    this.name = `openai-compat:${this.model}`;
  }

  async embed(texts: string[], signal?: AbortSignal): Promise<Float32Array[]> {
    const res = await fetch(`${this.baseUrl}/embeddings`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ model: this.model, input: texts }),
      signal,
    });
    if (!res.ok) {
      throw new Error(`Embedding API failed: HTTP ${res.status}`);
    }
    const payload = (await res.json()) as {
      data: Array<{ index: number; embedding: number[] }>;
    };
    const sorted = payload.data.slice().sort((a, b) => a.index - b.index);
    return sorted.map((item) => normalizeVector(Float32Array.from(item.embedding)));
  }
}
