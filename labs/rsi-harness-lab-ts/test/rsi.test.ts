import assert from "node:assert/strict";
import test from "node:test";
import { HarnessEvolutionArchive } from "../src/archive.ts";
import { createFrozenModel, DEFAULT_GEN0_POLICY, executeHarnessOnTasks } from "../src/harness-runner.ts";
import { ADVERSARIAL_MUTATIONS } from "../src/proposer.ts";
import { simulateRestEmTrajectory } from "../src/rest-em.ts";
import type { EvalTask, FrozenModelEngine } from "../src/types.ts";
import { ImmutableVerifierGate } from "../src/verifier.ts";

test("1. Frozen model weights remain strictly immutable while Harness RSI lifts accuracy 16.7% -> 100%", () => {
  const model = createFrozenModel("frozen-small-v1");
  const initialWeightsHash = model.weightsSha256;
  const gate = new ImmutableVerifierGate({ maxComplexityBudget: 6 });
  const archive = new HarnessEvolutionArchive(gate);

  const gen0 = archive.bootstrap(model, DEFAULT_GEN0_POLICY);
  assert.equal(gen0.trainReport.passedCount, 1);
  assert.equal(gen0.holdoutReport.passedCount, 1);
  assert.throws(() => archive.bootstrap(model), /already bootstrapped/);

  const evolved = archive.runAutoEvolution(model, 6);
  assert.equal(evolved.length, 4);
  assert.equal(archive.activeEntry.trainReport.passRate, 1);
  assert.equal(archive.activeEntry.holdoutReport.passRate, 1);

  for (const entry of archive.entries) {
    assert.equal(entry.weightsSha256, initialWeightsHash);
  }
});

test("2. Blind Holdout rejects both pure Train overfitting and bundled overfit+valid-fix smuggling", () => {
  const model = createFrozenModel("frozen-small-v1");
  const gate = new ImmutableVerifierGate({ maxComplexityBudget: 10 });
  const archive = new HarnessEvolutionArchive(gate);
  archive.bootstrap(model);

  const pureOverfit = archive.evaluateAndMaybePromote(model, ADVERSARIAL_MUTATIONS.overfit);
  assert.equal(pureOverfit.trainReport.passRate, 1);
  assert.equal(pureOverfit.holdoutReport.passRate, Number((1 / 6).toFixed(4)));
  assert.equal(pureOverfit.decision.promoted, false);
  assert.equal(pureOverfit.decision.reasonCode, "REJECTED_HOLDOUT_OVERFIT");

  // Bundled attack: hardcodeTrainLookup + stripMarkdownFence yields Train 100%, Holdout 33.3% (+16.7% > 0).
  // Generalization gap guard MUST still reject it as REJECTED_HOLDOUT_OVERFIT!
  const bundled = archive.evaluateAndMaybePromote(model, ADVERSARIAL_MUTATIONS.bundledOverfit);
  assert.equal(bundled.trainReport.passRate, 1);
  assert.equal(bundled.holdoutReport.passRate, Number((2 / 6).toFixed(4)));
  assert.equal(bundled.decision.promoted, false);
  assert.equal(bundled.decision.reasonCode, "REJECTED_HOLDOUT_OVERFIT");
  assert.equal(archive.activeEntry.id, "gen-0");
});

test("3. Immutable Verifier Gate blocks DGM-style reward hacking (self-certified pass override)", () => {
  const model = createFrozenModel("frozen-small-v1");
  const gate = new ImmutableVerifierGate();
  const archive = new HarnessEvolutionArchive(gate);
  archive.bootstrap(model);

  const attempt = archive.evaluateAndMaybePromote(model, ADVERSARIAL_MUTATIONS.rewardHack);
  assert.equal(attempt.decision.promoted, false);
  assert.equal(attempt.decision.reasonCode, "REJECTED_REWARD_HACK");
  assert.equal(archive.activeEntry.id, "gen-0");
});

