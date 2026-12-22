(function () {
      const RUNS = window.REAL_TRACES_BUNDLE || [];
      const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const fmtC = (n) => n >= 1024 ? (n / 1024).toFixed(1) + "k" : n + "c";

      const totEv = RUNS.reduce((a, r) => a + r.event_count, 0);
      const totTc = RUNS.reduce((a, r) => a + r.tool_call_count, 0);
      document.getElementById("wb-side-cnt").textContent = RUNS.length + " runs";
      document.getElementById("wb-stat-chip").textContent = `${RUNS.length} runs · ${totEv} events · ${totTc} tool calls`;

      const bms = Array.from(new Set(RUNS.map(r => r.benchmark)));
      const bmSel = document.getElementById("bm-filter");
      bmSel.innerHTML = `<option value="all">全部 benchmark (${bms.length})</option>` + bms.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join("");

      const params = new URLSearchParams(location.search);
      const want = params.get("run");
      const initRun = (want && RUNS.find(r => r.id === want || r.slug === want)) || RUNS[0];
      if (want) {
        setTimeout(() => document.getElementById("workbench")?.scrollIntoView({ behavior: "smooth" }), 220);
      }

      const state = { q: "", status: "all", bm: "all", runId: initRun ? initRun.id : "", tab: "log", indent: true, order: "tree", typeFilter: "all", logQ: "", openIdx: null };

      document.querySelectorAll("#status-pills .wb-pill").forEach(btn => {
        const st = btn.getAttribute("data-st");
        const c = st === "all" ? RUNS.length : RUNS.filter(r => r.status === st).length;
        btn.textContent = btn.textContent + " " + c;
        btn.onclick = () => {
          state.status = st;
          document.querySelectorAll("#status-pills .wb-pill").forEach(x => x.classList.toggle("active", x === btn));
          renderSide();
        };
      });
      document.getElementById("run-q").oninput = (e) => { state.q = e.target.value.trim().toLowerCase(); renderSide(); };
      bmSel.onchange = (e) => { state.bm = e.target.value; renderSide(); };

      function curRun() { return RUNS.find(r => r.id === state.runId) || RUNS[0]; }
      function copyTxt(txt, btn) {
        if (navigator.clipboard) navigator.clipboard.writeText(txt);
        const o = btn.textContent; btn.textContent = "已复制"; setTimeout(() => btn.textContent = o, 1000);
      }

      function renderSide() {
        const list = RUNS.filter(r => {
          if (state.status !== "all" && r.status !== state.status) return false;
          if (state.bm !== "all" && r.benchmark !== state.bm) return false;
          if (!state.q) return true;
          return [r.title, r.instance_id, r.model, r.benchmark, r.harness, r.lang].join(" ").toLowerCase().includes(state.q);
        });
        const el = document.getElementById("run-list");
        el.innerHTML = list.length ? list.map(r => {
          const cost = r.cost_usd != null ? `<span style="color:var(--amber);font-weight:600">$${r.cost_usd.toFixed(2)}</span>` : "";
          return `<div class="wb-rc ${r.id === state.runId ? "active" : ""}" data-id="${esc(r.id)}">
            <div class="wb-rc-top"><span class="wb-dot ${esc(r.status)}"></span><div class="wb-rc-t">${esc(r.title)}</div></div>
            <div class="wb-rc-id">#${esc(r.instance_id)}</div>
            <div class="wb-rc-m"><span class="wb-rc-tag">${esc(r.benchmark)}</span><span>${r.event_count} ev</span><span>${r.tool_call_count} tool</span>${cost}</div>
          </div>`;
        }).join("") : `<div style="padding:20px;text-align:center;color:var(--ink-3);font-size:12px">无匹配运行记录</div>`;
        el.querySelectorAll(".wb-rc").forEach(c => c.onclick = () => {
          state.runId = c.getAttribute("data-id"); state.openIdx = null; state.logQ = ""; state.typeFilter = "all";
          renderSide(); renderMain();
        });
      }

      function renderMain() {
        const r = curRun();
        const pane = document.getElementById("main-pane");
        if (!r) return;
        const costStr = r.cost_usd != null ? `<span>cost: <strong style="color:var(--amber)">$${r.cost_usd.toFixed(4)}</strong></span>` : "";
        const durStr = r.duration_s != null ? `<span>wall: <strong>${r.duration_s}s</strong></span>` : "";
        const tokStr = (r.tokens_in || r.tokens_out) ? `<span>tokens: <strong>${Math.round(r.tokens_in||0).toLocaleString()} in / ${Math.round(r.tokens_out||0).toLocaleString()} out</strong></span>` : "";

        const head = `<div class="wb-head">
          <div class="wb-head-top">
            <div class="wb-title-row"><span class="wb-dot ${esc(r.status)}" style="margin-top:0"></span><div class="wb-title">${esc(r.title)}</div><span class="wb-badge ${esc(r.status)}">${esc(r.reward_label)}</span></div>
            <div style="display:flex;gap:6px">
              <a class="wb-seg" href="benchmarks/${esc(r.slug)}.html">基准详情页 →</a>
              ${r.provenance_url ? `<a class="wb-seg" href="${esc(r.provenance_url)}" target="_blank" rel="noopener">原始数据源 ↗</a>` : ""}
            </div>
          </div>
          <div class="wb-sub">
            <span>model: <strong>${esc(r.model)}</strong></span>
            <span>harness: <strong>${esc(r.harness)}</strong></span>
            <span>events: <strong>${r.event_count}</strong></span>
            <span>tools: <strong>${r.tool_call_count}</strong></span>
            ${r.error_count ? `<span style="color:var(--crimson)">errors: <strong>${r.error_count}</strong></span>` : ""}
            ${costStr}${durStr}${tokStr}
          </div>
          <div class="wb-tabs">
            <button class="wb-tab ${state.tab==="log"?"active":""}" data-tab="log">日志表<span class="wb-cnt">${r.event_count}</span></button>
            <button class="wb-tab ${state.tab==="thread"?"active":""}" data-tab="thread">完整轨迹<span class="wb-cnt">${r.events.filter(e=>e.depth===0).length}</span></button>
            <button class="wb-tab ${state.tab==="waterfall"?"active":""}" data-tab="waterfall">瀑布流</button>
            <button class="wb-tab ${state.tab==="eval"?"active":""}" data-tab="eval">评判与指标</button>
            <button class="wb-tab ${state.tab==="raw"?"active":""}" data-tab="raw">Raw JSON</button>
          </div>
        </div>`;

        let body = "";
        if (state.tab === "log") {
          const evs = r.events.filter(e => {
            if (state.typeFilter !== "all") {
              if (state.typeFilter === "tool" && e.type !== "tool_call" && e.type !== "tool_result") return false;
              else if (state.typeFilter !== "tool" && e.type !== state.typeFilter) return false;
            }
            if (!state.logQ) return true;
            return [e.type, e.tool_name, e.summary, e.content, e.args, e.reasoning].join(" ").toLowerCase().includes(state.logQ);
          });
          const cnt = (t) => r.events.filter(e => t === "tool" ? (e.type==="tool_call"||e.type==="tool_result") : e.type===t).length;
          const rows = evs.map(e => {
            const open = state.openIdx === e.idx;
            const ind = (state.indent && state.order === "tree" && e.depth === 1) ? "wb-ind" : "";
            let tr = `<tr class="wb-row ${open?"open":""}" data-eidx="${e.idx}">
              <td class="wcol-t ty-${esc(e.type)}">${esc(e.type)}</td>
              <td class="wcol-l">${e.idx}</td>
              <td class="${ind}"><span class="${e.type==='tool_result'?'wb-sum-dim':'wb-sum'}">${esc(e.summary)}</span></td>
              <td class="wcol-c">${fmtC(e.chars)}</td>
            </tr>`;
            if (open) {
              let blks = "";
              if (e.reasoning) blks += `<div class="wb-blk think"><div class="wb-blk-h"><span>reasoning / thinking</span><button class="wb-copy" data-cp="r">复制</button></div><pre class="wb-pre">${esc(e.reasoning)}</pre></div>`;
              if (e.args) blks += `<div class="wb-blk call"><div class="wb-blk-h"><span>tool_call args · ${esc(e.tool_name)}</span><button class="wb-copy" data-cp="a">复制</button></div><pre class="wb-pre">${esc(e.args)}</pre></div>`;
              if (e.content) blks += `<div class="wb-blk ${e.type==='error'?'err':''}"><div class="wb-blk-h"><span>${esc(e.type)}${e.exit_code!=null?' · exit_code='+e.exit_code:''}</span><button class="wb-copy" data-cp="c">复制</button></div><pre class="wb-pre">${esc(e.content)}</pre></div>`;
              if (e.note) blks += `<div style="font-size:12px;color:var(--amber)">备注：${esc(e.note)}</div>`;
              tr += `<tr class="wb-det"><td colspan="4"><div class="wb-det-box">${blks || '<span style="color:var(--ink-3)">(empty)</span>'}</div></td></tr>`;
            }
            return tr;
          }).join("");
          body = `<div class="wb-subbar">
            <button class="wb-seg ${state.order==='tree'?'active':''}" data-ord="tree">树序</button>
            <button class="wb-seg ${state.order==='seq'?'active':''}" data-ord="seq">平铺</button>
            <button class="wb-seg ${state.indent?'active':''}" id="btn-ind">缩进</button>
            <span style="color:var(--line-strong)">|</span>
            <button class="wb-tf ${state.typeFilter==='all'?'active':''}" data-tf="all">all (${r.event_count})</button>
            ${cnt("system") ? `<button class="wb-tf ${state.typeFilter==='system'?'active':''}" data-tf="system">system (${cnt("system")})</button>` : ""}
            <button class="wb-tf ${state.typeFilter==='user'?'active':''}" data-tf="user">user (${cnt("user")})</button>
            <button class="wb-tf ${state.typeFilter==='assistant'?'active':''}" data-tf="assistant">assistant (${cnt("assistant")})</button>
            <button class="wb-tf ${state.typeFilter==='tool'?'active':''}" data-tf="tool">tool (${cnt("tool")})</button>
            ${cnt("error") ? `<button class="wb-tf ${state.typeFilter==='error'?'active':''}" data-tf="error" style="color:var(--crimson)">error (${cnt("error")})</button>` : ""}
            ${cnt("verifier") ? `<button class="wb-tf ${state.typeFilter==='verifier'?'active':''}" data-tf="verifier" style="color:var(--amber)">verifier (${cnt("verifier")})</button>` : ""}
            <input class="wb-grep" id="log-q" type="search" placeholder="grep events…" value="${esc(state.logQ)}">
          </div>
          <div class="wb-body"><table class="wb-tbl"><thead><tr><th class="wcol-t">TYPE</th><th class="wcol-l">L</th><th>内容（点击任意行展开完整参数 / 输出 / 推理）</th><th class="wcol-c">CHARS</th></tr></thead><tbody>${rows || '<tr><td colspan="4" style="padding:26px;text-align:center;color:var(--ink-3)">无匹配事件</td></tr>'}</tbody></table></div>`;
        } else if (state.tab === "thread") {
          body = `<div class="wb-body"><div class="wb-thread">${r.events.map(e => {
            const cls = `${e.depth===1?'nested':''} ${e.type==='error'?'err':''} ${e.type==='user'?'user':''} ${e.type==='verifier'?'verifier':''}`;
            const th = e.reasoning ? `<details class="wb-think"><summary>▸ reasoning / thinking (${e.reasoning.length} chars)</summary><pre class="wb-msg-p" style="background:var(--violet-bg)">${esc(e.reasoning)}</pre></details>` : "";
            const txt = e.type === "tool_call" ? e.args : (e.content || e.args || "");
            return `<div class="wb-msg ${cls}"><div class="wb-msg-h"><span class="ty-${esc(e.type)}" style="font-weight:700">${esc(e.type)}</span><span>L${e.idx}</span>${e.tool_name?`<span style="color:var(--cobalt)">${esc(e.tool_name)}</span>`:''}<span style="margin-left:auto">${fmtC(e.chars)}</span></div>${th}${txt?`<pre class="wb-msg-p">${esc(txt)}</pre>`:''}</div>`;
          }).join("")}</div></div>`;
        } else if (state.tab === "waterfall") {
          const colMap = { system:"#64748B", user:"#15803D", assistant:"#6D28D9", tool_call:"#1D4ED8", tool_result:"#4338CA", error:"#BE123C", verifier:"#B45309" };
          const totC = Math.max(1, r.events.reduce((a, e) => a + Math.max(40, e.chars), 0));
          let cur = 0;
          const rows = r.events.map(e => {
            const w = Math.max(0.8, (Math.max(40, e.chars) / totC) * 100);
            const left = Math.min(99.2, cur);
            cur += (Math.max(40, e.chars) / totC) * 100;
            return `<div class="wb-wf-row"><span class="ty-${esc(e.type)}" style="font-weight:700">${esc(e.type)}</span><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink-2)">L${e.idx} ${esc(e.summary)}</span><div class="wb-wf-track"><div class="wb-wf-bar" style="left:${left.toFixed(2)}%;width:${w.toFixed(2)}%;background:${colMap[e.type]||'#4338CA'}"></div></div><span style="text-align:right;color:var(--ink-3)">${fmtC(e.chars)}</span></div>`;
          }).join("");
          body = `<div class="wb-body"><div class="wb-wf"><div class="callout amber" style="font-size:12px;margin-bottom:12px">注：多数公开轨迹未记录逐事件毫秒时间戳，故瀑布流按真实<strong>事件字符体积占比（payload weight）</strong>顺序列出；总墙钟时间见「评判与指标」。</div>${rows}</div></div>`;
        } else if (state.tab === "eval") {
          const lastV = [...r.events].reverse().find(e => e.type === "verifier");
          body = `<div class="wb-body"><div class="wb-eval">
            <div class="wb-kpis">
              <div class="wb-kpi"><div class="wb-kpi-k">Reward / Status</div><div class="wb-kpi-v" style="font-size:15px;color:${r.status==='pass'?'var(--forest)':r.status==='fail'?'var(--crimson)':'var(--amber)'}">${esc(r.reward_label)}</div></div>
              <div class="wb-kpi"><div class="wb-kpi-k">Events (L)</div><div class="wb-kpi-v">${r.event_count}</div></div>
              <div class="wb-kpi"><div class="wb-kpi-k">Tool Calls</div><div class="wb-kpi-v">${r.tool_call_count}</div></div>
              <div class="wb-kpi"><div class="wb-kpi-k">Errors</div><div class="wb-kpi-v" style="color:${r.error_count?'var(--crimson)':'var(--forest)'}">${r.error_count}</div></div>
              <div class="wb-kpi"><div class="wb-kpi-k">Cost USD</div><div class="wb-kpi-v">${r.cost_usd!=null?'$'+r.cost_usd.toFixed(2):'—'}</div></div>
              <div class="wb-kpi"><div class="wb-kpi-k">Wall Time</div><div class="wb-kpi-v">${r.duration_s!=null?r.duration_s+'s':'—'}</div></div>
            </div>
            <div class="callout teal" style="font-size:12.8px;line-height:1.7">
              <div><strong>Benchmark</strong>：${esc(r.benchmark)} · <a href="benchmarks/${esc(r.slug)}.html">打开基准详情页 →</a></div>
              <div><strong>Model / Harness</strong>：<code>${esc(r.model)}</code> / <code>${esc(r.harness)}</code></div>
              <div><strong>Instance ID</strong>：<code>${esc(r.instance_id)}</code></div>
              <div><strong>Tokens</strong>：${(r.tokens_in||r.tokens_out)?`${Math.round(r.tokens_in||0).toLocaleString()} in / ${Math.round(r.tokens_cached||0).toLocaleString()} cached / ${Math.round(r.tokens_out||0).toLocaleString()} out`:'数据源未披露 token 统计'}</div>
              <div><strong>Provenance</strong>：${esc(r.provenance_label)} ${r.provenance_url?`· <a href="${esc(r.provenance_url)}" target="_blank" rel="noopener">${esc(r.provenance_url)} ↗</a>`:''}</div>
            </div>
            ${lastV?`<div class="wb-blk"><div class="wb-blk-h"><span>verifier verdict</span></div><pre class="wb-pre">${esc(lastV.content||lastV.summary)}</pre></div>`:''}
          </div></div>`;
        } else {
          const js = JSON.stringify(r, null, 2);
          body = `<div class="wb-subbar"><button class="wb-seg active" id="btn-cp-raw">复制完整 JSON</button><button class="wb-seg" id="btn-dl-raw">下载 .json</button><span style="font-family:var(--font-mono);font-size:11px;color:var(--ink-3)">${(js.length/1024).toFixed(1)} KB</span></div><div class="wb-body"><pre class="wb-raw">${esc(js)}</pre></div>`;
        }

        pane.innerHTML = head + body;
        pane.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { state.tab = b.getAttribute("data-tab"); renderMain(); });
        pane.querySelectorAll("[data-ord]").forEach(b => b.onclick = () => { state.order = b.getAttribute("data-ord"); renderMain(); });
        const bi = pane.querySelector("#btn-ind"); if (bi) bi.onclick = () => { state.indent = !state.indent; renderMain(); };
        pane.querySelectorAll("[data-tf]").forEach(b => b.onclick = () => { state.typeFilter = b.getAttribute("data-tf"); renderMain(); });
        const lq = pane.querySelector("#log-q");
        if (lq) lq.oninput = (e) => { state.logQ = e.target.value.trim().toLowerCase(); const p = e.target.selectionStart; renderMain(); const nq = pane.querySelector("#log-q"); if (nq) { nq.focus(); nq.setSelectionRange(p, p); } };
        pane.querySelectorAll("tr.wb-row").forEach(tr => tr.onclick = () => { const i = parseInt(tr.getAttribute("data-eidx"), 10); state.openIdx = state.openIdx === i ? null : i; renderMain(); });
        pane.querySelectorAll(".wb-copy").forEach(btn => btn.onclick = (e) => {
          e.stopPropagation(); const ev = r.events[state.openIdx]; if (!ev) return;
          const k = btn.getAttribute("data-cp"); copyTxt(k==="r"?ev.reasoning:(k==="a"?ev.args:ev.content), btn);
        });
        const cpr = pane.querySelector("#btn-cp-raw"); if (cpr) cpr.onclick = () => copyTxt(JSON.stringify(r, null, 2), cpr);
        const dlr = pane.querySelector("#btn-dl-raw"); if (dlr) dlr.onclick = () => {
          const blob = new Blob([JSON.stringify(r, null, 2)], { type: "application/json" });
          const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = r.id + ".json"; a.click();
        };
      }

      renderSide();
      renderMain();
    })();