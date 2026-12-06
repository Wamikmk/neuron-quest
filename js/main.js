/* Neuron Quest: boot. */
(function (NQ) {
  NQ.applyTheme(NQ.S.theme);
  try {
    window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { if (!NQ.S.theme) NQ.applyTheme(); });
  } catch (e) {}
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => NQ.Plot.redrawAll());
  NQ.route();
})(window.NQ);
