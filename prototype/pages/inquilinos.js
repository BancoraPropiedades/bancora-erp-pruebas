/* =========================================================
   Página: Inquilinos
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const ESTADO_BADGE = { "Al día": "sage", Atrasado: "terra", Pendiente: "gold" };

  function nextId(data, prefix) {
    const nums = data.map((d) => parseInt(String(d.id).split("-")[1], 10)).filter((n) => !isNaN(n));
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    return `${prefix}-${String(next).padStart(2, "0")}`;
  }

  function render(root) {
    C.crudPage(root, {
      data: D.inquilinos,
      idKey: "id",
      title: "Inquilinos",
      subtitle: "Personas y empresas que alquilan una propiedad administrada.",
      entityName: "Inquilino",
      labelKey: "nombre",
      newLabel: "Nuevo Inquilino",
      searchPlaceholder: "Buscar por nombre, DNI o email...",
      searchKeys: ["nombre", "dni", "email", "telefono"],
      emptyIcon: "user",
      emptyTitle: "Sin inquilinos",
      emptyText: "No se encontraron inquilinos con esos criterios.",
      filters: [
        { key: "estadoPago", label: "Estado de pago", allLabel: "Todos los estados", options: ["Al día", "Atrasado", "Pendiente"], match: (r, v) => r.estadoPago === v },
      ],
      columns: [
        { key: "nombre", label: "Inquilino", sortable: true, render: (r) => `<div class="cell-with-avatar">${C.avatar(r.nombre)}<div><div class="cell-primary">${U.escapeHtml(r.nombre)}</div><div class="cell-sub">DNI/CUIT ${U.escapeHtml(r.dni)}</div></div></div>` },
        { key: "telefono", label: "Teléfono" },
        { key: "email", label: "Email" },
        { key: "estadoPago", label: "Pago", sortable: true, render: (r) => C.badge(r.estadoPago, ESTADO_BADGE[r.estadoPago]) },
        { key: "fechaIngreso", label: "Ingreso", sortable: true, render: (r) => U.dateShort(r.fechaIngreso) },
      ],
      fields: [
        { key: "nombre", label: "Nombre completo / razón social", required: true, span2: true },
        { key: "dni", label: "DNI / CUIT", required: true },
        { key: "telefono", label: "Teléfono", required: true },
        { key: "email", label: "Email", type: "email", required: true },
        { key: "estadoPago", label: "Estado de pago", type: "select", options: ["Al día", "Atrasado", "Pendiente"] },
        { key: "fechaIngreso", label: "Fecha de ingreso", type: "date" },
      ],
      genId: (data) => nextId(data, "IN"),
      onBeforeSave: (values, isNew) => { if (isNew && !values.fechaIngreso) values.fechaIngreso = "2026-08-04"; },
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.inquilinos = render;
})();
