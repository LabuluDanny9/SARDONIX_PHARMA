/**
 * esbuild sort bundle.css à côté de bundle.js sans l’importer dans le JS.
 * On ajoute un <link> vers le même répertoire que le script module pour que
 * les styles se chargent même si index.html n’a pas de feuille (ou chemins absolus incorrects).
 */
function ensureCss() {
  if (typeof document === "undefined") return;
  if (document.querySelector("link[data-sardonix-css]")) return;

  const scripts = document.getElementsByTagName("script");
  let moduleSrc = "";
  for (let i = scripts.length - 1; i >= 0; i--) {
    const el = scripts[i];
    if (el.type === "module" && el.src) {
      moduleSrc = el.src;
      break;
    }
  }
  if (!moduleSrc) return;

  try {
    const href = new URL("bundle.css", moduleSrc).href;
    const dup = [...document.querySelectorAll("link[rel='stylesheet']")].some((l) => l.href === href);
    if (dup) return;

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.setAttribute("data-sardonix-css", "1");
    document.head.appendChild(link);
  } catch {
    /* ignore */
  }
}

ensureCss();
