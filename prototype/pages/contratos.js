/* =========================================================
   Página: Contratos
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const ESTADO_BADGE = { Vigente: "sage", "Por vencer": "gold", Finalizado: "steel", Rescindido: "terra" };

  function propLabel(id) { const p = D.propiedades.find((x) => x.id === id); return p ? p.titulo : id; }
  function personName(kind, id) {
    if (!id) return "—";
    const list = kind === "inquilino" ? D.inquilinos : kind === "cliente" ? D.clientes : D.propietarios;
    const f = list.find((x) => x.id === id);
    return f ? f.nombre : id;
  }
  function nextId(data, prefix, start) {
    const nums = data.map((d) => parseInt(String(d.id).split("-")[1], 10)).filter((n) => !isNaN(n));
    return `${prefix}-${(nums.length ? Math.max(...nums) : start) + 1}`;
  }

  function render(root) {
    C.crudPage(root, {
      data: D.contratos,
      idKey: "id",
      title: "Contratos",
      subtitle: "Contratos de alquiler y boletos/escrituras de venta.",
      entityName: "Contrato",
      labelKey: "id",
      newLabel: "Nuevo Contrato",
      searchPlaceholder: "Buscar por propiedad o ID de contrato...",
      searchKeys: ["id", "propiedadId"],
      emptyIcon: "file-text",
      emptyTitle: "Sin contratos",
      emptyText: "No se encontraron contratos con esos criterios.",
      filters: [
        { key: "tipo", label: "Tipo", allLabel: "Todos los tipos", options: ["Alquiler", "Venta"], match: (r, v) => r.tipo === v },
        { key: "estado", label: "Estado", allLabel: "Todos los estados", options: ["Vigente", "Por vencer", "Finalizado", "Rescindido"], match: (r, v) => r.estado === v },
      ],
      columns: [
        { key: "id", label: "ID", sortable: true, render: (r) => `<span class="cell-primary mono">${r.id}</span>` },
        { key: "tipo", label: "Tipo", sortable: true },
        { key: "propiedadId", label: "Propiedad", render: (r) => `<span class="cell-sub" style="color:var(--text)">${U.escapeHtml(propLabel(r.propiedadId))}</span>` },
        { key: "contraparte", label: "Contraparte", render: (r) => U.escapeHtml(r.inquilinoId ? personName("inquilino", r.inquilinoId) : personName("cliente", r.clienteId)) },
        { key: "vigencia", label: "Vigencia", render: (r) => r.tipo === "Alquiler" ? `${U.dateShort(r.fechaInicio)} — ${U.dateShort(r.fechaFin)}` : `Firma: ${U.dateShort(r.fechaFirma)}` },
        { key: "monto", label: "Monto", sortable: true, render: (r) => U.money(r.monto, r.moneda) },
        { key: "estado", label: "Estado", sortable: true, render: (r) => C.badge(r.estado, ESTADO_BADGE[r.estado]) },
      ],
      fields: [
        { key: "tipo", label: "Tipo", type: "select", required: true, options: ["Alquiler", "Venta"] },
        { key: "estado", label: "Estado", type: "select", required: true, options: ["Vigente", "Por vencer", "Finalizado", "Rescindido"] },
        { key: "propiedadId", label: "Propiedad", type: "select", required: true, options: D.propiedades.map((p) => ({ value: p.id, label: `${p.id} · ${p.titulo}` })) },
        { key: "propietarioId", label: "Propietario", type: "select", required: true, options: D.propietarios.map((p) => ({ value: p.id, label: p.nombre })) },
        { key: "inquilinoId", label: "Inquilino (si es alquiler)", type: "select", options: [{ value: "", label: "— Ninguno —" }, ...D.inquilinos.map((p) => ({ value: p.id, label: p.nombre }))] },
        { key: "clienteId", label: "Cliente (si es venta)", type: "select", options: [{ value: "", label: "— Ninguno —" }, ...D.clientes.map((p) => ({ value: p.id, label: p.nombre }))] },
        { key: "fechaInicio", label: "Fecha de inicio", type: "date" },
        { key: "fechaFin", label: "Fecha de fin", type: "date" },
        { key: "fechaFirma", label: "Fecha de firma (venta)", type: "date" },
        { key: "monto", label: "Monto", type: "number", required: true },
        { key: "moneda", label: "Moneda", type: "select", options: ["ARS", "USD"] },
      ],
      genId: (data) => nextId(data, "CT", 2200),
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.contratos = render;
})();
