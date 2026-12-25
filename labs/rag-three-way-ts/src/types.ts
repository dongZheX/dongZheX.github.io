/**
 * Domain types for an industrial Three-Way Recall RAG Engine.
 * Designed for TypeScript/Frontend engineers transitioning to AI Infra.
 */

export type RecallChannel = "dense" | "bm25" | "graph";

export interface AccessControl {
  /** Tenant / workspace boundary — NEVER crossed during retrieval. */
  tenantId: string;
  /** Roles permitted to read this document (empty = all roles in tenant). */
  allowedRoles: string[];
  /** Classification tag for audit & ContextFirewall checks. */
  classification?: "public" | "internal" | "confidential";
}

export interface DocumentEntitySpec {
  id: string;
  name: string;
  type: "service" | "error_code" | "company" | "person" | "policy" | "component";
  aliases?: string[];
}

export interface DocumentRelationSpec {
  from: string;
  to: string;
  relation: string;
  weight?: number;
}

export interface SourceDocument {
  id: string;
  title: string;
  sourceUri: string;
  updatedAt: string; // ISO-8601 date
  acl: AccessControl;
  content: string;
  /** Optional structured entities & relations (extracted offline or via LLM). */
  entities?: DocumentEntitySpec[];
  relations?: DocumentRelationSpec[];
  metadata?: Record<string, string | number | boolean>;
}

export interface ParentChunk {
  id: string;
  docId: string;
  docTitle: string;
  sourceUri: string;
  sectionPath: string;
  content: string;
  updatedAt: string;
  acl: AccessControl;
}

export interface ChildChunk {
  id: string;
  parentId: string;
  docId: string;
  docTitle: string;
  sourceUri: string;
  sectionPath: string;
  /** Original raw slice before contextualization. */
  rawText: string;
  /** Anthropic Contextual Retrieval header prepended at ingestion time. */
  contextPrefix: string;
  /** Indexed text = contextPrefix + rawText (used for BOTH dense embedding & BM25). */
  indexedText: string;
  updatedAt: string;
  acl: AccessControl;
}

export interface QueryPrincipal {
  tenantId: string;
  roles: string[];
}

export interface ChannelHit {
  chunkId: string;
  channel: RecallChannel;
  /** Channel-native raw score (NOT comparable across channels!). */
  rawScore: number;
  /** 1-indexed rank within this channel. */
  rank: number;
  /** Optional explanation (e.g., graph traversal path). */
  reason?: string;
}

export interface FusedCandidate {
  chunk: ChildChunk;
  rrfScore: number;
  channelRanks: Partial<Record<RecallChannel, number>>;
  channelRawScores: Partial<Record<RecallChannel, number>>;
  reasons: string[];
}

export interface RerankedHit extends FusedCandidate {
  rerankScore: number;
  parentChunk: ParentChunk;
}

export interface QueryOptions {
  query: string;
  principal: QueryPrincipal;
  topK?: number;
  /** Candidates pulled per channel before RRF fusion. */
  perChannelTopK?: number;
  /** RRF smoothing constant (industry default: 60). */
  rrfK?: number;
  /** Optional channel weights (default: adaptive or 1/1/1). */
  channelWeights?: Partial<Record<RecallChannel, number>>;
  /** Enable/disable channels for ablation experiments. */
  enabledChannels?: RecallChannel[];
  /** Enable Cross-Encoder reranking after RRF. */
  useReranker?: boolean;
  /** Per-channel timeout in ms for Promise.allSettled graceful degradation. */
  channelTimeoutMs?: number;
  /** Optional ISO date lower bound (Pre-Filter). */
  minUpdatedAt?: string;
  /** Max approximate character budget for assembled context. */
  maxContextChars?: number;
  /** Simulate a failing/slow channel to test production fault tolerance. */
  simulateFailure?: Partial<Record<RecallChannel, "timeout" | "error">>;
}

export interface ChannelTelemetry {
  channel: RecallChannel;
  status: "ok" | "timeout" | "error" | "disabled";
  latencyMs: number;
  hitCount: number;
  errorMessage?: string;
}

export interface ContextBlock {
  citationId: string;
  docId: string;
  docTitle: string;
  sectionPath: string;
  sourceUri: string;
  rerankScore: number;
  rrfScore: number;
  channels: RecallChannel[];
  text: string;
}

export interface QueryResponse {
  query: string;
  intentTags: string[];
  appliedWeights: Record<RecallChannel, number>;
  channelTelemetry: ChannelTelemetry[];
  degraded: boolean;
  channelHits: Record<RecallChannel, ChannelHit[]>;
  fusedCandidates: FusedCandidate[];
  rerankedHits: RerankedHit[];
  contextBlocks: ContextBlock[];
  promptContext: string;
  totalLatencyMs: number;
}

export interface Embedder {
  readonly name: string;
  readonly dimensions: number;
  embed(texts: string[], signal?: AbortSignal): Promise<Float32Array[]>;
}

export interface Contextualizer {
  readonly name: string;
  generatePrefix(doc: SourceDocument, sectionPath: string, rawChunk: string): Promise<string>;
}

export interface Reranker {
  readonly name: string;
  rerank(
    query: string,
    candidates: FusedCandidate[],
    topK: number,
    signal?: AbortSignal,
  ): Promise<Array<{ chunkId: string; score: number }>>;
}
