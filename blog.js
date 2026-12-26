/**
 * Zhe Dong (dongZheX.github.io) — Minimalist Anthropic-Style Blog List & Reader
 *
 * - Clean vertical editorial cover list on the desk (.card-blog)
 * - Bespoke Anthropic-style matte warm editorial cover illustrations (terracotta, oat, sage, ochre, slate)
 * - Opens interactive HTML exhibits (`type: "html"`) or Markdown + KaTeX essays seamlessly
 * - Syncs Daylight / Night Lamp and ZH / EN with the desk
 */

(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const bridge = () =>
    window.DESK_BRIDGE || {
      getLang: () => (document.documentElement.lang === "zh-CN" ? "zh" : "en"),
      getLight: () => document.documentElement.getAttribute("data-light") || "day",
      toggleLight: () => {},
      showToast: () => {},
      playClick: () => {},
      playPaperRustle: () => {},
      copyText: async (text) => navigator.clipboard?.writeText(text),
    };

  const UI = {
    desk: { zh: "返回书桌", en: "Desk" },
    fullTab: { zh: "独立全屏", en: "Full Tab" },
    copyLink: { zh: "复制链接", en: "Copy Link" },
    copiedLink: { zh: "已复制文章链接", en: "Link copied" },
    tocTitle: { zh: "本页目录", en: "ON THIS PAGE" },
    copyCode: { zh: "复制", en: "Copy" },
    copiedCode: { zh: "已复制", en: "Copied" },
    minRead: { zh: "分钟", en: "min" },
    prevPost: { zh: "上一篇", en: "PREVIOUS" },
    nextPost: { zh: "下一篇", en: "NEXT" },
    empty: { zh: "待上架", en: "Reserved" },
    shelfPrefix: { zh: "书架", en: "SHELF" },
    shelfUp: { zh: "上滑书架", en: "Scroll shelf up" },
    shelfDown: { zh: "下滑书架", en: "Scroll shelf down" },
    loadError: {
      zh: "无法加载文章正文，请通过 HTTP 服务访问。",
      en: "Could not load essay markdown.",
    },
    switchPostLang: { zh: "EN", en: "中文" },
  };

  const blogState = {
    openMode: null,
    activeSlug: null,
    activePostLang: null,
    cache: new Map(),
    lastFocus: null,
    headings: [],
  };

  function getPosts() {
    const raw = Array.isArray(window.BLOG_POSTS) ? window.BLOG_POSTS : [];
    return raw
      .filter((p) => !p.draft)
      .slice()
      .sort((a, b) => {
        if (!!b.featured !== !!a.featured) return b.featured ? 1 : -1;
        return String(b.date || "").localeCompare(String(a.date || ""));
      });
  }

  function lang() {
    return bridge().getLang();
  }

  function resolvePostFile(post, langCode) {
    if (!post || !post.file) return "";
    if (typeof post.file === "string") return post.file;
    const l = langCode || lang();
    return post.file[l] || post.file.zh || post.file.en || "";
  }

  function loc(v, overrideLang) {
    if (!v) return "";
    if (typeof v === "string") return v;
    const l = overrideLang || lang();
    return v[l] ?? v.zh ?? v.en ?? "";
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ========================================================================
     Anthropic Editorial Blog Cover Art (Warm Matte Color Field + Bold Charcoal Ink)
     Palettes inspired by anthropic.com/engineering & anthropic.com/research:
       - terracotta (#D97757)
       - oat        (#DDD4C4)
       - sage       (#8AA28E)
       - ochre      (#D8AF6E)
       - slate      (#768D9E)
     ======================================================================== */
  const COVER_TONES = {
    terracotta: { bg: "#D97757", ink: "#191816", cream: "#FAF5EB", accent: "#F2C6B0" },
    oat:        { bg: "#DFD7C8", ink: "#191816", cream: "#FAF7F0", accent: "#D97757" },
    sage:       { bg: "#8CA390", ink: "#181A18", cream: "#F6F3EC", accent: "#C6D5C8" },
    ochre:      { bg: "#D9B06C", ink: "#1A1714", cream: "#FBF7EE", accent: "#F0D8AC" },
    slate:      { bg: "#768D9E", ink: "#16191D", cream: "#F5F3EE", accent: "#BDCBD6" },
  };

  function buildAnthropicCoverHtml(post) {
    if (post.cover) {
      return `<img src="${escHtml(post.cover)}" alt="${escHtml(loc(post.title))}" loading="lazy" />`;
    }

    const tone = COVER_TONES[post.tone] || COVER_TONES.terracotta;
    const art = post.art || "agent-loop";
    const { bg, ink, cream, accent } = tone;

    let artwork = "";

    if (art === "agent-loop") {
      // Iconic Anthropic-style modernist editorial illustration:
      // A continuous agent loop orbiting a central reasoning star, with tool & context blocks
      artwork = `
        <!-- Subtle warm architectural frame halo -->
        <circle cx="240" cy="150" r="96" fill="none" stroke="${cream}" stroke-opacity="0.32" stroke-width="1.5" stroke-dasharray="4 6"/>
        <!-- Main bold charcoal orbital loop -->
        <ellipse cx="240" cy="150" rx="118" ry="66" fill="none" stroke="${ink}" stroke-width="2.8"/>
        <!-- Directional flow ticks on orbit -->
        <path d="M 232 80 L 246 84 L 234 91" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M 248 220 L 234 216 L 246 209" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Left node: Context Stack (warm cream block with bold charcoal bars) -->
        <g transform="translate(96, 122)">
          <rect x="0" y="0" width="52" height="56" rx="8" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
          <line x1="11" y1="16" x2="41" y2="16" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
          <line x1="11" y1="28" x2="35" y2="28" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
          <line x1="11" y1="40" x2="27" y2="40" stroke="${bg}" stroke-width="3.5" stroke-linecap="round"/>
        </g>

        <!-- Right node: Tool / Harness Terminal (solid charcoal block with cream prompt) -->
        <g transform="translate(332, 122)">
          <rect x="0" y="0" width="52" height="56" rx="8" fill="${ink}" stroke="${ink}" stroke-width="2.6"/>
          <path d="M 14 20 L 24 28 L 14 36" fill="none" stroke="${cream}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="27" y1="36" x2="39" y2="36" stroke="${bg}" stroke-width="3" stroke-linecap="round"/>
        </g>

        <!-- Centerpiece: Anthropic-inspired geometric reasoning spark / compass -->
        <g transform="translate(240, 150)">
          <circle cx="0" cy="0" r="36" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
          <!-- 8-ray minimalist starburst in charcoal -->
          <path d="M 0 -22 L 4 -4 L 22 0 L 4 4 L 0 22 L -4 4 L -22 0 L -4 -4 Z" fill="${ink}"/>
          <circle cx="0" cy="0" r="4.5" fill="${bg}"/>
        </g>

        <!-- Small balanced editorial accent dots & registration crosses -->
        <circle cx="176" cy="96" r="6" fill="${ink}"/>
        <circle cx="304" cy="204" r="6" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="176" cy="204" r="4.5" fill="${accent}" stroke="${ink}" stroke-width="2"/>
        <circle cx="304" cy="96" r="4.5" fill="${cream}" stroke="${ink}" stroke-width="2"/>

        <!-- Minimal editorial corner registration marks -->
        <g stroke="${ink}" stroke-opacity="0.4" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "system-one") {
      // Anthropic-style minimalist editorial illustration for System One Calibrated Decisions:
      // Parallel candidate tracks converging cleanly onto a calibrated probability bar & spark
      artwork = `
        <!-- Subtle architectural coordinate grid halo -->
        <line x1="74" y1="226" x2="406" y2="226" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>

        <!-- Candidate probability distribution bars (calibrated System One decision) -->
        <rect x="96" y="168" width="44" height="58" rx="6" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="160" y="138" width="44" height="88" rx="6" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="224" y="72" width="44" height="154" rx="6" fill="${accent}" stroke="${ink}" stroke-width="2.8"/>
        <rect x="288" y="156" width="44" height="70" rx="6" fill="${ink}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="352" y="190" width="32" height="36" rx="5" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>

        <!-- Smooth calibration curve arching cleanly across the peaks -->
        <path d="M 88 184 C 142 174, 188 118, 246 62 C 284 96, 326 164, 394 186" fill="none" stroke="${ink}" stroke-width="2.6" stroke-dasharray="6 5" stroke-linecap="round"/>

        <!-- Focal calibrated decision star atop the winning candidate -->
        <g transform="translate(246, 50)">
          <circle cx="0" cy="0" r="18" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
          <path d="M 0 -10 L 2.2 -2.2 L 10 0 L 2.2 2.2 L 0 10 L -2.2 2.2 L -10 0 L -2.2 -2.2 Z" fill="${ink}"/>
        </g>

        <!-- Minimal editorial registration marks -->
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "coder-strata") {
      // Anthropic-style modernist archaeological strata illustration for Coder Archaeology:
      // Single-file tiles -> linked repo graph -> agent loop -> converging context distillation spark
      artwork = `
        <!-- Archival strata baseline & vertical archaeological elevation axis -->
        <line x1="76" y1="234" x2="404" y2="234" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="94" y1="74" x2="94" y2="234" stroke="${cream}" stroke-opacity="0.45" stroke-width="1.6" stroke-dasharray="4 5"/>

        <!-- Stratum 1 (Bottom): Single-file isolated blocks -->
        <rect x="116" y="196" width="56" height="28" rx="5" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <rect x="184" y="196" width="56" height="28" rx="5" fill="${ink}" stroke="${ink}" stroke-width="2.5"/>
        <rect x="252" y="196" width="56" height="28" rx="5" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <rect x="320" y="196" width="56" height="28" rx="5" fill="${accent}" stroke="${ink}" stroke-width="2.5"/>

        <!-- Stratum 2 (Mid): Connected Repo Dependency Graph -->
        <line x1="158" y1="154" x2="226" y2="146" stroke="${ink}" stroke-width="2.4"/>
        <line x1="226" y1="146" x2="294" y2="156" stroke="${ink}" stroke-width="2.4"/>
        <line x1="294" y1="156" x2="352" y2="142" stroke="${ink}" stroke-width="2.4"/>
        <path d="M 158 154 C 195 174, 256 176, 294 156" fill="none" stroke="${cream}" stroke-width="2.2" stroke-dasharray="4 4"/>
        <circle cx="158" cy="154" r="11" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="226" cy="146" r="13" fill="${ink}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="294" cy="156" r="11" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="352" cy="142" r="10" fill="${accent}" stroke="${ink}" stroke-width="2.5"/>

        <!-- Stratum 3 (Summit): Converging Context Distillation Streams into Compact Core -->
        <path d="M 134 92 C 176 92, 198 106, 230 92" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M 358 92 C 316 92, 294 106, 262 92" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M 148 64 C 188 76, 212 80, 232 84" fill="none" stroke="${cream}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M 344 64 C 304 76, 280 80, 260 84" fill="none" stroke="${cream}" stroke-width="2.2" stroke-linecap="round"/>

        <!-- Central distilled agent-weight medallion -->
        <g transform="translate(246, 86)">
          <circle cx="0" cy="0" r="24" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
          <path d="M 0 -13 L 3 -3 L 13 0 L 3 3 L 0 13 L -3 3 L -13 0 L -3 -3 Z" fill="${ink}"/>
          <circle cx="0" cy="0" r="3" fill="${bg}"/>
        </g>

        <!-- Minimal editorial registration marks -->
        <g stroke="${ink}" stroke-opacity="0.4" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "visual-think") {
      // Anthropic-style modernist editorial illustration for DeepEyes-v2 (Thinking with Images):
      // Geometric visual lens / eye framing nested zoom-in crop boxes & reasoning spark
      artwork = `
        <!-- Outer architectural crop viewport -->
        <rect x="82" y="54" width="316" height="192" rx="10" fill="none" stroke="${ink}" stroke-width="2.4" stroke-dasharray="7 5"/>
        <!-- Corner viewfinder brackets -->
        <g stroke="${ink}" stroke-width="3.2" stroke-linecap="round" fill="none">
          <path d="M 102 92 L 102 72 L 122 72"/>
          <path d="M 378 92 L 378 72 L 358 72"/>
          <path d="M 102 208 L 102 228 L 122 228"/>
          <path d="M 378 208 L 378 228 L 358 228"/>
        </g>

        <!-- Minimalist geometric eye silhouette in warm cream -->
        <path d="M 122 150 C 164 92, 316 92, 358 150 C 316 208, 164 208, 122 150 Z" fill="${cream}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>

        <!-- Inner zoomed crop frame intersecting the iris -->
        <rect x="196" y="106" width="88" height="88" rx="6" fill="none" stroke="${bg}" stroke-width="3"/>
        <circle cx="240" cy="150" r="34" fill="${ink}"/>
        <circle cx="240" cy="150" r="15" fill="${cream}"/>
        <!-- Precision visual spark inside pupil -->
        <path d="M 240 139 L 242.5 147.5 L 251 150 L 242.5 152.5 L 240 161 L 237.5 152.5 L 229 150 L 237.5 147.5 Z" fill="${ink}"/>

        <!-- Zoom-in magnifier / search connector nodes -->
        <circle cx="152" cy="150" r="6" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
        <circle cx="328" cy="150" r="6" fill="${ink}"/>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "dynamics-curve") {
      // Anthropic-style editorial illustration for Learning Dynamics (NTK & Squeezing Effect):
      // Smooth pre-update distribution shifting into a sharp squeezed argmax peak with gradient arrows
      artwork = `
        <!-- Baseline coordinate axes -->
        <line x1="72" y1="226" x2="408" y2="226" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="88" y1="58" x2="88" y2="234" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>

        <!-- Pre-update smooth cream bell distribution -->
        <path d="M 96 224 C 138 220, 168 164, 212 150 C 256 136, 294 188, 396 224" fill="${cream}" fill-opacity="0.34" stroke="${cream}" stroke-width="2.6" stroke-dasharray="6 5" stroke-linecap="round"/>

        <!-- Post-update squeezed sharp argmax peak (y*) -->
        <path d="M 96 224 C 154 222, 198 206, 232 132 C 244 104, 254 66, 264 66 C 274 66, 284 108, 296 144 C 322 206, 356 222, 400 224" fill="${cream}" fill-opacity="0.88" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>

        <!-- Upward pull on y* peak -->
        <line x1="264" y1="66" x2="264" y2="226" stroke="${ink}" stroke-width="1.8" stroke-dasharray="3 4"/>
        <circle cx="264" cy="66" r="10" fill="${ink}"/>
        <circle cx="264" cy="66" r="4" fill="${cream}"/>

        <!-- Downward push on rejected y- token -->
        <circle cx="176" cy="182" r="8" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <path d="M 176 196 L 176 214 M 170 208 L 176 215 L 182 208" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Tangent flow vector arc from y- squeezing into y* -->
        <path d="M 192 162 C 212 128, 228 100, 246 82" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M 238 82 L 247 81 L 245 90" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>

        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "graph-attn") {
      // Anthropic-style modernist editorial illustration for Transformer & GNN:
      // Fully-connected self-attention lattice intersecting a structured graph motif
      artwork = `
        <!-- Subtle attention outer circle halo -->
        <circle cx="240" cy="150" r="98" fill="none" stroke="${cream}" stroke-opacity="0.34" stroke-width="1.6" stroke-dasharray="5 6"/>
        <!-- All-pairs attention chords (dashed cream) + GNN sparse structural edges (solid charcoal) -->
        <g stroke="${cream}" stroke-width="1.8" stroke-opacity="0.72" stroke-dasharray="4 5">
          <line x1="154" y1="96" x2="326" y2="204"/>
          <line x1="326" y1="96" x2="154" y2="204"/>
          <line x1="154" y1="96" x2="326" y2="96"/>
          <line x1="154" y1="204" x2="326" y2="204"/>
        </g>
        <g stroke="${ink}" stroke-width="2.8" stroke-linecap="round">
          <line x1="154" y1="96" x2="240" y2="150"/>
          <line x1="326" y1="96" x2="240" y2="150"/>
          <line x1="154" y1="204" x2="240" y2="150"/>
          <line x1="326" y1="204" x2="240" y2="150"/>
          <line x1="154" y1="96" x2="154" y2="204"/>
          <line x1="326" y1="96" x2="326" y2="204"/>
        </g>

        <!-- Perimeter graph nodes -->
        <circle cx="154" cy="96" r="14" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <circle cx="326" cy="96" r="14" fill="${ink}" stroke="${ink}" stroke-width="2.6"/>
        <circle cx="154" cy="204" r="14" fill="${ink}" stroke="${ink}" stroke-width="2.6"/>
        <circle cx="326" cy="204" r="14" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>

        <!-- Central focal attention-aggregation medallion -->
        <g transform="translate(240, 150)">
          <rect x="-26" y="-26" width="52" height="52" rx="10" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
          <path d="M 0 -15 L 3.4 -3.4 L 15 0 L 3.4 3.4 L 0 15 L -3.4 3.4 L -15 0 L -3.4 -3.4 Z" fill="${ink}"/>
        </g>

        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "mol-fingerprint") {
      // Anthropic-style editorial illustration for Neural Molecular Fingerprints:
      // Hexagonal molecular graph encoding into a crisp binary bit-vector strip
      artwork = `
        <!-- Left: Hexagonal benzene-like molecular graph -->
        <polygon points="154,96 202,124 202,178 154,206 106,178 106,124" fill="${cream}" fill-opacity="0.35" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
        <polygon points="154,114 186,133 186,169 154,188 122,169 122,133" fill="none" stroke="${ink}" stroke-width="1.6" stroke-dasharray="4 4"/>
        <circle cx="154" cy="96" r="9" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="202" cy="124" r="9" fill="${ink}"/>
        <circle cx="202" cy="178" r="9" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="154" cy="206" r="9" fill="${ink}"/>
        <circle cx="106" cy="178" r="9" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="106" cy="124" r="9" fill="${accent}" stroke="${ink}" stroke-width="2.5"/>

        <!-- Mapping arrow from molecule to bit-vector -->
        <line x1="224" y1="150" x2="262" y2="150" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M 254 142 L 264 150 L 254 158" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Right: Compact Neural Fingerprint bit-vector card -->
        <rect x="278" y="98" width="114" height="104" rx="8" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="294" y="116" width="18" height="26" rx="3" fill="${ink}"/>
        <rect x="318" y="116" width="18" height="26" rx="3" fill="${bg}" stroke="${ink}" stroke-width="2"/>
        <rect x="342" y="116" width="18" height="26" rx="3" fill="${ink}"/>
        <rect x="366" y="116" width="12" height="26" rx="3" fill="${accent}" stroke="${ink}" stroke-width="2"/>
        <rect x="294" y="154" width="18" height="26" rx="3" fill="${accent}" stroke="${ink}" stroke-width="2"/>
        <rect x="318" y="154" width="18" height="26" rx="3" fill="${ink}"/>
        <rect x="342" y="154" width="18" height="26" rx="3" fill="${bg}" stroke="${ink}" stroke-width="2"/>
        <rect x="366" y="154" width="12" height="26" rx="3" fill="${ink}"/>

        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "gnn-message") {
      // Anthropic-style editorial illustration for GNN Papers Summary:
      // Concentric k-hop message-passing rings aggregating into a central node
      artwork = `
        <!-- 2-hop and 1-hop neighborhood rings -->
        <circle cx="240" cy="150" r="96" fill="none" stroke="${cream}" stroke-width="2" stroke-dasharray="6 6"/>
        <circle cx="240" cy="150" r="56" fill="none" stroke="${ink}" stroke-width="2.4"/>

        <!-- Inward message-passing spokes -->
        <g stroke="${ink}" stroke-width="2.4" stroke-linecap="round">
          <line x1="240" y1="54" x2="240" y2="124"/>
          <line x1="240" y1="246" x2="240" y2="176"/>
          <line x1="144" y1="150" x2="214" y2="150"/>
          <line x1="336" y1="150" x2="266" y2="150"/>
          <line x1="172" y1="82" x2="220" y2="130"/>
          <line x1="308" y1="218" x2="260" y2="170"/>
        </g>

        <!-- Outer 2-hop & inner 1-hop nodes -->
        <circle cx="240" cy="54" r="10" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="240" cy="246" r="10" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="144" cy="150" r="10" fill="${ink}"/>
        <circle cx="336" cy="150" r="10" fill="${ink}"/>
        <circle cx="172" cy="82" r="9" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="308" cy="218" r="9" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="308" cy="82" r="7" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <circle cx="172" cy="218" r="7" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>

        <!-- Central aggregated target node -->
        <circle cx="240" cy="150" r="24" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
        <circle cx="240" cy="150" r="9" fill="${ink}"/>

        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "matrix-bp") {
      // Anthropic-style editorial illustration for iSQRT-COV Matrix Backprop:
      // Symmetric covariance matrix grid with forward sqrt & reverse gradient flow arcs
      artwork = `
        <!-- Forward top arc (Newton-Schulz) & Reverse bottom arc (Matrix Backprop) -->
        <path d="M 122 104 C 176 54, 304 54, 358 104" fill="none" stroke="${cream}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M 349 102 L 360 105 L 356 94" fill="none" stroke="${cream}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M 358 196 C 304 246, 176 246, 122 196" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M 131 198 L 120 195 L 124 206" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Left matrix bracket & 3x3 covariance tiles -->
        <path d="M 152 94 L 136 94 L 136 206 L 152 206" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M 328 94 L 344 94 L 344 206 L 328 206" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Symmetric matrix cells (highlighted diagonal) -->
        <rect x="164" y="106" width="44" height="24" rx="4" fill="${ink}"/>
        <rect x="218" y="106" width="44" height="24" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <rect x="272" y="106" width="44" height="24" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>

        <rect x="164" y="138" width="44" height="24" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <rect x="218" y="138" width="44" height="24" rx="4" fill="${ink}"/>
        <rect x="272" y="138" width="44" height="24" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>

        <rect x="164" y="170" width="44" height="24" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
        <rect x="218" y="170" width="44" height="24" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <rect x="272" y="170" width="44" height="24" rx="4" fill="${ink}"/>

        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "cot-cliff") {
      // Anthropic-style modernist editorial illustration for CoT Compression Cliff & Compute Budget:
      // Serial reasoning towers compressing left-to-right across a sharp phase-transition cliff
      artwork = `
        <!-- Subtle coordinate baseline & cliff threshold dashed line -->
        <line x1="72" y1="226" x2="408" y2="226" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="202" y1="62" x2="202" y2="226" stroke="${cream}" stroke-width="2" stroke-dasharray="5 5"/>

        <!-- Left of cliff (below T_min): collapsed short bars -->
        <rect x="92" y="198" width="28" height="28" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <rect x="132" y="192" width="28" height="34" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <rect x="172" y="176" width="24" height="50" rx="4" fill="${ink}"/>

        <!-- Right of cliff (above T_min): intact high-accuracy plateau + stacked forward-pass layers -->
        <rect x="212" y="88" width="38" height="138" rx="5" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <line x1="221" y1="114" x2="241" y2="114" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="221" y1="138" x2="241" y2="138" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="221" y1="162" x2="241" y2="162" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="221" y1="186" x2="241" y2="186" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>

        <rect x="262" y="88" width="38" height="138" rx="5" fill="${ink}"/>
        <rect x="312" y="96" width="38" height="130" rx="5" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="362" y="112" width="28" height="114" rx="5" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>

        <!-- Smooth phase-transition & overthinking envelope curve -->
        <path d="M 88 202 C 154 198, 178 192, 196 132 C 206 94, 218 76, 256 74 C 304 72, 344 80, 396 106" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>

        <!-- Focal critical point T_min medallion -->
        <g transform="translate(231, 74)">
          <circle cx="0" cy="0" r="15" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
          <path d="M 0 -8 L 2 -2 L 8 0 L 2 2 L 0 8 L -2 2 L -8 0 L -2 -2 Z" fill="${ink}"/>
        </g>

        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "context-distill") {
      // Anthropic-style modernist editorial illustration for Context Distillation & Skills:
      // Stacked modular skill cards on left funneling through a stripping gate into a concentrated weight core
      artwork = `
        <!-- Left stacked modular Skill cards (cream, ink, accent) -->
        <g transform="translate(82, 86)">
          <rect x="0" y="0" width="76" height="32" rx="6" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
          <line x1="12" y1="16" x2="52" y2="16" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="62" cy="16" r="3.5" fill="${bg}"/>

          <rect x="10" y="48" width="76" height="32" rx="6" fill="${ink}"/>
          <line x1="22" y1="64" x2="62" y2="64" stroke="${cream}" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="72" cy="64" r="3.5" fill="${accent}"/>

          <rect x="0" y="96" width="76" height="32" rx="6" fill="${accent}" stroke="${ink}" stroke-width="2.5"/>
          <line x1="12" y1="112" x2="54" y2="112" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
        </g>

        <!-- Converging trajectory streamlines passing through the trace-stripping gate -->
        <path d="M 162 102 C 208 102, 224 134, 294 146" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M 172 150 L 294 150" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M 162 198 C 208 198, 224 166, 294 154" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>

        <!-- Center vertical stripping gate + shed trace ticks falling below -->
        <line x1="236" y1="66" x2="236" y2="232" stroke="${cream}" stroke-width="2.4" stroke-dasharray="6 5"/>
        <rect x="224" y="206" width="24" height="10" rx="3" fill="${cream}" fill-opacity="0.72" stroke="${ink}" stroke-width="1.8"/>
        <rect x="218" y="222" width="18" height="8" rx="3" fill="${accent}" stroke="${ink}" stroke-width="1.6"/>

        <!-- Right concentrated internalized weight core (outer pass@N halo + crisp pass@1 spark) -->
        <g transform="translate(344, 150)">
          <circle cx="0" cy="0" r="56" fill="none" stroke="${cream}" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="4 5"/>
          <circle cx="0" cy="0" r="38" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
          <path d="M 0 -22 L 4.5 -4.5 L 22 0 L 4.5 4.5 L 0 22 L -4.5 4.5 L -22 0 L -4.5 -4.5 Z" fill="${ink}"/>
          <circle cx="0" cy="0" r="4.5" fill="${bg}"/>
        </g>

        <!-- Registration corner marks -->
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "skydive-stream") {
      // Modernist editorial illustration for OpenAI Skydive vs AGY:
      // Left: continuous live video/audio waves flowing into a desktop frame + overlay reticle; Right: structured symbolic tracks
      artwork = `
        <!-- Live video + audio stream ribbons flowing from left -->
        <path d="M 60 116 C 110 86, 152 146, 206 122" fill="none" stroke="${cream}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M 60 156 C 112 184, 154 134, 206 154" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M 60 194 C 110 176, 156 210, 206 184" fill="none" stroke="${cream}" stroke-opacity="0.72" stroke-width="2" stroke-dasharray="5 5"/>

        <!-- Center desktop frame + overlay cursor reticle -->
        <rect x="208" y="88" width="144" height="122" rx="10" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
        <line x1="208" y1="112" x2="352" y2="112" stroke="${ink}" stroke-width="2"/>
        <circle cx="224" cy="100" r="3.5" fill="${ink}"/>
        <circle cx="236" cy="100" r="3.5" fill="${ink}" fill-opacity="0.45"/>
        <rect x="226" y="128" width="54" height="32" rx="4" fill="none" stroke="${ink}" stroke-width="2"/>
        <circle cx="308" cy="158" r="22" fill="none" stroke="${ink}" stroke-width="2.2" stroke-dasharray="4 4"/>
        <polygon points="304,148 326,162 313,165 309,176" fill="${ink}"/>

        <!-- Right: 3 parallel execution rails -->
        <g stroke="${cream}" stroke-width="2.6" stroke-linecap="round">
          <line x1="366" y1="114" x2="416" y2="114"/>
          <line x1="366" y1="150" x2="424" y2="150" stroke="${ink}"/>
          <line x1="366" y1="186" x2="416" y2="186"/>
        </g>
        <circle cx="420" cy="114" r="5" fill="${cream}" stroke="${ink}" stroke-width="2"/>
        <circle cx="426" cy="150" r="5.5" fill="${ink}"/>
        <circle cx="420" cy="186" r="5" fill="${cream}" stroke="${ink}" stroke-width="2"/>
      `;
    } else if (art === "rsi-spiral") {
      // Modernist editorial illustration for Recursive Self-Improvement (RSI):
      // A closed loop bounded by a dashed ceiling vs. a nested self-modifying spiral breaking upward
      artwork = `
        <!-- Dashed ceiling line -->
        <line x1="72" y1="126" x2="408" y2="126" stroke="${cream}" stroke-width="2.2" stroke-dasharray="7 6"/>

        <!-- Left: bounded flat loop below ceiling -->
        <ellipse cx="144" cy="186" rx="54" ry="34" fill="none" stroke="${ink}" stroke-width="2.6"/>
        <ellipse cx="144" cy="186" rx="34" ry="20" fill="none" stroke="${cream}" stroke-width="2" stroke-dasharray="4 4"/>
        <circle cx="198" cy="186" r="6" fill="${ink}"/>

        <!-- Divider -->
        <line x1="234" y1="68" x2="234" y2="232" stroke="${ink}" stroke-opacity="0.3" stroke-width="1.6"/>

        <!-- Right: ascending recursive spiral piercing ceiling with growing meta-nodes -->
        <path d="M 284 222 C 362 222, 374 176, 316 172 C 266 168, 272 130, 336 124 C 384 118, 378 76, 334 68"
              fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        <rect x="276" y="214" width="16" height="16" rx="3" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <rect x="306" y="160" width="22" height="22" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <rect x="320" y="54" width="28" height="28" rx="5" fill="${accent}" stroke="${ink}" stroke-width="2.6"/>
        <path d="M 334 60 L 336.5 65.5 L 342 68 L 336.5 70.5 L 334 76 L 331.5 70.5 L 326 68 L 331.5 65.5 Z" fill="${cream}"/>

        <!-- Registration corner marks -->
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "dna-fingerprint") {
      // Modernist editorial illustration for LLM-DNA Behavioral Fingerprinting:
      // Double-helix behavioral strands + biometric attractor barcode bars
      artwork = `
        <!-- Concentric fingerprint arcs on left -->
        <g fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round">
          <path d="M 96 196 A 56 56 0 1 1 208 196"/>
          <path d="M 110 196 A 42 42 0 1 1 194 196" stroke="${cream}"/>
          <path d="M 124 196 A 28 28 0 1 1 180 196"/>
          <path d="M 138 196 A 14 14 0 1 1 166 196" stroke="${cream}"/>
        </g>
        <circle cx="152" cy="196" r="5" fill="${ink}"/>

        <!-- Cross-vendor bridge wave to right barcode -->
        <path d="M 208 150 C 254 96, 276 204, 322 150" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        <path d="M 208 150 C 254 204, 276 96, 322 150" fill="none" stroke="${cream}" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="234" y1="130" x2="234" y2="170" stroke="${ink}" stroke-width="2"/>
        <line x1="265" y1="126" x2="265" y2="174" stroke="${ink}" stroke-width="2"/>
        <line x1="296" y1="130" x2="296" y2="170" stroke="${ink}" stroke-width="2"/>

        <!-- Biometric attractor barcode on right -->
        <rect x="336" y="88" width="12" height="124" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <rect x="358" y="128" width="12" height="84" rx="4" fill="${ink}"/>
        <rect x="380" y="72" width="14" height="140" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
        <rect x="404" y="148" width="12" height="64" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>

        <!-- Registration corner marks -->
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "mind-lattice") {
      // Anthropic-style modernist editorial illustration for Brain, Language & LLMs:
      // Left: parallel cortical reference-frame columns voting -> narrow 1D language prism -> Right: token stream
      artwork = `
        <!-- Left hemisphere: 3 parallel non-verbal cortical reference columns -->
        <rect x="86" y="88" width="44" height="124" rx="8" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="144" y="70" width="44" height="142" rx="8" fill="${accent}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="202" y="100" width="44" height="112" rx="8" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <!-- Internal reference-frame grid ticks inside columns -->
        <g stroke="${ink}" stroke-width="2" stroke-linecap="round">
          <line x1="98" y1="120" x2="118" y2="120"/>
          <line x1="98" y1="150" x2="118" y2="150"/>
          <line x1="98" y1="180" x2="118" y2="180"/>
          <line x1="156" y1="104" x2="176" y2="104"/>
          <line x1="156" y1="138" x2="176" y2="138"/>
          <line x1="156" y1="172" x2="176" y2="172"/>
          <line x1="214" y1="130" x2="234" y2="130"/>
          <line x1="214" y1="162" x2="234" y2="162"/>
        </g>
        <!-- Cross-column voting horizontal arc -->
        <path d="M 108 150 Q 166 116 224 150" fill="none" stroke="${ink}" stroke-width="2.4" stroke-dasharray="5 4"/>
        <!-- Convergence prism into 1D token stream on the right -->
        <path d="M 246 122 L 296 150 L 246 178" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
        <line x1="296" y1="150" x2="394" y2="150" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        <!-- 1D Language Token Pills -->
        <rect x="308" y="138" width="24" height="24" rx="5" fill="${ink}"/>
        <rect x="342" y="138" width="24" height="24" rx="5" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="386" cy="150" r="11" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <!-- Focal Mentalese star above columns -->
        <g transform="translate(166, 48)">
          <circle cx="0" cy="0" r="14" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
          <path d="M 0 -7.5 L 2 -2 L 7.5 0 L 2 2 L 0 7.5 L -2 2 L -7.5 0 L -2 -2 Z" fill="${ink}"/>
        </g>
        <!-- Editorial corner marks -->
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "bpb-scale") {
      // Anthropic-style modernist editorial illustration for Bits-Per-Byte & Tokenizer Granularity:
      // Uniform byte tape at bottom, fine vs coarse token slices above, and a U-shaped BPB curve over a flat entropy floor
      artwork = `
        <!-- Bottom byte ruler tape (8 equal bytes) -->
        <rect x="86" y="204" width="308" height="24" rx="5" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <g stroke="${ink}" stroke-width="1.8">
          <line x1="124.5" y1="204" x2="124.5" y2="228"/>
          <line x1="163" y1="204" x2="163" y2="228"/>
          <line x1="201.5" y1="204" x2="201.5" y2="228"/>
          <line x1="240" y1="204" x2="240" y2="228"/>
          <line x1="278.5" y1="204" x2="278.5" y2="228"/>
          <line x1="317" y1="204" x2="317" y2="228"/>
          <line x1="355.5" y1="204" x2="355.5" y2="228"/>
        </g>

        <!-- Flat ideal entropy-rate floor dashed line -->
        <line x1="82" y1="168" x2="398" y2="168" stroke="${cream}" stroke-width="2.2" stroke-dasharray="6 5"/>

        <!-- Five vertical vocab bars forming the finite-capacity U-curve -->
        <rect x="102" y="76" width="34" height="114" rx="5" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <rect x="162" y="106" width="34" height="84" rx="5" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <rect x="223" y="128" width="34" height="62" rx="5" fill="${ink}"/>
        <rect x="284" y="114" width="34" height="76" rx="5" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <rect x="344" y="84" width="34" height="106" rx="5" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>

        <!-- Smooth U-curve arching across bar peaks + sweet-spot medallion -->
        <path d="M 119 72 C 165 118, 200 132, 240 126 C 280 120, 315 114, 361 80" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        <g transform="translate(240, 126)">
          <circle cx="0" cy="0" r="14" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
          <path d="M 0 -7.5 L 2 -2 L 7.5 0 L 2 2 L 0 7.5 L -2 2 L -7.5 0 L -2 -2 Z" fill="${ink}"/>
        </g>

        <!-- Registration corner marks -->
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "rag-three-way") {
      // Modernist editorial illustration for Industrial Three-Way Recall RAG:
      // Three orthogonal channels (semantic wave, lexical brackets, graph nodes) -> RRF funnel -> Cross-Encoder prism
      artwork = `
        <!-- Left ACL Pre-Filter vertical dashed gate -->
        <line x1="72" y1="54" x2="72" y2="246" stroke="${cream}" stroke-width="2.4" stroke-dasharray="5 5"/>
        <!-- Channel 1 (Top): Dense semantic wave -->
        <path d="M 88 88 C 122 66, 152 108, 188 88 C 212 76, 224 114, 256 138" fill="none" stroke="${cream}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="114" cy="84" r="7" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <!-- Channel 2 (Mid): BM25 lexical token blocks -->
        <rect x="92" y="138" width="28" height="24" rx="4" fill="${ink}"/>
        <rect x="128" y="138" width="28" height="24" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <rect x="164" y="138" width="28" height="24" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <line x1="194" y1="150" x2="256" y2="150" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        <!-- Channel 3 (Bottom): Entity Graph 2-hop chain -->
        <line x1="104" y1="212" x2="150" y2="196" stroke="${ink}" stroke-width="2.4"/>
        <line x1="150" y1="196" x2="196" y2="216" stroke="${ink}" stroke-width="2.4"/>
        <path d="M 196 216 C 220 206, 232 178, 256 162" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="104" cy="212" r="9" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="150" cy="196" r="10" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="196" cy="216" r="9" fill="${ink}"/>

        <!-- Center RRF Convergence Funnel -->
        <polygon points="256,112 316,132 316,168 256,188" fill="${cream}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
        <line x1="274" y1="138" x2="300" y2="138" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="274" y1="150" x2="304" y2="150" stroke="${bg}" stroke-width="3" stroke-linecap="round"/>
        <line x1="274" y1="162" x2="296" y2="162" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>

        <!-- Right Cross-Encoder Rerank Medallion + Golden Top-1 Card -->
        <line x1="316" y1="150" x2="348" y2="150" stroke="${ink}" stroke-width="2.8"/>
        <g transform="translate(382, 150)">
          <rect x="-34" y="-44" width="68" height="88" rx="10" fill="${ink}"/>
          <rect x="-24" y="-32" width="48" height="22" rx="5" fill="${accent}"/>
          <line x1="-22" y1="6" x2="22" y2="6" stroke="${cream}" stroke-width="2.6" stroke-linecap="round"/>
          <line x1="-22" y1="20" x2="14" y2="20" stroke="${cream}" stroke-opacity="0.7" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M 0 -27 L 2 -22 L 7 -20 L 2 -18 L 0 -13 L -2 -18 L -7 -20 L -2 -22 Z" fill="${ink}"/>
        </g>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "runtime-mesh") {
      // Modernist editorial illustration for Pi-Agent + DSH (Cordis) Runtime & Session Branching:
      // Left: JSONL branching session tree; Center: minimalist core loop; Right: Cordis plug-in sockets
      artwork = `
        <!-- Left: Branching JSONL Session Tree -->
        <line x1="112" y1="66" x2="112" y2="228" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M 112 128 C 146 128, 158 148, 158 178 L 158 214" fill="none" stroke="${cream}" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="112" cy="72" r="9" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="112" cy="128" r="10" fill="${ink}"/>
        <circle cx="112" cy="182" r="9" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="112" cy="226" r="9" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="158" cy="214" r="10" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>

        <!-- Center: Pi-Agent minimal event loop + steer arrow -->
        <circle cx="252" cy="150" r="52" fill="none" stroke="${ink}" stroke-width="2.8"/>
        <circle cx="252" cy="150" r="26" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <path d="M 252 136 L 255 147 L 266 150 L 255 153 L 252 164 L 249 153 L 238 150 L 249 147 Z" fill="${ink}"/>
        <!-- Steer mid-flight redirect pulse (symmetric arrow head) -->
        <path d="M 218 80 L 244 102" fill="none" stroke="${cream}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M 239 90 L 245 103 L 232 103" fill="none" stroke="${cream}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Right: Cordis modular plugin sockets -->
        <line x1="304" y1="126" x2="344" y2="100" stroke="${ink}" stroke-width="2.2" stroke-dasharray="5 4"/>
        <line x1="304" y1="150" x2="344" y2="150" stroke="${ink}" stroke-width="2.6"/>
        <line x1="304" y1="174" x2="344" y2="200" stroke="${ink}" stroke-width="2.2" stroke-dasharray="5 4"/>
        <rect x="346" y="78" width="56" height="36" rx="7" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <rect x="346" y="132" width="56" height="36" rx="7" fill="${ink}"/>
        <rect x="346" y="186" width="56" height="36" rx="7" fill="${accent}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="374" cy="150" r="6" fill="${cream}"/>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "memory-hub-graph") {
      // Modernist editorial illustration for Industrial Agent MemoryHub:
      // Concentric forgetting rings + Markdown SoT hub + Hopfield attractor links + ContextFirewall shield
      artwork = `
        <!-- Concentric cognitive retention rings -->
        <circle cx="222" cy="150" r="98" fill="none" stroke="${cream}" stroke-opacity="0.38" stroke-width="1.8" stroke-dasharray="6 6"/>
        <circle cx="222" cy="150" r="64" fill="none" stroke="${ink}" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="5 4"/>

        <!-- Hopfield associative edges -->
        <line x1="138" y1="104" x2="222" y2="150" stroke="${ink}" stroke-width="2.4"/>
        <line x1="142" y1="198" x2="222" y2="150" stroke="${cream}" stroke-width="2.4"/>
        <line x1="222" y1="150" x2="294" y2="96" stroke="${ink}" stroke-width="2.4"/>
        <line x1="222" y1="150" x2="348" y2="150" stroke="${ink}" stroke-width="2.8"/>

        <!-- Orbiting memory nodes (active, reinforced, decaying) -->
        <circle cx="138" cy="104" r="14" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="142" cy="198" r="11" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
        <circle cx="294" cy="96" r="12" fill="${ink}"/>

        <!-- Center Markdown Source-of-Truth Ledger -->
        <g transform="translate(192, 118)">
          <rect x="0" y="0" width="60" height="64" rx="9" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
          <line x1="12" y1="18" x2="48" y2="18" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
          <line x1="12" y1="32" x2="42" y2="32" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
          <line x1="12" y1="46" x2="34" y2="46" stroke="${bg}" stroke-width="3.2" stroke-linecap="round"/>
        </g>

        <!-- Right ContextFirewall Shield + MCP Socket -->
        <g transform="translate(374, 150)">
          <path d="M 0 -46 L 34 -32 L 34 6 C 34 28, 16 42, 0 48 C -16 42, -34 28, -34 6 L -34 -32 Z" fill="${ink}" stroke="${cream}" stroke-width="2.4"/>
          <path d="M -12 2 L -3 12 L 15 -10" fill="none" stroke="${accent}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "chunk-compute") {
      // Modernist editorial illustration for Linear & Sparse Attention + Chunkwise Parallel Compute:
      // 3 parallel triangular intra-chunk blocks feeding an inter-chunk state matrix relay S_[n]
      artwork = `
        <!-- Top row: 3 parallel Chunkwise lower-triangular GEMM blocks -->
        <g transform="translate(76, 62)">
          <rect x="0" y="0" width="76" height="76" rx="8" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
          <polygon points="12,12 12,64 64,64" fill="${accent}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
          <rect x="126" y="0" width="76" height="76" rx="8" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
          <polygon points="138,12 138,64 190,64" fill="${ink}"/>
          <rect x="252" y="0" width="76" height="76" rx="8" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
          <polygon points="264,12 264,64 316,64" fill="${accent}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
        </g>
        <!-- Vertical drops from chunks into recurrent state relay -->
        <g stroke="${ink}" stroke-width="2.4" stroke-linecap="round">
          <line x1="114" y1="142" x2="114" y2="180"/>
          <line x1="240" y1="142" x2="240" y2="180"/>
          <line x1="366" y1="142" x2="366" y2="180"/>
        </g>
        <!-- Bottom row: Inter-chunk state matrix relay S_[1] -> S_[2] -> S_[3] -->
        <line x1="144" y1="210" x2="206" y2="210" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        <polygon points="200,204 210,210 200,216" fill="${ink}"/>
        <line x1="270" y1="210" x2="332" y2="210" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        <polygon points="326,204 336,210 326,216" fill="${ink}"/>
        <rect x="86" y="184" width="56" height="52" rx="8" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="212" y="184" width="56" height="52" rx="8" fill="${ink}"/>
        <rect x="338" y="184" width="56" height="52" rx="8" fill="${accent}" stroke="${ink}" stroke-width="2.6"/>
        <circle cx="240" cy="210" r="8" fill="${cream}"/>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "dist-mesh") {
      // Modernist editorial illustration for 5D Distributed Parallelism (DP/TP/PP/CP/EP):
      // 4 GPU nodes linked in a Ring-AllReduce torus + diagonal All-to-All MoE routing chords
      artwork = `
        <!-- Outer CP/DP Ring Torus -->
        <ellipse cx="240" cy="150" rx="136" ry="74" fill="none" stroke="${cream}" stroke-width="2.6" stroke-dasharray="6 5"/>
        <!-- Inner All-to-All / TP Cross-Mesh -->
        <line x1="146" y1="98" x2="334" y2="202" stroke="${ink}" stroke-width="2.4"/>
        <line x1="334" y1="98" x2="146" y2="202" stroke="${ink}" stroke-width="2.4"/>
        <line x1="146" y1="98" x2="334" y2="98" stroke="${ink}" stroke-width="2.6"/>
        <line x1="146" y1="202" x2="334" y2="202" stroke="${ink}" stroke-width="2.6"/>
        <line x1="146" y1="98" x2="146" y2="202" stroke="${cream}" stroke-width="2.6"/>
        <line x1="334" y1="98" x2="334" y2="202" stroke="${cream}" stroke-width="2.6"/>
        <!-- 4 GPU Compute Nodes -->
        <rect x="114" y="72" width="64" height="52" rx="9" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="302" y="72" width="64" height="52" rx="9" fill="${ink}"/>
        <rect x="114" y="176" width="64" height="52" rx="9" fill="${accent}" stroke="${ink}" stroke-width="2.6"/>
        <rect x="302" y="176" width="64" height="52" rx="9" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <!-- Center NVSwitch / DualPipe Sync Core -->
        <circle cx="240" cy="150" r="24" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
        <path d="M 240 136 L 243 147 L 254 150 L 243 153 L 240 164 L 237 153 L 226 150 L 237 147 Z" fill="${ink}"/>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "rope-clock") {
      // Modernist editorial illustration for Positional Encoding (RoPE / YaRN / NoPE):
      // Concentric multi-frequency phase clocks rotating q and k vectors + YaRN ramp wave
      artwork = `
        <!-- Left & Center: Concentric multi-frequency RoPE phase circles -->
        <circle cx="196" cy="150" r="92" fill="none" stroke="${cream}" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="5 5"/>
        <circle cx="196" cy="150" r="64" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
        <circle cx="196" cy="150" r="34" fill="none" stroke="${ink}" stroke-width="2.2" stroke-dasharray="4 4"/>
        <!-- Rotating q (angle m) and k (angle n) hands -->
        <line x1="196" y1="150" x2="246" y2="108" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="196" y1="150" x2="254" y2="168" stroke="${bg}" stroke-width="3.4" stroke-linecap="round"/>
        <!-- Relative angle arc (n - m)θ -->
        <path d="M 224 126 A 36 36 0 0 1 230 160" fill="none" stroke="${ink}" stroke-width="2.6"/>
        <circle cx="196" cy="150" r="7" fill="${ink}"/>
        <circle cx="246" cy="108" r="6" fill="${ink}"/>
        <circle cx="254" cy="168" r="6" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
        <!-- Right: YaRN frequency spectrum bars & ramp -->
        <rect x="316" y="180" width="16" height="44" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <rect x="342" y="142" width="16" height="82" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
        <rect x="368" y="106" width="16" height="118" rx="4" fill="${ink}"/>
        <rect x="394" y="84" width="16" height="140" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <path d="M 314 196 L 348 158 L 382 106 L 414 84" fill="none" stroke="${ink}" stroke-width="2.6" stroke-dasharray="5 4" stroke-linecap="round"/>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "multimodal-prism") {
      // Modernist editorial illustration for ViT, Dynamic Resolution & Native Multimodal:
      // Left dynamic aspect-ratio patch grid -> central fusion prism -> unified text + image streams
      artwork = `
        <!-- Left: Dynamic Resolution ViT Patch Grid (non-square native ratio!) -->
        <g transform="translate(68, 86)">
          <rect x="0" y="0" width="108" height="128" rx="8" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
          <line x1="36" y1="0" x2="36" y2="128" stroke="${ink}" stroke-width="1.8"/>
          <line x1="72" y1="0" x2="72" y2="128" stroke="${ink}" stroke-width="1.8"/>
          <line x1="0" y1="42" x2="108" y2="42" stroke="${ink}" stroke-width="1.8"/>
          <line x1="0" y1="86" x2="108" y2="86" stroke="${ink}" stroke-width="1.8"/>
          <rect x="36" y="42" width="36" height="44" fill="${accent}"/>
          <rect x="72" y="0" width="36" height="42" fill="${ink}"/>
        </g>
        <!-- Center: Native Early-Fusion / MoT Triangular Prism -->
        <polygon points="214,218 266,76 318,218" fill="${ink}" stroke="${cream}" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="266" cy="162" r="18" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <path d="M 266 151 L 269 159 L 277 162 L 269 165 L 266 173 L 263 165 L 255 162 L 263 159 Z" fill="${ink}"/>
        <!-- Connector beams -->
        <line x1="176" y1="126" x2="236" y2="148" stroke="${ink}" stroke-width="2.6"/>
        <line x1="176" y1="178" x2="226" y2="180" stroke="${cream}" stroke-width="2.6"/>
        <!-- Right: Unified AR Text Tokens + Continuous Diffusion Latent -->
        <line x1="300" y1="132" x2="352" y2="108" stroke="${ink}" stroke-width="2.6"/>
        <line x1="308" y1="176" x2="352" y2="196" stroke="${cream}" stroke-width="2.6"/>
        <rect x="352" y="88" width="56" height="40" rx="7" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <line x1="364" y1="102" x2="396" y2="102" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        <line x1="364" y1="114" x2="388" y2="114" stroke="${bg}" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="380" cy="196" r="24" fill="${accent}" stroke="${ink}" stroke-width="2.6"/>
        <circle cx="380" cy="196" r="10" fill="${cream}" stroke="${ink}" stroke-width="2"/>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "attn-matrix") {
      // Modernist editorial illustration for Attention Variants (MHA -> GQA -> MLA Absorption -> CSA):
      // Multi-head Q blocks funneled into a narrow low-rank latent c_KV bar with absorbed projection arc
      artwork = `
        <!-- Left: 4 Query Heads (MHA / GQA / MLA) -->
        <g transform="translate(76, 68)">
          <rect x="0" y="0" width="44" height="32" rx="6" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
          <rect x="0" y="44" width="44" height="32" rx="6" fill="${ink}"/>
          <rect x="0" y="88" width="44" height="32" rx="6" fill="${cream}" stroke="${ink}" stroke-width="2.5"/>
          <rect x="0" y="132" width="44" height="32" rx="6" fill="${accent}" stroke="${ink}" stroke-width="2.5"/>
        </g>
        <!-- Absorbed Projection Arcs converging onto single narrow Latent KV Cache pillar -->
        <path d="M 122 84 C 166 84, 180 124, 224 138" fill="none" stroke="${ink}" stroke-width="2.4"/>
        <path d="M 122 128 C 166 128, 180 142, 224 146" fill="none" stroke="${ink}" stroke-width="2.4"/>
        <path d="M 122 172 C 166 172, 180 158, 224 154" fill="none" stroke="${ink}" stroke-width="2.4"/>
        <path d="M 122 216 C 166 216, 180 176, 224 162" fill="none" stroke="${ink}" stroke-width="2.4"/>
        <!-- Center: Ultra-Narrow MLA Latent c_KV + CSA Compressed Pillar -->
        <rect x="226" y="72" width="32" height="156" rx="9" fill="${ink}"/>
        <rect x="234" y="88" width="16" height="92" rx="4" fill="${accent}"/>
        <rect x="234" y="190" width="16" height="24" rx="4" fill="${cream}"/>
        <!-- Right: Sparse Indexer Top-k Output Matrix -->
        <line x1="260" y1="150" x2="304" y2="150" stroke="${ink}" stroke-width="2.8"/>
        <polygon points="298,144 308,150 298,156" fill="${ink}"/>
        <g transform="translate(314, 88)">
          <rect x="0" y="0" width="96" height="124" rx="10" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
          <rect x="14" y="16" width="20" height="20" rx="4" fill="${ink}"/>
          <rect x="40" y="16" width="42" height="20" rx="4" fill="${accent}" stroke="${ink}" stroke-width="1.8"/>
          <rect x="14" y="52" width="68" height="20" rx="4" fill="none" stroke="${ink}" stroke-width="2" stroke-dasharray="4 3"/>
          <rect x="14" y="88" width="46" height="20" rx="4" fill="${ink}"/>
          <circle cx="74" cy="98" r="8" fill="${bg}"/>
        </g>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "hc-lanes") {
      // Modernist editorial illustration for Hyper-Connections (HC / mHC / oHC / iHC / AttnRes):
      // 4 parallel highway residual lanes braided through a Birkhoff polytope / SO(4) rotation medallion
      artwork = `
        <!-- 4 Parallel Residual Lanes entering left and exiting right -->
        <g stroke="${ink}" stroke-width="2.6" stroke-linecap="round" fill="none">
          <path d="M 64 90 L 176 90 C 218 90, 262 130, 304 130 L 416 130"/>
          <path d="M 64 130 L 176 130 C 218 130, 262 90, 304 90 L 416 90" stroke="${cream}"/>
          <path d="M 64 170 L 176 170 C 218 170, 262 210, 304 210 L 416 210"/>
          <path d="M 64 210 L 176 210 C 218 210, 262 170, 304 170 L 416 170" stroke="${cream}"/>
        </g>
        <!-- Left Lane Entry Nodes -->
        <circle cx="88" cy="90" r="7" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <circle cx="88" cy="130" r="7" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
        <circle cx="88" cy="170" r="7" fill="${ink}"/>
        <circle cx="88" cy="210" r="7" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
        <!-- Center Manifold Cage: Birkhoff Polytope Diamond + SO(4) Unit Circle -->
        <g transform="translate(240, 150)">
          <circle cx="0" cy="0" r="66" fill="none" stroke="${cream}" stroke-width="2.2" stroke-dasharray="6 5"/>
          <polygon points="0,-54 54,0 0,54 -54,0" fill="${cream}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <circle cx="0" cy="0" r="24" fill="${ink}"/>
          <path d="M 0 -13 L 3 -3 L 13 0 L 3 3 L 0 13 L -3 3 L -13 0 L -3 -3 Z" fill="${accent}"/>
        </g>
        <!-- Right Output Sum Readout Pillar -->
        <rect x="378" y="76" width="28" height="148" rx="8" fill="${ink}"/>
        <circle cx="392" cy="110" r="5" fill="${cream}"/>
        <circle cx="392" cy="150" r="6" fill="${accent}"/>
        <circle cx="392" cy="190" r="5" fill="${cream}"/>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "muon-ortho") {
      // Modernist editorial illustration for Muon Optimizer, Distributed Muon & Stiefel Manifold:
      // Skewed long-tail singular-value bars on left -> Newton-Schulz orthogonal circle -> equalized unit spectral bars
      artwork = `
        <!-- Left: Skewed ill-conditioned gradient singular values -->
        <g transform="translate(66, 76)">
          <rect x="0" y="10" width="18" height="134" rx="4" fill="${ink}"/>
          <rect x="26" y="72" width="18" height="72" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
          <rect x="52" y="108" width="18" height="36" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
          <rect x="78" y="128" width="18" height="16" rx="3" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
          <line x1="-6" y1="146" x2="104" y2="146" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
        </g>
        <!-- Center: Stiefel Manifold Unit Sphere + Orthogonal Tangent Arrow -->
        <g transform="translate(242, 150)">
          <circle cx="0" cy="0" r="54" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
          <ellipse cx="0" cy="0" rx="54" ry="20" fill="none" stroke="${ink}" stroke-opacity="0.45" stroke-width="1.8" stroke-dasharray="4 4"/>
          <!-- Orthogonal basis axes + tangent vector Phi = SW -->
          <line x1="-34" y1="0" x2="34" y2="0" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="0" y1="34" x2="0" y2="-34" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="0" y1="-54" x2="46" y2="-54" stroke="${bg}" stroke-width="3.2" stroke-linecap="round"/>
          <polygon points="40,-60 50,-54 40,-48" fill="${bg}"/>
          <circle cx="0" cy="-54" r="6" fill="${ink}"/>
          <circle cx="0" cy="0" r="6" fill="${accent}" stroke="${ink}" stroke-width="2"/>
        </g>
        <!-- Right: Equalized Unit Singular Values (UV^T = 1.0) -->
        <g transform="translate(324, 76)">
          <line x1="-6" y1="54" x2="102" y2="54" stroke="${cream}" stroke-width="2.2" stroke-dasharray="5 4"/>
          <rect x="0" y="54" width="18" height="90" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
          <rect x="26" y="54" width="18" height="90" rx="4" fill="${ink}"/>
          <rect x="52" y="54" width="18" height="90" rx="4" fill="${cream}" stroke="${ink}" stroke-width="2.2"/>
          <rect x="78" y="54" width="18" height="90" rx="4" fill="${accent}" stroke="${ink}" stroke-width="2.2"/>
          <line x1="-6" y1="146" x2="102" y2="146" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
        </g>
        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "rsi-spiral") {
      // Modernist editorial illustration for Recursive Self-Improvement (RSI):
      // Frozen core medallion + concentric recursive self-improvement arcs + immutable verifier gate shield
      artwork = `
        <!-- Outer recursive evolution orbit (dashed cream) -->
        <circle cx="206" cy="150" r="96" fill="none" stroke="${cream}" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="6 5"/>
        <!-- Inner expanding recursive spiral arcs -->
        <path d="M 206 86 A 64 64 0 1 1 142 150" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        <path d="M 134 156 L 142 146 L 150 156" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M 206 54 A 96 96 0 0 1 298 124" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M 290 118 L 299 126 L 304 114" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Center Frozen Weights Core (locked square inside cream medallion) -->
        <circle cx="206" cy="150" r="34" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
        <rect x="193" y="137" width="26" height="26" rx="5" fill="${ink}"/>
        <circle cx="206" cy="150" r="5" fill="${bg}"/>

        <!-- Generation stepping nodes along spiral -->
        <circle cx="206" cy="86" r="9" fill="${cream}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="270" cy="150" r="10" fill="${accent}" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="206" cy="214" r="9" fill="${ink}"/>

        <!-- Right-side Immutable Verifier Gate pillar -->
        <line x1="330" y1="74" x2="330" y2="226" stroke="${ink}" stroke-width="2.4" stroke-dasharray="5 4"/>
        <g transform="translate(382, 150)">
          <rect x="-32" y="-44" width="64" height="88" rx="10" fill="${ink}" stroke="${cream}" stroke-width="2.4"/>
          <path d="M -14 2 L -4 13 L 16 -12" fill="none" stroke="${cream}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="-18" y1="28" x2="18" y2="28" stroke="${bg}" stroke-width="3" stroke-linecap="round"/>
        </g>

        <g stroke="${ink}" stroke-opacity="0.38" stroke-width="1.6" stroke-linecap="round">
          <path d="M 30 34 L 30 26 L 38 26"/>
          <path d="M 450 266 L 450 274 L 442 274"/>
        </g>
      `;
    } else if (art === "blocks") {
      // Stacked modernist editorial blocks / architecture
      artwork = `
        <rect x="132" y="168" width="216" height="44" rx="6" fill="${ink}"/>
        <rect x="156" y="114" width="168" height="44" rx="6" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
        <rect x="192" y="64" width="96" height="40" rx="6" fill="${accent}" stroke="${ink}" stroke-width="2.8"/>
        <circle cx="240" cy="84" r="8" fill="${ink}"/>
        <line x1="176" y1="136" x2="304" y2="136" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
      `;
    } else if (art === "strata") {
      // Flowing editorial horizon curves
      artwork = `
        <path d="M 60 198 C 140 138, 210 218, 290 154 C 340 114, 385 142, 420 112" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        <path d="M 60 156 C 145 104, 215 178, 298 118 C 345 84, 388 108, 420 82" fill="none" stroke="${cream}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="290" cy="154" r="14" fill="${cream}" stroke="${ink}" stroke-width="2.8"/>
        <circle cx="290" cy="154" r="5" fill="${ink}"/>
      `;
    } else {
      // Minimal compass / alignment rings
      artwork = `
        <circle cx="240" cy="150" r="84" fill="none" stroke="${ink}" stroke-width="2.6"/>
        <circle cx="240" cy="150" r="46" fill="${cream}" stroke="${ink}" stroke-width="2.6"/>
        <line x1="126" y1="150" x2="354" y2="150" stroke="${ink}" stroke-width="2.2"/>
        <line x1="240" y1="42" x2="240" y2="258" stroke="${ink}" stroke-width="2.2"/>
        <circle cx="240" cy="150" r="10" fill="${ink}"/>
      `;
    }

    return `
      <svg viewBox="0 0 480 300" preserveAspectRatio="xMidYMid meet" style="background:${bg}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="480" height="300" fill="${bg}"/>
        ${artwork}
      </svg>
    `;
  }

  /* ========================================================================
     1. Render the Tactile Scrollable Blog Bookshelf + Hidden Paper Pocket
     ======================================================================== */
  function syncScrollPair(scroller, up, down) {
    if (!scroller || !up || !down) return;
    const max = scroller.scrollHeight - scroller.clientHeight;
    up.disabled = scroller.scrollTop <= 2;
    down.disabled = max <= 2 || scroller.scrollTop >= max - 2;
    up.title = loc(UI.shelfUp);
    down.title = loc(UI.shelfDown);
  }

  function syncShelfScrollButtons() {
    syncScrollPair($("#blog-list"), $("#btn-shelf-up"), $("#btn-shelf-down"));
  }

  function buildShelfBaysHtml(subset, minBays = 3) {
    const postBays = subset.map((p) => {
      const dateStr = p.updated
        ? `${String(p.date || "").slice(0, 7)} · ${lang() === "zh" ? "补 " : "upd. "}${String(p.updated).slice(0, 7)}`
        : String(p.date || "").slice(0, 7);
      const authorStr = p.author ? loc(p.author) : "";
      const metaParts = [loc(p.category), authorStr, dateStr].filter(Boolean);
      const postHref = typeof p.file === "string" ? p.file : (p.file[lang()] || p.file.zh || p.file.en || "#");
      return `
        <div class="shelf-bay" role="listitem">
          <a class="blog-entry" href="${escHtml(postHref)}" data-open-post="${escHtml(p.slug)}">
            <div class="blog-cover">${buildAnthropicCoverHtml(p)}</div>
            <div class="blog-entry-body">
              <div class="blog-entry-meta mono">
                <span>${escHtml(metaParts.join(" · "))}</span>
                ${p.readTime ? `<span>${p.readTime} ${escHtml(loc(UI.minRead))}</span>` : ""}
              </div>
              <h3 class="blog-entry-title">${escHtml(loc(p.title))}</h3>
              ${p.excerpt ? `<p class="blog-entry-excerpt">${escHtml(loc(p.excerpt))}</p>` : ""}
            </div>
          </a>
          <div class="shelf-ledge" aria-hidden="true"></div>
        </div>
      `;
    });

    const emptyBays = [];
    for (let i = subset.length; i < minBays; i++) {
      const slotNo = String(i + 1).padStart(2, "0");
      emptyBays.push(`
        <div class="shelf-bay is-empty" aria-hidden="true">
          <div class="shelf-slot-empty">
            <span class="shelf-slot-no mono">${escHtml(loc(UI.shelfPrefix))} ${slotNo}</span>
            <span class="shelf-slot-hint mono">${escHtml(loc(UI.empty))}</span>
          </div>
          <div class="shelf-ledge"></div>
        </div>
      `);
    }
    return [...postBays, ...emptyBays].join("");
  }

  function bindShelfLinks(container) {
    if (!container) return;
    $$("[data-open-post]", container).forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        openPost(btn.dataset.openPost);
      });
    });
  }

  /* ========================================================================
     1B. Game-Style Archival Paper Folio Inspect Mode (Silky FLIP + Search)
     ======================================================================== */
  const inspectState = {
    open: false,
    scope: "papers", // "papers" | "books" | "tutorials" | "all"
    query: "",
    index: 0,
    lastSlugByScope: { papers: null, books: null, tutorials: null },
    allPosts: [],
    paperPosts: [],
    bookPosts: [],
    tutorialPosts: [],
    filteredPosts: [],
    cardMap: new Map(), // slug -> <a> element (pre-rendered once, zero SVG re-parse on search)
    triggerEl: null,
    token: 0,
    lastFocus: null,
    wheelLockUntil: 0,
    dragStartX: null,
    dragDeltaX: 0,
    dragged: false,
  };

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function buildSearchHaystack(p) {
    const parts = [
      p.slug,
      p.date,
      p.updated,
      p.author,
      typeof p.title === "string" ? p.title : `${p.title?.zh || ""} ${p.title?.en || ""}`,
      typeof p.subtitle === "string" ? p.subtitle : `${p.subtitle?.zh || ""} ${p.subtitle?.en || ""}`,
      typeof p.category === "string" ? p.category : `${p.category?.zh || ""} ${p.category?.en || ""}`,
      typeof p.excerpt === "string" ? p.excerpt : `${p.excerpt?.zh || ""} ${p.excerpt?.en || ""}`,
    ];
    return parts.filter(Boolean).join(" ").toLowerCase();
  }

  function filterPostsByQuery(list, rawQuery) {
    const tokens = String(rawQuery || "")
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (!tokens.length) return list.slice();
    return list.filter((p) => {
      const hay = p._haystack || "";
      return tokens.every((tok) => hay.includes(tok));
    });
  }

  function renderInspectCardsPool() {
    const deckEl = $("#inspect-deck");
    if (!deckEl) return;

    const isZh = lang() === "zh";
    const earOffsets = [18, 86, 154, 46, 120, 28, 96, 160];
    inspectState.cardMap.clear();

    deckEl.innerHTML = inspectState.allPosts
      .map((p, i) => {
        const dateStr = String(p.date || "").slice(0, 7);
        const postHref = resolvePostFile(p) || "#";
        const tone = p.tone || "oat";
        const earOffset = earOffsets[i % earOffsets.length];
        return `
          <a
            class="inspect-card"
            href="${escHtml(postHref)}"
            data-inspect-slug="${escHtml(p.slug)}"
            role="option"
            aria-selected="false"
            style="--ear-offset: ${earOffset}px"
            draggable="false"
            hidden
          >
            <div class="inspect-card-ear mono">
              <span class="inspect-tone-dot tone-${escHtml(tone)}" aria-hidden="true"></span>
              <span class="inspect-card-num">#01</span>
              <span>·</span>
              <span>${escHtml(dateStr)}</span>
            </div>
            <div class="inspect-card-sheet">
              <div class="inspect-card-scrim" aria-hidden="true"></div>
              <div class="inspect-card-cover">${buildAnthropicCoverHtml(p)}</div>
              <div class="inspect-card-body">
                <div class="inspect-card-meta mono">
                  <span>${escHtml(loc(p.category))}</span>
                  ${p.readTime ? `<span>${p.readTime} ${escHtml(loc(UI.minRead))}</span>` : ""}
                </div>
                <h3 class="inspect-card-title">${escHtml(loc(p.title))}</h3>
                ${p.excerpt ? `<p class="inspect-card-excerpt">${escHtml(loc(p.excerpt))}</p>` : ""}
                <div class="inspect-card-foot mono">
                  <span class="inspect-card-slug">FILE · ${escHtml(p.slug)}</span>
                  <span class="inspect-card-cta">${
                    p.shelf === "books"
                      ? isZh ? "拆阅笔记" : "Read Book Note"
                      : p.shelf === "tutorials"
                        ? isZh ? "开始实战教程" : "Start Tutorial"
                        : p.shelf === "papers"
                          ? isZh ? "拆阅全文" : "Read Paper"
                          : isZh ? "拆阅全文" : "Read Essay"
                  } ↗</span>
                </div>
              </div>
            </div>
          </a>
        `;
      })
      .join("");

    $$("[data-inspect-slug]", deckEl).forEach((card) => {
      const slug = card.dataset.inspectSlug;
      inspectState.cardMap.set(slug, card);
      card.addEventListener("click", (e) => {
        if (inspectState.dragged) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        const idx = inspectState.filteredPosts.findIndex((p) => p.slug === slug);
        if (idx === -1) return;
        if (idx !== inspectState.index) {
          e.preventDefault();
          e.stopPropagation();
          selectInspectIndex(idx);
          return;
        }
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        closeInspect({ silent: true, immediate: true });
        openPost(slug);
      });
    });

    applyInspectFilter({ preserveSlug: true });
  }

  function applyInspectFilter({ preserveSlug = true } = {}) {
    const prevActive = inspectState.filteredPosts[inspectState.index]?.slug || null;
    const pool =
      inspectState.scope === "papers"
        ? inspectState.paperPosts
        : inspectState.scope === "books"
          ? inspectState.bookPosts
          : inspectState.scope === "tutorials"
            ? inspectState.tutorialPosts
            : inspectState.allPosts;
    const filtered = filterPostsByQuery(pool, inspectState.query);
    inspectState.filteredPosts = filtered;

    const rememberedSlug = inspectState.lastSlugByScope[inspectState.scope] || null;
    if (!filtered.length) {
      inspectState.index = 0;
    } else if (preserveSlug && prevActive) {
      const kept = filtered.findIndex((p) => p.slug === prevActive);
      inspectState.index = kept >= 0 ? kept : 0;
    } else if (!inspectState.query && rememberedSlug) {
      const remembered = filtered.findIndex((p) => p.slug === rememberedSlug);
      inspectState.index = remembered >= 0 ? remembered : 0;
    } else {
      inspectState.index = Math.max(0, Math.min(filtered.length - 1, inspectState.index));
    }

    // Show only matching pre-rendered cards (zero SVG DOM teardown)
    const matchIndexBySlug = new Map(filtered.map((p, i) => [p.slug, i]));
    inspectState.cardMap.forEach((card, slug) => {
      const visIdx = matchIndexBySlug.get(slug);
      if (visIdx === undefined) {
        card.hidden = true;
        card.classList.remove("is-active");
        return;
      }
      card.hidden = false;
      const numEl = card.querySelector(".inspect-card-num");
      if (numEl) numEl.textContent = `#${String(visIdx + 1).padStart(2, "0")}`;
    });

    // Rebuild lightweight bottom index rail
    const railEl = $("#inspect-rail");
    if (railEl) {
      railEl.innerHTML = filtered
        .map((p, i) => {
          const num = String(i + 1).padStart(2, "0");
          const tone = p.tone || "oat";
          return `
            <button
              class="inspect-rail-pip mono"
              type="button"
              role="tab"
              data-rail-idx="${i}"
              aria-selected="${i === inspectState.index ? "true" : "false"}"
              title="${escHtml(loc(p.title))}"
            >
              <span class="inspect-tone-dot tone-${escHtml(tone)}" aria-hidden="true"></span>
              <span>${num}</span>
            </button>
          `;
        })
        .join("");

      $$("[data-rail-idx]", railEl).forEach((pip) => {
        pip.addEventListener("click", (e) => {
          e.stopPropagation();
          selectInspectIndex(Number(pip.dataset.railIdx));
        });
      });
    }

    // Update search clear & slash hint
    const hasQuery = inspectState.query.trim().length > 0;
    const clearBtn = $("#btn-inspect-clear");
    const slashEl = $("#inspect-search-slash");
    if (clearBtn) clearBtn.hidden = !hasQuery;
    if (slashEl) slashEl.hidden = hasQuery;

    // Update scope pills
    $("#btn-scope-papers")?.classList.toggle("active", inspectState.scope === "papers");
    $("#btn-scope-papers")?.setAttribute("aria-selected", inspectState.scope === "papers" ? "true" : "false");
    $("#btn-scope-books")?.classList.toggle("active", inspectState.scope === "books");
    $("#btn-scope-books")?.setAttribute("aria-selected", inspectState.scope === "books" ? "true" : "false");
    $("#btn-scope-tutorials")?.classList.toggle("active", inspectState.scope === "tutorials");
    $("#btn-scope-tutorials")?.setAttribute("aria-selected", inspectState.scope === "tutorials" ? "true" : "false");
    $("#btn-scope-all")?.classList.toggle("active", inspectState.scope === "all");
    $("#btn-scope-all")?.setAttribute("aria-selected", inspectState.scope === "all" ? "true" : "false");

    // Empty state + smart cross-scope suggestion
    const emptyEl = $("#inspect-empty");
    if (emptyEl) {
      const isEmpty = filtered.length === 0;
      emptyEl.hidden = !isEmpty;
      if (isEmpty) {
        const isZh = lang() === "zh";
        const qClean = inspectState.query.trim();
        const msgEl = $("#inspect-empty-msg");
        if (msgEl) {
          const scopeNounZh =
            inspectState.scope === "papers"
              ? "论文"
              : inspectState.scope === "books"
                ? "书籍笔记"
                : inspectState.scope === "tutorials"
                  ? "实战教程"
                  : "文章";
          const scopeNounEn =
            inspectState.scope === "papers"
              ? "papers"
              : inspectState.scope === "books"
                ? "book notes"
                : inspectState.scope === "tutorials"
                  ? "tutorials"
                  : "essays";
          msgEl.textContent = isZh
            ? `未找到匹配「${qClean}」的${scopeNounZh}`
            : `No ${scopeNounEn} matching "${qClean}"`;
        }
        const switchBtn = $("#btn-inspect-switch-all");
        if (switchBtn) {
          const allHits = inspectState.scope !== "all" ? filterPostsByQuery(inspectState.allPosts, qClean).length : 0;
          switchBtn.hidden = allHits === 0;
          if (allHits > 0) {
            switchBtn.textContent = isZh
              ? `在全部 ${inspectState.allPosts.length} 篇中找到 ${allHits} 篇 → 切换查看`
              : `Found ${allHits} in All Essays → Switch`;
          }
        }
      }
    }

    syncInspectLabels();
    layoutInspectDeck();
  }

  function layoutInspectDeck() {
    const deckEl = $("#inspect-deck");
    if (!deckEl) return;
    const filtered = inspectState.filteredPosts;
    const pips = $$(".inspect-rail-pip", $("#inspect-rail"));
    const total = filtered.length;
    const prevBtn = $("#btn-inspect-prev");
    const nextBtn = $("#btn-inspect-next");
    const counterEl = $("#inspect-counter");
    const dateEl = $("#inspect-active-date");

    if (!total) {
      if (counterEl) counterEl.textContent = "00 / 00";
      if (dateEl) dateEl.textContent = "--";
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      return;
    }

    const active = inspectState.index;
    const deckW = deckEl.clientWidth || Math.min(960, window.innerWidth - 40);
    const isCompact = deckW < 560;
    const reduced = prefersReducedMotion();

    const step1 = isCompact ? Math.round(deckW * 0.42) : Math.min(282, Math.round(deckW * 0.305));
    const step2 = isCompact ? Math.round(deckW * 0.72) : Math.min(452, Math.round(deckW * 0.485));
    const step3 = isCompact ? Math.round(deckW * 0.92) : Math.min(548, Math.round(deckW * 0.585));

    filtered.forEach((p, i) => {
      const card = inspectState.cardMap.get(p.slug);
      if (!card) return;
      const d = i - active;
      const absD = Math.abs(d);
      const sign = d < 0 ? -1 : 1;
      const isAct = d === 0;
      card.classList.toggle("is-active", isAct);
      card.dataset.depth = String(Math.min(3, absD));
      card.setAttribute("aria-selected", isAct ? "true" : "false");
      card.tabIndex = isAct ? 0 : -1;

      if (reduced) {
        const tx = d === 0 ? 0 : sign * Math.min(absD, 2) * (isCompact ? 180 : 280);
        card.style.transform = `translate3d(${tx}px, ${isAct ? -4 : 6}px, 0) scale(${isAct ? 1 : 0.88})`;
        card.style.opacity = absD <= 1 ? "1" : "0";
        card.style.visibility = absD <= 1 ? "visible" : "hidden";
        card.style.zIndex = String(30 - absD * 5);
        card.style.pointerEvents = absD <= 1 ? "auto" : "none";
        return;
      }

      if (absD === 0) {
        card.style.transform = "translate3d(0px, -8px, 60px) rotateY(0deg) scale(1)";
        card.style.opacity = "1";
        card.style.visibility = "visible";
        card.style.zIndex = "30";
        card.style.pointerEvents = "auto";
      } else if (absD === 1) {
        card.style.transform = `translate3d(${sign * step1}px, 8px, -95px) rotateY(${-sign * 24}deg) scale(0.85)`;
        card.style.opacity = "1";
        card.style.visibility = "visible";
        card.style.zIndex = "20";
        card.style.pointerEvents = "auto";
      } else if (absD === 2) {
        card.style.transform = `translate3d(${sign * step2}px, 20px, -210px) rotateY(${-sign * 35}deg) scale(0.73)`;
        card.style.opacity = isCompact ? "0" : "1";
        card.style.visibility = isCompact ? "hidden" : "visible";
        card.style.zIndex = "12";
        card.style.pointerEvents = isCompact ? "none" : "auto";
      } else {
        card.style.transform = `translate3d(${sign * step3}px, 28px, -310px) rotateY(${-sign * 42}deg) scale(0.62)`;
        card.style.opacity = "0";
        card.style.visibility = "hidden";
        card.style.zIndex = "5";
        card.style.pointerEvents = "none";
      }
    });

    pips.forEach((pip, i) => {
      const isAct = i === active;
      pip.classList.toggle("is-active", isAct);
      pip.setAttribute("aria-selected", isAct ? "true" : "false");
    });

    const activePost = filtered[active];
    if (
      activePost &&
      (inspectState.scope === "papers" || inspectState.scope === "books" || inspectState.scope === "tutorials") &&
      !inspectState.query
    ) {
      inspectState.lastSlugByScope[inspectState.scope] = activePost.slug;
    }
    if (counterEl) {
      counterEl.textContent = `${String(active + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
    }
    if (dateEl && activePost) {
      dateEl.textContent = String(activePost.date || "").slice(0, 7);
    }
    if (prevBtn) prevBtn.disabled = active <= 0;
    if (nextBtn) nextBtn.disabled = active >= total - 1;
  }

  function selectInspectIndex(nextIdx, { silent = false } = {}) {
    const total = inspectState.filteredPosts.length;
    if (!total) return;
    const clamped = Math.max(0, Math.min(total - 1, nextIdx));
    if (clamped === inspectState.index) return;
    inspectState.index = clamped;
    layoutInspectDeck();
    if (!silent) {
      bridge().playClick(600 + (clamped % 10) * 20);
    }
  }

  function setInspectScope(nextScope) {
    if (nextScope !== "papers" && nextScope !== "books" && nextScope !== "tutorials" && nextScope !== "all") return;
    if (inspectState.scope === nextScope) return;
    inspectState.scope = nextScope;
    applyInspectFilter({ preserveSlug: true });
    bridge().playClick(
      nextScope === "all" ? 720 : nextScope === "tutorials" ? 700 : nextScope === "books" ? 680 : 640,
    );
  }

  function setInspectQuery(nextQuery) {
    inspectState.query = String(nextQuery || "");
    const input = $("#inspect-search-input");
    if (input && input.value !== inspectState.query) input.value = inspectState.query;
    applyInspectFilter({ preserveSlug: true });
  }

  function openInspect({ scope = "papers", focusSearch = false, triggerEl = null } = {}) {
    const overlay = $("#paper-inspect-overlay");
    const box = $("#inspect-box");
    const paperSpineBtn = $("#btn-paper-folio");
    const bookSpineBtn = $("#btn-book-folio");
    const tutorialSpineBtn = $("#btn-tutorial-folio");
    const cardBlog = $("#card-blog");
    if (!overlay || !box || !inspectState.allPosts.length) return;

    const validScope =
      scope === "all" || scope === "books" || scope === "tutorials" ? scope : "papers";
    const defaultTrigger =
      validScope === "books"
        ? bookSpineBtn
        : validScope === "tutorials"
          ? tutorialSpineBtn
          : paperSpineBtn;

    inspectState.token += 1;
    inspectState.open = true;
    inspectState.lastFocus = document.activeElement;
    inspectState.triggerEl = triggerEl || defaultTrigger;
    inspectState.scope = validScope;
    inspectState.query = "";
    const input = $("#inspect-search-input");
    if (input) input.value = "";

    const triggerRect = inspectState.triggerEl ? inspectState.triggerEl.getBoundingClientRect() : null;

    // Pause background WebGL / canvas loops BEFORE laying out and animating FLIP
    document.body.classList.add("inspect-open");
    cardBlog?.classList.add("is-inspecting");
    paperSpineBtn?.setAttribute("aria-expanded", validScope === "papers" ? "true" : "false");
    bookSpineBtn?.setAttribute("aria-expanded", validScope === "books" ? "true" : "false");
    tutorialSpineBtn?.setAttribute("aria-expanded", validScope === "tutorials" ? "true" : "false");
    overlay.hidden = false;

    box.style.transition = "none";
    box.style.transform = "";
    box.style.opacity = "";
    applyInspectFilter({ preserveSlug: false });

    const reduced = prefersReducedMotion();
    if (!reduced && triggerRect && triggerRect.width > 0 && triggerRect.height > 0) {
      const boxRect = box.getBoundingClientRect();
      const dx = triggerRect.left + triggerRect.width / 2 - (boxRect.left + boxRect.width / 2);
      const dy = triggerRect.top + triggerRect.height / 2 - (boxRect.top + boxRect.height / 2);

      box.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.38) rotate(-1.5deg)`;
      box.style.opacity = "0";
      box.offsetWidth; // Force reflow

      overlay.classList.add("open");
      box.style.transition = "transform 300ms cubic-bezier(0.23, 1, 0.32, 1), opacity 200ms ease-out";
      box.style.transform = "translate3d(0, 0, 0) scale(1) rotate(0deg)";
      box.style.opacity = "1";
    } else {
      overlay.classList.add("open");
      box.style.opacity = "1";
    }

    bridge().playPaperRustle();
    if (focusSearch) {
      setTimeout(() => {
        if (inspectState.open) $("#inspect-search-input")?.focus({ preventScroll: true });
      }, 60);
    }
  }

  function closeInspect({ silent = false, immediate = false } = {}) {
    const overlay = $("#paper-inspect-overlay");
    const box = $("#inspect-box");
    const spineBtn = $("#btn-paper-folio");
    const bookSpineBtn = $("#btn-book-folio");
    const tutorialSpineBtn = $("#btn-tutorial-folio");
    const cardBlog = $("#card-blog");
    if (!overlay || !box || !inspectState.open) return;

    const myToken = ++inspectState.token;
    inspectState.open = false;

    document.body.classList.remove("inspect-open");
    cardBlog?.classList.remove("is-inspecting");
    spineBtn?.setAttribute("aria-expanded", "false");
    bookSpineBtn?.setAttribute("aria-expanded", "false");
    tutorialSpineBtn?.setAttribute("aria-expanded", "false");
    overlay.classList.remove("open");

    if (immediate || prefersReducedMotion()) {
      box.style.transition = "none";
      box.style.transform = "";
      box.style.opacity = "";
      overlay.hidden = true;
      return;
    }

    const backEl = inspectState.triggerEl || spineBtn;
    const triggerRect = backEl ? backEl.getBoundingClientRect() : null;
    if (triggerRect && triggerRect.width > 0 && triggerRect.height > 0) {
      const boxRect = box.getBoundingClientRect();
      const dx = triggerRect.left + triggerRect.width / 2 - (boxRect.left + boxRect.width / 2);
      const dy = triggerRect.top + triggerRect.height / 2 - (boxRect.top + boxRect.height / 2);
      box.style.transition = "transform 210ms cubic-bezier(0.23, 1, 0.32, 1), opacity 170ms ease-out";
      box.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.38) rotate(-1.5deg)`;
      box.style.opacity = "0";
    } else {
      box.style.transition = "transform 180ms cubic-bezier(0.23, 1, 0.32, 1), opacity 160ms ease-out";
      box.style.transform = "scale(0.94)";
      box.style.opacity = "0";
    }

    if (!silent) {
      bridge().playClick(500);
    }

    setTimeout(() => {
      if (inspectState.token !== myToken) return;
      overlay.hidden = true;
      box.style.transition = "none";
      box.style.transform = "";
      box.style.opacity = "";
      try {
        (inspectState.lastFocus || spineBtn)?.focus({ preventScroll: true });
      } catch {}
    }, 220);
  }

  function syncInspectLabels() {
    const isZh = lang() === "zh";
    const paperCount = inspectState.paperPosts.length;
    const bookCount = inspectState.bookPosts.length;
    const tutorialCount = inspectState.tutorialPosts.length;
    const allCount = inspectState.allPosts.length;
    const spineBtn = $("#btn-paper-folio");
    const spineLabel = $("#folio-spine-label");
    if (spineLabel) {
      spineLabel.textContent = `${isZh ? "论文匣" : "PAPERS"} · ${paperCount}`;
    }
    if (spineBtn) {
      spineBtn.hidden = paperCount === 0;
      spineBtn.title = isZh ? "取出论文匣检视" : "Inspect Paper Archive";
    }
    const bookSpineBtn = $("#btn-book-folio");
    const bookSpineLabel = $("#book-spine-label");
    if (bookSpineLabel) {
      bookSpineLabel.textContent = `${isZh ? "书籍" : "BOOKS"} · ${bookCount}`;
    }
    if (bookSpineBtn) {
      bookSpineBtn.hidden = bookCount === 0;
      bookSpineBtn.title = isZh ? "取出书籍检视" : "Inspect Books";
    }
    const tutorialSpineBtn = $("#btn-tutorial-folio");
    const tutorialSpineLabel = $("#tutorial-spine-label");
    if (tutorialSpineLabel) {
      tutorialSpineLabel.textContent = `${isZh ? "教程" : "TUTORIALS"} · ${tutorialCount}`;
    }
    if (tutorialSpineBtn) {
      tutorialSpineBtn.hidden = tutorialCount === 0;
      tutorialSpineBtn.title = isZh ? "取出实战教程检视" : "Inspect Tutorials";
    }
    const shelfSearchBtn = $("#btn-shelf-search");
    if (shelfSearchBtn) {
      shelfSearchBtn.title = isZh ? "搜索全部文章 ( / )" : "Search all posts ( / )";
    }
    if ($("#inspect-hud-title")) {
      $("#inspect-hud-title").textContent =
        inspectState.scope === "papers"
          ? isZh ? "检视 · 论文匣" : "INSPECT · PAPER ARCHIVE"
          : inspectState.scope === "books"
            ? isZh ? "检视 · 书籍" : "INSPECT · BOOKS"
            : inspectState.scope === "tutorials"
              ? isZh ? "检视 · 实战教程" : "INSPECT · TUTORIALS"
              : isZh ? "检视 · 全部文章" : "INSPECT · ALL ESSAYS";
    }
    if ($("#inspect-close-label")) {
      $("#inspect-close-label").textContent = isZh ? "放回书架" : "Return";
    }
    if ($("#btn-scope-papers")) {
      $("#btn-scope-papers").textContent = `${isZh ? "论文匣" : "Papers"} · ${paperCount}`;
    }
    if ($("#btn-scope-books")) {
      $("#btn-scope-books").hidden = bookCount === 0;
      $("#btn-scope-books").textContent = `${isZh ? "书籍" : "Books"} · ${bookCount}`;
    }
    if ($("#btn-scope-tutorials")) {
      $("#btn-scope-tutorials").hidden = tutorialCount === 0;
      $("#btn-scope-tutorials").textContent = `${isZh ? "教程" : "Tutorials"} · ${tutorialCount}`;
    }
    if ($("#btn-scope-all")) {
      $("#btn-scope-all").textContent = `${isZh ? "全部" : "All"} · ${allCount}`;
    }
    const searchInput = $("#inspect-search-input");
    if (searchInput) {
      searchInput.placeholder = isZh
        ? "搜索标题、分类、关键词…"
        : "Search titles, tags, notes…";
    }
    const resetBtn = $("#btn-inspect-reset-q");
    if (resetBtn) {
      resetBtn.textContent = isZh ? "清空检索" : "Clear Search";
    }
    if ($("#inspect-hints")) {
      $("#inspect-hints").textContent = isZh
        ? "[/] 搜索  ·  [← → / 滚轮] 翻选  ·  [拖动] 拨动  ·  [ENTER] 拆阅  ·  [ESC] 放回"
        : "[/] Search  ·  [← → / SCROLL] Browse  ·  [DRAG] Flick  ·  [ENTER] Read  ·  [ESC] Return";
    }
  }

  function renderBlogList() {
    const posts = getPosts().map((p) => ({ ...p, _haystack: buildSearchHaystack(p) }));
    const mainPosts = posts.filter(
      (p) => p.shelf !== "papers" && p.shelf !== "books" && p.shelf !== "tutorials",
    );
    const paperPosts = posts.filter((p) => p.shelf === "papers");
    const bookPosts = posts.filter((p) => p.shelf === "books");
    const tutorialPosts = posts.filter((p) => p.shelf === "tutorials");
    const listEl = $("#blog-list");
    const labelEl = $("#label-blog");
    if (!listEl) return;

    const isZh = lang() === "zh";
    if (labelEl) {
      labelEl.textContent = `${isZh ? "博客橱窗" : "Blog Shelf"} · ${mainPosts.length}`;
    }

    listEl.innerHTML = buildShelfBaysHtml(mainPosts, 3);
    bindShelfLinks(listEl);

    inspectState.allPosts = posts;
    inspectState.paperPosts = paperPosts;
    inspectState.bookPosts = bookPosts;
    inspectState.tutorialPosts = tutorialPosts;
    syncInspectLabels();
    renderInspectCardsPool();

    requestAnimationFrame(syncShelfScrollButtons);
  }

  /* ========================================================================
     2. Markdown + KaTeX + Syntax Highlighting (for .md posts)
     ======================================================================== */
  function highlightCode(code, langHint) {
    const escaped = escHtml(code);
    const l = String(langHint || "").toLowerCase();
    if (!l || l === "text" || l === "txt" || l === "plain") return escaped;

    const stash = [];
    const keep = (html) => {
      const id = `\x00TOK${stash.length}\x00`;
      stash.push(html);
      return id;
    };

    let out = escaped;
    if (["python", "py", "bash", "sh", "zsh", "yaml", "yml", "toml"].includes(l)) {
      out = out.replace(/(#[^\n]*)/g, (m) => keep(`<span class="tok-com">${m}</span>`));
    } else {
      out = out.replace(/(\/\*[\s\S]*?\*\/|\/\/[^\n]*)/g, (m) => keep(`<span class="tok-com">${m}</span>`));
    }
    out = out.replace(/(&quot;(?:\\.|[^&]|&(?!quot;))*?&quot;|'(?:\\.|[^'])*?'|`(?:\\.|[^`])*?`)/g, (m) =>
      keep(`<span class="tok-str">${m}</span>`)
    );
    const kw =
      "fn|let|mut|pub|struct|enum|impl|trait|match|def|class|function|const|var|return|if|elif|else|for|in|while|import|from|as|with|try|except|catch|finally|async|await|true|false|True|False|None|null|undefined";
    out = out.replace(new RegExp(`\\b(${kw})\\b`, "g"), '<span class="tok-kw">$1</span>');
    out = out.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    return out.replace(/\x00TOK(\d+)\x00/g, (_, idx) => stash[Number(idx)] || "");
  }

  let mdLibsPromise = null;
  function ensureMarkdownLibs() {
    if (mdLibsPromise) return mdLibsPromise;
    const loadScript = (src) =>
      new Promise((resolve) => {
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        s.onload = resolve;
        s.onerror = resolve;
        document.head.appendChild(s);
      });
    const loadCss = (href) => {
      if (document.querySelector(`link[href="${href}"]`)) return;
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = href;
      document.head.appendChild(l);
    };
    loadCss("https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css");
    mdLibsPromise = Promise.all([
      window.marked ? Promise.resolve() : loadScript("https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"),
      window.katex ? Promise.resolve() : loadScript("https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"),
    ]);
    return mdLibsPromise;
  }

  function renderMarkdownWithMath(rawMd) {
    let md = String(rawMd || "").replace(/^---\s*\n[\s\S]*?\n---\s*\n?/, "");
    const codeStash = [];
    const mathStash = [];

    md = md.replace(/```[\s\S]*?```/g, (m) => {
      const id = `@@DZCODE_${codeStash.length}@@`;
      codeStash.push(m);
      return id;
    });
    md = md.replace(/`[^`\n]+`/g, (m) => {
      const id = `@@DZCODE_${codeStash.length}@@`;
      codeStash.push(m);
      return id;
    });
    md = md.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => {
      const id = `@@DZMATH_${mathStash.length}@@`;
      mathStash.push({ expr: expr.trim(), display: true });
      return `\n\n${id}\n\n`;
    });
    md = md.replace(/(^|[^\\$])\$([^\s$](?:[^$\n]*?[^\s$])?)\$(?!\d)/g, (full, prefix, expr) => {
      if (/^\d+(?:[.,]\d+)?$/.test(expr.trim())) return full;
      const id = `@@DZMATH_${mathStash.length}@@`;
      mathStash.push({ expr: expr.trim(), display: false });
      return `${prefix}${id}`;
    });
    md = md.replace(/@@DZCODE_(\d+)@@/g, (_, i) => codeStash[Number(i)] || "");

    let html =
      window.marked && typeof window.marked.parse === "function"
        ? window.marked.parse(md, { gfm: true, breaks: false })
        : `<p>${escHtml(md).replace(/\n\n+/g, "</p><p>")}</p>`;

    return html.replace(/<p>\s*@@DZMATH_(\d+)@@\s*<\/p>|@@DZMATH_(\d+)@@/g, (_, dIdx, iIdx) => {
      const item = mathStash[Number(dIdx ?? iIdx)];
      if (!item) return "";
      if (window.katex && typeof window.katex.renderToString === "function") {
        try {
          return window.katex.renderToString(item.expr, { displayMode: item.display, throwOnError: false, strict: false });
        } catch {}
      }
      return `<code>${escHtml(item.expr)}</code>`;
    });
  }

  function enhanceArticleDOM(container, mdFilePath) {
    const baseDir = mdFilePath ? mdFilePath.replace(/[^/]+$/, "") : "";

    $$("img", container).forEach((img) => {
      const rawSrc = img.getAttribute("src") || "";
      if (rawSrc && !/^(?:https?:|\/|data:|#)/i.test(rawSrc)) {
        img.src = baseDir + rawSrc.replace(/^\.\//, "");
      }
      img.loading = "lazy";
      const alt = (img.getAttribute("alt") || "").trim();
      const parent = img.parentElement;
      if (parent && parent.tagName === "P" && parent.childNodes.length === 1 && alt) {
        const fig = document.createElement("figure");
        const cap = document.createElement("figcaption");
        cap.textContent = alt;
        parent.replaceWith(fig);
        fig.appendChild(img);
        fig.appendChild(cap);
      }
      img.addEventListener("click", () => {
        $("#blog-lightbox-img").src = img.src;
        $("#blog-lightbox-cap").textContent = alt;
        $("#blog-lightbox").hidden = false;
      });
    });

    $$("a", container).forEach((a) => {
      if (/^https?:/i.test(a.getAttribute("href") || "")) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
    });

    const calloutLabels = {
      NOTE: { icon: "ⓘ", zh: "说明", en: "NOTE" },
      TIP: { icon: "✦", zh: "提示", en: "TIP" },
      IMPORTANT: { icon: "◆", zh: "要点", en: "IMPORTANT" },
      WARNING: { icon: "▲", zh: "注意", en: "WARNING" },
      CAUTION: { icon: "!", zh: "警示", en: "CAUTION" },
    };
    $$("blockquote", container).forEach((bq) => {
      const firstP = bq.querySelector("p");
      if (!firstP) return;
      const m = firstP.innerHTML.match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(?:<br\s*\/?>|\n)?([\s\S]*)/i);
      if (!m) return;
      const kind = m[1].toUpperCase();
      const meta = calloutLabels[kind];
      const box = document.createElement("div");
      box.className = `article-callout is-${kind.toLowerCase()}`;
      const title = document.createElement("div");
      title.className = "article-callout-title";
      title.textContent = `${meta.icon} ${lang() === "zh" ? meta.zh : meta.en}`;
      box.appendChild(title);
      if (m[2].trim()) firstP.innerHTML = m[2].trim();
      else firstP.remove();
      while (bq.firstChild) box.appendChild(bq.firstChild);
      bq.replaceWith(box);
    });

    $$("table", container).forEach((tbl) => {
      const wrap = document.createElement("div");
      wrap.className = "table-scroll-wrap";
      tbl.replaceWith(wrap);
      wrap.appendChild(tbl);
    });

    $$("pre > code", container).forEach((codeEl) => {
      const pre = codeEl.parentElement;
      const m = (codeEl.className || "").match(/language-([\w-]+)/);
      const codeLang = m ? m[1] : "text";
      const rawCode = codeEl.textContent || "";
      codeEl.innerHTML = highlightCode(rawCode, codeLang);

      const wrap = document.createElement("div");
      wrap.className = "code-block-wrap";
      const head = document.createElement("div");
      head.className = "code-block-head";
      head.innerHTML = `<span>${escHtml(codeLang.toUpperCase())}</span>`;
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "code-copy-btn";
      copyBtn.textContent = loc(UI.copyCode);
      copyBtn.addEventListener("click", () => {
        bridge().copyText(rawCode, loc(UI.copiedCode));
        copyBtn.textContent = loc(UI.copiedCode);
        setTimeout(() => (copyBtn.textContent = loc(UI.copyCode)), 1500);
      });
      head.appendChild(copyBtn);
      pre.replaceWith(wrap);
      wrap.appendChild(head);
      wrap.appendChild(pre);
    });

    const used = new Set();
    const headings = [];
    $$("h2, h3", container).forEach((h, idx) => {
      const txt = h.textContent.trim();
      let id = txt.toLowerCase().replace(/[^\w\u4e00-\u9fff-]+/g, "-").replace(/^-+|-+$/g, "") || `sec-${idx + 1}`;
      if (used.has(id)) id = `${id}-${idx + 1}`;
      used.add(id);
      h.id = id;
      headings.push({ id, text: txt, depth: Number(h.tagName.slice(1)), el: h });
      const anchor = document.createElement("a");
      anchor.className = "heading-anchor";
      anchor.href = `#${id}`;
      anchor.textContent = "#";
      anchor.addEventListener("click", (e) => {
        e.preventDefault();
        h.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      h.appendChild(anchor);
    });
    return headings;
  }

  /* ========================================================================
     3. Reader Overlay Control
     ======================================================================== */
  function syncChrome() {
    const post = getPosts().find((p) => p.slug === blogState.activeSlug);
    $("#blog-back-desk-label").textContent = loc(UI.desk);
    $("#blog-copy-link-label").textContent = loc(UI.copyLink);
    $("#blog-toc-title").textContent = loc(UI.tocTitle);
    if ($("#blog-standalone-label")) $("#blog-standalone-label").textContent = loc(UI.fullTab);
    $("#btn-blog-light").textContent = bridge().getLight() === "day" ? "☀" : "☾";

    const isPost = blogState.openMode === "post" && !!post;
    $("#btn-blog-copy-link").hidden = !isPost;

    const standaloneBtn = $("#btn-blog-open-standalone");
    if (standaloneBtn) {
      const resolvedFile = isPost ? resolvePostFile(post, blogState.activePostLang) : "";
      const isHtml = isPost && post.type === "html" && !!resolvedFile;
      standaloneBtn.hidden = !isHtml;
      if (isHtml) standaloneBtn.href = resolvedFile;
    }

    const postLangBtn = $("#btn-blog-post-lang");
    if (postLangBtn) {
      const hasBi = isPost && typeof post.file === "object" && post.file.zh && post.file.en;
      postLangBtn.hidden = !hasBi;
      if (hasBi) {
        postLangBtn.textContent = blogState.activePostLang === "zh" ? UI.switchPostLang.zh : UI.switchPostLang.en;
      }
    }
  }

  function showOverlay() {
    const overlay = $("#blog-overlay");
    if (!blogState.openMode) blogState.lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add("blog-open");
    requestAnimationFrame(() => overlay.classList.add("open"));
  }

  function closeOverlay(pushUrl = true) {
    const overlay = $("#blog-overlay");
    if (overlay.hidden) return;
    overlay.classList.remove("open");
    document.body.classList.remove("blog-open");
    blogState.openMode = null;
    blogState.activeSlug = null;
    $("#blog-progress").style.width = "0%";
    $("#blog-chrome-crumb").classList.remove("visible");

    const profile = window.DESK_DATA?.profile;
    if (profile) document.title = lang() === "zh" ? profile.titleZh : profile.titleEn;

    if (pushUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete("post");
      url.searchParams.delete("blog");
      history.pushState({}, "", url.pathname + (url.search ? url.search : ""));
    }

    setTimeout(() => {
      if (!blogState.openMode) {
        overlay.hidden = true;
        $("#blog-sheet")?.classList.remove("is-interactive");
        clearBlogIframe();
      }
    }, 200);

    try { blogState.lastFocus?.focus({ preventScroll: true }); } catch {}
    bridge().playPaperRustle();
  }

  function clearBlogIframe() {
    const wrap = $("#blog-iframe-view");
    if (wrap) wrap.replaceChildren();
  }

  function mountBlogIframe(url, titleText) {
    const wrap = $("#blog-iframe-view");
    if (!wrap) return;
    // Create a fresh <iframe> and set src BEFORE DOM insertion so its initial
    // navigation never pushes an extra about:blank/iframe entry into browser history.
    const frame = document.createElement("iframe");
    frame.id = "blog-iframe";
    frame.title = titleText || "Interactive Article";
    frame.src = url;
    wrap.replaceChildren(frame);
  }

  async function openPost(slug, opts = {}) {
    const { pushUrl = true, postLang = null } = opts;
    const posts = getPosts();
    const idx = posts.findIndex((p) => p.slug === slug);
    if (idx === -1) return;

    const post = posts[idx];
    const resolvedLang =
      postLang ||
      (typeof post.file === "object" && post.file[lang()] ? lang() : post.lang === "en" ? "en" : lang());

    blogState.openMode = "post";
    blogState.activeSlug = slug;
    blogState.activePostLang = resolvedLang;

    showOverlay();
    syncChrome();

    const titleText = loc(post.title, resolvedLang);
    const subText = loc(post.subtitle, resolvedLang);
    document.title = `${titleText} · ${lang() === "zh" ? "董喆" : "Zhe Dong"}`;

    if (pushUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete("blog");
      url.searchParams.set("post", slug);
      history.pushState({ slug }, "", url.pathname + url.search);
    }

    bridge().playPaperRustle();

    // Interactive standalone HTML post (supports single file or bilingual { zh, en })
    const htmlFilePath = resolvePostFile(post, resolvedLang);
    if (post.type === "html" && htmlFilePath) {
      $("#blog-sheet").classList.add("is-interactive");
      $("#blog-body-scroll").hidden = true;
      $("#blog-iframe-view").hidden = false;
      $("#blog-progress").style.width = "0%";
      $("#blog-chrome-crumb").textContent = titleText;
      $("#blog-chrome-crumb").classList.add("visible");
      mountBlogIframe(
        `${htmlFilePath}?theme=${bridge().getLight() === "night" ? "dark" : "light"}`,
        titleText
      );
      return;
    }

    // Markdown essay
    $("#blog-sheet").classList.remove("is-interactive");
    $("#blog-iframe-view").hidden = true;
    clearBlogIframe();
    $("#blog-body-scroll").hidden = false;
    $("#blog-reader-view").hidden = false;
    $("#blog-body-scroll").scrollTop = 0;
    $("#blog-progress").style.width = "0%";
    $("#blog-chrome-crumb").textContent = titleText;
    $("#blog-chrome-crumb").classList.remove("visible");

    const filePath =
      typeof post.file === "string"
        ? post.file
        : post.file?.[resolvedLang] || post.file?.zh || post.file?.en || "";

    let md = "";
    let loadErr = false;
    try {
      const fetchMd = blogState.cache.has(filePath)
        ? Promise.resolve(blogState.cache.get(filePath))
        : fetch(`${filePath}?v=1`).then((res) => {
            if (!res.ok) throw new Error(res.status);
            return res.text();
          });
      const [fetched] = await Promise.all([fetchMd, ensureMarkdownLibs()]);
      md = fetched;
      blogState.cache.set(filePath, md);
    } catch {
      loadErr = true;
    }

    if (blogState.openMode !== "post" || blogState.activeSlug !== slug) return;

    const prevPost = posts[idx + 1] || null;
    const nextPost = posts[idx - 1] || null;
    const articleEl = $("#blog-article");

    articleEl.innerHTML = `
      <header class="article-masthead">
        <div class="article-kicker-row mono">
          <span>${escHtml(loc(post.category, resolvedLang))}</span>
          <span>·</span>
          <span>${escHtml(String(post.date || "").slice(0, 10))}</span>
        </div>
        <h1 class="article-title" id="blog-reader-title">${escHtml(titleText)}</h1>
        ${subText ? `<p class="article-subtitle">${escHtml(subText)}</p>` : ""}
        <div class="article-hero-plate">${buildAnthropicCoverHtml(post)}</div>
      </header>
      <details class="article-mobile-toc" id="article-mobile-toc">
        <summary>${escHtml(loc(UI.tocTitle))}</summary>
        <ul id="article-mobile-toc-list"></ul>
      </details>
      <div class="article-prose" id="article-prose">${
        loadErr ? `<p>${escHtml(loc(UI.loadError))}</p>` : renderMarkdownWithMath(md)
      }</div>
      ${
        prevPost || nextPost
          ? `<footer class="article-footer"><nav class="article-nav-grid">
              ${
                prevPost
                  ? `<button class="article-nav-card prev" type="button" data-jump-post="${escHtml(prevPost.slug)}"><span class="article-nav-dir mono">← ${escHtml(loc(UI.prevPost))}</span><span class="article-nav-title">${escHtml(loc(prevPost.title))}</span></button>`
                  : `<div></div>`
              }
              ${
                nextPost
                  ? `<button class="article-nav-card next" type="button" data-jump-post="${escHtml(nextPost.slug)}"><span class="article-nav-dir mono">${escHtml(loc(UI.nextPost))} →</span><span class="article-nav-title">${escHtml(loc(nextPost.title))}</span></button>`
                  : `<div></div>`
              }
            </nav></footer>`
          : ""
      }
    `;

    const headings = enhanceArticleDOM($("#article-prose", articleEl), filePath);
    blogState.headings = headings;

    const tocNav = $("#blog-toc-nav");
    const tocRail = $("#blog-toc-rail");
    if (headings.length >= 2) {
      tocRail.hidden = false;
      tocNav.innerHTML = headings
        .map((h, i) => `<a class="toc-link depth-${h.depth} ${i === 0 ? "active" : ""}" href="#${escHtml(h.id)}" data-toc-id="${escHtml(h.id)}">${escHtml(h.text)}</a>`)
        .join("");
      const mobToc = $("#article-mobile-toc", articleEl);
      const mobList = $("#article-mobile-toc-list", articleEl);
      if (mobToc && mobList) {
        mobToc.classList.add("has-items");
        mobList.innerHTML = headings.map((h) => `<li><a href="#${escHtml(h.id)}" data-toc-id="${escHtml(h.id)}">${escHtml(h.text)}</a></li>`).join("");
      }
      $$("[data-toc-id]", $("#blog-overlay")).forEach((a) => {
        a.addEventListener("click", (e) => {
          e.preventDefault();
          document.getElementById(a.dataset.tocId)?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
    } else {
      tocRail.hidden = true;
    }

    $$("[data-jump-post]", articleEl).forEach((btn) => {
      btn.addEventListener("click", () => openPost(btn.dataset.jumpPost));
    });
  }

  function handleScroll() {
    const scroller = $("#blog-body-scroll");
    if (blogState.openMode !== "post" || scroller.hidden) return;
    const max = scroller.scrollHeight - scroller.clientHeight;
    $("#blog-progress").style.width = `${max > 0 ? Math.min(100, (scroller.scrollTop / max) * 100).toFixed(1) : 0}%`;
    $("#blog-chrome-crumb").classList.toggle("visible", scroller.scrollTop > 130);

    if (blogState.headings.length) {
      const top = scroller.getBoundingClientRect().top;
      let activeId = blogState.headings[0].id;
      for (const h of blogState.headings) {
        if (h.el.getBoundingClientRect().top - top <= 110) activeId = h.id;
        else break;
      }
      $$("#blog-toc-nav .toc-link").forEach((l) => l.classList.toggle("active", l.dataset.tocId === activeId));
    }
  }

  function initBlog() {
    renderBlogList();
    syncChrome();

    const shelfList = $("#blog-list");
    shelfList?.addEventListener("scroll", syncShelfScrollButtons, { passive: true });
    $("#btn-shelf-up")?.addEventListener("click", (e) => {
      e.stopPropagation();
      shelfList?.scrollBy({ top: -220, behavior: "smooth" });
      bridge().playClick(760);
    });
    $("#btn-shelf-down")?.addEventListener("click", (e) => {
      e.stopPropagation();
      shelfList?.scrollBy({ top: 220, behavior: "smooth" });
      bridge().playClick(700);
    });

    // Paper & Books Folio Inspect Mode triggers, search & interactions
    $("#btn-paper-folio")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openInspect({ scope: "papers", focusSearch: false, triggerEl: e.currentTarget });
    });
    $("#btn-book-folio")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openInspect({ scope: "books", focusSearch: false, triggerEl: e.currentTarget });
    });
    $("#btn-tutorial-folio")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openInspect({ scope: "tutorials", focusSearch: false, triggerEl: e.currentTarget });
    });
    $("#btn-shelf-search")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openInspect({ scope: "all", focusSearch: true, triggerEl: e.currentTarget });
    });
    $("#btn-inspect-close")?.addEventListener("click", () => closeInspect());
    $("#inspect-backdrop")?.addEventListener("click", () => closeInspect());
    $("#btn-inspect-prev")?.addEventListener("click", (e) => {
      e.stopPropagation();
      selectInspectIndex(inspectState.index - 1);
    });
    $("#btn-inspect-next")?.addEventListener("click", (e) => {
      e.stopPropagation();
      selectInspectIndex(inspectState.index + 1);
    });
    $("#btn-scope-papers")?.addEventListener("click", () => setInspectScope("papers"));
    $("#btn-scope-books")?.addEventListener("click", () => setInspectScope("books"));
    $("#btn-scope-tutorials")?.addEventListener("click", () => setInspectScope("tutorials"));
    $("#btn-scope-all")?.addEventListener("click", () => setInspectScope("all"));

    const searchInput = $("#inspect-search-input");
    searchInput?.addEventListener("input", (e) => {
      setInspectQuery(e.target.value);
    });
    $("#btn-inspect-clear")?.addEventListener("click", () => {
      setInspectQuery("");
      searchInput?.focus({ preventScroll: true });
    });
    $("#btn-inspect-reset-q")?.addEventListener("click", () => {
      setInspectQuery("");
      searchInput?.focus({ preventScroll: true });
    });
    $("#btn-inspect-switch-all")?.addEventListener("click", () => {
      setInspectScope("all");
    });

    const inspectOverlay = $("#paper-inspect-overlay");
    const inspectStage = $("#inspect-stage");
    inspectOverlay?.addEventListener(
      "wheel",
      (e) => {
        if (!inspectState.open) return;
        e.preventDefault();
        const now = performance.now();
        if (now < inspectState.wheelLockUntil) return;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(delta) < 5) return;
        inspectState.wheelLockUntil = now + 110;
        selectInspectIndex(inspectState.index + (delta > 0 ? 1 : -1));
      },
      { passive: false }
    );

    // Horizontal drag / touch swipe flick across the 3D deck
    inspectStage?.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, input")) return;
      inspectState.dragStartX = e.clientX;
      inspectState.dragDeltaX = 0;
      inspectState.dragged = false;
    });
    window.addEventListener("pointermove", (e) => {
      if (inspectState.dragStartX === null) return;
      inspectState.dragDeltaX = e.clientX - inspectState.dragStartX;
      if (Math.abs(inspectState.dragDeltaX) > 10) {
        inspectState.dragged = true;
      }
    });
    window.addEventListener("pointerup", () => {
      if (inspectState.dragStartX === null) return;
      const dx = inspectState.dragDeltaX;
      inspectState.dragStartX = null;
      inspectState.dragDeltaX = 0;
      if (Math.abs(dx) > 40) {
        selectInspectIndex(inspectState.index + (dx < 0 ? 1 : -1));
      }
      setTimeout(() => {
        inspectState.dragged = false;
      }, 40);
    });

    window.addEventListener("resize", () => {
      if (inspectState.open) layoutInspectDeck();
    });

    $("#btn-blog-close")?.addEventListener("click", () => closeOverlay(true));
    $("#btn-blog-x")?.addEventListener("click", () => closeOverlay(true));
    $("#blog-backdrop")?.addEventListener("click", () => closeOverlay(true));
    $("#btn-blog-copy-link")?.addEventListener("click", () => bridge().copyText(window.location.href, loc(UI.copiedLink)));
    $("#btn-blog-light")?.addEventListener("click", () => bridge().toggleLight());
    $("#btn-blog-post-lang")?.addEventListener("click", () => {
      if (blogState.openMode === "post" && blogState.activeSlug) {
        openPost(blogState.activeSlug, { pushUrl: false, postLang: blogState.activePostLang === "zh" ? "en" : "zh" });
      }
    });
    $("#blog-body-scroll")?.addEventListener("scroll", handleScroll, { passive: true });
    $("#blog-lightbox")?.addEventListener("click", () => ($("#blog-lightbox").hidden = true));

    window.addEventListener("keydown", (e) => {
      if (!$("#blog-lightbox").hidden && e.key === "Escape") {
        $("#blog-lightbox").hidden = true;
        return;
      }
      if (blogState.openMode && e.key === "Escape") {
        e.preventDefault();
        closeOverlay(true);
        return;
      }
      const inEditable =
        document.activeElement &&
        /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);

      // Desk-level instant search shortcut: "/" or Cmd/Ctrl+K
      if (!blogState.openMode && !inspectState.open) {
        if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          openInspect({ scope: "all", focusSearch: true, triggerEl: $("#btn-shelf-search") });
          return;
        }
        if (e.key === "/" && !inEditable && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          openInspect({ scope: "all", focusSearch: true, triggerEl: $("#btn-shelf-search") });
          return;
        }
        return;
      }

      if (!blogState.openMode && inspectState.open) {
        if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          $("#inspect-search-input")?.focus({ preventScroll: true });
          $("#inspect-search-input")?.select();
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          if (inspectState.query.trim()) {
            setInspectQuery("");
            $("#inspect-search-input")?.blur();
          } else {
            closeInspect();
          }
          return;
        }
        if (inEditable) {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            selectInspectIndex(inspectState.index + 1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            selectInspectIndex(inspectState.index - 1);
          } else if (e.key === "Enter") {
            const activePost = inspectState.filteredPosts[inspectState.index];
            if (activePost) {
              e.preventDefault();
              closeInspect({ silent: true, immediate: true });
              openPost(activePost.slug);
            }
          }
          return;
        }
        if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          $("#inspect-search-input")?.focus({ preventScroll: true });
          return;
        }
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          e.preventDefault();
          selectInspectIndex(inspectState.index - 1);
        } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          e.preventDefault();
          selectInspectIndex(inspectState.index + 1);
        } else if (e.key === "Home") {
          e.preventDefault();
          selectInspectIndex(0);
        } else if (e.key === "End") {
          e.preventDefault();
          selectInspectIndex(inspectState.filteredPosts.length - 1);
        } else if (e.key === "Enter" || e.key === " ") {
          const activePost = inspectState.filteredPosts[inspectState.index];
          if (activePost) {
            e.preventDefault();
            closeInspect({ silent: true, immediate: true });
            openPost(activePost.slug);
          }
        } else if (/^[1-9]$/.test(e.key)) {
          const idx = Number(e.key) - 1;
          if (idx < inspectState.filteredPosts.length) {
            e.preventDefault();
            selectInspectIndex(idx);
          }
        }
      }
    });

    window.addEventListener("dz-lang-change", () => {
      renderBlogList();
      syncChrome();
      if (blogState.openMode === "post" && blogState.activeSlug) {
        openPost(blogState.activeSlug, { pushUrl: false });
      }
    });

    window.addEventListener("dz-light-change", () => {
      syncChrome();
      const frame = $("#blog-iframe");
      if (frame && !$("#blog-iframe-view").hidden && frame.contentWindow) {
        frame.contentWindow.postMessage({ type: "dz-theme", light: bridge().getLight() }, "*");
      }
    });

    window.addEventListener("message", (e) => {
      if (e.data && e.data.type === "dz-close-reader" && blogState.openMode) closeOverlay(true);
    });

    window.addEventListener("popstate", () => {
      const slug = new URLSearchParams(window.location.search).get("post");
      if (slug) openPost(slug, { pushUrl: false });
      else closeOverlay(false);
    });

    const initialSlug = new URLSearchParams(window.location.search).get("post");
    if (initialSlug) openPost(initialSlug, { pushUrl: false });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initBlog);
  else initBlog();
})();
