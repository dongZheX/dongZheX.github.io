import type { RestEmStep } from "./types.ts";

export interface RestEmSimulationOptions {
  /** Number of offline weight-training generations (theta_0 -> theta_G). */
  generations: number;
  /** Starting Pass@1 accuracy of base model theta_0 (0..1). */
  initialAccuracy: number;
  /** Samples generated per prompt during E-step ("Grow"). */
  samplesPerPrompt: number;
  /**
   * External verifier accuracy (TPR = precision, FPR = 1 - precision, in [0.5, 1.0]).
   * Deterministic unit tests / Lean proof checker ~ 0.98-1.00.
   * Noisy LLM-as-a-Judge ~ 0.60-0.72.
   */
  verifierPrecision: number;
  /** Whether to filter trajectories with the external verifier before M-step SFT/RL. */
  useVerifier: boolean;
  /** Total prompts evaluated per generation. */
  promptCount?: number;
}

/**
 * Layer-3 Illustrative Analytical Model — First-Order Weight-Bootstrapping Loop (Broad RSI):
 *   Google DeepMind ReST^EM (Singh et al., 2023) vs Unverified Self-Training (Model Collapse).
 *
 * Taxonomy note (consistent with strict second-order RSI):
 * - ReST^EM updates model weights theta, but its outer EM/SFT loop F_fixed is human-fixed;
 *   each M-step fine-tunes from the original base checkpoint theta_0 on verified traces sampled
 *   by theta_t to reduce distribution drift.
 *
 * Per-sample Bayes & exploration dynamics (illustrative analytical model):
 * - During E-step, each prompt draws K independent candidates:
 *     - Per-sample true acceptance rate : trueAccept  = acc * precision
 *     - Per-sample false acceptance rate: falseAccept = (1 - acc) * (1 - precision)
 *     - Filtered dataset purity         : basePurity  = trueAccept / (trueAccept + falseAccept)
 *     - Exploration coverage across K   : coverage    = 1 - (1 - trueAccept)^K
 * - Noisy verifier Best-of-K pressure: selecting among more candidates against an imperfect
 *   verifier increases false-positive leakage (~ 0.08 * (1 - precision) * log2(K)).
 * - Consequently:
 *     (1) High-precision deterministic verifier (p ~ 0.98) + wide sampling (K >= 6) climbs strongly.
 *     (2) K = 1 yields far lower gain (Pass@1 discovers no new hard prompts beyond current ability).
 *     (3) Noisy LLM-as-a-Judge (p <= 0.68) plateaus low or degrades via false-positive contamination.
 *     (4) Unverified self-training (useVerifier = false) suffers severe Model Collapse.
 */
export function simulateRestEmTrajectory(options: RestEmSimulationOptions): RestEmStep[] {
  const generations = Math.max(1, Math.floor(options.generations));
  const promptCount = options.promptCount ?? 1000;
  const k = Math.max(1, Math.floor(options.samplesPerPrompt));
  const precision = clamp(options.verifierPrecision, 0.5, 1);

  let acc = clamp(options.initialAccuracy, 0.05, 0.99);
  let tailDiversity = 1.0;
  const steps: RestEmStep[] = [];

  for (let gen = 0; gen <= generations; gen++) {
    if (gen === 0) {
      steps.push({
        generation: 0,
        strategy: options.useVerifier ? "rest_em_verified" : "unverified_self_train",
        accuracy: round4(acc),
        verifiedYieldRate: round4(acc),
        tailDiversity: round4(tailDiversity),
        retainedSamples: promptCount,
      });
      continue;
    }

    if (options.useVerifier) {
      const trueAccept = acc * precision;
      const falseAccept = (1 - acc) * (1 - precision);
      const acceptRatePerSample = Math.max(1e-6, trueAccept + falseAccept);
      const basePurity = trueAccept / acceptRatePerSample;

      // Best-of-K selection against an imperfect verifier amplifies false-positive hacking.
      const noisySelectionLeak = 0.08 * (1 - precision) * Math.log2(k);
      const effectivePurity = clamp(basePurity - noisySelectionLeak, 0.05, 0.99);

      // Probability of finding at least 1 genuinely correct verified trace among K samples.
      const trueCoverage = 1 - Math.pow(1 - trueAccept, k);
      const anyAcceptCoverage = 1 - Math.pow(1 - acceptRatePerSample, k);

      // M-step target combines dataset purity and exploration coverage (capped by diversity retention).
      const targetAcc = clamp(effectivePurity * (0.35 + 0.65 * trueCoverage), 0.05, 0.99);
      const learningRate = 0.52;
      tailDiversity = clamp(tailDiversity * 0.965, 0.35, 1.0);
      acc = clamp((acc + learningRate * (targetAcc - acc)) * (0.95 + 0.05 * tailDiversity), 0.05, 0.99);

      steps.push({
        generation: gen,
        strategy: "rest_em_verified",
        accuracy: round4(acc),
        verifiedYieldRate: round4(effectivePurity),
        tailDiversity: round4(tailDiversity),
        retainedSamples: Math.round(promptCount * anyAcceptCoverage),
      });
    } else {
      // Unverified self-training: tails truncate aggressively and hallucination errors compound.
      tailDiversity = clamp(tailDiversity * 0.78, 0.08, 1.0);
      const errorAmplification = 0.14 + (1 - acc) * 0.18;
      acc = clamp(acc * (1 - errorAmplification) * (0.85 + 0.15 * tailDiversity), 0.04, 0.99);

      steps.push({
        generation: gen,
        strategy: "unverified_self_train",
        accuracy: round4(acc),
        verifiedYieldRate: round4(acc),
        tailDiversity: round4(tailDiversity),
        retainedSamples: promptCount,
      });
    }
  }

  return steps;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function round4(v: number): number {
  return Number(v.toFixed(4));
}
