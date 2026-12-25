/**
 * Rebuildable High-Availability Derived Index Projections for MemoryHub:
 *   1. SQLite FTS5 BM25 index (configured with WAL + busy_timeout on file DBs)
 *   2. 256-dim dense semantic vectors
 *   3. Bidirectional `refs_graph`
 *
 * Security Invariant:
 *   Every query method (`searchBm25`, `searchDense`, `expandRefsGraph`) accepts an
 *   authorized `allowedIds: Set<string>` Pre-Filter so unauthorized tenants NEVER cause
 *   Top-K starvation or leak vectors into Hopfield attractors!
 */

import { DatabaseSync } from "node:sqlite";
import { dotCosine } from "./hopfield.ts";
import type { MemoryItem } from "./types.ts";

const MEMORY_CONCEPTS: ReadonlyArray<readonly string[]> = [
  ["构建", "打包", "bundler", "vite", "webpack", "rollup", "esbuild", "hmr", "热更新", "编译"],
  ["数据库", "sqlite", "postgres", "pgvector", "fts5", "redis", "缓存", "索引", "schema", "迁移"],
  ["支付", "回调", "超时", "webhook", "payment", "err-50304", "幂等", "重试", "熔断"],
  ["测试", "单测", "vitest", "jest", "playwright", "ci", "e2e", "coverage", "断言"],
  ["部署", "发布", "docker", "k8s", "nginx", "回滚", "灰度", "canary", "环境变量"],
  ["代码规范", "typescript", "strict", "esm", "lint", "biome", "eslint", "格式", "类型"],
  ["鉴权", "安全", "oauth", "jwt", "rbac", "acl", "密钥", "注入", "firewall", "脱敏"],
  ["记忆", "memory", "mcp", "handoff", "交接", "上下文", "遗忘", "hopfield"],
  ["前端", "react", "nextjs", "css", "tailwind", "状态管理", "ssr", "hydration"],
];

