/* Act I: The Single Neuron. */
(function (NQ) {
  const U = NQ.U, h = U.h, UI = NQ.UI, D = NQ.Data;

  /* shared: the hours-vs-score data and its best line */
  const LINE = D.line();
  const fitLS = (pts) => {
    const n = pts.length;
    const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
    let sxy = 0, sxx = 0;
    for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; }
    const w = sxy / sxx;
    return { w, b: my - w * mx };
  };
  const mse = (pts, w, b) => pts.reduce((s, [x, y]) => s + (y - (w * x + b)) ** 2, 0) / pts.length;
  const BEST = fitLS(LINE);
  const LOPT = mse(LINE, BEST.w, BEST.b);

  /* ============ Level 1 ============ */
  NQ.level({
    id: "guess", act: 1, title: "The Guessing Machine",
    blurb: "A model is a function with knobs. Loss is how wrong it is.",
    outro: "You built the smallest possible model, $\\hat y = wx + b$, and a way to score it, the mean squared error. Every network in this game is the same idea with more knobs.",
    beats: [
      {
        t: "story", title: "A neural network is a function with knobs",
        body: `<p>Strip away the hype and every neural network is the same thing: a <b>function</b> that takes numbers in and pushes numbers out, with <b class="tc">knobs</b> you can turn.</p>
        <p>Here are 12 students. For each one we know <b class="ta">hours studied</b> (x) and <b class="tb">exam score</b> (y, in tens of points). We want a machine that sees a new student's hours and guesses the score.</p>
        <p>The simplest machine imaginable draws a straight line:</p>
        $$\\hat y = \\C{c}{w}\\,x + \\C{c}{b}$$
        <p>$\\hat y$ (read "y-hat") is the <i>guess</i>. <b class="tc">w</b> sets how steep the line is: how much one extra hour is worth. <b class="tc">b</b> sets where the line starts when x = 0. Learning means finding good values for these knobs.</p>`,
        mount: (el) => {
          new NQ.Plot(el, {
            xmin: 0, xmax: 5.5, ymin: 0, ymax: 7, aspect: 1.15, grid: 1, axes: false,
            draw(p) { p.background(); p.gridLines(1); p.ticks(1, 1); LINE.forEach(([x, y]) => p.dot(x, y, 5, U.col("a"), U.col("bg"))); p.text("hours →", 5.4, 0.35, U.col("muted"), { align: "right" }); },
          });
        },
      },
      {
        t: "predict", id: "w0",
        q: "Before you touch anything: set w = 0. What does the machine guess for every student?",
        opts: [
          { t: "The same number, b, for everyone. A flat line.", ok: true, why: "With w = 0 the x term vanishes: $\\hat y = 0\\cdot x + b = b$. Hours stop mattering." },
          { t: "Zero for everyone.", mis: "bias-ignored", why: "That would need b = 0 as well. b is still there." },
          { t: "A line through the origin.", mis: "bias-ignored", why: "A line through the origin is what you get with b = 0, not w = 0." },
          { t: "The machine cannot guess anything.", why: "It still outputs a number for any input." },
        ],
      },
      {
        t: "play", title: "Fit it by hand",
        body: `<p>Turn the knobs (or drag the two <b class="tc">gold handles</b>). Each <b class="tb">amber square</b> is one student's error, squared: its side is the gap between the true score and your guess. The <b>loss</b> is the average square area.</p>`,
        goal: "Get the loss under the white goal mark",
        mount(el, ctx) {
          let w = 0.15, b = 3.8;
          const target = LOPT * 1.12 + 0.02;
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const yhat = (x) => w * x + b;
          const plot = new NQ.Plot(left, {
            xmin: 0, xmax: 5.5, ymin: 0, ymax: 7, aspect: 1.15, grid: 1, axes: false,
            draw(p, c) {
              p.background(); p.gridLines(1); p.ticks(1, 1);
              let worst = -1, wv = -1;
              LINE.forEach(([x, y], i) => { const e = Math.abs(y - yhat(x)); if (e > wv) { wv = e; worst = i; } });
              LINE.forEach(([x, y], i) => {
                const Y1 = p.Y(y), Y2 = p.Y(yhat(x)), s = Math.abs(Y1 - Y2), X = p.X(x);
                const dir = X + s > p.W - 4 ? -1 : 1;
                c.fillStyle = U.rgba("b", i === worst ? 0.32 : 0.16);
                c.strokeStyle = U.rgba("b", 0.85); c.lineWidth = i === worst ? 2 : 1;
                c.fillRect(dir > 0 ? X : X - s, Math.min(Y1, Y2), s, s);
                c.strokeRect(dir > 0 ? X : X - s, Math.min(Y1, Y2), s, s);
              });
              p.line(0, yhat(0), 5.5, yhat(5.5), U.col("cut"), 2.5);
              LINE.forEach(([x, y]) => p.dot(x, y, 5, U.col("a"), U.col("bg")));
              p.handle(1, yhat(1)); p.handle(4.5, yhat(4.5));
            },
          });
          let drag = null;
          plot.on("down", (q) => {
            const d1 = Math.hypot(plot.X(q.x) - plot.X(1), plot.Y(q.y) - plot.Y(yhat(1)));
            const d2 = Math.hypot(plot.X(q.x) - plot.X(4.5), plot.Y(q.y) - plot.Y(yhat(4.5)));
            drag = Math.min(d1, d2) < 40 ? (d1 < d2 ? 1 : 2) : null;
          });
          plot.on("move", (q) => {
            if (!drag) return;
            const y1 = drag === 1 ? q.y : yhat(1), y2 = drag === 2 ? q.y : yhat(4.5);
            w = U.clamp((y2 - y1) / 3.5, -1, 3); b = U.clamp(y1 - w, -2, 6);
            sw.set(w); sb.set(b); update();
          });
          const sw = UI.slider({ label: "w", min: -1, max: 3, step: 0.01, value: w, color: "cut", onInput: (v) => { w = v; update(); } });
          const sb = UI.slider({ label: "b", min: -2, max: 6, step: 0.01, value: b, color: "cut", onInput: (v) => { b = v; update(); } });
          const meter = UI.meter({ label: "loss (mean squared error)", max: 6, goal: target, fmt: (v) => v.toFixed(3) });
          const read = h("div.readout");
          right.append(sw.el, sb.el, meter.el, read, h("p.muted", { style: { fontSize: "13.5px" }, html: "Notice: the loss only cares about the squares, so the biggest miss (darkest square) usually dominates where the line wants to go." }));
          function update() {
            const L = mse(LINE, w, b);
            meter.set(L, L > target);
            read.innerHTML = U.rich(`$\\hat y = ${U.fmt(w)}\\,x ${U.sgn(b)}$<br>loss = <b>${L.toFixed(3)}</b> &nbsp; goal &lt; ${target.toFixed(3)}`);
            plot.redraw();
            if (L <= target) ctx.done("Fit found. Loss " + L.toFixed(3));
          }
          update();
        },
        after: "The very best line here has loss " + LOPT.toFixed(3) + ". It is not zero: real data is noisy, and no straight line passes through every point. Loss measures how wrong we are, not whether we are perfect.",
      },
      {
        t: "predict", id: "square",
        q: "One student's error grows from 2 points to 4 points. How much bigger does their square (their share of the loss) get?",
        opts: [
          { t: "4 times bigger", ok: true, why: "Area is side squared: $2^2 = 4$ but $4^2 = 16$. Double the miss, four times the penalty." },
          { t: "2 times bigger", mis: "loss-linear", why: "That would be true for absolute error. Squared error grows with the square." },
          { t: "The same, an error is an error", why: "The square visibly grows; the loss is built from those squares." },
          { t: "8 times bigger", why: "8 would be a cube. A square's area is side times side." },
        ],
        reveal: "This is why squared error <b>hates big misses</b>: one student off by 4 costs as much as four students off by 2. It also never goes negative, so errors above and below the line cannot cancel out.",
      },
      {
        t: "math", title: "Write down what you just did",
        formulas: [
          { tex: "\\hat y_i = w\\,x_i + b", terms: [
            { tex: "\\hat y_i", say: "the machine's guess for student i" },
            { tex: "w,\\ b", say: "the knobs. Later we call them <b>parameters</b> or <b>weights</b>" },
          ] },
          { tex: "L(w,b) = \\frac{1}{n}\\sum_{i=1}^{n} \\big(y_i - \\hat y_i\\big)^2", terms: [
            { tex: "y_i - \\hat y_i", say: "the gap: one side of a square" },
            { tex: "(\\cdot)^2", say: "the square's area: always positive, punishes big gaps more" },
            { tex: "\\frac{1}{n}\\sum", say: "the average over all n students" },
          ] },
        ],
        after: "<p>Key idea: <b>learning = turning knobs to make L small</b>. You did it with your eyes. A machine has no eyes. Next level: how does it do it blind?</p>",
      },
      {
        t: "num", title: "Score one guess yourself",
        gen(r) {
          const w = r.pick([0.5, 1, 1.5, 2]), b = r.int(0, 3), x = r.int(1, 4);
          const yh = w * x + b, y = yh + r.pick([-3, -2, -1.5, -1, 1, 1.5, 2, 3]);
          const e = (y - yh) ** 2;
          return {
            q: `The machine has <b class="tc">w = ${w}</b>, <b class="tc">b = ${b}</b>. A student studied <b class="ta">x = ${x}</b> hours and scored <b class="tb">y = ${y}</b>. What is this student's squared error $(y - \\hat y)^2$?`,
            ans: e, tol: 0.01,
            hint: "First compute the guess $\\hat y = wx + b$, then the gap, then square it.",
            work: `$\\hat y = ${w}\\cdot${x} + ${b} = ${yh}$, gap $= ${y} - ${yh} = ${U.fmt(y - yh, 1)}$, squared $= ${U.fmt(e, 2)}$.`,
          };
        },
      },
    ],
  });

  /* ============ Level 2 ============ */
  const Lw = (w) => mse(LINE, w, BEST.b);
  const dLw = (w) => -2 * LINE.reduce((s, [x, y]) => s + x * (y - (w * x + BEST.b)), 0) / LINE.length;
  const CURV = 2 * LINE.reduce((s, [x]) => s + x * x, 0) / LINE.length; /* L''(w) */

  NQ.level({
    id: "descent", act: 1, title: "Downhill in the Fog",
    blurb: "The machine only feels the slope under its feet. That is enough.",
    outro: "You learned <b>gradient descent</b>: measure the slope, step the opposite way, scale the step by a learning rate. Every network ever trained learns this way.",
    beats: [
      {
        t: "story", title: "A landscape you cannot see",
        body: `<p>Freeze b at its best value and look only at w. For every possible w there is a loss. Plot them and you get a landscape: a valley, with the best w at the bottom.</p>
        <p>The machine cannot see the landscape. Computing the whole curve would mean trying every w. It is standing in <b>fog</b>. All it can do is feel the ground right under its feet: <i>if I nudge w a little, does the loss go up or down, and how fast?</i></p>
        <p>That ratio, change in loss over change in w, is the <b class="tc">slope</b>. It is also called the <b>derivative</b>, written $\\frac{dL}{dw}$.</p>`,
      },
      {
        t: "play", title: "Feel your way down",
        body: "<p>You are the ball. Nudge w left or right by 0.1 and watch the loss. The fog only shows the ground near you. Find the bottom of the valley.</p>",
        goal: "Reach the bottom of the valley",
        mount(el, ctx) {
          let w = -0.4, last = null;
          const trail = [[w, Lw(w)]];
          const ymax = Math.max(Lw(-0.6), Lw(2.4)) * 1.05;
          let lifted = false;
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const plot = new NQ.Plot(left, {
            xmin: -0.6, xmax: 2.4, ymin: 0, ymax, aspect: 1.35, grid: 0, axes: false,
            draw(p, c) {
              p.background();
              if (lifted) p.fn(Lw, U.rgba("muted", 0.7), 2);
              const pts = [];
              for (let x = w - 0.28; x <= w + 0.28; x += 0.01) pts.push([x, Lw(x)]);
              p.path(pts, U.col("cut"), 3);
              /* fog */
              if (!lifted) {
                const g = c.createLinearGradient(p.X(w - 0.6), 0, p.X(w + 0.6), 0);
                const f = U.rgba("panel2", 1), t = U.rgba("panel2", 0);
                g.addColorStop(0, f); g.addColorStop(0.32, t); g.addColorStop(0.68, t); g.addColorStop(1, f);
                c.fillStyle = g; c.fillRect(p.X(w - 0.6), 0, p.X(w + 0.6) - p.X(w - 0.6), p.H);
                c.fillStyle = U.col("panel2");
                c.fillRect(0, 0, p.X(w - 0.6), p.H); c.fillRect(p.X(w + 0.6), 0, p.W, p.H);
              }
              trail.forEach(([x, y]) => p.dot(x, y, 2.5, U.rgba("a", 0.7)));
              const s = dLw(w);
              p.line(w - 0.18, Lw(w) - 0.18 * s, w + 0.18, Lw(w) + 0.18 * s, U.col("b"), 2, [4, 3]);
              p.dot(w, Lw(w), 8, U.col("cut"), U.col("bg"), 2);
              p.text("w = " + U.fmt(w), w, Lw(w), U.col("text"), { dy: -18, align: "center" });
            },
          });
          const read = h("div.readout");
          const move = (d) => {
            const L0 = Lw(w);
            w = +(w + d).toFixed(2);
            last = { d, dL: Lw(w) - L0 };
            trail.push([w, Lw(w)]);
            update();
          };
          right.append(
            h("div.row", UI.btn("← nudge w by −0.1", () => move(-0.1)), UI.btn("nudge w by +0.1 →", () => move(0.1))),
            read
          );
          function update() {
            let s = `w = <b>${U.fmt(w)}</b> &nbsp; loss = <b>${Lw(w).toFixed(3)}</b>`;
            if (last) s += `<br>last nudge: Δw = ${U.fmt(last.d, 1)}, ΔL = ${U.fmt(last.dL, 3)}<br>slope ≈ ΔL/Δw = <b class="tb">${U.fmt(last.dL / last.d, 2)}</b> ${last.dL < 0 ? "(going down, keep going)" : "(going up, turn around)"}`;
            read.innerHTML = s;
            if (Math.abs(w - BEST.w) < 0.06) { lifted = true; ctx.done("Bottom reached. The fog lifts."); }
            plot.redraw();
          }
          update();
        },
        after: "<p>Watch the slope readout as you approach the bottom: it shrinks toward zero. At the very bottom the ground is flat. <b>A slope of zero is how the machine knows it has arrived.</b></p>",
      },
      {
        t: "predict", id: "gradsign",
        q: "The slope under your feet is +2.4: the loss rises as w increases. Which way should you step?",
        opts: [
          { t: "Decrease w. Step against the slope.", ok: true, why: "A positive slope means uphill is to the right, so downhill is to the left." },
          { t: "Increase w. Follow the slope.", mis: "gradient-sign", why: "Following a positive slope walks you uphill: the loss gets worse." },
          { t: "It does not matter which way.", why: "One direction lowers the loss, the other raises it." },
          { t: "Stay still: a slope of 2.4 means you are at the bottom.", mis: "gradient-sign", why: "The bottom is where the slope is zero." },
        ],
      },
      {
        t: "math", title: "The update rule",
        formulas: [
          { tex: "w_{\\text{new}} = w - \\eta\\,\\frac{dL}{dw}", terms: [
            { tex: "\\frac{dL}{dw}", say: "the slope you felt. Positive means uphill is to the right" },
            { tex: "-", say: "the minus sign: always step <b>against</b> the slope" },
            { tex: "\\eta", say: "eta, the <b>learning rate</b>: how big a step to take per unit of slope" },
          ] },
        ],
        after: "<p>Steep ground gives a big step, flat ground a small one, and at the bottom the step is zero. The rule slows down by itself as it arrives. For our line, calculus gives the slope directly: $\\frac{dL}{dw} = -\\frac{2}{n}\\sum x_i\\,(y_i - \\hat y_i)$. No nudging needed, but it means exactly the same thing.</p>",
      },
      {
        t: "predict", id: "biglr",
        q: "What happens if the learning rate η is far too large?",
        opts: [
          { t: "Each step overshoots the bottom, lands higher on the other side, and the loss explodes.", ok: true, why: "A huge step jumps across the valley. If it lands higher than it started, the next slope is steeper, so the next jump is even bigger." },
          { t: "It just reaches the bottom faster.", mis: "bigger-faster", why: "Bigger is faster only up to a point. Past it, the steps overshoot." },
          { t: "It stops early, before the bottom.", why: "Stopping early is what happens with too few steps, not too large ones." },
          { t: "Nothing changes, the slope controls everything.", why: "The step is slope times η. Change η and every step changes." },
        ],
      },
      {
        t: "play", title: "Tune the learning rate",
        body: "<p>Now the machine walks by itself using the update rule, 20 steps per run. You only choose η. Two missions: find an η that reaches the bottom in <b>10 steps or fewer</b>, and find one that <b class='tr'>blows up</b>.</p>",
        goal: "Converge in ≤ 10 steps, and trigger one explosion",
        mount(el, ctx) {
          let eta = 0.01, path = [], running = false;
          let gotFast = false, gotBoom = false;
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const ymax = Lw(-0.6) * 1.15;
          const plot = new NQ.Plot(left, {
            xmin: -0.6, xmax: 2.4, ymin: 0, ymax, aspect: 1.35, grid: 0, axes: false,
            draw(p) {
              p.background();
              p.fn(Lw, U.rgba("muted", 0.8), 2);
              for (let i = 1; i < path.length; i++) p.line(path[i - 1], Math.min(Lw(path[i - 1]), ymax), path[i], Math.min(Lw(path[i]), ymax), U.rgba("b", 0.8), 1.5);
              path.forEach((x, i) => p.dot(U.clamp(x, -0.6, 2.4), Math.min(Lw(x), ymax), i === path.length - 1 ? 7 : 3.5, i === path.length - 1 ? U.col("cut") : U.col("b")));
            },
          });
          const chart = new NQ.Chart(left, { title: "loss per step", ymax: ymax, height: 110 });
          const s = UI.slider({ label: "η", min: 0.005, max: 0.15, step: 0.005, value: eta, digits: 3, color: "cut", onInput: (v) => (eta = v) });
          const chips = h("div.stack");
          const c1 = UI.goal("Converged in ≤ 10 steps"), c2 = UI.goal("Saw an explosion");
          chips.append(c1.el, c2.el);
          const read = h("div.readout");
          const run = UI.btn("Run 20 steps ▶", () => {
            if (running) return;
            running = true;
            let w = -0.5, k = 0, arrived = -1;
            path = [w]; chart.clear();
            chart.push(Lw(w));
            const tick = () => {
              if (!el.isConnected) return;
              w = w - eta * dLw(w);
              k++;
              path.push(w); chart.push(Lw(w)); chart.draw();
              if (arrived < 0 && Math.abs(w - BEST.w) < 0.02) arrived = k;
              plot.redraw();
              const boom = Math.abs(w - BEST.w) > 3 * Math.abs(-0.5 - BEST.w);
              if (k < 20 && !boom) setTimeout(tick, 110);
              else {
                running = false;
                if (boom) { gotBoom = true; c2.set(true); read.innerHTML = `η = ${eta}: <b class="tr">exploded</b> after ${k} steps. Each jump landed higher than the last.`; }
                else if (arrived > 0 && arrived <= 10) { gotFast = true; c1.set(true); read.innerHTML = `η = ${eta}: reached the bottom in <b class="tc">${arrived}</b> steps.`; }
                else if (arrived > 0) read.innerHTML = `η = ${eta}: arrived in ${arrived} steps. Correct, but slow. Can you do it in 10?`;
                else read.innerHTML = `η = ${eta}: not at the bottom after 20 steps. ${eta < 0.05 ? "Too timid." : "Bouncing around."}`;
                if (gotFast && gotBoom) ctx.done("Both found");
              }
            };
            tick();
          }, "primary");
          right.append(s.el, run, read, chips);
          plot.redraw();
        },
        after: `<p>There is a speed limit. This valley curves with strength $L'' \\approx ${CURV.toFixed(1)}$, and any η above $2 / L'' \\approx ${(2 / CURV).toFixed(3)}$ makes every step overshoot more than it corrects. Sharp valleys force small steps. Remember this when a real network's loss suddenly shoots to infinity.</p>`,
      },
      {
        t: "num", title: "Take one step by hand",
        gen(r) {
          const a = r.int(1, 5), w = r.pick([-2, -1, 0, a + 2, a + 3]), eta = r.pick([0.1, 0.2, 0.25]);
          const g = 2 * (w - a), wn = w - eta * g;
          return {
            q: `The loss is $L(w) = (w - ${a})^2$, so its slope is $\\frac{dL}{dw} = 2(w - ${a})$. You stand at <b>w = ${w}</b> with learning rate <b>η = ${eta}</b>. What is $w_{\\text{new}}$?`,
            ans: wn, tol: 0.01,
            hint: "Compute the slope at your w first. Then subtract η times that slope.",
            work: `slope $= 2(${w} - ${a}) = ${g}$, so $w_{\\text{new}} = ${w} - ${eta}\\cdot(${g}) = ${U.fmt(wn, 2)}$. It moved toward ${a}, the bottom.`,
          };
        },
      },
    ],
  });

  /* ============ Level 3 ============ */
  const SEP = D.blobs(60, 3, 0.17);
  NQ.level({
    id: "decide", act: 1, title: "The Decider",
    blurb: "A neuron draws a line and picks a side. The weights point across it.",
    outro: "A neuron computes $z = w_1x_1 + w_2x_2 + b$ and decides by the sign of z. Its boundary is the line z = 0, and the weight vector points straight across it.",
    beats: [
      {
        t: "story", title: "From guessing numbers to making decisions",
        body: `<p>Now the points have <b>two inputs</b> (x₁, x₂: think petal length and width) and belong to one of two teams: <b class="ta">cyan</b> or <b class="tb">amber</b>. We want a machine that looks at a new point and picks its team.</p>
        <p>The neuron computes a single score:</p>
        $$z = w_1 x_1 + w_2 x_2 + b$$
        <p>If <b>z &gt; 0</b> it says amber, otherwise cyan. The points where z is exactly 0 form a straight line: the <b class="tc">decision boundary</b>. Everything on one side gets one answer.</p>
        <p>The pair $(w_1, w_2)$ is a vector: an arrow. You are about to discover what that arrow has to do with the line.</p>`,
      },
      {
        t: "play", title: "Separate the teams",
        body: "<p>Drag the <b class='tc'>arrow tip</b> to set $(w_1, w_2)$, and slide <b>b</b>. The amber-tinted side is where z &gt; 0. Ringed points are misclassified.</p>",
        goal: "Classify every point correctly (100%)",
        mount(el, ctx) {
          let tip = [-0.35, 0.15], b = 0.6;
          const W = () => [tip[0] * 3, tip[1] * 3];
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const acc = () => SEP.X.filter((x, i) => ((W()[0] * x[0] + W()[1] * x[1] + b > 0) ? 1 : 0) === SEP.Y[i]).length / SEP.X.length;
          const plot = new NQ.Plot(left, {
            draw(p) {
              const [w1, w2] = W();
              p.background();
              p.halfPlane(w1, w2, b, U.rgba("b", 0.13));
              p.halfPlane(-w1, -w2, -b, U.rgba("a", 0.1));
              p.gridLines(0.5);
              p.implicitLine(w1, w2, b, U.col("cut"), 2.5);
              SEP.X.forEach((x, i) => p.sample(x[0], x[1], SEP.Y[i], ((w1 * x[0] + w2 * x[1] + b > 0) ? 1 : 0) !== SEP.Y[i]));
              p.arrow(0, 0, tip[0], tip[1], U.col("cut"), 3);
              p.handle(tip[0], tip[1]);
              p.text("w", tip[0], tip[1], U.col("cut"), { dx: 12, dy: -10, font: "600 13px JetBrains Mono, monospace" });
            },
          });
          let drag = false;
          plot.on("down", (q) => (drag = Math.hypot(plot.X(q.x) - plot.X(tip[0]), plot.Y(q.y) - plot.Y(tip[1])) < 40));
          plot.on("move", (q) => { if (drag) { tip = [U.clamp(q.x, -0.95, 0.95), U.clamp(q.y, -0.95, 0.95)]; if (Math.hypot(...tip) < 0.05) tip = [0.05, 0]; update(); } });
          const sb = UI.slider({ label: "b", min: -2, max: 2, step: 0.01, value: b, color: "cut", onInput: (v) => { b = v; update(); } });
          const meter = UI.meter({ label: "accuracy", goal: 1 });
          const read = h("div.readout");
          right.append(sb.el, meter.el, read, UI.legend([["a", "cyan team (z ≤ 0)"], ["b", "amber team (z > 0)"]]));
          function update() {
            const a = acc(), [w1, w2] = W();
            meter.set(a, a < 1);
            read.innerHTML = U.rich(`$z = ${U.fmt(w1)}\\,x_1 ${U.sgn(w2)}\\,x_2 ${U.sgn(b)}$`);
            plot.redraw();
            if (a === 1) ctx.done("All correct");
          }
          update();
        },
      },
      {
        t: "predict", id: "perp",
        q: "Look at your solution. How does the arrow w relate to the boundary line?",
        opts: [
          { t: "Perpendicular: it points straight across the line, toward the amber side.", ok: true, why: "Walk along the line and z stays 0. A step that does not change z must be at right angles to w. So w points straight across, toward growing z." },
          { t: "Parallel: the arrow lies along the line.", mis: "w-along-line", why: "Moving along the line keeps z = 0, but moving along w changes z the fastest. They cannot be the same direction." },
          { t: "No fixed relation; it depends on b.", why: "b only slides the line. The angle between w and the line never changes." },
          { t: "The arrow points to the nearest point.", why: "It points in the direction where z increases fastest, which is across the line." },
        ],
        reveal: "This is the dot product at work: $z = \\mathbf w \\cdot \\mathbf x + b$ measures how far x reaches <i>in the direction of w</i>. The line collects every point with the same reach.",
      },
      {
        t: "predict", id: "scale",
        q: "Multiply w₁, w₂ and b all by 10. What happens to the boundary line?",
        opts: [
          { t: "It stays exactly where it is.", ok: true, why: "$10z = 0$ exactly when $z = 0$. Same line." },
          { t: "It moves 10 times farther from the center.", why: "Scaling everything together cannot move the place where z is zero." },
          { t: "It rotates.", why: "The ratio between w₁ and w₂ is unchanged, so the direction is unchanged." },
          { t: "It becomes 10 times sharper and shifts.", why: "Sharper, yes in a sense. Shifted, no." },
        ],
        reveal: "So what <i>does</i> scale change? How fast z grows as you leave the line. Big weights mean the neuron gets very confident very quickly. Right now the neuron can only say yes or no, so it cannot express confidence. That is the next level's problem.",
      },
      {
        t: "math", title: "The neuron, written compactly",
        formulas: [
          { tex: "z = \\mathbf w \\cdot \\mathbf x + b = w_1x_1 + w_2x_2 + b", terms: [
            { tex: "\\mathbf w \\cdot \\mathbf x", say: "dot product: multiply matching entries and add. How far x reaches along w" },
            { tex: "b", say: "the bias: slides the line without turning it" },
            { tex: "z = 0", say: "the decision boundary, always perpendicular to w" },
          ] },
        ],
      },
      {
        t: "num", title: "Run the neuron",
        gen(r) {
          const w1 = r.pick([-2, -1, 1, 2, 3]), w2 = r.pick([-2, -1, 1, 2]), b = r.pick([-1, -0.5, 0.5, 1]);
          const x1 = r.pick([-1, -0.5, 0.5, 1, 1.5]), x2 = r.pick([-1, 0.5, 1, 2]);
          const z = w1 * x1 + w2 * x2 + b;
          return {
            q: `Weights <b class="tc">w = (${w1}, ${w2})</b>, bias <b class="tc">b = ${b}</b>, input <b>x = (${x1}, ${x2})</b>. Compute z.`,
            ans: z, tol: 0.01,
            hint: "Multiply matching entries, add them, then add b.",
            work: `$z = ${w1}\\cdot${x1} + ${w2}\\cdot${x2} + ${b} = ${U.fmt(z, 2)}$, so the neuron says <b class="${z > 0 ? "tb" : "ta"}">${z > 0 ? "amber" : "cyan"}</b>.`,
          };
        },
      },
    ],
  });

  /* ============ Level 4 ============ */
  const STRIP = (() => {
    const r = U.rng(41), pts = [];
    for (let i = 0; i < 18; i++) {
      const x = -0.92 + (i / 17) * 1.84 + r.normal() * 0.03;
      let y = x > 0.12 ? 1 : 0;
      if (i === 8) y = 1; if (i === 11) y = 0;
      pts.push([x, y]);
    }
    return pts;
  })();
  const K = 5;
  const mistakes = (t) => STRIP.filter(([x, y]) => ((x - t > 0) ? 1 : 0) !== y).length;
  const logloss = (t) => STRIP.reduce((s, [x, y]) => { const p = U.sig(K * (x - t)); return s - (y * Math.log(p + 1e-12) + (1 - y) * Math.log(1 - p + 1e-12)); }, 0) / STRIP.length;
  const TSTAR = (() => { let bt = 0, bl = Infinity; for (let t = -1; t <= 1; t += 0.001) { const l = logloss(t); if (l < bl) { bl = l; bt = t; } } return bt; })();

  NQ.level({
    id: "sigmoid", act: 1, title: "Squash It",
    blurb: "Yes/no neurons cannot learn. A smooth S-curve can.",
    outro: "You met the <b>sigmoid</b> $\\sigma(z)$, which turns any score into a probability, and <b>log loss</b>, which punishes confident mistakes hard. Together they give the landscape a slope everywhere.",
    beats: [
      {
        t: "story", title: "The problem with yes or no",
        body: `<p>Your neuron answers amber or cyan. That sounds fine, until you try to <b>learn</b> with gradient descent.</p>
        <p>Gradient descent needs a slope. But count the mistakes as you nudge a weight a tiny bit: usually nothing changes. Zero points flip, zero change in mistakes, slope zero. The landscape is a staircase of flat steps, and on a flat step there is no downhill.</p>
        <p>Next, see it for yourself on the simplest possible case: points on a line and one knob, a threshold t.</p>`,
      },
      {
        t: "play", title: "Two landscapes",
        body: "<p>Drag the threshold, or press the gradient-step buttons. Left: the loss is the <b>number of mistakes</b>. Right: a smooth loss built from probabilities (you will meet it properly in a minute).</p>",
        goal: "Get stuck on the staircase, then reach the bottom of the smooth valley",
        mount(el, ctx) {
          let t = -0.7, stuck = false, reached = false;
          const strip = h("div"), two = h("div.grid2.even");
          el.append(strip, h("div.spacer"), two);
          const sp = new NQ.Plot(strip, {
            xmin: -1, xmax: 1, ymin: -0.5, ymax: 0.5, aspect: 4.2, grid: 0, axes: false, maxH: 140,
            draw(p) {
              p.background();
              p.rectW(t, -0.5, 1, 0.5, U.rgba("b", 0.12));
              p.rectW(-1, -0.5, t, 0.5, U.rgba("a", 0.09));
              STRIP.forEach(([x, y]) => p.sample(x, 0, y, ((x - t > 0) ? 1 : 0) !== y, 6));
              p.line(t, -0.5, t, 0.5, U.col("cut"), 2.5);
              p.handle(t, 0.33);
              p.text("t", t, 0.33, U.col("cut"), { dx: 14 });
            },
          });
          sp.on("down", () => {}).on("move", (q) => { t = U.clamp(q.x, -0.98, 0.98); update(); });
          const L1 = h("div.stack"), R1 = h("div.stack");
          two.append(L1, R1);
          const pm = new NQ.Plot(L1, {
            xmin: -1, xmax: 1, ymin: 0, ymax: 12, aspect: 1.5, grid: 0, axes: false,
            draw(p) { p.background(); p.fn(mistakes, U.col("ceil"), 2.5, 600); p.dot(t, mistakes(t), 7, U.col("cut"), U.col("bg"), 2); p.text("mistakes vs t", -0.95, 11, U.col("muted")); },
          });
          const pl = new NQ.Plot(R1, {
            xmin: -1, xmax: 1, ymin: 0, ymax: 2.6, aspect: 1.5, grid: 0, axes: false,
            draw(p) { p.background(); p.fn(logloss, U.col("a"), 2.5); p.dot(t, logloss(t), 7, U.col("cut"), U.col("bg"), 2); p.text("log loss vs t", -0.95, 2.4, U.col("muted")); },
          });
          const r1 = h("div.readout"), r2 = h("div.readout");
          L1.append(UI.btn("Gradient step on mistakes", () => {
            const s = (mistakes(t + 0.001) - mistakes(t - 0.001)) / 0.002;
            if (s === 0) { stuck = true; r1.innerHTML = `slope = <b class="tr">0</b>. Flat step. No direction to go. <b>Stuck.</b>`; }
            else { r1.innerHTML = "You landed exactly on a cliff edge. Try again: almost everywhere the slope is 0."; }
            check();
          }), r1);
          R1.append(UI.btn("Gradient step on log loss", () => {
            const s = (logloss(t + 0.001) - logloss(t - 0.001)) / 0.002;
            const step = U.clamp(-0.35 * s, -0.25, 0.25);
            t = U.clamp(t + step, -0.98, 0.98);
            r2.innerHTML = `slope = <b class="tb">${U.fmt(s, 3)}</b>, step = ${U.fmt(step, 3)}`;
            update();
          }), r2);
          function check() { if (stuck && reached) ctx.done("Staircase stuck, valley solved"); }
          function update() {
            sp.redraw(); pm.redraw(); pl.redraw();
            if (Math.abs(t - TSTAR) < 0.03) reached = true;
            check();
          }
          update();
        },
        after: "<p>The staircase gives gradient descent nothing to work with. The smooth curve always says which way is down. The trick that made it smooth: stop answering yes/no and answer <b>with a probability</b>.</p>",
      },
      {
        t: "play", title: "Meet the sigmoid",
        body: `<p>The <b>sigmoid</b> squashes any score z into a number between 0 and 1, which we read as "probability of amber":</p>$$\\sigma(z) = \\frac{1}{1 + e^{-z}}$$<p>Very negative z gives almost 0. Very positive gives almost 1. It is the yes/no step, sanded smooth.</p>`,
        goal: "Make the neuron exactly 90% sure of amber (p = 0.90)",
        mount(el, ctx) {
          let z = 0;
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const plot = new NQ.Plot(left, {
            xmin: -8, xmax: 8, ymin: -0.1, ymax: 1.1, aspect: 1.6, grid: 0, axes: false,
            draw(p) {
              p.background();
              p.line(-8, 0, 8, 0, U.col("grid"), 1); p.line(-8, 1, 8, 1, U.col("grid"), 1); p.line(0, -0.1, 0, 1.1, U.col("grid"), 1);
              p.path([[-8, 0], [0, 0], [0, 1], [8, 1]], U.rgba("muted", 0.6), 1.5, [5, 5]);
              p.fn(U.sig, U.col("a"), 3);
              p.line(-8, U.sig(z), z, U.sig(z), U.rgba("cut", 0.6), 1.5, [3, 3]);
              p.line(z, -0.1, z, U.sig(z), U.rgba("cut", 0.6), 1.5, [3, 3]);
              p.dot(z, U.sig(z), 8, U.col("cut"), U.col("bg"), 2);
              p.text("step (dashed)", 2.2, 0.08, U.col("muted"));
            },
          });
          const s = UI.slider({ label: "z", min: -8, max: 8, step: 0.05, value: z, color: "cut", onInput: (v) => { z = v; update(); } });
          const bar = UI.meter({ label: "p = σ(z), chance of amber", goal: 0.9, fmt: (v) => v.toFixed(3) });
          right.append(s.el, bar.el);
          function update() {
            const p = U.sig(z);
            bar.set(p);
            plot.redraw();
            if (Math.abs(p - 0.9) <= 0.01) ctx.done("p = " + p.toFixed(3));
          }
          update();
        },
      },
      {
        t: "predict", id: "sig0",
        q: "A point sits exactly on the boundary line, so z = 0. What probability does the neuron give it?",
        opts: [
          { t: "0.5: a coin flip", ok: true, why: "$e^{0} = 1$, so $\\sigma(0) = 1/(1+1) = 0.5$. On the line the neuron is perfectly unsure." },
          { t: "0", mis: "sig-zero", why: "z = 0 does not mean probability 0. σ(0) = 1/(1 + 1)." },
          { t: "1", why: "1 needs z very large." },
          { t: "Undefined", why: "σ is defined for every z." },
        ],
      },
      {
        t: "math", title: "Log loss: scoring a probability",
        body: "<p>Squared error was built for numbers. For probabilities we use <b>log loss</b> (also called cross-entropy). If the true label is y (1 for amber, 0 for cyan) and the neuron says p:</p>",
        formulas: [
          { tex: "L = -\\big[\\, y\\ln p + (1-y)\\ln(1-p) \\,\\big]", terms: [
            { tex: "y = 1", say: "only the first term survives: $L = -\\ln p$" },
            { tex: "y = 0", say: "only the second survives: $L = -\\ln(1-p)$" },
            { tex: "-\\ln p", say: "0 when p = 1 (perfect). Shoots up as p falls toward 0" },
          ] },
        ],
      },
      {
        t: "predict", id: "confwrong",
        q: "The true label is amber (y = 1) but the neuron says p = 0.01. Roughly how big is the loss? (ln 0.01 ≈ −4.6)",
        opts: [
          { t: "About 4.6", ok: true, why: "$L = -\\ln(0.01) \\approx 4.6$." },
          { t: "About 0.99", mis: "loss-linear-in-p", why: "That is $1 - p$, a linear penalty. Log loss is far harsher on confident mistakes." },
          { t: "About 1", why: "1 would be a mild mistake. This one is confident and wrong." },
          { t: "0.01", why: "That is the probability, not the loss." },
        ],
        reveal: "Compare: p = 0.5 costs only 0.69. Confident and wrong costs about 7 times more. Log loss teaches the neuron humility.",
        after(el) {
          new NQ.Plot(el, {
            xmin: 0, xmax: 1, ymin: 0, ymax: 5.2, aspect: 2, grid: 0, axes: false, maxH: 220,
            draw(p) {
              p.background();
              p.fn((x) => -Math.log(x), U.col("b"), 3, 400);
              p.dot(0.5, Math.log(2), 6, U.col("cut")); p.text("p = 0.5 → 0.69", 0.5, Math.log(2), U.col("text"), { dx: 10, dy: -10 });
              p.dot(0.01, 4.6, 6, U.col("ceil")); p.text("p = 0.01 → 4.6", 0.01, 4.6, U.col("text"), { dx: 12 });
              p.text("loss when y = 1, as p goes from 0 to 1", 0.3, 4.9, U.col("muted"));
            },
          });
        },
      },
      {
        t: "num", title: "Squash a score",
        gen(r) {
          const z = r.pick([-2, -1.5, -1, -0.5, 0.5, 1, 1.3, 1.5, 2, 2.5]);
          const e = Math.exp(-z), p = 1 / (1 + e);
          return {
            q: `A neuron computed <b>z = ${z}</b>. You are given $e^{-z} = e^{${-z}} \\approx ${e.toFixed(3)}$. Compute $p = \\sigma(z) = \\dfrac{1}{1 + e^{-z}}$ to two decimals.`,
            ans: p, tol: 0.006, dp: 3,
            hint: "Add 1 to the given value, then divide 1 by the result.",
            work: `$p = 1 / (1 + ${e.toFixed(3)}) = 1/${(1 + e).toFixed(3)} \\approx ${p.toFixed(3)}$.`,
          };
        },
      },
    ],
  });

  /* ============ Level 5 ============ */
  const OVL = D.blobs(80, 4, 0.3);
  NQ.level({
    id: "learn1", act: 1, title: "The Neuron Learns",
    blurb: "Error times input. The whole learning rule fits in three symbols.",
    outro: "Your single neuron now learns on its own: $\\Delta w = -\\eta\\,(p - y)\\,x$. Points it already gets right barely push. Points it gets badly wrong push hardest. That is the core of all learning in this game.",
    beats: [
      {
        t: "story", title: "Put the pieces together",
        body: `<p>You now have every piece of a learning neuron:</p>
        <p>1. Score: $z = \\mathbf w\\cdot\\mathbf x + b$ &nbsp; 2. Squash: $p = \\sigma(z)$ &nbsp; 3. Score the guess: log loss &nbsp; 4. Walk downhill: $w \\leftarrow w - \\eta \\frac{\\partial L}{\\partial w}$</p>
        <p>The only missing number is the slope of the loss with respect to each weight. Calculus delivers a surprise. After all that machinery, sigmoid and logs, the slope collapses into something tiny:</p>
        $$\\frac{\\partial L}{\\partial w_j} = (p - y)\\,x_j \\qquad \\frac{\\partial L}{\\partial b} = (p - y)$$
        <p>Read it out loud: <b>error times input</b>. $(p - y)$ is how wrong the neuron was. $x_j$ is how much input j was involved. (The derivation is at the end of this level.)</p>`,
      },
      {
        t: "predict", id: "pull",
        q: "An amber point (y = 1) is already classified with p = 0.99. How hard does it pull on the weights during learning?",
        opts: [
          { t: "Almost not at all: p − y = −0.01", ok: true, why: "The error is tiny, so error times input is tiny. Points the neuron already gets right fall silent." },
          { t: "As hard as any other point", mis: "all-points-equal", why: "The pull is proportional to the error $(p - y)$, which differs from point to point." },
          { t: "Hardest of all, it is the most confident", why: "Confidence in the right answer means almost no error, so almost no pull." },
          { t: "It pulls the weights backward", why: "It nudges slightly toward being even more confident, but barely." },
        ],
      },
      {
        t: "play", title: "Watch a neuron learn",
        body: "<p>Press <b>Train</b>. Each point's <b class='tr'>halo</b> shows its blame $|p - y|$: how hard it is pulling. Watch the halos shrink as the boundary finds its place. The overlapping points never fully go quiet: no line can satisfy them.</p>",
        goal: "Train until the loss bottoms out",
        mount(el, ctx) {
          const ref = new NQ.NN.MLP([2, 1], { seed: 2 });
          for (let i = 0; i < 4000; i++) ref.trainStep(OVL.X, OVL.Y, 1);
          const Lbest = ref.loss(OVL.X, OVL.Y);
          const net = new NQ.NN.MLP([2, 1], { seed: 2 });
          const init = () => { net.W[0][0][0] = -1.6; net.W[0][0][1] = 0.6; net.b[0][0] = 0.9; net.steps = 0; };
          init();
          let lr = 0.5, playing = false, frame = 0;
          const left = h("div"), right = h("div.stack");
          el.appendChild(h("div.grid2", left, right));
          const plot = new NQ.Plot(left, {
            draw(p) {
              p.background();
              p.heat((x, y) => net.p1([x, y]), 40, 0.35);
              p.gridLines(0.5);
              const w = net.W[0][0], b = net.b[0][0];
              p.implicitLine(w[0], w[1], b, U.col("cut"), 2.5);
              OVL.X.forEach((x, i) => {
                const e = Math.abs(net.p1(x) - OVL.Y[i]);
                p.dot(x[0], x[1], 4 + 13 * e, U.rgba("ceil", 0.18 + 0.3 * e));
              });
              OVL.X.forEach((x, i) => p.sample(x[0], x[1], OVL.Y[i], false));
            },
          });
          const chart = new NQ.Chart(left, { title: "loss", height: 100 });
          const read = h("div.readout");
          const playBtn = UI.btn("Train ▶", () => { playing = !playing; playBtn.innerHTML = playing ? "Pause ❚❚" : "Train ▶"; }, "primary");
          const s = UI.slider({ label: "η", min: 0.05, max: 3, step: 0.05, value: lr, color: "cut", onInput: (v) => (lr = v) });
          right.append(h("div.row", playBtn, UI.btn("Step", () => step()), UI.btn("Reset", () => { init(); chart.clear(); draw(); })), s.el, read,
            h("p.muted", { style: { fontSize: "13.5px" }, html: "Try η = 3: still fine here, because this loss is a gentle bowl. In deeper networks big η will bite." }));
          const step = () => { const L = net.trainStep(OVL.X, OVL.Y, lr); chart.push(L); draw(); };
          const draw = () => {
            const L = net.loss(OVL.X, OVL.Y), w = net.W[0][0];
            read.innerHTML = U.rich(`step ${net.steps}<br>$w = (${U.fmt(w[0])}, ${U.fmt(w[1])})$, $b = ${U.fmt(net.b[0][0])}$<br>loss = <b>${L.toFixed(3)}</b> &nbsp; accuracy = <b>${(net.accuracy(OVL.X, OVL.Y) * 100).toFixed(0)}%</b>`);
            plot.redraw(); chart.draw();
            if (L < Lbest * 1.04 + 0.005) ctx.done("Converged. Loss " + L.toFixed(3));
          };
          U.loop(el, () => { if (playing && ++frame % 3 === 0) step(); });
          draw();
        },
      },
      {
        t: "num", title: "One learning step, by hand",
        gen(r) {
          const x1 = r.pick([0.5, 1, 2, -1]), w1 = r.pick([0.5, 1, -0.5, 2]), y = r.pick([0, 1]);
          const p = y ? r.pick([0.2, 0.3, 0.4]) : r.pick([0.6, 0.7, 0.8]), eta = r.pick([0.5, 1]);
          const g = (p - y) * x1, wn = w1 - eta * g;
          return {
            q: `<div class="given"><span>x₁ = ${x1}</span><span>label y = ${y}</span><span>neuron says p = ${p}</span><span>w₁ = ${w1}</span><span>η = ${eta}</span></div>Using $\\frac{\\partial L}{\\partial w_1} = (p - y)\\,x_1$, what is the new $w_1$?`,
            ans: wn, tol: 0.01,
            hint: "Error first: p − y. Multiply by x₁. Then w₁ − η times that.",
            work: `error $= ${p} - ${y} = ${U.fmt(p - y, 1)}$, gradient $= ${U.fmt(p - y, 1)}\\cdot ${x1} = ${U.fmt(g, 2)}$, new $w_1 = ${w1} - ${eta}\\cdot(${U.fmt(g, 2)}) = ${U.fmt(wn, 2)}$.`,
          };
        },
      },
      {
        t: "math", title: "Where (p − y)·x comes from",
        body: "<p>Optional but worth one careful read. The loss depends on w through a chain: w changes z, z changes p, p changes L. Slopes along a chain <b>multiply</b> (you will see why in Act III):</p>",
        formulas: [
          { tex: "\\frac{\\partial L}{\\partial w} = \\underbrace{\\frac{\\partial L}{\\partial p}}_{\\frac{p-y}{p(1-p)}}\\cdot\\underbrace{\\frac{\\partial p}{\\partial z}}_{p(1-p)}\\cdot\\underbrace{\\frac{\\partial z}{\\partial w}}_{x} = (p-y)\\,x", terms: [
            { tex: "\\frac{\\partial p}{\\partial z} = p(1-p)", say: "the sigmoid's own slope: biggest at p = 0.5, tiny near 0 or 1" },
            { tex: "p(1-p)\\ \\text{cancels}", say: "log loss was designed so this cancellation happens. That is why sigmoid and log loss are a pair" },
          ] },
        ],
        after: "<p>Remember the factor $p(1-p)$. It is at most 0.25. In Act IV you will meet networks where many such factors multiply together, and learning dies.</p>",
      },
    ],
  });
})(window.NQ);
