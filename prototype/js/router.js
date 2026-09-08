/* =========================================================
   Bancora Propiedades — Router (hash-based)
   ========================================================= */
(function (global) {
  "use strict";

  // Soporta sub-rutas simples tipo "#/propiedades/PP-101" o "#/liquidaciones/gastos":
  // el primer segmento es la página registrada en window.Pages, el resto se pasa
  // como `param` de texto a la función de render de esa página.
  function parseHash() {
    const raw = (location.hash || "#/dashboard").replace(/^#\/?/, "") || "dashboard";
    const parts = raw.split("/").filter(Boolean);
    return { key: parts[0] || "dashboard", param: parts.length > 1 ? parts.slice(1).join("/") : null };
  }

  function currentKey() {
    return parseHash().key;
  }

  function labelFor(key) {
    const el = document.querySelector(`.nav-item[data-route="${key}"] .label`);
    return el ? el.textContent : "Bancora Propiedades";
  }

  function navigate() {
    const { key, param } = parseHash();
    const root = document.getElementById("page-root");
    if (global.Pages && typeof global.Pages[key] === "function") {
      global.Pages[key](root, param);
    } else {
      root.innerHTML = `
        <div class="panel"><div class="empty-state">
          ${Utils.icon("alert-circle")}
          <h4>Página no encontrada</h4>
          <p>La sección "${Utils.escapeHtml(key)}" no existe todavía.</p>
        </div></div>`;
    }
    document.querySelectorAll(".nav-item[data-route]").forEach((el) => {
      el.classList.toggle("active", el.dataset.route === key);
    });
    document.title = `${labelFor(key)} · Bancora Propiedades`;
    const shell = document.getElementById("app-shell");
    if (shell) shell.classList.remove("is-mobile-open");
    window.scrollTo(0, 0);
    root.classList.remove("page-enter");
    void root.offsetWidth;
    root.classList.add("page-enter");
  }

  document.querySelectorAll(".nav-item[data-route]").forEach((el) => {
    el.addEventListener("click", () => { location.hash = "#/" + el.dataset.route; });
  });

  window.addEventListener("hashchange", navigate);
  if (!location.hash) location.hash = "#/dashboard"; else navigate();

  // Navega a una página, opcionalmente con param (ej: Router.go("propiedades", "PP-101")).
  function go(key, param) {
    location.hash = "#/" + key + (param ? "/" + param : "");
  }

  global.Router = { navigate, currentKey, parseHash, go };
})(window);
