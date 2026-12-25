import { DatabaseSync } from "node:sqlite";
import type { AccessControl, ChannelHit, ChildChunk, QueryPrincipal } from "./types.ts";

/**
 * Shared ACL Pre-Filter check used identically across Dense, BM25, and Graph stores.
 * Security rule: ALWAYS evaluate ACL BEFORE Top-K ranking (never Post-Filter!).
 */
export function isAuthorized(acl: AccessControl, principal: QueryPrincipal): boolean {
  if (acl.tenantId !== principal.tenantId) return false;
  if (acl.allowedRoles.length === 0) return true;
  return acl.allowedRoles.some((r) => principal.roles.includes(r));
}

/**
 * Production CJK + Code/Identifier tokenizer for SQLite FTS5.
 *
 * Why custom tokenization?
 * SQLite's built-in `unicode61` tokenizer treats contiguous Chinese sentences as one giant
 * token and splits `ERR-50304` on hyphens. Here we:
 *  1. Preserve exact error codes / versions (`ERR-50304` -> `err_50304` + `err` + `50304`).
 *  2. Emit CJK bigrams & unigrams so Chinese queries hit accurately without Python/jieba.
 */
export function tokenizeForFts(text: string): string {
  const out: string[] = [];
  const lower = text.toLowerCase();

  // Preserve special tech symbols like C++ / C# and exact percentage numbers
  if (lower.includes("c++")) out.push("cpp_lang");
  if (lower.includes("c#")) out.push("csharp_lang");

  // Extract exact code-like tokens (ERR-50304, RedisCluster-B, v2.4.1, HTTP_502)
  const codeTokens = lower.match(/[a-z][a-z0-9]*(?:[-_.:/][a-z0-9]+)+/g) ?? [];
  for (const tok of codeTokens) {
    out.push(tok.replace(/[^a-z0-9]/g, "_"));
  }

  // Standard alphanumeric words
  const words = lower.match(/[a-z0-9]{2,}/g) ?? [];
  for (const w of words) {
    out.push(w);
  }

  // CJK contiguous runs -> bigrams + unigrams
  const cjkRuns = lower.match(/[\u4e00-\u9fff]+/g) ?? [];
  for (const run of cjkRuns) {
    for (let i = 0; i < run.length; i++) {
      out.push(run[i]!);
      if (i + 1 < run.length) {
        out.push(run.slice(i, i + 2));
      }
    }
  }

  return out.join(" ");
}

function buildFtsQuery(rawQuery: string): string | null {
  const lower = rawQuery.toLowerCase();
  const terms = new Set<string>();

  if (lower.includes("c++")) terms.add("cpp_lang");
  if (lower.includes("c#")) terms.add("csharp_lang");

  // Prioritize exact code identifiers
  const codeTokens = lower.match(/[a-z][a-z0-9]*(?:[-_.:/][a-z0-9]+)+/g) ?? [];
  for (const tok of codeTokens) {
    terms.add(tok.replace(/[^a-z0-9]/g, "_"));
  }

  const words = lower.match(/[a-z0-9]{2,}/g) ?? [];
  for (const w of words) {
    terms.add(w);
  }

  const cjkRuns = lower.match(/[\u4e00-\u9fff]+/g) ?? [];
  for (const run of cjkRuns) {
    if (run.length === 1) {
      terms.add(run);
    } else {
      for (let i = 0; i < run.length - 1; i++) {
        terms.add(run.slice(i, i + 2));
      }
    }
  }

  const sanitized = Array.from(terms)
    .map((t) => t.replace(/[^a-z0-9_\u4e00-\u9fff]/g, ""))
    .filter((t) => t.length > 0)
    .slice(0, 24);

  if (sanitized.length === 0) return null;
  // OR query lets FTS5 BM25 naturally rank chunks matching the rarest / most informative terms highest.
  return sanitized.map((t) => `"${t}"`).join(" OR ");
}

