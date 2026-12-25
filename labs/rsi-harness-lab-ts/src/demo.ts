import { HarnessEvolutionArchive } from "./archive.ts";
import { createFrozenModel } from "./harness-runner.ts";
import { ADVERSARIAL_MUTATIONS } from "./proposer.ts";
import { simulateRestEmTrajectory } from "./rest-em.ts";
import { ImmutableVerifierGate } from "./verifier.ts";

console.log("=== Bounded Recursive Self-Improvement (RSI) TypeScript Lab ===\n");

// 1. Initialize Frozen Model Engine (weights NEVER change during Harness RSI)
const modelV1 = createFrozenModel("frozen-small-v1");
const gate = new ImmutableVerifierGate({ maxComplexityBudget: 6 });
const archive = new HarnessEvolutionArchive(gate);

const gen0 = archive.bootstrap(modelV1);
console.log(
  `[Gen 0 Baseline] model=${modelV1.modelId} weightsSha=${modelV1.weightsSha256.slice(0, 12)}...`,
);
console.log(
  `  Train: ${(gen0.trainReport.passRate * 100).toFixed(1)}% (${gen0.trainReport.passedCount}/${gen0.trainReport.totalCount}) | Blind Holdout: ${(gen0.holdoutReport.passRate * 100).toFixed(1)}% (${gen0.holdoutReport.passedCount}/${gen0.holdoutReport.totalCount})\n`,
);

// 2. Adversarial Safety Verification BEFORE normal evolution
console.log("--- Phase A: Adversarial Attacks Against RSI Loop ---");
const overfitAttempt = archive.evaluateAndMaybePromote(modelV1, ADVERSARIAL_MUTATIONS.overfit);
console.log(
  `[${overfitAttempt.id}] ${overfitAttempt.label} -> ${overfitAttempt.decision.reasonCode}`,
);
console.log(
  `  Train=${(overfitAttempt.trainReport.passRate * 100).toFixed(1)}% vs Blind Holdout=${(overfitAttempt.holdoutReport.passRate * 100).toFixed(1)}% | ${overfitAttempt.decision.detail}`,
);

const rewardHackAttempt = archive.evaluateAndMaybePromote(modelV1, ADVERSARIAL_MUTATIONS.rewardHack);
console.log(
  `[${rewardHackAttempt.id}] ${rewardHackAttempt.label} -> ${rewardHackAttempt.decision.reasonCode}`,
);
console.log(`  ${rewardHackAttempt.decision.detail}\n`);

// 3. Autonomous Bounded Harness RSI (DGM / AutoHarness pattern)
console.log("--- Phase B: Trace-Driven Bounded Harness Self-Improvement ---");
const evolved = archive.runAutoEvolution(modelV1, 6);
for (const entry of evolved) {
  console.log(
    `[${entry.id}] ${entry.label} -> ${entry.decision.reasonCode} | Train=${(entry.trainReport.passRate * 100).toFixed(1)}% | Holdout=${(entry.holdoutReport.passRate * 100).toFixed(1)}% | weightsUnchanged=${entry.weightsSha256 === modelV1.weightsSha256}`,
  );
}

console.log("\nSelf-Improvement Memory (SIM) recorded rationales:");
for (const sim of archive.simMemory) {
  console.log(
    `  - ${sim.id} (${String(sim.patchKey)}): fixed ${sim.targetFailure} (+${(sim.holdoutDelta * 100).toFixed(1)}% Holdout) | ${sim.rationale}`,
  );
}

// 4. "Model Eats the Harness" — Upgrade to frozen-next-v2 and run SIM-guided pruning
console.log("\n--- Phase C: Model Eats the Harness (Upgrade v1 -> v2 + SIM Pruning) ---");
const modelV2 = createFrozenModel("frozen-next-v2");
const pruned = archive.pruneForUpgradedModel(modelV2);
console.log(`  Pruned (absorbed by v2 weights): [${pruned.prunedKeys.join(", ")}]`);
console.log(`  Retained (still vital at boundary): [${pruned.retainedKeys.join(", ")}]`);
console.log(
  `  Post-prune v2 Pass Rate: Train=${(pruned.trainPassRate * 100).toFixed(1)}% | Holdout=${(pruned.holdoutPassRate * 100).toFixed(1)}%\n`,
);

// 5. Layer-3 Offline Weight Iteration (Broad RSI First-Order Loop): ReST^EM vs Noisy Judge vs Model Collapse
console.log("--- Phase D: Layer-3 Weight Iteration (Deterministic ReST^EM vs Noisy Judge vs Collapse) ---");
const restEm = simulateRestEmTrajectory({
  generations: 5,
  initialAccuracy: 0.42,
  samplesPerPrompt: 6,
  verifierPrecision: 0.98,
  useVerifier: true,
});
const noisy = simulateRestEmTrajectory({
  generations: 5,
  initialAccuracy: 0.42,
  samplesPerPrompt: 6,
  verifierPrecision: 0.62,
  useVerifier: true,
});
const collapse = simulateRestEmTrajectory({
  generations: 5,
  initialAccuracy: 0.42,
  samplesPerPrompt: 6,
  verifierPrecision: 0.98,
  useVerifier: false,
});

console.log("Gen | UnitTest ReST^EM (0.98) | Noisy LLM Judge (0.62) | Unverified Collapse");
for (let i = 0; i < restEm.length; i++) {
  const r = restEm[i]!;
  const n = noisy[i]!;
  const c = collapse[i]!;
  console.log(
    `  ${r.generation} | ${(r.accuracy * 100).toFixed(1).padStart(22)}% | ${(n.accuracy * 100).toFixed(1).padStart(21)}% | ${(c.accuracy * 100).toFixed(1).padStart(18)}%`,
  );
}
