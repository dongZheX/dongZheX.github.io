import type {
  ChannelHit,
  ChildChunk,
  ContextBlock,
  FusedCandidate,
  ParentChunk,
  RecallChannel,
  RerankedHit,
  Reranker,
} from "./types.ts";

/**
 * Reciprocal Rank Fusion (RRF):
 *   RRF(d) = sum_{c in channels} weight_c / (k + rank_c(d))
 *
 * Why RRF instead of summing raw scores?
 *   Dense cosine lives in [0, 1], BM25 lives in [0, 30+], Graph hop scores live in [0.3, 2.5].
 *   Directly summing raw scores lets BM25 completely crush Dense & Graph!
 *   RRF converts every channel to scale-invariant rank reciprocals where consensus across
 *   multiple channels beats a noisy outlier in a single channel.
 */
export function reciprocalRankFusion(params: {
  channelHits: Record<RecallChannel, ChannelHit[]>;
  chunkMap: Map<string, ChildChunk>;
  weights: Record<RecallChannel, number>;
  k?: number;
}): FusedCandidate[] {
  const k = params.k ?? 60;
  const acc = new Map<string, FusedCandidate>();

  const channels: RecallChannel[] = ["dense", "bm25", "graph"];
  for (const ch of channels) {
    const hits = params.channelHits[ch] ?? [];
    const weight = params.weights[ch] ?? 1.0;
    for (const hit of hits) {
      const chunk = params.chunkMap.get(hit.chunkId);
      if (!chunk) continue;

      let item = acc.get(hit.chunkId);
      if (!item) {
        item = {
          chunk,
          rrfScore: 0,
          channelRanks: {},
          channelRawScores: {},
          reasons: [],
        };
        acc.set(hit.chunkId, item);
      }

      item.rrfScore += weight / (k + hit.rank);
      item.channelRanks[ch] = hit.rank;
      item.channelRawScores[ch] = hit.rawScore;
      if (hit.reason) item.reasons.push(`[${ch}#${hit.rank}] ${hit.reason}`);
    }
  }

  return Array.from(acc.values())
    .map((item) => ({ ...item, rrfScore: Number(item.rrfScore.toFixed(6)) }))
    .sort((a, b) => b.rrfScore - a.rrfScore);
}

/**
 * Anti-pattern helper for educational & ablation comparison:
 * Shows why naively summing unnormalized raw scores (Cosine + BM25 + Graph) breaks ranking.
 */
export function naiveScoreSumFusion(params: {
  channelHits: Record<RecallChannel, ChannelHit[]>;
  chunkMap: Map<string, ChildChunk>;
}): FusedCandidate[] {
  const acc = new Map<string, FusedCandidate>();
  const channels: RecallChannel[] = ["dense", "bm25", "graph"];

  for (const ch of channels) {
    for (const hit of params.channelHits[ch] ?? []) {
      const chunk = params.chunkMap.get(hit.chunkId);
      if (!chunk) continue;
      let item = acc.get(hit.chunkId);
      if (!item) {
        item = {
          chunk,
          rrfScore: 0,
          channelRanks: {},
          channelRawScores: {},
          reasons: [],
        };
        acc.set(hit.chunkId, item);
      }
      item.rrfScore += hit.rawScore; // BUG on purpose: incompatible score scales!
      item.channelRanks[ch] = hit.rank;
      item.channelRawScores[ch] = hit.rawScore;
      if (hit.reason) item.reasons.push(`[${ch}] ${hit.reason}`);
    }
  }
  return Array.from(acc.values()).sort((a, b) => b.rrfScore - a.rrfScore);
}

function extractMatchUnits(text: string): string[] {
  const lower = text.toLowerCase();
  const units = new Set<string>();
  for (const code of lower.match(/[a-z][a-z0-9]*(?:[-_.:/][a-z0-9]+)+/g) ?? []) {
    units.add(code);
  }
  for (const w of lower.match(/[a-z0-9]{2,}/g) ?? []) {
    units.add(w);
  }
  for (const run of lower.match(/[\u4e00-\u9fff]+/g) ?? []) {
    if (run.length <= 2) {
      units.add(run);
    } else {
      for (let i = 0; i < run.length - 1; i++) {
        units.add(run.slice(i, i + 2));
      }
    }
  }
  return Array.from(units);
}

/**
 * Local Cross-Encoder simulator:
 * Unlike a Bi-Encoder (which embeds query & doc independently), a Cross-Encoder attends
 * jointly across (query, candidate_text) pairs to capture exact code matches, entity alignment
 * in contextual headers, term coverage, and multi-channel consensus.
 */
export class LocalCrossEncoderReranker implements Reranker {
  readonly name = "local-cross-encoder-reranker";

