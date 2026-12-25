/**
 * High-Availability (HA) Primitives for Industrial Agent MemoryHub:
 *   1. CircuitBreaker (CLOSED -> OPEN -> HALF_OPEN with single-probe lock)
 *   2. IdempotencyLedger to guarantee exactly-once writes under agent/network retries
 *   3. Checksummed Snapshot Export & Restore (SHA-256 verified disaster recovery)
 *   4. Prometheus-compatible Metrics Collector (counters + summary with _count + P50/P95/P99)
 */

import { createHash } from "node:crypto";
import type { MemoryItem } from "./types.ts";

export type BreakerState = "closed" | "open" | "half_open";

export interface CircuitBreakerSnapshot {
  name: string;
  state: BreakerState;
  consecutiveFailures: number;
  openedAt: number | null;
}

export class CircuitBreaker {
  readonly name: string;
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;
  private state: BreakerState = "closed";
  private consecutiveFailures = 0;
  private openedAt: number | null = null;
  private probeInFlight = false;

  constructor(opts: { name: string; failureThreshold?: number; cooldownMs?: number }) {
    this.name = opts.name;
    this.failureThreshold = opts.failureThreshold ?? 3;
    this.cooldownMs = opts.cooldownMs ?? 15_000;
  }

  canExecute(nowMs = Date.now()): boolean {
    if (this.state === "closed") return true;
    if (this.state === "open") {
      if (this.openedAt !== null && nowMs - this.openedAt >= this.cooldownMs) {
        this.state = "half_open";
        this.probeInFlight = true;
        return true;
      }
      return false;
    }
    // HALF_OPEN: allow strictly ONE concurrent probe at a time!
    if (!this.probeInFlight) {
      this.probeInFlight = true;
      return true;
    }
    return false;
  }

  recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.openedAt = null;
    this.probeInFlight = false;
    this.state = "closed";
  }

  recordFailure(nowMs = Date.now()): void {
    this.probeInFlight = false;
    this.consecutiveFailures += 1;
    if (this.state === "half_open" || this.consecutiveFailures >= this.failureThreshold) {
      this.state = "open";
      this.openedAt = nowMs;
    }
  }

  snapshot(): CircuitBreakerSnapshot {
    return {
      name: this.name,
      state: this.state,
      consecutiveFailures: this.consecutiveFailures,
      openedAt: this.openedAt,
    };
  }
}

export class IdempotencyLedger<TResult> {
  private readonly entries = new Map<string, { result: TResult; expiresAt: number }>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(opts: { ttlMs?: number; maxEntries?: number } = {}) {
    this.ttlMs = opts.ttlMs ?? 10 * 60_000;
    this.maxEntries = opts.maxEntries ?? 2000;
  }

  get(key: string, nowMs = Date.now()): TResult | undefined {
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt < nowMs) {
      this.entries.delete(key);
      return undefined;
    }
    return hit.result;
  }

  set(key: string, result: TResult, nowMs = Date.now()): void {
    if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
    this.entries.set(key, { result, expiresAt: nowMs + this.ttlMs });
  }
}

export interface MemorySnapshotBundle {
  schemaVersion: 1;
  createdAt: string;
  itemCount: number;
  sha256: string;
  items: MemoryItem[];
}

export function createVerifiedSnapshot(items: MemoryItem[], now = new Date()): MemorySnapshotBundle {
  const sorted = items.slice().sort((a, b) => a.id.localeCompare(b.id));
  const canonical = JSON.stringify(sorted);
  const sha256 = createHash("sha256").update(canonical).digest("hex");
  return {
    schemaVersion: 1,
    createdAt: now.toISOString(),
    itemCount: sorted.length,
    sha256,
    items: sorted,
  };
}

export function verifySnapshotIntegrity(bundle: MemorySnapshotBundle): { ok: boolean; reason?: string } {
  if (!bundle || bundle.schemaVersion !== 1 || !Array.isArray(bundle.items)) {
    return { ok: false, reason: "Unsupported snapshot schema version or malformed items array" };
  }
  const canonical = JSON.stringify(bundle.items);
  const actualHash = createHash("sha256").update(canonical).digest("hex");
  if (actualHash !== bundle.sha256) {
    return {
      ok: false,
      reason: `SHA-256 checksum mismatch (expected=${bundle.sha256.slice(0, 12)}, actual=${actualHash.slice(0, 12)})`,
    };
  }
  if (bundle.itemCount !== bundle.items.length) {
    return { ok: false, reason: "Item count header mismatch" };
  }
  return { ok: true };
}

export class HaMetricsCollector {
  private readonly counters = new Map<string, number>();
  private readonly recallLatenciesMs: number[] = [];
  private totalRecallObservations = 0;
  private recallLatencySum = 0;
  private readonly maxLatencySamples = 500;

  inc(metric: string, by = 1): void {
    this.counters.set(metric, (this.counters.get(metric) ?? 0) + by);
  }

  observeRecallLatency(ms: number): void {
    this.totalRecallObservations += 1;
    this.recallLatencySum += ms;
    this.recallLatenciesMs.push(ms);
    if (this.recallLatenciesMs.length > this.maxLatencySamples) {
      this.recallLatenciesMs.shift();
    }
  }

  percentile(p: number): number {
    if (this.recallLatenciesMs.length === 0) return 0;
    const sorted = this.recallLatenciesMs.slice().sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return Number(sorted[idx]!.toFixed(2));
  }

  getCounter(metric: string): number {
    return this.counters.get(metric) ?? 0;
  }

  toPrometheusText(): string {
    const lines: string[] = [];
    for (const [k, v] of this.counters) {
      lines.push(`# TYPE memoryhub_${k} counter`);
      lines.push(`memoryhub_${k} ${v}`);
    }
    lines.push("# TYPE memoryhub_recall_latency_ms summary");
    lines.push(`memoryhub_recall_latency_ms{quantile="0.5"} ${this.percentile(50)}`);
    lines.push(`memoryhub_recall_latency_ms{quantile="0.95"} ${this.percentile(95)}`);
    lines.push(`memoryhub_recall_latency_ms{quantile="0.99"} ${this.percentile(99)}`);
    lines.push(`memoryhub_recall_latency_ms_sum ${this.recallLatencySum.toFixed(2)}`);
    lines.push(`memoryhub_recall_latency_ms_count ${this.totalRecallObservations}`);
    return lines.join("\n") + "\n";
  }
}
