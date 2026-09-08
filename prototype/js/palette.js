/* =========================================================
   Bancora Propiedades — Paleta de comandos (Ctrl/Cmd+K)
   Busca páginas y registros (clientes, propiedades, contratos...)
   y navega al instante. Sin esto, un dashboard de 14 módulos
   se siente como un panel de admin; con esto, se siente como
   una herramienta de trabajo.
   ========================================================= */
(function (global) {
  "use strict";
  const U = global.Utils, D = global.Data;

  const PAGES = [
    { icon: "grid", label: "Dashboard", route: "dashboard" },
    { icon: "users", label: "Contactos", route: "contactos" },
    { icon: "building-2", label: "Propiedades", route: "propiedades" },
    { icon: "file-text", label: "Contratos", route: "contratos" },
    { icon: "key-round", label: "Alquileres", route: "alquileres" },
    { icon: "dollar-sign", label: "Cobranzas", route: "cobranzas" },
    { icon: "credit-card", label: "Liquidaciones", route: "liquidaciones" },
    { icon: "briefcase", label: "Tesorería", route: "tesoreria" },
    { icon: "calendar", label: "Agenda", route: "agenda" },
    { icon: "folder", label: "Documentos", route: "documentos" },
    { icon: "bar-chart", label: "Reportes", route: "reportes" },
    { icon: "users", label: "Usuarios", route: "usuarios" },
    { icon: "settings", label: "Configuración", route: "configuracion" },
  ].map((p) => ({ ...p, type: "Página" }));

  // Búsqueda por persona, propiedad, dirección, código, contrato o liquidación.
  function buildIndex() {
    const items = PAGES.slice();
    D.clientes.forEach((c) => items.push({ type: "Cliente", icon: "user-check", label: c.nombre, sub: c.email, route: "clientes" }));
    D.propietarios.forEach((p) => items.push({ type: "Propietario", icon: "shield", label: p.nombre, sub: p.email, route: "propietarios" }));
    D.inquilinos.forEach((p) => items.push({ type: "Inquilino", icon: "user", label: p.nombre, sub: p.email, route: "inquilinos" }));
    D.proveedores.forEach((p) => items.push({ type: "Proveedor", icon: "briefcase", label: p.nombre, sub: p.rubro, route: "contactos" }));
    D.propiedades.forEach((p) => items.push({ type: "Propiedad", icon: "building-2", label: `${p.titulo} · ${p.codigo}`, sub: `${p.direccion}, ${p.barrio}`, route: `propiedades/${p.id}` }));
    D.contratos.forEach((c) => items.push({ type: "Contrato", icon: "file-text", label: c.id, sub: `${c.tipo} · ${c.estado}`, route: "contratos" }));
    D.alquileres.forEach((a) => items.push({ type: "Alquiler", icon: "key-round", label: a.id, sub: a.estado, route: "alquileres" }));
    D.liquidaciones.forEach((l) => {
      const prop = D.propietarios.find((p) => p.id === l.propietarioId);
      items.push({ type: "Liquidación", icon: "credit-card", label: `${l.id} · ${prop ? prop.nombre : l.propietarioId}`, sub: `${l.periodo} · ${l.estado}`, route: `liquidaciones/${l.id}` });
    });
    D.documentos.forEach((doc) => items.push({ type: "Documento", icon: "file-text", label: doc.nombre, sub: doc.relacionadoA, route: "documentos" }));
    return items;
  }

  let root, input, list, items = [], activeIdx = 0;

  function ensureRoot() {
    if (root) return;
    root = document.createElement("div");
    root.className = "cmdk-overlay";
    root.innerHTML = `
      <div class="cmdk-box">
        <div class="cmdk-input-row">
          ${U.icon("search")}
          <input type="text" id="cmdk-input" placeholder="Buscar páginas, clientes, propiedades, contratos..." autocomplete="off"/>
          <kbd>Esc</kbd>
        </div>
        <div class="cmdk-list" id="cmdk-list"></div>
        <div class="cmdk-foot">
          <span>${U.icon("chevron-down")} / ${U.icon("chevron-left")} navegar</span>
          <span>↵ seleccionar</span>
        </div>
      </div>`;
    document.body.appendChild(root);
    input = root.querySelector("#cmdk-input");
    list = root.querySelector("#cmdk-list");
    root.addEventListener("click", (e) => { if (e.target === root) close(); });
    input.addEventListener("input", () => render(input.value));
    input.addEventListener("keydown", onKey);
  }

  function render(query) {
    const q = query.trim().toLowerCase();
    const all = q ? buildIndex() : PAGES;
    const filtered = q ? all.filter((it) => it.label.toLowerCase().includes(q) || (it.sub || "").toLowerCase().includes(q) || it.type.toLowerCase().includes(q)) : all;
    items = filtered.slice(0, 40);
    activeIdx = 0;
    list.innerHTML = items.length ? items.map((it, i) => `
      <div class="cmdk-item ${i === 0 ? "active" : ""}" data-idx="${i}">
        <span class="cmdk-item-icon">${U.icon(it.icon)}</span>
        <span class="cmdk-item-text"><b>${U.escapeHtml(it.label)}</b>${it.sub ? `<small>${U.escapeHtml(it.sub)}</small>` : ""}</span>
        <span class="cmdk-item-type">${U.escapeHtml(it.type)}</span>
      </div>`).join("") : `<div class="cmdk-empty">Sin resultados para "${U.escapeHtml(query)}"</div>`;
    list.querySelectorAll(".cmdk-item").forEach((el) => {
      el.addEventListener("mouseenter", () => setActive(Number(el.dataset.idx)));
      el.addEventListener("click", () => execute(Number(el.dataset.idx)));
    });
  }

  function setActive(idx) {
    activeIdx = idx;
    const els = list.querySelectorAll(".cmdk-item");
    els.forEach((el, i) => el.classList.toggle("active", i === idx));
    if (els[idx]) els[idx].scrollIntoView({ block: "nearest" });
  }

  function execute(idx) {
    const it = items[idx];
    if (!it) return;
    location.hash = "#/" + it.route;
    close();
  }

  function onKey(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(Math.min(activeIdx + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(Math.max(activeIdx - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); execute(activeIdx); }
    else if (e.key === "Escape") { close(); }
  }

  function open() {
    ensureRoot();
    render("");
    root.classList.add("open");
    requestAnimationFrame(() => { input.value = ""; input.focus(); });
  }

  function close() {
    if (!root) return;
    root.classList.remove("open");
  }

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      root && root.classList.contains("open") ? close() : open();
    }
  });

  global.Palette = { open, close };
})(window);
