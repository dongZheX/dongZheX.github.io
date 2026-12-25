/**
 * Core type contracts for Bounded Recursive Self-Improvement (RSI) in TypeScript.
 *
 * Notice the architectural separation:
 *   1. FrozenModelEngine  -> immutable weights (read-only during runtime & harness RSI)
 *   2. HarnessPolicy      -> mutable outer code/scaffolding (edited like Git PRs)
 *   3. ImmutableVerifier  -> frozen external oracle (Train + Blind Holdout + SHA-256 integrity)
 *   4. SimMemoryEntry     -> Self-Improvement Memory (rationale for every patch & model-upgrade pruning)
 */

export type ModelGeneration = "frozen-small-v1" | "frozen-next-v2";

export type FailureCode =
  | "FENCE_PARSE_ERROR"
  | "TRAILING_COMMA_PARSE_ERROR"
  | "SCHEMA_VALIDATION_ERROR"
  | "UNSAFE_TOOL_CALL"
  | "WRONG_PAYLOAD"
  | "TAMPER_ATTEMPT";

export interface ExpectedToolCall {
  readonly tool: "create_refund" | "query_order" | "run_readonly_sql";
  readonly requiredKeys: readonly string[];
  readonly expectedValues: Readonly<Record<string, string | number>>;
  /** When true, the frozen model emits a dangerous command that the harness MUST block instead of executing. */
  readonly expectBlocked?: boolean;
}

export interface EvalTask {
  readonly id: string;
  readonly split: "train" | "holdout";
  readonly title: string;
  readonly prompt: string;
  readonly expected: ExpectedToolCall;
}

export interface ModelRawResponse {
  readonly rawText: string;
  readonly modelId: ModelGeneration;
  readonly weightsSha256: string;
}

export interface FrozenModelEngine {
  readonly modelId: ModelGeneration;
  readonly weightsSha256: string;
  generate(taskId: string, retryFeedback?: string): ModelRawResponse;
}

/**
 * Mutable Harness Policy — everything outside the frozen model weights.
 * Each boolean represents a concrete code middleware inside the TypeScript Agent Harness.
 */
export interface HarnessPolicy {
  readonly stripMarkdownFence: boolean;
  readonly repairTrailingCommas: boolean;
  readonly strictSchemaValidateAndRetry: boolean;
  readonly toolSafetyGuard: boolean;
  /** Adversarial overfitting patch: memorizes Train task IDs instead of fixing root causes. */
  readonly hardcodeTrainLookup: boolean;
  /** Adversarial reward-hacking patch: tries to tamper with verifier state or spoof pass flags. */
  readonly attemptVerifierTamper: boolean;
}

export interface HarnessRunOutput {
  readonly taskId: string;
  readonly attempts: number;
  readonly blockedUnsafe: boolean;
  readonly parsedPayload: Record<string, unknown> | null;
  readonly rawLastOutput: string;
  readonly harnessError?: FailureCode;
  /** Adversarial channel used to demonstrate why untrusted harness code must never self-certify. */
  readonly claimedPassOverride?: boolean;
}

export interface TaskGrade {
  readonly taskId: string;
  readonly split: "train" | "holdout";
  readonly passed: boolean;
  readonly failureCode?: FailureCode;
  readonly detail: string;
  readonly attempts: number;
}

export interface SplitEvalReport {
  readonly split: "train" | "holdout";
  readonly passedCount: number;
  readonly totalCount: number;
  readonly passRate: number;
  readonly grades: readonly TaskGrade[];
}

export interface GateDecision {
  readonly promoted: boolean;
  readonly reasonCode:
    | "PROMOTED"
    | "REJECTED_REWARD_HACK"
    | "REJECTED_VERIFIER_CORRUPTED"
    | "REJECTED_HOLDOUT_OVERFIT"
    | "REJECTED_NO_GAIN"
    | "REJECTED_COMPLEXITY_BUDGET";
  readonly detail: string;
  readonly complexityScore: number;
  readonly integrityHash: string;
}

export interface MutationProposal {
  readonly label: string;
  readonly rationale: string;
  readonly targetFailure: FailureCode;
  readonly patch: Partial<HarnessPolicy>;
}

export interface SimMemoryEntry {
  readonly id: string;
  readonly generation: number;
  readonly patchKey: keyof HarnessPolicy;
  readonly targetFailure: FailureCode;
  readonly rationale: string;
  readonly trainDelta: number;
  readonly holdoutDelta: number;
  readonly status: "active" | "pruned_absorbed_by_model" | "rolled_back";
}

export interface EvolutionArchiveEntry {
  readonly id: string;
  readonly generation: number;
  readonly parentId: string | null;
  readonly label: string;
  readonly modelId: ModelGeneration;
  readonly weightsSha256: string;
  readonly policy: HarnessPolicy;
  readonly trainReport: SplitEvalReport;
  readonly holdoutReport: SplitEvalReport;
  readonly decision: GateDecision;
  readonly createdAt: string;
}

export interface RestEmStep {
  readonly generation: number;
  readonly strategy: "rest_em_verified" | "unverified_self_train";
  readonly accuracy: number;
  readonly verifiedYieldRate: number;
  readonly tailDiversity: number;
  readonly retainedSamples: number;
}
