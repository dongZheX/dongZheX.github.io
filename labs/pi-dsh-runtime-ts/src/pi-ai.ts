/**
 * `pi-ai`-inspired Unified LLM Gateway.
 *
 * Key design lesson from Mario Zechner's `pi-mono` (and reused under the hood by DeepSeek Harness `dsh`):
 *   Do NOT write 20 fragile provider wrappers. Normalize the world into a handful of base wire
 *   protocols (OpenAI Chat Completions, Anthropic Messages, etc.) emitting one canonical
 *   `ModelStreamEvent` union, while tracking KV Prefix Cache hit rates accurately.
 */

import { createHash } from "node:crypto";

export type MessageRole = "system" | "user" | "assistant" | "tool";

export interface ToolCallRequest {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ChatMessage {
  role: MessageRole;
  content: string;
  toolCallId?: string;
  toolName?: string;
  toolCalls?: ToolCallRequest[];
  /** Metadata marker for steer / follow_up / subagent_summary traceability. */
  meta?: Record<string, unknown>;
}

export interface ToolSchema {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  /** Whether this tool mutates external state (requires serialization / optional HITL gate). */
  mutating?: boolean;
  /** Whether human confirmation is required before execution. */
  requiresApproval?: boolean;
}

export interface ModelRequest {
  model: string;
  messages: ChatMessage[];
  tools: ToolSchema[];
  signal?: AbortSignal;
}

export interface TokenUsage {
  inputTokens: number;
  cachedPrefixTokens: number;
  outputTokens: number;
  prefixCacheHitRatio: number;
}

export type ModelStreamEvent =
  | { type: "thinking_delta"; text: string }
  | { type: "text_delta"; text: string }
  | { type: "tool_call"; call: ToolCallRequest }
  | { type: "done"; stopReason: "end_turn" | "tool_use" | "aborted"; usage: TokenUsage };

export interface PiAiProvider {
  readonly protocol: "openai-completions" | "anthropic-messages" | "local-scenario";
  stream(req: ModelRequest): AsyncGenerator<ModelStreamEvent>;
}

/**
 * Estimates KV Prefix Cache hits by finding the longest common message prefix hash
 * shared with any previous LLM call in this runtime.
 *
 * Why this matters in production:
 *   If your runtime mutates historical messages, injects dynamic timestamps into system prompts,
 *   or needlessly spawns fresh Sub-Agents, prefix hashes diverge -> KV Cache drops from ~85% to 0%!
 */
export class PrefixCacheTracker {
  private readonly seenPrefixHashes = new Set<string>();

  /**
   * Real inference engines hash `[ToolSchemas + SystemPrompt + Messages]` in sequence!
   * Including `tools` as the initial prefix seed ensures dynamic plugin tool changes
   * realistically reflect KV Prefix Cache invalidation.
   */
  measure(messages: ChatMessage[], outputChars: number, tools: ToolSchema[] = []): TokenUsage {
    let runningHash = createHash("sha1").update(JSON.stringify(tools)).digest("hex");
    let cachedChars = 0;
    let totalChars = 0;
    let prefixStillMatched = true;

    for (const m of messages) {
      const serialized = JSON.stringify({
        role: m.role,
        content: m.content,
        toolCallId: m.toolCallId,
        toolCalls: m.toolCalls,
      });
      totalChars += serialized.length;
      runningHash = createHash("sha1").update(`${runningHash}|${serialized}`).digest("hex");

      if (prefixStillMatched && this.seenPrefixHashes.has(runningHash)) {
        cachedChars += serialized.length;
      } else {
        prefixStillMatched = false;
        this.seenPrefixHashes.add(runningHash);
      }
    }

    const inputTokens = Math.max(1, Math.ceil(totalChars / 3.2));
    const cachedPrefixTokens = Math.min(inputTokens, Math.floor(cachedChars / 3.2));
    const outputTokens = Math.max(1, Math.ceil(outputChars / 3.2));
    const prefixCacheHitRatio = Number((cachedPrefixTokens / inputTokens).toFixed(3));

    return { inputTokens, cachedPrefixTokens, outputTokens, prefixCacheHitRatio };
  }
}

/**
 * Real OpenAI-compatible wire adapter (`/v1/chat/completions`), compatible with
 * OpenAI, DeepSeek API, vLLM, and OpenRouter.
 */
export class OpenAICompatProvider implements PiAiProvider {
  readonly protocol = "openai-completions" as const;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly cacheTracker = new PrefixCacheTracker();

  constructor(opts: { baseUrl?: string; apiKey: string }) {
    this.baseUrl = (opts.baseUrl ?? "https://api.openai.com/v1").replace(/\/$/, "");
    this.apiKey = opts.apiKey;
  }

  async *stream(req: ModelRequest): AsyncGenerator<ModelStreamEvent> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.apiKey}`,
      },
      signal: req.signal,
      body: JSON.stringify({
        model: req.model,
        messages: req.messages.map((m) => ({
          role: m.role,
          content: m.content,
          tool_call_id: m.toolCallId,
          tool_calls: m.toolCalls?.map((tc) => ({
            id: tc.id,
            type: "function",
            function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
          })),
        })),
        // Omit `tools` when empty — OpenAI/DeepSeek return HTTP 400 on `tools: []`!
        ...(req.tools.length > 0
          ? {
              tools: req.tools.map((t) => ({
                type: "function",
                function: { name: t.name, description: t.description, parameters: t.parameters },
              })),
            }
          : {}),
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI wire error: HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      choices: Array<{
        message: {
          content?: string | null;
          tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>;
        };
      }>;
    };

    const msg = data.choices[0]?.message;
    const text = msg?.content ?? "";
    if (text) yield { type: "text_delta", text };

    const calls = msg?.tool_calls ?? [];
    for (const tc of calls) {
      yield {
        type: "tool_call",
        call: {
          id: tc.id,
          name: tc.function.name,
          arguments: JSON.parse(tc.function.arguments || "{}") as Record<string, unknown>,
        },
      };
    }

    yield {
      type: "done",
      stopReason: calls.length > 0 ? "tool_use" : "end_turn",
      usage: this.cacheTracker.measure(req.messages, text.length + calls.length * 40, req.tools),
    };
  }
}

export class PiAiGateway {
  private readonly providers = new Map<string, PiAiProvider>();
  private defaultProviderId = "";

  registerProvider(id: string, provider: PiAiProvider, isDefault = false): void {
    this.providers.set(id, provider);
    if (isDefault || !this.defaultProviderId) {
      this.defaultProviderId = id;
    }
  }

  stream(req: ModelRequest, providerId?: string): AsyncGenerator<ModelStreamEvent> {
    const id = providerId ?? this.defaultProviderId;
    const provider = this.providers.get(id);
    if (!provider) {
      throw new Error(`Unknown pi-ai provider "${id}".`);
    }
    return provider.stream(req);
  }
}