function fnv1a(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function embedMemoryText(raw: string): Float32Array {
  const vec = new Float32Array(256);
  const lower = raw.toLowerCase();

  for (let c = 0; c < MEMORY_CONCEPTS.length; c++) {
    let hits = 0;
    for (const term of MEMORY_CONCEPTS[c]!) {
      if (lower.includes(term)) hits += 1;
    }
    if (hits > 0) {
      const w = 1.5 + Math.log1p(hits);
      vec[(c * 3) % 64] = (vec[(c * 3) % 64] ?? 0) + w;
      vec[(c * 3 + 1) % 64] = (vec[(c * 3 + 1) % 64] ?? 0) + w * 0.6;
      vec[(c * 3 + 2) % 64] = (vec[(c * 3 + 2) % 64] ?? 0) - w * 0.3;
    }
  }

  const tokens = lower.match(/[a-z0-9_-]{2,}|[\u4e00-\u9fff]{2,}/g) ?? [];
  for (const tok of tokens) {
    if (/^[\u4e00-\u9fff]+$/.test(tok)) {
      for (let i = 0; i < tok.length - 1; i++) {
        const bg = tok.slice(i, i + 2);
        const idx = 64 + (fnv1a(bg) % 192);
        const sign = (fnv1a(`s:${bg}`) & 1) === 0 ? 1 : -1;
        vec[idx] = (vec[idx] ?? 0) + sign * 0.48;
      }
    } else {
      const idx = 64 + (fnv1a(tok) % 192);
      const sign = (fnv1a(`s:${tok}`) & 1) === 0 ? 1 : -1;
      vec[idx] = (vec[idx] ?? 0) + sign * 0.6;
    }
  }

  let normSq = 0;
  for (let i = 0; i < vec.length; i++) normSq += vec[i]! * vec[i]!;
  if (normSq > 0) {
    const inv = 1 / Math.sqrt(normSq);
    for (let i = 0; i < vec.length; i++) vec[i] = vec[i]! * inv;
  }
  return vec;
}

function tokenizeMemoryForFts(text: string): string {
  const out: string[] = [];
  const lower = text.toLowerCase();
  if (lower.includes("c++")) out.push("cpp_lang");
  if (lower.includes("c#")) out.push("csharp_lang");
  for (const code of lower.match(/[a-z][a-z0-9]*(?:[-_.:/][a-z0-9]+)+/g) ?? []) {
    out.push(code.replace(/[^a-z0-9]/g, "_"));
  }
  for (const w of lower.match(/[a-z0-9]{2,}/g) ?? []) {
    out.push(w);
  }
  for (const run of lower.match(/[\u4e00-\u9fff]+/g) ?? []) {
    for (let i = 0; i < run.length; i++) {
      out.push(run[i]!);
      if (i + 1 < run.length) out.push(run.slice(i, i + 2));
    }
  }
  return out.join(" ");
}

function buildFtsQuery(query: string): string | null {
  const lower = query.toLowerCase();
  const terms = new Set<string>();
  if (lower.includes("c++")) terms.add("cpp_lang");
  if (lower.includes("c#")) terms.add("csharp_lang");
  for (const code of lower.match(/[a-z][a-z0-9]*(?:[-_.:/][a-z0-9]+)+/g) ?? []) {
    terms.add(code.replace(/[^a-z0-9]/g, "_"));
  }
  for (const w of lower.match(/[a-z0-9]{2,}/g) ?? []) terms.add(w);
  for (const run of lower.match(/[\u4e00-\u9fff]+/g) ?? []) {
    if (run.length === 1) terms.add(run);
    else {
      for (let i = 0; i < run.length - 1; i++) terms.add(run.slice(i, i + 2));
    }
  }
  const clean = Array.from(terms)
    .map((t) => t.replace(/[^a-z0-9_\u4e00-\u9fff]/g, ""))
    .filter(Boolean)
    .slice(0, 20);
  return clean.length > 0 ? clean.map((t) => `"${t}"`).join(" OR ") : null;
}

export class MemoryIndexEngine {
  private readonly db: DatabaseSync;
  readonly vectors = new Map<string, Float32Array>();
  private readonly refsAdj = new Map<string, Set<string>>();

  constructor(sqlitePath = ":memory:") {
    this.db = new DatabaseSync(sqlitePath);
    if (sqlitePath !== ":memory:") {
      // Production SQLite HA settings: concurrent readers + crash-safe WAL + lock wait
      this.db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;");
    }
    this.db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS mem_fts USING fts5(
        mem_id UNINDEXED,
        tokens,
        tokenize = 'unicode61 tokenchars _'
      );
    `);
  }

  private linkPair(a: string, b: string): void {
    if (a === b) return;
    let sa = this.refsAdj.get(a);
    if (!sa) {
      sa = new Set();
      this.refsAdj.set(a, sa);
    }
    sa.add(b);
    let sb = this.refsAdj.get(b);
    if (!sb) {
      sb = new Set();
      this.refsAdj.set(b, sb);
    }
    sb.add(a);
  }

  indexItem(item: MemoryItem): void {
    const fullText = `${item.title}\n${item.content}\n${item.tags.join(" ")}\n${item.topicKey ?? ""}`;
    this.vectors.set(item.id, embedMemoryText(fullText));

    this.db.prepare("DELETE FROM mem_fts WHERE mem_id = ?").run(item.id);
    this.db.prepare("INSERT INTO mem_fts (mem_id, tokens) VALUES (?, ?)").run(
      item.id,
      tokenizeMemoryForFts(fullText),
    );

    for (const ref of item.refs) {
      this.linkPair(item.id, ref);
    }
  }

  rebuildFromItems(items: MemoryItem[]): void {
    this.db.exec("DELETE FROM mem_fts;");
    this.vectors.clear();
    this.refsAdj.clear();

    const refToMemIds = new Map<string, string[]>();
    for (const item of items) {
      this.indexItem(item);
      for (const ref of item.refs) {
        const list = refToMemIds.get(ref) ?? [];
        list.push(item.id);
        refToMemIds.set(ref, list);
      }
    }
    for (const memIds of refToMemIds.values()) {
      for (let i = 0; i < memIds.length; i++) {
        for (let j = i + 1; j < memIds.length; j++) {
          this.linkPair(memIds[i]!, memIds[j]!);
        }
      }
    }
  }

  getIndexedCount(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS cnt FROM mem_fts").get() as { cnt: number };
    return Number(row?.cnt ?? 0);
  }

  /** Pre-Filtered SQLite FTS5 BM25: scopes directly to `allowedIds` BEFORE Top-K truncation! */
  searchBm25(
    query: string,
    allowedIds: Set<string>,
    topK = 15,
  ): Array<{ id: string; score: number; rank: number }> {
    if (allowedIds.size === 0) return [];
    const expr = buildFtsQuery(query);
    if (!expr) return [];

    // Push allowedIds directly into SQL `WHERE mem_id IN (SELECT value FROM json_each(?))`
    // so unauthorized tenant memories can NEVER crowd out authorized rows!
    const allowedJson = JSON.stringify(Array.from(allowedIds));
    const rows = this.db
      .prepare(
        `SELECT mem_id, -bm25(mem_fts) AS score
         FROM mem_fts
         WHERE mem_fts MATCH ? AND mem_id IN (SELECT value FROM json_each(?))
         ORDER BY bm25(mem_fts) ASC
         LIMIT ?`,
      )
      .all(expr, allowedJson, topK) as Array<{ mem_id: string; score: number }>;

    return rows.map((r, idx) => ({
      id: r.mem_id,
      score: Math.max(0.01, r.score),
      rank: idx + 1,
    }));
  }

  /** Pre-Filtered Dense Vector Recall: evaluates cosine strictly over `allowedIds`. */
  searchDense(
    queryVector: Float32Array,
    allowedIds: Set<string>,
    topK = 15,
  ): Array<{ id: string; score: number; rank: number }> {
    if (allowedIds.size === 0) return [];
    const scored: Array<{ id: string; score: number }> = [];
    for (const id of allowedIds) {
      const vec = this.vectors.get(id);
      if (!vec) continue;
      const sim = dotCosine(queryVector, vec);
      if (sim > 0.05) scored.push({ id, score: sim });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK).map((s, idx) => ({ ...s, rank: idx + 1 }));
  }

  expandRefsGraph(seedIds: string[], allowedIds: Set<string>): Array<{ id: string; score: number; rank: number }> {
    const scores = new Map<string, number>();
    for (const sid of seedIds) {
      const neighbors = this.refsAdj.get(sid);
      if (!neighbors) continue;
      for (const n of neighbors) {
        if (allowedIds.has(n) && !seedIds.includes(n)) {
          scores.set(n, (scores.get(n) ?? 0) + 0.75);
        }
      }
    }
    return Array.from(scores.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([id, score], idx) => ({ id, score, rank: idx + 1 }));
  }

  close(): void {
    this.db.close();
  }
}
