/* Shared interactive Three.js 3D diagram runtime for dongzhex-blog
 * Uses ONE shared WebGLRenderer blitted to 2D canvases so a single page can host
 * arbitrarily many interactive 3D diagrams without hitting browser WebGL context limits.
 */
(function () {
  if (window.DZ3D) return;

  function boot(sceneMap, viewMap) {
    function run() {
      const THREE = window.THREE;
      if (!THREE) {
        document.querySelectorAll("figure.dz3d-fig .cvw").forEach((c) => (c.style.display = "none"));
        return;
      }

      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
      const ss = (a, b, t) => { const x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); };
      const ease = (p) => { p = cl(p); return p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2; };
      const lerp = (a, b, p) => a + (b - a) * p;
      const FONT = '"PingFang SC","Noto Sans SC","Microsoft YaHei",-apple-system,sans-serif';

      const probe = document.createElement("i");
      probe.style.display = "none";
      document.body.appendChild(probe);
      const col = (primary, fallback, defVal) => {
        probe.style.color = "";
        probe.style.color = `var(${primary}, var(${fallback}, ${defVal}))`;
        return getComputedStyle(probe).color || defVal;
      };

      const std = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.52, metalness: 0.06 });
      const tr = (c, o) => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, roughness: 0.55 });
      const M = {
        sl: std(0x5d7083),
        slL: std(0xd6dee5),
        tok: std(0x1d262f),
        par: std(0x5c8ab0),
        tb: std(0x9fb0bf),
        bad: std(0xd8402c),
        sage: std(0x457355),
        purp: std(0x7c5ca8),
        y: new THREE.MeshStandardMaterial({ color: 0xffd84a, emissive: 0xffc21a, emissiveIntensity: 0.38, roughness: 0.4 }),
        ghost: tr(0x9fb0bf, 0.28),
        redT: tr(0xd8402c, 0.26),
        yT: tr(0xffd84a, 0.24),
        sageT: tr(0x457355, 0.24),
        parT: tr(0x5c8ab0, 0.26),
      };

      const P = {};
      const labels = [];
      const FIGS = [];

      function applyPal() {
        const bgStr = col("--surface", "--pn", "#f2ece0");
        const bg = new THREE.Color(bgStr);
        P.d = bg.r + bg.g + bg.b < 1.5;
        P.sl = new THREE.Color(P.d ? 0x7c8e9e : 0x5d7083);
        P.slL = new THREE.Color(P.d ? 0x353b42 : 0xd8d2c6);
        M.sl.color.copy(P.sl);
        M.slL.color.copy(P.slL);
        M.tok.color.set(P.d ? 0x2e3640 : 0x232629);
        M.tb.color.set(P.d ? 0x2a2f35 : 0xd9d2c4);
        M.ghost.color.set(P.d ? 0x6b7b8a : 0xa9a295);
        M.sage.color.set(P.d ? 0x6fa682 : 0x457355);
        M.purp.color.set(P.d ? 0x9c7ec8 : 0x7655a3);
        FIGS.forEach((f) => {
          f.S.background = bg;
          f.S.fog.color.copy(bg);
          f.hemi.intensity = P.d ? 0.66 : 0.90;
          f.hemi.groundColor.set(P.d ? 0x1a1e24 : 0xc4bdb0);
          f.floor.material.opacity = P.d ? 0.40 : 0.13;
          f.dirty = true;
        });
        labels.forEach((l) => l.draw());
      }

      const g0 = document.createElement("canvas").getContext("2d");
      const rr = (g, x, y, w, h, r) => {
        g.beginPath();
        g.moveTo(x + r, y);
        g.arcTo(x + w, y, x + w, y + h, r);
        g.arcTo(x + w, y + h, x, y + h, r);
        g.arcTo(x, y + h, x, y, r);
        g.arcTo(x, y, x + w, y, r);
        g.closePath();
      };
      function tex(w, h, draw) {
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const g = c.getContext("2d");
        const t = new THREE.CanvasTexture(c);
        t.anisotropy = 4;
        const o = { t, draw: () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; } };
        labels.push(o);
        o.draw();
        return o;
      }

      function pill(text, kind, wide, size = 1) {
        let cur = text;
        const fs = 54, pad = 34;
        g0.font = `700 ${fs}px ${FONT}`;
        const candidates = [text];
        if (Array.isArray(wide)) candidates.push(...wide);
        else if (wide) candidates.push(wide);
        const maxW = Math.max(...candidates.map((s) => g0.measureText(s).width));
        const w = Math.ceil(maxW) + pad * 2;
        const h = Math.round(fs * 1.64);
        const o = tex(w, h, (g, W, H) => {
          const bg = kind === "key" ? "#ffd84a"
            : kind === "bad" ? "#d8402c"
            : kind === "sage" ? "#457355"
            : kind === "par" ? "#4e7ea6"
            : kind === "purp" ? "#7655a3"
            : col("--card", "--card", "#fcfaf5");
          const fg = kind === "key" ? "#1e1d1a"
            : (kind === "bad" || kind === "sage" || kind === "par" || kind === "purp") ? "#ffffff"
            : col("--ink", "--ink", "#1e1d1a");
          g.fillStyle = bg;
          rr(g, 3, 3, W - 6, H - 6, (H - 6) / 2);
          g.fill();
          if (!kind) {
            g.lineWidth = 4;
            g.strokeStyle = col("--line", "--ln", "rgba(45,39,31,0.18)");
            g.stroke();
          }
          g.fillStyle = fg;
          g.font = `700 ${fs}px ${FONT}`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(cur, W / 2, H / 2 + 2);
        });
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: o.t, depthTest: false, transparent: true }));
        sp.renderOrder = 20;
        const k = 0.0036 * size;
        sp.scale.set(w * k, h * k, 1);
        sp.userData.base = sp.scale.clone();
        sp.userData.set = (v) => { if (v !== cur) { cur = v; o.draw(); } };
        sp.visible = false;
        return sp;
      }

      const KC = {
        tok: ["#1e2328", "#ffffff"],
        y: ["#ffd84a", "#1e1d1a"],
        bad: ["#d8402c", "#ffffff"],
        f: ["#dfd9cc", "#4a463f"],
        sage: ["#457355", "#ffffff"],
        par: ["#4e7ea6", "#ffffff"],
        purp: ["#7655a3", "#ffffff"],
      };
      function card(text, kind, w = 1.1, h = 0.56, sub) {
        const [BG, FG] = KC[kind] || KC.tok;
        const o = tex(420, Math.round(420 * h / w), (g, W, H) => {
          g.fillStyle = BG; g.fillRect(0, 0, W, H);
          g.fillStyle = FG; g.textAlign = "center"; g.textBaseline = "middle";
          let fs = Math.round(H * (sub ? 0.36 : 0.44));
          g.font = `900 ${fs}px ${FONT}`;
          while (g.measureText(text).width > W * 0.88 && fs > 12) { fs -= 2; g.font = `900 ${fs}px ${FONT}`; }
          if (sub) {
            let sfs = Math.round(H * 0.22);
            g.font = `700 ${sfs}px ${FONT}`;
            while (g.measureText(sub).width > W * 0.88 && sfs > 10) { sfs -= 2; g.font = `700 ${sfs}px ${FONT}`; }
            g.globalAlpha = 0.8; g.fillText(sub, W / 2, H * 0.26);
            g.globalAlpha = 1; g.font = `900 ${fs}px ${FONT}`; g.fillText(text, W / 2, H * 0.66);
          } else {
            g.fillText(text, W / 2, H / 2 + fs * 0.04);
          }
        });
        const face = new THREE.MeshBasicMaterial({ map: o.t });
        const side = new THREE.MeshStandardMaterial({ color: BG, roughness: 0.5 });
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), [side, side, side, side, face, side]);
        m.castShadow = true;
        m.receiveShadow = true;
        m.visible = false;
        return m;
      }

      let lsc = 1;
      const pop = (o, s) => {
        s = cl(s);
        o.visible = s > 0.002;
        if (!o.visible) return;
        const f = s < 1 ? s * (1 + 0.25 * Math.sin(Math.PI * s)) : 1;
        if (o.userData.base) o.scale.copy(o.userData.base).multiplyScalar(f * lsc);
        else o.scale.setScalar(f);
      };
      const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; o.receiveShadow = true; return o; };
      const ball = (r, m) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); o.castShadow = true; o.receiveShadow = true; return o; };
      const cyl = (rt, rb, h, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 20), m); o.castShadow = true; o.receiveShadow = true; return o; };
      const V = (x, y, z) => new THREE.Vector3(x, y, z);
      const V3 = () => new THREE.Vector3();
      const setP = (p, v, on = true) => { p.visible = !!v && on; if (v) p.position.copy(v); };

      const makeGlowTex = (rgba0, rgba1, rgba2) => {
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const g = c.getContext("2d");
        const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        r.addColorStop(0, rgba0); r.addColorStop(0.35, rgba1); r.addColorStop(1, rgba2);
        g.fillStyle = r; g.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
      };
      const gtexY = makeGlowTex("rgba(255,216,74,.9)", "rgba(255,200,40,.35)", "rgba(255,216,74,0)");
      const gtexR = makeGlowTex("rgba(216,64,44,.9)", "rgba(216,64,44,.35)", "rgba(216,64,44,0)");
      const gtexB = makeGlowTex("rgba(92,138,176,.9)", "rgba(92,138,176,.35)", "rgba(92,138,176,0)");
      const gtexG = makeGlowTex("rgba(85,152,108,.9)", "rgba(69,115,85,.35)", "rgba(69,115,85,0)");

      function pulse(r = 0.13, kind = "y") {
        const g = new THREE.Group();
        const mat = kind === "bad" ? M.bad : kind === "par" ? M.par : kind === "sage" ? M.sage : M.y;
        const gt = kind === "bad" ? gtexR : kind === "par" ? gtexB : kind === "sage" ? gtexG : gtexY;
        const s = ball(r, mat); s.castShadow = false;
        const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, transparent: true, depthWrite: false }));
        h.scale.set(r * 7.5, r * 7.5, 1);
        g.add(s, h);
        g.visible = false;
        return g;
      }

      function edge(p1, p2, r = 0.03, mat = M.sl, lift = 0) {
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        mid.y += lift;
        const cv = new THREE.QuadraticBezierCurve3(p1, mid, p2);
        const mesh = new THREE.Mesh(new THREE.TubeGeometry(cv, 24, r, 8, false), mat);
        mesh.castShadow = true;
        return { cv, mesh };
      }

      function tube(pts, r = 0.04, mat = M.sl, segs = 36) {
        const cv = new THREE.CatmullRomCurve3(pts);
        const mesh = new THREE.Mesh(new THREE.TubeGeometry(cv, segs, r, 8, false), mat);
        mesh.castShadow = true;
        return { cv, mesh };
      }

      const kit = { THREE, M, P, std, tr, pill, card, pop, box, ball, cyl, pulse, edge, tube, V, V3, setP, cl, ss, ease, lerp };

      // Single shared WebGLRenderer across the entire page (1 WebGL context total!)
      let sharedR = null;
      let sharedRW = 0, sharedRH = 0;
      function getSharedRenderer(pw, ph) {
        if (!sharedR) {
          const off = document.createElement("canvas");
          sharedR = new THREE.WebGLRenderer({ canvas: off, antialias: true, preserveDrawingBuffer: true });
          sharedR.setPixelRatio(1);
          sharedR.shadowMap.enabled = true;
          sharedR.shadowMap.type = THREE.PCFSoftShadowMap;
        }
        if (pw !== sharedRW || ph !== sharedRH) {
          sharedR.setSize(pw, ph, false);
          sharedRW = pw; sharedRH = ph;
        }
        return sharedR;
      }

      function makeFig(el, sc) {
        const cv = el.querySelector("canvas");
        const ctx2d = cv.getContext("2d");
        const S = new THREE.Scene();
        S.fog = new THREE.Fog(0xf2ece0, 42, 95);
        const hemi = new THREE.HemisphereLight(0xffffff, 0xc4bdb0, 0.90); S.add(hemi);
        const sun = new THREE.DirectionalLight(0xffffff, 0.88);
        sun.position.set(6, 15, 9);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 48 });
        sun.shadow.bias = -0.0004;
        S.add(sun);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.13 }));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        S.add(floor);
        sc.g.visible = true;
        S.add(sc.g);

        const f = {
          el, cv, ctx2d, S, sc, hemi, floor,
          cam: new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 200),
          t: reduce ? sc.dur : 0, play: !reduce, vis: false, dirty: true,
          yaw: 0, pitch: 0, w: 0, h: 0, fit: 1, lsc: 1,
          bp: V3(), bt: V3(), tv: V3(), sph: new THREE.Spherical(),
        };
        const io = new IntersectionObserver((es) => { for (const e of es) { f.vis = e.isIntersecting; if (f.vis) f.dirty = true; } }, { rootMargin: "240px 0px" });
        io.observe(el); f.io = io;
        const rp = el.querySelector(".rp");
        if (rp) rp.onclick = () => { f.t = 0; f.play = true; f.dirty = true; };

        let drag = null;
        cv.addEventListener("pointerdown", (e) => {
          drag = { x: e.clientX, y: e.clientY, yaw: f.yaw, pitch: f.pitch };
          cv.style.cursor = "grabbing";
        });
        cv.addEventListener("pointermove", (e) => {
          if (!drag) return;
          f.yaw = cl(drag.yaw - (e.clientX - drag.x) * 0.006, -1.2, 1.2);
          if (e.pointerType === "mouse") f.pitch = cl(drag.pitch + (e.clientY - drag.y) * 0.004, -0.45, 0.55);
          f.dirty = true;
        });
        const up = () => { drag = null; cv.style.cursor = "grab"; };
        cv.addEventListener("pointerup", up);
        cv.addEventListener("pointercancel", up);
        cv.addEventListener("pointerleave", up);
        FIGS.push(f);
        return f;
      }

      Object.keys(sceneMap).forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        const sc = sceneMap[id](kit);
        const vw = (viewMap && viewMap[id]) || [0.82, 0.02];
        sc.zoom = vw[0];
        sc.oy = vw[1];
        makeFig(el, sc);
      });
      applyPal();

      const mo = new MutationObserver(applyPal);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-light", "class", "style"] });

      let last = performance.now(), clock = 0;
      window.DZ3D._figs = (window.DZ3D._figs || []).concat(FIGS);
      window.DZ3D.seekAll = function (ratio) {
        const all = window.DZ3D._figs || [];
        all.forEach((f) => {
          f.t = f.sc.dur * cl(ratio);
          f.dirty = true;
        });
      };
      function frame(now) {
        requestAnimationFrame(frame);
        if (document.hidden) { last = now; return; }
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now; clock += dt;
        const dpr = Math.min(devicePixelRatio || 1, 2);

        for (const f of FIGS) {
          if (!f.vis) continue;
          const w = f.cv.clientWidth, h = f.cv.clientHeight;
          if (!w || !h) continue;
          const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
          if (w !== f.w || h !== f.h || f.cv.width !== pw || f.cv.height !== ph) {
            f.w = w; f.h = h;
            f.cv.width = pw; f.cv.height = ph;
            f.cam.aspect = w / h;
            f.cam.setViewOffset(w, h, 0, h * f.sc.oy, w, h);
            f.cam.updateProjectionMatrix();
            f.fit = Math.max(1, Math.pow(1.78 / (w / h), 1.15));
            f.lsc = Math.max(1, Math.pow(470 / h, 0.8));
            f.dirty = true;
          }
          if (f.play) {
            f.t += dt;
            if (f.t > f.sc.dur + 2.4) {
              if (reduce) { f.play = false; f.t = f.sc.dur; }
              else f.t = 0;
            }
            f.dirty = true;
          }
          if (!f.dirty && reduce) continue;
          f.dirty = false;

          lsc = f.lsc;
          f.sc.up(Math.min(f.t, f.sc.dur));
          f.bp.set(...f.sc.cam);
          f.bt.set(...f.sc.tgt);
          f.sph.setFromVector3(f.tv.copy(f.bp).sub(f.bt));
          f.sph.theta += f.yaw + (reduce ? 0 : Math.sin(clock * 0.2 + f.sc.dur) * 0.08);
          f.sph.phi = cl(f.sph.phi - f.pitch, 0.22, 1.45);
          f.sph.radius *= f.fit * f.sc.zoom;
          f.cam.position.copy(f.bt).add(f.tv.setFromSpherical(f.sph));
          f.cam.lookAt(f.bt);

          const R = getSharedRenderer(pw, ph);
          R.render(f.S, f.cam);
          f.ctx2d.clearRect(0, 0, pw, ph);
          f.ctx2d.drawImage(R.domElement, 0, 0, pw, ph);
        }
      }
      requestAnimationFrame(frame);
    }

    if (document.readyState === "complete") run();
    else window.addEventListener("load", run);
  }

  window.DZ3D = { mount: boot };
})();
