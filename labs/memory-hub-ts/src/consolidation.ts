/**
 * Write-Time Memory Governance, Visibility-Isolated Deduplication & True Bi-Temporal Consolidation.
 *
 * Tracks BOTH time axes cleanly:
 *   - Transaction Time: `createdAt` (when system learned it) & `expiredAt` (when system superseded it)
 *   - Event Time      : `validFrom` (when true in reality) & `validUntil` (when ceased being true)
 * Also enforces optimistic CAS (`expectedVersion`) & visibility isolation (private vs team).
 */

import { dotCosine } from "./hopfield.ts";
import { embedMemoryText } from "./index-engine.ts";
import { VersionConflictError } from "./markdown-store.ts";
import type { ConsolidationResult, MemoryItem, RememberInput } from "./types.ts";

let memoryCounter = 0;

export function nextMemoryId(): string {
  memoryCounter += 1;
  return `mem-${Date.now().toString(36)}-${String(memoryCounter).padStart(3, "0")}`;
}

function sameGovernanceLane(a: MemoryItem, input: RememberInput): boolean {
  if (a.scope.tenantId !== input.scope.tenantId) return false;
  if (a.scope.projectId !== input.scope.projectId) return false;
  if (a.scope.visibility !== input.scope.visibility) return false;
  if (input.scope.visibility === "private") {
    const aOwner = a.scope.ownerAgent ?? a.sourceAgent;
    const inOwner = input.scope.ownerAgent ?? input.sourceAgent;
    return aOwner === inOwner;
  }
  return true;
}

export function consolidateMemory(
  input: RememberInput,
  existingItems: MemoryItem[],
): { result: ConsolidationResult; mutatedExisting?: MemoryItem } {
  const nowDate = input.now ?? new Date();
  const txNowIso = nowDate.toISOString();
  const validFromIso = (input.validFrom ?? nowDate).toISOString();
  const incomingVec = embedMemoryText(`${input.title}\n${input.content}`);

  const sameLaneActive = existingItems.filter(
    (m) => m.status !== "superseded" && m.status !== "quarantined" && sameGovernanceLane(m, input),
  );

  // 1. Canonical `topicKey` slot resolution (with optimistic CAS version check!)
  if (input.topicKey) {
    const slotMatch = sameLaneActive.find((m) => m.topicKey === input.topicKey);
    if (slotMatch) {
      if (input.expectedVersion !== undefined && slotMatch.version !== input.expectedVersion) {
        throw new VersionConflictError(slotMatch.id, input.expectedVersion, slotMatch.version);
      }

      const sim = dotCosine(incomingVec, embedMemoryText(`${slotMatch.title}\n${slotMatch.content}`));
      if (sim >= 0.88) {
        const reinforced: MemoryItem = {
          ...slotMatch,
          version: slotMatch.version + 1,
          supportCount: slotMatch.supportCount + 1,
          confidence: Math.min(0.99, Number((slotMatch.confidence + 0.03).toFixed(3))),
          lastAccessedAt: txNowIso,
          status: "active",
        };
        return {
          result: {
            action: "REINFORCE",
            item: reinforced,
            reason: `Same topicKey "${input.topicKey}" with high similarity (${sim.toFixed(2)}) -> reinforced v${reinforced.version}`,
          },
          mutatedExisting: reinforced,
        };
      }

      // True Bi-Temporal SUPERSEDE: close BOTH event validity (`validUntil`) & transaction validity (`expiredAt`)
      const newItem: MemoryItem = {
        id: nextMemoryId(),
        version: slotMatch.version + 1,
        title: input.title,
        content: input.content,
        tier: input.tier,
        status: "active",
        scope: input.scope,
        sourceAgent: input.sourceAgent,
        topicKey: input.topicKey,
        tags: input.tags ?? [],
        refs: Array.from(new Set([...(input.refs ?? []), slotMatch.id])),
        confidence: input.confidence ?? 0.9,
        accessCount: 0,
        supportCount: 1,
        gainScore: 0,
        contradictionCount: 0,
        createdAt: txNowIso,
        expiredAt: null,
        validFrom: validFromIso,
        validUntil: null,
        lastAccessedAt: txNowIso,
        supersededBy: null,
      };

      const supersededOld: MemoryItem = {
        ...slotMatch,
        version: slotMatch.version + 1,
        status: "superseded",
        validUntil: validFromIso,
        expiredAt: txNowIso,
        supersededBy: newItem.id,
        contradictionCount: slotMatch.contradictionCount + 1,
      };

      return {
        result: {
          action: "SUPERSEDE",
          item: newItem,
          supersededItemId: supersededOld.id,
          reason: `New reality on topicKey "${input.topicKey}" supersedes ${supersededOld.id} (validUntil=${validFromIso}, expiredAt=${txNowIso})`,
        },
        mutatedExisting: supersededOld,
      };
    }
  }

  // 2. Semantic near-duplicate check within the same visibility lane
  for (const m of sameLaneActive) {
    const sim = dotCosine(incomingVec, embedMemoryText(`${m.title}\n${m.content}`));
    if (sim >= 0.92) {
      const reinforced: MemoryItem = {
        ...m,
        version: m.version + 1,
        supportCount: m.supportCount + 1,
        lastAccessedAt: txNowIso,
        status: "active",
      };
      return {
        result: {
          action: "REINFORCE",
          item: reinforced,
          reason: `Semantic duplicate (${sim.toFixed(2)}) -> reinforced existing ${m.id} (v${reinforced.version})`,
        },
        mutatedExisting: reinforced,
      };
    }
  }

  // 3. Fresh memory -> ADD
  const created: MemoryItem = {
    id: nextMemoryId(),
    version: 1,
    title: input.title,
    content: input.content,
    tier: input.tier,
    status: "active",
    scope: input.scope,
    sourceAgent: input.sourceAgent,
    topicKey: input.topicKey,
    tags: input.tags ?? [],
    refs: input.refs ?? [],
    confidence: input.confidence ?? 0.85,
    accessCount: 0,
    supportCount: 1,
    gainScore: 0,
    contradictionCount: 0,
    createdAt: txNowIso,
    expiredAt: null,
    validFrom: validFromIso,
    validUntil: null,
    lastAccessedAt: txNowIso,
    supersededBy: null,
  };

  return {
    result: {
      action: "ADD",
      item: created,
      reason: `Added new ${created.tier} memory ${created.id} (v1)`,
    },
  };
}
