/**
 * Standard MCP (Model Context Protocol) JSON-RPC 2.0 stdio Server for MemoryHub.
 *
 * Hardened against malformed JSON-RPC envelopes (`null`, arrays, wrong jsonrpc version),
 * invalid tool parameter enums (`tier`, `helpful`), and missing records (never emits
 * `undefined` `text` fields; returns MCP `isError: true` on tool domain failures).
 */

import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import type { MemoryHub } from "./hub.ts";
import type { MemoryTier } from "./types.ts";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const VALID_TIERS = new Set<MemoryTier>(["working", "episodic", "semantic", "procedural"]);

const MCP_TOOLS = [
  {
    name: "memory_remember",
    description: "Store or consolidate a long-term memory into MemoryHub (auto-redacts secrets, quarantines prompt injection, and supersedes conflicting facts).",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        content: { type: "string" },
        tier: { type: "string", enum: ["working", "episodic", "semantic", "procedural"] },
        tenantId: { type: "string" },
        projectId: { type: "string" },
        sourceAgent: { type: "string" },
        topicKey: { type: "string" },
        idempotencyKey: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["title", "content", "tier", "tenantId", "projectId", "sourceAgent"],
    },
  },
  {
    name: "memory_recall",
    description: "Recall memories using Pre-Filtered BM25 + Dense + Refs Graph + Hopfield expansion, Cognitive Forgetting Curve, Normalized MMR, and ContextFirewall.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        tenantId: { type: "string" },
        projectId: { type: "string" },
        agentId: { type: "string" },
        topK: { type: "number" },
      },
      required: ["query", "tenantId", "projectId", "agentId"],
    },
  },
  {
    name: "memory_feedback",
    description: "Record helpful/unhelpful outcome feedback to reinforce or decay a recalled memory.",
    inputSchema: {
      type: "object",
      properties: { memoryId: { type: "string" }, helpful: { type: "boolean" } },
      required: ["memoryId", "helpful"],
    },
  },
  {
    name: "memory_handoff",
    description: "Package structured cross-agent handoff context from one coding/workflow agent to another.",
    inputSchema: {
      type: "object",
      properties: {
        fromAgent: { type: "string" },
        toAgent: { type: "string" },
        tenantId: { type: "string" },
        projectId: { type: "string" },
        taskSummary: { type: "string" },
        decisions: { type: "array", items: { type: "string" } },
      },
      required: ["fromAgent", "toAgent", "tenantId", "projectId", "taskSummary", "decisions"],
    },
  },
  {
    name: "memory_stats",
    description: "Inspect MemoryHub storage counts, HA health status, and circuit breaker states.",
    inputSchema: { type: "object", properties: {} },
  },
];

function requireString(args: Record<string, unknown>, key: string): string {
  const v = args[key];
  if (typeof v !== "string" || v.trim().length === 0) {
    throw Object.assign(new Error(`Invalid or missing string parameter "${key}"`), { rpcCode: -32602 });
  }
  return v;
}

export class MemoryHubMcpServer {
  private readonly hub: MemoryHub;
  private readonly input: Readable;
  private readonly output: Writable;

  constructor(opts: { hub: MemoryHub; input: Readable; output: Writable }) {
    this.hub = opts.hub;
    this.input = opts.input;
    this.output = opts.output;
  }

  private send(msg: Record<string, unknown>): void {
    this.output.write(`${JSON.stringify({ jsonrpc: "2.0", ...msg })}\n`);
  }

  start(): Promise<void> {
    const rl = createInterface({ input: this.input, crlfDelay: Infinity });
    return new Promise((resolve) => {
      rl.on("line", (raw: string) => {
        const line = raw.trim();
        if (!line) return;
        this.handleLine(line);
      });
      rl.on("close", () => resolve());
    });
  }

  private handleLine(line: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      this.send({ id: null, error: { code: -32700, message: "Parse error" } });
      return;
    }

