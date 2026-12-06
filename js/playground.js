/* Neuron Quest: the training playground (boundary, loss curves, network view with neuron maps). */
(function (NQ) {
  const U = NQ.U, h = U.h, UI = NQ.UI, D = NQ.Data;

  /* Network view: every neuron drawn as a tile showing what it responds to across input space. */
  class NetView {
    constructor(parent) {
      this.wrap = h("div.plot", { style: { background: "var(--panel2)" } });
      this.cv = h("canvas");
      this.wrap.appendChild(this.cv);
      parent.appendChild(this.wrap);
      this.ctx = this.cv.getContext("2d");
      this.tile = 34;
      this.res = 15;
    }
    draw(net) {
      if (!this.wrap.isConnected) return;
      const sizes = net.sizes, L = sizes.length, T = this.tile;
      const w = Math.max(220, this.wrap.clientWidth), maxN = Math.max(...sizes);
      const H = Math.max(110, maxN * (T + 10) + 40);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (this.cv.width !== Math.round(w * dpr) || this.cv.height !== Math.round(H * dpr)) {
        this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(H * dpr);
        this.cv.style.width = w + "px"; this.cv.style.height = H + "px";
      }
      const c = this.ctx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, H);
      const xs = sizes.map((_, l) => 14 + (l / (L - 1)) * (w - 28 - T));
      const ys = sizes.map((n) => Array.from({ length: n }, (_, i) => (H - 20) / 2 - ((n - 1) * (T + 10) + T) / 2 + i * (T + 10)));
      /* activations over a grid */
      const R = this.res, maps = sizes.map((n) => Array.from({ length: n }, () => new Float64Array(R * R)));
      for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) {
        const x = [-1 + (2 * (i + 0.5)) / R, 1 - (2 * (j + 0.5)) / R];
        const f = net.forward(x);
        f.as.forEach((a, l) => a.forEach((v, k) => (maps[l][k][j * R + i] = v)));
      }
      /* edges */
      let m = 1e-6;
      for (const Wl of net.W) for (const r of Wl) for (const v of r) m = Math.max(m, Math.abs(v));
      for (let l = 0; l < L - 1; l++) for (let i = 0; i < sizes[l + 1]; i++) for (let j = 0; j < sizes[l]; j++) {
        const v = net.W[l][i][j];
        c.strokeStyle = U.rgba(v >= 0 ? "a" : "b", 0.15 + 0.7 * Math.abs(v) / m);
        c.lineWidth = 0.4 + 3.2 * Math.abs(v) / m;
        c.beginPath(); c.moveTo(xs[l] + T, ys[l][j] + T / 2); c.lineTo(xs[l + 1], ys[l + 1][i] + T / 2); c.stroke();
      }
      /* tiles */
      const A = U.rgb("a"), B = U.rgb("b"), P = U.rgb("panel");
      const img = c.createImageData(R, R);
      const off = this._off || (this._off = document.createElement("canvas"));
      off.width = R; off.height = R;
      const oc = off.getContext("2d");
      sizes.forEach((n, l) => {
        for (let k = 0; k < n; k++) {
          const mp = maps[l][k];
          let lo = Infinity, hi = -Infinity;
          for (const v of mp) { if (v < lo) lo = v; if (v > hi) hi = v; }
          const isOut = l === L - 1, act = l === 0 ? "linear" : isOut ? net.out : net.act;
          for (let q = 0; q < R * R; q++) {
            let s;
            if (act === "sigmoid") s = (mp[q] - 0.5) * 2;
            else if (act === "tanh") s = mp[q];
            else if (act === "relu") s = hi > 1e-9 ? mp[q] / hi : 0;
            else s = mp[q];
            s = U.clamp(s, -1, 1);
            const C = s >= 0 ? B : A, t = Math.abs(s) * 0.9;
            img.data[q * 4] = P[0] + (C[0] - P[0]) * t;
            img.data[q * 4 + 1] = P[1] + (C[1] - P[1]) * t;
            img.data[q * 4 + 2] = P[2] + (C[2] - P[2]) * t;
            img.data[q * 4 + 3] = 255;
          }
          oc.putImageData(img, 0, 0);
          c.imageSmoothingEnabled = false;
          c.drawImage(off, xs[l], ys[l][k], T, T);
          c.strokeStyle = l === 0 ? U.col("a") : isOut ? U.col("b") : U.col("grid");
          c.lineWidth = 1.2;
          c.strokeRect(xs[l] + 0.5, ys[l][k] + 0.5, T - 1, T - 1);
        }
      });
      c.fillStyle = U.col("muted"); c.font = "10px JetBrains Mono, monospace"; c.textAlign = "center";
      sizes.forEach((n, l) => c.fillText(l === 0 ? "input" : l === L - 1 ? "output" : "hidden " + l, xs[l] + T / 2, H - 4));
    }
  }
  NQ.NetView = NetView;

  /* o: { dataset, data:{train,test}, hidden:[n..], act, lr, seed, lock:{data,arch,act}, net:{init,initValue,initScale}, flaws:{signFlip}, l2,
          goal(stats) -> bool, onStats(stats), maxHidden:4, maxN:8, speed } */
  NQ.Playground = function (el, o = {}) {
    o = Object.assign({ dataset: "circles", hidden: [], act: "tanh", lr: 0.3, seed: 1, lock: {}, net: {}, flaws: {}, l2: 0, maxHidden: 4, maxN: 8, speed: 3, showNet: true }, o);
    let data, net, playing = false, frame = 0, seed = o.seed, lr = o.lr, hidden = o.hidden.slice(), act = o.act;
    const self = { o };
    const setData = (name) => {
      o.dataset = name;
      data = o.data || D.split(D.byName(name), 0.7, 3);
    };
    const build = () => {
      net = new NQ.NN.MLP([2, ...hidden, 1], Object.assign({ act, seed }, o.net));
      self.net = net;
      chart && chart.clear();
      draw(true);
    };

    const controls = h("div.stack");
    const left = h("div.stack"), right = h("div.stack");
    el.append(controls, h("div.spacer"), h("div.grid2", left, right));

    /* controls */
    const row1 = h("div.row");
    if (!o.lock.data && !o.data) row1.appendChild(UI.seg([["blobs", "blobs"], ["xor", "xor"], ["circles", "circles"], ["spiral", "spiral"]], o.dataset, (v) => { setData(v); build(); }).el);
    if (!o.lock.act) row1.appendChild(UI.seg([["tanh", "tanh"], ["relu", "ReLU"], ["sigmoid", "sigmoid"]], act, (v) => { act = v; build(); }).el);
    if (row1.children.length) controls.appendChild(row1);
    const arch = h("div.row");
    const renderArch = () => {
      arch.innerHTML = "";
      if (o.lock.arch) { arch.appendChild(h("span.muted.mono", { style: { fontSize: "13px" } }, "network " + [2, ...hidden, 1].join(" → "))); return; }
      arch.appendChild(h("span.eyebrow", "hidden layers"));
      arch.appendChild(UI.btn("−", () => { if (hidden.length) { hidden.pop(); renderArch(); build(); } }, "small"));
      arch.appendChild(UI.btn("+", () => { if (hidden.length < o.maxHidden) { hidden.push(Math.min(4, o.maxN)); renderArch(); build(); } }, "small"));
      hidden.forEach((n, i) => {
        arch.appendChild(h("span", { style: { display: "inline-flex", gap: "4px", alignItems: "center", border: "1px solid var(--grid)", borderRadius: "9px", padding: "2px 4px" } },
          UI.btn("−", () => { if (hidden[i] > 1) { hidden[i]--; renderArch(); build(); } }, "small ghost"),
          h("b.mono", { style: { fontSize: "13px" } }, String(n)),
          UI.btn("+", () => { if (hidden[i] < o.maxN) { hidden[i]++; renderArch(); build(); } }, "small ghost")
        ));
      });
      if (!hidden.length) arch.appendChild(h("span.muted", { style: { fontSize: "13px" } }, "none: a single neuron"));
    };
    controls.appendChild(arch);
    const playBtn = UI.btn("Train ▶", () => { playing = !playing; playBtn.innerHTML = playing ? "Pause ❚❚" : "Train ▶"; }, "primary");
    const sLr = UI.slider({ label: "η", min: 0.01, max: 2, step: 0.01, value: lr, color: "cut", onInput: (v) => (lr = v) });
    if (o.lock.lr) sLr.el.style.display = "none";
    controls.appendChild(h("div.row", playBtn, UI.btn("Step", () => { step(1); draw(true); }), UI.btn("Reset", () => build()), UI.btn("New random start", () => { seed = U.seed(); build(); }, "ghost"), h("div", { style: { flex: "1 1 200px" } }, sLr.el)));

    const plot = new NQ.Plot(left, {
      draw(p) {
        p.background();
        p.heat((x, y) => net.p1([x, y]), 44, 0.45);
        p.gridLines(0.5);
        p.contour((x, y) => net.p1([x, y]), 44, U.col("cut"), 1.6);
        data.train.X.forEach((x, i) => p.sample(x[0], x[1], data.train.Y[i], false, 3.8));
        if (o.showTest !== false) data.test.X.forEach((x, i) => {
          const col = data.test.Y[i] ? U.col("b") : U.col("a");
          p.dot(x[0], x[1], 3.6, null, col, 1.6);
        });
      },
    });
    left.appendChild(h("div.legendline", h("span", "● train"), h("span", "○ test (never trained on)")));
    const read = h("div.readout");
    right.appendChild(read);
    const chart = new NQ.Chart(right, { title: "loss", series: [{ name: "train", color: "cut" }, { name: "test", color: "violet" }], height: 120, onClick: o.onChartClick, xlabelFn: () => "step " + (net ? net.steps : 0) });
    self.chart = chart;
    const nv = o.showNet ? new NetView(right) : null;
    if (nv) right.appendChild(h("p.muted", { style: { fontSize: "12.5px", margin: "4px 0 0" }, html: "Each tile shows what one neuron responds to across the input square. Edge color: <span class='ta'>positive</span> / <span class='tb'>negative</span> weight." }));
    self.extra = right;

    function step(k) {
      for (let i = 0; i < k; i++) {
        net.trainStep(data.train.X, data.train.Y, lr, { signFlip: o.flaws.signFlip, l2: o.l2 });
        if (!isFinite(net.lastGrad.loss)) { playing = false; playBtn.innerHTML = "Train ▶"; break; }
      }
      chart.push(net.loss(data.train.X, data.train.Y), net.loss(data.test.X, data.test.Y));
    }
    self.stats = () => ({
      step: net.steps, params: net.params(),
      trainLoss: net.loss(data.train.X, data.train.Y), testLoss: net.loss(data.test.X, data.test.Y),
      trainAcc: net.accuracy(data.train.X, data.train.Y), testAcc: net.accuracy(data.test.X, data.test.Y),
      hidden: hidden.slice(), act, lr, net,
    });
    function draw(full) {
      const s = self.stats();
      read.innerHTML = `step <b>${s.step}</b> &nbsp; parameters <b>${s.params}</b><br>train loss <b>${U.fmt(s.trainLoss, 3)}</b> &nbsp; test loss <b class="tv">${U.fmt(s.testLoss, 3)}</b><br>train acc <b>${(s.trainAcc * 100).toFixed(1)}%</b> &nbsp; test acc <b class="tc">${(s.testAcc * 100).toFixed(1)}%</b>`;
      plot.redraw();
      chart.draw();
      if (nv && (full || frame % 6 === 0)) nv.draw(net);
      o.onStats && o.onStats(s);
      if (o.goal && o.goal(s)) o.onGoal && o.onGoal(s);
    }
    self.draw = draw;
    self.setHidden = (hd) => { hidden = hd.slice(); renderArch(); build(); };
    self.setAct = (a) => { act = a; build(); };
    self.setLr = (v) => { lr = v; sLr.set(v); };
    self.rebuild = build;
    self.pause = () => { playing = false; playBtn.innerHTML = "Train ▶"; };
    self.train = (k) => { step(k); draw(true); };
    self.data = () => data;
    U.loop(el, () => {
      if (!playing) return;
      frame++;
      step(o.speed);
      draw(false);
    });
    setData(o.dataset);
    renderArch();
    build();
    return self;
  };
})(window.NQ);
