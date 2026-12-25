import type { ChildChunk, Contextualizer, ParentChunk, SourceDocument } from "./types.ts";

export interface ChunkingConfig {
  parentMaxChars?: number;
  childMaxChars?: number;
  childOverlapChars?: number;
  useContextualPrefix?: boolean;
}

/**
 * Deterministic local contextualizer that implements Anthropic's Contextual Retrieval
 * pattern offline (zero API keys needed for local testing & deterministic CI).
 *
 * In production, swap in `AnthropicContextualizer` below which calls Claude with
 * Prompt Caching on the parent document to cut ingestion cost by ~90%.
 */
export class DeterministicContextualizer implements Contextualizer {
  readonly name = "deterministic-contextualizer";

  async generatePrefix(doc: SourceDocument, sectionPath: string, rawChunk: string): Promise<string> {
    const lowerChunk = `${sectionPath} ${rawChunk}`.toLowerCase();
    // Only attach entities relevant to this chunk/section (plus key aliases for lexical/semantic bridging)
    // to avoid bleeding sibling error codes into unrelated chunks.
    const matchedEntities = (doc.entities ?? [])
      .filter((e) => {
        const terms = [e.name, ...(e.aliases ?? [])].map((t) => t.toLowerCase());
        return terms.some((t) => lowerChunk.includes(t));
      })
      .map((e) => (e.aliases?.length ? `${e.name}(${e.aliases.join("/")})` : e.name));
    const entityNote = matchedEntities.length > 0 ? `；本段实体：${matchedEntities.join("、")}` : "";
    const period = doc.metadata?.period ? `；统计周期：${String(doc.metadata.period)}` : "";
    const subject = doc.metadata?.subject ? `；归属主体：${String(doc.metadata.subject)}` : "";
    return `[文档上下文] 来源：《${doc.title}》（更新时间 ${doc.updatedAt}）｜章节：${sectionPath}${subject}${period}${entityNote}。\n`;
  }
}

/**
 * Production Anthropic Contextual Retrieval client using Prompt Caching.
 *
 * Key insight from Anthropic's paper:
 *   Put the ENTIRE parent document in a cached system/user block (`cache_control: { type: "ephemeral" }`).
 *   Chunk #1 pays cache write (1.25x); Chunks #2..#N pay cache read (0.1x) -> ~90% cost reduction!
 */
export class AnthropicContextualizer implements Contextualizer {
  readonly name = "anthropic-prompt-cached-contextualizer";
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(opts: { apiKey: string; model?: string; baseUrl?: string }) {
    this.apiKey = opts.apiKey;
    this.model = opts.model ?? "claude-haiku-4-5";
    this.baseUrl = opts.baseUrl ?? "https://api.anthropic.com/v1/messages";
  }