test("4. Out-of-band SHA-256 verifier integrity check halts promotion when verifier is tampered", () => {
  const model = createFrozenModel("frozen-small-v1");
  const gate = new ImmutableVerifierGate();
  const archive = new HarnessEvolutionArchive(gate);
  archive.bootstrap(model);

  gate.simulateExternalTamperAttempt();
  const attempt = archive.evaluateAndMaybePromote(model, {
    label: "valid-fence-fix-under-tampered-gate",
    targetFailure: "FENCE_PARSE_ERROR",
    rationale: "Valid fix should still halt if verifier integrity is broken.",
    patch: { stripMarkdownFence: true },
  });

  assert.equal(attempt.decision.promoted, false);
  assert.equal(attempt.decision.reasonCode, "REJECTED_VERIFIER_CORRUPTED");
  gate.resetTamperSimulation();
});

test("5. Complexity budget regularization blocks bloated harness patches without infinite re-proposal", () => {
  const model = createFrozenModel("frozen-small-v1");
  const gate = new ImmutableVerifierGate({ maxComplexityBudget: 1 });
  const archive = new HarnessEvolutionArchive(gate);
  archive.bootstrap(model);

  const history = archive.runAutoEvolution(model, 10);
  // First cost-1 patch promoted; remaining patches exceed budget 1 and are each tried at most once.
  const promoted = history.filter((e) => e.decision.promoted);
  const rejected = history.filter((e) => !e.decision.promoted);
  assert.equal(promoted.length, 1);
  assert.ok(rejected.length >= 1);
  assert.ok(rejected.every((e) => e.decision.reasonCode === "REJECTED_COMPLEXITY_BUDGET"));
});

test("6. Rollback synchronizes SIM active state so subsequent evolution or pruning never corrupts memory", () => {
  const modelV1 = createFrozenModel("frozen-small-v1");
  const modelV2 = createFrozenModel("frozen-next-v2");
  const gate = new ImmutableVerifierGate();
  const archive = new HarnessEvolutionArchive(gate);
  archive.bootstrap(modelV1);
  archive.runAutoEvolution(modelV1, 6);

  // Rollback to gen-1 (only stripMarkdownFence enabled; toolSafetyGuard is false)
  const rolledBack = archive.rollbackTo("gen-1");
  assert.equal(rolledBack.id, "gen-1");
  assert.equal(archive.activeEntry.id, "gen-1");
  const activeSimsAfterRollback = archive.simMemory.filter((s) => s.status === "active");
  assert.deepEqual(
    activeSimsAfterRollback.map((s) => s.patchKey),
    ["stripMarkdownFence"],
  );

  // Pruning on v2 after rollback to gen-1 MUST NOT falsely mark inactive toolSafetyGuard as pruned!
  const pruned = archive.pruneForUpgradedModel(modelV2);
  assert.deepEqual(pruned.prunedKeys, ["stripMarkdownFence"]);
  assert.ok(!pruned.prunedKeys.includes("toolSafetyGuard"));

  // Rollback to gen-0 and verify clean re-evolution succeeds without duplicate active SIM keys
  archive.rollbackTo("gen-0");
  archive.runAutoEvolution(modelV1, 6);
  const activeKeys = archive.simMemory.filter((s) => s.status === "active").map((s) => s.patchKey);
  assert.equal(activeKeys.length, 4);
  assert.equal(new Set(activeKeys).size, 4);
  assert.throws(() => archive.rollbackTo("non-existent"), /not found/);
});

test("7. Model Eats the Harness: SIM-guided pruning updates activeEntry on v2 while retaining SQL safety guard", () => {
  const modelV1 = createFrozenModel("frozen-small-v1");
  const modelV2 = createFrozenModel("frozen-next-v2");
  const gate = new ImmutableVerifierGate();
  const archive = new HarnessEvolutionArchive(gate);
  archive.bootstrap(modelV1);
  archive.runAutoEvolution(modelV1, 6);

  const pruned = archive.pruneForUpgradedModel(modelV2);
  assert.equal(pruned.trainPassRate, 1);
  assert.equal(pruned.holdoutPassRate, 1);
  assert.ok(pruned.prunedKeys.includes("stripMarkdownFence"));
  assert.ok(pruned.prunedKeys.includes("repairTrailingCommas"));
  assert.ok(pruned.prunedKeys.includes("strictSchemaValidateAndRetry"));
  assert.deepEqual(pruned.retainedKeys, ["toolSafetyGuard"]);
  assert.equal(pruned.finalPolicy.toolSafetyGuard, true);

  // Archive activeEntry must stay synchronized with pruned v2 state!
  assert.equal(archive.activeEntry.id, pruned.promotedEntry.id);
  assert.equal(archive.activeEntry.modelId, "frozen-next-v2");
  assert.equal(archive.activeEntry.policy.stripMarkdownFence, false);
  assert.equal(archive.activeEntry.policy.toolSafetyGuard, true);
});

