/**
 * High-Availability Unified `MemoryHub` Orchestrator:
 *   Write Path:  Idempotency Ledger -> Write-Time ContextFirewall (Secret Redaction + Injection Quarantine!)
 *                -> Visibility-Isolated Bi-Temporal Consolidation (CAS) -> Atomic Markdown SoT -> Derived Indexes
 *   Read Path:   Strict Scope Pre-Filter -> Per-Route Circuit Breakers (BM25 / Dense / Refs / Hopfield)
 *                -> RRF -> Cognitive Forgetting -> Normalized MMR -> Read-Time ContextFirewall -> XML-Safe ContextPack
 *   HA Ops:      Self-Healing `/readyz` Parity Check, SHA-256 Verified Snapshot/Restore, Prometheus Metrics
 */

import { performance } from "node:perf_hooks";
import { consolidateMemory, nextMemoryId } from "./consolidation.ts";
import {
  checkScopeAccess,
  detectPromptInjection,
  evaluateFirewall,
  isValidAtTime,
  packMemoryContext,
  redactSecrets,
} from "./firewall.ts";
import { computeEffectiveScore, evaluateLifecycleStatus } from "./forgetting.ts";
import {
  CircuitBreaker,
  createVerifiedSnapshot,
  HaMetricsCollector,
  IdempotencyLedger,
  verifySnapshotIntegrity,
} from "./ha-resilience.ts";
import type { MemorySnapshotBundle } from "./ha-resilience.ts";
import { hopfieldAssociativeExpand, selectDiverseWithMmr } from "./hopfield.ts";
import { embedMemoryText, MemoryIndexEngine } from "./index-engine.ts";
import { MarkdownMemoryStore } from "./markdown-store.ts";
import type {
  ConsolidationResult,
  FirewallAuditEntry,
  HealthStatus,
  MemoryItem,
  RecallOptions,
  RecallResponse,
  RecallRoute,
  RecalledMemory,
  RememberInput,
  RouteTelemetry,
} from "./types.ts";

export interface MemoryHubConfig {
  dataDir?: string;
  sqlitePath?: string;
  breakerFailureThreshold?: number;
  breakerCooldownMs?: number;
}

export class MemoryHub {
  readonly store: MarkdownMemoryStore;
  readonly indexes: MemoryIndexEngine;
  readonly metrics = new HaMetricsCollector();
  private readonly idempotency = new IdempotencyLedger<ConsolidationResult>();
  private readonly breakers: Record<RecallRoute, CircuitBreaker>;

  constructor(config: MemoryHubConfig = {}) {
    this.store = new MarkdownMemoryStore(config.dataDir);
    this.indexes = new MemoryIndexEngine(config.sqlitePath ?? ":memory:");
    const threshold = config.breakerFailureThreshold ?? 3;
    const cooldownMs = config.breakerCooldownMs ?? 15_000;
    this.breakers = {
      bm25: new CircuitBreaker({ name: "bm25", failureThreshold: threshold, cooldownMs }),
      dense: new CircuitBreaker({ name: "dense", failureThreshold: threshold, cooldownMs }),
      refs_graph: new CircuitBreaker({ name: "refs_graph", failureThreshold: threshold, cooldownMs }),
      hopfield: new CircuitBreaker({ name: "hopfield", failureThreshold: threshold, cooldownMs }),
    };
    this.rebuildIndexes();
  }

  rebuildIndexes(): number {
    const items = this.store.reloadFromDisk();
    this.indexes.rebuildFromItems(items);
    this.metrics.inc("index_rebuilds_total");
    return items.length;
  }

