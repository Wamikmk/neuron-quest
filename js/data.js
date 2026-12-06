/* Neuron Quest: seeded toy datasets. Coordinates live in [-1, 1] x [-1, 1].
   Label 0 = cyan team (A), label 1 = amber team (B). */
(function (NQ) {
  const U = NQ.U;
  const D = (NQ.Data = {});

  function pack(pts) { return { X: pts.map((p) => [p[0], p[1]]), Y: pts.map((p) => p[2]) }; }

  D.blobs = (n = 80, seed = 3, sd = 0.22) => {
    const r = U.rng(seed), pts = [];
    for (let i = 0; i < n; i++) {
      const c = i % 2;
      const cx = c ? 0.45 : -0.4, cy = c ? -0.35 : 0.4;
      pts.push([U.clamp(cx + r.normal() * sd, -0.98, 0.98), U.clamp(cy + r.normal() * sd, -0.98, 0.98), c]);
    }
    return pack(pts);
  };

  /* XOR: cyan in (+,+) and (-,-), amber in (+,-) and (-,+). Tight clusters so the
     single-line ceiling is exactly 75% (proven in tests/verify.js). */
  D.xor = (perCluster = 10, seed = 11, sd = 0.11) => {
    const r = U.rng(seed), pts = [];
    const C = [[0.5, 0.5, 0], [-0.5, -0.5, 0], [0.5, -0.5, 1], [-0.5, 0.5, 1]];
    for (const [cx, cy, c] of C)
      for (let i = 0; i < perCluster; i++)
        pts.push([U.clamp(cx + r.normal() * sd, -0.95, 0.95), U.clamp(cy + r.normal() * sd, -0.95, 0.95), c]);
    return pack(r.shuffle(pts));
  };

  /* Noisy XOR spread over the whole square (for the playground). */
  D.xorWide = (n = 200, seed = 5) => {
    const r = U.rng(seed), pts = [];
    for (let i = 0; i < n; i++) {
      let x = r() * 2 - 1, y = r() * 2 - 1;
      if (Math.abs(x) < 0.08) x += x < 0 ? -0.08 : 0.08;
      if (Math.abs(y) < 0.08) y += y < 0 ? -0.08 : 0.08;
      pts.push([x, y, x * y < 0 ? 1 : 0]);
    }
    return pack(pts);
  };

  D.circles = (n = 200, seed = 7, noise = 0.06) => {
    const r = U.rng(seed), pts = [];
    for (let i = 0; i < n; i++) {
      const c = i % 2;
      const rad = c ? 0.68 + r() * 0.27 : r() * 0.4;
      const t = r() * Math.PI * 2;
      pts.push([rad * Math.cos(t) + r.normal() * noise, rad * Math.sin(t) + r.normal() * noise, c]);
    }
    return pack(pts);
  };

  D.spiral = (n = 240, seed = 9, noise = 0.04) => {
    const r = U.rng(seed), pts = [];
    for (let i = 0; i < n; i++) {
      const c = i % 2, k = Math.floor(i / 2) / (n / 2);
      const rad = 0.08 + k * 0.85, t = k * 3.2 * Math.PI + c * Math.PI;
      pts.push([rad * Math.cos(t) + r.normal() * noise, rad * Math.sin(t) + r.normal() * noise, c]);
    }
    return pack(pts);
  };

  /* Overfitting world: the true boundary is a gentle curve, labels flip with 15% noise. */
  D.curvy = (n, seed, flip = 0.15) => {
    const r = U.rng(seed), pts = [];
    for (let i = 0; i < n; i++) {
      const x = r() * 2 - 1, y = r() * 2 - 1;
      let c = y > 0.35 * Math.sin(2.2 * x) ? 1 : 0;
      if (r() < flip) c = 1 - c;
      pts.push([x, y, c]);
    }
    return pack(pts);
  };

  /* Level 1 regression: hours studied (0..10) vs score (0..100) scaled to small numbers. */
  D.line = (n = 12, seed = 21) => {
    const r = U.rng(seed), pts = [];
    for (let i = 0; i < n; i++) {
      const x = 0.4 + (i / (n - 1)) * 4.4 + r.normal() * 0.12;
      pts.push([x, 0.9 * x + 1.2 + r.normal() * 0.45]);
    }
    return pts;
  };

  D.byName = (name, seed) => {
    switch (name) {
      case "blobs": return D.blobs(160, seed || 3);
      case "xor": return D.xorWide(200, seed || 5);
      case "circles": return D.circles(220, seed || 7);
      case "spiral": return D.spiral(260, seed || 9);
      default: return D.blobs(160, seed || 3);
    }
  };

  D.split = (data, frac, seed = 1) => {
    const r = U.rng(seed);
    const idx = r.shuffle(data.X.map((_, i) => i));
    const k = Math.round(idx.length * frac);
    const take = (ids) => ({ X: ids.map((i) => data.X[i]), Y: ids.map((i) => data.Y[i]) });
    return { train: take(idx.slice(0, k)), test: take(idx.slice(k)) };
  };

  /* Digits (sklearn load_digits): 1797 images of 8x8, values 0..16. */
  D.digits = () => {
    if (D._digits) return D._digits;
    const rows = (window.NQ_DIGITS || "").split("|");
    const X = [], Y = [];
    for (const row of rows) {
      if (row.length < 65) continue;
      const x = new Array(64);
      for (let i = 0; i < 64; i++) x[i] = parseInt(row[i], 17) / 16;
      X.push(x);
      Y.push(+row[64]);
    }
    const k = 1500;
    return (D._digits = { train: { X: X.slice(0, k), Y: Y.slice(0, k) }, test: { X: X.slice(k), Y: Y.slice(k) } });
  };

  /* Exact best accuracy of ONE straight line on a 2D dataset, by brute force:
     every direction (0.25 degree steps) times every threshold between projected points. */
  D.bestLine = (X, Y, steps = 1440) => {
    let best = 0;
    const n = X.length;
    for (let s = 0; s < steps; s++) {
      const t = (s / steps) * Math.PI; /* both sides are tried, so half a turn is enough */
      const c = Math.cos(t), si = Math.sin(t);
      const pr = X.map((p, i) => [p[0] * c + p[1] * si, Y[i]]).sort((a, b) => a[0] - b[0]);
      let ones = 0;
      for (const p of pr) ones += p[1];
      /* threshold before index k: left side predicted 0, right side 1 (and flipped) */
      let left1 = 0;
      for (let k = 0; k <= n; k++) {
        const left0 = k - left1;
        const right1 = ones - left1;
        const correct = left0 + right1;
        best = Math.max(best, correct, n - correct);
        if (k < n) left1 += pr[k][1];
      }
    }
    return best / n;
  };
})(window.NQ);
