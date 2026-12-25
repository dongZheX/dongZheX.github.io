/**
 * High-Availability Zero-Dependency HTTP API Server for MemoryHub.
 *
 * Production hardening:
 *   - Sanitizes `x-request-id` strictly to `[A-Za-z0-9._-]` (never crashes `res.writeHead`!)
 *   - Safely parses ISO `asOf` / `now` / `validFrom` strings into `Date` instances
 *   - Maps `VersionConflictError` cleanly to HTTP `409 Conflict`
 *   - Exposes `/healthz`, `/readyz` (with self-healing check), `/metrics` (Prometheus),
 *     `/v1/memories`, `/v1/recall`, `/v1/handoff`, `/v1/snapshot`, `/v1/restore`
 */

import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { MemorySnapshotBundle } from "./ha-resilience.ts";
import type { MemoryHub } from "./hub.ts";
import type { RecallOptions, RememberInput } from "./types.ts";

function sanitizeRequestId(raw: unknown): string {
  if (typeof raw === "string" && /^[A-Za-z0-9._-]{1,64}$/.test(raw)) {
    return raw;
  }
  return randomUUID();
}

function parseOptionalDate(val: unknown, fieldName: string): Date | undefined {
  if (val === undefined || val === null || val === "") return undefined;
  const d = val instanceof Date ? val : new Date(String(val));
  if (Number.isNaN(d.getTime())) {
    throw Object.assign(new Error(`Invalid ISO date for "${fieldName}"`), { statusCode: 400 });
  }
  return d;
}

async function readJsonBody<T>(req: IncomingMessage, maxBytes = 1_048_576): Promise<T> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw Object.assign(new Error("Payload too large"), { statusCode: 413 });
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown, extraHeaders: Record<string, string> = {}): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
    ...extraHeaders,
  });
  res.end(payload);
}

export function createMemoryHubHttpServer(hub: MemoryHub): Server {
  return createServer(async (req, res) => {
    const requestId = sanitizeRequestId(req.headers["x-request-id"]);
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const method = req.method || "GET";
    const baseHeaders = { "x-request-id": requestId };

    try {
      if (method === "GET" && url.pathname === "/healthz") {
        sendJson(res, 200, { status: "ok", uptimeSec: Number(process.uptime().toFixed(2)) }, baseHeaders);
        return;
      }

      if (method === "GET" && url.pathname === "/readyz") {
        const health = hub.getHealthStatus();
        sendJson(res, health.ready ? 200 : 503, health, baseHeaders);
        return;
      }

      if (method === "GET" && url.pathname === "/metrics") {
        const text = hub.metrics.toPrometheusText();
        res.writeHead(200, {
          "content-type": "text/plain; version=0.0.4; charset=utf-8",
          "content-length": Buffer.byteLength(text),
          ...baseHeaders,
        });
        res.end(text);
        return;
      }

      if (method === "POST" && url.pathname === "/v1/memories") {
        const body = await readJsonBody<Record<string, unknown>>(req);
        const headerIdem = req.headers["idempotency-key"];
        const idempotencyKey =
          typeof headerIdem === "string" && headerIdem.trim()
            ? headerIdem.trim()
            : typeof body.idempotencyKey === "string"
              ? body.idempotencyKey
              : undefined;
        const result = hub.remember({
          ...(body as unknown as RememberInput),
          idempotencyKey,
          validFrom: parseOptionalDate(body.validFrom, "validFrom"),
          now: parseOptionalDate(body.now, "now"),
        });
        sendJson(res, 200, result, baseHeaders);
        return;
      }

      if (method === "POST" && url.pathname === "/v1/recall") {
        const body = await readJsonBody<Record<string, unknown>>(req);
        const result = hub.recall({
          ...(body as unknown as RecallOptions),
          asOf: parseOptionalDate(body.asOf, "asOf"),
          now: parseOptionalDate(body.now, "now"),
        });
        sendJson(res, 200, result, {
          ...baseHeaders,
          "x-degraded": String(result.degraded),
        });
        return;
      }

      if (method === "POST" && url.pathname === "/v1/handoff") {
        const body = await readJsonBody<{
          fromAgent: string;
          toAgent: string;
          tenantId: string;
          projectId: string;
          taskSummary: string;
          decisions: string[];
          openQuestions?: string[];
          refs?: string[];
        }>(req);
        sendJson(res, 200, hub.handoff(body), baseHeaders);
        return;
      }

      if (method === "POST" && url.pathname === "/v1/snapshot") {
        sendJson(res, 200, hub.exportSnapshot(), baseHeaders);
        return;
      }

      if (method === "POST" && url.pathname === "/v1/restore") {
        const bundle = await readJsonBody<MemorySnapshotBundle>(req);
        sendJson(res, 200, hub.restoreSnapshot(bundle), baseHeaders);
        return;
      }

      sendJson(res, 404, { error: `Route not found: ${method} ${url.pathname}` }, baseHeaders);
    } catch (err) {
      const e = err as Error & { statusCode?: number; code?: string };
      const status = e.code === "VERSION_CONFLICT" ? 409 : e.statusCode ?? 400;
      sendJson(res, status, { error: e.message || String(err), code: e.code ?? "BAD_REQUEST" }, baseHeaders);
    }
  });
}