  /**
   * High-Availability Write Path:
   * 1. Idempotency dedup (retried agent writes never double-write or double-supersede).
   * 2. Write-Time Secret Redaction (API keys NEVER hit disk/Git in plaintext!).
   * 3. Write-Time Prompt-Injection Quarantine (poisoned writes NEVER supersede valid memories!).
   * 4. Optimistic CAS Consolidation + Atomic Markdown Write + Derived Index Update.
   */
  remember(input: RememberInput): ConsolidationResult {
    this.metrics.inc("writes_total");

    if (input.idempotencyKey) {
      const prior = this.idempotency.get(input.idempotencyKey);
      if (prior) {
        this.metrics.inc("writes_idempotent_hits_total");
        return { ...prior, deduplicatedByIdempotency: true };
      }
    }

    // Write-Time Secret Redaction BEFORE disk persistence!
    const titleRed = redactSecrets(input.title);
    const contentRed = redactSecrets(input.content);
    const redactedOnWrite = titleRed.changed || contentRed.changed;
    if (redactedOnWrite) {
      this.metrics.inc("firewall_write_redacted_total");
    }

    const sanitizedInput: RememberInput = {
      ...input,
      title: titleRed.redacted,
      content: contentRed.redacted,
    };

    // Write-Time Prompt Injection Quarantine BEFORE Consolidation (prevents SUPERSEDE DoS!)
    const injHit = detectPromptInjection(`${sanitizedInput.title}\n${sanitizedInput.content}`);
    if (injHit) {
      this.metrics.inc("firewall_write_quarantined_total");
      const nowIso = (sanitizedInput.now ?? new Date()).toISOString();
      const validFromIso = (sanitizedInput.validFrom ?? sanitizedInput.now ?? new Date()).toISOString();
      const quarantined: MemoryItem = {
        id: nextMemoryId(),
        version: 1,
        title: sanitizedInput.title,
        content: sanitizedInput.content,
        tier: sanitizedInput.tier,
        status: "quarantined",
        scope: sanitizedInput.scope,
        sourceAgent: sanitizedInput.sourceAgent,
        topicKey: sanitizedInput.topicKey,
        tags: sanitizedInput.tags ?? [],
        refs: sanitizedInput.refs ?? [],
        confidence: 0,
        accessCount: 0,
        supportCount: 0,
        gainScore: -1,
        contradictionCount: 1,
        createdAt: nowIso,
        expiredAt: nowIso,
        validFrom: validFromIso,
        validUntil: validFromIso,
        lastAccessedAt: nowIso,
        supersededBy: null,
      };
      this.store.save(quarantined);
      this.indexes.indexItem(quarantined);
      const qRes: ConsolidationResult = {
        action: "QUARANTINED",
        item: quarantined,
        redactedOnWrite,
        reason: `Quarantined at write-time by ContextFirewall (${injHit}); prevented from modifying active memories`,
      };
      if (input.idempotencyKey) this.idempotency.set(input.idempotencyKey, qRes);
      return qRes;
    }

    try {
      const { result, mutatedExisting } = consolidateMemory(sanitizedInput, this.store.listAll());

      if (mutatedExisting) {
        this.store.save(mutatedExisting);
        this.indexes.indexItem(mutatedExisting);
      }
      if (result.action !== "REINFORCE") {
        this.store.save(result.item);
        this.indexes.indexItem(result.item);
      }

      const finalResult: ConsolidationResult = { ...result, redactedOnWrite };
      if (input.idempotencyKey) this.idempotency.set(input.idempotencyKey, finalResult);
      return finalResult;
    } catch (err) {
      const e = err as { code?: string };
      if (e.code === "VERSION_CONFLICT") {
        this.metrics.inc("write_version_conflicts_total");
      }
      throw err;
    }
  }

  feedback(memoryId: string, helpful: boolean): MemoryItem | undefined {
    const item = this.store.get(memoryId);
    if (!item) return undefined;
    const delta = helpful ? 0.25 : -0.35;
    const updated: MemoryItem = {
      ...item,
      version: item.version + 1,
      gainScore: Math.max(-1, Math.min(1, Number((item.gainScore + delta).toFixed(3)))),
      supportCount: helpful ? item.supportCount + 1 : item.supportCount,
      contradictionCount: helpful ? item.contradictionCount : item.contradictionCount + 1,
    };
    this.store.save(updated);
    return updated;
  }

