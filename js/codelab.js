/* Neuron Quest: Code Lab. The learner writes the network in JavaScript; hidden tests run in a Web Worker. */
(function (NQ) {
  const U = NQ.U, h = U.h, UI = NQ.UI, D = NQ.Data;

  const TASKS = [
    {
      id: "sigmoid", title: "1. sigmoid", names: ["sigmoid"],
      brief: "Write $\\sigma(z) = \\dfrac{1}{1+e^{-z}}$. Use <code>Math.exp</code>.",
      starter: "function sigmoid(z) {\n  // return a number between 0 and 1\n  \n}\n",
      hints: ["Math.exp(-z) gives e to the power -z.", "Add 1 to it, then divide 1 by the result.", "return 1 / (1 + Math.exp(-z));"],
      solution: "function sigmoid(z) {\n  return 1 / (1 + Math.exp(-z));\n}\n",
    },
    {
      id: "neuron", title: "2. neuron", names: ["neuron"],
      brief: "Write <code>neuron(x, w, b)</code>: x and w are arrays of the same length. Return $\\sigma(\\mathbf w\\cdot\\mathbf x + b)$. You may call your <code>sigmoid</code>.",
      starter: "function neuron(x, w, b) {\n  let z = b;\n  // add w[i] * x[i] for every i\n  \n  return sigmoid(z);\n}\n",
      hints: ["Loop i from 0 to x.length - 1.", "Inside the loop: z += w[i] * x[i];", "for (let i = 0; i < x.length; i++) z += w[i] * x[i];"],
      solution: "function neuron(x, w, b) {\n  let z = b;\n  for (let i = 0; i < x.length; i++) z += w[i] * x[i];\n  return sigmoid(z);\n}\n",
    },
    {
      id: "logLoss", title: "3. logLoss", names: ["logLoss"],
      brief: "Write <code>logLoss(p, y)</code> $= -[\\,y\\ln p + (1-y)\\ln(1-p)\\,]$. y is 0 or 1. Use <code>Math.log</code> (natural log). Guard against $\\ln 0$ by adding <code>1e-12</code> inside each log.",
      starter: "function logLoss(p, y) {\n  \n}\n",
      hints: ["Two terms: y * Math.log(p + 1e-12) and (1 - y) * Math.log(1 - p + 1e-12).", "Add them, then put a minus sign in front.", "return -(y * Math.log(p + 1e-12) + (1 - y) * Math.log(1 - p + 1e-12));"],
      solution: "function logLoss(p, y) {\n  return -(y * Math.log(p + 1e-12) + (1 - y) * Math.log(1 - p + 1e-12));\n}\n",
    },
    {
      id: "neuronGrad", title: "4. neuronGrad", names: ["neuronGrad"],
      brief: "Write <code>neuronGrad(x, y, w, b)</code> returning <code>{ dw, db }</code>: the gradient of the log loss for one example. From Level 5: $\\partial L/\\partial w_i = (p - y)\\,x_i$ and $\\partial L/\\partial b = p - y$.",
      starter: "function neuronGrad(x, y, w, b) {\n  const p = neuron(x, w, b);\n  const err = p - y;\n  const dw = [];\n  // fill dw\n  \n  return { dw, db: err };\n}\n",
      hints: ["dw has the same length as x.", "dw[i] = err * x[i]", "for (let i = 0; i < x.length; i++) dw.push(err * x[i]);"],
      solution: "function neuronGrad(x, y, w, b) {\n  const p = neuron(x, w, b);\n  const err = p - y;\n  const dw = [];\n  for (let i = 0; i < x.length; i++) dw.push(err * x[i]);\n  return { dw, db: err };\n}\n",
    },
    {
      id: "forward", title: "5. forward", names: ["forward"],
      brief: "A 2-layer net: <code>net = { W1, b1, w2, b2 }</code>. W1 is an array of H rows, each a 2-long array. b1 and w2 have length H, b2 is a number. Hidden layer uses <code>Math.tanh</code>, output uses sigmoid. Return <code>{ h, p }</code>: $h_j = \\tanh(W1_j\\cdot x + b1_j)$, $p = \\sigma(\\mathbf w_2\\cdot\\mathbf h + b_2)$.",
      starter: "function forward(net, x) {\n  const h = [];\n  for (let j = 0; j < net.W1.length; j++) {\n    // compute hidden neuron j\n    \n  }\n  let z2 = net.b2;\n  // add the output neuron's weighted sum\n  \n  return { h, p: sigmoid(z2) };\n}\n",
      hints: ["Hidden neuron j: z = net.b1[j] + net.W1[j][0]*x[0] + net.W1[j][1]*x[1]; then h.push(Math.tanh(z)).", "Output: for each j, z2 += net.w2[j] * h[j].", "Check that you used tanh for the hidden layer and sigmoid only at the output."],
      solution: "function forward(net, x) {\n  const h = [];\n  for (let j = 0; j < net.W1.length; j++) {\n    let z = net.b1[j];\n    for (let i = 0; i < x.length; i++) z += net.W1[j][i] * x[i];\n    h.push(Math.tanh(z));\n  }\n  let z2 = net.b2;\n  for (let j = 0; j < h.length; j++) z2 += net.w2[j] * h[j];\n  return { h, p: sigmoid(z2) };\n}\n",
    },
    {
      id: "backward", title: "6. backward", names: ["backward"],
      brief: "Backprop for one example. Return <code>{ dW1, db1, dw2, db2 }</code>, same shapes as the net. The tape from Level 9: $\\delta_2 = p - y$; $\\partial w_{2,j} = \\delta_2 h_j$; $\\partial b_2 = \\delta_2$; blame into hidden $j$: $\\delta_2 w_{2,j}$; through tanh multiply by $1 - h_j^2$; then $\\partial W1_{j,i} = \\delta_{1,j}\\,x_i$, $\\partial b1_j = \\delta_{1,j}$.",
      starter: "function backward(net, x, y) {\n  const { h, p } = forward(net, x);\n  const d2 = p - y;\n  const dw2 = [], db1 = [], dW1 = [];\n  for (let j = 0; j < h.length; j++) {\n    dw2.push(d2 * h[j]);\n    // blame for hidden neuron j, through tanh\n    const d1 = 0; // fix me\n    db1.push(d1);\n    dW1.push([d1 * x[0], d1 * x[1]]);\n  }\n  return { dW1, db1, dw2, db2: d2 };\n}\n",
      hints: ["Blame arriving at h[j] is d2 * net.w2[j] (step 4 of the tape).", "tanh's slope, written with its output: 1 - h[j] * h[j].", "const d1 = d2 * net.w2[j] * (1 - h[j] * h[j]);"],
      solution: "function backward(net, x, y) {\n  const { h, p } = forward(net, x);\n  const d2 = p - y;\n  const dw2 = [], db1 = [], dW1 = [];\n  for (let j = 0; j < h.length; j++) {\n    dw2.push(d2 * h[j]);\n    const d1 = d2 * net.w2[j] * (1 - h[j] * h[j]);\n    db1.push(d1);\n    dW1.push([d1 * x[0], d1 * x[1]]);\n  }\n  return { dW1, db1, dw2, db2: d2 };\n}\n",
    },
    {
      id: "train", title: "7. train", names: ["train"],
      brief: "The loop. <code>train(X, Y, H, steps, lr, rand)</code>: build a net with H hidden neurons, weights from <code>(rand() - 0.5)</code> (rand is a seeded random function, given), biases 0. Each step: average <code>backward</code> over all examples, then subtract <code>lr</code> × average from every parameter. Return the net. The tests train it on XOR clusters with your own functions.",
      starter: "function train(X, Y, H, steps, lr, rand) {\n  const net = {\n    W1: Array.from({ length: H }, () => [rand() - 0.5, rand() - 0.5]),\n    b1: new Array(H).fill(0),\n    w2: Array.from({ length: H }, () => rand() - 0.5),\n    b2: 0,\n  };\n  const n = X.length;\n  for (let s = 0; s < steps; s++) {\n    // 1. sum gradients over all examples using backward(net, X[k], Y[k])\n    // 2. divide by n\n    // 3. update: param -= lr * grad\n    \n  }\n  return net;\n}\n",
      hints: [
        "Start each step with zeroed accumulators of the same shapes: gW1 (H rows of 2), gb1 (H), gw2 (H), gb2 = 0.",
        "For each example k: const g = backward(net, X[k], Y[k]); then add g.dW1[j][i] into gW1[j][i], and so on.",
        "After the sum: net.W1[j][i] -= lr * gW1[j][i] / n; same for b1, w2, b2. All four parameter groups must be updated.",
      ],
      solution: "function train(X, Y, H, steps, lr, rand) {\n  const net = {\n    W1: Array.from({ length: H }, () => [rand() - 0.5, rand() - 0.5]),\n    b1: new Array(H).fill(0),\n    w2: Array.from({ length: H }, () => rand() - 0.5),\n    b2: 0,\n  };\n  const n = X.length;\n  for (let s = 0; s < steps; s++) {\n    const gW1 = net.W1.map(() => [0, 0]), gb1 = new Array(H).fill(0), gw2 = new Array(H).fill(0);\n    let gb2 = 0;\n    for (let k = 0; k < n; k++) {\n      const g = backward(net, X[k], Y[k]);\n      for (let j = 0; j < H; j++) {\n        gW1[j][0] += g.dW1[j][0]; gW1[j][1] += g.dW1[j][1];\n        gb1[j] += g.db1[j]; gw2[j] += g.dw2[j];\n      }\n      gb2 += g.db2;\n    }\n    for (let j = 0; j < H; j++) {\n      net.W1[j][0] -= lr * gW1[j][0] / n; net.W1[j][1] -= lr * gW1[j][1] / n;\n      net.b1[j] -= lr * gb1[j] / n; net.w2[j] -= lr * gw2[j] / n;\n    }\n    net.b2 -= lr * gb2 / n;\n  }\n  return net;\n}\n",
    },
  ];

  /* The worker: reference implementations + tests. Runs user code in isolation with a timeout. */
  const WORKER = `
  const R = {
    sigmoid: (z) => 1 / (1 + Math.exp(-z)),
    neuron(x, w, b) { let z = b; for (let i = 0; i < x.length; i++) z += w[i] * x[i]; return R.sigmoid(z); },
    logLoss: (p, y) => -(y * Math.log(p + 1e-12) + (1 - y) * Math.log(1 - p + 1e-12)),
    forward(net, x) { const h = net.W1.map((r, j) => Math.tanh(net.b1[j] + r[0] * x[0] + r[1] * x[1])); let z = net.b2; h.forEach((v, j) => (z += net.w2[j] * v)); return { h, p: R.sigmoid(z) }; },
  };
  function rng(s) { return function () { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const near = (a, b, tol = 1e-6) => typeof a === "number" && isFinite(a) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
  const fmt = (v) => (typeof v === "number" ? +v.toFixed(6) : JSON.stringify(v));
  function randNet(r, H) { return { W1: Array.from({ length: H }, () => [r() * 2 - 1, r() * 2 - 1]), b1: Array.from({ length: H }, () => r() - 0.5), w2: Array.from({ length: H }, () => r() * 2 - 1), b2: r() - 0.5 }; }
  const TESTS = {
    sigmoid(api, out) {
      const f = api.sigmoid; if (typeof f !== "function") return out.push([false, "sigmoid is not defined as a function"]);
      for (const z of [0, 2, -3.5, 10, -0.25]) { const v = f(z); out.push([near(v, R.sigmoid(z)), "sigmoid(" + z + ") = " + fmt(v) + (near(v, R.sigmoid(z)) ? "" : "   expected " + fmt(R.sigmoid(z)))]); }
      const v = f(-800); out.push([v === 0 || near(v, 0, 1e-12), "sigmoid(-800) stays finite: " + fmt(v)]);
    },
    neuron(api, out) {
      const f = api.neuron; if (typeof f !== "function") return out.push([false, "neuron is not defined"]);
      const r = rng(7);
      for (let t = 0; t < 4; t++) { const n = 1 + Math.floor(r() * 4), x = Array.from({ length: n }, () => r() * 4 - 2), w = Array.from({ length: n }, () => r() * 4 - 2), b = r() * 2 - 1; const v = f(x, w, b), e = R.neuron(x, w, b); out.push([near(v, e), "neuron with " + n + " inputs = " + fmt(v) + (near(v, e) ? "" : "   expected " + fmt(e))]); }
    },
    logLoss(api, out) {
      const f = api.logLoss; if (typeof f !== "function") return out.push([false, "logLoss is not defined"]);
      for (const [p, y] of [[0.9, 1], [0.9, 0], [0.5, 1], [0.01, 1], [0.2, 0]]) { const v = f(p, y), e = R.logLoss(p, y); out.push([near(v, e), "logLoss(" + p + ", " + y + ") = " + fmt(v) + (near(v, e) ? "" : "   expected " + fmt(e))]); }
      const v = f(0, 1); out.push([isFinite(v), "logLoss(0, 1) is finite (guarded): " + fmt(v)]);
    },
    neuronGrad(api, out) {
      const f = api.neuronGrad; if (typeof f !== "function") return out.push([false, "neuronGrad is not defined"]);
      const r = rng(11);
      for (let t = 0; t < 4; t++) {
        const x = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1], w = [r() - 0.5, r() - 0.5, r() - 0.5], b = r() - 0.5, y = t % 2;
        const g = f(x, y, w, b); const e = 1e-5;
        const num = x.map((_, i) => { const wp = w.slice(), wm = w.slice(); wp[i] += e; wm[i] -= e; return (R.logLoss(R.neuron(x, wp, b), y) - R.logLoss(R.neuron(x, wm, b), y)) / (2 * e); });
        const ok = g && Array.isArray(g.dw) && g.dw.length === 3 && g.dw.every((v, i) => near(v, num[i], 1e-4));
        out.push([ok, "case " + (t + 1) + ": dw matches the gradient check" + (ok ? "" : "   got " + fmt(g && g.dw) + " expected " + fmt(num))]);
        const nb = (R.logLoss(R.neuron(x, w, b + e), y) - R.logLoss(R.neuron(x, w, b - e), y)) / (2 * e);
        out.push([g && near(g.db, nb, 1e-4), "case " + (t + 1) + ": db matches"]);
      }
    },
    forward(api, out) {
      const f = api.forward; if (typeof f !== "function") return out.push([false, "forward is not defined"]);
      const r = rng(5);
      for (let t = 0; t < 4; t++) {
        const H = 2 + t, net = randNet(r, H), x = [r() * 2 - 1, r() * 2 - 1];
        const g = f(net, x), e = R.forward(net, x);
        const okH = g && Array.isArray(g.h) && g.h.length === H && g.h.every((v, j) => near(v, e.h[j]));
        out.push([okH, "H=" + H + ": hidden values" + (okH ? " match" : "   got " + fmt(g && g.h) + " expected " + fmt(e.h))]);
        out.push([g && near(g.p, e.p), "H=" + H + ": output p = " + fmt(g && g.p) + (g && near(g.p, e.p) ? "" : "   expected " + fmt(e.p))]);
      }
    },
    backward(api, out) {
      const f = api.backward; if (typeof f !== "function") return out.push([false, "backward is not defined"]);
      const r = rng(9), e = 1e-5;
      for (let t = 0; t < 3; t++) {
        const H = 3, net = randNet(r, H), x = [r() * 2 - 1, r() * 2 - 1], y = t % 2;
        const g = f(net, x, y);
        const L = (n) => R.logLoss(R.forward(n, x).p, y);
        const bump = (fn) => { const a = JSON.parse(JSON.stringify(net)), b = JSON.parse(JSON.stringify(net)); fn(a, e); fn(b, -e); return (L(a) - L(b)) / (2 * e); };
        let ok = !!g, worst = "";
        const chk = (name, got, num) => { if (!near(got, num, 1e-4)) { ok = false; worst = worst || name + ": got " + fmt(got) + ", gradient check says " + fmt(num); } };
        for (let j = 0; j < H && g; j++) {
          chk("dw2[" + j + "]", g.dw2 && g.dw2[j], bump((n, d) => (n.w2[j] += d)));
          chk("db1[" + j + "]", g.db1 && g.db1[j], bump((n, d) => (n.b1[j] += d)));
          for (let i = 0; i < 2; i++) chk("dW1[" + j + "][" + i + "]", g.dW1 && g.dW1[j] && g.dW1[j][i], bump((n, d) => (n.W1[j][i] += d)));
        }
        if (g) chk("db2", g.db2, bump((n, d) => (n.b2 += d)));
        out.push([ok, "case " + (t + 1) + ": all 13 gradients pass the gradient check" + (ok ? "" : "   first mismatch " + worst)]);
      }
    },
    train(api, out, extra) {
      const f = api.train; if (typeof f !== "function") return out.push([false, "train is not defined"]);
      const { X, Y } = extra.xor;
      const net = f(X, Y, 3, 1500, 1.0, rng(3));
      if (!net || !net.W1) return out.push([false, "train must return the net"]);
      const fw = api.forward || R.forward;
      let c = 0, L = 0;
      X.forEach((x, k) => { const p = fw(net, x).p; if ((p >= 0.5 ? 1 : 0) === Y[k]) c++; L += R.logLoss(p, Y[k]); });
      const acc = c / X.length;
      out.push([acc >= 0.95, "trained on XOR clusters: accuracy " + (acc * 100).toFixed(1) + "% (need 95%)"]);
      out.push([L / X.length < 0.2, "final average loss " + (L / X.length).toFixed(4) + " (need < 0.2)"]);
      const grid = [];
      for (let j = 0; j < 30; j++) for (let i = 0; i < 30; i++) grid.push(fw(net, [-1 + (2 * (i + 0.5)) / 30, 1 - (2 * (j + 0.5)) / 30]).p);
      out.grid = grid;
    },
  };
  onmessage = (e) => {
    const { code, task, names, extra } = e.data;
    const out = [];
    try {
      const api = new Function(code + "\\n;return {" + names.map((n) => n + ": typeof " + n + " !== 'undefined' ? " + n + " : undefined").join(",") + "};")();
      TESTS[task](api, out, extra);
      postMessage({ ok: true, results: out, grid: out.grid });
    } catch (err) {
      postMessage({ ok: false, error: String(err && err.message || err) });
    }
  };`;

  let workerURL = null;
  function runTests(code, task, extra) {
    return new Promise((resolve) => {
      if (!workerURL) workerURL = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));
      let w;
      try { w = new Worker(workerURL); } catch (e) { return resolve({ ok: false, error: "Web Workers are blocked here: " + e.message }); }
      const timer = setTimeout(() => { w.terminate(); resolve({ ok: false, error: "Timed out after 6 seconds. Is there an infinite loop?" }); }, 6000);
      w.onmessage = (e) => { clearTimeout(timer); w.terminate(); resolve(e.data); };
      w.onerror = (e) => { clearTimeout(timer); w.terminate(); resolve({ ok: false, error: e.message || "error" }); };
      w.postMessage({ code, task: task.id, names: TASKS.flatMap((t) => t.names), extra });
    });
  }

  const PY = `"""
Neuron Quest take-home: a neural network from scratch in NumPy.
Fill in every TODO, then run:  python nn_from_scratch.py
Every function is checked against finite differences, the same gradient check you used in Level 9.
"""
import numpy as np

def sigmoid(z):
    # TODO: 1 / (1 + e^-z), elementwise
    raise NotImplementedError

def forward(params, X):
    """X: (n, 2). Hidden layer tanh, output sigmoid.
    params: W1 (H, 2), b1 (H,), w2 (H,), b2 (scalar)
    returns H_act (n, H), p (n,)"""
    W1, b1, w2, b2 = params["W1"], params["b1"], params["w2"], params["b2"]
    # TODO: Z1 = X @ W1.T + b1 ; H_act = tanh(Z1) ; p = sigmoid(H_act @ w2 + b2)
    raise NotImplementedError

def loss(p, y):
    eps = 1e-12
    return -np.mean(y * np.log(p + eps) + (1 - y) * np.log(1 - p + eps))

def backward(params, X, y):
    """Average gradients over the batch. Same tape as Level 9, in matrix form."""
    n = X.shape[0]
    H_act, p = forward(params, X)
    d2 = (p - y) / n                       # (n,)   dL/dz2 for each example, averaged
    # TODO: dw2 = H_act.T @ d2 ; db2 = d2.sum()
    # TODO: d1 = np.outer(d2, params["w2"]) * (1 - H_act**2)   # (n, H) blame through tanh
    # TODO: dW1 = d1.T @ X ; db1 = d1.sum(axis=0)
    raise NotImplementedError

def train(X, y, H=3, steps=2000, lr=1.0, seed=0):
    rng = np.random.default_rng(seed)
    params = {"W1": rng.normal(0, 0.7, (H, 2)), "b1": np.zeros(H), "w2": rng.normal(0, 0.7, H), "b2": 0.0}
    for _ in range(steps):
        g = backward(params, X, y)
        # TODO: params[k] -= lr * g[k] for every k
        raise NotImplementedError
    return params

def gradient_check(params, X, y, eps=1e-5):
    g = backward(params, X, y)
    worst = 0.0
    for k in ["W1", "b1", "w2"]:
        it = np.nditer(params[k], flags=["multi_index"])
        for _ in it:
            i = it.multi_index
            old = params[k][i]
            params[k][i] = old + eps; lp = loss(forward(params, X)[1], y)
            params[k][i] = old - eps; lm = loss(forward(params, X)[1], y)
            params[k][i] = old
            worst = max(worst, abs((lp - lm) / (2 * eps) - g[k][i]))
    return worst

if __name__ == "__main__":
    rng = np.random.default_rng(1)
    centers = np.array([[0.5, 0.5], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]])
    labels = np.array([0, 0, 1, 1])
    X = np.vstack([c + 0.11 * rng.normal(size=(10, 2)) for c in centers])
    y = np.repeat(labels, 10).astype(float)

    assert abs(sigmoid(np.array(0.0)) - 0.5) < 1e-12, "sigmoid(0) should be 0.5"
    p0 = {"W1": rng.normal(size=(3, 2)), "b1": rng.normal(size=3), "w2": rng.normal(size=3), "b2": 0.1}
    err = gradient_check(p0, X, y)
    print(f"gradient check, worst error: {err:.2e}")
    assert err < 1e-6, "backward() disagrees with finite differences"

    params = train(X, y)
    acc = np.mean((forward(params, X)[1] >= 0.5) == y)
    print(f"XOR accuracy after training: {acc:.0%}")
    assert acc >= 0.95
    print("All checks passed. You built a neural network from nothing.")
`;

  NQ.CODE_TASKS = TASKS;

  NQ.level({
    id: "code", act: 5, tag: "build", title: "Code Lab",
    blurb: "Write the whole network yourself. Hidden tests check every function.",
    outro: "You wrote a neural network from nothing: sigmoid, a neuron, the loss, its gradient, a forward pass, backprop and the training loop, all verified by gradient checks, and it learned XOR. Take the NumPy version home and do it again in Python.",
    beats: [
      {
        t: "story", label: "Build", title: "From understanding to code",
        body: `<p>Seven small functions, each one a level you have already played. Each is checked by hidden tests with random inputs, and the gradients are checked against finite differences, exactly like Level 9. You cannot pass by guessing outputs.</p>
        <p>The language is JavaScript because it runs right here in the browser. If you know Python it reads almost the same. At the end you can download a NumPy version with the same structure as homework.</p>
        <p>Rules: hints come one at a time. The full solution unlocks only after three failed runs <i>and</i> all three hints. Using it is allowed, and it is recorded in your progress export.</p>`,
      },
      {
        t: "play", label: "Build", title: "Write the network",
        goal: "Pass all 7 tasks",
        mount(el, ctx) {
          const st = (NQ.S.code = NQ.S.code || {});
          const passed = (NQ.S.codePassed = NQ.S.codePassed || {});
          const used = (NQ.S.codeSolutions = NQ.S.codeSolutions || {});
          let cur = TASKS.findIndex((t) => !passed[t.id]);
          if (cur < 0) cur = TASKS.length - 1;
          const tabs = h("div.tasks"), body = h("div");
          el.append(tabs, h("div.spacer"), body);
          const renderTabs = () => {
            tabs.innerHTML = "";
            TASKS.forEach((t, i) => {
              const open = i === 0 || passed[TASKS[i - 1].id];
              const b = h("button" + (i === cur ? ".on" : "") + (passed[t.id] ? ".ok" : ""), (passed[t.id] ? "✓ " : "") + t.title);
              b.disabled = !open;
              b.addEventListener("click", () => { cur = i; renderTabs(); renderTask(); });
              tabs.appendChild(b);
            });
          };
          const renderTask = () => {
            const t = TASKS[cur];
            body.innerHTML = "";
            const runs = { n: (st[t.id + ":runs"] || 0) }, hintN = { n: st[t.id + ":hints"] || 0 };
            const ta = h("textarea", { spellcheck: "false", autocapitalize: "off", autocomplete: "off" });
            ta.value = st[t.id] || t.starter;
            ta.addEventListener("input", () => { st[t.id] = ta.value; NQ.save(); });
            ta.addEventListener("keydown", (e) => {
              if (e.key === "Tab") { e.preventDefault(); const s = ta.selectionStart; ta.value = ta.value.slice(0, s) + "  " + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = s + 2; st[t.id] = ta.value; }
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") run.click();
            });
            const results = h("div.inset.tests", h("span.muted", "Press Run tests (Ctrl+Enter)."));
            const hintBox = h("div.stack");
            const solBtn = UI.btn("Show solution", () => { ta.value = t.solution; st[t.id] = t.solution; used[t.id] = true; NQ.save(); solBtn.disabled = true; U.toast("Solution loaded. Read it line by line before running."); }, "ghost small danger");
            const hintBtn = UI.btn("Hint", () => { if (hintN.n < 3) { hintN.n++; st[t.id + ":hints"] = hintN.n; NQ.save(); showHints(); } }, "ghost small");
            const showHints = () => {
              hintBox.innerHTML = "";
              t.hints.slice(0, hintN.n).forEach((x, i) => hintBox.appendChild(h("div.feedback", { html: "<p><b>Hint " + (i + 1) + ".</b> <code>" + x.replace(/</g, "&lt;") + "</code></p>" })));
              hintBtn.disabled = hintN.n >= 3;
              solBtn.disabled = !(hintN.n >= 3 && runs.n >= 3) || used[t.id];
            };
            const visual = h("div");
            const run = UI.btn("Run tests ▶", async () => {
              run.disabled = true;
              results.innerHTML = "<span class='muted'>running...</span>";
              const prev = TASKS.slice(0, cur).map((x) => st[x.id] || x.solution).join("\n");
              const r = await runTests(prev + "\n" + ta.value, t, { xor: D.xor(10, 11) });
              run.disabled = false;
              runs.n++; st[t.id + ":runs"] = runs.n;
              results.innerHTML = "";
              if (!r.ok) { results.appendChild(h("div.f", "Error: " + r.error)); showHints(); NQ.save(); return; }
              let all = true;
              r.results.forEach(([ok, msg]) => { all = all && ok; results.appendChild(h("div." + (ok ? "p" : "f"), (ok ? "✓ " : "✗ ") + msg)); });
              if (all) {
                if (!passed[t.id]) { passed[t.id] = true; NQ.xp(15); NQ.logEvent("code", { task: t.id, runs: runs.n, solution: !!used[t.id] }); }
                results.appendChild(h("div.p", { style: { marginTop: "6px", fontWeight: 600 } }, "All tests pass." + (cur < TASKS.length - 1 ? " Next task unlocked." : "")));
                if (r.grid) showGrid(visual, r.grid);
                renderTabs();
                if (TASKS.every((x) => passed[x.id])) ctx.done("All 7 functions written and verified");
              }
              NQ.save();
              showHints();
            }, "primary");
            body.append(
              h("h3", t.title), h("div.prose", { html: t.brief }), h("div.spacer"),
              h("div.editor", ta), h("div.spacer"),
              h("div.row", run, hintBtn, solBtn, cur < TASKS.length - 1 && passed[t.id] ? UI.btn("Next task →", () => { cur++; renderTabs(); renderTask(); }, "small") : null),
              h("div.spacer"), results, h("div.spacer"), hintBox, visual
            );
            showHints();
          };
          const showGrid = (box, grid) => {
            box.innerHTML = "";
            box.appendChild(h("h3", { style: { marginTop: "14px" } }, "Your code, your network, learning XOR"));
            const xor = D.xor(10, 11);
            new NQ.Plot(box, {
              maxH: 380,
              draw(p) {
                p.background();
                p.heat((x, y) => { const i = U.clamp(Math.floor(((x + 1) / 2) * 30), 0, 29), j = U.clamp(Math.floor(((1 - y) / 2) * 30), 0, 29); return grid[j * 30 + i]; }, 60, 0.5);
                p.gridLines(0.5);
                xor.X.forEach((x, i) => p.sample(x[0], x[1], xor.Y[i], false));
              },
            });
          };
          renderTabs();
          renderTask();
        },
      },
      {
        t: "story", label: "Take it home", title: "Now in Python",
        body: `<p>The same network in NumPy, written with matrices instead of loops (the form from the end of Level 9). Fill the TODOs and run it. It checks itself with a gradient check and an XOR test.</p>`,
        mount(el) {
          el.appendChild(UI.btn("Download nn_from_scratch.py", () => U.download("nn_from_scratch.py", PY, "text/x-python"), "primary"));
          el.appendChild(h("p.muted", { style: { fontSize: "13.5px", marginTop: "10px" } }, "Suggested follow-ups: add a second hidden layer, swap tanh for ReLU, add mini-batches. Each change should still pass the gradient check."));
        },
      },
    ],
  });
})(window.NQ);
