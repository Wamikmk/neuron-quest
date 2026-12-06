/* Neuron Quest: canvas plotting with world coordinates, crisp on retina, pointer dragging. */
(function (NQ) {
  const U = NQ.U;

  class Plot {
    constructor(parent, o = {}) {
      this.o = Object.assign({ xmin: -1, xmax: 1, ymin: -1, ymax: 1, aspect: 1, pad: 8, grid: 0.5, axes: true, maxH: 440 }, o);
      this.wrap = U.h("div.plot");
      if (this.o.maxH && this.o.aspect) this.wrap.style.maxWidth = Math.round(this.o.maxH * this.o.aspect) + "px";
      this.cv = U.h("canvas");
      this.wrap.appendChild(this.cv);
      parent.appendChild(this.wrap);
      this.ctx = this.cv.getContext("2d");
      this.draw = o.draw || (() => {});
      this.handlers = {};
      this._resize();
      this.ro = new ResizeObserver(() => { this._resize(); this.redraw(); });
      this.ro.observe(this.wrap);
      this._bindPointer();
      NQ.Plot.all.add(this);
    }
    _resize() {
      const w = Math.max(200, this.wrap.clientWidth || 360);
      let h = Math.round(w / this.o.aspect);
      if (h > this.o.maxH) h = this.o.maxH;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.W = w; this.H = h;
      this.cv.width = Math.round(w * dpr);
      this.cv.height = Math.round(h * dpr);
      this.cv.style.width = w + "px";
      this.cv.style.height = h + "px";
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    /* keep world units square when aspect matches the ranges */
    X(x) { const o = this.o; return o.pad + ((x - o.xmin) / (o.xmax - o.xmin)) * (this.W - 2 * o.pad); }
    Y(y) { const o = this.o; return this.H - o.pad - ((y - o.ymin) / (o.ymax - o.ymin)) * (this.H - 2 * o.pad); }
    wx(px) { const o = this.o; return o.xmin + ((px - o.pad) / (this.W - 2 * o.pad)) * (o.xmax - o.xmin); }
    wy(py) { const o = this.o; return o.ymin + ((this.H - o.pad - py) / (this.H - 2 * o.pad)) * (o.ymax - o.ymin); }
    redraw() {
      if (!this.wrap.isConnected) return;
      const c = this.ctx;
      c.clearRect(0, 0, this.W, this.H);
      this.draw(this, c);
    }
    on(ev, fn) { this.handlers[ev] = fn; return this; }
    _bindPointer() {
      const cv = this.cv;
      const pos = (e) => {
        const r = cv.getBoundingClientRect();
        const px = e.clientX - r.left, py = e.clientY - r.top;
        return { px, py, x: this.wx(px), y: this.wy(py) };
      };
      let down = false;
      cv.addEventListener("pointerdown", (e) => {
        if (!this.handlers.down && !this.handlers.move) return;
        down = true;
        try { cv.setPointerCapture(e.pointerId); } catch (er) {}
        this.handlers.down && this.handlers.down(pos(e), e);
        e.preventDefault();
      });
      cv.addEventListener("pointermove", (e) => {
        const p = pos(e);
        if (down && this.handlers.move) this.handlers.move(p, e);
        else if (this.handlers.hover) this.handlers.hover(p, e);
      });
      const up = (e) => {
        if (!down) return;
        down = false;
        this.handlers.up && this.handlers.up(pos(e), e);
      };
      cv.addEventListener("pointerup", up);
      cv.addEventListener("pointercancel", up);
      if (this.o.draggable !== false) cv.style.touchAction = "none";
    }

    /* drawing primitives in world units */
    background() {
      const c = this.ctx;
      c.fillStyle = U.col("panel2");
      c.fillRect(0, 0, this.W, this.H);
    }
    gridLines(step) {
      const c = this.ctx, o = this.o;
      step = step || o.grid;
      if (!step) return;
      c.strokeStyle = U.col("grid");
      c.lineWidth = 1;
      c.globalAlpha = 0.6;
      c.beginPath();
      for (let x = Math.ceil(o.xmin / step) * step; x <= o.xmax + 1e-9; x += step) {
        const X = Math.round(this.X(x)) + 0.5;
        c.moveTo(X, 0); c.lineTo(X, this.H);
      }
      for (let y = Math.ceil(o.ymin / step) * step; y <= o.ymax + 1e-9; y += step) {
        const Y = Math.round(this.Y(y)) + 0.5;
        c.moveTo(0, Y); c.lineTo(this.W, Y);
      }
      c.stroke();
      c.globalAlpha = 1;
      if (o.axes) {
        c.strokeStyle = U.col("muted");
        c.globalAlpha = 0.5;
        c.beginPath();
        if (o.xmin <= 0 && o.xmax >= 0) { c.moveTo(this.X(0), 0); c.lineTo(this.X(0), this.H); }
        if (o.ymin <= 0 && o.ymax >= 0) { c.moveTo(0, this.Y(0)); c.lineTo(this.W, this.Y(0)); }
        c.stroke();
        c.globalAlpha = 1;
      }
    }
    ticks(stepX, stepY, fmtX, fmtY) {
      const c = this.ctx, o = this.o;
      c.fillStyle = U.col("muted");
      c.font = "11px JetBrains Mono, ui-monospace, monospace";
      c.textAlign = "center"; c.textBaseline = "bottom";
      for (let x = Math.ceil(o.xmin / stepX) * stepX; x <= o.xmax + 1e-9; x += stepX)
        c.fillText(fmtX ? fmtX(x) : +x.toFixed(2), this.X(x), this.H - 2);
      c.textAlign = "left"; c.textBaseline = "middle";
      for (let y = Math.ceil(o.ymin / stepY) * stepY; y <= o.ymax + 1e-9; y += stepY)
        if (Math.abs(y - o.ymin) > 1e-9) c.fillText(fmtY ? fmtY(y) : +y.toFixed(2), 4, this.Y(y));
    }
    line(x1, y1, x2, y2, color, w = 2, dash) {
      const c = this.ctx;
      c.strokeStyle = color; c.lineWidth = w;
      c.setLineDash(dash || []);
      c.beginPath(); c.moveTo(this.X(x1), this.Y(y1)); c.lineTo(this.X(x2), this.Y(y2)); c.stroke();
      c.setLineDash([]);
    }
    path(pts, color, w = 2, dash) {
      if (!pts.length) return;
      const c = this.ctx;
      c.strokeStyle = color; c.lineWidth = w; c.lineJoin = "round";
      c.setLineDash(dash || []);
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(this.X(p[0]), this.Y(p[1])) : c.moveTo(this.X(p[0]), this.Y(p[1]))));
      c.stroke();
      c.setLineDash([]);
    }
    fn(f, color, w = 2.5, n = 240, dash) {
      const o = this.o, pts = [];
      for (let i = 0; i <= n; i++) {
        const x = o.xmin + ((o.xmax - o.xmin) * i) / n;
        const y = f(x);
        if (isFinite(y)) pts.push([x, U.clamp(y, o.ymin - 10 * (o.ymax - o.ymin), o.ymax + 10 * (o.ymax - o.ymin))]);
      }
      this.path(pts, color, w, dash);
    }
    dot(x, y, r, fill, stroke, sw = 1.5) {
      const c = this.ctx;
      c.beginPath(); c.arc(this.X(x), this.Y(y), r, 0, Math.PI * 2);
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = sw; c.stroke(); }
    }
    /* class-colored data point, ringed when misclassified */
    sample(x, y, label, wrong, r = 4.5) {
      const col = label ? U.col("b") : U.col("a");
      const light = document.documentElement.dataset.theme === "light";
      this.dot(x, y, r, col, light ? U.col("grid") : U.col("bg"), 1.2);
      if (wrong) this.dot(x, y, r + 3.5, null, U.col("ceil"), 2);
    }
    rectW(x1, y1, x2, y2, fill, stroke) {
      const c = this.ctx;
      const X1 = this.X(Math.min(x1, x2)), Y1 = this.Y(Math.max(y1, y2));
      const w = Math.abs(this.X(x2) - this.X(x1)), h = Math.abs(this.Y(y2) - this.Y(y1));
      if (fill) { c.fillStyle = fill; c.fillRect(X1, Y1, w, h); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.strokeRect(X1, Y1, w, h); }
    }
    text(s, x, y, color, o = {}) {
      const c = this.ctx;
      c.fillStyle = color || U.col("text");
      c.font = o.font || "12px JetBrains Mono, ui-monospace, monospace";
      c.textAlign = o.align || "left";
      c.textBaseline = o.base || "middle";
      c.fillText(s, this.X(x) + (o.dx || 0), this.Y(y) + (o.dy || 0));
    }
    arrow(x1, y1, x2, y2, color, w = 2.5, head = 9) {
      const c = this.ctx;
      const X1 = this.X(x1), Y1 = this.Y(y1), X2 = this.X(x2), Y2 = this.Y(y2);
      const a = Math.atan2(Y2 - Y1, X2 - X1);
      c.strokeStyle = color; c.fillStyle = color; c.lineWidth = w;
      c.beginPath(); c.moveTo(X1, Y1); c.lineTo(X2 - Math.cos(a) * head * 0.6, Y2 - Math.sin(a) * head * 0.6); c.stroke();
      c.beginPath();
      c.moveTo(X2, Y2);
      c.lineTo(X2 - head * Math.cos(a - 0.42), Y2 - head * Math.sin(a - 0.42));
      c.lineTo(X2 - head * Math.cos(a + 0.42), Y2 - head * Math.sin(a + 0.42));
      c.closePath(); c.fill();
    }
    handle(x, y, color, r = 8) {
      this.dot(x, y, r + 4, U.rgba("cut", 0.18));
      this.dot(x, y, r, color || U.col("cut"), U.col("bg"), 2);
    }
    /* Boundary heatmap: f(x,y) -> probability of class 1. */
    heat(f, res = 48, alpha = 0.42) {
      const c = this.ctx, o = this.o;
      if (!this._hc) { this._hc = document.createElement("canvas"); }
      const hc = this._hc;
      const rx = res, ry = Math.max(8, Math.round(res * (this.H / this.W)));
      if (hc.width !== rx || hc.height !== ry) { hc.width = rx; hc.height = ry; this._img = null; }
      const hx = hc.getContext("2d");
      const img = this._img || (this._img = hx.createImageData(rx, ry));
      const A = U.rgb("a"), B = U.rgb("b"), P = U.rgb("panel2");
      for (let j = 0; j < ry; j++) {
        const y = this.wy(((j + 0.5) / ry) * this.H);
        for (let i = 0; i < rx; i++) {
          const x = this.wx(((i + 0.5) / rx) * this.W);
          let p = f(x, y);
          if (!isFinite(p)) p = 0.5;
          const t = Math.abs(p - 0.5) * 2, C = p > 0.5 ? B : A;
          const k = (j * rx + i) * 4, m = alpha * (0.25 + 0.75 * t);
          img.data[k] = P[0] + (C[0] - P[0]) * m;
          img.data[k + 1] = P[1] + (C[1] - P[1]) * m;
          img.data[k + 2] = P[2] + (C[2] - P[2]) * m;
          img.data[k + 3] = 255;
        }
      }
      hx.putImageData(img, 0, 0);
      c.imageSmoothingEnabled = true;
      c.drawImage(hc, 0, 0, this.W, this.H);
    }
    /* contour at p = 0.5 via marching squares, drawn as small segments */
    contour(f, res = 60, color, w = 2) {
      const o = this.o, c = this.ctx;
      const dx = (o.xmax - o.xmin) / res, dy = (o.ymax - o.ymin) / res;
      const v = [];
      for (let j = 0; j <= res; j++) { v.push([]); for (let i = 0; i <= res; i++) v[j].push(f(o.xmin + i * dx, o.ymin + j * dy) - 0.5); }
      c.strokeStyle = color || U.col("cut"); c.lineWidth = w; c.beginPath();
      const ip = (a, b) => a / (a - b);
      for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
        const a = v[j][i], b = v[j][i + 1], cc = v[j + 1][i + 1], d = v[j + 1][i];
        const pts = [];
        if ((a > 0) !== (b > 0)) pts.push([i + ip(a, b), j]);
        if ((b > 0) !== (cc > 0)) pts.push([i + 1, j + ip(b, cc)]);
        if ((cc > 0) !== (d > 0)) pts.push([i + 1 - ip(cc, d), j + 1]);
        if ((d > 0) !== (a > 0)) pts.push([i, j + 1 - ip(d, a)]);
        for (let k = 0; k + 1 < pts.length; k += 2) {
          c.moveTo(this.X(o.xmin + pts[k][0] * dx), this.Y(o.ymin + pts[k][1] * dy));
          c.lineTo(this.X(o.xmin + pts[k + 1][0] * dx), this.Y(o.ymin + pts[k + 1][1] * dy));
        }
      }
      c.stroke();
    }
    /* infinite line a*x + b*y + c = 0 clipped to the view */
    implicitLine(a, b, cc, color, w = 2.5, dash) {
      const o = this.o, pts = [];
      if (Math.abs(b) > 1e-9) {
        for (const x of [o.xmin - 5, o.xmax + 5]) pts.push([x, -(a * x + cc) / b]);
      } else if (Math.abs(a) > 1e-9) {
        for (const y of [o.ymin - 5, o.ymax + 5]) pts.push([-cc / a, y]);
      }
      if (pts.length === 2) this.line(pts[0][0], pts[0][1], pts[1][0], pts[1][1], color, w, dash);
    }
    /* shade the side where a*x + b*y + c > 0 */
    halfPlane(a, b, cc, fill) {
      const o = this.o, c = this.ctx, poly = [];
      const corners = [[o.xmin, o.ymin], [o.xmax, o.ymin], [o.xmax, o.ymax], [o.xmin, o.ymax]];
      for (let i = 0; i < 4; i++) {
        const p = corners[i], q = corners[(i + 1) % 4];
        const vp = a * p[0] + b * p[1] + cc, vq = a * q[0] + b * q[1] + cc;
        if (vp >= 0) poly.push(p);
        if ((vp >= 0) !== (vq >= 0)) { const t = vp / (vp - vq); poly.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
      }
      if (poly.length < 3) return;
      c.fillStyle = fill; c.beginPath();
      poly.forEach((p, i) => (i ? c.lineTo(this.X(p[0]), this.Y(p[1])) : c.moveTo(this.X(p[0]), this.Y(p[1]))));
      c.closePath(); c.fill();
    }
  }
  Plot.all = new Set();
  Plot.redrawAll = () => { for (const p of Plot.all) { if (p.wrap.isConnected) p.redraw(); else Plot.all.delete(p); } };

  /* Simple multi-series line chart (loss curves, gradient bars). */
  class Chart {
    constructor(parent, o = {}) {
      this.o = Object.assign({ height: 150, series: [{ name: "loss", color: "cut" }], ymin: 0, ymax: null, title: "", xlabel: "step", log: false, marker: null }, o);
      this.data = this.o.series.map(() => []);
      this.wrap = U.h("div.chart");
      if (this.o.title) this.wrap.appendChild(U.h("div.chart-title", this.o.title));
      this.legend = U.h("div.chart-legend");
      this.o.series.forEach((s) => this.legend.appendChild(U.h("span", U.h("i", { style: { background: "var(--" + s.color + ")" } }), s.name)));
      if (this.o.series.length > 1) this.wrap.appendChild(this.legend);
      this.cv = U.h("canvas");
      this.wrap.appendChild(this.cv);
      parent.appendChild(this.wrap);
      this.ctx = this.cv.getContext("2d");
      this.ro = new ResizeObserver(() => this.draw());
      this.ro.observe(this.wrap);
      if (o.onClick) {
        this.cv.style.cursor = "crosshair";
        this.cv.addEventListener("click", (e) => {
          const r = this.cv.getBoundingClientRect();
          const n = Math.max(...this.data.map((d) => d.length));
          const x = (e.clientX - r.left - 34) / (r.width - 42);
          o.onClick(Math.round(U.clamp(x, 0, 1) * Math.max(0, n - 1)));
        });
      }
      NQ.Plot.all.add({ wrap: this.wrap, redraw: () => this.draw() });
    }
    push(...vals) { vals.forEach((v, i) => this.data[i] && this.data[i].push(v)); }
    clear() { this.data = this.o.series.map(() => []); this.draw(); }
    draw() {
      const w = Math.max(200, this.wrap.clientWidth), h = this.o.height;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (this.cv.width !== Math.round(w * dpr) || this.cv.height !== Math.round(h * dpr)) {
        this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
        this.cv.style.width = w + "px"; this.cv.style.height = h + "px";
      }
      const c = this.ctx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      const L = 34, R = 8, T = 8, B = 18;
      const n = Math.max(2, ...this.data.map((d) => d.length));
      const tf = (v) => (this.o.log ? Math.log10(Math.max(1e-8, v)) : v);
      let lo = this.o.log ? Infinity : this.o.ymin, hi = this.o.ymax == null ? -Infinity : tf(this.o.ymax);
      for (const d of this.data) for (const v of d) {
        if (!isFinite(v)) continue;
        if (this.o.ymax == null) hi = Math.max(hi, tf(v));
        if (this.o.log) lo = Math.min(lo, tf(v));
      }
      if (!isFinite(hi)) hi = 1;
      if (!isFinite(lo)) lo = 0;
      if (hi - lo < 1e-9) hi = lo + 1;
      const X = (i) => L + (i / (n - 1)) * (w - L - R);
      const Y = (v) => T + (1 - (U.clamp(tf(v), lo, hi) - lo) / (hi - lo)) * (h - T - B);
      c.strokeStyle = U.col("grid"); c.lineWidth = 1;
      c.beginPath(); c.moveTo(L, T); c.lineTo(L, h - B); c.lineTo(w - R, h - B); c.stroke();
      c.fillStyle = U.col("muted"); c.font = "10px JetBrains Mono, monospace"; c.textAlign = "right"; c.textBaseline = "middle";
      const lab = (v) => (this.o.log ? "1e" + Math.round(v) : Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(2));
      c.fillText(lab(hi), L - 4, T + 4); c.fillText(lab(lo), L - 4, h - B);
      c.textAlign = "center"; c.textBaseline = "bottom";
      c.fillText(this.o.xlabelFn ? this.o.xlabelFn() : this.o.xlabel + " " + Math.max(0, ...this.data.map((d) => d.length - 1)), (L + w - R) / 2, h);
      if (this.o.marker != null) {
        c.strokeStyle = U.col("cut"); c.setLineDash([4, 4]);
        c.beginPath(); c.moveTo(X(this.o.marker), T); c.lineTo(X(this.o.marker), h - B); c.stroke(); c.setLineDash([]);
      }
      if (this.o.marker2 != null) {
        c.strokeStyle = U.col("ceil"); c.setLineDash([2, 3]);
        c.beginPath(); c.moveTo(X(this.o.marker2), T); c.lineTo(X(this.o.marker2), h - B); c.stroke(); c.setLineDash([]);
      }
      this.data.forEach((d, si) => {
        if (!d.length) return;
        c.strokeStyle = U.col(this.o.series[si].color); c.lineWidth = 2; c.beginPath();
        let started = false;
        d.forEach((v, i) => {
          if (!isFinite(v)) return;
          if (!started) { c.moveTo(X(i), Y(v)); started = true; } else c.lineTo(X(i), Y(v));
        });
        c.stroke();
      });
    }
  }

  NQ.Plot = Plot;
  NQ.Chart = Chart;
})(window.NQ);
