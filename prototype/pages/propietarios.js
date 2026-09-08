/* =========================================================
   Página: Propietarios
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  function nextId(data, prefix) {
    const nums = data.map((d) => parseInt(String(d.id).split("-")[1], 10)).filter((n) => !isNaN(n));
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    return `${prefix}-${String(next).padStart(2, "0")}`;
  }

  function render(root) {
    C.crudPage(root, {
      data: D.propietarios,
      idKey: "id",
      title: "Propietarios",
      subtitle: "Dueños de las propiedades administradas por la inmobiliaria.",
      entityName: "Propietario",
      labelKey: "nombre",
      newLabel: "Nuevo Propietario",
      searchPlaceholder: "Buscar por nombre, DNI o email...",
      searchKeys: ["nombre", "dni", "email", "telefono"],
      emptyIcon: "shield",
      emptyTitle: "Sin propietarios",
      emptyText: "No se encontraron propietarios con esos criterios.",
      columns: [
        { key: "nombre", label: "Propietario", sortable: true, render: (r) => `<div class="cell-with-avatar">${C.avatar(r.nombre)}<div><div class="cell-primary">${U.escapeHtml(r.nombre)}</div><div class="cell-sub">DNI ${U.escapeHtml(r.dni)}</div></div></div>` },
        { key: "telefono", label: "Teléfono" },
        { key: "email", label: "Email" },
        { key: "propiedades", label: "Propiedades", render: (r) => C.badge(String(D.propiedades.filter((p) => p.propietarioId === r.id).length), "steel") },
        { key: "fechaAlta", label: "Alta", sortable: true, render: (r) => U.dateShort(r.fechaAlta) },
      ],
      fields: [
        { key: "nombre", label: "Nombre completo", required: true, span2: true },
        { key: "dni", label: "DNI / CUIT", required: true },
        { key: "telefono", label: "Teléfono", required: true },
        { key: "email", label: "Email", type: "email", required: true },
        { key: "cbu", label: "CBU / CVU", span2: true },
        { key: "fechaAlta", label: "Fecha de alta", type: "date" },
      ],
      genId: (data) => nextId(data, "PR"),
      onBeforeSave: (values, isNew) => { if (isNew && !values.fechaAlta) values.fechaAlta = "2026-08-04"; },
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.propietarios = render;
})();
