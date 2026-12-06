/* Neuron Quest: a tiny, readable multilayer perceptron. Plain JS, no tricks.
   W[l][i][j] = weight from neuron j in layer l to neuron i in layer l+1.
   This file is also the reference the Code Lab checks the learner's code against. */
(function (NQ) {
  const EPS = 1e-12;
  const ACT = {
    sigmoid: { f: (z) => 1 / (1 + Math.exp(-z)), d: (z, a) => a * (1 - a) },
    tanh: { f: (z) => Math.tanh(z), d: (z, a) => 1 - a * a },
    relu: { f: (z) => (z > 0 ? z : 0), d: (z) => (z > 0 ? 1 : 0) },
    linear: { f: (z) => z, d: () => 1 },
  };

  function softmax(z) {
    let m = -Infinity;
    for (const v of z) if (v > m) m = v;
    let s = 0;
    const e = z.map((v) => { const x = Math.exp(v - m); s += x; return x; });
    return e.map((x) => x / s);
  }

  class MLP {
    /* sizes: [inputs, hidden..., outputs]
       o.act: hidden activation, o.out: 'sigmoid' | 'softmax' | 'linear'
       o.init: 'auto' (Xavier/He) | 'const' (every weight = o.initValue) | 'zero'
       o.initScale: multiplies the auto init (used by the vanishing-gradient case) */
    constructor(sizes, o = {}) {
      this.sizes = sizes.slice();
      this.act = o.act || "tanh";
      this.out = o.out || "sigmoid";
      this.init = o.init || "auto";
      this.initValue = o.initValue == null ? 0.5 : o.initValue;
      this.initScale = o.initScale || 1;
      this.reset(o.seed == null ? 1 : o.seed);
    }
    get L() { return this.sizes.length - 1; }
    reset(seed) {
      if (seed != null) this.seed = seed;
      const r = NQ.U.rng(this.seed);
      this.W = [];
      this.b = [];
      for (let l = 0; l < this.L; l++) {
        const nin = this.sizes[l], nout = this.sizes[l + 1];
        const scale = (this.act === "relu" ? Math.sqrt(2 / nin) : Math.sqrt(1 / nin)) * this.initScale;
        const Wl = [], bl = new Float64Array(nout);
        for (let i = 0; i < nout; i++) {
          const row = new Float64Array(nin);
          for (let j = 0; j < nin; j++) {
            row[j] = this.init === "const" ? this.initValue : this.init === "zero" ? 0 : r.normal() * scale;
          }
          Wl.push(row);
          if (this.init === "const") bl[i] = 0;
          else if (this.act === "relu" && l < this.L - 1) bl[i] = 0.01;
        }
        this.W.push(Wl);
        this.b.push(bl);
      }
      this.steps = 0;
      return this;
    }
    params() {
      let n = 0;
      for (let l = 0; l < this.L; l++) n += this.sizes[l + 1] * (this.sizes[l] + 1);
      return n;
    }
    forward(x) {
      const zs = [], as = [x];
      let a = x;
      for (let l = 0; l < this.L; l++) {
        const Wl = this.W[l], bl = this.b[l], nout = Wl.length;
        const z = new Array(nout);
        for (let i = 0; i < nout; i++) {
          let s = bl[i];
          const row = Wl[i];
          for (let j = 0; j < row.length; j++) s += row[j] * a[j];
          z[i] = s;
        }
        zs.push(z);
        if (l === this.L - 1) {
          a = this.out === "softmax" ? softmax(z) : this.out === "linear" ? z.slice() : z.map(ACT.sigmoid.f);
        } else {
          const f = ACT[this.act].f;
          a = z.map(f);
        }
        as.push(a);
      }
      return { zs, as, y: a };
    }
    predict(x) { return this.forward(x).y; }
    p1(x) { return this.forward(x).y[0]; }

    /* Loss and gradients averaged over a batch.
       Y[n]: sigmoid -> 0/1, softmax -> class index, linear -> number. */
    grad(X, Y, o = {}) {
      const L = this.L, n = X.length;
      const gW = this.W.map((Wl) => Wl.map((row) => new Float64Array(row.length)));
      const gb = this.b.map((bl) => new Float64Array(bl.length));
      let loss = 0;
      const dAct = ACT[this.act].d;
      for (let s = 0; s < n; s++) {
        const f = this.forward(X[s]);
        const out = f.as[L];
        let delta;
        if (this.out === "softmax") {
          const k = Y[s];
          loss += -Math.log(out[k] + EPS);
          delta = out.map((p, i) => p - (i === k ? 1 : 0));
        } else if (this.out === "linear") {
          const e = out[0] - Y[s];
          loss += e * e;
          delta = [2 * e];
        } else {
          const p = out[0], y = Y[s];
          loss += -(y * Math.log(p + EPS) + (1 - y) * Math.log(1 - p + EPS));
          delta = [p - y]; /* sigmoid + log loss: dL/dz collapses to (p - y) */
        }
        for (let l = L - 1; l >= 0; l--) {
          const aPrev = f.as[l], Wl = this.W[l];
          for (let i = 0; i < delta.length; i++) {
            const d = delta[i];
            if (d === 0) continue;
            const g = gW[l][i];
            for (let j = 0; j < aPrev.length; j++) g[j] += d * aPrev[j];
            gb[l][i] += d;
          }
          if (l > 0) {
            const zPrev = f.zs[l - 1], aP = f.as[l];
            const nd = new Array(aPrev.length).fill(0);
            for (let i = 0; i < delta.length; i++) {
              const d = delta[i], row = Wl[i];
              for (let j = 0; j < row.length; j++) nd[j] += row[j] * d;
            }
            for (let j = 0; j < nd.length; j++) nd[j] *= dAct(zPrev[j], aP[j]);
            delta = nd;
          }
        }
      }
      loss /= n;
      for (let l = 0; l < L; l++) {
        for (let i = 0; i < gW[l].length; i++) {
          const g = gW[l][i], w = this.W[l][i];
          for (let j = 0; j < g.length; j++) {
            g[j] /= n;
            if (o.l2) { g[j] += 2 * o.l2 * w[j]; loss += o.l2 * w[j] * w[j]; }
          }
          gb[l][i] /= n;
        }
      }
      return { loss, gW, gb };
    }
    apply(g, lr, o = {}) {
      const sign = o.signFlip ? 1 : -1; /* the Act IV "climber" case flips this */
      for (let l = 0; l < this.L; l++) {
        for (let i = 0; i < this.W[l].length; i++) {
          const w = this.W[l][i], gw = g.gW[l][i];
          for (let j = 0; j < w.length; j++) w[j] += sign * lr * gw[j];
          this.b[l][i] += sign * lr * g.gb[l][i];
        }
      }
      this.steps++;
    }
    trainStep(X, Y, lr, o = {}) {
      const g = this.grad(X, Y, o);
      this.apply(g, lr, o);
      this.lastGrad = g;
      return g.loss;
    }
    loss(X, Y) { return this.grad(X, Y).loss; }
    accuracy(X, Y) {
      let c = 0;
      for (let s = 0; s < X.length; s++) {
        const y = this.predict(X[s]);
        if (this.out === "softmax") {
          let k = 0;
          for (let i = 1; i < y.length; i++) if (y[i] > y[k]) k = i;
          if (k === Y[s]) c++;
        } else if ((y[0] >= 0.5 ? 1 : 0) === Y[s]) c++;
      }
      return X.length ? c / X.length : 0;
    }
    /* Mean |gradient| of each weight layer: the probe for vanishing gradients. */
    gradNorms(g) {
      g = g || this.lastGrad;
      if (!g) return this.W.map(() => 0);
      return g.gW.map((Wl) => {
        let s = 0, c = 0;
        for (const row of Wl) for (const v of row) { s += Math.abs(v); c++; }
        return s / c;
      });
    }
    clone() {
      const m = new MLP(this.sizes, { act: this.act, out: this.out, seed: this.seed });
      m.W = this.W.map((Wl) => Wl.map((r) => Float64Array.from(r)));
      m.b = this.b.map((b) => Float64Array.from(b));
      return m;
    }
  }

  NQ.NN = { MLP, ACT, softmax, EPS };
})(window.NQ);