    // Strict JSON-RPC 2.0 envelope check (never crashes on `null` or array!)
    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed) ||
      (parsed as Record<string, unknown>).jsonrpc !== "2.0" ||
      typeof (parsed as Record<string, unknown>).method !== "string"
    ) {
      const maybeId =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? ((parsed as Record<string, unknown>).id ?? null)
          : null;
      this.send({ id: maybeId, error: { code: -32600, message: "Invalid Request" } });
      return;
    }

    const req = parsed as JsonRpcRequest;
    if (req.id === undefined) return; // Notification

    try {
      if (req.method === "initialize") {
        this.send({
          id: req.id,
          result: {
            protocolVersion: "2025-03-26",
            serverInfo: { name: "memory-hub-ts", version: "1.1.0" },
            capabilities: { tools: {} },
          },
        });
        return;
      }

      if (req.method === "tools/list") {
        this.send({ id: req.id, result: { tools: MCP_TOOLS } });
        return;
      }

      if (req.method === "tools/call") {
        const name = typeof req.params?.name === "string" ? req.params.name : "";
        const args =
          req.params?.arguments && typeof req.params.arguments === "object" && !Array.isArray(req.params.arguments)
            ? (req.params.arguments as Record<string, unknown>)
            : {};
        const outcome = this.dispatchTool(name, args);
        this.send({
          id: req.id,
          result: {
            content: [{ type: "text", text: JSON.stringify(outcome.data, null, 2) }],
            ...(outcome.isError ? { isError: true } : {}),
          },
        });
        return;
      }

      this.send({ id: req.id, error: { code: -32601, message: `Method not found: ${req.method}` } });
    } catch (err) {
      const e = err as Error & { rpcCode?: number };
      this.send({
        id: req.id,
        error: { code: e.rpcCode ?? -32000, message: e.message || String(err) },
      });
    }
  }

  private dispatchTool(name: string, args: Record<string, unknown>): { data: unknown; isError?: boolean } {
    switch (name) {
      case "memory_remember": {
        const rawTier = requireString(args, "tier") as MemoryTier;
        if (!VALID_TIERS.has(rawTier)) {
          throw Object.assign(
            new Error(`Invalid tier "${rawTier}". Expected one of: working, episodic, semantic, procedural`),
            { rpcCode: -32602 },
          );
        }
        return {
          data: this.hub.remember({
            title: requireString(args, "title"),
            content: requireString(args, "content"),
            tier: rawTier,
            scope: {
              tenantId: requireString(args, "tenantId"),
              projectId: requireString(args, "projectId"),
              visibility: "team",
            },
            sourceAgent: requireString(args, "sourceAgent"),
            topicKey: typeof args.topicKey === "string" ? args.topicKey : undefined,
            idempotencyKey: typeof args.idempotencyKey === "string" ? args.idempotencyKey : undefined,
            tags: Array.isArray(args.tags) ? args.tags.map(String) : undefined,
          }),
        };
      }
      case "memory_recall":
        return {
          data: this.hub.recall({
            query: requireString(args, "query"),
            principal: {
              tenantId: requireString(args, "tenantId"),
              projectId: requireString(args, "projectId"),
              agentId: requireString(args, "agentId"),
            },
            topK: typeof args.topK === "number" ? args.topK : 5,
          }),
        };
      case "memory_feedback": {
        const memoryId = requireString(args, "memoryId");
        if (typeof args.helpful !== "boolean") {
          throw Object.assign(new Error('Parameter "helpful" must be a boolean'), { rpcCode: -32602 });
        }
        const updated = this.hub.feedback(memoryId, args.helpful);
        if (!updated) {
          return { data: { found: false, error: `Memory "${memoryId}" not found` }, isError: true };
        }
        return { data: { found: true, item: updated } };
      }
      case "memory_handoff":
        return {
          data: this.hub.handoff({
            fromAgent: requireString(args, "fromAgent"),
            toAgent: requireString(args, "toAgent"),
            tenantId: requireString(args, "tenantId"),
            projectId: requireString(args, "projectId"),
            taskSummary: requireString(args, "taskSummary"),
            decisions: Array.isArray(args.decisions) ? args.decisions.map(String) : [],
          }),
        };
      case "memory_stats":
        return {
          data: {
            stats: this.hub.getStats(),
            health: this.hub.getHealthStatus(),
          },
        };
      default:
        throw Object.assign(new Error(`Unknown MCP tool: ${name}`), { rpcCode: -32602 });
    }
  }
}
