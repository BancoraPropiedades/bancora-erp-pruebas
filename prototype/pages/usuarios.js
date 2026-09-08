/* =========================================================
   Página: Usuarios y Roles
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const ROLES = ["Admin", "Agente", "Contable"];
  const ESTADO_BADGE = { Activo: "sage", Inactivo: "neutral" };
  const PERM_CATEGORIES = ["Clientes", "Propietarios / Inquilinos", "Propiedades", "Contratos y Alquileres", "Cobranzas y Liquidaciones", "Usuarios y Roles", "Configuración"];

  // Matriz de permisos en memoria (demo de UI, no persiste entre recargas)
  let PERMS = {
    Admin:    [true, true, true, true, true, true, true],
    Agente:   [true, true, true, true, false, false, false],
    Contable: [false, false, false, true, true, false, false],
  };

  function nextId() {
    const nums = D.usuarios.map((u) => parseInt(u.id.split("-")[1], 10)).filter((n) => !isNaN(n));
    return `US-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, "0")}`;
  }

  function render(root) {
    function usersTableHtml() {
      return `<div class="table-wrap"><table class="data-table"><thead><tr>
          <th>Usuario</th><th>Rol</th><th>Estado</th><th>Último acceso</th><th></th>
        </tr></thead><tbody>
        ${D.usuarios.map((u) => `
          <tr data-id="${u.id}">
            <td><div class="cell-with-avatar">${C.avatar(u.nombre)}<div><div class="cell-primary">${U.escapeHtml(u.nombre)}</div><div class="cell-sub">${U.escapeHtml(u.email)}</div></div></div></td>
            <td><span class="badge role-tag-${u.rol}">${U.escapeHtml(u.rol)}</span></td>
            <td>${C.badge(u.estado, ESTADO_BADGE[u.estado])}</td>
            <td>${U.escapeHtml(u.ultimoAcceso)}</td>
            <td><div class="cell-actions">
              <button class="btn btn-ghost btn-sm btn-icon" data-act="edit" title="Editar">${U.icon("edit")}</button>
              <button class="btn btn-ghost btn-sm btn-icon" data-act="delete" title="Eliminar">${U.icon("trash")}</button>
            </div></td>
          </tr>`).join("")}
        </tbody></table></div>`;
    }

    function permTableHtml() {
      return `<div class="table-wrap"><table class="data-table perm-table"><thead><tr>
          <th>Módulo</th>${ROLES.map((r) => `<th>${r}</th>`).join("")}
        </tr></thead><tbody>
        ${PERM_CATEGORIES.map((cat, i) => `
          <tr>
            <td>${U.escapeHtml(cat)}</td>
            ${ROLES.map((role) => `<td><label class="switch"><input type="checkbox" data-role="${role}" data-idx="${i}" ${PERMS[role][i] ? "checked" : ""}/><span class="track"></span></label></td>`).join("")}
          </tr>`).join("")}
        </tbody></table></div>`;
    }

    function paint() {
      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Usuarios</b></div>
            <h1>Usuarios y Roles</h1>
            <div class="sub">Accesos del equipo y permisos por rol.</div>
          </div>
          <button class="btn btn-primary" data-act="new">${U.icon("plus")}Nuevo Usuario</button>
        </div>
        <div class="panel" style="margin-bottom:1.2rem">
          <div class="panel-head"><h3>Equipo</h3><span class="sub">${D.usuarios.length} usuarios</span></div>
          ${usersTableHtml()}
        </div>
        <div class="panel">
          <div class="panel-head"><div><h3>Permisos por rol</h3><div class="sub">Definí qué módulos puede ver y editar cada rol.</div></div></div>
          ${permTableHtml()}
        </div>`;
      wire();
    }

    function wire() {
      root.querySelector('[data-act="new"]').addEventListener("click", () => openForm(null));
      root.querySelectorAll('[data-act="edit"]').forEach((btn) => btn.addEventListener("click", () => {
        const id = btn.closest("tr").dataset.id;
        openForm(D.usuarios.find((u) => u.id === id));
      }));
      root.querySelectorAll('[data-act="delete"]').forEach((btn) => btn.addEventListener("click", async () => {
        const id = btn.closest("tr").dataset.id;
        const u = D.usuarios.find((x) => x.id === id);
        const ok = await C.confirmDialog({ title: "Eliminar usuario", text: `¿Eliminar a "${u.nombre}"? Perderá acceso al sistema.` });
        if (!ok) return;
        D.usuarios.splice(D.usuarios.indexOf(u), 1);
        C.toast("Usuario eliminado", "success");
        paint();
      }));
      root.querySelectorAll('.perm-table input[type="checkbox"]').forEach((cb) => cb.addEventListener("change", () => {
        PERMS[cb.dataset.role][Number(cb.dataset.idx)] = cb.checked;
        C.toast(`Permiso de ${cb.dataset.role} actualizado`, "success");
      }));
    }

    function openForm(u) {
      const isNew = !u;
      const v = u || { nombre: "", email: "", rol: "Agente", estado: "Activo" };
      const html = `
        <div class="modal-head"><h3>${isNew ? "Nuevo Usuario" : "Editar Usuario"}</h3><button class="btn btn-ghost btn-icon" data-close-modal>${U.icon("x")}</button></div>
        <form id="user-form">
          <div class="modal-body"><div class="form-grid">
            <div class="field span-2"><label>Nombre completo<span class="req">*</span></label><input name="nombre" required value="${U.escapeHtml(v.nombre)}"/></div>
            <div class="field span-2"><label>Email<span class="req">*</span></label><input type="email" name="email" required value="${U.escapeHtml(v.email)}"/></div>
            <div class="field"><label>Rol</label><select name="rol">${ROLES.map((r) => `<option value="${r}" ${v.rol === r ? "selected" : ""}>${r}</option>`).join("")}</select></div>
            <div class="field"><label>Estado</label><select name="estado">${["Activo", "Inactivo"].map((e) => `<option value="${e}" ${v.estado === e ? "selected" : ""}>${e}</option>`).join("")}</select></div>
          </div></div>
          <div class="modal-foot">
            <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${U.icon("check")}Guardar</button>
          </div>
        </form>`;
      const m = C.showModal(html);
      m.overlay.querySelector("#user-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const values = {};
        fd.forEach((val, key) => (values[key] = val));
        if (isNew) {
          Object.assign(values, { id: nextId(), ultimoAcceso: "Nunca" });
          D.usuarios.push(values);
        } else {
          Object.assign(u, values);
        }
        m.close();
        C.toast(isNew ? "Usuario creado" : "Usuario actualizado", "success");
        paint();
      });
    }

    paint();
  }

  window.Pages = window.Pages || {};
  window.Pages.usuarios = render;
})();
