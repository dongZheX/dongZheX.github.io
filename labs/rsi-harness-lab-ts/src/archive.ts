import { DEFAULT_GEN0_POLICY, executeHarnessOnTasks } from "./harness-runner.ts";
import { proposeNextHarnessMutation } from "./proposer.ts";
import type {
  EvolutionArchiveEntry,
  FrozenModelEngine,
  HarnessPolicy,
  MutationProposal,
  SimMemoryEntry,
} from "./types.ts";
import { computeHarnessComplexity, ImmutableVerifierGate } from "./verifier.ts";

/**
 * Darwin Gödel Machine (DGM) Archive + Google Continual RSI Self-Improvement Memory (SIM).
 *
 * Demonstrates:
 *   1. Bounded empirical self-improvement: propose -> sandbox evaluate -> gate -> archive.
 *   2. Atomic rollback to any previous promoted generation (synchronizing SIM active state).
 *   3. SIM-guided ablation pruning ("Model Eats the Harness") when upgrading to a stronger base
 *      model, committing the pruned policy as a new active archive entry.
 */
export class HarnessEvolutionArchive {
  readonly #gate: ImmutableVerifierGate;
  readonly #entries: EvolutionArchiveEntry[] = [];
  readonly #simMemory: SimMemoryEntry[] = [];
  #activeEntryId: string | null = null;
  #seq = 0;

  constructor(gate: ImmutableVerifierGate) {
    this.#gate = gate;
  }

  get entries(): readonly EvolutionArchiveEntry[] {
    return this.#entries;
  }

  get simMemory(): readonly SimMemoryEntry[] {
    return this.#simMemory;
  }

  get activeEntry(): EvolutionArchiveEntry {
    const found = this.#entries.find((e) => e.id === this.#activeEntryId);
    if (!found) {
      throw new Error("Archive not initialized. Call bootstrap(model) first.");
    }
    return found;
  }

  bootstrap(model: FrozenModelEngine, initialPolicy: HarnessPolicy = DEFAULT_GEN0_POLICY): EvolutionArchiveEntry {
    if (this.#entries.length > 0) {
      throw new Error("Archive already bootstrapped. Create a new archive instance for a fresh run.");
    }

    const trainEval = this.#gate.gradeSplit(
      "train",
      executeHarnessOnTasks(model, initialPolicy, this.#gate.trainTasks),
    );
    const holdoutEval = this.#gate.gradeSplit(
      "holdout",
      executeHarnessOnTasks(model, initialPolicy, this.#gate.holdoutTasks),
    );

    const entry: EvolutionArchiveEntry = {
      id: "gen-0",
      generation: 0,
      parentId: null,
      label: "gen0-baseline-unharnessed",
      modelId: model.modelId,
      weightsSha256: model.weightsSha256,
      policy: Object.freeze({ ...initialPolicy }),
      trainReport: trainEval.report,
      holdoutReport: holdoutEval.report,
      decision: {
        promoted: true,
        reasonCode: "PROMOTED",
        detail: "Gen 0 initial baseline registered in Evolution Archive.",
        complexityScore: computeHarnessComplexity(initialPolicy),
        integrityHash: this.#gate.integrityHash,
      },
      createdAt: new Date().toISOString(),
    };

    this.#entries.push(entry);
    this.#activeEntryId = entry.id;
    return entry;
  }

