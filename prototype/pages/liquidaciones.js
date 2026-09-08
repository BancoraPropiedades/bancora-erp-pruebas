/* =========================================================
   Página: Liquidaciones a propietarios
   Representa el proceso real de rendición de cuentas, no una carga
   de un importe suelto:

   CONTRATO → ALQUILER DEL PERÍODO → COBRANZA → GASTOS DEL PERÍODO →
   ASIGNACIÓN DE RESPONSABILIDAD → LIQUIDACIÓN → PROPIETARIO

   Tres vistas dentro del mismo módulo (por hash param):
   - #/liquidaciones            → listado de liquidaciones
   - #/liquidaciones/gastos     → gastos del período (previo a cerrar una liquidación)
   - #/liquidaciones/LQ-xxx     → detalle transparente de una liquidación
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const ESTADOS_LIQ = ["Pendiente", "En revisión", "Lista para enviar", "Enviada", "Pagada"];
  const ESTADO_LIQ_BADGE = { "Pendiente": "neutral", "En revisión": "gold", "Lista para enviar": "steel", "Enviada": "steel", "Pagada": "sage" };
  const ESTADOS_GASTO = ["Pendiente", "En revisión", "Aprobado", "Rechazado"];
  const ESTADO_GASTO_BADGE = { "Pendiente": "neutral", "En revisión": "gold", "Aprobado": "sage", "Rechazado": "terra" };
  const RESPONSABLES = ["Inquilino", "Propietario", "A determinar"];
  const RESPONSABLE_BADGE = { "Inquilino": "steel", "Propietario": "gold", "A determinar": "terra" };
  const PAGADORES = ["Inquilino", "Propietario", "Inmobiliaria"];
  const COMPROBANTE_TIPOS = ["Factura", "Recibo", "Comprobante de transferencia", "Presupuesto", "Foto", "PDF"];
  const COMPROBANTE_ICON = { "Factura": "file-text", "Recibo": "file-text", "Comprobante de transferencia": "credit-card", "Presupuesto": "file-sheet", "Foto": "file-image", "PDF": "file" };

  function propietario(id) { return D.propietarios.find((x) => x.id === id); }
  function propiedad(id) { return D.propiedades.find((x) => x.id === id); }
  function contrato(id) { return D.contratos.find((x) => x.id === id); }
  function alquilerDeContrato(id) { return D.alquileres.find((x) => x.contratoId === id); }
  function inquilino(id) { return D.inquilinos.find((x) => x.id === id); }
  function proveedor(id) { return id ? D.proveedores.find((x) => x.id === id) : null; }
  function propietarioName(id) { const p = propietario(id); return p ? p.nombre : id; }
  function propLabel(id) { const p = propiedad(id); return p ? p.titulo : id; }
  function propDireccion(id) { const p = propiedad(id); return p ? `${p.direccion}, ${p.barrio}` : "—"; }

  function nextId(data, prefix, start) {
    const nums = data.map((d) => parseInt(String(d.id).split("-")[1], 10)).filter((n) => !isNaN(n));
    return `${prefix}-${(nums.length ? Math.max(...nums) : start) + 1}`;
  }

  function gastosIncluidos(liq) {
    return (liq.gastosIds || []).map((id) => D.gastos.find((g) => g.id === id)).filter(Boolean);
  }
  function otrosGastosDelPeriodo(liq) {
    return D.gastos.filter((g) => g.propiedadId === liq.propiedadId && g.fecha.slice(0, 7) === liq.periodo && !(liq.gastosIds || []).includes(g.id));
  }
  function calcularNeto(liq) {
    const gastosProp = gastosIncluidos(liq).filter((g) => g.responsable === "Propietario").reduce((s, g) => s + g.importe, 0);
    return liq.montoBruto - gastosProp - liq.comisionMonto;
  }

  function periodoLabel(periodo) {
    if (!periodo) return "—";
    const [y, m] = periodo.split("-");
    return `${U.MESES_LARGO[Number(m) - 1]} ${y}`;
  }

  /* ================= Router de sub-vistas ================= */

  function render(root, param) {
    if (param && param !== "gastos" && /^LQ-/.test(param)) return renderDetalle(root, param);
    if (param === "gastos") return renderGastos(root);
    return renderListado(root);
  }

  function tabsHtml(active) {
    return `<div class="tabs" style="padding:0;border-bottom:none;margin-bottom:1.3rem">
      <button class="tab-btn ${active === "liq" ? "active" : ""}" data-tab="liq">Liquidaciones</button>
      <button class="tab-btn ${active === "gastos" ? "active" : ""}" data-tab="gastos">Gastos del período</button>
    </div>`;
  }
  function wireTabs(root) {
    root.querySelectorAll("[data-tab]").forEach((btn) => btn.addEventListener("click", () => {
      Router.go("liquidaciones", btn.dataset.tab === "gastos" ? "gastos" : null);
    }));
  }

  /* ================= Listado ================= */

  function renderListado(root) {
    const state = { query: "", estado: "", page: 1, pageSize: 8 };

    function rows() {
      let rs = D.liquidaciones.slice().sort((a, b) => (b.periodo + b.fecha).localeCompare(a.periodo + a.fecha));
      if (state.query) {
        const q = state.query.toLowerCase();
        rs = rs.filter((r) => [propietarioName(r.propietarioId), propLabel(r.propiedadId), r.id, r.periodo].join(" ").toLowerCase().includes(q));
      }
      if (state.estado) rs = rs.filter((r) => r.estado === state.estado);
      return rs;
    }

    function paint() {
      const all = rows();
      const totalPendienteNeto = D.liquidaciones.filter((l) => l.estado !== "Pagada").reduce((s, l) => s + calcularNeto(l), 0);
      const enRevision = D.liquidaciones.filter((l) => l.estado === "En revisión").length;
      const listas = D.liquidaciones.filter((l) => l.estado === "Lista para enviar").length;
      const aDeterminar = D.gastos.filter((g) => g.responsable === "A determinar").length;

      const totalPages = Math.max(1, Math.ceil(all.length / state.pageSize));
      state.page = Math.min(state.page, totalPages);
      const pageRows = all.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);

      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Liquidaciones</b></div>
            <h1>Liquidaciones</h1>
            <div class="sub">De la cobranza del período al neto que recibe cada propietario — con cada descuento a la vista.</div>
          </div>
          <button class="btn btn-primary" data-act="new">${U.icon("plus")}Nueva Liquidación</button>
        </div>

        <div class="stat-strip">
          <div class="stat-cell"><div class="stat-label">Por liquidar (no pagadas)</div><div class="stat-value tnum">${U.money(totalPendienteNeto, "ARS")}</div></div>
          <div class="stat-cell"><div class="stat-label">En revisión</div><div class="stat-value tnum">${enRevision}</div></div>
          <div class="stat-cell"><div class="stat-label">Listas para enviar</div><div class="stat-value tnum">${listas}</div></div>
          <div class="stat-cell"><div class="stat-label">Gastos a determinar</div><div class="stat-value tnum">${aDeterminar}</div><div class="stat-trend ${aDeterminar ? "down" : ""}">${aDeterminar ? "requieren definir responsable" : "todo asignado"}</div></div>
        </div>

        ${tabsHtml("liq")}

        <div class="panel">
          <div class="toolbar">
            <div class="searchbox">${U.icon("search")}<input type="text" placeholder="Buscar por propietario, propiedad o período..." value="${U.escapeHtml(state.query)}" data-role="search"/></div>
            <select class="filter-select" data-role="estado">
              <option value="">Todos los estados</option>
              ${ESTADOS_LIQ.map((e) => `<option value="${e}" ${state.estado === e ? "selected" : ""}>${e}</option>`).join("")}
            </select>
            <span class="count-pill">${all.length} liquidación${all.length === 1 ? "" : "es"}</span>
          </div>
          <div class="table-wrap"><table class="data-table"><thead><tr>
            <th>Propietario</th><th>Propiedad</th><th>Período</th><th>Bruto</th><th>Gastos</th><th>Comisión</th><th>Neto a pagar</th><th>Estado</th><th></th>
          </tr></thead><tbody>
          ${pageRows.length ? pageRows.map((r) => {
            const neto = calcularNeto(r);
            const gastosProp = gastosIncluidos(r).filter((g) => g.responsable === "Propietario").reduce((s, g) => s + g.importe, 0);
            return `<tr data-id="${r.id}" style="cursor:pointer">
              <td><div class="cell-with-avatar">${C.avatar(propietarioName(r.propietarioId))}<div><div class="cell-primary">${U.escapeHtml(propietarioName(r.propietarioId))}</div><div class="cell-sub">${U.escapeHtml(r.id)}</div></div></div></td>
              <td>${U.escapeHtml(propLabel(r.propiedadId))}</td>
              <td>${U.escapeHtml(periodoLabel(r.periodo))}</td>
              <td>${U.money(r.montoBruto, "ARS")}</td>
              <td>${gastosProp ? U.money(gastosProp, "ARS") : "—"}</td>
              <td>${U.money(r.comisionMonto, "ARS")} <span class="cell-sub">(${r.comisionPct}%)</span></td>
              <td><span class="cell-primary">${U.money(neto, "ARS")}</span></td>
              <td>${C.badge(r.estado, ESTADO_LIQ_BADGE[r.estado])}</td>
              <td><div class="cell-actions"><button class="btn btn-ghost btn-sm btn-icon" data-act="delete" title="Eliminar">${U.icon("trash")}</button></div></td>
            </tr>`;
          }).join("") : `<tr><td colspan="9"><div class="empty-state">${U.icon("credit-card")}<h4>Sin liquidaciones</h4><p>No se encontraron liquidaciones con esos criterios.</p></div></td></tr>`}
          </tbody></table></div>
          <div class="pagination">
            <span>Página ${state.page} de ${totalPages}</span>
            <div class="pg-btns">
              <button class="pg-btn" data-page="prev" ${state.page <= 1 ? "disabled" : ""}>${U.icon("chevron-left")}</button>
              <button class="pg-btn" data-page="next" ${state.page >= totalPages ? "disabled" : ""}>${U.icon("chevron-right")}</button>
            </div>
          </div>
        </div>`;

      wireTabs(root);

      const search = root.querySelector('[data-role="search"]');
      search.addEventListener("input", (e) => { state.query = e.target.value; state.page = 1; paint(); });
      search.focus(); search.selectionStart = search.selectionEnd = search.value.length;
      root.querySelector('[data-role="estado"]').addEventListener("change", (e) => { state.estado = e.target.value; state.page = 1; paint(); });

      const prev = root.querySelector('[data-page="prev"]'), next = root.querySelector('[data-page="next"]');
      if (prev) prev.addEventListener("click", () => { state.page--; paint(); });
      if (next) next.addEventListener("click", () => { state.page++; paint(); });

      root.querySelectorAll("tbody tr[data-id]").forEach((tr) => {
        tr.addEventListener("click", (e) => {
          if (e.target.closest("[data-act]")) return;
          Router.go("liquidaciones", tr.dataset.id);
        });
      });
      root.querySelectorAll('[data-act="delete"]').forEach((btn) => btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = btn.closest("tr").dataset.id;
        const liq = D.liquidaciones.find((x) => x.id === id);
        const ok = await C.confirmDialog({ title: "Eliminar liquidación", text: `¿Eliminar la liquidación ${id} de ${propietarioName(liq.propietarioId)}? Esta acción no se puede deshacer.` });
        if (!ok) return;
        D.liquidaciones.splice(D.liquidaciones.indexOf(liq), 1);
        C.toast("Liquidación eliminada", "success");
        paint();
      }));

      root.querySelector('[data-act="new"]').addEventListener("click", openNewForm);
    }

    function openNewForm() {
      const contratosAlquiler = D.contratos.filter((c) => c.tipo === "Alquiler");
      const html = `
        <div class="modal-head"><h3>Nueva Liquidación</h3><button class="btn btn-ghost btn-icon" data-close-modal>${U.icon("x")}</button></div>
        <form id="liq-form">
          <div class="modal-body"><div class="form-grid">
            <div class="field span-2"><label>Contrato de alquiler<span class="req">*</span></label>
              <select name="contratoId" required>${contratosAlquiler.map((c) => `<option value="${c.id}">${c.id} · ${propLabel(c.propiedadId)} · ${propietarioName(c.propietarioId)}</option>`).join("")}</select>
              <span class="hint">La propiedad, el propietario y el monto bruto se completan a partir del contrato.</span>
            </div>
            <div class="field"><label>Período (AAAA-MM)<span class="req">*</span></label><input name="periodo" required placeholder="2026-08" value="2026-08"/></div>
            <div class="field"><label>Comisión (%)</label><input type="number" name="comisionPct" value="8" step="0.5"/></div>
          </div></div>
          <div class="modal-foot">
            <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${U.icon("check")}Generar</button>
          </div>
        </form>`;
      const m = C.showModal(html);
      m.overlay.querySelector("#liq-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const ct = contrato(fd.get("contratoId"));
        const bruto = ct.monto;
        const pct = Number(fd.get("comisionPct")) || 0;
        const comisionMonto = Math.round(bruto * pct / 100);
        const liq = {
          id: nextId(D.liquidaciones, "LQ", 400),
          propietarioId: ct.propietarioId, propiedadId: ct.propiedadId, contratoId: ct.id,
          periodo: fd.get("periodo"), montoBruto: bruto, comisionPct: pct, comisionMonto,
          gastosIds: [], gastosTotal: 0, montoNeto: bruto - comisionMonto,
          estado: "Pendiente", fecha: "2026-08-26",
        };
        D.liquidaciones.unshift(liq);
        m.close();
        C.toast("Liquidación generada", "success");
        Router.go("liquidaciones", liq.id);
      });
    }

    paint();
  }

  /* ================= Gastos del período ================= */

  function renderGastos(root) {
    const state = { query: "", propiedad: "", responsable: "", estado: "", page: 1, pageSize: 9 };

    function rows() {
      let rs = D.gastos.slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
      if (state.query) {
        const q = state.query.toLowerCase();
        rs = rs.filter((g) => [g.concepto, propLabel(g.propiedadId), g.id].join(" ").toLowerCase().includes(q));
      }
      if (state.propiedad) rs = rs.filter((g) => g.propiedadId === state.propiedad);
      if (state.responsable) rs = rs.filter((g) => g.responsable === state.responsable);
      if (state.estado) rs = rs.filter((g) => g.estado === state.estado);
      return rs;
    }

    function paint() {
      const all = rows();
      const propsConGastos = [...new Set(D.gastos.map((g) => g.propiedadId))];
      const sinAsignar = D.gastos.filter((g) => !g.liquidacionId).length;

      const totalPages = Math.max(1, Math.ceil(all.length / state.pageSize));
      state.page = Math.min(state.page, totalPages);
      const pageRows = all.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);

      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Liquidaciones</b> / Gastos del período</div>
            <h1>Gastos del período</h1>
            <div class="sub">Se acumulan por propiedad hasta que se cierra la liquidación correspondiente — ${sinAsignar} sin incluir todavía en una liquidación.</div>
          </div>
          <button class="btn btn-primary" data-act="new">${U.icon("plus")}Nuevo Gasto</button>
        </div>

        ${tabsHtml("gastos")}

        <div class="panel">
          <div class="toolbar">
            <div class="searchbox">${U.icon("search")}<input type="text" placeholder="Buscar por concepto o propiedad..." value="${U.escapeHtml(state.query)}" data-role="search"/></div>
            <select class="filter-select" data-role="propiedad"><option value="">Todas las propiedades</option>${propsConGastos.map((id) => `<option value="${id}" ${state.propiedad === id ? "selected" : ""}>${U.escapeHtml(propLabel(id))}</option>`).join("")}</select>
            <select class="filter-select" data-role="responsable"><option value="">Todo responsable</option>${RESPONSABLES.map((r) => `<option value="${r}" ${state.responsable === r ? "selected" : ""}>${r}</option>`).join("")}</select>
            <select class="filter-select" data-role="estado"><option value="">Todo estado</option>${ESTADOS_GASTO.map((e) => `<option value="${e}" ${state.estado === e ? "selected" : ""}>${e}</option>`).join("")}</select>
            <span class="count-pill">${all.length} gasto${all.length === 1 ? "" : "s"}</span>
          </div>
          <div class="table-wrap"><table class="data-table"><thead><tr>
            <th>Concepto</th><th>Propiedad</th><th>Fecha</th><th>Importe</th><th>Responsable</th><th>Pagado por</th><th>Comprobante</th><th>Estado</th><th></th>
          </tr></thead><tbody>
          ${pageRows.length ? pageRows.map((g) => `
            <tr data-id="${g.id}" style="cursor:pointer">
              <td><div class="cell-primary">${U.escapeHtml(g.concepto)}</div>${g.liquidacionId ? `<div class="cell-sub">Incluido en ${U.escapeHtml(g.liquidacionId)}</div>` : ""}</td>
              <td>${U.escapeHtml(propLabel(g.propiedadId))}</td>
              <td>${U.dateShort(g.fecha)}</td>
              <td>${U.money(g.importe, g.moneda)}</td>
              <td>${C.badge(g.responsable, RESPONSABLE_BADGE[g.responsable])}</td>
              <td>${U.escapeHtml(g.pagadoPor || "—")}</td>
              <td><span class="chip">${U.icon(COMPROBANTE_ICON[g.comprobanteTipo] || "file")}${U.escapeHtml(g.comprobanteTipo || "—")}</span></td>
              <td>${C.badge(g.estado, ESTADO_GASTO_BADGE[g.estado])}</td>
              <td><div class="cell-actions"><button class="btn btn-ghost btn-sm btn-icon" data-act="delete" title="Eliminar">${U.icon("trash")}</button></div></td>
            </tr>`).join("") : `<tr><td colspan="9"><div class="empty-state">${U.icon("inbox-empty")}<h4>Sin gastos</h4><p>No se encontraron gastos con esos criterios.</p></div></td></tr>`}
          </tbody></table></div>
          <div class="pagination">
            <span>Página ${state.page} de ${totalPages}</span>
            <div class="pg-btns">
              <button class="pg-btn" data-page="prev" ${state.page <= 1 ? "disabled" : ""}>${U.icon("chevron-left")}</button>
              <button class="pg-btn" data-page="next" ${state.page >= totalPages ? "disabled" : ""}>${U.icon("chevron-right")}</button>
            </div>
          </div>
        </div>`;

      wireTabs(root);
      const search = root.querySelector('[data-role="search"]');
      search.addEventListener("input", (e) => { state.query = e.target.value; state.page = 1; paint(); });
      search.focus(); search.selectionStart = search.selectionEnd = search.value.length;
      ["propiedad", "responsable", "estado"].forEach((k) => {
        root.querySelector(`[data-role="${k}"]`).addEventListener("change", (e) => { state[k] = e.target.value; state.page = 1; paint(); });
      });
      const prev = root.querySelector('[data-page="prev"]'), next = root.querySelector('[data-page="next"]');
      if (prev) prev.addEventListener("click", () => { state.page--; paint(); });
      if (next) next.addEventListener("click", () => { state.page++; paint(); });

      root.querySelectorAll("tbody tr[data-id]").forEach((tr) => tr.addEventListener("click", (e) => {
        if (e.target.closest("[data-act]")) return;
        openGastoModal(D.gastos.find((g) => g.id === tr.dataset.id), paint);
      }));
      root.querySelectorAll('[data-act="delete"]').forEach((btn) => btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = btn.closest("tr").dataset.id;
        const g = D.gastos.find((x) => x.id === id);
        const ok = await C.confirmDialog({ title: "Eliminar gasto", text: `¿Eliminar "${g.concepto}"? Esta acción no se puede deshacer.` });
        if (!ok) return;
        D.gastos.splice(D.gastos.indexOf(g), 1);
        C.toast("Gasto eliminado", "success");
        paint();
      }));
      root.querySelector('[data-act="new"]').addEventListener("click", () => openGastoModal(null, paint));
    }

    paint();
  }

  function openGastoModal(g, onSaved) {
    const isNew = !g;
    const v = g || { propiedadId: D.propiedades[0].id, contratoId: "", concepto: "", importe: "", moneda: "ARS", fecha: "2026-08-26", proveedorId: "", pagadoPor: "Inmobiliaria", responsable: "A determinar", comprobanteTipo: "Factura", comprobanteNombre: "", observaciones: "", estado: "Pendiente" };
    const sel = (options, current) => options.map((o) => {
      const val = typeof o === "string" ? o : o.value, lab = typeof o === "string" ? o : o.label;
      return `<option value="${U.escapeHtml(val)}" ${String(current) === String(val) ? "selected" : ""}>${U.escapeHtml(lab)}</option>`;
    }).join("");
    const html = `
      <div class="modal-head"><h3>${isNew ? "Nuevo Gasto" : "Detalle del gasto"}</h3><button class="btn btn-ghost btn-icon" data-close-modal>${U.icon("x")}</button></div>
      <form id="gasto-form">
        <div class="modal-body"><div class="form-grid">
          <div class="field span-2"><label>Concepto<span class="req">*</span></label><input name="concepto" required value="${U.escapeHtml(v.concepto)}"/></div>
          <div class="field"><label>Propiedad<span class="req">*</span></label><select name="propiedadId">${sel(D.propiedades.map((p) => ({ value: p.id, label: `${p.id} · ${p.titulo}` })), v.propiedadId)}</select></div>
          <div class="field"><label>Proveedor</label><select name="proveedorId"><option value="">— Sin proveedor —</option>${sel(D.proveedores.map((p) => ({ value: p.id, label: p.nombre })), v.proveedorId)}</select></div>
          <div class="field"><label>Importe<span class="req">*</span></label><input type="number" name="importe" required value="${U.escapeHtml(v.importe)}"/></div>
          <div class="field"><label>Moneda</label><select name="moneda">${sel(["ARS", "USD"], v.moneda)}</select></div>
          <div class="field"><label>Fecha</label><input type="date" name="fecha" value="${U.escapeHtml(v.fecha)}"/></div>
          <div class="field"><label>Pagado por</label><select name="pagadoPor">${sel(PAGADORES, v.pagadoPor)}</select></div>
          <div class="field"><label>Responsable<span class="req">*</span></label><select name="responsable">${sel(RESPONSABLES, v.responsable)}</select><span class="hint">Quién debe asumir el costo (afecta la liquidación al propietario).</span></div>
          <div class="field"><label>Estado</label><select name="estado">${sel(ESTADOS_GASTO, v.estado)}</select></div>
          <div class="field"><label>Tipo de comprobante</label><select name="comprobanteTipo">${sel(COMPROBANTE_TIPOS, v.comprobanteTipo)}</select></div>
          <div class="field span-2"><label>Nombre del comprobante</label><input name="comprobanteNombre" placeholder="Factura_proveedor_fecha.pdf" value="${U.escapeHtml(v.comprobanteNombre)}"/></div>
          <div class="field span-2"><label>Observaciones</label><textarea name="observaciones" placeholder="Notas internas sobre este gasto...">${U.escapeHtml(v.observaciones)}</textarea></div>
        </div></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${U.icon("check")}Guardar</button>
        </div>
      </form>`;
    const m = C.showModal(html);
    m.overlay.querySelector("#gasto-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const values = {};
      fd.forEach((val, key) => { values[key] = key === "importe" ? Number(val) || 0 : val; });
      values.proveedorId = values.proveedorId || null;
      const p = propiedad(values.propiedadId);
      values.contratoId = (D.contratos.find((c) => c.propiedadId === values.propiedadId && c.tipo === "Alquiler") || {}).id || null;
      if (isNew) {
        values.id = nextId(D.gastos, "GS", 0);
        values.liquidacionId = null;
        D.gastos.unshift(values);
      } else {
        Object.assign(g, values);
      }
      m.close();
      C.toast(isNew ? "Gasto registrado" : "Gasto actualizado", "success");
      if (onSaved) onSaved();
    });
  }

  /* ================= Detalle de una liquidación ================= */

  function flowStripHtml(liq) {
    const nodes = [
      { label: "Contrato", sub: liq.contratoId, route: "contratos" },
      { label: "Alquiler del período", sub: U.money(liq.montoBruto, "ARS"), route: "alquileres" },
      { label: "Cobranza", sub: periodoLabel(liq.periodo), route: "cobranzas" },
      { label: "Gastos del período", sub: `${gastosIncluidos(liq).length + otrosGastosDelPeriodo(liq).length} registrados`, route: "liquidaciones/gastos" },
      { label: "Asignación de responsabilidad", sub: "Inquilino / Propietario", route: null },
      { label: "Liquidación", sub: liq.id, route: null },
      { label: "Propietario", sub: propietarioName(liq.propietarioId), route: "propietarios" },
    ];
    return `<div class="liq-flow">${nodes.map((n, i) => `
      ${i > 0 ? `<span class="liq-flow-arrow">${U.icon("chevron-right")}</span>` : ""}
      <div class="liq-flow-node ${n.route ? "is-link" : ""}" ${n.route ? `data-go="${n.route}"` : ""}>
        <b>${U.escapeHtml(n.label)}</b><small>${U.escapeHtml(n.sub)}</small>
      </div>`).join("")}</div>`;
  }

  function gastoRowHtml(g, incluye) {
    const prov = proveedor(g.proveedorId);
    return `<div class="liq-gasto-row" data-gasto="${g.id}">
      <div class="liq-gasto-summary">
        <span class="liq-gasto-toggle">${U.icon("chevron-down")}</span>
        <div class="liq-gasto-main">
          <b>${U.escapeHtml(g.concepto)}</b>
          <div class="liq-gasto-tags">
            ${C.badge(g.responsable, RESPONSABLE_BADGE[g.responsable])}
            ${C.badge(g.estado, ESTADO_GASTO_BADGE[g.estado])}
            <span class="chip">${U.icon(COMPROBANTE_ICON[g.comprobanteTipo] || "file")}${U.escapeHtml(g.comprobanteTipo || "—")}</span>
          </div>
        </div>
        <div class="liq-gasto-amount ${incluye ? "" : "is-muted"}">${incluye ? "−" : ""}${U.money(g.importe, g.moneda)}</div>
      </div>
      <div class="liq-gasto-detail">
        <div class="liq-gasto-grid">
          <div><span class="k">Fecha</span><span class="v">${U.dateShort(g.fecha)}</span></div>
          <div><span class="k">Propiedad</span><span class="v">${U.escapeHtml(propLabel(g.propiedadId))}</span></div>
          <div><span class="k">Contrato</span><span class="v">${U.escapeHtml(g.contratoId || "—")}</span></div>
          <div><span class="k">Proveedor</span><span class="v">${U.escapeHtml(prov ? prov.nombre : "—")}</span></div>
          <div><span class="k">Pagado por</span><span class="v">${U.escapeHtml(g.pagadoPor || "—")}</span></div>
          <div><span class="k">Responsable</span><span class="v">${U.escapeHtml(g.responsable)}</span></div>
          <div><span class="k">Comprobante</span><span class="v">${U.escapeHtml(g.comprobanteNombre || "—")}</span></div>
          <div><span class="k">Estado</span><span class="v">${U.escapeHtml(g.estado)}</span></div>
        </div>
        ${g.observaciones ? `<div class="liq-gasto-obs"><span class="k">Observaciones</span> ${U.escapeHtml(g.observaciones)}</div>` : ""}
        ${!incluye ? `<div class="liq-gasto-obs" style="color:var(--text-faint)">No descuenta de esta liquidación — responsabilidad "${U.escapeHtml(g.responsable)}"${g.estado === "Rechazado" ? " (rechazado)" : ""}.</div>` : ""}
      </div>
    </div>`;
  }

  function comprobantesHtml(liq) {
    const items = [];
    gastosIncluidos(liq).concat(otrosGastosDelPeriodo(liq)).forEach((g) => {
      if (g.comprobanteNombre) items.push({ tipo: g.comprobanteTipo, nombre: g.comprobanteNombre, fecha: g.fecha, origen: g.concepto });
    });
    D.documentos.filter((d) => (d.relacionadoA || "").includes(liq.id)).forEach((d) => items.push({ tipo: d.tipo, nombre: d.nombre, fecha: d.fecha, origen: "Liquidación " + liq.id }));
    if (!items.length) return `<div class="empty-state" style="padding:2rem 1rem">${U.icon("inbox-empty")}<p>Todavía no hay comprobantes cargados para este período.</p></div>`;
    return `<div class="comprobantes-grid">${items.map((it) => `
      <div class="comprobante-card">
        <div class="comprobante-icon">${U.icon(COMPROBANTE_ICON[it.tipo] || "file")}</div>
        <div class="comprobante-info"><b>${U.escapeHtml(it.tipo || "Documento")}</b><small>${U.escapeHtml(it.nombre)}</small><small class="text-faint">${U.escapeHtml(it.origen)} · ${U.dateShort(it.fecha)}</small></div>
      </div>`).join("")}</div>`;
  }

  function renderDetalle(root, id) {
    const liq = D.liquidaciones.find((l) => l.id === id);
    if (!liq) {
      root.innerHTML = `<div class="panel"><div class="empty-state">${U.icon("alert-circle")}<h4>Liquidación no encontrada</h4><p>No existe la liquidación "${U.escapeHtml(id)}".</p></div></div>`;
      return;
    }
    const cerrada = liq.estado === "Pagada";
    const incluidos = gastosIncluidos(liq);
    const otros = otrosGastosDelPeriodo(liq);
    const neto = cerrada ? liq.montoNeto : calcularNeto(liq);
    const gastosPropTotal = incluidos.filter((g) => g.responsable === "Propietario").reduce((s, g) => s + g.importe, 0);
    const prop = propiedad(liq.propiedadId);

    root.innerHTML = `
      <div class="page-header">
        <div><div class="breadcrumb"><b><a href="#/liquidaciones" style="color:inherit">Liquidaciones</a></b> / ${U.escapeHtml(liq.id)}</div>
          <h1>${U.escapeHtml(propietarioName(liq.propietarioId))}</h1>
          <div class="sub">${U.escapeHtml(propLabel(liq.propiedadId))} · ${U.escapeHtml(propDireccion(liq.propiedadId))} · Período ${U.escapeHtml(periodoLabel(liq.periodo))}</div>
        </div>
        <div style="display:flex;gap:0.6rem;align-items:center;flex-wrap:wrap">
          ${cerrada ? "" : `<select class="filter-select" id="liq-estado-select">${ESTADOS_LIQ.map((e) => `<option value="${e}" ${liq.estado === e ? "selected" : ""}>${e}</option>`).join("")}</select>`}
          ${C.badge(liq.estado, ESTADO_LIQ_BADGE[liq.estado])}
        </div>
      </div>

      <div class="panel" style="margin-bottom:1.2rem;overflow-x:auto">${flowStripHtml(liq)}</div>

      <div class="liq-stepper">
        ${ESTADOS_LIQ.map((e, i) => {
          const idx = ESTADOS_LIQ.indexOf(liq.estado);
          const cls = i < idx ? "done" : i === idx ? "current" : "";
          return `<div class="liq-step ${cls}"><span class="liq-step-dot"></span><span class="liq-step-label">${e}</span></div>`;
        }).join("")}
      </div>

      <div class="dash-grid" style="margin-top:1.4rem">
        <div style="display:flex;flex-direction:column;gap:1.2rem">
          <div class="panel">
            <div class="panel-head"><div><h3>Cómo se llegó a este importe</h3><div class="sub">Cada concepto se puede abrir para ver su detalle completo.</div></div></div>
            <div class="liq-breakdown">
              <div class="liq-line liq-line-lg"><span>Alquiler cobrado del período</span><b>${U.money(liq.montoBruto, "ARS")}</b></div>

              ${incluidos.length ? `<div class="liq-section-label">Gastos que descuentan de este neto</div>${incluidos.map((g) => gastoRowHtml(g, true)).join("")}` : ""}

              <div class="liq-line"><span>Comisión inmobiliaria (${liq.comisionPct}%)</span><b>− ${U.money(liq.comisionMonto, "ARS")}</b></div>

              <div class="liq-line liq-line-total"><span>Neto a liquidar al propietario</span><b class="tnum">${U.money(neto, "ARS")}</b></div>

              ${otros.length ? `<div class="liq-section-label" style="margin-top:1.4rem">Otros gastos del período (no afectan este neto)</div>${otros.map((g) => gastoRowHtml(g, false)).join("")}` : ""}
            </div>
          </div>

          <div class="panel">
            <div class="panel-head"><h3>Comprobantes</h3><div class="sub">Facturas, recibos, transferencias, presupuestos y fotos asociados al período.</div></div>
            <div class="panel-pad">${comprobantesHtml(liq)}</div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:1.2rem">
          <div class="panel panel-pad">
            <div class="eyebrow" style="margin-bottom:.6rem">Propiedad</div>
            <div style="display:flex;gap:.8rem;align-items:center;margin-bottom:.9rem">
              <img src="${prop ? prop.fotoPortada : ""}" alt="" style="width:56px;height:56px;border-radius:var(--radius-sm);object-fit:cover;flex-shrink:0"/>
              <div><b style="display:block;font-size:.9rem">${U.escapeHtml(propLabel(liq.propiedadId))}</b><small class="text-faint">${U.escapeHtml(propDireccion(liq.propiedadId))}</small></div>
            </div>
            <button class="btn btn-secondary btn-block" data-go-prop="${liq.propiedadId}">${U.icon("building-2")}Ver propiedad</button>
          </div>
          <div class="panel panel-pad">
            <div class="eyebrow" style="margin-bottom:.6rem">Acciones</div>
            <div style="display:flex;flex-direction:column;gap:.5rem">
              <button class="btn btn-secondary btn-block" id="btn-descargar">${U.icon("download")}Descargar PDF</button>
              ${liq.estado === "Lista para enviar" ? `<button class="btn btn-primary btn-block" id="btn-enviar">${U.icon("mail")}Enviar a ${U.escapeHtml(propietarioName(liq.propietarioId))}</button>` : ""}
              ${liq.estado === "Enviada" ? `<button class="btn btn-primary btn-block" id="btn-marcar-pagada">${U.icon("check")}Marcar como pagada</button>` : ""}
            </div>
          </div>
        </div>
      </div>`;

    root.querySelectorAll("[data-go]").forEach((el) => el.addEventListener("click", () => Router.go(...el.dataset.go.split("/"))));
    const goProp = root.querySelector("[data-go-prop]");
    if (goProp) goProp.addEventListener("click", () => Router.go("propiedades", goProp.dataset.goProp));

    root.querySelectorAll(".liq-gasto-row").forEach((rowEl) => {
      rowEl.querySelector(".liq-gasto-summary").addEventListener("click", () => rowEl.classList.toggle("open"));
    });

    const estadoSelect = root.querySelector("#liq-estado-select");
    if (estadoSelect) estadoSelect.addEventListener("change", async (e) => {
      const nuevo = e.target.value;
      if (nuevo === "Pagada") {
        const ok = await C.confirmDialog({ title: "Cerrar liquidación", text: "Al marcarla como Pagada, el importe queda cerrado como snapshot histórico y ya no se recalcula. ¿Confirmar?", danger: false, confirmLabel: "Marcar como pagada" });
        if (!ok) { e.target.value = liq.estado; return; }
        liq.montoNeto = calcularNeto(liq);
        liq.gastosTotal = incluidos.filter((g) => g.responsable === "Propietario").reduce((s, g) => s + g.importe, 0);
      }
      liq.estado = nuevo;
      C.toast(`Liquidación actualizada a "${nuevo}"`, "success");
      renderDetalle(root, id);
    });

    const btnEnviar = root.querySelector("#btn-enviar");
    if (btnEnviar) btnEnviar.addEventListener("click", () => {
      liq.estado = "Enviada";
      C.toast(`Liquidación enviada a ${propietarioName(liq.propietarioId)} (simulado)`, "success");
      renderDetalle(root, id);
    });
    const btnPagada = root.querySelector("#btn-marcar-pagada");
    if (btnPagada) btnPagada.addEventListener("click", () => {
      liq.estado = "Pagada";
      liq.montoNeto = calcularNeto(liq);
      C.toast("Liquidación marcada como pagada", "success");
      renderDetalle(root, id);
    });
    const btnDescargar = root.querySelector("#btn-descargar");
    if (btnDescargar) btnDescargar.addEventListener("click", () => C.toast("Descarga simulada (prototipo sin backend)", "info"));
  }

  window.Pages = window.Pages || {};
  window.Pages.liquidaciones = render;
})();
