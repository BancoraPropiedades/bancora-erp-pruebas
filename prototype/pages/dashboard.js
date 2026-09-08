/* =========================================================
   Página: Dashboard
   Editorial, no "panel de administración": una fotografía panorámica
   de Bariloche como identidad de marca, indicadores esenciales debajo,
   y actividad/alertas/vencimientos/liquidaciones — sin grillas de
   gráficos ni tarjetas KPI de más.
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const ACT_ICONS = { pago: "dollar-sign", alerta: "alert-triangle", agenda: "calendar", contrato: "file-text", cliente: "user-check" };
  const ACT_COLORS = {
    pago: ["var(--sage-50)", "var(--sage)"],
    alerta: ["var(--terracotta-50)", "var(--terracotta)"],
    agenda: ["var(--gold-50)", "var(--accent-text)"],
    contrato: ["var(--duststeel-50)", "var(--duststeel)"],
    cliente: ["var(--gold-50)", "var(--accent-text)"],
  };
  const ESTADO_LIQ_BADGE = { "Pendiente": "neutral", "En revisión": "gold", "Lista para enviar": "steel", "Enviada": "steel", "Pagada": "sage" };

  function saludo(hora) {
    if (hora < 12) return "Buenos días, Bancora";
    if (hora < 19) return "Buenas tardes, Bancora";
    return "Buenas noches, Bancora";
  }

  function render(root) {
    const hoy = "2026-08-26";
    const horaActual = new Date().getHours();

    const contratosActivos = D.contratos.filter((c) => c.estado === "Vigente").length;
    const cobranzasPendientes = D.cobranzas.filter((c) => c.estado === "Pendiente" || c.estado === "Vencido");
    const cobranzasVencidas = D.cobranzas.filter((c) => c.estado === "Vencido");
    const montoVencido = cobranzasVencidas.reduce((s, c) => s + (c.moneda === "ARS" ? c.monto : 0), 0);
    const liquidacionesPorRevisar = D.liquidaciones.filter((l) => l.estado === "Pendiente" || l.estado === "En revisión");
    const tareasHoy = D.agenda.filter((a) => a.fecha === hoy);

    const liquidacionesAbiertas = D.liquidaciones.filter((l) => l.estado !== "Pagada").sort((a, b) => a.periodo.localeCompare(b.periodo));
    const gastosADeterminar = D.gastos.filter((g) => g.responsable === "A determinar");
    const contratosPorVencer = D.contratos.filter((c) => c.estado === "Por vencer");

    const proximaAgenda = D.agenda
      .filter((a) => a.fecha >= hoy)
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))
      .slice(0, 5);

    const activityHtml = D.notificaciones.slice(0, 6).map((n) => {
      const [bg, fg] = ACT_COLORS[n.tipo] || ["var(--bg-sunken)", "var(--text-dim)"];
      return `<div class="activity-item">
        <div class="activity-dot" style="background:${bg};color:${fg}">${U.icon(ACT_ICONS[n.tipo] || "bell")}</div>
        <div><div class="activity-text"><b>${U.escapeHtml(n.titulo)}</b> — ${U.escapeHtml(n.texto)}</div>
        <div class="activity-time">${U.escapeHtml(n.tiempo)}</div></div>
      </div>`;
    }).join("");

    const agendaHtml = proximaAgenda.length ? proximaAgenda.map((a) => {
      const d = U.parseDate(a.fecha);
      return `<div class="mini-agenda-item">
        <div class="mini-agenda-date"><div class="d">${d.getDate()}</div><div class="m">${U.MESES[d.getMonth()]}</div></div>
        <div class="mini-agenda-text"><b>${U.escapeHtml(a.titulo)}</b><small>${a.hora !== "—" ? a.hora + " · " : ""}${U.escapeHtml(a.con)}</small></div>
      </div>`;
    }).join("") : `<p class="text-dim" style="padding:.6rem 0;font-size:.85rem">No hay eventos próximos.</p>`;

    const liquidacionesHtml = liquidacionesAbiertas.length ? liquidacionesAbiertas.slice(0, 5).map((l) => {
      const prop = D.propietarios.find((p) => p.id === l.propietarioId);
      const propiedad = D.propiedades.find((p) => p.id === l.propiedadId);
      return `<div class="liq-mini-row" data-go-liq="${l.id}">
        <div><b>${U.escapeHtml(prop ? prop.nombre : l.propietarioId)}</b><small>${U.escapeHtml(propiedad ? propiedad.titulo : l.propiedadId)} · ${U.escapeHtml(l.periodo)}</small></div>
        <div style="text-align:right"><b class="tnum">${U.money(l.montoNeto, "ARS")}</b>${C.badge(l.estado, ESTADO_LIQ_BADGE[l.estado])}</div>
      </div>`;
    }).join("") : `<p class="text-dim" style="padding:.6rem 0;font-size:.85rem">No hay liquidaciones abiertas — todo al día.</p>`;

    const alertas = [];
    if (cobranzasVencidas.length) alertas.push({ icon: "alert-triangle", color: "terracotta", texto: `${cobranzasVencidas.length} cobranza${cobranzasVencidas.length === 1 ? "" : "s"} vencida${cobranzasVencidas.length === 1 ? "" : "s"} por ${U.money(montoVencido, "ARS")}.`, go: "cobranzas" });
    if (gastosADeterminar.length) alertas.push({ icon: "alert-circle", color: "gold", texto: `${gastosADeterminar.length} gasto${gastosADeterminar.length === 1 ? "" : "s"} con responsabilidad "a determinar".`, go: "liquidaciones/gastos" });
    if (contratosPorVencer.length) alertas.push({ icon: "file-text", color: "duststeel", texto: `${contratosPorVencer.length} contrato${contratosPorVencer.length === 1 ? "" : "s"} por vencer en los próximos meses.`, go: "contratos" });
    const alertasHtml = alertas.length ? alertas.map((a) => `
      <div class="activity-item" data-go="${a.go}" style="cursor:pointer">
        <div class="activity-dot" style="background:var(--${a.color}-50);color:var(--${a.color === "gold" ? "accent-text" : a.color})">${U.icon(a.icon)}</div>
        <div class="activity-text">${U.escapeHtml(a.texto)}</div>
      </div>`).join("") : `<p class="text-dim" style="padding:.6rem 0;font-size:.85rem">Sin alertas — todo bajo control.</p>`;

    root.innerHTML = `
      <div class="dash-hero">
        <img class="dash-hero-img" src="${D.foto("montana", 1920, 900)}" alt="Cordillera y Lago Nahuel Huapi, San Carlos de Bariloche"/>
        <div class="dash-hero-overlay"></div>
        <div class="dash-hero-copy">
          <div class="eyebrow" style="color:rgba(255,250,245,0.75)">${U.dateLong(hoy)}</div>
          <h1>${saludo(horaActual)}</h1>
          <p class="accent-italic">Todo bajo control.</p>
        </div>
      </div>

      <div class="stat-strip">
        <div class="stat-cell"><div class="stat-label">Contratos activos</div><div class="stat-value tnum" data-countup="${contratosActivos}" data-fmt="int">0</div></div>
        <div class="stat-cell"><div class="stat-label">Cobranzas pendientes</div><div class="stat-value tnum" data-countup="${cobranzasPendientes.length}" data-fmt="int">0</div>${montoVencido ? `<div class="stat-trend down"><span class="dot"></span>${U.money(montoVencido, "ARS")} <span class="vs">vencido</span></div>` : ""}</div>
        <div class="stat-cell"><div class="stat-label">Liquidaciones por revisar</div><div class="stat-value tnum" data-countup="${liquidacionesPorRevisar.length}" data-fmt="int">0</div></div>
        <div class="stat-cell"><div class="stat-label">Tareas para hoy</div><div class="stat-value tnum" data-countup="${tareasHoy.length}" data-fmt="int">0</div></div>
      </div>

      <div class="dash-grid">
        <div style="display:flex;flex-direction:column;gap:1.2rem">
          <div class="panel">
            <div class="panel-head"><h3>Liquidaciones abiertas</h3><span class="sub" style="cursor:pointer;color:var(--accent-text);font-weight:700" id="dash-ver-liq">Ver todas</span></div>
            <div style="padding:.2rem 1.3rem 1rem">${liquidacionesHtml}</div>
          </div>
          <div class="panel">
            <div class="panel-head"><h3>Actividad reciente</h3></div>
            <div class="activity-feed">${activityHtml}</div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:1.2rem">
          <div class="panel">
            <div class="panel-head"><h3>Alertas</h3></div>
            <div class="activity-feed">${alertasHtml}</div>
          </div>
          <div class="panel">
            <div class="panel-head"><h3>Próxima agenda</h3><span class="sub" style="cursor:pointer;color:var(--accent-text);font-weight:700" id="dash-ver-agenda">Ver todo</span></div>
            <div style="padding:.2rem 1.3rem 1rem">${agendaHtml}</div>
          </div>
        </div>
      </div>`;

    const goAgenda = root.querySelector("#dash-ver-agenda");
    if (goAgenda) goAgenda.addEventListener("click", () => Router.go("agenda"));
    const goLiq = root.querySelector("#dash-ver-liq");
    if (goLiq) goLiq.addEventListener("click", () => Router.go("liquidaciones"));
    root.querySelectorAll("[data-go-liq]").forEach((el) => el.addEventListener("click", () => Router.go("liquidaciones", el.dataset.goLiq)));
    root.querySelectorAll("[data-go]").forEach((el) => el.addEventListener("click", () => Router.go(...el.dataset.go.split("/"))));

    root.querySelectorAll("[data-countup]").forEach((el) => {
      const target = Number(el.dataset.countup);
      const fmt = (v) => Math.round(v).toLocaleString("es-AR");
      C.countUp(el, target, { format: fmt, duration: 900 });
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.dashboard = render;
})();