/**
 * Channel 2: Sparse Lexical BM25 Store backed by native Node SQLite FTS5.
 * Zero external servers needed; supports real BM25 scoring + SQL ACL pre-filtering.
 */
export class SqliteBm25Store {
  private readonly db: DatabaseSync;

  constructor(dbPath = ":memory:") {
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS bm25_meta (
        chunk_id TEXT PRIMARY KEY,
        doc_id TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        allowed_roles TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE VIRTUAL TABLE IF NOT EXISTS bm25_fts USING fts5(
        chunk_id UNINDEXED,
        tokens,
        tokenize = 'unicode61 tokenchars _'
      );
    `);
  }

  deleteByDocId(docId: string): void {
    const rows = this.db
      .prepare("SELECT chunk_id FROM bm25_meta WHERE doc_id = ?")
      .all(docId) as Array<{ chunk_id: string }>;
    const delFts = this.db.prepare("DELETE FROM bm25_fts WHERE chunk_id = ?");
    for (const r of rows) {
      delFts.run(r.chunk_id);
    }
    this.db.prepare("DELETE FROM bm25_meta WHERE doc_id = ?").run(docId);
  }

  upsert(chunks: ChildChunk[]): void {
    const insMeta = this.db.prepare(`
      INSERT OR REPLACE INTO bm25_meta (chunk_id, doc_id, tenant_id, allowed_roles, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    const delFts = this.db.prepare("DELETE FROM bm25_fts WHERE chunk_id = ?");
    const insFts = this.db.prepare("INSERT INTO bm25_fts (chunk_id, tokens) VALUES (?, ?)");

    for (const c of chunks) {
      insMeta.run(
        c.id,
        c.docId,
        c.acl.tenantId,
        JSON.stringify(c.acl.allowedRoles),
        c.updatedAt,
      );
      delFts.run(c.id);
      insFts.run(c.id, tokenizeForFts(c.indexedText));
    }
  }

  search(
    query: string,
    principal: QueryPrincipal,
    topK: number,
    minUpdatedAt?: string,
  ): ChannelHit[] {
    const ftsExpr = buildFtsQuery(query);
    if (!ftsExpr) return [];

    // TRUE SQL Pre-Filter: tenantId, RBAC allowedRoles (via json_each), and updatedAt are ALL
    // enforced inside SQLite BEFORE ORDER BY + LIMIT — zero Post-Filter Top-K Starvation!
    const roleParams = principal.roles;
    const roleClause =
      roleParams.length > 0
        ? `AND (m.allowed_roles = '[]' OR EXISTS (SELECT 1 FROM json_each(m.allowed_roles) WHERE json_each.value IN (${roleParams.map(() => "?").join(",")})))`
        : `AND m.allowed_roles = '[]'`;

    const timeClause = minUpdatedAt ? "AND m.updated_at >= ?" : "";
    const sql = `
      SELECT f.chunk_id, -bm25(bm25_fts) AS score
      FROM bm25_fts f
      INNER JOIN bm25_meta m ON m.chunk_id = f.chunk_id
      WHERE bm25_fts MATCH ? AND m.tenant_id = ? ${roleClause} ${timeClause}
      ORDER BY bm25(bm25_fts) ASC
      LIMIT ?
    `;

    const bindArgs: Array<string | number> = [ftsExpr, principal.tenantId, ...roleParams];
    if (minUpdatedAt) bindArgs.push(minUpdatedAt);
    bindArgs.push(topK);

    const rows = this.db.prepare(sql).all(...bindArgs) as Array<{ chunk_id: string; score: number }>;

    return rows.map((row, idx) => ({
      chunkId: row.chunk_id,
      channel: "bm25",
      rawScore: Number(Math.max(0.001, row.score).toFixed(4)),
      rank: idx + 1,
      reason: "SQLite FTS5 BM25 精确字面命中",
    }));
  }

  close(): void {
    this.db.close();
  }
}
