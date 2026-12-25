/**
 * Cognitive Forgetting Curve & Dynamic Retention Lifecycle Engine.
 *
 * Production Formula (matching Agent-Memory-Hub):
 *   time_retention  = exp(-ln(2) * ageDays / halfLifeDays(tier))
 *   decay_coeff     = clamp(time_retention * access_mult * support_mult * gain_mult * contradict_mult, 0.01, 1.35)
 *   effective_score = candidate_score * confidence * decay_coeff
 *
 * Why NOT simple TTL or pure recency?
 *   - An architectural decision written 60 days ago and referenced 12 times MUST NOT expire!
 *   - A temporary debugging scratchpad from 10 days ago with 0 accesses SHOULD fade away!
 *   - A fact contradicted by newer reality MUST rapidly drop even if recently written!
 */

import type { DecayBreakdown, MemoryItem, MemoryStatus, MemoryTier } from "./types.ts";

export const TIER_HALF_LIFE_DAYS: Record<MemoryTier, number> = {
  working: 3,
  episodic: 21,
  semantic: 90,
  procedural: 180,
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function computeDecay(item: MemoryItem, now: Date = new Date()): DecayBreakdown {
  const halfLifeDays = TIER_HALF_LIFE_DAYS[item.tier];
  const refTime = new Date(item.lastAccessedAt || item.createdAt).getTime();
  const ageDays = Math.max(0, (now.getTime() - refTime) / (1000 * 60 * 60 * 24));

  // Ebbinghaus-style exponential half-life curve
  const timeRetention = Math.exp((-Math.LN2 * ageDays) / halfLifeDays);

  // Access reinforcement: frequent recall stabilizes long-term memory (capped at 1.30x)
  const accessMultiplier = clamp(1 + Math.log1p(item.accessCount) * 0.14, 1.0, 1.3);

  // Corroboration reinforcement: repeated observations across sessions boost retention
  const supportMultiplier = clamp(1 + Math.log1p(Math.max(0, item.supportCount - 1)) * 0.12, 1.0, 1.25);

  // Outcome-driven RL gain: helpful memories rise, noisy memories decay faster
  const gainMultiplier = clamp(1 + item.gainScore * 0.25, 0.65, 1.25);

  // Contradiction penalty: superseded or contradicted facts decay sharply
  const contradictionMultiplier = Math.pow(0.45, item.contradictionCount);

  const rawDecay =
    timeRetention * accessMultiplier * supportMultiplier * gainMultiplier * contradictionMultiplier;
  const decayCoefficient = clamp(rawDecay, 0.01, 1.35);

  return {
    ageDays: Number(ageDays.toFixed(2)),
    halfLifeDays,
    timeRetention: Number(timeRetention.toFixed(4)),
    accessMultiplier: Number(accessMultiplier.toFixed(4)),
    supportMultiplier: Number(supportMultiplier.toFixed(4)),
    gainMultiplier: Number(gainMultiplier.toFixed(4)),
    contradictionMultiplier: Number(contradictionMultiplier.toFixed(4)),
    decayCoefficient: Number(decayCoefficient.toFixed(4)),
  };
}

export function computeEffectiveScore(
  candidateScore: number,
  item: MemoryItem,
  now: Date = new Date(),
): { effectiveScore: number; decay: DecayBreakdown } {
  const decay = computeDecay(item, now);
  const effectiveScore = Number((candidateScore * item.confidence * decay.decayCoefficient).toFixed(5));
  return { effectiveScore, decay };
}

export function evaluateLifecycleStatus(item: MemoryItem, now: Date = new Date()): MemoryStatus {
  if (item.status === "superseded" || item.status === "quarantined") {
    return item.status;
  }
  const { decayCoefficient } = computeDecay(item, now);
  if (decayCoefficient < 0.15) return "archived";
  if (decayCoefficient < 0.42) return "cooling";
  return "active";
}
