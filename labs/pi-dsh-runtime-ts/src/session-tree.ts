/**
 * Pi-style Append-Only JSONL Tree Session Manager.
 *
 * Physical storage: Append-only `.jsonl` file (crash-safe, git/diff friendly, stream-appendable).
 * Logical structure: Branchable tree via `id` + `parentId` (just like Git commits!).
 *
 * Why a tree instead of a flat `messages[]` array?
 *   1. `/fork` & `/tree` time-travel: explore an alternative debugging path without erasing history.
 *   2. Safe Compaction: append a `compaction` summary node as a new child instead of mutating old records.
 *   3. Prefix Cache friendly: active prompt path compiles deterministically Root -> Current Leaf.
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import type { ChatMessage } from "./pi-ai.ts";

export type SessionNodeType =
  | "session_header"
  | "message"
  | "steer"
  | "follow_up"
  | "subagent_summary"
  | "compaction"
  | "branch_checkout"
  | "trajectory";

export interface SessionNode {
  id: string;
  parentId: string | null;
  timestamp: string;
  type: SessionNodeType;
  branchLabel?: string;
  message?: ChatMessage;
  summary?: string;
  data?: Record<string, unknown>;
}

export class JsonlSessionTree {
  readonly sessionId: string;
  private readonly filePath?: string;
  private readonly nodes = new Map<string, SessionNode>();
  private readonly childrenByParent = new Map<string | null, string[]>();
  private seq = 0;
  private currentLeafId: string | null = null;

  constructor(opts: { sessionId: string; filePath?: string; systemPrompt?: string }) {
    this.sessionId = opts.sessionId;
    this.filePath = opts.filePath;

    if (this.filePath && existsSync(this.filePath)) {
      this.loadFromDisk(this.filePath);
    }

    // Initialize cleanly if file did not exist OR existed as an empty 0-byte file
    if (this.nodes.size === 0) {
      const root = this.append({
        type: "session_header",
        branchLabel: "main",
        data: { sessionId: this.sessionId, version: 1 },
      });
      if (opts.systemPrompt) {
        this.append({
          type: "message",
          message: { role: "system", content: opts.systemPrompt },
        });
      }
      this.currentLeafId = this.currentLeafId ?? root.id;
    }
  }

  private loadFromDisk(filePath: string): void {
    const raw = readFileSync(filePath, "utf8");
    const lines = raw.split(/\r?\n/).filter((l: string) => l.trim().length > 0);
    for (const line of lines) {
      const rec = JSON.parse(line) as SessionNode & { targetNodeId?: string };
      if (rec.type === "branch_checkout" && rec.targetNodeId && this.nodes.has(rec.targetNodeId)) {
        this.currentLeafId = rec.targetNodeId;
        continue;
      }
      this.indexNode(rec);
      this.currentLeafId = rec.id;
      const numMatch = /^n(\d+)$/.exec(rec.id);
      if (numMatch) {
        this.seq = Math.max(this.seq, Number(numMatch[1]));
      } else {
        this.seq += 1;
      }
    }
  }

  private indexNode(node: SessionNode): void {
    this.nodes.set(node.id, node);
    const list = this.childrenByParent.get(node.parentId) ?? [];
    list.push(node.id);
    this.childrenByParent.set(node.parentId, list);
  }

  private persistNode(node: SessionNode): void {
    if (!this.filePath) return;
    mkdirSync(dirname(this.filePath), { recursive: true });
    appendFileSync(this.filePath, `${JSON.stringify(node)}\n`, "utf8");
  }

  getLeafId(): string | null {
    return this.currentLeafId;
  }

  getNode(id: string): SessionNode | undefined {
    return this.nodes.get(id);
  }

  getAllNodes(): SessionNode[] {
    return Array.from(this.nodes.values());
  }

  append(input: {
    type: SessionNodeType;
    message?: ChatMessage;
    summary?: string;
    branchLabel?: string;
    data?: Record<string, unknown>;
    parentId?: string | null;
  }): SessionNode {
    const id = `n${++this.seq}`;
    const parentId = input.parentId !== undefined ? input.parentId : this.currentLeafId;
    const node: SessionNode = {
      id,
      parentId,
      timestamp: new Date().toISOString(),
      type: input.type,
      branchLabel: input.branchLabel,
      message: input.message,
      summary: input.summary,
      data: input.data,
    };

    this.indexNode(node);
    this.currentLeafId = node.id;
    this.persistNode(node);
    return node;
  }

  /**
   * Fork / time-travel to any historical node: moves the active leaf pointer so the next
   * append creates a sibling branch without mutating or deleting past history.
   */
  checkout(targetNodeId: string): SessionNode {
    const node = this.nodes.get(targetNodeId);
    if (!node) {
      throw new Error(`Cannot checkout unknown session node "${targetNodeId}".`);
    }
    this.currentLeafId = node.id;
    // Persist checkout pointer so disk replay resumes at the forked branch!
    if (this.filePath) {
      mkdirSync(dirname(this.filePath), { recursive: true });
      appendFileSync(
        this.filePath,
        `${JSON.stringify({ type: "branch_checkout", targetNodeId: node.id, timestamp: new Date().toISOString() })}\n`,
        "utf8",
      );
    }
    return node;
  }

  /** Returns the ordered path from root down to `leafId` (default: active leaf). */
  getPath(leafId = this.currentLeafId): SessionNode[] {
    const path: SessionNode[] = [];
    let cur = leafId;
    while (cur) {
      const node = this.nodes.get(cur);
      if (!node) break;
      path.push(node);
      cur = node.parentId;
    }
    return path.reverse();
  }

  /**
   * Compiles the active LLM message array from Root -> Current Leaf.
   * Respects `compaction` checkpoints: keeps the initial system prompt + latest compaction
   * summary + all nodes after that compaction checkpoint!
   */
  compileActiveMessages(leafId = this.currentLeafId): ChatMessage[] {
    const path = this.getPath(leafId);
    let lastCompactionIdx = -1;
    for (let i = path.length - 1; i >= 0; i--) {
      if (path[i]!.type === "compaction") {
        lastCompactionIdx = i;
        break;
      }
    }

    const messages: ChatMessage[] = [];
    const systemNode = path.find((n) => n.type === "message" && n.message?.role === "system");

    if (lastCompactionIdx >= 0) {
      const comp = path[lastCompactionIdx]!;
      const compactionSummaryBlock = `[历史上下文压缩摘要]\n${comp.summary ?? ""}`;
      if (systemNode?.message) {
        // Fold compaction summary cleanly into system context to avoid violating strict
        // user/assistant role alternation (e.g. Anthropic Messages API)!
        messages.push({
          role: "system",
          content: `${systemNode.message.content}\n\n${compactionSummaryBlock}`,
          meta: { compactedFromNodeId: comp.id },
        });
      } else {
        messages.push({
          role: "system",
          content: compactionSummaryBlock,
          meta: { compactedFromNodeId: comp.id },
        });
      }
      for (let i = lastCompactionIdx + 1; i < path.length; i++) {
        const msg = path[i]!.message;
        if (msg && msg.role !== "system") messages.push(msg);
      }
      return messages;
    }

    for (const node of path) {
      if (node.message) messages.push(node.message);
    }
    return messages;
  }

  /** Appends a non-destructive compaction node summarizing older turns on the active branch. */
  compact(summaryText: string): SessionNode {
    return this.append({
      type: "compaction",
      summary: summaryText,
      data: { compactedAtLeaf: this.currentLeafId },
    });
  }

  /** Renders an ASCII `/tree` diagram showing all branches and the active leaf (`*`). */
  renderAsciiTree(): string {
    const roots = this.childrenByParent.get(null) ?? [];
    const lines: string[] = [];

    const visit = (id: string, prefix: string, isLast: boolean) => {
      const node = this.nodes.get(id);
      if (!node) return;
      const activeMark = id === this.currentLeafId ? "  <-- ACTIVE LEAF *" : "";
      const roleTag = node.message ? `:${node.message.role}` : "";
      const branchTag = node.branchLabel ? ` [${node.branchLabel}]` : "";
      const previewSource = node.message?.content || node.summary || JSON.stringify(node.data ?? {});
      const preview = previewSource.replace(/\s+/g, " ").slice(0, 46);
      const connector = prefix === "" ? "" : isLast ? "└─ " : "├─ ";
      lines.push(`${prefix}${connector}${node.id} (${node.type}${roleTag})${branchTag}: ${preview}${activeMark}`);

      const children = this.childrenByParent.get(id) ?? [];
      const nextPrefix = prefix === "" ? "  " : prefix + (isLast ? "   " : "│  ");
      children.forEach((cid, idx) => visit(cid, nextPrefix, idx === children.length - 1));
    };

    roots.forEach((rid, idx) => visit(rid, "", idx === roots.length - 1));
    return lines.join("\n");
  }
}