  evaluateAndMaybePromote(
    model: FrozenModelEngine,
    proposal: MutationProposal,
    options?: { externalDigestOverride?: string },
  ): EvolutionArchiveEntry {
    const parent = this.activeEntry;
    const candidatePolicy: HarnessPolicy = Object.freeze({
      ...parent.policy,
      ...proposal.patch,
    });

    const trainEval = this.#gate.gradeSplit(
      "train",
      executeHarnessOnTasks(model, candidatePolicy, this.#gate.trainTasks),
    );
    const holdoutEval = this.#gate.gradeSplit(
      "holdout",
      executeHarnessOnTasks(model, candidatePolicy, this.#gate.holdoutTasks),
    );

    const decision = this.#gate.decidePromotion({
      baselineTrain: parent.trainReport,
      baselineHoldout: parent.holdoutReport,
      candidateTrain: trainEval.report,
      candidateHoldout: holdoutEval.report,
      candidatePolicy,
      tamperDetected: trainEval.tamperDetected || holdoutEval.tamperDetected,
      externalDigestOverride: options?.externalDigestOverride,
    });

    this.#seq += 1;
    const entry: EvolutionArchiveEntry = {
      id: `gen-${this.#seq}`,
      generation: this.#seq,
      parentId: parent.id,
      label: proposal.label,
      modelId: model.modelId,
      weightsSha256: model.weightsSha256,
      policy: candidatePolicy,
      trainReport: trainEval.report,
      holdoutReport: holdoutEval.report,
      decision,
      createdAt: new Date().toISOString(),
    };

    this.#entries.push(entry);

    if (decision.promoted) {
      this.#activeEntryId = entry.id;
      const patchKeys = Object.keys(proposal.patch) as Array<keyof HarnessPolicy>;
      for (const patchKey of patchKeys) {
        this.#simMemory.push({
          id: `sim-${this.#simMemory.length + 1}`,
          generation: entry.generation,
          patchKey,
          targetFailure: proposal.targetFailure,
          rationale: proposal.rationale,
          trainDelta: Number((trainEval.report.passRate - parent.trainReport.passRate).toFixed(4)),
          holdoutDelta: Number((holdoutEval.report.passRate - parent.holdoutReport.passRate).toFixed(4)),
          status: "active",
        });
      }
    }

    return entry;
  }

  runAutoEvolution(model: FrozenModelEngine, maxSteps = 6): EvolutionArchiveEntry[] {
    const history: EvolutionArchiveEntry[] = [];
    const rejectedPatchKeys = new Set<keyof HarnessPolicy>();

    for (let step = 0; step < maxSteps; step++) {
      const parent = this.activeEntry;
      const proposal = proposeNextHarnessMutation(
        parent.trainReport,
        parent.policy,
        this.#simMemory,
        rejectedPatchKeys,
      );
      if (!proposal) break;

      const entry = this.evaluateAndMaybePromote(model, proposal);
      history.push(entry);
      if (!entry.decision.promoted) {
        for (const k of Object.keys(proposal.patch) as Array<keyof HarnessPolicy>) {
          rejectedPatchKeys.add(k);
        }
        continue;
      }
    }
    return history;
  }

  /**
   * Lossless atomic rollback: restores active pointer AND marks SIM entries
   * introduced after target generation (or absent from target policy) as "rolled_back"
   * so SIM memory never desynchronizes from active policy.
   */
  rollbackTo(entryId: string): EvolutionArchiveEntry {
    const target = this.#entries.find((e) => e.id === entryId && e.decision.promoted);
    if (!target) {
      throw new Error(`Cannot rollback: promoted entry "${entryId}" not found.`);
    }
    this.#activeEntryId = target.id;

    for (let i = 0; i < this.#simMemory.length; i++) {
      const sim = this.#simMemory[i]!;
      if (sim.status === "active" && (sim.generation > target.generation || !target.policy[sim.patchKey])) {
        this.#simMemory[i] = { ...sim, status: "rolled_back" };
      }
    }

    return target;
  }

  /**
   * "Model Eats the Harness" + Google SIM-Guided Sequential Ablation Pruning.
   *
   * When upgrading from a weaker base model (v1) to a stronger next-gen model (v2):
   * - Only tests SIM entries that are currently enabled in `workingPolicy`.
   * - Updates baseline pass rates whenever an ablation is accepted (so a later step cannot
   *   silently regress a gain unlocked by removing an interfering old patch).
   * - Records the pruned v2 policy as a new promoted EvolutionArchiveEntry and updates `activeEntry`.
   */
  pruneForUpgradedModel(upgradedModel: FrozenModelEngine): {
    prunedKeys: Array<keyof HarnessPolicy>;
    retainedKeys: Array<keyof HarnessPolicy>;
    finalPolicy: HarnessPolicy;
    promotedEntry: EvolutionArchiveEntry;
    trainPassRate: number;
    holdoutPassRate: number;
  } {
    const parent = this.activeEntry;
    let workingPolicy: HarnessPolicy = { ...parent.policy };
    let baselineTrain = this.#gate.gradeSplit(
      "train",
      executeHarnessOnTasks(upgradedModel, workingPolicy, this.#gate.trainTasks),
    ).report;
    let baselineHoldout = this.#gate.gradeSplit(
      "holdout",
      executeHarnessOnTasks(upgradedModel, workingPolicy, this.#gate.holdoutTasks),
    ).report;

    const prunedKeys: Array<keyof HarnessPolicy> = [];
    const retainedKeys: Array<keyof HarnessPolicy> = [];

    for (let i = 0; i < this.#simMemory.length; i++) {
      const sim = this.#simMemory[i]!;
      if (sim.status !== "active" || !workingPolicy[sim.patchKey]) continue;

      const ablatedPolicy: HarnessPolicy = { ...workingPolicy, [sim.patchKey]: false };
      const ablatedTrain = this.#gate.gradeSplit(
        "train",
        executeHarnessOnTasks(upgradedModel, ablatedPolicy, this.#gate.trainTasks),
      ).report;
      const ablatedHoldout = this.#gate.gradeSplit(
        "holdout",
        executeHarnessOnTasks(upgradedModel, ablatedPolicy, this.#gate.holdoutTasks),
      ).report;

      if (
        ablatedTrain.passRate >= baselineTrain.passRate &&
        ablatedHoldout.passRate >= baselineHoldout.passRate
      ) {
        workingPolicy = ablatedPolicy;
        baselineTrain = ablatedTrain;
        baselineHoldout = ablatedHoldout;
        prunedKeys.push(sim.patchKey);
        this.#simMemory[i] = { ...sim, status: "pruned_absorbed_by_model" };
      } else {
        retainedKeys.push(sim.patchKey);
      }
    }

    const frozenFinal = Object.freeze({ ...workingPolicy });
    this.#seq += 1;
    const promotedEntry: EvolutionArchiveEntry = {
      id: `gen-${this.#seq}-pruned`,
      generation: this.#seq,
      parentId: parent.id,
      label: `sim-pruned-for-${upgradedModel.modelId}`,
      modelId: upgradedModel.modelId,
      weightsSha256: upgradedModel.weightsSha256,
      policy: frozenFinal,
      trainReport: baselineTrain,
      holdoutReport: baselineHoldout,
      decision: {
        promoted: true,
        reasonCode: "PROMOTED",
        detail: `Upgraded to ${upgradedModel.modelId}: pruned [${prunedKeys.join(", ")}], retained [${retainedKeys.join(", ")}].`,
        complexityScore: computeHarnessComplexity(frozenFinal),
        integrityHash: this.#gate.integrityHash,
      },
      createdAt: new Date().toISOString(),
    };

    this.#entries.push(promotedEntry);
    this.#activeEntryId = promotedEntry.id;

    return {
      prunedKeys,
      retainedKeys,
      finalPolicy: frozenFinal,
      promotedEntry,
      trainPassRate: baselineTrain.passRate,
      holdoutPassRate: baselineHoldout.passRate,
    };
  }
}