  handoff(params: {
    fromAgent: string;
    toAgent: string;
    tenantId: string;
    projectId: string;
    taskSummary: string;
    decisions: string[];
    openQuestions?: string[];
    refs?: string[];
  }): { handoffMemory: MemoryItem; recallPack: RecallResponse } {
    const body = [
      `交接方向：${params.fromAgent} -> ${params.toAgent}`,
      `任务背景：${params.taskSummary}`,
      `已确认决策：\n${params.decisions.map((d) => `- ${d}`).join("\n")}`,
      params.openQuestions?.length
        ? `待继续排查：\n${params.openQuestions.map((q) => `- ${q}`).join("\n")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const saved = this.remember({
      title: `Handoff (${params.fromAgent} -> ${params.toAgent}): ${params.taskSummary.slice(0, 42)}`,
      content: body,
      tier: "episodic",
      scope: { tenantId: params.tenantId, projectId: params.projectId, visibility: "team" },
      sourceAgent: params.fromAgent,
      tags: ["handoff", params.fromAgent, params.toAgent],
      refs: params.refs,
      confidence: 0.92,
    });

    const recallPack = this.recall({
      query: params.taskSummary,
      principal: {
        tenantId: params.tenantId,
        projectId: params.projectId,
        agentId: params.toAgent,
      },
      topK: 5,
    });

    return { handoffMemory: saved.item, recallPack };
  }

  private runGuardedRoute<T>(
    route: RecallRoute,
    enabled: boolean,
    simulateFail: boolean | undefined,
    fn: () => T[],
  ): { hits: T[]; telemetry: RouteTelemetry } {
    if (!enabled) {
      return { hits: [], telemetry: { route, status: "disabled", hitCount: 0, latencyMs: 0 } };
    }
    const breaker = this.breakers[route];
    const t0 = performance.now();
    if (!breaker.canExecute()) {
      return {
        hits: [],
        telemetry: {
          route,
          status: "circuit_open",
          hitCount: 0,
          latencyMs: 0,
          error: `Circuit breaker OPEN for ${route}`,
        },
      };
    }

    try {
      if (simulateFail) {
        throw new Error(`Simulated ${route} backend outage`);
      }
      const hits = fn();
      breaker.recordSuccess();
      return {
        hits,
        telemetry: {
          route,
          status: "ok",
          hitCount: hits.length,
          latencyMs: Number((performance.now() - t0).toFixed(2)),
        },
      };
    } catch (err) {
      breaker.recordFailure();
      return {
        hits: [],
        telemetry: {
          route,
          status: "degraded_error",
          hitCount: 0,
          latencyMs: Number((performance.now() - t0).toFixed(2)),
          error: err instanceof Error ? err.message : String(err),
        },
      };
    }
  }

  recall(opts: RecallOptions): RecallResponse {
    const tStart = performance.now();
    this.metrics.inc("recalls_total");

    const now = opts.now ?? new Date();
    const topK = opts.topK ?? 5;
    const enableHopfield = opts.enableHopfield ?? true;
    const qVec = embedMemoryText(opts.query);

    // STAGE 0 — STRICT PRE-FILTER (Zero Cross-Tenant Starvation & Zero Vector Leakage!)
    // Only items within the caller's authorized scope enter retrieval indexes.
    // Within authorized scope, keep a clean subset of valid, non-quarantined items for Hopfield seeds!
    const allItems = this.store.listAll();
    const scopeAllowedIds = new Set<string>();
    const hopfieldCleanIds = new Set<string>();

    for (const item of allItems) {
      if (!checkScopeAccess(item, opts.principal)) continue;
      scopeAllowedIds.add(item.id);
      const validTime = opts.principal.includeSuperseded || isValidAtTime(item, opts.asOf);
      const notArchived = opts.principal.includeArchived || item.status !== "archived";
      if (validTime && notArchived && item.status !== "quarantined") {
        hopfieldCleanIds.add(item.id);
      }
    }

    // STAGE 1 — Pre-Filtered Multi-Route First-Hop Retrieval (Circuit Breaker protected!)
    const bm25Out = this.runGuardedRoute("bm25", true, opts.simulateRouteFailure?.bm25, () =>
      this.indexes.searchBm25(opts.query, scopeAllowedIds, 12),
    );
    const denseOut = this.runGuardedRoute("dense", true, opts.simulateRouteFailure?.dense, () =>
      this.indexes.searchDense(qVec, scopeAllowedIds, 12),
    );

    // Use ONLY clean, authorized, non-superseded, non-quarantined seeds for Graph & Hopfield expansion!
    const cleanSeedIds = Array.from(
      new Set([
        ...bm25Out.hits.filter((h) => hopfieldCleanIds.has(h.id)).slice(0, 2).map((h) => h.id),
        ...denseOut.hits.filter((h) => hopfieldCleanIds.has(h.id)).slice(0, 2).map((h) => h.id),
      ]),
    );

    const graphOut = this.runGuardedRoute("refs_graph", true, opts.simulateRouteFailure?.refs_graph, () =>
      this.indexes.expandRefsGraph(cleanSeedIds, hopfieldCleanIds),
    );

    // STAGE 2 — Pre-Filtered Modern Hopfield Associative Expansion (Circuit Breaker protected!)
    const hopOut = this.runGuardedRoute(
      "hopfield",
      enableHopfield,
      opts.simulateRouteFailure?.hopfield,
      () =>
        hopfieldAssociativeExpand({
          queryVector: qVec,
          seedIds: new Set(cleanSeedIds),
          allowedIds: hopfieldCleanIds,
          allVectors: this.indexes.vectors,
          beta: opts.hopfieldBeta ?? 4.5,
          maxExpanded: 4,
          minAttractorCosine: 0.28,
        }),
    );

    const routeTelemetry = [bm25Out.telemetry, denseOut.telemetry, graphOut.telemetry, hopOut.telemetry];
    const degraded = routeTelemetry.some((t) => t.status === "degraded_error" || t.status === "circuit_open");
    if (degraded) this.metrics.inc("recalls_degraded_total");

    // STAGE 3 — RRF Fusion
    const rrfK = 40;
    const candAcc = new Map<string, { score: number; routes: Set<RecallRoute> }>();
    const addScore = (id: string, delta: number, route: RecallRoute) => {
      let entry = candAcc.get(id);
      if (!entry) {
        entry = { score: 0, routes: new Set() };
        candAcc.set(id, entry);
      }
      entry.score += delta;
      entry.routes.add(route);
    };

    for (const h of bm25Out.hits) addScore(h.id, 1.15 / (rrfK + h.rank), "bm25");
    for (const h of denseOut.hits) addScore(h.id, 1.0 / (rrfK + h.rank), "dense");
    for (const h of graphOut.hits) addScore(h.id, 0.85 / (rrfK + h.rank), "refs_graph");
    hopOut.hits.forEach((h, idx) => addScore(h.id, (0.85 * h.attractorScore) / (rrfK + idx + 1), "hopfield"));

    // STAGE 4 — Defense-in-Depth ContextFirewall + Cognitive Forgetting Curve
    const firewallAudit: FirewallAuditEntry[] = [];
    const surviving: Array<{ id: string; score: number; recalled: RecalledMemory }> = [];

    for (const [id, meta] of candAcc) {
      const item = this.store.get(id);
      if (!item) continue;

      const fw = evaluateFirewall(item, opts.principal, opts.asOf);
      firewallAudit.push(fw.audit);
      if (!fw.allowed) {
        this.metrics.inc("firewall_read_blocked_total");
        continue;
      }

      const evalItem: MemoryItem = opts.asOf
        ? {
            ...item,
            lastAccessedAt:
              new Date(item.lastAccessedAt).getTime() > opts.asOf.getTime()
                ? item.createdAt
                : item.lastAccessedAt,
            accessCount:
              new Date(item.lastAccessedAt).getTime() > opts.asOf.getTime()
                ? 0
                : item.accessCount,
            contradictionCount:
              item.validUntil && opts.asOf.getTime() < new Date(item.validUntil).getTime()
                ? Math.max(0, item.contradictionCount - 1)
                : item.contradictionCount,
          }
        : item;
      const evalTime = opts.asOf ?? now;
      const { effectiveScore, decay } = computeEffectiveScore(meta.score, evalItem, evalTime);

      surviving.push({
        id: item.id,
        score: effectiveScore,
        recalled: {
          item,
          candidateScore: Number(meta.score.toFixed(5)),
          effectiveScore,
          decay,
          routes: Array.from(meta.routes),
          redactedContent: fw.redactedContent,
        },
      });
    }

    surviving.sort((a, b) => b.score - a.score);

    // STAGE 5 — Scale-Normalized MMR Diversity Selection
    const diverse = selectDiverseWithMmr({
      candidates: surviving,
      vectors: this.indexes.vectors,
      topK,
      lambda: opts.mmrLambda ?? 0.72,
    });

    // Update access reinforcement ONLY on live queries (historical `asOf` queries are strictly READ-ONLY!)
    const recalled: RecalledMemory[] = [];
    for (const pick of diverse) {
      if (opts.asOf) {
        recalled.push(pick.recalled);
        continue;
      }
      const nextBase: MemoryItem = {
        ...pick.recalled.item,
        accessCount: pick.recalled.item.accessCount + 1,
        lastAccessedAt: now.toISOString(),
      };
      const revivedStatus = evaluateLifecycleStatus(nextBase, now);
      const freshItem: MemoryItem = { ...nextBase, status: revivedStatus };
      this.store.save(freshItem);
      recalled.push({ ...pick.recalled, item: freshItem });
    }

    const contextPack = packMemoryContext(recalled, opts.maxContextChars);
    this.metrics.observeRecallLatency(performance.now() - tStart);

    return {
      query: opts.query,
      recalled,
      hopfieldExpandedIds: hopOut.hits.map((h) => h.id),
      firewallAudit,
      routeTelemetry,
      degraded,
      contextPack,
    };
  }

  runMaintenance(now: Date = new Date()): {
    active: number;
    cooling: number;
    archived: number;
    superseded: number;
    quarantined: number;
  } {
    const counts = { active: 0, cooling: 0, archived: 0, superseded: 0, quarantined: 0 };
    for (const item of this.store.listAll()) {
      const nextStatus = evaluateLifecycleStatus(item, now);
      if (nextStatus !== item.status) {
        this.store.save({ ...item, status: nextStatus });
      }
      counts[nextStatus] += 1;
    }
    return counts;
  }

  /** High-Availability `/readyz` probe with automatic self-healing index parity repair! */
  getHealthStatus(): HealthStatus {
    const mdCount = this.store.listAll().length;
    let idxCount = this.indexes.getIndexedCount();
    let selfHealed = false;

    if (idxCount !== mdCount) {
      this.rebuildIndexes();
      idxCount = this.indexes.getIndexedCount();
      selfHealed = true;
    }

    const breakers = Object.values(this.breakers).map((b) => {
      const s = b.snapshot();
      return { name: s.name, state: s.state, consecutiveFailures: s.consecutiveFailures };
    });

    // Ready if Markdown <-> Index parity holds AND at least one primary retrieval route (bm25 or dense) is usable!
    const primaryUp = breakers
      .filter((b) => b.name === "bm25" || b.name === "dense")
      .some((b) => b.state !== "open");

    return {
      ready: mdCount === idxCount && primaryUp,
      markdownItems: mdCount,
      indexedItems: idxCount,
      selfHealed,
      breakers,
    };
  }

  exportSnapshot(now = new Date()): MemorySnapshotBundle {
    this.metrics.inc("snapshots_exported_total");
    return createVerifiedSnapshot(this.store.listAll(), now);
  }

  restoreSnapshot(bundle: MemorySnapshotBundle): { restoredCount: number; sha256: string } {
    const check = verifySnapshotIntegrity(bundle);
    if (!check.ok) {
      throw Object.assign(new Error(`Snapshot verification failed: ${check.reason}`), { statusCode: 400 });
    }
    this.store.replaceAll(bundle.items);
    this.rebuildIndexes();
    this.metrics.inc("snapshots_restored_total");
    return { restoredCount: bundle.items.length, sha256: bundle.sha256 };
  }

  getStats(): { total: number; byTier: Record<string, number>; byStatus: Record<string, number> } {
    const byTier: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    for (const m of this.store.listAll()) {
      byTier[m.tier] = (byTier[m.tier] ?? 0) + 1;
      byStatus[m.status] = (byStatus[m.status] ?? 0) + 1;
    }
    return { total: this.store.listAll().length, byTier, byStatus };
  }

  close(): void {
    this.indexes.close();
  }
}
