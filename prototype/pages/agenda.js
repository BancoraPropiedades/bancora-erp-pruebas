/* =========================================================
   Página: Agenda
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const DOW = ["L", "M", "M", "J", "V", "S", "D"];
  const TIPOS = ["Visita", "Firma", "Vencimiento", "Llamada", "Reunión"];
  const TIPO_ICON = { Visita: "eye", Firma: "edit", Vencimiento: "alert-circle", Llamada: "phone", "Reunión": "users" };
  const TIPO_COLOR = {
    Visita: ["var(--gold-50)", "var(--accent-text)"],
    Firma: ["var(--sage-50)", "var(--sage)"],
    Vencimiento: ["var(--terracotta-50)", "var(--terracotta)"],
    Llamada: ["var(--duststeel-50)", "var(--duststeel)"],
    "Reunión": ["var(--gold-50)", "var(--accent-text)"],
  };
  const ESTADO_BADGE = { Confirmado: "sage", Pendiente: "gold", Realizado: "steel" };

  function nextId() {
    const nums = D.agenda.map((d) => parseInt(d.id.split("-")[1], 10)).filter((n) => !isNaN(n));
    return `AG-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, "0")}`;
  }
  function iso(y, m, d) { return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`; }

  function render(root) {
    const hoy = "2026-08-04";
    const hoyD = U.parseDate(hoy);
    const state = { year: hoyD.getFullYear(), month: hoyD.getMonth(), selectedDate: null, tipo: "" };

    function eventsOn(dateStr) { return D.agenda.filter((a) => a.fecha === dateStr); }

    function buildCells() {
      const first = new Date(state.year, state.month, 1);
      const startDow = (first.getDay() + 6) % 7;
      const daysInMonth = new Date(state.year, state.month + 1, 0).getDate();
      const daysInPrev = new Date(state.year, state.month, 0).getDate();
      const cells = [];
      for (let i = 0; i < startDow; i++) cells.push({ day: daysInPrev - startDow + 1 + i, out: true });
      for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, out: false, dateStr: iso(state.year, state.month, d) });
      while (cells.length % 7 !== 0) cells.push({ day: cells.length, out: true });
      return cells;
    }

    function calHtml() {
      const cells = buildCells();
      const monthName = U.MESES_LARGO[state.month];
      return `
        <div class="panel mini-cal">
          <div class="mini-cal-head">
            <button class="btn btn-ghost btn-icon btn-sm" data-cal="prev">${U.icon("chevron-left")}</button>
            <h4>${monthName} ${state.year}</h4>
            <button class="btn btn-ghost btn-icon btn-sm" data-cal="next">${U.icon("chevron-right")}</button>
          </div>
          <div class="mini-cal-grid">
            ${DOW.map((d) => `<div class="dow">${d}</div>`).join("")}
            ${cells.map((c) => {
              if (c.out) return `<div class="day out">${c.day}</div>`;
              const has = eventsOn(c.dateStr).length > 0;
              const isToday = c.dateStr === hoy;
              const isSel = c.dateStr === state.selectedDate;
              return `<div class="day ${isToday ? "today" : ""} ${has ? "has-event" : ""}" data-date="${c.dateStr}" style="${isSel && !isToday ? "box-shadow:inset 0 0 0 2px var(--accent-strong)" : ""}">${c.day}</div>`;
            }).join("")}
          </div>
        </div>
        <div class="panel panel-pad" style="margin-top:1.2rem">
          <div class="eyebrow" style="margin-bottom:.6rem">Este mes</div>
          <div style="display:flex;flex-direction:column;gap:.5rem">
            ${TIPOS.map((t) => {
              const n = D.agenda.filter((a) => a.fecha.startsWith(`${state.year}-${String(state.month + 1).padStart(2, "0")}`) && a.tipo === t).length;
              const [bg, fg] = TIPO_COLOR[t];
              return `<div style="display:flex;align-items:center;gap:.6rem;font-size:.82rem"><span style="width:22px;height:22px;border-radius:50%;background:${bg};color:${fg};display:flex;align-items:center;justify-content:center;flex-shrink:0">${U.icon(TIPO_ICON[t])}</span><span class="text-dim">${t}</span><b style="margin-left:auto">${n}</b></div>`;
            }).join("")}
          </div>
        </div>`;
    }

    function listHtml() {
      let rows = D.agenda.filter((a) => a.fecha.startsWith(`${state.year}-${String(state.month + 1).padStart(2, "0")}`));
      if (state.selectedDate) rows = rows.filter((a) => a.fecha === state.selectedDate);
      if (state.tipo) rows = rows.filter((a) => a.tipo === state.tipo);
      rows = rows.slice().sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));

      if (!rows.length) {
        return `<div class="empty-state">${U.icon("calendar")}<h4>Sin eventos</h4><p>No hay eventos que coincidan con el filtro seleccionado.</p></div>`;
      }
      return `<div class="agenda-list">${rows.map((a) => {
        const [bg, fg] = TIPO_COLOR[a.tipo] || ["var(--bg-sunken)", "var(--text-dim)"];
        const d = U.parseDate(a.fecha);
        return `<div class="agenda-row" data-id="${a.id}">
          <div class="agenda-time">${a.hora !== "—" ? a.hora : "—"}<small>${d.getDate()} ${U.MESES[d.getMonth()]}</small></div>
          <div class="agenda-type-icon" style="background:${bg};color:${fg}">${U.icon(TIPO_ICON[a.tipo] || "calendar")}</div>
          <div class="agenda-info"><b>${U.escapeHtml(a.titulo)}</b><small>Con ${U.escapeHtml(a.con)} · Responsable: ${U.escapeHtml(a.responsable)}</small></div>
          ${C.badge(a.estado, ESTADO_BADGE[a.estado])}
          <div class="cell-actions" style="margin-left:.6rem">
            <button class="btn btn-ghost btn-sm btn-icon" data-act="delete" title="Eliminar">${U.icon("trash")}</button>
          </div>
        </div>`;
      }).join("")}</div>`;
    }

    function paint() {
      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Agenda</b></div>
            <h1>Agenda</h1>
            <div class="sub">Visitas, firmas, vencimientos y llamados de seguimiento.</div>
          </div>
          <button class="btn btn-primary" data-act="new">${U.icon("plus")}Nuevo Evento</button>
        </div>
        <div class="agenda-layout">
          <div>${calHtml()}</div>
          <div class="panel">
            <div class="toolbar">
              <select class="filter-select" data-role="tipo">
                <option value="">Todos los tipos</option>
                ${TIPOS.map((t) => `<option value="${t}" ${state.tipo === t ? "selected" : ""}>${t}</option>`).join("")}
              </select>
              ${state.selectedDate ? `<span class="count-pill" style="margin-left:0">Filtrando: ${U.dateShort(state.selectedDate)} <a href="#" data-role="clear-date" style="margin-left:.4rem">(quitar)</a></span>` : ""}
              <span class="count-pill">${U.MESES_LARGO[state.month]} ${state.year}</span>
            </div>
            ${listHtml()}
          </div>
        </div>`;
      wire();
    }

    function wire() {
      root.querySelector('[data-cal="prev"]').addEventListener("click", () => {
        state.month--; if (state.month < 0) { state.month = 11; state.year--; }
        paint();
      });
      root.querySelector('[data-cal="next"]').addEventListener("click", () => {
        state.month++; if (state.month > 11) { state.month = 0; state.year++; }
        paint();
      });
      root.querySelectorAll(".day[data-date]").forEach((el) => {
        el.addEventListener("click", () => {
          state.selectedDate = state.selectedDate === el.dataset.date ? null : el.dataset.date;
          paint();
        });
      });
      const tipoSel = root.querySelector('[data-role="tipo"]');
      if (tipoSel) tipoSel.addEventListener("change", (e) => { state.tipo = e.target.value; paint(); });
      const clearDate = root.querySelector('[data-role="clear-date"]');
      if (clearDate) clearDate.addEventListener("click", (e) => { e.preventDefault(); state.selectedDate = null; paint(); });

      root.querySelector('[data-act="new"]').addEventListener("click", () => openForm());
      root.querySelectorAll('[data-act="delete"]').forEach((btn) => btn.addEventListener("click", async () => {
        const id = btn.closest("[data-id]").dataset.id;
        const ev = D.agenda.find((a) => a.id === id);
        const ok = await C.confirmDialog({ title: "Eliminar evento", text: `¿Eliminar "${ev.titulo}"?` });
        if (!ok) return;
        D.agenda.splice(D.agenda.indexOf(ev), 1);
        C.toast("Evento eliminado", "success");
        paint();
      }));
    }

    function openForm() {
      const sel = (options) => options.map((o) => `<option value="${U.escapeHtml(o)}">${U.escapeHtml(o)}</option>`).join("");
      const html = `
        <div class="modal-head"><h3>Nuevo Evento</h3><button class="btn btn-ghost btn-icon" data-close-modal>${U.icon("x")}</button></div>
        <form id="agenda-form">
          <div class="modal-body"><div class="form-grid">
            <div class="field span-2"><label>Título<span class="req">*</span></label><input name="titulo" required/></div>
            <div class="field"><label>Tipo</label><select name="tipo">${sel(TIPOS)}</select></div>
            <div class="field"><label>Estado</label><select name="estado">${sel(["Pendiente", "Confirmado", "Realizado"])}</select></div>
            <div class="field"><label>Fecha</label><input type="date" name="fecha" value="${state.selectedDate || hoy}" required/></div>
            <div class="field"><label>Hora</label><input type="time" name="hora" value="10:00"/></div>
            <div class="field"><label>Con</label><input name="con" placeholder="Cliente / inquilino / propietario"/></div>
            <div class="field"><label>Responsable</label><select name="responsable">${sel(D.usuarios.map((u) => u.nombre))}</select></div>
          </div></div>
          <div class="modal-foot">
            <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${U.icon("check")}Guardar</button>
          </div>
        </form>`;
      const m = C.showModal(html);
      m.overlay.querySelector("#agenda-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const values = { id: nextId() };
        fd.forEach((v, k) => (values[k] = v));
        D.agenda.push(values);
        m.close();
        C.toast("Evento creado", "success");
        paint();
      });
    }

    paint();
  }

  window.Pages = window.Pages || {};
  window.Pages.agenda = render;
})();
