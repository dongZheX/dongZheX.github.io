/**
 * Zhe Dong Blog GoodNotes-Grade Handwriting Engine (ink.js)
 * Companion module for annotator.js on dongZheX.github.io.
 *
 * Open-source foundation:
 *   - Vendors `perfect-freehand@1.2.2` (MIT License, Copyright (c) Steve Ruiz)
 *     for pressure/velocity-sensitive calligraphic stroke polygon generation.
 *
 * Capabilities:
 *   - 4 Pen engines: Fountain Pen, Ball Pen, Brush Pen, Multiply-Blend Highlighter (auto-straighten)
 *   - GoodNotes "Draw & Hold" Hold-to-Snap geometric shape recognition (Line / Arrow / Rect / Ellipse / Triangle) + live resize
 *   - Stroke Eraser & Highlighter-Only Eraser + Stylus Barrel Eraser support
 *   - Lasso Tool: freehand loop select -> drag move / batch recolor / duplicate / delete
 *   - Apple Pencil 120Hz/240Hz coalesced events (`getCoalescedEvents`) + iPadOS Palm Rejection + Pen Auto-Wake
 *   - Dual-layer zero-jitter rendering: fixed DPR live <canvas> + native-scroll vector <svg> layers
 *   - Semantic DOM Block-Anchored coordinates (responsive across Mac / iPad / Mobile + Margin Expansion)
 *   - Undo / Redo history stack, Margin Expansion column, GoodNotes Dot/Grid/Ruled/Blank Scratchpad, PNG/SVG export
 *   - Unified Jianguoyun WebDAV sync via window.__DZ_ANN_BRIDGE__
 */
