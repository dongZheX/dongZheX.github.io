/**
 * Zhe Dong Blog Open-Source Handwriting & Formula Board (board.js)
 * Powered by vendored MIT `js-draw@1.33.0` (the vector handwriting engine behind Joplin).
 *
 * Features:
 *   - True battle-tested open-source `js-draw` Editor (Apple Pencil pressure, stylus-only palm rejection,
 *     partial/full eraser, stroke stabilization, lasso selection, infinite zoom, Chinese localization).
 *   - Side-by-Side Split View (default on Mac / iPad Landscape) + Full-Screen mode — zero occlusion!
 *   - Auto-saves lossless vector SVG into annotator.js unified store -> synced across Mac/iPad via Jianguoyun!
 *   - 1-click Paper style (Grid / Warm Paper), Export SVG, Export 2x PNG, and Clear.
 */
(function () {
  "use strict";
  if (window.__DZ_BOARD_INIT__) return;
  window.__DZ_BOARD_INIT__ = true;

  const PREF_KEY = "dz_board_prefs_v1";

  function loadPrefs() {
    try {
      return Object.assign({ layout: "split", paper: "grid" }, JSON.parse(localStorage.getItem(PREF_KEY) || "{}"));
    } catch (_) {
      return { layout: "split", paper: "grid" };
    }
  }

  function savePrefs(p) {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(p));
    } catch (_) {}
  }

  function loadAssetCss(id, href) {
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }

  function loadAssetScript(id, src) {
    return new Promise((resolve, reject) => {
      if (window.jsdraw) return resolve(window.jsdraw);
      const existing = document.getElementById(id);
      if (existing) {
        existing.addEventListener("load", () => resolve(window.jsdraw), { once: true });
        existing.addEventListener("error", () => reject(new Error("js-draw 加载失败")), { once: true });
        return;
      }
      const s = document.createElement("script");
      s.id = id;
      s.src = src;
      s.async = true;
      s.addEventListener("load", () => resolve(window.jsdraw), { once: true });
      s.addEventListener("error", () => reject(new Error("js-draw 加载失败")), { once: true });
      document.head.appendChild(s);
    });
  }

  function initBoard(bridge) {
    if (bridge.isHome) return;
    const prefs = loadPrefs();
    let isOpen = false;
    let editor = null;
    let loading = false;
    let saveTimer = null;
    let lastLoadedSvg = "";

    // Inject scoped styles (normal DOM so js-draw & Coloris picker work 100% natively!)
    if (!document.getElementById("dz-board-style")) {
      const st = document.createElement("style");
      st.id = "dz-board-style";
      st.textContent = `
        #dz-board-root {
          --b-bg: #fbf8f3;
          --b-card: #ffffff;
          --b-pn: #f2ece2;
          --b-ink: #231f1b;
          --b-sl: #7c7368;
          --b-ln: rgba(35,31,27,0.14);
          --b-accent: #c45d3e;
          --b-accent-soft: rgba(196,93,62,0.12);
          --b-shadow: -8px 0 32px rgba(24,20,16,0.16);
          position: fixed;
          top: 0;
          right: 0;
          bottom: 0;
          height: 100vh;
          height: 100dvh;
          width: min(48vw, 760px);
          z-index: 2147483006;
          display: none;
          flex-direction: column;
          background: var(--b-bg);
          border-left: 1px solid var(--b-ln);
          box-shadow: var(--b-shadow);
          font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
          color: var(--b-ink);
          -webkit-user-select: none;
          user-select: none;
          -webkit-touch-callout: none;
        }
        #dz-board-root[data-dark="1"] {
          --b-bg: #181614;
          --b-card: #211e1b;
          --b-pn: #2a2622;
          --b-ink: #ece5da;
          --b-sl: #9a9084;
          --b-ln: rgba(236,229,218,0.15);
          --b-accent: #e07656;
          --b-accent-soft: rgba(224,118,86,0.18);
          --b-shadow: -10px 0 38px rgba(0,0,0,0.48);
        }
        #dz-board-root.is-open { display: flex; }
        #dz-board-root.is-full {
          left: 0;
          width: 100vw;
          border-left: none;
        }
        @media (max-width: 960px) {
          #dz-board-root {
            left: 0;
            width: 100vw;
            border-left: none;
          }
        }
        @media (min-width: 961px) {
          html.dz-board-split body {
            padding-right: min(48vw, 760px) !important;
            transition: padding-right 0.2s ease;
          }
        }
        .dzb-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: calc(8px + env(safe-area-inset-top, 0px)) 12px 8px;
          background: var(--b-card);
          border-bottom: 1px solid var(--b-ln);
          flex-wrap: wrap;
        }
        .dzb-title {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          font: 700 13.5px/1.2 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
        }
        .dzb-badge {
          font: 600 10.5px/1.2 ui-monospace, Menlo, monospace;
          padding: 2px 6px;
          border-radius: 999px;
          background: var(--b-accent-soft);
          color: var(--b-accent);
        }
        .dzb-ops {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          flex-wrap: wrap;
        }
        .dzb-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          height: 30px;
          padding: 0 9px;
          border-radius: 8px;
          border: 1px solid var(--b-ln);
          background: var(--b-bg);
          color: var(--b-ink);
          font: 600 12px/1 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
          cursor: pointer;
        }
        .dzb-btn:hover { border-color: var(--b-accent); color: var(--b-accent); }
        .dzb-btn.is-active { background: var(--b-accent-soft); border-color: var(--b-accent); color: var(--b-accent); }
        .dzb-btn.is-danger { color: #b83b3b; }
        .dzb-stage {
          position: relative;
          flex: 1;
          min-height: 0;
          display: flex;
          flex-direction: column;
          padding-bottom: env(safe-area-inset-bottom, 0px);
        }
        .dzb-stage .imageEditorContainer {
          width: 100% !important;
          height: 100% !important;
          flex: 1;
          --background-color-1: #fffdf8;
          --foreground-color-1: #231f1b;
          --background-color-2: #f5efe6;
          --foreground-color-2: #3b352f;
          --background-color-3: #eae2d6;
          --foreground-color-3: #231f1b;
          --selection-background-color: rgba(196,93,62,0.18);
          --selection-foreground-color: #c45d3e;
          --primary-action-foreground-color: #c45d3e;
        }
        #dz-board-root[data-dark="1"] .dzb-stage .imageEditorContainer {
          --background-color-1: #1e1c19;
          --foreground-color-1: #ece5da;
          --background-color-2: #282420;
          --foreground-color-2: #e2dacd;
          --background-color-3: #332e29;
          --foreground-color-3: #f0e9de;
          --selection-background-color: rgba(224,118,86,0.26);
          --selection-foreground-color: #f3a186;
          --primary-action-foreground-color: #e07656;
        }
        .dzb-loading {
          margin: auto;
          font-size: 13px;
          color: var(--b-sl);
        }
      `;
      document.head.appendChild(st);
    }

    const root = document.createElement("aside");
    root.id = "dz-board-root";
    root.setAttribute("aria-label", "开源 js-draw 手写白板");
    root.innerHTML = `
      <div class="dzb-head">
        <div class="dzb-title">
          <span>✏️ 手写白板</span>
          <span class="dzb-badge">js-draw</span>
          <span id="dzb-save-state" style="font:500 11px/1 ui-monospace,monospace;color:var(--b-sl);">就绪</span>
        </div>
        <div class="dzb-ops">
          <button class="dzb-btn" id="dzb-fit" type="button" title="跨端一键居中适配全部笔迹">⌖ 适配</button>
          <button class="dzb-btn" id="dzb-layout" type="button" title="切换分屏对照 / 全屏书写">◧ 分屏</button>
          <button class="dzb-btn" id="dzb-paper" type="button" title="切换暖白方格纸 / 暖白纯纸 / 深色方格纸">▦ 方格</button>
          <button class="dzb-btn" id="dzb-svg" type="button" title="导出矢量 SVG">SVG</button>
          <button class="dzb-btn" id="dzb-png" type="button" title="导出 2× 高清 PNG">PNG</button>
          <button class="dzb-btn is-danger" id="dzb-clear" type="button" title="清空当前文章白板">清空</button>
          <button class="dzb-btn" id="dzb-close" type="button" title="关闭白板 (Esc)">✕</button>
        </div>
      </div>
      <div class="dzb-stage" id="dzb-stage">
        <div class="dzb-loading">正在初始化开源 js-draw 矢量手写引擎...</div>
      </div>
    `;
    document.body.appendChild(root);

    const stage = root.querySelector("#dzb-stage");
    const saveStateEl = root.querySelector("#dzb-save-state");
    const layoutBtn = root.querySelector("#dzb-layout");
    const paperBtn = root.querySelector("#dzb-paper");

    function applyTheme() {
      // Only update chrome UI theme; NEVER force-invert paper background over existing dark/light strokes!
      const dark = bridge.isDark();
      root.setAttribute("data-dark", dark ? "1" : "0");
    }

    function applyLayout() {
      const isFull = prefs.layout === "full";
      root.classList.toggle("is-full", isFull);
      document.documentElement.classList.toggle("dz-board-split", isOpen && !isFull);
      layoutBtn.textContent = isFull ? "◧ 分屏" : "⛶ 全屏";
      layoutBtn.classList.toggle("is-active", isFull);
    }

    function updatePaperButtonLabel() {
      const map = { grid: "▦ 暖白格", solid: "▢ 暖白纸", "dark-grid": "▦ 深色格" };
      paperBtn.textContent = map[prefs.paper] || "▦ 暖白格";
      paperBtn.classList.toggle("is-active", prefs.paper !== "solid");
    }

    function applyPaperStyle() {
      updatePaperButtonLabel();
      if (!editor || !window.jsdraw) return;
      const jd = window.jsdraw;
      const isDarkPaper = prefs.paper === "dark-grid";
      const bg = isDarkPaper ? jd.Color4.fromHex("#1e1c19") : jd.Color4.fromHex("#fffdf8");
      const gridColor = isDarkPaper ? jd.Color4.fromHex("#38322c") : jd.Color4.fromHex("#e7dfd3");
      const bgType =
        prefs.paper === "solid"
          ? jd.BackgroundComponentBackgroundType.SolidColor
          : jd.BackgroundComponentBackgroundType.Grid;
      try {
        editor.dispatchNoAnnounce(
          editor.setBackgroundStyle({
            color: bg,
            type: bgType,
            secondaryColor: gridColor,
            autoresize: true,
          }),
          false
        );
      } catch (_) {}
    }

    function fitBoardToContent() {
      if (!editor || !editor.viewport || !editor.image) return;
      try {
        const rect = editor.image.getImportExportRect();
        if (rect && rect.w > 0 && rect.h > 0) {
          editor.dispatchNoAnnounce(editor.viewport.zoomTo(rect, true, true), false);
        }
      } catch (_) {}
    }

    function persistCurrentDrawing(immediate) {
      if (!editor) return;
      const doSave = () => {
        saveTimer = null;
        try {
          const svg = editor.toSVG().outerHTML;
          lastLoadedSvg = svg;
          bridge.saveDrawingSvg(svg);
          saveStateEl.textContent = "已保存 ✓";
        } catch (err) {
          saveStateEl.textContent = "保存失败";
        }
      };
      saveStateEl.textContent = "保存中...";
      clearTimeout(saveTimer);
      if (immediate) doSave();
      else saveTimer = setTimeout(doSave, 650);
    }

    async function ensureEditorMounted() {
      if (editor) return editor;
      if (loading) return null;
      loading = true;
      try {
        loadAssetCss("dz-jsdraw-css", bridge.scriptBase + "assets/vendor/js-draw.css");
        const jd = await loadAssetScript("dz-jsdraw-js", bridge.scriptBase + "assets/vendor/js-draw.bundle.js");
        stage.innerHTML = "";
        const loc = typeof jd.getLocalizationTable === "function" ? jd.getLocalizationTable(["zh", "en"]) : undefined;
        editor = new jd.Editor(stage, {
          localization: loc,
          wheelEventsEnabled: "only-if-focused",
        });
        editor.addToolbar();
        updatePaperButtonLabel();

        // Load saved SVG from localStorage / synced Jianguoyun store (preserve original paper bg!)
        const savedSvg = bridge.getStore().drawingSvg || "";
        if (savedSvg) {
          lastLoadedSvg = savedSvg;
          await editor.loadFromSVG(savedSvg, true);
          fitBoardToContent();
        } else {
          applyPaperStyle();
        }

        // Auto-save whenever a stroke/command completes or undoes
        if (editor.notifier && jd.EditorEventType) {
          editor.notifier.on(jd.EditorEventType.CommandDone, () => persistCurrentDrawing(false));
          editor.notifier.on(jd.EditorEventType.CommandUndone, () => persistCurrentDrawing(false));
        }

        saveStateEl.textContent = savedSvg ? "已载入云端笔迹" : "就绪";
        return editor;
      } catch (err) {
        stage.innerHTML = `<div class="dzb-loading" style="color:#b83b3b;">开源 js-draw 加载失败：${err.message}</div>`;
        return null;
      } finally {
        loading = false;
      }
    }

    function downloadBlob(name, blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
    }

    // Header Actions
    root.querySelector("#dzb-fit").addEventListener("click", () => {
      fitBoardToContent();
      bridge.showToast("已居中适配全部笔迹");
    });

    layoutBtn.addEventListener("click", () => {
      prefs.layout = prefs.layout === "full" ? "split" : "full";
      savePrefs(prefs);
      applyLayout();
      setTimeout(fitBoardToContent, 240);
    });

    paperBtn.addEventListener("click", () => {
      const order = ["grid", "solid", "dark-grid"];
      prefs.paper = order[(order.indexOf(prefs.paper) + 1) % order.length];
      savePrefs(prefs);
      applyPaperStyle();
      persistCurrentDrawing(false);
    });

    root.querySelector("#dzb-svg").addEventListener("click", () => {
      if (!editor) return;
      const svg = editor.toSVG().outerHTML;
      downloadBlob(`${bridge.slug}-jsdraw.svg`, new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
      bridge.showToast("已导出矢量 SVG");
    });

    root.querySelector("#dzb-png").addEventListener("click", () => {
      if (!editor) return;
      const svgEl = editor.toSVG();
      const w = parseFloat(svgEl.getAttribute("width")) || 900;
      const h = parseFloat(svgEl.getAttribute("height")) || 600;
      const scale = 2;
      const blob = new Blob([svgEl.outerHTML], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = Math.round(w * scale);
        c.height = Math.round(h * scale);
        const ctx = c.getContext("2d");
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob((png) => {
          if (png) downloadBlob(`${bridge.slug}-jsdraw.png`, png);
          bridge.showToast("已导出 2× 高清 PNG");
        }, "image/png");
      };
      img.src = url;
    });

    root.querySelector("#dzb-clear").addEventListener("click", async () => {
      if (!editor) return;
      if (!confirm("确定清空当前文章的手写白板吗？（可通过白板撤销或备份恢复）")) return;
      await editor.loadFromSVG('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"></svg>', true);
      applyPaperStyle();
      lastLoadedSvg = "";
      bridge.saveDrawingSvg("");
      saveStateEl.textContent = "已清空 ✓";
      bridge.showToast("已清空当前白板并同步");
    });

    root.querySelector("#dzb-close").addEventListener("click", () => {
      if (saveTimer) persistCurrentDrawing(true);
      bridge.closeBoard();
    });

    async function open() {
      isOpen = true;
      root.classList.add("is-open");
      applyTheme();
      applyLayout();
      await ensureEditorMounted();
      // Pull any newer remote iPad/Mac strokes when opening the board
      if (bridge.pullIfStale) bridge.pullIfStale();
    }

    function close() {
      if (saveTimer) persistCurrentDrawing(true);
      isOpen = false;
      root.classList.remove("is-open");
      document.documentElement.classList.remove("dz-board-split");
    }

    // Reload board if a newer SVG (or cleared state) arrived from Jianguoyun sync!
    bridge.onRemoteSync(async (st) => {
      if (!editor) return;
      const incoming = st.drawingSvg || "";
      if (incoming === lastLoadedSvg) return;
      lastLoadedSvg = incoming;
      try {
        if (incoming) {
          await editor.loadFromSVG(incoming, true);
          fitBoardToContent();
          saveStateEl.textContent = "已同步云端最新笔迹 ✓";
        } else {
          await editor.loadFromSVG('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"></svg>', true);
          applyPaperStyle();
          saveStateEl.textContent = "远端已清空 ✓";
        }
      } catch (_) {}
    });

    bridge.onThemeChange(applyTheme);
    bridge.registerBoard({ open, close });

    window.__DZ_BOARD__ = {
      isOpen: () => isOpen,
      getEditor: () => editor,
      forceSave: () => persistCurrentDrawing(true),
      toggleLayout: () => layoutBtn.click(),
      togglePaper: () => paperBtn.click(),
    };
  }

  function waitBridge(tries) {
    if (window.__DZ_ANN_BRIDGE__) initBoard(window.__DZ_ANN_BRIDGE__);
    else if (tries > 0) setTimeout(() => waitBridge(tries - 1), 40);
  }
  waitBridge(100);
})();
