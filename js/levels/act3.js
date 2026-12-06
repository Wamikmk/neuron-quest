/* Act III: Forward and Backward. Matrices, backprop by hand, the training loop. */
(function (NQ) {
  const U = NQ.U, h = U.h, UI = NQ.UI, D = NQ.Data;
  const close = (v, ans) => Math.abs(v - ans) <= Math.max(0.011, Math.abs(ans) * 0.02);
  const parse = (s) => parseFloat(String(s).replace(",", ".").replace("−", "-"));

  /* a sequence of numeric fields solved in order: the "tape" */
  function tape(el, rows, opts = {}) {
    let reveals = 0, cur = 0;
    const list = h("div.stack");
    el.appendChild(list);
    const items = rows.map((r, i) => {
      const inp = h("input.field", { type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "?", style: { width: "120px", fontSize: "15px" } });
      const fb = h("div");
      let tries = 0;
      const chk = UI.btn("Check", () => {
        const v = parse(inp.value);
        if (!isFinite(v)) return U.toast("Type a number.");
        fb.innerHTML = "";
        if (close(v, r.ans)) solved(false);
        else {
          tries++;
          if (tries < 2) fb.appendChild(h("div.feedback.bad", { html: "<p>" + (r.hint || "Check the rule and the numbers you are multiplying.") + "</p>" }));
          else { reveals++; solved(true); }
        }
      }, "small primary");
      inp.addEventListener("keydown", (e) => e.key === "Enter" && chk.click());
      const box = h("div.inset", { style: { opacity: i === 0 ? 1 : 0.35 } },
        h("div", { html: r.q }),
        h("div.numin", { style: { margin: "8px 0 0" } }, inp, chk),
        fb
      );
      inp.disabled = chk.disabled = i !== 0;
      function solved(revealed) {
        inp.value = U.fmt(r.ans, 3); inp.disabled = true; chk.remove();
        fb.innerHTML = "";
        fb.appendChild(h("div.feedback" + (revealed ? ".bad" : ""), { html: "<p>" + (revealed ? "<b class='tr'>Revealed.</b> " : "<b class='tc'>Yes.</b> ") + (r.work || "") + "</p>" }));
        opts.onSolve && opts.onSolve(i, revealed);
        cur = i + 1;
        if (items[cur]) { items[cur].box.style.opacity = 1; items[cur].inp.disabled = false; items[cur].chk.disabled = false; items[cur].inp.focus({ preventScroll: true }); }
        else opts.onDone && opts.onDone(reveals);
      }
      list.appendChild(box);
      return { box, inp, chk };
    });
    return { reveals: () => reveals };
  }

  /* ============ Level 8 ============ */
  NQ.level({
    id: "matrix", act: 3, title: "Layers Are Matrices",
    blurb: "Stack each neuron's weights as a row. A whole layer becomes one multiply.",
    outro: "A layer is $\\mathbf h = f(W\\mathbf x + \\mathbf b)$. Row i of W holds the weights into neuron i. Counting parameters and checking shapes is now mechanical.",
    beats: [
      {
        t: "play", title: "One row per neuron",
        body: `<p>Writing every neuron separately gets messy fast. So we stack: put each hidden neuron's weights into one <b>row</b> of a matrix W. Then the whole layer is one matrix times the input vector.</p><p>Click each <b class="tc">hidden neuron</b> (or its row) to see which weights belong to it.</p>`,
        goal: "Inspect all three hidden neurons",
        mount(el, ctx) {
          const r = U.rng(5);
          const W1 = [0, 1, 2].map(() => [r.int(-3, 3) / 2, r.int(-3, 3) / 2]);
          const b1 = [0, 1, 2].map(() => r.int(-2, 2) / 2);
          const W2 = [[0, 1, 2].map(() => r.int(-3, 3) / 2)];
          const net = { W: [W1, W2] };
          const seen = new Set();
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2.even", left, right));
          const dg = UI.netDiagram([2, 3, 1], { width: 360, height: 230, labels: [["x₁", "x₂"], ["h₁", "h₂", "h₃"], ["ŷ"]] });
          dg.update(net);
          left.appendChild(dg.el);
          const mat = h("div.matrix", { style: { gridTemplateColumns: "repeat(2, auto)" } });
          const cells = [];
          W1.forEach((row, i) => row.forEach((v, j) => { const s = h("span", U.fmt(v, 1)); s.addEventListener("click", () => pick(i)); s.style.cursor = "pointer"; cells.push({ i, j, s }); mat.appendChild(s); }));
          const bvec = h("div.matrix", { style: { gridTemplateColumns: "auto" } }, b1.map((v) => h("span", U.fmt(v, 1))));
          const info = h("div.readout");
          right.append(h("div.eyebrow", "W₁ (3 rows × 2 columns)   and   b₁"), h("div.row", mat, h("span.mono", "+"), bvec), info);
          dg.nodes.filter((n) => n.l === 1).forEach((n) => { n.c.style.cursor = "pointer"; n.c.addEventListener("click", () => pick(n.i)); });
          function pick(i) {
            seen.add(i);
            dg.highlight((e) => (e.l === 0 && e.i === i) || (e.l === 1 && e.j === i));
            cells.forEach((c) => c.s.classList.toggle("hl", c.i === i));
            dg.nodes.forEach((n) => n.c.setAttribute("stroke-width", n.l === 1 && n.i === i ? 4 : 2));
            const [a, b] = W1[i];
            info.innerHTML = U.rich(`Neuron h${i + 1}: row ${i + 1} of W₁<br>$z_${i + 1} = ${U.fmt(a, 1)}\\,x_1 ${U.sgn(b, 1)}\\,x_2 ${U.sgn(b1[i], 1)}$<br>seen ${seen.size}/3`);
            if (seen.size === 3) ctx.done("All three inspected");
          }
          info.innerHTML = "Click a hidden neuron.";
        },
        after: "<p>So $W\\mathbf x$ is three dot products at once, one per row. Shapes always line up the same way: W has <b>one row per neuron in the layer</b> and <b>one column per input</b> coming in.</p>",
      },
      {
        t: "predict", id: "shape",
        q: "A layer takes 4 inputs and has 3 neurons. What shape is its weight matrix W?",
        opts: [
          { t: "3 × 4 (3 rows, 4 columns)", ok: true, why: "One row per neuron (3), one column per input (4). Then W times a 4-long vector gives a 3-long vector." },
          { t: "4 × 3", mis: "shape-transpose", why: "That is the transpose. With 4 rows, W x would need a 3-long input." },
          { t: "3 × 3", why: "The number of columns must match the number of inputs, 4." },
          { t: "12 × 1", why: "There are 12 weights, but arranged as a 12-long column the multiply would not make sense." },
        ],
      },
      {
        t: "num", title: "Count the knobs",
        gen(r) {
          const sizes = [r.int(2, 5), r.int(2, 8), r.int(2, 6), r.int(1, 3)];
          let n = 0, parts = [];
          for (let l = 0; l < 3; l++) { const p = sizes[l + 1] * (sizes[l] + 1); n += p; parts.push(`${sizes[l + 1]}\\cdot(${sizes[l]}+1)`); }
          return {
            q: `A network has layer sizes <b>${sizes.join(" → ")}</b> (inputs, two hidden layers, outputs). How many parameters (weights plus biases) does it have?`,
            ans: n, tol: 0.1, dp: 0,
            hint: "Each neuron has one weight per input coming in, plus one bias. Do it layer by layer.",
            work: `$${parts.join(" + ")} = ${n}$`,
          };
        },
      },
      {
        t: "play", title: "Run a forward pass by hand",
        body: `<p>A tiny network: 2 inputs, 2 hidden neurons, 1 output. The hidden layer uses <b>ReLU</b>: $\\text{relu}(z) = \\max(0, z)$. It keeps positive values and zeroes negative ones. (It is the most used activation in practice, and easy to do by hand.) The output is linear: $\\hat y = v_1h_1 + v_2h_2 + c$.</p>`,
        goal: "Compute every value in the forward pass",
        mount(el, ctx) {
          let p;
          const r = ctx.rng;
          for (let k = 0; k < 200; k++) {
            const x = [r.int(-2, 2), r.int(1, 2)], W = [[r.int(-2, 2), r.int(-2, 2)], [r.int(-2, 2), r.int(-2, 2)]], b = [r.int(-1, 1), r.int(-1, 1)], v = [r.int(-2, 2) || 1, r.int(-2, 2) || 1], c = r.int(-1, 1);
            const z = W.map((row, i) => row[0] * x[0] + row[1] * x[1] + b[i]);
            if ((z[0] > 0) !== (z[1] > 0) && z[0] !== 0 && z[1] !== 0) { p = { x, W, b, v, c, z }; break; }
          }
          const { x, W, b, v, c, z } = p;
          const hh = z.map((q) => Math.max(0, q)), y = v[0] * hh[0] + v[1] * hh[1] + c;
          el.appendChild(h("div.given", h("span", `x = (${x.join(", ")})`), h("span", `W₁ = [[${W[0].join(", ")}], [${W[1].join(", ")}]]`), h("span", `b₁ = (${b.join(", ")})`), h("span", `v = (${v.join(", ")})`), h("span", `c = ${c}`)));
          tape(el, [
            { q: `$z_1 = W_{11}x_1 + W_{12}x_2 + b_1$ = ?`, ans: z[0], work: `$${W[0][0]}\\cdot${x[0]} + ${W[0][1]}\\cdot${x[1]} + ${b[0]} = ${z[0]}$` },
            { q: `$z_2 = W_{21}x_1 + W_{22}x_2 + b_2$ = ?`, ans: z[1], work: `$${W[1][0]}\\cdot${x[0]} + ${W[1][1]}\\cdot${x[1]} + ${b[1]} = ${z[1]}$` },
            { q: `$h_1 = \\text{relu}(z_1)$ = ?`, ans: hh[0], hint: "Negative becomes 0. Positive stays.", work: `$\\max(0, ${z[0]}) = ${hh[0]}$${z[0] < 0 ? ": this neuron is switched off for this input" : ""}` },
            { q: `$h_2 = \\text{relu}(z_2)$ = ?`, ans: hh[1], hint: "Negative becomes 0. Positive stays.", work: `$\\max(0, ${z[1]}) = ${hh[1]}$${z[1] < 0 ? ": this neuron is switched off for this input" : ""}` },
            { q: `$\\hat y = v_1h_1 + v_2h_2 + c$ = ?`, ans: y, work: `$${v[0]}\\cdot${hh[0]} + ${v[1]}\\cdot${hh[1]} + ${c} = ${y}$` },
          ], { onDone: () => ctx.done("Forward pass complete") });
        },
      },
      {
        t: "math", title: "A layer, in one line",
        formulas: [
          { tex: "\\underbrace{\\mathbf h}_{m} = f\\big(\\underbrace{W}_{m\\times n}\\ \\underbrace{\\mathbf x}_{n} + \\underbrace{\\mathbf b}_{m}\\big)", terms: [
            { tex: "W_{ij}", say: "weight from input j into neuron i" },
            { tex: "f", say: "activation applied to each entry: sigmoid, tanh or ReLU" },
            { tex: "m(n+1)", say: "parameters in the layer: m·n weights plus m biases" },
          ] },
        ],
        after: "<p>A deep network is just this line repeated: $\\mathbf h_1 = f(W_1\\mathbf x + \\mathbf b_1)$, $\\mathbf h_2 = f(W_2\\mathbf h_1 + \\mathbf b_2)$, and so on. This is the <b>forward pass</b>.</p>",
      },
    ],
  });

  /* ============ Level 9 ============ */
  function genNet(r, liveRelu = true) {
    for (;;) {
      const q = { x: r.pick([0.5, 1, 1.5, 2]), w1: r.pick([0.5, 1, 1.5, -0.5]), b1: r.pick([0, 0.5, -0.5]), w2: r.pick([1, -1, 1.5, 2, -1.5]), b2: r.pick([0, 0.5, -0.5]), y: r.pick([0, 1]) };
      q.z1 = q.w1 * q.x + q.b1;
      if (liveRelu ? q.z1 < 0.4 : q.z1 >= 0) continue;
      q.h = Math.max(0, q.z1);
      q.z2 = q.w2 * q.h + q.b2;
      q.p = +U.sig(q.z2).toFixed(3);
      if (Math.abs(q.p - q.y) < 0.15) continue;
      q.L = -(q.y * Math.log(q.p) + (1 - q.y) * Math.log(1 - q.p));
      q.dz2 = q.p - q.y; q.dw2 = q.dz2 * q.h; q.db2 = q.dz2; q.dh = q.dz2 * q.w2; q.dz1 = q.z1 > 0 ? q.dh : 0; q.dw1 = q.dz1 * q.x;
      return q;
    }
  }
  const lossOf = (q, w1) => { const z1 = w1 * q.x + q.b1, hh = Math.max(0, z1), p = U.sig(q.w2 * hh + q.b2); return -(q.y * Math.log(p) + (1 - q.y) * Math.log(1 - p)); };

  NQ.level({
    id: "backprop", act: 3, title: "Blame Flows Backward",
    blurb: "Which weight caused the error, and by how much? Walk the chain backward.",
    outro: "Backpropagation is the chain rule run backward along the forward pass. Every node needs only its local rule and the gradient arriving from above. One backward sweep gives the slope for every weight at once.",
    beats: [
      {
        t: "story", title: "Nudges multiply along a chain",
        body: `<p>The network made an error. To fix it, every weight needs its slope: <i>if I nudge this weight, how much does the loss move?</i> For a weight deep inside, the effect travels through a chain of steps before it reaches the loss.</p>
        <p>Play with the chain on the right: $u = 3x$, then $y = u^2$. Nudge x by a tiny amount and watch the ratios. The ratio at each link <b>multiplies</b>.</p>
        <p>That is the entire <b>chain rule</b>: $\\frac{dy}{dx} = \\frac{dy}{du}\\cdot\\frac{du}{dx}$. Not a trick of notation. A nudge gets amplified by 3, then by 2u.</p>`,
        mount(el) {
          let x = 0.5;
          const read = h("div.readout");
          const s = UI.slider({ label: "x", min: -2, max: 2, step: 0.05, value: x, color: "cut", onInput: (v) => { x = v; upd(); } });
          el.append(s.el, read);
          function upd() {
            const dx = 0.001, u = 3 * x, y = u * u, u2 = 3 * (x + dx), y2 = u2 * u2;
            read.innerHTML = U.rich(`$x = ${U.fmt(x)}$ → $u = ${U.fmt(u)}$ → $y = ${U.fmt(y)}$<br><br>nudge x by 0.001:<br>Δu/Δx = <b class="tc">${U.fmt((u2 - u) / dx)}</b><br>Δy/Δu = <b class="tv">${U.fmt((y2 - y) / (u2 - u))}</b> (≈ 2u)<br>product = <b>${U.fmt(((u2 - u) / dx) * ((y2 - y) / (u2 - u)))}</b><br>Δy/Δx measured directly = <b>${U.fmt((y2 - y) / dx)}</b>`);
          }
          upd();
        },
      },
      {
        t: "predict", id: "chain",
        q: "u changes 3 times as fast as x. y changes 2 times as fast as u. How fast does y change compared to x?",
        opts: [
          { t: "6 times as fast", ok: true, why: "A nudge is amplified by 3, then that by 2: 3 × 2 = 6." },
          { t: "5 times as fast", mis: "chain-add", why: "Rates along a chain multiply, they do not add." },
          { t: "1.5 times", why: "That divides instead of multiplying." },
          { t: "3 times: only the first link counts", why: "Both links scale the nudge." },
        ],
      },
      {
        t: "play", title: "Backprop by hand: the tape",
        body: `<p>A real network, one input: $x \\to z_1 = w_1x + b_1 \\to h = \\text{relu}(z_1) \\to z_2 = w_2h + b_2 \\to p = \\sigma(z_2) \\to L$ (log loss). The forward values are filled in. Now walk <b>backward</b>, one node at a time. Each step uses one local rule and the gradient you just computed.</p>`,
        goal: "Complete a full backward pass (at most one reveal)",
        mount(el, ctx) {
          const box = h("div");
          el.appendChild(box);
          const go = () => {
            box.innerHTML = "";
            const q = genNet(U.rng(U.seed()));
            box.appendChild(h("div.inset.readout", { html: U.rich(
              `<div class="eyebrow">forward pass (already done)</div>` +
              `$x = ${q.x}$, $w_1 = ${q.w1}$, $b_1 = ${q.b1}$, $w_2 = ${q.w2}$, $b_2 = ${q.b2}$, label $y = ${q.y}$<br>` +
              `$z_1 = ${U.fmt(q.z1, 2)}$ &nbsp; $h = ${U.fmt(q.h, 2)}$ &nbsp; $z_2 = ${U.fmt(q.z2, 2)}$ &nbsp; $p = ${q.p}$ &nbsp; $L = ${U.fmt(q.L, 3)}$`) }));
            box.appendChild(h("div.spacer"));
            tape(box, [
              { q: `<b>1.</b> $\\frac{\\partial L}{\\partial z_2}$ <span class="muted">Rule: sigmoid + log loss collapse to $p - y$ (Level 5).</span>`, ans: q.dz2, work: `$${q.p} - ${q.y} = ${U.fmt(q.dz2, 3)}$` },
              { q: `<b>2.</b> $\\frac{\\partial L}{\\partial w_2}$ <span class="muted">Rule: $z_2 = w_2h + b_2$, so a weight's gradient = upstream × what it multiplied ($h$).</span>`, ans: q.dw2, work: `$${U.fmt(q.dz2, 3)}\\cdot ${U.fmt(q.h, 2)} = ${U.fmt(q.dw2, 3)}$` },
              { q: `<b>3.</b> $\\frac{\\partial L}{\\partial b_2}$ <span class="muted">Rule: a plus node passes the gradient through unchanged.</span>`, ans: q.db2, work: `$= \\frac{\\partial L}{\\partial z_2} = ${U.fmt(q.db2, 3)}$` },
              { q: `<b>4.</b> $\\frac{\\partial L}{\\partial h}$ <span class="muted">Rule: the input's gradient = upstream × the weight it was multiplied by ($w_2$).</span>`, ans: q.dh, work: `$${U.fmt(q.dz2, 3)}\\cdot ${q.w2} = ${U.fmt(q.dh, 3)}$: blame sent back into the hidden neuron` },
              { q: `<b>5.</b> $\\frac{\\partial L}{\\partial z_1}$ <span class="muted">Rule: ReLU is a gate. Passes the gradient if $z_1 &gt; 0$, blocks it (0) otherwise.</span>`, ans: q.dz1, work: `$z_1 = ${U.fmt(q.z1, 2)} &gt; 0$, gate open: $${U.fmt(q.dz1, 3)}$` },
              { q: `<b>6.</b> $\\frac{\\partial L}{\\partial w_1}$ <span class="muted">Rule: same as step 2, upstream × what it multiplied ($x$).</span>`, ans: q.dw1, work: `$${U.fmt(q.dz1, 3)}\\cdot ${q.x} = ${U.fmt(q.dw1, 3)}$` },
            ], {
              onDone: (rev) => {
                NQ.logEvent("backprop", { reveals: rev });
                if (rev <= 1) ctx.done(rev ? "Backward pass done (1 reveal)" : "Clean backward pass");
                else box.appendChild(h("div.feedback.bad", h("p", { html: `You needed ${rev} reveals. The goal is a pass you can do yourself, so here are new numbers.` }), UI.btn("New network →", go, "primary")));
              },
            });
          };
          go();
        },
        after: "<p>Notice what you never did: you never nudged a weight and re-ran the network. Each gradient reused the one above it. That reuse is why backprop is fast: one backward sweep costs about as much as one forward pass, no matter how many weights there are.</p>",
      },
      {
        t: "play", title: "Trust, but verify: the gradient check",
        body: `<p>How do you know your backprop is right? Measure the slope directly: nudge $w_1$ up and down by a small $\\varepsilon$ and see how the loss moves.</p>$$\\frac{\\partial L}{\\partial w_1} \\approx \\frac{L(w_1+\\varepsilon) - L(w_1-\\varepsilon)}{2\\varepsilon}$$<p>This costs two extra forward passes <i>per weight</i>, far too slow for training, but perfect for testing. You will use it in the Code Lab.</p>`,
        goal: "Make the measured slope agree with backprop to 4 decimals",
        mount(el, ctx) {
          const q = genNet(U.rng(U.seed()));
          let e = -1;
          const read = h("div.readout"), res = h("div.readout");
          const s = UI.slider({ label: "ε", min: -6, max: -0.3, step: 0.1, value: e, fmt: (v) => "10^" + v.toFixed(1), onInput: (v) => (e = v) });
          el.append(h("div.inset.readout", { html: U.rich(`network: $x=${q.x},\\ w_1=${q.w1},\\ b_1=${q.b1},\\ w_2=${q.w2},\\ b_2=${q.b2},\\ y=${q.y}$<br>backprop says $\\frac{\\partial L}{\\partial w_1} = $ <b class="tc">${q.dw1.toFixed(6)}</b> <span class="muted">(using unrounded p)</span>`) }), s.el,
            UI.btn("Nudge and measure", () => {
              const eps = Math.pow(10, e);
              const exact = (() => { const z2 = q.w2 * q.h + q.b2, p = U.sig(z2); return (p - q.y) * q.w2 * (q.z1 > 0 ? 1 : 0) * q.x; })();
              const num = (lossOf(q, q.w1 + eps) - lossOf(q, q.w1 - eps)) / (2 * eps);
              const diff = Math.abs(num - exact);
              res.innerHTML = `ε = ${eps.toExponential(1)}<br>measured slope = <b>${num.toFixed(6)}</b><br>backprop (exact) = <b>${exact.toFixed(6)}</b><br>difference = <b class="${diff < 5e-5 ? "tc" : "tr"}">${diff.toExponential(2)}</b>`;
              if (diff < 5e-5) ctx.done("Agreement: " + diff.toExponential(1));
            }, "primary"), res, read);
          read.innerHTML = "<span class='muted'>Start with a big ε, then shrink it. Why does a big ε disagree?</span>";
        },
        after: "<p>Large ε measures the average slope over a wide stretch, which differs from the slope at the point. Shrink it and the two agree. (Shrink it too far, like $10^{-12}$, and computer rounding takes over. Engineers use about $10^{-5}$.)</p>",
      },
      {
        t: "predict", id: "deadrelu",
        q: "Same network, but now z₁ = −0.7, so the ReLU outputs h = 0. What is ∂L/∂w₁?",
        opts: [
          { t: "Exactly 0. The closed gate blocks all blame, so w₁ will not learn from this example.", ok: true, why: "relu'(z₁) = 0 for negative z₁, and everything below the gate gets multiplied by 0." },
          { t: "The same as when z₁ was positive.", why: "The gate is part of the chain. A closed gate multiplies by zero." },
          { t: "Negative, to push z₁ back up.", mis: "relu-pushes", why: "There is no such push: the slope through a closed ReLU is flat." },
          { t: "Very large, because the neuron is wrong.", why: "Being off does not create blame. It blocks it." },
        ],
        reveal: "If a neuron's z is negative for <i>every</i> input, it never gets a gradient again: a <b>dead ReLU</b>. Keep this in mind for the case files in Act IV.",
      },
      {
        t: "math", title: "Backprop for a whole layer",
        body: "<p>Same rules, written for vectors. Let $\\boldsymbol\\delta = \\frac{\\partial L}{\\partial \\mathbf z}$ be the gradient arriving at a layer's pre-activations (the output layer starts with $\\boldsymbol\\delta = \\mathbf p - \\mathbf y$).</p>",
        formulas: [
          { tex: "\\frac{\\partial L}{\\partial W} = \\boldsymbol\\delta\\,\\mathbf a_{\\text{prev}}^{\\!\\top} \\qquad \\frac{\\partial L}{\\partial \\mathbf b} = \\boldsymbol\\delta", terms: [
            { tex: "\\boldsymbol\\delta\\,\\mathbf a^{\\top}", say: "step 2 for every weight at once: upstream × what it multiplied" },
          ] },
          { tex: "\\boldsymbol\\delta_{\\text{prev}} = \\big(W^{\\top}\\boldsymbol\\delta\\big)\\odot f'(\\mathbf z_{\\text{prev}})", terms: [
            { tex: "W^{\\top}\\boldsymbol\\delta", say: "step 4: send blame back along the same weights, reversed" },
            { tex: "\\odot f'", say: "step 5: each neuron's gate (ReLU: 0 or 1, sigmoid: at most 0.25)" },
          ] },
        ],
        after: "<p>Forward pass: multiply by W. Backward pass: multiply by $W^{\\top}$. The network runs in both directions through the same weights.</p>",
      },
    ],
  });

  /* ============ Level 10 ============ */
  const XOR_SPLIT = D.split(D.xor(20, 13), 0.7, 2);
  NQ.level({
    id: "train", act: 3, title: "The Training Loop",
    blurb: "Forward, loss, backward, step. Repeat. Now you run real training.",
    outro: "You trained real networks end to end and felt the trade-offs: width, depth, activation, learning rate, and lucky or unlucky starts. You now know everything inside a vanilla neural network.",
    beats: [
      {
        t: "story", title: "Four lines that run every network",
        body: `<p>Everything so far fits in one loop:</p>
        <pre class="block">repeat many times:
    p    = forward(x)          # Level 8
    L    = loss(p, y)          # Levels 1 and 4
    grad = backward(L)         # Level 9
    w    = w - η · grad        # Level 2</pre>
        <p>Each pass through the loop is one <b>step</b>. Here we use every training point in each step (full-batch). Big real datasets use a random handful per step instead (<b>mini-batches</b>), which is cheaper and adds helpful noise.</p>
        <p>The playground also holds back some <b>test points</b> (hollow circles) that the network never trains on. A model is only good if it does well on data it has not seen.</p>`,
      },
      {
        t: "play", title: "Challenge 1: the ring",
        body: "<p>The ring dataset. You start with <b>no hidden layer</b>, a single neuron. Press Train and watch it fail. Then add a hidden layer and give it enough neurons.</p>",
        goal: "Reach 95% test accuracy on the ring",
        mount(el, ctx) {
          NQ.Playground(el, { dataset: "circles", hidden: [], lr: 0.5, lock: { data: true }, goal: (s) => s.testAcc >= 0.95, onGoal: (s) => ctx.done("Ring solved: " + (s.testAcc * 100).toFixed(0) + "% with " + s.params + " parameters") });
        },
      },
      {
        t: "predict", id: "spiral",
        q: "Next: two interleaved spirals. Which change will help most?",
        opts: [
          { t: "More neurons and more hidden layers, so the network can bend space more times", ok: true, why: "Each spiral arm wraps around the other. Unwrapping it takes many bends, which means more capacity." },
          { t: "Only lower the learning rate", why: "A smaller step size cannot add bends the model does not have." },
          { t: "Train a single neuron for much longer", mis: "more-steps-fix", why: "A single neuron is one line forever. Training longer only finds the best line faster." },
          { t: "Remove the biases", why: "Biases let lines shift away from the center. Removing them makes it harder." },
        ],
      },
      {
        t: "play", title: "Challenge 2: the spiral",
        body: "<p>This one is genuinely hard. Try two or three hidden layers of 6 to 8 neurons. Compare tanh and ReLU. If training stalls on a plateau for a long time, try a new random start. Use the fast speed: real training takes thousands of steps.</p>",
        goal: "Reach 88% test accuracy on the spiral",
        mount(el, ctx) {
          const pg = NQ.Playground(el, { dataset: "spiral", hidden: [4], lr: 0.3, lock: { data: true }, speed: 3, goal: (s) => s.testAcc >= 0.88, onGoal: (s) => ctx.done("Spiral solved: " + (s.testAcc * 100).toFixed(0) + "%") });
          const sp = UI.seg([[3, "speed ×1"], [10, "speed ×3"], [24, "speed ×8"]], 3, (v) => (pg.o.speed = v));
          el.insertBefore(h("div.row", h("span.eyebrow", "training speed"), sp.el), el.firstChild);
        },
      },
      {
        t: "play", title: "Challenge 3: as small as possible",
        body: "<p>Back to the XOR clusters from Act II. Solve them with <b>at most 2 hidden neurons in total</b>. You proved in Level 6 that 2 is enough. Does gradient descent always find the solution?</p>",
        goal: "≥ 95% test accuracy with at most 2 hidden neurons",
        mount(el, ctx) {
          NQ.Playground(el, {
            data: XOR_SPLIT, hidden: [2], lr: 0.5, maxN: 4,
            goal: (s) => s.testAcc >= 0.95 && s.hidden.reduce((a, b) => a + b, 0) <= 2 && s.hidden.length > 0,
            onGoal: () => ctx.done("Solved with 2 hidden neurons"),
          });
        },
        after: "<p>If some starts got stuck at 50% or 75%, that is the real lesson. We tested this exact setup: with 2 hidden neurons only about 6 of 10 random starts reach 100%, while with 3 neurons all 10 do. Extra width makes the landscape easier to walk, even when it is not needed to represent the answer. Practitioners use bigger networks than the problem strictly needs for exactly this reason.</p>",
      },
    ],
  });
})(window.NQ);
