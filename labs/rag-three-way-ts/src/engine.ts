import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { SqliteBm25Store } from "./bm25-store.ts";
import { buildParentChildChunks, DeterministicContextualizer } from "./chunker.ts";
import type { ChunkingConfig } from "./chunker.ts";
import { LocalSemanticEmbedder } from "./embedder.ts";
import { assembleContextPack, LocalCrossEncoderReranker, reciprocalRankFusion } from "./fusion.ts";
import { EntityGraphStore } from "./graph-store.ts";
import type {
  ChannelHit,
  ChannelTelemetry,
  ChildChunk,
  Contextualizer,
  Embedder,
  ParentChunk,
  QueryOptions,
  QueryResponse,
  RecallChannel,
  RerankedHit,
  Reranker,
  SourceDocument,
} from "./types.ts";
import { InMemoryVectorStore } from "./vector-store.ts";

export interface RagEngineConfig {
  embedder?: Embedder;
  contextualizer?: Contextualizer;
  reranker?: Reranker;
  chunking?: ChunkingConfig;
  sqlitePath?: string;
}

/**
 * Lightweight query analyzer that adapts RRF weights based on query shape:
 * - Exact error codes / version strings -> boost BM25 lexical channel.
 * - Relationship / dependency questions -> boost Entity Graph channel.
 * - Paraphrased conceptual queries -> keep balanced semantic + lexical + graph weights.
 */
function analyzeQueryIntent(query: string): {
  tags: string[];
  weights: Record<RecallChannel, number>;
} {
  const tags: string[] = [];
  const weights: Record<RecallChannel, number> = { dense: 1.0, bm25: 1.0, graph: 1.0 };

  if (/[A-Za-z]{2,}[-_][0-9]{2,}|v\d+\.\d+/i.test(query)) {
    tags.push("exact_identifier");
    weights.bm25 = 1.45;
  }
  if (/依赖|下游|上游|关联|影响|哪个.*集群|链路|调用|关系/.test(query)) {
    tags.push("multi_hop_relation");
    weights.graph = 1.4;
  }
  if (/为什么|怎么|原理|优化|对比|策略|增长|财报/.test(query)) {
    tags.push("semantic_concept");
    weights.dense = 1.15;
  }
  if (tags.length === 0) tags.push("general");
  return { tags, weights };
}

