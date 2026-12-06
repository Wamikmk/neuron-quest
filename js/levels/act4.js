/* Act IV: When Training Breaks. Planted-flaw case files and overfitting. */
(function (NQ) {
  const U = NQ.U, h = U.h, UI = NQ.UI, D = NQ.Data;

  /* Generic case file: Claim, Probe, Commit (gated), Reveal, Fix. */
  function caseFile(el, ctx, C) {
    let probes = 0, wrong = 0, solved = false;
    el.appendChild(h("div.inset", { html: "<div class='eyebrow tr'>The claim</div>" + C.claim }));
    el.appendChild(h("div.spacer"));
    const pgWrap = h("div");
    el.appendChild(pgWrap);
    const pg = NQ.Playground(pgWrap, C.setup);
    const probeOut = h("div.inset.readout", { style: { minHeight: "48px" } }, h("span.muted", "Probe results appear here."));
    const probeRow = h("div.row");
    C.probes.forEach((pr) => probeRow.appendChild(UI.btn(pr.label, () => {
      probes++;
      probeOut.innerHTML = "";
      pg.pause();
      pr.run(pg, probeOut);
    }, "small")));
    el.append(h("hr.soft"), h("div.kind.predict", "Probe"), h("p.muted", { style: { fontSize: "14px" } }, "Run probes to collect evidence. Each one rules something in or out."), probeRow, h("div.spacer"), probeOut);
    /* commit */
    const opts = h("div.opts");
    let sel = -1;
    const order = ctx.rng.shuffle(C.diagnoses.map((_, i) => i));
    const btns = order.map((oi, k) => {
      const b = h("button.opt", { "data-k": "ABCD"[k], html: C.diagnoses[oi].t });
      b.addEventListener("click", () => { if (solved) return; sel = oi; btns.forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); commit.disabled = false; });
      b._oi = oi;
      opts.appendChild(b);
      return b;
    });
    const fb = h("div");
    const fixArea = h("div");
    const commit = UI.btn("Commit diagnosis", () => {
      if (sel < 0 || solved) return;
      const d = C.diagnoses[sel];
      const bt = btns.find((x) => x._oi === sel);
      if (!d.ok) {
        wrong++;
        bt.classList.remove("sel"); bt.classList.add("wrong"); bt.disabled = true;
        sel = -1; commit.disabled = true;
        fb.innerHTML = "";
        fb.appendChild(h("div.feedback.bad", { html: "<p><b class='tr'>Ruled out.</b> " + d.why + "</p>" + (wrong > probes ? "<p>You have guessed more times than you have probed. Collect evidence first: the picker is not the game.</p>" : "") }));
        return;
      }
      solved = true;
      bt.classList.remove("sel"); bt.classList.add("right");
      btns.forEach((x) => (x.disabled = true));
      commit.remove();
      NQ.logEvent("crack", { id: C.id, probes, wrong });
      fb.innerHTML = "";
      fb.appendChild(h("div.feedback", { html: `<p><b class='tc'>Diagnosis confirmed.</b> ${d.why}</p><p class="muted">Probes used: ${probes}. Wrong commits: ${wrong}.${wrong === 0 && probes <= 1 ? " One-shot. Next case will be harder." : ""}</p>` }));
      fixArea.appendChild(h("div.kind.play", "Fix it"));
      fixArea.appendChild(h("p", { html: C.fixText }));
      C.fix(fixArea, pg);
      pg.o.goal = C.target;
      pg.o.onGoal = () => ctx.done(C.doneText || "Case closed");
    }, "primary");
    commit.disabled = true;
    el.append(h("hr.soft"), h("div.kind.predict", "Commit before reveal"), h("p", h("b", "What is actually wrong?")), opts, commit, fb, h("div.spacer"), fixArea);
    if (ctx.met) el.appendChild(h("p.muted", { style: { fontSize: "13px" } }, "Case already closed. You can replay it."));
    return pg;
  }

  const RING = D.split(D.byName("circles"), 0.7, 3);
  const BLOBS = D.split(D.byName("blobs"), 0.7, 3);

  NQ.level({
    id: "crack", act: 4, tag: "crack", title: "Case Files",
    blurb: "Three broken trainers. Each hides one planted flaw. Diagnose before any reveal.",
    outro: "You debugged three real failure modes: <b>symmetric initialization</b>, <b>vanishing gradients</b>, and a <b>sign error</b> in the update. Each looks like \"it just will not learn\", and each has a probe that tells them apart. That skill, telling failures apart from evidence, is most of practical deep learning.",
    beats: [
      {
        t: "story", label: "Briefing", title: "Nothing here is labeled",
        body: `<p>Each case is a training run that fails. The cause is hidden, and exactly one thing is wrong. Everything else is correct.</p>
        <p>Your job: <b>probe</b> it, then <b>commit</b> a diagnosis. Nothing is revealed until you commit. Wrong commits are not punished, but each one is recorded, and guessing without probing is called out.</p>
        <p>After the right diagnosis you get the fix control and must make the network actually learn.</p>`,
      },
      {
        t: "play", label: "Case 1", title: "The Clones",
        goal: "Diagnose the flaw, fix it, reach 95% test accuracy",
        mount(el, ctx) {
          caseFile(el, ctx, {
            id: "clones",
            claim: "<p>\"I gave my network 6 hidden neurons for the ring. You showed 3 is enough. It trains, but it never gets past a straight line. Something is off with the optimizer.\"</p>",
            setup: { data: RING, hidden: [6], lr: 0.5, lock: { act: true }, net: { init: "const", initValue: 0.4 } },
            probes: [
              { label: "Train 1000 more steps", run(pg, out) { const a = pg.stats(); pg.train(1000); const b = pg.stats(); out.innerHTML = `loss ${a.trainLoss.toFixed(3)} → ${b.trainLoss.toFixed(3)}, test accuracy ${(b.testAcc * 100).toFixed(0)}%. More time does not change the shape of the boundary.`; } },
              { label: "Try η = 0.05 and η = 2", run(pg, out) {
                const res = [0.05, 2].map((lr) => { const n = pg.net.clone(); n.reset(); const d = pg.data(); for (let i = 0; i < 800; i++) n.trainStep(d.train.X, d.train.Y, lr); return `η=${lr}: test acc ${(n.accuracy(d.test.X, d.test.Y) * 100).toFixed(0)}%`; });
                out.innerHTML = res.join("<br>") + "<br>Both fail the same way.";
              } },
              { label: "Compare hidden neurons", run(pg, out) {
                const W = pg.net.W[0]; let m = 0;
                for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) for (let k = 0; k < W[i].length; k++) m = Math.max(m, Math.abs(W[i][k] - W[j][k]));
                out.innerHTML = `largest difference between any two hidden neurons' weights: <b>${m.toExponential(2)}</b><br>Look at the network tiles on the right as well.`;
              } },
              { label: "Add more hidden neurons", run(pg, out) { pg.setHidden([12]); pg.train(800); const s = pg.stats(); out.innerHTML = `12 hidden neurons, 800 steps: test accuracy ${(s.testAcc * 100).toFixed(0)}%. Twice the neurons, same failure.`; } },
            ],
            diagnoses: [
              { t: "The learning rate is badly tuned.", why: "The η probe failed identically at 0.05 and at 2. A bad η changes speed or stability, not the shape of what can be learned." },
              { t: "Six hidden neurons are not enough for a ring.", why: "Level 6 showed 3 are enough, and the probe with 12 failed the same way." },
              { t: "Every hidden neuron started with identical weights, so they get identical gradients and stay identical forever. Six neurons act like one.", ok: true, why: "Same weights mean the same z, the same h, and in backprop the same blame and the same update. Nothing ever makes them differ. The network has 6 copies of one neuron, and one neuron is one line. Random initialization <b>breaks the symmetry</b>." },
              { t: "No network can separate this ring.", why: "You separated this exact ring in Level 10." },
            ],
            fixText: "Switch the initialization to small random values, then train.",
            fix(area, pg) {
              area.appendChild(UI.seg([["const", "constant 0.4 (current)"], ["auto", "random (Xavier)"]], "const", (v) => { pg.o.net.init = v; pg.rebuild(); }).el);
            },
            target: (s) => s.testAcc >= 0.95,
            doneText: "Symmetry broken. Ring solved.",
          });
        },
      },
      {
        t: "play", label: "Case 2", title: "The Fading Signal",
        goal: "Diagnose the flaw, fix it, reach 90% test accuracy",
        mount(el, ctx) {
          caseFile(el, ctx, {
            id: "vanish",
            claim: "<p>\"Deeper is better, right? I stacked five hidden layers of 8 sigmoid neurons. The loss sits at 0.69 and never moves. 0.69 is ln 2: it predicts 50% for everything.\"</p>",
            setup: { data: RING, hidden: [8, 8, 8, 8, 8], act: "sigmoid", lr: 0.5, lock: { arch: true, act: true } },
            probes: [
              { label: "Train 2000 more steps", run(pg, out) { pg.train(2000); const s = pg.stats(); out.innerHTML = `after ${s.step} steps: loss ${s.trainLoss.toFixed(3)}, test accuracy ${(s.testAcc * 100).toFixed(0)}%.`; } },
              { label: "Crank η to 2", run(pg, out) { const n = pg.net.clone(); n.reset(); const d = pg.data(); for (let i = 0; i < 600; i++) n.trainStep(d.train.X, d.train.Y, 2); out.innerHTML = `fresh start, η = 2, 600 steps: loss ${n.loss(d.train.X, d.train.Y).toFixed(3)}, test accuracy ${(n.accuracy(d.test.X, d.test.Y) * 100).toFixed(0)}%. Bigger steps, same plateau.`; } },
              { label: "Gradient size per layer", run(pg, out) {
                const n = pg.net.clone(); n.reset(); const d = pg.data();
                const g = n.grad(d.train.X, d.train.Y), gn = n.gradNorms(g);
                const mx = Math.max(...gn);
                out.innerHTML = "<div class='eyebrow'>mean |gradient| per weight layer, at the first step</div>" + gn.map((v, i) => {
                  const w = Math.max(2, ((Math.log10(v) + 7) / (Math.log10(mx) + 7)) * 100);
                  return `<div style="display:grid;grid-template-columns:70px 1fr 74px;gap:8px;align-items:center"><span>layer ${i + 1}</span><span style="height:10px;border-radius:4px;background:var(--cut);width:${w}%"></span><b>${v.toExponential(1)}</b></div>`;
                }).join("") + "<span class='muted'>log scale. Layer 1 is next to the input, layer 6 is next to the output.</span>";
              } },
              { label: "Inspect activation", run(pg, out) { out.innerHTML = `hidden activation: <b>sigmoid</b> in all 5 layers. Output: sigmoid. No ReLU anywhere. Sigmoid's slope: $\\sigma'(z) = \\sigma(z)(1-\\sigma(z)) \\le 0.25$.`; out.innerHTML = U.rich(out.innerHTML); } },
            ],
            diagnoses: [
              { t: "The learning rate is too small.", why: "η = 2 hit the same plateau. When the first layers' gradient is ten thousand times smaller than the last layer's, a bigger η blows up the last layer before the first one moves." },
              { t: "Vanishing gradients: each sigmoid layer multiplies the backward signal by at most 0.25, so almost nothing reaches the early layers.", ok: true, why: "Backprop multiplies by $f'(z)$ at every layer. For sigmoid that is at most 0.25, so five layers can shrink the signal by $0.25^5 \\approx 0.001$ or more. The early layers, the ones that must do the bending, get essentially no blame and never learn. The output layer gives up and predicts 50% for everyone." },
              { t: "Dead ReLUs are blocking the gradient.", why: "There are no ReLUs in this network: every layer is sigmoid." },
              { t: "It just needs more training steps.", why: "2000 more steps did not move the loss off 0.69." },
            ],
            fixText: "Change the hidden activation. tanh has slope up to 1, ReLU has slope exactly 1 when active.",
            fix(area, pg) {
              area.appendChild(UI.seg([["sigmoid", "sigmoid (current)"], ["tanh", "tanh"], ["relu", "ReLU"]], "sigmoid", (v) => pg.setAct(v)).el);
            },
            target: (s) => s.testAcc >= 0.9 && s.act !== "sigmoid",
            doneText: "Signal restored. Deep network learns.",
          });
        },
        after: "<p>This exact failure stalled deep learning for years. ReLU, careful initialization and later tricks like normalization layers and residual connections were all invented to keep the gradient alive through depth.</p>",
      },
      {
        t: "play", label: "Case 3", title: "The Climber",
        goal: "Diagnose the flaw, fix it, reach 95% test accuracy",
        mount(el, ctx) {
          caseFile(el, ctx, {
            id: "climber",
            claim: "<p>\"Easiest data in the world, two blobs. My loss goes <i>up</i> while training. Is my learning rate too big?\"</p>",
            setup: { data: BLOBS, hidden: [4], lr: 0.1, lock: { arch: true, act: true }, flaws: { signFlip: true } },
            probes: [
              { label: "Lower η to 0.005", run(pg, out) {
                const n = pg.net.clone(); n.reset(); const d = pg.data(); const ls = [n.loss(d.train.X, d.train.Y)];
                for (let i = 1; i <= 300; i++) { n.trainStep(d.train.X, d.train.Y, 0.005, { signFlip: true }); if (i % 100 === 0) ls.push(n.loss(d.train.X, d.train.Y)); }
                out.innerHTML = `fresh start, η = 0.005, loss every 100 steps: <b>${ls.map((v) => v.toFixed(3)).join(" → ")}</b><br>Tiny steps, still climbing, smoothly. No bouncing.`;
              } },
              { label: "Inspect labels", run(pg, out) { const d = pg.data(); out.innerHTML = d.train.X.slice(0, 5).map((x, i) => `point (${U.fmt(x[0])}, ${U.fmt(x[1])}): label ${d.train.Y[i]}, drawn <span class="${d.train.Y[i] ? "tb" : "ta"}">${d.train.Y[i] ? "amber" : "cyan"}</span>`).join("<br>") + "<br>Labels match the picture."; } },
              { label: "Watch one weight for one step", run(pg, out) {
                const n = pg.net, d = pg.data(); const g = n.grad(d.train.X, d.train.Y); const before = n.W[0][0][0];
                n.apply(g, 0.1, { signFlip: true }); const after = n.W[0][0][0];
                out.innerHTML = `weight W[0][0][0]: gradient ∂L/∂w = <b>${g.gW[0][0][0].toFixed(4)}</b><br>before ${before.toFixed(4)} → after ${after.toFixed(4)} (change <b>${(after - before >= 0 ? "+" : "") + (after - before).toFixed(4)}</b>, η = 0.1)`;
                pg.draw(true);
              } },
              { label: "Train vs test loss", run(pg, out) { pg.train(200); const s = pg.stats(); out.innerHTML = `after 200 more steps: train loss <b>${s.trainLoss.toFixed(3)}</b>, test loss <b>${s.testLoss.toFixed(3)}</b>. Both are rising.`; } },
            ],
            diagnoses: [
              { t: "η is too large, so it overshoots.", why: "Overshooting bounces and gets fixed by smaller steps. At η = 0.005 the loss still climbed, smoothly, every single step." },
              { t: "The update adds the gradient instead of subtracting it: gradient ascent.", ok: true, why: "The weight probe shows it: a positive gradient means the loss rises when w rises, so w should go down. It went up by exactly η times the gradient. The trainer is walking uphill on purpose." },
              { t: "The labels are flipped.", why: "The labels match the colors. And with flipped labels gradient descent would still lower the loss, toward the wrong answer." },
              { t: "The model is overfitting.", why: "Overfitting raises test loss while training loss falls. Here the training loss itself rises." },
            ],
            fixText: "The update rule, as written in this trainer. Fix the sign.",
            fix(area, pg) {
              const s = UI.seg([["up", "$w \\leftarrow w + \\eta\\,\\nabla L$ (current)"], ["down", "$w \\leftarrow w - \\eta\\,\\nabla L$"]], "up", (v) => { pg.o.flaws.signFlip = v === "up"; pg.rebuild(); });
              Array.from(s.el.children).forEach((b) => (b.innerHTML = U.rich(b.innerHTML)));
              area.appendChild(s.el);
            },
            target: (s) => s.testAcc >= 0.95 && s.step > 20,
            doneText: "Walking downhill again.",
          });
        },
      },
    ],
  });

  /* ============ Level 12: overfitting ============ */
  const OF_TEST = D.curvy(400, 32);
  NQ.level({
    id: "overfit", act: 4, title: "Memorize vs Learn",
    blurb: "100% on practice, worse on the real exam. Learn to see it and stop it.",
    outro: "Training loss measures memory. Test loss measures learning. When they split, the network is memorizing noise. Your tools: <b>stop early</b>, <b>get more data</b>, or <b>penalize big weights</b> (L2), and not too much.",
    beats: [
      {
        t: "story", title: "The student who memorized the answer key",
        body: `<p>A student who memorizes last year's exam word for word scores 100% on it, then fails this year's. They learned the <i>noise</i> of one exam, not the subject.</p>
        <p>Networks do the same. Real data has noise: some labels are just wrong. A network with lots of knobs can bend its boundary around every noisy point. Training loss goes to zero, and the network gets worse at new data.</p>
        <p>In this level the true boundary is a gentle curve, and <b>15% of labels are randomly flipped</b>. No model can do better than about 85% on new data.</p>`,
      },
      {
        t: "predict", id: "ofpredict",
        q: "A network scores 100% on its training data and 70% on new test data. What is the most likely story?",
        opts: [
          { t: "It memorized details and noise of the training set that do not carry over.", ok: true, why: "The gap between train and test is the signature of overfitting." },
          { t: "The test data must be broken.", mis: "blame-test", why: "Possible in principle, but a big train/test gap is far more often the model's fault." },
          { t: "It needs more training steps.", mis: "more-steps-fix", why: "More steps usually make memorization worse, not better." },
          { t: "The learning rate was too small.", why: "A small η slows training down. It does not create a train/test gap." },
        ],
      },
      {
        t: "play", title: "Find the moment to stop",
        body: "<p>A big network (2 → 24 → 24 → 1) trains on just 60 noisy points for 4000 steps. Watch both losses. Then <b>click on the chart</b> at the step where you would have stopped training. The boundary shows the network at that moment.</p>",
        goal: "Pick a stopping point near the best test loss",
        mount(el, ctx) {
          const train = D.curvy(60, 31);
          const net = new NQ.NN.MLP([2, 24, 24, 1], { act: "tanh", seed: 1 });
          const snaps = [], trL = [], teL = [];
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          let shown = null, chosen = -1;
          const plot = new NQ.Plot(left, {
            draw(p) {
              p.background();
              const m = shown || net;
              p.heat((x, y) => m.p1([x, y]), 44, 0.45);
              p.contour((x, y) => m.p1([x, y]), 50, U.col("cut"), 1.6);
              p.fn((x) => 0.35 * Math.sin(2.2 * x), U.rgba("text", 0.5), 1.5, 120, [5, 5]);
              train.X.forEach((x, i) => p.sample(x[0], x[1], train.Y[i], false, 4.5));
            },
          });
          left.appendChild(h("p.muted", { style: { fontSize: "12.5px" } }, "Dashed white: the true boundary. Points: the 60 noisy training examples."));
          const chart = new NQ.Chart(right, {
            title: "loss (click to choose a stop)", series: [{ name: "train", color: "cut" }, { name: "test", color: "violet" }], height: 170, xlabel: "step ×10",
            onClick: (i) => {
              if (k < 4000) return U.toast("Let it finish training first.");
              chosen = i; chart.o.marker = i;
              const si = Math.min(snaps.length - 1, Math.round(i / 10));
              shown = snaps[si];
              const minT = Math.min(...teL), at = teL[i];
              read.innerHTML = `stop at step <b>${i * 10}</b>: train loss ${trL[i].toFixed(3)}, test loss <b class="tv">${at.toFixed(3)}</b> (best possible ${minT.toFixed(3)} at step ${teL.indexOf(minT) * 10})`;
              chart.draw(); plot.redraw();
              if (at <= minT + 0.015) { chart.o.marker2 = teL.indexOf(minT); chart.draw(); ctx.done("Stopped at the right time"); }
              else read.innerHTML += "<br><span class='tr'>Test loss is still well above its minimum here. Look for where the violet curve bottoms out.</span>";
            },
          });
          const read = h("div.readout", "training...");
          right.appendChild(read);
          let k = 0;
          const run = () => {
            if (!el.isConnected) return;
            for (let j = 0; j < 40 && k < 4000; j++, k++) {
              if (k % 10 === 0) { trL.push(net.loss(train.X, train.Y)); teL.push(net.loss(OF_TEST.X, OF_TEST.Y)); chart.push(trL[trL.length - 1], teL[teL.length - 1]); }
              if (k % 100 === 0) snaps.push(net.clone());
              net.trainStep(train.X, train.Y, 0.1);
            }
            chart.draw(); plot.redraw();
            if (k < 4000) { read.textContent = "training... step " + k; requestAnimationFrame(run); }
            else { snaps.push(net.clone()); read.innerHTML = `done. Final: train loss <b>${trL[trL.length - 1].toFixed(3)}</b>, test loss <b class="tv">${teL[teL.length - 1].toFixed(3)}</b>. Now click the chart.`; }
          };
          run();
        },
        after: "<p>Accuracy barely changes while this happens (about 84% throughout). What grows is <b>overconfidence</b>: the network becomes certain about the noise it memorized, and log loss punishes confident mistakes hard (Level 4). Stopping at the bottom of the test curve is called <b>early stopping</b>. In practice you watch a held-out <i>validation</i> set, and keep the test set for the very end.</p>",
      },
      {
        t: "play", title: "Fix it without stopping early",
        body: "<p>Same big network, trained for a full 3000 steps. Choose a remedy and train. The baseline (60 points, no penalty, width 24) ends with test loss around 0.61.</p>",
        goal: "Finish 3000 steps with test loss ≤ 0.47",
        mount(el, ctx) {
          let N = 60, l2 = 0, W = 24, busy = false, net = null, train = D.curvy(60, 31);
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const plot = new NQ.Plot(left, {
            draw(p) {
              p.background();
              if (net) { p.heat((x, y) => net.p1([x, y]), 44, 0.45); p.contour((x, y) => net.p1([x, y]), 50, U.col("cut"), 1.6); }
              p.fn((x) => 0.35 * Math.sin(2.2 * x), U.rgba("text", 0.5), 1.5, 120, [5, 5]);
              train.X.forEach((x, i) => p.sample(x[0], x[1], train.Y[i], false, N > 200 ? 2.6 : 4));
            },
          });
          const read = h("div.readout");
          const prog = UI.meter({ label: "training", fmt: (v) => Math.round(v * 3000) + " steps" });
          right.append(
            h("div.eyebrow", "training points"), UI.seg([[60, "60"], [150, "150"], [400, "400"]], N, (v) => { N = +v; train = D.curvy(N, 31); plot.redraw(); }).el,
            h("div.eyebrow", "L2 penalty λ"), UI.seg([[0, "0"], [0.001, "0.001"], [0.003, "0.003"], [0.01, "0.01"]], l2, (v) => (l2 = +v)).el,
            h("div.eyebrow", "hidden width"), UI.seg([[4, "4"], [24, "24"]], W, (v) => (W = +v)).el,
            UI.btn("Train 3000 steps", () => {
              if (busy) return;
              busy = true;
              net = new NQ.NN.MLP([2, W, W, 1], { act: "tanh", seed: 1 });
              let k = 0;
              const run = () => {
                if (!el.isConnected) return;
                const t0 = performance.now();
                while (k < 3000 && performance.now() - t0 < 14) { net.trainStep(train.X, train.Y, 0.1, { l2 }); k++; }
                prog.set(k / 3000);
                if (k % 300 < 40) plot.redraw();
                if (k < 3000) requestAnimationFrame(run);
                else {
                  busy = false; plot.redraw();
                  const tl = net.loss(OF_TEST.X, OF_TEST.Y), ta = net.accuracy(OF_TEST.X, OF_TEST.Y), tra = net.accuracy(train.X, train.Y);
                  NQ.logEvent("overfit", { N, l2, W, tl });
                  read.innerHTML = `N = ${N}, λ = ${l2}, width ${W}<br>train accuracy ${(tra * 100).toFixed(0)}% &nbsp; test accuracy ${(ta * 100).toFixed(1)}%<br>test loss <b class="${tl <= 0.47 ? "tc" : "tr"}">${tl.toFixed(3)}</b>` + (l2 >= 0.01 ? "<br><span class='muted'>λ = 0.01 is strong: the boundary is being flattened. Too much penalty underfits.</span>" : "");
                  if (tl <= 0.47) ctx.done("Generalizes: test loss " + tl.toFixed(3));
                }
              };
              run();
            }, "primary"),
            prog.el, read
          );
        },
        after: "<p>What we measured: shrinking the network alone (width 4) is not enough here, 150+ points or λ = 0.003 work, and λ = 0.01 starts to hurt. More data is the most reliable cure. Penalties are what you reach for when data is expensive.</p>",
      },
      {
        t: "math", title: "The L2 penalty",
        formulas: [
          { tex: "L_{\\text{total}} = L_{\\text{data}} + \\lambda\\sum w^2", terms: [
            { tex: "\\lambda\\sum w^2", say: "a price on big weights. Wiggly boundaries need big weights, so they get expensive" },
            { tex: "\\lambda", say: "the strength. Too small: still memorizes. Too big: cannot even fit the real curve" },
          ] },
          { tex: "w \\leftarrow w - \\eta\\Big(\\frac{\\partial L_{\\text{data}}}{\\partial w} + 2\\lambda w\\Big)", terms: [
            { tex: "-2\\eta\\lambda w", say: "every step shrinks each weight a little toward zero. Also called <b>weight decay</b>" },
          ] },
        ],
      },
    ],
  });
})(window.NQ);