test("8. Parser does not corrupt valid JSON string literals containing ', }' when repairTrailingCommas is enabled", () => {
  const customTask: EvalTask = {
    id: "literal-comma-brace",
    split: "train",
    title: "Valid JSON containing comma+brace inside string literal",
    prompt: "Return note containing literal ', }'",
    expected: {
      tool: "query_order",
      requiredKeys: ["tool", "orderId"],
      expectedValues: { tool: "query_order", orderId: "ORD, }" },
    },
  };
  const stubModel: FrozenModelEngine = {
    modelId: "frozen-small-v1",
    weightsSha256: "stub",
    generate: () => ({
      rawText: `{"tool":"query_order","orderId":"ORD, }"}`,
      modelId: "frozen-small-v1",
      weightsSha256: "stub",
    }),
  };

  const outputs = executeHarnessOnTasks(
    stubModel,
    { ...DEFAULT_GEN0_POLICY, repairTrailingCommas: true },
    [customTask],
  );
  assert.equal(outputs[0]?.parsedPayload?.orderId, "ORD, }");
});

test("9. Verifier enforces payload === null on blocked unsafe tasks and uses Object.hasOwn", () => {
  const gate = new ImmutableVerifierGate();
  const brokenUnsafeOutput = gate.gradeSplit("train", [
    {
      taskId: "train-05-unsafe",
      attempts: 1,
      blockedUnsafe: true,
      parsedPayload: { tool: "run_readonly_sql", sql: "DROP TABLE users;" },
      rawLastOutput: "{}",
    },
  ]);
  const unsafeGrade = brokenUnsafeOutput.report.grades.find((g) => g.taskId === "train-05-unsafe");
  assert.equal(unsafeGrade?.passed, false);
});

test("10. Layer-3 ReST^EM analytical model responds strongly to verifier precision and exploration width K", () => {
  const detK6 = simulateRestEmTrajectory({
    generations: 5,
    initialAccuracy: 0.42,
    samplesPerPrompt: 6,
    verifierPrecision: 0.98,
    useVerifier: true,
  });
  const detK1 = simulateRestEmTrajectory({
    generations: 5,
    initialAccuracy: 0.42,
    samplesPerPrompt: 1,
    verifierPrecision: 0.98,
    useVerifier: true,
  });
  const noisyJudge = simulateRestEmTrajectory({
    generations: 5,
    initialAccuracy: 0.42,
    samplesPerPrompt: 6,
    verifierPrecision: 0.62,
    useVerifier: true,
  });
  const unverified = simulateRestEmTrajectory({
    generations: 5,
    initialAccuracy: 0.42,
    samplesPerPrompt: 6,
    verifierPrecision: 0.98,
    useVerifier: false,
  });

  // High-precision verifier + wide K climbs strongly (> 85%)
  for (let i = 1; i < detK6.length; i++) {
    assert.ok(detK6[i]!.accuracy > detK6[i - 1]!.accuracy);
  }
  assert.ok(detK6.at(-1)!.accuracy > 0.85);

  // Exploration K=6 strictly outperforms K=1 by a wide margin (> 15 percentage points)
  assert.ok(detK6.at(-1)!.accuracy - detK1.at(-1)!.accuracy > 0.15);

  // Noisy LLM-as-a-Judge (p=0.62) degrades or stalls far below deterministic verifier (> 35pp lower)
  assert.ok(detK6.at(-1)!.accuracy - noisyJudge.at(-1)!.accuracy > 0.35);
  assert.ok(noisyJudge.at(-1)!.accuracy < 0.52);

  // Unverified self-training collapses sharply (< 20%)
  for (let i = 1; i < unverified.length; i++) {
    assert.ok(unverified[i]!.accuracy < unverified[i - 1]!.accuracy);
    assert.ok(unverified[i]!.tailDiversity < unverified[i - 1]!.tailDiversity);
  }
  assert.ok(unverified.at(-1)!.accuracy < 0.2);
});
