import { isAuthorized } from "./bm25-store.ts";
import { cosineSimilarity } from "./embedder.ts";
import type { ChannelHit, ChildChunk, QueryPrincipal } from "./types.ts";

interface VectorRecord {
  chunk: ChildChunk;
  vector: Float32Array;
}

/**
 * Channel 1: Dense Semantic Vector Store with strict ACL Pre-Filtering.
 *
 * Production takeaway:
 *   NEVER run unfiltered ANN Top-K and filter ACL afterwards (Post-Filter):
 *   if 9 of Top-10 belong to restricted HR docs, Post-Filter leaves only 1 result ("Top-K Starvation").
 *   Always filter tenant/roles/timestamp BEFORE computing ranking Top-K.
 */
export class InMemoryVectorStore {
  private readonly records = new Map<string, VectorRecord>();

  deleteByDocId(docId: string): void {
    for (const [id, rec] of this.records) {
      if (rec.chunk.docId === docId) {
        this.records.delete(id);
      }
    }
  }

  upsert(chunks: ChildChunk[], vectors: Float32Array[]): void {
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i]!;
      const vector = vectors[i]!;
      this.records.set(chunk.id, { chunk, vector });
    }
  }

  search(
    queryVector: Float32Array,
    principal: QueryPrincipal,
    topK: number,
    minUpdatedAt?: string,
  ): ChannelHit[] {
    const scored: Array<{ chunkId: string; score: number }> = [];

    for (const rec of this.records.values()) {
      // Pre-Filter: tenant, RBAC roles, and freshness boundary
      if (!isAuthorized(rec.chunk.acl, principal)) continue;
      if (minUpdatedAt && rec.chunk.updatedAt < minUpdatedAt) continue;

      const sim = cosineSimilarity(queryVector, rec.vector);
      if (sim > 0.01) {
        scored.push({ chunkId: rec.chunk.id, score: sim });
      }
    }

    scored.sort((a, b) => b.score - a.score);

    return scored.slice(0, topK).map((item, idx) => ({
      chunkId: item.chunkId,
      channel: "dense",
      rawScore: Number(item.score.toFixed(4)),
      rank: idx + 1,
      reason: `语义向量余弦相似度 ${item.score.toFixed(3)}`,
    }));
  }
}
