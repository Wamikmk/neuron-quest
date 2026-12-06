/* Neuron Quest: parametric drill cards. New numbers every time, so answers cannot be memorized.
   Each card belongs to a node (a sub-skill). Nodes get fluent / shaky / wobbly status from review results. */
(function (NQ) {
  const U = NQ.U;
  const defs = {};
  const card = (id, level, node, gen) => (defs[id] = { id, level, node, gen });
  const mcq = (q, right, wrongs, explain, r) => {
    const options = r.shuffle([right, ...wrongs]);
    return { type: "mcq", q, options, answer: options.indexOf(right), explain };
  };
  const num = (q, answer, explain, tol) => ({ type: "num", q, answer, explain, tol: tol == null ? 0.011 : tol });

  /* Act I */
  card("sqerr", "guess", "Squared error", (r) => {
    const w = r.pick([0.5, 1, 2]), b = r.int(0, 3), x = r.int(1, 4), y = w * x + b + r.pick([-3, -2, -1, 1, 2, 3]);
    return num(`$\\hat y = ${w}x + ${b}$. Student: x = ${x}, y = ${y}. Squared error?`, (y - w * x - b) ** 2, `$\\hat y = ${w * x + b}$, gap ${y - w * x - b}, squared ${(y - w * x - b) ** 2}.`);
  });
  card("bigmiss", "guess", "Squared loss punishes big misses", (r) => {
    const k = r.pick([2, 3, 4, 5]);
    return mcq(`One error grows ${k} times bigger. Its share of the squared loss grows by a factor of:`, String(k * k), [String(k), String(2 * k), String(k ** 3)], `Area of a square: side ${k}× bigger means area ${k * k}× bigger.`, r);
  });
  card("gdstep", "descent", "Gradient descent update", (r) => {
    const a = r.int(-2, 4), w = a + r.pick([-3, -2, 2, 3]), eta = r.pick([0.1, 0.2, 0.25]);
    return num(`$L(w) = (w ${a >= 0 ? "-" : "+"} ${Math.abs(a)})^2$, $w = ${w}$, $\\eta = ${eta}$. New w after one step?`, w - eta * 2 * (w - a), `slope $2(w - ${a}) = ${2 * (w - a)}$, new $w = ${w} - ${eta}\\cdot${2 * (w - a)} = ${U.fmt(w - eta * 2 * (w - a), 2)}$.`);
  });
  card("gradsign", "descent", "Step against the slope", (r) => {
    const s = r.pick([-3.1, -1.2, -0.4, 0.5, 1.7, 2.4]);
    return mcq(`The slope dL/dw is ${s}. To lower the loss, w should:`, s > 0 ? "decrease" : "increase", [s > 0 ? "increase" : "decrease", "stay the same"], `Step opposite the slope: $-\\eta\\cdot(${s})$ is ${s > 0 ? "negative" : "positive"}.`, r);
  });
  card("lrlimit", "descent", "Learning rate speed limit", (r) => {
    const c = r.pick([2, 4, 5, 10]);
    return mcq(`$L(w) = ${c}(w - 1)^2$. Above which learning rate does gradient descent diverge?`, `η = ${U.fmt(1 / c, 3)}`, [`η = ${U.fmt(2 / c, 3)}`, `η = ${c}`, `η = ${U.fmt(1 / (2 * c), 3)}`], `$L'' = ${2 * c}$, and steps blow up when $\\eta > 2/L'' = ${U.fmt(1 / c, 3)}$.`, r);
  });
  card("zscore", "decide", "Neuron score z", (r) => {
    const w = [r.pick([-2, -1, 1, 2, 3]), r.pick([-2, 1, 2])], b = r.pick([-1, 0.5, 1]), x = [r.pick([-1, 0.5, 1, 2]), r.pick([-1, 1, 1.5])];
    const z = w[0] * x[0] + w[1] * x[1] + b;
    return num(`w = (${w}), b = ${b}, x = (${x}). z = ?`, z, `$${w[0]}\\cdot${x[0]} + ${w[1]}\\cdot${x[1]} + ${b} = ${z}$`);
  });
  card("perp", "decide", "Weights are perpendicular to the boundary", (r) => {
    const a = r.pick([1, 2, 3, 5]), b = r.pick([2, 4, 1, -2]);
    return mcq(`Weights w = (${a}, ${b}). Which direction runs <b>along</b> the boundary line?`, `(${-b}, ${a})`, [`(${a}, ${b})`, `(${b}, ${a + 1})`, `(${a}, ${-b - 1})`], `Along the line z stays constant, so the direction d has $\\mathbf w\\cdot\\mathbf d = 0$: $${a}\\cdot(${-b}) + ${b}\\cdot${a} = 0$.`, r);
  });
  card("sigval", "sigmoid", "Sigmoid value", (r) => {
    const z = r.pick([-2, -1, -0.5, 0.5, 1, 2, 3]), e = Math.exp(-z);
    return num(`z = ${z}, $e^{-z} \\approx ${e.toFixed(3)}$. $\\sigma(z)$ to two decimals?`, 1 / (1 + e), `$1/(1 + ${e.toFixed(3)}) = ${(1 / (1 + e)).toFixed(3)}$`, 0.006);
  });
  card("logloss", "sigmoid", "Log loss of a confident mistake", (r) => {
    const p = r.pick([0.6, 0.8, 0.9, 0.99]), l = Math.log(1 - p);
    return num(`Label y = 0, the neuron says p = ${p}. Loss $= -\\ln(1 - p)$. Given $\\ln(${U.fmt(1 - p, 2)}) \\approx ${l.toFixed(3)}$, the loss is?`, -l, `$-\\ln(${U.fmt(1 - p, 2)}) = ${(-l).toFixed(3)}$. The more confident and wrong, the bigger.`, 0.01);
  });
  card("errinput", "learn1", "Error times input", (r) => {
    const x = r.pick([0.5, 1, 2, -1]), w = r.pick([0.5, 1, -0.5]), y = r.pick([0, 1]), p = y ? r.pick([0.2, 0.4]) : r.pick([0.6, 0.8]), eta = r.pick([0.5, 1]);
    return num(`x₁ = ${x}, y = ${y}, p = ${p}, w₁ = ${w}, η = ${eta}. New w₁?`, w - eta * (p - y) * x, `gradient $(p-y)x_1 = ${U.fmt((p - y) * x, 2)}$, new $w_1 = ${U.fmt(w - eta * (p - y) * x, 2)}$`);
  });
  card("whopulls", "learn1", "Wrong points pull hardest", (r) => {
    return mcq("Which training point pushes the weights hardest?", "label 1, p = 0.05", ["label 1, p = 0.95", "label 0, p = 0.10", "label 0, p = 0.50"], "The pull is proportional to $|p - y|$: 0.95 for this one, the largest.", r);
  });

  /* Act II */
  card("onelinelimit", "wall", "One neuron is one line", (r) => {
    return mcq("Which dataset can a single neuron classify perfectly?", "two separate blobs, one per team", ["four corners in an XOR pattern", "a disk inside a ring", "two interleaved spirals"], "One neuron draws one straight line. Only the blobs are linearly separable.", r);
  });
  card("enclose", "wall", "Hidden neurons as lines", (r) => {
    const v = r.pick([["a band between two parallel lines", "2"], ["a closed triangle region", "3"], ["one half of the plane", "1"], ["a closed square region", "4"]]);
    return mcq(`Fewest hidden neurons (lines) whose combination can carve out ${v[0]}?`, v[1], ["1", "2", "3", "4", "5"].filter((x) => x !== v[1]).slice(0, 3), "Each hidden neuron contributes one straight edge.", r);
  });
  card("lincollapse", "bend", "Linear layers collapse", (r) => {
    const k = r.pick([2, 5, 10, 100]);
    return mcq(`${k} hidden layers with NO activation function are equivalent to:`, "a single linear layer", [`${k} times more power`, "a curved boundary", "a lookup table"], "$W_2(W_1x) = (W_2W_1)x$: matrices multiply into one matrix.", r);
  });
  card("bendrole", "bend", "The activation bends space", (r) => {
    return mcq("In the hidden-space view, what does the activation function do?", "bends the grid so straight lines become curves", ["rotates the grid only", "picks the class", "normalizes the data"], "The linear part rotates, stretches and shifts. Only the activation bends.", r);
  });

  /* Act III */
  card("wshape", "matrix", "Weight matrix shape", (r) => {
    const n = r.int(2, 9);
    let m = r.int(2, 9);
    if (m === n) m = n + 1;
    return mcq(`A layer with ${n} inputs and ${m} neurons. Shape of W?`, `${m} × ${n}`, [`${n} × ${m}`, `${m} × ${m}`, `${n} × ${n}`].filter((x) => x !== `${m} × ${n}`), "One row per neuron, one column per input.", r);
  });
  card("params", "matrix", "Counting parameters", (r) => {
    const s = [r.int(2, 6), r.int(2, 9), r.int(1, 4)], n = s[1] * (s[0] + 1) + s[2] * (s[1] + 1);
    return num(`Network ${s.join(" → ")}. Parameters (weights + biases)?`, n, `$${s[1]}(${s[0]}+1) + ${s[2]}(${s[1]}+1) = ${n}$`, 0.1);
  });
  card("relufwd", "matrix", "ReLU forward", (r) => {
    const w = [r.int(-2, 2), r.int(-2, 2)], b = r.int(-2, 2), x = [r.int(-2, 2), r.int(-2, 2)], z = w[0] * x[0] + w[1] * x[1] + b;
    return num(`h = relu(w·x + b), w = (${w}), x = (${x}), b = ${b}. h = ?`, Math.max(0, z), `z = ${z}, relu gives ${Math.max(0, z)}.`);
  });
  card("chainmul", "backprop", "Chain rule multiplies", (r) => {
    const a = r.pick([2, 3, 0.5, -2]), b = r.pick([4, 1.5, -3, 0.5]);
    return num(`du/dx = ${a} and dy/du = ${b}. dy/dx = ?`, a * b, `Rates multiply along the chain: ${a} × ${b} = ${a * b}.`);
  });
  card("localrule", "backprop", "Local backprop rules", (r) => {
    const g = r.pick([0.3, -0.6, 0.8, -0.25]), hh = r.pick([0.5, 1.5, 2]), w = r.pick([-1, 2, 1.5]);
    return r() < 0.5
      ? num(`z = w·h + b with upstream ∂L/∂z = ${g}, h = ${hh}, w = ${w}. ∂L/∂w = ?`, g * hh, `upstream × what it multiplied: ${g} × ${hh} = ${U.fmt(g * hh, 3)}`)
      : num(`z = w·h + b with upstream ∂L/∂z = ${g}, h = ${hh}, w = ${w}. ∂L/∂h = ?`, g * w, `upstream × the weight: ${g} × ${w} = ${U.fmt(g * w, 3)}`);
  });
  card("relugate", "backprop", "ReLU gate in backprop", (r) => {
    const z = r.pick([-1.2, -0.3, 0.4, 1.1]), up = r.pick([0.5, -0.8, 1.2]);
    return num(`h = relu(z), z = ${z}, upstream ∂L/∂h = ${up}. ∂L/∂z = ?`, z > 0 ? up : 0, z > 0 ? "Gate open: passes unchanged." : "Gate closed (z < 0): blocks the gradient, 0.");
  });
  card("gradcheck", "backprop", "Gradient check", (r) => {
    const lp = +(r() * 0.5 + 0.5).toFixed(4), d = r.pick([0.002, -0.004, 0.006]), lm = +(lp - d).toFixed(4), e = 0.001;
    return num(`L(w + 0.001) = ${lp}, L(w − 0.001) = ${lm}. Estimated slope dL/dw?`, (lp - lm) / (2 * e), `$(${lp} - ${lm}) / 0.002 = ${U.fmt((lp - lm) / (2 * e), 2)}$`, 0.02);
  });
  card("capacity", "train", "Capacity for complex shapes", (r) => {
    return mcq("Training on the spiral stalls at 60% with one hidden layer of 3 neurons. Best first move?", "add neurons and layers", ["lower the learning rate", "remove the hidden layer", "train the same model for 10× longer"], "The model cannot represent enough bends. More capacity first.", r);
  });

  /* Act IV */
  card("symmetry", "crack", "Symmetric initialization", (r) => {
    return mcq("All hidden weights start at exactly 0.4. After training, the hidden neurons are:", "still identical to each other", ["each specialized differently", "all zero", "random"], "Same weights, same gradients, same updates: symmetry never breaks.", r);
  });
  card("vanish", "crack", "Vanishing gradients", (r) => {
    const k = r.int(2, 6);
    return num(`Each sigmoid layer scales the backward signal by at most 0.25. After ${k} layers, at most what fraction survives?`, Math.pow(0.25, k), `$0.25^{${k}} = ${Math.pow(0.25, k)}$`, Math.pow(0.25, k) * 0.02 + 1e-9);
  });
  card("signerr", "crack", "Sign error in the update", (r) => {
    return mcq("Loss rises smoothly every step, even with a tiny learning rate. Most likely:", "the update adds the gradient instead of subtracting", ["learning rate too big", "overfitting", "too few neurons"], "Too-big steps bounce and are fixed by smaller η. A steady climb at tiny η means walking uphill.", r);
  });
  card("gap", "overfit", "Reading train vs test", (r) => {
    const v = r.pick([[99, 72, "overfitting: memorizing noise"], [64, 63, "underfitting: not enough capacity or training"], [91, 89, "healthy: learning that transfers"]]);
    return mcq(`Train accuracy ${v[0]}%, test accuracy ${v[1]}%. Diagnosis?`, v[2], ["overfitting: memorizing noise", "underfitting: not enough capacity or training", "healthy: learning that transfers"].filter((x) => x !== v[2]), "Compare the gap and the level.", r);
  });
  card("l2step", "overfit", "Weight decay", (r) => {
    const w = r.pick([2, -1.5, 3]), eta = r.pick([0.1, 0.5]), lam = r.pick([0.01, 0.1]);
    return num(`Only the L2 term acts this step: $w \\leftarrow w - \\eta\\cdot 2\\lambda w$, w = ${w}, η = ${eta}, λ = ${lam}. New w?`, w - eta * 2 * lam * w, `$${w} - ${eta}\\cdot2\\cdot${lam}\\cdot${w} = ${U.fmt(w - eta * 2 * lam * w, 3)}$: shrunk toward 0.`, 0.002);
  });

  /* Act V */
  card("tanhd", "code", "tanh slope from its output", (r) => {
    const hh = r.pick([0, 0.5, -0.5, 0.8, 0.9, -0.3]);
    return num(`h = tanh(z) = ${hh}. The slope dh/dz = 1 − h² = ?`, 1 - hh * hh, `$1 - (${hh})^2 = ${U.fmt(1 - hh * hh, 3)}$`);
  });
  card("softshare", "digits", "Softmax", (r) => {
    const e = [r.pick([1, 2, 3, 5]), r.pick([1, 2, 4]), r.pick([1, 3, 6])];
    const s = e[0] + e[1] + e[2];
    return num(`Three outputs have $e^{z} = ${e.join(", ")}$. Softmax probability of the first?`, e[0] / s, `${e[0]} / ${s} = ${U.fmt(e[0] / s, 3)}`, 0.006);
  });

  NQ.Cards = {
    defs,
    forLevel: (lid) => Object.values(defs).filter((c) => c.level === lid),
    nodes: () => [...new Set(Object.values(defs).map((c) => c.node))],
  };
})(window.NQ);
