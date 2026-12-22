/* Agentic Eval Atlas v2 — Interactive Charts, Heatmap, Donut, Scatter & Master-Detail Task Inspector */
(function () {
  window.BENCHMARK_TASKS = window.BENCHMARK_TASKS || {};

  var LAB_META = {
    OpenAI:    { color: "#0F766E", bg: "#E6F4F2", bd: "#99D5CE" },
    Anthropic: { color: "#C2410C", bg: "#FFF1E8", bd: "#FDBA74" },
    Google:    { color: "#1D4ED8", bg: "#EAF0FE", bd: "#B3C8FA" },
    Moonshot:  { color: "#6D28D9", bg: "#F3EEFE", bd: "#CCB8F9" },
    DeepSeek:  { color: "#0369A1", bg: "#E0F2FE", bd: "#7DD3FC" },
    Alibaba:   { color: "#4338CA", bg: "#EEF0FD", bd: "#C4C8F6" },
    Zhipu:     { color: "#0E7490", bg: "#E0F7FA", bd: "#67E8F9" },
    xAI:       { color: "#1F2937", bg: "#F3F4F6", bd: "#D1D5DB" },
    Meta:      { color: "#2563EB", bg: "#EFF6FF", bd: "#93C5FD" },
    Xiaomi:    { color: "#EA580C", bg: "#FFF7ED", bd: "#FDBA74" },
    GitHub:    { color: "#374151", bg: "#F3F4F6", bd: "#D1D5DB" },
    Mistral:   { color: "#DC2626", bg: "#FEF2F2", bd: "#FCA5A5" },
    MiniMax:   { color: "#BE185D", bg: "#FDF2F8", bd: "#F9A8D4" },
    Baseline:  { color: "#92400E", bg: "#FEF3C7", bd: "#FCD34D" }
  };

  var DIST_COLORS = ["#0F766E", "#1D4ED8", "#4338CA", "#B45309", "#BE123C", "#15803D", "#6D28D9", "#64748B"];

  function esc(s) {
    if (s == null) return "";
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /* Safe offline Markdown renderer (escapes HTML first!) */
  function renderMd(raw) {
    if (!raw) return '<p style="color:var(--ink-3)">（暂无内容）</p>';
    var text = String(raw).replace(/\r\n/g, "\n");
    var blocks = [];
    // Extract fenced code blocks safely
    text = text.replace(/```([a-zA-Z0-9_\-]*)\n([\s\S]*?)```/g, function (_, lang, code) {
      var idx = blocks.length;
      blocks.push('<pre><code>' + esc(code.trimEnd()) + '</code></pre>');
      return "\n@@CODEBLOCK_" + idx + "@@\n";
    });

    function inlineFmt(s) {
      var e = esc(s);
      e = e.replace(/`([^`]+)`/g, "<code>$1</code>");
      e = e.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      e = e.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
      return e;
    }

    var lines = text.split("\n");
    var out = [];
    var inList = null;
    function closeList() {
      if (inList) { out.push("</" + inList + ">"); inList = null; }
    }
    lines.forEach(function (ln) {
      var cb = ln.match(/^@@CODEBLOCK_(\d+)@@$/);
      if (cb) { closeList(); out.push(blocks[parseInt(cb[1], 10)]); return; }
      var tr = ln.trim();
      if (!tr) { closeList(); return; }
      if (/^#{1,4}\s+/.test(tr)) {
        closeList();
        var level = tr.match(/^(#+)/)[1].length;
        var tag = level <= 2 ? "h3" : "h4";
        out.push("<" + tag + ">" + inlineFmt(tr.replace(/^#{1,4}\s+/, "")) + "</" + tag + ">");
        return;
      }
      if (/^[-*•]\s+/.test(tr)) {
        if (inList !== "ul") { closeList(); out.push("<ul>"); inList = "ul"; }
        out.push("<li>" + inlineFmt(tr.replace(/^[-*•]\s+/, "")) + "</li>");
        return;
      }
      if (/^\d+\.\s+/.test(tr)) {
        if (inList !== "ol") { closeList(); out.push("<ol>"); inList = "ol"; }
        out.push("<li>" + inlineFmt(tr.replace(/^\d+\.\s+/, "")) + "</li>");
        return;
      }
      closeList();
      out.push("<p>" + inlineFmt(tr) + "</p>");
    });
    closeList();
    return out.join("");
  }

  /* Shared Floating Tooltip */
  var tipEl = null;
  function getTip() {
    if (!tipEl) {
      tipEl = document.createElement("div");
      tipEl.className = "atlas-tip";
      document.body.appendChild(tipEl);
    }
    return tipEl;
  }
  function showTip(ev, html) {
    var t = getTip();
    t.innerHTML = html;
    t.classList.add("show");
    moveTip(ev);
  }
  function moveTip(ev) {
    var t = getTip();
    var x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + 295 > window.innerWidth) x = ev.clientX - 295;
    if (y + 130 > window.innerHeight) y = ev.clientY - 120;
    t.style.left = Math.max(8, x) + "px";
    t.style.top = Math.max(8, y) + "px";
  }
  function hideTip() { if (tipEl) tipEl.classList.remove("show"); }

  function labPill(lab) {
    var m = LAB_META[lab] || { color: "#475569", bg: "#F1F5F9", bd: "#CBD5E1" };
    return '<span class="lab-pill" style="color:' + m.color + ';background:' + m.bg + ';border-color:' + m.bd + '">' +
           '<span class="lab-dot" style="background:' + m.color + '"></span>' + esc(lab || "—") + "</span>";
  }

  /* 1. Tabs */
  function initTabs() {
    document.querySelectorAll("[data-tabs]").forEach(function (group) {
      var btns = group.querySelectorAll(".tab-btn");
      var panels = group.querySelectorAll(".tab-panel");
      btns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var target = btn.getAttribute("data-tab");
          btns.forEach(function (b) { b.classList.toggle("active", b === btn); });
          panels.forEach(function (p) { p.classList.toggle("active", p.getAttribute("data-panel") === target); });
        });
      });
    });
  }

  /* 2. Directory Filter */
  function initDirFilter() {
    var box = document.getElementById("bm-directory");
    if (!box) return;
    var pills = document.querySelectorAll("[data-dir-filter]");
    var search = document.getElementById("dir-search");
    var cards = Array.from(box.querySelectorAll(".bm-card"));
    var countEl = document.getElementById("dir-count");
    var activeCat = "all";
    function apply() {
      var q = (search ? search.value : "").trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (c) {
        var cat = c.getAttribute("data-cat") || "";
        var okCat = activeCat === "all" || cat.split(/\s+/).indexOf(activeCat) !== -1;
        var okQ = !q || (c.textContent || "").toLowerCase().indexOf(q) !== -1;
        c.style.display = okCat && okQ ? "" : "none";
        if (okCat && okQ) shown++;
      });
      if (countEl) countEl.textContent = "显示 " + shown + " / " + cards.length + " 个基准";
    }
    pills.forEach(function (p) {
      p.addEventListener("click", function () {
        activeCat = p.getAttribute("data-dir-filter");
        pills.forEach(function (x) { x.classList.toggle("active", x === p); });
        apply();
      });
    });
    if (search) search.addEventListener("input", apply);
    apply();
  }

  /* 3. Interactive Multi-Model Leaderboard (for all 44 benchmark pages!) */
  window.mountLeaderboard = function (containerId, cfg) {
    var root = document.getElementById(containerId);
    if (!root || !cfg || !cfg.scores || !cfg.scores.length) return;
    var rows = cfg.scores.slice();
    var maxScale = cfg.maxScale || Math.max(100, Math.max.apply(null, rows.map(function (r) { return r.val || 0; })));
    var minScale = cfg.minScale || 0;
    var labs = [];
    rows.forEach(function (r) {
      var lb = r.lab || "Other";
      if (labs.indexOf(lb) === -1) labs.push(lb);
    });
    var state = { lab: "all", mode: "chart", sort: "desc", openOnly: false };

    function render() {
      var filt = rows.filter(function (r) {
        if (state.lab !== "all" && (r.lab || "Other") !== state.lab) return false;
        if (state.openOnly && !r.open) return false;
        return true;
      });
      filt.sort(function (a, b) {
        if (state.sort === "desc") return (b.val || 0) - (a.val || 0);
        if (state.sort === "asc") return (a.val || 0) - (b.val || 0);
        return String(a.name).localeCompare(String(b.name));
      });

      var hasOpen = rows.some(function (r) { return r.open; });
      var ctrl = '<div class="lb-controls">' +
        '<div class="filter-pills" style="margin:0">' +
        '<button class="pill' + (state.lab === "all" && !state.openOnly ? " active" : "") + '" data-lb-lab="all">全部 (' + rows.length + ')</button>' +
        (hasOpen ? '<button class="pill' + (state.openOnly ? " active" : "") + '" data-lb-open="1">仅开源权重</button>' : '') +
        (labs.length > 2 ? labs.slice(0, 7).map(function (lb) {
          return '<button class="pill' + (state.lab === lb ? " active" : "") + '" data-lb-lab="' + esc(lb) + '">' + esc(lb) + '</button>';
        }).join("") : "") +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center">' +
        '<select data-lb-sort style="font-family:var(--font-mono);font-size:11.5px;padding:4px 8px;border:1px solid var(--line-strong);border-radius:5px;background:var(--bg-elevated)">' +
        '<option value="desc"' + (state.sort === "desc" ? " selected" : "") + '>高→低</option>' +
        '<option value="asc"' + (state.sort === "asc" ? " selected" : "") + '>低→高</option>' +
        '<option value="name"' + (state.sort === "name" ? " selected" : "") + '>按名称</option>' +
        '</select>' +
        '<button class="pill' + (state.mode === "chart" ? " active" : "") + '" data-lb-mode="chart">柱图</button>' +
        '<button class="pill' + (state.mode === "table" ? " active" : "") + '" data-lb-mode="table">表格</button>' +
        '</div></div>';

      var body = "";
      if (!filt.length) {
        body = '<div class="callout amber">当前筛选下无记录。</div>';
      } else if (state.mode === "chart") {
        body = '<div class="bar-list">' + filt.map(function (s, i) {
          var pct = Math.max(2, Math.min(100, ((s.val - minScale) / Math.max(1e-6, maxScale - minScale)) * 100));
          var rankTxt = i === 0 && state.sort === "desc" && !s.isRef ? "🥇" : (i === 1 && state.sort === "desc" && !s.isRef ? "🥈" : (i === 2 && state.sort === "desc" && !s.isRef ? "🥉" : "#" + (i + 1)));
          var rkCls = i === 0 ? "top1" : (i === 1 ? "top2" : (i === 2 ? "top3" : ""));
          var lm = LAB_META[s.lab] || {};
          var fillStyle = "width:" + pct.toFixed(1) + "%;animation-delay:" + (i * 0.035).toFixed(2) + "s" + (lm.color && !s.color ? ";background:" + lm.color : "");
          return '<div class="bar-row">' +
            '<div class="bar-rank ' + rkCls + '">' + rankTxt + '</div>' +
            '<div class="bar-label" title="' + esc(s.name) + '">' + esc(s.name) +
              '<small>' + (s.lab ? labPill(s.lab) : "") +
              (s.open ? ' <span class="open-badge">OPEN</span>' : "") +
              (s.isRef ? ' <span class="ref-badge">基线</span>' : "") +
              (s.sub ? ' <span>' + esc(s.sub) + '</span>' : "") + '</small></div>' +
            '<div class="bar-track"><div class="bar-fill ' + esc(s.color || "cobalt") + '" style="' + fillStyle + '"></div></div>' +
            '<div class="bar-val">' + esc(s.display) + '</div>' +
          '</div>';
        }).join("") + '</div>';
      } else {
        body = '<div class="table-wrap"><table><thead><tr><th>#</th><th>模型 / 配置</th><th>机构</th><th>备注 / Harness</th><th class="num">得分</th></tr></thead><tbody>' +
          filt.map(function (s, i) {
            return '<tr><td style="font-family:var(--font-mono);color:var(--ink-3)">' + (i + 1) + '</td>' +
              '<td><strong>' + esc(s.name) + '</strong>' + (s.open ? ' <span class="open-badge">OPEN</span>' : '') + (s.isRef ? ' <span class="ref-badge">基线</span>' : '') + '</td>' +
              '<td>' + (s.lab ? labPill(s.lab) : '—') + '</td>' +
              '<td style="font-size:12.4px;color:var(--ink-2)">' + esc(s.sub || "—") + '</td>' +
              '<td class="num"><strong>' + esc(s.display) + '</strong></td></tr>';
          }).join("") + '</tbody></table></div>';
      }

      root.innerHTML = ctrl + body;
      root.querySelectorAll("[data-lb-lab]").forEach(function (b) {
        b.onclick = function () { state.lab = b.getAttribute("data-lb-lab"); state.openOnly = false; render(); };
      });
      var ob = root.querySelector("[data-lb-open]");
      if (ob) ob.onclick = function () { state.openOnly = !state.openOnly; state.lab = "all"; render(); };
      root.querySelectorAll("[data-lb-mode]").forEach(function (b) {
        b.onclick = function () { state.mode = b.getAttribute("data-lb-mode"); render(); };
      });
      root.querySelector("[data-lb-sort]").onchange = function (e) { state.sort = e.target.value; render(); };
    }
    render();
  };

  /* 4. Interactive Heatmap Matrix (index.html) */
  window.mountHeatmap = function (containerId, cfg) {
    var root = document.getElementById(containerId);
    if (!root || !cfg) return;
    var cols = cfg.cols, models = cfg.models.slice();
    var state = { filter: "all", sortKey: cfg.defaultSort || cols[0].key, sortDir: -1 };

    function cellStyle(v, min, max) {
      if (v == null) return null;
      var t = Math.max(0, Math.min(1, (v - min) / Math.max(1e-6, max - min)));
      // Smooth alabaster -> soft cyan -> teal-emerald -> deep ocean teal
      var r = Math.round(236 - t * 218);
      var g = Math.round(240 - t * 116);
      var b = Math.round(242 - t * 124);
      var fg = t > 0.56 ? "#FFFFFF" : "#111622";
      return "background:rgb(" + r + "," + g + "," + b + ");color:" + fg + ";";
    }

    function render() {
      var list = models.filter(function (m) {
        if (state.filter === "all") return true;
        if (state.filter === "open") return !!m.open;
        if (state.filter === "closed") return !m.open;
        return m.lab === state.filter;
      });
      list.sort(function (a, b) {
        var av = a.scores[state.sortKey], bv = b.scores[state.sortKey];
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        return (av - bv) * state.sortDir;
      });

      var filterBar = '<div class="filter-pills">' +
        [['all','全部 ('+models.length+')'],['closed','闭源旗舰'],['open','开源权重'],['OpenAI','OpenAI'],['Anthropic','Anthropic'],['Google','Google'],['Moonshot','Kimi'],['DeepSeek','DeepSeek'],['Alibaba','Qwen'],['Zhipu','GLM']].map(function (p) {
          return '<button class="pill' + (state.filter === p[0] ? " active" : "") + '" data-hm-f="' + p[0] + '">' + p[1] + '</button>';
        }).join("") +
        '<span style="margin-left:auto;font-family:var(--font-mono);font-size:11px;color:var(--ink-3);align-self:center">点击列头排序 · 悬停单元格看来源口径</span></div>';

      var head = '<tr><th class="hm-model-col">模型 / 机构</th>' + cols.map(function (c) {
        var arrow = state.sortKey === c.key ? (state.sortDir < 0 ? " ▼" : " ▲") : "";
        return '<th class="sortable" data-hm-sort="' + c.key + '" title="点击按此列排序">' +
          '<a href="' + esc(c.href) + '" onclick="event.stopPropagation()">' + esc(c.label) + '</a>' + arrow +
          '<div style="font-size:9.3px;color:var(--ink-3);font-weight:400">' + esc(c.unit || "%") + '</div></th>';
      }).join("") + '</tr>';

      var body = list.map(function (m) {
        return '<tr><td><div class="hm-model-cell"><div><div class="hm-model-name">' + esc(m.name) + (m.open ? ' <span class="open-badge">OPEN</span>' : '') + '</div>' +
          '<div style="font-size:10.4px;color:var(--ink-3);font-family:var(--font-mono)">' + esc(m.date || "") + '</div></div>' + labPill(m.lab) + '</div></td>' +
          cols.map(function (c) {
            var v = m.scores[c.key];
            if (v == null) return '<td><div class="hm-cell hm-empty">—</div></td>';
            var disp = (m.disp && m.disp[c.key]) ? m.disp[c.key] : (v + (c.suffix != null ? c.suffix : "%"));
            var st = cellStyle(v, c.min, c.max);
            var tip = "<strong>" + esc(m.name) + "</strong><br>" + esc(c.label) + ": <strong>" + esc(disp) + "</strong><br>" +
                      "<span style='color:#94A3B8'>" + esc((m.notes && m.notes[c.key]) || "2026.12 公开榜汇总口径") + "</span>";
            return '<td><div class="hm-cell" style="' + st + '" data-tip="' + esc(tip) + '">' + esc(disp) + '</div></td>';
          }).join("") + '</tr>';
      }).join("");

      root.innerHTML = filterBar + '<div class="table-wrap"><table class="hm-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
      root.querySelectorAll("[data-hm-f]").forEach(function (b) {
        b.onclick = function () { state.filter = b.getAttribute("data-hm-f"); render(); };
      });
      root.querySelectorAll("[data-hm-sort]").forEach(function (th) {
        th.onclick = function () {
          var k = th.getAttribute("data-hm-sort");
          if (state.sortKey === k) state.sortDir *= -1;
          else { state.sortKey = k; state.sortDir = -1; }
          render();
        };
      });
      root.querySelectorAll("[data-tip]").forEach(function (cell) {
        cell.addEventListener("mouseenter", function (e) { showTip(e, cell.getAttribute("data-tip")); });
        cell.addEventListener("mousemove", moveTip);
        cell.addEventListener("mouseleave", hideTip);
      });
    }
    render();
  };

  /* 5. Interactive AA v5.1 Donut Ring (solid SVG arc paths — universally crisp) */
  window.mountDonut = function (svgId, infoId, slices) {
    var svg = document.getElementById(svgId);
    var info = document.getElementById(infoId);
    if (!svg || !info || !slices) return;
    svg.setAttribute("width", "260");
    svg.setAttribute("height", "260");
    var cx = 130, cy = 130, rOut = 114, rIn = 76;
    var a0 = -Math.PI / 2, gap = 0.025;
    function pt(r, a) { return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
    var paths = slices.map(function (s, i) {
      var span = (s.weight / 100) * Math.PI * 2;
      var sa = a0 + gap / 2, ea = a0 + span - gap / 2;
      a0 += span;
      var large = (ea - sa) > Math.PI ? 1 : 0;
      var p1 = pt(rOut, sa), p2 = pt(rOut, ea), p3 = pt(rIn, ea), p4 = pt(rIn, sa);
      var d = "M " + p1[0].toFixed(2) + " " + p1[1].toFixed(2) +
              " A " + rOut + " " + rOut + " 0 " + large + " 1 " + p2[0].toFixed(2) + " " + p2[1].toFixed(2) +
              " L " + p3[0].toFixed(2) + " " + p3[1].toFixed(2) +
              " A " + rIn + " " + rIn + " 0 " + large + " 0 " + p4[0].toFixed(2) + " " + p4[1].toFixed(2) + " Z";
      return '<path class="donut-slice" data-idx="' + i + '" d="' + d + '" fill="' + s.color + '"/>';
    }).join("");
    paths += '<text x="130" y="124" text-anchor="middle" font-family="Songti SC,Georgia,serif" font-size="22" font-weight="700" fill="#111622">AA v5.1</text>' +
             '<text x="130" y="145" text-anchor="middle" font-family="monospace" font-size="11" fill="#6B7486">9 基准 · 4 象限</text>';
    svg.innerHTML = paths;

    function show(i) {
      var s = slices[i];
      svg.querySelectorAll(".donut-slice").forEach(function (el, j) { el.style.opacity = j === i ? "1" : "0.74"; el.classList.toggle("active", j === i); });
      info.innerHTML = '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">' +
        '<span class="dist-swatch" style="width:11px;height:11px;background:' + s.color + '"></span>' +
        '<strong style="font-size:16px">' + esc(s.name) + '</strong>' +
        '<span class="chip cobalt">' + esc(s.quad) + ' · ' + s.weight + '%</span></div>' +
        '<p style="margin:4px 0 8px;font-size:13.2px;color:var(--ink-2)">' + esc(s.desc) + '</p>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:12px">' +
        '<span style="color:var(--teal);font-weight:700">领跑：' + esc(s.leader) + '</span>' +
        '<a href="' + esc(s.href) + '">进入独立详情页 →</a></div>';
    }
    svg.querySelectorAll(".donut-slice").forEach(function (el) {
      var i = parseInt(el.getAttribute("data-idx"), 10);
      el.addEventListener("mouseenter", function () { show(i); });
      el.addEventListener("click", function () { window.location.href = slices[i].href; });
    });
    show(0);
  };

  /* 6. Interactive ECI Timeline Scatter Plot */
  window.mountEciScatter = function (containerId, pts) {
    var root = document.getElementById(containerId);
    if (!root || !pts || !pts.length) return;
    var W = 940, H = 310, padL = 56, padR = 26, padT = 24, padB = 42;
    var minX = Math.min.apply(null, pts.map(function (p) { return p.x; }));
    var maxX = Math.max.apply(null, pts.map(function (p) { return p.x; }));
    var minY = 152, maxY = 179;
    function sx(x) { return padL + ((x - minX) / Math.max(0.1, maxX - minX)) * (W - padL - padR); }
    function sy(y) { return padT + (1 - (y - minY) / (maxY - minY)) * (H - padT - padB); }

    // Frontier envelope line
    var sorted = pts.slice().sort(function (a, b) { return a.x - b.x; });
    var best = -1, frontier = [];
    sorted.forEach(function (p) { if (p.y > best) { best = p.y; frontier.push(p); } });
    var fPath = frontier.map(function (p, i) { return (i ? "L" : "M") + sx(p.x).toFixed(1) + "," + sy(p.y).toFixed(1); }).join(" ");

    var yGrid = [155, 160, 165, 170, 175].map(function (v) {
      var y = sy(v).toFixed(1);
      return '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="#E2DDD0" stroke-dasharray="4 4"/>' +
             '<text x="' + (padL - 10) + '" y="' + (parseFloat(y) + 4) + '" text-anchor="end" font-family="monospace" font-size="11" fill="#6B7486">' + v + '</text>';
    }).join("");
    var xTicks = [[2, "2026-02"], [4, "2026-04"], [6, "2026-06"], [8, "2026-08"], [10, "2026-10"], [12, "2026-12"]].map(function (tk) {
      var x = sx(tk[0]).toFixed(1);
      return '<line x1="' + x + '" y1="' + (H - padB) + '" x2="' + x + '" y2="' + (H - padB + 5) + '" stroke="#C8C0AE"/>' +
             '<text x="' + x + '" y="' + (H - padB + 20) + '" text-anchor="middle" font-family="monospace" font-size="11" fill="#6B7486">' + tk[1] + '</text>';
    }).join("");

    var dots = pts.map(function (p) {
      var lm = LAB_META[p.lab] || { color: "#475569" };
      var x = sx(p.x).toFixed(1), y = sy(p.y).toFixed(1);
      var lbl = p.showLabel ? '<text x="' + (parseFloat(x) + (p.dx || 9)) + '" y="' + (parseFloat(y) + (p.dy || 4)) + '" font-size="10.8" font-weight="700" fill="' + lm.color + '" font-family="-apple-system,PingFang SC,sans-serif">' + esc(p.name) + '</text>' : "";
      var tip = "<strong>" + esc(p.name) + "</strong><br>机构：" + esc(p.lab) + (p.open ? " (开源权重)" : "") +
                "<br>发布：" + esc(p.date) + "<br>Epoch ECI：<strong>" + p.y + "</strong>";
      return '<g class="eci-pt" data-tip="' + esc(tip) + '" style="cursor:pointer">' +
        '<circle cx="' + x + '" cy="' + y + '" r="' + (p.y >= 171 ? 7.5 : 5.8) + '" fill="' + lm.color + '" stroke="#FFFFFF" stroke-width="2"/>' +
        (p.open ? '<circle cx="' + x + '" cy="' + y + '" r="10.5" fill="none" stroke="#16A34A" stroke-width="1.5" stroke-dasharray="3 2"/>' : '') +
        lbl + '</g>';
    }).join("");

    var legend = ['OpenAI','Anthropic','Google','Moonshot','Meta','Mistral','xAI'].map(function (lb) {
      return labPill(lb);
    }).join(" ") + ' <span class="open-badge">虚线圈 = 开源权重</span>';

    root.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;align-items:center">' + legend + '</div>' +
      '<div class="svg-wrap" style="padding:12px"><svg viewBox="0 0 ' + W + ' ' + H + '">' +
      yGrid + xTicks +
      '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="#C8C0AE"/>' +
      '<path d="' + fPath + '" fill="none" stroke="#0F766E" stroke-width="2" stroke-dasharray="5 4" opacity="0.65"/>' +
      dots +
      '<text x="' + padL + '" y="14" font-family="monospace" font-size="10.5" fill="#6B7486">ECI 综合能力分（锚定：Claude 3.5 Sonnet = 130, GPT-5 = 150）</text>' +
      '</svg><div class="caption">图 · 2026 年前沿模型 Epoch Capabilities Index (ECI) 演进前沿曲线（虚线为各时间点历史最高前沿）</div></div>';

    root.querySelectorAll(".eci-pt").forEach(function (g) {
      g.addEventListener("mouseenter", function (e) { showTip(e, g.getAttribute("data-tip")); });
      g.addEventListener("mousemove", moveTip);
      g.addEventListener("mouseleave", hideTip);
    });
  };

  /* 7. UPGRADED MASTER-DETAIL TASK EXPLORER */
  window.mountTaskExplorer = function (cfg) {
    var root = document.getElementById(cfg.containerId);
    if (!root) return;
    var raw = window.BENCHMARK_TASKS[cfg.slug] || [];
    var pageSize = cfg.pageSize || 25;
    var state = { q: "", cat: "all", split: "all", sort: "default", page: 1, selectedIdx: 0, insTab: "both" };

    var cats = {}, splits = {};
    raw.forEach(function (t) {
      if (t.category) cats[t.category] = (cats[t.category] || 0) + 1;
      if (t.split) splits[t.split] = (splits[t.split] || 0) + 1;
    });
    var splitEntries = Object.entries(splits).sort(function (a, b) { return b[1] - a[1]; });
    var catEntries = Object.entries(cats).sort(function (a, b) { return b[1] - a[1]; });
    var distSource = splitEntries.length > 1 ? { key: "split", items: splitEntries } : { key: "category", items: catEntries };

    var hasPayout = raw.some(function (t) { return t.extra && t.extra.payout_usd; });
    var hasTests = raw.some(function (t) { return t.extra && t.extra.total_tests != null; });

    function parseMoney(s) { var n = parseFloat(String(s || "").replace(/[^0-9.]/g, "")); return isNaN(n) ? 0 : n; }

    // Ensure fullscreen modal exists once
    var modal = document.getElementById("atlas-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "atlas-modal";
      modal.className = "modal-bg";
      modal.innerHTML = '<div class="modal-card"><div class="ins-head"><div class="ins-head-top"><div class="ins-title" id="mdl-title"></div><button class="ins-btn" id="mdl-close">✕ 关闭 (ESC)</button></div></div><div class="modal-body" id="mdl-body"></div></div>';
      document.body.appendChild(modal);
      modal.querySelector("#mdl-close").onclick = function () { modal.classList.remove("open"); };
      modal.addEventListener("click", function (e) { if (e.target === modal) modal.classList.remove("open"); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") modal.classList.remove("open"); });
    }

    // Build static shell
    function fmtLabel(s, cnt) {
      var clean = String(s || "").replace(/\s*\(\d[\d,]*\s*(?:real\s+tasks|sample|items?)?\)\s*$/i, "").trim();
      if (clean.length > 26) clean = clean.slice(0, 24).trim() + "…";
      return clean + " (" + cnt + ")";
    }
    var distHtml = "";
    if (distSource.items.length > 1) {
      var top = distSource.items.slice(0, 7);
      var restSum = distSource.items.slice(7).reduce(function (a, x) { return a + x[1]; }, 0);
      var segs = top.map(function (it, i) {
        var w = (it[1] / Math.max(1, raw.length) * 100).toFixed(2);
        return '<div class="dist-seg" data-dist-k="' + esc(it[0]) + '" style="width:' + w + '%;background:' + DIST_COLORS[i % DIST_COLORS.length] + '" title="' + esc(fmtLabel(it[0], it[1])) + '"></div>';
      }).join("");
      if (restSum > 0) segs += '<div class="dist-seg" style="width:' + (restSum / raw.length * 100).toFixed(2) + '%;background:#CBD5E1" title="其他: ' + restSum + '"></div>';
      var leg = '<span class="dist-legend-item active" data-dist-k="all">全部 (' + raw.length + ')</span>' +
        top.map(function (it, i) {
          return '<span class="dist-legend-item" data-dist-k="' + esc(it[0]) + '"><span class="dist-swatch" style="background:' + DIST_COLORS[i % DIST_COLORS.length] + '"></span>' + esc(fmtLabel(it[0], it[1])) + '</span>';
        }).join("");
      distHtml = '<div class="dist-bar-wrap"><div class="dist-bar">' + segs + '</div><div class="dist-legend">' + leg + '</div></div>';
    }

    var kpiHtml = "";
    if (hasPayout) {
      var vals = raw.map(function (t) { return parseMoney(t.extra && t.extra.payout_usd); }).filter(Boolean);
      var sum = vals.reduce(function (a, b) { return a + b; }, 0);
      var mx = Math.max.apply(null, vals);
      kpiHtml = '<div class="stat-grid cols-3"><div class="stat-card"><div class="k">公开赏金总额</div><div class="v">$' + Math.round(sum).toLocaleString() + '</div><div class="sub">' + vals.length + ' 题含真实报价</div></div>' +
        '<div class="stat-card"><div class="k">平均赏金</div><div class="v">$' + Math.round(sum / Math.max(1, vals.length)).toLocaleString() + '</div><div class="sub">Upwork 真实结算口径</div></div>' +
        '<div class="stat-card"><div class="k">最高单题赏金</div><div class="v">$' + Math.round(mx).toLocaleString() + '</div><div class="sub">可切换“按赏金排序”</div></div></div>';
    } else if (hasTests) {
      var totT = raw.reduce(function (a, t) { return a + ((t.extra && t.extra.total_tests) || 0); }, 0);
      var hidT = raw.reduce(function (a, t) { return a + ((t.extra && t.extra.hidden_tests) || 0); }, 0);
      kpiHtml = '<div class="stat-grid cols-3"><div class="stat-card"><div class="k">总测试用例数</div><div class="v">' + totT.toLocaleString() + '</div><div class="sub">跨 ' + raw.length + ' 个目标程序</div></div>' +
        '<div class="stat-card"><div class="k">隐藏测试数</div><div class="v">' + hidT.toLocaleString() + '</div><div class="sub">占比 ' + (totT ? (100 * hidT / totT).toFixed(1) : 0) + '%（防过拟合）</div></div>' +
        '<div class="stat-card"><div class="k">公开 / 隐藏比例</div><div class="ratio-bar" style="margin-top:10px;height:14px"><div class="ratio-pub" style="width:' + (100 - (totT ? 100 * hidT / totT : 0)).toFixed(1) + '%"></div><div class="ratio-hid" style="width:' + (totT ? 100 * hidT / totT : 0).toFixed(1) + '%"></div></div><div class="sub">青=公开 · 红=隐藏</div></div></div>';
    }

    root.innerHTML = kpiHtml + distHtml +
      '<div class="explorer-toolbar">' +
      '  <input type="search" id="tx-q" placeholder="搜索 ID、仓库、关键词、中文翻译…">' +
      (splitEntries.length > 1 ? '<select id="tx-split"><option value="all">全部子集 (' + raw.length + ')</option>' + splitEntries.map(function (kv) { return '<option value="' + esc(kv[0]) + '">' + esc(fmtLabel(kv[0], kv[1])) + '</option>'; }).join("") + '</select>' : '') +
      (catEntries.length > 1 ? '<select id="tx-cat"><option value="all">全部分类/仓库 (' + catEntries.length + ')</option>' + catEntries.slice(0, 60).map(function (kv) { return '<option value="' + esc(kv[0]) + '">' + esc(kv[0]) + ' (' + kv[1] + ')</option>'; }).join("") + '</select>' : '') +
      (hasPayout ? '<select id="tx-sort"><option value="default">默认顺序</option><option value="payout_desc">赏金 高→低</option><option value="payout_asc">赏金 低→高</option></select>' : '') +
      (hasTests ? '<select id="tx-sort"><option value="default">默认顺序</option><option value="tests_desc">测试数 多→少</option></select>' : '') +
      '  <span class="explorer-count" id="tx-count"></span>' +
      '</div>' +
      '<div class="md-workbench">' +
      '  <div><div class="md-list" id="tx-list"></div><div class="pager" id="tx-pager"></div></div>' +
      '  <div class="md-inspector" id="tx-inspector"></div>' +
      '</div>';

    var qEl = root.querySelector("#tx-q");
    var splitEl = root.querySelector("#tx-split");
    var catEl = root.querySelector("#tx-cat");
    var sortEl = root.querySelector("#tx-sort");
    var listEl = root.querySelector("#tx-list");
    var pagerEl = root.querySelector("#tx-pager");
    var insEl = root.querySelector("#tx-inspector");
    var countEl = root.querySelector("#tx-count");

    function filterRows() {
      var q = state.q.toLowerCase();
      var rows = raw.filter(function (t) {
        if (state.split !== "all" && t.split !== state.split) return false;
        if (state.cat !== "all" && t.category !== state.cat) return false;
        if (!q) return true;
        return [t.id, t.title_zh, t.title_en, t.category, t.split, t.tags ? t.tags.join(" ") : ""].join(" ").toLowerCase().indexOf(q) !== -1;
      });
      if (state.sort === "payout_desc") rows.sort(function (a, b) { return parseMoney(b.extra && b.extra.payout_usd) - parseMoney(a.extra && a.extra.payout_usd); });
      else if (state.sort === "payout_asc") rows.sort(function (a, b) { return parseMoney(a.extra && a.extra.payout_usd) - parseMoney(b.extra && b.extra.payout_usd); });
      else if (state.sort === "tests_desc") rows.sort(function (a, b) { return ((b.extra && b.extra.total_tests) || 0) - ((a.extra && a.extra.total_tests) || 0); });
      return rows;
    }

    function renderInspector(rows) {
      if (!rows.length) {
        insEl.innerHTML = '<div style="padding:36px;text-align:center;color:var(--ink-3)">无匹配题目</div>';
        return;
      }
      if (state.selectedIdx >= rows.length) state.selectedIdx = 0;
      if (state.selectedIdx < 0) state.selectedIdx = 0;
      var t = rows[state.selectedIdx];
      var zhText = t.full_zh || t.title_zh || "（暂无中文翻译）";
      var enText = t.full_en || t.title_en || "(No English text)";

      var chips = [];
      if (t.split) chips.push('<span class="ins-chip accent">' + esc(t.split) + '</span>');
      if (t.category) chips.push('<span class="ins-chip">' + esc(t.category) + '</span>');
      if (t.difficulty) chips.push('<span class="ins-chip">' + esc(t.difficulty) + '</span>');
      if (t.meta_badge) chips.push('<span class="ins-chip accent">' + esc(t.meta_badge) + '</span>');
      if (t.tags) t.tags.slice(0, 5).forEach(function (tg) { chips.push('<span class="ins-chip">#' + esc(tg) + '</span>'); });

      var extraVisual = "";
      if (t.extra && t.extra.total_tests != null) {
        var tot = t.extra.total_tests, hid = t.extra.hidden_tests || 0, pub = Math.max(0, tot - hid);
        extraVisual = '<div class="ins-card" style="margin-bottom:10px"><div class="ins-card-lbl">公开 vs 隐藏测试用例比例</div>' +
          '<div class="ratio-bar"><div class="ratio-pub" style="width:' + (tot ? pub / tot * 100 : 100).toFixed(1) + '%"></div><div class="ratio-hid" style="width:' + (tot ? hid / tot * 100 : 0).toFixed(1) + '%"></div></div>' +
          '<div style="font-family:var(--font-mono);font-size:11.6px;display:flex;justify-content:space-between"><span>公开：' + pub + '</span><span>隐藏：' + hid + '</span><span>总计：' + tot + '</span></div></div>';
      }

      var contentHtml = "";
      if (state.insTab === "both") {
        contentHtml = extraVisual +
          '<div class="ins-bilingual">' +
          '<div class="ins-card en"><div class="ins-card-lbl">English Original / Prompt</div><div class="ins-md">' + renderMd(enText) + '</div></div>' +
          '<div class="ins-card zh"><div class="ins-card-lbl">中文翻译与要点</div><div class="ins-md">' + renderMd(zhText) + '</div></div>' +
          '</div>';
      } else if (state.insTab === "en") {
        contentHtml = extraVisual + '<div class="ins-card en"><div class="ins-card-lbl">English Original / Prompt</div><div class="ins-md">' + renderMd(enText) + '</div></div>';
      } else if (state.insTab === "zh") {
        contentHtml = extraVisual + '<div class="ins-card zh"><div class="ins-card-lbl">中文翻译与要点</div><div class="ins-md">' + renderMd(zhText) + '</div></div>';
      } else {
        var kv = Object.assign({ id: t.id, split: t.split || "—", category: t.category || "—", difficulty: t.difficulty || "—", badge: t.meta_badge || "—" }, t.extra || {});
        contentHtml = '<div class="ins-kv">' + Object.keys(kv).map(function (k) {
          return '<div class="ins-kv-box"><div class="ins-kv-k">' + esc(k) + '</div><div class="ins-kv-v">' + esc(kv[k]) + '</div></div>';
        }).join("") + '</div>' + (t.tags && t.tags.length ? '<div style="margin-top:12px">' + t.tags.map(function (tg) { return '<span class="chip" style="margin:2px">#' + esc(tg) + '</span>'; }).join("") + '</div>' : '');
      }

      insEl.innerHTML =
        '<div class="ins-head">' +
        '  <div class="ins-head-top">' +
        '    <div><div style="font-family:var(--font-mono);font-size:10.4px;color:#94A3B8;margin-bottom:2px">TASK #' + (state.selectedIdx + 1) + ' / ' + rows.length + '</div>' +
        '    <div class="ins-title">' + esc(t.id) + '</div></div>' +
        '    <div class="ins-actions">' +
        '      <button class="ins-btn" data-ins-prev title="上一题">↑</button>' +
        '      <button class="ins-btn" data-ins-next title="下一题">↓</button>' +
        '      <button class="ins-btn" data-ins-copy>复制 ID</button>' +
        '      <button class="ins-btn" data-ins-max>⤢ 全屏</button>' +
        '    </div>' +
        '  </div>' +
        '  <div class="ins-chips">' + chips.join("") + '</div>' +
        '</div>' +
        '<div class="ins-tabs">' +
        '  <button class="ins-tab' + (state.insTab === "both" ? " active" : "") + '" data-it="both">英中对照</button>' +
        '  <button class="ins-tab' + (state.insTab === "en" ? " active" : "") + '" data-it="en">仅英文</button>' +
        '  <button class="ins-tab' + (state.insTab === "zh" ? " active" : "") + '" data-it="zh">仅中文</button>' +
        '  <button class="ins-tab' + (state.insTab === "meta" ? " active" : "") + '" data-it="meta">结构化元数据</button>' +
        '</div>' +
        '<div class="ins-body">' + contentHtml + '</div>';

      insEl.querySelectorAll("[data-it]").forEach(function (b) {
        b.onclick = function () { state.insTab = b.getAttribute("data-it"); renderInspector(rows); };
      });
      insEl.querySelector("[data-ins-prev]").onclick = function () {
        if (state.selectedIdx > 0) { state.selectedIdx--; state.page = Math.floor(state.selectedIdx / pageSize) + 1; render(); }
      };
      insEl.querySelector("[data-ins-next]").onclick = function () {
        if (state.selectedIdx < rows.length - 1) { state.selectedIdx++; state.page = Math.floor(state.selectedIdx / pageSize) + 1; render(); }
      };
      insEl.querySelector("[data-ins-copy]").onclick = function (e) {
        if (navigator.clipboard) navigator.clipboard.writeText(t.id);
        e.target.textContent = "已复制 ✓"; setTimeout(function () { e.target.textContent = "复制 ID"; }, 1200);
      };
      insEl.querySelector("[data-ins-max]").onclick = function () {
        modal.querySelector("#mdl-title").textContent = t.id + "  (" + (t.split || "") + ")";
        modal.querySelector("#mdl-body").innerHTML =
          '<div class="ins-card en"><div class="ins-card-lbl">English Original / Prompt</div><div class="ins-md">' + renderMd(enText) + '</div></div>' +
          '<div class="ins-card zh"><div class="ins-card-lbl">中文翻译与要点</div><div class="ins-md">' + renderMd(zhText) + '</div></div>';
        modal.classList.add("open");
      };
    }

    function render() {
      var rows = filterRows();
      var totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
      if (state.page > totalPages) state.page = totalPages;
      if (state.selectedIdx >= rows.length) state.selectedIdx = 0;
      var start = (state.page - 1) * pageSize;
      var slice = rows.slice(start, start + pageSize);
      countEl.textContent = rows.length + " / " + raw.length + " 题 · 第 " + state.page + "/" + totalPages + " 页";

      if (!slice.length) {
        listEl.innerHTML = '<div class="callout amber">无匹配题目，请清空关键词或切换筛选。</div>';
        pagerEl.innerHTML = "";
        renderInspector([]);
        return;
      }

      listEl.innerHTML = slice.map(function (t, i) {
        var gi = start + i;
        var badge = t.meta_badge || t.difficulty || t.split || "";
        return '<div class="md-item' + (gi === state.selectedIdx ? " active" : "") + '" data-gi="' + gi + '">' +
          '<div class="md-item-top"><span class="md-id">#' + (gi + 1) + ' ' + esc(t.id) + '</span>' +
          (badge ? '<span class="md-mini">' + esc(badge.slice(0, 18)) + '</span>' : '') + '</div>' +
          '<div class="md-en" style="color:var(--ink);font-weight:600;font-size:12.6px;line-height:1.42;margin-bottom:3px;font-style:normal">' + esc(t.title_en || "") + '</div>' +
          '<div class="md-zh" style="color:var(--ink-2);font-weight:400;font-size:11.9px;line-height:1.42">' + esc(t.title_zh || "") + '</div>' +
        '</div>';
      }).join("");

      listEl.querySelectorAll(".md-item").forEach(function (el) {
        el.onclick = function () {
          state.selectedIdx = parseInt(el.getAttribute("data-gi"), 10);
          listEl.querySelectorAll(".md-item").forEach(function (x) { x.classList.toggle("active", x === el); });
          renderInspector(rows);
        };
      });

      renderInspector(rows);

      if (totalPages <= 1) pagerEl.innerHTML = "";
      else {
        var btns = ['<button type="button" data-p="' + (state.page - 1) + '"' + (state.page <= 1 ? " disabled" : "") + '>←</button>'];
        var pages = [1];
        for (var p = Math.max(2, state.page - 1); p <= Math.min(totalPages - 1, state.page + 1); p++) pages.push(p);
        pages.push(totalPages);
        var prev = 0;
        pages.forEach(function (p) {
          if (p - prev > 1) btns.push('<span style="color:var(--ink-3)">…</span>');
          btns.push('<button type="button" data-p="' + p + '"' + (p === state.page ? ' class="active"' : '') + '>' + p + '</button>');
          prev = p;
        });
        btns.push('<button type="button" data-p="' + (state.page + 1) + '"' + (state.page >= totalPages ? " disabled" : "") + '>→</button>');
        pagerEl.innerHTML = btns.join("");
        pagerEl.querySelectorAll("button[data-p]").forEach(function (b) {
          b.onclick = function () {
            var np = parseInt(b.getAttribute("data-p"), 10);
            if (!isNaN(np) && np >= 1 && np <= totalPages) { state.page = np; state.selectedIdx = (np - 1) * pageSize; render(); }
          };
        });
      }
    }

    qEl.addEventListener("input", function () { state.q = qEl.value.trim(); state.page = 1; state.selectedIdx = 0; render(); });
    if (splitEl) splitEl.addEventListener("change", function () { state.split = splitEl.value; state.page = 1; state.selectedIdx = 0; render(); });
    if (catEl) catEl.addEventListener("change", function () { state.cat = catEl.value; state.page = 1; state.selectedIdx = 0; render(); });
    if (sortEl) sortEl.addEventListener("change", function () { state.sort = sortEl.value; state.page = 1; state.selectedIdx = 0; render(); });
    root.querySelectorAll("[data-dist-k]").forEach(function (el) {
      el.addEventListener("click", function () {
        var val = el.getAttribute("data-dist-k");
        if (distSource.key === "split") { state.split = val; if (splitEl) splitEl.value = val; }
        else { state.cat = val; if (catEl) catEl.value = val; }
        root.querySelectorAll(".dist-legend-item").forEach(function (x) { x.classList.toggle("active", x.getAttribute("data-dist-k") === val); });
        state.page = 1; state.selectedIdx = 0; render();
      });
    });

    render();
  };

  /* 8. Interactive Trajectory / ATIF Player */
  /* Agentic Trajectory Observatory (Log Table + Full Thread + Raw JSON) */
  window.mountTrajectory = function (el, data) {
    if (typeof el === "string") el = document.getElementById(el);
    if (!el || !data || !data.steps) return;
    var tab = "log", indent = true, typeFilter = "all", openIdx = null;

    // Flatten step records into dense observability events (system/user/assistant/tool_call/tool_result/error/verifier)
    var events = [];
    function oneline(s, n) {
      var x = String(s || "").replace(/\s+/g, " ").trim();
      return x.length > (n || 120) ? x.slice(0, n || 120) + "…" : x;
    }
    data.steps.forEach(function (s, si) {
      var src = s.source || "agent";
      var bt = s.badge_type || src;
      if (src === "system" || src === "user") {
        events.push({ type: src, depth: 0, tool: "", summary: oneline(s.message || s.title), content: s.message || "", note: s.note || "", raw: s });
      } else if (src === "verifier") {
        events.push({ type: "verifier", depth: 0, tool: "verifier", summary: oneline((s.title || "") + " " + (s.message || "")), content: [s.message, s.note].filter(Boolean).join("\n\n"), raw: s });
      } else {
        var an = s.action_name || "";
        events.push({
          type: (bt === "fail" || bt === "error") ? "error" : "assistant",
          depth: 0, tool: an,
          summary: (an ? an + "() " : "") + oneline(s.title || s.message || s.reasoning, 88),
          reasoning: s.reasoning || "", content: s.message || "", note: s.note || "", latency: s.latency || "", raw: s
        });
        if (s.action) {
          events.push({ type: "tool_call", depth: 1, tool: an || "tool", summary: (an || "tool") + "(" + oneline(s.action, 82) + ")", args: s.action, content: "", raw: s });
        }
        if (s.observation) {
          var isErr = /error|traceback|failed|exception|exit:\s*[1-9]/i.test(String(s.observation).slice(0, 180));
          events.push({ type: isErr ? "error" : "tool_result", depth: 1, tool: an, summary: oneline(s.observation, 118), content: s.observation, raw: s });
        }
      }
    });
    events.forEach(function (e, i) {
      e.idx = i;
      e.chars = String(e.content || "").length + String(e.args || "").length + String(e.reasoning || "").length;
    });
    function fmtC(n) { return n >= 1024 ? (n / 1024).toFixed(1) + "k" : n + "c"; }
    function cnt(t) { return events.filter(function (e) { return t === "tool" ? (e.type === "tool_call" || e.type === "tool_result") : e.type === t; }).length; }

    function render() {
      var body = "";
      if (tab === "log") {
        var list = events.filter(function (e) {
          if (typeFilter === "all") return true;
          if (typeFilter === "tool") return e.type === "tool_call" || e.type === "tool_result";
          return e.type === typeFilter;
        });
        var rows = list.map(function (e) {
          var isOpen = openIdx === e.idx;
          var indCls = (indent && e.depth === 1) ? " ag-indent" : "";
          var tr = '<tr class="ag-row' + (isOpen ? " open" : "") + '" data-ai="' + e.idx + '">' +
            '<td class="ag-col-t ag-ty-' + esc(e.type) + '">' + esc(e.type) + '</td>' +
            '<td class="ag-col-l">' + e.idx + '</td>' +
            '<td class="ag-col-s' + indCls + '">' + esc(e.summary) + '</td>' +
            '<td class="ag-col-c">' + fmtC(e.chars) + '</td></tr>';
          if (isOpen) {
            var blks = "";
            if (e.reasoning) blks += '<div class="ag-blk think"><div class="ag-blk-h">reasoning / thinking</div><pre>' + esc(e.reasoning) + '</pre></div>';
            if (e.args) blks += '<div class="ag-blk call"><div class="ag-blk-h">tool_call args · ' + esc(e.tool) + '</div><pre>' + esc(e.args) + '</pre></div>';
            if (e.content) blks += '<div class="ag-blk"><div class="ag-blk-h">' + esc(e.type) + '</div><pre>' + esc(e.content) + '</pre></div>';
            if (e.note) blks += '<div class="ag-note">观测要点：' + esc(e.note) + '</div>';
            tr += '<tr class="ag-det"><td colspan="4"><div class="ag-det-box">' + blks + '</div></td></tr>';
          }
          return tr;
        }).join("");
        body = '<div class="ag-subbar">' +
          '<button class="ag-seg' + (indent ? " active" : "") + '" data-ag-ind="1">缩进</button>' +
          '<button class="ag-tf' + (typeFilter === "all" ? " active" : "") + '" data-ag-tf="all">all (' + events.length + ')</button>' +
          '<button class="ag-tf' + (typeFilter === "assistant" ? " active" : "") + '" data-ag-tf="assistant">assistant (' + cnt("assistant") + ')</button>' +
          '<button class="ag-tf' + (typeFilter === "tool" ? " active" : "") + '" data-ag-tf="tool">tool (' + cnt("tool") + ')</button>' +
          (cnt("error") ? '<button class="ag-tf' + (typeFilter === "error" ? " active" : "") + '" data-ag-tf="error" style="color:#FB7185">error (' + cnt("error") + ')</button>' : '') +
          (cnt("verifier") ? '<button class="ag-tf' + (typeFilter === "verifier" ? " active" : "") + '" data-ag-tf="verifier" style="color:#FBBF24">verifier (' + cnt("verifier") + ')</button>' : '') +
          '</div><div class="ag-scroll"><table class="ag-tbl"><thead><tr><th class="ag-col-t">TYPE</th><th class="ag-col-l">L</th><th>内容（点击行展开完整输入 / 输出 / 推理）</th><th class="ag-col-c">CHARS</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
      } else if (tab === "thread") {
        body = '<div class="ag-scroll ag-thread">' + events.map(function (e) {
          var th = e.reasoning ? '<details class="ag-think"><summary>▸ reasoning / thinking (' + e.reasoning.length + ' chars)</summary><pre>' + esc(e.reasoning) + '</pre></details>' : '';
          var txt = e.type === "tool_call" ? e.args : (e.content || e.args || "");
          return '<div class="ag-msg' + (e.depth === 1 ? " nested" : "") + ' ag-b-' + esc(e.type) + '">' +
            '<div class="ag-msg-h"><span class="ag-ty-' + esc(e.type) + '" style="font-weight:700">' + esc(e.type) + '</span><span>L' + e.idx + '</span>' + (e.tool ? '<span style="color:#38BDF8">' + esc(e.tool) + '</span>' : '') + '<span style="margin-left:auto">' + fmtC(e.chars) + '</span></div>' +
            th + (txt ? '<pre class="ag-msg-p">' + esc(txt) + '</pre>' : '') + '</div>';
        }).join("") + '</div>';
      } else {
        body = '<div class="ag-scroll"><pre class="ag-raw">' + esc(JSON.stringify(data, null, 2)) + '</pre></div>';
      }

      var wbHref = data.workbench_href ? '<a class="ag-wb-link" href="' + esc(data.workbench_href) + '">全屏轨迹工作台（含完整原始日志）→</a>' : '';
      el.innerHTML = '<div class="ag-box">' +
        '<div class="ag-head">' +
        '<div class="ag-head-top"><div class="ag-title">' + esc(data.title || "Trajectory Viewer") + '</div>' + wbHref + '</div>' +
        '<div class="ag-meta-row"><span>model: <b>' + esc(data.model || "—") + '</b></span><span>harness: <b>' + esc(data.harness || "—") + '</b></span><span>reward: <b>' + esc(data.reward || "—") + '</b></span><span>events: <b>' + events.length + '</b></span></div>' +
        '<div class="ag-tabs">' +
        '<button class="ag-tab' + (tab === "log" ? " active" : "") + '" data-ag-tab="log">日志表 (' + events.length + ')</button>' +
        '<button class="ag-tab' + (tab === "thread" ? " active" : "") + '" data-ag-tab="thread">完整轨迹</button>' +
        '<button class="ag-tab' + (tab === "raw" ? " active" : "") + '" data-ag-tab="raw">Raw JSON</button>' +
        '</div></div>' + body + '</div>';

      el.querySelectorAll("[data-ag-tab]").forEach(function (b) { b.onclick = function () { tab = b.getAttribute("data-ag-tab"); render(); }; });
      el.querySelectorAll("[data-ag-tf]").forEach(function (b) { b.onclick = function () { typeFilter = b.getAttribute("data-ag-tf"); render(); }; });
      var ind = el.querySelector("[data-ag-ind]");
      if (ind) ind.onclick = function () { indent = !indent; render(); };
      el.querySelectorAll("tr.ag-row").forEach(function (tr) {
        tr.onclick = function () {
          var i = parseInt(tr.getAttribute("data-ai"), 10);
          openIdx = openIdx === i ? null : i;
          render();
        };
      });
    }
    render();
  };

  document.addEventListener("DOMContentLoaded", function () {
    initTabs();
    initDirFilter();
  });
})();
