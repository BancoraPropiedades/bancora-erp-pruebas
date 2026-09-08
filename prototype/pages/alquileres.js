/* =========================================================
   Página: Alquileres
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const ESTADO_BADGE = { "Al día": "sage", "Vence pronto": "gold", Atrasado: "terra" };

  function propLabel(id) { const p = D.propiedades.find((x) => x.id === id); return p ? p.titulo : id; }
  function inquilinoName(id) { const p = D.inquilinos.find((x) => x.id === id); return p ? p.nombre : id; }
  function nextId(data, prefix, start) {
    const nums = data.map((d) => parseInt(String(d.id).split("-")[1], 10)).filter((n) => !isNaN(n));
    return `${prefix}-${(nums.length ? Math.max(...nums) : start) + 1}`;
  }

  function render(root) {
    C.crudPage(root, {
      data: D.alquileres,
      idKey: "id",
      title: "Alquileres",
      subtitle: "Alquileres activos y su estado de cobro mensual.",
      entityName: "Alquiler",
      labelKey: "id",
      newLabel: "Nuevo Alquiler",
      searchPlaceholder: "Buscar por propiedad o inquilino...",
      searchKeys: ["id", "propiedadId", "inquilinoId"],
      emptyIcon: "key-round",
      emptyTitle: "Sin alquileres",
      emptyText: "No se encontraron alquileres con esos criterios.",
      filters: [
        { key: "estado", label: "Estado", allLabel: "Todos los estados", options: ["Al día", "Vence pronto", "Atrasado"], match: (r, v) => r.estado === v },
        { key: "indexacion", label: "Indexación", allLabel: "Toda indexación", options: ["ICL", "IPC", "Fijo"], match: (r, v) => r.indexacion === v },
      ],
      columns: [
        { key: "propiedadId", label: "Propiedad", render: (r) => `<div class="cell-primary">${U.escapeHtml(propLabel(r.propiedadId))}</div><div class="cell-sub">${r.id}</div>` },
        { key: "inquilinoId", label: "Inquilino", render: (r) => U.escapeHtml(inquilinoName(r.inquilinoId)) },
        { key: "montoMensual", label: "Monto mensual", sortable: true, render: (r) => U.money(r.montoMensual, r.moneda) },
        { key: "indexacion", label: "Indexación", sortable: true },
        { key: "proximoVencimiento", label: "Próx. vencimiento", sortable: true, render: (r) => U.dateShort(r.proximoVencimiento) },
        { key: "estado", label: "Estado", sortable: true, render: (r) => C.badge(r.estado, ESTADO_BADGE[r.estado]) },
      ],
      fields: [
        { key: "propiedadId", label: "Propiedad", type: "select", required: true, options: D.propiedades.filter((p) => p.operacion === "Alquiler").map((p) => ({ value: p.id, label: `${p.id} · ${p.titulo}` })) },
        { key: "inquilinoId", label: "Inquilino", type: "select", required: true, options: D.inquilinos.map((p) => ({ value: p.id, label: p.nombre })) },
        { key: "propietarioId", label: "Propietario", type: "select", required: true, options: D.propietarios.map((p) => ({ value: p.id, label: p.nombre })) },
        { key: "montoMensual", label: "Monto mensual", type: "number", required: true },
        { key: "moneda", label: "Moneda", type: "select", options: ["ARS", "USD"] },
        { key: "diaVencimiento", label: "Día de vencimiento", type: "number" },
        { key: "indexacion", label: "Indexación", type: "select", options: ["ICL", "IPC", "Fijo"] },
        { key: "proximoVencimiento", label: "Próximo vencimiento", type: "date" },
        { key: "estado", label: "Estado", type: "select", options: ["Al día", "Vence pronto", "Atrasado"] },
      ],
      genId: (data) => nextId(data, "AL", 500),
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.alquileres = render;
})();