async function runWithTimeout<T>(
  channel: RecallChannel,
  timeoutMs: number,
  fn: (signal: AbortSignal) => Promise<T>,
  simulatedFailure?: "timeout" | "error",
): Promise<{ result?: T; telemetry: ChannelTelemetry }> {
  const start = performance.now();
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const abortPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${channel} timeout after ${timeoutMs}ms`);
      controller.abort(err);
      reject(err);
    }, timeoutMs);
  });

  try {
    if (simulatedFailure === "error") {
      throw new Error(`Simulated upstream ${channel} outage`);
    }
    const workPromise =
      simulatedFailure === "timeout"
        ? new Promise<T>(() => {}) // intentionally never resolves; raced cleanly against abortPromise!
        : fn(controller.signal);

    const result = await Promise.race([workPromise, abortPromise]);
    const latencyMs = Number((performance.now() - start).toFixed(2));
    return {
      result,
      telemetry: {
        channel,
        status: "ok",
        latencyMs,
        hitCount: Array.isArray(result) ? result.length : 0,
      },
    };
  } catch (err) {
    const latencyMs = Number((performance.now() - start).toFixed(2));
    const isTimeout = controller.signal.aborted || String(err).includes("timeout");
    return {
      telemetry: {
        channel,
        status: isTimeout ? "timeout" : "error",
        latencyMs,
        hitCount: 0,
        errorMessage: err instanceof Error ? err.message : String(err),
      },
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Industrial Three-Way Recall RAG Engine:
 *   Ingestion: Content-Hash Idempotency -> Small-to-Big Parent/Child -> Anthropic Contextual Prefix
 *              -> Tri-Store Indexing (Dense Vector + SQLite FTS5 BM25 + Entity Knowledge Graph)
 *   Query:     ACL Pre-Filter + Parallel Promise.allSettled Fan-Out (with timeout degradation)
 *              -> Weighted RRF -> Cross-Encoder Rerank -> Parent Expansion -> Lost-in-the-Middle Pack
 */
export class ThreeWayRagEngine {
  private readonly embedder: Embedder;
  private readonly contextualizer: Contextualizer;
  private readonly reranker: Reranker;
  private readonly chunking: ChunkingConfig;
  private readonly vectorStore = new InMemoryVectorStore();
  private readonly bm25Store: SqliteBm25Store;
  private readonly graphStore = new EntityGraphStore();

  private readonly parentMap = new Map<string, ParentChunk>();
  private readonly chunkMap = new Map<string, ChildChunk>();
  private readonly docHashes = new Map<string, string>();

  constructor(config: RagEngineConfig = {}) {
    this.embedder = config.embedder ?? new LocalSemanticEmbedder();
    this.contextualizer = config.contextualizer ?? new DeterministicContextualizer();
    this.reranker = config.reranker ?? new LocalCrossEncoderReranker();
    this.chunking = config.chunking ?? { useContextualPrefix: true };
    this.bm25Store = new SqliteBm25Store(config.sqlitePath ?? ":memory:");
  }

  /**
   * Idempotent document ingestion:
   * Computes SHA-256 content hash; skips re-embedding if unchanged, cleanly replaces
   * old parent/child chunks across all 3 stores if updated.
   */
  async ingestDocument(doc: SourceDocument): Promise<{
    docId: string;
    skipped: boolean;
    parentCount: number;
    childCount: number;
  }> {
    const hash = createHash("sha256")
      .update(
        JSON.stringify({
          title: doc.title,
          updatedAt: doc.updatedAt,
          acl: doc.acl,
          content: doc.content,
          entities: doc.entities,
          relations: doc.relations,
          metadata: doc.metadata,
        }),
      )
      .digest("hex");

    if (this.docHashes.get(doc.id) === hash) {
      return { docId: doc.id, skipped: true, parentCount: 0, childCount: 0 };
    }

    // Remove stale versions from all 3 stores before re-inserting (no ghost chunks!)
    this.deleteDocument(doc.id);

    const { parents, children } = await buildParentChildChunks(
      doc,
      this.contextualizer,
      this.chunking,
    );

    const vectors = await this.embedder.embed(children.map((c) => c.indexedText));

    for (const p of parents) this.parentMap.set(p.id, p);
    for (const c of children) this.chunkMap.set(c.id, c);

    this.vectorStore.upsert(children, vectors);
    this.bm25Store.upsert(children);
    this.graphStore.indexDocument(doc.id, children, doc.entities, doc.relations);
    this.docHashes.set(doc.id, hash);

    return {
      docId: doc.id,
      skipped: false,
      parentCount: parents.length,
      childCount: children.length,
    };
  }

  deleteDocument(docId: string): void {
    for (const [id, p] of this.parentMap) {
      if (p.docId === docId) this.parentMap.delete(id);
    }
    for (const [id, c] of this.chunkMap) {
      if (c.docId === docId) this.chunkMap.delete(id);
    }
    this.vectorStore.deleteByDocId(docId);
    this.bm25Store.deleteByDocId(docId);
    this.graphStore.deleteByDocId(docId);
    this.docHashes.delete(docId);
  }

  async query(opts: QueryOptions): Promise<QueryResponse> {
    const t0 = performance.now();
    const topK = opts.topK ?? 5;
    const perChannelTopK = opts.perChannelTopK ?? 12;
    const rrfK = opts.rrfK ?? 60;
    const timeoutMs = opts.channelTimeoutMs ?? 300;
    const enabled = new Set<RecallChannel>(opts.enabledChannels ?? ["dense", "bm25", "graph"]);

    const intent = analyzeQueryIntent(opts.query);
    const appliedWeights: Record<RecallChannel, number> = {
      dense: opts.channelWeights?.dense ?? intent.weights.dense,
      bm25: opts.channelWeights?.bm25 ?? intent.weights.bm25,
      graph: opts.channelWeights?.graph ?? intent.weights.graph,
    };

    const runChannel = async (ch: RecallChannel): Promise<{ hits: ChannelHit[]; telemetry: ChannelTelemetry }> => {
      if (!enabled.has(ch)) {
        return {
          hits: [],
          telemetry: { channel: ch, status: "disabled", latencyMs: 0, hitCount: 0 },
        };
      }

      const simFail = opts.simulateFailure?.[ch];
      const wrapped = await runWithTimeout<ChannelHit[]>(
        ch,
        timeoutMs,
        async (signal) => {
          if (ch === "dense") {
            const [qVec] = await this.embedder.embed([opts.query], signal);
            return this.vectorStore.search(qVec!, opts.principal, perChannelTopK, opts.minUpdatedAt);
          }
          if (ch === "bm25") {
            return this.bm25Store.search(opts.query, opts.principal, perChannelTopK, opts.minUpdatedAt);
          }
          return this.graphStore.search(opts.query, opts.principal, perChannelTopK, opts.minUpdatedAt);
        },
        simFail,
      );

      return { hits: wrapped.result ?? [], telemetry: wrapped.telemetry };
    };

    // TRUE PARALLEL FAN-OUT via Promise.allSettled: latency = max(dense, bm25, graph), NOT sum!
    const settled = await Promise.allSettled([
      runChannel("dense"),
      runChannel("bm25"),
      runChannel("graph"),
    ]);

    const unpack = (idx: number, ch: RecallChannel) => {
      const s = settled[idx]!;
      if (s.status === "fulfilled") return s.value;
      return {
        hits: [] as ChannelHit[],
        telemetry: {
          channel: ch,
          status: "error" as const,
          latencyMs: 0,
          hitCount: 0,
          errorMessage: String(s.reason),
        },
      };
    };

    const denseRes = unpack(0, "dense");
    const bm25Res = unpack(1, "bm25");
    const graphRes = unpack(2, "graph");

    const channelHits: Record<RecallChannel, ChannelHit[]> = {
      dense: denseRes.hits,
      bm25: bm25Res.hits,
      graph: graphRes.hits,
    };
    const channelTelemetry = [denseRes.telemetry, bm25Res.telemetry, graphRes.telemetry];
    let degraded = channelTelemetry.some((t) => t.status === "timeout" || t.status === "error");

    // Stage 2: Weighted RRF Fusion
    const fusedCandidates = reciprocalRankFusion({
      channelHits,
      chunkMap: this.chunkMap,
      weights: appliedWeights,
      k: rrfK,
    });

    // Stage 3: Cross-Encoder Reranking with timeout & automatic RRF fallback!
    const rerankPool = fusedCandidates.slice(0, Math.max(topK * 4, 20));
    const useReranker = opts.useReranker ?? true;
    const rerankedHits: RerankedHit[] = [];

    const fallbackToRrf = () => {
      for (const cand of rerankPool.slice(0, topK)) {
        const parentChunk = this.parentMap.get(cand.chunk.parentId);
        if (!parentChunk) continue;
        rerankedHits.push({ ...cand, rerankScore: cand.rrfScore, parentChunk });
      }
    };

    if (useReranker && rerankPool.length > 0) {
      const rrCtrl = new AbortController();
      let rrTimer: ReturnType<typeof setTimeout> | undefined;
      try {
        const rrTimeout = new Promise<never>((_r, reject) => {
          rrTimer = setTimeout(() => {
            const err = new Error(`Reranker timeout after ${timeoutMs}ms`);
            rrCtrl.abort(err);
            reject(err);
          }, timeoutMs);
        });
        const scores = await Promise.race([
          this.reranker.rerank(opts.query, rerankPool, topK, rrCtrl.signal),
          rrTimeout,
        ]);
        const candById = new Map(rerankPool.map((c) => [c.chunk.id, c]));
        for (const s of scores) {
          const cand = candById.get(s.chunkId);
          if (!cand) continue;
          const parentChunk = this.parentMap.get(cand.chunk.parentId);
          if (!parentChunk) continue;
          rerankedHits.push({ ...cand, rerankScore: s.score, parentChunk });
        }
      } catch {
        degraded = true;
        fallbackToRrf();
      } finally {
        if (rrTimer) clearTimeout(rrTimer);
      }
    } else {
      fallbackToRrf();
    }

    // Stage 4: Small-to-Big Parent Assembly + Lost-in-the-Middle Ordering
    const { blocks, promptContext } = assembleContextPack(rerankedHits, opts.maxContextChars);

    return {
      query: opts.query,
      intentTags: intent.tags,
      appliedWeights,
      channelTelemetry,
      degraded,
      channelHits,
      fusedCandidates,
      rerankedHits,
      contextBlocks: blocks,
      promptContext,
      totalLatencyMs: Number((performance.now() - t0).toFixed(2)),
    };
  }

  getChunkCount(): number {
    return this.chunkMap.size;
  }

  close(): void {
    this.bm25Store.close();
  }
}
