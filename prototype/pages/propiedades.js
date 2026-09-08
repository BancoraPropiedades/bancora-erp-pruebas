/* =========================================================
   Página: Propiedades — grilla de cards + vista de tabla + detalle
   La propiedad es uno de los objetos centrales del sistema: su detalle
   reúne Resumen, Galería, Características, Ubicación, Propietarios,
   Contratos, Alquiler, Gastos, Liquidaciones, Documentos e Historial.
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const TIPO_ICON = { Casa: "home", Departamento: "building-2", "Cabaña": "key-round", Terreno: "map-pin", "Local Comercial": "briefcase" };
  const ESTADO_BADGE = { Disponible: "sage", Reservada: "gold", Alquilada: "steel", Vendida: "terra" };
  const TIPOS = ["Casa", "Departamento", "Cabaña", "Terreno", "Local Comercial"];
  const OPERACIONES = ["Venta", "Alquiler"];
  const ESTADOS = ["Disponible", "Reservada", "Alquilada", "Vendida"];
  const ESTADO_LIQ_BADGE = { "Pendiente": "neutral", "En revisión": "gold", "Lista para enviar": "steel", "Enviada": "steel", "Pagada": "sage" };
  const RESPONSABLE_BADGE = { "Inquilino": "steel", "Propietario": "gold", "A determinar": "terra" };
  const ESTADO_GASTO_BADGE = { "Pendiente": "neutral", "En revisión": "gold", "Aprobado": "sage", "Rechazado": "terra" };

  function nextId() {
    const nums = D.propiedades.map((d) => parseInt(d.id.split("-")[1], 10)).filter((n) => !isNaN(n));
    return `PP-${(nums.length ? Math.max(...nums) : 100) + 1}`;
  }
  function owner(id) { return D.propietarios.find((x) => x.id === id); }
  function ownerName(id) { const p = owner(id); return p ? p.nombre : "—"; }
  function docIcon(ext) {
    if (ext === "pdf") return "file-text";
    if (ext === "jpg" || ext === "png") return "file-image";
    if (ext === "xlsx" || ext === "docx") return "file-sheet";
    return "file";
  }

  function render(root, param) {
    if (param && /^PP-/.test(param)) return renderDetalle(root, param);
    return renderListado(root);
  }

  /* ================= Listado ================= */

  function renderListado(root) {
    const state = {
      query: "", page: 1, pageSize: 9,
      view: localStorage.getItem("bp-prop-view") || "grid",
      filters: { tipo: "", operacion: "", estado: "", barrio: "", ambientes: "" },
    };
    const barriosDisponibles = [...new Set(D.propiedades.map((p) => p.barrio))].sort();

    function getRows() {
      let rows = D.propiedades.slice();
      if (state.query) {
        const q = state.query.toLowerCase();
        rows = rows.filter((r) => [r.titulo, r.direccion, r.barrio, r.codigo].some((v) => String(v).toLowerCase().includes(q)));
      }
      ["tipo", "operacion", "estado", "barrio"].forEach((k) => { if (state.filters[k]) rows = rows.filter((r) => r[k] === state.filters[k]); });
      if (state.filters.ambientes) rows = rows.filter((r) => r.ambientes >= Number(state.filters.ambientes));
      return rows;
    }

    function cardHtml(p) {
      return `<div class="property-card" data-id="${p.id}">
        <div class="property-media" style="background-image:linear-gradient(180deg, rgba(26,26,26,0) 45%, rgba(26,26,26,0.72) 100%), url('${p.fotoPortada}')">
          <span class="badge badge-${ESTADO_BADGE[p.estado]}">${U.escapeHtml(p.estado)}</span>
          <span class="price-tag">${U.money(p.precio, p.moneda)}${p.operacion === "Alquiler" ? "/mes" : ""}</span>
        </div>
        <div class="property-body">
          <div class="cell-sub" style="margin-bottom:-.2rem">${U.escapeHtml(p.codigo)} · ${U.escapeHtml(p.operacion)}</div>
          <h4>${U.escapeHtml(p.titulo)}</h4>
          <div class="addr">${U.icon("map-pin")}<span>${U.escapeHtml(p.direccion)}, ${U.escapeHtml(p.barrio)}</span></div>
          <div class="property-stats">
            ${p.ambientes ? `<span>${U.icon("home")}${p.ambientes} amb.</span>` : ""}
            ${p.dormitorios ? `<span>${U.icon("bed")}${p.dormitorios}</span>` : ""}
            ${p.banos ? `<span>${U.icon("bath")}${p.banos}</span>` : ""}
            <span>${U.icon("ruler")}${p.m2Cubiertos || p.m2Total} m²</span>
          </div>
        </div>
        <div class="property-foot">
          <span class="owner">${U.escapeHtml(ownerName(p.propietarioId))}</span>
          <div class="cell-actions">
            <button class="btn btn-ghost btn-sm btn-icon" data-act="edit" title="Editar">${U.icon("edit")}</button>
            <button class="btn btn-ghost btn-sm btn-icon" data-act="delete" title="Eliminar">${U.icon("trash")}</button>
          </div>
        </div>
      </div>`;
    }

    function tableHtml(rows) {
      return `<div class="table-wrap"><table class="data-table"><thead><tr>
          <th>Propiedad</th><th>Tipo</th><th>Operación</th><th>Precio</th><th>Estado</th><th>Propietario</th><th></th>
        </tr></thead><tbody>
        ${rows.length ? rows.map((p) => `
          <tr data-id="${p.id}" style="cursor:pointer">
            <td><div class="cell-with-avatar"><img src="${p.fotoPortada}" alt="" style="width:40px;height:40px;border-radius:var(--radius-sm);object-fit:cover;flex-shrink:0"/><div><div class="cell-primary">${U.escapeHtml(p.titulo)}</div><div class="cell-sub">${U.escapeHtml(p.codigo)} · ${U.escapeHtml(p.barrio)}</div></div></div></td>
            <td>${U.escapeHtml(p.tipo)}</td>
            <td>${U.escapeHtml(p.operacion)}</td>
            <td>${U.money(p.precio, p.moneda)}</td>
            <td>${C.badge(p.estado, ESTADO_BADGE[p.estado])}</td>
            <td>${U.escapeHtml(ownerName(p.propietarioId))}</td>
            <td><div class="cell-actions">
              <button class="btn btn-ghost btn-sm btn-icon" data-act="edit" title="Editar">${U.icon("edit")}</button>
              <button class="btn btn-ghost btn-sm btn-icon" data-act="delete" title="Eliminar">${U.icon("trash")}</button>
            </div></td>
          </tr>`).join("") : `<tr><td colspan="7"><div class="empty-state">${U.icon("building-2")}<h4>Sin propiedades</h4><p>No se encontraron propiedades con esos criterios.</p></div></td></tr>`}
        </tbody></table></div>`;
    }

    function paint() {
      const all = getRows();
      const totalPages = Math.max(1, Math.ceil(all.length / state.pageSize));
      state.page = Math.min(state.page, totalPages);
      const pageRows = all.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);

      const filterSelect = (key, label, options) => `
        <select class="filter-select" data-filter="${key}">
          <option value="">${label}</option>
          ${options.map((o) => `<option value="${U.escapeHtml(o)}" ${state.filters[key] === o ? "selected" : ""}>${U.escapeHtml(o)}</option>`).join("")}
        </select>`;

      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Propiedades</b></div>
            <h1>Propiedades</h1>
            <div class="sub">Cartera de inmuebles administrados por Bancora Propiedades, en venta y en alquiler.</div>
          </div>
          <button class="btn btn-primary" data-act="new">${U.icon("plus")}Nueva Propiedad</button>
        </div>
        <div class="panel">
          <div class="toolbar">
            <div class="searchbox">${U.icon("search")}<input type="text" placeholder="Buscar por título, dirección, barrio o código..." value="${U.escapeHtml(state.query)}" data-role="search"/></div>
            ${filterSelect("tipo", "Todos los tipos", TIPOS)}
            ${filterSelect("operacion", "Todas las operaciones", OPERACIONES)}
            ${filterSelect("estado", "Todos los estados", ESTADOS)}
            ${filterSelect("barrio", "Todos los barrios", barriosDisponibles)}
            ${filterSelect("ambientes", "Ambientes", ["1", "2", "3", "4"]).replace(/>(\d)</g, ">$1+<")}
            <span class="count-pill">${all.length} propiedad${all.length === 1 ? "" : "es"}</span>
            <div class="view-toggle">
              <button data-view="grid" class="${state.view === "grid" ? "active" : ""}" title="Vista de grilla">${U.icon("grid")}</button>
              <button data-view="table" class="${state.view === "table" ? "active" : ""}" title="Vista de tabla">${U.icon("list")}</button>
            </div>
          </div>
          ${state.view === "grid"
            ? (pageRows.length ? `<div class="property-grid">${pageRows.map(cardHtml).join("")}</div>` : `<div class="empty-state">${U.icon("building-2")}<h4>Sin propiedades</h4><p>No se encontraron propiedades con esos criterios.</p></div>`)
            : tableHtml(pageRows)}
          <div class="pagination">
            <span>Página ${state.page} de ${totalPages}</span>
            <div class="pg-btns">
              <button class="pg-btn" data-page="prev" ${state.page <= 1 ? "disabled" : ""}>${U.icon("chevron-left")}</button>
              <button class="pg-btn" data-page="next" ${state.page >= totalPages ? "disabled" : ""}>${U.icon("chevron-right")}</button>
            </div>
          </div>
        </div>`;

      wire();
    }

    function wire() {
      const search = root.querySelector('[data-role="search"]');
      search.addEventListener("input", (e) => { state.query = e.target.value; state.page = 1; paint(); });
      search.focus();
      search.selectionStart = search.selectionEnd = search.value.length;

      root.querySelectorAll("[data-filter]").forEach((sel) => sel.addEventListener("change", (e) => { state.filters[sel.dataset.filter] = e.target.value; state.page = 1; paint(); }));
      root.querySelectorAll("[data-view]").forEach((btn) => btn.addEventListener("click", () => { state.view = btn.dataset.view; localStorage.setItem("bp-prop-view", state.view); paint(); }));

      const prev = root.querySelector('[data-page="prev"]'), next = root.querySelector('[data-page="next"]');
      if (prev) prev.addEventListener("click", () => { state.page--; paint(); });
      if (next) next.addEventListener("click", () => { state.page++; paint(); });

      root.querySelectorAll("[data-id]").forEach((el) => el.addEventListener("click", (e) => {
        if (e.target.closest("[data-act]")) return;
        Router.go("propiedades", el.dataset.id);
      }));

      root.querySelector('[data-act="new"]').addEventListener("click", () => openForm(null));
      root.querySelectorAll('[data-act="edit"]').forEach((btn) => btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.closest("[data-id]").dataset.id;
        openForm(D.propiedades.find((p) => p.id === id));
      }));
      root.querySelectorAll('[data-act="delete"]').forEach((btn) => btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = btn.closest("[data-id]").dataset.id;
        const p = D.propiedades.find((x) => x.id === id);
        const ok = await C.confirmDialog({ title: "Eliminar propiedad", text: `¿Eliminar "${p.titulo}"? Esta acción no se puede deshacer.` });
        if (!ok) return;
        D.propiedades.splice(D.propiedades.indexOf(p), 1);
        C.toast("Propiedad eliminada", "success");
        paint();
      }));
    }

    function openForm(p) {
      const isNew = !p;
      const v = p || { titulo: "", tipo: "Casa", operacion: "Venta", direccion: "", barrio: "", estado: "Disponible", precio: "", moneda: "USD", dormitorios: "", banos: "", m2Cubiertos: "", m2Total: "", propietarioId: D.propietarios[0].id, publicadoEn: "2026-08-26" };
      const sel = (options, current, labelFn) => options.map((o) => {
        const val = labelFn ? o.value : o, lab = labelFn ? o.label : o;
        return `<option value="${U.escapeHtml(val)}" ${String(current) === String(val) ? "selected" : ""}>${U.escapeHtml(lab)}</option>`;
      }).join("");

      const html = `
        <div class="modal-head"><h3>${isNew ? "Nueva Propiedad" : "Editar Propiedad"}</h3><button class="btn btn-ghost btn-icon" data-close-modal>${U.icon("x")}</button></div>
        <form id="prop-form">
          <div class="modal-body"><div class="form-grid">
            <div class="field span-2"><label>Título<span class="req">*</span></label><input name="titulo" required value="${U.escapeHtml(v.titulo)}"/></div>
            <div class="field"><label>Tipo</label><select name="tipo">${sel(TIPOS, v.tipo)}</select></div>
            <div class="field"><label>Operación</label><select name="operacion">${sel(OPERACIONES, v.operacion)}</select></div>
            <div class="field span-2"><label>Dirección<span class="req">*</span></label><input name="direccion" required value="${U.escapeHtml(v.direccion)}"/></div>
            <div class="field"><label>Barrio</label><input name="barrio" value="${U.escapeHtml(v.barrio)}"/></div>
            <div class="field"><label>Estado</label><select name="estado">${sel(ESTADOS, v.estado)}</select></div>
            <div class="field"><label>Precio</label><input type="number" name="precio" value="${U.escapeHtml(v.precio)}"/></div>
            <div class="field"><label>Moneda</label><select name="moneda">${sel(["USD", "ARS"], v.moneda)}</select></div>
            <div class="field"><label>Dormitorios</label><input type="number" name="dormitorios" value="${U.escapeHtml(v.dormitorios)}"/></div>
            <div class="field"><label>Baños</label><input type="number" name="banos" value="${U.escapeHtml(v.banos)}"/></div>
            <div class="field"><label>m² cubiertos</label><input type="number" name="m2Cubiertos" value="${U.escapeHtml(v.m2Cubiertos)}"/></div>
            <div class="field"><label>m² totales</label><input type="number" name="m2Total" value="${U.escapeHtml(v.m2Total)}"/></div>
            <div class="field span-2"><label>Propietario</label><select name="propietarioId">${sel(D.propietarios, v.propietarioId, true)}</select></div>
          </div></div>
          <div class="modal-foot">
            <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${U.icon("check")}Guardar</button>
          </div>
        </form>`;
      const m = C.showModal(html);
      m.overlay.querySelector("#prop-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const numFields = ["precio", "dormitorios", "banos", "m2Cubiertos", "m2Total"];
        const values = {};
        fd.forEach((val, key) => { values[key] = numFields.includes(key) ? Number(val) || 0 : val; });
        if (isNew) {
          Object.assign(values, { id: nextId(), destacada: false, publicadoEn: "2026-08-26" });
          const enriched = Object.assign({
            codigo: "BAN-" + values.id.split("-")[1],
            ambientes: values.dormitorios ? values.dormitorios + 1 : 0,
            fotoPortada: D.foto(values.tipo === "Terreno" ? "bosque" : "casaModerna"),
            galeria: [D.foto(values.tipo === "Terreno" ? "bosque" : "casaModerna"), D.foto("living"), D.foto("cocina")],
            caracteristicas: [], servicios: [],
            descripcion: `${values.tipo} en ${values.operacion === "Venta" ? "venta" : "alquiler"} en ${values.barrio}, San Carlos de Bariloche.`,
          }, values);
          D.propiedades.unshift(enriched);
        } else {
          Object.assign(p, values);
        }
        m.close();
        C.toast(isNew ? "Propiedad creada" : "Propiedad actualizada", "success");
        state.page = 1;
        paint();
      });
    }

    paint();
  }

  /* ================= Detalle ================= */

  const TABS = [
    { key: "resumen", label: "Resumen" },
    { key: "galeria", label: "Galería" },
    { key: "caracteristicas", label: "Características" },
    { key: "ubicacion", label: "Ubicación" },
    { key: "propietarios", label: "Propietarios" },
    { key: "contratos", label: "Contratos" },
    { key: "alquiler", label: "Alquiler" },
    { key: "gastos", label: "Gastos" },
    { key: "liquidaciones", label: "Liquidaciones" },
    { key: "documentos", label: "Documentos" },
    { key: "historial", label: "Historial" },
  ];

  function renderDetalle(root, id) {
    const p = D.propiedades.find((x) => x.id === id);
    if (!p) {
      root.innerHTML = `<div class="panel"><div class="empty-state">${U.icon("alert-circle")}<h4>Propiedad no encontrada</h4><p>No existe la propiedad "${U.escapeHtml(id)}".</p></div></div>`;
      return;
    }
    const state = { tab: "resumen", mainFoto: p.fotoPortada };

    function contratosDe() { return D.contratos.filter((c) => c.propiedadId === p.id); }
    function alquileresDe() { return D.alquileres.filter((a) => a.propiedadId === p.id); }
    function gastosDe() { return D.gastos.filter((g) => g.propiedadId === p.id); }
    function liquidacionesDe() { return D.liquidaciones.filter((l) => l.propiedadId === p.id); }
    function documentosDe() { return D.documentos.filter((d) => (d.relacionadoA || "").includes(p.id)); }

    function tabContent() {
      if (state.tab === "resumen") {
        return `<div class="panel panel-pad">
          <p style="font-size:.94rem;line-height:1.7;margin-bottom:1.2rem">${U.escapeHtml(p.descripcion)}</p>
          <div class="eyebrow" style="margin-bottom:.5rem">Destacados</div>
          <div class="chip-row" style="margin-bottom:1.2rem">${(p.caracteristicas || []).slice(0, 5).map((c) => `<span class="chip">${U.escapeHtml(c)}</span>`).join("")}</div>
          <div class="eyebrow" style="margin-bottom:.5rem">Servicios</div>
          <div class="chip-row">${(p.servicios || []).map((s) => `<span class="chip">${U.escapeHtml(s)}</span>`).join("")}</div>
        </div>`;
      }
      if (state.tab === "galeria") {
        return `<div class="panel panel-pad"><div class="gallery-grid">
          ${(p.galeria || []).map((src) => `<div class="gallery-thumb" data-src="${src}" style="background-image:url('${src}')"></div>`).join("")}
        </div></div>`;
      }
      if (state.tab === "caracteristicas") {
        return `<div class="panel panel-pad">
          <div class="eyebrow" style="margin-bottom:.6rem">Características de la propiedad</div>
          <div class="chip-row">${(p.caracteristicas || []).map((c) => `<span class="chip">${U.icon("check")}${U.escapeHtml(c)}</span>`).join("") || `<p class="text-dim">Sin características cargadas.</p>`}</div>
        </div>`;
      }
      if (state.tab === "ubicacion") {
        const q = encodeURIComponent(`${p.direccion}, ${p.barrio}, San Carlos de Bariloche, Argentina`);
        return `<div class="panel">
          <div class="panel-pad" style="padding-bottom:.8rem">
            <div class="eyebrow" style="margin-bottom:.3rem">Dirección</div>
            <p style="font-size:.95rem"><b>${U.escapeHtml(p.direccion)}</b>, ${U.escapeHtml(p.barrio)} — San Carlos de Bariloche, Río Negro</p>
          </div>
          <div class="map-embed"><iframe src="https://www.google.com/maps?q=${q}&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
        </div>`;
      }
      if (state.tab === "propietarios") {
        const o = owner(p.propietarioId);
        if (!o) return `<div class="panel panel-pad"><div class="empty-state">${U.icon("shield")}<p>Sin propietario asignado.</p></div></div>`;
        return `<div class="panel panel-pad">
          <div style="display:flex;gap:1rem;align-items:center;margin-bottom:1rem">
            ${C.avatar(o.nombre, "row-avatar")}
            <div><b style="display:block">${U.escapeHtml(o.nombre)}</b><small class="text-faint">Titularidad 100% · Propietario desde ${U.dateShort(o.fechaAlta)}</small></div>
          </div>
          <div class="liq-gasto-grid">
            <div><span class="k">DNI / CUIT</span><span class="v">${U.escapeHtml(o.dni)}</span></div>
            <div><span class="k">Teléfono</span><span class="v">${U.escapeHtml(o.telefono)}</span></div>
            <div><span class="k">Email</span><span class="v">${U.escapeHtml(o.email)}</span></div>
            <div><span class="k">CBU</span><span class="v mono">${U.escapeHtml(o.cbu)}</span></div>
          </div>
          <button class="btn btn-secondary" style="margin-top:1.1rem" data-go="propietarios">${U.icon("shield")}Ver ficha completa</button>
        </div>`;
      }
      if (state.tab === "contratos") {
        const rows = contratosDe();
        return `<div class="panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Contrato</th><th>Tipo</th><th>Vigencia</th><th>Monto</th><th>Estado</th></tr></thead><tbody>
          ${rows.length ? rows.map((c) => `<tr><td class="cell-primary">${U.escapeHtml(c.id)}</td><td>${U.escapeHtml(c.tipo)}</td><td>${c.fechaInicio ? U.dateShort(c.fechaInicio) + " – " + U.dateShort(c.fechaFin) : U.dateShort(c.fechaFirma)}</td><td>${U.money(c.monto, c.moneda)}</td><td>${C.badge(c.estado, c.estado === "Vigente" ? "sage" : c.estado === "Por vencer" ? "gold" : c.estado === "Rescindido" ? "terra" : "neutral")}</td></tr>`).join("") : `<tr><td colspan="5"><div class="empty-state">${U.icon("file-text")}<p>Sin contratos registrados.</p></div></td></tr>`}
        </tbody></table></div></div>`;
      }
      if (state.tab === "alquiler") {
        const rows = alquileresDe();
        if (!rows.length) return `<div class="panel panel-pad"><div class="empty-state">${U.icon("key-round")}<p>Esta propiedad no tiene alquileres activos.</p></div></div>`;
        return rows.map((a) => {
          const cobros = D.cobranzas.filter((cb) => cb.alquilerId === a.id).sort((x, y) => y.fecha.localeCompare(x.fecha)).slice(0, 5);
          return `<div class="panel" style="margin-bottom:1rem">
            <div class="panel-head"><div><h3>${U.money(a.montoMensual, a.moneda)} / mes</h3><div class="sub">Vence el día ${a.diaVencimiento} · Indexación ${U.escapeHtml(a.indexacion)}</div></div>${C.badge(a.estado, a.estado === "Al día" ? "sage" : a.estado === "Atrasado" ? "terra" : "gold")}</div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Cobranza</th><th>Período</th><th>Método</th><th>Fecha</th><th>Estado</th></tr></thead><tbody>
              ${cobros.map((cb) => `<tr><td>${U.escapeHtml(cb.concepto)}</td><td>${U.escapeHtml(cb.periodo)}</td><td>${U.escapeHtml(cb.metodo)}</td><td>${U.dateShort(cb.fecha)}</td><td>${C.badge(cb.estado, cb.estado === "Pagado" ? "sage" : cb.estado === "Vencido" ? "terra" : "gold")}</td></tr>`).join("")}
            </tbody></table></div>
          </div>`;
        }).join("");
      }
      if (state.tab === "gastos") {
        const rows = gastosDe().sort((a, b) => b.fecha.localeCompare(a.fecha));
        return `<div class="panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Concepto</th><th>Fecha</th><th>Importe</th><th>Responsable</th><th>Estado</th></tr></thead><tbody>
          ${rows.length ? rows.map((g) => `<tr><td class="cell-primary">${U.escapeHtml(g.concepto)}</td><td>${U.dateShort(g.fecha)}</td><td>${U.money(g.importe, g.moneda)}</td><td>${C.badge(g.responsable, RESPONSABLE_BADGE[g.responsable])}</td><td>${C.badge(g.estado, ESTADO_GASTO_BADGE[g.estado])}</td></tr>`).join("") : `<tr><td colspan="5"><div class="empty-state">${U.icon("inbox-empty")}<p>Sin gastos registrados para esta propiedad.</p></div></td></tr>`}
        </tbody></table></div>
        <div class="panel-pad" style="border-top:1px solid var(--hairline)"><button class="btn btn-secondary" data-go="liquidaciones/gastos">${U.icon("dollar-sign")}Ver gastos del período</button></div>
        </div>`;
      }
      if (state.tab === "liquidaciones") {
        const rows = liquidacionesDe().sort((a, b) => b.periodo.localeCompare(a.periodo));
        return `<div class="panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Liquidación</th><th>Período</th><th>Bruto</th><th>Neto</th><th>Estado</th></tr></thead><tbody>
          ${rows.length ? rows.map((l) => `<tr class="liq-row-link" data-liq="${l.id}" style="cursor:pointer"><td class="cell-primary">${U.escapeHtml(l.id)}</td><td>${U.escapeHtml(l.periodo)}</td><td>${U.money(l.montoBruto, "ARS")}</td><td>${U.money(l.montoNeto, "ARS")}</td><td>${C.badge(l.estado, ESTADO_LIQ_BADGE[l.estado])}</td></tr>`).join("") : `<tr><td colspan="5"><div class="empty-state">${U.icon("credit-card")}<p>Sin liquidaciones para esta propiedad.</p></div></td></tr>`}
        </tbody></table></div></div>`;
      }
      if (state.tab === "documentos") {
        const rows = documentosDe();
        return `<div class="doc-grid" style="padding:0">${rows.length ? rows.map((d) => `
          <div class="doc-card"><div class="doc-icon" style="background:var(--gold-50);color:var(--accent-text)">${U.icon(docIcon(d.ext))}</div>
            <div class="doc-info"><b>${U.escapeHtml(d.nombre)}</b><small>${U.escapeHtml(d.tipo)} · ${U.kb(d.kb)}</small>
            <div class="doc-meta"><small class="text-faint">${U.dateShort(d.fecha)}</small></div></div>
          </div>`).join("") : `<div class="empty-state" style="grid-column:1/-1">${U.icon("folder")}<p>Sin documentos asociados a esta propiedad.</p></div>`}
        </div>`;
      }
      if (state.tab === "historial") {
        const eventos = [];
        eventos.push({ fecha: p.publicadoEn, texto: `Incorporada a la cartera como ${p.tipo.toLowerCase()} en ${p.operacion.toLowerCase()}.`, icon: "building-2" });
        contratosDe().forEach((c) => eventos.push({ fecha: c.fechaInicio || c.fechaFirma, texto: `Contrato ${c.id} (${c.tipo}) — ${c.estado}.`, icon: "file-text" }));
        gastosDe().forEach((g) => eventos.push({ fecha: g.fecha, texto: `Gasto registrado: ${g.concepto} (${U.money(g.importe, g.moneda)}).`, icon: "dollar-sign" }));
        liquidacionesDe().forEach((l) => eventos.push({ fecha: l.fecha, texto: `Liquidación ${l.id} — ${l.estado}.`, icon: "credit-card" }));
        eventos.sort((a, b) => b.fecha.localeCompare(a.fecha));
        return `<div class="panel"><div class="activity-feed">${eventos.map((e) => `
          <div class="activity-item"><div class="activity-dot" style="background:var(--gold-50);color:var(--accent-text)">${U.icon(e.icon)}</div>
            <div><div class="activity-text">${U.escapeHtml(e.texto)}</div><div class="activity-time">${U.dateLong(e.fecha)}</div></div></div>`).join("")}
        </div></div>`;
      }
      return "";
    }

    function paint() {
      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b><a href="#/propiedades" style="color:inherit">Propiedades</a></b> / ${U.escapeHtml(p.codigo)}</div>
            <h1>${U.escapeHtml(p.titulo)}</h1>
            <div class="sub">${U.escapeHtml(p.direccion)}, ${U.escapeHtml(p.barrio)} · ${U.escapeHtml(p.codigo)}</div>
          </div>
          <div style="display:flex;gap:.5rem;align-items:center">
            ${C.badge(p.estado, ESTADO_BADGE[p.estado])}
            <span class="badge badge-neutral">${U.escapeHtml(p.operacion)}</span>
          </div>
        </div>

        <div class="prop-hero">
          <div class="prop-hero-main" style="background-image:url('${state.mainFoto}')"></div>
          <div class="prop-hero-thumbs">${(p.galeria || []).map((src) => `<div class="prop-hero-thumb ${src === state.mainFoto ? "active" : ""}" data-src="${src}" style="background-image:url('${src}')"></div>`).join("")}</div>
        </div>

        <div class="stat-strip">
          <div class="stat-cell"><div class="stat-label">Precio</div><div class="stat-value tnum">${U.money(p.precio, p.moneda)}${p.operacion === "Alquiler" ? "<small style='font-size:.9rem;font-weight:600'>/mes</small>" : ""}</div></div>
          <div class="stat-cell"><div class="stat-label">Ambientes</div><div class="stat-value tnum">${p.ambientes || "—"}</div></div>
          <div class="stat-cell"><div class="stat-label">Dormitorios</div><div class="stat-value tnum">${p.dormitorios || "—"}</div></div>
          <div class="stat-cell"><div class="stat-label">Baños</div><div class="stat-value tnum">${p.banos || "—"}</div></div>
          <div class="stat-cell"><div class="stat-label">Superficie</div><div class="stat-value tnum">${p.m2Cubiertos || p.m2Total} m²</div></div>
        </div>

        <div class="tabs" id="prop-tabs">${TABS.map((t) => `<button class="tab-btn ${state.tab === t.key ? "active" : ""}" data-tab="${t.key}">${t.label}</button>`).join("")}</div>
        <div id="prop-tab-content" style="margin-top:1.2rem">${tabContent()}</div>`;

      root.querySelectorAll("#prop-tabs [data-tab]").forEach((btn) => btn.addEventListener("click", () => {
        state.tab = btn.dataset.tab;
        root.querySelectorAll("#prop-tabs [data-tab]").forEach((b) => b.classList.toggle("active", b === btn));
        root.querySelector("#prop-tab-content").innerHTML = tabContent();
        wireTabContent();
      }));
      root.querySelectorAll(".prop-hero-thumb").forEach((th) => th.addEventListener("click", () => {
        state.mainFoto = th.dataset.src;
        root.querySelector(".prop-hero-main").style.backgroundImage = `url('${state.mainFoto}')`;
        root.querySelectorAll(".prop-hero-thumb").forEach((t) => t.classList.toggle("active", t === th));
      }));
      wireTabContent();

      function wireTabContent() {
        const c = root.querySelector("#prop-tab-content");
        c.querySelectorAll("[data-go]").forEach((el) => el.addEventListener("click", () => Router.go(...el.dataset.go.split("/"))));
        c.querySelectorAll("[data-liq]").forEach((el) => el.addEventListener("click", () => Router.go("liquidaciones", el.dataset.liq)));
        c.querySelectorAll(".gallery-thumb").forEach((el) => el.addEventListener("click", () => {
          C.showModal(`<div class="modal-body" style="padding:0"><img src="${el.dataset.src}" style="width:100%;display:block;border-radius:var(--radius-lg)"/></div>`, { size: "lg" });
        }));
      }
    }

    paint();
  }

  window.Pages = window.Pages || {};
  window.Pages.propiedades = render;
})();
