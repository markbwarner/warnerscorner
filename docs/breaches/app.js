(function () {
  const raw = Array.isArray(window.BREACH_DATA) ? window.BREACH_DATA : [];

  const SENS_LABELS = {
    1: "1 · Email / Online",
    2: "2 · SSN / Personal",
    3: "3 · Credit Card",
    4: "4 · Health / Records",
    5: "5 · Full Details",
  };

  const state = {
    search: "",
    sector: "all",
    method: "all",
    sensitivity: "all",
    costBasis: "all",
    actualsOnly: false,
    yearMin: "",
    yearMax: "",
    sortKey: "recordsLost",
    sortDir: "desc",
    page: 1,
    pageSize: 25,
  };

  const el = (id) => document.getElementById(id);

  function fmtCompact(n) {
    if (!Number.isFinite(n) || n === 0) return "0";
    const abs = Math.abs(n);
    if (abs >= 1e12) return (n / 1e12).toFixed(2) + "T";
    if (abs >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (abs >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (abs >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return n.toLocaleString();
  }

  function fmtMoney(n) {
    if (!Number.isFinite(n) || n === 0) return "$0";
    return "$" + fmtCompact(n);
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function populateSelects() {
    const sectors = [...new Set(raw.map((r) => r.sector).filter(Boolean))].sort();
    const methods = [...new Set(raw.map((r) => r.method).filter(Boolean))].sort();
    const bases = [...new Set(raw.map((r) => r.costBasis).filter(Boolean))].sort();

    const secSel = el("filter-sector");
    sectors.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s;
      secSel.appendChild(opt);
    });

    const metSel = el("filter-method");
    methods.forEach((m) => {
      const opt = document.createElement("option");
      opt.value = m;
      opt.textContent = m;
      metSel.appendChild(opt);
    });

    const basisSel = el("filter-basis");
    bases.forEach((b) => {
      const opt = document.createElement("option");
      opt.value = b;
      opt.textContent = b;
      basisSel.appendChild(opt);
    });
  }

  function getFiltered() {
    const q = state.search.trim().toLowerCase();
    const yMin = state.yearMin ? parseInt(state.yearMin, 10) : null;
    const yMax = state.yearMax ? parseInt(state.yearMax, 10) : null;

    return raw.filter((r) => {
      if (q) {
        const hay = `${r.organisation} ${r.altName} ${r.story} ${r.sector}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (state.sector !== "all" && r.sector !== state.sector) return false;
      if (state.method !== "all" && r.method !== state.method) return false;
      if (state.sensitivity !== "all" && String(r.sensitivity) !== state.sensitivity) return false;
      if (state.costBasis !== "all" && r.costBasis !== state.costBasis) return false;
      if (state.actualsOnly && !(r.actualCost !== null && r.actualCost > 0)) return false;
      if (yMin && r.year && r.year < yMin) return false;
      if (yMax && r.year && r.year > yMax) return false;
      return true;
    });
  }

  function sortRows(rows) {
    const { sortKey, sortDir } = state;
    const mult = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "number" && typeof bv === "number") {
        return (av - bv) * mult;
      }
      return String(av || "").localeCompare(String(bv || "")) * mult;
    });
  }

  function renderKPIs(rows) {
    const totalBreaches = rows.length;
    const totalRecords = rows.reduce((s, r) => s + r.recordsLost, 0);
    const actualRows = rows.filter((r) => r.actualCost !== null && r.actualCost > 0);
    const actualSum = actualRows.reduce((s, r) => s + r.actualCost, 0);
    const modeledRows = rows.filter((r) => !(r.actualCost !== null && r.actualCost > 0));
    const modeledSum = modeledRows.reduce((s, r) => s + r.estimatedCost, 0);
    const totalEstCost = actualSum + modeledSum;
    const midVolRows = rows.filter((r) => r.recordsLost > 0 && r.recordsLost <= 115000);
    const avgCpr = totalRecords > 0 ? totalEstCost / totalRecords : 0;
    const actualPct = totalBreaches > 0 ? ((actualRows.length / totalBreaches) * 100).toFixed(1) : "0.0";

    el("kpi-breaches").textContent = totalBreaches.toLocaleString();
    el("kpi-breaches-sub").textContent = `${midVolRows.length} mid-volume (<=115k)`;
    el("kpi-records").textContent = fmtCompact(totalRecords);
    el("kpi-records-sub").textContent = totalBreaches
      ? `Avg ${fmtCompact(Math.round(totalRecords / totalBreaches))} / breach`
      : "—";
    el("kpi-actuals").textContent = fmtMoney(actualSum);
    el("kpi-actuals-sub").textContent = `${actualRows.length} of ${totalBreaches} breaches (${actualPct}%)`;
    el("kpi-cost").textContent = fmtMoney(modeledSum);
    el("kpi-cost-sub").textContent = `${modeledRows.length} modeled · Combined: ${fmtMoney(totalEstCost)}`;
    el("kpi-cpr").textContent = `$${avgCpr.toFixed(0)}`;
    el("kpi-cpr-sub").textContent = "Effective blended rate";
  }

  function renderBarList(containerId, items, formatter) {
    const container = el(containerId);
    container.innerHTML = "";
    if (!items.length) {
      container.innerHTML = '<div class="subtitle">No matching records</div>';
      return;
    }
    const max = Math.max(...items.map((x) => x.value), 1);
    items.slice(0, 8).forEach((item) => {
      const row = document.createElement("div");
      row.className = "bar-row";
      const pct = Math.max(2, Math.round((item.value / max) * 100));
      row.innerHTML = `
        <div class="bar-label" title="${escapeHtml(item.label)}">${escapeHtml(item.label)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <div class="bar-val">${formatter(item.value)}</div>
      `;
      container.appendChild(row);
    });
  }

  function renderYearChart(rows) {
    const svg = el("year-svg");
    const byYear = new Map();
    rows.forEach((r) => {
      if (!r.year || r.year < 2000) return;
      const cur = byYear.get(r.year) || { count: 0, records: 0 };
      cur.count += 1;
      cur.records += r.recordsLost;
      byYear.set(r.year, cur);
    });
    const years = [...byYear.keys()].sort((a, b) => a - b);
    if (!years.length) {
      svg.innerHTML = '<text x="20" y="40" fill="#94a3b8">No year data</text>';
      return;
    }
    const w = 640;
    const h = 220;
    const padL = 36;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxCount = Math.max(...years.map((y) => byYear.get(y).count), 1);
    const barW = Math.max(4, plotW / years.length - 3);

    let out = `<line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="#263459" />`;
    years.forEach((y, i) => {
      const d = byYear.get(y);
      const x = padL + i * (plotW / years.length) + 1.5;
      const bh = (d.count / maxCount) * plotH;
      const yPos = h - padB - bh;
      out += `<rect x="${x.toFixed(1)}" y="${yPos.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="#38bdf8">
        <title>${y}: ${d.count} breaches (${fmtCompact(d.records)} records)</title>
      </rect>`;
      if (i % Math.ceil(years.length / 8) === 0 || i === years.length - 1) {
        out += `<text x="${(x + barW / 2).toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="10" fill="#94a3b8">${y}</text>`;
      }
    });
    out += `<text x="${padL - 6}" y="${padT + 8}" text-anchor="end" font-size="10" fill="#94a3b8">${maxCount}</text>`;
    svg.innerHTML = out;
  }

  function renderCharts(rows) {
    renderYearChart(rows);

    const sectorMap = new Map();
    rows.forEach((r) => {
      sectorMap.set(r.sector, (sectorMap.get(r.sector) || 0) + r.recordsLost);
    });
    const sectorItems = [...sectorMap.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
    renderBarList("chart-sector", sectorItems, fmtCompact);

    const methodMap = new Map();
    rows.forEach((r) => {
      methodMap.set(r.method, (methodMap.get(r.method) || 0) + 1);
    });
    const methodItems = [...methodMap.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
    renderBarList("chart-method", methodItems, (v) => `${v}`);

    const sensMap = new Map();
    rows.forEach((r) => {
      const lbl = SENS_LABELS[r.sensitivity] || "Unspecified";
      sensMap.set(lbl, (sensMap.get(lbl) || 0) + r.estimatedCost);
    });
    const sensItems = [...sensMap.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
    renderBarList("chart-sensitivity", sensItems, fmtMoney);
  }

  function openModal(row) {
    const dlg = el("detail-modal");
    el("modal-title").textContent = row.organisation + (row.altName ? ` (${row.altName})` : "");
    el("modal-meta").textContent = `${row.date || row.year} · Sector: ${row.sector} · Method: ${row.method} · Sensitivity: ${SENS_LABELS[row.sensitivity] || "N/A"}`;
    el("modal-story").textContent = row.story || "No story description provided.";
    const isActual = row.actualCost !== null && row.actualCost > 0;
    const costContext = isActual
      ? "Uses documented regulatory fine, settlement, or disclosed breach loss."
      : "Modeled Total Business Impact (detection, notification, post-breach response, lost business — NOT a fine) using IBM 2026 tiered sub-linear rates.";
    el("modal-metrics").innerHTML = `
      <strong>Records Lost:</strong> ${row.recordsLost.toLocaleString()} &nbsp;|&nbsp;
      <strong>IBM Base Rate:</strong> $${row.costPerRecord}/record &nbsp;|&nbsp;
      <strong>${isActual ? "Actual Cost" : "Tiered Est. Cost"}:</strong> ${fmtMoney(row.estimatedCost)} (${escapeHtml(row.costBasis)})
      <div class="subtitle" style="margin-top:6px;">${costContext}</div>
    `;
    const links = [];
    if (row.sourceLink1) links.push(`<a href="${escapeHtml(row.sourceLink1)}" target="_blank" rel="noopener">Source 1 (${escapeHtml(row.sourceName || "link")})</a>`);
    if (row.sourceLink2) links.push(`<a href="${escapeHtml(row.sourceLink2)}" target="_blank" rel="noopener">Source 2</a>`);
    el("modal-links").innerHTML = links.join("");
    dlg.showModal();
  }

  function renderTable(sorted) {
    const tbody = el("table-body");
    tbody.innerHTML = "";
    const totalPages = Math.max(1, Math.ceil(sorted.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * state.pageSize;
    const slice = sorted.slice(start, start + state.pageSize);

    slice.forEach((r) => {
      const tr = document.createElement("tr");
      const isActual = r.actualCost !== null && r.actualCost > 0;
      if (isActual) tr.className = "row-actual";
      const sensClass = r.sensitivity >= 1 && r.sensitivity <= 5 ? `sens-${r.sensitivity}` : "";
      const basisHtml = isActual
        ? `<span class="pill pill-actual">Actual Fine/Cost</span>`
        : escapeHtml(r.costBasis);
      tr.innerHTML = `
        <td><strong>${escapeHtml(r.organisation)}</strong>${r.altName ? `<div class="subtitle">${escapeHtml(r.altName)}</div>` : ""}</td>
        <td>${escapeHtml(r.date || r.year)}</td>
        <td><span class="pill">${escapeHtml(r.sector)}</span></td>
        <td><span class="pill">${escapeHtml(r.method)}</span></td>
        <td><span class="pill ${sensClass}">${escapeHtml(SENS_LABELS[r.sensitivity] || "—")}</span></td>
        <td class="num">${fmtCompact(r.recordsLost)}</td>
        <td class="num">$${r.costPerRecord}</td>
        <td class="num"><strong>${fmtMoney(r.estimatedCost)}</strong></td>
        <td>${basisHtml}</td>
      `;
      tr.addEventListener("click", () => openModal(r));
      tbody.appendChild(tr);
    });

    el("page-info").textContent = `Showing ${sorted.length ? start + 1 : 0}–${Math.min(start + state.pageSize, sorted.length)} of ${sorted.length} breaches (Page ${state.page} / ${totalPages})`;
    el("prev-page").disabled = state.page <= 1;
    el("next-page").disabled = state.page >= totalPages;
  }

  function update() {
    const filtered = getFiltered();
    const sorted = sortRows(filtered);
    renderKPIs(filtered);
    renderCharts(filtered);
    renderTable(sorted);
  }

  function bindEvents() {
    el("filter-search").addEventListener("input", (e) => { state.search = e.target.value; state.page = 1; update(); });
    el("filter-sector").addEventListener("change", (e) => { state.sector = e.target.value; state.page = 1; update(); });
    el("filter-method").addEventListener("change", (e) => { state.method = e.target.value; state.page = 1; update(); });
    el("filter-sensitivity").addEventListener("change", (e) => { state.sensitivity = e.target.value; state.page = 1; update(); });
    el("filter-basis").addEventListener("change", (e) => { state.costBasis = e.target.value; state.page = 1; update(); });
    el("filter-actuals-only").addEventListener("change", (e) => { state.actualsOnly = e.target.checked; state.page = 1; update(); });
    el("filter-year-min").addEventListener("input", (e) => { state.yearMin = e.target.value; state.page = 1; update(); });
    el("filter-year-max").addEventListener("input", (e) => { state.yearMax = e.target.value; state.page = 1; update(); });

    el("reset-filters").addEventListener("click", () => {
      state.search = "";
      state.sector = "all";
      state.method = "all";
      state.sensitivity = "all";
      state.costBasis = "all";
      state.actualsOnly = false;
      state.yearMin = "";
      state.yearMax = "";
      state.page = 1;
      el("filter-search").value = "";
      el("filter-sector").value = "all";
      el("filter-method").value = "all";
      el("filter-sensitivity").value = "all";
      el("filter-basis").value = "all";
      el("filter-actuals-only").checked = false;
      el("filter-year-min").value = "";
      el("filter-year-max").value = "";
      update();
    });

    document.querySelectorAll("th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.getAttribute("data-sort");
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        } else {
          state.sortKey = key;
          state.sortDir = key === "organisation" || key === "sector" || key === "method" ? "asc" : "desc";
        }
        update();
      });
    });

    el("prev-page").addEventListener("click", () => { if (state.page > 1) { state.page -= 1; update(); } });
    el("next-page").addEventListener("click", () => { state.page += 1; update(); });
    el("close-modal").addEventListener("click", () => el("detail-modal").close());
  }

  populateSelects();
  bindEvents();
  update();
})();
