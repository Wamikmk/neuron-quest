/* Act V: Hero. Handwritten digits capstone and the Feynman gate. (Code Lab lives in codelab.js.) */
(function (NQ) {
  const U = NQ.U, h = U.h, UI = NQ.UI, D = NQ.Data;

  /* shared trained digits model, kept for the session */
  const DG = { net: null, epochs: 0 };
  function argmax(a) { let k = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[k]) k = i; return k; }
  function drawDigit(cv, x, size = 8) {
    cv.width = size; cv.height = size;
    const c = cv.getContext("2d"), img = c.createImageData(size, size);
    for (let i = 0; i < 64; i++) { const v = 255 * (1 - x[i]); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
    c.putImageData(img, 0, 0);
  }
  function weightImage(cv, w) {
    cv.width = 8; cv.height = 8;
    const c = cv.getContext("2d"), img = c.createImageData(8, 8);
    const m = Math.max(1e-6, ...w.map(Math.abs)), A = U.rgb("a"), B = U.rgb("b"), P = U.rgb("panel");
    for (let i = 0; i < 64; i++) {
      const s = w[i] / m, C = s >= 0 ? B : A, t = Math.min(1, Math.abs(s));
      img.data[i * 4] = P[0] + (C[0] - P[0]) * t; img.data[i * 4 + 1] = P[1] + (C[1] - P[1]) * t; img.data[i * 4 + 2] = P[2] + (C[2] - P[2]) * t; img.data[i * 4 + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }
  function trainEpoch(net, data, r, lr = 0.1) {
    const idx = r.shuffle(data.X.map((_, i) => i));
    let L = 0, nb = 0;
    for (let s = 0; s < idx.length; s += 32) {
      const b = idx.slice(s, s + 32);
      L += net.trainStep(b.map((i) => data.X[i]), b.map((i) => data.Y[i]), lr); nb++;
    }
    return L / nb;
  }
  function ensureModel(cb) {
    if (DG.net) return cb();
    const d = D.digits(), net = new NQ.NN.MLP([64, 32, 10], { act: "relu", out: "softmax", seed: 1 }), r = U.rng(1);
    let e = 0;
    const go = () => { trainEpoch(net, d.train, r); e++; if (e < 8) setTimeout(go, 0); else { DG.net = net; DG.epochs = 8; cb(); } };
    go();
  }

  /* optdigits-style preprocessing: crop, fit in 32x32, threshold, count ink per 4x4 block -> 0..16 */
  function preprocess(cv) {
    const W = cv.width, H = cv.height, c = cv.getContext("2d"), d = c.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4] > 80) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, s = 28 / Math.max(bw, bh);
    const t = document.createElement("canvas"); t.width = 32; t.height = 32;
    const tc = t.getContext("2d");
    tc.fillStyle = "#000"; tc.fillRect(0, 0, 32, 32);
    tc.imageSmoothingEnabled = true;
    tc.drawImage(cv, x0, y0, bw, bh, (32 - bw * s) / 2, (32 - bh * s) / 2, bw * s, bh * s);
    const td = tc.getImageData(0, 0, 32, 32).data, out = new Array(64).fill(0);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (td[(y * 32 + x) * 4] > 100) out[(y >> 2) * 8 + (x >> 2)]++;
    return out.map((v) => v / 16);
  }

  NQ.level({
    id: "digits", act: 5, tag: "capstone", title: "Read Handwriting",
    blurb: "64 inputs, 10 outputs, real data. Train it, look inside it, then test it on your own writing.",
    outro: "Your network reads digits it has never seen at over 90%, and you looked inside it: hidden neurons became stroke detectors that nobody programmed. You also met <b>distribution shift</b>: your own handwriting is new data from a different world.",
    beats: [
      {
        t: "story", title: "Same network, bigger world",
        body: `<p>1,797 handwritten digits, each an 8 × 8 grid of ink amounts (from the classic UCI dataset). To the network, an image is just <b>64 numbers</b>. Nothing else changes from Act III: inputs, a hidden layer, outputs, backprop.</p>
        <p>The one new piece: there are now <b>10 answers</b> instead of 2. So the output layer has 10 neurons, one score per digit, and we need a way to turn 10 scores into 10 probabilities that add up to 1.</p>`,
        mount(el) {
          const d = D.digits(), g = h("div.thumbs");
          for (let i = 0; i < 16; i++) { const cv = h("canvas"); drawDigit(cv, d.train.X[i]); g.appendChild(h("div", cv, h("div.mono.muted", { style: { fontSize: "11px", textAlign: "center" } }, "label " + d.train.Y[i]))); }
          el.appendChild(g);
        },
      },
      {
        t: "math", title: "Softmax: the sigmoid for many classes",
        formulas: [
          { tex: "p_k = \\frac{e^{z_k}}{\\sum_{j=1}^{10} e^{z_j}}", terms: [
            { tex: "e^{z_k}", say: "makes every score positive; bigger score, much bigger share" },
            { tex: "\\sum_j", say: "divide by the total so all 10 probabilities add to 1" },
          ] },
          { tex: "L = -\\ln p_{\\text{true}} \\qquad \\frac{\\partial L}{\\partial z_k} = p_k - [k = \\text{true}]", terms: [
            { tex: "-\\ln p_{\\text{true}}", say: "cross-entropy: log loss on the right class's probability" },
            { tex: "p_k - [k=\\text{true}]", say: "the same shortcut as Level 5: predicted minus target, for each output" },
          ] },
        ],
        after: "<p>With two classes, softmax is exactly the sigmoid. Everything you learned carries over unchanged.</p>",
      },
      {
        t: "predict", id: "softmax",
        q: "Three output scores z = (2, 1, 0). Roughly what does softmax give?",
        opts: [
          { t: "(0.67, 0.24, 0.09)", ok: true, why: "$e^2 \\approx 7.39$, $e^1 \\approx 2.72$, $e^0 = 1$, total 11.1. Shares: 0.67, 0.24, 0.09." },
          { t: "(0.67, 0.33, 0.00)", mis: "softmax-linear", why: "That divides the raw scores by their sum. Softmax exponentiates first, so a score of 0 still gets a share." },
          { t: "(0.33, 0.33, 0.33)", why: "Equal shares need equal scores." },
          { t: "(1, 0, 0)", why: "That is argmax, the hard version. Softmax is the soft version." },
        ],
      },
      {
        t: "play", title: "Train the digit reader",
        body: "<p>Network: <b>64 → 32 (ReLU) → 10 (softmax)</b>, 2,410 parameters. Training uses mini-batches of 32 images. 1,500 images train it, 297 are held out as the test.</p>",
        goal: "Reach 90% accuracy on the 297 test digits",
        mount(el, ctx) {
          const d = D.digits();
          const net = new NQ.NN.MLP([64, 32, 10], { act: "relu", out: "softmax", seed: U.seed() % 1000 });
          const r = U.rng(7);
          let ep = 0, busy = false;
          const chart = new NQ.Chart(el, { title: "test accuracy per epoch", series: [{ name: "test accuracy", color: "cut" }], ymin: 0, ymax: 1, height: 140, xlabel: "epoch" });
          const read = h("div.readout");
          const gal = h("div.thumbs", { style: { marginTop: "12px" } });
          chart.push(net.accuracy(d.test.X, d.test.Y));
          const go = UI.btn("Train 1 epoch", () => run(1), "primary");
          const go5 = UI.btn("Train 5 epochs", () => run(5));
          el.append(h("div.row", go, go5), read, gal);
          function run(k) {
            if (busy) return;
            busy = true;
            const step = () => {
              if (!el.isConnected) return;
              const L = trainEpoch(net, d.train, r);
              ep++;
              const acc = net.accuracy(d.test.X, d.test.Y);
              chart.push(acc); chart.draw();
              read.innerHTML = `epoch <b>${ep}</b> &nbsp; training loss ${L.toFixed(3)} &nbsp; test accuracy <b class="tc">${(acc * 100).toFixed(1)}%</b>`;
              if (--k > 0) setTimeout(step, 20);
              else { busy = false; showGallery(); if (acc >= 0.9) { DG.net = net; DG.epochs = ep; ctx.done("Test accuracy " + (acc * 100).toFixed(1) + "%"); } }
            };
            setTimeout(step, 20);
          }
          function showGallery() {
            gal.innerHTML = "";
            for (let i = 0; i < 18; i++) {
              const x = d.test.X[i], pr = argmax(net.predict(x)), ok = pr === d.test.Y[i];
              const cv = h("canvas"); drawDigit(cv, x);
              gal.appendChild(h("div", cv, h("div.mono", { style: { fontSize: "11px", textAlign: "center", color: ok ? "var(--cut)" : "var(--ceil)" } }, "says " + pr + (ok ? "" : " (is " + d.test.Y[i] + ")"))));
            }
          }
          read.innerHTML = `untrained: test accuracy ${(net.accuracy(d.test.X, d.test.Y) * 100).toFixed(1)}%. Random guessing gets about 10%.`;
        },
      },
      {
        t: "play", title: "Look inside: what hidden neurons see",
        body: "<p>Each tile is one hidden neuron's 64 incoming weights, laid out as an 8 × 8 image: <span class='tb'>amber</span> pixels push it to fire, <span class='ta'>cyan</span> pixels push against. Click a neuron to see the test digits that excite it most.</p>",
        goal: "Inspect 3 hidden neurons",
        mount(el, ctx) {
          const box = h("div", h("p.muted", "Preparing the trained model..."));
          el.appendChild(box);
          ensureModel(() => {
            box.innerHTML = "";
            const net = DG.net, d = D.digits(), seen = new Set();
            const grid = h("div.thumbs"), top = h("div");
            net.W[0].forEach((w, i) => {
              const cv = h("canvas", { style: { cursor: "pointer" } });
              weightImage(cv, Array.from(w));
              cv.addEventListener("click", () => {
                seen.add(i);
                Array.from(grid.children).forEach((c, k) => (c.firstChild.style.outline = k === i ? "2px solid var(--cut)" : ""));
                const acts = d.test.X.map((x, k) => [net.forward(x).as[1][i], k]).sort((a, b) => b[0] - a[0]).slice(0, 8);
                top.innerHTML = "";
                top.appendChild(h("div.eyebrow", { style: { margin: "12px 0 6px" } }, "neuron " + (i + 1) + ": top 8 test digits"));
                const g2 = h("div.thumbs");
                acts.forEach(([a, k]) => { const c2 = h("canvas"); drawDigit(c2, d.test.X[k]); g2.appendChild(h("div", c2, h("div.mono.muted", { style: { fontSize: "11px", textAlign: "center" } }, d.test.Y[k] + " · " + a.toFixed(1)))); });
                top.appendChild(g2);
                if (acts[0][0] <= 0) top.appendChild(h("p.muted", "This neuron never fires on the test set: a dead ReLU."));
                if (seen.size >= 3) ctx.done("Looked inside");
              });
              grid.appendChild(h("div", cv, h("div.mono.muted", { style: { fontSize: "10px", textAlign: "center" } }, "#" + (i + 1))));
            });
            box.append(grid, top);
          });
        },
        after: "<p>Nobody told any neuron to look for a loop or a vertical stroke. Each one became a detector because that reduced the loss. Many neurons are partial, mixed or redundant: real learned features are messier than textbook pictures, and that is normal.</p>",
      },
      {
        t: "play", title: "Error analysis: where does it fail?",
        body: "<p>The <b>confusion matrix</b>: row = true digit, column = predicted digit. The diagonal is correct answers. Click the <b>largest off-diagonal cell</b>, the most common mistake, to see those images.</p>",
        goal: "Find the most common confusion",
        mount(el, ctx) {
          const box = h("div", h("p.muted", "Preparing the trained model..."));
          el.appendChild(box);
          ensureModel(() => {
            box.innerHTML = "";
            const net = DG.net, d = D.digits();
            const M = Array.from({ length: 10 }, () => new Array(10).fill(0)), cases = {};
            d.test.X.forEach((x, k) => { const p = argmax(net.predict(x)), t = d.test.Y[k]; M[t][p]++; if (p !== t) (cases[t + "," + p] = cases[t + "," + p] || []).push(k); });
            let mx = 0;
            for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) if (i !== j) mx = Math.max(mx, M[i][j]);
            const tbl = h("table.conf"), shown = h("div");
            tbl.appendChild(h("tr", h("th", "t\\p"), [...Array(10).keys()].map((j) => h("th", String(j)))));
            for (let i = 0; i < 10; i++) {
              const tr = h("tr", h("th", String(i)));
              for (let j = 0; j < 10; j++) {
                const v = M[i][j];
                const td = h("td", { style: { cursor: i !== j && v ? "pointer" : "default", background: i === j ? `color-mix(in srgb, var(--cut) ${Math.min(60, v * 2)}%, transparent)` : v ? `color-mix(in srgb, var(--ceil) ${Math.min(70, v * 18)}%, transparent)` : "" } }, v ? String(v) : "");
                if (i !== j && v) td.addEventListener("click", () => {
                  shown.innerHTML = "";
                  shown.appendChild(h("div.eyebrow", { style: { margin: "12px 0 6px" } }, `true ${i}, predicted ${j}: ${v} case${v > 1 ? "s" : ""}`));
                  const g = h("div.thumbs");
                  cases[i + "," + j].forEach((k) => { const cv = h("canvas"); drawDigit(cv, d.test.X[k]); g.appendChild(cv); });
                  shown.appendChild(g);
                  if (v === mx) { shown.appendChild(h("p", { html: "<b class='tc'>That is the most common mistake.</b> Look at the images: are some of them ambiguous even to you? Error analysis like this tells you whether you need more data, a better model, or cleaner labels." })); ctx.done("Most common confusion found"); }
                  else shown.appendChild(h("p.muted", "A mistake, but not the most frequent one. Find a bigger number off the diagonal."));
                });
                tr.appendChild(td);
              }
              tbl.appendChild(tr);
            }
            const acc = d.test.X.filter((x, k) => argmax(net.predict(x)) === d.test.Y[k]).length / d.test.X.length;
            box.append(h("div", { style: { overflowX: "auto" } }, tbl), h("p.readout", `test accuracy ${(acc * 100).toFixed(1)}%, ${d.test.X.length - Math.round(acc * d.test.X.length)} mistakes`), shown);
          });
        },
      },
      {
        t: "play", title: "Test it on your own handwriting",
        body: "<p>Draw a digit big, in the middle. The app crops it, fits it to 32 × 32, and counts ink in each 4 × 4 block, the same way the original dataset was made. Then tell it what you meant to draw.</p>",
        goal: "Test 5 of your own digits",
        mount(el, ctx) {
          const box = h("div", h("p.muted", "Preparing the trained model..."));
          el.appendChild(box);
          ensureModel(() => {
            box.innerHTML = "";
            const pad = h("canvas.pad", { width: 224, height: 224, style: { width: "224px", height: "224px" } });
            const pc = pad.getContext("2d");
            const clear = () => { pc.fillStyle = "#000"; pc.fillRect(0, 0, 224, 224); predict(); };
            let drawing = false, last = null;
            const pos = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * (224 / r.width), (e.clientY - r.top) * (224 / r.height)]; };
            pad.addEventListener("pointerdown", (e) => { drawing = true; last = pos(e); try { pad.setPointerCapture(e.pointerId); } catch (er) {} e.preventDefault(); });
            pad.addEventListener("pointermove", (e) => {
              if (!drawing) return;
              const p = pos(e);
              pc.strokeStyle = "#fff"; pc.lineWidth = 22; pc.lineCap = "round"; pc.lineJoin = "round";
              pc.beginPath(); pc.moveTo(last[0], last[1]); pc.lineTo(p[0], p[1]); pc.stroke();
              last = p;
            });
            const end = () => { if (drawing) { drawing = false; predict(); } };
            pad.addEventListener("pointerup", end); pad.addEventListener("pointercancel", end);
            const prev = h("canvas", { style: { width: "96px", height: "96px", imageRendering: "pixelated", borderRadius: "8px", border: "1px solid var(--grid)" } });
            const bars = h("div.bars"), verdict = h("div.readout"), tally = h("div.readout");
            let cur = null, tests = NQ.S.digitTests || (NQ.S.digitTests = []);
            const meant = h("div.row");
            for (let k = 0; k < 10; k++) meant.appendChild(UI.btn(String(k), () => {
              if (!cur) return U.toast("Draw something first.");
              const p = argmax(DG.net.predict(cur));
              tests.push({ meant: k, said: p }); NQ.save();
              verdict.innerHTML = p === k ? `<b class="tc">Read correctly.</b>` : `<b class="tr">Misread:</b> you wrote ${k}, it saw ${p}.`;
              updTally(); clear();
            }, "small"));
            function updTally() {
              const ok = tests.filter((t) => t.meant === t.said).length;
              tally.innerHTML = `your digits: <b>${ok}/${tests.length}</b> read correctly` + (tests.length >= 3 && ok / tests.length < 0.7 ? "<br><span class='muted'>Lower than the 90%+ test score? That is <b>distribution shift</b>: your mouse or finger strokes look different from the 1990s pen scans it learned from. The test set came from the same world as the training set. You did not.</span>" : "");
              if (tests.length >= 5) ctx.done("Tested on your own handwriting");
            }
            function predict() {
              cur = preprocess(pad);
              bars.innerHTML = "";
              if (!cur) { prev.getContext("2d").clearRect(0, 0, 8, 8); verdict.textContent = ""; return; }
              drawDigit(prev, cur);
              const p = DG.net.predict(cur), k = argmax(p);
              p.forEach((v, i) => bars.appendChild(h("div" + (i === k ? ".best" : ""), h("b", String(i)), h("i", { style: { width: Math.max(1, v * 100) + "%" } }), h("span", (v * 100).toFixed(0) + "%"))));
              verdict.innerHTML = `it thinks: <b class="tc" style="font-size:20px">${k}</b>. What did you mean?`;
            }
            box.append(h("div.digitpad",
              h("div.stack", pad, h("div.row", UI.btn("Clear", clear, "small"), h("span.muted", { style: { fontSize: "12px" } }, "what the network sees:"), prev)),
              h("div.stack", bars, verdict, h("div.eyebrow", "I meant"), meant, tally)
            ));
            clear();
            updTally();
          });
        },
      },
    ],
  });

  /* ============ Level 15: Feynman gate ============ */
  const PROMPTS = [
    { id: "learn", t: "How a neural network learns, from nothing", c: "how a vanilla neural network learns", keys: [["loss", "a loss that measures wrongness"], ["gradient|slope|derivative", "the gradient / slope"], ["backprop|chain rule|backward", "backpropagation or the chain rule"], ["learning rate|step size|η", "the learning rate"], ["weight", "weights as the knobs"], ["activation|sigmoid|relu|tanh|nonlinear", "the activation / nonlinearity"]] },
    { id: "xor", t: "Why one neuron cannot do XOR, and how a hidden layer fixes it", c: "the XOR limit of a single neuron and the hidden-layer fix", keys: [["line|linear", "a single neuron is one line"], ["xor|corner|diagonal", "the XOR arrangement"], ["hidden", "the hidden layer"], ["activation|nonlinear|sigmoid|bend", "why the activation is required"], ["space|coordinate|represent|transform", "hidden space / new coordinates"], ["output", "the output neuron reading hidden values"]] },
    { id: "backprop", t: "What backpropagation computes, and why it is efficient", c: "backpropagation", keys: [["chain rule|multiply", "the chain rule: slopes multiply"], ["gradient|derivative|slope", "what a gradient is"], ["backward|reverse", "the backward direction"], ["reuse|once|single pass|efficient|cheap", "why it is efficient (reuse)"], ["weight", "gradients for every weight"], ["vanish|0.25|dead|gate", "what can go wrong (vanishing / dead units)"]] },
  ];
  const HEDGES = ["i think", "kind of", "sort of", "something like", "basically", "maybe", "i guess", "probably", "somehow", "or something", "i'm not sure", "not sure", "magic", "just works"];

  NQ.level({
    id: "feynman", act: 5, tag: "gate", title: "The Feynman Gate",
    blurb: "Explain it cold, no notes, no paste. Then hand your explanation to /feynman for a verdict.",
    outro: "You produced an explanation from nothing and packed it for an honest verdict. If /feynman says SHAKY, its quoted breakdown points are your next drill targets. Use the Review tab, and come back to this gate.",
    beats: [
      {
        t: "story", label: "The gate", title: "Recognition is not understanding",
        body: `<p>You have played fourteen levels. Everything feels familiar now, and <b>familiar is the trap</b>. Recognizing an idea when you see it is far easier than producing it from nothing.</p>
        <p>This gate tests production. The rules:</p>
        <p>1. <b>Cold.</b> Close your notes. Do not reopen earlier levels. &nbsp;2. <b>Paste is disabled</b> in the box. &nbsp;3. Explain to a smart friend who knows algebra but has never heard of neural networks. <b>Problem before mechanism</b>: say what problem each piece solves before saying how it works.</p>
        <p>One honest limit: this app cannot judge an explanation. Keyword counting is not understanding, and pretending otherwise would be a fake gate. So the verdict comes from your <b>/feynman</b> skill in Claude. The app captures the explanation under fair conditions and packs it for the examiner.</p>`,
      },
      {
        t: "play", label: "Explain", title: "Explain it cold",
        goal: "Write at least 150 words, then lock it",
        mount(el, ctx) {
          const F = (NQ.S.feynman = NQ.S.feynman || {});
          let pick = F.prompt || PROMPTS[0].id, t0 = F.t0 || null;
          const seg = UI.seg(PROMPTS.map((p) => [p.id, p.t]), pick, (v) => { if (F.locked) return; pick = v; F.prompt = v; NQ.save(); });
          const ta = h("textarea.big", { placeholder: "Start from the problem. Why would anyone need this?" });
          ta.value = F.text || "";
          ["paste", "drop"].forEach((ev) => ta.addEventListener(ev, (e) => { e.preventDefault(); U.toast("Paste is disabled here. Cold means cold.", "bad"); }));
          const info = h("div.readout");
          const words = () => (ta.value.trim().match(/\S+/g) || []).length;
          const upd = () => {
            const n = words(), mins = t0 ? ((Date.now() - t0) / 60000).toFixed(1) : "0.0";
            info.innerHTML = `${n} words &nbsp; ${mins} min${F.locked ? " &nbsp; <b class='tc'>locked</b>" : ""}`;
            lock.disabled = n < 150 || F.locked;
          };
          ta.addEventListener("input", () => { if (!t0) { t0 = Date.now(); F.t0 = t0; } F.text = ta.value; NQ.save(); upd(); });
          const lock = UI.btn("Lock my explanation", () => {
            F.locked = true; F.minutes = +((Date.now() - (t0 || Date.now())) / 60000).toFixed(1); F.prompt = pick; F.date = U.today(); NQ.save();
            ta.disabled = true; upd(); ctx.done("Locked: " + words() + " words");
          }, "primary");
          const reset = UI.btn("Start a new attempt", () => { Object.keys(F).forEach((k) => delete F[k]); NQ.save(); NQ.route(); }, "ghost small");
          if (F.locked) ta.disabled = true;
          el.append(h("div.eyebrow", "Choose your question"), seg.el, h("div.spacer"), ta, h("div.row", { style: { marginTop: "8px" } }, lock, info, F.locked ? reset : null));
          upd();
          setInterval(() => el.isConnected && upd(), 5000);
        },
      },
      {
        t: "play", label: "Self-audit", title: "Audit yourself before the examiner does",
        goal: "Complete the honest self-audit",
        mount(el, ctx) {
          const F = NQ.S.feynman || {};
          if (!F.locked) { el.appendChild(h("div.feedback.bad", h("p", "Lock your explanation in the previous step first."))); return; }
          const P = PROMPTS.find((p) => p.id === F.prompt) || PROMPTS[0];
          const low = F.text.toLowerCase();
          const hedges = [];
          for (const hd of HEDGES) {
            let i = low.indexOf(hd);
            while (i >= 0 && hedges.length < 8) {
              const s = Math.max(0, low.lastIndexOf(".", i) + 1), e2 = low.indexOf(".", i);
              hedges.push(F.text.slice(s, e2 < 0 ? undefined : e2 + 1).trim());
              i = low.indexOf(hd, i + hd.length);
            }
          }
          const missing = P.keys.filter(([re]) => !new RegExp(re, "i").test(F.text)).map(([, say]) => say);
          F.hedges = [...new Set(hedges)];
          F.missing = missing;
          el.appendChild(h("div.inset", { html: `<div class="eyebrow">Hedges found (quoted verbatim)</div>${F.hedges.length ? F.hedges.map((x) => "<p>“" + x.replace(/</g, "&lt;") + "”</p>").join("") : "<p class='muted'>None detected.</p>"}<p class="muted" style="font-size:13px">Hedges mark where recall runs out. They are data, not failures.</p>` }));
          el.appendChild(h("div.spacer"));
          el.appendChild(h("div.inset", { html: `<div class="eyebrow">Possibly missing (a word check, not a verdict)</div>${missing.length ? "<p>" + missing.join(", ") + "</p>" : "<p class='muted'>Every key idea is at least mentioned. Mentioning is not explaining.</p>"}` }));
          el.appendChild(h("div.spacer"));
          const Q = [
            "I stated the problem before each mechanism.",
            "I explained <i>why</i> each piece is needed, not only what it is.",
            "I could survive a \"what breaks if you remove it?\" question on every piece I named.",
            "I did not check notes, earlier levels or any source while writing.",
            "Nothing in my explanation is a memorized phrase I could not rephrase.",
          ];
          const marks = F.audit || (F.audit = Q.map(() => null));
          const list = h("div");
          Q.forEach((q, i) => {
            const row = h("div.check", { style: { cursor: "default", alignItems: "center", justifyContent: "space-between" } }, h("span", { html: q }));
            const s = UI.seg([["y", "true"], ["n", "not really"]], marks[i], (v) => { marks[i] = v; NQ.save(); check(); });
            row.appendChild(s.el);
            list.appendChild(row);
          });
          el.appendChild(list);
          const check = () => { if (marks.every((m) => m)) ctx.done("Self-audit done"); };
          check();
        },
      },
      {
        t: "play", label: "Hand-off", title: "Send it to the examiner",
        goal: "Copy the packet",
        mount(el, ctx) {
          const F = NQ.S.feynman || {};
          if (!F.locked) { el.appendChild(h("div.feedback.bad", h("p", "Lock your explanation first."))); return; }
          const P = PROMPTS.find((p) => p.id === F.prompt) || PROMPTS[0];
          const Q = ["problem before mechanism", "explains why", "survives what-breaks probes", "no notes used", "no memorized phrasing"];
          const packet = [
            `/feynman ${P.c}`,
            "",
            `Context: I explained this cold inside Neuron Quest (paste disabled, no notes) on ${F.date}, ${F.minutes} minutes. Run the Feynman Gate on it as written: probe the weakest joint, then emit the FEYNMAN VERDICT block.`,
            "",
            "My explanation (verbatim):",
            "<<<",
            F.text,
            ">>>",
            "",
            "My self-audit: " + Q.map((q, i) => q + ": " + (F.audit && F.audit[i] === "y" ? "yes" : "no")).join("; "),
            "Hedges the app found: " + (F.hedges && F.hedges.length ? F.hedges.map((x) => "\"" + x + "\"").join(" | ") : "none"),
            "Possibly missing (word check only): " + (F.missing && F.missing.length ? F.missing.join(", ") : "none"),
          ].join("\n");
          el.append(
            h("p", { html: "Paste this into a Claude chat that has your <b>/feynman</b> skill. Answer its probes from memory. Its <code>FEYNMAN VERDICT</code> block can then go to <b>/wrap</b> along with the progress file from the Export tab." }),
            h("pre.block", packet),
            h("div.row", UI.btn("Copy packet", () => { U.copy(packet); NQ.logEvent("feynman", { prompt: F.prompt }); ctx.done("Packet copied"); }, "primary"), UI.btn("Open Export", () => (location.hash = "#/export"), "ghost"))
          );
        },
      },
    ],
  });
})(window.NQ);