(function () {
  "use strict";
  if (window.__DZ_INK_INIT__) return;
  window.__DZ_INK_INIT__ = true;

  // =========================================================================
  // 1. Vendored `perfect-freehand` v1.2.2 (MIT License, Steve Ruiz)
  //    https://github.com/steveruizok/perfect-freehand
  // =========================================================================
  const PerfectFreehand = (function () {
    function $(e, t, u, x = (h) => h) {
      return e * x(0.5 - t * (0.5 - u));
    }
    function se(e) {
      return [-e[0], -e[1]];
    }
    function l(e, t) {
      return [e[0] + t[0], e[1] + t[1]];
    }
    function a(e, t) {
      return [e[0] - t[0], e[1] - t[1]];
    }
    function b(e, t) {
      return [e[0] * t, e[1] * t];
    }
    function he(e, t) {
      return [e[0] / t, e[1] / t];
    }
    function R(e) {
      return [e[1], -e[0]];
    }
    function B(e, t) {
      return e[0] * t[0] + e[1] * t[1];
    }
    function ue(e, t) {
      return e[0] === t[0] && e[1] === t[1];
    }
    function ge(e) {
      return Math.hypot(e[0], e[1]);
    }
    function de(e) {
      return e[0] * e[0] + e[1] * e[1];
    }
    function A(e, t) {
      return de(a(e, t));
    }
    function G(e) {
      const m = ge(e);
      return m === 0 ? [0, 0] : he(e, m);
    }
    function ie(e, t) {
      return Math.hypot(e[1] - t[1], e[0] - t[0]);
    }
    function L(e, t, u) {
      const x = Math.sin(u),
        h = Math.cos(u),
        y = e[0] - t[0],
        n = e[1] - t[1],
        f = y * h - n * x,
        d = y * x + n * h;
      return [f + t[0], d + t[1]];
    }
    function K(e, t, u) {
      return l(e, b(a(t, e), u));
    }
    function ee(e, t, u) {
      return l(e, b(t, u));
    }
    const { min: C, PI: xe } = Math,
      pe = 0.275,
      V = xe + 1e-4;

    function getStrokeOutlinePoints(e, t = {}) {
      const {
        size: u = 16,
        smoothing: x = 0.5,
        thinning: h = 0.5,
        simulatePressure: y = true,
        easing: n = (r) => r,
        start: f = {},
        end: d = {},
        last: D = false,
      } = t;
      const { cap: S = true, easing: j = (r) => r * (2 - r) } = f;
      const { cap: q = true, easing: c = (r) => --r * r * r + 1 } = d;
      if (e.length === 0 || u <= 0) return [];
      const p = e[e.length - 1].runningLength;
      const g = f.taper === false ? 0 : f.taper === true ? Math.max(u, p) : f.taper || 0;
      const T = d.taper === false ? 0 : d.taper === true ? Math.max(u, p) : d.taper || 0;
      const te = Math.pow(u * x, 2);
      const _ = [];
      const M = [];
      let H = e.slice(0, 10).reduce((r, i) => {
        let o = i.pressure;
        if (y) {
          const s = C(1, i.distance / u),
            W = C(1, 1 - s);
          o = C(1, r + (W - r) * (s * pe));
        }
        return (r + o) / 2;
      }, e[0].pressure);
      let m = $(u, h, e[e.length - 1].pressure, n);
      let U;
      let X = e[0].vector;
      let z = e[0].point;
      let F = z;
      let O = z;
      let E = F;
      let J = false;

      for (let r = 0; r < e.length; r++) {
        let { pressure: i } = e[r];
        const { point: o, vector: s, distance: W, runningLength: I } = e[r];
        if (r < e.length - 1 && p - I < 3) continue;
        if (h) {
          if (y) {
            const v = C(1, W / u),
              Z = C(1, 1 - v);
            i = C(1, H + (Z - H) * (v * pe));
          }
          m = $(u, h, i, n);
        } else {
          m = u / 2;
        }
        if (U === undefined) U = m;
        const le = I < g ? j(I / g) : 1;
        const fe = p - I < T ? c((p - I) / T) : 1;
        m = Math.max(0.01, m * Math.min(le, fe));
        const re = (r < e.length - 1 ? e[r + 1] : e[r]).vector;
        const Y = r < e.length - 1 ? B(s, re) : 1;
        const be = B(s, X) < 0 && !J;
        const ne = Y !== null && Y < 0;
        if (be || ne) {
          const v = b(R(X), m);
          for (let Z = 1 / 13, w = 0; w <= 1; w += Z) {
            O = L(a(o, v), o, V * w);
            _.push(O);
            E = L(l(o, v), o, V * -w);
            M.push(E);
          }
          z = O;
          F = E;
          if (ne) J = true;
          continue;
        }
        J = false;
        if (r === e.length - 1) {
          const v = b(R(s), m);
          _.push(a(o, v));
          M.push(l(o, v));
          continue;
        }
        const oe = b(R(K(re, s, Y)), m);
        O = a(o, oe);
        if (r <= 1 || A(z, O) > te) {
          _.push(O);
          z = O;
        }
        E = l(o, oe);
        if (r <= 1 || A(F, E) > te) {
          M.push(E);
          F = E;
        }
        H = i;
        X = s;
      }

      const P = e[0].point.slice(0, 2);
      const k = e.length > 1 ? e[e.length - 1].point.slice(0, 2) : l(e[0].point, [1, 1]);
      const Q = [];
      const N = [];
      if (e.length === 1) {
        if (!(g || T) || D) {
          const r = ee(P, G(R(a(P, k))), -(U || m));
          const i = [];
          for (let o = 1 / 13, s = o; s <= 1; s += o) i.push(L(r, P, V * 2 * s));
          return i;
        }
      } else {
        if (!(g || (T && e.length === 1))) {
          if (S) {
            for (let i = 1 / 13, o = i; o <= 1; o += i) {
              const s = L(M[0], P, V * o);
              Q.push(s);
            }
          } else {
            const i = a(_[0], M[0]),
              o = b(i, 0.5),
              s = b(i, 0.51);
            Q.push(a(P, o), a(P, s), l(P, s), l(P, o));
          }
        }
        const r = R(se(e[e.length - 1].vector));
        if (T || (g && e.length === 1)) {
          N.push(k);
        } else if (q) {
          const i = ee(k, r, m);
          for (let o = 1 / 29, s = o; s < 1; s += o) N.push(L(i, k, V * 3 * s));
        } else {
          N.push(l(k, b(r, m)), l(k, b(r, m * 0.99)), a(k, b(r, m * 0.99)), a(k, b(r, m)));
        }
      }
      return _.concat(N, M.reverse(), Q);
    }

    function getStrokePoints(e, t = {}) {
      const { streamline: u = 0.5, size: x = 16, last: h = false } = t;
      if (e.length === 0) return [];
      const y = 0.15 + (1 - u) * 0.85;
      let n = Array.isArray(e[0]) ? e : e.map(({ x: c, y: p, pressure: g = 0.5 }) => [c, p, g]);
      if (n.length === 2) {
        const c = n[1];
        n = n.slice(0, -1);
        for (let p = 1; p < 5; p++) n.push(K(n[0], c, p / 4));
      }
      if (n.length === 1) n = [...n, [...l(n[0], [1, 1]), ...n[0].slice(2)]];
      const f = [{ point: [n[0][0], n[0][1]], pressure: n[0][2] >= 0 ? n[0][2] : 0.25, vector: [1, 1], distance: 0, runningLength: 0 }];
      let d = false,
        D = 0,
        S = f[0];
      const j = n.length - 1;
      for (let c = 1; c < n.length; c++) {
        const p = h && c === j ? n[c].slice(0, 2) : K(S.point, n[c], y);
        if (ue(S.point, p)) continue;
        const g = ie(p, S.point);
        D += g;
        if (c < j && !d) {
          if (D < x) continue;
          d = true;
        }
        S = { point: p, pressure: n[c][2] >= 0 ? n[c][2] : 0.5, vector: G(a(S.point, p)), distance: g, runningLength: D };
        f.push(S);
      }
      f[0].vector = (f[1] && f[1].vector) || [0, 0];
      return f;
    }

    function getStroke(e, t = {}) {
      return getStrokeOutlinePoints(getStrokePoints(e, t), t);
    }

    return { getStroke, getStrokePoints, getStrokeOutlinePoints };
  })();

  function getSvgPathFromStroke(points, closed = true) {
    const len = points.length;
    if (len === 0) return "";
    if (len < 4) {
      return "M " + points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L ") + (closed ? " Z" : "");
    }
    let a = points[0],
      b = points[1];
    const c = points[2];
    let out = `M${a[0].toFixed(1)},${a[1].toFixed(1)} Q${b[0].toFixed(1)},${b[1].toFixed(1)} ${((b[0] + c[0]) / 2).toFixed(1)},${((b[1] + c[1]) / 2).toFixed(1)} T`;
    for (let i = 2, max = len - 1; i < max; i++) {
      a = points[i];
      b = points[i + 1];
      out += `${((a[0] + b[0]) / 2).toFixed(1)},${((a[1] + b[1]) / 2).toFixed(1)} `;
    }
    if (closed) out += "Z";
    return out;
  }

  // =========================================================================
  // 2. Bridge Wait, iPad Detection & Tool Presets (GoodNotes-Calibrated)
  // =========================================================================
  const PREFS_KEY = "dz_ink_prefs_v1";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const HOLD_SNAP_MS = 420;
  const HOLD_SNAP_RADIUS = 7;
  const ZOOM_SCALE = 2.2;
  const IS_IPAD =
    typeof navigator !== "undefined" &&
    (/iPad/i.test(navigator.userAgent || "") ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

  const PEN_PALETTE = [
    { id: "ink-auto", label: "自适应墨水", light: "#1f1d1a", dark: "#ece5da" },
    { id: "#c45d3e", label: "陶红", light: "#c45d3e", dark: "#e67d5d" },
    { id: "#2e5d94", label: "靛蓝", light: "#2e5d94", dark: "#6ea9e8" },
    { id: "#3f6a4e", label: "鼠尾草", light: "#3f6a4e", dark: "#6db887" },
    { id: "#c88224", label: "暖金", light: "#c88224", dark: "#ebb052" },
    { id: "#7b4ea3", label: "绛紫", light: "#7b4ea3", dark: "#b589e0" },
  ];

  const HL_PALETTE = [
    { id: "#f7d459", label: "荧光黄", light: "#f7d459", dark: "#e8c247" },
    { id: "#7ad9a0", label: "薄荷绿", light: "#7ad9a0", dark: "#5ec488" },
    { id: "#7ec4f8", label: "天蓝", light: "#7ec4f8", dark: "#5faef0" },
    { id: "#f7a19a", label: "珊瑚粉", light: "#f7a19a", dark: "#eb837a" },
    { id: "#d5a6f7", label: "薰衣草", light: "#d5a6f7", dark: "#bc85eb" },
  ];

  const TOOL_PRESETS = {
    fountain: {
      name: "钢笔",
      widths: [2.2, 3.4, 5.2],
      pf: { thinning: 0.62, smoothing: 0.55, streamline: 0.48, start: { cap: true, taper: 6 }, end: { cap: true, taper: 12 } },
    },
    ball: {
      name: "圆珠笔",
      widths: [1.6, 2.5, 4.0],
      pf: { thinning: 0.14, smoothing: 0.45, streamline: 0.35, start: { cap: true, taper: 0 }, end: { cap: true, taper: 0 } },
    },
    pencil: {
      name: "铅笔",
      widths: [1.8, 2.8, 4.6],
      baseOpacity: 0.8,
      pf: { thinning: 0.48, smoothing: 0.38, streamline: 0.34, start: { cap: true, taper: 3 }, end: { cap: true, taper: 6 } },
    },
    brush: {
      name: "画笔",
      widths: [4.5, 7.5, 12.0],
      pf: { thinning: 0.8, smoothing: 0.65, streamline: 0.58, start: { cap: true, taper: 14 }, end: { cap: true, taper: 22 } },
    },
    highlighter: {
      name: "荧光笔",
      widths: [14, 21, 30],
      pf: { thinning: 0, smoothing: 0.3, streamline: 0.3, start: { cap: true, taper: 0 }, end: { cap: true, taper: 0 } },
    },
  };

  const INK_DRAW_TOOLS = ["fountain", "ball", "pencil", "brush", "highlighter"];

  function defaultPrefs() {
    return {
      tool: "fountain",
      toolColor: {
        fountain: "ink-auto",
        ball: "#2e5d94",
        pencil: "ink-auto",
        brush: "#c45d3e",
        highlighter: "#f7d459",
      },
      toolWidthIdx: {
        fountain: 1,
        ball: 1,
        pencil: 1,
        brush: 1,
        highlighter: 1,
      },
      holdToSnap: true,
      hlStraighten: true,
      scribbleErase: true,
      palmReject: false,
      eraserHlOnly: false,
      eraserRadius: 16,
      showStrokes: true,
      marginExpanded: false,
      scratchPaper: "dot", // dot | grid | ruled | blank
      dockPos: "top", // top | left | right
      zoomAutoAdvance: true,
    };
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return defaultPrefs();
      const parsed = JSON.parse(raw);
      const base = defaultPrefs();
      return Object.assign(base, parsed, {
        toolColor: Object.assign(base.toolColor, parsed.toolColor || {}),
        toolWidthIdx: Object.assign(base.toolWidthIdx, parsed.toolWidthIdx || {}),
      });
    } catch (_) {
      return defaultPrefs();
    }
  }

  function savePrefs(p) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    } catch (_) {}
  }

  function genStrokeId() {
    return "stk_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function resolveColor(colorId, dark) {
    if (!colorId || colorId === "ink-auto") return dark ? "#ece5da" : "#1f1d1a";
    const foundPen = PEN_PALETTE.find((c) => c.id === colorId);
    if (foundPen) return dark ? foundPen.dark : foundPen.light;
    const foundHl = HL_PALETTE.find((c) => c.id === colorId);
    if (foundHl) return dark ? foundHl.dark : foundHl.light;
    return colorId;
  }

  // =========================================================================
  // 3. Geometry: RDP Simplification, Shape Recognition (Hold-to-Snap), Hit Test
  // =========================================================================
  function distPt(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }

  function pointToSegDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function simplifyRDP(pts, eps) {
    if (!pts || pts.length <= 2) return pts ? pts.slice() : [];
    let maxDist = 0;
    let idx = 0;
    const first = pts[0];
    const last = pts[pts.length - 1];
    for (let i = 1; i < pts.length - 1; i++) {
      const d = pointToSegDist(pts[i][0], pts[i][1], first[0], first[1], last[0], last[1]);
      if (d > maxDist) {
        maxDist = d;
        idx = i;
      }
    }
    if (maxDist > eps) {
      const left = simplifyRDP(pts.slice(0, idx + 1), eps);
      const right = simplifyRDP(pts.slice(idx), eps);
      return left.slice(0, -1).concat(right);
    }
    return [first, last];
  }

  function compactPoints(pts, eps = 0.45) {
    const simp = pts.length > 3 ? simplifyRDP(pts, eps) : pts.slice();
    return simp.map((p) => [
      Math.round(p[0] * 10) / 10,
      Math.round(p[1] * 10) / 10,
      Math.round((typeof p[2] === "number" ? p[2] : 0.5) * 100) / 100,
    ]);
  }

  function getPointsBBox(pts) {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const x = pts[i][0],
        y = pts[i][1];
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }

  function pathLength(pts) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += distPt(pts[i - 1], pts[i]);
    return len;
  }

  function pointInPolygon(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0],
        yi = poly[i][1];
      const xj = poly[j][0],
        yj = poly[j][1];
      const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function snapAxisAngle(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 10) return { x2, y2 };
    if (Math.abs(dy) < len * 0.105) return { x2, y2: y1 }; // ~6 deg horizontal snap
    if (Math.abs(dx) < len * 0.105) return { x2: x1, y2 }; // ~6 deg vertical snap
    return { x2, y2 };
  }

  function classifyAndSnapShape(rawPts) {
    if (!rawPts || rawPts.length < 4) return null;
    const len = pathLength(rawPts);
    if (len < 28) return null;
    const first = rawPts[0];
    const last = rawPts[rawPts.length - 1];
    const chord = distPt(first, last);
    const bbox = getPointsBBox(rawPts);
    const diag = Math.hypot(bbox.w, bbox.h);
    if (diag < 22) return null;

    // 1. Check Straight Line (open stroke)
    let maxLineDev = 0;
    for (let i = 1; i < rawPts.length - 1; i++) {
      const d = pointToSegDist(rawPts[i][0], rawPts[i][1], first[0], first[1], last[0], last[1]);
      if (d > maxLineDev) maxLineDev = d;
    }
    if (chord > 24 && chord / len > 0.85 && maxLineDev < Math.max(12, chord * 0.09)) {
      const snapped = snapAxisAngle(first[0], first[1], last[0], last[1]);
      return { kind: "line", label: "直线", x1: first[0], y1: first[1], x2: snapped.x2, y2: snapped.y2 };
    }

    // 2. Check Arrow (straight shaft + sharp hook in final 12%..40%)
    const simpArrow = simplifyRDP(rawPts, Math.max(6, diag * 0.045));
    if (simpArrow.length >= 3 && simpArrow.length <= 5 && chord > 30) {
      // Find vertex furthest from start as candidate tip
      let tipIdx = 1;
      let maxFromStart = 0;
      for (let i = 1; i < simpArrow.length; i++) {
        const d = distPt(first, simpArrow[i]);
        if (d > maxFromStart) {
          maxFromStart = d;
          tipIdx = i;
        }
      }
      if (tipIdx >= 1 && tipIdx < simpArrow.length - 1 && maxFromStart > 36) {
        const tip = simpArrow[tipIdx];
        // Verify shaft from start -> tip is straight
        let shaftDev = 0;
        let tipRawIdx = 0;
        let bestTipDist = Infinity;
        for (let i = 0; i < rawPts.length; i++) {
          const d = distPt(rawPts[i], tip);
          if (d < bestTipDist) {
            bestTipDist = d;
            tipRawIdx = i;
          }
        }
        for (let i = 1; i < tipRawIdx; i++) {
          const d = pointToSegDist(rawPts[i][0], rawPts[i][1], first[0], first[1], tip[0], tip[1]);
          if (d > shaftDev) shaftDev = d;
        }
        const tailLen = distPt(tip, last);
        if (shaftDev < Math.max(12, maxFromStart * 0.09) && tailLen > 8 && tailLen < maxFromStart * 0.45) {
          const v1 = [tip[0] - first[0], tip[1] - first[1]];
          const v2 = [last[0] - tip[0], last[1] - tip[1]];
          const cosA = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]) || 1);
          if (cosA < -0.25) {
            const snapped = snapAxisAngle(first[0], first[1], tip[0], tip[1]);
            return { kind: "arrow", label: "箭头", x1: first[0], y1: first[1], x2: snapped.x2, y2: snapped.y2 };
          }
        }
      }
    }

    // 3. Check Closed Shapes (Ellipse / Circle / Rectangle / Triangle)
    const isClosed = chord < Math.max(44, len * 0.34) && bbox.w > 18 && bbox.h > 18;
    if (isClosed) {
      const rx = bbox.w / 2;
      const ry = bbox.h / 2;
      const cx = bbox.cx;
      const cy = bbox.cy;

      // Ellipse radial residual
      let errSum = 0;
      for (let i = 0; i < rawPts.length; i++) {
        const nx = (rawPts[i][0] - cx) / (rx || 1);
        const ny = (rawPts[i][1] - cy) / (ry || 1);
        const r = Math.hypot(nx, ny);
        errSum += Math.pow(r - 1, 2);
      }
      const ellipseRms = Math.sqrt(errSum / rawPts.length);

      // Rectangle edge distance residual
      let rectErrSum = 0;
      for (let i = 0; i < rawPts.length; i++) {
        const x = rawPts[i][0],
          y = rawPts[i][1];
        const dEdge = Math.min(Math.abs(x - bbox.minX), Math.abs(x - bbox.maxX), Math.abs(y - bbox.minY), Math.abs(y - bbox.maxY));
        rectErrSum += Math.pow(dEdge / Math.max(rx, ry, 1), 2);
      }
      const rectRms = Math.sqrt(rectErrSum / rawPts.length);

      // RDP corner check for triangle
      const closedSimp = simplifyRDP(rawPts, Math.max(8, diag * 0.085));
      if (closedSimp.length === 4 && distPt(closedSimp[0], closedSimp[3]) < diag * 0.35 && ellipseRms > 0.16 && rectRms > 0.16) {
        return {
          kind: "triangle",
          label: "三角形",
          pts: [
            [Math.round(closedSimp[0][0] * 10) / 10, Math.round(closedSimp[0][1] * 10) / 10],
            [Math.round(closedSimp[1][0] * 10) / 10, Math.round(closedSimp[1][1] * 10) / 10],
            [Math.round(closedSimp[2][0] * 10) / 10, Math.round(closedSimp[2][1] * 10) / 10],
          ],
        };
      }

      if (ellipseRms <= rectRms * 1.06 && ellipseRms < 0.27) {
        const aspect = rx / (ry || 1);
        const isCircle = aspect > 0.8 && aspect < 1.25;
        const frx = isCircle ? (rx + ry) / 2 : rx;
        const fry = isCircle ? (rx + ry) / 2 : ry;
        return {
          kind: "ellipse",
          label: isCircle ? "正圆" : "椭圆",
          cx: Math.round(cx * 10) / 10,
          cy: Math.round(cy * 10) / 10,
          rx: Math.round(frx * 10) / 10,
          ry: Math.round(fry * 10) / 10,
        };
      }

      if (rectRms < 0.28) {
        return {
          kind: "rect",
          label: "矩形",
          x: Math.round(bbox.minX * 10) / 10,
          y: Math.round(bbox.minY * 10) / 10,
          w: Math.round(bbox.w * 10) / 10,
          h: Math.round(bbox.h * 10) / 10,
        };
      }
    }

    // Fallback: if stroke is moderately straight on explicit hold, snap to line
    if (chord > 24 && chord / len > 0.72) {
      const snapped = snapAxisAngle(first[0], first[1], last[0], last[1]);
      return { kind: "line", label: "直线", x1: first[0], y1: first[1], x2: snapped.x2, y2: snapped.y2 };
    }
    return null;
  }

  function maybeStraightenHighlighter(rawPts) {
    if (!rawPts || rawPts.length < 3) return null;
    const first = rawPts[0];
    const last = rawPts[rawPts.length - 1];
    const chord = distPt(first, last);
    if (chord < 36) return null;
    const len = pathLength(rawPts);
    if (chord / len < 0.88) return null;
    let maxDev = 0;
    for (let i = 1; i < rawPts.length - 1; i++) {
      const d = pointToSegDist(rawPts[i][0], rawPts[i][1], first[0], first[1], last[0], last[1]);
      if (d > maxDev) maxDev = d;
    }
    if (maxDev > 15) return null;
    const snapped = snapAxisAngle(first[0], first[1], last[0], last[1]);
    return { kind: "line", label: "直线荧光", x1: first[0], y1: first[1], x2: snapped.x2, y2: snapped.y2 };
  }

  function sampleShapePoints(shape) {
    if (!shape) return [];
    if (shape.kind === "line" || shape.kind === "arrow") {
      const out = [];
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        out.push([shape.x1 + (shape.x2 - shape.x1) * t, shape.y1 + (shape.y2 - shape.y1) * t]);
      }
      return out;
    }
    if (shape.kind === "rect") {
      const { x, y, w, h } = shape;
      return [
        [x, y],
        [x + w / 2, y],
        [x + w, y],
        [x + w, y + h / 2],
        [x + w, y + h],
        [x + w / 2, y + h],
        [x, y + h],
        [x, y + h / 2],
        [x, y],
      ];
    }
    if (shape.kind === "ellipse") {
      const out = [];
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        out.push([shape.cx + Math.cos(a) * shape.rx, shape.cy + Math.sin(a) * shape.ry]);
      }
      return out;
    }
    if (shape.kind === "triangle" && Array.isArray(shape.pts) && shape.pts.length === 3) {
      return [shape.pts[0], shape.pts[1], shape.pts[2], shape.pts[0]];
    }
    return [];
  }

  function buildShapeSvgInner(shape, strokeColor, size, isHl) {
    const sw = isHl ? size : Math.max(1.2, size * 0.9);
    const common = `fill="none" stroke="${strokeColor}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"`;
    if (shape.kind === "line") {
      return `<line x1="${shape.x1.toFixed(1)}" y1="${shape.y1.toFixed(1)}" x2="${shape.x2.toFixed(1)}" y2="${shape.y2.toFixed(1)}" ${common}/>`;
    }
    if (shape.kind === "arrow") {
      const ang = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1);
      const headLen = Math.max(10, Math.min(22, sw * 4.2));
      const a1 = ang - Math.PI * 0.82;
      const a2 = ang + Math.PI * 0.82;
      const hx1 = shape.x2 + Math.cos(a1) * headLen;
      const hy1 = shape.y2 + Math.sin(a1) * headLen;
      const hx2 = shape.x2 + Math.cos(a2) * headLen;
      const hy2 = shape.y2 + Math.sin(a2) * headLen;
      return `<line x1="${shape.x1.toFixed(1)}" y1="${shape.y1.toFixed(1)}" x2="${shape.x2.toFixed(1)}" y2="${shape.y2.toFixed(1)}" ${common}/><polyline points="${hx1.toFixed(1)},${hy1.toFixed(1)} ${shape.x2.toFixed(1)},${shape.y2.toFixed(1)} ${hx2.toFixed(1)},${hy2.toFixed(1)}" ${common}/>`;
    }
    if (shape.kind === "rect") {
      return `<rect x="${shape.x.toFixed(1)}" y="${shape.y.toFixed(1)}" width="${Math.max(1, shape.w).toFixed(1)}" height="${Math.max(1, shape.h).toFixed(1)}" rx="4" ${common}/>`;
    }
    if (shape.kind === "ellipse") {
      return `<ellipse cx="${shape.cx.toFixed(1)}" cy="${shape.cy.toFixed(1)}" rx="${Math.max(1, shape.rx).toFixed(1)}" ry="${Math.max(1, shape.ry).toFixed(1)}" ${common}/>`;
    }
    if (shape.kind === "triangle" && shape.pts && shape.pts.length === 3) {
      const pstr = shape.pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
      return `<polygon points="${pstr}" ${common}/>`;
    }
    return "";
  }

  function renderStrokePathD(stroke) {
    const preset = TOOL_PRESETS[stroke.tool] || TOOL_PRESETS.fountain;
    const opts = Object.assign({}, preset.pf, {
      size: stroke.size || 3.4,
      simulatePressure: stroke.simPressure !== false,
      last: true,
    });
    const outline = PerfectFreehand.getStroke(stroke.pts || [], opts);
    return getSvgPathFromStroke(outline, true);
  }

  function translateStrokeData(stroke, dx, dy) {
    if (stroke.shape) {
      const sh = Object.assign({}, stroke.shape);
      if (sh.kind === "line" || sh.kind === "arrow") {
        sh.x1 = Math.round((sh.x1 + dx) * 10) / 10;
        sh.y1 = Math.round((sh.y1 + dy) * 10) / 10;
        sh.x2 = Math.round((sh.x2 + dx) * 10) / 10;
        sh.y2 = Math.round((sh.y2 + dy) * 10) / 10;
      } else if (sh.kind === "rect") {
        sh.x = Math.round((sh.x + dx) * 10) / 10;
        sh.y = Math.round((sh.y + dy) * 10) / 10;
      } else if (sh.kind === "ellipse") {
        sh.cx = Math.round((sh.cx + dx) * 10) / 10;
        sh.cy = Math.round((sh.cy + dy) * 10) / 10;
      } else if (sh.kind === "triangle" && Array.isArray(sh.pts)) {
        sh.pts = sh.pts.map((p) => [Math.round((p[0] + dx) * 10) / 10, Math.round((p[1] + dy) * 10) / 10]);
      }
      stroke.shape = sh;
    }
    if (Array.isArray(stroke.pts)) {
      stroke.pts = stroke.pts.map((p) => [Math.round((p[0] + dx) * 10) / 10, Math.round((p[1] + dy) * 10) / 10, p[2]]);
    }
  }

  // Apple Pencil Tilt (`altitudeAngle`, `azimuthAngle`, `tiltX`, `tiltY`)
  function extractStylusTilt(ev) {
    let altitude = Math.PI / 2;
    let azimuth = 0;
    if (typeof ev.altitudeAngle === "number" && ev.altitudeAngle > 0) {
      altitude = Math.max(0.05, Math.min(Math.PI / 2, ev.altitudeAngle));
      azimuth = typeof ev.azimuthAngle === "number" ? ev.azimuthAngle : 0;
    } else if (ev.tiltX || ev.tiltY) {
      const tiltRad = Math.min(Math.PI / 2 - 0.05, (Math.hypot(ev.tiltX || 0, ev.tiltY || 0) * Math.PI) / 180);
      altitude = Math.PI / 2 - tiltRad;
      azimuth = Math.atan2(ev.tiltY || 0, ev.tiltX || 0);
    }
    // tiltFactor: 0 = upright (~66..90 deg), 1 = laid flat (~15 deg for Apple Pencil side-shading!)
    const tiltFactor = Math.max(0, Math.min(1, (1.15 - altitude) / 0.85));
    return { altitude, azimuth, tiltFactor };
  }

  function computeModulatedPressure(ev, tool) {
    const isPen = ev.pointerType === "pen";
    const rawP = isPen && ev.pressure > 0 ? ev.pressure : 0.5;
    if (!isPen) return { pressure: 0.5, isReal: false, tiltFactor: 0, shading: false };
    const { tiltFactor } = extractStylusTilt(ev);
    const hasPressure = ev.pressure > 0 && Math.abs(ev.pressure - 0.5) > 0.015;
    const hasTilt = tiltFactor > 0.14;
    if (tool === "pencil") {
      // Side-shading with Apple Pencil laid flat expands graphite width & softens opacity
      const p = Math.min(1.8, rawP * (1 + tiltFactor * 1.45));
      return { pressure: p, isReal: hasPressure || hasTilt, tiltFactor, shading: tiltFactor > 0.32 };
    }
    if (tool === "fountain" || tool === "brush") {
      const p = Math.min(1.4, rawP * (1 + tiltFactor * 0.35));
      return { pressure: p, isReal: hasPressure || hasTilt, tiltFactor, shading: false };
    }
    return { pressure: rawP, isReal: hasPressure, tiltFactor, shading: false };
  }

  // GoodNotes 6 Scribble-to-Erase Gesture Detector (>=3 sharp zig-zag reversals in compact area)
  function isScribbleEraseGesture(rawPts) {
    if (!rawPts || rawPts.length < 10) return false;
    const len = pathLength(rawPts);
    if (len < 72) return false;
    const bb = getPointsBBox(rawPts);
    const diag = Math.hypot(bb.w, bb.h);
    if (diag < 18 || diag > 260) return false;
    if (len / diag < 2.55) return false;
    const simp = simplifyRDP(rawPts, Math.max(4.5, diag * 0.065));
    if (simp.length < 5) return false;
    let sharpReversals = 0;
    for (let i = 1; i < simp.length - 1; i++) {
      const v1x = simp[i][0] - simp[i - 1][0];
      const v1y = simp[i][1] - simp[i - 1][1];
      const v2x = simp[i + 1][0] - simp[i][0];
      const v2y = simp[i + 1][1] - simp[i][1];
      const m1 = Math.hypot(v1x, v1y);
      const m2 = Math.hypot(v2x, v2y);
      if (m1 < 7 || m2 < 7) continue;
      const cosA = (v1x * v2x + v1y * v2y) / (m1 * m2);
      if (cosA < -0.42) sharpReversals++;
    }
    return sharpReversals >= 3;
  }

  // =========================================================================
  // 4. Semantic DOM Block Anchoring (Responsive Mac <-> iPad Survival)
  // =========================================================================
  function quickHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36).slice(0, 6);
  }

  const BLOCK_SELECTOR = "section, h1, h2, h3, h4, p, pre, figure, table, blockquote, ul, ol, .card, .callout, .box, .lab, .anim-card, .qa-card";

  function buildBlockRegistry(root) {
    const keyToEl = new Map();
    const elToKey = new Map();
    const seenCounts = new Map();
    const els = root.querySelectorAll(BLOCK_SELECTOR);
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (el.id === "dz-annotator-root" || el.id === "dz-ink-root") continue;
      if (el.closest("#dz-annotator-root, #dz-ink-root")) continue;
      let key;
      if (el.id) {
        key = "id:" + el.id;
      } else {
        const txt = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48);
        const sig = el.tagName.toLowerCase() + ":" + quickHash(txt);
        const cnt = seenCounts.get(sig) || 0;
        seenCounts.set(sig, cnt + 1);
        key = sig + ":" + cnt;
      }
      if (!keyToEl.has(key)) {
        keyToEl.set(key, el);
        elToKey.set(el, key);
      }
    }
    return { keyToEl, elToKey };
  }

  function findAnchorBlockForViewportPt(vx, vy, root, registry) {
    let bestEl = null;
    let bestScore = Infinity;
    for (const [key, el] of registry.keyToEl.entries()) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const inY = vy >= r.top - 12 && vy <= r.bottom + 12;
      const inX = vx >= r.left - 340 && vx <= r.right + 340;
      if (inY && inX) {
        // Prefer tightest (smallest height) enclosing semantic block
        const score = r.height + Math.abs(vy - (r.top + r.height / 2)) * 0.25;
        if (score < bestScore) {
          bestScore = score;
          bestEl = { key, el, rect: r };
        }
      }
    }
    if (bestEl) return bestEl;
    // Nearest vertically
    for (const [key, el] of registry.keyToEl.entries()) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const dy = vy < r.top ? r.top - vy : vy > r.bottom ? vy - r.bottom : 0;
      if (dy < bestScore) {
        bestScore = dy;
        bestEl = { key, el, rect: r };
      }
    }
    if (bestEl) return bestEl;
    return { key: "__doc__", el: root, rect: root.getBoundingClientRect() };
  }

  // =========================================================================
  // 5. Boot Engine Once Bridge Is Ready
  // =========================================================================
  function initInk(bridge) {
    let prefs = loadPrefs();
    let inkActive = false;
    let scratchOpen = false;
    let zoomOpen = false;
    let dragToolbar = null;
    let blockRegistry = buildBlockRegistry(bridge.getContentRoot());

    // Zoom Box Target Window (viewport coords over the article!)
    const zoomTarget = {
      left: Math.max(24, Math.round(window.innerWidth * 0.14)),
      top: Math.max(120, Math.round(window.innerHeight * 0.28)),
      w: Math.min(340, Math.round(window.innerWidth * 0.42)),
      h: 88,
      lineStartLeft: Math.max(24, Math.round(window.innerWidth * 0.14)),
      autoAdvanceTimer: null,
    };

    // Laser Pointer ephemeral fading trail
    let laserPoints = []; // { x, y, t }
    let laserRaf = null;

    // Undo / Redo Stacks (stores deep snapshots of stroke mutations)
    const undoStack = [];
    const redoStack = [];
    const MAX_HISTORY = 60;

    function pushUndo(action) {
      undoStack.push(action);
      if (undoStack.length > MAX_HISTORY) undoStack.shift();
      redoStack.length = 0;
      updateUndoButtons();
    }

    function applyUndoRedo(fromStack, toStack, isUndo) {
      if (!fromStack.length) return;
      const act = fromStack.pop();
      toStack.push(act);
      const store = bridge.getStore();
      const arr = act.surface === "scratch" ? store.scratchStrokes : store.strokes;
      const now = Date.now();
      for (const ch of act.changes) {
        const snap = isUndo ? ch.before : ch.after;
        const idx = arr.findIndex((s) => s.id === ch.id);
        if (snap === null) {
          if (idx !== -1) {
            arr[idx].deleted = true;
            arr[idx].updatedAt = now;
          }
        } else {
          const cloned = JSON.parse(JSON.stringify(snap));
          cloned.updatedAt = now;
          if (idx !== -1) arr[idx] = cloned;
          else arr.push(cloned);
        }
      }
      clearLassoSelection();
      bridge.saveAndSync();
      if (act.surface === "scratch") renderScratchSvg();
      else {
        renderPageSvgs();
        if (zoomOpen) renderZoomMirror();
      }
      updateBadges();
      updateUndoButtons();
    }

    // ---------- Page-Level Styles (iPadOS Safari Armor + Margin Expansion + Print) ----------
    if (!document.getElementById("dz-ink-page-style")) {
      const st = document.createElement("style");
      st.id = "dz-ink-page-style";
      st.textContent = `
        html.dz-ink-active, html.dz-ink-active body {
          -webkit-touch-callout: none !important;
          -webkit-user-select: none !important;
          user-select: none !important;
          -webkit-tap-highlight-color: transparent !important;
        }
        #dz-ink-hl-svg, #dz-ink-pen-svg {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          pointer-events: none;
          overflow: visible;
        }
        #dz-ink-hl-svg {
          z-index: 2147481990;
          mix-blend-mode: multiply;
        }
        [data-theme="dark"] #dz-ink-hl-svg, [data-light="night"] #dz-ink-hl-svg {
          mix-blend-mode: screen;
        }
        #dz-ink-pen-svg {
          z-index: 2147481992;
        }
        #dz-ink-live {
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100vh;
          z-index: 2147481996;
          pointer-events: none;
          -webkit-touch-callout: none;
          -webkit-user-select: none;
          user-select: none;
        }
        #dz-ink-live.is-active {
          pointer-events: auto;
        }
        html.dz-ink-margin-open body {
          transition: padding-right 0.22s ease;
        }
        @media (min-width: 1024px) {
          html.dz-ink-margin-open body {
            padding-right: 300px !important;
            background-image: radial-gradient(rgba(132,122,110,0.24) 1px, transparent 1px);
            background-size: 18px 18px;
            background-position: right 0 top 0;
          }
        }
        @media print {
          #dz-ink-root, #dz-ink-live { display: none !important; }
        }
      `;
      document.head.appendChild(st);
    }

    // ---------- Dual Vector SVG Layers + Fixed Live Canvas ----------
    const hlSvg = document.createElementNS(SVG_NS, "svg");
    hlSvg.id = "dz-ink-hl-svg";
    const penSvg = document.createElementNS(SVG_NS, "svg");
    penSvg.id = "dz-ink-pen-svg";
    const liveCanvas = document.createElement("canvas");
    liveCanvas.id = "dz-ink-live";

    document.body.appendChild(hlSvg);
    document.body.appendChild(penSvg);
    document.body.appendChild(liveCanvas);

    function resizeOverlayMetrics() {
      const h = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, window.innerHeight);
      hlSvg.style.height = h + "px";
      penSvg.style.height = h + "px";
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      liveCanvas.width = Math.round(window.innerWidth * dpr);
      liveCanvas.height = Math.round(window.innerHeight * dpr);
      const ctx = liveCanvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function applyTouchAction() {
      // Palm Rejection ON -> let fingers scroll/pinch natively; Apple Pencil touchstart preventDefault draws cleanly
      const ta = prefs.palmReject ? "pan-y pinch-zoom" : "none";
      liveCanvas.style.touchAction = ta;
      if (scratchCanvas) scratchCanvas.style.touchAction = ta;
      if (zoomCanvas) zoomCanvas.style.touchAction = ta;
    }

    // ---------- Shadow DOM UI (GoodNotes Top Toolbar + Lasso Bar + Scratchpad) ----------
    const host = document.createElement("div");
    host.id = "dz-ink-root";
    const shadow = host.attachShadow({ mode: "open" });

    shadow.innerHTML = `
      <style>
        :host {
          --bg: #fbf8f3;
          --card: rgba(255,255,255,0.94);
          --card-solid: #ffffff;
          --pn: #f2ece2;
          --ink: #231f1b;
          --ink-soft: #5c544b;
          --sl: #847a6e;
          --ln: rgba(35,31,27,0.13);
          --accent: #c45d3e;
          --accent-soft: rgba(196,93,62,0.13);
          --sage: #3f6a4e;
          --sage-soft: rgba(63,106,78,0.15);
          --blue: #2e5d94;
          --blue-soft: rgba(46,93,148,0.14);
          --bad: #b83b3b;
          --paper-bg: #fffdf8;
          --paper-line: rgba(35,31,27,0.11);
          --shadow: 0 12px 36px rgba(24,20,16,0.18), 0 2px 8px rgba(24,20,16,0.08);
          --sans: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
          --mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
          font-family: var(--sans);
          color: var(--ink);
        }
        :host([data-dark="1"]) {
          --bg: #181614;
          --card: rgba(33,30,27,0.95);
          --card-solid: #211e1b;
          --pn: #2a2622;
          --ink: #ece5da;
          --ink-soft: #bdb4a7;
          --sl: #91877b;
          --ln: rgba(236,229,218,0.15);
          --accent: #e07656;
          --accent-soft: rgba(224,118,86,0.20);
          --sage: #68ad80;
          --sage-soft: rgba(104,173,128,0.20);
          --blue: #6ca6e2;
          --blue-soft: rgba(108,166,226,0.20);
          --bad: #e36a6a;
          --paper-bg: #1e1c19;
          --paper-line: rgba(236,229,218,0.12);
          --shadow: 0 16px 42px rgba(0,0,0,0.52), 0 2px 10px rgba(0,0,0,0.32);
        }
        * { box-sizing: border-box; }

        /* GoodNotes Floating Top / Side Dockable Toolbar (iPad Safe-Area Aware) */
        .gn-bar {
          position: fixed;
          top: calc(12px + env(safe-area-inset-top, 0px));
          left: 50%;
          transform: translateX(-50%) translateY(-140%);
          z-index: 2147483010;
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 6px 10px;
          max-width: calc(100vw - 20px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
          overflow-x: auto;
          scrollbar-width: none;
          border-radius: 16px;
          border: 1px solid var(--ln);
          background: var(--card);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          box-shadow: var(--shadow);
          user-select: none;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
          transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
          opacity: 0;
          pointer-events: none;
        }
        .gn-bar::-webkit-scrollbar { display: none; }
        .gn-bar.is-open {
          transform: translateX(-50%) translateY(0);
          opacity: 1;
          pointer-events: auto;
        }
        .gn-bar.is-dragged {
          transform: none !important;
        }
        /* Left / Right Edge Dock for iPad Hand Ergonomics */
        .gn-bar.dock-left, .gn-bar.dock-right {
          top: 50%;
          flex-direction: column;
          max-width: none;
          max-height: calc(100vh - 32px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          overflow-y: auto;
          overflow-x: hidden;
          padding: 8px 6px;
          gap: 5px;
        }
        .gn-bar.dock-left {
          left: calc(10px + env(safe-area-inset-left, 0px));
          right: auto;
          transform: translateX(-140%) translateY(-50%);
        }
        .gn-bar.dock-left.is-open { transform: translateX(0) translateY(-50%); }
        .gn-bar.dock-right {
          left: auto;
          right: calc(10px + env(safe-area-inset-right, 0px));
          transform: translateX(140%) translateY(-50%);
        }
        .gn-bar.dock-right.is-open { transform: translateX(0) translateY(-50%); }
        .gn-bar.dock-left .gn-sep, .gn-bar.dock-right .gn-sep {
          width: 22px; height: 1px; margin: 2px 0;
        }
        .gn-bar.dock-left .sw-group, .gn-bar.dock-right .sw-group {
          flex-direction: column;
        }
        .gn-bar.dock-left .tbtn-lbl, .gn-bar.dock-right .tbtn-lbl {
          display: none;
        }
        @media (pointer: coarse) {
          .tbtn { height: 38px; min-width: 38px; padding: 0 10px; font-size: 13px; }
          .c-dot { width: 24px; height: 24px; }
          .w-dot { width: 32px; height: 32px; }
        }
        .gn-grip {
          cursor: grab;
          padding: 4px 3px;
          color: var(--sl);
          font-size: 13px;
          line-height: 1;
          flex-shrink: 0;
        }
        .gn-grip:active { cursor: grabbing; }
        .gn-sep {
          width: 1px;
          height: 22px;
          background: var(--ln);
          margin: 0 3px;
          flex-shrink: 0;
        }
        .tbtn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          height: 32px;
          padding: 0 8px;
          border-radius: 9px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--ink);
          font: 600 12px/1 var(--sans);
          cursor: pointer;
          white-space: nowrap;
          flex-shrink: 0;
          transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
        }
        .tbtn:hover { background: var(--pn); }
        .tbtn.is-active {
          background: var(--accent-soft);
          border-color: var(--accent);
          color: var(--accent);
        }
        .tbtn.is-on {
          background: var(--sage-soft);
          border-color: var(--sage);
          color: var(--sage);
        }
        .tbtn.is-blue {
          background: var(--blue-soft);
          border-color: var(--blue);
          color: var(--blue);
        }
        .tbtn:disabled {
          opacity: 0.38;
          cursor: default;
        }
        .tbtn svg { width: 15px; height: 15px; flex-shrink: 0; }

        /* Swatches & Width Dots */
        .sw-group {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 0 2px;
          flex-shrink: 0;
        }
        .c-dot {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: 2px solid transparent;
          cursor: pointer;
          padding: 0;
          box-shadow: inset 0 0 0 1px rgba(0,0,0,0.14);
          transition: transform 0.12s ease;
          flex-shrink: 0;
        }
        .c-dot:hover { transform: scale(1.12); }
        .c-dot.is-active {
          border-color: var(--accent);
          box-shadow: 0 0 0 2px var(--card-solid), 0 0 0 3.5px var(--accent);
        }
        .c-picker {
          width: 22px;
          height: 22px;
          padding: 0;
          border: 1px solid var(--ln);
          border-radius: 50%;
          background: transparent;
          cursor: pointer;
          overflow: hidden;
        }
        .w-dot {
          width: 24px;
          height: 24px;
          border-radius: 7px;
          border: 1px solid transparent;
          background: transparent;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
        }
        .w-dot:hover { background: var(--pn); }
        .w-dot.is-active { background: var(--accent-soft); border-color: var(--accent); }
        .w-dot span {
          border-radius: 50%;
          background: var(--ink);
          display: block;
        }

        /* Eraser / Export Sub-Popover */
        .sub-pop {
          position: fixed;
          z-index: 2147483015;
          display: none;
          padding: 8px 10px;
          border-radius: 12px;
          border: 1px solid var(--ln);
          background: var(--card-solid);
          box-shadow: var(--shadow);
          gap: 6px;
          align-items: center;
          flex-wrap: wrap;
          max-width: 300px;
        }
        .sub-pop.is-open { display: flex; }

        /* Lasso Action Bar */
        .lasso-bar {
          position: fixed;
          z-index: 2147483012;
          display: none;
          align-items: center;
          gap: 5px;
          padding: 5px 8px;
          border-radius: 11px;
          border: 1px solid var(--ln);
          background: var(--card-solid);
          box-shadow: var(--shadow);
          user-select: none;
        }
        .lasso-bar.is-open { display: inline-flex; }

        /* GoodNotes Scratchpad Paper Modal */
        .scratch {
          position: fixed;
          right: 18px;
          bottom: 70px;
          width: min(560px, calc(100vw - 24px));
          height: min(600px, calc(100vh - 140px));
          z-index: 2147483008;
          display: none;
          flex-direction: column;
          border-radius: 16px;
          border: 1px solid var(--ln);
          background: var(--card-solid);
          box-shadow: var(--shadow);
          overflow: hidden;
        }
        .scratch.is-open { display: flex; }
        .sc-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 8px 12px;
          border-bottom: 1px solid var(--ln);
          background: var(--pn);
          user-select: none;
          flex-wrap: wrap;
        }
        .sc-title {
          font: 700 13px/1.2 var(--sans);
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .sc-stage {
          position: relative;
          flex: 1;
          background-color: var(--paper-bg);
          overflow: hidden;
        }
        .sc-stage[data-paper="dot"] {
          background-image: radial-gradient(var(--paper-line) 1.25px, transparent 1.25px);
          background-size: 20px 20px;
        }
        .sc-stage[data-paper="grid"] {
          background-image:
            linear-gradient(to right, var(--paper-line) 1px, transparent 1px),
            linear-gradient(to bottom, var(--paper-line) 1px, transparent 1px);
          background-size: 24px 24px;
        }
        .sc-stage[data-paper="ruled"] {
          background-image: linear-gradient(to bottom, transparent 27px, var(--paper-line) 28px);
          background-size: 100% 28px;
        }
        .sc-stage[data-paper="blank"] {
          background-image: none;
        }
        .sc-svg, .sc-hl-svg, .sc-canvas {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
        }
        .sc-hl-svg { pointer-events: none; mix-blend-mode: multiply; }
        :host([data-dark="1"]) .sc-hl-svg { mix-blend-mode: screen; }
        .sc-svg { pointer-events: none; }
        .sc-canvas { cursor: crosshair; }

        /* GoodNotes Magnified Zoom Writing Box (iPad Signature Feature) */
        .zm-target {
          position: fixed;
          z-index: 2147483004;
          display: none;
          border: 2px solid var(--blue);
          border-radius: 10px;
          background: rgba(46,93,148,0.06);
          box-shadow: 0 0 0 1px rgba(255,255,255,0.45), 0 6px 20px rgba(46,93,148,0.18);
          pointer-events: none;
        }
        .zm-target.is-open { display: block; }
        .zm-target-grip {
          position: absolute;
          top: -24px;
          left: 0;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 3px 9px;
          border-radius: 8px 8px 0 0;
          background: var(--blue);
          color: #fff;
          font: 600 11px/1.2 var(--sans);
          cursor: move;
          pointer-events: auto;
          touch-action: none;
          user-select: none;
        }
        .zm-box {
          position: fixed;
          left: calc(10px + env(safe-area-inset-left, 0px));
          right: calc(10px + env(safe-area-inset-right, 0px));
          bottom: calc(10px + env(safe-area-inset-bottom, 0px));
          height: 220px;
          z-index: 2147483011;
          display: none;
          flex-direction: column;
          border-radius: 16px;
          border: 1.5px solid var(--blue);
          background: var(--card-solid);
          box-shadow: var(--shadow);
          overflow: hidden;
          user-select: none;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
        }
        .zm-box.is-open { display: flex; }
        .zm-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 6px 10px;
          background: var(--pn);
          border-bottom: 1px solid var(--ln);
          flex-wrap: nowrap;
          overflow-x: auto;
        }
        .zm-ctx {
          font: 500 11.5px/1.2 var(--sans);
          color: var(--ink-soft);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 38vw;
        }
        .zm-stage {
          position: relative;
          flex: 1;
          background-color: var(--paper-bg);
          background-image:
            linear-gradient(to bottom, transparent 39px, var(--paper-line) 40px),
            radial-gradient(var(--paper-line) 1px, transparent 1px);
          background-size: 100% 40px, 20px 20px;
          overflow: hidden;
        }
        .zm-advance-zone {
          position: absolute;
          top: 0;
          right: 0;
          bottom: 0;
          width: 18%;
          background: linear-gradient(to right, rgba(46,93,148,0.04), rgba(46,93,148,0.14));
          border-left: 1.5px dashed rgba(46,93,148,0.45);
          pointer-events: none;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          padding-bottom: 6px;
          font: 600 10.5px/1 var(--sans);
          color: var(--blue);
          opacity: 0.78;
        }
        .zm-hl-svg, .zm-pen-svg, .zm-canvas {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
        }
        .zm-hl-svg { pointer-events: none; mix-blend-mode: multiply; }
        :host([data-dark="1"]) .zm-hl-svg { mix-blend-mode: screen; }
        .zm-pen-svg { pointer-events: none; }
        .zm-canvas { cursor: crosshair; }

        /* Mode Hint Pill */
        .ink-hint {
          position: fixed;
          left: calc(16px + env(safe-area-inset-left, 0px));
          bottom: calc(18px + env(safe-area-inset-bottom, 0px));
          z-index: 2147483006;
          display: none;
          align-items: center;
          gap: 7px;
          padding: 6px 11px;
          border-radius: 999px;
          border: 1px solid var(--ln);
          background: var(--card);
          backdrop-filter: blur(10px);
          color: var(--ink-soft);
          font: 500 11.5px/1.2 var(--mono);
          box-shadow: var(--shadow);
          user-select: none;
        }
        .ink-hint.is-open { display: inline-flex; }
      </style>

      <!-- GoodNotes Top / Side Floating Toolbar -->
      <div class="gn-bar" id="gn-bar" role="toolbar" aria-label="GoodNotes 手写批注工具栏">
        <span class="gn-grip" id="gn-grip" title="按住拖动工具栏">⋮⋮</span>

        <button class="tbtn" data-tool="fountain" type="button" title="钢笔 · 压感与倾斜笔锋 (1)">🖋<span class="tbtn-lbl"> 钢笔</span></button>
        <button class="tbtn" data-tool="ball" type="button" title="圆珠笔 · 均匀清晰适合写公式 (2)">🖊<span class="tbtn-lbl"> 圆珠笔</span></button>
        <button class="tbtn" data-tool="pencil" type="button" title="铅笔 · 支持 Apple Pencil 倾斜侧锋阴影 (3)">✏️<span class="tbtn-lbl"> 铅笔</span></button>
        <button class="tbtn" data-tool="brush" type="button" title="画笔 · 强笔锋标注 (4)">🖌<span class="tbtn-lbl"> 画笔</span></button>
        <button class="tbtn" data-tool="highlighter" type="button" title="荧光笔 · 正片叠底不遮字 + 自动拉直 (5)">🖍<span class="tbtn-lbl"> 荧光</span></button>
        <button class="tbtn" data-tool="eraser" type="button" title="橡皮擦 · 整笔擦 / 仅擦荧光笔 (6)">🧹<span class="tbtn-lbl"> 橡皮</span></button>
        <button class="tbtn" data-tool="lasso" type="button" title="套索 · 圈选移动/改色/复制/删除 (7)">⬭<span class="tbtn-lbl"> 套索</span></button>
        <button class="tbtn" data-tool="laser" type="button" title="激光笔 · 1秒渐隐红光指示轨迹 (8)">🔴<span class="tbtn-lbl"> 激光</span></button>

        <span class="gn-sep"></span>

        <div class="sw-group" id="gn-colors"></div>
        <input class="c-picker" id="gn-custom-color" type="color" value="#c45d3e" title="自定义颜色" />

        <span class="gn-sep"></span>

        <div class="sw-group" id="gn-widths">
          <button class="w-dot" data-wi="0" type="button" title="细笔划"><span style="width:5px;height:5px;"></span></button>
          <button class="w-dot" data-wi="1" type="button" title="中笔划"><span style="width:9px;height:9px;"></span></button>
          <button class="w-dot" data-wi="2" type="button" title="粗笔划"><span style="width:13px;height:13px;"></span></button>
        </div>

        <span class="gn-sep"></span>

        <button class="tbtn" id="btn-snap" type="button" title="停顿 0.4 秒自动规整为直线/箭头/矩形/椭圆 (GoodNotes Draw & Hold)">◇<span class="tbtn-lbl"> 规整</span></button>
        <button class="tbtn" id="btn-scribble" type="button" title="GoodNotes 6 涂抹擦除：写错字来回涂抹即可自动擦除">✨<span class="tbtn-lbl"> 涂抹擦</span></button>
        <button class="tbtn" id="btn-zoom" type="button" title="GoodNotes 放大书写框：底部 2.2× 放大写小字并自动右移换行 (Z)">🔍<span class="tbtn-lbl"> 放大框</span></button>
        <button class="tbtn" id="btn-palm" type="button" title="Apple Pencil 防误触：仅手写笔可书写，手指专用于滚动缩放与双指撤销">✋<span class="tbtn-lbl"> 防误触</span></button>
        <button class="tbtn" id="btn-margin" type="button" title="宽屏右侧展开 300px GoodNotes 留白批注区">📐<span class="tbtn-lbl"> 留白</span></button>
        <button class="tbtn" id="btn-scratch" type="button" title="打开可切换点阵/方格/横线的公式演算草稿纸">🗒️<span class="tbtn-lbl"> 草稿纸</span></button>

        <span class="gn-sep"></span>

        <button class="tbtn" id="btn-dock" type="button" title="切换工具栏停靠位置（顶部 / 左侧防右手误触 / 右侧防左手误触）">⇄</button>
        <button class="tbtn" id="btn-undo" type="button" title="撤销 (⌘Z / iPad 双指轻点)">↩</button>
        <button class="tbtn" id="btn-redo" type="button" title="重做 (⌘⇧Z / iPad 三指轻点)">↪</button>
        <button class="tbtn" id="btn-vis" type="button" title="显示或隐藏页内所有笔迹">👁</button>
        <button class="tbtn" id="btn-export" type="button" title="导出手写笔迹为 SVG / PNG">⬇</button>
        <button class="tbtn" id="btn-exit" type="button" title="退出手写回到阅读/划词模式 (Esc / W)">✕</button>
      </div>

      <!-- Eraser & Export Sub-Popovers -->
      <div class="sub-pop" id="eraser-pop">
        <button class="tbtn" id="er-all" type="button">整笔擦</button>
        <button class="tbtn" id="er-hl" type="button">仅擦荧光笔</button>
        <span class="gn-sep"></span>
        <button class="tbtn" id="er-clear-page" type="button" style="color:var(--bad);">清空本页</button>
      </div>

      <div class="sub-pop" id="export-pop">
        <button class="tbtn" id="exp-page-svg" type="button">导出本页笔迹 SVG</button>
        <button class="tbtn" id="exp-scratch-png" type="button">导出草稿纸 PNG</button>
        <button class="tbtn" id="exp-scratch-svg" type="button">导出草稿纸 SVG</button>
      </div>

      <!-- Lasso Action Bar -->
      <div class="lasso-bar" id="lasso-bar">
        <span style="font:600 11.5px/1 var(--mono);color:var(--sl);padding:0 3px;" id="lasso-cnt">0 笔</span>
        <div class="sw-group" id="lasso-colors"></div>
        <span class="gn-sep"></span>
        <button class="tbtn" id="lasso-dup" type="button" title="复制选中笔迹">⧉ 复制</button>
        <button class="tbtn" id="lasso-del" type="button" style="color:var(--bad);" title="删除选中笔迹">🗑 删除</button>
        <button class="tbtn" id="lasso-cancel" type="button">✕</button>
      </div>

      <!-- GoodNotes Paper Scratchpad -->
      <div class="scratch" id="scratch" role="dialog" aria-label="公式演算草稿纸">
        <div class="sc-head">
          <div class="sc-title">🗒️ 演算草稿纸 <span style="font:500 11px/1 var(--mono);color:var(--sl);" id="sc-count">0 笔</span></div>
          <div style="display:inline-flex;align-items:center;gap:4px;">
            <button class="tbtn" data-paper="dot" type="button" style="height:26px;padding:0 7px;">点阵</button>
            <button class="tbtn" data-paper="grid" type="button" style="height:26px;padding:0 7px;">方格</button>
            <button class="tbtn" data-paper="ruled" type="button" style="height:26px;padding:0 7px;">横线</button>
            <button class="tbtn" data-paper="blank" type="button" style="height:26px;padding:0 7px;">空白</button>
            <span class="gn-sep" style="height:16px;"></span>
            <button class="tbtn" id="sc-png" type="button" style="height:26px;padding:0 7px;" title="保存高清 PNG">PNG</button>
            <button class="tbtn" id="sc-clear" type="button" style="height:26px;padding:0 7px;color:var(--bad);">清空</button>
            <button class="tbtn" id="sc-close" type="button" style="height:26px;padding:0 7px;">✕</button>
          </div>
        </div>
        <div class="sc-stage" id="sc-stage" data-paper="dot">
          <svg class="sc-hl-svg" id="sc-hl-svg"></svg>
          <svg class="sc-svg" id="sc-svg"></svg>
          <canvas class="sc-canvas" id="sc-canvas"></canvas>
        </div>
      </div>

      <!-- GoodNotes Magnified Zoom Writing Box -->
      <div class="zm-target" id="zm-target">
        <div class="zm-target-grip" id="zm-target-grip">🔍 拖动定位放大区</div>
      </div>
      <div class="zm-box" id="zm-box" role="region" aria-label="GoodNotes 放大书写框">
        <div class="zm-head">
          <div style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
            <strong style="font-size:12px;color:var(--blue);flex-shrink:0;">🔍 2.2× 放大书写</strong>
            <span class="zm-ctx" id="zm-ctx">拖动上方蓝框至任意公式或段落</span>
          </div>
          <div style="display:inline-flex;align-items:center;gap:3px;flex-shrink:0;">
            <button class="tbtn" id="zm-up" type="button" style="height:28px;min-width:28px;padding:0 6px;" title="上移">↑</button>
            <button class="tbtn" id="zm-down" type="button" style="height:28px;min-width:28px;padding:0 6px;" title="下移">↓</button>
            <button class="tbtn" id="zm-left" type="button" style="height:28px;min-width:28px;padding:0 6px;" title="左移">←</button>
            <button class="tbtn" id="zm-right" type="button" style="height:28px;min-width:28px;padding:0 6px;" title="右移">→</button>
            <button class="tbtn" id="zm-newline" type="button" style="height:28px;padding:0 8px;" title="换行回到左侧">↵ 换行</button>
            <button class="tbtn" id="zm-auto" type="button" style="height:28px;padding:0 8px;" title="写到右侧蓝区自动右移">自动右移</button>
            <button class="tbtn" id="zm-close" type="button" style="height:28px;min-width:28px;padding:0 6px;">✕</button>
          </div>
        </div>
        <div class="zm-stage" id="zm-stage">
          <div class="zm-advance-zone" id="zm-advance-zone">写至此处自动右移 →</div>
          <svg class="zm-hl-svg" id="zm-hl-svg"></svg>
          <svg class="zm-pen-svg" id="zm-pen-svg"></svg>
          <canvas class="zm-canvas" id="zm-canvas"></canvas>
        </div>
      </div>

      <div class="ink-hint" id="ink-hint"></div>
    `;

    document.body.appendChild(host);

    const $ = (id) => shadow.getElementById(id);
    const barEl = $("gn-bar");
    const gripEl = $("gn-grip");
    const colorsEl = $("gn-colors");
    const customColorEl = $("gn-custom-color");
    const widthsEl = $("gn-widths");
    const eraserPop = $("eraser-pop");
    const exportPop = $("export-pop");
    const lassoBar = $("lasso-bar");
    const lassoCnt = $("lasso-cnt");
    const lassoColors = $("lasso-colors");
    const scratchEl = $("scratch");
    const scStage = $("sc-stage");
    const scHlSvg = $("sc-hl-svg");
    const scPenSvg = $("sc-svg");
    const scratchCanvas = $("sc-canvas");
    const scCount = $("sc-count");
    const zmTargetEl = $("zm-target");
    const zmTargetGrip = $("zm-target-grip");
    const zmBoxEl = $("zm-box");
    const zmCtxEl = $("zm-ctx");
    const zmStage = $("zm-stage");
    const zmAdvanceZone = $("zm-advance-zone");
    const zmHlSvg = $("zm-hl-svg");
    const zmPenSvg = $("zm-pen-svg");
    const zoomCanvas = $("zm-canvas");
    const hintEl = $("ink-hint");

    function syncDarkAttr() {
      const dark = bridge.isDark();
      host.setAttribute("data-dark", dark ? "1" : "0");
      renderColors();
      renderPageSvgs();
      renderScratchSvg();
      if (zoomOpen) renderZoomMirror();
    }

    // ---------- Toolbar State Rendering ----------
    function activeToolColor() {
      return prefs.toolColor[prefs.tool] || (prefs.tool === "highlighter" ? "#f7d459" : "ink-auto");
    }

    function activeToolSize() {
      const preset = TOOL_PRESETS[prefs.tool] || TOOL_PRESETS.fountain;
      const idx = prefs.toolWidthIdx[prefs.tool] ?? 1;
      return preset.widths[idx] || preset.widths[1];
    }

    function renderColors() {
      const dark = bridge.isDark();
      const list = prefs.tool === "highlighter" ? HL_PALETTE : PEN_PALETTE;
      const cur = activeToolColor();
      colorsEl.innerHTML = list
        .map((c) => {
          const hex = dark ? c.dark : c.light;
          return `<button class="c-dot ${cur === c.id ? "is-active" : ""}" data-cid="${c.id}" type="button" title="${c.label}" style="background:${hex};"></button>`;
        })
        .join("");

      lassoColors.innerHTML = PEN_PALETTE.slice(0, 5)
        .map((c) => {
          const hex = dark ? c.dark : c.light;
          return `<button class="c-dot" data-lcid="${c.id}" type="button" title="改为${c.label}" style="background:${hex};width:17px;height:17px;"></button>`;
        })
        .join("");
    }

    function updateHint() {
      if (!inkActive) {
        hintEl.classList.remove("is-open");
        return;
      }
      const names = {
        fountain: "钢笔",
        ball: "圆珠笔",
        pencil: "铅笔(支持侧锋)",
        brush: "画笔",
        highlighter: "荧光笔",
        eraser: prefs.eraserHlOnly ? "仅擦荧光" : "整笔擦",
        lasso: "套索",
        laser: "激光笔",
      };
      const extra = [];
      if (prefs.palmReject) extra.push("仅笔写防误触");
      if (prefs.scribbleErase && ["fountain", "ball", "pencil", "brush"].includes(prefs.tool)) extra.push("涂抹擦");
      if (prefs.holdToSnap && INK_DRAW_TOOLS.includes(prefs.tool)) extra.push("停顿规整");
      if (IS_IPAD) extra.push("双指撤销/三指重做");
      hintEl.textContent = `✏️ ${names[prefs.tool] || prefs.tool}${extra.length ? " · " + extra.join(" · ") : ""}`;
      hintEl.classList.add("is-open");
    }

    function updateUndoButtons() {
      $("btn-undo").disabled = undoStack.length === 0;
      $("btn-redo").disabled = redoStack.length === 0;
    }

    function updateBadges() {
      const st = bridge.getStore();
      const pageCnt = (st.strokes || []).filter((s) => !s.deleted).length;
      const scCnt = (st.scratchStrokes || []).filter((s) => !s.deleted).length;
      bridge.setInkBadge(pageCnt + scCnt);
      scCount.textContent = `${scCnt} 笔`;
    }

    function applyDockClass() {
      barEl.classList.remove("dock-left", "dock-right");
      if (prefs.dockPos === "left") {
        barEl.classList.remove("is-dragged");
        barEl.style.left = "";
        barEl.style.top = "";
        barEl.classList.add("dock-left");
      } else if (prefs.dockPos === "right") {
        barEl.classList.remove("is-dragged");
        barEl.style.left = "";
        barEl.style.top = "";
        barEl.classList.add("dock-right");
      } else {
        if (!barEl.classList.contains("is-dragged")) {
          barEl.style.left = "";
          barEl.style.top = "";
        }
      }
    }

    function renderToolbar() {
      applyDockClass();
      shadow.querySelectorAll("[data-tool]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.tool === prefs.tool);
      });
      const wi = prefs.toolWidthIdx[prefs.tool] ?? 1;
      widthsEl.querySelectorAll(".w-dot").forEach((b) => {
        b.classList.toggle("is-active", Number(b.dataset.wi) === wi);
      });
      $("btn-snap").classList.toggle("is-on", prefs.holdToSnap);
      $("btn-scribble").classList.toggle("is-on", prefs.scribbleErase);
      $("btn-zoom").classList.toggle("is-blue", zoomOpen);
      $("btn-palm").classList.toggle("is-blue", prefs.palmReject);
      $("btn-margin").classList.toggle("is-on", prefs.marginExpanded);
      $("btn-scratch").classList.toggle("is-active", scratchOpen);
      $("btn-vis").classList.toggle("is-active", !prefs.showStrokes);
      $("er-all").classList.toggle("is-active", !prefs.eraserHlOnly);
      $("er-hl").classList.toggle("is-active", prefs.eraserHlOnly);
      $("zm-auto").classList.toggle("is-blue", prefs.zoomAutoAdvance);
      zmAdvanceZone.style.display = prefs.zoomAutoAdvance ? "flex" : "none";
      shadow.querySelectorAll("[data-paper]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.paper === prefs.scratchPaper);
      });
      scStage.setAttribute("data-paper", prefs.scratchPaper);
      renderColors();
      updateUndoButtons();
      updateHint();
      updateBadges();
      applyTouchAction();
    }

    function closeSubPops() {
      eraserPop.classList.remove("is-open");
      exportPop.classList.remove("is-open");
    }

    function positionPopBelow(pop, anchorBtn) {
      const r = anchorBtn.getBoundingClientRect();
      pop.classList.add("is-open");
      const pw = pop.offsetWidth || 180;
      const left = Math.max(10, Math.min(window.innerWidth - pw - 10, r.left + r.width / 2 - pw / 2));
      pop.style.left = left + "px";
      pop.style.top = r.bottom + 8 + "px";
    }

    // ---------- Committed Vector SVG Rendering (Page + Scratchpad) ----------
    function getAnchorOffsetInSvg(anchorKey) {
      const svgRect = penSvg.getBoundingClientRect();
      if (!anchorKey || anchorKey === "__doc__") {
        const rr = bridge.getContentRoot().getBoundingClientRect();
        return { ox: rr.left - svgRect.left, oy: rr.top - svgRect.top };
      }
      let el = blockRegistry.keyToEl.get(anchorKey);
      if (!el || !document.contains(el)) {
        if (anchorKey.startsWith("id:")) el = document.getElementById(anchorKey.slice(3));
      }
      if (!el) {
        const rr = bridge.getContentRoot().getBoundingClientRect();
        return { ox: rr.left - svgRect.left, oy: rr.top - svgRect.top };
      }
      const er = el.getBoundingClientRect();
      return { ox: er.left - svgRect.left, oy: er.top - svgRect.top };
    }

    function strokeToSvgGroupMarkup(stroke, ox, oy, dark, isSelected) {
      const isHl = stroke.tool === "highlighter";
      const isPencil = stroke.tool === "pencil";
      const hex = resolveColor(stroke.color, dark);
      const opacity = isHl
        ? dark ? 0.38 : 0.48
        : isPencil
          ? stroke.shading ? 0.46 : 0.8
          : stroke.opacity ?? 1;
      let inner = "";
      if (stroke.shape) {
        inner = buildShapeSvgInner(stroke.shape, hex, stroke.size || 3.4, isHl);
      } else {
        const d = renderStrokePathD(stroke);
        if (!d) return "";
        inner = `<path d="${d}" fill="${hex}" />`;
      }
      const selOutline = isSelected ? ` filter="drop-shadow(0 0 3px rgba(46,93,148,0.85))"` : "";
      return `<g data-sid="${stroke.id}" data-anchor="${stroke.anchor || "__doc__"}" transform="translate(${ox.toFixed(1)},${oy.toFixed(1)})" opacity="${opacity}"${selOutline}>${inner}</g>`;
    }

    function renderPageSvgs() {
      resizeOverlayMetrics();
      if (!prefs.showStrokes) {
        hlSvg.innerHTML = "";
        penSvg.innerHTML = "";
        return;
      }
      const dark = bridge.isDark();
      const strokes = (bridge.getStore().strokes || []).filter((s) => !s.deleted);
      let hlParts = "";
      let penParts = "";
      for (let i = 0; i < strokes.length; i++) {
        const s = strokes[i];
        const { ox, oy } = getAnchorOffsetInSvg(s.anchor);
        const sel = lassoState.surface === "page" && lassoState.selectedIds.has(s.id);
        const markup = strokeToSvgGroupMarkup(s, ox, oy, dark, sel);
        if (s.tool === "highlighter") hlParts += markup;
        else penParts += markup;
      }
      hlSvg.innerHTML = hlParts;
      penSvg.innerHTML = penParts;
    }

    function repositionPageStrokesFast() {
      resizeOverlayMetrics();
      const groups = document.querySelectorAll("#dz-ink-hl-svg g[data-anchor], #dz-ink-pen-svg g[data-anchor]");
      for (let i = 0; i < groups.length; i++) {
        const g = groups[i];
        const { ox, oy } = getAnchorOffsetInSvg(g.getAttribute("data-anchor"));
        g.setAttribute("transform", `translate(${ox.toFixed(1)},${oy.toFixed(1)})`);
      }
    }

    function renderScratchSvg() {
      const dark = bridge.isDark();
      const strokes = (bridge.getStore().scratchStrokes || []).filter((s) => !s.deleted);
      let hlParts = "";
      let penParts = "";
      for (let i = 0; i < strokes.length; i++) {
        const s = strokes[i];
        const sel = lassoState.surface === "scratch" && lassoState.selectedIds.has(s.id);
        const markup = strokeToSvgGroupMarkup(s, 0, 0, dark, sel);
        if (s.tool === "highlighter") hlParts += markup;
        else penParts += markup;
      }
      scHlSvg.innerHTML = hlParts;
      scPenSvg.innerHTML = penParts;
    }

    function resizeScratchCanvas() {
      const r = scStage.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      scratchCanvas.width = Math.round(r.width * dpr);
      scratchCanvas.height = Math.round(r.height * dpr);
      const ctx = scratchCanvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // ---------- GoodNotes Magnified Zoom Writing Box Helpers ----------
    function resizeZoomCanvas() {
      const r = zmStage.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      zoomCanvas.width = Math.round(r.width * dpr);
      zoomCanvas.height = Math.round(r.height * dpr);
      const ctx = zoomCanvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      zoomTarget.w = Math.max(140, Math.round(r.width / ZOOM_SCALE));
      zoomTarget.h = Math.max(54, Math.round(r.height / ZOOM_SCALE));
      syncZoomTargetUI();
    }

    function updateZoomContextSnippet() {
      const cx = zoomTarget.left + zoomTarget.w / 2;
      const cy = zoomTarget.top + zoomTarget.h / 2;
      const anchor = findAnchorBlockForViewportPt(cx, cy, bridge.getContentRoot(), blockRegistry);
      const txt = anchor && anchor.el ? (anchor.el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 44) : "";
      zmCtxEl.textContent = txt ? `当前区域：${txt}` : "拖动上方蓝框定位至公式或段落";
    }

    function syncZoomTargetUI() {
      zoomTarget.left = Math.max(8, Math.min(window.innerWidth - zoomTarget.w - 8, zoomTarget.left));
      zoomTarget.top = Math.max(58, Math.min(window.innerHeight - 250 - zoomTarget.h, zoomTarget.top));
      zmTargetEl.style.left = zoomTarget.left + "px";
      zmTargetEl.style.top = zoomTarget.top + "px";
      zmTargetEl.style.width = zoomTarget.w + "px";
      zmTargetEl.style.height = zoomTarget.h + "px";
      updateZoomContextSnippet();
      if (zoomOpen) renderZoomMirror();
    }

    function renderZoomMirror() {
      if (!zoomOpen) return;
      const svgRect = penSvg.getBoundingClientRect();
      const vx = zoomTarget.left - svgRect.left;
      const vy = zoomTarget.top - svgRect.top;
      const vw = zoomTarget.w;
      const vh = zoomTarget.h;
      const vb = `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
      zmHlSvg.setAttribute("viewBox", vb);
      zmPenSvg.setAttribute("viewBox", vb);
      zmHlSvg.innerHTML = hlSvg.innerHTML;
      zmPenSvg.innerHTML = penSvg.innerHTML;
    }

    function moveZoomTarget(dx, dy, isNewline) {
      if (isNewline) {
        zoomTarget.left = zoomTarget.lineStartLeft;
        zoomTarget.top += Math.round(zoomTarget.h * 0.78);
        if (zoomTarget.top + zoomTarget.h > window.innerHeight - 245) {
          window.scrollBy({ top: Math.round(zoomTarget.h * 1.4), behavior: "smooth" });
          zoomTarget.top -= Math.round(zoomTarget.h * 0.8);
        }
      } else {
        zoomTarget.left += dx;
        zoomTarget.top += dy;
        if (dx === 0 && dy !== 0) zoomTarget.lineStartLeft = zoomTarget.left;
      }
      syncZoomTargetUI();
    }

    // ---------- Coordinate Helpers (Viewport <-> Stroke Space) ----------
    function strokePointsInViewport(stroke, surface) {
      const pts = stroke.shape ? sampleShapePoints(stroke.shape) : stroke.pts || [];
      if (surface === "scratch") {
        const sr = scStage.getBoundingClientRect();
        return pts.map((p) => [p[0] + sr.left, p[1] + sr.top]);
      }
      const svgRect = penSvg.getBoundingClientRect();
      const { ox, oy } = getAnchorOffsetInSvg(stroke.anchor);
      const baseX = svgRect.left + ox;
      const baseY = svgRect.top + oy;
      return pts.map((p) => [p[0] + baseX, p[1] + baseY]);
    }

    // ---------- Lasso Selection State ----------
    const lassoState = {
      surface: "page",
      selectedIds: new Set(),
      bbox: null, // viewport bbox of selected strokes
      dragging: false,
      dragStart: null,
      dragDelta: { dx: 0, dy: 0 },
      dragSnapshots: new Map(),
    };

    function clearLassoSelection() {
      const had = lassoState.selectedIds.size > 0;
      lassoState.selectedIds.clear();
      lassoState.bbox = null;
      lassoState.dragging = false;
      lassoBar.classList.remove("is-open");
      if (had) {
        renderPageSvgs();
        renderScratchSvg();
        clearLiveCanvas(liveCanvas);
        clearLiveCanvas(scratchCanvas);
      }
    }

    function computeLassoViewportBBox() {
      const arr = lassoState.surface === "scratch" ? bridge.getStore().scratchStrokes : bridge.getStore().strokes;
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      let count = 0;
      for (const s of arr || []) {
        if (s.deleted || !lassoState.selectedIds.has(s.id)) continue;
        count++;
        const vpts = strokePointsInViewport(s, lassoState.surface);
        for (const p of vpts) {
          if (p[0] < minX) minX = p[0];
          if (p[1] < minY) minY = p[1];
          if (p[0] > maxX) maxX = p[0];
          if (p[1] > maxY) maxY = p[1];
        }
      }
      if (!count || !isFinite(minX)) return null;
      return { minX: minX - 8, minY: minY - 8, maxX: maxX + 8, maxY: maxY + 8, count };
    }

    function drawLassoBoxOnCanvas(canvas, surface) {
      const ctx = canvas.getContext("2d");
      clearLiveCanvas(canvas);
      if (!lassoState.bbox || lassoState.surface !== surface) return;
      const offset = surface === "scratch" ? scStage.getBoundingClientRect() : { left: 0, top: 0 };
      const b = lassoState.bbox;
      const x = b.minX - offset.left + lassoState.dragDelta.dx;
      const y = b.minY - offset.top + lassoState.dragDelta.dy;
      const w = b.maxX - b.minX;
      const h = b.maxY - b.minY;
      ctx.save();
      ctx.strokeStyle = "#2e5d94";
      ctx.fillStyle = "rgba(46,93,148,0.06)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, w, h, 8) : ctx.rect(x, y, w, h);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function showLassoBar() {
      const b = computeLassoViewportBBox();
      lassoState.bbox = b;
      if (!b) {
        clearLassoSelection();
        return;
      }
      lassoCnt.textContent = `${b.count} 笔`;
      lassoBar.classList.add("is-open");
      const bw = lassoBar.offsetWidth || 260;
      const left = Math.max(10, Math.min(window.innerWidth - bw - 10, (b.minX + b.maxX) / 2 - bw / 2));
      const top = Math.max(60, b.minY - 46);
      lassoBar.style.left = left + "px";
      lassoBar.style.top = top + "px";
      drawLassoBoxOnCanvas(lassoState.surface === "scratch" ? scratchCanvas : liveCanvas, lassoState.surface);
    }

    // ---------- Live Drawing Engine (Shared for Page & Scratchpad!) ----------
    function clearLiveCanvas(canvas) {
      const ctx = canvas.getContext("2d");
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawLiveShapeCanvas(ctx, shape, hex, size, isHl, dark) {
      ctx.save();
      ctx.strokeStyle = hex;
      ctx.lineWidth = isHl ? size : Math.max(1.2, size * 0.9);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.globalAlpha = isHl ? (dark ? 0.38 : 0.45) : 1;
      ctx.beginPath();
      if (shape.kind === "line" || shape.kind === "arrow") {
        ctx.moveTo(shape.x1, shape.y1);
        ctx.lineTo(shape.x2, shape.y2);
        ctx.stroke();
        if (shape.kind === "arrow") {
          const ang = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1);
          const headLen = Math.max(10, Math.min(22, ctx.lineWidth * 4.2));
          ctx.beginPath();
          ctx.moveTo(shape.x2 + Math.cos(ang - Math.PI * 0.82) * headLen, shape.y2 + Math.sin(ang - Math.PI * 0.82) * headLen);
          ctx.lineTo(shape.x2, shape.y2);
          ctx.lineTo(shape.x2 + Math.cos(ang + Math.PI * 0.82) * headLen, shape.y2 + Math.sin(ang + Math.PI * 0.82) * headLen);
          ctx.stroke();
        }
      } else if (shape.kind === "rect") {
        ctx.roundRect ? ctx.roundRect(shape.x, shape.y, shape.w, shape.h, 4) : ctx.rect(shape.x, shape.y, shape.w, shape.h);
        ctx.stroke();
      } else if (shape.kind === "ellipse") {
        ctx.ellipse(shape.cx, shape.cy, Math.max(1, shape.rx), Math.max(1, shape.ry), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (shape.kind === "triangle" && shape.pts) {
        ctx.moveTo(shape.pts[0][0], shape.pts[0][1]);
        ctx.lineTo(shape.pts[1][0], shape.pts[1][1]);
        ctx.lineTo(shape.pts[2][0], shape.pts[2][1]);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }

    function attachDrawingSurface(canvas, surface) {
      let activePtrId = null;
      let effectiveTool = "fountain";
      let rawPts = []; // canvas-local [x, y, pressure]
      let predictedPts = []; // 120Hz Apple Pencil predicted future tip points (live preview only!)
      let sawRealPressure = false;
      let sawShading = false;
      let holdTimer = null;
      let holdAnchorPt = null;
      let snappedShape = null; // live Hold-to-Snap shape
      let snappedOrigin = null;
      let eraserBatch = new Map(); // id -> beforeSnapshot
      let hoverPt = null; // Apple Pencil Hover (M-series iPad Pro / Air)
      let rafId = null;

      function toLocal(clientX, clientY) {
        // Using getBoundingClientRect() guarantees exact alignment even under iPad Safari visualViewport pinch-zoom!
        const r = canvas.getBoundingClientRect();
        return [clientX - r.left, clientY - r.top];
      }

      function localToViewport(lx, ly) {
        if (surface === "zoom") {
          return [zoomTarget.left + lx / ZOOM_SCALE, zoomTarget.top + ly / ZOOM_SCALE];
        }
        const r = canvas.getBoundingClientRect();
        return [r.left + lx, r.top + ly];
      }

      function clearHold() {
        if (holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
      }

      function scheduleHoldCheck(pt) {
        clearHold();
        if (!prefs.holdToSnap || !INK_DRAW_TOOLS.includes(effectiveTool) || snappedShape) return;
        holdAnchorPt = pt;
        holdTimer = setTimeout(() => {
          holdTimer = null;
          const shape = classifyAndSnapShape(rawPts);
          if (shape) {
            snappedShape = shape;
            snappedOrigin = { lastPt: pt.slice(), baseShape: JSON.parse(JSON.stringify(shape)) };
            bridge.showToast(`◇ 已规整为${shape.label}（按住拖动可微调）`);
            scheduleRender();
          }
        }, HOLD_SNAP_MS);
      }

      function eraseAtViewportPt(vx, vy) {
        const store = bridge.getStore();
        const targetSurface = surface === "scratch" ? "scratch" : "page";
        const arr = targetSurface === "scratch" ? store.scratchStrokes : store.strokes;
        const r = surface === "zoom" ? prefs.eraserRadius / ZOOM_SCALE : prefs.eraserRadius;
        let hitAny = false;
        const now = Date.now();
        for (let i = 0; i < arr.length; i++) {
          const s = arr[i];
          if (s.deleted) continue;
          if (prefs.eraserHlOnly && s.tool !== "highlighter") continue;
          const vpts = strokePointsInViewport(s, targetSurface);
          if (vpts.length === 0) continue;
          const bb = getPointsBBox(vpts);
          const pad = r + (s.size || 4);
          if (vx < bb.minX - pad || vx > bb.maxX + pad || vy < bb.minY - pad || vy > bb.maxY + pad) continue;
          let hit = false;
          if (vpts.length === 1) {
            hit = Math.hypot(vx - vpts[0][0], vy - vpts[0][1]) <= pad;
          } else {
            for (let j = 1; j < vpts.length; j++) {
              if (pointToSegDist(vx, vy, vpts[j - 1][0], vpts[j - 1][1], vpts[j][0], vpts[j][1]) <= pad) {
                hit = true;
                break;
              }
            }
          }
          if (hit) {
            if (!eraserBatch.has(s.id)) eraserBatch.set(s.id, JSON.parse(JSON.stringify(s)));
            s.deleted = true;
            s.updatedAt = now;
            hitAny = true;
          }
        }
        if (hitAny) {
          if (targetSurface === "scratch") renderScratchSvg();
          else {
            renderPageSvgs();
            if (zoomOpen) renderZoomMirror();
          }
          updateBadges();
        }
      }

      function renderLaserLoop() {
        laserRaf = null;
        const now = performance.now();
        laserPoints = laserPoints.filter((pt) => now - pt.t < 1100);
        const ctx = canvas.getContext("2d");
        clearLiveCanvas(canvas);
        if (laserPoints.length > 1) {
          ctx.save();
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          for (let i = 1; i < laserPoints.length; i++) {
            const p0 = laserPoints[i - 1];
            const p1 = laserPoints[i];
            const age = (now - p1.t) / 1100;
            const alpha = Math.max(0, 1 - age);
            ctx.strokeStyle = `rgba(232, 62, 54, ${(alpha * 0.92).toFixed(2)})`;
            ctx.shadowColor = "rgba(232, 62, 54, 0.85)";
            ctx.shadowBlur = 10 * alpha;
            ctx.lineWidth = Math.max(1.5, 6 * alpha);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          const head = laserPoints[laserPoints.length - 1];
          const headAlpha = Math.max(0, 1 - (now - head.t) / 1100);
          ctx.fillStyle = `rgba(255, 255, 255, ${headAlpha.toFixed(2)})`;
          ctx.shadowColor = "#e83e36";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(head.x, head.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          laserRaf = requestAnimationFrame(renderLaserLoop);
        }
      }

      function drawHoverReticle(ctx, dark) {
        if (!hoverPt || activePtrId !== null) return;
        const tool = prefs.tool;
        ctx.save();
        if (tool === "eraser") {
          ctx.strokeStyle = dark ? "rgba(236,229,218,0.75)" : "rgba(35,31,27,0.65)";
          ctx.lineWidth = 1.3;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(hoverPt.x, hoverPt.y, prefs.eraserRadius, 0, Math.PI * 2);
          ctx.stroke();
        } else if (tool === "laser") {
          ctx.fillStyle = "rgba(232,62,54,0.65)";
          ctx.beginPath();
          ctx.arc(hoverPt.x, hoverPt.y, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (tool === "lasso") {
          ctx.strokeStyle = "#2e5d94";
          ctx.lineWidth = 1.4;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(hoverPt.x, hoverPt.y, 9, 0, Math.PI * 2);
          ctx.stroke();
        } else if (tool === "highlighter") {
          const hex = resolveColor(activeToolColor(), dark);
          const sz = activeToolSize() * (surface === "zoom" ? ZOOM_SCALE : 1);
          ctx.fillStyle = hex;
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(hoverPt.x - 4, hoverPt.y - sz / 2, 8, sz, 4) : ctx.rect(hoverPt.x - 4, hoverPt.y - sz / 2, 8, sz);
          ctx.fill();
        } else {
          const hex = resolveColor(activeToolColor(), dark);
          const baseR = Math.max(2.5, (activeToolSize() * (surface === "zoom" ? ZOOM_SCALE : 1)) / 2);
          const rx = baseR * (1 + (hoverPt.tiltFactor || 0) * (tool === "pencil" ? 1.5 : 0.4));
          ctx.strokeStyle = hex;
          ctx.lineWidth = 1.35;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.ellipse(hoverPt.x, hoverPt.y, rx, baseR, hoverPt.azimuth || 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = hex;
          ctx.beginPath();
          ctx.arc(hoverPt.x, hoverPt.y, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      function renderLiveFrame() {
        rafId = null;
        if (effectiveTool === "laser" && laserPoints.length > 0) return;
        const ctx = canvas.getContext("2d");
        clearLiveCanvas(canvas);
        const dark = bridge.isDark();

        if (activePtrId === null) {
          drawHoverReticle(ctx, dark);
          return;
        }

        if (effectiveTool === "eraser") {
          const last = rawPts[rawPts.length - 1];
          if (last) {
            ctx.save();
            ctx.strokeStyle = dark ? "rgba(236,229,218,0.8)" : "rgba(35,31,27,0.7)";
            ctx.fillStyle = "rgba(196,93,62,0.12)";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(last[0], last[1], prefs.eraserRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          return;
        }

        if (effectiveTool === "lasso") {
          if (lassoState.dragging) {
            drawLassoBoxOnCanvas(canvas, surface);
            return;
          }
          if (rawPts.length > 1) {
            ctx.save();
            ctx.strokeStyle = "#2e5d94";
            ctx.fillStyle = "rgba(46,93,148,0.08)";
            ctx.lineWidth = 1.6;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(rawPts[0][0], rawPts[0][1]);
            for (let i = 1; i < rawPts.length; i++) ctx.lineTo(rawPts[i][0], rawPts[i][1]);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          return;
        }

        const isHl = effectiveTool === "highlighter";
        const isPencil = effectiveTool === "pencil";
        const hex = resolveColor(activeToolColor(), dark);
        const size = activeToolSize() * (surface === "zoom" ? ZOOM_SCALE : 1);

        if (snappedShape) {
          drawLiveShapeCanvas(ctx, snappedShape, hex, size, isHl, dark);
          return;
        }

        if (rawPts.length === 0) return;
        const preset = TOOL_PRESETS[effectiveTool] || TOOL_PRESETS.fountain;
        const previewPts = predictedPts.length ? rawPts.concat(predictedPts) : rawPts;
        const outline = PerfectFreehand.getStroke(
          previewPts,
          Object.assign({}, preset.pf, { size, simulatePressure: !sawRealPressure, last: false })
        );
        if (!outline.length) return;
        const path = new Path2D(getSvgPathFromStroke(outline, true));
        ctx.save();
        ctx.fillStyle = hex;
        ctx.globalAlpha = isHl ? (dark ? 0.36 : 0.42) : isPencil ? (sawShading ? 0.46 : 0.8) : 1;
        ctx.fill(path);
        ctx.restore();
      }

      function scheduleRender() {
        if (!rafId) rafId = requestAnimationFrame(renderLiveFrame);
      }

      // iPadOS Safari Palm Rejection + Scribble Guard at touchstart & touchmove levels
      function handleSafariTouch(e) {
        if (surface === "page" && !inkActive) return;
        const touches = e.touches || [];
        let hasStylus = false;
        for (let i = 0; i < touches.length; i++) {
          if (touches[i].touchType === "stylus") {
            hasStylus = true;
            break;
          }
        }
        // Always prevent default for Apple Pencil so Safari never scrolls or triggers Scribble
        if (hasStylus) {
          e.preventDefault();
          return;
        }
        // Multi-touch fingers always stay native (pinch-to-zoom + 2/3-finger tap undo/redo)
        if (touches.length >= 2) return;
        // Single finger: if palm rejection ON, let finger scroll natively; if OFF, draw cleanly
        if (!prefs.palmReject) {
          e.preventDefault();
        }
      }
      canvas.addEventListener("touchstart", handleSafariTouch, { passive: false });
      canvas.addEventListener("touchmove", handleSafariTouch, { passive: false });

      canvas.addEventListener("pointerdown", (e) => {
        if (surface === "page" && !inkActive) return;
        if (e.button === 2) return; // right click
        // Auto-activate palm rejection when Apple Pencil / Stylus is detected
        if (e.pointerType === "pen" && !prefs.palmReject) {
          prefs.palmReject = true;
          savePrefs(prefs);
          renderToolbar();
          bridge.showToast("✋ 检测到 Apple Pencil，已自动开启防误触（手指专用于滚动缩放）");
        }
        if (prefs.palmReject && e.pointerType === "touch") return;
        if (e.pointerType === "pen") e.preventDefault();

        closeSubPops();
        hoverPt = null;
        if (zoomTarget.autoAdvanceTimer) {
          clearTimeout(zoomTarget.autoAdvanceTimer);
          zoomTarget.autoAdvanceTimer = null;
        }
        activePtrId = e.pointerId;
        try {
          canvas.setPointerCapture?.(e.pointerId);
        } catch (_) {}

        const [lx, ly] = toLocal(e.clientX, e.clientY);

        // Check if dragging an active lasso selection box!
        if (
          surface !== "zoom" &&
          prefs.tool === "lasso" &&
          lassoState.surface === surface &&
          lassoState.bbox &&
          e.clientX >= lassoState.bbox.minX &&
          e.clientX <= lassoState.bbox.maxX &&
          e.clientY >= lassoState.bbox.minY &&
          e.clientY <= lassoState.bbox.maxY
        ) {
          effectiveTool = "lasso";
          lassoState.dragging = true;
          lassoState.dragStart = { x: e.clientX, y: e.clientY };
          lassoState.dragDelta = { dx: 0, dy: 0 };
          lassoState.dragSnapshots.clear();
          const arr = surface === "scratch" ? bridge.getStore().scratchStrokes : bridge.getStore().strokes;
          for (const s of arr || []) {
            if (!s.deleted && lassoState.selectedIds.has(s.id)) {
              lassoState.dragSnapshots.set(s.id, JSON.parse(JSON.stringify(s)));
            }
          }
          lassoBar.classList.remove("is-open");
          return;
        }

        if (lassoState.selectedIds.size > 0) clearLassoSelection();

        // Hardware stylus eraser button (Apple Pencil / Surface Pen rear eraser)
        const isBarrelEraser = e.pointerType === "pen" && (e.button === 5 || e.buttons === 32);
        effectiveTool = isBarrelEraser ? "eraser" : prefs.tool;
        if (surface === "zoom" && (effectiveTool === "lasso" || effectiveTool === "laser")) {
          effectiveTool = "fountain";
        }

        if (effectiveTool === "laser") {
          laserPoints.push({ x: lx, y: ly, t: performance.now() });
          if (!laserRaf) laserRaf = requestAnimationFrame(renderLaserLoop);
          return;
        }

        const mod = computeModulatedPressure(e, effectiveTool);
        sawRealPressure = mod.isReal;
        sawShading = mod.shading;
        rawPts = [[lx, ly, mod.pressure]];
        predictedPts = [];
        snappedShape = null;
        snappedOrigin = null;
        eraserBatch = new Map();
        sawRawUpdate = false;

        if (effectiveTool === "eraser") {
          const [vx, vy] = localToViewport(lx, ly);
          eraseAtViewportPt(vx, vy);
        } else {
          scheduleHoldCheck([lx, ly]);
        }
        scheduleRender();
      });

      function onMove(e) {
        if (activePtrId === null || e.pointerId !== activePtrId) return;

        if (effectiveTool === "laser") {
          const coalesced = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
          const samples = coalesced && coalesced.length ? coalesced : [e];
          const now = performance.now();
          for (let i = 0; i < samples.length; i++) {
            const [lx, ly] = toLocal(samples[i].clientX, samples[i].clientY);
            laserPoints.push({ x: lx, y: ly, t: now });
          }
          if (!laserRaf) laserRaf = requestAnimationFrame(renderLaserLoop);
          return;
        }

        if (effectiveTool === "lasso" && lassoState.dragging) {
          lassoState.dragDelta = { dx: e.clientX - lassoState.dragStart.x, dy: e.clientY - lassoState.dragStart.y };
          const svgRoot = surface === "scratch" ? [scHlSvg, scPenSvg] : [hlSvg, penSvg];
          for (const id of lassoState.selectedIds) {
            for (const rootSvg of svgRoot) {
              const g = rootSvg.querySelector(`g[data-sid="${id}"]`);
              if (g) {
                const orig = lassoState.dragSnapshots.get(id);
                const base = surface === "scratch" ? { ox: 0, oy: 0 } : getAnchorOffsetInSvg(orig?.anchor);
                g.setAttribute("transform", `translate(${(base.ox + lassoState.dragDelta.dx).toFixed(1)},${(base.oy + lassoState.dragDelta.dy).toFixed(1)})`);
              }
            }
          }
          scheduleRender();
          return;
        }

        const coalesced = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
        const samples = coalesced && coalesced.length ? coalesced : [e];
        for (let i = 0; i < samples.length; i++) {
          const ev = samples[i];
          const [lx, ly] = toLocal(ev.clientX, ev.clientY);
          const mod = computeModulatedPressure(ev, effectiveTool);
          if (mod.isReal) sawRealPressure = true;
          if (mod.shading) sawShading = true;

          // Live resize of Hold-to-Snap shape while finger/pencil stays down!
          if (snappedShape) {
            if (snappedShape.kind === "line" || snappedShape.kind === "arrow") {
              const sn = snapAxisAngle(snappedShape.x1, snappedShape.y1, lx, ly);
              snappedShape.x2 = sn.x2;
              snappedShape.y2 = sn.y2;
            } else if (snappedShape.kind === "rect") {
              snappedShape.w = Math.max(10, lx - snappedShape.x);
              snappedShape.h = Math.max(10, ly - snappedShape.y);
            } else if (snappedShape.kind === "ellipse") {
              snappedShape.rx = Math.max(8, Math.abs(lx - snappedShape.cx));
              snappedShape.ry = Math.max(8, Math.abs(ly - snappedShape.cy));
            }
            continue;
          }

          rawPts.push([lx, ly, mod.pressure]);
          if (effectiveTool === "eraser") {
            const [vx, vy] = localToViewport(lx, ly);
            eraseAtViewportPt(vx, vy);
          } else if (holdAnchorPt && distPt([lx, ly], holdAnchorPt) > HOLD_SNAP_RADIUS) {
            scheduleHoldCheck([lx, ly]);
          }
        }

        // Harvest 120Hz Apple Pencil predicted points for zero-latency live preview (never committed)
        predictedPts = [];
        if (INK_DRAW_TOOLS.includes(effectiveTool) && !snappedShape && typeof e.getPredictedEvents === "function") {
          const preds = e.getPredictedEvents() || [];
          for (let i = 0; i < Math.min(3, preds.length); i++) {
            const [px, py] = toLocal(preds[i].clientX, preds[i].clientY);
            const pmod = computeModulatedPressure(preds[i], effectiveTool);
            predictedPts.push([px, py, pmod.pressure]);
          }
        }
        scheduleRender();
      }

      let sawRawUpdate = false;

      // Use pointerrawupdate for 120Hz/240Hz Apple Pencil when available, safely falling back to pointermove
      if ("onpointerrawupdate" in window) {
        canvas.addEventListener("pointerrawupdate", (e) => {
          if (activePtrId === null || e.pointerId !== activePtrId) return;
          sawRawUpdate = true;
          onMove(e);
        });
      }
      canvas.addEventListener("pointermove", (e) => {
        // Apple Pencil Hover Preview (M2/M4 iPad Pro & Air: pointerType='pen' && buttons===0)
        if (activePtrId === null) {
          if (e.pointerType === "pen" && e.buttons === 0 && (surface !== "page" || inkActive)) {
            const [lx, ly] = toLocal(e.clientX, e.clientY);
            const tilt = extractStylusTilt(e);
            hoverPt = { x: lx, y: ly, tiltFactor: tilt.tiltFactor, azimuth: tilt.azimuth };
            scheduleRender();
          }
          return;
        }
        if (e.pointerId !== activePtrId) return;
        if (sawRawUpdate && !lassoState.dragging) return;
        onMove(e);
      });
      canvas.addEventListener("pointerleave", () => {
        if (hoverPt) {
          hoverPt = null;
          scheduleRender();
        }
      });

      function onUpOrCancel(e) {
        if (activePtrId === null || e.pointerId !== activePtrId) return;
        clearHold();
        predictedPts = [];
        activePtrId = null;
        try {
          canvas.releasePointerCapture?.(e.pointerId);
        } catch (_) {}

        if (effectiveTool === "laser") return;

        const targetSurface = surface === "scratch" ? "scratch" : "page";

        // 1. Finish Eraser
        if (effectiveTool === "eraser") {
          clearLiveCanvas(canvas);
          if (eraserBatch.size > 0) {
            const changes = [];
            for (const [id, before] of eraserBatch.entries()) {
              changes.push({ id, before, after: null });
            }
            pushUndo({ surface: targetSurface, changes });
            bridge.saveAndSync();
          }
          return;
        }

        // 2. Finish Lasso Drag OR Lasso Selection
        if (effectiveTool === "lasso") {
          if (lassoState.dragging) {
            lassoState.dragging = false;
            const { dx, dy } = lassoState.dragDelta;
            lassoState.dragDelta = { dx: 0, dy: 0 };
            if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
              const store = bridge.getStore();
              const arr = targetSurface === "scratch" ? store.scratchStrokes : store.strokes;
              const changes = [];
              const now = Date.now();
              for (const s of arr || []) {
                if (s.deleted || !lassoState.selectedIds.has(s.id)) continue;
                const before = lassoState.dragSnapshots.get(s.id);
                translateStrokeData(s, dx, dy);
                s.updatedAt = now;
                changes.push({ id: s.id, before, after: JSON.parse(JSON.stringify(s)) });
              }
              if (changes.length) {
                pushUndo({ surface: targetSurface, changes });
                bridge.saveAndSync();
              }
            }
            if (targetSurface === "scratch") renderScratchSvg();
            else {
              renderPageSvgs();
              if (zoomOpen) renderZoomMirror();
            }
            showLassoBar();
            return;
          }

          clearLiveCanvas(canvas);
          if (rawPts.length >= 3) {
            const r = canvas.getBoundingClientRect();
            const polyVp = rawPts.map((p) => [p[0] + r.left, p[1] + r.top]);
            const arr = targetSurface === "scratch" ? bridge.getStore().scratchStrokes : bridge.getStore().strokes;
            lassoState.surface = targetSurface;
            lassoState.selectedIds.clear();
            for (const s of arr || []) {
              if (s.deleted) continue;
              const vpts = strokePointsInViewport(s, targetSurface);
              if (!vpts.length) continue;
              let insideCnt = 0;
              for (let i = 0; i < vpts.length; i++) {
                if (pointInPolygon(vpts[i][0], vpts[i][1], polyVp)) insideCnt++;
              }
              if (insideCnt >= Math.max(1, Math.ceil(vpts.length * 0.45))) {
                lassoState.selectedIds.add(s.id);
              }
            }
            if (lassoState.selectedIds.size > 0) {
              if (targetSurface === "scratch") renderScratchSvg();
              else renderPageSvgs();
              showLassoBar();
            }
          }
          return;
        }

        // 3. GoodNotes 6 Scribble-to-Erase check!
        clearLiveCanvas(canvas);
        if (rawPts.length === 0) return;

        if (
          prefs.scribbleErase &&
          !snappedShape &&
          ["fountain", "ball", "pencil", "brush"].includes(effectiveTool) &&
          isScribbleEraseGesture(rawPts)
        ) {
          const vpPts = rawPts.map((p) => localToViewport(p[0], p[1]));
          const scBB = getPointsBBox(vpPts);
          const arr = targetSurface === "scratch" ? bridge.getStore().scratchStrokes : bridge.getStore().strokes;
          const now = Date.now();
          const changes = [];
          for (let i = 0; i < (arr || []).length; i++) {
            const s = arr[i];
            if (s.deleted) continue;
            const vpts = strokePointsInViewport(s, targetSurface);
            if (!vpts.length) continue;
            const bb = getPointsBBox(vpts);
            const overlap =
              !(bb.maxX + 6 < scBB.minX || bb.minX - 6 > scBB.maxX || bb.maxY + 6 < scBB.minY || bb.minY - 6 > scBB.maxY);
            if (!overlap) continue;
            // Verify at least one point actually falls near the scribble path
            let touches = false;
            for (let k = 0; k < vpts.length && !touches; k++) {
              if (vpts[k][0] >= scBB.minX - 6 && vpts[k][0] <= scBB.maxX + 6 && vpts[k][1] >= scBB.minY - 6 && vpts[k][1] <= scBB.maxY + 6) {
                touches = true;
              }
            }
            if (touches) {
              const before = JSON.parse(JSON.stringify(s));
              s.deleted = true;
              s.updatedAt = now;
              changes.push({ id: s.id, before, after: null });
            }
          }
          if (changes.length > 0) {
            pushUndo({ surface: targetSurface, changes });
            bridge.saveAndSync();
            if (targetSurface === "scratch") renderScratchSvg();
            else {
              renderPageSvgs();
              if (zoomOpen) renderZoomMirror();
            }
            updateBadges();
            bridge.showToast(`✨ 涂抹擦除 ${changes.length} 笔（双指轻点可撤销）`);
            return;
          }
        }

        // 4. Commit Pen / Pencil / Highlighter / Hold-to-Snap Shape Stroke
        let finalShape = snappedShape;
        if (!finalShape && effectiveTool === "highlighter" && prefs.hlStraighten) {
          finalShape = maybeStraightenHighlighter(rawPts);
        }

        const now = Date.now();
        let anchorKey = "__scratch__";
        let relPts = [];
        let relShape = null;

        if (surface === "scratch") {
          relPts = finalShape ? [] : compactPoints(rawPts, 0.45);
          relShape = finalShape;
        } else {
          // Map canvas-local coords to page viewport coords (handles both direct page AND 2.2× Zoom Box!)
          let pagePts = rawPts;
          let pageShape = finalShape ? JSON.parse(JSON.stringify(finalShape)) : null;

          if (surface === "zoom") {
            pagePts = rawPts.map((p) => [zoomTarget.left + p[0] / ZOOM_SCALE, zoomTarget.top + p[1] / ZOOM_SCALE, p[2]]);
            if (pageShape) {
              if (pageShape.kind === "line" || pageShape.kind === "arrow") {
                pageShape.x1 = zoomTarget.left + pageShape.x1 / ZOOM_SCALE;
                pageShape.y1 = zoomTarget.top + pageShape.y1 / ZOOM_SCALE;
                pageShape.x2 = zoomTarget.left + pageShape.x2 / ZOOM_SCALE;
                pageShape.y2 = zoomTarget.top + pageShape.y2 / ZOOM_SCALE;
              } else if (pageShape.kind === "rect") {
                pageShape.x = zoomTarget.left + pageShape.x / ZOOM_SCALE;
                pageShape.y = zoomTarget.top + pageShape.y / ZOOM_SCALE;
                pageShape.w /= ZOOM_SCALE;
                pageShape.h /= ZOOM_SCALE;
              } else if (pageShape.kind === "ellipse") {
                pageShape.cx = zoomTarget.left + pageShape.cx / ZOOM_SCALE;
                pageShape.cy = zoomTarget.top + pageShape.cy / ZOOM_SCALE;
                pageShape.rx /= ZOOM_SCALE;
                pageShape.ry /= ZOOM_SCALE;
              } else if (pageShape.kind === "triangle" && pageShape.pts) {
                pageShape.pts = pageShape.pts.map((pt) => [zoomTarget.left + pt[0] / ZOOM_SCALE, zoomTarget.top + pt[1] / ZOOM_SCALE]);
              }
            }
          } else {
            const cr = canvas.getBoundingClientRect();
            if (cr.left !== 0 || cr.top !== 0) {
              pagePts = rawPts.map((p) => [p[0] + cr.left, p[1] + cr.top, p[2]]);
              if (pageShape) {
                const tmp = { shape: pageShape, pts: [] };
                translateStrokeData(tmp, cr.left, cr.top);
                pageShape = tmp.shape;
              }
            }
          }

          // Semantic DOM Block Anchoring!
          const sample = pageShape ? sampleShapePoints(pageShape) : pagePts;
          const bb = getPointsBBox(sample);
          const anchor = findAnchorBlockForViewportPt(bb.cx, bb.cy, bridge.getContentRoot(), blockRegistry);
          anchorKey = anchor.key;
          const ox = anchor.rect.left;
          const oy = anchor.rect.top;
          if (pageShape) {
            relShape = JSON.parse(JSON.stringify(pageShape));
            const tmp = { shape: relShape, pts: [] };
            translateStrokeData(tmp, -ox, -oy);
            relShape = tmp.shape;
          } else {
            const shifted = pagePts.map((p) => [p[0] - ox, p[1] - oy, p[2]]);
            relPts = compactPoints(shifted, 0.45);
          }
        }

        const stroke = {
          id: genStrokeId(),
          tool: effectiveTool,
          color: activeToolColor(),
          size: activeToolSize(),
          simPressure: !sawRealPressure,
          shading: effectiveTool === "pencil" ? sawShading : false,
          anchor: anchorKey,
          pts: relPts,
          shape: relShape || null,
          createdAt: now,
          updatedAt: now,
          deleted: false,
        };

        const store = bridge.getStore();
        const arr = targetSurface === "scratch" ? store.scratchStrokes : store.strokes;
        arr.push(stroke);
        pushUndo({
          surface: targetSurface,
          changes: [{ id: stroke.id, before: null, after: JSON.parse(JSON.stringify(stroke)) }],
        });
        bridge.saveAndSync();
        if (targetSurface === "scratch") renderScratchSvg();
        else {
          renderPageSvgs();
          if (zoomOpen) renderZoomMirror();
        }
        updateBadges();

        // GoodNotes Auto-Advance when writing reaches the right blue zone inside Zoom Box!
        if (surface === "zoom" && prefs.zoomAutoAdvance) {
          const lastX = rawPts[rawPts.length - 1][0];
          const stageW = zmStage.clientWidth || 500;
          if (lastX >= stageW * 0.8) {
            clearTimeout(zoomTarget.autoAdvanceTimer);
            zoomTarget.autoAdvanceTimer = setTimeout(() => {
              zoomTarget.autoAdvanceTimer = null;
              moveZoomTarget(Math.round(zoomTarget.w * 0.62), 0, false);
              bridge.showToast("🔍 放大框已自动右移");
            }, 650);
          }
        }
      }

      canvas.addEventListener("pointerup", onUpOrCancel);
      canvas.addEventListener("pointercancel", onUpOrCancel);
    }

    attachDrawingSurface(liveCanvas, "page");
    attachDrawingSurface(scratchCanvas, "scratch");
    attachDrawingSurface(zoomCanvas, "zoom");

    // ---------- Export Helpers (SVG & High-Res PNG) ----------
    function downloadBlob(filename, blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
    }

    function buildStandaloneSvg(surface) {
      const dark = bridge.isDark();
      if (surface === "scratch") {
        const w = scStage.clientWidth || 560;
        const h = scStage.clientHeight || 520;
        const bg = dark ? "#1e1c19" : "#fffdf8";
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${bg}"/><g style="mix-blend-mode:${dark ? "screen" : "multiply"}">${scHlSvg.innerHTML}</g><g>${scPenSvg.innerHTML}</g></svg>`;
      }
      const w = document.documentElement.scrollWidth || window.innerWidth;
      const h = Math.max(document.documentElement.scrollHeight, window.innerHeight);
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g style="mix-blend-mode:${dark ? "screen" : "multiply"}">${hlSvg.innerHTML}</g><g>${penSvg.innerHTML}</g></svg>`;
    }

    function exportScratchPng() {
      const svgText = buildStandaloneSvg("scratch");
      const w = scStage.clientWidth || 560;
      const h = scStage.clientHeight || 520;
      const scale = 2;
      const img = new Image();
      const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = w * scale;
        c.height = h * scale;
        const ctx = c.getContext("2d");
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob((pngBlob) => {
          if (pngBlob) downloadBlob(`${bridge.slug}-scratchpad.png`, pngBlob);
          bridge.showToast("已导出 2× 高清草稿纸 PNG");
        }, "image/png");
      };
      img.src = url;
    }

    // ---------- Mode Toggles ----------
    function setInkActive(force) {
      inkActive = typeof force === "boolean" ? force : !inkActive;
      document.documentElement.classList.toggle("dz-ink-active", inkActive);
      barEl.classList.toggle("is-open", inkActive);
      liveCanvas.classList.toggle("is-active", inkActive);
      bridge.setInkModeActive(inkActive);
      if (inkActive) {
        blockRegistry = buildBlockRegistry(bridge.getContentRoot());
        resizeOverlayMetrics();
        renderPageSvgs();
        syncVisualViewportUI();
      } else {
        closeSubPops();
        clearLassoSelection();
        if (zoomOpen) setZoomOpen(false);
      }
      renderToolbar();
    }

    function setScratchOpen(force) {
      scratchOpen = typeof force === "boolean" ? force : !scratchOpen;
      scratchEl.classList.toggle("is-open", scratchOpen);
      if (scratchOpen) {
        if (!inkActive) setInkActive(true);
        if (zoomOpen) setZoomOpen(false);
        requestAnimationFrame(() => {
          resizeScratchCanvas();
          renderScratchSvg();
        });
      }
      renderToolbar();
    }

    function setZoomOpen(force) {
      zoomOpen = typeof force === "boolean" ? force : !zoomOpen;
      zmBoxEl.classList.toggle("is-open", zoomOpen);
      zmTargetEl.classList.toggle("is-open", zoomOpen);
      if (zoomOpen) {
        if (!inkActive) setInkActive(true);
        if (scratchOpen) setScratchOpen(false);
        requestAnimationFrame(() => {
          resizeZoomCanvas();
          syncZoomTargetUI();
        });
      } else if (zoomTarget.autoAdvanceTimer) {
        clearTimeout(zoomTarget.autoAdvanceTimer);
        zoomTarget.autoAdvanceTimer = null;
      }
      renderToolbar();
    }

    function cycleDock() {
      const order = ["top", "left", "right"];
      prefs.dockPos = order[(order.indexOf(prefs.dockPos) + 1) % order.length];
      savePrefs(prefs);
      renderToolbar();
      const labels = { top: "顶部悬浮", left: "左侧停靠（防右手掌误触）", right: "右侧停靠（防左手掌误触）" };
      bridge.showToast(`工具栏已切换至${labels[prefs.dockPos]}`);
    }

    function applyMarginMode() {
      document.documentElement.classList.toggle("dz-ink-margin-open", prefs.marginExpanded);
      setTimeout(() => {
        blockRegistry = buildBlockRegistry(bridge.getContentRoot());
        repositionPageStrokesFast();
      }, 250);
    }

    // ---------- UI Event Wiring ----------
    barEl.addEventListener("click", (e) => {
      const toolBtn = e.target.closest("[data-tool]");
      if (toolBtn) {
        const t = toolBtn.dataset.tool;
        if (t === "eraser" && prefs.tool === "eraser") {
          if (eraserPop.classList.contains("is-open")) closeSubPops();
          else positionPopBelow(eraserPop, toolBtn);
          return;
        }
        closeSubPops();
        prefs.tool = t;
        savePrefs(prefs);
        if (t !== "lasso") clearLassoSelection();
        renderToolbar();
        return;
      }
      const cBtn = e.target.closest("[data-cid]");
      if (cBtn) {
        const t = INK_DRAW_TOOLS.includes(prefs.tool) ? prefs.tool : "fountain";
        prefs.toolColor[t] = cBtn.dataset.cid;
        savePrefs(prefs);
        renderToolbar();
        return;
      }
      const wBtn = e.target.closest("[data-wi]");
      if (wBtn) {
        const t = INK_DRAW_TOOLS.includes(prefs.tool) ? prefs.tool : "fountain";
        prefs.toolWidthIdx[t] = Number(wBtn.dataset.wi);
        savePrefs(prefs);
        renderToolbar();
      }
    });

    customColorEl.addEventListener("input", (e) => {
      const t = INK_DRAW_TOOLS.includes(prefs.tool) ? prefs.tool : "fountain";
      prefs.toolColor[t] = e.target.value;
      savePrefs(prefs);
      renderColors();
    });

    $("btn-snap").addEventListener("click", () => {
      prefs.holdToSnap = !prefs.holdToSnap;
      savePrefs(prefs);
      renderToolbar();
      bridge.showToast(prefs.holdToSnap ? "已开启停顿规整图形 (Draw & Hold)" : "已关闭图形规整");
    });

    $("btn-scribble").addEventListener("click", () => {
      prefs.scribbleErase = !prefs.scribbleErase;
      savePrefs(prefs);
      renderToolbar();
      bridge.showToast(prefs.scribbleErase ? "已开启 GoodNotes 6 涂抹擦除" : "已关闭涂抹擦除");
    });

    $("btn-zoom").addEventListener("click", () => setZoomOpen());
    $("btn-dock").addEventListener("click", cycleDock);

    // Zoom Box Navigation & Draggable Target Handle
    $("zm-up").addEventListener("click", () => moveZoomTarget(0, -Math.round(zoomTarget.h * 0.65), false));
    $("zm-down").addEventListener("click", () => moveZoomTarget(0, Math.round(zoomTarget.h * 0.65), false));
    $("zm-left").addEventListener("click", () => moveZoomTarget(-Math.round(zoomTarget.w * 0.55), 0, false));
    $("zm-right").addEventListener("click", () => moveZoomTarget(Math.round(zoomTarget.w * 0.55), 0, false));
    $("zm-newline").addEventListener("click", () => moveZoomTarget(0, 0, true));
    $("zm-auto").addEventListener("click", () => {
      prefs.zoomAutoAdvance = !prefs.zoomAutoAdvance;
      savePrefs(prefs);
      renderToolbar();
      bridge.showToast(prefs.zoomAutoAdvance ? "放大框写到右侧蓝区将自动右移" : "已关闭放大框自动右移");
    });
    $("zm-close").addEventListener("click", () => setZoomOpen(false));

    let dragZoomTarget = null;
    zmTargetGrip.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      dragZoomTarget = { ox: e.clientX - zoomTarget.left, oy: e.clientY - zoomTarget.top };
      try {
        zmTargetGrip.setPointerCapture?.(e.pointerId);
      } catch (_) {}
    });
    zmTargetGrip.addEventListener("pointermove", (e) => {
      if (!dragZoomTarget) return;
      zoomTarget.left = e.clientX - dragZoomTarget.ox;
      zoomTarget.top = e.clientY - dragZoomTarget.oy;
      zoomTarget.lineStartLeft = zoomTarget.left;
      syncZoomTargetUI();
    });
    zmTargetGrip.addEventListener("pointerup", () => {
      dragZoomTarget = null;
    });

    $("btn-palm").addEventListener("click", () => {
      prefs.palmReject = !prefs.palmReject;
      savePrefs(prefs);
      renderToolbar();
      bridge.showToast(prefs.palmReject ? "已开启 Apple Pencil 防误触（手指专用于滚动）" : "已关闭防误触（鼠标/触控均可书写）");
    });

    $("btn-margin").addEventListener("click", () => {
      prefs.marginExpanded = !prefs.marginExpanded;
      savePrefs(prefs);
      applyMarginMode();
      renderToolbar();
      bridge.showToast(prefs.marginExpanded ? "已展开右侧 300px 手写留白区" : "已恢复默认页宽");
    });

    $("btn-scratch").addEventListener("click", () => setScratchOpen());
    $("btn-undo").addEventListener("click", () => applyUndoRedo(undoStack, redoStack, true));
    $("btn-redo").addEventListener("click", () => applyUndoRedo(redoStack, undoStack, false));
    $("btn-vis").addEventListener("click", () => {
      prefs.showStrokes = !prefs.showStrokes;
      savePrefs(prefs);
      renderPageSvgs();
      renderToolbar();
      bridge.showToast(prefs.showStrokes ? "已显示页内手写笔迹" : "已暂时隐藏页内手写笔迹");
    });
    $("btn-export").addEventListener("click", (e) => {
      if (exportPop.classList.contains("is-open")) closeSubPops();
      else {
        closeSubPops();
        positionPopBelow(exportPop, e.currentTarget);
      }
    });
    $("btn-exit").addEventListener("click", () => setInkActive(false));

    // Eraser popover buttons
    $("er-all").addEventListener("click", () => {
      prefs.eraserHlOnly = false;
      savePrefs(prefs);
      renderToolbar();
      closeSubPops();
    });
    $("er-hl").addEventListener("click", () => {
      prefs.eraserHlOnly = true;
      savePrefs(prefs);
      renderToolbar();
      closeSubPops();
    });
    $("er-clear-page").addEventListener("click", () => {
      closeSubPops();
      const arr = bridge.getStore().strokes || [];
      const active = arr.filter((s) => !s.deleted);
      if (!active.length) return;
      const now = Date.now();
      const changes = active.map((s) => {
        const before = JSON.parse(JSON.stringify(s));
        s.deleted = true;
        s.updatedAt = now;
        return { id: s.id, before, after: null };
      });
      pushUndo({ surface: "page", changes });
      bridge.saveAndSync();
      renderPageSvgs();
      updateBadges();
      bridge.showToast("已清空本页笔迹（⌘Z 可撤销）");
    });

    // Export popover buttons
    $("exp-page-svg").addEventListener("click", () => {
      closeSubPops();
      downloadBlob(`${bridge.slug}-handwriting.svg`, new Blob([buildStandaloneSvg("page")], { type: "image/svg+xml;charset=utf-8" }));
      bridge.showToast("已导出本页矢量笔迹 SVG");
    });
    $("exp-scratch-png").addEventListener("click", () => {
      closeSubPops();
      exportScratchPng();
    });
    $("exp-scratch-svg").addEventListener("click", () => {
      closeSubPops();
      downloadBlob(`${bridge.slug}-scratchpad.svg`, new Blob([buildStandaloneSvg("scratch")], { type: "image/svg+xml;charset=utf-8" }));
      bridge.showToast("已导出草稿纸矢量 SVG");
    });

    // Lasso actions
    lassoColors.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lcid]");
      if (!btn || !lassoState.selectedIds.size) return;
      const newColor = btn.dataset.lcid;
      const arr = lassoState.surface === "scratch" ? bridge.getStore().scratchStrokes : bridge.getStore().strokes;
      const changes = [];
      const now = Date.now();
      for (const s of arr || []) {
        if (!s.deleted && lassoState.selectedIds.has(s.id)) {
          const before = JSON.parse(JSON.stringify(s));
          s.color = newColor;
          s.updatedAt = now;
          changes.push({ id: s.id, before, after: JSON.parse(JSON.stringify(s)) });
        }
      }
      if (changes.length) {
        pushUndo({ surface: lassoState.surface, changes });
        bridge.saveAndSync();
        if (lassoState.surface === "scratch") renderScratchSvg();
        else renderPageSvgs();
        bridge.showToast("已批量修改选中笔迹颜色");
      }
    });

    $("lasso-dup").addEventListener("click", () => {
      if (!lassoState.selectedIds.size) return;
      const arr = lassoState.surface === "scratch" ? bridge.getStore().scratchStrokes : bridge.getStore().strokes;
      const changes = [];
      const newIds = new Set();
      const now = Date.now();
      for (const s of (arr || []).slice()) {
        if (!s.deleted && lassoState.selectedIds.has(s.id)) {
          const copy = JSON.parse(JSON.stringify(s));
          copy.id = genStrokeId();
          copy.createdAt = now;
          copy.updatedAt = now;
          translateStrokeData(copy, 18, 18);
          arr.push(copy);
          newIds.add(copy.id);
          changes.push({ id: copy.id, before: null, after: JSON.parse(JSON.stringify(copy)) });
        }
      }
      if (changes.length) {
        lassoState.selectedIds = newIds;
        pushUndo({ surface: lassoState.surface, changes });
        bridge.saveAndSync();
        if (lassoState.surface === "scratch") renderScratchSvg();
        else renderPageSvgs();
        showLassoBar();
        updateBadges();
        bridge.showToast(`已复制 ${changes.length} 笔`);
      }
    });

    $("lasso-del").addEventListener("click", () => {
      if (!lassoState.selectedIds.size) return;
      const arr = lassoState.surface === "scratch" ? bridge.getStore().scratchStrokes : bridge.getStore().strokes;
      const changes = [];
      const now = Date.now();
      for (const s of arr || []) {
        if (!s.deleted && lassoState.selectedIds.has(s.id)) {
          const before = JSON.parse(JSON.stringify(s));
          s.deleted = true;
          s.updatedAt = now;
          changes.push({ id: s.id, before, after: null });
        }
      }
      if (changes.length) {
        pushUndo({ surface: lassoState.surface, changes });
        bridge.saveAndSync();
        clearLassoSelection();
        if (lassoState.surface === "scratch") renderScratchSvg();
        else renderPageSvgs();
        updateBadges();
        bridge.showToast(`已删除 ${changes.length} 笔（⌘Z 可撤销）`);
      }
    });

    $("lasso-cancel").addEventListener("click", clearLassoSelection);

    // Scratchpad controls
    scratchEl.addEventListener("click", (e) => {
      const pBtn = e.target.closest("[data-paper]");
      if (pBtn) {
        prefs.scratchPaper = pBtn.dataset.paper;
        savePrefs(prefs);
        renderToolbar();
      }
    });
    $("sc-png").addEventListener("click", exportScratchPng);
    $("sc-close").addEventListener("click", () => setScratchOpen(false));
    $("sc-clear").addEventListener("click", () => {
      const arr = bridge.getStore().scratchStrokes || [];
      const active = arr.filter((s) => !s.deleted);
      if (!active.length) return;
      const now = Date.now();
      const changes = active.map((s) => {
        const before = JSON.parse(JSON.stringify(s));
        s.deleted = true;
        s.updatedAt = now;
        return { id: s.id, before, after: null };
      });
      pushUndo({ surface: "scratch", changes });
      bridge.saveAndSync();
      renderScratchSvg();
      updateBadges();
      bridge.showToast("已清空草稿纸（⌘Z 可撤销）");
    });

    // Draggable Floating Toolbar
    gripEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const r = barEl.getBoundingClientRect();
      barEl.classList.add("is-dragged");
      barEl.style.left = r.left + "px";
      barEl.style.top = r.top + "px";
      dragToolbar = { ox: e.clientX - r.left, oy: e.clientY - r.top };
      try {
        gripEl.setPointerCapture?.(e.pointerId);
      } catch (_) {}
    });
    gripEl.addEventListener("pointermove", (e) => {
      if (!dragToolbar) return;
      const left = Math.max(8, Math.min(window.innerWidth - barEl.offsetWidth - 8, e.clientX - dragToolbar.ox));
      const top = Math.max(8, Math.min(window.innerHeight - barEl.offsetHeight - 8, e.clientY - dragToolbar.oy));
      barEl.style.left = left + "px";
      barEl.style.top = top + "px";
    });
    gripEl.addEventListener("pointerup", () => {
      dragToolbar = null;
    });

    // Apple Pencil Auto-Wake from Reading Mode!
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (inkActive || e.pointerType !== "pen") return;
        if (e.target && e.target.closest && e.target.closest("a, button, input, textarea, select, #dz-annotator-root, #dz-ink-root")) return;
        setInkActive(true);
        bridge.showToast("✏️ 检测到手写笔，已自动进入手写模式");
      },
      { passive: true }
    );

    // ---------- iPad Pro / Procreate Multi-Finger Tap Gestures (2-Finger Undo, 3-Finger Redo) ----------
    // Passive-only recognizer: ZERO interference with native Safari scrolling or pinch-to-zoom!
    const tapGesture = { active: false, startTime: 0, maxFingers: 0, maxMove: 0, origins: new Map() };
    document.addEventListener(
      "touchstart",
      (e) => {
        if (!inkActive && !scratchOpen && !zoomOpen) return;
        const touches = e.touches || [];
        let directCount = 0;
        for (let i = 0; i < touches.length; i++) {
          if (touches[i].touchType === "stylus") {
            tapGesture.active = false;
            return;
          }
          directCount++;
        }
        if (directCount >= 2) {
          if (!tapGesture.active) {
            tapGesture.active = true;
            tapGesture.startTime = performance.now();
            tapGesture.maxFingers = directCount;
            tapGesture.maxMove = 0;
            tapGesture.origins.clear();
          } else {
            tapGesture.maxFingers = Math.max(tapGesture.maxFingers, directCount);
          }
          for (let i = 0; i < touches.length; i++) {
            const t = touches[i];
            if (!tapGesture.origins.has(t.identifier)) {
              tapGesture.origins.set(t.identifier, [t.clientX, t.clientY]);
            }
          }
        }
      },
      { passive: true }
    );
    document.addEventListener(
      "touchmove",
      (e) => {
        if (!tapGesture.active) return;
        const touches = e.touches || [];
        for (let i = 0; i < touches.length; i++) {
          const t = touches[i];
          const orig = tapGesture.origins.get(t.identifier);
          if (orig) {
            const d = Math.hypot(t.clientX - orig[0], t.clientY - orig[1]);
            if (d > tapGesture.maxMove) tapGesture.maxMove = d;
          }
        }
      },
      { passive: true }
    );
    document.addEventListener(
      "touchend",
      (e) => {
        if (!tapGesture.active) return;
        if ((e.touches || []).length > 0) return;
        const dur = performance.now() - tapGesture.startTime;
        const fingers = tapGesture.maxFingers;
        const moved = tapGesture.maxMove;
        tapGesture.active = false;
        tapGesture.origins.clear();
        if (dur < 360 && moved < 22) {
          if (fingers === 2) {
            applyUndoRedo(undoStack, redoStack, true);
            bridge.showToast("↩ 双指轻点 · 已撤销");
          } else if (fingers === 3) {
            applyUndoRedo(redoStack, undoStack, false);
            bridge.showToast("↪ 三指轻点 · 已重做");
          }
        }
      },
      { passive: true }
    );

    // ---------- visualViewport Sync (iPad Safari Pinch-Zoom Toolbar Pinning) ----------
    function syncVisualViewportUI() {
      const vv = window.visualViewport;
      if (!vv || !inkActive) return;
      if (vv.scale > 1.04 && prefs.dockPos === "top" && !barEl.classList.contains("is-dragged")) {
        const inv = 1 / vv.scale;
        barEl.style.left = `${vv.offsetLeft + vv.width / 2}px`;
        barEl.style.top = `${vv.offsetTop + 10 * inv}px`;
        barEl.style.transformOrigin = "top center";
        barEl.style.transform = `translateX(-50%) scale(${inv.toFixed(3)})`;
      } else if (!barEl.classList.contains("is-dragged")) {
        barEl.style.transformOrigin = "";
        barEl.style.transform = "";
        applyDockClass();
      }
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", () => {
        resizeOverlayMetrics();
        syncVisualViewportUI();
        if (zoomOpen) renderZoomMirror();
      });
      window.visualViewport.addEventListener("scroll", () => {
        syncVisualViewportUI();
        if (zoomOpen) renderZoomMirror();
      });
    }

    // Keyboard Shortcuts
    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || e.target?.isContentEditable) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (!inkActive && !scratchOpen) return;
        e.preventDefault();
        if (e.shiftKey) applyUndoRedo(redoStack, undoStack, false);
        else applyUndoRedo(undoStack, redoStack, true);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        if (!inkActive && !scratchOpen) return;
        e.preventDefault();
        applyUndoRedo(redoStack, undoStack, false);
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key.toLowerCase() === "w") {
          setInkActive();
          return;
        }
        if (inkActive) {
          if (e.code === "Space" && !e.repeat) {
            liveCanvas.classList.remove("is-active");
            return;
          }
          if (e.key.toLowerCase() === "z") {
            setZoomOpen();
            return;
          }
          const map = {
            "1": "fountain",
            "2": "ball",
            "3": "pencil",
            "4": "brush",
            "5": "highlighter",
            "6": "eraser",
            "7": "lasso",
            "8": "laser",
          };
          if (map[e.key]) {
            prefs.tool = map[e.key];
            savePrefs(prefs);
            if (prefs.tool !== "lasso") clearLassoSelection();
            renderToolbar();
            return;
          }
          if (e.key === "Escape") {
            if (lassoState.selectedIds.size > 0) clearLassoSelection();
            else if (zoomOpen) setZoomOpen(false);
            else if (scratchOpen) setScratchOpen(false);
            else setInkActive(false);
          }
        }
      }
    });

    document.addEventListener("keyup", (e) => {
      if (e.code === "Space" && inkActive) {
        liveCanvas.classList.add("is-active");
      }
    });

    // Keep anchored strokes aligned on resize / KaTeX hydration / content reflow
    let resizeRaf = null;
    function onLayoutShift() {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        repositionPageStrokesFast();
        if (scratchOpen) resizeScratchCanvas();
        if (zoomOpen) resizeZoomCanvas();
        if (lassoState.selectedIds.size > 0) showLassoBar();
      });
    }
    window.addEventListener("resize", onLayoutShift);
    window.addEventListener("scroll", () => {
      if (lassoState.selectedIds.size > 0) showLassoBar();
      if (zoomOpen) {
        updateZoomContextSnippet();
        renderZoomMirror();
      }
    }, { passive: true });
    window.addEventListener("load", () => {
      setTimeout(() => {
        blockRegistry = buildBlockRegistry(bridge.getContentRoot());
        renderPageSvgs();
        if (zoomOpen) renderZoomMirror();
      }, 520);
    });
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(onLayoutShift);
      ro.observe(bridge.getContentRoot());
    }

    // Hook into annotator.js bridge
    bridge.onToggleInk(() => setInkActive());
    bridge.onThemeChange(syncDarkAttr);
    bridge.onRemoteSync(() => {
      blockRegistry = buildBlockRegistry(bridge.getContentRoot());
      renderPageSvgs();
      renderScratchSvg();
      if (zoomOpen) renderZoomMirror();
      updateBadges();
    });

    // Initial render
    applyMarginMode();
    syncDarkAttr();
    renderToolbar();

    // Public debug / verification handle
    window.__DZ_INK__ = {
      isIPad: IS_IPAD,
      setActive: setInkActive,
      setTool: (t) => {
        prefs.tool = t;
        savePrefs(prefs);
        renderToolbar();
      },
      setScratchOpen,
      setZoomOpen,
      moveZoomTarget,
      cycleDock,
      setMarginExpanded: (v) => {
        prefs.marginExpanded = Boolean(v);
        savePrefs(prefs);
        applyMarginMode();
        renderToolbar();
      },
      undo: () => applyUndoRedo(undoStack, redoStack, true),
      redo: () => applyUndoRedo(redoStack, undoStack, false),
      getState: () => ({
        inkActive,
        scratchOpen,
        zoomOpen,
        dockPos: prefs.dockPos,
        prefs: Object.assign({}, prefs),
        pageStrokes: (bridge.getStore().strokes || []).filter((s) => !s.deleted).length,
        scratchStrokes: (bridge.getStore().scratchStrokes || []).filter((s) => !s.deleted).length,
        lassoSelected: lassoState.selectedIds.size,
        undoLen: undoStack.length,
        redoLen: redoStack.length,
        zoomTarget: { left: zoomTarget.left, top: zoomTarget.top, w: zoomTarget.w, h: zoomTarget.h },
      }),
      classifyShape: classifyAndSnapShape,
      isScribbleEraseGesture,
      extractStylusTilt,
      buildStandaloneSvg,
    };
  }

  // Wait for annotator.js bridge (usually already present synchronously)
  function waitBridge(tries) {
    if (window.__DZ_ANN_BRIDGE__) {
      initInk(window.__DZ_ANN_BRIDGE__);
    } else if (tries > 0) {
      setTimeout(() => waitBridge(tries - 1), 40);
    }
  }
  waitBridge(100);
})();
