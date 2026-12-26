/**
 * Zhe Dong Blog Annotator (dongZheX.github.io)
 * Zero-dependency web highlighter & margin notes with Jianguoyun WebDAV sync
 * (via personal Cloudflare Worker CORS proxy) + Obsidian Markdown export.
 *
 * Storage:
 *   - Local: localStorage["dz_ann_v1:<slug>"] + localStorage["dz_ann_cfg_v1"]
 *   - Remote (WebDAV):
 *       <syncDir>/json/<slug>.json  (source of truth, LWW + tombstone merged)
 *       <syncDir>/md/<slug>.md      (optional Obsidian-ready Markdown export)
 */
(function () {
  "use strict";
  if (window.__DZ_ANNOTATOR_INIT__) return;
  window.__DZ_ANNOTATOR_INIT__ = true;

  const CFG_KEY = "dz_ann_cfg_v1";
  const DATA_PREFIX = "dz_ann_v1:";
  const MAX_QUOTE_LEN = 2000;
  const CONTEXT_LEN = 32;
  const SYNC_DEBOUNCE_MS = 3500;
  const SCRIPT_BASE =
    document.currentScript && document.currentScript.src
      ? new URL(".", document.currentScript.src).href
      : "../";

  const COLORS = [
    { id: "gold", label: "暖金", bg: "rgba(214,140,46,0.28)", darkBg: "rgba(232,168,72,0.30)", border: "#c88224" },
    { id: "sage", label: "鼠尾草", bg: "rgba(63,106,78,0.24)", darkBg: "rgba(104,173,128,0.28)", border: "#3f6a4e" },
    { id: "blue", label: "靛蓝", bg: "rgba(46,93,148,0.22)", darkBg: "rgba(108,166,226,0.28)", border: "#2e5d94" },
    { id: "accent", label: "陶红", bg: "rgba(196,93,62,0.24)", darkBg: "rgba(224,118,86,0.30)", border: "#c45d3e" },
  ];

  // ---------- Helpers ----------
  function getSlug() {
    const p = location.pathname.replace(/\/+$/, "");
    const base = p.split("/").pop() || "index";
    return base.replace(/\.html?$/i, "").replace(/[^a-zA-Z0-9._\-\u4e00-\u9fa5]/g, "_") || "page";
  }

  function getPageTitle() {
    const h1 = document.querySelector("article h1, main h1, h1");
    return (h1 && h1.textContent.trim()) || document.title || getSlug();
  }

  function genId() {
    return "ann_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isDark() {
    const el = document.documentElement;
    return el.getAttribute("data-theme") === "dark" || el.getAttribute("data-light") === "night";
  }

  function fmtTime(ts) {
    if (!ts) return "";
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64.trim());
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  // ---------- Storage & Config ----------
  const SLUG = getSlug();
  const DATA_KEY = DATA_PREFIX + SLUG;

  function loadCfg() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (!raw) return defaultCfg();
      const parsed = JSON.parse(raw);
      // Preserve direct mode for older saved configs that already had username+password
      if (!parsed.authMode && parsed.username && parsed.password) {
        parsed.authMode = "direct";
      }
      return Object.assign(defaultCfg(), parsed);
    } catch (_) {
      return defaultCfg();
    }
  }

  function defaultCfg() {
    return {
      authMode: "vault", // "vault" (recommended: zero Jianguoyun password in browser) | "direct"
      proxyUrl: "",
      username: "",
      password: "",
      proxyToken: "",
      syncDir: "/blog-annotations",
      exportMd: true,
      autoSync: true,
    };
  }

  function saveCfg(cfg) {
    ensuredDirs.clear();
    // Actively scrub Jianguoyun credentials when using Zero-Password Vault mode
    if (cfg.authMode !== "direct") {
      cfg.username = "";
      cfg.password = "";
    }
    try {
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    } catch (_) {}
  }

  function isSyncConfigured(cfg) {
    if (!cfg.proxyUrl) return false;
    if (cfg.authMode === "direct") return Boolean(cfg.username && cfg.password);
    return Boolean(cfg.proxyToken);
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (!raw) return { version: 2, slug: SLUG, title: getPageTitle(), items: [], strokes: [], scratchStrokes: [] };
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.items)) parsed.items = [];
      if (!Array.isArray(parsed.strokes)) parsed.strokes = [];
      if (!Array.isArray(parsed.scratchStrokes)) parsed.scratchStrokes = [];
      parsed.version = 2;
      return parsed;
    } catch (_) {
      return { version: 2, slug: SLUG, title: getPageTitle(), items: [], strokes: [], scratchStrokes: [] };
    }
  }

  function saveStore(store) {
    store.version = 2;
    store.title = getPageTitle();
    store.slug = SLUG;
    store.updatedAt = Date.now();
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  let inkModeActive = false;
  const remoteSyncListeners = [];
  const themeListeners = [];
  let toggleInkCallback = null;

  let cfg = loadCfg();
  let store = loadStore();
  let syncStatus = isSyncConfigured(cfg) ? "idle" : "local"; // local | idle | dirty | syncing | ok | error
  let syncMessage = isSyncConfigured(cfg) ? "等待同步" : "仅本地保存";
  let syncTimer = null;
  let syncInFlight = false;
  let pendingSync = false;
  let activeColor = "gold";
  let drawerOpen = false;
  let drawerTab = "notes"; // notes | sync
  let filterColor = "all";
  let searchQuery = "";

  // ---------- Inject Minimal Highlight Styles Into Document ----------
  function injectDocHighlightCSS() {
    if (document.getElementById("dz-hl-style")) return;
    const style = document.createElement("style");
    style.id = "dz-hl-style";
    style.textContent = `
      mark.dz-hl {
        color: inherit;
        border-radius: 3px;
        padding: 0.05em 0.08em;
        cursor: pointer;
        transition: filter 0.16s ease, box-shadow 0.2s ease;
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
      }
      mark.dz-hl:hover { filter: brightness(0.94); }
      mark.dz-hl[data-hl-color="gold"]   { background: rgba(214,140,46,0.28); border-bottom: 1.5px solid rgba(200,130,36,0.75); }
      mark.dz-hl[data-hl-color="sage"]   { background: rgba(63,106,78,0.22);  border-bottom: 1.5px solid rgba(63,106,78,0.75); }
      mark.dz-hl[data-hl-color="blue"]   { background: rgba(46,93,148,0.20);  border-bottom: 1.5px solid rgba(46,93,148,0.75); }
      mark.dz-hl[data-hl-color="accent"] { background: rgba(196,93,62,0.23);  border-bottom: 1.5px solid rgba(196,93,62,0.75); }
      [data-theme="dark"] mark.dz-hl[data-hl-color="gold"],   [data-light="night"] mark.dz-hl[data-hl-color="gold"]   { background: rgba(232,168,72,0.28); }
      [data-theme="dark"] mark.dz-hl[data-hl-color="sage"],   [data-light="night"] mark.dz-hl[data-hl-color="sage"]   { background: rgba(104,173,128,0.28); }
      [data-theme="dark"] mark.dz-hl[data-hl-color="blue"],   [data-light="night"] mark.dz-hl[data-hl-color="blue"]   { background: rgba(108,166,226,0.28); }
      [data-theme="dark"] mark.dz-hl[data-hl-color="accent"], [data-light="night"] mark.dz-hl[data-hl-color="accent"] { background: rgba(224,118,86,0.30); }
      mark.dz-hl.dz-has-note { border-bottom-style: solid; border-bottom-width: 2px; }
      mark.dz-hl.dz-flash {
        box-shadow: 0 0 0 3px rgba(196,93,62,0.45);
      }
      @media print {
        #dz-annotator-root { display: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  // ---------- Content Root & Text Indexer ----------
  function getContentRoot() {
    return document.querySelector("article") || document.querySelector("main") || document.body;
  }

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "TEXTAREA", "INPUT", "BUTTON", "SELECT", "OPTION"]);

  function isSkippedNode(node) {
    let cur = node.nodeType === 3 ? node.parentElement : node;
    while (cur && cur !== document.body) {
      if (SKIP_TAGS.has(cur.tagName)) return true;
      if (cur.id === "dz-annotator-root") return true;
      if (cur.classList && (cur.classList.contains("katex-mathml") || cur.classList.contains("dz-annotator-ignore"))) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function collectTextNodes(root) {
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || node.nodeValue.length === 0) return NodeFilter.FILTER_REJECT;
        if (isSkippedNode(node)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    let offset = 0;
    while ((n = walker.nextNode())) {
      const len = n.nodeValue.length;
      nodes.push({ node: n, start: offset, end: offset + len });
      offset += len;
    }
    return { nodes, fullText: nodes.map((x) => x.node.nodeValue).join("") };
  }

  function findNearestHeading(node) {
    let cur = node.nodeType === 3 ? node.parentElement : node;
    while (cur && cur !== document.body) {
      let prev = cur.previousElementSibling;
      while (prev) {
        if (/^H[1-4]$/.test(prev.tagName)) return prev.textContent.trim().slice(0, 80);
        const inner = prev.querySelector && prev.querySelector("h2, h3, h4");
        if (inner) return inner.textContent.trim().slice(0, 80);
        prev = prev.previousElementSibling;
      }
      cur = cur.parentElement;
    }
    return "";
  }

  function rangeToAnchor(range) {
    const root = getContentRoot();
    if (!root.contains(range.commonAncestorContainer)) return null;
    if (isSkippedNode(range.startContainer) || isSkippedNode(range.endContainer)) return null;

    const { nodes, fullText } = collectTextNodes(root);
    let startOffset = -1;
    let endOffset = -1;

    for (const item of nodes) {
      if (item.node === range.startContainer) startOffset = item.start + range.startOffset;
      if (item.node === range.endContainer) endOffset = item.start + range.endOffset;
    }

    // Fallback when range boundary lands on an Element node instead of Text node
    if (startOffset === -1 || endOffset === -1) {
      const text = range.toString();
      if (!text || !text.trim()) return null;
      const idx = fullText.indexOf(text);
      if (idx === -1) return null;
      startOffset = idx;
      endOffset = idx + text.length;
    }

    if (endOffset <= startOffset) return null;
    const rawQuote = fullText.slice(startOffset, endOffset);
    if (!rawQuote.trim() || rawQuote.length > MAX_QUOTE_LEN) return null;

    return {
      quote: rawQuote,
      prefix: fullText.slice(Math.max(0, startOffset - CONTEXT_LEN), startOffset),
      suffix: fullText.slice(endOffset, Math.min(fullText.length, endOffset + CONTEXT_LEN)),
      startOffset,
      endOffset,
      sectionTitle: findNearestHeading(range.startContainer),
    };
  }

  function locateAnchor(ann, fullText) {
    if (!ann.quote) return null;
    const q = ann.quote;
    const matches = [];
    let pos = fullText.indexOf(q, 0);
    while (pos !== -1) {
      matches.push(pos);
      pos = fullText.indexOf(q, pos + 1);
      if (matches.length > 50) break;
    }
    if (matches.length === 0) return null;
    if (matches.length === 1) return { start: matches[0], end: matches[0] + q.length };

    // Disambiguate using prefix + suffix similarity + offset proximity
    let best = matches[0];
    let bestScore = -1e9;
    for (const idx of matches) {
      let score = 0;
      if (ann.prefix) {
        const pre = fullText.slice(Math.max(0, idx - ann.prefix.length), idx);
        if (pre === ann.prefix) score += 100;
        else if (pre.slice(-10) === ann.prefix.slice(-10)) score += 45;
      }
      if (ann.suffix) {
        const suf = fullText.slice(idx + q.length, idx + q.length + ann.suffix.length);
        if (suf === ann.suffix) score += 100;
        else if (suf.slice(0, 10) === ann.suffix.slice(0, 10)) score += 45;
      }
      if (typeof ann.startOffset === "number") {
        score -= Math.min(40, Math.abs(idx - ann.startOffset) / 50);
      }
      if (score > bestScore) {
        bestScore = score;
        best = idx;
      }
    }
    return { start: best, end: best + q.length };
  }

  // ---------- DOM Highlight Rendering ----------
  function clearDomHighlights() {
    const marks = document.querySelectorAll("mark.dz-hl");
    const parents = new Set();
    marks.forEach((m) => {
      const p = m.parentNode;
      if (!p) return;
      while (m.firstChild) p.insertBefore(m.firstChild, m);
      p.removeChild(m);
      parents.add(p);
    });
    parents.forEach((p) => p.normalize());
  }

  function applyHighlightSpan(ann, nodes, start, end) {
    // Wrap intersecting text nodes from back to front so offsets stay valid
    const targets = [];
    for (const item of nodes) {
      if (item.end <= start || item.start >= end) continue;
      const localStart = Math.max(0, start - item.start);
      const localEnd = Math.min(item.node.nodeValue.length, end - item.start);
      if (localEnd > localStart) {
        targets.push({ node: item.node, localStart, localEnd });
      }
    }
    for (let i = targets.length - 1; i >= 0; i--) {
      const { node, localStart, localEnd } = targets[i];
      if (!node.parentNode) continue;
      // Avoid double-wrapping inside an existing mark with the same id
      if (node.parentElement && node.parentElement.matches && node.parentElement.matches(`mark.dz-hl[data-hl-id="${ann.id}"]`)) {
        continue;
      }
      let targetNode = node;
      if (localEnd < targetNode.nodeValue.length) targetNode.splitText(localEnd);
      if (localStart > 0) targetNode = targetNode.splitText(localStart);
      if (!targetNode.nodeValue) continue;
      const mark = document.createElement("mark");
      mark.className = "dz-hl" + (ann.note && ann.note.trim() ? " dz-has-note" : "");
      mark.setAttribute("data-hl-id", ann.id);
      mark.setAttribute("data-hl-color", ann.color || "gold");
      if (ann.note && ann.note.trim()) mark.title = ann.note.trim();
      targetNode.parentNode.insertBefore(mark, targetNode);
      mark.appendChild(targetNode);
    }
  }

  function renderAllHighlights() {
    clearDomHighlights();
    const root = getContentRoot();
    const active = store.items
      .filter((x) => !x.deleted)
      .slice()
      .sort((a, b) => (a.startOffset || 0) - (b.startOffset || 0));

    for (const ann of active) {
      const { nodes, fullText } = collectTextNodes(root);
      const loc = locateAnchor(ann, fullText);
      if (loc) applyHighlightSpan(ann, nodes, loc.start, loc.end);
    }
  }

  // ---------- Markdown Generator (Obsidian-Ready) ----------
  function buildMarkdown(currentStore) {
    const active = currentStore.items
      .filter((x) => !x.deleted)
      .sort((a, b) => (a.startOffset || 0) - (b.startOffset || 0));
    const activeStrokes = (currentStore.strokes || []).filter((x) => !x.deleted).length;
    const activeScratch = (currentStore.scratchStrokes || []).filter((x) => !x.deleted).length;
    const pageUrl = location.href.split("#")[0];
    const lines = [
      "---",
      `title: "${(currentStore.title || SLUG).replace(/"/g, '\\"')}"`,
      `slug: ${SLUG}`,
      `source: "${pageUrl}"`,
      `updated: ${fmtTime(Date.now())}`,
      `annotations: ${active.length}`,
      `handwriting_strokes: ${activeStrokes + activeScratch}`,
      "tags: [web-annotation, dongzhex-blog]",
      "---",
      "",
      `# ${currentStore.title || SLUG}`,
      "",
      `> 原文链接：[${SLUG}](${pageUrl}) · 共 ${active.length} 条文本批注${activeStrokes + activeScratch > 0 ? ` · ${activeStrokes} 条页内手写笔迹 / ${activeScratch} 条草稿笔迹` : ""}`,
      "",
    ];
    for (const item of active) {
      const colorObj = COLORS.find((c) => c.id === item.color) || COLORS[0];
      if (item.sectionTitle) lines.push(`### ${item.sectionTitle}`);
      lines.push(`> [!quote] ${colorObj.label} · ${fmtTime(item.updatedAt || item.createdAt)}`);
      for (const qLine of item.quote.trim().split(/\r?\n/)) {
        lines.push(`> ${qLine}`);
      }
      lines.push("");
      if (item.note && item.note.trim()) {
        lines.push(`**批注**：${item.note.trim()}`);
        lines.push("");
      }
      lines.push("---");
      lines.push("");
    }
    return lines.join("\n");
  }

  // ---------- Merge (LWW + Tombstone) ----------
  function mergeItems(localItems, remoteItems) {
    const map = new Map();
    for (const it of remoteItems || []) {
      if (it && it.id) map.set(it.id, it);
    }
    for (const it of localItems || []) {
      if (!it || !it.id) continue;
      const prev = map.get(it.id);
      if (!prev || (it.updatedAt || 0) >= (prev.updatedAt || 0)) {
        map.set(it.id, it);
      }
    }
    return Array.from(map.values());
  }

  // ---------- WebDAV Client (via Cloudflare Worker CORS Proxy) ----------
  function normDir(dir) {
    let d = (dir || "/blog-annotations").trim();
    if (!d.startsWith("/")) d = "/" + d;
    return d.replace(/\/+$/, "");
  }

  function buildDavUrl(path) {
    const base = (cfg.proxyUrl || "").trim().replace(/\/+$/, "");
    const cleanPath = path.startsWith("/") ? path : "/" + path;
    return base + cleanPath;
  }

  function davHeaders(extra) {
    const h = Object.assign({}, extra || {});
    if (cfg.authMode === "direct" && cfg.username && cfg.password) {
      h.Authorization = "Basic " + utf8ToBase64(`${cfg.username}:${cfg.password}`);
    }
    if (cfg.proxyToken && cfg.proxyToken.trim()) {
      h["X-Proxy-Token"] = cfg.proxyToken.trim();
    }
    return h;
  }

  let ensuredDirs = new Set();

  async function ensureDir(dirPath, force) {
    const clean = normDir(dirPath);
    if (!force && ensuredDirs.has(clean)) return;
    const baseSyncDir = normDir(cfg.syncDir);
    const parts = clean.split("/").filter(Boolean);
    let cur = "";
    for (const part of parts) {
      cur += "/" + encodeURIComponent(part);
      const curDecoded = decodeURIComponent(cur);
      if (!force && ensuredDirs.has(cur)) continue;
      // Do not attempt MKCOL on ancestor folders outside syncDir sandbox (Worker blocks outside ALLOWED_PREFIX)
      if (baseSyncDir.startsWith(curDecoded + "/")) {
        ensuredDirs.add(cur);
        continue;
      }
      const res = await fetch(buildDavUrl(cur + "/"), {
        method: "MKCOL",
        headers: davHeaders(),
      });
      // 201 Created, 204 No Content (Jianguoyun created), 405 Method Not Allowed (already exists), 301/200 ok
      if (![200, 201, 204, 301, 405].includes(res.status)) {
        throw new Error(`MKCOL ${cur} 失败 (HTTP ${res.status})`);
      }
      ensuredDirs.add(cur);
    }
    ensuredDirs.add(clean);
  }

  async function davGetJson(path) {
    const res = await fetch(buildDavUrl(path), {
      method: "GET",
      headers: davHeaders({ Accept: "application/json" }),
      cache: "no-store",
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GET ${path} 失败 (HTTP ${res.status})`);
    return await res.json();
  }

  async function davPutText(path, text, contentType, dirToEnsure) {
    const doPut = () =>
      fetch(buildDavUrl(path), {
        method: "PUT",
        headers: davHeaders({ "Content-Type": contentType || "application/json; charset=utf-8" }),
        body: text,
      });
    let res = await doPut();
    if ((res.status === 404 || res.status === 409) && dirToEnsure) {
      await ensureDir(dirToEnsure, true);
      res = await doPut();
    }
    if (!res.ok && res.status !== 201 && res.status !== 204) {
      throw new Error(`PUT ${path} 失败 (HTTP ${res.status})`);
    }
  }

  async function syncWithWebDAV(options) {
    const opts = options || {};
    if (!isSyncConfigured(cfg)) {
      setSyncState("local", "仅本地保存（未配置坚果云）");
      return { ok: false, reason: "unconfigured" };
    }
    if (syncInFlight) {
      pendingSync = true;
      return { ok: false, reason: "busy" };
    }
    syncInFlight = true;
    setSyncState("syncing", "正在同步坚果云...");
    try {
      const rootDir = normDir(cfg.syncDir);
      const jsonDir = rootDir + "/json";
      const mdDir = rootDir + "/md";
      const jsonPath = `${jsonDir}/${encodeURIComponent(SLUG)}.json`;
      const mdPath = `${mdDir}/${encodeURIComponent(SLUG)}.md`;

      // 1. Pull remote JSON first
      let remote = null;
      try {
        remote = await davGetJson(jsonPath);
      } catch (err) {
        // Directory might not exist yet on first run
        if (!String(err.message).includes("404")) {
          // Still try MKCOL if 409/404; rethrow auth errors (401/403)
          if (String(err.message).includes("401") || String(err.message).includes("403")) throw err;
        }
      }

      const beforeSig = JSON.stringify([store.items, store.strokes || [], store.scratchStrokes || []]);
      const mergedItems = mergeItems(store.items, remote ? remote.items : []);
      const mergedStrokes = mergeItems(store.strokes || [], remote ? remote.strokes : []);
      const mergedScratch = mergeItems(store.scratchStrokes || [], remote ? remote.scratchStrokes : []);
      const remoteSig = JSON.stringify([
        remote && Array.isArray(remote.items) ? remote.items : [],
        remote && Array.isArray(remote.strokes) ? remote.strokes : [],
        remote && Array.isArray(remote.scratchStrokes) ? remote.scratchStrokes : [],
      ]);
      const mergedSig = JSON.stringify([mergedItems, mergedStrokes, mergedScratch]);

      store.items = mergedItems;
      store.strokes = mergedStrokes;
      store.scratchStrokes = mergedScratch;
      saveStore(store);
      if (mergedSig !== beforeSig) {
        renderAllHighlights();
        renderDrawer();
        remoteSyncListeners.forEach((fn) => {
          try { fn(store); } catch (_) {}
        });
      }

      // 2. Push only if local/merged differs from remote (or forced / no remote yet)
      const hasAnyData = mergedItems.length > 0 || mergedStrokes.length > 0 || mergedScratch.length > 0;
      if ((hasAnyData && mergedSig !== remoteSig) || opts.forcePush) {
        await ensureDir(jsonDir);
        await davPutText(jsonPath, JSON.stringify(store, null, 2), "application/json; charset=utf-8", jsonDir);
        if (cfg.exportMd) {
          await ensureDir(mdDir);
          await davPutText(mdPath, buildMarkdown(store), "text/markdown; charset=utf-8", mdDir);
        }
      }

      setSyncState("ok", `已同步 · ${fmtTime(Date.now()).slice(11)}`);
      return {
        ok: true,
        count: store.items.filter((x) => !x.deleted).length,
        strokeCount: store.strokes.filter((x) => !x.deleted).length + store.scratchStrokes.filter((x) => !x.deleted).length,
      };
    } catch (err) {
      setSyncState("error", `同步失败: ${err.message || err}`);
      return { ok: false, error: err.message || String(err) };
    } finally {
      syncInFlight = false;
      if (pendingSync) {
        pendingSync = false;
        scheduleSync();
      }
    }
  }

  function scheduleSync() {
    if (!isSyncConfigured(cfg) || !cfg.autoSync) {
      setSyncState(isSyncConfigured(cfg) ? "dirty" : "local", isSyncConfigured(cfg) ? "有未同步修改" : "仅本地保存");
      return;
    }
    setSyncState("dirty", "3.5 秒后自动同步...");
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      syncWithWebDAV();
    }, SYNC_DEBOUNCE_MS);
  }

  async function testWebDAVConnection() {
    if (!isSyncConfigured(cfg)) {
      return {
        ok: false,
        msg:
          cfg.authMode === "vault"
            ? "请先填全 Worker 代理地址与访问口令 X-Proxy-Token。"
            : "请先填全代理地址、坚果云邮箱和应用专用密码。",
      };
    }
    try {
      ensuredDirs.clear();
      const rootDir = normDir(cfg.syncDir);
      await ensureDir(rootDir, true);
      return {
        ok: true,
        msg: `连接成功！已验证目录沙箱 ${rootDir} 可写（${cfg.authMode === "vault" ? "零密码托管模式 ✓" : "直传模式"}）。`,
      };
    } catch (err) {
      return { ok: false, msg: `连接失败：${err.message || err}` };
    }
  }

  // ---------- Shadow DOM UI ----------
  const host = document.createElement("div");
  host.id = "dz-annotator-root";
  const shadow = host.attachShadow({ mode: "open" });

  shadow.innerHTML = `
    <style>
      :host {
        --bg: #fbf8f3;
        --card: #ffffff;
        --pn: #f2ece2;
        --ink: #231f1b;
        --ink-soft: #5c544b;
        --sl: #847a6e;
        --ln: rgba(35,31,27,0.12);
        --accent: #c45d3e;
        --accent-soft: rgba(196,93,62,0.12);
        --sage: #3f6a4e;
        --sage-soft: rgba(63,106,78,0.14);
        --gold: #c88224;
        --gold-soft: rgba(214,140,46,0.16);
        --blue: #2e5d94;
        --blue-soft: rgba(46,93,148,0.14);
        --bad: #b83b3b;
        --shadow: 0 12px 34px rgba(24,20,16,0.16), 0 2px 8px rgba(24,20,16,0.08);
        --mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
        --sans: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
        --serif: "Noto Serif SC", Georgia, serif;
        font-family: var(--sans);
        color: var(--ink);
      }
      :host([data-dark="1"]) {
        --bg: #181614;
        --card: #211e1b;
        --pn: #2a2622;
        --ink: #ece5da;
        --ink-soft: #bdb4a7;
        --sl: #91877b;
        --ln: rgba(236,229,218,0.13);
        --accent: #e07656;
        --accent-soft: rgba(224,118,86,0.18);
        --sage: #68ad80;
        --sage-soft: rgba(104,173,128,0.18);
        --gold: #e8a848;
        --gold-soft: rgba(232,168,72,0.18);
        --blue: #6ca6e2;
        --blue-soft: rgba(108,166,226,0.18);
        --bad: #e36a6a;
        --shadow: 0 14px 38px rgba(0,0,0,0.48), 0 2px 10px rgba(0,0,0,0.28);
      }
      * { box-sizing: border-box; }

      /* Floating Launcher Dock */
      .fab-dock {
        position: fixed;
        right: calc(18px + env(safe-area-inset-right, 0px));
        bottom: calc(18px + env(safe-area-inset-bottom, 0px));
        z-index: 2147483000;
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .fab {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 8px 13px;
        border-radius: 999px;
        border: 1px solid var(--ln);
        background: var(--card);
        color: var(--ink);
        box-shadow: var(--shadow);
        font: 600 12.5px/1 var(--sans);
        cursor: pointer;
        user-select: none;
        transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
      }
      .fab:hover { transform: translateY(-1px); border-color: var(--accent); }
      .fab.is-ink-on {
        background: var(--accent);
        border-color: var(--accent);
        color: #fff;
      }
      .fab.is-ink-on .fab-count {
        background: rgba(255,255,255,0.22);
        color: #fff;
      }
      .fab-dot {
        width: 8px; height: 8px; border-radius: 50%;
        background: var(--sl);
        flex-shrink: 0;
      }
      .fab-dot.is-ok { background: var(--sage); }
      .fab-dot.is-dirty, .fab-dot.is-syncing { background: var(--gold); }
      .fab-dot.is-error { background: var(--bad); }
      .fab-count {
        background: var(--accent-soft);
        color: var(--accent);
        padding: 2px 7px;
        border-radius: 999px;
        font: 700 11px/1.2 var(--mono);
      }

      /* Selection Floating Toolbar */
      .sel-bar {
        position: fixed;
        z-index: 2147483002;
        display: none;
        align-items: center;
        gap: 5px;
        padding: 6px 8px;
        border-radius: 12px;
        border: 1px solid var(--ln);
        background: var(--card);
        box-shadow: var(--shadow);
        user-select: none;
      }
      .sel-bar.is-open { display: inline-flex; }
      .swatch {
        width: 22px; height: 22px; border-radius: 50%;
        border: 2px solid transparent;
        cursor: pointer;
        transition: transform 0.12s ease;
      }
      .swatch:hover { transform: scale(1.12); }
      .swatch.is-gold   { background: #e8b058; }
      .swatch.is-sage   { background: #6aa67d; }
      .swatch.is-blue   { background: #649ad4; }
      .swatch.is-accent { background: #de7554; }
      .bar-sep { width: 1px; height: 18px; background: var(--ln); margin: 0 2px; }
      .bar-btn {
        border: none;
        background: transparent;
        color: var(--ink);
        padding: 4px 8px;
        border-radius: 7px;
        font: 600 12px/1.2 var(--sans);
        cursor: pointer;
        white-space: nowrap;
      }
      .bar-btn:hover { background: var(--pn); color: var(--accent); }

      /* Highlight Click Popover */
      .pop {
        position: fixed;
        z-index: 2147483003;
        display: none;
        width: min(320px, calc(100vw - 24px));
        padding: 12px;
        border-radius: 12px;
        border: 1px solid var(--ln);
        background: var(--card);
        box-shadow: var(--shadow);
      }
      .pop.is-open { display: block; }
      .pop-quote {
        font-size: 12px;
        line-height: 1.5;
        color: var(--ink-soft);
        border-left: 3px solid var(--accent);
        padding-left: 8px;
        margin-bottom: 8px;
        max-height: 56px;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pop textarea, .drawer textarea {
        width: 100%;
        min-height: 70px;
        resize: vertical;
        padding: 8px 9px;
        border-radius: 8px;
        border: 1px solid var(--ln);
        background: var(--bg);
        color: var(--ink);
        font: 400 12.8px/1.5 var(--sans);
        outline: none;
      }
      .pop textarea:focus, .drawer textarea:focus, .field input:focus { border-color: var(--accent); }
      .pop-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-top: 8px;
      }
      .pop-colors { display: inline-flex; gap: 5px; }
      .pop-colors .swatch { width: 18px; height: 18px; }
      .pop-colors .swatch.is-active { border-color: var(--ink); }

      /* Right Slide-Over Drawer */
      .drawer {
        position: fixed;
        top: 0; right: 0; bottom: 0;
        width: min(400px, 94vw);
        z-index: 2147483001;
        background: var(--bg);
        border-left: 1px solid var(--ln);
        box-shadow: var(--shadow);
        display: flex;
        flex-direction: column;
        transform: translateX(104%);
        transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .drawer.is-open { transform: translateX(0); }
      .dr-head {
        padding: 14px 16px 10px;
        background: var(--card);
        border-bottom: 1px solid var(--ln);
      }
      .dr-top {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .dr-title {
        font: 700 15px/1.2 var(--serif);
        display: flex; align-items: center; gap: 8px;
      }
      .dr-status {
        margin-top: 6px;
        font: 500 11.5px/1.3 var(--mono);
        color: var(--sl);
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .dr-tabs {
        display: flex; gap: 6px; margin-top: 10px;
      }
      .tab-btn {
        flex: 1;
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid var(--ln);
        background: var(--bg);
        color: var(--ink-soft);
        font: 600 12px/1.2 var(--sans);
        cursor: pointer;
      }
      .tab-btn.is-active {
        background: var(--accent-soft);
        border-color: var(--accent);
        color: var(--accent);
      }
      .dr-body {
        flex: 1;
        overflow-y: auto;
        padding: 12px 14px 20px;
      }
      .dr-foot {
        padding: 10px 14px;
        background: var(--card);
        border-top: 1px solid var(--ln);
        display: flex; flex-wrap: wrap; gap: 6px; justify-content: space-between;
      }

      /* Buttons & Inputs */
      .btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 5px;
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid var(--ln);
        background: var(--card);
        color: var(--ink);
        font: 600 12px/1.2 var(--sans);
        cursor: pointer;
      }
      .btn:hover { border-color: var(--accent); color: var(--accent); }
      .btn.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
      .btn.is-primary:hover { filter: brightness(1.06); color: #fff; }
      .btn.is-sage { background: var(--sage-soft); border-color: var(--sage); color: var(--sage); }
      .btn.is-danger { color: var(--bad); }
      .btn.is-danger:hover { border-color: var(--bad); background: rgba(184,59,59,0.08); }
      .btn.is-sm { padding: 4px 8px; font-size: 11.5px; }

      .filter-bar {
        display: flex; gap: 6px; align-items: center; margin-bottom: 10px;
      }
      .filter-bar input {
        flex: 1;
        padding: 6px 9px;
        border-radius: 8px;
        border: 1px solid var(--ln);
        background: var(--card);
        color: var(--ink);
        font-size: 12px;
        outline: none;
      }
      .filter-pills { display: flex; gap: 4px; margin-bottom: 10px; flex-wrap: wrap; }
      .fpill {
        padding: 3px 8px; border-radius: 999px; border: 1px solid var(--ln);
        background: var(--card); color: var(--ink-soft); font: 600 11px/1.3 var(--sans); cursor: pointer;
      }
      .fpill.is-active { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }

      /* Annotation Card */
      .card {
        background: var(--card);
        border: 1px solid var(--ln);
        border-radius: 10px;
        padding: 10px 11px;
        margin-bottom: 9px;
      }
      .card-quote {
        font-size: 12.4px;
        line-height: 1.55;
        color: var(--ink);
        padding-left: 9px;
        border-left: 3px solid var(--gold);
        cursor: pointer;
        white-space: pre-wrap;
        word-break: break-word;
      }
      .card-quote[data-c="sage"]   { border-left-color: var(--sage); }
      .card-quote[data-c="blue"]   { border-left-color: var(--blue); }
      .card-quote[data-c="accent"] { border-left-color: var(--accent); }
      .card-sec {
        font: 600 10.5px/1.3 var(--mono);
        color: var(--sl);
        margin-bottom: 5px;
      }
      .card-note {
        margin-top: 7px;
        padding: 7px 9px;
        border-radius: 7px;
        background: var(--pn);
        font-size: 12.5px;
        line-height: 1.55;
        color: var(--ink);
        white-space: pre-wrap;
        word-break: break-word;
      }
      .card-meta {
        margin-top: 7px;
        display: flex; align-items: center; justify-content: space-between;
        font: 500 10.8px/1.2 var(--mono);
        color: var(--sl);
      }
      .card-ops { display: inline-flex; gap: 4px; }

      .empty {
        text-align: center;
        padding: 36px 14px;
        color: var(--sl);
        font-size: 13px;
        line-height: 1.7;
      }

      /* Sync Form */
      .field { margin-bottom: 11px; }
      .field label {
        display: block;
        font: 600 12px/1.3 var(--sans);
        color: var(--ink);
        margin-bottom: 4px;
      }
      .field small {
        display: block;
        margin-top: 3px;
        font-size: 11px;
        color: var(--sl);
        line-height: 1.45;
      }
      .field input[type="text"], .field input[type="url"], .field input[type="password"], .field input[type="email"] {
        width: 100%;
        padding: 7px 9px;
        border-radius: 8px;
        border: 1px solid var(--ln);
        background: var(--card);
        color: var(--ink);
        font: 400 12.2px/1.3 var(--mono);
        outline: none;
      }
      .check-row {
        display: flex; align-items: center; gap: 7px;
        font-size: 12.2px; color: var(--ink); margin: 8px 0; cursor: pointer;
      }
      .sync-box {
        padding: 10px 11px;
        border-radius: 9px;
        border: 1px solid var(--ln);
        background: var(--card);
        font-size: 12px;
        line-height: 1.55;
        color: var(--ink-soft);
        margin-bottom: 12px;
      }
      .toast {
        position: fixed;
        right: 18px;
        bottom: 62px;
        z-index: 2147483005;
        padding: 8px 12px;
        border-radius: 9px;
        background: var(--ink);
        color: var(--bg);
        font: 600 12px/1.3 var(--sans);
        box-shadow: var(--shadow);
        opacity: 0;
        pointer-events: none;
        transform: translateY(6px);
        transition: opacity 0.18s ease, transform 0.18s ease;
      }
      .toast.is-show { opacity: 1; transform: translateY(0); }
    </style>

    <div class="fab-dock" id="fab-dock">
      <button class="fab" id="fab-ink" type="button" title="手写批注模式（GoodNotes 压感笔 / 图形规整 / 套索 / 草稿纸，快捷键 W）">
        <span>✏️ 手写</span>
        <span class="fab-count" id="fab-ink-count" style="display:none;">0</span>
      </button>
      <button class="fab" id="fab" type="button" title="打开网页批注与坚果云同步面板">
        <span class="fab-dot" id="fab-dot"></span>
        <span>✎ 批注</span>
        <span class="fab-count" id="fab-count">0</span>
      </button>
    </div>

    <div class="sel-bar" id="sel-bar" role="toolbar" aria-label="划词高亮工具栏">
      <button class="swatch is-gold" data-c="gold" type="button" title="暖金高亮"></button>
      <button class="swatch is-sage" data-c="sage" type="button" title="鼠尾草高亮"></button>
      <button class="swatch is-blue" data-c="blue" type="button" title="靛蓝高亮"></button>
      <button class="swatch is-accent" data-c="accent" type="button" title="陶红高亮"></button>
      <span class="bar-sep"></span>
      <button class="bar-btn" id="sel-note-btn" type="button">📝 批注</button>
      <button class="bar-btn" id="sel-copy-btn" type="button">📋 引用</button>
    </div>

    <div class="pop" id="pop">
      <div class="pop-quote" id="pop-quote"></div>
      <textarea id="pop-note" placeholder="写下你的批注、疑问或延伸思考... (⌘/Ctrl+Enter 保存)"></textarea>
      <div class="pop-row">
        <div class="pop-colors" id="pop-colors">
          <button class="swatch is-gold" data-c="gold" type="button"></button>
          <button class="swatch is-sage" data-c="sage" type="button"></button>
          <button class="swatch is-blue" data-c="blue" type="button"></button>
          <button class="swatch is-accent" data-c="accent" type="button"></button>
        </div>
        <div style="display:inline-flex;gap:5px;">
          <button class="btn is-sm is-danger" id="pop-del" type="button">删除</button>
          <button class="btn is-sm is-primary" id="pop-save" type="button">保存</button>
        </div>
      </div>
    </div>

    <aside class="drawer" id="drawer" aria-label="网页批注面板">
      <div class="dr-head">
        <div class="dr-top">
          <div class="dr-title">✎ 网页批注 <span class="fab-count" id="dr-count">0</span></div>
          <div style="display:inline-flex;gap:5px;">
            <button class="btn is-sm" id="dr-sync-now" type="button" title="立即与坚果云双向同步">🔄 同步</button>
            <button class="btn is-sm" id="dr-close" type="button" title="关闭面板">✕</button>
          </div>
        </div>
        <div class="dr-status">
          <span id="dr-status-txt">仅本地保存</span>
          <span id="dr-slug-txt" style="opacity:0.75;"></span>
        </div>
        <div class="dr-tabs">
          <button class="tab-btn is-active" data-tab="notes" type="button">本页批注</button>
          <button class="tab-btn" data-tab="sync" type="button">☁️ 坚果云同步</button>
        </div>
      </div>
      <div class="dr-body" id="dr-body"></div>
      <div class="dr-foot" id="dr-foot">
        <button class="btn is-sm is-sage" id="btn-export-md" type="button">⬇ 导出 Markdown</button>
        <button class="btn is-sm" id="btn-export-json" type="button">⬇ 备份 JSON</button>
        <button class="btn is-sm" id="btn-import-json" type="button">⬆ 导入 JSON</button>
        <input type="file" id="import-file" accept=".json" style="display:none;" />
      </div>
    </aside>

    <div class="toast" id="toast"></div>
  `;

  // Refs inside shadow DOM
  const $ = (id) => shadow.getElementById(id);
  const fabEl = $("fab");
  const fabInkEl = $("fab-ink");
  const fabInkCount = $("fab-ink-count");
  const fabDot = $("fab-dot");
  const fabCount = $("fab-count");
  const selBar = $("sel-bar");
  const popEl = $("pop");
  const popQuote = $("pop-quote");
  const popNote = $("pop-note");
  const popColors = $("pop-colors");
  const drawerEl = $("drawer");
  const drBody = $("dr-body");
  const drFoot = $("dr-foot");
  const drCount = $("dr-count");
  const drStatusTxt = $("dr-status-txt");
  const drSlugTxt = $("dr-slug-txt");
  const toastEl = $("toast");

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-show"), 2400);
  }

  function syncThemeAttr() {
    const dark = isDark();
    host.setAttribute("data-dark", dark ? "1" : "0");
    themeListeners.forEach((fn) => {
      try { fn(dark); } catch (_) {}
    });
  }

  function setSyncState(state, msg) {
    syncStatus = state;
    syncMessage = msg;
    fabDot.className = "fab-dot" + (state !== "local" && state !== "idle" ? ` is-${state}` : "");
    drStatusTxt.textContent = msg;
  }

  function updateCounts() {
    const n = store.items.filter((x) => !x.deleted).length;
    fabCount.textContent = String(n);
    drCount.textContent = String(n);
    drSlugTxt.textContent = SLUG.slice(0, 26);
  }

  // ---------- CRUD Operations ----------
  function addAnnotation(anchor, color, note) {
    const now = Date.now();
    const item = {
      id: genId(),
      quote: anchor.quote,
      prefix: anchor.prefix,
      suffix: anchor.suffix,
      startOffset: anchor.startOffset,
      endOffset: anchor.endOffset,
      sectionTitle: anchor.sectionTitle || "",
      color: color || activeColor,
      note: note || "",
      createdAt: now,
      updatedAt: now,
      deleted: false,
    };
    store.items.push(item);
    saveStore(store);
    renderAllHighlights();
    updateCounts();
    renderDrawer();
    scheduleSync();
    return item;
  }

  function updateAnnotation(id, patch) {
    const item = store.items.find((x) => x.id === id);
    if (!item) return null;
    Object.assign(item, patch, { updatedAt: Date.now() });
    saveStore(store);
    renderAllHighlights();
    updateCounts();
    renderDrawer();
    scheduleSync();
    return item;
  }

  function deleteAnnotation(id) {
    return updateAnnotation(id, { deleted: true });
  }

  // ---------- Popover Logic ----------
  let popId = null;

  function openPopoverFor(id, anchorRect) {
    const item = store.items.find((x) => x.id === id && !x.deleted);
    if (!item) return;
    popId = id;
    popQuote.textContent = item.quote;
    popNote.value = item.note || "";
    popColors.querySelectorAll(".swatch").forEach((sw) => {
      sw.classList.toggle("is-active", sw.dataset.c === (item.color || "gold"));
    });
    popEl.classList.add("is-open");

    const w = popEl.offsetWidth || 310;
    const h = popEl.offsetHeight || 180;
    let left = anchorRect.left + anchorRect.width / 2 - w / 2;
    left = Math.max(12, Math.min(window.innerWidth - w - 12, left));
    let top = anchorRect.bottom + 8;
    if (top + h > window.innerHeight - 12) top = Math.max(12, anchorRect.top - h - 8);
    popEl.style.left = left + "px";
    popEl.style.top = top + "px";
    setTimeout(() => popNote.focus(), 20);
  }

  function closePopover() {
    popId = null;
    popEl.classList.remove("is-open");
  }

  popColors.addEventListener("click", (e) => {
    const btn = e.target.closest(".swatch");
    if (!btn || !popId) return;
    activeColor = btn.dataset.c;
    updateAnnotation(popId, { color: btn.dataset.c });
    popColors.querySelectorAll(".swatch").forEach((sw) => sw.classList.toggle("is-active", sw === btn));
  });

  $("pop-save").addEventListener("click", () => {
    if (!popId) return;
    updateAnnotation(popId, { note: popNote.value });
    closePopover();
    showToast("批注已保存");
  });

  popNote.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      $("pop-save").click();
    } else if (e.key === "Escape") {
      closePopover();
    }
  });

  $("pop-del").addEventListener("click", () => {
    if (!popId) return;
    deleteAnnotation(popId);
    closePopover();
    showToast("已删除批注");
  });

  // ---------- Selection Toolbar Logic ----------
  let pendingAnchor = null;
  let pendingRect = null;

  function hideSelBar() {
    selBar.classList.remove("is-open");
    pendingAnchor = null;
    pendingRect = null;
  }

  function checkSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      hideSelBar();
      return;
    }
    const range = sel.getRangeAt(0);
    const anchor = rangeToAnchor(range);
    if (!anchor) {
      hideSelBar();
      return;
    }
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      hideSelBar();
      return;
    }
    pendingAnchor = anchor;
    pendingRect = rect;
    selBar.classList.add("is-open");
    const bw = selBar.offsetWidth || 220;
    const bh = selBar.offsetHeight || 36;
    const left = Math.max(10, Math.min(window.innerWidth - bw - 10, rect.left + rect.width / 2 - bw / 2));
    const top = rect.top > bh + 16 ? rect.top - bh - 10 : Math.min(window.innerHeight - bh - 10, rect.bottom + 10);
    selBar.style.left = left + "px";
    selBar.style.top = top + "px";
  }

  selBar.addEventListener("mousedown", (e) => e.preventDefault());
  selBar.addEventListener("click", (e) => {
    const sw = e.target.closest(".swatch");
    if (sw && pendingAnchor) {
      activeColor = sw.dataset.c;
      addAnnotation(pendingAnchor, activeColor, "");
      window.getSelection()?.removeAllRanges();
      hideSelBar();
      showToast("已高亮");
      return;
    }
  });

  $("sel-note-btn").addEventListener("click", () => {
    if (!pendingAnchor) return;
    const rect = pendingRect;
    const item = addAnnotation(pendingAnchor, activeColor, "");
    window.getSelection()?.removeAllRanges();
    hideSelBar();
    const mark = document.querySelector(`mark.dz-hl[data-hl-id="${item.id}"]`);
    openPopoverFor(item.id, mark ? mark.getBoundingClientRect() : rect);
  });

  $("sel-copy-btn").addEventListener("click", () => {
    if (!pendingAnchor) return;
    const text = `> ${pendingAnchor.quote.trim()}\n\n来源：${getPageTitle()} (${location.href.split("#")[0]})`;
    navigator.clipboard?.writeText(text).then(() => showToast("已复制 Markdown 引用"));
    hideSelBar();
  });

  // ---------- Drawer Rendering ----------
  function scrollToHighlight(id) {
    const marks = document.querySelectorAll(`mark.dz-hl[data-hl-id="${id}"]`);
    if (!marks.length) {
      showToast("当前页未定位到原文（可能文章已大幅改写）");
      return;
    }
    marks[0].scrollIntoView({ behavior: "smooth", block: "center" });
    marks.forEach((m) => m.classList.add("dz-flash"));
    setTimeout(() => marks.forEach((m) => m.classList.remove("dz-flash")), 1200);
  }

  function renderDrawer() {
    updateCounts();
    shadow.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.tab === drawerTab);
    });
    drFoot.style.display = drawerTab === "notes" ? "flex" : "none";

    if (drawerTab === "notes") {
      const allActive = store.items
        .filter((x) => !x.deleted)
        .sort((a, b) => (a.startOffset || 0) - (b.startOffset || 0));

      const filtered = allActive.filter((x) => {
        if (filterColor !== "all" && x.color !== filterColor) return false;
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          return (
            (x.quote || "").toLowerCase().includes(q) ||
            (x.note || "").toLowerCase().includes(q) ||
            (x.sectionTitle || "").toLowerCase().includes(q)
          );
        }
        return true;
      });

      const pillsHtml =
        `<button class="fpill ${filterColor === "all" ? "is-active" : ""}" data-fc="all" type="button">全部 (${allActive.length})</button>` +
        COLORS.map((c) => {
          const cnt = allActive.filter((x) => x.color === c.id).length;
          return `<button class="fpill ${filterColor === c.id ? "is-active" : ""}" data-fc="${c.id}" type="button">${c.label} (${cnt})</button>`;
        }).join("");

      const cardsHtml =
        filtered.length === 0
          ? `<div class="empty">
              ${allActive.length === 0 ? "在文章正文中<strong>划选任意文字</strong>，即可高亮或添加批注。<br/>支持 Mac / Windows / iPad / 手机端通过坚果云 WebDAV 自动同步！" : "没有匹配当前筛选条件的批注。"}
            </div>`
          : filtered
              .map(
                (item) => `
            <div class="card" data-cid="${item.id}">
              ${item.sectionTitle ? `<div class="card-sec">§ ${escHtml(item.sectionTitle)}</div>` : ""}
              <div class="card-quote" data-c="${item.color || "gold"}" data-jump="${item.id}" title="点击跳转至原文">${escHtml(item.quote)}</div>
              ${item.note && item.note.trim() ? `<div class="card-note">${escHtml(item.note)}</div>` : ""}
              <div class="card-meta">
                <span>${fmtTime(item.updatedAt || item.createdAt)}</span>
                <div class="card-ops">
                  <button class="btn is-sm" data-edit="${item.id}" type="button">编辑</button>
                  <button class="btn is-sm is-danger" data-del="${item.id}" type="button">删除</button>
                </div>
              </div>
            </div>`
              )
              .join("");

      drBody.innerHTML = `
        <div class="filter-bar">
          <input type="text" id="dr-search" placeholder="搜索批注或高亮原文..." value="${escHtml(searchQuery)}" />
        </div>
        <div class="filter-pills">${pillsHtml}</div>
        ${cardsHtml}
      `;

      const searchEl = shadow.getElementById("dr-search");
      searchEl?.addEventListener("input", (e) => {
        searchQuery = e.target.value;
        renderDrawer();
        const el2 = shadow.getElementById("dr-search");
        if (el2) {
          el2.focus();
          el2.setSelectionRange(searchQuery.length, searchQuery.length);
        }
      });
    } else {
      // Sync settings tab (Zero-Password Vault + Directory Sandbox recommended!)
      const isVault = cfg.authMode !== "direct";
      drBody.innerHTML = `
        <div class="sync-box">
          <strong>🔒 坚果云高安全多端同步（${isVault ? "零密码托管 + 目录沙箱" : "直传兼容模式"}）</strong><br/>
          ${
            isVault
              ? "坚果云邮箱与应用密码全部加密存在你自己的 <strong>Cloudflare Worker Secrets</strong>（服务端不可读回），浏览器本地<strong>不存任何坚果云账号密码</strong>；Worker 同时强制锁定目录沙箱，无法越权访问你坚果云里的其他文件。"
              : "直传模式会将应用专用密码保存在当前浏览器 <code>localStorage</code>。强烈建议切换为「零密码托管模式」。"
          }
        </div>
        <div class="field">
          <label>鉴权安全模式</label>
          <div style="display:flex;gap:6px;">
            <button class="tab-btn ${isVault ? "is-active" : ""}" id="mode-vault" type="button">🛡️ 零密码托管（推荐）</button>
            <button class="tab-btn ${!isVault ? "is-active" : ""}" id="mode-direct" type="button">🔑 本地直传（兼容）</button>
          </div>
        </div>
        <div class="field">
          <label for="cfg-proxy">Cloudflare Worker 代理地址</label>
          <input type="url" id="cfg-proxy" placeholder="https://jgy-dav.yourname.workers.dev" value="${escHtml(cfg.proxyUrl)}" />
          <small>部署仓库 <code>workers/jianguoyun-webdav-proxy.js</code> 后填入你的 Worker 地址。</small>
        </div>
        ${
          !isVault
            ? `
        <div class="field">
          <label for="cfg-user">坚果云账号（邮箱）</label>
          <input type="email" id="cfg-user" placeholder="you@example.com" value="${escHtml(cfg.username)}" />
        </div>
        <div class="field">
          <label for="cfg-pass">坚果云应用专用密码（非登录密码）</label>
          <input type="password" id="cfg-pass" placeholder="坚果云 → 安全选项 → 第三方应用管理生成" value="${escHtml(cfg.password)}" />
        </div>`
            : ""
        }
        <div class="field">
          <label for="cfg-token">访问口令 X-Proxy-Token${isVault ? "（必填，≥12 位随机串）" : "（建议开启）"}</label>
          <input type="password" id="cfg-token" placeholder="与 Cloudflare Worker Secret PROXY_TOKEN 一致" value="${escHtml(cfg.proxyToken)}" />
          <small>${isVault ? "浏览器唯一保存的凭据，随时可在 Cloudflare 改密一键吊销旧设备，不含坚果云密码。" : "防止外人借用你的 Worker 代理转发流量。"}</small>
        </div>
        <div class="field">
          <label for="cfg-dir">坚果云沙箱同步目录</label>
          <input type="text" id="cfg-dir" value="${escHtml(cfg.syncDir)}" />
          <small>须与 Worker 环境变量 <code>ALLOWED_PREFIX</code> 一致（默认 <code>/blog-annotations</code>）；JSON 存 <code>json/</code>、Markdown 存 <code>md/</code>。</small>
        </div>
        <label class="check-row">
          <input type="checkbox" id="cfg-md" ${cfg.exportMd ? "checked" : ""} />
          同步时自动生成 Obsidian 兼容 Markdown (<code>.md</code>)
        </label>
        <label class="check-row">
          <input type="checkbox" id="cfg-auto" ${cfg.autoSync ? "checked" : ""} />
          编辑后防抖 3.5 秒自动双向同步（严控频次防坚果云流控）
        </label>
        <div style="display:flex;flex-wrap:wrap;gap:7px;margin-top:14px;">
          <button class="btn is-primary" id="cfg-save-sync" type="button">💾 保存并立即同步</button>
          <button class="btn" id="cfg-test" type="button">🔌 测试连接</button>
          <button class="btn is-danger" id="cfg-clear" type="button" title="退出/清除本机保存的同步配置">🧹 清除配置</button>
        </div>
        <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--ln);">
          <div style="font:600 12px/1.3 var(--sans);margin-bottom:6px;">📱 跨设备一键迁移配置（iPad / 手机免手输）</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn is-sm" id="cfg-copy-code" type="button">📋 复制配置口令</button>
            <button class="btn is-sm" id="cfg-paste-code" type="button">📥 粘贴口令导入</button>
          </div>
          <div id="cfg-feedback" style="margin-top:8px;font:500 11.8px/1.45 var(--mono);color:var(--sl);"></div>
        </div>
      `;

      const readForm = () => ({
        authMode: cfg.authMode === "direct" ? "direct" : "vault",
        proxyUrl: (shadow.getElementById("cfg-proxy")?.value || "").trim().replace(/\/+$/, ""),
        username: cfg.authMode === "direct" ? (shadow.getElementById("cfg-user")?.value || "").trim() : "",
        password: cfg.authMode === "direct" ? (shadow.getElementById("cfg-pass")?.value || "").trim() : "",
        proxyToken: (shadow.getElementById("cfg-token")?.value || "").trim(),
        syncDir: normDir(shadow.getElementById("cfg-dir")?.value || "/blog-annotations"),
        exportMd: Boolean(shadow.getElementById("cfg-md")?.checked),
        autoSync: Boolean(shadow.getElementById("cfg-auto")?.checked),
      });

      shadow.getElementById("mode-vault")?.addEventListener("click", () => {
        cfg = Object.assign(readForm(), { authMode: "vault", username: "", password: "" });
        saveCfg(cfg);
        renderDrawer();
      });
      shadow.getElementById("mode-direct")?.addEventListener("click", () => {
        cfg = Object.assign(readForm(), { authMode: "direct" });
        saveCfg(cfg);
        renderDrawer();
      });

      const fb = shadow.getElementById("cfg-feedback");

      shadow.getElementById("cfg-save-sync")?.addEventListener("click", async () => {
        cfg = readForm();
        saveCfg(cfg);
        fb.style.color = "var(--gold)";
        fb.textContent = "已保存到本机，正在双向同步...";
        const hasLocal =
          store.items.length > 0 || (store.strokes || []).length > 0 || (store.scratchStrokes || []).length > 0;
        const res = await syncWithWebDAV({ forcePush: hasLocal });
        if (res.ok) {
          fb.style.color = "var(--sage)";
          fb.textContent = `✓ 同步成功！文本批注 ${res.count} 条 · 手写笔迹 ${res.strokeCount || 0} 笔。`;
          showToast("坚果云双向同步成功 ✓");
        } else {
          fb.style.color = "var(--bad)";
          fb.textContent = res.error || "请先填写完整配置";
        }
      });

      shadow.getElementById("cfg-test")?.addEventListener("click", async () => {
        cfg = readForm();
        saveCfg(cfg);
        fb.style.color = "var(--gold)";
        fb.textContent = "正在检测代理与目录沙箱...";
        const res = await testWebDAVConnection();
        fb.style.color = res.ok ? "var(--sage)" : "var(--bad)";
        fb.textContent = res.msg;
      });

      shadow.getElementById("cfg-clear")?.addEventListener("click", () => {
        cfg = defaultCfg();
        try {
          localStorage.removeItem(CFG_KEY);
        } catch (_) {}
        ensuredDirs.clear();
        setSyncState("local", "已清除同步配置（仅本地保存）");
        renderDrawer();
        showToast("已清除本机同步配置 ✓");
      });

      shadow.getElementById("cfg-copy-code")?.addEventListener("click", () => {
        cfg = readForm();
        saveCfg(cfg);
        const token = "DZANN1:" + utf8ToBase64(JSON.stringify(cfg));
        const tip =
          cfg.authMode === "vault"
            ? "已复制零密码配置口令（不含坚果云密码，仅含可吊销 Token）"
            : "已复制配置口令（含应用密码，请仅在个人设备间传输）";
        navigator.clipboard?.writeText(token).then(
          () => showToast(tip),
          () => prompt("请手动复制以下配置口令：", token)
        );
      });

      shadow.getElementById("cfg-paste-code")?.addEventListener("click", () => {
        const raw = prompt("请粘贴从其他设备复制的配置口令（以 DZANN1: 开头）：");
        if (!raw) return;
        try {
          const clean = raw.trim().replace(/^DZANN1:/, "");
          const imported = JSON.parse(base64ToUtf8(clean));
          if (!imported.authMode && imported.username && imported.password) imported.authMode = "direct";
          cfg = Object.assign(defaultCfg(), imported);
          saveCfg(cfg);
          renderDrawer();
          showToast("配置已导入 ✓ 正在同步...");
          syncWithWebDAV();
        } catch (err) {
          showToast("口令格式无效，请检查是否完整复制");
        }
      });
    }
  }

  // Drawer event delegation
  drBody.addEventListener("click", (e) => {
    const fpill = e.target.closest("[data-fc]");
    if (fpill) {
      filterColor = fpill.dataset.fc;
      renderDrawer();
      return;
    }
    const jump = e.target.closest("[data-jump]");
    if (jump) {
      scrollToHighlight(jump.dataset.jump);
      return;
    }
    const del = e.target.closest("[data-del]");
    if (del) {
      deleteAnnotation(del.dataset.del);
      showToast("已删除批注");
      return;
    }
    const edit = e.target.closest("[data-edit]");
    if (edit) {
      const id = edit.dataset.edit;
      scrollToHighlight(id);
      const mark = document.querySelector(`mark.dz-hl[data-hl-id="${id}"]`);
      const rect = mark ? mark.getBoundingClientRect() : { left: window.innerWidth / 2 - 150, top: 120, bottom: 150, width: 300 };
      openPopoverFor(id, rect);
    }
  });

  shadow.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      drawerTab = btn.dataset.tab;
      renderDrawer();
    });
  });

  function toggleDrawer(force) {
    drawerOpen = typeof force === "boolean" ? force : !drawerOpen;
    drawerEl.classList.toggle("is-open", drawerOpen);
    if (drawerOpen) renderDrawer();
  }

  fabEl.addEventListener("click", () => toggleDrawer());
  fabInkEl.addEventListener("click", () => {
    if (toggleInkCallback) toggleInkCallback();
    else showToast("手写引擎加载中...");
  });
  $("dr-close").addEventListener("click", () => toggleDrawer(false));
  $("dr-sync-now").addEventListener("click", async () => {
    if (!isSyncConfigured(cfg)) {
      drawerTab = "sync";
      renderDrawer();
      showToast("请先填写坚果云同步配置");
      return;
    }
    const res = await syncWithWebDAV({ forcePush: true });
    showToast(res.ok ? "坚果云双向同步完成 ✓" : `同步失败：${res.error || res.reason}`);
  });

  // Export & Import buttons
  function downloadFile(name, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $("btn-export-md").addEventListener("click", () => {
    downloadFile(`${SLUG}-notes.md`, buildMarkdown(store), "text/markdown; charset=utf-8");
    showToast("已导出 Obsidian Markdown");
  });

  $("btn-export-json").addEventListener("click", () => {
    downloadFile(`${SLUG}-annotations.json`, JSON.stringify(store, null, 2), "application/json; charset=utf-8");
    showToast("已备份 JSON");
  });

  $("btn-import-json").addEventListener("click", () => $("import-file").click());
  $("import-file").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const items = Array.isArray(parsed) ? parsed : parsed.items;
      const strokes = !Array.isArray(parsed) && Array.isArray(parsed.strokes) ? parsed.strokes : [];
      const scratchStrokes = !Array.isArray(parsed) && Array.isArray(parsed.scratchStrokes) ? parsed.scratchStrokes : [];
      if (!Array.isArray(items) && !strokes.length && !scratchStrokes.length) throw new Error("JSON 缺少 items/strokes 数据");
      if (Array.isArray(items)) store.items = mergeItems(store.items, items);
      if (strokes.length) store.strokes = mergeItems(store.strokes || [], strokes);
      if (scratchStrokes.length) store.scratchStrokes = mergeItems(store.scratchStrokes || [], scratchStrokes);
      saveStore(store);
      renderAllHighlights();
      renderDrawer();
      remoteSyncListeners.forEach((fn) => {
        try { fn(store); } catch (_) {}
      });
      scheduleSync();
      showToast("已合并导入文本与手写批注 ✓");
    } catch (err) {
      showToast("导入失败：" + err.message);
    }
    e.target.value = "";
  });

  // ---------- Document Listeners ----------
  let selCheckTimer = null;
  function scheduleSelCheck() {
    clearTimeout(selCheckTimer);
    selCheckTimer = setTimeout(checkSelection, 90);
  }

  document.addEventListener("mouseup", (e) => {
    if (inkModeActive || e.target === host) return;
    scheduleSelCheck();
  });
  document.addEventListener("touchend", (e) => {
    if (inkModeActive || e.target === host) return;
    setTimeout(checkSelection, 260);
  });
  document.addEventListener("selectionchange", () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) hideSelBar();
  });

  document.addEventListener("click", (e) => {
    if (e.target === host) return;
    const mark = e.target && e.target.closest ? e.target.closest("mark.dz-hl") : null;
    if (mark) {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return; // user is selecting text, not clicking
      e.stopPropagation();
      openPopoverFor(mark.getAttribute("data-hl-id"), mark.getBoundingClientRect());
      return;
    }
    if (popId) closePopover();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (popId) closePopover();
      else if (drawerOpen) toggleDrawer(false);
    }
  });

  // Watch theme changes (day/night toggle in standalone or iframe postMessage)
  const themeMo = new MutationObserver(syncThemeAttr);
  themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-light"] });
  window.addEventListener("message", (e) => {
    if (e.data && e.data.type === "dz-theme") {
      const dark = e.data.light === "night";
      host.setAttribute("data-dark", dark ? "1" : "0");
      themeListeners.forEach((fn) => {
        try { fn(dark); } catch (_) {}
      });
    }
  });

  // Flush sync when tab becomes hidden
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && syncTimer && isSyncConfigured(cfg)) {
      clearTimeout(syncTimer);
      syncTimer = null;
      syncWithWebDAV();
    }
  });

  // ---------- Boot ----------
  function boot() {
    injectDocHighlightCSS();
    syncThemeAttr();
    document.body.appendChild(host);
    updateCounts();
    setSyncState(syncStatus, syncMessage);

    // Render after initial DOM + re-render once KaTeX finishes hydrating
    renderAllHighlights();
    window.addEventListener("load", () => setTimeout(renderAllHighlights, 450));

    // Initial background pull from Jianguoyun if configured
    if (isSyncConfigured(cfg) && cfg.autoSync) {
      setTimeout(() => syncWithWebDAV(), 800);
    }

    // Expose bridge for companion GoodNotes ink engine (ink.js)
    window.__DZ_ANN_BRIDGE__ = {
      slug: SLUG,
      getPageTitle,
      getContentRoot,
      getStore: () => store,
      saveAndSync: () => {
        saveStore(store);
        scheduleSync();
      },
      syncNow: (opts) => syncWithWebDAV(opts),
      showToast,
      isDark: () => host.getAttribute("data-dark") === "1" || isDark(),
      onThemeChange: (fn) => {
        themeListeners.push(fn);
      },
      onRemoteSync: (fn) => {
        remoteSyncListeners.push(fn);
      },
      onToggleInk: (fn) => {
        toggleInkCallback = fn;
      },
      setInkModeActive: (active) => {
        inkModeActive = Boolean(active);
        fabInkEl.classList.toggle("is-ink-on", inkModeActive);
        if (inkModeActive) {
          hideSelBar();
          closePopover();
        }
      },
      setInkBadge: (count) => {
        const n = Number(count) || 0;
        fabInkCount.textContent = String(n);
        fabInkCount.style.display = n > 0 ? "inline-block" : "none";
      },
    };

    // Expose tiny test/debug hook
    window.__DZ_ANNOTATOR__ = {
      slug: SLUG,
      getItems: () => store.items.slice(),
      getStrokes: () => (store.strokes || []).slice(),
      getScratchStrokes: () => (store.scratchStrokes || []).slice(),
      syncNow: (opts) => syncWithWebDAV(opts),
      openDrawer: (tab) => {
        if (tab) drawerTab = tab;
        toggleDrawer(true);
      },
      exportMarkdown: () => buildMarkdown(store),
    };

    // Auto-load GoodNotes-grade handwriting engine (ink.js)
    if (!document.getElementById("dz-ink-script")) {
      const s = document.createElement("script");
      s.id = "dz-ink-script";
      s.src = SCRIPT_BASE + "ink.js?v=1";
      s.defer = true;
      document.head.appendChild(s);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
