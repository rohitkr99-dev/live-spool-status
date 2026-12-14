/**
 * production-fitup-balance.js
 * ---------------------------------------------------------
 * "Fit-Up Balance DB by Group" table on the Production page (requested 2026-12-14).
 *
 * Python (src/production/summary.py -> build_fitup_pendency) sends one row per spool that still has Fit-Up DB to do:
 *   g = group, iw = Initial Week Planned, w = Week (current plan), db = spool DB (Inch Dia), done = Fit-Up DB entries so far, hold.
 * This file only adds those rows up for whatever week range / project is picked - the sums depend on the filters, so they
 * cannot be pre-computed. Balance per spool = db - done (rows with nothing left are not sent).
 *
 * Week basis defaults to Initial Week Planned (the person's rule: "Week" hides slippage, see the Cutting Station dashboard).
 */

const FitupBalance = {

  state: null,
  data: null,
  bound: false,

  t(key) { return window.I18N ? window.I18N.t(key) : key; },

  esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  },

  num(value) { return Math.round(value).toLocaleString("en-US"); },

  el(id) { return document.getElementById(id); },

  init(store) {
    const section = this.el("fitup-balance-section");
    const pendency = store.fitupPendency;
    const hasRows = pendency && Array.isArray(pendency.spools) && pendency.spools.length > 0;
    this.data = hasRows ? pendency : null;

    section.hidden = false;
    this.el("fitup-balance-body").hidden = !hasRows;
    this.el("fitup-balance-waiting").hidden = hasRows;
    if (!hasRows) return;

    // Project list comes from the rows themselves, so it only offers projects that have a balance.
    const projects = new Map();
    pendency.spools.forEach((r) => projects.set(r.pc, r.pn || r.pc));
    this.projects = Array.from(projects, ([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name));

    this.state = {
      basis: "iw", from: null, to: null, project: "", includeHold: false, includeNoWeek: false,
      byWeek: false, sortKey: "balance", sortDir: -1, openGroup: null,
    };
    this.applyPreset("lastWeek");
    this.fillStaticControls();
    this.bind();
    this.render();
  },

  // ---- week handling ---------------------------------------------------------------------------------------------

  weeks() {
    const key = this.state.basis;
    const set = new Set();
    this.data.spools.forEach((r) => { if (r[key] != null) set.add(r[key]); });
    return Array.from(set).sort((a, b) => a - b);
  },

  applyPreset(name) {
    const weeks = this.weeks();
    const current = this.data.current_week;
    this.state.from = weeks[0];
    if (name === "all") this.state.to = weeks[weeks.length - 1];
    else {
      const limit = name === "thisWeek" ? current : current - 1;
      const upTo = weeks.filter((w) => w <= limit);
      this.state.to = upTo.length ? upTo[upTo.length - 1] : weeks[0];
    }
  },

  // ---- filtering and sums --------------------------------------------------------------------------------------

  filtered() {
    const s = this.state;
    const key = s.basis;
    return this.data.spools.filter((r) => {
      if (s.project && r.pc !== s.project) return false;
      if (r.hold && !s.includeHold) return false;
      const week = r[key];
      if (week == null) return s.includeNoWeek;
      return week >= s.from && week <= s.to;
    });
  },

  // Rows that pass every filter except the week range - used to say how many no-week / held spools the two tick boxes add.
  sideCounts() {
    const s = this.state;
    const projectRows = this.data.spools.filter((r) => !s.project || r.pc === s.project);
    const sum = (rows) => ({ spools: rows.length, balance: rows.reduce((t, r) => t + (r.db - r.done), 0) });
    return {
      hold: sum(projectRows.filter((r) => r.hold)),
      noWeek: sum(projectRows.filter((r) => (s.includeHold || !r.hold) && r[s.basis] == null)),
    };
  },

  aggregate(rows) {
    const groups = new Map();
    rows.forEach((r) => {
      const name = r.g || "";
      let g = groups.get(name);
      if (!g) { g = { name, spools: 0, db: 0, done: 0, balance: 0, weeks: {} }; groups.set(name, g); }
      g.spools += 1;
      g.db += r.db;
      g.done += r.done;
      const bal = r.db - r.done;
      g.balance += bal;
      const week = r[this.state.basis];
      const wk = week == null ? "none" : week;
      g.weeks[wk] = (g.weeks[wk] || 0) + bal;
    });
    return Array.from(groups.values());
  },

  sorted(groups) {
    const { sortKey, sortDir } = this.state;
    const pct = (g) => (g.db ? g.done / g.db : 0);
    const value = (g) => (sortKey === "name" ? g.name.toLowerCase() : sortKey === "pct" ? pct(g) : g[sortKey]);
    return groups.slice().sort((a, b) => {
      if (!a.name !== !b.name) return a.name ? -1 : 1; // "No group" always last
      const x = value(a), y = value(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sortDir || a.name.localeCompare(b.name);
    });
  },

  groupLabel(name) { return name || this.t("production.fitup.noGroup"); },

  // ---- controls -------------------------------------------------------------------------------------------------

  fillStaticControls() {
    const projectSelect = this.el("fitup-project");
    projectSelect.innerHTML = `<option value="">${this.esc(this.t("common.allProjects"))}</option>`
      + this.projects.map((p) => `<option value="${this.esc(p.code)}">${this.esc(p.name)}</option>`).join("");
    this.fillWeekSelects();
  },

  fillWeekSelects() {
    const options = this.weeks().map((w) => `<option value="${w}">${this.t("production.fitup.week")} ${w}</option>`).join("");
    this.el("fitup-from").innerHTML = options;
    this.el("fitup-to").innerHTML = options;
    this.el("fitup-from").value = this.state.from;
    this.el("fitup-to").value = this.state.to;
  },

  bind() {
    if (this.bound) return;
    this.bound = true;
    const on = (id, event, fn) => this.el(id).addEventListener(event, fn);

    on("fitup-basis", "change", (e) => {
      this.state.basis = e.target.value;
      this.applyPreset("lastWeek");
      this.state.openGroup = null;
      this.fillWeekSelects();
      this.render();
    });
    on("fitup-from", "change", (e) => {
      this.state.from = Number(e.target.value);
      if (this.state.to < this.state.from) { this.state.to = this.state.from; this.el("fitup-to").value = this.state.to; }
      this.render();
    });
    on("fitup-to", "change", (e) => {
      this.state.to = Number(e.target.value);
      if (this.state.from > this.state.to) { this.state.from = this.state.to; this.el("fitup-from").value = this.state.from; }
      this.render();
    });
    document.querySelectorAll("[data-fitup-preset]").forEach((btn) => btn.addEventListener("click", () => {
      this.applyPreset(btn.dataset.fitupPreset);
      this.el("fitup-from").value = this.state.from;
      this.el("fitup-to").value = this.state.to;
      this.render();
    }));
    on("fitup-project", "change", (e) => { this.state.project = e.target.value; this.render(); });
    on("fitup-include-hold", "change", (e) => { this.state.includeHold = e.target.checked; this.render(); });
    on("fitup-include-noweek", "change", (e) => { this.state.includeNoWeek = e.target.checked; this.render(); });
    on("fitup-by-week", "change", (e) => { this.state.byWeek = e.target.checked; this.render(); });
    on("fitup-export-btn", "click", () => this.exportExcel());
    on("fitup-drill-close", "click", () => { this.state.openGroup = null; this.render(); });

    // Sort (header) and drill-down (row) clicks are caught here, since the table is rebuilt on every change.
    on("fitup-table", "click", (e) => {
      const th = e.target.closest("th[data-sort]");
      if (th) {
        const key = th.dataset.sort;
        if (this.state.sortKey === key) this.state.sortDir *= -1;
        else { this.state.sortKey = key; this.state.sortDir = key === "name" ? 1 : -1; }
        this.render();
        return;
      }
      const row = e.target.closest("tr[data-group]");
      if (row) {
        const name = row.dataset.group;
        this.state.openGroup = this.state.openGroup === name ? null : name;
        this.render();
      }
    });
    window.addEventListener("i18n:change", () => { if (this.data) { this.fillStaticControls(); this.render(); } });
  },

  // ---- drawing -----------------------------------------------------------------------------------------------------

  render() {
    const s = this.state;
    const rows = this.filtered();
    const groups = this.sorted(this.aggregate(rows));
    const side = this.sideCounts();

    this.el("fitup-basis").value = s.basis;
    this.el("fitup-project").value = s.project;
    this.el("fitup-include-hold").checked = s.includeHold;
    this.el("fitup-include-noweek").checked = s.includeNoWeek;
    this.el("fitup-by-week").checked = s.byWeek;
    this.el("fitup-hold-count").textContent = `(${side.hold.spools})`;
    this.el("fitup-noweek-count").textContent = `(${side.noWeek.spools} ${this.t("production.fitup.spoolsShort")}, ${this.num(side.noWeek.balance)} DB)`;

    const total = groups.reduce((t, g) => ({
      spools: t.spools + g.spools, db: t.db + g.db, done: t.done + g.done, balance: t.balance + g.balance,
    }), { spools: 0, db: 0, done: 0, balance: 0 });
    const weeks = s.byWeek ? this.weeks().filter((w) => w >= s.from && w <= s.to) : [];

    this.el("fitup-summary").textContent = rows.length
      ? `${this.num(total.balance)} DB ${this.t("production.fitup.pendingIn")} ${total.spools} ${this.t("production.fitup.spoolsShort")} / ${groups.length} ${this.t("production.fitup.groupsShort")}`
      : "";

    this.renderTable(groups, total, weeks);
    this.renderDrill(rows);
    this.el("fitup-export-btn").disabled = !rows.length;
  },

  renderTable(groups, total, weeks) {
    const s = this.state;
    const empty = this.el("fitup-empty");
    empty.hidden = groups.length > 0;
    this.el("fitup-table").hidden = groups.length === 0;
    if (!groups.length) return;

    const arrow = (key) => (s.sortKey === key ? (s.sortDir > 0 ? " ▲" : " ▼") : "");
    const head = (key, label, cls) => `<th data-sort="${key}" class="${cls || "num"}" tabindex="0">${this.esc(this.t(label))}${arrow(key)}</th>`;
    const weekHead = weeks.map((w) => `<th class="num fitup-wk">${this.t("production.fitup.weekShort")}${w}</th>`).join("");
    const noWeekHead = s.byWeek && s.includeNoWeek ? `<th class="num fitup-wk">${this.t("production.fitup.noWeek")}</th>` : "";
    this.el("fitup-head").innerHTML = "<tr>"
      + head("name", "production.fitup.group", "")
      + head("spools", "production.fitup.spools")
      + head("db", "production.fitup.totalDb")
      + head("done", "production.fitup.doneDb")
      + head("balance", "production.fitup.balanceDb")
      + head("pct", "production.fitup.pctDone")
      + weekHead + noWeekHead + "</tr>";

    const maxBalance = Math.max(...groups.map((g) => g.balance), 1);
    const maxCell = Math.max(1, ...groups.flatMap((g) => weeks.map((w) => g.weeks[w] || 0)), ...groups.map((g) => g.weeks.none || 0));
    const heat = (v) => (v ? ` style="background: rgba(168,46,48,${(0.08 + 0.5 * v / maxCell).toFixed(2)})"` : "");
    const pct = (g) => (g.db ? Math.round((100 * g.done) / g.db) : 0);

    this.el("fitup-body").innerHTML = groups.map((g) => {
      const wk = weeks.map((w) => `<td class="num"${heat(g.weeks[w])}>${g.weeks[w] ? this.num(g.weeks[w]) : "–"}</td>`).join("");
      const nw = noWeekHead ? `<td class="num"${heat(g.weeks.none)}>${g.weeks.none ? this.num(g.weeks.none) : "–"}</td>` : "";
      return `<tr data-group="${this.esc(g.name)}" class="${s.openGroup === g.name ? "is-open" : ""}${g.name ? "" : " is-nogroup"}" tabindex="0">`
        + `<td>${this.esc(this.groupLabel(g.name))}</td>`
        + `<td class="num">${g.spools}</td>`
        + `<td class="num">${this.num(g.db)}</td>`
        + `<td class="num">${this.num(g.done)}</td>`
        + `<td class="num fitup-balance-cell" style="--fill:${Math.round((100 * g.balance) / maxBalance)}%"><strong>${this.num(g.balance)}</strong></td>`
        + `<td class="num">${pct(g)}%</td>${wk}${nw}</tr>`;
    }).join("");

    const wkTotals = weeks.map((w) => `<td class="num">${this.num(groups.reduce((t, g) => t + (g.weeks[w] || 0), 0))}</td>`).join("");
    const nwTotal = noWeekHead ? `<td class="num">${this.num(groups.reduce((t, g) => t + (g.weeks.none || 0), 0))}</td>` : "";
    this.el("fitup-foot").innerHTML = `<tr><td>${this.esc(this.t("production.fitup.total"))}</td><td class="num">${total.spools}</td>`
      + `<td class="num">${this.num(total.db)}</td><td class="num">${this.num(total.done)}</td><td class="num">${this.num(total.balance)}</td>`
      + `<td class="num">${total.db ? Math.round((100 * total.done) / total.db) : 0}%</td>${wkTotals}${nwTotal}</tr>`;
  },

  renderDrill(rows) {
    const s = this.state;
    const panel = this.el("fitup-drill");
    panel.hidden = s.openGroup === null;
    if (s.openGroup === null) return;

    const spools = rows.filter((r) => (r.g || "") === s.openGroup).sort((a, b) => (b.db - b.done) - (a.db - a.done));
    this.el("fitup-drill-title").textContent = `${this.t("production.fitup.spoolsIn")} ${this.groupLabel(s.openGroup)} (${spools.length})`;
    this.el("fitup-drill-body").innerHTML = spools.map((r) => `<tr>`
      + `<td>${this.esc(r.pn || r.pc)}</td><td>${this.esc(r.dr)}</td><td>${this.esc(r.sp)}</td>`
      + `<td class="num">${r.iw == null ? "–" : r.iw}</td><td class="num">${r.w == null ? "–" : r.w}</td>`
      + `<td class="num">${this.num(r.db)}</td><td class="num">${this.num(r.done)}</td><td class="num"><strong>${this.num(r.db - r.done)}</strong></td>`
      + `<td>${r.hold ? this.esc(this.t("production.fitup.onHold")) : ""}</td></tr>`).join("");
  },

  // ---- Excel ------------------------------------------------------------------------------------------------------------

  exportExcel() {
    if (typeof XLSX === "undefined") return;
    const s = this.state;
    const rows = this.filtered();
    const groups = this.sorted(this.aggregate(rows));
    const weeks = this.weeks().filter((w) => w >= s.from && w <= s.to);
    const r1 = (v) => Math.round(v * 10) / 10;

    const groupSheet = groups.map((g) => {
      const out = {
        Group: this.groupLabel(g.name), Spools: g.spools, "Total DB": r1(g.db), "Fit-Up DB done": r1(g.done),
        "Balance DB": r1(g.balance), "% done": g.db ? Math.round((100 * g.done) / g.db) : 0,
      };
      weeks.forEach((w) => { out[`Week ${w}`] = r1(g.weeks[w] || 0); });
      if (s.includeNoWeek) out["No week"] = r1(g.weeks.none || 0);
      return out;
    });
    // Project, Drawing No and Spool No always travel together (the person's rule for any spool list).
    const spoolSheet = rows.slice().sort((a, b) => (a.g || "~").localeCompare(b.g || "~") || (b.db - b.done) - (a.db - a.done)).map((r) => ({
      Group: this.groupLabel(r.g), Project: r.pn || r.pc, "Drawing No": r.dr, "Spool No": r.sp,
      "Initial Week Planned": r.iw == null ? "" : r.iw, "Current Week": r.w == null ? "" : r.w,
      "Total DB": r1(r.db), "Fit-Up DB done": r1(r.done), "Balance DB": r1(r.db - r.done), "On hold": r.hold ? "Yes" : "",
    }));

    const basisLabel = s.basis === "iw" ? "Initial Week" : "Current Week";
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(groupSheet), "Group balance");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(spoolSheet), "Spools");
    const dateStamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `Fit-Up Balance DB by Group - ${basisLabel} ${s.from}-${s.to} - ${dateStamp}.xlsx`);
  },
};
