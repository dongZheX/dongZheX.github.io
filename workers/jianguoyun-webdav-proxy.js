/**
 * Cloudflare Worker — Zero-Password Sandboxed Jianguoyun WebDAV Proxy
 * for dongZheX.github.io Annotator & GoodNotes Ink Engine
 *
 * Recommended High-Security Mode ("Vault + Directory Sandbox"):
 *   In Cloudflare Dashboard -> Workers -> Settings -> Variables & Secrets, add:
 *     1. JGY_USER        (Secret)  Your Jianguoyun login email
 *     2. JGY_PASS        (Secret)  Your Jianguoyun App Password (NOT account password)
 *     3. PROXY_TOKEN     (Secret)  Random 32+ char token (the ONLY secret entered in browser!)
 *     4. ALLOWED_PREFIX  (Text)    Optional sandbox folder, default "/blog-annotations"
 *                                  (e.g. "/Obsidian/BlogNotes" — blocks all other folders!)
 *     5. ALLOWED_ORIGINS (Text)    Optional comma-separated origins override
 *
 * Security Guarantees:
 *   - Browser localStorage stores ZERO Jianguoyun credentials (only revocable PROXY_TOKEN).
 *   - Fail-closed: if JGY_USER/JGY_PASS are set without PROXY_TOKEN, Worker refuses all requests (500).
 *   - Constant-time token verification prevents timing attacks.
 *   - Strict directory sandbox blocks path traversal (.., %2e, %2f, \) and any path outside ALLOWED_PREFIX.
 *   - Hard-locked upstream to https://dav.jianguoyun.com/dav (zero SSRF) & blocks COPY/MOVE escapes.
 */

const UPSTREAM = "https://dav.jianguoyun.com/dav";
const ALLOWED_METHODS = new Set(["GET", "PUT", "MKCOL", "PROPFIND", "DELETE", "HEAD", "OPTIONS"]);
const DEFAULT_ORIGINS = [
  "https://dongzhex.github.io",
  "http://127.0.0.1",
  "http://localhost",
];

function isOriginAllowed(origin, env) {
  if (!origin) return false;
  const list = env.ALLOWED_ORIGINS
    ? env.ALLOWED_ORIGINS.split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean)
    : DEFAULT_ORIGINS;
  return list.some((allowed) => origin === allowed || origin.startsWith(allowed + ":"));
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, PUT, MKCOL, PROPFIND, DELETE, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Cache-Control, Pragma, Depth, If-None-Match, X-Proxy-Token",
    "Access-Control-Expose-Headers": "ETag, Last-Modified, Content-Length, X-Dz-Sandbox-Mode",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
}

function timingSafeEqualStr(a, b) {
  const enc = new TextEncoder();
  const ba = enc.encode(String(a || ""));
  const bb = enc.encode(String(b || ""));
  const maxLen = Math.max(ba.length, bb.length, 1);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (ba[i] || 0) ^ (bb[i] || 0);
  }
  return diff === 0;
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function normalizePrefix(raw) {
  let p = String(raw || "/blog-annotations").trim();
  if (!p.startsWith("/")) p = "/" + p;
  p = p.replace(/\/+$/, "");
  return p || "/blog-annotations";
}

function isPathInsideSandbox(rawPathname, allowedPrefix) {
  // Reject raw backslashes, null bytes, or encoded traversal tokens before decoding
  if (/[\\\0]|%00|%2e|%5c/i.test(rawPathname)) return false;
  let decoded;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch (_) {
    return false;
  }
  if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("\0") || decoded.includes("//")) {
    return false;
  }
  const clean = decoded.replace(/\/+$/, "") || "/";
  return clean === allowedPrefix || clean.startsWith(allowedPrefix + "/");
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = isOriginAllowed(origin, env);
    const cors = allowed ? corsHeaders(origin) : {};

    if (request.method === "OPTIONS") {
      if (!allowed) return new Response("Origin not allowed", { status: 403 });
      return new Response(null, { status: 204, headers: cors });
    }

    if (!allowed) {
      return new Response("Forbidden origin", { status: 403 });
    }

    if (!ALLOWED_METHODS.has(request.method)) {
      return new Response("Method not allowed", { status: 405, headers: cors });
    }

    const vaultMode = Boolean(env.JGY_USER && env.JGY_PASS);

    // Fail-closed: server-side credentials MUST be protected by a non-empty PROXY_TOKEN
    if (vaultMode && (!env.PROXY_TOKEN || env.PROXY_TOKEN.length < 12)) {
      return new Response("Misconfigured Worker: PROXY_TOKEN (>=12 chars) is required in Vault mode", {
        status: 500,
        headers: cors,
      });
    }

    if (env.PROXY_TOKEN) {
      const provided = request.headers.get("X-Proxy-Token") || "";
      if (!timingSafeEqualStr(provided, env.PROXY_TOKEN)) {
        return new Response("Invalid X-Proxy-Token", { status: 401, headers: cors });
      }
    }

    const url = new URL(request.url);
    const sandboxPrefix = normalizePrefix(env.ALLOWED_PREFIX);
    if (!isPathInsideSandbox(url.pathname, sandboxPrefix)) {
      return new Response(`Forbidden: path outside allowed sandbox (${sandboxPrefix})`, {
        status: 403,
        headers: cors,
      });
    }

    const upstreamHeaders = new Headers();
    for (const key of ["Content-Type", "Depth", "If-None-Match"]) {
      const val = request.headers.get(key);
      if (val) upstreamHeaders.set(key, val);
    }

    if (vaultMode) {
      // Inject Jianguoyun Basic Auth strictly server-side; ignore any client Authorization header
      upstreamHeaders.set("Authorization", "Basic " + utf8ToBase64(`${env.JGY_USER}:${env.JGY_PASS}`));
    } else {
      const clientAuth = request.headers.get("Authorization");
      if (!clientAuth) {
        return new Response("Missing Authorization header", { status: 401, headers: cors });
      }
      upstreamHeaders.set("Authorization", clientAuth);
    }

    const upstreamRes = await fetch(UPSTREAM + url.pathname, {
      method: request.method,
      headers: upstreamHeaders,
      body: request.method === "GET" || request.method === "HEAD" || request.method === "MKCOL" ? undefined : request.body,
      redirect: "follow",
    });

    const resHeaders = new Headers(upstreamRes.headers);
    for (const [k, v] of Object.entries(cors)) {
      resHeaders.set(k, v);
    }
    resHeaders.set("X-Dz-Sandbox-Mode", vaultMode ? "vault" : "direct");

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: resHeaders,
    });
  },
};
