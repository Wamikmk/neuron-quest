/* Neuron Quest engine: state, router, journey map, level runner, beat types. */
(function (NQ) {
  const U = NQ.U, h = U.h, UI = NQ.UI;

  /* ---------- state ---------- */
  const DEFAULT = () => ({ v: 1, levels: {}, xp: 0, cards: {}, log: [], predictions: [], mis: {}, started: U.today(), teacher: false });
  NQ.S = Object.assign(DEFAULT(), U.store.get("state", {}));
  NQ.save = () => U.store.set("state", NQ.S);
  NQ.resetAll = () => { U.store.clear(); NQ.S = DEFAULT(); NQ.save(); location.hash = "#/"; NQ.route(); };
  NQ.xp = (n, why) => {
    NQ.S.xp += n;
    NQ.save();
    const x = U.$("#xp");
    if (x) { x.textContent = NQ.S.xp + " XP"; x.animate([{ transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 300 }); }
  };
  NQ.logEvent = (type, data) => {
    NQ.S.log.push(Object.assign({ t: type, d: U.today() }, data));
    if (NQ.S.log.length > 600) NQ.S.log.splice(0, NQ.S.log.length - 600);
    NQ.save();
  };

  /* ---------- registry ---------- */
  NQ.ACTS = [
    { n: 1, title: "The Single Neuron", blurb: "A function with knobs, a way to measure wrongness, and a way to walk downhill." },
    { n: 2, title: "The Wall", blurb: "One neuron hits a limit you can prove. Hidden layers break through by bending space." },
    { n: 3, title: "Forward and Backward", blurb: "Layers as matrices, blame flowing backward, and the full training loop." },
    { n: 4, title: "When Training Breaks", blurb: "Case files with planted flaws, and the difference between memorizing and learning." },
    { n: 5, title: "Hero", blurb: "Write the network yourself, teach it to read handwriting, then explain it cold." },
  ];
  NQ.LEVELS = [];
  NQ.level = (def) => { def.index = NQ.LEVELS.length; NQ.LEVELS.push(def); };
  NQ.byId = (id) => NQ.LEVELS.find((l) => l.id === id);
  NQ.isDone = (id) => !!(NQ.S.levels[id] && NQ.S.levels[id].done);
  NQ.unlocked = (def) => NQ.S.teacher || def.index === 0 || NQ.isDone(NQ.LEVELS[def.index - 1].id);
  NQ.nextLevel = () => NQ.LEVELS.find((l) => !NQ.isDone(l.id));

  /* ---------- theme ---------- */
  NQ.applyTheme = (t) => {
    if (!t) {
      try { t = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"; } catch (e) { t = "dark"; }
    }
    document.documentElement.dataset.theme = t;
    U.resetColors();
    NQ.Plot && NQ.Plot.redrawAll();
  };

  /* ---------- shell ---------- */
  const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke-width="1.6"><path d="M6 9 L16 16 L6 23 M16 16 L26 16" stroke="var(--muted)"/><circle cx="6" cy="9" r="3.2" fill="var(--panel)" stroke="var(--a)"/><circle cx="6" cy="23" r="3.2" fill="var(--panel)" stroke="var(--a)"/><circle cx="16" cy="16" r="4" fill="var(--cut)" stroke="var(--cut)"/><circle cx="26" cy="16" r="3.2" fill="var(--panel)" stroke="var(--b)"/></g></svg>`;
  function shell() {
    const due = NQ.Review ? NQ.Review.dueCount() : 0;
    const top = h("header.top",
      h("a.brand", { href: "#/", html: LOGO + "<b>Neuron Quest</b>" }),
      h("nav.nav",
        h("a", { href: "#/", "data-r": "map", text: "Journey" }),
        h("a", { href: "#/review", "data-r": "review" }, "Review", due ? h("span.badge", String(due)) : null),
        h("a", { href: "#/lab", "data-r": "lab", text: "Lab" }),
        h("a", { href: "#/codex", "data-r": "codex", text: "Codex" }),
        h("a", { href: "#/export", "data-r": "export", text: "Export" })
      ),
      h("span.xp#xp", NQ.S.xp + " XP"),
      h("button.iconbtn", {
        title: "Toggle theme", "aria-label": "Toggle theme", html: "◐",
        on: { click: () => { NQ.S.theme = document.documentElement.dataset.theme === "light" ? "dark" : "light"; NQ.save(); NQ.applyTheme(NQ.S.theme); } },
      })
    );
    return top;
  }

  /* ---------- router ---------- */
  NQ.route = () => {
    const root = U.$("#app");
    root.innerHTML = "";
    root.appendChild(shell());
    const main = h("main");
    root.appendChild(main);
    const parts = (location.hash || "#/").slice(2).split("/");
    let r = parts[0] || "map";
    U.$$(".nav a").forEach((a) => a.classList.toggle("on", a.dataset.r === r || (r === "l" && a.dataset.r === "map")));
    window.scrollTo(0, 0);
    if (r === "l") {
      const def = NQ.byId(parts[1]);
      if (def && NQ.unlocked(def)) return runLevel(def, main);
      r = "map";
    }
    const page = NQ.Pages && NQ.Pages[r];
    if (page) return page(main);
    renderMap(main);
  };
  window.addEventListener("hashchange", NQ.route);

  /* ---------- journey map ---------- */
  function renderMap(main) {
    const done = NQ.LEVELS.filter((l) => NQ.isDone(l.id)).length;
    const nxt = NQ.nextLevel();
    const due = NQ.Review ? NQ.Review.dueCount() : 0;
    main.appendChild(h("section.hero",
      h("div",
        h("div.eyebrow", "Vanilla neural networks, zero to hero"),
        h("h1", { html: "Build a brain <em>from nothing.</em>" }),
        h("p.prose.muted", "Fifteen levels. You will fit a line by hand, prove why one neuron fails, bend space with a hidden layer, trace blame backward through a network, debug broken trainers, write the whole thing in code, and teach it to read your handwriting. The journey map below is itself a network: every level you finish lights a neuron."),
        h("div.row",
          nxt ? UI.btn(done ? "Continue: " + nxt.title + " →" : "Start the journey →", () => (location.hash = "#/l/" + nxt.id), "primary") : UI.btn("Journey complete. Review →", () => (location.hash = "#/review"), "primary"),
          due ? UI.btn(due + " review" + (due > 1 ? "s" : "") + " due", () => (location.hash = "#/review"), "ghost") : null
        )
      ),
      h("div.stats",
        h("div.stat", h("b", done + "/" + NQ.LEVELS.length), h("span", "neurons lit")),
        h("div.stat", h("b", String(NQ.S.xp)), h("span", "experience")),
        h("div.stat", h("b", NQ.Review ? NQ.Review.masteryPct() + "%" : "0%"), h("span", "nodes fluent"))
      )
    ));
    const wrap = h("div.mapwrap");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("mapedges");
    wrap.appendChild(svg);
    const cardsByAct = [];
    for (const act of NQ.ACTS) {
      const lv = NQ.LEVELS.filter((l) => l.act === act.n);
      const grid = h("div.nodes");
      const cards = [];
      for (const l of lv) {
        const isDone = NQ.isDone(l.id), open = NQ.unlocked(l), isNext = nxt && nxt.id === l.id;
        const c = h("button.lvl" + (isDone ? ".done" : "") + (isNext ? ".next" : "") + (!open ? ".locked" : ""),
          { on: { click: () => (open ? (location.hash = "#/l/" + l.id) : U.toast("Finish the previous level to light this neuron.")) } },
          h("span.orb", isDone ? "✓" : String(l.index + 1)),
          l.tag ? h("span.tag." + l.tag, l.tag) : null,
          h("b", l.title),
          h("small", l.blurb)
        );
        c._done = isDone; c._next = isNext;
        cards.push(c);
        grid.appendChild(c);
      }
      cardsByAct.push(cards);
      wrap.appendChild(h("section.act",
        h("div.acthead", h("span.eyebrow", "Act " + act.n), h("h3", act.title), h("p", act.blurb)),
        grid
      ));
    }
    main.appendChild(wrap);
    main.appendChild(h("p.foot", "Progress is saved in this browser. Export it anytime for your /wrap and /feynman sessions."));
    const drawEdges = () => {
      if (!wrap.isConnected) return;
      const R = wrap.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${R.width} ${R.height}`);
      let d = "";
      svg.innerHTML = "";
      for (let k = 0; k + 1 < cardsByAct.length; k++) {
        const rowOf = (cards, pick) => { const t = cards.map((c) => c.getBoundingClientRect().top); const v = pick(...t); return cards.filter((c, i) => Math.abs(t[i] - v) < 4); };
        for (const a of rowOf(cardsByAct[k], Math.max)) for (const b of rowOf(cardsByAct[k + 1], Math.min)) {
          const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
          const x1 = ra.left + ra.width / 2 - R.left, y1 = ra.bottom - R.top;
          const x2 = rb.left + rb.width / 2 - R.left, y2 = rb.top - R.top;
          const my = (y1 + y2) / 2;
          const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
          p.setAttribute("d", `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`);
          if (a._done && b._done) p.setAttribute("class", "lit");
          else if (a._done && b._next) p.setAttribute("class", "live");
          svg.appendChild(p);
        }
      }
      /* links inside an act (left to right) */
      for (const cards of cardsByAct) for (let i = 0; i + 1 < cards.length; i++) {
        const ra = cards[i].getBoundingClientRect(), rb = cards[i + 1].getBoundingClientRect();
        if (Math.abs(ra.top - rb.top) > 4) continue;
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const y = ra.top + 28 - R.top;
        p.setAttribute("d", `M${ra.right - R.left},${y} L${rb.left - R.left},${rb.top + 28 - R.top}`);
        if (cards[i]._done && (cards[i + 1]._done)) p.setAttribute("class", "lit");
        else if (cards[i]._done && cards[i + 1]._next) p.setAttribute("class", "live");
        svg.appendChild(p);
      }
    };
    requestAnimationFrame(drawEdges);
    new ResizeObserver(drawEdges).observe(wrap);
  }

  /* ---------- level runner ---------- */
  function runLevel(def, main) {
    const st = (NQ.S.levels[def.id] = NQ.S.levels[def.id] || { beat: 0, done: false, met: {} });
    const act = NQ.ACTS.find((a) => a.n === def.act);
    const n = def.beats.length;
    const dots = h("div.beats");
    for (let i = 0; i < n; i++) dots.appendChild(h("i", { on: { click: () => (st.met[i] || i <= maxReach()) && show(i) } }));
    main.appendChild(h("div.lhead",
      h("div", h("div.eyebrow", "Act " + act.n + " · Level " + (def.index + 1) + (def.tag ? " · " + def.tag : "")), h("h1", def.title)),
      UI.btn("← Journey", () => (location.hash = "#/"), "ghost small"),
      dots
    ));
    const stage = h("div");
    main.appendChild(stage);
    const back = UI.btn("← Back", () => show(cur - 1), "ghost");
    const hint = h("div.hint");
    const next = UI.btn("Next →", () => (cur < n - 1 ? show(cur + 1) : complete()), "primary");
    main.appendChild(h("div.lfoot", back, hint, next));
    let cur = 0;
    const maxReach = () => { let i = 0; while (i < n && st.met[i]) i++; return i; };

    function markMet(i) {
      if (!st.met[i]) { st.met[i] = true; NQ.xp(10); }
      NQ.save();
      if (i === cur) { next.disabled = false; hint.textContent = ""; }
    }
    function show(i) {
      if (i < 0 || i >= n) return;
      cur = i;
      st.beat = i;
      NQ.save();
      stage.innerHTML = "";
      const beat = def.beats[i];
      const card = h("div.card.beat");
      stage.appendChild(card);
      const rng = U.rng(U.seed());
      const ctx = {
        def, st, rng, el: card,
        done: () => markMet(i),
        met: !!st.met[i],
        data: (st.data = st.data || {}),
      };
      try {
        (Beats[beat.t] || Beats.story)(card, beat, ctx);
      } catch (e) {
        console.error(e);
        card.appendChild(h("div.feedback.bad", "This step failed to load: " + e.message));
        markMet(i);
      }
      Array.from(dots.children).forEach((d, k) => { d.className = k === i ? "cur" : st.met[k] ? "done" : ""; });
      back.disabled = i === 0;
      next.innerHTML = i === n - 1 ? "Finish level ✓" : "Next →";
      next.disabled = !st.met[i];
      hint.textContent = st.met[i] ? "" : beat.t === "predict" ? "Commit a prediction to continue" : beat.t === "num" ? "Solve it to continue" : beat.t === "play" ? "Reach the goal to continue" : "";
      if (beat.t === "story" || beat.t === "math") markMet(i);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    function complete() {
      const first = !st.done;
      st.done = true;
      st.completedAt = st.completedAt || U.today();
      NQ.save();
      if (first) {
        NQ.xp(50);
        NQ.logEvent("level", { id: def.id });
        NQ.Review && NQ.Review.enroll(def.id);
      }
      stage.innerHTML = "";
      main.querySelector(".lfoot").remove();
      Array.from(dots.children).forEach((d) => (d.className = "done"));
      const nl = NQ.LEVELS[def.index + 1];
      const cards = NQ.Cards ? NQ.Cards.forLevel(def.id) : [];
      stage.appendChild(h("div.card.complete.beat",
        h("div.big", "✓"),
        h("h2", "Neuron lit: " + def.title),
        h("p.prose.muted", { style: { margin: "0 auto 14px" }, html: def.outro || "Level complete." }),
        cards.length ? h("p.muted", { html: `<b class="tc">${cards.length} drill cards</b> joined your review deck. They come due tomorrow, because retrieval works best after some forgetting.` }) : null,
        h("div.row", { style: { justifyContent: "center", marginTop: "16px" } },
          UI.btn("Journey map", () => (location.hash = "#/"), "ghost"),
          nl ? UI.btn("Next: " + nl.title + " →", () => (location.hash = "#/l/" + nl.id), "primary") : UI.btn("Export your progress →", () => (location.hash = "#/export"), "primary")
        )
      ));
      if (first && NQ.Pages.refreshBadge) NQ.Pages.refreshBadge();
    }
    show(Math.min(st.beat || 0, n - 1));
  }

  /* ---------- beat types ---------- */
  const Beats = (NQ.Beats = {});
  const kind = (k, label) => h("div.kind." + k, label);

  Beats.story = (el, b, ctx) => {
    el.appendChild(kind(b.wall ? "wall" : "story", b.label || "Story"));
    if (b.title) el.appendChild(h("h2", { html: b.title }));
    if (b.mount) {
      const body = h("div.grid2" + (b.even ? ".even" : ""), h("div.prose", { html: b.body || "" }), h("div"));
      el.appendChild(body);
      b.mount(body.lastChild, ctx);
    } else el.appendChild(h("div.prose", { html: b.body || "" }));
  };

  Beats.math = (el, b) => {
    el.appendChild(kind("math", "Formalize"));
    if (b.title) el.appendChild(h("h2", { html: b.title }));
    if (b.body) el.appendChild(h("div.prose", { html: b.body }));
    for (const f of b.formulas || []) {
      el.appendChild(h("div.inset.formula", { html: "$$" + f.tex + "$$" }));
      if (f.terms) el.appendChild(h("div.terms", f.terms.map((t) => h("div.term", h("div.tx", { html: "$" + t.tex + "$" }), h("div", { html: t.say })))));
      el.appendChild(h("div.spacer"));
    }
    if (b.after) el.appendChild(h("div.prose", { html: b.after }));
  };

  Beats.predict = (el, b, ctx) => {
    el.appendChild(kind("predict", "Predict, then commit"));
    if (b.title) el.appendChild(h("h2", { html: b.title }));
    if (b.body) el.appendChild(h("div.prose", { html: b.body }));
    if (b.mount) { const m = h("div"); el.appendChild(m); b.mount(m, ctx); }
    el.appendChild(h("p.qbox", { html: "<b>" + b.q + "</b>" }));
    const opts = h("div.opts");
    let sel = -1;
    const order = b.keep ? b.opts.map((_, i) => i) : ctx.rng.shuffle(b.opts.map((_, i) => i));
    const btns = order.map((oi, k) => {
      const o = b.opts[oi];
      const bt = h("button.opt", { "data-k": "ABCDEFG"[k], html: o.t });
      bt.addEventListener("click", () => {
        if (committed) return;
        sel = oi;
        btns.forEach((x) => x.classList.remove("sel"));
        bt.classList.add("sel");
        commit.disabled = false;
      });
      bt._oi = oi;
      opts.appendChild(bt);
      return bt;
    });
    el.appendChild(opts);
    let committed = false;
    const fb = h("div");
    const commit = UI.btn("Commit prediction", () => {
      if (sel < 0 || committed) return;
      committed = true;
      commit.remove();
      const o = b.opts[sel];
      btns.forEach((x) => {
        x.disabled = true;
        x.classList.remove("sel");
        if (b.opts[x._oi].ok) x.classList.add("right");
        else if (x._oi === sel) x.classList.add("wrong");
      });
      NQ.S.predictions.push({ l: ctx.def.id, q: b.id || b.q.slice(0, 40), ok: !!o.ok, d: U.today() });
      if (!o.ok && o.mis) NQ.S.mis[o.mis] = (NQ.S.mis[o.mis] || 0) + 1;
      if (o.ok && !ctx.met) NQ.xp(5);
      const right = b.opts.find((x) => x.ok);
      fb.appendChild(h("div.feedback" + (o.ok ? "" : ".bad"), { html: (o.ok ? "<p><b class='tc'>Correct.</b> " : "<p><b class='tr'>Not quite.</b> ") + (o.why || "") + "</p>" + (!o.ok && right.why ? "<p>" + right.why + "</p>" : "") + (b.reveal ? "<p>" + b.reveal + "</p>" : "") }));
      if (b.after) { const m = h("div", { style: { marginTop: "12px" } }); fb.appendChild(m); b.after(m, ctx); }
      ctx.done();
    }, "primary");
    commit.disabled = true;
    el.appendChild(commit);
    el.appendChild(fb);
    if (ctx.met) el.appendChild(h("p.muted", { style: { fontSize: "13px" } }, "You already committed this one. Answer again for practice, or press Next."));
  };

  /* Numeric: parametric question, new numbers every attempt, cannot be memorized. */
  Beats.num = (el, b, ctx) => {
    el.appendChild(kind("num", "Compute it"));
    if (b.title) el.appendChild(h("h2", { html: b.title }));
    if (b.body) el.appendChild(h("div.prose", { html: b.body }));
    const qwrap = h("div");
    el.appendChild(qwrap);
    let q, tries = 0;
    const fresh = () => {
      q = b.gen(U.rng(U.seed()));
      tries = 0;
      qwrap.innerHTML = "";
      const inp = h("input", { type: "text", inputmode: "decimal", placeholder: "your answer", autocomplete: "off" });
      const fb = h("div");
      const check = UI.btn("Check", () => {
        const v = parseFloat(String(inp.value).replace(",", ".").replace("−", "-"));
        if (!isFinite(v)) return U.toast("Type a number.");
        const okk = U.close(v, q.ans, q.tol == null ? 0.011 : q.tol);
        fb.innerHTML = "";
        if (okk) {
          fb.appendChild(h("div.feedback", { html: "<p><b class='tc'>Correct.</b> " + (q.work || "") + "</p>" }));
          inp.disabled = true; check.remove();
          NQ.logEvent("num", { l: ctx.def.id, ok: true, tries });
          ctx.done();
        } else {
          tries++;
          if (tries === 1) fb.appendChild(h("div.feedback.bad", { html: "<p><b class='tr'>Not yet.</b> " + (q.hint || "Recheck each step.") + "</p>" }));
          else {
            NQ.logEvent("num", { l: ctx.def.id, ok: false });
            fb.appendChild(h("div.feedback.bad", { html: "<p><b class='tr'>Here is the worked answer:</b> " + (q.work || "") + " (answer: <b>" + U.fmt(q.ans, q.dp == null ? 3 : q.dp) + "</b>)</p><p>Now prove it stuck: solve a fresh version with new numbers.</p>" }));
            inp.disabled = true; check.remove();
            fb.appendChild(UI.btn("New numbers →", fresh, "primary"));
          }
        }
      }, "primary");
      inp.addEventListener("keydown", (e) => e.key === "Enter" && check.click());
      qwrap.appendChild(h("div.qbox", { html: q.q }));
      qwrap.appendChild(h("div.numin", inp, check, q.unit ? h("span.muted", q.unit) : null));
      qwrap.appendChild(fb);
    };
    fresh();
  };

  /* Play: an interactive widget with a goal it must detect itself. */
  Beats.play = (el, b, ctx) => {
    el.appendChild(kind(b.wall ? "wall" : "play", b.label || "Play"));
    if (b.title) el.appendChild(h("h2", { html: b.title }));
    if (b.body) el.appendChild(h("div.prose", { html: b.body }));
    const goal = b.goal ? UI.goal(b.goal) : null;
    if (goal) { el.appendChild(goal.el); el.appendChild(h("div.spacer")); }
    if (ctx.met && goal) goal.set(true);
    const m = h("div");
    el.appendChild(m);
    const done = ctx.done;
    ctx.done = (t) => { goal && goal.set(true, t); done(); };
    ctx.goal = goal;
    if (b.after) {
      const af = h("div.prose", { style: { marginTop: "14px", display: ctx.met ? "" : "none" }, html: b.after });
      el.appendChild(af);
      const d2 = ctx.done;
      ctx.done = (t) => { af.style.display = ""; d2(t); };
    }
    b.mount(m, ctx);
  };
})(window.NQ);