  async rerank(
    query: string,
    candidates: FusedCandidate[],
    topK: number,
  ): Promise<Array<{ chunkId: string; score: number }>> {
    const qLower = query.toLowerCase();
    const qUnits = extractMatchUnits(query);
    const exactCodes = qLower.match(/[a-z][a-z0-9]*(?:[-_.:/][a-z0-9]+)+/g) ?? [];

    const scored = candidates.map((cand) => {
      const fullText = cand.chunk.indexedText.toLowerCase();
      const rawText = cand.chunk.rawText.toLowerCase();
      const prefixText = cand.chunk.contextPrefix.toLowerCase();

      // 1. Joint token coverage ratio (query <-> full contextualized chunk)
      let covered = 0;
      let rawCovered = 0;
      for (const u of qUnits) {
        if (fullText.includes(u)) covered += 1;
        if (rawText.includes(u)) rawCovered += 1;
      }
      const coverage = qUnits.length > 0 ? covered / qUnits.length : 0;
      const rawCoverage = qUnits.length > 0 ? rawCovered / qUnits.length : 0;

      // 2. Exact code / identifier match bonus (crucial in enterprise tech/legal RAG)
      let exactBonus = 0;
      for (const code of exactCodes) {
        if (fullText.includes(code)) exactBonus += 0.45;
      }

      // 3. Contextual header alignment (rewards Anthropic Contextual Retrieval disambiguation!)
      let contextAlign = 0;
      if (prefixText) {
        for (const u of qUnits) {
          if (u.length >= 2 && prefixText.includes(u)) contextAlign += 0.08;
        }
        contextAlign = Math.min(0.32, contextAlign);
      }

      // 4. Multi-channel agreement prior (smoothly combines RRF signal with cross-attention)
      const channelCount = Object.keys(cand.channelRanks).length;
      const consensusBonus = (channelCount - 1) * 0.08 + Math.min(0.25, cand.rrfScore * 6.5);

      const rawScore =
        coverage * 0.48 +
        rawCoverage * 0.14 +
        exactBonus +
        contextAlign +
        consensusBonus;

      // Sigmoid-like bounded relevance score in (0, 1)
      const score = 1 / (1 + Math.exp(-(rawScore * 3.4 - 1.35)));
      return { chunkId: cand.chunk.id, score: Number(score.toFixed(4)) };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}

/**
 * Production HTTP Reranker adapter (compatible with Cohere Rerank v2, Jina Reranker,
 * and self-hosted BGE-Reranker / vLLM `/rerank` endpoints).
 */
export class HttpCrossEncoderReranker implements Reranker {
  readonly name: string;
  private readonly endpoint: string;
  private readonly apiKey: string;
  private readonly model: string;

  constructor(opts: { endpoint: string; apiKey: string; model?: string }) {
    this.endpoint = opts.endpoint;
    this.apiKey = opts.apiKey;
    this.model = opts.model ?? "rerank-v3.5";
    this.name = `http-reranker:${this.model}`;
  }

  async rerank(
    query: string,
    candidates: FusedCandidate[],
    topK: number,
    signal?: AbortSignal,
  ): Promise<Array<{ chunkId: string; score: number }>> {
    const res = await fetch(this.endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.apiKey}`,
      },
      signal,
      body: JSON.stringify({
        model: this.model,
        query,
        top_n: topK,
        documents: candidates.map((c) => c.chunk.indexedText),
      }),
    });
    if (!res.ok) {
      throw new Error(`Rerank API failed: HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      results: Array<{ index: number; relevance_score: number }>;
    };
    return data.results.map((r) => ({
      chunkId: candidates[r.index]!.chunk.id,
      score: Number(r.relevance_score.toFixed(4)),
    }));
  }
}

/**
 * Deduplicates child hits by ParentChunk (Small-to-Big expansion), applies
 * Lost-in-the-Middle reordering (highest relevance at TOP and BOTTOM of context window,
 * lower-ranked items in the middle), and respects a strict character/token budget.
 */
export function assembleContextPack(
  reranked: RerankedHit[],
  maxContextChars = 4200,
): { blocks: ContextBlock[]; promptContext: string } {
  // 1. Small-to-Big: deduplicate by parentId keeping the highest-scoring hit per parent
  const byParent = new Map<string, RerankedHit>();
  for (const hit of reranked) {
    const prev = byParent.get(hit.parentChunk.id);
    if (!prev || hit.rerankScore > prev.rerankScore) {
      byParent.set(hit.parentChunk.id, hit);
    }
  }
  const uniqueParents = Array.from(byParent.values()).sort((a, b) => b.rerankScore - a.rerankScore);

  // 2. Budget trim
  const kept: RerankedHit[] = [];
  let usedChars = 0;
  for (const item of uniqueParents) {
    const len = item.parentChunk.content.length + 120;
    if (kept.length > 0 && usedChars + len > maxContextChars) break;
    kept.push(item);
    usedChars += len;
  }

  // 3. Lost-in-the-Middle ordering: [0, 2, 4, ..., 5, 3, 1] puts #1 at start and #2 at end
  const left: RerankedHit[] = [];
  const right: RerankedHit[] = [];
  kept.forEach((item, idx) => {
    if (idx % 2 === 0) left.push(item);
    else right.unshift(item);
  });
  const ordered = [...left, ...right];

  const blocks: ContextBlock[] = ordered.map((item, idx) => ({
    citationId: `S${idx + 1}`,
    docId: item.parentChunk.docId,
    docTitle: item.parentChunk.docTitle,
    sectionPath: item.parentChunk.sectionPath,
    sourceUri: item.parentChunk.sourceUri,
    rerankScore: item.rerankScore,
    rrfScore: item.rrfScore,
    channels: Object.keys(item.channelRanks) as RecallChannel[],
    text: item.parentChunk.content,
  }));

  const escXml = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const promptContext = blocks
    .map(
      (b) =>
        `<source id="${escXml(b.citationId)}" doc="${escXml(b.docTitle)}" section="${escXml(b.sectionPath)}" uri="${escXml(b.sourceUri)}" score="${b.rerankScore}">\n${escXml(b.text)}\n</source>`,
    )
    .join("\n\n");

  return { blocks, promptContext };
}
