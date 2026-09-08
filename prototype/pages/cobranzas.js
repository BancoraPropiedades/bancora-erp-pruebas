/* =========================================================
   Página: Cobranzas
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const ESTADO_BADGE = { Pagado: "sage", Pendiente: "gold", Vencido: "terra" };

  function nextId(data, prefix, start) {
    const nums = data.map((d) => parseInt(String(d.id).split("-")[1], 10)).filter((n) => !isNaN(n));
    return `${prefix}-${(nums.length ? Math.max(...nums) : start) + 1}`;
  }

  function render(root) {
    C.crudPage(root, {
      data: D.cobranzas,
      idKey: "id",
      title: "Cobranzas",
      subtitle: "Pagos recibidos y pendientes de inquilinos y clientes.",
      entityName: "Cobranza",
      labelKey: "concepto",
      newLabel: "Nueva Cobranza",
      searchPlaceholder: "Buscar por quién paga o concepto...",
      searchKeys: ["quien", "concepto", "id"],
      emptyIcon: "dollar-sign",
      emptyTitle: "Sin cobranzas",
      emptyText: "No se encontraron cobranzas con esos criterios.",
      filters: [
        { key: "estado", label: "Estado", allLabel: "Todos los estados", options: ["Pagado", "Pendiente", "Vencido"], match: (r, v) => r.estado === v },
        { key: "metodo", label: "Método", allLabel: "Todos los métodos", options: ["Transferencia", "Débito Automático", "MercadoPago", "Efectivo"], match: (r, v) => r.metodo === v },
      ],
      columns: [
        { key: "quien", label: "Quién paga", sortable: true, render: (r) => `<div class="cell-with-avatar">${C.avatar(r.quien)}<div><div class="cell-primary">${U.escapeHtml(r.quien)}</div><div class="cell-sub">${U.escapeHtml(r.concepto)}</div></div></div>` },
        { key: "periodo", label: "Período", sortable: true },
        { key: "monto", label: "Monto", sortable: true, render: (r) => U.money(r.monto, r.moneda) },
        { key: "metodo", label: "Método", sortable: true },
        { key: "fecha", label: "Fecha", sortable: true, render: (r) => U.dateShort(r.fecha) },
        { key: "estado", label: "Estado", sortable: true, render: (r) => C.badge(r.estado, ESTADO_BADGE[r.estado]) },
      ],
      fields: [
        { key: "quien", label: "Quién paga", required: true, span2: true },
        { key: "concepto", label: "Concepto", required: true, span2: true },
        { key: "alquilerId", label: "Alquiler asociado", type: "select", options: [{ value: "", label: "— Ninguno —" }, ...D.alquileres.map((a) => ({ value: a.id, label: a.id }))] },
        { key: "periodo", label: "Período (AAAA-MM)", required: true, placeholder: "2026-08" },
        { key: "monto", label: "Monto", type: "number", required: true },
        { key: "moneda", label: "Moneda", type: "select", options: ["ARS", "USD"] },
        { key: "metodo", label: "Método de pago", type: "select", options: ["Transferencia", "Débito Automático", "MercadoPago", "Efectivo"] },
        { key: "fecha", label: "Fecha", type: "date" },
        { key: "estado", label: "Estado", type: "select", options: ["Pagado", "Pendiente", "Vencido"] },
      ],
      genId: (data) => nextId(data, "CB", 9000),
      onBeforeSave: (values, isNew) => { if (isNew && !values.fecha) values.fecha = "2026-08-04"; },
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.cobranzas = render;
})();
