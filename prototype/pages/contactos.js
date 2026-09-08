/* =========================================================
   Página: Contactos
   Vista unificada de personas y empresas vinculadas a la inmobiliaria
   (Propietario, Inquilino, Cliente/Prospecto, Proveedor), coherente con
   el principio de "un Contacto, muchos roles de negocio" del modelo de
   dominio. Es una vista de lectura + acceso rápido: el alta y edición
   detallada de cada rol sigue viviendo en su módulo específico
   (Propietarios, Inquilinos, Clientes), que no se duplica ni se elimina.
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const ROL_BADGE = { "Propietario": "gold", "Inquilino": "steel", "Cliente/Prospecto": "sage", "Proveedor": "neutral" };
  const ROL_ROUTE = { "Propietario": "propietarios", "Inquilino": "inquilinos", "Cliente/Prospecto": "clientes" };

  function buildContactos() {
    const items = [];
    D.propietarios.forEach((p) => items.push({ id: p.id, nombre: p.nombre, rol: "Propietario", telefono: p.telefono, email: p.email, detalle: `DNI ${p.dni}`, fecha: p.fechaAlta }));
    D.inquilinos.forEach((p) => items.push({ id: p.id, nombre: p.nombre, rol: "Inquilino", telefono: p.telefono, email: p.email, detalle: `Pago: ${p.estadoPago}`, fecha: p.fechaIngreso }));
    D.clientes.forEach((p) => items.push({ id: p.id, nombre: p.nombre, rol: "Cliente/Prospecto", telefono: p.telefono, email: p.email, detalle: p.interes, fecha: p.fechaAlta, sub: p.estado }));
    D.proveedores.forEach((p) => items.push({ id: p.id, nombre: p.nombre, rol: "Proveedor", telefono: p.telefono, email: p.email, detalle: p.rubro, fecha: null }));
    return items;
  }

  function render(root) {
    const state = { query: "", rol: "", page: 1, pageSize: 10 };

    function rows() {
      let rs = buildContactos();
      if (state.query) {
        const q = state.query.toLowerCase();
        rs = rs.filter((c) => [c.nombre, c.email, c.detalle].join(" ").toLowerCase().includes(q));
      }
      if (state.rol) rs = rs.filter((c) => c.rol === state.rol);
      return rs.sort((a, b) => a.nombre.localeCompare(b.nombre));
    }

    function paint() {
      const all = rows();
      const totalPages = Math.max(1, Math.ceil(all.length / state.pageSize));
      state.page = Math.min(state.page, totalPages);
      const pageRows = all.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
      const todos = buildContactos();

      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Contactos</b></div>
            <h1>Contactos</h1>
            <div class="sub">Toda persona o empresa vinculada a Bancora Propiedades, con su rol de negocio — propietario, inquilino, cliente o proveedor.</div>
          </div>
        </div>

        <div class="stat-strip">
          <div class="stat-cell"><div class="stat-label">Total de contactos</div><div class="stat-value tnum">${todos.length}</div></div>
          <div class="stat-cell"><div class="stat-label">Propietarios</div><div class="stat-value tnum">${D.propietarios.length}</div></div>
          <div class="stat-cell"><div class="stat-label">Inquilinos</div><div class="stat-value tnum">${D.inquilinos.length}</div></div>
          <div class="stat-cell"><div class="stat-label">Clientes en proceso</div><div class="stat-value tnum">${D.clientes.filter((c) => !["Cerrado", "Perdido"].includes(c.estado)).length}</div></div>
        </div>

        <div class="panel">
          <div class="toolbar">
            <div class="searchbox">${U.icon("search")}<input type="text" placeholder="Buscar por nombre, email o detalle..." value="${U.escapeHtml(state.query)}" data-role="search"/></div>
            <select class="filter-select" data-role="rol">
              <option value="">Todos los roles</option>
              ${Object.keys(ROL_BADGE).map((r) => `<option value="${r}" ${state.rol === r ? "selected" : ""}>${r}</option>`).join("")}
            </select>
            <span class="count-pill">${all.length} contacto${all.length === 1 ? "" : "s"}</span>
          </div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>Nombre</th><th>Rol</th><th>Teléfono</th><th>Email</th><th>Detalle</th><th></th></tr></thead><tbody>
            ${pageRows.length ? pageRows.map((c) => `
              <tr data-id="${c.id}" data-rol="${c.rol}" style="cursor:pointer">
                <td><div class="cell-with-avatar">${C.avatar(c.nombre)}<div class="cell-primary">${U.escapeHtml(c.nombre)}</div></div></td>
                <td>${C.badge(c.rol, ROL_BADGE[c.rol])}</td>
                <td>${U.escapeHtml(c.telefono || "—")}</td>
                <td>${U.escapeHtml(c.email || "—")}</td>
                <td><div class="cell-sub" style="max-width:26ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${U.escapeHtml(c.detalle || "—")}</div></td>
                <td><div class="cell-actions">${ROL_ROUTE[c.rol] ? `<button class="btn btn-ghost btn-sm btn-icon" data-open="${ROL_ROUTE[c.rol]}" title="Abrir módulo">${U.icon("external-link")}</button>` : ""}</div></td>
              </tr>`).join("") : `<tr><td colspan="6"><div class="empty-state">${U.icon("users")}<h4>Sin contactos</h4><p>No se encontraron contactos con esos criterios.</p></div></td></tr>`}
          </tbody></table></div>
          <div class="pagination">
            <span>Página ${state.page} de ${totalPages}</span>
            <div class="pg-btns">
              <button class="pg-btn" data-page="prev" ${state.page <= 1 ? "disabled" : ""}>${U.icon("chevron-left")}</button>
              <button class="pg-btn" data-page="next" ${state.page >= totalPages ? "disabled" : ""}>${U.icon("chevron-right")}</button>
            </div>
          </div>
        </div>`;

      root.querySelector('[data-role="search"]').addEventListener("input", (e) => { state.query = e.target.value; state.page = 1; paint(); });
      root.querySelector('[data-role="rol"]').addEventListener("change", (e) => { state.rol = e.target.value; state.page = 1; paint(); });
      const prev = root.querySelector('[data-page="prev"]'), next = root.querySelector('[data-page="next"]');
      if (prev) prev.addEventListener("click", () => { state.page--; paint(); });
      if (next) next.addEventListener("click", () => { state.page++; paint(); });

      root.querySelectorAll("tbody tr[data-id]").forEach((tr) => tr.addEventListener("click", (e) => {
        if (e.target.closest("[data-open]")) return;
        openDetalle(tr.dataset.id, tr.dataset.rol);
      }));
      root.querySelectorAll("[data-open]").forEach((btn) => btn.addEventListener("click", (e) => {
        e.stopPropagation();
        Router.go(btn.dataset.open);
      }));
    }

    function openDetalle(id, rol) {
      let entidad, camposHtml = "";
      if (rol === "Propietario") {
        entidad = D.propietarios.find((p) => p.id === id);
        camposHtml = `<div><span class="k">DNI</span><span class="v">${U.escapeHtml(entidad.dni)}</span></div><div><span class="k">CBU</span><span class="v mono">${U.escapeHtml(entidad.cbu)}</span></div><div><span class="k">Alta</span><span class="v">${U.dateShort(entidad.fechaAlta)}</span></div>`;
      } else if (rol === "Inquilino") {
        entidad = D.inquilinos.find((p) => p.id === id);
        camposHtml = `<div><span class="k">DNI</span><span class="v">${U.escapeHtml(entidad.dni)}</span></div><div><span class="k">Estado de pago</span><span class="v">${U.escapeHtml(entidad.estadoPago)}</span></div><div><span class="k">Ingreso</span><span class="v">${U.dateShort(entidad.fechaIngreso)}</span></div>`;
      } else if (rol === "Cliente/Prospecto") {
        entidad = D.clientes.find((p) => p.id === id);
        camposHtml = `<div><span class="k">Tipo</span><span class="v">${U.escapeHtml(entidad.tipo)}</span></div><div><span class="k">Estado</span><span class="v">${U.escapeHtml(entidad.estado)}</span></div><div><span class="k">Asignado a</span><span class="v">${U.escapeHtml(entidad.asignadoA)}</span></div><div><span class="k">Origen</span><span class="v">${U.escapeHtml(entidad.origen)}</span></div>`;
      } else {
        entidad = D.proveedores.find((p) => p.id === id);
        camposHtml = `<div><span class="k">Rubro</span><span class="v">${U.escapeHtml(entidad.rubro)}</span></div>`;
      }
      if (!entidad) return;
      C.showModal(`
        <div class="modal-head"><h3>${U.escapeHtml(entidad.nombre)}</h3><button class="btn btn-ghost btn-icon" data-close-modal>${U.icon("x")}</button></div>
        <div class="modal-body">
          <div style="display:flex;gap:.5rem;margin-bottom:1rem">${C.badge(rol, ROL_BADGE[rol])}</div>
          <div class="liq-gasto-grid">
            <div><span class="k">Teléfono</span><span class="v">${U.escapeHtml(entidad.telefono || "—")}</span></div>
            <div><span class="k">Email</span><span class="v">${U.escapeHtml(entidad.email || "—")}</span></div>
            ${camposHtml}
          </div>
        </div>
        ${ROL_ROUTE[rol] ? `<div class="modal-foot"><button class="btn btn-primary" data-close-modal data-go-route="${ROL_ROUTE[rol]}">${U.icon("external-link")}Abrir en ${ROL_ROUTE[rol]}</button></div>` : ""}`, { size: "sm" }).overlay
        .querySelector("[data-go-route]")?.addEventListener("click", (e) => Router.go(e.currentTarget.dataset.goRoute));
    }

    paint();
  }

  window.Pages = window.Pages || {};
  window.Pages.contactos = render;
})();
