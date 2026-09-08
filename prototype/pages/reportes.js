/* =========================================================
   Página: Reportes
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const PALETTE = ["var(--gold)", "var(--sage)", "var(--duststeel)", "var(--terracotta)", "var(--stone)"];

  function countBy(list, key) {
    const m = {};
    list.forEach((r) => (m[r[key]] = (m[r[key]] || 0) + 1));
    return m;
  }
  function sumCobranzas(periodo) {
    return D.cobranzas.filter((c) => c.periodo === periodo && c.moneda === "ARS" && c.estado === "Pagado").reduce((s, c) => s + c.monto, 0);
  }

  const REPORTS = [
    {
      id: "ingresos", icon: "dollar-sign", title: "Ingresos mensuales", desc: "Cobranzas cobradas por período (ARS).",
      body: () => {
        const data = [{ label: "jun", value: sumCobranzas("2026-06") }, { label: "jul", value: sumCobranzas("2026-07") }, { label: "ago", value: sumCobranzas("2026-08") }];
        return C.barChart(data, { money: true, compact: true });
      },
    },
    {
      id: "cartera", icon: "building-2", title: "Estado de cartera", desc: "Propiedades por estado de comercialización.",
      body: () => {
        const c = countBy(D.propiedades, "estado");
        const colors = { Disponible: "var(--sage)", Reservada: "var(--gold)", Alquilada: "var(--duststeel)", Vendida: "var(--terracotta)" };
        return C.donutChart(Object.keys(c).map((k) => ({ label: k, value: c[k], color: colors[k] || "var(--stone)" })), { centerLabel: "propiedades" });
      },
    },
    {
      id: "cobranzas", icon: "credit-card", title: "Cobranzas por estado", desc: "Distribución de pagos: al día, pendientes y vencidos.",
      body: () => {
        const c = countBy(D.cobranzas, "estado");
        const colors = { Pagado: "var(--sage)", Pendiente: "var(--gold)", Vencido: "var(--terracotta)" };
        return C.donutChart(Object.keys(c).map((k) => ({ label: k, value: c[k], color: colors[k] || "var(--stone)" })), { centerLabel: "cobranzas" });
      },
    },
    {
      id: "comisiones", icon: "bar-chart", title: "Comisiones por propietario", desc: "Comisión liquidada acumulada, por propietario.",
      body: () => {
        const sums = {};
        D.liquidaciones.forEach((l) => { sums[l.propietarioId] = (sums[l.propietarioId] || 0) + l.comisionMonto; });
        const data = Object.keys(sums).map((id) => {
          const p = D.propietarios.find((x) => x.id === id);
          return { label: p ? p.nombre.split(" ")[0] : id, value: sums[id] };
        });
        return C.barChart(data, { money: true, compact: true });
      },
    },
    {
      id: "clientes-origen", icon: "user-check", title: "Clientes por origen", desc: "De dónde provienen los leads comerciales.",
      body: () => {
        const c = countBy(D.clientes, "origen");
        return C.donutChart(Object.keys(c).map((k, i) => ({ label: k, value: c[k], color: PALETTE[i % PALETTE.length] })), { centerLabel: "clientes" });
      },
    },
    {
      id: "agenda-agentes", icon: "calendar", title: "Actividad por agente", desc: "Eventos de agenda asignados a cada responsable.",
      body: () => {
        const c = countBy(D.agenda, "responsable");
        const data = Object.keys(c).map((k) => ({ label: k.split(" ")[0], value: c[k] }));
        return C.barChart(data, { showValue: true });
      },
    },
  ];

  function render(root) {
    const state = { active: REPORTS[0].id };

    function paint() {
      const active = REPORTS.find((r) => r.id === state.active);
      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Reportes</b></div>
            <h1>Reportes</h1>
            <div class="sub">Métricas clave de la operación comercial y financiera.</div>
          </div>
        </div>
        <div class="report-tiles">
          ${REPORTS.map((r) => `
            <div class="report-tile ${state.active === r.id ? "" : ""}" data-report="${r.id}" style="${state.active === r.id ? "border-color:var(--accent-strong);box-shadow:var(--shadow-sm)" : ""}">
              <div class="rt-icon">${U.icon(r.icon)}</div>
              <h4>${U.escapeHtml(r.title)}</h4>
              <p>${U.escapeHtml(r.desc)}</p>
            </div>`).join("")}
        </div>
        <div class="panel chart-card">
          <div class="panel-head">
            <div><h3>${U.escapeHtml(active.title)}</h3><div class="sub">${U.escapeHtml(active.desc)}</div></div>
            <button class="btn btn-secondary btn-sm" id="btn-export">${U.icon("download")}Exportar</button>
          </div>
          <div class="panel-pad">${active.body()}</div>
        </div>`;
      wire();
    }

    function wire() {
      root.querySelectorAll("[data-report]").forEach((el) => el.addEventListener("click", () => { state.active = el.dataset.report; paint(); }));
      root.querySelector("#btn-export").addEventListener("click", () => C.toast("Exportación simulada (prototipo sin backend)", "info"));
    }

    paint();
  }

  window.Pages = window.Pages || {};
  window.Pages.reportes = render;
})();
