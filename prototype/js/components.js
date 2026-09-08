/* =========================================================
   Bancora Propiedades — Componentes reutilizables
   Modal, Toast, Confirm, CRUD genérico, gráficos SVG a mano
   ========================================================= */
(function (global) {
  "use strict";
  const U = global.Utils;

  /* ================= Modal ================= */

  function ensureModalRoot() {
    let root = document.getElementById("modal-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "modal-root";
      document.body.appendChild(root);
    }
    return root;
  }

  function showModal(bodyHtml, opts) {
    opts = opts || {};
    const root = ensureModalRoot();
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `<div class="modal-box${opts.size === "sm" ? " modal-sm" : ""}${opts.size === "lg" ? " modal-lg" : ""}">${bodyHtml}</div>`;
    root.appendChild(overlay);

    function close() {
      overlay.classList.remove("open");
      setTimeout(() => overlay.remove(), 160);
      document.removeEventListener("keydown", onKey);
    }
    function onKey(e) { if (e.key === "Escape") close(); }

    if (opts.closeOnBackdrop !== false) {
      overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    }
    overlay.querySelectorAll("[data-close-modal]").forEach((el) => el.addEventListener("click", close));
    document.addEventListener("keydown", onKey);

    requestAnimationFrame(() => overlay.classList.add("open"));
    return { overlay, close };
  }

  /* ================= Toast ================= */

  function ensureToastRoot() {
    let root = document.getElementById("toast-stack");
    if (!root) {
      root = document.createElement("div");
      root.id = "toast-stack";
      root.className = "toast-stack";
      document.body.appendChild(root);
    }
    return root;
  }

  const TOAST_ICONS = { success: "check", error: "alert-circle", info: "bell" };

  function toast(message, type) {
    type = type || "info";
    const root = ensureToastRoot();
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="t-icon">${U.icon(TOAST_ICONS[type] || "bell")}</span><span>${U.escapeHtml(message)}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add("leaving");
      setTimeout(() => el.remove(), 180);
    }, 3200);
  }

  /* ================= Confirm ================= */

  function confirmDialog(opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      const html = `
        <div class="modal-body">
          <div class="confirm-icon">${U.icon(opts.danger === false ? "alert-circle" : "alert-triangle")}</div>
          <h3 style="margin-bottom:.4rem">${U.escapeHtml(opts.title || "¿Confirmar acción?")}</h3>
          <p class="text-dim" style="font-size:.86rem">${U.escapeHtml(opts.text || "")}</p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-secondary" data-act="cancel">${U.escapeHtml(opts.cancelLabel || "Cancelar")}</button>
          <button class="btn ${opts.danger === false ? "btn-primary" : "btn-danger"}" data-act="ok" style="${opts.danger === false ? "" : "background:var(--terracotta);color:#fff;border-color:var(--terracotta)"}">${U.escapeHtml(opts.confirmLabel || "Eliminar")}</button>
        </div>`;
      const m = showModal(html, { size: "sm" });
      m.overlay.querySelector('[data-act="cancel"]').addEventListener("click", () => { m.close(); resolve(false); });
      m.overlay.querySelector('[data-act="ok"]').addEventListener("click", () => { m.close(); resolve(true); });
    });
  }

  /* ================= Misc small helpers ================= */

  function badge(text, variant) {
    return `<span class="badge badge-${variant || "neutral"}">${U.escapeHtml(text)}</span>`;
  }

  function avatar(name, cls) {
    return `<span class="${cls || "row-avatar"}">${U.escapeHtml(U.initials(name))}</span>`;
  }

  /* ================= Gráficos SVG ================= */

  function barChart(data, opts) {
    opts = opts || {};
    const W = 560, H = opts.height || 190, padTop = 22, padBottom = 26, padX = 8;
    const innerW = W - padX * 2, innerH = H - padTop - padBottom;
    const max = Math.max(...data.map((d) => d.value), 1) * 1.18;
    const slot = innerW / data.length;
    const barW = Math.min(slot * 0.5, 38);
    const color = opts.color || "var(--accent)";
    let bars = "";
    data.forEach((d, i) => {
      const h = max ? (d.value / max) * innerH : 0;
      const x = padX + i * slot + (slot - barW) / 2;
      const y = H - padBottom - h;
      const valLabel = opts.money ? U.money(d.value, opts.currency) : d.value.toLocaleString("es-AR");
      bars += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${d.color || color}"><title>${U.escapeHtml(d.label)}: ${valLabel}</title></rect>`;
      bars += `<text x="${(x + barW / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="var(--text-faint)">${U.escapeHtml(d.label)}</text>`;
      if (opts.showValue !== false && d.value > 0) {
        bars += `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--text-dim)">${opts.compact ? Math.round(d.value / 1000) + "k" : valLabel}</text>`;
      }
    });
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="xMidYMid meet">
      <line x1="${padX}" y1="${H - padBottom}" x2="${W - padX}" y2="${H - padBottom}" stroke="var(--border)" stroke-width="1"/>
      ${bars}
    </svg>`;
  }

  function donutChart(data, opts) {
    opts = opts || {};
    const size = opts.size || 132, r = 48, sw = opts.strokeWidth || 17, cx = 60, cy = 60;
    const circ = 2 * Math.PI * r;
    const total = data.reduce((s, d) => s + d.value, 0) || 1;
    let offset = 0, segs = "";
    data.forEach((d) => {
      const frac = d.value / total;
      const len = frac * circ;
      segs += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${d.color}" stroke-width="${sw}" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"><title>${U.escapeHtml(d.label)}: ${d.value}</title></circle>`;
      offset += len;
    });
    const svg = `<svg viewBox="0 0 120 120" width="${size}" height="${size}" style="flex-shrink:0">
        <g transform="rotate(-90 60 60)">${segs}</g>
        <text x="60" y="56" text-anchor="middle" font-size="20" font-weight="700" fill="var(--text)" font-family="var(--font-heading)">${total}</text>
        <text x="60" y="72" text-anchor="middle" font-size="9.5" fill="var(--text-faint)">${U.escapeHtml(opts.centerLabel || "total")}</text>
      </svg>`;
    const legend = `<div class="chart-legend" style="margin:0">${data.map((d) => `<span class="li"><span class="dot" style="background:${d.color}"></span>${U.escapeHtml(d.label)} <b style="color:var(--text)">${d.value}</b></span>`).join("")}</div>`;
    return `<div style="display:flex;align-items:center;gap:1.4rem;flex-wrap:wrap">${svg}${legend}</div>`;
  }

  function sparkline(values, opts) {
    opts = opts || {};
    const W = opts.width || 96, H = opts.height || 32;
    const max = Math.max(...values), min = Math.min(...values);
    const range = max - min || 1;
    const step = W / (values.length - 1 || 1);
    const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(H - ((v - min) / range) * (H - 4) - 2).toFixed(1)}`);
    const color = opts.color || "var(--accent-strong)";
    const areaPts = `0,${H} ${pts.join(" ")} ${W},${H}`;
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <polyline points="${areaPts}" fill="${color}" opacity="0.12" stroke="none"/>
      <polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  /* ================= CRUD genérico ================= */

  function crudPage(root, opts) {
    const idKey = opts.idKey || "id";
    const pageSize = opts.pageSize || 8;
    const state = { query: "", filters: {}, sortKey: opts.defaultSortKey || null, sortDir: 1, page: 1 };
    (opts.filters || []).forEach((f) => (state.filters[f.key] = ""));

    function getRows() {
      let rows = opts.data.slice();
      if (state.query) {
        const q = state.query.toLowerCase();
        rows = rows.filter((r) => (opts.searchKeys || []).some((k) => String(r[k] ?? "").toLowerCase().includes(q)));
      }
      (opts.filters || []).forEach((f) => {
        const v = state.filters[f.key];
        if (v) rows = rows.filter((r) => f.match(r, v));
      });
      if (state.sortKey) {
        rows.sort((a, b) => {
          const av = a[state.sortKey], bv = b[state.sortKey];
          if (typeof av === "number" && typeof bv === "number") return (av - bv) * state.sortDir;
          return String(av ?? "").localeCompare(String(bv ?? "")) * state.sortDir;
        });
      }
      return rows;
    }

    function render() {
      const all = getRows();
      const totalPages = Math.max(1, Math.ceil(all.length / pageSize));
      state.page = Math.min(state.page, totalPages);
      const pageRows = all.slice((state.page - 1) * pageSize, state.page * pageSize);

      const filtersHtml = (opts.filters || []).map((f) => `
        <select class="filter-select" data-filter="${f.key}">
          <option value="">${U.escapeHtml(f.allLabel || f.label)}</option>
          ${f.options.map((o) => {
            const val = typeof o === "string" ? o : o.value;
            const lab = typeof o === "string" ? o : o.label;
            return `<option value="${U.escapeHtml(val)}" ${state.filters[f.key] === val ? "selected" : ""}>${U.escapeHtml(lab)}</option>`;
          }).join("")}
        </select>`).join("");

      const theadHtml = `<tr>${opts.columns.map((c) => `<th class="${c.sortable ? "sortable" : ""}" data-sort="${c.sortable ? c.key : ""}">${U.escapeHtml(c.label)}${c.sortable && state.sortKey === c.key ? `<span class="sort-arrow">${state.sortDir === 1 ? "▲" : "▼"}</span>` : ""}</th>`).join("")}<th></th></tr>`;

      const bodyHtml = pageRows.length ? pageRows.map((row) => `
        <tr data-id="${U.escapeHtml(row[idKey])}">
          ${opts.columns.map((c) => `<td>${c.render ? c.render(row) : U.escapeHtml(row[c.key] ?? "")}</td>`).join("")}
          <td><div class="cell-actions">
            ${opts.rowActionsExtra ? opts.rowActionsExtra(row) : ""}
            <button class="btn btn-ghost btn-sm btn-icon" data-act="edit" title="Editar">${U.icon("edit")}</button>
            <button class="btn btn-ghost btn-sm btn-icon" data-act="delete" title="Eliminar">${U.icon("trash")}</button>
          </div></td>
        </tr>`).join("") : `<tr><td colspan="${opts.columns.length + 1}">
          <div class="empty-state">
            ${U.icon(opts.emptyIcon || "inbox-empty")}
            <h4>${U.escapeHtml(opts.emptyTitle || "Sin resultados")}</h4>
            <p>${U.escapeHtml(opts.emptyText || "Probá ajustar la búsqueda o los filtros.")}</p>
          </div></td></tr>`;

      root.innerHTML = `
        <div class="page-header">
          <div><div class="breadcrumb"><b>${U.escapeHtml(opts.title)}</b></div>
            <h1>${U.escapeHtml(opts.title)}</h1>
            ${opts.subtitle ? `<div class="sub">${U.escapeHtml(opts.subtitle)}</div>` : ""}
          </div>
          <button class="btn btn-primary" data-act="new">${U.icon("plus")}${U.escapeHtml(opts.newLabel || "Nuevo")}</button>
        </div>
        <div class="panel">
          <div class="toolbar">
            <div class="searchbox">${U.icon("search")}<input type="text" placeholder="${U.escapeHtml(opts.searchPlaceholder || "Buscar...")}" value="${U.escapeHtml(state.query)}" data-role="search"/></div>
            ${filtersHtml}
            <span class="count-pill">${all.length} resultado${all.length === 1 ? "" : "s"}</span>
          </div>
          <div class="table-wrap"><table class="data-table"><thead>${theadHtml}</thead><tbody>${bodyHtml}</tbody></table></div>
          <div class="pagination">
            <span>Página ${state.page} de ${totalPages}</span>
            <div class="pg-btns">
              <button class="pg-btn" data-page="prev" ${state.page <= 1 ? "disabled" : ""}>${U.icon("chevron-left")}</button>
              <button class="pg-btn" data-page="next" ${state.page >= totalPages ? "disabled" : ""}>${U.icon("chevron-right")}</button>
            </div>
          </div>
        </div>`;

      wire(all);
    }

    function wire() {
      const searchInput = root.querySelector('[data-role="search"]');
      searchInput.addEventListener("input", (e) => { state.query = e.target.value; state.page = 1; render(); });
      searchInput.focus();
      searchInput.selectionStart = searchInput.selectionEnd = searchInput.value.length;

      root.querySelectorAll("[data-filter]").forEach((sel) => {
        sel.addEventListener("change", (e) => { state.filters[sel.dataset.filter] = e.target.value; state.page = 1; render(); });
      });

      root.querySelectorAll("th.sortable").forEach((th) => {
        th.addEventListener("click", () => {
          const key = th.dataset.sort;
          if (state.sortKey === key) state.sortDir *= -1; else { state.sortKey = key; state.sortDir = 1; }
          render();
        });
      });

      const prevBtn = root.querySelector('[data-page="prev"]');
      const nextBtn = root.querySelector('[data-page="next"]');
      if (prevBtn) prevBtn.addEventListener("click", () => { state.page--; render(); });
      if (nextBtn) nextBtn.addEventListener("click", () => { state.page++; render(); });

      root.querySelector('[data-act="new"]').addEventListener("click", () => openForm(null));
      root.querySelectorAll('[data-act="edit"]').forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.closest("tr").dataset.id;
          const row = opts.data.find((r) => String(r[idKey]) === id);
          openForm(row);
        });
      });
      root.querySelectorAll('[data-act="delete"]').forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.closest("tr").dataset.id;
          const row = opts.data.find((r) => String(r[idKey]) === id);
          const ok = await confirmDialog({
            title: `Eliminar ${opts.entityName || "registro"}`,
            text: `Esta acción no se puede deshacer. ¿Eliminar "${row[opts.labelKey || idKey]}"?`,
          });
          if (!ok) return;
          const idx = opts.data.indexOf(row);
          if (idx > -1) opts.data.splice(idx, 1);
          toast(`${opts.entityName || "Registro"} eliminado`, "success");
          render();
        });
      });
    }

    function fieldHtml(f, row) {
      const val = row ? row[f.key] ?? "" : (f.default ?? "");
      const req = f.required ? '<span class="req">*</span>' : "";
      let input;
      if (f.type === "select") {
        input = `<select name="${f.key}" ${f.required ? "required" : ""}>${f.options.map((o) => {
          const v = typeof o === "string" ? o : o.value, l = typeof o === "string" ? o : o.label;
          return `<option value="${U.escapeHtml(v)}" ${String(val) === String(v) ? "selected" : ""}>${U.escapeHtml(l)}</option>`;
        }).join("")}</select>`;
      } else if (f.type === "textarea") {
        input = `<textarea name="${f.key}" ${f.required ? "required" : ""} placeholder="${U.escapeHtml(f.placeholder || "")}">${U.escapeHtml(val)}</textarea>`;
      } else {
        input = `<input type="${f.type || "text"}" name="${f.key}" value="${U.escapeHtml(val)}" ${f.required ? "required" : ""} placeholder="${U.escapeHtml(f.placeholder || "")}" ${f.step ? `step="${f.step}"` : ""}/>`;
      }
      return `<div class="field ${f.span2 ? "span-2" : ""}"><label>${U.escapeHtml(f.label)}${req}</label>${input}${f.hint ? `<span class="hint">${U.escapeHtml(f.hint)}</span>` : ""}</div>`;
    }

    function openForm(row) {
      const isNew = !row;
      const html = `
        <div class="modal-head"><h3>${isNew ? (opts.newLabel || "Nuevo") : `Editar ${opts.entityName || ""}`}</h3>
          <button class="btn btn-ghost btn-icon" data-close-modal>${U.icon("x")}</button></div>
        <form id="crud-form">
          <div class="modal-body"><div class="form-grid">
            ${opts.fields.map((f) => fieldHtml(f, row)).join("")}
          </div></div>
          <div class="modal-foot">
            <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">${U.icon("check")}Guardar</button>
          </div>
        </form>`;
      const m = showModal(html);
      const form = m.overlay.querySelector("#crud-form");
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const values = {};
        opts.fields.forEach((f) => {
          let v = fd.get(f.key);
          if (f.type === "number") v = v === "" ? 0 : Number(v);
          values[f.key] = v;
        });
        if (opts.onBeforeSave) opts.onBeforeSave(values, isNew, row);
        if (isNew) {
          if (opts.genId) values[idKey] = opts.genId(opts.data);
          opts.data.unshift(values);
        } else {
          Object.assign(row, values);
        }
        m.close();
        toast(isNew ? `${opts.entityName || "Registro"} creado` : `${opts.entityName || "Registro"} actualizado`, "success");
        state.page = 1;
        render();
      });
    }

    render();
    return { render };
  }

  /* ================= Count-up numérico ================= */

  function countUp(el, target, opts) {
    opts = opts || {};
    const dur = opts.duration || 800;
    const start = performance.now();
    const from = 0;
    function tick(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = from + (target - from) * eased;
      el.textContent = opts.format ? opts.format(val, t) : Math.round(val).toLocaleString("es-AR");
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = opts.format ? opts.format(target, 1) : Math.round(target).toLocaleString("es-AR");
    }
    requestAnimationFrame(tick);
  }

  global.Components = {
    showModal, closeModal: (o) => o && o.close && o.close(),
    toast, confirmDialog, badge, avatar,
    barChart, donutChart, sparkline, countUp,
    crudPage,
  };
})(window);
