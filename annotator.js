/**
 * Zhe Dong Blog Unified Annotator, Global Cloud Sync & iPad QR Pairing (annotator.js)
 * Companion to board.js (powered by open-source MIT `js-draw@1.33.0`).
 *
 * Architecture:
 *   - Strict Single-Active-Panel Manager (`notes` | `board` | `sync` | null): ZERO overlapping popups.
 *   - Per-Post Text Highlights & Margin Notes (`✎ 批注`): W3C TextQuote + offset anchoring, Obsidian Markdown export.
 *   - Open-Source `js-draw` Handwriting Board (`✏️ 手写`): lazy-loaded via board.js, vector SVG synced across devices.
 *   - Global Site-Wide Cloud Sync (`☁️ 同步`): decoupled from per-post notes, works on homepage & every post,
 *     with Jianguoyun Zero-Password Vault + Directory Sandbox + Offline QR Code pairing for iPad 1-scan setup!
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
      : "./";

  const COLORS = [
    { id: "gold", label: "暖金" },
    { id: "sage", label: "鼠尾草" },
    { id: "blue", label: "靛蓝" },
    { id: "accent", label: "陶红" },
  ];

  // ---------- Helpers ----------
  function isHomePage() {
    const p = location.pathname.replace(/\/+$/, "");
    return p === "" || p === "/index.html" || !p.includes("/posts/");
  }

  const IS_HOME = isHomePage();

  function getSlug() {
    if (IS_HOME) return "__home__";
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

  function utf8ToBase64Url(str) {
    return utf8ToBase64(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToUtf8(b64u) {
    let s = b64u.trim().replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return base64ToUtf8(s);
  }

  function loadScriptOnce(id, src) {
    return new Promise((resolve, reject) => {
      const existing = document.getElementById(id);
      if (existing) {
        if (existing.dataset.loaded === "1") return resolve();
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error(`加载失败: ${src}`)), { once: true });
        return;
      }
      const s = document.createElement("script");
      s.id = id;
      s.src = src;
      s.async = true;
      s.addEventListener("load", () => {
        s.dataset.loaded = "1";
        resolve();
      }, { once: true });
      s.addEventListener("error", () => reject(new Error(`加载失败: ${src}`)), { once: true });
      document.head.appendChild(s);
    });
  }

  // ---------- Global Config & Per-Post Store ----------
  const SLUG = getSlug();
  const DATA_KEY = DATA_PREFIX + SLUG;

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

  function loadCfg() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (!raw) return defaultCfg();
      const parsed = JSON.parse(raw);
      if (!parsed.authMode && parsed.username && parsed.password) parsed.authMode = "direct";
      return Object.assign(defaultCfg(), parsed);
    } catch (_) {
      return defaultCfg();
    }
  }

  let ensuredDirs = new Set();

  function saveCfg(next) {
    ensuredDirs.clear();
    if (next.authMode !== "direct") {
      next.username = "";
      next.password = "";
    }
    try {
      localStorage.setItem(CFG_KEY, JSON.stringify(next));
    } catch (_) {}
  }

  function isSyncConfigured(c) {
    if (!c.proxyUrl) return false;
    if (c.authMode === "direct") return Boolean(c.username && c.password);
    return Boolean(c.proxyToken);
  }

  function loadStore() {
    if (IS_HOME) return { version: 3, slug: SLUG, title: "Home", items: [], drawingSvg: "", drawingUpdatedAt: 0 };
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (!raw) return { version: 3, slug: SLUG, title: getPageTitle(), items: [], drawingSvg: "", drawingUpdatedAt: 0 };
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.items)) parsed.items = [];
      if (typeof parsed.drawingSvg !== "string") parsed.drawingSvg = "";
      if (typeof parsed.drawingUpdatedAt !== "number") parsed.drawingUpdatedAt = 0;
      parsed.version = 3;
      return parsed;
    } catch (_) {
      return { version: 3, slug: SLUG, title: getPageTitle(), items: [], drawingSvg: "", drawingUpdatedAt: 0 };
    }
  }

  function saveStore(st) {
    if (IS_HOME) return;
    st.version = 3;
    st.title = getPageTitle();
    st.slug = SLUG;
    st.updatedAt = Date.now();
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(st));
    } catch (_) {}
  }

  function getGlobalStats() {
    let posts = 0;
    let totalNotes = 0;
    let totalBoards = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(DATA_PREFIX)) continue;
        const parsed = JSON.parse(localStorage.getItem(k) || "{}");
        const n = Array.isArray(parsed.items) ? parsed.items.filter((x) => !x.deleted).length : 0;
        const hasBoard = Boolean(parsed.drawingSvg && parsed.drawingSvg.includes("<path"));
        if (n > 0 || hasBoard) {
          posts++;
          totalNotes += n;
          if (hasBoard) totalBoards++;
        }
      }
    } catch (_) {}
    return { posts, totalNotes, totalBoards };
  }

  function exportAllLocalData() {
    const out = { exportedAt: new Date().toISOString(), origin: location.origin, posts: {} };
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(DATA_PREFIX)) continue;
        out.posts[k.slice(DATA_PREFIX.length)] = JSON.parse(localStorage.getItem(k) || "{}");
      }
    } catch (_) {}
    return out;
  }

  let cfg = loadCfg();
  let store = loadStore();
  let syncStatus = isSyncConfigured(cfg) ? "idle" : "local";
  let syncMessage = isSyncConfigured(cfg) ? "已配置坚果云" : "仅本地保存";
  let syncTimer = null;
  let syncInFlight = false;
  let pendingSync = false;
  let lastSyncAt = 0;

  // Strict Single-Active-Panel State ("notes" | "board" | "sync" | null)
  let activePanel = null;
  let activeColor = "gold";
  let filterColor = "all";
  let searchQuery = "";
  let qrVisible = false;

  const remoteSyncListeners = [];
  const themeListeners = [];
  let boardHandler = null;

  // ---------- Document Highlight CSS ----------
  function injectDocHighlightCSS() {
    if (IS_HOME || document.getElementById("dz-hl-style")) return;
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
      mark.dz-hl.dz-flash { box-shadow: 0 0 0 3px rgba(196,93,62,0.45); }
      @media print { #dz-annotator-root, #dz-board-root { display: none !important; } }
    `;
    document.head.appendChild(style);
  }

  // ---------- Text Anchoring (W3C TextQuote + Offset) ----------
  function getContentRoot() {
    return document.querySelector("article") || document.querySelector("main") || document.body;
  }

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "TEXTAREA", "INPUT", "BUTTON", "SELECT", "OPTION", "CANVAS"]);

  function isSkippedNode(node) {
    let cur = node.nodeType === 3 ? node.parentElement : node;
    while (cur && cur !== document.body) {
      if (SKIP_TAGS.has(cur.tagName)) return true;
      if (cur.id === "dz-annotator-root" || cur.id === "dz-board-root") return true;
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
      if (typeof ann.startOffset === "number") score -= Math.min(40, Math.abs(idx - ann.startOffset) / 50);
      if (score > bestScore) {
        bestScore = score;
        best = idx;
      }
    }
    return { start: best, end: best + q.length };
  }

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
    const targets = [];
    for (const item of nodes) {
      if (item.end <= start || item.start >= end) continue;
      const localStart = Math.max(0, start - item.start);
      const localEnd = Math.min(item.node.nodeValue.length, end - item.start);
      if (localEnd > localStart) targets.push({ node: item.node, localStart, localEnd });
    }
    for (let i = targets.length - 1; i >= 0; i--) {
      const { node, localStart, localEnd } = targets[i];
      if (!node.parentNode) continue;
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
    if (IS_HOME) return;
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

  // ---------- Markdown Export (Obsidian-Ready) ----------
  function buildMarkdown(currentStore) {
    const active = (currentStore.items || [])
      .filter((x) => !x.deleted)
      .sort((a, b) => (a.startOffset || 0) - (b.startOffset || 0));
    const hasBoard = Boolean(currentStore.drawingSvg && currentStore.drawingSvg.includes("<path"));
    const pageUrl = location.href.split("#")[0];
    const lines = [
      "---",
      `title: "${(currentStore.title || SLUG).replace(/"/g, '\\"')}"`,
      `slug: ${SLUG}`,
      `source: "${pageUrl}"`,
      `updated: ${fmtTime(Date.now())}`,
      `annotations: ${active.length}`,
      `has_handwriting_board: ${hasBoard}`,
      "tags: [web-annotation, dongzhex-blog]",
      "---",
      "",
      `# ${currentStore.title || SLUG}`,
      "",
      `> 原文链接：[${SLUG}](${pageUrl}) · 共 ${active.length} 条批注${hasBoard ? ` · 含 js-draw 矢量手写白板（\`svg/${SLUG}.svg\`）` : ""}`,
      "",
    ];
    if (hasBoard) {
      lines.push(`![手写白板笔记](../svg/${SLUG}.svg)`);
      lines.push("");
    }
    for (const item of active) {
      const colorObj = COLORS.find((c) => c.id === item.color) || COLORS[0];
      if (item.sectionTitle) lines.push(`### ${item.sectionTitle}`);
      lines.push(`> [!quote] ${colorObj.label} · ${fmtTime(item.updatedAt || item.createdAt)}`);
      for (const qLine of item.quote.trim().split(/\r?\n/)) lines.push(`> ${qLine}`);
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
    for (const it of remoteItems || []) if (it && it.id) map.set(it.id, it);
    for (const it of localItems || []) {
      if (!it || !it.id) continue;
      const prev = map.get(it.id);
      if (!prev || (it.updatedAt || 0) >= (prev.updatedAt || 0)) map.set(it.id, it);
    }
    return Array.from(map.values());
  }

  // ---------- Jianguoyun WebDAV Client ----------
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
      if (baseSyncDir.startsWith(curDecoded + "/")) {
        ensuredDirs.add(cur);
        continue;
      }
      const res = await fetch(buildDavUrl(cur + "/"), {
        method: "MKCOL",
        headers: davHeaders(),
      });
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
      setSyncState("local", "仅本地保存");
      return { ok: false, reason: "unconfigured" };
    }
    if (IS_HOME) {
      // On homepage, verify connection cleanly
      const t = await testWebDAVConnection();
      setSyncState(t.ok ? "ok" : "error", t.ok ? "坚果云就绪 ✓" : t.msg);
      return t;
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
      const svgDir = rootDir + "/svg";
      const jsonPath = `${jsonDir}/${encodeURIComponent(SLUG)}.json`;
      const mdPath = `${mdDir}/${encodeURIComponent(SLUG)}.md`;
      const svgPath = `${svgDir}/${encodeURIComponent(SLUG)}.svg`;

      let remote = null;
      try {
        remote = await davGetJson(jsonPath);
      } catch (err) {
        if (String(err.message).includes("401") || String(err.message).includes("403")) throw err;
      }

      const beforeSig = JSON.stringify([store.items, store.drawingUpdatedAt || 0, (store.drawingSvg || "").length]);
      const mergedItems = mergeItems(store.items, remote ? remote.items : []);

      // LWW merge for js-draw vector SVG board
      const localSvgTs = store.drawingUpdatedAt || 0;
      const remoteSvgTs = remote && typeof remote.drawingUpdatedAt === "number" ? remote.drawingUpdatedAt : 0;
      let mergedSvg = store.drawingSvg || "";
      let mergedSvgTs = localSvgTs;
      if (remote && remoteSvgTs > localSvgTs && typeof remote.drawingSvg === "string") {
        mergedSvg = remote.drawingSvg;
        mergedSvgTs = remoteSvgTs;
      }

      const remoteSig = JSON.stringify([
        remote && Array.isArray(remote.items) ? remote.items : [],
        remoteSvgTs,
        remote && typeof remote.drawingSvg === "string" ? remote.drawingSvg.length : 0,
      ]);
      const mergedSig = JSON.stringify([mergedItems, mergedSvgTs, mergedSvg.length]);

      store.items = mergedItems;
      store.drawingSvg = mergedSvg;
      store.drawingUpdatedAt = mergedSvgTs;
      saveStore(store);

      if (mergedSig !== beforeSig) {
        renderAllHighlights();
        updateCounts();
        if (activePanel === "notes") renderNotesDrawer();
        remoteSyncListeners.forEach((fn) => {
          try { fn(store); } catch (_) {}
        });
      }

      const hasAnyData = mergedItems.length > 0 || Boolean(mergedSvg) || mergedSvgTs > 0;
      if ((hasAnyData && mergedSig !== remoteSig) || opts.forcePush) {
        await ensureDir(jsonDir);
        await davPutText(jsonPath, JSON.stringify(store, null, 2), "application/json; charset=utf-8", jsonDir);
        if (mergedSvg) {
          await ensureDir(svgDir);
          await davPutText(svgPath, mergedSvg, "image/svg+xml; charset=utf-8", svgDir);
        }
        if (cfg.exportMd) {
          await ensureDir(mdDir);
          await davPutText(mdPath, buildMarkdown(store), "text/markdown; charset=utf-8", mdDir);
        }
      }

      lastSyncAt = Date.now();
      setSyncState("ok", `已同步 · ${fmtTime(lastSyncAt).slice(11)}`);
      return {
        ok: true,
        count: store.items.filter((x) => !x.deleted).length,
        hasBoard: Boolean(mergedSvg),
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
        msg: `连接成功！目录沙箱 ${rootDir} 可写（${cfg.authMode === "vault" ? "零密码托管 ✓" : "直传模式"}）。`,
      };
    } catch (err) {
      return { ok: false, msg: `连接失败：${err.message || err}` };
    }
  }

  // ---------- QR Pairing Payload Encode / Decode ----------
  function buildPairingUrl(c) {
    const clean = Object.assign(defaultCfg(), c);
    if (clean.authMode !== "direct") {
      clean.username = "";
      clean.password = "";
    }
    const payload = "DZSYNC1:" + utf8ToBase64Url(JSON.stringify(clean));
    // Prefer canonical site URL when online; keep current origin on local LAN preview
    const base = location.origin + location.pathname;
    return `${base}#dz_sync=${payload}`;
  }

  function parsePairingToken(raw) {
    const clean = String(raw || "").trim();
    const m = clean.match(/(?:DZSYNC1:|DZANN1:)([A-Za-z0-9\-_+/=]+)/);
    if (!m) throw new Error("无效的配置口令");
    const isUrlSafe = clean.includes("DZSYNC1:");
    const jsonStr = isUrlSafe ? base64UrlToUtf8(m[1]) : base64ToUtf8(m[1]);
    const obj = JSON.parse(jsonStr);
    if (!obj.authMode && obj.username && obj.password) obj.authMode = "direct";
    return Object.assign(defaultCfg(), obj);
  }

  // ---------- Shadow DOM UI (Unified Non-Overlapping Control Center) ----------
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
        --blue: #2e5d94;
        --blue-soft: rgba(46,93,148,0.13);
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
        --blue: #6ca6e2;
        --blue-soft: rgba(108,166,226,0.18);
        --bad: #e36a6a;
        --shadow: 0 14px 38px rgba(0,0,0,0.48), 0 2px 10px rgba(0,0,0,0.28);
      }
      * { box-sizing: border-box; }

      /* Single Unified Floating Dock (Bottom-Right, Safe-Area Aware) */
      .fab-dock {
        position: fixed;
        right: calc(16px + env(safe-area-inset-right, 0px));
        bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        z-index: 2147483000;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px;
        border-radius: 999px;
        border: 1px solid var(--ln);
        background: var(--card);
        box-shadow: var(--shadow);
      }
      .fab-dock.is-hidden { display: none; }
      .fab {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 11px;
        border-radius: 999px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--ink);
        font: 600 12.5px/1 var(--sans);
        cursor: pointer;
        user-select: none;
        transition: background 0.14s ease, color 0.14s ease;
      }
      .fab:hover { background: var(--pn); color: var(--accent); }
      .fab.is-active {
        background: var(--accent);
        color: #fff;
      }
      .fab.is-active .fab-count {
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
        padding: 2px 6px;
        border-radius: 999px;
        font: 700 11px/1.15 var(--mono);
      }
      .fab-sep { width: 1px; height: 18px; background: var(--ln); }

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
      }
      .swatch.is-gold   { background: #e8b058; }
      .swatch.is-sage   { background: #6aa67d; }
      .swatch.is-blue   { background: #649ad4; }
      .swatch.is-accent { background: #de7554; }
      .bar-sep { width: 1px; height: 18px; background: var(--ln); margin: 0 2px; }
      .bar-btn {
        border: none; background: transparent; color: var(--ink);
        padding: 4px 8px; border-radius: 7px; font: 600 12px/1.2 var(--sans); cursor: pointer;
      }
      .bar-btn:hover { background: var(--pn); color: var(--accent); }

      /* Highlight Inline Note Popover */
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
        font-size: 12px; line-height: 1.5; color: var(--ink-soft);
        border-left: 3px solid var(--accent); padding-left: 8px; margin-bottom: 8px;
        max-height: 56px; overflow: hidden;
      }
      .pop textarea {
        width: 100%; min-height: 70px; resize: vertical; padding: 8px 9px;
        border-radius: 8px; border: 1px solid var(--ln); background: var(--bg);
        color: var(--ink); font: 400 12.8px/1.5 var(--sans); outline: none;
      }
      .pop textarea:focus, .field input:focus { border-color: var(--accent); }
      .pop-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 8px; }
      .pop-colors { display: inline-flex; gap: 5px; }
      .pop-colors .swatch { width: 18px; height: 18px; }
      .pop-colors .swatch.is-active { border-color: var(--ink); }

      /* Right Slide-Over Drawer (Per-Post Notes ONLY) */
      .drawer {
        position: fixed;
        top: 0; right: 0; bottom: 0;
        width: min(400px, 94vw);
        z-index: 2147483004;
        background: var(--bg);
        border-left: 1px solid var(--ln);
        box-shadow: var(--shadow);
        display: flex;
        flex-direction: column;
        transform: translateX(104%);
        transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .drawer.is-open { transform: translateX(0); }
      .dr-head { padding: 14px 16px 12px; background: var(--card); border-bottom: 1px solid var(--ln); }
      .dr-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .dr-title { font: 700 15px/1.2 var(--serif); display: flex; align-items: center; gap: 8px; }
      .dr-body { flex: 1; overflow-y: auto; padding: 12px 14px 20px; }
      .dr-foot {
        padding: 10px 14px calc(10px + env(safe-area-inset-bottom, 0px));
        background: var(--card); border-top: 1px solid var(--ln);
        display: flex; flex-wrap: wrap; gap: 6px; justify-content: space-between;
      }

      /* Global Cloud Sync Modal (Site-Wide, Separate From Notes!) */
      .modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483010;
        background: rgba(18,16,14,0.45);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .modal-backdrop.is-open { display: flex; }
      .modal {
        width: min(500px, 100%);
        max-height: min(86vh, 760px);
        background: var(--bg);
        border: 1px solid var(--ln);
        border-radius: 16px;
        box-shadow: var(--shadow);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .modal-head {
        padding: 14px 18px;
        background: var(--card);
        border-bottom: 1px solid var(--ln);
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
      }
      .modal-body {
        padding: 16px 18px 20px;
        overflow-y: auto;
        flex: 1;
      }

      /* Shared Controls */
      .btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 5px;
        padding: 7px 11px; border-radius: 8px; border: 1px solid var(--ln);
        background: var(--card); color: var(--ink); font: 600 12px/1.2 var(--sans); cursor: pointer;
      }
      .btn:hover { border-color: var(--accent); color: var(--accent); }
      .btn.is-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
      .btn.is-primary:hover { filter: brightness(1.06); color: #fff; }
      .btn.is-blue { background: var(--blue-soft); border-color: var(--blue); color: var(--blue); }
      .btn.is-sage { background: var(--sage-soft); border-color: var(--sage); color: var(--sage); }
      .btn.is-danger { color: var(--bad); }
      .btn.is-danger:hover { border-color: var(--bad); background: rgba(184,59,59,0.08); }
      .btn.is-sm { padding: 5px 8px; font-size: 11.5px; }
      .tab-btn {
        flex: 1; padding: 7px 10px; border-radius: 8px; border: 1px solid var(--ln);
        background: var(--card); color: var(--ink-soft); font: 600 12px/1.2 var(--sans); cursor: pointer;
      }
      .tab-btn.is-active { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); }

      .filter-bar { display: flex; gap: 6px; margin-bottom: 10px; }
      .filter-bar input {
        flex: 1; padding: 7px 9px; border-radius: 8px; border: 1px solid var(--ln);
        background: var(--card); color: var(--ink); font-size: 12px; outline: none;
      }
      .filter-pills { display: flex; gap: 4px; margin-bottom: 10px; flex-wrap: wrap; }
      .fpill {
        padding: 3px 8px; border-radius: 999px; border: 1px solid var(--ln);
        background: var(--card); color: var(--ink-soft); font: 600 11px/1.3 var(--sans); cursor: pointer;
      }
      .fpill.is-active { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }

      .card { background: var(--card); border: 1px solid var(--ln); border-radius: 10px; padding: 10px 11px; margin-bottom: 9px; }
      .card-sec { font: 600 10.5px/1.3 var(--mono); color: var(--sl); margin-bottom: 5px; }
      .card-quote {
        font-size: 12.4px; line-height: 1.55; color: var(--ink); padding-left: 9px;
        border-left: 3px solid var(--gold); cursor: pointer; white-space: pre-wrap; word-break: break-word;
      }
      .card-quote[data-c="sage"]   { border-left-color: var(--sage); }
      .card-quote[data-c="blue"]   { border-left-color: var(--blue); }
      .card-quote[data-c="accent"] { border-left-color: var(--accent); }
      .card-note {
        margin-top: 7px; padding: 7px 9px; border-radius: 7px; background: var(--pn);
        font-size: 12.5px; line-height: 1.55; color: var(--ink); white-space: pre-wrap; word-break: break-word;
      }
      .card-meta { margin-top: 7px; display: flex; align-items: center; justify-content: space-between; font: 500 10.8px/1.2 var(--mono); color: var(--sl); }
      .card-ops { display: inline-flex; gap: 4px; }
      .empty { text-align: center; padding: 36px 14px; color: var(--sl); font-size: 13px; line-height: 1.7; }

      .field { margin-bottom: 11px; }
      .field label { display: block; font: 600 12px/1.3 var(--sans); color: var(--ink); margin-bottom: 4px; }
      .field small { display: block; margin-top: 3px; font-size: 11px; color: var(--sl); line-height: 1.45; }
      .field input[type="text"], .field input[type="url"], .field input[type="password"], .field input[type="email"] {
        width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--ln);
        background: var(--card); color: var(--ink); font: 400 12.2px/1.3 var(--mono); outline: none;
      }
      .check-row { display: flex; align-items: center; gap: 7px; font-size: 12.2px; color: var(--ink); margin: 8px 0; cursor: pointer; }
      .sync-box {
        padding: 11px 12px; border-radius: 10px; border: 1px solid var(--ln);
        background: var(--card); font-size: 12px; line-height: 1.55; color: var(--ink-soft); margin-bottom: 12px;
      }
      .stat-strip {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px;
      }
      .stat-pill {
        background: var(--card); border: 1px solid var(--ln); border-radius: 10px; padding: 9px 10px; text-align: center;
      }
      .stat-pill strong { display: block; font: 700 16px/1.2 var(--mono); color: var(--accent); }
      .stat-pill span { font-size: 11px; color: var(--sl); }

      /* Offline QR Pairing Box */
      .qr-box {
        margin-top: 12px; padding: 14px; border-radius: 12px; border: 1px solid var(--blue);
        background: var(--card); text-align: center;
      }
      .qr-svg-wrap {
        display: inline-block; padding: 10px; border-radius: 10px; background: #ffffff;
        box-shadow: 0 2px 10px rgba(0,0,0,0.08); margin: 8px 0;
      }
      .qr-svg-wrap svg { display: block; width: 196px; height: 196px; }

      .toast {
        position: fixed;
        right: calc(18px + env(safe-area-inset-right, 0px));
        bottom: calc(68px + env(safe-area-inset-bottom, 0px));
        z-index: 2147483020;
        padding: 8px 12px; border-radius: 9px; background: var(--ink); color: var(--bg);
        font: 600 12px/1.3 var(--sans); box-shadow: var(--shadow);
        opacity: 0; pointer-events: none; transform: translateY(6px);
        transition: opacity 0.18s ease, transform 0.18s ease;
      }
      .toast.is-show { opacity: 1; transform: translateY(0); }
    </style>

    <!-- Unified Bottom-Right Control Dock (Zero Overlap!) -->
    <div class="fab-dock" id="fab-dock">
      ${
        !IS_HOME
          ? `
      <button class="fab" id="fab-notes" type="button" title="当前文章的划词高亮与文字批注">
        <span>✎ 批注</span>
        <span class="fab-count" id="fab-count">0</span>
      </button>
      <span class="fab-sep"></span>
      <button class="fab" id="fab-board" type="button" title="打开开源 js-draw 随文手写白板（支持 Apple Pencil 压感与防误触）">
        <span>✏️ 手写</span>
        <span class="fab-dot" id="fab-board-dot" style="display:none;background:var(--sage);"></span>
      </button>
      <span class="fab-sep"></span>`
          : ""
      }
      <button class="fab" id="fab-sync" type="button" title="全站全局坚果云同步设置与 iPad 扫码配对">
        <span class="fab-dot" id="fab-sync-dot"></span>
        <span>${IS_HOME ? "☁️ 坚果云同步" : "☁️ 同步"}</span>
      </button>
    </div>

    <!-- Selection Toolbar -->
    <div class="sel-bar" id="sel-bar" role="toolbar" aria-label="划词高亮工具栏">
      <button class="swatch is-gold" data-c="gold" type="button" title="暖金高亮"></button>
      <button class="swatch is-sage" data-c="sage" type="button" title="鼠尾草高亮"></button>
      <button class="swatch is-blue" data-c="blue" type="button" title="靛蓝高亮"></button>
      <button class="swatch is-accent" data-c="accent" type="button" title="陶红高亮"></button>
      <span class="bar-sep"></span>
      <button class="bar-btn" id="sel-note-btn" type="button">📝 批注</button>
      <button class="bar-btn" id="sel-copy-btn" type="button">📋 引用</button>
    </div>

    <!-- Highlight Click Popover -->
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

    <!-- Per-Post Notes Drawer -->
    <aside class="drawer" id="notes-drawer" aria-label="本页文字批注">
      <div class="dr-head">
        <div class="dr-top">
          <div class="dr-title">✎ 本页批注 <span class="fab-count" id="dr-count">0</span></div>
          <div style="display:inline-flex;gap:5px;">
            <button class="btn is-sm" id="dr-open-sync" type="button" title="打开全局坚果云同步">☁️ 同步</button>
            <button class="btn is-sm" id="dr-close" type="button" title="关闭">✕</button>
          </div>
        </div>
      </div>
      <div class="dr-body" id="dr-body"></div>
      <div class="dr-foot">
        <button class="btn is-sm is-sage" id="btn-export-md" type="button">⬇ 导出 Markdown</button>
        <button class="btn is-sm" id="btn-export-json" type="button">⬇ 备份本页</button>
        <button class="btn is-sm" id="btn-import-json" type="button">⬆ 导入 JSON</button>
        <input type="file" id="import-file" accept=".json" style="display:none;" />
      </div>
    </aside>

    <!-- Global Site-Wide Cloud Sync Modal -->
    <div class="modal-backdrop" id="sync-backdrop">
      <div class="modal" role="dialog" aria-label="全站全局坚果云同步设置">
        <div class="modal-head">
          <div class="dr-title">☁️ 全站云同步与 iPad 扫码配对</div>
          <div style="display:inline-flex;gap:6px;">
            <button class="btn is-sm" id="sync-now-btn" type="button">🔄 立即同步</button>
            <button class="btn is-sm" id="sync-close-btn" type="button">✕</button>
          </div>
        </div>
        <div class="modal-body" id="sync-body"></div>
      </div>
    </div>

    <!-- QR Scan Incoming Import Confirmation Modal -->
    <div class="modal-backdrop" id="qr-import-backdrop">
      <div class="modal" style="max-width:420px;" role="dialog" aria-label="导入坚果云同步配置">
        <div class="modal-head">
          <div class="dr-title">📲 扫码一键配置坚果云同步</div>
          <button class="btn is-sm" id="qr-import-close" type="button">✕</button>
        </div>
        <div class="modal-body" id="qr-import-body"></div>
      </div>
    </div>

    <div class="toast" id="toast"></div>
  `;

  const $ = (id) => shadow.getElementById(id);
  const fabDock = $("fab-dock");
  const fabNotes = $("fab-notes");
  const fabBoard = $("fab-board");
  const fabBoardDot = $("fab-board-dot");
  const fabSync = $("fab-sync");
  const fabSyncDot = $("fab-sync-dot");
  const fabCount = $("fab-count");
  const selBar = $("sel-bar");
  const popEl = $("pop");
  const popQuote = $("pop-quote");
  const popNote = $("pop-note");
  const popColors = $("pop-colors");
  const notesDrawer = $("notes-drawer");
  const drBody = $("dr-body");
  const drCount = $("dr-count");
  const syncBackdrop = $("sync-backdrop");
  const syncBody = $("sync-body");
  const qrImportBackdrop = $("qr-import-backdrop");
  const qrImportBody = $("qr-import-body");
  const toastEl = $("toast");

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-show"), 2600);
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
    fabSyncDot.className = "fab-dot" + (state !== "local" && state !== "idle" ? ` is-${state}` : "");
    fabSync.title = `全站全局坚果云同步（${msg}）`;
  }

  function updateCounts() {
    if (IS_HOME) return;
    const n = store.items.filter((x) => !x.deleted).length;
    if (fabCount) fabCount.textContent = String(n);
    if (drCount) drCount.textContent = String(n);
    const hasBoard = Boolean(store.drawingSvg && store.drawingSvg.includes("<path"));
    if (fabBoardDot) fabBoardDot.style.display = hasBoard ? "inline-block" : "none";
  }

  // ---------- Strict Single-Active-Panel Manager (Zero Overlap!) ----------
  function setActivePanel(next) {
    const prev = activePanel;
    if (prev === next) next = null;

    // Close all existing panels first
    hideSelBar();
    closePopover();
    notesDrawer.classList.remove("is-open");
    syncBackdrop.classList.remove("is-open");
    if (boardHandler && prev === "board" && next !== "board") {
      boardHandler.close();
    }

    activePanel = next;
    if (fabNotes) fabNotes.classList.toggle("is-active", activePanel === "notes");
    if (fabBoard) fabBoard.classList.toggle("is-active", activePanel === "board");
    if (fabSync) fabSync.classList.toggle("is-active", activePanel === "sync");
    // Hide floating dock while a panel occupies the right/bottom edge so it never overlaps toolbar/footer
    fabDock.classList.toggle("is-hidden", activePanel === "notes" || activePanel === "board");

    if (activePanel === "notes") {
      renderNotesDrawer();
      notesDrawer.classList.add("is-open");
    } else if (activePanel === "sync") {
      qrVisible = false;
      renderGlobalSyncModal();
      syncBackdrop.classList.add("is-open");
    } else if (activePanel === "board") {
      if (boardHandler) {
        boardHandler.open();
      } else {
        showToast("正在加载开源 js-draw 手写引擎...");
        loadScriptOnce("dz-board-script", SCRIPT_BASE + "board.js?v=3")
          .then(() => {
            if (boardHandler && activePanel === "board") boardHandler.open();
          })
          .catch((err) => {
            showToast(err.message);
            setActivePanel(null);
          });
      }
    }
  }

  // ---------- Highlight CRUD & Popover ----------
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
    if (activePanel === "notes") renderNotesDrawer();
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
    if (activePanel === "notes") renderNotesDrawer();
    scheduleSync();
    return item;
  }

  function deleteAnnotation(id) {
    return updateAnnotation(id, { deleted: true });
  }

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
    let left = Math.max(12, Math.min(window.innerWidth - w - 12, anchorRect.left + anchorRect.width / 2 - w / 2));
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
    } else if (e.key === "Escape") closePopover();
  });
  $("pop-del").addEventListener("click", () => {
    if (!popId) return;
    deleteAnnotation(popId);
    closePopover();
    showToast("已删除批注");
  });

  // ---------- Selection Toolbar ----------
  let pendingAnchor = null;
  let pendingRect = null;
  function hideSelBar() {
    selBar.classList.remove("is-open");
    pendingAnchor = null;
    pendingRect = null;
  }

  function checkSelection() {
    if (IS_HOME || activePanel === "sync") {
      hideSelBar();
      return;
    }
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

  // ---------- Per-Post Notes Drawer Rendering ----------
  function scrollToHighlight(id) {
    const marks = document.querySelectorAll(`mark.dz-hl[data-hl-id="${id}"]`);
    if (!marks.length) {
      showToast("当前页未定位到原文");
      return;
    }
    marks[0].scrollIntoView({ behavior: "smooth", block: "center" });
    marks.forEach((m) => m.classList.add("dz-flash"));
    setTimeout(() => marks.forEach((m) => m.classList.remove("dz-flash")), 1200);
  }

  function renderNotesDrawer() {
    updateCounts();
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
            ${allActive.length === 0 ? "在文章正文中<strong>划选任意文字</strong>即可高亮或添加批注。<br/>点击右下角 <strong>✏️ 手写</strong> 可打开开源 <code>js-draw</code> 公式演算白板，点 <strong>☁️ 同步</strong> 配置全站坚果云多端同步。" : "没有匹配当前筛选条件的批注。"}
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
        <input type="text" id="dr-search" placeholder="搜索本页批注或高亮原文..." value="${escHtml(searchQuery)}" />
      </div>
      <div class="filter-pills">${pillsHtml}</div>
      ${cardsHtml}
    `;

    const searchEl = shadow.getElementById("dr-search");
    searchEl?.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderNotesDrawer();
      const el2 = shadow.getElementById("dr-search");
      if (el2) {
        el2.focus();
        el2.setSelectionRange(searchQuery.length, searchQuery.length);
      }
    });
  }

  drBody.addEventListener("click", (e) => {
    const fpill = e.target.closest("[data-fc]");
    if (fpill) {
      filterColor = fpill.dataset.fc;
      renderNotesDrawer();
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
      setActivePanel(null);
      scrollToHighlight(id);
      const mark = document.querySelector(`mark.dz-hl[data-hl-id="${id}"]`);
      const rect = mark ? mark.getBoundingClientRect() : { left: window.innerWidth / 2 - 150, top: 120, bottom: 150, width: 300 };
      openPopoverFor(id, rect);
    }
  });

  // ---------- Global Site-Wide Cloud Sync Modal + Offline QR Code ----------
  function renderGlobalSyncModal() {
    const isVault = cfg.authMode !== "direct";
    const stats = getGlobalStats();

    syncBody.innerHTML = `
      <div class="stat-strip">
        <div class="stat-pill"><strong>${stats.posts}</strong><span>本机已记文章</span></div>
        <div class="stat-pill"><strong>${stats.totalNotes}</strong><span>累计文字批注</span></div>
        <div class="stat-pill"><strong>${stats.totalBoards}</strong><span>js-draw 白板</span></div>
      </div>

      <div class="sync-box">
        <strong>🌐 全站全局设置（所有 34 篇文章共享）</strong> · 当前状态：<code>${escHtml(syncMessage)}</code><br/>
        配置保存在本机浏览器同源全局存储中（绝不进 GitHub 仓库）。电脑配好一次后，点下方<strong>「生成 iPad 扫码二维码」</strong>，iPad 相机一扫即可一键完成全站同步配对！
      </div>

      <div class="field">
        <label>坚果云鉴权模式</label>
        <div style="display:flex;gap:6px;">
          <button class="tab-btn ${isVault ? "is-active" : ""}" id="mode-vault" type="button">🛡️ 零密码托管（推荐）</button>
          <button class="tab-btn ${!isVault ? "is-active" : ""}" id="mode-direct" type="button">🔑 本地直传（兼容）</button>
        </div>
      </div>

      <div class="field">
        <label for="cfg-proxy">Cloudflare Worker 代理地址</label>
        <input type="url" id="cfg-proxy" placeholder="https://jgy-dav.yourname.workers.dev" value="${escHtml(cfg.proxyUrl)}" />
        <small>在 Cloudflare 部署仓库 <code>workers/jianguoyun-webdav-proxy.js</code> 后填入（末尾不加斜杠）。</small>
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
        <label for="cfg-token">访问口令 X-Proxy-Token${isVault ? "（必填，与 Worker Secret PROXY_TOKEN 一致）" : "（可选）"}</label>
        <input type="password" id="cfg-token" placeholder="Worker Secret PROXY_TOKEN" value="${escHtml(cfg.proxyToken)}" />
        <small>${isVault ? "坚果云账号密码托管在 Cloudflare 加密 Secrets 中，浏览器零密码保存。" : "防止外人借用你的代理。"}</small>
      </div>

      <div class="field">
        <label for="cfg-dir">坚果云沙箱目录</label>
        <input type="text" id="cfg-dir" value="${escHtml(cfg.syncDir)}" />
        <small>自动分目录同步：<code>json/</code>（合并源）、<code>md/</code>（Obsidian 笔记）、<code>svg/</code>（js-draw 矢量白板）。</small>
      </div>

      <label class="check-row">
        <input type="checkbox" id="cfg-md" ${cfg.exportMd ? "checked" : ""} />
        同步时自动生成 Obsidian 兼容 Markdown (<code>.md</code>)
      </label>
      <label class="check-row">
        <input type="checkbox" id="cfg-auto" ${cfg.autoSync ? "checked" : ""} />
        编辑后 3.5 秒自动静默双向同步
      </label>

      <div style="display:flex;flex-wrap:wrap;gap:7px;margin-top:12px;">
        <button class="btn is-primary" id="cfg-save-sync" type="button">💾 保存并测试同步</button>
        <button class="btn is-blue" id="cfg-show-qr" type="button">📱 生成 iPad 扫码二维码</button>
        <button class="btn is-sm" id="cfg-export-all" type="button">⬇ 导出全站备份</button>
        <button class="btn is-sm is-danger" id="cfg-clear" type="button">🧹 清除配置</button>
      </div>

      <div id="qr-container"></div>

      <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--ln);display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <span style="font-size:11.5px;color:var(--sl);">或者手动口令：</span>
        <button class="btn is-sm" id="cfg-copy-code" type="button">📋 复制口令</button>
        <button class="btn is-sm" id="cfg-paste-code" type="button">📥 粘贴口令</button>
      </div>
      <div id="cfg-feedback" style="margin-top:8px;font:500 11.8px/1.45 var(--mono);color:var(--sl);"></div>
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

    const fb = shadow.getElementById("cfg-feedback");
    const qrContainer = shadow.getElementById("qr-container");

    shadow.getElementById("mode-vault")?.addEventListener("click", () => {
      cfg = Object.assign(readForm(), { authMode: "vault", username: "", password: "" });
      saveCfg(cfg);
      renderGlobalSyncModal();
    });
    shadow.getElementById("mode-direct")?.addEventListener("click", () => {
      cfg = Object.assign(readForm(), { authMode: "direct" });
      saveCfg(cfg);
      renderGlobalSyncModal();
    });

    shadow.getElementById("cfg-save-sync")?.addEventListener("click", async () => {
      cfg = readForm();
      saveCfg(cfg);
      fb.style.color = "var(--gold)";
      fb.textContent = "已保存到本机全局配置，正在连接坚果云...";
      const res = await syncWithWebDAV({ forcePush: !IS_HOME && (store.items.length > 0 || Boolean(store.drawingSvg)) });
      if (res.ok) {
        fb.style.color = "var(--sage)";
        fb.textContent = IS_HOME
          ? `✓ ${res.msg}`
          : `✓ 同步成功！本页批注 ${res.count} 条${res.hasBoard ? " · 含手写白板" : ""}。`;
        showToast("坚果云双向同步成功 ✓");
      } else {
        fb.style.color = "var(--bad)";
        fb.textContent = res.error || res.msg || "请先填写完整配置";
      }
    });

    async function renderOfflineQR() {
      cfg = readForm();
      if (!isSyncConfigured(cfg)) {
        fb.style.color = "var(--bad)";
        fb.textContent = "请先填好 Worker 地址和访问口令，再生成 iPad 配对二维码。";
        return;
      }
      saveCfg(cfg);
      qrContainer.innerHTML = `<div class="qr-box">正在离线生成二维码...</div>`;
      try {
        await loadScriptOnce("dz-qrcode-script", SCRIPT_BASE + "assets/vendor/qrcode.js");
        const pairUrl = buildPairingUrl(cfg);
        const qr = window.qrcode(0, "M");
        qr.addData(pairUrl);
        qr.make();
        const svgTag = qr.createSvgTag(4, 2);
        qrVisible = true;
        qrContainer.innerHTML = `
          <div class="qr-box">
            <div style="font:700 13px/1.3 var(--sans);color:var(--blue);">📱 用 iPad / iPhone 相机直接扫码</div>
            <div class="qr-svg-wrap">${svgTag}</div>
            <div style="font-size:11.5px;color:var(--ink-soft);line-height:1.55;">
              ${
                cfg.authMode === "vault"
                  ? "🔒 <strong>纯本地离线生成 · 零密码模式</strong>：二维码仅含 Worker 地址与可吊销 Token（不含坚果云账号密码）；iPad 扫码打开后点「一键导入」并自动清除地址栏参数。"
                  : "⚠️ <strong>纯本地离线生成</strong>：直传模式二维码含应用密码，请仅用本人 iPad 面对面扫码；导入后自动清除地址栏参数。"
              }
            </div>
          </div>
        `;
      } catch (err) {
        qrContainer.innerHTML = `<div class="qr-box" style="color:var(--bad);">二维码模块加载失败：${escHtml(err.message)}</div>`;
      }
    }

    shadow.getElementById("cfg-show-qr")?.addEventListener("click", () => {
      if (qrVisible) {
        qrVisible = false;
        qrContainer.innerHTML = "";
      } else {
        renderOfflineQR();
      }
    });

    shadow.getElementById("cfg-export-all")?.addEventListener("click", () => {
      downloadFile(`dongzhex-blog-all-notes.json`, JSON.stringify(exportAllLocalData(), null, 2), "application/json; charset=utf-8");
      showToast("已导出全站完整备份 JSON");
    });

    shadow.getElementById("cfg-clear")?.addEventListener("click", () => {
      cfg = defaultCfg();
      try { localStorage.removeItem(CFG_KEY); } catch (_) {}
      ensuredDirs.clear();
      setSyncState("local", "已清除同步配置");
      renderGlobalSyncModal();
      showToast("已清除本机全局同步配置 ✓");
    });

    shadow.getElementById("cfg-copy-code")?.addEventListener("click", () => {
      cfg = readForm();
      if (!isSyncConfigured(cfg)) {
        showToast("请先填写配置");
        return;
      }
      saveCfg(cfg);
      const token = "DZSYNC1:" + utf8ToBase64Url(JSON.stringify(cfg));
      navigator.clipboard?.writeText(token).then(
        () => showToast("已复制同步配置口令"),
        () => prompt("请手动复制以下配置口令：", token)
      );
    });

    shadow.getElementById("cfg-paste-code")?.addEventListener("click", () => {
      const raw = prompt("请粘贴配置口令（DZSYNC1: 或完整扫码链接）：");
      if (!raw) return;
      try {
        cfg = parsePairingToken(raw);
        saveCfg(cfg);
        renderGlobalSyncModal();
        showToast("配置已导入 ✓ 正在同步...");
        syncWithWebDAV();
      } catch (err) {
        showToast("口令格式无效，请检查是否完整复制");
      }
    });
  }

  // ---------- Incoming iPad QR Scan Handler (#dz_sync=DZSYNC1:...) ----------
  function checkIncomingQrHash() {
    const hash = location.hash || "";
    const m = hash.match(/dz_sync=(DZSYNC1:[A-Za-z0-9\-_]+)/);
    if (!m) return;
    // Immediately scrub #dz_sync from Safari/Chrome address bar & history!
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch (_) {}

    let incoming;
    try {
      incoming = parsePairingToken(m[1]);
    } catch (_) {
      showToast("扫码链接中的配置参数无效");
      return;
    }

    const modeTxt = incoming.authMode === "vault" ? "🛡️ 零密码托管模式（不含坚果云密码）" : "🔑 直传模式";
    qrImportBody.innerHTML = `
      <div class="sync-box">
        检测到来自电脑端的坚果云同步配置（地址栏参数已自动擦除）：
      </div>
      <div style="font:500 12px/1.7 var(--mono);background:var(--card);border:1px solid var(--ln);border-radius:10px;padding:10px 12px;margin-bottom:14px;word-break:break-all;">
        <div><strong>模式</strong>：${modeTxt}</div>
        <div><strong>代理</strong>：${escHtml(incoming.proxyUrl)}</div>
        <div><strong>目录</strong>：${escHtml(normDir(incoming.syncDir))}</div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button class="btn" id="qr-cancel" type="button">取消</button>
        <button class="btn is-primary" id="qr-confirm" type="button">✅ 一键导入并立即同步</button>
      </div>
    `;
    qrImportBackdrop.classList.add("is-open");

    const closeImport = () => qrImportBackdrop.classList.remove("is-open");
    shadow.getElementById("qr-cancel")?.addEventListener("click", closeImport);
    shadow.getElementById("qr-confirm")?.addEventListener("click", async () => {
      cfg = incoming;
      saveCfg(cfg);
      closeImport();
      showToast("坚果云同步配置已导入 ✓ 正在同步...");
      await syncWithWebDAV();
    });
  }

  $("qr-import-close").addEventListener("click", () => qrImportBackdrop.classList.remove("is-open"));

  // ---------- Dock & Panel Events ----------
  fabNotes?.addEventListener("click", () => setActivePanel("notes"));
  fabBoard?.addEventListener("click", () => setActivePanel("board"));
  fabSync.addEventListener("click", () => setActivePanel("sync"));
  $("dr-close").addEventListener("click", () => setActivePanel(null));
  $("dr-open-sync").addEventListener("click", () => setActivePanel("sync"));
  $("sync-close-btn").addEventListener("click", () => setActivePanel(null));
  syncBackdrop.addEventListener("click", (e) => {
    if (e.target === syncBackdrop) setActivePanel(null);
  });
  $("sync-now-btn").addEventListener("click", async () => {
    if (!isSyncConfigured(cfg)) {
      showToast("请先填写坚果云同步配置");
      return;
    }
    const res = await syncWithWebDAV({ forcePush: !IS_HOME });
    showToast(res.ok ? "坚果云同步完成 ✓" : `同步失败：${res.error || res.msg || res.reason}`);
    renderGlobalSyncModal();
  });

  // Export / Import Per-Post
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
    showToast("已备份本页批注与白板 JSON");
  });
  $("btn-import-json").addEventListener("click", () => $("import-file").click());
  $("import-file").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const items = Array.isArray(parsed) ? parsed : parsed.items;
      if (Array.isArray(items)) store.items = mergeItems(store.items, items);
      if (!Array.isArray(parsed) && typeof parsed.drawingSvg === "string" && parsed.drawingSvg) {
        store.drawingSvg = parsed.drawingSvg;
        store.drawingUpdatedAt = Date.now();
      }
      saveStore(store);
      renderAllHighlights();
      renderNotesDrawer();
      remoteSyncListeners.forEach((fn) => {
        try { fn(store); } catch (_) {}
      });
      scheduleSync();
      showToast("已合并导入 ✓");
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
    if (IS_HOME || e.target === host || (e.target && e.target.closest && e.target.closest("#dz-board-root"))) return;
    scheduleSelCheck();
  });
  document.addEventListener("touchend", (e) => {
    if (IS_HOME || e.target === host || (e.target && e.target.closest && e.target.closest("#dz-board-root"))) return;
    setTimeout(checkSelection, 260);
  });
  document.addEventListener("selectionchange", () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) hideSelBar();
  });
  document.addEventListener("click", (e) => {
    if (IS_HOME || e.target === host) return;
    const mark = e.target && e.target.closest ? e.target.closest("mark.dz-hl") : null;
    if (mark) {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;
      e.stopPropagation();
      openPopoverFor(mark.getAttribute("data-hl-id"), mark.getBoundingClientRect());
      return;
    }
    if (popId) closePopover();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (qrImportBackdrop.classList.contains("is-open")) qrImportBackdrop.classList.remove("is-open");
      else if (popId) closePopover();
      else if (activePanel) setActivePanel(null);
    }
  });

  // Theme Sync (Standalone + Iframe postMessage)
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

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && syncTimer && isSyncConfigured(cfg)) {
      clearTimeout(syncTimer);
      syncTimer = null;
      syncWithWebDAV();
    } else if (!document.hidden && !IS_HOME && isSyncConfigured(cfg) && cfg.autoSync) {
      // Returning to an already-open Mac/iPad tab -> pull latest remote changes (15s throttle)
      if (Date.now() - lastSyncAt > 15000) {
        syncWithWebDAV();
      }
    }
  });

  // Propagate global sync config changes across open tabs & homepage <-> iframe
  window.addEventListener("storage", (e) => {
    if (e.key === CFG_KEY) {
      cfg = loadCfg();
      ensuredDirs.clear();
      setSyncState(isSyncConfigured(cfg) ? "idle" : "local", isSyncConfigured(cfg) ? "已同步配置" : "仅本地保存");
      if (activePanel === "sync") renderGlobalSyncModal();
    }
  });

  // ---------- Boot ----------
  function boot() {
    injectDocHighlightCSS();
    syncThemeAttr();
    document.body.appendChild(host);
    updateCounts();
    setSyncState(syncStatus, syncMessage);

    if (!IS_HOME) {
      renderAllHighlights();
      window.addEventListener("load", () => setTimeout(renderAllHighlights, 450));
      if (isSyncConfigured(cfg) && cfg.autoSync) {
        setTimeout(() => syncWithWebDAV(), 800);
      }
    } else {
      // Hide homepage outer sync dock whenever an article iframe is open (zero corner overlap!)
      const syncHomeDockVis = () => {
        const iv = document.getElementById("blog-iframe-view");
        const iframeOpen = Boolean(iv && !iv.hidden);
        fabDock.style.display = iframeOpen ? "none" : "";
      };
      syncHomeDockVis();
      const ivEl = document.getElementById("blog-iframe-view");
      if (ivEl) {
        const ivMo = new MutationObserver(syncHomeDockVis);
        ivMo.observe(ivEl, { attributes: true, attributeFilter: ["hidden", "style", "class"] });
      }
    }

    // Bridge for open-source js-draw companion (board.js)
    window.__DZ_ANN_BRIDGE__ = {
      slug: SLUG,
      scriptBase: SCRIPT_BASE,
      isHome: IS_HOME,
      getPageTitle,
      getStore: () => store,
      saveDrawingSvg: (svgString) => {
        store.drawingSvg = String(svgString || "");
        store.drawingUpdatedAt = Date.now();
        saveStore(store);
        updateCounts();
        scheduleSync();
      },
      syncNow: (opts) => syncWithWebDAV(opts),
      pullIfStale: () => {
        if (!IS_HOME && isSyncConfigured(cfg) && cfg.autoSync && Date.now() - lastSyncAt > 10000) {
          return syncWithWebDAV();
        }
        return Promise.resolve({ ok: true, skipped: true });
      },
      showToast,
      isDark: () => host.getAttribute("data-dark") === "1" || isDark(),
      onThemeChange: (fn) => themeListeners.push(fn),
      onRemoteSync: (fn) => remoteSyncListeners.push(fn),
      registerBoard: (handler) => {
        boardHandler = handler;
      },
      closeBoard: () => {
        if (activePanel === "board") setActivePanel(null);
      },
      openPanel: setActivePanel,
    };

    window.__DZ_ANNOTATOR__ = {
      slug: SLUG,
      isHome: IS_HOME,
      getActivePanel: () => activePanel,
      openPanel: setActivePanel,
      getItems: () => (store.items || []).slice(),
      getDrawingSvg: () => store.drawingSvg || "",
      buildPairingUrl: () => buildPairingUrl(cfg),
      syncNow: (opts) => syncWithWebDAV(opts),
      pullIfStale: () => {
        if (!IS_HOME && isSyncConfigured(cfg) && cfg.autoSync && Date.now() - lastSyncAt > 10000) {
          return syncWithWebDAV();
        }
        return Promise.resolve({ ok: true, skipped: true });
      },
      exportMarkdown: () => buildMarkdown(store),
    };

    // Check if opened via iPad QR scan (#dz_sync=DZSYNC1:...) — both fresh load & hashchange
    checkIncomingQrHash();
    window.addEventListener("hashchange", checkIncomingQrHash);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
