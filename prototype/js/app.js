/* =========================================================
   Bancora Propiedades — Chrome de la app (sidebar, topbar, tema)
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, D = Data;

  const ROUTE_ICONS = {
    dashboard: "grid", contactos: "users", clientes: "user-check", propietarios: "shield", inquilinos: "user",
    propiedades: "building-2", contratos: "file-text", alquileres: "key-round", cobranzas: "dollar-sign",
    liquidaciones: "credit-card", tesoreria: "briefcase", agenda: "calendar", documentos: "folder", reportes: "bar-chart",
    usuarios: "users", configuracion: "settings",
  };

  document.querySelectorAll(".nav-item[data-route]").forEach((el) => {
    const ic = el.querySelector(".ic");
    if (ic) ic.innerHTML = U.icon(ROUTE_ICONS[el.dataset.route] || "grid");
  });

  document.getElementById("ic-search").innerHTML = U.icon("search");
  document.getElementById("ic-chevron").innerHTML = U.icon("chevron-down");

  /* ---------------- Riel: fijar expandido (botón propio del riel) / abrir en mobile (botón del topbar) ---------------- */
  const shell = document.getElementById("app-shell");
  const sidebar = document.getElementById("sidebar");
  const menuBtn = document.getElementById("btn-menu-toggle");
  const pinBtn = document.getElementById("btn-pin-rail");
  menuBtn.innerHTML = U.icon("menu");
  function syncPinBtnIcon() {
    pinBtn.innerHTML = U.icon(sidebar.classList.contains("is-pinned") ? "chevron-left" : "chevron-right");
    pinBtn.title = sidebar.classList.contains("is-pinned") ? "Dejar de fijar" : "Fijar menú expandido";
  }
  if (localStorage.getItem("bp-sidebar-pinned") === "1") sidebar.classList.add("is-pinned");
  syncPinBtnIcon();
  pinBtn.addEventListener("click", () => {
    sidebar.classList.toggle("is-pinned");
    localStorage.setItem("bp-sidebar-pinned", sidebar.classList.contains("is-pinned") ? "1" : "0");
    syncPinBtnIcon();
  });
  menuBtn.addEventListener("click", () => shell.classList.toggle("is-mobile-open"));

  /* ---------------- Tema claro/oscuro ---------------- */
  const themeBtn = document.getElementById("btn-theme-toggle");
  function applyTheme(theme) {
    if (theme === "dark") document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    themeBtn.innerHTML = U.icon(theme === "dark" ? "sun" : "moon");
    themeBtn.title = theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
  }
  let theme = localStorage.getItem("bp-theme") || "light";
  applyTheme(theme);
  themeBtn.addEventListener("click", () => {
    theme = theme === "dark" ? "light" : "dark";
    localStorage.setItem("bp-theme", theme);
    applyTheme(theme);
  });

  /* ---------------- Perfil ---------------- */
  const me = D.usuarioActual;
  document.getElementById("profile-avatar").textContent = me.iniciales;
  document.getElementById("profile-name").textContent = me.nombre;
  document.getElementById("profile-role").textContent = me.rol;

  /* ---------------- Dropdowns genéricos ---------------- */
  function setupDropdown(triggerId, menuId) {
    const trigger = document.getElementById(triggerId);
    const menu = document.getElementById(menuId);
    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !menu.classList.contains("open");
      document.querySelectorAll(".dropdown-menu.open").forEach((m) => m.classList.remove("open"));
      if (willOpen) menu.classList.add("open");
    });
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".dropdown")) document.querySelectorAll(".dropdown-menu.open").forEach((m) => m.classList.remove("open"));
  });
  setupDropdown("btn-notif", "notif-dropdown");
  setupDropdown("btn-profile", "profile-dropdown");

  /* ---------------- Notificaciones ---------------- */
  const NOTIF_ICONS = { pago: "dollar-sign", alerta: "alert-triangle", agenda: "calendar", contrato: "file-text", cliente: "user-check" };
  function renderNotifDropdown() {
    const unread = D.notificaciones.filter((n) => !n.leida).length;
    document.getElementById("btn-notif").innerHTML = U.icon("bell") + `<span id="notif-badge" class="badge-dot${unread ? "" : " hidden"}"></span>`;
    const menu = document.getElementById("notif-dropdown");
    menu.innerHTML = `
      <div class="dropdown-head">Notificaciones <span class="link" id="notif-mark-all">Marcar todas</span></div>
      <div class="dropdown-list">
        ${D.notificaciones.map((n) => `
          <div class="dropdown-item ${n.leida ? "" : "unread"}">
            <span class="di-icon">${U.icon(NOTIF_ICONS[n.tipo] || "bell")}</span>
            <span class="di-text"><b>${U.escapeHtml(n.titulo)}</b>${U.escapeHtml(n.texto)}<br/><small>${U.escapeHtml(n.tiempo)}</small></span>
          </div>`).join("")}
      </div>`;
    menu.querySelector("#notif-mark-all").addEventListener("click", (e) => {
      e.stopPropagation();
      D.notificaciones.forEach((n) => (n.leida = true));
      renderNotifDropdown();
      Components.toast("Notificaciones marcadas como leídas", "success");
    });
  }
  renderNotifDropdown();

  /* ---------------- Menú de perfil ---------------- */
  const profileMenu = document.getElementById("profile-dropdown");
  profileMenu.innerHTML = `
    <div class="dropdown-head">${U.escapeHtml(me.nombre)}<br/><small class="text-faint" style="font-weight:400">${U.escapeHtml(me.email)}</small></div>
    <div class="dropdown-simple-item" id="menu-mi-perfil">${U.icon("user")}Mi perfil</div>
    <div class="dropdown-simple-item" id="menu-config">${U.icon("settings")}Configuración</div>
    <div class="dropdown-divider"></div>
    <div class="dropdown-simple-item" id="menu-logout">${U.icon("log-out")}Cerrar sesión</div>`;
  profileMenu.querySelector("#menu-config").addEventListener("click", () => { location.hash = "#/configuracion"; });
  profileMenu.querySelector("#menu-mi-perfil").addEventListener("click", () => { location.hash = "#/configuracion"; });
  profileMenu.querySelector("#menu-logout").addEventListener("click", () => { Components.toast("Cierre de sesión simulado (prototipo sin backend)", "info"); });

  /* ---------------- Paleta de comandos ---------------- */
  document.getElementById("btn-open-palette").addEventListener("click", () => Palette.open());
})();
