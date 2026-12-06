/* Neuron Quest: small UI kit. */
(function (NQ) {
  const U = NQ.U, h = U.h;
  const UI = (NQ.UI = {});

  UI.slider = (o) => {
    const inp = h("input", { type: "range", min: o.min, max: o.max, step: o.step || 0.01, value: o.value });
    if (o.color) inp.style.setProperty("--sc", "var(--" + o.color + ")");
    const val = h("span.val");
    const fmt = o.fmt || ((v) => U.fmt(v, o.digits == null ? 2 : o.digits));
    const show = () => (val.textContent = fmt(+inp.value));
    const el = h("div.slider", h("label", { html: o.label }), inp, val);
    if (o.color) el.querySelector("label").style.color = "var(--" + o.color + ")";
    inp.addEventListener("input", () => { show(); o.onInput && o.onInput(+inp.value); });
    show();
    return { el, input: inp, get: () => +inp.value, set: (v) => { inp.value = v; show(); } };
  };

  UI.meter = (o) => {
    const fill = h("div.fill"), bar = h("div.bar", fill), b = h("b"), lab = h("div.lab", h("span", { html: o.label }), b);
    const el = h("div.meter", lab, bar);
    const max = o.max || 1, fmt = o.fmt || ((v) => (v * 100).toFixed(0) + "%");
    let tick = null;
    if (o.goal != null) bar.appendChild(h("div.gmark", { style: { left: (o.goal / max) * 100 + "%" } }));
    return {
      el,
      set(v, bad) {
        fill.style.width = U.clamp(v / max, 0, 1) * 100 + "%";
        fill.classList.toggle("bad", !!bad);
        b.textContent = fmt(v);
      },
      ceiling(v, text) {
        if (!tick) { tick = h("div.tick", h("span")); bar.appendChild(tick); }
        tick.style.left = U.clamp(v / max, 0, 1) * 100 + "%";
        tick.firstChild.textContent = text || "ceiling " + fmt(v);
      },
    };
  };

  UI.btn = (label, onClick, cls = "") => {
    const b = h("button.btn" + (cls ? "." + cls.split(" ").join(".") : ""), { html: label });
    b.addEventListener("click", onClick);
    return b;
  };

  UI.seg = (options, value, onChange) => {
    const el = h("div.seg");
    const set = (v) => { value = v; Array.from(el.children).forEach((b) => b.classList.toggle("on", b.dataset.v === String(v))); };
    for (const op of options) {
      const [v, label] = Array.isArray(op) ? op : [op, op];
      const b = h("button", { "data-v": v, html: label });
      b.addEventListener("click", () => { set(v); onChange(v); });
      el.appendChild(b);
    }
    set(value);
    return { el, set, get: () => value };
  };

  UI.goal = (text) => {
    const el = h("div.goal", h("span.dot"), h("span", { html: text }));
    return { el, set(met, t) { el.classList.toggle("met", !!met); if (t) el.lastChild.innerHTML = U.rich(t); } };
  };

  UI.legend = (items) => h("div.legendline", items.map(([c, t]) => h("span", h("i", { style: { background: "var(--" + c + ")" } }), t)));

  /* A small network diagram in SVG. sizes: [2,3,1]. Returns {el, update(net)}. */
  UI.netDiagram = (sizes, o = {}) => {
    const W = o.width || 360, H = o.height || 200, pad = 24;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.classList.add("netsvg");
    const pos = sizes.map((n, l) => {
      const x = pad + (l / (sizes.length - 1)) * (W - 2 * pad);
      return Array.from({ length: n }, (_, i) => [x, n === 1 ? H / 2 : pad + (i / (n - 1)) * (H - 2 * pad)]);
    });
    const edges = [];
    const g = document.createElementNS(ns, "g");
    svg.appendChild(g);
    for (let l = 0; l < sizes.length - 1; l++)
      for (let i = 0; i < sizes[l + 1]; i++)
        for (let j = 0; j < sizes[l]; j++) {
          const e = document.createElementNS(ns, "line");
          const [x1, y1] = pos[l][j], [x2, y2] = pos[l + 1][i];
          Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => e.setAttribute(k, v));
          e.setAttribute("class", "edge");
          e.setAttribute("stroke", "var(--grid)");
          e.setAttribute("stroke-width", 1.5);
          g.appendChild(e);
          edges.push({ l, i, j, e });
        }
    const nodes = [];
    pos.forEach((layer, l) => layer.forEach(([x, y], i) => {
      const c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", o.r || 11);
      c.setAttribute("fill", "var(--panel)"); c.setAttribute("stroke", l === 0 ? "var(--a)" : l === sizes.length - 1 ? "var(--b)" : "var(--cut)");
      c.setAttribute("stroke-width", 2);
      svg.appendChild(c);
      nodes.push({ l, i, c, x, y });
      if (o.labels && o.labels[l] && o.labels[l][i]) {
        const t = document.createElementNS(ns, "text");
        t.setAttribute("x", x); t.setAttribute("y", y + 4); t.setAttribute("text-anchor", "middle"); t.setAttribute("font-size", 10);
        t.textContent = o.labels[l][i];
        svg.appendChild(t);
      }
    }));
    return {
      el: svg, edges, nodes,
      update(net) {
        let m = 1e-6;
        for (const ed of edges) m = Math.max(m, Math.abs(net.W[ed.l][ed.i][ed.j]));
        for (const ed of edges) {
          const w = net.W[ed.l][ed.i][ed.j];
          ed.e.setAttribute("stroke", w >= 0 ? "var(--a)" : "var(--b)");
          ed.e.setAttribute("stroke-width", 0.5 + 4 * Math.abs(w) / m);
          ed.e.setAttribute("opacity", 0.25 + 0.75 * Math.abs(w) / m);
        }
      },
      highlight(fn) { for (const ed of edges) ed.e.style.opacity = fn ? (fn(ed) ? 1 : 0.12) : ""; },
    };
  };
})(window.NQ);
