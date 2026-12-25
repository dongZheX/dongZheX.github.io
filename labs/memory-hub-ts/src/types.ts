/**
 * Domain types for a High-Availability Industrial Local-First Agent MemoryHub.
 * Supports Optimistic CAS Versioning, True Bi-Temporal Validity (Event Time + Transaction Time),
 * Cognitive Forgetting Curves, Pre-Filtered Hopfield Recall, Write/Read ContextFirewall,
 * Per-Route Circuit Breakers, and MCP/HTTP Cross-Agent Handoff.
 */

export type MemoryTier = "working" | "episodic" | "semantic" | "procedural";

export type MemoryStatus = "active" | "cooling" | "archived" | "superseded" | "quarantined";

export type RecallRoute = "bm25" | "dense" | "refs_graph" | "hopfield";

export interface MemoryScope {
  tenantId: string;
  projectId: string;
  visibility: "private" | "team" | "shared";
  ownerAgent?: string;
}

export interface MemoryItem {
  id: string;
  /** Monotonic optimistic concurrency version (CAS / If-Match ETag). */
  version: number;
  title: string;
  content: string;
  tier: MemoryTier;
  status: MemoryStatus;
  scope: MemoryScope;
  /** Which coding/business agent authored this memory (e.g. "claude-code", "cursor", "codex"). */
  sourceAgent: string;
  /** Canonical topic slot for deterministic conflict resolution (e.g. "frontend_bundler"). */
  topicKey?: string;
  tags: string[];
  /** Explicit graph references to related memory IDs, commits, or files. */
  refs: string[];
  confidence: number;
  accessCount: number;
  supportCount: number;
  /** Reinforcement gain accumulated from positive/negative agent task outcomes (-1 to +1). */
  gainScore: number;
  contradictionCount: number;
  /** Transaction Time (System knowledge axis): when recorded & when superseded in DB. */
  createdAt: string;
  expiredAt: string | null;
  /** Event Time (Real-world validity axis): when true in reality & when ceased being true. */
  validFrom: string;
  validUntil: string | null;
  lastAccessedAt: string;
  supersededBy: string | null;
}

export interface RememberInput {
  title: string;
  content: string;
  tier: MemoryTier;
  scope: MemoryScope;
  sourceAgent: string;
  topicKey?: string;
  tags?: string[];
  refs?: string[];
  confidence?: number;
  /** Optional real-world event validity start (defaults to `now`). Enables true bi-temporal ingestion! */
  validFrom?: Date;
  /** Optional idempotency key for exactly-once retries under network instability. */
  idempotencyKey?: string;
  /** Optional optimistic lock expected version when updating/superseding an existing topicKey slot. */
  expectedVersion?: number;
  now?: Date;
}

export interface ConsolidationResult {
  action: "ADD" | "REINFORCE" | "SUPERSEDE" | "QUARANTINED";
  item: MemoryItem;
  supersededItemId?: string;
  redactedOnWrite?: boolean;
  deduplicatedByIdempotency?: boolean;
  reason: string;
}

export interface RecallPrincipal {
  tenantId: string;
  projectId: string;
  agentId: string;
  includeSuperseded?: boolean;
  includeArchived?: boolean;
}

export interface RecallOptions {
  query: string;
  principal: RecallPrincipal;
  topK?: number;
  enableHopfield?: boolean;
  hopfieldBeta?: number;
  mmrLambda?: number;
  maxContextChars?: number;
  /** Point-in-time Event Time query (`asOf`) — strictly read-only! */
  asOf?: Date;
  now?: Date;
  /** Chaos testing hook to verify per-route Circuit Breaker graceful degradation. */
  simulateRouteFailure?: Partial<Record<RecallRoute, boolean>>;
}

export interface DecayBreakdown {
  ageDays: number;
  halfLifeDays: number;
  timeRetention: number;
  accessMultiplier: number;
  supportMultiplier: number;
  gainMultiplier: number;
  contradictionMultiplier: number;
  decayCoefficient: number;
}

export interface RecalledMemory {
  item: MemoryItem;
  candidateScore: number;
  effectiveScore: number;
  decay: DecayBreakdown;
  routes: RecallRoute[];
  redactedContent: string;
}

export interface FirewallAuditEntry {
  memoryId: string;
  action: "allowed" | "redacted" | "blocked_injection" | "blocked_scope" | "blocked_superseded" | "blocked_archived";
  reason: string;
}

export interface RouteTelemetry {
  route: RecallRoute;
  status: "ok" | "degraded_error" | "circuit_open" | "disabled";
  hitCount: number;
  latencyMs: number;
  error?: string;
}

export interface RecallResponse {
  query: string;
  recalled: RecalledMemory[];
  hopfieldExpandedIds: string[];
  firewallAudit: FirewallAuditEntry[];
  routeTelemetry: RouteTelemetry[];
  degraded: boolean;
  contextPack: string;
}

export interface HealthStatus {
  ready: boolean;
  markdownItems: number;
  indexedItems: number;
  selfHealed: boolean;
  breakers: Array<{ name: string; state: "closed" | "open" | "half_open"; consecutiveFailures: number }>;
}
