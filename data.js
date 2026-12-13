/**
 * Zhe Dong (dongZheX.github.io) — Researcher's Tactile Desk Dataset
 * All project descriptions grounded directly in each repository's real README.
 * Full ZH / EN bilingual parity. Zero job-seeking signals, zero internal details.
 */

window.DESK_DATA = {
  profile: {
    titleZh: "董喆 · Zhe Dong",
    titleEn: "Zhe Dong · 董喆",
    nameZh: "董喆",
    nameEn: "Zhe Dong",
    handle: "dongZheX",
    email: "dongzheee@gmail.com",
    github: "https://github.com/dongZheX",
    scholar: "https://scholar.google.com/citations?user=1BHopqAAAAAJ&hl=zh-CN",
    avatar: "assets/avatar.webp",
    bio: {
      zh: "做多模态大模型。业余用 Rust 和 TypeScript 写自己每天用得上的小工具，最近在琢磨 Computer-Use。",
      en: "Working on multimodal models. Building Rust and TypeScript tools I actually use every day, lately exploring Computer-Use.",
    },
    nowTitle: { zh: "最近在折腾", en: "Lately" },
    nowItems: [
      {
        zh: "关注 Computer-Use 方向的全自动 Query 合成与 GUI Grounding 研究",
        en: "Researching automated query synthesis and GUI grounding for Computer-Use agents",
      },
      {
        zh: "研究思维链（CoT）改写：简洁性改写与修正性改写",
        en: "Researching Chain-of-Thought (CoT) rewriting: conciseness & corrective rewriting",
      },
      {
        zh: "业余维护 Orrery、OrbitTerm、MacPulse 与 llm-dna 等开源工具",
        en: "Maintaining open-source tools including Orrery, OrbitTerm, MacPulse, and llm-dna",
      },
    ],
    location: { zh: "BEIJING · 北京", en: "BEIJING, CHINA" },
  },

  ui: {
    tidy: { zh: "整理桌面", en: "Tidy Desk" },
    scatter: { zh: "随意摊开", en: "Scatter" },
    climbBtn: { zh: "越障攀登", en: "Climb Desk" },
    climbExit: { zh: "收起小人", en: "Exit Climb" },
    loupeBtn: { zh: "透视镜", en: "Loupe" },
    planeBtn: { zh: "放纸飞机", en: "Fly Plane" },
    scenes: {
      board: { zh: "黑板", en: "Board" },
      gta6: { zh: "GTA 6", en: "GTA 6" },
      tokyo: { zh: "外滩", en: "Bund" },
      kyoto: { zh: "京都", en: "Kyoto" },
      orbit: { zh: "轨道", en: "Orbit" },
    },
    breakOut: { zh: "跳出屏幕玩", en: "Break Out" },
    climbControls: {
      zh: "A/D 或 ←→ 移动 · Space 二段跳 · 拖动卡片/直尺搭台阶",
      en: "A/D or ←→ Move · Space Double-Jump · Drag cards & ruler as stairs",
    },
    caffeineBoost: { zh: "浓缩咖啡弹射!", en: "ESPRESSO BOOST!" },
    summitReached: { zh: "登顶! 更高处见", en: "SUMMIT! HIGHER!" },
    flip: { zh: "翻面", en: "Flip" },
    back: { zh: "正面", en: "Front" },
    dropHint: { zh: "拖入下方卡带，或直接点击屏幕互动", en: "Drop a cartridge below, or click the screen" },
    releaseHint: { zh: "松手装入卡带", en: "Release to insert" },
    eject: { zh: "弹出", en: "Eject" },
    openRepo: { zh: "打开 GitHub", en: "Open GitHub" },
    copiedEmail: { zh: "已复制邮箱", en: "Email copied" },
    copiedBib: { zh: "已复制 BibTeX", en: "BibTeX copied" },
    papersLabel: { zh: "论文", en: "Papers" },
    blogLabel: { zh: "博客橱窗", en: "Blog Shelf" },
    journeyLabel: { zh: "经历", en: "Background" },
    directionsLabel: { zh: "研究方向", en: "Research" },
    interestsLabel: { zh: "喜好", en: "Interests" },
    arcadeLabel: { zh: "游戏卡带", en: "ARCADE" },
    ossLabel: { zh: "开源项目卡带", en: "OPEN SOURCE CARTRIDGES" },
    vellumTag: { zh: "硫酸纸便签", en: "VELLUM NOTE" },
    doodleLabel: { zh: "随手画", en: "Scratchpad" },
    doodleClear: { zh: "清空", en: "Clear" },
    monitorIdle: { zh: "未插入卡带", en: "NO CARTRIDGE" },
    sipMsg: { zh: "喝了一口热美式", en: "Took a sip of espresso" },
    refillMsg: { zh: "续满了一杯热美式", en: "Refilled fresh espresso" },
    cupTitle: { zh: "点击喝一口 · 拖拽移动", en: "Click to sip · Drag to move" },
    rulerTitle: { zh: "拖拽移动 · 点击旋转", en: "Drag to move · Click to rotate" },
    sfxTitle: { zh: "纸张与卡带微音效", en: "Tactile paper & click audio" },
    lightTitle: { zh: "白昼窗光 / 深夜台灯", en: "Daylight / Night desk lamp" },
  },

  journey: [
    {
      period: "2023 —",
      place: { zh: "百度", en: "Baidu" },
      note: { zh: "多模态大模型研究", en: "Multimodal AI Research" },
      current: true,
    },
    {
      period: "2020 — 22",
      place: { zh: "天津大学", en: "Tianjin Univ." },
      note: { zh: "计算机科学与技术 · 硕士", en: "M.S. Computer Science" },
    },
    {
      period: "2016 — 20",
      place: { zh: "山东大学", en: "Shandong Univ." },
      note: { zh: "软件工程 · 学士", en: "B.Eng. Software Eng." },
    },
  ],

  directions: [
    {
      name: { zh: "多模态后训练", en: "Multimodal Post-Training" },
      desc: { zh: "视觉-语言对齐、高质量数据配比与强化学习", en: "Vision-language alignment, data curation & RL" },
    },
    {
      name: { zh: "视觉推理与 CoT 改写", en: "Visual Reasoning & CoT Rewriting" },
      desc: { zh: "多模态长思维链、简洁性改写、修正性改写与视觉工具调用", en: "Multimodal CoT, conciseness & corrective rewriting, and tool use" },
    },
    {
      name: { zh: "Computer-Use", en: "Computer-Use" },
      desc: { zh: "全自动 Query 合成、细粒度 GUI Grounding 与环境交互", en: "Automated query synthesis, fine-grained GUI grounding & interaction" },
      hot: true,
    },
    {
      name: { zh: "模型评估与理解", en: "Evaluation & Probing" },
      desc: { zh: "裁判模型、基准可靠性与黑盒行为指纹", en: "Judge models, benchmark reliability & fingerprinting" },
    },
  ],

  honors: [
    { year: "2024", zh: "百度最高奖（团队）", en: "Baidu Highest Award (Team)" },
    { year: "2022", zh: "NeurIPS OGB-LSC 冠军", en: "1st · OGB-LSC @ NeurIPS '22" },
    { year: "2019", zh: "国家奖学金", en: "National Scholarship" },
  ],

  publications: [
    {
      id: "ernie-5",
      year: "2026",
      venue: "arXiv:2602.04705",
      tag: { zh: "技术报告", en: "Tech Report" },
      title: "ERNIE 5.0 Technical Report",
      authors: "ERNIE Team (incl. Zhe Dong), Baidu",
      note: {
        zh: "原生全模态自回归基础模型技术报告，覆盖统一多模态理解与生成、超稀疏 MoE 架构及对齐方法。",
        en: "Technical report on natively autoregressive foundation modeling for unified multimodal understanding and generation.",
      },
      links: [{ label: "arXiv", url: "https://arxiv.org/abs/2602.04705" }],
      bibtex: `@article{ernie2026ernie5,\n  title={ERNIE 5.0 Technical Report},\n  author={Wang, Haifeng and Wu, Hua and others},\n  journal={arXiv preprint arXiv:2602.04705},\n  year={2026}\n}`,
    },
    {
      id: "ccp-gnn",
      year: "2024",
      venue: "IEEE TNNLS 36(4)",
      tag: { zh: "期刊论文", en: "Journal" },
      title: "CCP-GNN: Competitive Covariance Pooling for Improving Graph Neural Networks",
      authors: "Pengfei Zhu, Jialu Li, Zhe Dong, Qinghua Hu, Xin Wang, Qilong Wang",
      note: {
        zh: "提出竞争性协方差池化模块，在图分类任务中捕获节点特征的二阶统计相关性与区分度。",
        en: "Introduces competitive covariance pooling to capture second-order feature correlations for graph classification.",
      },
      links: [{ label: "DOI", url: "https://doi.org/10.1109/tnnls.2024.3390249" }],
      bibtex: `@article{zhu2024ccpgnn,\n  title={CCP-GNN: Competitive Covariance Pooling for Improving Graph Neural Networks},\n  author={Zhu, Pengfei and Li, Jialu and Dong, Zhe and Hu, Qinghua and Wang, Xin and Wang, Qilong},\n  journal={IEEE TNNLS},\n  volume={36},\n  number={4},\n  pages={6395--6406},\n  year={2024}\n}`,
    },
    {
      id: "mh-sop",
      year: "2023",
      venue: "Pattern Recognit. Lett.",
      tag: { zh: "第一作者", en: "1st Author" },
      title: "Multi-head Second-order Pooling for Graph Transformer Networks",
      authors: "Zhe Dong, Qilong Wang, Pengfei Zhu",
      note: {
        zh: "将多头二阶池化引入图 Transformer 网络，在多子空间中建模图结构与属性的高阶交互。",
        en: "Brings multi-head second-order pooling into Graph Transformer Networks across multiple subspaces.",
      },
      links: [{ label: "DOI", url: "https://doi.org/10.1016/j.patrec.2023.01.017" }],
      bibtex: `@article{dong2023multihead,\n  title={Multi-head second-order pooling for graph transformer networks},\n  author={Dong, Zhe and Wang, Qilong and Zhu, Pengfei},\n  journal={Pattern Recognition Letters},\n  volume={167},\n  pages={53--59},\n  year={2023}\n}`,
    },
    {
      id: "ogb-lsc",
      year: "2022",
      venue: "NeurIPS OGB-LSC",
      tag: { zh: "一作 · 冠军", en: "1st · Winner" },
      title: "Boosting the Speed and Performance in Training Large-scale Heterogeneous Graph",
      authors: "Zhe Dong, PGL Team, et al.",
      note: {
        zh: "面向亿级异构学术图 MAG240M 的高效训练与模型升级方案，获 NeurIPS 2022 OGB-LSC 异构图赛道第一名。",
        en: "1st-place solution for the MAG240M-LSC heterogeneous graph track at NeurIPS 2022.",
      },
      links: [
        { label: "PDF", url: "https://ogb.stanford.edu/paper/neurips2022/mag240m_ComeAgain.pdf" },
        { label: "Code", url: "https://github.com/PaddlePaddle/PGL/tree/main/examples/NeurIPS2022-OGB-Challenge/MAG240M" },
      ],
      bibtex: `@inproceedings{dong2022ogblsc,\n  title={Boosting the Speed and Performance in Training Large-scale Heterogeneous Graph for OGB-LSC at NeurIPS 2022},\n  author={Dong, Zhe and {PGL Team} and others},\n  booktitle={OGB-LSC @ NeurIPS 2022 (1st Place, MAG240M)},\n  year={2022}\n}`,
    },
  ],

  interests: [
    {
      featured: true,
      title: { zh: "Computer-Use", en: "Computer-Use" },
      line: {
        zh: "聚焦全自动 Query 合成与 GUI Grounding，探索真实界面中的感知与行动。",
        en: "Automated query synthesis and GUI grounding for perceiving and acting in real interfaces.",
      },
    },
    {
      title: { zh: "多模态推理与 CoT 改写", en: "Visual Reasoning & CoT" },
      line: {
        zh: "看图想问题，也关注 CoT 简洁性改写与修正性改写。",
        en: "Thinking with images, plus conciseness and corrective CoT rewriting.",
      },
    },
    {
      title: { zh: "写顺手的小工具", en: "Small Native Tools" },
      line: {
        zh: "偏爱 Rust 和几 MB 的原生软件，快、安静、不啰嗦。",
        en: "Tiny Rust apps and utilities — fast, quiet, no bloat.",
      },
    },
    {
      title: { zh: "模型观察", en: "Probing Models" },
      line: {
        zh: "用行为指纹与实时对战，看清不同模型真正的脾气。",
        en: "Behavioral fingerprints and live arenas to see how models actually behave.",
      },
    },
  ],

  /** Authentic README-grounded cartridges */
  cartridges: [
    {
      id: "computer-use",
      code: "CU-00",
      name: "Computer-Use",
      lang: { zh: "兴趣", en: "Focus" },
      color: "#b84a2c",
      url: null,
      stars: null,
      specs: {
        zh: ["全自动 Query 合成", "GUI Grounding", "轨迹与环境交互"],
        en: ["Auto Query Synthesis", "GUI Grounding", "Trajectory & Action"],
      },
      hint: { zh: "点击屏幕任意位置，测试 GUI Grounding 定位", en: "Click screen to test GUI grounding" },
      desc: {
        zh: "聚焦 Computer-Use 方向的两类核心问题：面向真实桌面与 Web 环境的全自动 Query 合成，以及高分辨率屏幕下的细粒度 GUI Grounding 与动作定位。",
        en: "Focusing on two core problems in Computer-Use: automated query synthesis for real desktop/web environments, and fine-grained GUI grounding & action localization.",
      },
      previewType: "cu",
    },
    {
      id: "Orrery",
      code: "GH-01",
      name: "Orrery",
      lang: { zh: "Rust · macOS", en: "Rust · macOS" },
      color: "#3f5568",
      url: "https://github.com/dongZheX/Orrery",
      stars: 1,
      specs: {
        zh: ["18 套 3D VRM 桌宠", "内置浏览器 + Computer Use", "100% 本地记忆"],
        en: ["18 Bundled 3D VRM", "Browser + Computer Use", "Local-First Memory"],
      },
      hint: { zh: "点击屏幕切换模型后端", en: "Click screen to switch backend" },
      desc: {
        zh: "原生 macOS 多模型工作台 + 透明悬浮 3D 桌面伴侣（内置 18 套 VRM 模型，视线跟随与情绪反馈）。支持 Claude / Qwen / DeepSeek / Gemini / 本地模型，自带 Artifacts、Slides 与 macOS Computer Use。",
        en: "Native macOS multi-model workstation + live 3D VRM desktop companion (18 bundled models with gaze & emotions). Brings any Claude, Qwen, DeepSeek, Gemini, or local endpoint with Artifacts, Slides, Browser, and macOS Computer Use.",
      },
      previewType: "orrery",
    },
    {
      id: "llm-dna",
      code: "GH-02",
      name: "llm-dna",
      lang: { zh: "Python", en: "Python" },
      color: "#4a5e4e",
      url: "https://github.com/dongZheX/llm-dna",
      stars: 4,
      specs: {
        zh: ["68 模型 · 11.3 万条记录", "192 维推理风格特征", "支持无 CoT 探针"],
        en: ["68 Models · 113k Records", "192 Style Features", "CoT-Free Probes"],
      },
      hint: { zh: "点击屏幕切换实测模型谱系对比", en: "Click screen to cycle measured pairs" },
      desc: {
        zh: "仅凭黑盒输出做大模型行为指纹：内置 68 个模型、113,504 条实测记录（含 24,694 条原始思考轨迹）与无 CoT 探针，可验证第三方 API 是否套壳、量化跨厂商谱系演化，附带本地轨迹与 HTML 产物浏览器。",
        en: "Black-box LLM behavioral fingerprinting with 68 models and 113,504 sanitized records (24,694 verbatim thinking traces) plus CoT-free probes — built for API verification and cross-vendor lineage analysis, with a local trace viewer.",
      },
      previewType: "dna",
    },
    {
      id: "zotero-ai-reader",
      code: "GH-03",
      name: "zotero-ai-reader",
      lang: { zh: "JavaScript", en: "JavaScript" },
      color: "#9a763f",
      url: "https://github.com/dongZheX/zotero-ai-reader",
      stars: 12,
      specs: {
        zh: ["Zotero 7–11 · 块坐标溯源", "一键通读批注 Agent", "8 种精读技能 + 识图"],
        en: ["Zotero 7–11 · Page Jumps", "Auto-Annotate Agent", "8 Reading Modes + Vision"],
      },
      hint: { zh: "点击屏幕测试页码标签跳转", en: "Click screen to test citation jump" },
      desc: {
        zh: "嵌在 Zotero 7–11 侧边栏的 AI 论文精读插件（另有 Obsidian 版）：整篇全文作上下文，回答附带块坐标页码标签一点直跳 PDF 并高亮；支持一键写入/撤销原生标注、自动批注 Agent 与图表视觉识图。",
        en: "AI paper reader inside Zotero 7–11's item pane (plus an Obsidian edition): whole-paper context, coordinate-mapped page badges that jump straight into the PDF, one-click native AI annotations, full-paper agent, and figure vision.",
      },
      previewType: "zotero",
    },
    {
      id: "llm-tank-arena",
      code: "GH-04",
      name: "llm-tank-arena",
      lang: { zh: "TS · React 19", en: "TS · React 19" },
      color: "#6a4c57",
      url: "https://github.com/dongZheX/llm-tank-arena",
      stars: 0,
      specs: {
        zh: ["20Hz 确定性引擎", "8–12 阶弹射弹道", "CoT 透视 + 60fps 回放"],
        en: ["20Hz Deterministic", "8–12 Bounce Ballistics", "CoT X-Ray + 60fps VOD"],
      },
      hint: { zh: "点击屏幕瞄准发射弹射炮弹", en: "Click screen to fire ricochet shell" },
      desc: {
        zh: "把静态评测变成 20 Hz 确定性实时弹射坦克对战：接任意 base_url（OpenAI / Anthropic / Gemini），在 4 档随机迷宫里考空间推理与反弹弹道，支持同步步进公平对战、CoT 思维透视、.jsonl 轨迹与 Elo 排名。",
        en: "Turns LLM eval into a deterministic 20 Hz ricochet tank arena via any base_url: 4-tier procedural mazes with 8–12 bounce ballistics, fair sync stepping, live CoT X-Ray, 60fps VOD replays, .jsonl traces, and Elo ratings.",
      },
      previewType: "tank",
    },
    {
      id: "OrbitTerm",
      code: "GH-05",
      name: "OrbitTerm",
      lang: { zh: "TS · Rust PTY", en: "TS · Rust PTY" },
      color: "#4d4c49",
      url: "https://github.com/dongZheX/OrbitTerm",
      stars: 1,
      specs: {
        zh: ["还是敲 jupyter lab", "WS 帧数降 58 倍", "重启不断连 · ⌥⌘A 跳转"],
        en: ["Drop-in jupyter lab", "58× Fewer WS Frames", "Survives Restarts · ⌥⌘A"],
      },
      hint: { zh: "点击屏幕切换多 Agent 会话", en: "Click screen to jump agent pane" },
      desc: {
        zh: "舍不得换掉 JupyterLab，干脆用 Rust（jupyterlab-pty-rs）重写了底层终端：命令不变，二进制 WS 帧数降 58 倍；跑 Claude Code / agy 零闪烁、重启不断连，带等待审批高亮跳转（⌥⌘A）与远端截图粘贴。",
        en: "Kept the exact jupyter lab workflow and rebuilt the PTY engine in Rust (jupyterlab-pty-rs): 58× fewer WebSocket frames, zero-flicker TUIs for Claude Code / agy, sessions surviving restarts, amber approval jump (⌥⌘A), and remote image paste.",
      },
      previewType: "term",
    },
    {
      id: "macpulse",
      code: "GH-06",
      name: "macpulse",
      lang: { zh: "Rust · 3.3 MiB", en: "Rust · 3.3 MiB" },
      color: "#6b675e",
      url: "https://github.com/dongZheX/macpulse",
      stars: 1,
      specs: {
        zh: ["原生 GUI + 1MB CLI", "内置 MCP Server", "SIGSTOP 冻结 + APFS 透视"],
        en: ["3.3 MiB GUI + 1MB CLI", "Built-in MCP Server", "SIGSTOP + APFS X-Ray"],
      },
      hint: { zh: "点击屏幕执行缓存清理", en: "Click screen to run GC sweep" },
      desc: {
        zh: "一套共享 Rust 核心（macpulse-core）驱动的 ~3.3 MiB macOS 原生监控 + 菜单栏 + 1 MB CLI + MCP Server：大小核监控、一键 SIGSTOP 冻结进程、端口查杀、APFS 快照透视、本地 AI 模型与僵尸 node_modules/target 雷达及睡眠阻塞排查。",
        en: "Shared Rust core (macpulse-core) powering a ~3.3 MiB native macOS GUI + menu bar + 1 MB CLI + MCP Server: Apple Silicon P/E cores, 1-click SIGSTOP freezer, port killer, APFS System Data X-Ray, Ollama/HF & dormant build radar, and sleep-blocker detective.",
      },
      previewType: "pulse",
    },
    {
      id: "keep-climbing",
      code: "PLAY-01",
      group: "game",
      name: "Keep Climbing",
      lang: { zh: "越障攀登", en: "Climber" },
      color: "#8c6d3f",
      url: null,
      stars: null,
      specs: {
        zh: ["跳出屏幕爬书桌", "拖卡片/直尺搭梯子", "咖啡杯弹簧弹射"],
        en: ["Escape Onto Desk", "Build Stairs w/ Cards", "Espresso Bounce"],
      },
      hint: { zh: "按 Space 跳跃，或点下方「跳出屏幕玩」爬整张书桌", en: "Space to jump, or click Break Out to climb the whole desk" },
      desc: {
        zh: "越障向上、一直成长：不光能在小屏里二段跳爬坡，点「跳出屏幕玩」还能让小人跳到真实书桌上，把论文、卡带和斜放的黄铜直尺当成台阶一路往上爬。",
        en: "Hurdle obstacles and keep growing: play inside the screen, or click Break Out so the climber leaps onto your real desk — build stairs out of papers, cartridges, and the tilted brass ruler.",
      },
      previewType: "climb",
    },
    {
      id: "stack-higher",
      code: "PLAY-02",
      group: "game",
      name: "Stack Higher",
      lang: { zh: "节节叠高", en: "Stacker" },
      color: "#7c5547",
      url: null,
      stars: null,
      specs: {
        zh: ["精准落块叠高", "完美对齐发光", "Space / 点击落块"],
        en: ["Precision Stack", "Perfect Align Glow", "Space / Click Drop"],
      },
      hint: { zh: "按 Space 或点击屏幕落块，看能叠多少层", en: "Press Space or click to drop the block cleanly" },
      desc: {
        zh: "一步一步稳稳往上垒：抓住时机落下滑块，错位部分会被切落，精准对齐触发完美连击，看看能把这座小塔叠多高。",
        en: "Build upward one steady layer at a time: time each drop cleanly — misaligned edges shear off, perfect drops trigger golden streaks.",
      },
      previewType: "stack",
    },
    {
      id: "paper-glider",
      code: "PLAY-03",
      group: "game",
      name: "Paper Glider",
      lang: { zh: "顺风纸飞机", en: "Glider" },
      color: "#4d675c",
      url: null,
      stars: null,
      specs: {
        zh: ["按住拉升 · 松手滑翔", "穿越气流门框", "鼠标按住 / Space"],
        en: ["Hold Lift · Release Glide", "Thread Wind Gates", "Hold Click / Space"],
      },
      hint: { zh: "按住屏幕或 Space 拉升，松手滑翔穿过缝隙", en: "Hold click or Space to lift, release to glide through gaps" },
      desc: {
        zh: "折一架极简纸飞机在书桌气流里穿行：按住屏幕借上升气流拉高，松手平稳滑翔，穿越不断变窄的纸门一直往前飞。",
        en: "Fly a minimalist paper glider across warm updrafts: hold to climb, release to glide smoothly through narrowing paper gates.",
      },
      previewType: "glider",
    },
    {
      id: "brick-lab",
      code: "PLAY-04",
      group: "game",
      name: "Brick Lab",
      lang: { zh: "弹射破壁", en: "Breakout" },
      color: "#52586c",
      url: null,
      stars: null,
      specs: {
        zh: ["移动鼠标控滑板", "多段反弹连击", "点击发球 / 破墙"],
        en: ["Mouse Paddle Control", "Combo Ricochets", "Click to Serve"],
      },
      hint: { zh: "移动鼠标控制底部黄铜滑板，点击发球击碎砖墙", en: "Move mouse to steer brass paddle, click to serve" },
      desc: {
        zh: "极简怀旧弹球破壁：在显示器里移动鼠标接住发光弹珠，打穿三层复古色块，清屏后自动进入更快的下一关。",
        en: "Minimalist retro brick-breaker: steer the brass paddle with your cursor, shatter all three pixel layers, and clear faster waves.",
      },
      previewType: "brick",
    },
  ],
};
