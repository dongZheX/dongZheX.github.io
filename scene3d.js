/**
 * Photorealistic Three.js 3D Backdrop Engine (Board / GTA 6 / Bund / Kyoto / Orbit)
 * - Default "Board": Minimal flat 3D Matte Slate Blackboard with procedural chalk dust,
 *   subtle researcher margin sketches, oak frame, 3D chalk ledge & cursor-reactive gallery light
 * - Other worlds: Lightweight local WebP real-life 360° HDRIs (Poly Haven CC0) + NASA 2K Earth maps
 * - True 3D camera mouse parallax + foreground 3D bokeh/dust depth particles
 */

import * as THREE from "three";

/* Soft circular bokeh sprite texture for subtle 3D depth dust / city glow */
function makeBokehTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.35, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function init3DBackdrop() {
  const canvas = document.getElementById("scene-canvas");
  if (!canvas) return;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth <= 900 ? 1.5 : 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const loader = new THREE.TextureLoader();
  const bokehTex = makeBokehTexture();

  function loadTex(url, isColor = true) {
    const tex = loader.load(url);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 400);

  let activeScene = document.documentElement.getAttribute("data-scene") || "board";
  let activeWeather = document.documentElement.getAttribute("data-weather") || "sunny";
  const wx = { rain: 0, snow: 0, breeze: 0, flash: 0 };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

  window.addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  });

  /* Helper: subtle floating 3D depth particles for real parallax feel */
  function createDepthMotes(count, colorHex, size, opacity, zMin, zMax) {
    const pos = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 46;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 26;
      pos[i * 3 + 2] = zMin + Math.random() * (zMax - zMin);
      phases[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: bokehTex,
      color: colorHex,
      size,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    return { pts, pos, phases };
  }

  /* ========================================================================
     0. BOARD (DEFAULT) — 3D LLM & TRANSFORMER RESEARCH BLACKBOARD + OAK LEDGE
     ======================================================================== */
  function makeSlateTextures() {
    const W = 2560;
    const H = 1600;
    const scale = window.innerWidth <= 900 ? 0.5 : 0.75;
    const c = document.createElement("canvas");
    c.width = Math.round(W * scale);
    c.height = Math.round(H * scale);
    const ctx = c.getContext("2d");
    ctx.scale(scale, scale);

    // Calm matte lecture-hall green-slate gradient
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.44, 80, W * 0.5, H * 0.5, W * 0.72);
    bg.addColorStop(0, "#293932");
    bg.addColorStop(0.58, "#1f2d27");
    bg.addColorStop(1, "#16211d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle organic felt-eraser wiped chalk clouds
    for (let i = 0; i < 54; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      const r = 120 + Math.random() * 280;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      const a = 0.016 + Math.random() * 0.022;
      g.addColorStop(0, `rgba(232, 238, 230, ${a.toFixed(4)})`);
      g.addColorStop(1, "rgba(232, 238, 230, 0)");
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1.7, 0.72);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fine powdery slate grain
    ctx.fillStyle = "rgba(240, 244, 238, 0.032)";
    for (let i = 0; i < 2800; i++) {
      ctx.fillRect(Math.random() * W, Math.random() * H, 1.8, 1.8);
    }

    // Authentic 4-color lecture chalk palette (balanced alpha so cards still pop 100% cleanly!)
    const CHALK = {
      white: "rgba(240, 243, 236, 0.36)",
      soft: "rgba(234, 240, 232, 0.24)",
      amber: "rgba(242, 212, 134, 0.42)",
      coral: "rgba(238, 146, 114, 0.44)",
      sky: "rgba(150, 212, 240, 0.40)",
    };

    // Tactile hand-drawn chalk helpers (subtle double-pass micro-jitter like real chalk on slate)
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    function chalkLine(x1, y1, x2, y2, col = CHALK.white, lw = 2.0) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = lw * 0.7;
      ctx.beginPath();
      ctx.moveTo(x1 + 0.8, y1 - 0.6);
      ctx.lineTo(x2 - 0.6, y2 + 0.8);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function chalkArrow(x1, y1, x2, y2, col = CHALK.white, lw = 2.0) {
      chalkLine(x1, y1, x2, y2, col, lw);
      const a = Math.atan2(y2 - y1, x2 - x1);
      const sz = 9;
      chalkLine(x2, y2, x2 - Math.cos(a - 0.45) * sz, y2 - Math.sin(a - 0.45) * sz, col, lw);
      chalkLine(x2, y2, x2 - Math.cos(a + 0.45) * sz, y2 - Math.sin(a + 0.45) * sz, col, lw);
    }

    function chalkBox(x, y, w, h, label, col = CHALK.white, fillTint = null) {
      if (fillTint) {
        ctx.fillStyle = fillTint;
        ctx.fillRect(x, y, w, h);
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.9;
      ctx.strokeRect(x, y, w, h);
      ctx.globalAlpha = 0.4;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.globalAlpha = 1;
      if (label) {
        ctx.fillStyle = col;
        ctx.font = '500 15px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, x + w / 2, y + h / 2);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }
    }

    function chalkCircle(x, y, r, col = CHALK.white, label = "") {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      if (label) {
        ctx.fillStyle = col;
        ctx.font = '600 15px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, x, y + 1);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }
    }

    /* ======================================================================
       1. LEFT FLANK (x = 28..194): TRANSFORMER LAYER + RoPE + SCALING LAW (100% UNCLIPPED!)
       ====================================================================== */
    ctx.fillStyle = CHALK.amber;
    ctx.font = 'italic 600 20px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Transformer", 36, 174);
    chalkLine(36, 182, 166, 182, CHALK.amber, 1.4);

    const tx = 54;
    const bw = 114;
    const midL = tx + bw / 2;
    chalkArrow(midL, 240, midL, 202, CHALK.white);
    chalkCircle(midL, 254, 13, CHALK.amber, "+");
    chalkArrow(midL, 298, midL, 268, CHALK.white);
    chalkBox(tx, 299, bw, 44, "SwiGLU/MoE", CHALK.coral, "rgba(238,146,114,0.06)");
    chalkArrow(midL, 376, midL, 344, CHALK.white);
    chalkBox(tx + 8, 376, bw - 16, 32, "RMSNorm", CHALK.soft);
    chalkArrow(midL, 442, midL, 409, CHALK.white);
    // Upper residual skip curve
    ctx.strokeStyle = CHALK.amber;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(midL, 430);
    ctx.bezierCurveTo(tx - 24, 430, tx - 24, 254, midL - 14, 254);
    ctx.stroke();

    // Multi-Head Attention sub-block
    chalkCircle(midL, 456, 13, CHALK.sky, "+");
    chalkArrow(midL, 502, midL, 470, CHALK.white);
    chalkBox(tx, 502, bw, 52, "MHA (QKV)", CHALK.sky, "rgba(150,212,240,0.06)");
    chalkArrow(tx + 20, 580, tx + 20, 555, CHALK.sky, 1.5);
    chalkArrow(midL, 580, midL, 555, CHALK.sky, 1.5);
    chalkArrow(tx + bw - 20, 580, tx + bw - 20, 555, CHALK.sky, 1.5);
    ctx.fillStyle = CHALK.sky;
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.fillText("Q   K   V", tx + 14, 597);

    chalkBox(tx + 8, 610, bw - 16, 32, "RMSNorm", CHALK.soft);
    chalkArrow(midL, 678, midL, 643, CHALK.white);
    // Lower residual skip curve
    ctx.strokeStyle = CHALK.sky;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(midL, 664);
    ctx.bezierCurveTo(tx - 24, 664, tx - 24, 456, midL - 14, 456);
    ctx.stroke();

    ctx.fillStyle = CHALK.white;
    ctx.font = 'italic 19px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("h_l ∈ ℝᵈ", midL - 30, 702);

    // RoPE Rotation Mini-Diagram (mid-left margin)
    ctx.fillStyle = CHALK.amber;
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText("RoPE R(mθ)", 40, 804);
    chalkCircle(104, 868, 38, CHALK.soft);
    chalkLine(60, 868, 148, 868, CHALK.soft, 1.2);
    chalkLine(104, 824, 104, 912, CHALK.soft, 1.2);
    chalkArrow(104, 868, 134, 842, CHALK.amber, 1.9);
    ctx.fillStyle = CHALK.amber;
    ctx.font = 'italic 15px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("mθ", 122, 862);
    ctx.fillStyle = CHALK.soft;
    ctx.font = '400 13px "JetBrains Mono", monospace';
    ctx.fillText("⟨Rₘq, Rₙk⟩", 46, 936);
    ctx.fillText("= f(q,k,m-n)", 40, 956);

    // Chinchilla Scaling Law Log-Log Plot (bottom-left margin)
    ctx.fillStyle = CHALK.white;
    ctx.font = 'italic 600 19px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Scaling Law", 42, H - 355);
    chalkLine(50, H - 325, 50, H - 175, CHALK.white, 1.9);
    chalkLine(50, H - 175, 178, H - 175, CHALK.white, 1.9);
    chalkLine(62, H - 306, 170, H - 202, CHALK.coral, 2.5);
    ctx.fillStyle = CHALK.coral;
    ctx.font = '400 14px "JetBrains Mono", monospace';
    ctx.fillText("L ∝ N⁻ᵅ", 102, H - 282);
    ctx.fillStyle = CHALK.soft;
    ctx.font = '400 13px "JetBrains Mono", monospace';
    ctx.fillText("log L", 16, H - 310);
    ctx.fillText("log C", 96, H - 152);

    /* ======================================================================
       2. TOP EXPOSED STRIP (y = 32..82, cleanly between top-left & top-right pills!)
       ====================================================================== */
    ctx.fillStyle = CHALK.white;
    ctx.font = 'italic 600 23px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Attn(Q,K,V) = softmax(QKᵀ/√dₖ + M)·V", 530, 62);
    chalkLine(688, 70, 845, 70, CHALK.sky, 1.4);

    // Causal Mask 4x4 Matrix (top-center)
    const mx0 = 1008;
    const my0 = 28;
    const cell = 11;
    ctx.strokeStyle = CHALK.soft;
    ctx.lineWidth = 1.2;
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.strokeRect(mx0 + col * cell, my0 + r * cell, cell, cell);
        if (col <= r) {
          ctx.fillStyle = CHALK.sky;
          ctx.fillRect(mx0 + col * cell + 2, my0 + r * cell + 2, cell - 4, cell - 4);
        }
      }
    }

    // Sparse MoE & GRPO formulas cleanly across upper right-center
    ctx.fillStyle = CHALK.amber;
    ctx.font = 'italic 600 22px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("y = ∑ᵢ∈TopK G(x)ᵢ·Eᵢ(x)", 1140, 62);

    ctx.fillStyle = CHALK.coral;
    ctx.font = '400 15px "JetBrains Mono", monospace';
    ctx.fillText("GRPO: E[ min(r·Â, clip(r)·Â) - β·D_KL ]", 1480, 61);

    /* ======================================================================
       3. RIGHT FLANK (x = W-184..W-26): MULTIMODAL VLM + GUI + CoT + MoE (100% UNCLIPPED!)
       ====================================================================== */
    const rx = W - 178;
    const rmid = rx + 68;
    ctx.fillStyle = CHALK.sky;
    ctx.font = 'italic 600 20px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Multimodal VLM", rx + 2, 188);
    chalkLine(rx + 2, 196, rx + 138, 196, CHALK.sky, 1.4);

    // Image Patch Grid (3x3)
    const px0 = rx + 34;
    const py0 = 220;
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 3; col++) {
        ctx.strokeStyle = CHALK.sky;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px0 + col * 22, py0 + r * 20, 20, 18);
      }
    }
    ctx.fillStyle = CHALK.soft;
    ctx.font = '400 13px "JetBrains Mono", monospace';
    ctx.fillText("Patches [pᵢ]", rx + 20, py0 + 78);
    chalkArrow(rmid, py0 + 90, rmid, py0 + 124, CHALK.sky);
    chalkBox(rx + 8, py0 + 126, 120, 38, "ViT Encoder", CHALK.sky, "rgba(150,212,240,0.06)");
    chalkArrow(rmid, py0 + 166, rmid, py0 + 200, CHALK.white);
    chalkBox(rx + 4, py0 + 202, 128, 38, "[v₁..vₙ|t₁..tₘ]", CHALK.amber, "rgba(242,212,134,0.06)");
    chalkArrow(rmid, py0 + 242, rmid, py0 + 276, CHALK.white);
    chalkBox(rx + 8, py0 + 278, 120, 42, "Native AR LLM", CHALK.white, "rgba(240,243,236,0.05)");

    // Computer-Use GUI Grounding Loop (mid-right margin)
    const gy = 636;
    ctx.fillStyle = CHALK.coral;
    ctx.font = 'italic 600 20px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Computer-Use", rx + 10, gy);
    chalkBox(rx + 8, gy + 16, 124, 74, "", CHALK.soft);
    ctx.save();
    ctx.strokeStyle = CHALK.coral;
    ctx.lineWidth = 1.7;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(rx + 66, gy + 38, 52, 32);
    ctx.restore();
    chalkCircle(rx + 92, gy + 54, 4, CHALK.coral);
    ctx.fillStyle = CHALK.coral;
    ctx.font = '400 13px "JetBrains Mono", monospace';
    ctx.fillText("ground(q, I)", rx + 18, gy + 112);
    ctx.fillText("→ (x*, y*)", rx + 26, gy + 130);

    // CoT Rewriting Chalk Note (lower-mid-right)
    const cy = 850;
    ctx.fillStyle = CHALK.amber;
    ctx.font = 'italic 600 20px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("CoT Rewrite", rx + 16, cy);
    chalkBox(rx + 8, cy + 16, 124, 32, "Raw CoT (L)", CHALK.soft);
    chalkArrow(rmid, cy + 50, rmid, cy + 84, CHALK.amber);
    ctx.fillStyle = CHALK.amber;
    ctx.font = '400 12px "JetBrains Mono", monospace';
    ctx.fillText("concise+fix", rx + 76, cy + 72);
    chalkBox(rx + 8, cy + 86, 124, 36, "CoT* (short)", CHALK.amber, "rgba(242,212,134,0.06)");

    // Sparse MoE Expert Fan-out Diagram (bottom-right margin)
    const my = H - 350;
    ctx.fillStyle = CHALK.white;
    ctx.font = 'italic 600 19px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("MoE Router", rx + 18, my);
    chalkCircle(rx + 28, my + 74, 20, CHALK.amber, "G");
    const experts = ["E₁", "E₂", "E₃"];
    experts.forEach((ex, idx) => {
      const ey = my + 32 + idx * 42;
      chalkArrow(rx + 48, my + 74, rx + 88, ey + 13, idx === 1 ? CHALK.coral : CHALK.soft, idx === 1 ? 2.1 : 1.5);
      chalkBox(rx + 92, ey, 44, 26, ex, idx === 1 ? CHALK.coral : CHALK.soft);
    });
    ctx.fillStyle = CHALK.soft;
    ctx.font = '400 13px "JetBrains Mono", monospace';
    ctx.fillText("KV Cache O(L·d)", rx + 8, H - 152);

    /* ======================================================================
       4. CENTER CANVAS (Peeks through Vellum Note & revealed when dragging cards!)
       ====================================================================== */
    ctx.fillStyle = "rgba(238, 244, 236, 0.16)";
    ctx.font = 'italic 600 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("P(y₁..yₜ | I, x) = ∏ P_θ(yᵢ | y<ᵢ, I, x)", W * 0.34, H * 0.44);
    chalkLine(W * 0.34, H * 0.455, W * 0.64, H * 0.455, "rgba(242,212,134,0.18)", 1.5);
    ctx.font = '400 20px "JetBrains Mono", monospace';
    ctx.fillText("Query Synth  →  GUI Grounding  →  Trajectory RL  →  CoT*", W * 0.31, H * 0.50);

    // Subtle bottom strip formulas peeking cleanly above the oak chalk ledge
    ctx.fillStyle = CHALK.soft;
    ctx.font = '400 16px "JetBrains Mono", monospace';
    ctx.fillText("RMSNorm(x) = x / √(mean(x²) + ε) · γ", 360, H - 82);
    ctx.fillText("SwiGLU(x) = (SiLU(xW₁) ⊙ xW₃) W₂", 1680, H - 82);

    const colorTex = new THREE.CanvasTexture(c);
    colorTex.colorSpace = THREE.SRGBColorSpace;
    colorTex.anisotropy = maxAniso;

    // Matching subtle micro-slate bump texture (fast ImageData generation, zero fillStyle churn)
    const bc = document.createElement("canvas");
    bc.width = 256;
    bc.height = 256;
    const bctx = bc.getContext("2d");
    const img = bctx.createImageData(256, 256);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 116 + ((Math.random() * 24) | 0);
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    bctx.putImageData(img, 0, 0);
    const bumpTex = new THREE.CanvasTexture(bc);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(4, 2.5);

    return { colorTex, bumpTex };
  }

  function buildBoard() {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0x161f1c);

    const { colorTex, bumpTex } = makeSlateTextures();

    // Large, flat, clean 3D slate chalkboard framed neatly right along the outer viewport edges!
    const boardW = 48.2;
    const boardH = 29.8;
    const boardMat = new THREE.MeshStandardMaterial({
      map: colorTex,
      bumpMap: bumpTex,
      bumpScale: 0.032,
      roughness: 0.82,
      metalness: 0.04,
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(boardW, boardH), boardMat);
    board.position.set(0, 0, -24);
    s.add(board);

    // Warm matte architectural wall behind the wooden frame edges
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 60),
      new THREE.MeshStandardMaterial({ color: 0x1b1e1c, roughness: 0.95 })
    );
    wall.position.set(0, 0, -24.6);
    s.add(wall);

    // Subtle warm oak 3D studio frame rails framing the outer viewport edges cleanly
    const oakMat = new THREE.MeshStandardMaterial({
      color: 0x7a593a,
      roughness: 0.56,
      metalness: 0.06,
    });
    const trimThick = 0.82;
    const trimDepth = 0.72;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(boardW + trimThick * 2, trimThick, trimDepth), oakMat);
    topBar.position.set(0, boardH / 2 + trimThick * 0.42, -23.72);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(boardW + trimThick * 2, trimThick, trimDepth), oakMat);
    botBar.position.set(0, -boardH / 2 - trimThick * 0.42, -23.72);
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(trimThick, boardH, trimDepth), oakMat);
    leftBar.position.set(-boardW / 2 - trimThick * 0.42, 0, -23.72);
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(trimThick, boardH, trimDepth), oakMat);
    rightBar.position.set(boardW / 2 + trimThick * 0.42, 0, -23.72);
    s.add(topBar, botBar, leftBar, rightBar);

    // Extruded 3D Oak Chalk Ledge along the bottom border + 2 tiny 3D chalk sticks & felt eraser
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.5, 0.34, 1.55), oakMat);
    ledge.position.set(0, -boardH / 2 + 0.08, -23.15);
    s.add(ledge);

    const chalkWhite = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 1.45, 10),
      new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.9 })
    );
    chalkWhite.rotation.z = Math.PI / 2;
    chalkWhite.rotation.y = 0.12;
    chalkWhite.position.set(-16.5, -boardH / 2 + 0.36, -22.85);

    const chalkTerra = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.10, 1.15, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97a58, roughness: 0.9 })
    );
    chalkTerra.rotation.z = Math.PI / 2;
    chalkTerra.rotation.y = -0.09;
    chalkTerra.position.set(-14.6, -boardH / 2 + 0.35, -22.76);

    const chalkSky = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.10, 1.05, 10),
      new THREE.MeshStandardMaterial({ color: 0x8ec4de, roughness: 0.9 })
    );
    chalkSky.rotation.z = Math.PI / 2;
    chalkSky.rotation.y = 0.06;
    chalkSky.position.set(-12.9, -boardH / 2 + 0.35, -22.84);

    const chalkAmber = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.10, 0.95, 10),
      new THREE.MeshStandardMaterial({ color: 0xe6c878, roughness: 0.9 })
    );
    chalkAmber.rotation.z = Math.PI / 2;
    chalkAmber.rotation.y = -0.14;
    chalkAmber.position.set(-11.3, -boardH / 2 + 0.35, -22.74);

    const eraser = new THREE.Group();
    const eraserWood = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.38, 0.82), oakMat);
    eraserWood.position.y = 0.26;
    const eraserFelt = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.22, 0.78),
      new THREE.MeshStandardMaterial({ color: 0x3b3d3c, roughness: 0.96 })
    );
    eraserFelt.position.y = 0.04;
    eraser.add(eraserWood, eraserFelt);
    eraser.position.set(16.4, -boardH / 2 + 0.32, -22.8);
    eraser.rotation.y = -0.12;
    s.add(chalkWhite, chalkTerra, chalkSky, chalkAmber, eraser);

    // Subtle 3D floating chalk dust motes catching the studio overhead light
    const motes = createDepthMotes(30, 0xf2f4ee, 0.24, 0.24, -20, -7);
    s.add(motes.pts);

    // Overhead warm gallery wash + subtle cursor-following specular sheen light
    const amb = new THREE.AmbientLight(0xe2ebe5, 1.32);
    const keyLight = new THREE.DirectionalLight(0xfff8ec, 1.75);
    keyLight.position.set(-6, 16, 14);
    const cursorLight = new THREE.PointLight(0xfff5e4, 20, 52, 1.45);
    cursorLight.position.set(0, 4, -8);
    s.add(amb, keyLight, cursorLight);

    return {
      scene: s,
      fov: 42,
      update(t, cam, mx, my) {
        // Adapt warmth softly when user toggles Day/Night or Weather mode
        const isNight = document.documentElement.getAttribute("data-light") === "night";
        amb.intensity = (isNight ? 0.72 : 1.24) * (1 - wx.rain * 0.28);
        keyLight.intensity = (isNight ? 0.95 : 1.65) * (1 - wx.rain * 0.25) + wx.flash * 1.4;
        if (wx.snow > 0.3) {
          cursorLight.color.setHex(0xd8ecff);
        } else if (wx.rain > 0.3) {
          cursorLight.color.setHex(0xb8d4e8);
        } else {
          cursorLight.color.setHex(isNight ? 0xffd296 : 0xfff5e4);
        }
        cursorLight.intensity = isNight ? 24 : 18;

        // Smooth grazing studio light follows cursor subtly across the flat matte slate
        cursorLight.position.x += (mx * 16 - cursorLight.position.x) * 0.08;
        cursorLight.position.y += (-my * 9 + 2 - cursorLight.position.y) * 0.08;

        // Subtle, refined 3D perspective camera parallax (adapts cleanly to portrait mobile too!)
        const isPortrait = cam.aspect < 0.9;
        const autoX = isPortrait ? Math.sin(t * 0.25) * 0.8 : 0;
        const autoY = isPortrait ? Math.cos(t * 0.2) * 0.45 : 0;
        cam.position.set(mx * 1.15 + autoX, -my * 0.65 + autoY, isPortrait ? 13.5 : 16.5);
        cam.lookAt(mx * 0.2, -my * 0.1, -24);

        const breezeBoost = 1 + wx.breeze * 2.4;
        const arr = motes.pts.geometry.attributes.position.array;
        for (let i = 0; i < motes.phases.length; i++) {
          arr[i * 3] += wx.breeze * 0.015;
          if (arr[i * 3] > 23) arr[i * 3] = -23;
          arr[i * 3 + 1] += Math.sin(t * 0.4 * breezeBoost + motes.phases[i]) * 0.0022 * breezeBoost;
        }
        motes.pts.geometry.attributes.position.needsUpdate = true;
      },
    };
  }

  /* ========================================================================
     1. GTA 6 — PHOTOREALISTIC MIAMI VICE CITY CURVED 3D DOME + LIVE GLSL BAY RIPPLES
     ======================================================================== */
  function buildGTA6() {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0x180c24);

    const panoTex = loadTex("assets/env/gta6.webp", true);
    panoTex.wrapS = THREE.ClampToEdgeWrapping;
    panoTex.wrapT = THREE.ClampToEdgeWrapping;

    // Curved 3D cinema dome with generous overscan so mouse pan/tilt feels true 3D without edge gaps
    const radius = 42;
    const arcAngle = 1.62;
    const domeHeight = (radius * arcAngle) / (16 / 9);
    const domeGeo = new THREE.CylinderGeometry(
      radius,
      radius,
      domeHeight,
      72,
      1,
      true,
      Math.PI - arcAngle / 2,
      arcAngle
    );
    // Flip inward so UVs run cleanly left-to-right on the inner concave surface
    domeGeo.scale(-1, 1, 1);

    const domeMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: panoTex },
        uTime: { value: 0 },
        uRain: { value: 0 },
        uSnow: { value: 0 },
        uBreeze: { value: 0 },
        uFlash: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uRain;
        uniform float uSnow;
        uniform float uBreeze;
        uniform float uFlash;
        varying vec2 vUv;

        void main() {
          // Flip horizontal UV to match non-mirrored inner cylinder view
          vec2 uv = vec2(1.0 - vUv.x, vUv.y);

          // Live ocean water ripple & twilight shimmer strictly over the Biscayne Bay water triangle
          float belowHorizon = smoothstep(0.47, 0.36, uv.y);
          float shoreLeft = smoothstep(0.18 + (0.45 - uv.y) * 0.15, 0.34, uv.x);
          float shoreRight = smoothstep(0.82 - (0.45 - uv.y) * 0.15, 0.66, uv.x);
          float waterMask = belowHorizon * shoreLeft * shoreRight;

          float depthScale = mix(1.0, 0.32, clamp((0.46 - uv.y) * 2.2, 0.0, 1.0));
          float speedBoost = 1.0 + uRain * 1.45 + uBreeze * 1.65;
          float ampBoost = 1.0 + uRain * 1.55 + uBreeze * 1.25 - uSnow * 0.45;
          float wave1 = sin(uv.y * 135.0 - uTime * 2.2 * speedBoost + sin(uv.x * 24.0) * 1.4);
          float wave2 = cos(uv.x * 58.0 + uv.y * 72.0 + uTime * 1.6 * speedBoost);
          vec2 ripUv = uv + vec2(
            (wave1 * 0.0014 + wave2 * 0.0008) * waterMask * ampBoost,
            wave1 * 0.0006 * waterMask * depthScale * ampBoost
          );

          // Subtle raindrop glass refraction on GTA 6 when raining!
          if (uRain > 0.05) {
            vec2 g = fract(uv * vec2(18.0, 10.0) + vec2(0.0, uTime * 0.18));
            float drop = smoothstep(0.24, 0.04, length((g - 0.5) * vec2(1.0, 1.5)));
            ripUv += (g - 0.5) * 0.006 * drop * uRain;
          }

          vec3 col = texture2D(uMap, clamp(ripUv, 0.001, 0.999)).rgb;

          // Subtle golden-coral sun sparkle along the bay center reflection
          float sunPath = exp(-pow((uv.x - 0.44) * 5.2, 2.0)) * waterMask;
          float glint = pow(max(0.0, wave1 * 0.5 + 0.5) * max(0.0, wave2 * 0.5 + 0.5), 4.0);
          col += vec3(1.0, 0.72, 0.48) * sunPath * glint * (0.24 + uBreeze * 0.18) * (1.0 - uRain * 0.5);

          // REAL 3D WEATHER ATMOSPHERE TRANSFORM ON GTA 6!
          // 1) Rain: Moody tropical neon storm sky + wet electric cyan/magenta boost + sheet lightning!
          if (uRain > 0.01) {
            vec3 storm = col * vec3(0.62, 0.72, 0.92);
            float neonBoost = smoothstep(0.55, 0.95, max(col.r, max(col.g, col.b)));
            storm += col * neonBoost * 0.38;
            float skyMask = smoothstep(0.45, 0.78, uv.y);
            storm += vec3(0.75, 0.85, 1.0) * uFlash * skyMask * 0.65;
            col = mix(col, storm, uRain);
          }

          // 2) Snow: Surreal icy-blue Miami winter frost & misty chill!
          if (uSnow > 0.01) {
            float luma = dot(col, vec3(0.299, 0.587, 0.114));
            vec3 frost = mix(col, vec3(luma) * vec3(0.82, 0.94, 1.12), 0.55);
            frost = mix(frost, vec3(0.78, 0.88, 0.98), 0.24 * smoothstep(0.35, 0.75, uv.y));
            col = mix(col, frost, uSnow);
          }

          // 3) Breeze: Warm golden-hour sunset glow boost
          if (uBreeze > 0.01) {
            col = mix(col, col * vec3(1.09, 1.03, 0.94), uBreeze * 0.8);
          }

          // Subtle twilight atmospheric vignette so desk cards stay crisp & readable
          float vig = 1.0 - dot((uv - 0.5) * vec2(0.85, 0.95), (uv - 0.5) * vec2(0.85, 0.95)) * 0.34;
          col *= clamp(vig, 0.72, 1.05);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    s.add(dome);

    // Subtle 3D warm twilight bokeh dust floating in foreground depth
    const motes = createDepthMotes(65, 0xffb894, 0.48, 0.42, -26, -8);
    s.add(motes.pts);

    return {
      scene: s,
      fov: 38,
      update(t, cam, mx, my) {
        domeMat.uniforms.uTime.value = t;
        domeMat.uniforms.uRain.value = wx.rain;
        domeMat.uniforms.uSnow.value = wx.snow;
        domeMat.uniforms.uBreeze.value = wx.breeze;
        domeMat.uniforms.uFlash.value = wx.flash;

        // Silky 3D camera pan/tilt + subtle aerial hover breathing
        cam.position.set(mx * 1.2, Math.sin(t * 0.35) * 0.16 - my * 0.65, 0);
        cam.lookAt(mx * 5.2 + Math.sin(t * 0.18) * 0.6, -my * 2.6 - 0.4, -40);

        const arr = motes.pts.geometry.attributes.position.array;
        for (let i = 0; i < motes.phases.length; i++) {
          arr[i * 3] += wx.breeze * 0.04;
          if (arr[i * 3] > 23) arr[i * 3] = -23;
          arr[i * 3 + 1] += Math.sin(t * 0.6 + motes.phases[i]) * 0.0035;
        }
        motes.pts.geometry.attributes.position.needsUpdate = true;
      },
    };
  }

  /* ========================================================================
     2. BUND (外滩) — REAL 360° CC0 PHOTOGRAPHY HDRI + LIVE NEON SHIMMER
     ======================================================================== */
  function buildBund() {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0x090b16);

    const envTex = loadTex("assets/env/bund.webp", true);
    envTex.wrapS = THREE.RepeatWrapping;
    envTex.wrapT = THREE.ClampToEdgeWrapping;

    // True 360° 3D Equirectangular Sphere (non-mirrored inner projection)
    const sphereGeo = new THREE.SphereGeometry(120, 64, 36);
    sphereGeo.scale(-1, 1, 1);

    const sphereMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: envTex },
        uTime: { value: 0 },
        uRain: { value: 0 },
        uSnow: { value: 0 },
        uFlash: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uRain;
        uniform float uSnow;
        uniform float uFlash;
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv;
          // Subtle wet-promenade neon reflection shimmer below horizon (boosted in rain!)
          float low = smoothstep(0.49, 0.36, uv.y);
          float sh = sin(uv.x * 240.0 + uTime * (1.9 + uRain * 2.2)) * cos(uv.y * 140.0 - uTime * 1.5);
          uv.x += sh * (0.00045 + uRain * 0.0012) * low;
          vec3 col = texture2D(uMap, uv).rgb;
          col = pow(max(col, 0.0), vec3(1.06)) * 0.96;
          if (uRain > 0.01) {
            vec3 wet = col * vec3(0.75, 0.85, 1.06) + vec3(0.6, 0.78, 1.0) * uFlash * smoothstep(0.48, 0.75, uv.y) * 0.5;
            col = mix(col, wet, uRain);
          }
          if (uSnow > 0.01) {
            col = mix(col, col * vec3(0.84, 0.94, 1.12) + vec3(0.08, 0.11, 0.16), uSnow * 0.75);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    // Aim straight at Lujiazui Oriental Pearl & Shanghai Tower skyline (u ≈ 0.615)
    const baseYaw = (0.615 - 0.75) * Math.PI * 2;
    sphere.rotation.y = baseYaw;
    s.add(sphere);

    const motes = createDepthMotes(55, 0x8fd8ff, 0.44, 0.35, -30, -10);
    s.add(motes.pts);

    return {
      scene: s,
      fov: 48,
      update(t, cam, mx, my) {
        sphereMat.uniforms.uTime.value = t;
        sphereMat.uniforms.uRain.value = wx.rain;
        sphereMat.uniforms.uSnow.value = wx.snow;
        sphereMat.uniforms.uFlash.value = wx.flash;
        // True 360° spherical look-around parallax + ultra-gentle cinematic drift
        sphere.rotation.y = baseYaw + Math.sin(t * 0.08) * 0.04;
        cam.position.set(0, 0, 0);
        cam.lookAt(mx * 18, 9.5 - my * 8.5, -100);
      },
    };
  }

  /* ========================================================================
     3. KYOTO — REAL 360° CC0 JAPANESE GARDEN (NINOMARU TEIEN) + SUNLIGHT DUST
     ======================================================================== */
  function buildKyoto() {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0xdbe3d8);

    const envTex = loadTex("assets/env/kyoto.webp", true);
    envTex.wrapS = THREE.RepeatWrapping;
    envTex.wrapT = THREE.ClampToEdgeWrapping;

    const sphereGeo = new THREE.SphereGeometry(120, 64, 36);
    sphereGeo.scale(-1, 1, 1);

    const sphereMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: envTex },
        uTime: { value: 0 },
        uRain: { value: 0 },
        uSnow: { value: 0 },
        uBreeze: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uRain;
        uniform float uSnow;
        uniform float uBreeze;
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv;
          // Delicate wind rustle in the upper Japanese maple & bamboo canopy (stronger in breeze/rain)
          float canopy = smoothstep(0.50, 0.68, uv.y);
          uv.x += sin(uv.y * 42.0 + uTime * (1.15 + uBreeze * 1.8)) * (0.00055 + uBreeze * 0.0016 + uRain * 0.0008) * canopy;
          vec3 col = texture2D(uMap, uv).rgb;
          col = mix(col, vec3(0.92, 0.94, 0.90), 0.14);
          if (uRain > 0.01) {
            col = mix(col, col * vec3(0.68, 0.78, 0.84), uRain * 0.85);
          }
          if (uSnow > 0.01) {
            col = mix(col, mix(col, vec3(0.86, 0.92, 0.98), 0.45), uSnow);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    // Aim straight at the sunlit tree canopy, zen rocks & traditional bamboo fence (u ≈ 0.58)
    const baseYaw = (0.58 - 0.75) * Math.PI * 2;
    sphere.rotation.y = baseYaw;
    s.add(sphere);

    const motes = createDepthMotes(60, 0xfff5d6, 0.42, 0.48, -28, -8);
    s.add(motes.pts);

    return {
      scene: s,
      fov: 50,
      update(t, cam, mx, my) {
        sphereMat.uniforms.uTime.value = t;
        sphereMat.uniforms.uRain.value = wx.rain;
        sphereMat.uniforms.uSnow.value = wx.snow;
        sphereMat.uniforms.uBreeze.value = wx.breeze;
        sphere.rotation.y = baseYaw + Math.sin(t * 0.06) * 0.035;
        cam.position.set(0, 0, 0);
        cam.lookAt(mx * 16, 12.0 - my * 7.5, -100);

        const arr = motes.pts.geometry.attributes.position.array;
        for (let i = 0; i < motes.phases.length; i++) {
          arr[i * 3] += Math.sin(t * 0.45 + motes.phases[i]) * 0.003;
          arr[i * 3 + 1] += Math.cos(t * 0.35 + motes.phases[i]) * 0.002;
        }
        motes.pts.geometry.attributes.position.needsUpdate = true;
      },
    };
  }

  /* ========================================================================
     4. ORBIT — REAL NASA 2K 5-MAP SATELLITE 3D EARTH + CITY LIGHTS + RAYLEIGH HALO
     ======================================================================== */
  function buildOrbit() {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0x02040a);

    // 2,200 True 3D Parallax Stars (with subtle Milky Way band)
    const starCount = 2200;
    const sPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 70 + Math.random() * 130;
      const th = Math.random() * Math.PI * 2;
      const isBand = i < 750;
      const ph = isBand
        ? Math.PI * 0.48 + (Math.random() - 0.5) * 0.26 + Math.sin(th) * 0.35
        : Math.acos(2 * Math.random() - 1);
      sPos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      sPos[i * 3 + 1] = Math.cos(ph) * r;
      sPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    const starPoints = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({ color: 0xeaf2ff, size: 0.34, transparent: true, opacity: 0.9 })
    );
    s.add(starPoints);

    // Real NASA 2K Satellite Earth Maps (Day, Night City Lights, Ocean Specular, Relief Normal, Clouds)
    const dayMap = loadTex("assets/env/earth_day.webp", true);
    const lightsMap = loadTex("assets/env/earth_lights.webp", true);
    const specMap = loadTex("assets/env/earth_spec.webp", false);
    const normMap = loadTex("assets/env/earth_normal.webp", false);
    const cloudsMap = loadTex("assets/env/earth_clouds.webp", true);

    const earthMat = new THREE.ShaderMaterial({
      uniforms: {
        uDay: { value: dayMap },
        uLights: { value: lightsMap },
        uSpec: { value: specMap },
        uNorm: { value: normMap },
        uSunDir: { value: new THREE.Vector3(0.84, 0.14, -0.32).normalize() },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewW = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform sampler2D uDay;
        uniform sampler2D uLights;
        uniform sampler2D uSpec;
        uniform sampler2D uNorm;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewW;

        void main() {
          vec3 n = normalize(vNormalW);
          vec3 v = normalize(vViewW);

          // Subtle topographic relief modulation from NASA normal map
          vec3 nSample = texture2D(uNorm, vUv).xyz * 2.0 - 1.0;
          float relief = clamp(1.0 + nSample.x * 0.22 + nSample.y * 0.16, 0.72, 1.28);

          float ndl = dot(n, uSunDir);
          float dayFactor = smoothstep(-0.14, 0.24, ndl);
          float twilight = smoothstep(-0.22, 0.04, ndl) * (1.0 - smoothstep(0.02, 0.22, ndl));

          vec3 dayCol = texture2D(uDay, vUv).rgb * relief;
          vec3 nightLights = texture2D(uLights, vUv).rgb;
          float oceanMask = texture2D(uSpec, vUv).r;

          // Physical ocean sun specular reflection
          vec3 halfV = normalize(uSunDir + v);
          float spec = pow(max(dot(n, halfV), 0.0), 48.0) * oceanMask * dayFactor;

          vec3 col = dayCol * (0.03 + dayFactor * 1.18);
          col += vec3(0.95, 0.88, 0.78) * spec * 0.55;

          // Golden NASA city lights on the night hemisphere
          float nightMask = pow(1.0 - dayFactor, 1.6);
          col += nightLights * vec3(1.15, 0.84, 0.48) * nightMask * 1.45;

          // Warm sunset scattering along the day/night terminator
          col += vec3(1.0, 0.44, 0.18) * twilight * 0.14;

          // Physical Fresnel Rayleigh Blue Atmosphere Rim
          float fres = pow(1.0 - max(dot(n, v), 0.0), 3.3);
          vec3 atmoCol = mix(vec3(0.22, 0.58, 1.0), vec3(1.0, 0.52, 0.24), twilight);
          col += atmoCol * fres * (0.35 + dayFactor * 1.25);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const earth = new THREE.Mesh(new THREE.SphereGeometry(26, 96, 64), earthMat);
    earth.position.set(0, -26.4, -16);
    // Tilt mid-latitude oceans, continents & golden night-side city lights onto the visible horizon
    earth.rotation.set(0.95, 1.55, -0.24);
    s.add(earth);

    // Independent rotating 3D NASA Cloud Sphere floating slightly above the planet
    const cloudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uClouds: { value: cloudsMap },
        uSunDir: { value: new THREE.Vector3(0.84, 0.14, -0.32).normalize() },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        void main() {
          vUv = uv;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform sampler2D uClouds;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying vec3 vNormalW;
        void main() {
          float c = texture2D(uClouds, vUv).r;
          float ndl = dot(normalize(vNormalW), uSunDir);
          float day = smoothstep(-0.16, 0.24, ndl);
          vec3 col = mix(vec3(0.10, 0.16, 0.26), vec3(0.96, 0.98, 1.0), day);
          gl_FragColor = vec4(col, c * (0.15 + day * 0.78));
        }
      `,
    });
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(26.26, 72, 48), cloudMat);
    clouds.position.copy(earth.position);
    clouds.rotation.copy(earth.rotation);
    s.add(clouds);

    // Outer translucent Rayleigh atmospheric limb halo shell
    const haloMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vView = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        precision mediump float;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          float rim = pow(clamp(0.66 - dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 3.1);
          gl_FragColor = vec4(0.30, 0.68, 1.0, rim * 0.95);
        }
      `,
    });
    const halo = new THREE.Mesh(new THREE.SphereGeometry(27.35, 64, 48), haloMat);
    halo.position.copy(earth.position);
    s.add(halo);

    // Delicate 3D Orbital Station gliding silently along the upper horizon
    const iss = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xe8eef6, metalness: 0.78, roughness: 0.28 });
    const solarMat = new THREE.MeshStandardMaterial({
      color: 0x264e8c,
      metalness: 0.6,
      roughness: 0.25,
      emissive: 0x102242,
    });
    const truss = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 0.06), metalMat);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.85, 8), metalMat);
    core.rotation.x = Math.PI / 2;
    iss.add(truss, core);
    for (const sx of [-1.0, -0.62, 0.62, 1.0]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 0.02), solarMat);
      panel.position.set(sx, 0, 0);
      iss.add(panel);
    }
    iss.position.set(11.5, 4.4, -14);
    iss.rotation.set(0.35, -0.45, 0.18);
    s.add(iss);

    const sunOrb = new THREE.DirectionalLight(0xfff6e5, 2.4);
    sunOrb.position.set(22, 14, 10);
    s.add(sunOrb, new THREE.AmbientLight(0x3a588a, 0.8));

    return {
      scene: s,
      fov: 46,
      update(t, cam, mx, my) {
        earth.rotation.y = 1.55 + t * 0.012;
        clouds.rotation.y = 1.55 + t * 0.0165;
        starPoints.rotation.y = t * 0.003;
        iss.position.x = 11.2 - Math.sin(t * 0.08) * 3.5;
        iss.position.y = 4.2 + Math.cos(t * 0.08) * 0.6;
        cam.position.set(mx * 1.5, 2.2 - my * 0.75, 16);
        cam.lookAt(0, -1.8, -18);
      },
    };
  }

  // Lazy-build each world ONLY on first visit (keeps load instant & silky 60 FPS)
  const cache = {};
  const builders = {
    board: buildBoard,
    gta6: buildGTA6,
    tokyo: buildBund,
    kyoto: buildKyoto,
    orbit: buildOrbit,
  };

  function getWorld(name) {
    if (!builders[name]) return null;
    if (!cache[name]) cache[name] = builders[name]();
    return cache[name];
  }

  function applySceneMode(mode) {
    activeScene = mode || "board";
    if (!builders[activeScene]) {
      renderer.clear();
    } else {
      const w = getWorld(activeScene);
      if (w && w.fov && camera.fov !== w.fov) {
        camera.fov = w.fov;
        camera.updateProjectionMatrix();
      }
    }
  }

  window.set3DSceneMode = applySceneMode;
  window.set3DWeatherMode = (w) => {
    activeWeather = w || "sunny";
  };
  window.addEventListener("dz-scene-change", (e) => applySceneMode(e.detail));
  window.addEventListener("dz-weather-change", (e) => {
    activeWeather = e.detail || "sunny";
  });

  applySceneMode(document.documentElement.getAttribute("data-scene") || "board");

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    if (
      document.hidden ||
      document.body.classList.contains("blog-open") ||
      document.body.classList.contains("inspect-open")
    ) return;
    const world = getWorld(activeScene);
    if (!world) return;

    const t = clock.getElapsedTime();
    // Smooth weather transitions & periodic storm lightning pulse during Rain!
    wx.rain += ((activeWeather === "rain" ? 1 : 0) - wx.rain) * 0.045;
    wx.snow += ((activeWeather === "snow" ? 1 : 0) - wx.snow) * 0.045;
    wx.breeze += ((activeWeather === "breeze" ? 1 : 0) - wx.breeze) * 0.045;
    if (wx.rain > 0.5 && Math.random() < 0.0045) wx.flash = 1.0;
    wx.flash *= 0.86;

    mouse.x += (mouse.tx - mouse.x) * 0.045;
    mouse.y += (mouse.ty - mouse.y) * 0.045;

    world.update(t, camera, mouse.x, mouse.y);
    renderer.render(world.scene, camera);
  }
  animate();
}

// Defer WebGL setup by 1 frame after First Paint so the desk cards render instantaneously
requestAnimationFrame(() => setTimeout(init3DBackdrop, 0));
