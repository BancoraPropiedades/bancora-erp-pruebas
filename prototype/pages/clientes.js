/* =========================================================
   Página: Clientes (CRM)
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const ESTADO_BADGE = { Nuevo: "steel", Contactado: "neutral", "En negociación": "gold", Cerrado: "sage", Perdido: "terra" };

  function nextId(data, prefix) {
    const nums = data.map((d) => parseInt(String(d.id).split("-")[1], 10)).filter((n) => !isNaN(n));
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    return `${prefix}-${String(next).padStart(2, "0")}`;
  }

  function render(root) {
    C.crudPage(root, {
      data: D.clientes,
      idKey: "id",
      title: "Clientes",
      subtitle: "Seguimiento de leads y oportunidades comerciales.",
      entityName: "Cliente",
      labelKey: "nombre",
      newLabel: "Nuevo Cliente",
      searchPlaceholder: "Buscar por nombre, email o teléfono...",
      searchKeys: ["nombre", "email", "telefono", "interes"],
      emptyIcon: "user-check",
      emptyTitle: "Sin clientes",
      emptyText: "No se encontraron clientes con esos criterios.",
      filters: [
        { key: "tipo", label: "Tipo", allLabel: "Todos los tipos", options: ["Comprador", "Inquilino Potencial", "Inversor"], match: (r, v) => r.tipo === v },
        { key: "estado", label: "Estado", allLabel: "Todos los estados", options: ["Nuevo", "Contactado", "En negociación", "Cerrado", "Perdido"], match: (r, v) => r.estado === v },
      ],
      columns: [
        { key: "nombre", label: "Cliente", sortable: true, render: (r) => `<div class="cell-with-avatar">${C.avatar(r.nombre)}<div><div class="cell-primary">${U.escapeHtml(r.nombre)}</div><div class="cell-sub">${U.escapeHtml(r.email)}</div></div></div>` },
        { key: "tipo", label: "Tipo", sortable: true, render: (r) => U.escapeHtml(r.tipo) },
        { key: "interes", label: "Interés", render: (r) => `<span style="max-width:26ch;display:inline-block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle" title="${U.escapeHtml(r.interes)}">${U.escapeHtml(r.interes)}</span>` },
        { key: "estado", label: "Estado", sortable: true, render: (r) => C.badge(r.estado, ESTADO_BADGE[r.estado]) },
        { key: "asignadoA", label: "Asignado a", sortable: true, render: (r) => U.escapeHtml(r.asignadoA) },
        { key: "fechaAlta", label: "Alta", sortable: true, render: (r) => U.dateShort(r.fechaAlta) },
      ],
      fields: [
        { key: "nombre", label: "Nombre completo", required: true, span2: true },
        { key: "telefono", label: "Teléfono", required: true },
        { key: "email", label: "Email", type: "email", required: true },
        { key: "tipo", label: "Tipo", type: "select", required: true, options: ["Comprador", "Inquilino Potencial", "Inversor"] },
        { key: "estado", label: "Estado", type: "select", required: true, options: ["Nuevo", "Contactado", "En negociación", "Cerrado", "Perdido"] },
        { key: "origen", label: "Origen", type: "select", options: ["Instagram", "Web", "Referido", "Cartel"] },
        { key: "asignadoA", label: "Asignado a", type: "select", options: D.usuarios.map((u) => u.nombre) },
        { key: "fechaAlta", label: "Fecha de alta", type: "date" },
        { key: "interes", label: "Interés / necesidad", type: "textarea", span2: true },
      ],
      genId: (data) => nextId(data, "CL"),
      onBeforeSave: (values, isNew) => { if (isNew && !values.fechaAlta) values.fechaAlta = "2026-08-04"; },
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.clientes = render;
})();
