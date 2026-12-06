/* Neuron Quest: spaced review (SM-2), node tracker, codex, free lab, export bridge to /drill, /feynman, /wrap. */
(function (NQ) {
  const U = NQ.U, h = U.h, UI = NQ.UI;
  NQ.Pages = NQ.Pages || {};

  /* ---------- SM-2 scheduling ---------- */
  const R = (NQ.Review = {});
  R.enroll = (levelId) => {
    for (const c of NQ.Cards.forLevel(levelId)) if (!NQ.S.cards[c.id]) NQ.S.cards[c.id] = { ef: 2.5, reps: 0, int: 0, due: U.addDays(U.today(), 1) };
    NQ.save();
  };
  R.due = () => Object.entries(NQ.S.cards).filter(([id, s]) => NQ.Cards.defs[id] && s.due <= U.today()).map(([id]) => id);
  R.dueCount = () => R.due().length;
  /* q: 5 fast and right, 4 right, 3 right but slow, 1 wrong.
     Growth uses Math.ceil so a low-ease card can never get stuck at the same interval
     (Math.round(1 * 1.3) = 1 forever was a real bug in an earlier SM-2 build). */
  R.grade = (id, q) => {
    const s = NQ.S.cards[id] || (NQ.S.cards[id] = { ef: 2.5, reps: 0, int: 0, due: U.today() });
    if (q < 3) { s.reps = 0; s.int = 1; }
    else {
      s.int = s.reps === 0 ? 1 : s.reps === 1 ? 3 : Math.ceil(s.int * s.ef);
      s.reps++;
    }
    s.ef = Math.max(1.3, s.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
    s.due = U.addDays(U.today(), s.int);
    s.last = U.today();
    NQ.save();
  };
  R.record = (id, ok, secs) => {
    const node = NQ.Cards.defs[id].node;
    const hist = (NQ.S.nodes = NQ.S.nodes || {});
    (hist[node] = hist[node] || []).push({ ok, fast: secs < 25, d: U.today() });
    if (hist[node].length > 12) hist[node].shift();
    NQ.save();
  };
  R.status = (node) => {
    const hs = (NQ.S.nodes || {})[node];
    if (!hs || !hs.length) return "unknown";
    const a = hs[hs.length - 1], b = hs[hs.length - 2];
    if (!a.ok) return "wobbly";
    if (a.fast && b && b.ok) return "fluent";
    return "shaky";
  };
  R.enrolledNodes = () => {
    const ns = new Set();
    for (const id in NQ.S.cards) if (NQ.Cards.defs[id]) ns.add(NQ.Cards.defs[id].node);
    return [...ns];
  };
  R.masteryPct = () => {
    const ns = R.enrolledNodes();
    if (!ns.length) return 0;
    return Math.round((100 * ns.filter((n) => R.status(n) === "fluent").length) / ns.length);
  };
  NQ.Pages.refreshBadge = () => {};

  /* ---------- one drill card UI ---------- */
  function askCard(box, id, onDone) {
    const def = NQ.Cards.defs[id], q = def.gen(U.rng(U.seed())), t0 = Date.now();
    const lvl = NQ.byId(def.level);
    box.innerHTML = "";
    box.appendChild(h("div.eyebrow", def.node + (lvl ? " · from " + lvl.title : "")));
    box.appendChild(h("p.qbox", { html: q.q }));
    const fb = h("div");
    const finish = (ok, pre) => {
      const secs = (Date.now() - t0) / 1000;
      fb.appendChild(h("div.feedback" + (ok ? "" : ".bad"), { html: (pre || "") + "<p>" + (ok ? "<b class='tc'>Right.</b> " : "<b class='tr'>Not this time.</b> ") + (q.explain || "") + "</p><p class='muted' style='font-size:13px'>" + secs.toFixed(0) + " s</p>" }));
      onDone(ok, secs, fb);
    };
    if (q.type === "mcq") {
      const opts = h("div.opts");
      q.options.forEach((o, i) => {
        const b = h("button.opt", { "data-k": "ABCDE"[i], html: o });
        b.addEventListener("click", () => {
          Array.from(opts.children).forEach((x, k) => { x.disabled = true; if (k === q.answer) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
          finish(i === q.answer);
        });
        opts.appendChild(b);
      });
      box.appendChild(opts);
    } else {
      const inp = h("input", { type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "answer" });
      const go = UI.btn("Check", () => {
        const v = parseFloat(inp.value.replace(",", ".").replace("−", "-"));
        if (!isFinite(v)) return U.toast("Type a number.");
        inp.disabled = true; go.remove();
        const ok = Math.abs(v - q.answer) <= (q.tol == null ? 0.011 : q.tol);
        finish(ok, ok ? "" : "<p>Answer: <b>" + (+q.answer.toFixed(4)) + "</b></p>");
      }, "primary");
      inp.addEventListener("keydown", (e) => e.key === "Enter" && go.click());
      box.appendChild(h("div.numin", inp, go));
      setTimeout(() => inp.focus({ preventScroll: true }), 50);
    }
    box.appendChild(fb);
  }

  /* ---------- Review page ---------- */
  NQ.Pages.review = (main) => {
    const due = R.due(), enrolled = Object.keys(NQ.S.cards).filter((id) => NQ.Cards.defs[id]);
    main.appendChild(h("div.lhead", h("div", h("div.eyebrow", "Spaced retrieval"), h("h1", "Review"))));
    const area = h("div.card.revq");
    main.appendChild(area);
    if (!enrolled.length) {
      area.appendChild(h("p.prose", { html: "Your deck is empty. Each level you finish adds drill cards here, due the next day. Every card generates <b>new numbers</b> each time, so you are practicing the skill, not memorizing an answer." }));
    } else {
      const intro = h("div.prose", { html: `<p><b class="tc">${due.length}</b> card${due.length === 1 ? "" : "s"} due today out of ${enrolled.length}. Spacing grows each time you answer correctly and resets when you miss, so your time goes to what you are forgetting.</p>` });
      area.appendChild(intro);
      const startDue = UI.btn(due.length ? "Start review (" + Math.min(12, due.length) + ")" : "Nothing due", () => session(due.slice(0, 12), true), "primary");
      startDue.disabled = !due.length;
      const weak = R.enrolledNodes().filter((n) => R.status(n) !== "fluent");
      const pool = enrolled.filter((id) => weak.includes(NQ.Cards.defs[id].node));
      const practice = UI.btn("Practice weak nodes (does not change the schedule)", () => session(U.rng(U.seed()).shuffle(pool.length ? pool : enrolled).slice(0, 8), false), "ghost");
      area.appendChild(h("div.row", startDue, practice));
    }
    function session(ids, scheduled) {
      let i = 0, right = 0;
      const next = () => {
        if (i >= ids.length) {
          area.innerHTML = "";
          area.appendChild(h("h2", "Session done: " + right + "/" + ids.length));
          area.appendChild(h("p.muted", scheduled ? "Your schedule is updated. Come back tomorrow." : "Practice results update your node tracker but not the schedule."));
          area.appendChild(UI.btn("Back to review", () => NQ.route(), "primary"));
          NQ.logEvent("review", { n: ids.length, right, scheduled });
          return;
        }
        const id = ids[i++];
        area.innerHTML = "";
        area.appendChild(h("div.eyebrow", `card ${i} of ${ids.length}`));
        const box = h("div");
        area.appendChild(box);
        askCard(box, id, (ok, secs, fb) => {
          if (ok) right++;
          R.record(id, ok, secs);
          if (scheduled) R.grade(id, ok ? (secs < 15 ? 5 : secs < 40 ? 4 : 3) : 1);
          fb.appendChild(UI.btn(i < ids.length ? "Next card →" : "Finish", next, "primary"));
        });
      };
      next();
    }
    /* tracker table */
    const nodes = NQ.Cards.nodes();
    const tbl = h("table.nodetable", h("tr", h("th", "Node"), h("th", "Status"), h("th", "Last"), h("th", "Next due")));
    for (const n of nodes) {
      const ids = Object.keys(NQ.Cards.defs).filter((id) => NQ.Cards.defs[id].node === n);
      const st = ids.map((id) => NQ.S.cards[id]).filter(Boolean);
      if (!st.length) continue;
      const hs = (NQ.S.nodes || {})[n], s = R.status(n);
      tbl.appendChild(h("tr", h("td", n), h("td", h("span.pill." + s, s)), h("td.mono", hs ? hs[hs.length - 1].d : "—"), h("td.mono", st.map((x) => x.due).sort()[0])));
    }
    if (tbl.children.length > 1) main.append(h("div.spacer"), h("div.card", h("h3", "Node tracker"), h("p.muted", { style: { fontSize: "13.5px" } }, "fluent = right twice in a row, fast. shaky = right but slow or after a miss. wobbly = last attempt wrong. unknown = not drilled yet."), h("div", { style: { overflowX: "auto" } }, tbl)));
  };

  /* ---------- Codex ---------- */
  const CODEX = [
    ["guess", "Model", "\\hat y = wx + b", "a function with knobs"],
    ["guess", "Mean squared error", "L = \\tfrac1n\\sum (y_i - \\hat y_i)^2", "average squared gap, hates big misses"],
    ["descent", "Gradient descent", "w \\leftarrow w - \\eta\\,\\tfrac{\\partial L}{\\partial w}", "step against the slope, scaled by η"],
    ["descent", "Speed limit", "\\eta < 2 / L''", "steps larger than this overshoot and grow"],
    ["decide", "Neuron score", "z = \\mathbf w\\cdot\\mathbf x + b", "boundary z = 0 is perpendicular to w"],
    ["sigmoid", "Sigmoid", "\\sigma(z) = \\tfrac{1}{1+e^{-z}},\\ \\ \\sigma' = \\sigma(1-\\sigma) \\le 0.25", "score to probability; smooth so it has slope"],
    ["sigmoid", "Log loss", "L = -[y\\ln p + (1-y)\\ln(1-p)]", "punishes confident mistakes hard"],
    ["learn1", "Neuron gradient", "\\tfrac{\\partial L}{\\partial w_j} = (p-y)\\,x_j", "error times input"],
    ["wall", "Hidden layer", "\\mathbf h = \\sigma(W_1\\mathbf x + \\mathbf b_1),\\ \\hat y = \\sigma(\\mathbf v\\cdot\\mathbf h + c)", "each hidden neuron draws a line; the output combines them"],
    ["bend", "Linear collapse", "W_2(W_1\\mathbf x) = (W_2W_1)\\mathbf x", "without activations depth is an illusion"],
    ["matrix", "Layer", "\\mathbf h = f(W\\mathbf x + \\mathbf b),\\ W \\in \\mathbb R^{m\\times n}", "row i = weights into neuron i; m(n+1) parameters"],
    ["matrix", "ReLU", "\\text{relu}(z) = \\max(0, z)", "slope 1 when on, 0 when off"],
    ["backprop", "Chain rule", "\\tfrac{dy}{dx} = \\tfrac{dy}{du}\\cdot\\tfrac{du}{dx}", "nudges multiply along a chain"],
    ["backprop", "Backprop", "\\tfrac{\\partial L}{\\partial W} = \\boldsymbol\\delta\\mathbf a^\\top,\\ \\boldsymbol\\delta_{\\text{prev}} = (W^\\top\\boldsymbol\\delta)\\odot f'(\\mathbf z)", "blame flows back through the same weights"],
    ["backprop", "Gradient check", "\\tfrac{\\partial L}{\\partial w} \\approx \\tfrac{L(w+\\varepsilon) - L(w-\\varepsilon)}{2\\varepsilon}", "the test for any backprop code"],
    ["crack", "Vanishing gradient", "\\prod_{l} f'(z_l) \\le 0.25^{k}", "deep sigmoid nets starve their early layers"],
    ["overfit", "L2 penalty", "L + \\lambda\\textstyle\\sum w^2,\\ \\ w \\leftarrow w - \\eta(g + 2\\lambda w)", "price on big weights; weight decay"],
    ["digits", "Softmax + cross-entropy", "p_k = \\tfrac{e^{z_k}}{\\sum_j e^{z_j}},\\ \\tfrac{\\partial L}{\\partial z_k} = p_k - [k=t]", "many classes, same shortcut"],
  ];
  NQ.Pages.codex = (main) => {
    main.appendChild(h("div.lhead", h("div", h("div.eyebrow", "Every formula you have earned"), h("h1", "Codex"))));
    const grid = h("div.terms", { style: { gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" } });
    let shown = 0;
    for (const [lid, name, tex, say] of CODEX) {
      const lv = NQ.byId(lid), open = NQ.isDone(lid) || NQ.S.teacher;
      if (open) shown++;
      grid.appendChild(h("div.term", { style: { opacity: open ? 1 : 0.4 } },
        h("div.eyebrow", name + (lv ? " · L" + (lv.index + 1) : "")),
        open ? h("div.tx", { style: { margin: "8px 0", overflowX: "auto" }, html: "$$" + tex + "$$" }) : h("div.muted", { style: { margin: "8px 0" } }, "Locked: finish " + (lv ? lv.title : "the level")),
        open ? h("div", say) : null
      ));
    }
    main.appendChild(h("p.muted", shown + " of " + CODEX.length + " unlocked."));
    main.appendChild(grid);
  };

  /* ---------- Lab ---------- */
  NQ.Pages.lab = (main) => {
    main.appendChild(h("div.lhead", h("div", h("div.eyebrow", "Free play"), h("h1", "Lab"))));
    main.appendChild(h("p.prose.muted", "No goals, no gates. Pick a dataset, shape the network, train. Try to break it: tiny learning rates, huge ones, deep sigmoid stacks, one neuron on the spiral."));
    const c = h("div.card");
    main.appendChild(c);
    const pg = NQ.Playground(c, { dataset: "spiral", hidden: [8, 8], lr: 0.3, maxHidden: 5 });
    const sp = UI.seg([[3, "speed ×1"], [10, "×3"], [24, "×8"]], 3, (v) => (pg.o.speed = v));
    c.insertBefore(h("div.row", h("span.eyebrow", "training speed"), sp.el), c.firstChild);
  };

  /* ---------- Export ---------- */
  function trackerMarkdown() {
    const today = U.today();
    const lines = ["# Drill Tracker — Vanilla neural networks (Neuron Quest)", "", "> Status legend: `fluent` = correct unprompted, fast · `shaky` = correct but slow or with hints · `wobbly` = wrong or guessing · `unknown` = node mapped but not yet diagnosed", "", "## Nodes", "", "| Node | Status | Last drilled | Notes | Reps | Next due |", "|------|--------|--------------|-------|------|----------|"];
    for (const n of NQ.Cards.nodes()) {
      const ids = Object.keys(NQ.Cards.defs).filter((id) => NQ.Cards.defs[id].node === n);
      const st = ids.map((id) => NQ.S.cards[id]).filter(Boolean);
      const hs = (NQ.S.nodes || {})[n] || [];
      const s = R.status(n);
      const ok = hs.filter((x) => x.ok).length;
      const note = hs.length ? `${ok}/${hs.length} right in Neuron Quest reviews` : st.length ? "enrolled, not reviewed yet" : "level not finished";
      const reps = st.reduce((a, x) => a + (x.reps || 0), 0);
      lines.push(`| ${n} | ${s} | ${hs.length ? hs[hs.length - 1].d : "—"} | ${note} | ${reps} | ${st.length ? st.map((x) => x.due).sort()[0] : "—"} |`);
    }
    lines.push("", "## Session log", "", `- ${today} — exported from Neuron Quest: ${NQ.LEVELS.filter((l) => NQ.isDone(l.id)).length}/${NQ.LEVELS.length} levels complete, ${Object.keys(NQ.S.cards).length} cards enrolled.`);
    return lines.join("\n");
  }
  function progressBlock() {
    const S = NQ.S, L = S.log || [];
    const done = NQ.LEVELS.map((l) => `  ${NQ.isDone(l.id) ? "[x]" : "[ ]"} L${l.index + 1} ${l.title}${S.levels[l.id] && S.levels[l.id].completedAt ? " (" + S.levels[l.id].completedAt + ")" : ""}`);
    const preds = S.predictions || [], pr = preds.filter((p) => p.ok).length;
    const wall = L.filter((e) => e.t === "wall").pop();
    const cracks = L.filter((e) => e.t === "crack");
    const codes = L.filter((e) => e.t === "code");
    const bp = L.filter((e) => e.t === "backprop");
    const dt = S.digitTests || [];
    const mis = Object.entries(S.mis || {}).sort((a, b) => b[1] - a[1]);
    const weak = R.enrolledNodes().filter((n) => R.status(n) === "wobbly" || R.status(n) === "shaky");
    return [
      "NEURON QUEST PROGRESS",
      "Subject: vanilla neural networks, zero to hero",
      "Exported: " + U.today() + (S.teacher ? "  (teacher mode was on: some levels may have been opened without completing earlier ones)" : ""),
      "",
      "Levels:",
      ...done,
      "",
      "Gate evidence:",
      `  Predictions committed before reveal: ${pr}/${preds.length} correct on first commit`,
      `  XOR wall: ${wall ? "attempted, best single line " + Math.round(wall.best * 100) + "% before asking for the proof" : "not reached"}`,
      `  Backprop by hand: ${bp.length ? bp.length + " full backward pass(es), reveals per pass: " + bp.map((b) => b.reveals).join(", ") : "not reached"}`,
      `  Case files: ${cracks.length ? cracks.map((c) => `${c.id} (probes ${c.probes}, wrong commits ${c.wrong})`).join("; ") : "not reached"}`,
      `  Code Lab: ${codes.length ? codes.length + "/7 tasks passed" + (codes.some((c) => c.solution) ? ", solution used on: " + codes.filter((c) => c.solution).map((c) => c.task).join(", ") : ", no solutions used") : "not reached"}`,
      `  Own handwriting: ${dt.length ? dt.filter((t) => t.meant === t.said).length + "/" + dt.length + " read correctly" : "not tested"}`,
      `  Feynman gate: ${S.feynman && S.feynman.locked ? "explanation locked " + S.feynman.date + ", packet ready for /feynman" : "not taken"}`,
      "",
      "Misconceptions hit (wrong committed predictions): " + (mis.length ? mis.map(([k, v]) => k + " ×" + v).join(", ") : "none"),
      "Shaky or wobbly nodes: " + (weak.length ? weak.join("; ") : "none"),
      "Suggested next: " + (weak.length ? "/drill " + weak.slice(0, 3).join(", ") : S.feynman && S.feynman.locked ? "/feynman with the packet from Level 15" : "continue the journey"),
    ].join("\n");
  }
  NQ.Pages.export = (main) => {
    main.appendChild(h("div.lhead", h("div", h("div.eyebrow", "Bridge to your Claude skills"), h("h1", "Export"))));
    main.appendChild(h("p.prose.muted", { html: "Neuron Quest is the practice ground. Your skills are the examiners. The tracker below uses your <b>/drill</b> tracker format (with the Reps and Next due columns filled in). The progress block is evidence for <b>/wrap</b>. The Feynman packet comes from Level 15." }));
    const tm = trackerMarkdown(), pb = progressBlock();
    for (const [title, text, file] of [["Progress block (for /wrap)", pb, "neuron-quest-progress.txt"], ["Drill tracker (for /drill)", tm, "neural-networks-tracker.md"]]) {
      main.appendChild(h("div.card", { style: { marginBottom: "16px" } },
        h("h3", title), h("pre.block", text),
        h("div.row", UI.btn("Copy", () => U.copy(text), "primary"), UI.btn("Download", () => U.download(file, text), "ghost"))
      ));
    }
    const file = h("input", { type: "file", accept: "application/json", style: { display: "none" } });
    file.addEventListener("change", async () => {
      try {
        const data = JSON.parse(await file.files[0].text());
        if (!data || !data.levels) throw new Error("not a Neuron Quest save");
        NQ.S = Object.assign(NQ.S, data); NQ.save(); U.toast("Progress restored"); NQ.route();
      } catch (e) { U.toast("Could not read that file: " + e.message, "bad"); }
    });
    main.appendChild(h("div.card",
      h("h3", "Save file and settings"),
      h("p.muted", { style: { fontSize: "14px" } }, "Progress lives in this browser only. Move it between devices with a save file."),
      h("div.row",
        UI.btn("Download save file", () => U.download("neuron-quest-save.json", JSON.stringify(NQ.S, null, 1), "application/json")),
        UI.btn("Restore from save file", () => file.click(), "ghost"), file,
        UI.btn(NQ.S.teacher ? "Teacher mode: on" : "Teacher mode: off", () => { NQ.S.teacher = !NQ.S.teacher; NQ.save(); NQ.route(); }, "ghost" + (NQ.S.teacher ? " on" : "")),
        UI.btn("Reset all progress", () => { if (resetArm) NQ.resetAll(); else { resetArm = true; U.toast("Press again to erase everything.", "bad"); setTimeout(() => (resetArm = false), 3000); } }, "danger")
      ),
      h("p.muted", { style: { fontSize: "12.5px", marginTop: "8px" } }, "Teacher mode opens every level without the gates, for demos and teaching. It is flagged in the progress export.")
    ));
  };
  let resetArm = false;
})(window.NQ);
