/* Applique le thème (clair / sombre) AVANT l'affichage : évite le flash blanc. Fichier externe : compatible CSP stricte. */
(function () {
  try {
    var t = localStorage.getItem("cheztata-theme");
    if (t === "dark" || (!t && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches)) {
      document.documentElement.classList.add("dark");
    }
  } catch (e) {}
})();
