/* Neuron Quest: shared helpers. Classic script, global NQ namespace (works on file://, Netlify, any static host). */
window.NQ = window.NQ || {};
(function (NQ) {
  const U = (NQ.U = {});

  U.$ = (s, r = document) => r.querySelector(s);
  U.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* h('div.card#id', {on:{click}, style:{}, html:'..'}, ...children) */
  U.h = function (sel, attrs, ...kids) {
    const m = sel.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
    const el = document.createElement((m && m[1]) || "div");
    if (m && m[2]) {
      m[2].replace(/([.#])([\w-]+)/g, (_, t, n) => {
        if (t === ".") el.classList.add(n);
        else el.id = n;
      });
    }
    if (attrs && (typeof attrs !== "object" || attrs instanceof Node || Array.isArray(attrs))) {
      kids.unshift(attrs);
      attrs = null;
    }
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === "on") for (const ev in v) el.addEventListener(ev, v[ev]);
        else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
        else if (k === "html") el.innerHTML = U.rich(v);
        else if (k === "text") el.textContent = v;
        else if (k === "cls") el.className += " " + v;
        else el.setAttribute(k, v === true ? "" : v);
      }
    }
    for (const k of kids.flat(9)) {
      if (k == null || k === false) continue;
      el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
    }
    return el;
  };

  /* Seeded PRNG (mulberry32). Deterministic datasets and drills. */
  U.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    const r = function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.normal = () => {
      let u = 0, v = 0;
      while (u === 0) u = r();
      while (v === 0) v = r();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.range = (lo, hi, step) => {
      const n = Math.round((hi - lo) / step);
      return +(lo + step * r.int(0, n)).toFixed(6);
    };
    r.shuffle = (arr) => {
      const a2 = arr.slice();
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    };
    return r;
  };
  U.seed = () => (Math.random() * 1e9) | 0;

  U.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.sig = (z) => 1 / (1 + Math.exp(-z));
  U.fmt = (x, d = 2) => {
    if (!isFinite(x)) return x > 0 ? "∞" : x < 0 ? "-∞" : "NaN";
    const s = (+x).toFixed(d);
    return s === "-0" + (d ? "." + "0".repeat(d) : "") ? s.slice(1) : s;
  };
  U.sgn = (x, d = 2) => (x >= 0 ? "+ " : "- ") + U.fmt(Math.abs(x), d);
  U.close = (a, b, tol) => Math.abs(a - b) <= tol;
  U.today = () => {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  U.addDays = (iso, n) => {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d + n);
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
  };

  /* Storage that never throws (private mode, sandboxed frames, quota). */
  const mem = {};
  U.store = {
    get(k, def) {
      try {
        const v = localStorage.getItem("nq:" + k);
        return v == null ? (k in mem ? mem[k] : def) : JSON.parse(v);
      } catch (e) {
        return k in mem ? mem[k] : def;
      }
    },
    set(k, v) {
      mem[k] = v;
      try { localStorage.setItem("nq:" + k, JSON.stringify(v)); } catch (e) { /* memory only */ }
    },
    clear() {
      for (const k in mem) delete mem[k];
      try {
        Object.keys(localStorage).filter((k) => k.startsWith("nq:")).forEach((k) => localStorage.removeItem(k));
      } catch (e) {}
    },
  };

  /* Math: $...$ inline, $$...$$ display. KaTeX vendored locally. */
  U.tex = (s, display) => {
    try {
      return window.katex.renderToString(s, {
        throwOnError: false, displayMode: !!display, strict: "ignore",
        trust: (c) => c.command === "\\htmlClass",
        macros: { "\\C": "\\htmlClass{t#1}{#2}" },
      });
    } catch (e) {
      return "<code>" + s + "</code>";
    }
  };
  U.rich = (str) => {
    if (typeof str !== "string") return str;
    return str
      .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => U.tex(t, true))
      .replace(/\$([^$\n]+?)\$/g, (_, t) => U.tex(t, false));
  };

  /* Theme colors read from CSS variables, cached until theme changes. */
  let cache = {};
  U.resetColors = () => (cache = {});
  U.col = (name) => {
    if (cache[name]) return cache[name];
    const v = getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim() || "#888";
    return (cache[name] = v);
  };
  U.rgb = (name) => {
    const k = "rgb:" + name;
    if (cache[k]) return cache[k];
    let c = U.col(name).replace("#", "");
    if (c.length === 3) c = c.split("").map((x) => x + x).join("");
    const n = parseInt(c, 16);
    return (cache[k] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  };
  U.rgba = (name, a) => {
    const [r, g, b] = U.rgb(name);
    return `rgba(${r},${g},${b},${a})`;
  };

  U.toast = (msg, kind) => {
    const t = U.h("div.toast" + (kind ? "." + kind : ""), { html: msg });
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => {
      t.classList.remove("show");
      setTimeout(() => t.remove(), 400);
    }, 2600);
  };

  U.copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      U.toast("Copied to clipboard");
    } catch (e) {
      const ta = U.h("textarea", { style: { position: "fixed", opacity: 0 } });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); U.toast("Copied to clipboard"); } catch (e2) { U.toast("Copy failed. Select the text manually."); }
      ta.remove();
    }
  };

  U.download = (name, text, type = "text/plain") => {
    const a = U.h("a", { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  /* Animation loop that stops itself when its element leaves the DOM. */
  U.loop = (el, fn) => {
    let alive = true, last = performance.now(), seen = false, wait = 0;
    const tick = (t) => {
      if (!alive) return;
      if (el.isConnected) seen = true;
      else if (seen || ++wait > 120) return;
      else return requestAnimationFrame(tick);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (fn(dt, t) === false) return;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return { stop: () => (alive = false) };
  };
})(window.NQ);
