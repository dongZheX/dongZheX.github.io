/**
 * Zhe Dong (dongZheX.github.io) — Researcher's Tactile Desk Engine (Enriched)
 * - Real grab/lift/tilt/throw-inertia physics + double-click straighten + desk zoom
 * - 3D-flippable Identity Card & Midori Research Index Card
 * - Drag-and-drop physical cartridges into DZ-01 Monitor with 7 interactive mini-apps
 * - Playable ricochet tank, clickable Computer-Use screen, live DNA/Pulse/Zotero/Orrery
 * - Fountain-pen doodle sticky note + interactive sip/refill espresso cup + rotating brass ruler
 */

(function () {
  const DATA = window.DESK_DATA;
  const isMobile = () => window.innerWidth <= 900;
  const urlParams = new URLSearchParams(window.location.search);
  const urlLang = urlParams.get("lang");
  const urlScene = urlParams.get("scene");
  const SCENES = ["gargantua", "kunpeng", "galaxy", "star", "jupiter", "tornado", "mecha", "orbit", "gta6", "board"]; // the first is where a new visitor starts
  const savedScene = localStorage.getItem("dz_desk_scene_v2");
  const state = {
    lang: urlLang === "en" || urlLang === "zh" ? urlLang : localStorage.getItem("dz_desk_lang_v2") || "en",
    light: localStorage.getItem("dz_desk_light") || "day",
    weather: localStorage.getItem("dz_desk_weather") || "sunny",
    scene: [urlScene, savedScene].find((s) => SCENES.includes(s)) || SCENES[0],
    wind: 0.4,
    sfx: false,
    paperIdx: 0,
    loadedCartId: "computer-use",
    coffeeSips: 0, // 0=full, 1,2=drinking, 3=empty
    rulerAngleIdx: 0,
    zTop: 20,
    panX: 0,
    panY: 0,
    zoom: 1,
    liveStars: {},
  };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const t = (v) => (!v ? "" : typeof v === "string" ? v : v[state.lang] ?? v.en ?? v.zh ?? "");

  /* ------------------------------------------------------------------------
     Frame Pacing
     Motion is written in 60 Hz steps. `every60` holds that pace on 120 Hz screens and
     reports how many steps a late frame has to make up; other loops scale by elapsed time.
     ------------------------------------------------------------------------ */
  const STEP = 1000 / 60;
  const calmMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* True while the page is hidden or a full-screen reader covers the desk. */
  const deskCovered = () =>
    document.hidden ||
    document.body.classList.contains("blog-open") ||
    document.body.classList.contains("inspect-open");

  /* The visitor asked for the scenery alone: the desk rests, the weather goes on. */
  const isBare = () => document.body.classList.contains("bare");
  const deskAway = () => isBare() || deskCovered();

  function every60(fn) {
    let last = 0;
    let acc = 0;
    function tick(now) {
      requestAnimationFrame(tick);
      acc = Math.min(acc + now - (last || now), STEP * 4);
      last = now;
      if (acc < STEP - 2) return;
      const steps = Math.max(1, Math.floor((acc + 2) / STEP));
      acc -= steps * STEP;
      fn(now, Math.min(steps, 3));
    }
    requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     Synthesized Tactile Audio
     ------------------------------------------------------------------------ */
  let audioCtx = null;
  function getAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
  }

  function playClick(pitch = 680) {
    if (!state.sfx) return;
    try {
      const ctx = getAudio();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.34, now + 0.028);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.036);
    } catch {}
  }

  function playPaperRustle() {
    if (!state.sfx) return;
    try {
      const ctx = getAudio();
      const len = Math.floor(ctx.sampleRate * 0.045);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.13;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1850;
      src.connect(filter);
      filter.connect(ctx.destination);
      src.start();
    } catch {}
  }

  let rainNode = null;
  let rainGain = null;

  function syncAmbientAudio() {
    const wantRain = state.sfx && state.weather === "rain";
    if (wantRain) {
      try {
        const ctx = getAudio();
        if (!rainNode) {
          const len = ctx.sampleRate * 2;
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const ch = buf.getChannelData(0);
          let b0 = 0, b1 = 0, b2 = 0;
          for (let i = 0; i < len; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.997 * b0 + white * 0.029;
            b1 = 0.985 * b1 + white * 0.032;
            b2 = 0.95 * b2 + white * 0.048;
            ch[i] = (b0 + b1 + b2 + white * 0.018) * 0.28;
          }
          rainNode = ctx.createBufferSource();
          rainNode.buffer = buf;
          rainNode.loop = true;
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = 1150;
          rainGain = ctx.createGain();
          rainGain.gain.value = 0.0001;
          rainNode.connect(lp);
          lp.connect(rainGain);
          rainGain.connect(ctx.destination);
          rainNode.start();
        }
        rainGain.gain.setTargetAtTime(0.055, ctx.currentTime, 0.25);
      } catch {}
    } else if (rainGain && audioCtx) {
      try {
        rainGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.2);
      } catch {}
    }
  }

  function playWindChime() {
    if (!state.sfx || state.weather !== "breeze") return;
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    try {
      const ctx = getAudio();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.025, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    } catch {}
  }

  /* ------------------------------------------------------------------------
     Toast & Copy
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 1900);
  }

  async function copyText(text, msg) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    playClick(920);
    showToast(msg);
  }

  /* ------------------------------------------------------------------------
     Physical Desk Item Registry
     ------------------------------------------------------------------------ */
  const items = new Map();

  // Card sizes are observed rather than measured, so animation loops never force a layout.
  const sizeOwner = new WeakMap();
  const sizeWatcher = new ResizeObserver((entries) => {
    entries.forEach(({ target }) => {
      const item = sizeOwner.get(target);
      if (!item) return;
      item.w = target.offsetWidth;
      item.h = target.offsetHeight;
    });
  });

  function registerItem(id, el, init) {
    const item = {
      id,
      el,
      x: init.x,
      y: init.y,
      rot: init.rot || 0,
      vx: 0,
      vy: 0,
      w: 0,
      h: 0,
      scale: 1,
      tilt: 0,
      hand: 0, // smoothed horizontal hand speed while dragging
      dragging: false,
      z: init.z || ++state.zTop,
      isCartridge: !!init.isCartridge,
    };
    items.set(id, item);
    sizeOwner.set(el, item);
    sizeWatcher.observe(el);
    applyTransform(item);
  }

  function applyTransform(item) {
    if (item.shownZ !== item.z) item.el.style.zIndex = item.shownZ = item.z;
    item.el.style.transform = `translate3d(${item.x.toFixed(2)}px, ${item.y.toFixed(2)}px, 0) rotate(${(
      item.rot + item.tilt
    ).toFixed(3)}deg) scale(${item.scale.toFixed(4)})`;
  }

  /* Stop any motion in progress, ready for the item to be placed somewhere. */
  function rest(item) {
    item.vx = item.vy = item.tilt = item.hand = 0;
    item.scale = 1;
  }

  function bringToFront(item) {
    item.z = ++state.zTop;
    item.el.style.zIndex = item.shownZ = item.z;
  }

  /* ------------------------------------------------------------------------
     Curated Zero-Overlap Knolling Layout (4-Column Desk with Blog Vitrine)
     ------------------------------------------------------------------------ */
  const DESK_W = 1556;
  const DESK_H = 776;
  const PAN_X = [-720, 560];
  const PAN_Y = [-340, 340];

  function computeFitViewport() {
    if (isMobile()) return { zoom: 1, panX: 0, panY: 0 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const ox = Math.max(24, Math.round((vw - DESK_W) / 2));
    const oy = Math.max(38, Math.round((vh - DESK_H) / 2));

    const availW = Math.max(320, vw - 64);
    const availH = Math.max(320, vh - 114);
    const fitZoom = Math.min(1, availW / DESK_W, availH / (DESK_H + 14));
    const zoom = Math.max(0.68, Math.round(fitZoom * 1000) / 1000);

    const contentCx = ox + DESK_W / 2;
    const contentCy = oy + 16 + DESK_H / 2;
    const panX = Math.round((vw / 2 - contentCx) * zoom);
    const panY = Math.round((vh / 2 - 4 - contentCy) * zoom);
    return { zoom, panX, panY };
  }

  function computeTidyPositions() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const ox = Math.max(24, Math.round((vw - DESK_W) / 2));
    const oy = Math.max(38, Math.round((vh - DESK_H) / 2));

    // Position the compact 2x2 Arcade Tray (Col 2 bottom) & Open Source zone label (Col 3 bottom)
    const trayX = ox + 378;
    const trayY = oy + 566;
    const trayEl = $("#arcade-tray");
    if (trayEl) trayEl.style.transform = `translate3d(${trayX}px, ${trayY}px, 0)`;

    const ossLabelEl = $("#oss-zone-label");
    if (ossLabelEl) ossLabelEl.style.transform = `translate3d(${ox + 808}px, ${oy + 528}px, 0)`;

    const pos = {
      identity: { x: ox, y: oy + 16, rot: -0.7 },
      journey: { x: ox, y: oy + 282, rot: 0.6 },
      cup: { x: ox + 8, y: oy + 584, rot: 0 },
      doodle: { x: ox + 134, y: oy + 576, rot: 1.6 },
      ruler: { x: ox + 28, y: oy + 736, rot: -0.4 },
      papers: { x: ox + 378, y: oy + 16, rot: 0.5 },
      interests: { x: ox + 378, y: oy + 298, rot: -0.8 },
      monitor: { x: ox + 808, y: oy + 16, rot: 0.3 },
      blog: { x: ox + 1220, y: oy + 16, rot: -0.35 },
      eval: { x: ox + 1220, y: oy + 590, rot: 0.45 },
    };

    // Place 4 Game Cartridges in 2x2 inside the recessed Arcade Tray, and 6 OSS Cartridges in 2x3 under Monitor!
    // Every physical cartridge keeps a permanent fixed home slot (CU-00 is built into the Monitor ROM).
    const cartOriginX = ox + 810;
    const cartOriginY = oy + 548;
    let ossIdx = 0;
    let gameIdx = 0;
    DATA.cartridges.forEach((c) => {
      if (c.id === "computer-use") return;
      if (c.group === "game") {
        const gCol = gameIdx % 2;
        const gRow = Math.floor(gameIdx / 2);
        pos[`cart-${c.id}`] = {
          x: trayX + 14 + gCol * 196,
          y: trayY + 34 + gRow * 81,
          rot: gCol === 0 ? -0.35 : 0.35,
        };
        gameIdx++;
      } else {
        const col = ossIdx % 2;
        const row = Math.floor(ossIdx / 2);
        pos[`cart-${c.id}`] = {
          x: cartOriginX + col * 202,
          y: cartOriginY + row * 80,
          rot: (col === 0 ? -0.5 : 0.5) + (row - 1) * 0.2,
        };
        ossIdx++;
      }
    });

    return pos;
  }

  /* The desk view eases toward state.panX / panY / zoom. The 3D backdrop reads the same
     position for parallax. */
  const view = { x: 0, y: 0, zoom: 1, vx: 0, vy: 0, held: false, soft: false };
  window.deskView = view;

  function drawView() {
    $("#desk-surface").style.transform = `translate3d(${view.x.toFixed(2)}px, ${view.y.toFixed(2)}px, 0) scale(${view.zoom.toFixed(4)})`;
    const label = `A2 · ${Math.round(view.zoom * 100)}%`;
    if (view.label !== label) $("#zoom-mark").textContent = view.label = label;
  }

  function stepView(k) {
    if (!view.held && (view.vx || view.vy)) {
      state.panX = clamp(state.panX + view.vx * k, ...PAN_X);
      state.panY = clamp(state.panY + view.vy * k, ...PAN_Y);
      const drag = Math.pow(0.9, k);
      view.vx = Math.abs(view.vx) < 0.05 ? 0 : view.vx * drag;
      view.vy = Math.abs(view.vy) < 0.05 ? 0 : view.vy * drag;
    }
    const follow = view.held ? 1 : 1 - Math.pow(view.soft ? 0.87 : 0.76, k);
    view.x += (state.panX - view.x) * follow;
    view.y += (state.panY - view.y) * follow;
    view.zoom += (state.zoom - view.zoom) * follow;
    const done =
      !view.held && !view.vx && !view.vy &&
      Math.abs(state.panX - view.x) + Math.abs(state.panY - view.y) < 0.1 &&
      Math.abs(state.zoom - view.zoom) < 0.0004;
    if (done) {
      // Land on whole pixels so text is sharp at rest.
      view.x = Math.round(state.panX);
      view.y = Math.round(state.panY);
      view.zoom = state.zoom;
      view.soft = false;
    }
    drawView();
    return !done;
  }

  /* One loop moves everything on the desk, and it sleeps when nothing is moving. */
  let deskAwake = false;
  let deskLast = 0;
  let viewMoving = false;

  function wakeDesk(moveView = false) {
    if (moveView && !viewMoving) {
      viewMoving = true;
      $("#desk-surface").classList.add("moving");
    }
    if (deskAwake) return;
    deskAwake = true;
    deskLast = 0;
    requestAnimationFrame(deskFrame);
  }

  function deskFrame(now) {
    const k = deskLast ? Math.min((now - deskLast) / STEP, 4) : 1;
    deskLast = now;
    if (viewMoving && !stepView(k)) {
      viewMoving = false;
      $("#desk-surface").classList.remove("moving"); // re-rasterise at the final zoom
    }
    let busy = viewMoving;
    items.forEach((item) => {
      if (stepItem(item, k)) busy = true;
    });
    if (busy) requestAnimationFrame(deskFrame);
    else deskAwake = false;
  }

  function stepItem(item, k) {
    if (item.dragging) {
      item.hand *= Math.pow(0.86, k);
      item.tilt += (clamp(item.hand * 0.35, -7, 7) - item.tilt) * (1 - Math.pow(0.8, k));
      item.scale += (1.028 - item.scale) * (1 - Math.pow(0.72, k));
      applyTransform(item);
      return true;
    }
    const sliding = Math.abs(item.vx) > 0.08 || Math.abs(item.vy) > 0.08;
    if (!sliding && item.tilt === 0 && item.scale === 1) return false;
    if (sliding) {
      item.x += item.vx * k;
      item.y += item.vy * k;
      const drag = Math.pow(0.9, k);
      item.vx *= drag;
      item.vy *= drag;
    }
    const back = Math.pow(0.8, k);
    item.tilt = Math.abs(item.tilt) < 0.02 ? 0 : item.tilt * back;
    item.scale = Math.abs(item.scale - 1) < 0.0004 ? 1 : 1 + (item.scale - 1) * back;
    applyTransform(item);
    return true;
  }

  /* Aim the view at the zoom and position that show the whole desk. */
  function fitView() {
    const fit = computeFitViewport();
    state.panX = fit.panX;
    state.panY = fit.panY;
    state.zoom = fit.zoom;
    view.vx = view.vy = 0;
  }

  /* Refit the view when the window changes size, keeping the cards as they were arranged. */
  function initDeskResize() {
    let before = computeTidyPositions();
    let timer = 0;
    window.addEventListener("resize", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const after = computeTidyPositions();
        items.forEach((item) => {
          if (!before[item.id] || !after[item.id]) return;
          item.x += after[item.id].x - before[item.id].x;
          item.y += after[item.id].y - before[item.id].y;
          applyTransform(item);
        });
        before = after;
        if (isMobile()) return;
        fitView();
        view.soft = true;
        wakeDesk(true);
      }, 80);
    });
  }

  function layoutDesk(mode = "tidy") {
    fitView();
    state.rulerAngleIdx = 0;
    $("#ruler-etch").textContent = "150 mm · 0°";
    view.soft = true;
    wakeDesk(true);

    const targets = computeTidyPositions();
    items.forEach((item) => {
      const base = targets[item.id];
      if (!base) return;
      rest(item);
      if (mode === "scatter") {
        item.x = base.x + (Math.random() - 0.5) * 86;
        item.y = base.y + (Math.random() - 0.5) * 60;
        item.rot = base.rot + (Math.random() - 0.5) * 11;
      } else {
        item.x = base.x;
        item.y = base.y;
        item.rot = base.rot;
      }
      item.el.classList.add("settling");
      applyTransform(item);
      setTimeout(() => item.el.classList.remove("settling"), 650);
    });
    playPaperRustle();
  }

  /* ------------------------------------------------------------------------
     Build Props, Cartridges & Static Content
     ------------------------------------------------------------------------ */
  function buildBrassRulerMarks() {
    const wrap = $("#brass-ruler-marks");
    let html = "";
    for (let i = 0; i <= 40; i++) {
      html += `<span class="${i % 5 === 0 ? "tall" : ""}"></span>`;
    }
    wrap.innerHTML = html;
  }

  function buildCartridges() {
    const layer = $("#cartridge-layer");
    layer.innerHTML = "";
    const initPos = computeTidyPositions();

    DATA.cartridges.forEach((c) => {
      if (c.id === "computer-use") return; // Built-in Monitor ROM (never litters the desk)
      const el = document.createElement("div");
      el.className = `desk-item cartridge ${c.group === "game" ? "is-game" : ""} ${
        c.id === state.loadedCartId ? "loaded" : ""
      }`;
      el.style.backgroundColor = c.color;
      el.dataset.cartId = c.id;
      el.innerHTML = `
        <div class="cart-grip mono">
          <span>${c.code}</span>
          <span class="cart-ridges"><i></i><i></i><i></i><i></i></span>
        </div>
        <div class="cart-sticker">
          <div class="cart-name">${c.name}</div>
          <div class="cart-meta">
            <span class="cart-lang" data-cart-lang="${c.id}">${t(c.lang)}</span>
            <span class="cart-star" data-star="${c.id}">${
              c.stars !== null ? `★ ${state.liveStars[c.id] ?? c.stars}` : "●"
            }</span>
          </div>
        </div>
      `;
      layer.appendChild(el);
      const id = `cart-${c.id}`;
      registerItem(id, el, { ...(initPos[id] || { x: 800, y: 500, rot: 0 }), isCartridge: true });
      bindDraggable(items.get(id));
    });

    // Mobile-only Arcade divider rendered cleanly between OSS 2x3 and Arcade 2x2 grids
    const mHead = document.createElement("div");
    mHead.className = "mobile-arcade-head mono";
    mHead.id = "mobile-arcade-head";
    mHead.innerHTML = `<span class="tray-dot"></span><span id="mobile-arcade-label">${t(
      DATA.ui.arcadeLabel
    )}</span><span class="tray-count">×4</span>`;
    layer.appendChild(mHead);
  }

  function renderStaticContent() {
    const p = DATA.profile;
    document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
    document.title = state.lang === "zh" ? p.titleZh : p.titleEn;
    $$("[data-set-lang]").forEach((btn) =>
      btn.classList.toggle("active", btn.dataset.setLang === state.lang)
    );
    $("#tidy-label").textContent = t(DATA.ui.tidy);
    $("#scatter-label").textContent = t(DATA.ui.scatter);
    labelBare();
    $("#climb-btn-label").textContent = t(DATA.ui.climbBtn);
    $("#climb-exit-label").textContent = t(DATA.ui.climbExit);
    $("#loupe-btn-label").textContent = t(DATA.ui.loupeBtn);
    $("#btn-fly-plane").title = t(DATA.ui.planeBtn);
    $$("button[data-scene]").forEach((btn) => {
      const key = btn.dataset.scene;
      if (DATA.ui.scenes[key]) btn.textContent = t(DATA.ui.scenes[key]);
    });
    showActiveScene();
    $("#climb-help").textContent = t(DATA.ui.climbControls);
    $("#breakout-label").textContent = t(DATA.ui.breakOut);
    $("#label-journey").textContent = t(DATA.ui.journeyLabel);
    $("#label-directions").textContent = t(DATA.ui.directionsLabel);
    $("#label-interests").textContent = t(DATA.ui.interestsLabel);
    $("#label-arcade").textContent = t(DATA.ui.arcadeLabel);
    if ($("#mobile-arcade-label")) $("#mobile-arcade-label").textContent = t(DATA.ui.arcadeLabel);
    $("#oss-zone-label").textContent = `${t(DATA.ui.ossLabel)} · 6`;
    $(".vellum-tag").textContent = t(DATA.ui.vellumTag);
    $("#label-doodle").textContent = t(DATA.ui.doodleLabel);
    $("#btn-doodle-clear").textContent = t(DATA.ui.doodleClear);
    $("#label-papers").textContent = `${t(DATA.ui.papersLabel)} · ${DATA.publications.length}`;
    if ($("#label-blog")) {
      const n = Array.isArray(window.BLOG_POSTS)
        ? window.BLOG_POSTS.filter((p) => p.shelf !== "papers").length
        : 0;
      $("#label-blog").textContent = `${t(DATA.ui.blogLabel)} · ${n}`;
    }
    if ($("#card-eval")) {
      const evData = window.EVAL_LEADERBOARD_DATA;
      $("#label-eval").textContent = t(DATA.ui.evalKicker);
      $("#eval-card-title").textContent = t(DATA.ui.evalTitle);
      $("#eval-cta-label").textContent = t(DATA.ui.evalCta);
      if (evData && Array.isArray(evData.models) && evData.models.length) {
        const models = evData.models;
        const top = models.slice(0, 12);
        const maxSc = Math.max(85, ...top.map((m) => (m.metrics?.pass?.score || 0)));
        $("#eval-count-badge").textContent =
          state.lang === "zh"
            ? `${models.length} ${t(DATA.ui.evalModelsUnit)}`
            : `${models.length} ${t(DATA.ui.evalModelsUnit)}`;
        $("#eval-card-updated").textContent = evData.updated_at || "";
        $("#eval-spark-wrap").innerHTML = top
          .map((m) => {
            const sc = m.metrics?.pass?.score || 0;
            const hPct = Math.max(10, Math.round((sc / maxSc) * 100));
            const col = state.light === "night" ? (m.brand?.darkColor || m.brand?.color || "#4f6ef0") : (m.brand?.color || "#3b5bdb");
            return `<span class="eval-spark-bar" style="height:${hPct}%;background:${col};" title="${m.name}: ${sc.toFixed(1)}"></span>`;
          })
          .join("");
        const m1 = models[0];
        const m2 = models[1];
        $("#eval-leaders").innerHTML = m1 && m2
          ? `#1 <strong>${m1.name}</strong> ${m1.metrics.pass.score.toFixed(1)} · #2 ${m2.name} ${m2.metrics.pass.score.toFixed(1)}`
          : "";
      }
    }
    $("#eject-label").textContent = t(DATA.ui.eject);
    $("#screen-open-label").textContent = t(DATA.ui.openRepo);
    if ($("#screen-homepage-label")) $("#screen-homepage-label").textContent = t(DATA.ui.openHomepage);
    $("#slot-hint").textContent = t(DATA.ui.dropHint);
    $("#now-title").textContent = t(p.nowTitle);

    // Update interactive hover tooltips bilingually
    $("#desk-cup").title = t(DATA.ui.cupTitle);
    $('[data-item="ruler"]').title = t(DATA.ui.rulerTitle);
    $("#btn-sfx").title = t(DATA.ui.sfxTitle);
    $("#btn-light").title = t(DATA.ui.lightTitle);

    $$("[data-cart-lang]").forEach((el) => {
      const c = DATA.cartridges.find((x) => x.id === el.dataset.cartLang);
      if (c) el.textContent = t(c.lang);
    });

    $$(".flip-txt").forEach((el) => (el.textContent = t(DATA.ui.flip)));
    $$(".back-txt").forEach((el) => (el.textContent = t(DATA.ui.back)));

    if (state.lang === "zh") {
      $("#name-primary").textContent = p.nameZh;
      $("#name-secondary").textContent = p.nameEn;
    } else {
      $("#name-primary").textContent = p.nameEn;
      $("#name-secondary").textContent = p.nameZh;
    }
    $("#id-loc").textContent = t(p.location);
    $("#id-bio").textContent = t(p.bio);

    $("#now-list").innerHTML = p.nowItems.map((it) => `<li>${t(it)}</li>`).join("");

    $("#journey-rows").innerHTML = DATA.journey
      .map(
        (j) => `
        <div class="index-row ${j.current ? "current" : ""}">
          <span class="index-yr">${j.period}</span>
          <div>
            <div class="index-org">${t(j.place)}</div>
            <div class="index-sub">${t(j.note)}</div>
          </div>
        </div>`
      )
      .join("");

    $("#journey-honors").innerHTML = DATA.honors
      .map((h) => `<div>${h.year} · ${t(h)}</div>`)
      .join("");

    $("#dir-rows").innerHTML = DATA.directions
      .map(
        (d) => `
        <div class="dir-item ${d.hot ? "hot" : ""}">
          <div class="dir-name">${t(d.name)}</div>
          <div class="dir-desc">${t(d.desc)}</div>
        </div>`
      )
      .join("");

    $("#interests-list").innerHTML = DATA.interests
      .map(
        (i) => `
        <div class="vellum-item ${i.featured ? "featured" : ""}">
          <div class="vellum-title">${t(i.title)}</div>
          <div class="vellum-line">${t(i.line)}</div>
        </div>`
      )
      .join("");

    renderPapers();
    renderMonitorScreen();
  }

  function renderPapers() {
    const tabs = $("#paper-tabs");
    tabs.innerHTML = DATA.publications
      .map(
        (_, i) =>
          `<button class="p-tab ${i === state.paperIdx ? "active" : ""}" type="button" data-pidx="${i}">0${
            i + 1
          }</button>`
      )
      .join("");

    $$(".p-tab", tabs).forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.paperIdx = Number(btn.dataset.pidx);
        playPaperRustle();
        renderPapers();
      })
    );

    const pub = DATA.publications[state.paperIdx];
    const authors = pub.authors.replace("Zhe Dong", "<strong>Zhe Dong</strong>");
    $("#paper-sheet").innerHTML = `
      <div class="paper-meta mono">
        <span>${pub.year} · ${pub.venue}</span>
        <span class="paper-tag">${t(pub.tag)}</span>
      </div>
      <h2 class="paper-title">${pub.title}</h2>
      <p class="paper-authors">${authors}</p>
      <p class="paper-note">${t(pub.note)}</p>
      <div class="paper-foot">
        ${pub.links
          .map((l) => `<a class="p-action" href="${l.url}" target="_blank" rel="noopener noreferrer">${l.label} ↗</a>`)
          .join("")}
        <button class="p-action" id="btn-bib-copy" type="button">BibTeX</button>
      </div>
    `;

    $("#btn-bib-copy").addEventListener("click", (e) => {
      e.stopPropagation();
      copyText(pub.bibtex, t(DATA.ui.copiedBib));
    });
  }

  /* ------------------------------------------------------------------------
     Desk Monitor: Load / Eject + 7 Interactive Mini-Apps inside #screen-canvas!
     ------------------------------------------------------------------------ */
  function loadCartridge(cartId) {
    if (state.loadedCartId === cartId) return;
    if (state.loadedCartId) ejectCartridge(true);
    state.loadedCartId = cartId;
    const item = items.get(`cart-${cartId}`);
    if (item) {
      // Snap cartridge cleanly back to its home slot coordinates before marking seated in monitor
      const home = computeTidyPositions()[item.id];
      if (home) {
        item.x = home.x;
        item.y = home.y;
        item.rot = home.rot;
        rest(item);
        applyTransform(item);
      }
      item.el.classList.add("loaded");
    }
    playClick(760);
    renderMonitorScreen();
  }

  function ejectCartridge(silent = false) {
    if (!state.loadedCartId) return;
    const oldId = state.loadedCartId;
    const item = items.get(`cart-${oldId}`);
    state.loadedCartId = null;

    if (item) {
      item.el.classList.remove("loaded");
      const home = computeTidyPositions()[item.id];
      if (home) {
        item.x = home.x;
        item.y = home.y;
        item.rot = home.rot;
      }
      rest(item);
      item.el.classList.add("settling");
      bringToFront(item);
      applyTransform(item);
      setTimeout(() => item.el.classList.remove("settling"), 520);
    }
    if (!silent) {
      playClick(460);
      renderMonitorScreen();
    }
  }

  function renderMonitorScreen() {
    const cart = DATA.cartridges.find((c) => c.id === state.loadedCartId);
    const led = $("#monitor-led");
    const openLink = $("#screen-open-link");
    const homeLink = $("#screen-homepage-link");
    const breakoutBtn = $("#btn-breakout");
    const ejectBtn = $("#btn-eject");
    const loadCuBtn = $("#btn-load-cu");
    const slotDocked = $("#slot-docked");
    const slotDockedLabel = $("#slot-docked-label");
    const slotHint = $("#slot-hint");
    const hintEl = $("#screen-play-hint");

    if (!cart) {
      led.classList.add("idle");
      $("#screen-code").textContent = "IDLE";
      $("#screen-lang").textContent = "—";
      $("#screen-title").textContent = t(DATA.ui.monitorIdle);
      $("#screen-stars").textContent = "";
      $("#screen-specs").innerHTML = "";
      $("#screen-desc").textContent = t(DATA.ui.dropHint);
      hintEl.textContent = "";
      openLink.hidden = true;
      if (homeLink) homeLink.hidden = true;
      breakoutBtn.hidden = true;
      ejectBtn.hidden = true;
      if (loadCuBtn) loadCuBtn.hidden = false;
      if (slotDocked) slotDocked.hidden = true;
      if (slotHint) slotHint.hidden = false;
      return;
    }

    led.classList.remove("idle");
    $("#screen-code").textContent = cart.code;
    $("#screen-lang").textContent = t(cart.lang).toUpperCase();
    $("#screen-title").textContent = cart.name;
    const stars = cart.stars !== null ? state.liveStars[cart.id] ?? cart.stars : null;
    $("#screen-stars").textContent = stars !== null ? `★ ${stars}` : "";
    const specs = (cart.specs && (cart.specs[state.lang] || cart.specs.en)) || [];
    $("#screen-specs").innerHTML = specs.map((s) => `<span class="spec-pill">${s}</span>`).join("");
    $("#screen-desc").textContent = t(cart.desc);
    hintEl.textContent = t(cart.hint);

    if (cart.url) {
      openLink.href = cart.url;
      openLink.hidden = false;
    } else {
      openLink.hidden = true;
    }
    if (homeLink) {
      if (cart.homepage) {
        homeLink.href = cart.homepage;
        homeLink.hidden = false;
      } else {
        homeLink.hidden = true;
      }
    }
    breakoutBtn.hidden = cart.id !== "keep-climbing";
    ejectBtn.hidden = false;
    if (loadCuBtn) loadCuBtn.hidden = true;
    if (slotDocked && slotDockedLabel) {
      slotDocked.style.backgroundColor = cart.color;
      slotDockedLabel.textContent = `${cart.code} · ${cart.name}`;
      slotDocked.hidden = false;
    }
    if (slotHint) slotHint.hidden = true;
  }

  function initMonitorCanvas() {
    const wrap = $("#screen-canvas-wrap");
    const canvas = $("#screen-canvas");
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 326;
    const H = 132;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const mouse = { x: W * 0.5, y: H * 0.5, inside: false };

    // Authentic usage state for all 7 cartridges!
    const sim = {
      cu: {
        x: 92,
        y: 54,
        tx: 236,
        ty: 90,
        queries: [
          'Q: "Filter table & export CSV"',
          'Q: "Open Settings → Proxy"',
          'Q: "Locate submit button [03]"',
          'Q: "Verify terminal exit code"',
        ],
        qIdx: 0,
        log: "ground([02]) → (0.72, 0.68) 0.99",
        autoTimer: 0,
        ping: 0,
      },
      orrery: {
        providers: ["Claude", "Qwen4-Max", "DeepSeek", "Gemini"],
        emotions: ["♡ Happy", "✦ Focused", "☕ Cozy", "✧ Curious"],
        idx: 0,
        spark: 0,
      },
      dna: {
        // Real clusters & measured cosine pairs from llm-dna README
        clusters: [
          { name: "DeepSeek", x: 54, y: 42, col: "#72b889" },
          { name: "Qwen3", x: 76, y: 58, col: "#e0b36a" },
          { name: "Qwen3.5", x: 138, y: 46, col: "#e07b4f" },
          { name: "Gemini-3.1", x: 152, y: 40, col: "#7ab3d4" },
          { name: "Claude", x: 108, y: 96, col: "#c494b8" },
        ],
        pairs: [
          { a: 2, b: 3, label: "qwen3.5 ↔ gemini-3.1", cos: "0.950", tag: "HIGH SIM" },
          { a: 1, b: 0, label: "qwen3 ↔ deepseek-r1", cos: "0.922", tag: "SWE TRACE" },
          { a: 0, b: 4, label: "deepseek ↔ claude", cos: "0.514", tag: "DISTINCT" },
        ],
        idx: 0,
      },
      zotero: {
        citations: [
          { page: "p.4", blockY: 36, col: "#e0b36a", kind: "Method", txt: "block #14 highlighted" },
          { page: "p.7", blockY: 62, col: "#72b889", kind: "Result", txt: "Table 2 · +AI note" },
          { page: "p.11", blockY: 88, col: "#e07b4f", kind: "Limit", txt: "Sec 5.1 · cited" },
        ],
        idx: 0,
        flash: 1,
      },
      tank: {
        bullets: [],
        score: 0,
        enemyY: 56,
        enemyDir: 0.72,
        aimAng: -0.22,
        hitFlash: 0,
        cot: "<think> bank N-wall 38° → intercept </think>",
      },
      term: {
        leftWait: true,
        approvals: 0,
        flash: 0,
      },
      pulse: {
        frozen: false,
        flash: 0,
      },
      climb: {
        started: false,
        dead: false,
        py: 96,
        vy: 0,
        jumpsLeft: 2,
        altitude: 0,
        best: Number(localStorage.getItem("dz_climb_best") || 0),
        speed: 2.25,
        obstacles: [
          { x: 240, w: 12, h: 20, step: false },
          { x: 365, w: 38, h: 10, step: true, yOff: 26 },
        ],
        particles: [],
        milestone: "",
        milestoneAlpha: 0,
      },
      // PLAY-02: Stack Higher (Precision Tower Stacker)
      stack: {
        started: false,
        over: false,
        blocks: [{ x: 110, w: 106 }],
        curX: 40,
        curW: 106,
        dir: 2.3,
        cuts: [],
        perfectFlash: 0,
        best: Number(localStorage.getItem("dz_stack_best") || 0),
      },
      // PLAY-03: Paper Glider (Hold to Lift, Release to Glide through Wind Gates)
      glider: {
        started: false,
        over: false,
        holding: false,
        y: 66,
        vy: 0,
        dist: 0,
        best: Number(localStorage.getItem("dz_glider_best") || 0),
        gates: [
          { x: 240, gapY: 62, gapH: 46, passed: false },
          { x: 370, gapY: 50, gapH: 44, passed: false },
        ],
        trail: [],
      },
      // PLAY-04: Brick Lab (Mouse-Paddle Retro Breakout)
      brick: {
        started: false,
        over: false,
        paddleX: 163,
        ball: { x: 163, y: 106, vx: 2.3, vy: -2.6 },
        bricks: [],
        score: 0,
        wave: 1,
        best: Number(localStorage.getItem("dz_brick_best") || 0),
      },
    };

    function resetStack() {
      const s = sim.stack;
      s.started = true;
      s.over = false;
      s.blocks = [{ x: 110, w: 106 }];
      s.curX = 30;
      s.curW = 106;
      s.dir = 2.3;
      s.cuts = [];
      s.perfectFlash = 0;
    }

    function dropStackBlock() {
      const s = sim.stack;
      if (!s.started || s.over) {
        resetStack();
        playClick(760);
        return;
      }
      const prev = s.blocks[s.blocks.length - 1];
      const left = Math.max(prev.x, s.curX);
      const right = Math.min(prev.x + prev.w, s.curX + s.curW);
      const overlap = right - left;
      if (overlap < 4) {
        s.over = true;
        const score = s.blocks.length - 1;
        if (score > s.best) {
          s.best = score;
          localStorage.setItem("dz_stack_best", String(score));
        }
        playClick(260);
        return;
      }
      if (Math.abs(s.curX - prev.x) < 4) {
        // Perfect alignment!
        const newW = Math.min(112, prev.w + 3);
        s.blocks.push({ x: prev.x - (newW - prev.w) / 2, w: newW, perfect: true });
        s.curW = newW;
        s.perfectFlash = 1;
        playClick(1120);
      } else {
        // Slice off overhanging piece
        const cutX = s.curX < prev.x ? s.curX : right;
        const cutW = s.curW - overlap;
        s.cuts.push({ x: cutX, y: 108 - Math.min(s.blocks.length, 6) * 13, w: cutW, vy: 0 });
        s.blocks.push({ x: left, w: overlap });
        s.curW = overlap;
        playClick(820);
      }
      const score = s.blocks.length - 1;
      if (score > s.best) {
        s.best = score;
        localStorage.setItem("dz_stack_best", String(score));
      }
      s.dir = (s.dir > 0 ? -1 : 1) * Math.min(4.4, 2.3 + score * 0.11);
      s.curX = s.dir > 0 ? 12 : W - 12 - s.curW;
    }

    function resetGlider() {
      const g = sim.glider;
      g.started = true;
      g.over = false;
      g.y = 66;
      g.vy = 0;
      g.dist = 0;
      g.trail = [];
      g.gates = [
        { x: 250, gapY: 62, gapH: 48, passed: false },
        { x: 380, gapY: 50, gapH: 46, passed: false },
      ];
    }

    function buildBrickWave(wave = 1) {
      const cols = 8;
      const rows = 3;
      const colors = ["#e07b4f", "#e0b36a", "#72b889"];
      const list = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          list.push({
            x: 19 + c * 36.5,
            y: 22 + r * 12,
            w: 32,
            h: 8,
            alive: true,
            col: colors[(r + wave - 1) % colors.length],
          });
        }
      }
      sim.brick.bricks = list;
    }
    buildBrickWave(1);

    function serveBrick() {
      const b = sim.brick;
      if (b.over) {
        b.over = false;
        b.score = 0;
        b.wave = 1;
        buildBrickWave(1);
      }
      b.started = true;
      b.ball = {
        x: b.paddleX,
        y: 105,
        vx: (Math.random() > 0.5 ? 1 : -1) * (2.2 + b.wave * 0.2),
        vy: -(2.6 + b.wave * 0.2),
      };
      playClick(880);
    }

    function resetClimb() {
      const g = sim.climb;
      g.started = true;
      g.dead = false;
      g.py = 96;
      g.vy = 0;
      g.jumpsLeft = 2;
      g.altitude = 0;
      g.speed = 2.25;
      g.obstacles = [
        { x: 245, w: 11, h: 19, step: false },
        { x: 375, w: 42, h: 8, step: true, yOff: 26 },
      ];
      g.particles = [];
    }

    function triggerClimbJump() {
      const g = sim.climb;
      if (!g.started || g.dead) {
        resetClimb();
        g.vy = -5.4;
        g.jumpsLeft = 1;
        playClick(820);
        return;
      }
      if (g.jumpsLeft > 0) {
        g.vy = g.jumpsLeft === 2 ? -5.4 : -4.8;
        g.jumpsLeft--;
        for (let i = 0; i < 6; i++) {
          g.particles.push({
            x: 56,
            y: g.py + 8,
            vx: -1.2 - Math.random() * 1.4,
            vy: (Math.random() - 0.5) * 1.6,
            a: 0.9,
          });
        }
        playClick(g.jumpsLeft === 1 ? 780 : 1020);
      }
    }

    window.addEventListener("keydown", (e) => {
      if (
        state.deskClimberActive ||
        deskAway()
      ) return;
      if (e.code === "Space" || e.key === "ArrowUp") {
        if (state.loadedCartId === "keep-climbing") {
          e.preventDefault();
          triggerClimbJump();
        } else if (state.loadedCartId === "stack-higher") {
          e.preventDefault();
          if (!e.repeat) dropStackBlock();
        } else if (state.loadedCartId === "paper-glider") {
          e.preventDefault();
          if (!sim.glider.started || sim.glider.over) resetGlider();
          sim.glider.holding = true;
        } else if (state.loadedCartId === "brick-lab") {
          e.preventDefault();
          if (!sim.brick.started || sim.brick.over) serveBrick();
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      if (e.code === "Space" || e.key === "ArrowUp") {
        sim.glider.holding = false;
      }
    });

    wrap.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * W;
      mouse.y = ((e.clientY - r.top) / r.height) * H;
      mouse.inside = true;
      if (state.loadedCartId === "llm-tank-arena") {
        sim.tank.aimAng = Math.atan2(mouse.y - 62, mouse.x - 36);
      } else if (state.loadedCartId === "brick-lab") {
        sim.brick.paddleX = Math.max(34, Math.min(W - 34, mouse.x));
      }
    });

    wrap.addEventListener("pointerup", () => {
      sim.glider.holding = false;
    });
    wrap.addEventListener("pointerleave", () => {
      mouse.inside = false;
      sim.glider.holding = false;
    });

    wrap.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W;
      const y = ((e.clientY - r.top) / r.height) * H;
      const cart = DATA.cartridges.find((c) => c.id === state.loadedCartId);
      if (!cart) return;
      playClick(860);

      if (cart.previewType === "cu") {
        sim.cu.tx = Math.max(18, Math.min(W - 18, x));
        sim.cu.ty = Math.max(26, Math.min(H - 16, y));
        sim.cu.qIdx = (sim.cu.qIdx + 1) % sim.cu.queries.length;
        sim.cu.ping = 1;
        sim.cu.autoTimer = -2.8;
        sim.cu.log = `ground(${(x / W).toFixed(2)}, ${(y / H).toFixed(2)}) 0.99`;
      } else if (cart.previewType === "orrery") {
        sim.orrery.idx = (sim.orrery.idx + 1) % sim.orrery.providers.length;
        sim.orrery.spark = 1;
      } else if (cart.previewType === "dna") {
        sim.dna.idx = (sim.dna.idx + 1) % sim.dna.pairs.length;
      } else if (cart.previewType === "zotero") {
        sim.zotero.idx = (sim.zotero.idx + 1) % sim.zotero.citations.length;
        sim.zotero.flash = 1;
      } else if (cart.previewType === "tank") {
        const ang = Math.atan2(y - 62, x - 36);
        sim.tank.aimAng = ang;
        sim.tank.cot = `<think> fire θ=${Math.round((ang * 180) / Math.PI)}° · 20Hz sync </think>`;
        sim.tank.bullets.push({
          x: 42,
          y: 62,
          vx: Math.cos(ang) * 3.8,
          vy: Math.sin(ang) * 3.8,
          bounces: 0,
        });
        if (sim.tank.bullets.length > 5) sim.tank.bullets.shift();
      } else if (cart.previewType === "term") {
        sim.term.leftWait = !sim.term.leftWait;
        if (!sim.term.leftWait) sim.term.approvals++;
        sim.term.flash = 1;
      } else if (cart.previewType === "pulse") {
        sim.pulse.frozen = !sim.pulse.frozen;
        sim.pulse.flash = 1;
      } else if (cart.previewType === "climb") {
        triggerClimbJump();
      } else if (cart.previewType === "stack") {
        dropStackBlock();
      } else if (cart.previewType === "glider") {
        if (!sim.glider.started || sim.glider.over) resetGlider();
        sim.glider.holding = true;
      } else if (cart.previewType === "brick") {
        if (!sim.brick.started || sim.brick.over) serveBrick();
      }
    });

    // No point drawing the screen while it is scrolled out of view on a phone.
    let onScreen = true;
    new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting)).observe(canvas);

    function loop(now) {
      const tSec = now * 0.001;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#0e100e";
      ctx.fillRect(0, 0, W, H);

      const cart = DATA.cartridges.find((c) => c.id === state.loadedCartId);
      const mode = cart ? cart.previewType : "idle";

      if (mode === "idle") {
        ctx.fillStyle = "rgba(232,229,220,0.25)";
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText("SLOT READY · INSERT CARTRIDGE", 62, 68);

      /* --------------------------------------------------------------------
         1. Computer-Use: Auto Query Synthesis + Fine-Grained GUI Grounding
         -------------------------------------------------------------------- */
      } else if (mode === "cu") {
        // Top auto-synthesized query bar
        ctx.fillStyle = "rgba(224,123,79,0.12)";
        ctx.fillRect(10, 8, W - 20, 17);
        ctx.fillStyle = "#e07b4f";
        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillText(sim.cu.queries[sim.cu.qIdx], 15, 19.5);

        // Simulated GUI app windows with numbered UI widgets
        const widgets = [
          { id: "[01]", x: 14, y: 32, w: 142, h: 78 },
          { id: "[02]", x: 168, y: 32, w: 144, h: 38 },
          { id: "[03]", x: 168, y: 76, w: 144, h: 34 },
        ];
        widgets.forEach((wg, i) => {
          const hit = sim.cu.tx >= wg.x && sim.cu.tx <= wg.x + wg.w && sim.cu.ty >= wg.y && sim.cu.ty <= wg.y + wg.h;
          ctx.strokeStyle = hit ? "rgba(224,123,79,0.85)" : "rgba(232,229,220,0.16)";
          ctx.strokeRect(wg.x, wg.y, wg.w, wg.h);
          ctx.fillStyle = hit ? "#e07b4f" : "rgba(232,229,220,0.35)";
          ctx.fillText(wg.id, wg.x + 4, wg.y + 11);
          if (i === 0) {
            for (let l = 0; l < 4; l++) {
              ctx.fillStyle = l === 1 ? "rgba(224,123,79,0.55)" : "rgba(232,229,220,0.16)";
              ctx.fillRect(wg.x + 12, wg.y + 20 + l * 13, 68 + ((l * 23) % 48), 4);
            }
          } else if (i === 1) {
            ctx.fillStyle = "#72b889";
            ctx.fillText(sim.cu.log.slice(0, 23), wg.x + 6, wg.y + 26);
          } else {
            ctx.fillStyle = hit ? "#e07b4f" : "rgba(232,229,220,0.6)";
            ctx.fillText("▶ EXPORT CSV", wg.x + 28, wg.y + 21);
          }
        });

        sim.cu.autoTimer += 0.016;
        if (sim.cu.autoTimer > 2.6) {
          sim.cu.autoTimer = 0;
          sim.cu.qIdx = (sim.cu.qIdx + 1) % sim.cu.queries.length;
          const pts = [[76, 62], [238, 93], [228, 52], [108, 86]];
          const pick = pts[sim.cu.qIdx % pts.length];
          sim.cu.tx = pick[0];
          sim.cu.ty = pick[1];
          sim.cu.log = `ground(${(pick[0] / W).toFixed(2)}, ${(pick[1] / H).toFixed(2)}) 0.99`;
          sim.cu.ping = 0.9;
        }
        sim.cu.x += (sim.cu.tx - sim.cu.x) * 0.1;
        sim.cu.y += (sim.cu.ty - sim.cu.y) * 0.1;
        sim.cu.ping *= 0.92;

        // Grounding bounding reticle
        ctx.strokeStyle = "#e07b4f";
        ctx.strokeRect(sim.cu.x - 14, sim.cu.y - 9, 28, 18);
        ctx.fillStyle = "#e07b4f";
        ctx.beginPath();
        ctx.arc(sim.cu.x, sim.cu.y, 2.8, 0, Math.PI * 2);
        ctx.fill();

      /* --------------------------------------------------------------------
         2. Orrery: Multi-Model Workstation + Eye-Tracking 3D VRM Companion
         -------------------------------------------------------------------- */
      } else if (mode === "orrery") {
        sim.orrery.spark *= 0.92;
        // Left: Multi-Model Workstation Window
        ctx.strokeStyle = "rgba(232,229,220,0.16)";
        ctx.strokeRect(12, 12, 184, 102);
        ctx.fillStyle = "rgba(224,123,79,0.18)";
        ctx.fillRect(18, 18, 82, 15);
        ctx.fillStyle = "#e07b4f";
        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillText(sim.orrery.providers[sim.orrery.idx], 23, 28.5);
        ctx.fillStyle = "rgba(232,229,220,0.38)";
        ctx.fillText("LOCAL-FIRST", 118, 28.5);

        // Streaming Markdown + Live Artifact split inside workstation
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i === 0 ? "rgba(232,229,220,0.45)" : "rgba(232,229,220,0.18)";
          ctx.fillRect(20, 44 + i * 13, 66 + ((i * 19) % 24), 4);
        }
        ctx.strokeStyle = "rgba(114,184,137,0.45)";
        ctx.strokeRect(114, 42, 74, 62);
        ctx.fillStyle = "#72b889";
        ctx.fillText("Artifact", 122, 55);
        ctx.fillStyle = "rgba(114,184,137,0.25)";
        ctx.fillRect(122, 64, 58, 30);

        // Right: Floating 3D VRM Desktop Companion with gaze tracking & blinking!
        const cx = 258;
        const bob = Math.sin(tSec * 2.1) * 3;
        const cy = 62 + bob;
        // Subtle 3D halo ring
        ctx.strokeStyle = "rgba(224,123,79,0.35)";
        ctx.beginPath();
        ctx.ellipse(cx, cy + 28, 30, 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Stylized VRM head silhouette + hair sway
        ctx.fillStyle = "rgba(232,229,220,0.12)";
        ctx.strokeStyle = "rgba(232,229,220,0.55)";
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Eye gaze follows mouse inside monitor!
        const gx = mouse.inside ? Math.max(-3.5, Math.min(3.5, (mouse.x - cx) * 0.03)) : Math.sin(tSec * 1.1) * 2.5;
        const gy = mouse.inside ? Math.max(-2.5, Math.min(2.5, (mouse.y - cy) * 0.03)) : 0;
        const blink = (tSec % 3.6) > 3.46 ? 0.2 : 1;
        ctx.fillStyle = "#e07b4f";
        ctx.beginPath();
        ctx.ellipse(cx - 7 + gx, cy + gy, 2.3, 3.2 * blink, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 7 + gx, cy + gy, 2.3, 3.2 * blink, 0, 0, Math.PI * 2);
        ctx.fill();

        // Floating emotion pill
        const emo = sim.orrery.emotions[sim.orrery.idx];
        ctx.fillStyle = "rgba(232,229,220,0.12)";
        ctx.fillRect(cx - 32, cy - 36, 64, 14);
        ctx.fillStyle = "#e8e5dc";
        ctx.fillText(emo, cx - 26, cy - 26);

      /* --------------------------------------------------------------------
         3. llm-dna: 68-Model Behavioral Lineage Constellation + Cosine Probe
         -------------------------------------------------------------------- */
      } else if (mode === "dna") {
        // Left: 2D Lineage Constellation Map
        ctx.strokeStyle = "rgba(232,229,220,0.12)";
        ctx.strokeRect(10, 12, 174, 104);
        // Subtle cluster dots
        sim.dna.clusters.forEach((cl, ci) => {
          for (let k = 0; k < 5; k++) {
            const dx = Math.cos(k * 1.3 + ci) * 8;
            const dy = Math.sin(k * 1.7 + ci) * 6;
            ctx.fillStyle = cl.col;
            ctx.globalAlpha = 0.45;
            ctx.beginPath();
            ctx.arc(cl.x + dx, cl.y + dy, 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = cl.col;
          ctx.beginPath();
          ctx.arc(cl.x, cl.y, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '7.5px "JetBrains Mono", monospace';
          ctx.fillStyle = "rgba(232,229,220,0.72)";
          ctx.fillText(cl.name, cl.x + 6, cl.y + 3);
        });

        // Active lineage comparison link
        const pr = sim.dna.pairs[sim.dna.idx];
        const ca = sim.dna.clusters[pr.a];
        const cb = sim.dna.clusters[pr.b];
        ctx.strokeStyle = "#e07b4f";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ca.x, ca.y);
        ctx.lineTo(cb.x, cb.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;

        // Right: Readout + 192-dim Feature Signature Bars
        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = "#e07b4f";
        ctx.fillText(pr.tag, 194, 24);
        ctx.fillStyle = "#e8e5dc";
        ctx.fillText(`cos = ${pr.cos}`, 194, 40);
        ctx.fillStyle = "rgba(232,229,220,0.55)";
        ctx.fillText(pr.label.slice(0, 19), 194, 55);

        // Mini fingerprint bar spectrum
        for (let b = 0; b < 14; b++) {
          const bh = 8 + Math.abs(Math.sin(b * 0.9 + sim.dna.idx * 2.1 + tSec * 0.8)) * 34;
          ctx.fillStyle = b % 3 === 0 ? "#e07b4f" : "#72b889";
          ctx.fillRect(194 + b * 8.5, 108 - bh, 5, bh);
        }

      /* --------------------------------------------------------------------
         4. zotero-ai-reader: PDF Block Coordinates + Sidebar [p7] Jump
         -------------------------------------------------------------------- */
      } else if (mode === "zotero") {
        sim.zotero.flash *= 0.92;
        const cit = sim.zotero.citations[sim.zotero.idx];

        // Left: Zotero PDF Reader Pane
        ctx.strokeStyle = "rgba(232,229,220,0.18)";
        ctx.strokeRect(12, 12, 152, 104);
        ctx.font = '8px "JetBrains Mono", monospace';
        ctx.fillStyle = "rgba(232,229,220,0.4)";
        ctx.fillText(`PDF · ${cit.page}`, 18, 24);

        for (let i = 0; i < 6; i++) {
          const y = 32 + i * 13;
          const isTarget = Math.abs(y - cit.blockY) < 8;
          if (isTarget) {
            ctx.fillStyle = cit.col;
            ctx.globalAlpha = 0.35 + sim.zotero.flash * 0.45;
            ctx.fillRect(18, y - 3, 138, 13);
            ctx.globalAlpha = 1;
          }
          ctx.fillStyle = isTarget ? "#fff" : "rgba(232,229,220,0.2)";
          ctx.fillRect(22, y + 1, 102 + ((i * 17) % 28), 4.5);
        }

        // Right: Zotero Item-Pane AI Sidebar
        ctx.strokeStyle = "rgba(232,229,220,0.18)";
        ctx.strokeRect(172, 12, 142, 104);
        ctx.fillStyle = "#e8e5dc";
        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillText("AI Reader", 180, 25);

        // Citation badge pill
        ctx.fillStyle = cit.col;
        ctx.fillRect(180, 34, 30, 14);
        ctx.fillStyle = "#0e100e";
        ctx.fillText(cit.page, 185, 44);
        ctx.fillStyle = "rgba(232,229,220,0.78)";
        ctx.fillText(cit.kind, 216, 44);

        ctx.fillStyle = "#72b889";
        ctx.fillText(cit.txt, 180, 66);
        // Native highlight action chip
        ctx.strokeStyle = "rgba(114,184,137,0.6)";
        ctx.strokeRect(180, 78, 96, 16);
        ctx.fillText("+ Highlight [AI]", 185, 89);

        // Dashed jump link from badge to PDF block
        ctx.strokeStyle = cit.col;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(180, 41);
        ctx.lineTo(156, cit.blockY + 3);
        ctx.stroke();
        ctx.setLineDash([]);

      /* --------------------------------------------------------------------
         5. llm-tank-arena: 20Hz Specular Ricochet Maze + CoT X-Ray
         -------------------------------------------------------------------- */
      } else if (mode === "tank") {
        ctx.strokeStyle = "rgba(232,229,220,0.18)";
        ctx.strokeRect(12, 10, W - 24, 92);
        // Maze walls
        ctx.fillStyle = "rgba(232,229,220,0.24)";
        ctx.fillRect(136, 10, 6, 44);
        ctx.fillRect(202, 54, 6, 48);

        // Predicted specular bounce ray from player turret!
        const ax = 36, ay = 62;
        const dx = Math.cos(sim.tank.aimAng), dy = Math.sin(sim.tank.aimAng);
        ctx.strokeStyle = "rgba(114,184,137,0.38)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + dx * 72, ay + dy * 72);
        ctx.stroke();
        ctx.setLineDash([]);

        // Moving rival LLM tank
        sim.tank.enemyY += sim.tank.enemyDir;
        if (sim.tank.enemyY < 20 || sim.tank.enemyY > 78) sim.tank.enemyDir *= -1;
        sim.tank.hitFlash *= 0.88;

        ctx.fillStyle = "#72b889";
        ctx.fillRect(28, 55, 14, 14);
        ctx.fillStyle = sim.tank.hitFlash > 0.1 ? "#ffffff" : "#e07b4f";
        ctx.fillRect(278, sim.tank.enemyY, 14, 14);

        // Bouncing shells
        for (let i = sim.tank.bullets.length - 1; i >= 0; i--) {
          const b = sim.tank.bullets[i];
          b.x += b.vx;
          b.y += b.vy;
          if (b.x < 16 || b.x > W - 16) { b.vx *= -1; b.bounces++; }
          if (b.y < 14 || b.y > 98) { b.vy *= -1; b.bounces++; }
          if (b.x > 132 && b.x < 146 && b.y < 56) { b.vx *= -1; b.bounces++; }
          if (b.x > 198 && b.x < 212 && b.y > 52) { b.vx *= -1; b.bounces++; }
          if (b.x > 274 && b.x < 296 && b.y > sim.tank.enemyY - 4 && b.y < sim.tank.enemyY + 18) {
            sim.tank.score++;
            sim.tank.hitFlash = 1;
            sim.tank.bullets.splice(i, 1);
            playClick(1080);
            continue;
          }
          if (b.bounces > 4) { sim.tank.bullets.splice(i, 1); continue; }
          ctx.fillStyle = "#e8e5dc";
          ctx.beginPath();
          ctx.arc(b.x, b.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Top Elo + Bottom CoT X-Ray bar
        ctx.font = '8px "JetBrains Mono", monospace';
        ctx.fillStyle = "rgba(232,229,220,0.68)";
        ctx.fillText(`20Hz · HITS ${sim.tank.score} · ELO 1428`, 18, 22);
        ctx.fillStyle = "#e0b36a";
        ctx.fillText(sim.tank.cot, 12, 116);

      /* --------------------------------------------------------------------
         6. OrbitTerm: Split Multi-Agent JupyterLab + Amber ⌥⌘A Approval Jump
         -------------------------------------------------------------------- */
      } else if (mode === "term") {
        sim.term.flash *= 0.9;
        // Left pane: claude-code (amber border when waiting approval!)
        ctx.strokeStyle = sim.term.leftWait ? "#e0b36a" : "#72b889";
        ctx.lineWidth = sim.term.leftWait ? 1.5 : 1;
        ctx.strokeRect(10, 10, 148, 86);
        ctx.lineWidth = 1;

        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = sim.term.leftWait ? "#e0b36a" : "#72b889";
        ctx.fillText(sim.term.leftWait ? "claude · WAIT ⌥⌘A" : "claude · RUNNING", 16, 24);
        ctx.fillStyle = "rgba(232,229,220,0.6)";
        ctx.fillText("$ pytest tests/", 16, 42);
        ctx.fillStyle = sim.term.leftWait ? "#e0b36a" : "#72b889";
        ctx.fillText(sim.term.leftWait ? "Allow tool? [y/n]" : `✓ approved (${sim.term.approvals})`, 16, 60);

        // Right pane: agy streaming over binary Rust PTY
        ctx.strokeStyle = "rgba(232,229,220,0.2)";
        ctx.strokeRect(166, 10, 148, 86);
        ctx.fillStyle = "#72b889";
        ctx.fillText("agy · RUST PTY", 172, 24);
        const scrollLine = Math.floor(tSec * 4) % 3;
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i === scrollLine ? "#72b889" : "rgba(232,229,220,0.28)";
          ctx.fillRect(172, 34 + i * 13, 84 + ((i * 29) % 44), 4);
        }

        // Bottom live telemetry bar (just like OrbitTerm screenshot!)
        ctx.fillStyle = "rgba(232,229,220,0.08)";
        ctx.fillRect(10, 102, W - 20, 18);
        ctx.fillStyle = "rgba(232,229,220,0.72)";
        ctx.fillText("58× less WS · GPU 82% · sessions survive restart", 16, 114);

      /* --------------------------------------------------------------------
         7. MacPulse: Apple Silicon P/E Cores + SIGSTOP Freezer + APFS X-Ray
         -------------------------------------------------------------------- */
      } else if (mode === "pulse") {
        sim.pulse.flash *= 0.9;
        // Left: Apple Silicon P-Core / E-Core bars
        ctx.font = '8px "JetBrains Mono", monospace';
        ctx.fillStyle = "rgba(232,229,220,0.55)";
        ctx.fillText("P / E CORES", 12, 20);
        for (let c = 0; c < 6; c++) {
          const active = sim.pulse.frozen && c < 2 ? 0.1 : 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(tSec * 2 + c * 1.1));
          const bh = active * 62;
          ctx.fillStyle = c < 4 ? "#e07b4f" : "#72b889";
          ctx.fillRect(14 + c * 11, 90 - bh, 7, bh);
        }

        // Center: App-grouped Process Freezer (SIGSTOP!)
        ctx.strokeStyle = "rgba(232,229,220,0.16)";
        ctx.strokeRect(90, 12, 124, 78);
        ctx.fillStyle = "#e8e5dc";
        ctx.fillText("Docker.app", 97, 28);
        ctx.fillStyle = sim.pulse.frozen ? "#7ab3d4" : "#e07b4f";
        ctx.fillText(sim.pulse.frozen ? "❄ SIGSTOP 0%" : "● RUN   68%", 97, 43);
        ctx.fillStyle = "rgba(232,229,220,0.58)";
        ctx.fillText("node :3000", 97, 63);
        ctx.fillStyle = "#72b889";
        ctx.fillText("MCP :ready", 97, 79);

        // Right: System Data / APFS X-Ray + Zombie Build Radar
        ctx.fillStyle = "rgba(232,229,220,0.55)";
        ctx.fillText("APFS X-RAY", 224, 22);
        const segs = [
          { lbl: "Ollama", w: 58, col: "#e07b4f" },
          { lbl: "target/", w: 38, col: "#e0b36a" },
          { lbl: "APFS", w: 46, col: "#72b889" },
        ];
        segs.forEach((sg, i) => {
          const y = 32 + i * 20;
          ctx.fillStyle = "rgba(232,229,220,0.5)";
          ctx.fillText(sg.lbl, 224, y + 6);
          ctx.fillStyle = sg.col;
          ctx.fillRect(224, y + 10, sg.w, 5);
        });

        ctx.fillStyle = "rgba(232,229,220,0.52)";
        ctx.fillText("3.3 MiB Rust · 1MB CLI · click to SIGSTOP", 12, 114);

      /* --------------------------------------------------------------------
         8. Keep Climbing: Endless Upward Hurdle & Terrace Climber Mini-Game!
         -------------------------------------------------------------------- */
      } else if (mode === "climb") {
        const g = sim.climb;
        const px = 56;
        // Gently ascending mountain-ridge silhouette in background
        ctx.strokeStyle = "rgba(232,229,220,0.09)";
        ctx.beginPath();
        for (let x = 0; x <= W; x += 20) {
          const shift = (g.altitude * 3) % 60;
          const ridgeY = 82 - (x / W) * 24 + Math.sin((x + shift) * 0.05) * 8;
          if (x === 0) ctx.moveTo(x, ridgeY);
          else ctx.lineTo(x, ridgeY);
        }
        ctx.stroke();

        // Sloped climbing ground line (visual upward ascent!)
        const groundYAt = (x) => 112 - (x - px) * 0.075;
        ctx.strokeStyle = "rgba(232,229,220,0.28)";
        ctx.beginPath();
        ctx.moveTo(0, groundYAt(0));
        ctx.lineTo(W, groundYAt(W));
        ctx.stroke();

        // Step physics when running
        if (g.started && !g.dead) {
          g.altitude += 0.14 * g.speed;
          g.speed = Math.min(4.2, 2.25 + g.altitude * 0.0028);

          // Milestones every 100m
          const prevM = Math.floor((g.altitude - 0.14 * g.speed) / 100);
          const curM = Math.floor(g.altitude / 100);
          if (curM > prevM && curM > 0) {
            g.milestone = `${curM * 100}m · KEEP GOING`;
            g.milestoneAlpha = 1;
            playClick(1160);
          }

          g.vy += 0.31;
          g.py += g.vy;

          const floorY = groundYAt(px) - 12;
          let landed = false;

          // Check floating elevated step platforms
          for (const ob of g.obstacles) {
            if (ob.step) {
              const sy = groundYAt(ob.x + ob.w / 2) - ob.yOff;
              if (
                px + 8 > ob.x &&
                px < ob.x + ob.w &&
                g.vy >= 0 &&
                g.py + 12 >= sy - 2 &&
                g.py + 12 <= sy + 9
              ) {
                g.py = sy - 12;
                g.vy = 0;
                g.jumpsLeft = 2;
                landed = true;
              }
            }
          }

          if (!landed && g.py >= floorY) {
            g.py = floorY;
            g.vy = 0;
            g.jumpsLeft = 2;
          }

          // Move & spawn obstacles / elevated stepping stones
          for (let i = g.obstacles.length - 1; i >= 0; i--) {
            const ob = g.obstacles[i];
            ob.x -= g.speed;
            if (!ob.step) {
              const base = groundYAt(ob.x + ob.w / 2);
              const ox0 = ob.x + 2;
              const oy0 = base - ob.h + 2;
              if (px + 9 > ox0 && px + 1 < ob.x + ob.w - 2 && g.py + 11 > oy0) {
                g.dead = true;
                if (Math.floor(g.altitude) > g.best) {
                  g.best = Math.floor(g.altitude);
                  localStorage.setItem("dz_climb_best", String(g.best));
                }
                playClick(260);
              }
            }
            if (ob.x + ob.w < -20) g.obstacles.splice(i, 1);
          }

          const lastX = g.obstacles.length ? g.obstacles[g.obstacles.length - 1].x : 0;
          if (lastX < W - 95 - Math.random() * 55) {
            const isStep = Math.random() < 0.38;
            if (isStep) {
              g.obstacles.push({
                x: W + 20,
                w: 36 + Math.random() * 20,
                h: 6,
                step: true,
                yOff: 26 + Math.random() * 14,
              });
            } else {
              g.obstacles.push({
                x: W + 20,
                w: 10 + Math.random() * 6,
                h: 15 + Math.random() * 14,
                step: false,
              });
            }
          }
        } else if (!g.started) {
          g.py = groundYAt(px) - 12 - Math.abs(Math.sin(tSec * 3.5)) * 6;
        }

        // Draw obstacles & ascending terraces
        g.obstacles.forEach((ob) => {
          const base = groundYAt(ob.x + ob.w / 2);
          if (ob.step) {
            ctx.fillStyle = "#72b889";
            ctx.fillRect(ob.x, base - ob.yOff, ob.w, 5);
          } else {
            ctx.fillStyle = "#e07b4f";
            ctx.fillRect(ob.x, base - ob.h, ob.w, ob.h);
          }
        });

        // Spark jump trail particles
        for (let i = g.particles.length - 1; i >= 0; i--) {
          const p = g.particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.a *= 0.88;
          ctx.fillStyle = `rgba(224,179,106,${p.a.toFixed(2)})`;
          ctx.fillRect(p.x, p.y, 2.5, 2.5);
          if (p.a < 0.05) g.particles.splice(i, 1);
        }

        // Draw minimalist climber runner
        ctx.fillStyle = g.dead ? "#e07b4f" : "#f2efe6";
        ctx.fillRect(px, g.py, 10, 12);
        ctx.fillStyle = "#e0b36a";
        ctx.fillRect(px + 2, g.py - 3, 6, 3);

        // HUD: Altitude & Best
        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = "#e8e5dc";
        ctx.fillText(`ALT ${String(Math.floor(g.altitude)).padStart(4, "0")}m`, 12, 18);
        ctx.fillStyle = "rgba(232,229,220,0.48)";
        ctx.fillText(`BEST ${g.best}m`, 106, 18);

        if (g.milestoneAlpha > 0.04) {
          g.milestoneAlpha *= 0.975;
          ctx.fillStyle = `rgba(114,184,137,${g.milestoneAlpha.toFixed(2)})`;
          ctx.fillText(g.milestone, 198, 18);
        }

        if (!g.started) {
          ctx.fillStyle = "rgba(232,229,220,0.72)";
          ctx.fillText("▶ CLICK / SPACE TO CLIMB", 88, 56);
        } else if (g.dead) {
          ctx.fillStyle = "#e07b4f";
          ctx.fillText(`REACHED ${Math.floor(g.altitude)}m · SPACE TO RETRY`, 62, 52);
        }

      /* --------------------------------------------------------------------
         9. Stack Higher (PLAY-02): Precision Tower Stacker
         -------------------------------------------------------------------- */
      } else if (mode === "stack") {
        const s = sim.stack;
        if (s.started && !s.over) {
          s.curX += s.dir;
          if (s.curX < 10) { s.curX = 10; s.dir = Math.abs(s.dir); }
          if (s.curX + s.curW > W - 10) { s.curX = W - 10 - s.curW; s.dir = -Math.abs(s.dir); }
        }
        s.perfectFlash *= 0.9;

        const visible = s.blocks.slice(-6);
        const colors = ["#6e6a62", "#7c6d5c", "#8c6d3f", "#b87449", "#e07b4f", "#72b889"];
        visible.forEach((b, idx) => {
          const y = 112 - idx * 13;
          ctx.fillStyle = b.perfect ? "#e0b36a" : colors[(s.blocks.length - visible.length + idx) % colors.length];
          ctx.fillRect(b.x, y, b.w, 10);
        });

        // Active sliding block
        if (!s.over) {
          const curY = 112 - visible.length * 13;
          ctx.fillStyle = s.perfectFlash > 0.2 ? "#fff" : "#f2efe6";
          ctx.fillRect(s.curX, curY, s.curW, 10);
        }

        // Tumbling sliced overhang pieces
        for (let i = s.cuts.length - 1; i >= 0; i--) {
          const c = s.cuts[i];
          c.vy += 0.35;
          c.y += c.vy;
          ctx.fillStyle = "rgba(224,123,79,0.55)";
          ctx.fillRect(c.x, c.y, c.w, 10);
          if (c.y > H + 20) s.cuts.splice(i, 1);
        }

        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = "#e8e5dc";
        ctx.fillText(`FLOOR ${s.blocks.length - 1}`, 12, 18);
        ctx.fillStyle = "rgba(232,229,220,0.48)";
        ctx.fillText(`BEST ${s.best}`, 90, 18);
        if (s.perfectFlash > 0.15) {
          ctx.fillStyle = "#e0b36a";
          ctx.fillText("✦ PERFECT", 176, 18);
        }
        if (!s.started) {
          ctx.fillStyle = "rgba(232,229,220,0.72)";
          ctx.fillText("▶ CLICK / SPACE TO DROP", 90, 56);
        } else if (s.over) {
          ctx.fillStyle = "#e07b4f";
          ctx.fillText(`STACKED ${s.blocks.length - 1} · CLICK TO RETRY`, 72, 54);
        }

      /* --------------------------------------------------------------------
         10. Paper Glider (PLAY-03): Hold to Lift, Release to Glide
         -------------------------------------------------------------------- */
      } else if (mode === "glider") {
        const g = sim.glider;
        const gx = 72;
        if (g.started && !g.over) {
          g.dist += 0.35;
          g.vy += g.holding ? -0.26 : 0.19;
          g.vy = Math.max(-3.0, Math.min(3.0, g.vy));
          g.y += g.vy;
          g.trail.push({ x: gx, y: g.y });
          if (g.trail.length > 26) g.trail.shift();
          g.trail.forEach((pt) => (pt.x -= 2.2));

          if (g.y < 10 || g.y > H - 10) {
            g.over = true;
            if (Math.floor(g.dist) > g.best) {
              g.best = Math.floor(g.dist);
              localStorage.setItem("dz_glider_best", String(g.best));
            }
            playClick(260);
          }

          for (let i = g.gates.length - 1; i >= 0; i--) {
            const gt = g.gates[i];
            gt.x -= 2.25;
            if (Math.abs(gt.x - gx) < 8) {
              if (g.y < gt.gapY - gt.gapH / 2 + 4 || g.y > gt.gapY + gt.gapH / 2 - 4) {
                g.over = true;
                if (Math.floor(g.dist) > g.best) {
                  g.best = Math.floor(g.dist);
                  localStorage.setItem("dz_glider_best", String(g.best));
                }
                playClick(260);
              } else if (!gt.passed) {
                gt.passed = true;
                playClick(980);
              }
            }
            if (gt.x < -16) g.gates.splice(i, 1);
          }

          const lastX = g.gates.length ? g.gates[g.gates.length - 1].x : 0;
          if (lastX < W - 125) {
            g.gates.push({
              x: W + 20,
              gapY: 36 + Math.random() * 58,
              gapH: Math.max(36, 48 - g.dist * 0.03),
              passed: false,
            });
          }
        } else if (!g.started) {
          g.y = 66 + Math.sin(tSec * 2.4) * 8;
        }

        // Wind trail
        if (g.trail.length > 1) {
          ctx.strokeStyle = "rgba(114,184,137,0.45)";
          ctx.beginPath();
          g.trail.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
        }

        // Paper gates
        g.gates.forEach((gt) => {
          ctx.fillStyle = "rgba(232,229,220,0.22)";
          ctx.fillRect(gt.x - 4, 0, 8, gt.gapY - gt.gapH / 2);
          ctx.fillRect(gt.x - 4, gt.gapY + gt.gapH / 2, 8, H);
          ctx.fillStyle = "#e0b36a";
          ctx.fillRect(gt.x - 4, gt.gapY - gt.gapH / 2 - 2, 8, 2);
          ctx.fillRect(gt.x - 4, gt.gapY + gt.gapH / 2, 8, 2);
        });

        // Minimalist origami paper plane
        ctx.save();
        ctx.translate(gx, g.y);
        ctx.rotate(g.vy * 0.14);
        ctx.fillStyle = g.over ? "#e07b4f" : "#f2efe6";
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-7, -5);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = "#e8e5dc";
        ctx.fillText(`DIST ${Math.floor(g.dist)}m`, 12, 18);
        ctx.fillStyle = "rgba(232,229,220,0.48)";
        ctx.fillText(`BEST ${g.best}m`, 92, 18);
        if (!g.started) {
          ctx.fillStyle = "rgba(232,229,220,0.72)";
          ctx.fillText("▶ HOLD CLICK / SPACE TO GLIDE", 76, 62);
        } else if (g.over) {
          ctx.fillStyle = "#e07b4f";
          ctx.fillText(`FLEW ${Math.floor(g.dist)}m · CLICK TO RETRY`, 74, 62);
        }

      /* --------------------------------------------------------------------
         11. Brick Lab (PLAY-04): Mouse-Steered Brass Paddle Breakout
         -------------------------------------------------------------------- */
      } else if (mode === "brick") {
        const b = sim.brick;
        if (b.started && !b.over) {
          const bl = b.ball;
          bl.x += bl.vx;
          bl.y += bl.vy;
          if (bl.x < 10 || bl.x > W - 10) { bl.vx *= -1; playClick(620); }
          if (bl.y < 14) { bl.vy = Math.abs(bl.vy); playClick(620); }

          // Paddle bounce
          if (bl.vy > 0 && bl.y >= 109 && bl.y <= 118 && Math.abs(bl.x - b.paddleX) < 30) {
            bl.vy = -Math.abs(bl.vy);
            bl.vx = ((bl.x - b.paddleX) / 28) * 3.4;
            playClick(840);
          }

          // Brick hits
          let aliveCount = 0;
          for (const br of b.bricks) {
            if (!br.alive) continue;
            aliveCount++;
            if (bl.x > br.x - 3 && bl.x < br.x + br.w + 3 && bl.y > br.y - 3 && bl.y < br.y + br.h + 3) {
              br.alive = false;
              bl.vy *= -1;
              b.score += 10 * b.wave;
              if (b.score > b.best) {
                b.best = b.score;
                localStorage.setItem("dz_brick_best", String(b.best));
              }
              playClick(980);
              break;
            }
          }
          if (aliveCount === 0) {
            b.wave++;
            buildBrickWave(b.wave);
            serveBrick();
          }
          if (bl.y > H + 6) {
            b.over = true;
            b.started = false;
            playClick(260);
          }
        } else if (!b.started && !b.over) {
          b.ball.x = b.paddleX;
          b.ball.y = 105;
        }

        // Draw bricks
        b.bricks.forEach((br) => {
          if (!br.alive) return;
          ctx.fillStyle = br.col;
          ctx.fillRect(br.x, br.y, br.w, br.h);
        });

        // Brass paddle
        ctx.fillStyle = "#e0b36a";
        ctx.fillRect(b.paddleX - 28, 112, 56, 5);

        // Glowing ball
        ctx.fillStyle = "#f2efe6";
        ctx.beginPath();
        ctx.arc(b.ball.x, b.ball.y, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = "#e8e5dc";
        ctx.fillText(`SCORE ${b.score}`, 12, 15);
        ctx.fillStyle = "rgba(232,229,220,0.48)";
        ctx.fillText(`BEST ${b.best} · W${b.wave}`, 92, 15);
        if (!b.started) {
          ctx.fillStyle = b.over ? "#e07b4f" : "rgba(232,229,220,0.72)";
          ctx.fillText(b.over ? `SCORE ${b.score} · CLICK TO RETRY` : "▶ MOVE MOUSE · CLICK TO SERVE", 68, 82);
        }
      }
    }
    every60((now, steps) => {
      if (!onScreen || deskAway()) return;
      for (let i = 0; i < steps; i++) loop(now);
    });
  }

  /* ------------------------------------------------------------------------
     Interactive Fountain-Pen Scratchpad Sticky Note
     ------------------------------------------------------------------------ */
  function initDoodlePad() {
    const canvas = $("#doodle-canvas");
    const ctx = canvas.getContext("2d");
    let drawing = false;
    let lx = 0, ly = 0;

    function strokeColor() {
      return state.light === "night" ? "#e6dcc0" : "#2c2822";
    }

    // Subtle welcoming fountain-pen wave on load
    ctx.strokeStyle = "rgba(44, 40, 34, 0.32)";
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(22, 66);
    ctx.bezierCurveTo(46, 36, 74, 88, 102, 54);
    ctx.bezierCurveTo(116, 38, 128, 62, 136, 56);
    ctx.stroke();

    canvas.addEventListener("pointerdown", (e) => {
      e.stopPropagation(); // Draw instead of dragging sticky note
      drawing = true;
      const r = canvas.getBoundingClientRect();
      lx = ((e.clientX - r.left) / r.width) * canvas.width;
      ly = ((e.clientY - r.top) / r.height) * canvas.height;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!drawing) return;
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width;
      const y = ((e.clientY - r.top) / r.height) * canvas.height;
      ctx.strokeStyle = strokeColor();
      ctx.lineWidth = 1.7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(x, y);
      ctx.stroke();
      lx = x;
      ly = y;
    });

    const stop = () => (drawing = false);
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);

    $("#btn-doodle-clear").addEventListener("click", (e) => {
      e.stopPropagation();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      playPaperRustle();
    });
  }

  /* ------------------------------------------------------------------------
     Interactive Ceramic Espresso Cup (Sip / Refill)
     ------------------------------------------------------------------------ */
  function sipCoffee() {
    state.coffeeSips = (state.coffeeSips + 1) % 4;
    const liq = $("#coffee-liquid");
    const steam = $("#coffee-steam");
    if (state.coffeeSips === 0) {
      liq.style.transform = "scale(1)";
      liq.style.opacity = "1";
      steam.style.opacity = "1";
      playClick(620);
      showToast(t(DATA.ui.refillMsg));
    } else if (state.coffeeSips === 3) {
      liq.style.transform = "scale(0.55)";
      liq.style.opacity = "0.22";
      steam.style.opacity = "0";
      playClick(420);
      showToast(t(DATA.ui.sipMsg));
    } else {
      liq.style.transform = `scale(${1 - state.coffeeSips * 0.14})`;
      liq.style.opacity = `${1 - state.coffeeSips * 0.18}`;
      steam.style.opacity = `${1 - state.coffeeSips * 0.35}`;
      playClick(520);
      showToast(t(DATA.ui.sipMsg));
    }
  }

  /* ------------------------------------------------------------------------
     Draggable Physics + Click Micro-Actions (Cartridge / Cup / Ruler)
     ------------------------------------------------------------------------ */
  function monitorDropZone() {
    const r = $("#desk-monitor").getBoundingClientRect();
    return { left: r.left - 24, right: r.right + 24, top: r.top - 10, bottom: r.bottom + 36 };
  }

  function bindDraggable(item) {
    let active = false;
    let startX = 0, startY = 0;
    let origX = 0, origY = 0;
    let lastX = 0, lastY = 0, lastT = 0;
    let moved = 0;
    let zone = null; // measured once per drag: the monitor stays put meanwhile
    let overMonitor = false;
    const isOver = (e) =>
      e.clientX >= zone.left && e.clientX <= zone.right && e.clientY >= zone.top && e.clientY <= zone.bottom;

    item.el.addEventListener("pointerdown", (e) => {
      if (isMobile()) return; // Allow smooth native vertical touch scroll on mobile!
      if (e.target.closest("a, button, canvas, input, .blog-scroll")) return;
      e.stopPropagation();

      active = true;
      moved = 0;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      lastT = e.timeStamp;
      origX = item.x;
      origY = item.y;
      item.vx = item.vy = item.hand = 0;
      item.dragging = true;
      if (item.isCartridge) zone = monitorDropZone();
      overMonitor = false;

      bringToFront(item);
      item.el.classList.remove("settling");
      item.el.classList.add("dragging");
      item.el.setPointerCapture(e.pointerId);
      wakeDesk();
      playPaperRustle();
    });

    item.el.addEventListener("pointermove", (e) => {
      if (!active) return;
      const dx = (e.clientX - startX) / state.zoom;
      const dy = (e.clientY - startY) / state.zoom;
      moved += Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY);

      // Hand speed in px per 60 Hz step, smoothed across events.
      const steps = Math.max(e.timeStamp - lastT, 4) / STEP;
      const hx = (e.clientX - lastX) / state.zoom / steps;
      const hy = (e.clientY - lastY) / state.zoom / steps;
      item.vx += (hx * 0.7 - item.vx) * 0.5;
      item.vy += (hy * 0.7 - item.vy) * 0.5;
      item.hand += (hx * 0.7 - item.hand) * 0.35;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = e.timeStamp;

      item.x = origX + dx;
      item.y = origY + dy;

      if (item.isCartridge && isOver(e) !== overMonitor) {
        overMonitor = !overMonitor;
        $("#desk-monitor").classList.toggle("slot-ready", overMonitor);
        $("#slot-hint").textContent = overMonitor ? t(DATA.ui.releaseHint) : t(DATA.ui.dropHint);
      }
    });

    function finishDrag(e) {
      if (!active) return;
      active = false;
      item.dragging = false;
      if (e.timeStamp - lastT > 90) item.vx = item.vy = 0; // held still before letting go
      item.vx = clamp(item.vx, -38, 38);
      item.vy = clamp(item.vy, -38, 38);
      item.el.classList.remove("dragging");
      if (item.isCartridge) {
        $("#desk-monitor").classList.remove("slot-ready");
        $("#slot-hint").textContent = t(DATA.ui.dropHint);
      }

      if (item.isCartridge) {
        const cartId = item.el.dataset.cartId;
        if (moved < 8 || isOver(e)) {
          loadCartridge(cartId);
          return;
        }
      } else if (moved < 7 && item.id === "cup") {
        sipCoffee();
      } else if (moved < 7 && item.id === "ruler") {
        const angles = [0, -28, -45, 28];
        state.rulerAngleIdx = (state.rulerAngleIdx + 1) % angles.length;
        item.rot = angles[state.rulerAngleIdx];
        rest(item);
        $("#ruler-etch").textContent = `150 mm · ${item.rot}°`;
        item.el.classList.add("settling");
        applyTransform(item);
        setTimeout(() => item.el.classList.remove("settling"), 500);
        playClick(740);
        return;
      }
      wakeDesk();
    }

    item.el.addEventListener("pointerup", finishDrag);
    item.el.addEventListener("pointercancel", finishDrag);

    // Native tap actions on mobile (load cartridge & smooth-scroll to Monitor; sip espresso)
    if (item.isCartridge) {
      item.el.addEventListener("click", () => {
        if (!isMobile()) return;
        loadCartridge(item.el.dataset.cartId);
        const monEl = $("#desk-monitor");
        if (monEl) monEl.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    } else if (item.id === "cup") {
      item.el.addEventListener("click", () => {
        if (!isMobile()) return;
        sipCoffee();
      });
    }

    // Double-click any paper card to gently straighten it to 0°!
    if (!item.isCartridge && item.id !== "cup" && item.id !== "ruler") {
      item.el.addEventListener("dblclick", (e) => {
        if (e.target.closest("a, button, canvas")) return;
        e.stopPropagation();
        item.rot = 0;
        rest(item);
        item.el.classList.add("settling");
        applyTransform(item);
        setTimeout(() => item.el.classList.remove("settling"), 500);
        playPaperRustle();
      });
    }
  }

  /* Desk Pan with Inertia + Mouse-Wheel Zoom Around the Cursor */
  function initDeskPanAndZoom() {
    const vp = $("#desk-viewport");
    let sx = 0, sy = 0, ox = 0, oy = 0;
    let lastX = 0, lastY = 0, lastT = 0;

    vp.addEventListener("pointerdown", (e) => {
      if (isMobile()) return;
      if (e.target.closest(".desk-item")) return;
      view.held = true;
      view.vx = view.vy = 0;
      state.panX = view.x;
      state.panY = view.y;
      state.zoom = view.zoom;
      sx = lastX = e.clientX;
      sy = lastY = e.clientY;
      lastT = e.timeStamp;
      ox = state.panX;
      oy = state.panY;
      vp.classList.add("panning");
    });

    window.addEventListener("pointermove", (e) => {
      if (!view.held) return;
      state.panX = clamp(ox + (e.clientX - sx), ...PAN_X);
      state.panY = clamp(oy + (e.clientY - sy), ...PAN_Y);
      const steps = Math.max(e.timeStamp - lastT, 4) / STEP;
      view.vx += ((e.clientX - lastX) / steps - view.vx) * 0.5;
      view.vy += ((e.clientY - lastY) / steps - view.vy) * 0.5;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = e.timeStamp;
      wakeDesk(true);
    }, { passive: true });

    const release = (e) => {
      if (!view.held) return;
      view.held = false;
      if (e.timeStamp - lastT > 90 || calmMotion.matches) view.vx = view.vy = 0;
      vp.classList.remove("panning");
      wakeDesk(true);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);

    vp.addEventListener(
      "wheel",
      (e) => {
        if (isMobile()) return;
        const scrollEl = e.target.closest(".blog-scroll");
        if (scrollEl) {
          return; // Always allow smooth up/down wheel scrolling inside the Blog Bookshelf Vitrine
        }
        e.preventDefault();
        if (view.held) return;
        const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        const next = clamp(state.zoom * Math.exp(-delta * (e.ctrlKey ? 0.006 : 0.00055)), 0.66, 1.24);
        // Keep the point under the cursor where it is.
        const cx = e.clientX - window.innerWidth / 2;
        const cy = e.clientY - window.innerHeight / 2;
        const ratio = next / state.zoom;
        state.panX = clamp(cx - ratio * (cx - state.panX), ...PAN_X);
        state.panY = clamp(cy - ratio * (cy - state.panY), ...PAN_Y);
        state.zoom = next;
        view.vx = view.vy = 0;
        view.soft = false;
        wakeDesk(true);
      },
      { passive: false }
    );

    vp.addEventListener("dblclick", (e) => {
      if (isMobile()) return;
      if (!e.target.closest(".desk-item")) layoutDesk("tidy");
    });
  }

  /* ------------------------------------------------------------------------
     GitHub Live Star Sync
     ------------------------------------------------------------------------ */
  async function hydrateStars() {
    const key = "dz_desk_stars_v1";
    try {
      const cached = sessionStorage.getItem(key);
      if (cached) {
        state.liveStars = JSON.parse(cached);
        updateStarLabels();
        return;
      }
      const res = await fetch(`https://api.github.com/users/${DATA.profile.handle}/repos?per_page=30`);
      if (!res.ok) return;
      const list = await res.json();
      if (!Array.isArray(list)) return;
      const map = {};
      list.forEach((r) => {
        if (r && r.name) map[r.name] = r.stargazers_count || 0;
      });
      state.liveStars = map;
      sessionStorage.setItem(key, JSON.stringify(map));
      updateStarLabels();
    } catch {}
  }

  function updateStarLabels() {
    $$("[data-star]").forEach((el) => {
      const id = el.dataset.star;
      if (state.liveStars[id] !== undefined) el.textContent = `★ ${state.liveStars[id]}`;
    });
    renderMonitorScreen();
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function applyLight(mode) {
    state.light = mode;
    document.documentElement.setAttribute("data-light", mode);
    localStorage.setItem("dz_desk_light", mode);
    $("#btn-light").textContent = mode === "day" ? "☀" : "☾";
    window.dispatchEvent(new CustomEvent("dz-light-change", { detail: mode }));
  }

  function setLang(next) {
    if (next === state.lang || (next !== "en" && next !== "zh")) return;
    state.lang = next;
    localStorage.setItem("dz_desk_lang_v2", state.lang);
    playClick(760);
    renderStaticContent();
    window.dispatchEvent(new CustomEvent("dz-lang-change", { detail: state.lang }));
  }

  window.DESK_BRIDGE = {
    getLang: () => state.lang,
    getLight: () => state.light,
    setLang,
    toggleLight: () => {
      applyLight(state.light === "day" ? "night" : "day");
      playClick(540);
    },
    showToast,
    playClick,
    playPaperRustle,
    copyText,
  };

  function init() {
    applyLight(state.light);
    buildBrassRulerMarks();

    fitView();
    view.x = state.panX;
    view.y = state.panY;
    view.zoom = state.zoom;
    drawView();

    const initPos = computeTidyPositions();
    ["identity", "journey", "papers", "interests", "monitor", "blog", "eval", "ruler", "doodle", "cup"].forEach((id) => {
      const el = $(`[data-item="${id}"]`);
      if (el) {
        registerItem(id, el, initPos[id]);
        bindDraggable(items.get(id));
      }
    });

    buildCartridges();
    renderStaticContent();
    initMonitorCanvas();
    initDoodlePad();
    initDeskPanAndZoom();
    initDeskResize();
    const deferStars = () => hydrateStars();
    if ("requestIdleCallback" in window) {
      requestIdleCallback(deferStars, { timeout: 2200 });
    } else {
      setTimeout(deferStars, 1600);
    }

    // 3D Card Flip buttons
    $$("[data-flip]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const target = $(`#flip-${btn.dataset.flip}`);
        if (target) {
          target.classList.toggle("flipped");
          playPaperRustle();
        }
      });
    });

    $("#btn-tidy").addEventListener("click", () => layoutDesk("tidy"));
    $("#btn-scatter").addEventListener("click", () => layoutDesk("scatter"));
    $("#btn-eject").addEventListener("click", () => ejectCartridge(false));
    if ($("#slot-docked")) {
      $("#slot-docked").addEventListener("click", (e) => {
        e.stopPropagation();
        ejectCartridge(false);
      });
    }
    if ($("#btn-load-cu")) {
      $("#btn-load-cu").addEventListener("click", (e) => {
        e.stopPropagation();
        loadCartridge("computer-use");
      });
    }
    $("#btn-copy-email").addEventListener("click", () =>
      copyText(DATA.profile.email, t(DATA.ui.copiedEmail))
    );
    $$("[data-set-lang]").forEach((btn) => {
      btn.addEventListener("click", () => setLang(btn.dataset.setLang));
    });
    $("#btn-light").addEventListener("click", () => {
      applyLight(state.light === "day" ? "night" : "day");
      playClick(540);
    });
    $("#btn-sfx").addEventListener("click", () => {
      state.sfx = !state.sfx;
      $("#btn-sfx").classList.toggle("active", state.sfx);
      if (state.sfx) playClick(780);
      syncAmbientAudio();
    });

    // Arrow keys flip papers effortlessly (when Desk Platformer, Inspect Mode & Blog Reader are not active)
    window.addEventListener("keydown", (e) => {
      if (
        state.deskClimberActive ||
        deskAway()
      ) return;
      if (e.key === "ArrowRight") {
        state.paperIdx = (state.paperIdx + 1) % DATA.publications.length;
        playPaperRustle();
        renderPapers();
      } else if (e.key === "ArrowLeft") {
        state.paperIdx = (state.paperIdx - 1 + DATA.publications.length) % DATA.publications.length;
        playPaperRustle();
        renderPapers();
      }
    });

    initBareView();
    initDeskClimber();
    initSceneEngine();
    initWeatherSystem();
    initBrassLoupe();
    initBeijingClock();
  }

  /* ========================================================================
     SCENERY ONLY
     One click clears the desk away. The remaining buttons and the pointer fade once the visitor
     holds still, and any movement, key or tap brings them back.
     ======================================================================== */
  function labelBare() {
    const btn = $("#btn-bare");
    btn.title = t(DATA.ui.bareHint);
    btn.setAttribute("aria-label", t(isBare() ? DATA.ui.bareExit : DATA.ui.bareBtn));
    $("#bare-label").textContent = t(isBare() ? DATA.ui.bareExit : DATA.ui.bareBtn);
  }

  function initBareView() {
    const body = document.body;
    let timer = 0;
    const wake = () => {
      if (!isBare()) return;
      body.classList.remove("bare-still");
      clearTimeout(timer);
      timer = setTimeout(() => body.classList.add("bare-still"), 2400);
    };
    function setBare(on) {
      body.classList.toggle("bare", on);
      body.classList.remove("bare-still");
      clearTimeout(timer);
      $("#btn-bare").setAttribute("aria-pressed", String(on));
      labelBare();
      playPaperRustle();
      wake();
    }

    $("#btn-bare").addEventListener("click", () => setBare(!isBare()));
    window.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") wake(); }, { passive: true });
    window.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch" || !body.classList.contains("bare-still")) wake();
    }, { passive: true });
    // The first tap only brings the buttons back: waiting a moment keeps it from pressing one.
    // (Safari on a phone sends no click for a tap on empty space.)
    for (const end of ["pointerup", "pointercancel"]) {
      window.addEventListener(end, (e) => { if (e.pointerType === "touch") setTimeout(wake, 80); }, { passive: true });
    }
    window.addEventListener("keydown", (e) => {
      wake();
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || deskCovered()) return;
      if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.key.toLowerCase() === "h") setBare(!isBare());
      else if (e.key === "Escape" && isBare()) {
        e.stopImmediatePropagation(); // or it would also send the climber home
        setBare(false);
      }
    });
  }

  /* ========================================================================
     SCENE BRIDGE TO THREE.JS 3D BACKDROP ENGINE (scene3d.js)
     ======================================================================== */
  // On a phone the scene bar scrolls: keep the chosen one in view.
  function showActiveScene() {
    const btn = $("button[data-scene].active"), bar = btn?.parentElement;
    if (bar) bar.scrollTo({ left: btn.offsetLeft - (bar.clientWidth - btn.offsetWidth) / 2, behavior: "smooth" });
  }

  function initSceneEngine() {
    function applyScene(sc) {
      state.scene = sc;
      document.documentElement.setAttribute("data-scene", sc);
      localStorage.setItem("dz_desk_scene_v2", sc);
      $$("button[data-scene]").forEach((btn) =>
        btn.classList.toggle("active", btn.dataset.scene === sc)
      );
      showActiveScene();
      window.dispatchEvent(new CustomEvent("dz-scene-change", { detail: sc }));
    }

    $$("button[data-scene]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyScene(btn.dataset.scene);
        playClick(720);
      });
    });

    applyScene(state.scene);
  }

  /* Live Beijing Clock etched onto DZ-01 MONITOR top bezel */
  function initBeijingClock() {
    const el = $("#bj-clock");
    if (!el) return;
    function tick() {
      try {
        const str = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Shanghai",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date());
        el.textContent = `BJ ${str}`;
      } catch {
        el.textContent = "BJ LIVE";
      }
    }
    tick();
    setInterval(tick, 15000);
  }

  /* Draggable Brass Optical Loupe (CoT Rewriting & Hardware Spec X-Ray) */
  function initBrassLoupe() {
    const loupe = $("#brass-loupe");
    const btn = $("#btn-loupe");
    const tagEl = $("#loupe-tag");
    const txtEl = $("#loupe-text");
    let open = false;
    let lx = Math.round(window.innerWidth * 0.45);
    let ly = Math.round(window.innerHeight * 0.45);

    const SPEC_XRAY = {
      "cart-Orrery": {
        tag: "X-RAY // ORRERY",
        zh: "原生 macOS + <strong>18 套 3D VRM 桌宠</strong>，零厂商锁定，100% 本地记忆。",
        en: "Native macOS + <strong>18 bundled 3D VRM</strong> companions, zero lock-in, local-first.",
      },
      "cart-llm-dna": {
        tag: "X-RAY // LLM-DNA",
        zh: "<strong>68 模型 · 113,504 条记录</strong> · 192 维风格特征 · API 验真与跨厂商谱系。",
        en: "<strong>68 models · 113,504 records</strong> · 192 style features · API verification.",
      },
      "cart-zotero-ai-reader": {
        tag: "X-RAY // ZOTERO-AI",
        zh: "Zotero 7–11 块坐标溯源，<strong>点击页码直跳 PDF</strong> + 自动通读批注 Agent。",
        en: "Zotero 7–11 block-coord citations, <strong>click-to-PDF jump</strong> + annotate agent.",
      },
      "cart-llm-tank-arena": {
        tag: "X-RAY // TANK-ARENA",
        zh: "<strong>20 Hz 确定性引擎</strong> · 8–12 阶反弹弹道 · CoT 透视 · Elo 统计排名。",
        en: "<strong>20 Hz deterministic</strong> · 8–12 bounce ballistics · CoT X-Ray · Elo.",
      },
      "cart-OrbitTerm": {
        tag: "X-RAY // ORBITTERM",
        zh: "Rust PTY 引擎 <code>jupyterlab-pty-rs</code> · <strong>WS 帧数降 58 倍</strong> · 重启不断连。",
        en: "Rust PTY <code>jupyterlab-pty-rs</code> · <strong>58× fewer WS frames</strong> · persistent.",
      },
      "cart-macpulse": {
        tag: "X-RAY // MACPULSE",
        zh: "<strong>~3.3 MiB 原生 GUI + 1MB CLI + MCP Server</strong> · SIGSTOP 冻结 · APFS 透视。",
        en: "<strong>~3.3 MiB GUI + 1MB CLI + MCP</strong> · SIGSTOP freezer · APFS X-Ray.",
      },
      "cart-keep-climbing": {
        tag: "ARCADE // PLAY-01",
        zh: "支持<strong>跳出屏幕</strong>爬整张书桌：用论文、卡带与斜放直尺搭台阶。",
        en: "<strong>Breaks out onto desk</strong>: climb papers, cartridges & brass ruler ramps.",
      },
    };

    function place() {
      loupe.style.transform = `translate3d(${lx}px, ${ly}px, 0)`;
    }

    function inspectUnderLens() {
      const cx = lx + 41;
      const cy = ly + 41;
      let hitId = null;
      let bestZ = -1;
      items.forEach((it) => {
        if (it.el.classList.contains("loaded")) return;
        const r = it.el.getBoundingClientRect();
        if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom && it.z >= bestZ) {
          bestZ = it.z;
          hitId = it.id;
        }
      });

      const zh = state.lang === "zh";
      if (!hitId) {
        tagEl.textContent = "OPTICAL LOUPE";
        txtEl.innerHTML = zh
          ? "拖到任意卡片、论文或卡带上，透视底层细节与 CoT 改写"
          : "Drag over any card, paper, or cartridge to X-Ray details";
      } else if (hitId === "interests") {
        tagEl.textContent = zh ? "COT 改写透视 // 简洁 & 修正" : "COT REWRITING // X-RAY";
        txtEl.innerHTML = zh
          ? `<del>嗯先看一下左上角菜单，不对可能要先点设置再找导出…</del><br/><strong>→ [简洁/修正改写] 定位 [03] 并导出 CSV。</strong>`
          : `<del>Wait, let me check the top menu, actually maybe settings first…</del><br/><strong>→ [Rewritten CoT] Ground [03] & export CSV.</strong>`;
      } else if (hitId === "papers") {
        const pub = DATA.publications[state.paperIdx];
        tagEl.textContent = `PAPER // ${pub.year} · ${pub.venue}`;
        txtEl.innerHTML = `<strong>${t(pub.tag)}</strong> — ${t(pub.note)}`;
      } else if (hitId === "eval") {
        const evData = window.EVAL_LEADERBOARD_DATA;
        const cnt = evData?.models?.length || 26;
        tagEl.textContent = "X-RAY // AA-INDEX";
        txtEl.innerHTML = zh
          ? `<strong>${cnt} 个公开模型 · 6 维能力加权 AA-Index</strong>，纯聚合分数与速度前沿，零题目信息。`
          : `<strong>${cnt} public models · 6-pillar AA-Index</strong>, aggregate scores & speed frontier only.`;
      } else if (hitId === "blog") {
        const count = Array.isArray(window.BLOG_POSTS) ? window.BLOG_POSTS.length : 0;
        tagEl.textContent = `BLOG // ${count}`;
        txtEl.innerHTML = zh
          ? "博客封面入口列表：点击任意封面即可展开阅读。"
          : "Editorial blog list — click any cover card to read.";
      } else if (hitId === "identity") {
        tagEl.textContent = "PROFILE // ZHE DONG";
        txtEl.innerHTML = zh
          ? "点卡片右下角 <strong>↻ 翻面</strong>，可查看「最近在折腾」清单。"
          : "Click <strong>↻ Flip</strong> on the card to view the Lately notes.";
      } else if (hitId === "journey") {
        tagEl.textContent = "BACKGROUND // INDEX";
        txtEl.innerHTML = zh
          ? "点右上角 <strong>↻ 翻面</strong>，可查看 4 大公开研究方向。"
          : "Click <strong>↻ Flip</strong> to inspect the 4 research directions.";
      } else if (hitId === "cup") {
        tagEl.textContent = "ESPRESSO // PHYSICS";
        txtEl.innerHTML = zh
          ? "单击喝一口（可续杯）；小人踩上去会触发 <strong>浓缩咖啡超高弹射</strong>。"
          : "Click to sip or refill; acts as a <strong>high-bounce pad</strong> for the climber.";
      } else if (hitId === "ruler") {
        tagEl.textContent = "BRASS RULER // RAMP";
        txtEl.innerHTML = zh
          ? "单击旋转角度（<code>0° / -28° / -45° / 28°</code>），小人可沿斜坡跑上去。"
          : "Click to rotate (<code>0° / -28° / -45° / 28°</code>) as a real climbing ramp.";
      } else if (SPEC_XRAY[hitId]) {
        tagEl.textContent = SPEC_XRAY[hitId].tag;
        txtEl.innerHTML = zh ? SPEC_XRAY[hitId].zh : SPEC_XRAY[hitId].en;
      } else {
        tagEl.textContent = `INSPECT // ${hitId.toUpperCase()}`;
        txtEl.innerHTML = zh
          ? "可自由拖拽摆位，或点击/拖进显示器查看实时交互。"
          : "Draggable desk object — click or drop into DZ-01 Monitor.";
      }
    }

    btn.addEventListener("click", () => {
      open = !open;
      loupe.hidden = !open;
      btn.classList.toggle("active", open);
      if (open) {
        place();
        inspectUnderLens();
      }
      playClick(open ? 880 : 520);
    });

    let dragging = false;
    let sx = 0, sy = 0, ox = 0, oy = 0;
    loupe.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      dragging = true;
      sx = e.clientX;
      sy = e.clientY;
      ox = lx;
      oy = ly;
      loupe.classList.add("dragging");
      loupe.setPointerCapture(e.pointerId);
    });
    loupe.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      lx = Math.max(8, Math.min(window.innerWidth - 96, ox + (e.clientX - sx)));
      ly = Math.max(8, Math.min(window.innerHeight - 96, oy + (e.clientY - sy)));
      place();
      inspectUnderLens();
    });
    const endDrag = () => {
      dragging = false;
      loupe.classList.remove("dragging");
    };
    loupe.addEventListener("pointerup", endDrag);
    loupe.addEventListener("pointercancel", endDrag);
  }

  /* ========================================================================
     ATMOSPHERIC DESK WEATHER SYSTEM (Sunny / Rain / Snow / Breeze)
     Shifts window sunlight tint, draws subtle window rain/snow/ginkgo leaves,
     and feeds live wind force into the climber's terracotta scarf!
     ======================================================================== */
  function initWeatherSystem() {
    const canvas = $("#weather-canvas");
    const ctx = canvas.getContext("2d");
    let ww = window.innerWidth;
    let wh = window.innerHeight;
    let dpr = 1;

    function resize() {
      ww = window.innerWidth;
      wh = window.innerHeight;
      // Soft shapes gain nothing from full Retina resolution, and this layer covers the screen.
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(ww * dpr);
      canvas.height = Math.floor(wh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener("resize", resize);
    resize();

    const particles = [];
    const glassDrops = [];
    const splashes = [];
    let lightningFlash = 0;

    /* Shapes drawn once and stamped many times. */
    function sprite(size, paint) {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const g = c.getContext("2d");
      g.translate(size / 2, size / 2);
      paint(g, size / 2);
      return c;
    }
    const flakeSprite = sprite(64, (g, r) => {
      const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
      f.addColorStop(0, "rgba(255,255,255,1)");
      f.addColorStop(0.32, "rgba(246,250,255,0.72)");
      f.addColorStop(0.62, "rgba(228,242,255,0.26)");
      f.addColorStop(1, "rgba(228,242,255,0)");
      g.fillStyle = f;
      g.fillRect(-r, -r, r * 2, r * 2);
    });
    // A bead of water on glass: it flips the view, so it is dark above and bright below.
    const dropSprite = sprite(64, (g, r) => {
      const body = new Path2D();
      body.ellipse(0, 0, r * 0.52, r * 0.82, 0, 0, Math.PI * 2);
      const f = g.createLinearGradient(0, -r * 0.8, 0, r * 0.8);
      f.addColorStop(0, "rgba(18,26,38,0.42)");
      f.addColorStop(0.45, "rgba(150,176,200,0.12)");
      f.addColorStop(1, "rgba(255,255,255,0.58)");
      g.fillStyle = f;
      g.fill(body);
      g.lineWidth = 1.6;
      g.strokeStyle = "rgba(255,255,255,0.30)";
      g.stroke(body);
      g.fillStyle = "rgba(255,255,255,0.92)";
      g.beginPath();
      g.ellipse(-r * 0.17, -r * 0.36, r * 0.09, r * 0.17, 0.45, 0, Math.PI * 2);
      g.fill();
    });
    const leafShape = new Path2D("M0,-8 C4.6,-5 4.8,2.6 0,8 C-4.8,2.6 -4.6,-5 0,-8 Z");
    const leafVein = new Path2D("M0,-6.4 L0,9.6 M0,-2 L2.4,-4 M0,1 L-2.5,-1.2 M0,3.4 L2,1.4");

    function seedParticles(mode) {
      particles.length = 0;
      glassDrops.length = 0;
      splashes.length = 0;
      // The 3D world carries most of the weather now; this layer is the part in front of the desk.
      const count = mode === "rain" ? 120 : mode === "snow" ? 90 : mode === "breeze" ? 30 : 24;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * ww,
          y: Math.random() * wh,
          r: mode === "snow" ? 1.4 + Math.random() * 4.4 : 1.2 + Math.random() * 3.0,
          speed: 0.65 + Math.random() * 1.45,
          depth: mode === "rain" ? 0.5 + (i % 4) * 0.25 : 0.4 + Math.random() * 0.9,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.045,
        });
      }
      if (mode === "rain") {
        for (let i = 0; i < 24; i++) {
          glassDrops.push({
            x: Math.random() * ww,
            y: Math.random() * wh,
            r: 2.6 + Math.random() * 4.4,
            vy: 0.25 + Math.random() * 0.65,
            hold: Math.random() * 160,
            wobble: Math.random() * Math.PI * 2,
          });
        }
      }
    }

    // Only some places have weather. Elsewhere (in space, say) the buttons go away and it counts as
    // clear; the choice is kept, and comes back with the first scene that can use it.
    const OUTDOORS = ["kunpeng", "gta6", "board"];
    let chosen = "sunny";
    function chooseWeather(mode) {
      chosen = mode;
      localStorage.setItem("dz_desk_weather", mode);
      applyWeather();
    }
    function applyWeather() {
      const mode = OUTDOORS.includes(state.scene) ? chosen : "sunny";
      state.weather = mode;
      document.documentElement.setAttribute("data-weather", mode);
      state.wind = mode === "breeze" ? 1.65 : mode === "rain" ? 1.05 : mode === "snow" ? 0.35 : 0.45;
      $$("button[data-weather]").forEach((btn) =>
        btn.classList.toggle("active", btn.dataset.weather === mode)
      );
      window.dispatchEvent(new CustomEvent("dz-weather-change", { detail: mode }));
      seedParticles(mode);
      syncAmbientAudio();
    }

    $$("button[data-weather]").forEach((btn) => {
      btn.addEventListener("click", () => {
        chooseWeather(btn.dataset.weather);
        playClick(640);
      });
    });

    const urlWx = urlParams.get("weather");
    chooseWeather([urlWx, state.weather].find((w) => ["sunny", "rain", "snow", "breeze"].includes(w)) || "sunny");
    window.addEventListener("dz-scene-change", applyWeather);

    const RAIN_TINTS = {
      gta6: ["148,236,255", "255,186,214"],
    };
    const LEAF_TINTS = {
      gta6: ["rgba(255,198,128,0.80)", "rgba(255,142,172,0.80)"],
    };

    // Lightning strikes in the 3D world light up the desk at the same moment.
    window.addEventListener("dz-lightning", () => {
      if (state.weather === "rain") lightningFlash = 0.13;
    });

    let lastDraw = 0, blank = false;
    function drawWeather(now) {
      requestAnimationFrame(drawWeather);
      if (now - lastDraw < STEP - 4) return;
      // No weather and no sunlit dust in space, or at night on the sea: one clean sheet, then rest.
      const empty = state.weather === "sunny" && state.scene !== "board" && state.scene !== "gta6";
      if (empty && blank) { lastDraw = now; return; }
      blank = empty;
      const k = Math.min((now - (lastDraw || now)) / STEP, 4) * (calmMotion.matches ? 0.25 : 1);
      lastDraw = now;
      if (deskCovered()) return;
      const tSec = now * 0.001;
      const isNight = state.light === "night";
      const sc = state.scene;
      ctx.clearRect(0, 0, ww, wh);

      if (state.weather === "sunny") {
        if (empty) return;
        // Subtle sunlit dust motes drifting softly
        ctx.fillStyle = isNight ? "rgba(255,214,150,0.16)" : "rgba(255,250,235,0.28)";
        ctx.beginPath();
        particles.forEach((p) => {
          p.x += (Math.sin(tSec * 0.6 + p.phase) * 0.22 + 0.14) * k;
          p.y -= 0.12 * k;
          if (p.x > ww + 10) p.x = -10;
          if (p.y < -10) p.y = wh + 10;
          ctx.moveTo(p.x + p.r * 0.72, p.y);
          ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2);
        });
        ctx.fill();
      } else if (state.weather === "rain") {
        if (lightningFlash > 0.005) {
          ctx.fillStyle =
            sc === "gta6"
              ? `rgba(255,195,235,${lightningFlash.toFixed(3)})`
              : `rgba(210,232,255,${lightningFlash.toFixed(3)})`;
          ctx.fillRect(0, 0, ww, wh);
          lightningFlash *= Math.pow(0.84, k);
        }

        // Scene-tinted slanted rain, one stroke call per depth layer and tint
        particles.forEach((p) => {
          p.x -= 3.2 * p.speed * p.depth * k;
          p.y += 14.5 * p.speed * p.depth * k;
          if (p.y > wh + 32 || p.x < -32) {
            if (Math.random() < 0.2 && splashes.length < 28) {
              splashes.push({ x: Math.random() * ww, y: Math.random() * wh * 0.85, r: 1, a: 0.45 });
            }
            p.x = Math.random() * (ww + 220);
            p.y = -24 - Math.random() * 40;
          }
        });
        const tints = RAIN_TINTS[sc] || ["220,234,248"];
        for (let layer = 0; layer < 4; layer++) {
          const depth = 0.5 + layer * 0.25;
          tints.forEach((tint, ti) => {
            ctx.strokeStyle = `rgba(${tint},${(0.16 + depth * 0.26).toFixed(2)})`;
            ctx.lineWidth = 0.7 + depth * 0.7;
            ctx.beginPath();
            for (let i = layer; i < particles.length; i += 4) {
              const p = particles[i];
              if (tints.length > 1 && (p.phase > 3.1 ? 1 : 0) !== ti) continue;
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p.x - 6.5 * depth, p.y + 29 * depth);
            }
            ctx.stroke();
          });
        }

        // Beads of water that cling to the glass, then let go
        glassDrops.forEach((d) => {
          d.hold -= k;
          if (d.hold < 0) {
            d.y += d.vy * 3.2 * k;
            d.x += Math.sin(tSec * 1.4 + d.wobble) * 0.12 * k;
            if (d.hold < -90) d.hold = Math.random() * 260;
          }
          if (d.y > wh + 16) {
            d.y = Math.random() * wh * 0.3;
            d.x = Math.random() * ww;
          }
          const size = d.r * 2.7;
          ctx.drawImage(dropSprite, d.x - size / 2, d.y - size / 2, size, size);
        });

        // Tiny rain impact splash rings
        ctx.lineWidth = 0.9;
        for (let i = splashes.length - 1; i >= 0; i--) {
          const sp = splashes[i];
          sp.r += 0.65 * k;
          sp.a *= Math.pow(0.88, k);
          ctx.strokeStyle = `rgba(225,240,255,${sp.a.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, sp.r * 1.6, sp.r * 0.55, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (sp.a < 0.04) splashes.splice(i, 1);
        }
      } else if (state.weather === "snow") {
        // Multi-depth luminous bokeh snowflakes (the frosted corners are CSS)
        particles.forEach((p) => {
          p.x += (Math.sin(tSec * 0.95 + p.phase) * 0.85 * p.depth - 0.35) * k;
          p.y += 1.05 * p.speed * p.depth * k;
          if (p.y > wh + 14) { p.y = -14; p.x = Math.random() * ww; }
          if (p.x < -14) p.x = ww + 14;
          if (p.x > ww + 14) p.x = -14;
          const size = p.r * p.depth * 3.4;
          ctx.globalAlpha = Math.min(1, 0.5 + p.depth * 0.38);
          ctx.drawImage(flakeSprite, p.x - size / 2, p.y - size / 2, size, size);
        });
        ctx.globalAlpha = 1;
      } else if (state.weather === "breeze") {
        if (Math.random() < 0.004 * k) playWindChime();

        // Delicate translucent sweeping wind streamlines
        for (let s = 0; s < 3; s++) {
          const sy = wh * (0.22 + s * 0.28) + Math.sin(tSec * 0.9 + s * 2.1) * 28;
          const sx = ((tSec * (220 + s * 60) + s * 420) % (ww + 520)) - 260;
          const grad = ctx.createLinearGradient(sx - 180, sy, sx + 120, sy);
          grad.addColorStop(0, "rgba(255,248,232,0)");
          grad.addColorStop(0.5, sc === "gta6" ? "rgba(255,204,172,0.28)" : "rgba(248,244,228,0.22)");
          grad.addColorStop(1, "rgba(255,248,232,0)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx - 180, sy);
          ctx.quadraticCurveTo(sx - 30, sy - 22, sx + 120, sy + 8);
          ctx.stroke();
        }

        // Scene-matched leaves tumbling across the viewport, turning edge-on as they spin
        const tints = LEAF_TINTS[sc] || ["rgba(238,192,98,0.78)", "rgba(224,142,76,0.78)"];
        ctx.strokeStyle = "rgba(90,44,16,0.30)";
        ctx.lineWidth = 0.6;
        particles.forEach((p) => {
          p.x += (2.35 * p.speed + Math.sin(tSec * 1.2 + p.phase) * 0.55) * k;
          p.y += (0.72 * p.speed + Math.cos(tSec * 1.5 + p.phase) * 0.45) * k;
          p.rot += p.vRot * 1.4 * k;
          if (p.x > ww + 24 || p.y > wh + 24) {
            p.x = -24;
            p.y = Math.random() * wh * 0.8;
          }
          const turn = Math.cos(tSec * (1.1 + p.speed * 0.8) + p.phase);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(p.depth * (0.25 + 0.75 * Math.abs(turn)), p.depth);
          ctx.fillStyle = tints[p.phase > 3 ? 1 : 0];
          ctx.fill(leafShape);
          ctx.stroke(leafVein);
          ctx.restore();
        });
      }
    }

    requestAnimationFrame(drawWeather);
  }

  /* ========================================================================
     THE BREAKOUT DESK PLATFORMER — "Keep Climbing Across Your Real Desk!"
     - Little ink climber leaps right out of DZ-01 MONITOR onto real desk cards
     - Every paper, cartridge, monitor & vellum note is a real solid platform
     - Riding a card you drag moves the climber like an elevator!
     - Rotated 150mm Brass Ruler works as a real angled climbing ramp!
     - Steaming Espresso Cup works as a high-bounce spring pad (+CAFFEINE!)
     - Flowing Verlet terracotta scarf grows longer with every summit reached!
     ======================================================================== */
  function initDeskClimber() {
    const canvas = $("#climber-canvas");
    const ctx = canvas.getContext("2d");
    const hud = $("#climb-hud");
    const btnClimb = $("#btn-climb");
    const btnExit = $("#btn-climb-exit");
    const btnBreakout = $("#btn-breakout");

    let cw = Math.max(window.innerWidth, DESK_W + 80);
    let ch = Math.max(window.innerHeight, DESK_H + 120);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      cw = Math.max(window.innerWidth, DESK_W + 80);
      ch = Math.max(window.innerHeight, DESK_H + 120);
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener("resize", resize);
    resize();

    const keys = { left: false, right: false };
    const prevItemPos = new Map();

    const player = {
      mode: "roam", // "roam" (alive on load!) | "play" (Summit game) | "off"
      x: 520,
      y: 22,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      standingOnId: null,
      coyote: 0,
      jumpsLeft: 2,
      runPhase: 0,
      squashX: 1,
      squashY: 1,
      scarfLen: 8,
      scarf: [],
      footprints: [],
      sparks: [],
      floatTexts: [],
      planes: [],
      stars: [],
      summit: { x: 220, y: 54 },
      starsCollected: 0,
      summits: 0,
      altitude: 0,
      best: Number(localStorage.getItem("dz_desk_climb_best") || 0),
      // Autonomous roaming AI state
      ai: {
        waitTimer: 1.1,
        targetPlatId: null,
        targetX: 560,
        targetY: 344,
        wantJump: false,
        midairJumpDelay: 0,
        visited: [],
      },
    };

    function resetScarf(x, y) {
      player.scarf = [];
      for (let i = 0; i < player.scarfLen; i++) {
        player.scarf.push({ x, y });
      }
    }

    function spawnSparks(x, y, col, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.4 + Math.random() * 3.6;
        player.sparks.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1.2,
          a: 1,
          r: 1.8 + Math.random() * 2.2,
          col,
        });
      }
    }

    function addFloatText(x, y, text, col = "#b84a2c") {
      player.floatTexts.push({ x, y, text, col, a: 1 });
    }

    function spawnGoals() {
      const ox = Math.max(24, Math.round((window.innerWidth - DESK_W) / 2));
      const oy = Math.max(38, Math.round((window.innerHeight - DESK_H) / 2));
      const spots = [
        { x: ox + 590, y: oy + 12 },
        { x: ox + 200, y: oy + 260 },
        { x: ox + 560, y: oy + 322 },
        { x: ox + 980, y: oy + 498 },
        { x: ox + 1380, y: oy + 10 },
      ];
      player.stars = spots.map((s, i) => ({
        x: s.x + (Math.random() - 0.5) * 40,
        y: s.y,
        got: false,
        phase: i * 1.1,
      }));
      const summitXs = [ox + 190, ox + 600, ox + 1020, ox + 1388];
      player.summit = {
        x: summitXs[player.summits % summitXs.length],
        y: Math.max(58, oy + 4),
      };
    }

    function updateHud() {
      $("#climb-alt").textContent = `ALT ${player.altitude}m`;
      $("#climb-best").textContent = `BEST ${player.best}m`;
      $("#climb-stars").textContent = `✦ ${player.starsCollected}`;
    }

    function initRoam() {
      player.mode = "roam";
      state.deskClimberActive = false;
      hud.hidden = true;
      btnClimb.classList.remove("active");
      const papers = items.get("papers");
      player.x = papers ? papers.x + 170 : cw * 0.45;
      player.y = papers ? papers.y - 24 : 80;
      player.vx = 1.2;
      player.vy = -2.5;
      player.facing = 1;
      player.scarfLen = 8;
      resetScarf(player.x, player.y);
      prevItemPos.clear();
      items.forEach((it) => prevItemPos.set(it.id, { x: it.x, y: it.y }));
    }

    function startClimber() {
      player.mode = "play";
      state.deskClimberActive = true;
      hud.hidden = false;
      btnClimb.classList.add("active");

      // Launch right out of the DZ-01 MONITOR screen in a playful arc!
      const mon = items.get("monitor");
      player.x = mon ? mon.x + 180 : cw * 0.65;
      player.y = mon ? mon.y + 115 : ch * 0.3;
      player.vx = -4.6;
      player.vy = -7.8;
      player.facing = -1;
      player.grounded = false;
      player.standingOnId = null;
      player.jumpsLeft = 2;
      player.footprints = [];
      player.sparks = [];
      player.floatTexts = [];
      player.altitude = 0;
      player.starsCollected = 0;
      player.summits = 0;
      player.scarfLen = 8;
      resetScarf(player.x, player.y);
      spawnGoals();
      spawnSparks(player.x, player.y, "#e0b36a", 18);
      playClick(980);
      updateHud();

      prevItemPos.clear();
      items.forEach((it) => prevItemPos.set(it.id, { x: it.x, y: it.y }));
    }

    function stopClimber() {
      // Return gracefully to quiet autonomous desk roaming (zero HUD!)
      player.mode = "roam";
      state.deskClimberActive = false;
      hud.hidden = true;
      btnClimb.classList.remove("active");
      keys.left = false;
      keys.right = false;
      player.ai.waitTimer = 0.8;
      player.ai.targetPlatId = null;
      playClick(480);
    }

    function jump(silent = false) {
      if (player.mode === "off") return;
      if (player.coyote > 0 || player.jumpsLeft > 0) {
        const isFirst = player.coyote > 0 || player.jumpsLeft === 2;
        player.vy = isFirst ? -9.8 : -8.8;
        player.grounded = false;
        player.standingOnId = null;
        player.coyote = 0;
        player.jumpsLeft = isFirst ? 1 : 0;
        player.squashX = 0.76;
        player.squashY = 1.28;
        spawnSparks(player.x, player.y, isFirst ? "#b84a2c" : "#e0b36a", isFirst ? 5 : 9);
        if (!silent) playClick(isFirst ? 760 : 1040);
      }
    }

    btnClimb.addEventListener("click", () => {
      if (state.deskClimberActive) stopClimber();
      else startClimber();
    });
    btnExit.addEventListener("click", stopClimber);
    btnBreakout.addEventListener("click", (e) => {
      e.stopPropagation();
      startClimber();
    });

    // Launch a real origami paper airplane from the yellow Scratchpad across the desk!
    $("#btn-fly-plane").addEventListener("click", (e) => {
      e.stopPropagation();
      const pad = items.get("doodle");
      const sx = pad ? pad.x + 110 : 240;
      const sy = pad ? pad.y + 40 : 600;
      player.planes.push({
        x: sx,
        y: sy,
        vx: 5.4,
        vy: -3.2,
        t: 0,
        trail: [],
      });
      playPaperRustle();
      playClick(960);
    });

    window.addEventListener("keydown", (e) => {
      if (
        !state.deskClimberActive ||
        deskAway()
      ) return;
      const k = e.key.toLowerCase();
      if (k === "a" || e.key === "ArrowLeft") {
        e.preventDefault();
        keys.left = true;
      } else if (k === "d" || e.key === "ArrowRight") {
        e.preventDefault();
        keys.right = true;
      } else if (k === "w" || e.key === "ArrowUp" || e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) jump();
      } else if (e.key === "Escape") {
        stopClimber();
      }
    });

    window.addEventListener("keyup", (e) => {
      const k = e.key.toLowerCase();
      if (k === "a" || e.key === "ArrowLeft") keys.left = false;
      if (k === "d" || e.key === "ArrowRight") keys.right = false;
    });

    /* Compute live collision segments for all visible physical desk objects */
    function getDeskPlatforms() {
      const plats = [];
      items.forEach((it) => {
        if (it.el.classList.contains("loaded")) return;
        const { w, h } = it;
        if (w < 10 || h < 10) return;

        if (it.id === "ruler") {
          // True rotated slope ramp along top edge of the 150mm Brass Ruler!
          const rad = (it.rot * Math.PI) / 180;
          const cx = it.x + w / 2;
          const cy = it.y + h / 2;
          const halfW = w / 2;
          const topOff = -h / 2;
          const c = Math.cos(rad);
          const s = Math.sin(rad);
          const ax = cx + (-halfW) * c - topOff * s;
          const ay = cy + (-halfW) * s + topOff * c;
          const bx = cx + halfW * c - topOff * s;
          const by = cy + halfW * s + topOff * c;
          const x1 = Math.min(ax, bx);
          const x2 = Math.max(ax, bx);
          const y1 = ax <= bx ? ay : by;
          const y2 = ax <= bx ? by : ay;
          plats.push({ id: it.id, x1, y1, x2, y2, type: "ramp" });
        } else if (it.id === "cup") {
          // Ceramic Espresso Cup acts as a high-bounce trampoline!
          plats.push({
            id: it.id,
            x1: it.x + 14,
            y1: it.y + 18,
            x2: it.x + w - 14,
            y2: it.y + 18,
            type: "bounce",
          });
        } else {
          // Flat top surface of papers, monitor, cartridges, vellum, doodle pad
          plats.push({
            id: it.id,
            x1: it.x + 4,
            y1: it.y + 2,
            x2: it.x + w - 4,
            y2: it.y + 2,
            type: "flat",
          });
        }
      });
      return plats;
    }

    let plats = [];

    function updateClimber(tSec) {
      const isPlay = player.mode === "play";

      // 1. Carry climber smoothly if user drags the card it's standing on!
      if (player.grounded && player.standingOnId) {
        const host = items.get(player.standingOnId);
        const prev = prevItemPos.get(player.standingOnId);
        if (host && prev) {
          player.x += host.x - prev.x;
          player.y += host.y - prev.y;
        }
      }
      items.forEach((it) => {
        const prev = prevItemPos.get(it.id);
        if (prev) {
          prev.x = it.x;
          prev.y = it.y;
        } else prevItemPos.set(it.id, { x: it.x, y: it.y });
      });

      plats = getDeskPlatforms();

      // 2. Horizontal control: Manual keyboard in "play" mode, or Autonomous AI Hopping in "roam" mode!
      if (isPlay) {
        const accel = player.grounded ? 0.85 : 0.55;
        const maxSpd = 4.6;
        if (keys.left) {
          player.vx = Math.max(-maxSpd, player.vx - accel);
          player.facing = -1;
        } else if (keys.right) {
          player.vx = Math.min(maxSpd, player.vx + accel);
          player.facing = 1;
        } else {
          player.vx *= player.grounded ? 0.78 : 0.92;
        }
      } else {
        // Ballistic Roaming Companion AI — NEVER gets stuck!
        // Strolls casually on current card, then launches an exact parabolic arc onto another desk component.
        const ai = player.ai;
        if (player.grounded) {
          ai.waitTimer -= 0.016;
          // Gentle casual stroll along current card while waiting
          const hostPlat = plats.find((p) => p.id === player.standingOnId);
          if (hostPlat && ai.waitTimer > 0.55) {
            const margin = 18;
            if (player.x < hostPlat.x1 + margin) player.facing = 1;
            else if (player.x > hostPlat.x2 - margin) player.facing = -1;
            player.vx += (player.facing * 1.15 - player.vx) * 0.14;
          } else {
            player.vx *= 0.8;
          }

          if (ai.waitTimer <= 0 && plats.length > 1) {
            const pool = plats.filter((p) => p.id !== player.standingOnId);
            const fresh = pool.filter((p) => !ai.visited.includes(p.id));
            const pickList = fresh.length ? fresh : pool;
            const chosen = pickList[Math.floor(Math.random() * pickList.length)];
            if (chosen) {
              const tx = chosen.x1 + (chosen.x2 - chosen.x1) * (0.25 + Math.random() * 0.5);
              const ty = (chosen.y1 + chosen.y2) / 2;
              const g = 0.42;
              const apexY = Math.max(28, Math.min(player.y, ty) - 56 - Math.random() * 28);
              const tUp = Math.sqrt(Math.max(4, 2 * (player.y - apexY) / g));
              const tDown = Math.sqrt(Math.max(4, 2 * Math.max(10, ty - apexY) / g));
              const totalT = Math.max(18, tUp + tDown);

              player.vy = -g * tUp;
              player.vx = Math.max(-7.2, Math.min(7.2, (tx - player.x) / totalT));
              player.facing = tx >= player.x ? 1 : -1;
              player.grounded = false;
              player.standingOnId = null;
              player.squashX = 0.78;
              player.squashY = 1.24;
              spawnSparks(player.x, player.y, "#b84a2c", 4);

              ai.targetPlatId = chosen.id;
              ai.visited.push(chosen.id);
              if (ai.visited.length > 5) ai.visited.shift();
              ai.waitTimer = 1.7 + Math.random() * 1.8;
            }
          }
        }
      }

      // Gravity & movement (Rain umbrella gives gentle Mary-Poppins slow-glide descent!)
      const prevY = player.y;
      const hasUmbrella = state.weather === "rain";
      const grav = hasUmbrella && player.vy > 0 ? 0.16 : 0.42;
      const maxFall = hasUmbrella ? 3.8 : 13.5;
      player.vy = Math.min(maxFall, player.vy + grav);
      player.x += player.vx;
      player.y += player.vy;

      // Soft horizontal screen bounds
      if (player.x < 16) { player.x = 16; player.vx = 0; }
      if (player.x > cw - 16) { player.x = cw - 16; player.vx = 0; }

      // 3. One-way platform & angled brass ramp collisions!
      const wasGrounded = player.grounded;
      player.grounded = false;
      player.standingOnId = null;

      if (player.vy >= -0.6) {
        for (const p of plats) {
          if (player.x + 6 >= p.x1 && player.x - 6 <= p.x2) {
            const frac = p.x2 === p.x1 ? 0 : Math.max(0, Math.min(1, (player.x - p.x1) / (p.x2 - p.x1)));
            const surfY = p.y1 + (p.y2 - p.y1) * frac;
            const tol = p.type === "ramp" ? 13 : 9;
            if (prevY <= surfY + tol && player.y >= surfY - 3) {
              if (p.type === "bounce") {
                player.y = surfY;
                player.vy = -12.4;
                player.jumpsLeft = 2;
                player.squashX = 0.72;
                player.squashY = 1.35;
                spawnSparks(player.x, player.y, "#d69e66", 12);
                if (isPlay) {
                  addFloatText(player.x, player.y - 24, t(DATA.ui.caffeineBoost), "#b84a2c");
                  playClick(1120);
                }
                break;
              }
              player.y = surfY;
              player.vy = 0;
              player.grounded = true;
              player.standingOnId = p.id;
              player.coyote = 7;
              player.jumpsLeft = 2;
              if (!wasGrounded) {
                player.squashX = 1.24;
                player.squashY = 0.78;
                spawnSparks(
                  player.x,
                  player.y,
                  state.weather === "snow" ? "#ffffff" : "#8b8579",
                  state.weather === "snow" ? 7 : 3
                );
                if (!isPlay && p.id === player.ai.targetPlatId) {
                  player.ai.targetPlatId = null;
                  player.ai.waitTimer = 1.4 + Math.random() * 1.8;
                }
              }
              break;
            }
          }
        }
      }

      // Desk safety bottom edge
      const oyBase = Math.max(38, Math.round((window.innerHeight - DESK_H) / 2));
      const deskFloor = Math.max(window.innerHeight - 72, oyBase + DESK_H + 16);
      if (!player.grounded && player.y >= deskFloor) {
        player.y = deskFloor;
        player.vy = 0;
        player.grounded = true;
        player.standingOnId = null;
        player.coyote = 7;
        player.jumpsLeft = 2;
        if (!isPlay) {
          player.ai.targetPlatId = null;
          player.ai.waitTimer = 0.4;
        }
      }
      if (!player.grounded && player.coyote > 0) player.coyote--;

      // Squash & stretch recovery + footprints
      player.squashX += (1 - player.squashX) * 0.22;
      player.squashY += (1 - player.squashY) * 0.22;
      if (player.grounded && Math.abs(player.vx) > 0.6) {
        player.runPhase += Math.abs(player.vx) * 0.12;
        if (Math.random() < 0.22) {
          player.footprints.push({ x: player.x, y: player.y - 1, a: 0.42 });
          if (player.footprints.length > 26) player.footprints.shift();
        }
      }

      // Summit & Stars logic ONLY in interactive Play mode
      if (isPlay) {
        const elev = Math.max(0, Math.round((deskFloor - player.y) * 0.35)) + player.summits * 100 + player.starsCollected * 25;
        if (elev > player.altitude) {
          player.altitude = elev;
          if (player.altitude > player.best) {
            player.best = player.altitude;
            localStorage.setItem("dz_desk_climb_best", String(player.best));
          }
          updateHud();
        }

        player.stars.forEach((st) => {
          if (st.got) return;
          const sy = st.y + Math.sin(tSec * 2.8 + st.phase) * 5;
          if (Math.hypot(player.x - st.x, player.y - 11 - sy) < 22) {
            st.got = true;
            player.starsCollected++;
            spawnSparks(st.x, sy, "#d4a24c", 14);
            addFloatText(st.x, sy - 10, "+25m ✦", "#c28e3d");
            playClick(980);
            updateHud();
          }
        });

        const sumY = player.summit.y + Math.sin(tSec * 2.2) * 5;
        if (Math.hypot(player.x - player.summit.x, player.y - 11 - sumY) < 28) {
          player.summits++;
          player.scarfLen = Math.min(18, player.scarfLen + 2);
          while (player.scarf.length < player.scarfLen) {
            const tail = player.scarf[player.scarf.length - 1] || { x: player.x, y: player.y };
            player.scarf.push({ x: tail.x, y: tail.y });
          }
          spawnSparks(player.summit.x, sumY, "#b84a2c", 22);
          spawnSparks(player.summit.x, sumY, "#e0b36a", 16);
          addFloatText(player.summit.x, sumY - 12, t(DATA.ui.summitReached), "#b84a2c");
          playClick(1240);
          spawnGoals();
          updateHud();
        }
      }

      // 4. Update Verlet Flowing Terracotta Scarf (reacts to live desk Weather wind!)
      const neckX = player.x - player.facing * 2;
      const neckY = player.y - 14;
      if (player.scarf.length) {
        player.scarf[0].x = neckX;
        player.scarf[0].y = neckY;
        for (let i = 1; i < player.scarf.length; i++) {
          const prev = player.scarf[i - 1];
          const cur = player.scarf[i];
          const windPush = state.weather === "breeze" ? state.wind : -player.facing * state.wind;
          cur.x += windPush;
          cur.y += 0.24 + Math.sin(tSec * 6.5 + i * 0.7) * (0.2 + state.wind * 0.14);
          const dx = cur.x - prev.x;
          const dy = cur.y - prev.y;
          const d = Math.hypot(dx, dy) || 1;
          const seg = 4.2;
          if (d > seg) {
            cur.x = prev.x + (dx / d) * seg;
            cur.y = prev.y + (dy / d) * seg;
          }
        }
      }

    }

    /* -------------------- RENDER DESK PLATFORMER LAYER -------------------- */
    function drawClimber(tSec) {
      const isPlay = player.mode === "play";
      ctx.clearRect(0, 0, cw, ch);
      const isNight = state.light === "night";
      const inkCol = isNight ? "#f0ece3" : "#1e1d1a";
      const accentCol = isNight ? "#df7451" : "#b84a2c";

      // Subtle highlight line along top edge of ramp / bounce pads ONLY in interactive Play mode
      if (isPlay) {
        plats.forEach((p) => {
          if (p.type === "ramp" || p.type === "bounce") {
            ctx.strokeStyle = p.type === "bounce" ? "rgba(214,158,102,0.55)" : "rgba(184,74,44,0.45)";
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(p.x1, p.y1);
            ctx.lineTo(p.x2, p.y2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        });
      }

      // Tiny ink footprints
      for (let i = player.footprints.length - 1; i >= 0; i--) {
        const fp = player.footprints[i];
        fp.a *= 0.985;
        ctx.fillStyle = inkCol;
        ctx.globalAlpha = fp.a;
        ctx.fillRect(fp.x - 1.5, fp.y, 3, 1.5);
        if (fp.a < 0.03) player.footprints.splice(i, 1);
      }
      ctx.globalAlpha = 1;

      if (isPlay) {
        // Origami collectible stars (✦)
        player.stars.forEach((st) => {
          if (st.got) return;
          const sy = st.y + Math.sin(tSec * 2.8 + st.phase) * 5;
          ctx.save();
          ctx.translate(st.x, sy);
          ctx.rotate(Math.sin(tSec * 2 + st.phase) * 0.25);
          ctx.fillStyle = "#d4a24c";
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
            ctx.lineTo(Math.cos(a + Math.PI / 4) * 2.6, Math.sin(a + Math.PI / 4) * 2.6);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });

        // Summit Beacon (▲ SUMMIT)
        const sumY = player.summit.y + Math.sin(tSec * 2.2) * 5;
        ctx.save();
        ctx.translate(player.summit.x, sumY);
        ctx.strokeStyle = accentCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 14 + Math.sin(tSec * 3) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = accentCol;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(7, 5);
        ctx.lineTo(-7, 5);
        ctx.closePath();
        ctx.fill();
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText("SUMMIT", 0, -18);
        ctx.restore();
      }

      // Draw Flowing Terracotta Scarf
      if (player.scarf.length > 1) {
        ctx.strokeStyle = accentCol;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < player.scarf.length; i++) {
          ctx.lineWidth = Math.max(1.5, 4.2 * (1 - i / (player.scarf.length + 2)));
          ctx.beginPath();
          ctx.moveTo(player.scarf[i - 1].x, player.scarf[i - 1].y);
          ctx.lineTo(player.scarf[i].x, player.scarf[i].y);
          ctx.stroke();
        }
      }

      // Draw Minimalist Hand-Drawn Ink Climber
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.scale(player.squashX, player.squashY);

      // Soft contact shadow on paper
      if (player.grounded) {
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Legs
      const stride = player.grounded && Math.abs(player.vx) > 0.5 ? Math.sin(player.runPhase) * 4 : player.grounded ? 0 : 2.5;
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-2, -7);
      ctx.lineTo(-2 - stride, -1);
      ctx.moveTo(2, -7);
      ctx.lineTo(2 + stride, -1);
      ctx.stroke();

      // Cloak / Body (with subtle 1px paper halo so climber pops over dark monitor & cartridges too!)
      ctx.fillStyle = inkCol;
      ctx.strokeStyle = isNight ? "rgba(24,23,21,0.85)" : "rgba(252,250,245,0.88)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(6, -6);
      ctx.lineTo(-6, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Head + tiny glowing eye dot
      ctx.beginPath();
      ctx.arc(0, -19, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isNight ? "#181715" : "#fcfaf5";
      ctx.beginPath();
      ctx.arc(player.facing * 2, -19.5, 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Tiny terracotta Japanese paper umbrella when raining!
      if (state.weather === "rain") {
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(player.facing * 3, -12);
        ctx.lineTo(player.facing * 3, -31);
        ctx.stroke();
        ctx.fillStyle = accentCol;
        ctx.beginPath();
        ctx.arc(player.facing * 3, -27, 12, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isNight ? "#f0ece3" : "#fcfaf5";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();

      // Flying Origami Paper Airplanes launched from Scratchpad!
      for (let i = player.planes.length - 1; i >= 0; i--) {
        const pl = player.planes[i];
        pl.t += 0.025;
        pl.vy += 0.035 - Math.sin(pl.t * 2.2) * 0.06;
        pl.x += pl.vx;
        pl.y += pl.vy;
        pl.trail.push({ x: pl.x, y: pl.y });
        if (pl.trail.length > 28) pl.trail.shift();

        if (pl.trail.length > 1) {
          ctx.strokeStyle = isNight ? "rgba(240,236,227,0.35)" : "rgba(60,54,46,0.28)";
          ctx.setLineDash([3, 4]);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          pl.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
          ctx.setLineDash([]);
        }

        const ang = Math.atan2(pl.vy, pl.vx);
        ctx.save();
        ctx.translate(pl.x, pl.y);
        ctx.rotate(ang);
        ctx.fillStyle = "#f7efcc";
        ctx.strokeStyle = "rgba(60,52,34,0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-9, -7);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-9, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (pl.x > cw + 60 || pl.y < -60 || pl.y > ch + 60) {
          player.planes.splice(i, 1);
        }
      }

      // Sparks & floating texts
      for (let i = player.sparks.length - 1; i >= 0; i--) {
        const sp = player.sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.12;
        sp.a *= 0.92;
        ctx.globalAlpha = sp.a;
        ctx.fillStyle = sp.col;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
        if (sp.a < 0.04) player.sparks.splice(i, 1);
      }

      for (let i = player.floatTexts.length - 1; i >= 0; i--) {
        const ft = player.floatTexts[i];
        ft.y -= 0.7;
        ft.a *= 0.965;
        ctx.globalAlpha = ft.a;
        ctx.fillStyle = ft.col;
        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(ft.text, ft.x, ft.y);
        if (ft.a < 0.04) player.floatTexts.splice(i, 1);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = "left";
    }

    initRoam();
    every60((now, steps) => {
      if (player.mode === "off" || isMobile() || deskAway()) return;
      for (let i = 0; i < steps; i++) updateClimber(now * 0.001);
      drawClimber(now * 0.001);
    });
    if (new URLSearchParams(window.location.search).get("climb") === "1") {
      setTimeout(startClimber, 120);
    }
  }

  init();
})();