  async generatePrefix(doc: SourceDocument, sectionPath: string, rawChunk: string): Promise<string> {
    const res = await fetch(this.baseUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 140,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `<document title="${doc.title}" updated_at="${doc.updatedAt}">\n${doc.content}\n</document>`,
                cache_control: { type: "ephemeral" },
              },
              {
                type: "text",
                text:
                  `Here is a chunk from section "${sectionPath}":\n<chunk>\n${rawChunk}\n</chunk>\n` +
                  `Write a succinct 1-2 sentence context situating this chunk within the overall document (include company/entity, time period, and topic) to improve search retrieval. Answer ONLY with the succinct context.`,
              },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Anthropic contextualization failed: HTTP ${res.status}`);
    }
    const data = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
    const text = data.content?.find((c) => c.type === "text")?.text?.trim();
    return text ? `[文档上下文] ${text}\n` : "";
  }
}

/**
 * Quantifies Anthropic Prompt Caching savings for ingestion-time Contextual Retrieval.
 */
export function estimatePromptCacheSavings(params: {
  documentTokens: number;
  chunksPerDocument: number;
  chunkTokens?: number;
  outputPrefixTokens?: number;
  inputPricePerMillionUsd?: number;
  outputPricePerMillionUsd?: number;
}): {
  withoutCacheUsd: number;
  withCacheUsd: number;
  savingsPercent: number;
} {
  const chunkTokens = params.chunkTokens ?? 220;
  const outputTokens = params.outputPrefixTokens ?? 75;
  const inPrice = params.inputPricePerMillionUsd ?? 0.8; // Haiku-tier baseline
  const outPrice = params.outputPricePerMillionUsd ?? 4.0;
  const n = Math.max(1, params.chunksPerDocument);

  // Without caching: full document re-read on every chunk
  const rawInputTokens = n * (params.documentTokens + chunkTokens);
  const totalOutputTokens = n * outputTokens;
  const withoutCacheUsd = (rawInputTokens / 1e6) * inPrice + (totalOutputTokens / 1e6) * outPrice;

  // With ephemeral prompt caching:
  // Chunk 1 writes cache (1.25x), chunks 2..N read cache (0.10x), chunk body itself is normal input
  const cacheWriteCost = (params.documentTokens / 1e6) * inPrice * 1.25;
  const cacheReadCost = ((n - 1) * params.documentTokens / 1e6) * inPrice * 0.1;
  const uncachedChunkCost = ((n * chunkTokens) / 1e6) * inPrice;
  const outputCost = (totalOutputTokens / 1e6) * outPrice;
  const withCacheUsd = cacheWriteCost + cacheReadCost + uncachedChunkCost + outputCost;

  const savingsPercent = withoutCacheUsd > 0 ? ((withoutCacheUsd - withCacheUsd) / withoutCacheUsd) * 100 : 0;
  return { withoutCacheUsd, withCacheUsd, savingsPercent };
}

interface MarkdownSection {
  sectionPath: string;
  body: string;
}

function splitMarkdownSections(docTitle: string, content: string): MarkdownSection[] {
  const lines = content.split(/\r?\n/);
  const headingStack: Array<{ level: number; title: string }> = [];
  const sections: MarkdownSection[] = [];
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join("\n").trim();
    if (!body) return;
    const path =
      headingStack.length > 0
        ? headingStack.map((h) => h.title).join(" > ")
        : docTitle;
    sections.push({ sectionPath: path, body });
    buffer = [];
  };

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,4})\s+(.+?)\s*$/);
    if (headingMatch) {
      flush();
      const level = headingMatch[1]!.length;
      const title = headingMatch[2]!.trim();
      while (headingStack.length > 0 && headingStack[headingStack.length - 1]!.level >= level) {
        headingStack.pop();
      }
      headingStack.push({ level, title });
    } else {
      buffer.push(line);
    }
  }
  flush();
  return sections.length > 0 ? sections : [{ sectionPath: docTitle, body: content.trim() }];
}

function sliceWithOverlap(text: string, maxChars: number, overlapChars: number): string[] {
  const clean = text.trim();
  if (clean.length <= maxChars) return [clean];

  // Prefer paragraph or sentence boundaries over blind character cuts.
  const paragraphs = clean.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current.trim()) chunks.push(current.trim());
  };

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (current) {
        pushCurrent();
        current = "";
      }
      // Split long paragraph by sentence boundaries
      const sentences = para.split(/(?<=[。！？.!?\n])\s*/).filter(Boolean);
      let sentenceBuf = "";
      for (const s of sentences) {
        if ((sentenceBuf + s).length > maxChars && sentenceBuf) {
          chunks.push(sentenceBuf.trim());
          const tail = sentenceBuf.slice(Math.max(0, sentenceBuf.length - overlapChars));
          sentenceBuf = tail + s;
        } else {
          sentenceBuf += (sentenceBuf ? " " : "") + s;
        }
      }
      if (sentenceBuf.trim()) chunks.push(sentenceBuf.trim());
      continue;
    }

    if (current && current.length + 2 + para.length > maxChars) {
      pushCurrent();
      const overlap = overlapChars > 0 ? current.slice(Math.max(0, current.length - overlapChars)) : "";
      current = overlap ? `${overlap}\n\n${para}` : para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  pushCurrent();
  return chunks;
}

/**
 * Small-to-Big (Parent-Child) Markdown chunker with optional Anthropic Contextual Retrieval.
 *
 * Why Parent-Child?
 * - Small child chunks (~220-360 chars) give sharp, low-noise vectors and BM25 hits.
 * - Large parent chunks (~900-1400 chars) give the LLM complete surrounding context when answering.
 */
export async function buildParentChildChunks(
  doc: SourceDocument,
  contextualizer: Contextualizer,
  config: ChunkingConfig = {},
): Promise<{ parents: ParentChunk[]; children: ChildChunk[] }> {
  const parentMaxChars = config.parentMaxChars ?? 1100;
  const childMaxChars = config.childMaxChars ?? 300;
  const childOverlapChars = config.childOverlapChars ?? 50;
  const useContextualPrefix = config.useContextualPrefix ?? true;

  const sections = splitMarkdownSections(doc.title, doc.content);
  const parents: ParentChunk[] = [];
  const children: ChildChunk[] = [];

  let pIdx = 0;
  let cIdx = 0;

  for (const sec of sections) {
    const parentSlices = sliceWithOverlap(sec.body, parentMaxChars, 80);
    for (const parentBody of parentSlices) {
      const parentId = `${doc.id}::p${++pIdx}`;
      parents.push({
        id: parentId,
        docId: doc.id,
        docTitle: doc.title,
        sourceUri: doc.sourceUri,
        sectionPath: sec.sectionPath,
        content: parentBody,
        updatedAt: doc.updatedAt,
        acl: doc.acl,
      });

      const childSlices = sliceWithOverlap(parentBody, childMaxChars, childOverlapChars);
      for (const rawText of childSlices) {
        const childId = `${doc.id}::c${++cIdx}`;
        const contextPrefix = useContextualPrefix
          ? await contextualizer.generatePrefix(doc, sec.sectionPath, rawText)
          : "";
        children.push({
          id: childId,
          parentId,
          docId: doc.id,
          docTitle: doc.title,
          sourceUri: doc.sourceUri,
          sectionPath: sec.sectionPath,
          rawText,
          contextPrefix,
          indexedText: `${contextPrefix}${rawText}`,
          updatedAt: doc.updatedAt,
          acl: doc.acl,
        });
      }
    }
  }

  return { parents, children };
}
