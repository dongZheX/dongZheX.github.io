/**
 * Board (default): a slate lecture board in an oiled-oak frame, lit by a tall window
 * with leaves moving outside. At night the window turns to moonlight and a warm lamp
 * takes over. Chalk dust lifts off the slate and gathers into the things one draws there: a
 * galaxy, a black hole, a strange attractor, a network.
 */
export default async function buildBoard(kit) {
  const { THREE, env, tune, shader, motes, roundedBox } = kit;

  const FOV = 42, CAM_Z = 16.5, BOARD_Z = -24, FRAME = 0.95;
  const VIS_H = 2 * (CAM_Z - BOARD_Z) * Math.tan((FOV * Math.PI) / 360);
  const BOARD_H = 28.5;

  // Canvas text falls back to a system font if the web fonts are not loaded yet. The font
  // stylesheet itself loads without blocking the page, so wait for that first.
  const sheet = document.getElementById("web-fonts");
  const fontFaces = !sheet || sheet.sheet ? Promise.resolve() : new Promise((r) => sheet.addEventListener("load", r, { once: true }));
  await Promise.race([
    fontFaces.then(() => Promise.all(['italic 600 20px "Cormorant Garamond"', '500 15px "JetBrains Mono"'].map((f) => document.fonts.load(f)))),
    new Promise((r) => setTimeout(r, 1500)),
  ]).catch(() => {});

  const canvas2d = (w, h) => {
    const c = document.createElement("canvas");
    c.width = Math.round(w);
    c.height = Math.round(h);
    return [c, c.getContext("2d")];
  };

  /* ---- Chalk drawing ---------------------------------------------------- */
  const CHALK = {
    white: "rgba(246, 248, 242, 0.92)",
    soft: "rgba(234, 240, 232, 0.66)",
    amber: "rgba(248, 216, 134, 0.94)",
    coral: "rgba(246, 150, 116, 0.96)",
    sky: "rgba(154, 218, 248, 0.94)",
  };

  function drawNotes(ctx, W, H, inset) {
    ctx.lineCap = ctx.lineJoin = "round";
    const jitter = () => (Math.random() - 0.5) * 1.5;

    // Two slightly different passes, bowed a little, the way a hand pulls a line.
    function line(x1, y1, x2, y2, col = CHALK.white, lw = 2) {
      ctx.strokeStyle = col;
      const mx = (x1 + x2) / 2 + jitter(), my = (y1 + y2) / 2 + jitter();
      ctx.lineWidth = lw * 1.1;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath(); ctx.moveTo(x1 + jitter(), y1 + jitter()); ctx.quadraticCurveTo(mx + jitter(), my + jitter(), x2 + jitter(), y2 + jitter()); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    function arrow(x1, y1, x2, y2, col = CHALK.white, lw = 2) {
      line(x1, y1, x2, y2, col, lw);
      const a = Math.atan2(y2 - y1, x2 - x1);
      for (const s of [-0.45, 0.45]) line(x2, y2, x2 - Math.cos(a + s) * 9, y2 - Math.sin(a + s) * 9, col, lw);
    }
    function text(str, x, y, col, font, align = "left") {
      ctx.fillStyle = col;
      ctx.font = font;
      ctx.textAlign = align;
      ctx.fillText(str, x, y);
      ctx.textAlign = "left";
    }
    const serif = (px, w = "600 ") => `italic ${w}${px}px "Cormorant Garamond", Georgia, serif`;
    const mono = (px, w = 400) => `${w} ${px}px "JetBrains Mono", monospace`;
    function box(x, y, w, h, label, col = CHALK.white, tint = null) {
      if (tint) { ctx.fillStyle = tint; ctx.fillRect(x, y, w, h); }
      const o = 1.6;
      line(x - o, y, x + w + o, y, col, 1.9);
      line(x + w, y - o, x + w, y + h + o, col, 1.9);
      line(x + w + o, y + h, x - o, y + h, col, 1.9);
      line(x, y + h + o, x, y - o, col, 1.9);
      if (label) text(label, x + w / 2, y + h / 2 + 5, col, mono(15, 500), "center");
    }
    function circle(x, y, r, col = CHALK.white, label = "") {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      const a = Math.random() * 6;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.985, 0.3, a, a + Math.PI * 2.06); ctx.stroke();
      if (label) text(label, x, y + 5, col, mono(15, 600), "center");
    }
    function curve(col, ...p) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); ctx.stroke();
    }

    /* Left margin: transformer block, RoPE, scaling law */
    ctx.save();
    ctx.translate(inset, 0);
    text("Transformer", 36, 174, CHALK.amber, serif(21));
    line(36, 183, 150, 183, CHALK.amber, 1.4);
    const tx = 54, bw = 114, mid = tx + bw / 2;
    arrow(mid, 240, mid, 202);
    circle(mid, 254, 13, CHALK.amber, "+");
    arrow(mid, 298, mid, 270);
    box(tx, 299, bw, 44, "SwiGLU/MoE", CHALK.coral, "rgba(238,146,114,0.10)");
    arrow(mid, 376, mid, 346);
    box(tx + 8, 376, bw - 16, 32, "RMSNorm", CHALK.soft);
    arrow(mid, 442, mid, 411);
    curve(CHALK.amber, mid, 430, tx - 24, 430, tx - 24, 254, mid - 14, 254);
    circle(mid, 456, 13, CHALK.sky, "+");
    arrow(mid, 502, mid, 472);
    box(tx, 502, bw, 52, "MHA (QKV)", CHALK.sky, "rgba(150,212,240,0.10)");
    for (const x of [tx + 20, mid, tx + bw - 20]) arrow(x, 580, x, 558, CHALK.sky, 1.5);
    ["Q", "K", "V"].forEach((q, i) => text(q, [tx + 20, mid, tx + bw - 20][i], 598, CHALK.sky, mono(14, 500), "center"));
    box(tx + 8, 610, bw - 16, 32, "RMSNorm", CHALK.soft);
    arrow(mid, 678, mid, 645);
    curve(CHALK.sky, mid, 664, tx - 24, 664, tx - 24, 456, mid - 14, 456);
    text("h_l ∈ ℝᵈ", mid - 30, 702, CHALK.white, serif(19, ""));

    text("RoPE R(mθ)", 40, 804, CHALK.amber, mono(15, 500));
    circle(104, 868, 38, CHALK.soft);
    line(60, 868, 148, 868, CHALK.soft, 1.2);
    line(104, 824, 104, 912, CHALK.soft, 1.2);
    arrow(104, 868, 134, 842, CHALK.amber, 2);
    text("mθ", 122, 862, CHALK.amber, serif(15, ""));
    text("⟨Rₘq, Rₙk⟩", 46, 936, CHALK.soft, mono(13));
    text("= f(q,k,m-n)", 40, 956, CHALK.soft, mono(13));

    text("Scaling Law", 42, H - 355, CHALK.white, serif(20));
    arrow(50, H - 175, 50, H - 325);
    arrow(50, H - 175, 182, H - 175);
    line(62, H - 306, 170, H - 202, CHALK.coral, 2.6);
    for (const [x, y] of [[74, 300], [96, 270], [112, 258], [136, 233], [156, 214]]) circle(x, H - y, 2.6, CHALK.coral);
    text("L ∝ N⁻ᵅ", 106, H - 282, CHALK.coral, mono(14));
    text("log L", 12, H - 334, CHALK.soft, mono(13));
    text("log C", 132, H - 152, CHALK.soft, mono(13));
    ctx.restore();

    /* Top strip, between the two control pills */
    const k = W / 2560;
    text("Attn(Q,K,V) = softmax(QKᵀ/√dₖ + M)·V", 560 * k, 62, CHALK.white, serif(23));
    line(712 * k, 71, 712 * k + 150, 71, CHALK.sky, 1.4);
    const mx0 = 1040 * k;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        ctx.strokeStyle = CHALK.soft;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(mx0 + c * 11, 28 + r * 11, 11, 11);
        if (c <= r) { ctx.fillStyle = CHALK.sky; ctx.fillRect(mx0 + c * 11 + 2, 30 + r * 11, 7, 7); }
      }
    text("y = ∑ᵢ∈TopK G(x)ᵢ·Eᵢ(x)", 1160 * k, 62, CHALK.amber, serif(22));
    text("GRPO: E[ min(r·Â, clip(r)·Â) - β·D_KL ]", 1490 * k, 61, CHALK.coral, mono(15));

    /* Right margin: VLM, GUI grounding, CoT rewrite, MoE */
    ctx.save();
    ctx.translate(-inset, 0);
    const rx = W - 178, rm = rx + 68;
    text("Multimodal VLM", rx + 2, 188, CHALK.sky, serif(21));
    line(rx + 2, 197, rx + 136, 197, CHALK.sky, 1.4);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        ctx.strokeStyle = CHALK.sky;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(rx + 34 + c * 22, 220 + r * 20, 20, 18);
        if ((r * 3 + c) % 4 === 1) { ctx.fillStyle = "rgba(150,214,244,0.22)"; ctx.fillRect(rx + 34 + c * 22, 220 + r * 20, 20, 18); }
      }
    text("Patches [pᵢ]", rx + 20, 298, CHALK.soft, mono(13));
    arrow(rm, 310, rm, 343, CHALK.sky);
    box(rx + 8, 346, 120, 38, "ViT Encoder", CHALK.sky, "rgba(150,212,240,0.10)");
    arrow(rm, 386, rm, 419);
    box(rx - 2, 422, 140, 38, "[v₁..vₙ|t₁..tₘ]", CHALK.amber, "rgba(242,212,134,0.10)");
    arrow(rm, 462, rm, 495);
    box(rx + 2, 498, 132, 42, "Native AR LLM", CHALK.white, "rgba(240,243,236,0.08)");

    const gy = 636;
    text("Computer-Use", rx + 10, gy, CHALK.coral, serif(21));
    box(rx + 8, gy + 16, 124, 74, "", CHALK.soft);
    line(rx + 8, gy + 30, rx + 132, gy + 30, CHALK.soft, 1.3);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = CHALK.coral;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(rx + 66, gy + 42, 52, 32);
    ctx.restore();
    circle(rx + 92, gy + 58, 4, CHALK.coral);
    text("ground(q, I)", rx + 18, gy + 112, CHALK.coral, mono(13));
    text("→ (x*, y*)", rx + 26, gy + 130, CHALK.coral, mono(13));

    const cy = 850;
    text("CoT Rewrite", rx + 16, cy, CHALK.amber, serif(21));
    box(rx + 8, cy + 16, 124, 32, "Raw CoT (L)", CHALK.soft);
    arrow(rm - 24, cy + 50, rm - 24, cy + 83, CHALK.amber);
    text("concise+fix", rx + 56, cy + 71, CHALK.amber, mono(12));
    box(rx + 8, cy + 86, 124, 36, "CoT* (short)", CHALK.amber, "rgba(242,212,134,0.10)");

    const my = H - 350;
    text("MoE Router", rx + 18, my, CHALK.white, serif(20));
    circle(rx + 28, my + 74, 20, CHALK.amber, "G");
    ["E₁", "E₂", "E₃"].forEach((ex, i) => {
      const ey = my + 32 + i * 42, hot = i === 1;
      arrow(rx + 50, my + 74, rx + 88, ey + 13, hot ? CHALK.coral : CHALK.soft, hot ? 2.2 : 1.5);
      box(rx + 92, ey, 44, 26, ex, hot ? CHALK.coral : CHALK.soft);
    });
    text("KV Cache O(L·d)", rx + 8, H - 152, CHALK.soft, mono(13));
    ctx.restore();

    /* Centre, visible when the cards are moved away */
    ctx.globalAlpha = 0.5;
    text("P(y₁..yₜ | I, x) = ∏ P_θ(yᵢ | y<ᵢ, I, x)", W * 0.5, H * 0.44, CHALK.white, serif(34), "center");
    line(W * 0.5 - 300, H * 0.455, W * 0.5 + 300, H * 0.455, CHALK.amber, 1.6);
    text("Query Synth  →  GUI Grounding  →  Trajectory RL  →  CoT*", W * 0.5, H * 0.5, CHALK.soft, mono(20), "center");
    ctx.globalAlpha = 1;
    text("RMSNorm(x) = x / √(mean(x²) + ε) · γ", 360 * k, H - 66, CHALK.soft, mono(16));
    text("SwiGLU(x) = (SiLU(xW₁) ⊙ xW₃) W₂", 1740 * k, H - 66, CHALK.soft, mono(16));
  }

  function noiseTile(size, draw) {
    const [c, x] = canvas2d(size, size);
    const d = x.createImageData(size, size);
    for (let i = 0; i < d.data.length; i += 4) draw(d.data, i);
    x.putImageData(d, 0, 0);
    return c;
  }
  // Tooth of the slate: chalk only catches on the high spots.
  const tooth = noiseTile(512, (d, i) => {
    const v = Math.random();
    d[i + 3] = v < 0.3 ? 40 + Math.random() * 130 : Math.random() * 26;
  });
  const grain = noiseTile(512, (d, i) => {
    d[i] = d[i + 1] = d[i + 2] = Math.random() > 0.5 ? 255 : 0;
    d[i + 3] = Math.random() * 10;
  });

  function slateTexture(aspect, inset) {
    const H = 1600, W = H * aspect, scale = env.mobile ? 0.9 : 1.4;
    const [c, ctx] = canvas2d(W * scale, H * scale);
    const w = c.width, h = c.height;

    const bg = ctx.createRadialGradient(w * 0.45, h * 0.4, 80, w * 0.5, h * 0.5, w * 0.7);
    bg.addColorStop(0, "#2c4038");
    bg.addColorStop(0.6, "#22322b");
    bg.addColorStop(1, "#1a2722");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Eraser sweeps: broad arcs of half-removed chalk.
    const [sw, sx] = canvas2d(w / 4, h / 4);
    sx.lineCap = "butt";
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * sw.width, y = Math.random() * sw.height, a = -0.5 + Math.random() * 0.5, len = 70 + Math.random() * 170;
      sx.save();
      sx.translate(x, y);
      sx.rotate(a);
      for (let j = 0; j < 9; j++) {
        sx.strokeStyle = `rgba(226, 236, 228, ${0.006 + Math.random() * 0.02})`;
        sx.lineWidth = 2 + Math.random() * 5;
        sx.beginPath(); sx.moveTo(-len, j * 4.4); sx.quadraticCurveTo(0, j * 4.4 - 26, len, j * 4.4); sx.stroke();
      }
      sx.restore();
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(sw, 0, 0, w, h);

    const [chalk, cx] = canvas2d(w, h);
    cx.scale(scale, scale);
    drawNotes(cx, W, H, inset);
    cx.setTransform(1, 0, 0, 1, 0, 0);

    // Powder that settles around every stroke, from a heavily reduced copy.
    const [dust, dx] = canvas2d(w / 26, h / 26);
    dx.imageSmoothingQuality = "high";
    dx.drawImage(chalk, 0, 0, dust.width, dust.height);
    ctx.globalAlpha = 0.34;
    ctx.drawImage(dust, 0, 0, w, h);
    ctx.globalAlpha = 1;

    cx.globalCompositeOperation = "destination-out";
    cx.fillStyle = cx.createPattern(tooth, "repeat");
    cx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.92;
    ctx.drawImage(chalk, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = ctx.createPattern(grain, "repeat");
    ctx.fillRect(0, 0, w, h);
    return tune(new THREE.CanvasTexture(c));
  }

  /* ---- Materials -------------------------------------------------------- */
  const slateBump = tune(new THREE.CanvasTexture(noiseTile(512, (d, i) => {
    d[i] = d[i + 1] = d[i + 2] = 112 + Math.random() * 40;
    d[i + 3] = 255;
  })), { color: false, wrap: true });
  slateBump.wrapT = THREE.RepeatWrapping;
  slateBump.repeat.set(5, 3);

  function woodCanvas(color) {
    const [c, x] = canvas2d(1024, 256);
    x.fillStyle = color ? "#8a6440" : "#909090";
    x.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 300; i++) {
      const y = Math.random() * 256, dark = Math.random() < 0.62, amp = 2 + Math.random() * 7, ph = Math.random() * 6.28;
      x.strokeStyle = color
        ? dark ? `rgba(66, 40, 20, ${0.04 + Math.random() * 0.16})` : `rgba(206, 160, 108, ${0.04 + Math.random() * 0.13})`
        : dark ? `rgba(20, 20, 20, ${0.05 + Math.random() * 0.2})` : `rgba(240, 240, 240, ${Math.random() * 0.1})`;
      x.lineWidth = 0.5 + Math.random() * 2;
      x.beginPath();
      // Whole periods over the width keep the texture tileable.
      for (let px = 0; px <= 1024; px += 32) x.lineTo(px, y + Math.sin((px / 1024) * 6.2832 * 2 + ph) * amp + Math.sin((px / 1024) * 6.2832 + ph * 2) * amp);
      x.stroke();
    }
    for (let i = 0; i < 900; i++) {
      x.fillStyle = `rgba(40, 22, 10, ${Math.random() * 0.3})`;
      x.fillRect(Math.random() * 1024, Math.random() * 256, 5 + Math.random() * 18, 0.9);
    }
    const t = tune(new THREE.CanvasTexture(c), { color, wrap: true });
    t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  const oak = new THREE.MeshStandardMaterial({ map: woodCanvas(true), bumpMap: woodCanvas(false), bumpScale: 1.4, roughness: 0.52 });
  const matte = (color, roughness = 0.92) => new THREE.MeshStandardMaterial({ color, roughness });

  /* Frame moulding swept around the board with true mitred corners. */
  function mitredFrame(w, h) {
    const profile = [[0, 0], [0, 0.3], [0.05, 0.38], [0.14, 0.42], [0.2, 0.42], [0.25, 0.5], [0.34, 0.58], [0.7, 0.62], [0.84, 0.58], [0.92, 0.48], [FRAME, 0.34], [FRAME, -0.2]];
    const pos = [], nor = [], uv = [], idx = [];
    const corner = (k, o) => [(k === 0 || k === 3 ? -1 : 1) * (w / 2 + o), (k < 2 ? 1 : -1) * (h / 2 + o)];
    const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (let s = 0; s < 4; s++) {
      let across = 0;
      for (let i = 0; i < profile.length - 1; i++) {
        const [o0, z0] = profile[i], [o1, z1] = profile[i + 1], len = Math.hypot(o1 - o0, z1 - z0);
        const nz = (o1 - o0) / len, no = -(z1 - z0) / len;
        const base = pos.length / 3;
        for (const [k, o, z, v] of [[s, o0, z0, across], [(s + 1) % 4, o0, z0, across], [(s + 1) % 4, o1, z1, across + len], [s, o1, z1, across + len]]) {
          const [x, y] = corner(k, o);
          pos.push(x, y, z);
          nor.push(dirs[s][0] * no, dirs[s][1] * no, nz);
          uv.push((s % 2 ? y : x) / 7 + s * 0.37, v / 1.9 + s * 0.21);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        across += len;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  /* ---- Scene ------------------------------------------------------------ */
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1210);

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(140, 70), matte(0x2b2f2a, 0.96));
  wall.position.z = BOARD_Z - 0.3;
  wall.receiveShadow = true;
  scene.add(wall);

  const slate = new THREE.MeshStandardMaterial({ bumpMap: slateBump, bumpScale: 0.35, roughness: 0.8, metalness: 0 });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), slate);
  board.position.z = BOARD_Z;
  board.receiveShadow = true;
  const frame = new THREE.Mesh(new THREE.BufferGeometry(), oak);
  frame.position.z = BOARD_Z;
  frame.castShadow = frame.receiveShadow = true;
  scene.add(board, frame);

  /* Ledge with the things that live on it */
  const shelf = new THREE.Group();
  shelf.position.set(0, -BOARD_H / 2, BOARD_Z);
  scene.add(shelf);
  const ledge = new THREE.Mesh(new THREE.BufferGeometry(), oak);
  shelf.add(ledge);

  function chalkStick(color, len, x, z, turn, r = 0.13) {
    const pts = [[0, 0], [r * 0.72, 0], [r * 0.95, 0.03], [r, 0.08], [r, len - 0.1], [r * 0.9, len - 0.04], [r * 0.55, len], [0, len]].map((p) => new THREE.Vector2(...p));
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), matte(color, 0.95));
    m.rotation.set(0, turn, Math.PI / 2);
    m.position.set(x, 0.32 + r, z);
    return m;
  }
  const left = new THREE.Group(), right = new THREE.Group();
  left.add(
    chalkStick(0xf6f3ea, 1.7, 0, 1.0, 0.12), chalkStick(0xe0805c, 1.25, 1.75, 1.12, -0.09), chalkStick(0x8fc8e4, 1.1, 3.3, 0.98, 0.07),
    chalkStick(0xecca76, 0.95, 4.75, 1.14, -0.16), chalkStick(0xf6f3ea, 0.42, 5.7, 0.86, 0.6)
  );
  const eraser = new THREE.Group();
  const grip = new THREE.Mesh(roundedBox(2.5, 0.36, 0.86, 0.1), oak);
  grip.position.y = 0.42;
  eraser.add(grip);
  for (let i = 0; i < 6; i++) {
    const felt = new THREE.Mesh(roundedBox(0.39, 0.26, 0.82, 0.04, 2), matte(i % 2 ? 0x4b4d4b : 0x393b3a, 1));
    felt.position.set(-1.02 + i * 0.41, 0.13, 0);
    eraser.add(felt);
  }
  eraser.position.set(0, 0.32, 1.05);
  eraser.rotation.y = -0.14;
  right.add(eraser);
  shelf.add(left, right);
  shelf.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });

  const dustTex = await kit.bake(/* glsl */ `varying vec2 vUv; void main() {
    float e = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
    float d = smoothstep(0.42, 0.8, fbm(vUv * vec2(26.0, 5.0))) * e + 0.35 * e * hash12(floor(vUv * vec2(900.0, 120.0)));
    gl_FragColor = vec4(d, d, d, 1.0); }`, 1024, 128, { wrap: false });
  const dust = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xe9ebe4, alphaMap: dustTex, transparent: true, opacity: 0.5, roughness: 1, depthWrite: false }));
  dust.rotation.x = -Math.PI / 2;
  dust.position.set(0, 0.325, 0.9);
  shelf.add(dust);

  /* ---- Light ------------------------------------------------------------ */
  const ambient = new THREE.HemisphereLight(0xdfe9e6, 0x6b5a45, 1.0);
  const key = new THREE.DirectionalLight(0xfff3df, 1.9);
  key.position.set(-15, 20, 16);
  key.target.position.set(0, 0, BOARD_Z);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -38, right: 38, top: 20, bottom: -20, near: 5, far: 90 });
  key.shadow.radius = 5;
  key.shadow.normalBias = 0.04;
  const cursor = new THREE.PointLight(0xfff1dc, 20, 46, 1.5);
  cursor.position.set(0, 3, BOARD_Z + 9);
  scene.add(ambient, key, key.target, cursor);

  // Window light multiplies whatever is behind it, so chalk, slate and oak all brighten correctly.
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(140, 60), shader({
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
    uniforms: { uHalfW: { value: 25 } },
    vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uRain, uSnow, uBreeze, uNight, uFlash, uWind, uHalfW;
      varying vec2 vP;
      float bar(float x, float half_, float s) { return smoothstep(half_ + s, half_ - s, abs(x)); }
      float window_(vec2 p, float s) {
        // Two sashes, each three panes high.
        float a = 0.0;
        for (int i = 0; i < 2; i++) {
          vec2 q = p - vec2(float(i) * 12.4 - 6.2, 0.0);
          float pane = bar(q.x, 5.4, s) * bar(q.y, 11.0, s);
          pane *= 1.0 - 0.92 * bar(q.x, 0.24, s);
          pane *= 1.0 - 0.92 * bar(abs(q.y) - 3.7, 0.24, s);
          a += pane;
        }
        return a;
      }
      void main() {
        vec2 p = vP;
        vec2 q = vec2(p.x + uHalfW * 0.36 + p.y * 0.58, p.y * 0.98 - (p.x + uHalfW * 0.3) * 0.15) * 0.86;
        float soft = mix(0.32, 1.1, smoothstep(-10.0, 22.0, p.x)) + uRain * 1.6 + uSnow * 0.7;
        float win = window_(q, soft) + 0.8 * window_(q - vec2(28.5, -1.0), soft * 1.25) + 0.6 * window_(q + vec2(28.5, 1.0), soft);

        // Leaves outside: two layers at different depths, swaying with the wind.
        float sway = 0.35 + uBreeze * 1.1;
        vec2 w1 = vec2(sin(uTime * 0.7 + p.y * 0.12), cos(uTime * 0.53 + p.x * 0.1)) * sway;
        float l1 = fbm(q * 0.34 + w1 * 0.30 + vec2(uWind * 0.05, 0.0));
        float l2 = fbm(q * 0.80 - w1 * 0.42 + 9.0);
        float leaves = smoothstep(0.40, 0.60, l1 * 0.68 + l2 * 0.32 + 0.012 * (q.x - 2.0));
        win *= mix(leaves, 1.0, 0.16 + 0.5 * uRain);

        // Water running down the pane.
        float run = fbm(vec2(q.x * 1.5, q.y * 0.35 + uTime * 0.55)) * 0.7 + fbm(vec2(q.x * 3.4, q.y * 0.9 + uTime * 1.2)) * 0.3;
        win *= mix(1.0, 0.45 + 1.1 * smoothstep(0.35, 0.7, run), uRain);

        vec3 day = mix(vec3(1.75, 1.32, 0.86), vec3(0.62, 0.76, 0.92), uRain);
        day = mix(day, vec3(0.92, 1.08, 1.30), uSnow);
        day *= 1.0 + uBreeze * 0.12;
        vec3 c = win * mix(day * 1.35, vec3(0.30, 0.46, 0.80), uNight);

        // Night: a warm lamp hung over the board.
        vec2 lp = (p - vec2(0.0, 17.0)) / vec2(uHalfW * 0.92, 25.0);
        c += uNight * vec3(2.3, 1.45, 0.72) * pow(max(1.0 - length(lp) * 0.82, 0.0), 1.3) * 1.5;
        c += vec3(0.7, 0.85, 1.0) * uFlash * 1.1;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  sun.position.z = BOARD_Z + 1.8;
  sun.renderOrder = 5;
  scene.add(sun);

  const air = motes({ count: 120, color: 0xffe9c4, size: 0.11, opacity: 0.55, box: [42, 24, 20], center: [0, 0, -9], drift: [0.12, 0.06, 0], wander: 0.8, twinkle: 0.6 });
  air.renderOrder = 6;
  scene.add(air);

  /* ---- Thoughts, in chalk dust ------------------------------------------- */
  const D = env.mobile ? 4500 : 16000, shapes = [0, 1, 2, 3].map(() => new Float32Array(D * 3)), dustSeed = new Float32Array(D * 4);
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.82;
  // The Lorenz attractor, followed for as many steps as there are grains.
  let lx = 0.6, ly = 1, lz = 20;
  for (let i = 0; i < 600; i++) { const dt = 0.006; [lx, ly, lz] = [lx + 10 * (ly - lx) * dt, ly + (lx * (28 - lz) - ly) * dt, lz + (lx * ly - (8 / 3) * lz) * dt]; }
  const LAYERS = [5, 8, 8, 6, 3], nodeAt = (l, n) => [(l - 2) * 4.6, (n - (LAYERS[l] - 1) / 2) * 1.85, Math.sin(l * 2.1 + n * 1.7) * 1.4];
  for (let i = 0; i < D; i++) {
    // Galaxy: angle, radius, height. The shader turns it.
    const r = 0.5 + 8.4 * Math.pow(Math.random(), 0.8), arm = Math.random() < 0.72;
    shapes[0].set([(arm ? Math.floor(Math.random() * 2) * Math.PI - Math.log(r / 0.5) * 2.3 + g() * 0.55 : Math.random() * 6.2832), r, g() * 0.9 * Math.exp(-r * 0.5)], i * 3);
    // Black hole: a disk (z = 0) and the ring of light bent over and under it (z = 1).
    const halo = Math.random() < 0.30;
    shapes[1].set([Math.random() * 6.2832, halo ? 3.15 + Math.pow(Math.random(), 2.2) * 1.0 : 3.5 + 5.6 * Math.pow(Math.random(), 1.7), halo ? 1 : 0], i * 3);
    const dt = 0.0048;
    [lx, ly, lz] = [lx + 10 * (ly - lx) * dt, ly + (lx * (28 - lz) - ly) * dt, lz + (lx * ly - (8 / 3) * lz) * dt];
    shapes[2].set([lx * 0.42 + g() * 0.06, (lz - 25) * 0.36 + g() * 0.06, ly * 0.22 + g() * 0.06], i * 3);
    const l = Math.floor(Math.random() * 4), a = nodeAt(l, Math.floor(Math.random() * LAYERS[l])), b = nodeAt(l + 1, Math.floor(Math.random() * LAYERS[l + 1])), onNode = Math.random() < 0.34, k = Math.random();
    const nd = Math.random() < 0.5 ? a : b, th = Math.random() * 6.2832;
    shapes[3].set(onNode ? [nd[0] + Math.cos(th) * 0.42 + g() * 0.05, nd[1] + Math.sin(th) * 0.42 + g() * 0.05, nd[2]] : [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k].map((q) => q + g() * 0.05), i * 3);
    dustSeed.set([Math.random(), Math.random(), Math.random(), Math.pow(Math.random(), 4)], i * 4);
  }
  const grains = new THREE.BufferGeometry();
  shapes.forEach((s, i) => grains.setAttribute(i ? `aS${i}` : "position", new THREE.BufferAttribute(s, 3)));
  grains.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 4));
  const thought = new THREE.Points(grains, shader({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uStage: { value: 0 } },
    vertexShader: /* glsl */ `attribute vec3 aS1, aS2, aS3; attribute vec4 aSeed; uniform float uStage, uTime, uPx, uBreeze; varying vec3 vC;
      vec3 galaxy(vec3 s) {
        float a = s.x + uTime * 0.16; vec3 p = vec3(cos(a) * s.y, s.z, sin(a) * s.y);
        return vec3(p.x, p.y * 0.86 - p.z * 0.50, p.y * 0.50 + p.z * 0.86);
      }
      vec3 hole(vec3 s) {
        float a = s.x + uTime * 5.0 / pow(s.y, 1.5); vec2 c = vec2(cos(a), sin(a)) * s.y;
        return s.z > 0.5 ? vec3(c.x, c.y, 0.0) : vec3(c.x, -c.y * 0.17 + c.x * 0.10, c.y * 0.98);
      }
      vec3 form(int i) { return i == 0 ? galaxy(position) : i == 1 ? hole(aS1) : i == 2 ? aS2 : aS3; }
      void main() {
        int now = int(uStage) % 4, next = (now + 1) % 4;
        float x = smoothstep(0.0, 1.0, clamp((fract(uStage) - 0.62 - 0.20 * aSeed.x) / 0.18, 0.0, 1.0)), loose = 4.0 * x * (1.0 - x);
        vec3 p = mix(form(now), form(next), x);
        // Between shapes the dust drifts apart and swirls.
        vec3 n = vec3(vnoise(vec2(aSeed.y * 40.0, uTime * 0.3)), vnoise(vec2(aSeed.z * 40.0, uTime * 0.27 + 9.0)), vnoise(vec2(aSeed.x * 40.0, uTime * 0.31 + 5.0))) - 0.5;
        p += n * (0.10 + 5.0 * loose + 0.5 * uBreeze);
        float turn = 0.42 * sin(uTime * 0.13) * (now == 1 && x < 0.5 || next == 1 && x > 0.5 ? 0.35 : 1.0), c = cos(turn), s = sin(turn);
        p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(uPx * (0.040 + 0.085 * aSeed.w) / -v.z, 1.3, 9.0);
        vec3 chalk = aSeed.y < 0.70 ? vec3(0.92, 0.95, 0.90) : aSeed.y < 0.85 ? vec3(1.0, 0.82, 0.48) : aSeed.y < 0.95 ? vec3(0.56, 0.84, 0.92) : vec3(1.0, 0.56, 0.42);
        vC = chalk * (0.22 + 0.70 * aSeed.w) * (1.0 - 0.45 * loose);
      }`,
    fragmentShader: "varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * smoothstep(1.0, 0.15, r), 1.0); }",
  }));
  thought.position.set(0, -3.1, BOARD_Z + 5);
  thought.frustumCulled = false;
  thought.renderOrder = 6;
  scene.add(thought);

  /* ---- Layout: the board follows the shape of the window ----------------- */
  let laidOut = 0, halfW = 24;
  function resize() {
    const portrait = env.aspect < 1.15;
    const boardW = portrait ? 46 : Math.min(VIS_H * env.aspect - 2 * (FRAME + 0.12), 78);
    if (Math.abs(boardW - laidOut) < 0.6) return;
    laidOut = boardW;
    halfW = boardW / 2;
    const aspect = boardW / BOARD_H, vw = window.innerWidth, vh = window.innerHeight;
    // Centre the side notes in whatever margin is left beside the 1204px card layout.
    const perPx = (VIS_H / vh) * (1600 / BOARD_H);
    const margin = ((vw - 1204) / 2) * perPx - (VIS_H * env.aspect - boardW) * 0.5 * (1600 / BOARD_H);
    const inset = portrait ? 0 : Math.max(0, Math.min(420, (margin - 226) / 2));

    slate.map?.dispose();
    slate.map = slateTexture(aspect, inset);
    slate.needsUpdate = true;
    board.scale.set(boardW, BOARD_H, 1);
    frame.geometry.dispose();
    frame.geometry = mitredFrame(boardW, BOARD_H);

    ledge.geometry.dispose();
    ledge.geometry = roundedBox(boardW + 0.4, 1.7, 0.36, 0.07);
    ledge.geometry.rotateX(Math.PI / 2);
    ledge.position.set(0, 0.14, 0.95);
    const uvs = ledge.geometry.attributes.uv;
    for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) / 7, uvs.getY(i) / 2);
    dust.scale.set(boardW * 0.9, 1.4, 1);
    left.position.x = -halfW + 6.4;
    right.position.x = halfW - 7.4;
    sun.material.uniforms.uHalfW.value = halfW;
    kit.renderer.shadowMap.needsUpdate = true;
  }
  await kit.nextFrame();
  resize();

  const look = { bloom: 0.14, threshold: 0.75, exposure: 1.0, contrast: 1.06, saturation: 1.04, vignette: 0.42, grain: 0.010 };
  const warm = new THREE.Color(0xfff1dc), cool = new THREE.Color(0xc4dcf0), lamp = new THREE.Color(0xffc98a);

  return {
    scene, look, fov: FOV, resize,
    update(e, cam) {
      const day = 1 - e.night;
      ambient.intensity = 0.62 + 0.62 * day * (1 - e.rain * 0.25);
      key.intensity = (0.4 + 1.1 * day) * (1 - e.rain * 0.45 - e.snow * 0.15) + e.flash * 1.2;
      cursor.color.copy(warm).lerp(cool, Math.max(e.rain, e.snow) * 0.8).lerp(lamp, e.night);
      cursor.intensity = 15 + 8 * e.night;
      const k = 1 - Math.exp(-5 * e.dt);
      cursor.position.x += (e.mx * halfW * 0.72 - cursor.position.x) * k;
      cursor.position.y += (-e.my * 10 + 1 - cursor.position.y) * k;

      const portrait = e.aspect < 0.9;
      thought.material.uniforms.uStage.value = (e.t / 24) % 4;
      thought.scale.setScalar(portrait ? 0.62 : 1.12);
      cam.position.set(e.mx * (portrait ? 3.2 : 1.5), -e.my * 0.85, portrait ? 13.5 : CAM_Z);
      cam.lookAt(e.mx * 0.25, -e.my * 0.12, BOARD_Z);
    },
  };
}
