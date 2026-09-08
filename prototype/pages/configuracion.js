/* =========================================================
   Página: Configuración
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components;

  const TABS = [
    { key: "empresa", label: "Empresa", icon: "building-2" },
    { key: "apariencia", label: "Apariencia", icon: "sun" },
    { key: "preferencias", label: "Preferencias", icon: "settings" },
    { key: "integraciones", label: "Integraciones", icon: "globe" },
  ];

  let EMPRESA = {
    nombre: "Bancora Propiedades",
    cuit: "30-71234567-8",
    direccion: "Av. Bustillo km 5, San Carlos de Bariloche, Río Negro",
    telefono: "+54 9 294 400-0000",
    email: "info@bancorapropiedades.com.ar",
    web: "www.bancorapropiedades.com.ar",
  };

  let PREFS = {
    notifEmail: true,
    notifPush: false,
    recordatoriosVencimiento: true,
    moneda: "ARS",
  };

  let INTEGRACIONES = [
    { key: "mp", nombre: "MercadoPago", desc: "Conciliación automática de cobranzas.", icon: "dollar-sign", activo: true },
    { key: "gcal", nombre: "Google Calendar", desc: "Sincronizar la agenda del equipo.", icon: "calendar", activo: false },
    { key: "wsp", nombre: "WhatsApp Business", desc: "Enviar recordatorios de pago a inquilinos.", icon: "phone", activo: false },
  ];

  function applyTheme(theme) {
    if (theme === "dark") document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("bp-theme", theme);
    const btn = document.getElementById("btn-theme-toggle");
    if (btn) btn.innerHTML = U.icon(theme === "dark" ? "sun" : "moon");
  }

  function render(root) {
    const state = { tab: "empresa" };

    function empresaTab() {
      return `<form id="empresa-form"><div class="form-grid">
        <div class="field span-2"><label>Nombre / Razón social</label><input name="nombre" value="${U.escapeHtml(EMPRESA.nombre)}"/></div>
        <div class="field"><label>CUIT</label><input name="cuit" value="${U.escapeHtml(EMPRESA.cuit)}"/></div>
        <div class="field"><label>Teléfono</label><input name="telefono" value="${U.escapeHtml(EMPRESA.telefono)}"/></div>
        <div class="field span-2"><label>Dirección</label><input name="direccion" value="${U.escapeHtml(EMPRESA.direccion)}"/></div>
        <div class="field"><label>Email</label><input type="email" name="email" value="${U.escapeHtml(EMPRESA.email)}"/></div>
        <div class="field"><label>Sitio web</label><input name="web" value="${U.escapeHtml(EMPRESA.web)}"/></div>
      </div>
      <div style="margin-top:1.2rem"><button type="submit" class="btn btn-primary">${U.icon("check")}Guardar cambios</button></div>
      </form>`;
    }

    function aparienciaTab() {
      const theme = localStorage.getItem("bp-theme") || "light";
      return `
        <div class="settings-row">
          <div class="st-label"><b>Tema</b><small>Elegí cómo se ve el sistema en esta computadora.</small></div>
          <div class="theme-swatches">
            <div class="theme-swatch ${theme === "light" ? "active" : ""}" data-theme-choice="light" title="Claro">
              <span style="background:#FFFAF5"></span><span style="background:#2E2E2E;flex:0 0 28%"></span>
            </div>
            <div class="theme-swatch ${theme === "dark" ? "active" : ""}" data-theme-choice="dark" title="Oscuro">
              <span style="background:#1A1A1A"></span><span style="background:#FFFAF5;flex:0 0 28%"></span>
            </div>
          </div>
        </div>
        <div class="settings-row">
          <div class="st-label"><b>Color de acento</b><small>Definido por la identidad de marca de Bancora Propiedades.</small></div>
          <div class="chip-row"><span class="chip" style="border-color:var(--gold);color:var(--accent-text)">● Dorado #DCA13B</span></div>
        </div>`;
    }

    function preferenciasTab() {
      const row = (key, label, hint) => `
        <div class="settings-row">
          <div class="st-label"><b>${label}</b><small>${hint}</small></div>
          <label class="switch"><input type="checkbox" data-pref="${key}" ${PREFS[key] ? "checked" : ""}/><span class="track"></span></label>
        </div>`;
      return `
        ${row("notifEmail", "Notificaciones por email", "Recibir un resumen diario por correo.")}
        ${row("notifPush", "Notificaciones push", "Avisos en tiempo real en el navegador (simulado).")}
        ${row("recordatoriosVencimiento", "Recordatorios de vencimiento", "Alertar automáticamente antes de que venza un contrato.")}
        <div class="settings-row">
          <div class="st-label"><b>Moneda por defecto</b><small>Moneda sugerida al crear nuevos registros.</small></div>
          <select class="filter-select" id="pref-moneda"><option value="ARS" ${PREFS.moneda === "ARS" ? "selected" : ""}>ARS</option><option value="USD" ${PREFS.moneda === "USD" ? "selected" : ""}>USD</option></select>
        </div>`;
    }

    function integracionesTab() {
      return INTEGRACIONES.map((it) => `
        <div class="settings-row">
          <div style="display:flex;align-items:center;gap:.8rem">
            <span class="kpi-icon ${it.activo ? "sage" : "steel"}" style="width:34px;height:34px">${U.icon(it.icon)}</span>
            <div class="st-label"><b>${U.escapeHtml(it.nombre)}</b><small>${U.escapeHtml(it.desc)}</small></div>
          </div>
          <div style="display:flex;align-items:center;gap:.7rem">
            ${C.badge(it.activo ? "Conectado" : "No conectado", it.activo ? "sage" : "neutral")}
            <label class="switch"><input type="checkbox" data-integ="${it.key}" ${it.activo ? "checked" : ""}/><span class="track"></span></label>
          </div>
        </div>`).join("");
    }

    const TAB_BODY = { empresa: empresaTab, apariencia: aparienciaTab, preferencias: preferenciasTab, integraciones: integracionesTab };

    function paint() {
      const activeTab = TABS.find((t) => t.key === state.tab);
      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Configuración</b></div>
            <h1>Configuración</h1>
            <div class="sub">Datos de la empresa, apariencia, preferencias e integraciones.</div>
          </div>
        </div>
        <div class="settings-layout">
          <div class="panel panel-pad">
            <div class="settings-nav">
              ${TABS.map((t) => `<button data-tab="${t.key}" class="${state.tab === t.key ? "active" : ""}">${U.icon(t.icon)}${t.label}</button>`).join("")}
            </div>
          </div>
          <div class="panel">
            <div class="panel-head"><h3>${activeTab.label}</h3></div>
            <div class="panel-pad">${TAB_BODY[state.tab]()}</div>
          </div>
        </div>`;
      wire();
    }

    function wire() {
      root.querySelectorAll("[data-tab]").forEach((btn) => btn.addEventListener("click", () => { state.tab = btn.dataset.tab; paint(); }));

      const empresaForm = root.querySelector("#empresa-form");
      if (empresaForm) empresaForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        fd.forEach((v, k) => (EMPRESA[k] = v));
        C.toast("Datos de la empresa actualizados", "success");
      });

      root.querySelectorAll("[data-theme-choice]").forEach((el) => el.addEventListener("click", () => {
        applyTheme(el.dataset.themeChoice);
        paint();
      }));

      root.querySelectorAll("[data-pref]").forEach((cb) => cb.addEventListener("change", () => {
        PREFS[cb.dataset.pref] = cb.checked;
        C.toast("Preferencia actualizada", "success");
      }));
      const monedaSel = root.querySelector("#pref-moneda");
      if (monedaSel) monedaSel.addEventListener("change", (e) => { PREFS.moneda = e.target.value; C.toast("Preferencia actualizada", "success"); });

      root.querySelectorAll("[data-integ]").forEach((cb) => cb.addEventListener("change", () => {
        const it = INTEGRACIONES.find((x) => x.key === cb.dataset.integ);
        it.activo = cb.checked;
        C.toast(`${it.nombre}: conexión ${it.activo ? "simulada" : "desconectada"}`, "info");
        paint();
      }));
    }

    paint();
  }

  window.Pages = window.Pages || {};
  window.Pages.configuracion = render;
})();
