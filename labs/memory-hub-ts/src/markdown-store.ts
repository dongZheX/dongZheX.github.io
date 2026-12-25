/**
 * Crash-Safe Atomic Markdown Source-of-Truth Store (`items/mem-*.md`).
 *
 * High-Availability durability guarantees:
 *   1. Atomic Write Pattern: write `.tmp.<pid>.<rand>` -> `fsyncSync()` -> atomic `renameSync()`
 *      so power loss or process crash NEVER produces a half-written corrupted `.md` file!
 *   2. Optimistic Concurrency Control (CAS): `save(item, expectedVersion)` rejects stale
 *      concurrent writes with `VersionConflictError` (`code = "VERSION_CONFLICT"` -> HTTP 409).
 *   3. Full index rebuildability from disk Markdown files.
 */

import { randomBytes } from "node:crypto";
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeSync,
} from "node:fs";
import { join } from "node:path";
import type { MemoryItem } from "./types.ts";

export class VersionConflictError extends Error {
  readonly code = "VERSION_CONFLICT";
  readonly statusCode = 409;

  constructor(memoryId: string, expected: number, actual: number) {
    super(`Optimistic lock conflict on ${memoryId}: expected version=${expected}, actual version=${actual}`);
    this.name = "VersionConflictError";
  }
}

function atomicWriteUtf8(targetPath: string, content: string): void {
  const tmpPath = `${targetPath}.tmp.${process.pid}.${randomBytes(4).toString("hex")}`;
  const fd = openSync(tmpPath, "w", 0o644);
  try {
    writeSync(fd, content, undefined, "utf8");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmpPath, targetPath);
}

function serializeMarkdown(item: MemoryItem): string {
  const frontmatter = {
    id: item.id,
    version: item.version,
    title: item.title,
    tier: item.tier,
    status: item.status,
    scope: item.scope,
    sourceAgent: item.sourceAgent,
    topicKey: item.topicKey ?? null,
    tags: item.tags,
    refs: item.refs,
    confidence: item.confidence,
    accessCount: item.accessCount,
    supportCount: item.supportCount,
    gainScore: item.gainScore,
    contradictionCount: item.contradictionCount,
    createdAt: item.createdAt,
    expiredAt: item.expiredAt,
    validFrom: item.validFrom,
    validUntil: item.validUntil,
    lastAccessedAt: item.lastAccessedAt,
    supersededBy: item.supersededBy,
  };
  return `---\n${JSON.stringify(frontmatter, null, 2)}\n---\n\n# ${item.title}\n\n${item.content.trim()}\n`;
}

function parseMarkdown(raw: string): MemoryItem {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n+([\s\S]*)$/);
  if (!match) {
    throw new Error("Invalid MemoryHub Markdown file: missing YAML/JSON frontmatter block.");
  }
  const meta = JSON.parse(match[1]!) as Partial<Omit<MemoryItem, "content">> & { topicKey?: string | null };
  const bodyWithoutHeading = match[2]!.replace(/^#\s+.+\r?\n+/, "").trim();
  return {
    ...(meta as Omit<MemoryItem, "content">),
    version: meta.version ?? 1,
    expiredAt: meta.expiredAt ?? null,
    topicKey: meta.topicKey ?? undefined,
    content: bodyWithoutHeading,
  };
}

export class MarkdownMemoryStore {
  private readonly itemsDir?: string;
  private readonly cache = new Map<string, MemoryItem>();

  constructor(dataDir?: string) {
    if (dataDir) {
      this.itemsDir = join(dataDir, "items");
      mkdirSync(this.itemsDir, { recursive: true });
      this.reloadFromDisk();
    }
  }

  reloadFromDisk(): MemoryItem[] {
    if (!this.itemsDir || !existsSync(this.itemsDir)) {
      return this.listAll();
    }
    this.cache.clear();
    const files = readdirSync(this.itemsDir)
      .filter((f: string) => f.endsWith(".md") && !f.includes(".tmp."))
      .sort();
    for (const file of files) {
      const raw = readFileSync(join(this.itemsDir, file), "utf8");
      const item = parseMarkdown(raw);
      this.cache.set(item.id, item);
    }
    return this.listAll();
  }

  save(item: MemoryItem, expectedVersion?: number): string | null {
    const existing = this.cache.get(item.id);
    if (expectedVersion !== undefined && existing && existing.version !== expectedVersion) {
      throw new VersionConflictError(item.id, expectedVersion, existing.version);
    }

    const copy: MemoryItem = {
      ...item,
      scope: { ...item.scope },
      tags: [...item.tags],
      refs: [...item.refs],
    };
    this.cache.set(copy.id, copy);
    if (!this.itemsDir) return null;
    const filePath = join(this.itemsDir, `${copy.id}.md`);
    atomicWriteUtf8(filePath, serializeMarkdown(copy));
    return filePath;
  }

  replaceAll(items: MemoryItem[]): void {
    for (const old of this.listAll()) {
      this.delete(old.id);
    }
    for (const item of items) {
      this.save(item);
    }
  }

  get(id: string): MemoryItem | undefined {
    return this.cache.get(id);
  }

  delete(id: string): boolean {
    const existed = this.cache.delete(id);
    if (this.itemsDir) {
      const filePath = join(this.itemsDir, `${id}.md`);
      if (existsSync(filePath)) unlinkSync(filePath);
    }
    return existed;
  }

  listAll(): MemoryItem[] {
    return Array.from(this.cache.values());
  }
}
