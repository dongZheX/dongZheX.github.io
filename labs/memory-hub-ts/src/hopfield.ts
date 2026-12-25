/**
 * Modern Hopfield Single-Step Local Attractor Expansion + Scale-Normalized MMR Diversity.
 *
 * Note on theory vs engineering implementation:
 *   Ramsauer et al. (2020) Modern Hopfield continuous update is `xi_new = X * softmax(beta * X^T * xi)`.
 *   Here we apply a single-step Hopfield-weighted local Pseudo-Relevance Feedback (PRF) over
 *   authorized first-hop seeds projected onto the unit sphere (`l2Normalize`) to surface 2nd-hop
 *   associative memories cleanly within strict tenant boundaries.
 */

export function dotCosine(a: Float32Array, b: Float32Array): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) dot += a[i]! * b[i]!;
  return dot;
}

function l2Normalize(vec: Float32Array): Float32Array {
  let sq = 0;
  for (let i = 0; i < vec.length; i++) sq += vec[i]! * vec[i]!;
  if (sq === 0) return vec;
  const inv = 1 / Math.sqrt(sq);
  for (let i = 0; i < vec.length; i++) vec[i] = vec[i]! * inv;
  return vec;
}

export function softmax(logits: number[]): number[] {
  if (logits.length === 0) return [];
  const maxVal = Math.max(...logits);
  const exps = logits.map((x) => Math.exp(x - maxVal));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

/**
 * Computes the Hopfield-weighted attractor strictly over `allowedIds` (tenant/scope Pre-Filtered!)
 * and discovers unseeded associative neighbors strictly within `allowedIds`.
 */
export function hopfieldAssociativeExpand(params: {
  queryVector: Float32Array;
  seedIds: Set<string>;
  allowedIds: Set<string>;
  allVectors: Map<string, Float32Array>;
  beta?: number;
  maxExpanded?: number;
  minAttractorCosine?: number;
}): Array<{ id: string; attractorScore: number }> {
  const beta = params.beta ?? 4.5;
  const maxExpanded = params.maxExpanded ?? 4;
  const minAttractorCosine = params.minAttractorCosine ?? 0.28;

  const seedEntries: Array<{ id: string; vec: Float32Array; sim: number }> = [];
  for (const id of params.seedIds) {
    if (!params.allowedIds.has(id)) continue;
    const vec = params.allVectors.get(id);
    if (!vec) continue;
    seedEntries.push({ id, vec, sim: dotCosine(params.queryVector, vec) });
  }
  if (seedEntries.length === 0) return [];

  const weights = softmax(seedEntries.map((s) => beta * s.sim));

  const dim = params.queryVector.length;
  const attractor = new Float32Array(dim);
  for (let i = 0; i < seedEntries.length; i++) {
    const w = weights[i]!;
    const p = seedEntries[i]!.vec;
    const safeDim = Math.min(dim, p.length);
    for (let d = 0; d < safeDim; d++) {
      attractor[d] = attractor[d]! + w * p[d]!;
    }
  }
  l2Normalize(attractor);

  const expanded: Array<{ id: string; attractorScore: number }> = [];
  for (const id of params.allowedIds) {
    if (params.seedIds.has(id)) continue;
    const vec = params.allVectors.get(id);
    if (!vec) continue;
    const score = dotCosine(attractor, vec);
    if (score >= minAttractorCosine) {
      expanded.push({ id, attractorScore: Number(score.toFixed(4)) });
    }
  }

  expanded.sort((a, b) => b.attractorScore - a.attractorScore);
  return expanded.slice(0, maxExpanded);
}

/**
 * Scale-Normalized Maximal Marginal Relevance (MMR):
 * Normalizes candidate relevance scores to `[0, 1]` before comparing against cosine
 * redundancy `[0, 1]` so small RRF scores (~0.04) are never overwhelmed by raw cosine (~0.6)!
 */
export function selectDiverseWithMmr<T extends { id: string; score: number }>(params: {
  candidates: T[];
  vectors: Map<string, Float32Array>;
  topK: number;
  lambda?: number;
}): T[] {
  const lambda = params.lambda ?? 0.72;
  if (params.candidates.length === 0) return [];

  const maxRel = Math.max(...params.candidates.map((c) => c.score), 1e-9);
  const pool = params.candidates.map((c) => ({ item: c, normScore: c.score / maxRel }));
  const selected: Array<{ item: T; normScore: number }> = [];

  while (selected.length < params.topK && pool.length > 0) {
    let bestIdx = 0;
    let bestMmr = -Infinity;

    for (let i = 0; i < pool.length; i++) {
      const cand = pool[i]!;
      const candVec = params.vectors.get(cand.item.id);
      let maxSimToSelected = 0;

      if (candVec && selected.length > 0) {
        for (const s of selected) {
          const sVec = params.vectors.get(s.item.id);
          if (sVec) {
            const sim = Math.max(0, dotCosine(candVec, sVec));
            if (sim > maxSimToSelected) maxSimToSelected = sim;
          }
        }
      }

      const mmr = lambda * cand.normScore - (1 - lambda) * maxSimToSelected;
      if (mmr > bestMmr) {
        bestMmr = mmr;
        bestIdx = i;
      }
    }

    selected.push(pool.splice(bestIdx, 1)[0]!);
  }

  return selected.map((s) => s.item);
}
