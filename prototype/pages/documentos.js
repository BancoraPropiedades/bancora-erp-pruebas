/* =========================================================
   Página: Documentos
   ========================================================= */
(function () {
  "use strict";
  const U = Utils, C = Components, D = Data;

  const TIPOS = ["Contrato", "DNI", "Recibo", "Factura", "Presupuesto", "Plano", "Foto", "Otro"];
  const TIPO_COLOR = {
    Contrato: ["var(--sage-50)", "var(--sage)"],
    DNI: ["var(--duststeel-50)", "var(--duststeel)"],
    Recibo: ["var(--gold-50)", "var(--accent-text)"],
    Factura: ["var(--gold-50)", "var(--accent-text)"],
    Presupuesto: ["var(--duststeel-50)", "var(--duststeel)"],
    Plano: ["var(--duststeel-50)", "var(--duststeel)"],
    Foto: ["var(--gold-50)", "var(--accent-text)"],
    Otro: ["var(--bg-sunken)", "var(--text-dim)"],
  };
  const TIPO_BADGE = { Contrato: "sage", DNI: "steel", Recibo: "gold", Factura: "gold", Presupuesto: "steel", Plano: "steel", Foto: "gold", Otro: "neutral" };
  const EXT_ICON = { pdf: "file-text", jpg: "file-image", jpeg: "file-image", png: "file-image", docx: "file-text", xlsx: "file-sheet" };

  function nextId() {
    const nums = D.documentos.map((d) => parseInt(d.id.split("-")[1], 10)).filter((n) => !isNaN(n));
    return `DC-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, "0")}`;
  }

  function render(root) {
    const state = { query: "", tipo: "", ext: "", page: 1, pageSize: 12 };

    function getRows() {
      let rows = D.documentos.slice();
      if (state.query) {
        const q = state.query.toLowerCase();
        rows = rows.filter((r) => r.nombre.toLowerCase().includes(q) || r.relacionadoA.toLowerCase().includes(q));
      }
      if (state.tipo) rows = rows.filter((r) => r.tipo === state.tipo);
      if (state.ext) rows = rows.filter((r) => r.ext === state.ext);
      return rows.slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
    }

    function cardHtml(doc) {
      const [bg, fg] = TIPO_COLOR[doc.tipo] || TIPO_COLOR.Otro;
      return `<div class="doc-card" data-id="${doc.id}">
        <div class="doc-icon" style="background:${bg};color:${fg}">${U.icon(EXT_ICON[doc.ext] || "file")}</div>
        <div class="doc-info">
          <b title="${U.escapeHtml(doc.nombre)}">${U.escapeHtml(doc.nombre)}</b>
          <small>${U.escapeHtml(doc.relacionadoA)}</small>
          <div class="doc-meta">${C.badge(doc.tipo, TIPO_BADGE[doc.tipo])}<span class="text-faint" style="font-size:.7rem">${U.kb(doc.kb)}</span></div>
          <div class="cell-actions" style="margin-top:.5rem;justify-content:flex-start">
            <button class="btn btn-ghost btn-sm btn-icon" data-act="download" title="Descargar (simulado)">${U.icon("download")}</button>
            <button class="btn btn-ghost btn-sm btn-icon" data-act="delete" title="Eliminar">${U.icon("trash")}</button>
          </div>
        </div>
      </div>`;
    }

    function paint() {
      const all = getRows();
      const totalPages = Math.max(1, Math.ceil(all.length / state.pageSize));
      state.page = Math.min(state.page, totalPages);
      const pageRows = all.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);

      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>Documentos</b></div>
            <h1>Documentos</h1>
            <div class="sub">Contratos, DNI, recibos, planos y fotos asociados a la operación.</div>
          </div>
          <button class="btn btn-primary" data-act="new">${U.icon("upload")}Subir Documento</button>
        </div>
        <div class="panel">
          <div class="toolbar">
            <div class="searchbox">${U.icon("search")}<input type="text" placeholder="Buscar por nombre o relacionado..." value="${U.escapeHtml(state.query)}" data-role="search"/></div>
            <select class="filter-select" data-role="tipo"><option value="">Todos los tipos</option>${TIPOS.map((t) => `<option value="${t}" ${state.tipo === t ? "selected" : ""}>${t}</option>`).join("")}</select>
            <select class="filter-select" data-role="ext"><option value="">Todos los formatos</option>${["pdf", "jpg", "docx", "xlsx"].map((e) => `<option value="${e}" ${state.ext === e ? "selected" : ""}>.${e}</option>`).join("")}</select>
            <span class="count-pill">${all.length} documento${all.length === 1 ? "" : "s"}</span>
          </div>
          ${pageRows.length ? `<div class="doc-grid">${pageRows.map(cardHtml).join("")}</div>` : `<div class="empty-state">${U.icon("folder")}<h4>Sin documentos</h4><p>No se encontraron documentos con esos criterios.</p></div>`}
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

      root.querySelector('[data-role="tipo"]').addEventListener("change", (e) => { state.tipo = e.target.value; state.page = 1; paint(); });
      root.querySelector('[data-role="ext"]').addEventListener("change", (e) => { state.ext = e.target.value; state.page = 1; paint(); });

      const prev = root.querySelector('[data-page="prev"]'), next = root.querySelector('[data-page="next"]');
      if (prev) prev.addEventListener("click", () => { state.page--; paint(); });
      if (next) next.addEventListener("click", () => { state.page++; paint(); });

      root.querySelector('[data-act="new"]').addEventListener("click", () => openForm());
      root.querySelectorAll('[data-act="download"]').forEach((btn) => btn.addEventListener("click", () => C.toast("Descarga simulada (prototipo sin backend)", "info")));
      root.querySelectorAll('[data-act="delete"]').forEach((btn) => btn.addEventListener("click", async () => {
        const id = btn.closest("[data-id]").dataset.id;
        const doc = D.documentos.find((d) => d.id === id);
        const ok = await C.confirmDialog({ title: "Eliminar documento", text: `¿Eliminar "${doc.nombre}"?` });
        if (!ok) return;
        D.documentos.splice(D.documentos.indexOf(doc), 1);
        C.toast("Documento eliminado", "success");
        paint();
      }));
    }

    function openForm() {
      const html = `
        <div class="modal-head"><h3>Subir Documento</h3><button class="btn btn-ghost btn-icon" data-close-modal>${U.icon("x")}</button></div>
        <form id="doc-form">
          <div class="modal-body"><div class="form-grid">
            <div class="field span-2">
              <label>Archivo</label>
              <input type="file" name="archivo" id="doc-file"/>
              <span class="hint">Prototipo sin backend: el archivo no se sube, solo se toma el nombre.</span>
            </div>
            <div class="field span-2"><label>Nombre<span class="req">*</span></label><input name="nombre" id="doc-nombre" required/></div>
            <div class="field"><label>Tipo</label><select name="tipo">${TIPOS.map((t) => `<option value="${t}">${t}</option>`).join("")}</select></div>
            <div class="field"><label>Relacionado a</label><input name="relacionadoA" placeholder="ID o nombre"/></div>
            <div class="field"><label>Subido por</label><select name="subidoPor">${D.usuarios.map((u) => `<option value="${U.escapeHtml(u.nombre)}">${U.escapeHtml(u.nombre)}</option>`).join("")}</select></div>
            <div class="field"><label>Fecha</label><input type="date" name="fecha" value="2026-08-04"/></div>
          </div></div>
          <div class="modal-foot">
            <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${U.icon("check")}Guardar</button>
          </div>
        </form>`;
      const m = C.showModal(html);
      const fileInput = m.overlay.querySelector("#doc-file");
      let ext = "pdf", kb = Math.floor(80 + Math.random() * 900);
      fileInput.addEventListener("change", () => {
        const f = fileInput.files[0];
        if (!f) return;
        const parts = f.name.split(".");
        ext = (parts.length > 1 ? parts.pop() : "pdf").toLowerCase();
        kb = Math.max(1, Math.round(f.size / 1024));
        m.overlay.querySelector("#doc-nombre").value = f.name;
      });
      m.overlay.querySelector("#doc-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const values = { id: nextId(), ext, kb };
        fd.forEach((v, k) => { if (k !== "archivo") values[k] = v; });
        D.documentos.unshift(values);
        m.close();
        C.toast("Documento agregado", "success");
        state.page = 1;
        paint();
      });
    }

    paint();
  }

  window.Pages = window.Pages || {};
  window.Pages.documentos = render;
})();
