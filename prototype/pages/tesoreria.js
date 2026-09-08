/* =========================================================
   Página: Tesorería
   Motor financiero único: Carteras (ámbito empresarial o personal)
   acumulan Movimientos Financieros. Ninguna Cartera guarda saldo
   propio — siempre se calcula sumando sus movimientos.
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const TIPO_MOV_BADGE = { "Ingreso": "sage", "Egreso": "terra", "Transferencia": "steel" };
  const AMBITO_BADGE = { "Empresarial": "gold", "Personal": "steel" };

  function nextId(data, prefix) {
    const nums = data.map((d) => parseInt(String(d.id).split("-")[1], 10)).filter((n) => !isNaN(n));
    return `${prefix}-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, "0")}`;
  }
  function cartera(id) { return D.carteras.find((c) => c.id === id); }
  function contactoNombre(id) {
    const p = D.propietarios.find((x) => x.id === id) || D.proveedores.find((x) => x.id === id);
    return p ? p.nombre : id;
  }
  function saldoDe(carteraId) {
    let saldo = 0;
    D.movimientos.forEach((m) => {
      if (m.tipo === "Transferencia") {
        if (m.carteraId === carteraId) saldo -= m.monto;
        if (m.carteraDestinoId === carteraId) saldo += m.monto;
      } else if (m.carteraId === carteraId) {
        saldo += m.tipo === "Ingreso" ? m.monto : -m.monto;
      }
    });
    return saldo;
  }

  function render(root) {
    const state = { filtroCartera: "", filtroTipo: "" };

    function movimientos() {
      let rows = D.movimientos.slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
      if (state.filtroCartera) rows = rows.filter((m) => m.carteraId === state.filtroCartera || m.carteraDestinoId === state.filtroCartera);
      if (state.filtroTipo) rows = rows.filter((m) => m.tipo === state.filtroTipo);
      return rows;
    }

    function paint() {
      const empresariales = D.carteras.filter((c) => c.ambito === "Empresarial");
      const personales = D.carteras.filter((c) => c.ambito === "Personal");
      const saldoEmpresarialARS = empresariales.filter((c) => c.moneda === "ARS").reduce((s, c) => s + saldoDe(c.id), 0);
      const obligacionesPendientes = D.obligaciones.filter((o) => o.estado === "Pendiente");
      const totalObligaciones = obligacionesPendientes.reduce((s, o) => s + (o.moneda === "ARS" ? o.monto : 0), 0);

      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Tesorería</b></div>
            <h1>Tesorería</h1>
            <div class="sub">Carteras, movimientos y vencimientos — de la operación de la inmobiliaria y de las finanzas personales de los propietarios, sin mezclarlas.</div>
          </div>
          <button class="btn btn-primary" data-act="new-mov">${U.icon("plus")}Nuevo Movimiento</button>
        </div>

        <div class="stat-strip">
          <div class="stat-cell"><div class="stat-label">Saldo empresarial (ARS)</div><div class="stat-value tnum">${U.money(saldoEmpresarialARS, "ARS")}</div></div>
          <div class="stat-cell"><div class="stat-label">Carteras activas</div><div class="stat-value tnum">${D.carteras.length}</div><div class="stat-trend"><span class="dot" style="background:var(--gold)"></span>${empresariales.length} empresariales · ${personales.length} personales</div></div>
          <div class="stat-cell"><div class="stat-label">Obligaciones pendientes</div><div class="stat-value tnum">${obligacionesPendientes.length}</div><div class="stat-trend down"><span class="dot"></span>${U.money(totalObligaciones, "ARS")}</div></div>
        </div>

        <div class="panel" style="margin-bottom:1.2rem">
          <div class="panel-head"><div><h3>Carteras</h3><div class="sub">Cuentas, cajas y otras fuentes financieras.</div></div></div>
          <div class="cartera-grid">
            ${D.carteras.map((c) => `
              <div class="cartera-card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:.5rem">
                  <div class="kpi-icon ${c.tipo === "Caja" ? "steel" : "gold"}">${U.icon(c.tipo === "Caja" ? "briefcase" : "credit-card")}</div>
                  ${C.badge(c.ambito, AMBITO_BADGE[c.ambito])}
                </div>
                <b style="display:block;margin-top:.8rem;font-size:.92rem">${U.escapeHtml(c.nombre)}</b>
                <small class="text-faint">${U.escapeHtml(c.tipo)}${c.banco && c.banco !== "—" ? " · " + U.escapeHtml(c.banco) : ""}${c.contactoId ? " · " + U.escapeHtml(contactoNombre(c.contactoId)) : ""}</small>
                <div class="cartera-saldo tnum">${U.money(saldoDe(c.id), c.moneda)}</div>
              </div>`).join("")}
          </div>
        </div>

        <div class="dash-grid">
          <div class="panel">
            <div class="panel-head"><div><h3>Movimientos</h3><div class="sub">Ingresos, egresos y transferencias entre carteras.</div></div></div>
            <div class="toolbar" style="border-top:1px solid var(--hairline)">
              <select class="filter-select" data-role="cartera"><option value="">Todas las carteras</option>${D.carteras.map((c) => `<option value="${c.id}" ${state.filtroCartera === c.id ? "selected" : ""}>${U.escapeHtml(c.nombre)}</option>`).join("")}</select>
              <select class="filter-select" data-role="tipo"><option value="">Todos los tipos</option>${["Ingreso", "Egreso", "Transferencia"].map((t) => `<option value="${t}" ${state.filtroTipo === t ? "selected" : ""}>${t}</option>`).join("")}</select>
              <span class="count-pill">${movimientos().length} movimiento${movimientos().length === 1 ? "" : "s"}</span>
            </div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Concepto</th><th>Cartera</th><th>Tipo</th><th>Categoría</th><th>Monto</th><th>Fecha</th></tr></thead><tbody>
              ${movimientos().length ? movimientos().map((m) => `
                <tr><td class="cell-primary">${U.escapeHtml(m.concepto)}</td>
                  <td>${U.escapeHtml(cartera(m.carteraId) ? cartera(m.carteraId).nombre : m.carteraId)}${m.carteraDestinoId ? ` → ${U.escapeHtml(cartera(m.carteraDestinoId).nombre)}` : ""}</td>
                  <td>${C.badge(m.tipo, TIPO_MOV_BADGE[m.tipo])}</td>
                  <td>${U.escapeHtml(m.categoria)}</td>
                  <td class="${m.tipo === "Egreso" ? "text-dim" : ""}">${m.tipo === "Egreso" ? "−" : m.tipo === "Ingreso" ? "+" : ""}${U.money(m.monto, m.moneda)}</td>
                  <td>${U.dateShort(m.fecha)}</td></tr>`).join("") : `<tr><td colspan="6"><div class="empty-state">${U.icon("dollar-sign")}<p>Sin movimientos con esos filtros.</p></div></td></tr>`}
            </tbody></table></div>
          </div>

          <div class="panel">
            <div class="panel-head"><h3>Próximos vencimientos</h3></div>
            <div style="padding:.2rem 1.3rem 1rem">
              ${obligacionesPendientes.length ? obligacionesPendientes.sort((a, b) => a.vencimiento.localeCompare(b.vencimiento)).map((o) => {
                const d = U.parseDate(o.vencimiento);
                return `<div class="mini-agenda-item">
                  <div class="mini-agenda-date"><div class="d">${d.getDate()}</div><div class="m">${U.MESES[d.getMonth()]}</div></div>
                  <div class="mini-agenda-text"><b>${U.escapeHtml(o.concepto)}</b><small>${U.money(o.monto, o.moneda)}</small></div>
                </div>`;
              }).join("") : `<p class="text-dim" style="padding:.6rem 0;font-size:.85rem">Sin vencimientos pendientes.</p>`}
            </div>
          </div>
        </div>`;

      root.querySelector('[data-role="cartera"]').addEventListener("change", (e) => { state.filtroCartera = e.target.value; paint(); });
      root.querySelector('[data-role="tipo"]').addEventListener("change", (e) => { state.filtroTipo = e.target.value; paint(); });
      root.querySelector('[data-act="new-mov"]').addEventListener("click", openMovForm);
    }

    function openMovForm() {
      const sel = (options, current) => options.map((o) => {
        const v = typeof o === "string" ? o : o.value, l = typeof o === "string" ? o : o.label;
        return `<option value="${U.escapeHtml(v)}" ${String(current) === String(v) ? "selected" : ""}>${U.escapeHtml(l)}</option>`;
      }).join("");
      const html = `
        <div class="modal-head"><h3>Nuevo Movimiento</h3><button class="btn btn-ghost btn-icon" data-close-modal>${U.icon("x")}</button></div>
        <form id="mov-form">
          <div class="modal-body"><div class="form-grid">
            <div class="field span-2"><label>Concepto<span class="req">*</span></label><input name="concepto" required/></div>
            <div class="field"><label>Cartera<span class="req">*</span></label><select name="carteraId">${sel(D.carteras.map((c) => ({ value: c.id, label: c.nombre })), D.carteras[0].id)}</select></div>
            <div class="field"><label>Tipo</label><select name="tipo" id="mov-tipo">${sel(["Ingreso", "Egreso", "Transferencia"], "Ingreso")}</select></div>
            <div class="field" id="campo-destino" style="display:none"><label>Cartera destino</label><select name="carteraDestinoId">${sel(D.carteras.map((c) => ({ value: c.id, label: c.nombre })), D.carteras[1] ? D.carteras[1].id : D.carteras[0].id)}</select></div>
            <div class="field"><label>Categoría</label><input name="categoria" value="Varios"/></div>
            <div class="field"><label>Monto<span class="req">*</span></label><input type="number" name="monto" required/></div>
            <div class="field"><label>Moneda</label><select name="moneda">${sel(["ARS", "USD"], "ARS")}</select></div>
            <div class="field"><label>Fecha</label><input type="date" name="fecha" value="2026-08-26"/></div>
          </div></div>
          <div class="modal-foot">
            <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${U.icon("check")}Guardar</button>
          </div>
        </form>`;
      const m = C.showModal(html);
      const tipoSel = m.overlay.querySelector("#mov-tipo");
      const campoDestino = m.overlay.querySelector("#campo-destino");
      tipoSel.addEventListener("change", () => { campoDestino.style.display = tipoSel.value === "Transferencia" ? "" : "none"; });
      m.overlay.querySelector("#mov-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const values = {};
        fd.forEach((val, key) => { values[key] = key === "monto" ? Number(val) || 0 : val; });
        if (values.tipo !== "Transferencia") delete values.carteraDestinoId;
        values.id = nextId(D.movimientos, "MV");
        D.movimientos.unshift(values);
        m.close();
        C.toast("Movimiento registrado", "success");
        paint();
      });
    }

    paint();
  }

  window.Pages = window.Pages || {};
  window.Pages.tesoreria = render;
})();
