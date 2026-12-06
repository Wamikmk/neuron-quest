/* Act II: The Wall. Productive failure on XOR, then hidden layers as space-bending. */
(function (NQ) {
  const U = NQ.U, h = U.h, UI = NQ.UI, D = NQ.Data;
  const XOR = D.xor(10, 11);

  /* best threshold for one direction theta, both orientations */
  function bestAt(X, Y, theta) {
    const c = Math.cos(theta), s = Math.sin(theta), n = X.length;
    const pr = X.map((p, i) => [p[0] * c + p[1] * s, Y[i]]).sort((a, b) => a[0] - b[0]);
    let ones = 0; for (const p of pr) ones += p[1];
    let left1 = 0, best = { acc: 0, thr: 0, flip: false };
    for (let k = 0; k <= n; k++) {
      const correct = (k - left1) + (ones - left1);
      const thr = k === 0 ? pr[0][0] - 0.05 : k === n ? pr[n - 1][0] + 0.05 : (pr[k - 1][0] + pr[k][0]) / 2;
      if (correct / n > best.acc) best = { acc: correct / n, thr, flip: false };
      if ((n - correct) / n > best.acc) best = { acc: (n - correct) / n, thr, flip: true };
      if (k < n) left1 += pr[k][1];
    }
    return best;
  }

  /* line through P,Q; amber on the left of P->Q unless flipped */
  const sideOf = (P, Q, x) => (Q[0] - P[0]) * (x[1] - P[1]) - (Q[1] - P[1]) * (x[0] - P[0]) > 0;
  const lineCoeffs = (P, Q) => { const a = -(Q[1] - P[1]), b = Q[0] - P[0]; return [a, b, -(a * P[0] + b * P[1])]; };

  function dragHandles(plot, handles, onMove, onUp) {
    let k = -1;
    plot.on("down", (q) => {
      let best = 44; k = -1;
      handles().forEach((H, i) => { const d = Math.hypot(plot.X(q.x) - plot.X(H[0]), plot.Y(q.y) - plot.Y(H[1])); if (d < best) { best = d; k = i; } });
    });
    plot.on("move", (q) => { if (k >= 0) onMove(k, [U.clamp(q.x, -0.98, 0.98), U.clamp(q.y, -0.98, 0.98)]); });
    plot.on("up", () => { if (k >= 0 && onUp) onUp(k); k = -1; });
  }

  /* ============ Level 6: the wall ============ */
  NQ.level({
    id: "wall", act: 2, tag: "wall", title: "The XOR Wall",
    blurb: "Try to split four corners with one line. Then watch the app prove you never could.",
    outro: "You proved a real limit: one neuron draws one line, and some patterns need more. Adding hidden neurons, each drawing its own line, and one more neuron to combine them, breaks the wall. That is a <b>multilayer perceptron</b>.",
    beats: [
      {
        t: "story", wall: true, label: "The challenge", title: "Four corners",
        body: `<p>New data. <b class="ta">Cyan</b> lives in the top-right and bottom-left corners. <b class="tb">Amber</b> lives in the other two. Logicians call this pattern <b>XOR</b>: amber when exactly one of the two inputs is positive.</p>
        <p>You have one neuron, so one straight line. Your job: get <b>100%</b>.</p>
        <p>Try honestly. The app will not let you give up early, and it will not open the next door until you have really tried.</p>`,
      },
      {
        t: "play", wall: true, label: "Attempt", title: "One line, four corners",
        body: "<p>Drag the two gold handles to place the line. Use <b>Flip sides</b> to swap which side is amber. Your best score is tracked.</p>",
        goal: "Reach 100%, or earn the right to ask for proof",
        mount(el, ctx) {
          let P = [-0.8, -0.2], Q = [0.8, 0.3], flip = false;
          let best = 0, moves = 0, t0 = null, proving = false, proven = ctx.met, sweep = null;
          const acc = () => XOR.X.filter((x, i) => ((sideOf(P, Q, x) !== flip) ? 1 : 0) === XOR.Y[i]).length / XOR.X.length;
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const plot = new NQ.Plot(left, {
            draw(p) {
              p.background();
              const [a, b, c] = lineCoeffs(P, Q), s = flip ? -1 : 1;
              p.halfPlane(s * a, s * b, s * c, U.rgba("b", 0.13));
              p.halfPlane(-s * a, -s * b, -s * c, U.rgba("a", 0.1));
              p.gridLines(0.5);
              p.implicitLine(a, b, c, U.col("cut"), 2.5);
              XOR.X.forEach((x, i) => p.sample(x[0], x[1], XOR.Y[i], ((sideOf(P, Q, x) !== flip) ? 1 : 0) !== XOR.Y[i]));
              if (!sweep) { p.handle(P[0], P[1]); p.handle(Q[0], Q[1]); }
              if (sweep) {
                const cc = Math.cos(sweep.theta), ss = Math.sin(sweep.theta);
                p.implicitLine(cc, ss, -sweep.thr, U.col("ceil"), 2.5, [6, 4]);
              }
            },
          });
          const meter = UI.meter({ label: "accuracy", goal: 1 });
          const bestEl = h("div.readout");
          const proveBtn = UI.btn("I can't do better. Prove it.", () => prove(), "danger");
          const req = h("p.muted", { style: { fontSize: "13px" } });
          right.append(meter.el, bestEl, UI.btn("Flip sides ⇄", () => { flip = !flip; touch(); update(); }), proveBtn, req);
          dragHandles(plot, () => [P, Q], (k, pt) => { if (proving) return; if (k === 0) P = pt; else Q = pt; touch(false); update(); }, () => { moves++; update(); });
          function touch(count = true) { if (!t0) t0 = performance.now(); if (count) moves++; }
          function canProve() {
            const secs = t0 ? (performance.now() - t0) / 1000 : 0;
            return proven || (moves >= 12 && secs >= 20) || (best >= 0.75 && moves >= 6);
          }
          function update() {
            const a = acc();
            best = Math.max(best, a);
            meter.set(a, a < 1);
            bestEl.innerHTML = `now <b>${(a * 100).toFixed(1)}%</b> &nbsp; best so far <b class="tc">${(best * 100).toFixed(1)}%</b> &nbsp; moves ${moves}`;
            const okP = canProve();
            proveBtn.disabled = !okP || proving;
            req.textContent = okP ? (proven ? "" : "You have earned the proof.") : "The proof unlocks after a real attempt: about a dozen moves and twenty seconds of trying.";
            plot.redraw();
            if (a === 1) ctx.done("100%? Impossible... unless the data changed.");
          }
          setInterval(() => el.isConnected && !proving && update(), 1000);
          function prove() {
            proving = true;
            proveBtn.disabled = true;
            const steps = 1440;
            let i = 0, top = 0;
            const tick = () => {
              if (!el.isConnected) return;
              for (let k = 0; k < 16 && i < steps; k++, i++) {
                const th = (i / steps) * Math.PI;
                const r = bestAt(XOR.X, XOR.Y, th);
                if (r.acc >= top) { top = r.acc; sweep = { theta: th, thr: r.thr }; }
                else if (k === 15) sweep = { theta: th, thr: r.thr };
              }
              meter.ceiling(top, "proven ceiling " + (top * 100).toFixed(0) + "%");
              bestEl.innerHTML = `checking direction ${i} of ${steps}... best any line can do: <b class="tr">${(top * 100).toFixed(1)}%</b>`;
              plot.redraw();
              if (i < steps) requestAnimationFrame(tick);
              else {
                const total = steps * (XOR.X.length + 1) * 2;
                bestEl.innerHTML = `<b class="tr">Proven.</b> ${steps} directions × ${XOR.X.length + 1} thresholds × 2 sides = ${total.toLocaleString()} lines checked. The best possible line scores <b class="tr">${(top * 100).toFixed(0)}%</b>. Your best was ${(best * 100).toFixed(0)}%. The wall is in the data, not in your skill.`;
                proven = true; proving = false; sweep = null;
                NQ.logEvent("wall", { best });
                ctx.done("Wall proven at " + (top * 100).toFixed(0) + "%");
                plot.redraw();
              }
            };
            tick();
          }
          update();
        },
      },
      {
        t: "predict", id: "whywall",
        q: "Why does every single line top out at 75%?",
        opts: [
          { t: "The cyan corners are diagonal. Any line that keeps both cyan corners on one side must also take at least one amber corner with them.", ok: true, why: "A line splits the plane into two half-planes, and a half-plane is convex: if it contains two points, it contains the segment between them. The segment between the cyan corners passes through the middle, and any half-plane holding both cyan corners also swallows an amber corner. So at least one of the four clusters is always wrong: 3 of 4 = 75%." },
          { t: "I needed more attempts or finer control.", mis: "wall-skill", why: "The brute force checked every line. More attempts cannot beat a proof." },
          { t: "The data is noisy.", why: "The clusters are clean and well separated. The problem is their arrangement." },
          { t: "Straight lines cannot be diagonal.", why: "They can, and the sweep tried every angle." },
        ],
      },
      {
        t: "play", label: "Rescue", title: "Two lines, one more neuron",
        body: `<p>Rescue: use <b>two</b> neurons. Each draws its own line and outputs $h = 1$ on its shaded side, 0 on the other. A third neuron reads the pair $(h_1, h_2)$ and decides. Its rule is the little table: click a cell to set which team it outputs for that combination.</p>`,
        goal: "Reach 100% with a rule a single output neuron can compute",
        mount(el, ctx) {
          let L1 = [[-0.9, 0.15], [0.9, 0.3]], L2 = [[-0.9, -0.3], [0.9, -0.15]];
          const table = { "00": 0, "01": 0, "10": 0, "11": 0 };
          const hv = (L, x) => (sideOf(L[0], L[1], x) ? 1 : 0);
          const pred = (x) => table["" + hv(L1, x) + hv(L2, x)];
          const acc = () => XOR.X.filter((x, i) => pred(x) === XOR.Y[i]).length / XOR.X.length;
          const isXorTable = () => (table["00"] === table["11"]) && (table["01"] === table["10"]) && (table["00"] !== table["01"]);
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const plot = new NQ.Plot(left, {
            draw(p) {
              p.background();
              p.heat((x, y) => pred([x, y]) ? 0.85 : 0.15, 60, 0.4);
              p.gridLines(0.5);
              for (const [L, col, nm] of [[L1, "cut", "h₁"], [L2, "violet", "h₂"]]) {
                const [a, b, c] = lineCoeffs(L[0], L[1]);
                p.halfPlane(a, b, c, U.rgba(col, 0.07));
                p.implicitLine(a, b, c, U.col(col), 2.5);
                const mx = (L[0][0] + L[1][0]) / 2, my = (L[0][1] + L[1][1]) / 2, n = Math.hypot(a, b);
                p.text(nm + "=1", mx + (a / n) * 0.12, my + (b / n) * 0.12, U.col(col), { align: "center", font: "600 12px JetBrains Mono, monospace" });
                p.handle(L[0][0], L[0][1], U.col(col), 7); p.handle(L[1][0], L[1][1], U.col(col), 7);
              }
              XOR.X.forEach((x, i) => p.sample(x[0], x[1], XOR.Y[i], pred(x) !== XOR.Y[i]));
            },
          });
          dragHandles(plot, () => [L1[0], L1[1], L2[0], L2[1]], (k, pt) => { (k < 2 ? L1 : L2)[k % 2] = pt; update(); });
          const tbl = h("table.conf", { style: { margin: "4px 0" } });
          const cells = {};
          tbl.appendChild(h("tr", h("th", ""), h("th", "h₂=0"), h("th", "h₂=1")));
          for (const a of ["0", "1"]) {
            const tr = h("tr", h("th", "h₁=" + a));
            for (const b of ["0", "1"]) {
              const td = h("td", { style: { cursor: "pointer", width: "64px", height: "40px", fontWeight: 600 } });
              td.addEventListener("click", () => { table[a + b] ^= 1; update(); });
              cells[a + b] = td;
              tr.appendChild(td);
            }
            tbl.appendChild(tr);
          }
          const meter = UI.meter({ label: "accuracy", goal: 1 });
          meter.ceiling(0.75, "one-line ceiling 75%");
          const warn = h("div");
          right.append(h("div.eyebrow", "Output neuron's rule"), tbl, meter.el, warn);
          function update() {
            for (const k in cells) {
              cells[k].textContent = table[k] ? "amber" : "cyan";
              cells[k].style.color = table[k] ? "var(--b)" : "var(--a)";
              cells[k].style.background = table[k] ? "color-mix(in srgb, var(--b) 14%, transparent)" : "color-mix(in srgb, var(--a) 10%, transparent)";
            }
            const a = acc();
            meter.set(a, a < 1);
            warn.innerHTML = isXorTable()
              ? `<div class="feedback bad"><p>Careful: this table is itself XOR of h₁ and h₂. The output is a single neuron, and you just proved a single neuron cannot do XOR. Rearrange the lines so the rule is simpler.</p></div>`
              : "";
            plot.redraw();
            if (a === 1 && !isXorTable()) ctx.done("Wall broken: 100%");
          }
          update();
        },
        after: "<p>One common solution: both lines run diagonally, the cyan corners sit between them, and the rule says <i>amber if either neuron fires</i>. You built a network with a hidden layer of 2 neurons.</p>",
      },
      {
        t: "predict", id: "ring",
        q: "Transfer test. New data: a cyan disk surrounded by an amber ring. What is the fewest hidden neurons (lines) that can wall the disk in?",
        opts: [
          { t: "3: three lines make a triangle around the disk", ok: true, why: "Two lines can make a band or a wedge, but both leak out to the edges. Three is the first number that encloses a region." },
          { t: "1", why: "One line is one half-plane. A disk is surrounded on all sides." },
          { t: "2", why: "Two lines give a band or a wedge, which leaks to infinity in some direction." },
          { t: "Infinitely many: you need a perfect circle", mis: "needs-infinite", why: "A polygon only has to get the points right, not trace the circle exactly." },
        ],
        reveal: "Do not trust the argument, test it. Below, real networks with 1, 2, 3 and 6 hidden neurons are trained on the ring (best of 3 random starts each).",
        after(el) {
          const d = D.circles(220, 7);
          const rows = h("div.stack");
          el.appendChild(rows);
          const sizes = [1, 2, 3, 6];
          let k = 0;
          const run = () => {
            if (!el.isConnected || k >= sizes.length) return;
            const H = sizes[k++];
            let best = 0;
            for (const seed of [1, 2, 3]) {
              const net = new NQ.NN.MLP([2, H, 1], { act: "tanh", seed });
              for (let i = 0; i < 1500; i++) net.trainStep(d.X, d.Y, 0.5);
              best = Math.max(best, net.accuracy(d.X, d.Y));
            }
            const m = UI.meter({ label: H + " hidden neuron" + (H > 1 ? "s" : ""), goal: 0.95 });
            m.set(best, best < 0.95);
            rows.appendChild(m.el);
            setTimeout(run, 30);
          };
          rows.appendChild(h("p.muted", "Training..."));
          setTimeout(() => { rows.innerHTML = ""; run(); }, 50);
        },
      },
      {
        t: "math", title: "The network you just built",
        formulas: [
          { tex: "h_1 = \\sigma(\\mathbf w_1\\cdot\\mathbf x + b_1),\\quad h_2 = \\sigma(\\mathbf w_2\\cdot\\mathbf x + b_2)", terms: [
            { tex: "h_1, h_2", say: "the <b>hidden layer</b>: each neuron draws its own line (σ makes the 0/1 soft)" },
          ] },
          { tex: "\\hat y = \\sigma(v_1 h_1 + v_2 h_2 + c)", terms: [
            { tex: "v_1, v_2, c", say: "the <b>output neuron</b>: it reads the hidden outputs, not the raw inputs" },
          ] },
        ],
        after: "<p>Nothing new was invented. It is neurons feeding neurons. Next level shows what the hidden layer is really doing, and it is more beautiful than drawing lines.</p>",
      },
    ],
  });

  /* ============ Level 7: bend space ============ */
  NQ.level({
    id: "bend", act: 2, title: "Bend Space",
    blurb: "A hidden layer moves the points to a new place where one line works.",
    outro: "A hidden layer is a change of view: it maps every point to new coordinates $(h_1, h_2)$. The nonlinearity bends the map. Deep networks bend again and again until a single line at the end can do the job. This is called <b>representation learning</b>.",
    beats: [
      {
        t: "story", title: "Another way to see the same network",
        body: `<p>Last level you thought of hidden neurons as lines. Here is a second view that scales to giant networks.</p>
        <p>Each point $\\mathbf x$ gets <b>new coordinates</b>: $(h_1, h_2)$, the outputs of the hidden neurons. Plot the points at their new coordinates and you are looking at <b>hidden space</b>: the world as the output neuron sees it.</p>
        <p>The output neuron is still just one neuron, one line. The question is whether, in hidden space, one line is now enough.</p>`,
      },
      {
        t: "play", title: "Morph into hidden space",
        body: "<p>Slide the morph from input space (0) to hidden space (1) and watch the grid bend. Then drag the output neuron's line in hidden space. Try both activation settings.</p>",
        goal: "With the sigmoid on, separate the teams in hidden space (100%)",
        mount(el, ctx) {
          let t = 0, act = "sigmoid", k = 6, P = [-0.9, -0.25], Q = [0.9, -0.05];
          const hid = (x) => {
            const z1 = k * (x[0] - x[1] - 0.5) / 6, z2 = k * (x[1] - x[0] - 0.5) / 6;
            if (act === "sigmoid") return [1.7 * U.sig(6 * z1) - 0.85, 1.7 * U.sig(6 * z2) - 0.85];
            return [0.5 * z1, 0.5 * z2];
          };
          const at = (x) => { const H = hid(x); return [U.lerp(x[0], H[0], t), U.lerp(x[1], H[1], t)]; };
          const acc = () => XOR.X.filter((x, i) => ((sideOf(P, Q, at(x))) ? 1 : 0) === XOR.Y[i]).length / XOR.X.length;
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const plot = new NQ.Plot(left, {
            draw(p, c) {
              p.background();
              c.globalAlpha = 0.5;
              for (let g = -1; g <= 1.0001; g += 0.125) {
                const v = [], hz = [];
                for (let s = -1; s <= 1.0001; s += 0.025) { v.push(at([g, s])); hz.push(at([s, g])); }
                const major = Math.abs(g) < 1e-9;
                p.path(v, major ? U.col("muted") : U.col("grid"), major ? 1.6 : 1);
                p.path(hz, major ? U.col("muted") : U.col("grid"), major ? 1.6 : 1);
              }
              c.globalAlpha = 1;
              if (t > 0.98) {
                const [a, b, cc] = lineCoeffs(P, Q);
                p.halfPlane(a, b, cc, U.rgba("b", 0.12));
                p.implicitLine(a, b, cc, U.col("cut"), 2.5);
                p.handle(P[0], P[1]); p.handle(Q[0], Q[1]);
                p.text(act === "sigmoid" ? "h₁ →" : "z₁ →", 0.92, -0.97, U.col("muted"), { align: "right", base: "bottom" });
              }
              XOR.X.forEach((x, i) => { const m = at(x); p.sample(m[0], m[1], XOR.Y[i], t > 0.98 && ((sideOf(P, Q, m)) ? 1 : 0) !== XOR.Y[i]); });
            },
          });
          dragHandles(plot, () => (t > 0.98 ? [P, Q] : []), (kk, pt) => { if (kk === 0) P = pt; else Q = pt; update(); });
          const st = UI.slider({ label: "morph", min: 0, max: 1, step: 0.01, value: 0, color: "cut", onInput: (v) => { t = v; update(); } });
          const sk = UI.slider({ label: "bend", min: 1, max: 10, step: 0.5, value: k, onInput: (v) => { k = v; update(); } });
          const seg = UI.seg([["sigmoid", "σ on"], ["linear", "no activation"]], act, (v) => { act = v; update(); });
          const meter = UI.meter({ label: "output line accuracy (in hidden space)", goal: 1 });
          const note = h("div.readout");
          const anim = UI.btn("Animate morph ▶", () => {
            const t0 = performance.now(), from = t, to = t > 0.5 ? 0 : 1;
            U.loop(el, () => { const s = Math.min(1, (performance.now() - t0) / 1600); t = U.lerp(from, to, 0.5 - 0.5 * Math.cos(Math.PI * s)); st.set(t); update(); return s < 1; });
          }, "primary");
          right.append(seg.el, st.el, sk.el, anim, meter.el, note);
          function update() {
            const a = acc();
            meter.set(t > 0.98 ? a : 0, a < 1);
            if (t <= 0.98) note.innerHTML = "Slide the morph to 1 to place the output line.";
            else if (act === "linear") {
              const cap = D.bestLine(XOR.X.map(hid), XOR.Y, 720);
              meter.ceiling(cap, "best line here " + (cap * 100).toFixed(0) + "%");
              note.innerHTML = `Without the activation the grid only shears and squashes, it never bends. Both cyan clusters land in the <b>same spot</b> with amber on either side. Best possible line: <b class="tr">${(cap * 100).toFixed(0)}%</b>.`;
            } else note.innerHTML = `Hidden space: the two amber corners were pushed out to separate corners and both cyan corners collapsed together. <b>Now one line works.</b>`;
            plot.redraw();
            if (act === "sigmoid" && t > 0.98 && a === 1) ctx.done("Separated in hidden space");
          }
          update();
        },
      },
      {
        t: "predict", id: "lindepth",
        q: "Remove the activation from every hidden neuron (each outputs z itself) and stack 100 hidden layers. Can this network solve XOR?",
        opts: [
          { t: "No. Linear layers stacked are still one linear layer: one straight line.", ok: true, why: "Each layer is a matrix multiply plus a shift. Multiply matrices together and you get one matrix. 100 layers collapse into 1." },
          { t: "Yes, with enough layers anything is possible.", mis: "linear-depth", why: "Depth only helps if something bends between layers. Without activation, depth buys nothing." },
          { t: "Only with 1000 neurons per layer.", mis: "linear-depth", why: "Width does not help either. Wide linear layers still compose to one linear map." },
          { t: "Yes, if trained long enough.", why: "No amount of training escapes a 75% ceiling that is built into the shape of the model." },
        ],
      },
      {
        t: "math", title: "Why the bend matters",
        formulas: [
          { tex: "W_2\\big(W_1\\mathbf x + \\mathbf b_1\\big) + \\mathbf b_2 = \\underbrace{(W_2W_1)}_{\\text{one matrix}}\\mathbf x + \\underbrace{(W_2\\mathbf b_1 + \\mathbf b_2)}_{\\text{one shift}}", terms: [
            { tex: "W\\mathbf x + \\mathbf b", say: "a <b>linear layer</b>: rotate, stretch, shear, shift. Straight lines stay straight" },
            { tex: "\\sigma(\\cdot)", say: "the <b>activation</b>: the only part that bends. Without it depth is an illusion" },
          ] },
        ],
        after: `<p>So a layer is <b>bend ∘ linear</b>. A deep network is that, repeated. Each layer reshapes the space a little, until at the last layer the teams sit on opposite sides of a single line. Nobody tells the network which bends to make. Gradient descent finds them.</p>`,
      },
    ],
  });
})(window.NQ);
