/**
 * production-group-performance.js
 * ---------------------------------------------------------
 * "Group Performance" section on the Production page (requested 2026-12-14).
 *
 * Python (src/production/summary.py -> build_group_performance) sends one row per released, non-loose spool that is in the Weekly
 * workbook's Master Planning Sheet:
 *   g = group (the spool's CURRENT group), iw / w = Initial / current week, db = Inch Dia, fu / wd = Fit-Up / Welding DB done,
 *   fb = fit-up balance (same rule as the Fit-Up Balance table),
 *   st = 0 not started, 1 started, 2 welding finished, fw = fiscal week welding finished (0 = before this fiscal year), hold.
 * plus `output`: Fit-Up / Welding DB done per fiscal week, by group and project, and `current_week`.
 * This file adds the rows up for the week range / project picked. Plan view groups spools by Initial Week Planned (the person's rule:
 * "Week" hides slippage); the output view counts the work done in those calendar weeks.
 *
 * A spool is DUE when its Initial Week has ended (iw < current week). Due spools are ON TIME when welding finished by the end of the
 * Initial Week (fw <= iw), LATE when it finished later, OVERDUE when it is still not finished.
 */

const GroupPerformance = {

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
  pct(part, whole) { return whole ? Math.round((100 * part) / whole) : null; },
  pctText(value) { return value == null ? "–" : `${value}%`; },
  dash(value, text) { return value ? text : "–"; },
  el(id) { return document.getElementById(id); },

  init(store) {
    const section = this.el("gp-section");
    const gp = store.groupPerformance;
    const hasRows = gp && Array.isArray(gp.spools) && gp.spools.length > 0;
    this.data = hasRows ? gp : null;

    section.hidden = false;
    this.el("gp-body").hidden = !hasRows;
    this.el("gp-waiting").hidden = hasRows;
    if (!hasRows) return;

    const projects = new Map();
    gp.spools.forEach((r) => projects.set(r.pc, r.pn || r.pc));
    this.projects = Array.from(projects, ([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name));

    this.state = { from: null, to: null, project: "", view: "plan", metric: "fu", sortKey: "spools", sortDir: -1, openGroup: null, drillFilter: "all" };
    this.applyPreset("lastWeek");
    this.fillStaticControls();
    this.bind();
    this.render();
  },

  // ---- weeks -----------------------------------------------------------------------------------------------------

  weeks() {
    const set = new Set();
    this.data.spools.forEach((r) => { if (r.iw != null) set.add(r.iw); });
    this.data.output.forEach((o) => set.add(o.wk));
    return Array.from(set).sort((a, b) => a - b);
  },

  applyPreset(name) {
    const weeks = this.weeks();
    const current = this.data.current_week;
    this.state.from = weeks[0];
    if (name === "all") this.state.to = weeks[weeks.length - 1];
    else {
      const upTo = weeks.filter((w) => w <= (name === "thisWeek" ? current : current - 1));
      this.state.to = upTo.length ? upTo[upTo.length - 1] : weeks[0];
    }
  },

  inRange(week) { return week != null && week >= this.state.from && week <= this.state.to; },

  // ---- plan view: one row per spool -> one row per group ---------------------------------------------------------------

  planRows() {
    const s = this.state;
    return this.data.spools.filter((r) => (!s.project || r.pc === s.project) && this.inRange(r.iw));
  },

  // Result of one spool against its plan: ontime / late / overdue (all due spools) or notdue; n = weeks late / weeks overdue.
  result(r) {
    const current = this.data.current_week;
    if (r.iw >= current) return { key: "notdue", n: 0 };
    if (r.st === 2) return r.fw <= r.iw ? { key: "ontime", n: 0 } : { key: "late", n: r.fw - r.iw };
    return { key: "overdue", n: current - r.iw };
  },

  blank(name) {
    return { name, spools: 0, db: 0, fu: 0, fb: 0, wd: 0, finished: 0, notStarted: 0, due: 0, ontime: 0, late: 0, lateWeeks: 0, overdue: 0, slipped: 0, slipWeeks: 0, hold: 0 };
  },

  addSpool(g, r) {
    g.spools += 1;
    g.db += r.db;
    g.fb += r.fb ?? r.db - r.fu;
    g.wd += r.wd;
    if (r.st === 2) g.finished += 1;
    if (r.st === 0) g.notStarted += 1;
    if (r.hold) g.hold += 1;
    if (r.w != null && r.w > r.iw) { g.slipped += 1; g.slipWeeks += r.w - r.iw; }
    const res = this.result(r);
    if (res.key !== "notdue") g.due += 1;
    if (res.key === "ontime") g.ontime += 1;
    if (res.key === "late") { g.late += 1; g.lateWeeks += res.n; }
    if (res.key === "overdue") g.overdue += 1;
  },

  finish(g) {
    g.fu = Math.max(g.db - g.fb, 0); // so that "done" and "to go" add up to the total, and "to go" matches the Fit-Up Balance table
    g.fuPct = this.pct(g.fu, g.db);
    g.wdPct = this.pct(g.wd, g.db);
    g.onTimePct = this.pct(g.ontime, g.due);
    g.avgLate = g.late ? g.lateWeeks / g.late : null;
    g.avgSlip = g.slipped ? g.slipWeeks / g.slipped : null;
    return g;
  },

  aggregatePlan(rows) {
    const groups = new Map();
    rows.forEach((r) => {
      if (!groups.has(r.g)) groups.set(r.g, this.blank(r.g));
      this.addSpool(groups.get(r.g), r);
    });
    return Array.from(groups.values(), (g) => this.finish(g));
  },

  totalPlan(rows) { const t = this.blank(""); rows.forEach((r) => this.addSpool(t, r)); return this.finish(t); },

  // ---- output view: work done per calendar week --------------------------------------------------------------------------

  aggregateOutput(planRows) {
    const s = this.state;
    const current = this.data.current_week;
    const m = s.metric;
    const groups = new Map();
    const get = (name) => {
      if (!groups.has(name)) groups.set(name, { name, weeks: {}, range: 0, last: 0, avg4: 0, prev4: 0, balance: 0 });
      return groups.get(name);
    };
    this.data.output.forEach((o) => {
      if (s.project && o.pc !== s.project) return;
      const g = get(o.g);
      const v = o[m];
      g.weeks[o.wk] = (g.weeks[o.wk] || 0) + v;
      if (this.inRange(o.wk)) g.range += v;
      if (o.wk === current - 1) g.last += v;
      if (o.wk >= current - 4 && o.wk <= current - 1) g.avg4 += v / 4;
      if (o.wk >= current - 8 && o.wk <= current - 5) g.prev4 += v / 4;
    });
    // balance still to do on the spools in the range whose welding is not finished (same scope as the Fit-Up balance table)
    planRows.forEach((r) => { if (r.st < 2) get(r.g).balance += m === "fu" ? (r.fb ?? r.db - r.fu) : r.db - r[m]; });
    groups.forEach((g) => {
      g.trend = g.prev4 > 0 ? Math.round((100 * (g.avg4 - g.prev4)) / g.prev4) : null;
      g.clearWeeks = g.balance > 0 && g.avg4 > 0 ? g.balance / g.avg4 : null;
    });
    return Array.from(groups.values());
  },

  groupLabel(name) { return name || this.t("production.gp.notInWeekly"); },

  sorted(groups) {
    const { sortKey, sortDir } = this.state;
    const value = (g) => (sortKey === "name" ? g.name.toLowerCase() : g[sortKey]);
    return groups.slice().sort((a, b) => {
      if (!a.name !== !b.name) return a.name ? -1 : 1; // "Not in Weekly file" always last
      const x = value(a), y = value(b);
      if ((x == null) !== (y == null)) return x == null ? 1 : -1; // blanks last whichever way it is sorted
      return (x < y ? -1 : x > y ? 1 : 0) * sortDir || a.name.localeCompare(b.name);
    });
  },

  // ---- controls ------------------------------------------------------------------------------------------------------------

  fillStaticControls() {
    this.el("gp-project").innerHTML = `<option value="">${this.esc(this.t("common.allProjects"))}</option>`
      + this.projects.map((p) => `<option value="${this.esc(p.code)}">${this.esc(p.name)}</option>`).join("");
    const options = this.weeks().map((w) => `<option value="${w}">${this.t("production.fitup.week")} ${w}</option>`).join("");
    this.el("gp-from").innerHTML = options;
    this.el("gp-to").innerHTML = options;
    this.el("gp-from").value = this.state.from;
    this.el("gp-to").value = this.state.to;
  },

  bind() {
    if (this.bound) return;
    this.bound = true;
    const on = (id, event, fn) => this.el(id).addEventListener(event, fn);

    on("gp-from", "change", (e) => {
      this.state.from = Number(e.target.value);
      if (this.state.to < this.state.from) { this.state.to = this.state.from; this.el("gp-to").value = this.state.to; }
      this.render();
    });
    on("gp-to", "change", (e) => {
      this.state.to = Number(e.target.value);
      if (this.state.from > this.state.to) { this.state.from = this.state.to; this.el("gp-from").value = this.state.from; }
      this.render();
    });
    document.querySelectorAll("[data-gp-preset]").forEach((btn) => btn.addEventListener("click", () => {
      this.applyPreset(btn.dataset.gpPreset);
      this.el("gp-from").value = this.state.from;
      this.el("gp-to").value = this.state.to;
      this.render();
    }));
    document.querySelectorAll("[data-gp-view]").forEach((btn) => btn.addEventListener("click", () => {
      this.state.view = btn.dataset.gpView;
      this.state.sortKey = this.state.view === "plan" ? "spools" : "range";
      this.state.sortDir = -1;
      this.state.openGroup = null;
      this.render();
    }));
    on("gp-project", "change", (e) => { this.state.project = e.target.value; this.render(); });
    on("gp-metric", "change", (e) => { this.state.metric = e.target.value; this.render(); });
    on("gp-export-btn", "click", () => this.exportExcel());
    on("gp-drill-close", "click", () => { this.state.openGroup = null; this.render(); });
    document.querySelectorAll("[data-gp-drill-filter]").forEach((btn) => btn.addEventListener("click", () => {
      this.state.drillFilter = btn.dataset.gpDrillFilter;
      this.render();
    }));

    // Sort (header) and drill-down (row) clicks are caught here, since the table is rebuilt on every change.
    on("gp-table", "click", (e) => {
      const th = e.target.closest("th[data-sort]");
      if (th) {
        const key = th.dataset.sort;
        if (this.state.sortKey === key) this.state.sortDir *= -1;
        else { this.state.sortKey = key; this.state.sortDir = key === "name" ? 1 : -1; }
        this.render();
        return;
      }
      const row = e.target.closest("tr[data-group]");
      if (row && this.state.view === "plan") {
        const name = row.dataset.group;
        this.state.openGroup = this.state.openGroup === name ? null : name;
        this.state.drillFilter = "all";
        this.render();
      }
    });
    window.addEventListener("i18n:change", () => { if (this.data) { this.fillStaticControls(); this.render(); } });
  },

  // ---- drawing ---------------------------------------------------------------------------------------------------------------

  render() {
    const s = this.state;
    const plan = s.view === "plan";
    const rows = this.planRows();

    this.el("gp-project").value = s.project;
    this.el("gp-metric").value = s.metric;
    this.el("gp-metric-wrap").hidden = plan;
    document.querySelectorAll("[data-gp-view]").forEach((b) => b.classList.toggle("is-active", b.dataset.gpView === s.view));

    const groups = plan ? this.aggregatePlan(rows) : this.aggregateOutput(rows);
    this.renderCards(rows);
    if (plan) this.renderPlanTable(this.sorted(groups), this.totalPlan(rows));
    else this.renderOutputTable(this.sorted(groups));
    this.renderDrill(rows);

    const noteKey = plan ? "production.gp.notePlan" : "production.gp.noteOutput";
    const extra = (this.data.not_planned ? ` ${this.num(this.data.not_planned)} ${this.t("production.gp.notPlannedNote")}` : "")
      + (this.data.from_siop ? ` ${this.num(this.data.from_siop)} ${this.t("production.gp.fromSiopNote")}` : "");
    this.el("gp-note").textContent = this.t(noteKey).replaceAll("{week}", this.data.current_week) + extra;
    this.el("gp-export-btn").disabled = !rows.length;
  },

  card(label, value, sub, tone) {
    return `<div class="gp-stat${tone ? ` gp-stat--${tone}` : ""}"><span class="gp-stat__label">${this.esc(label)}</span>`
      + `<span class="gp-stat__value">${value}</span><span class="gp-stat__sub">${sub}</span></div>`;
  },

  renderCards(rows) {
    const s = this.state;
    const t = (k) => this.t(`production.gp.${k}`);
    const total = this.totalPlan(rows);
    const plan = this.aggregatePlan(rows);
    const last = (m) => this.data.output.reduce((sum, o) => sum + ((!s.project || o.pc === s.project) && o.g && o.wk === this.data.current_week - 1 ? o[m] : 0), 0);
    const cards = [
      this.card(t("cardGroups"), plan.length, `${this.num(total.spools)} ${t("spoolsPlanned")}`),
      this.card(t("cardDb"), this.num(total.db), `${t("fuDone")} ${this.num(total.fu)} · ${t("wdDone")} ${this.num(total.wd)}`),
      this.card(t("cardFuPct"), this.pctText(total.fuPct), `${this.num(total.fb)} DB ${t("toGo")}`),
      this.card(t("cardWdPct"), this.pctText(total.wdPct), `${this.num(total.db - total.wd)} DB ${t("toGo")}`),
      this.card(t("cardFinished"), this.pctText(this.pct(total.finished, total.spools)), `${this.num(total.finished)} ${t("of")} ${this.num(total.spools)} ${t("spoolsShort")}`, "good"),
      this.card(t("cardOnTime"), this.pctText(total.onTimePct), `${this.num(total.ontime)} ${t("of")} ${this.num(total.due)} ${t("dueShort")}`, "good"),
      this.card(t("cardLate"), this.num(total.late), total.late ? `${t("avg")} ${(total.lateWeeks / total.late).toFixed(1)} ${t("wksLate")}` : "–"),
      this.card(t("cardOverdue"), this.num(total.overdue), t("overdueSub"), "bad"),
      this.card(t("cardSlipped"), this.num(total.slipped), total.slipped ? `${t("avg")} ${(total.slipWeeks / total.slipped).toFixed(1)} ${t("wksSlip")}` : "–"),
      this.card(t("cardNotStarted"), this.num(total.notStarted), `${this.num(total.hold)} ${t("onHoldShort")}`),
      this.card(t("cardLastFu"), this.num(last("fu")), `${t("weekShort")} ${this.data.current_week - 1}`),
      this.card(t("cardLastWd"), this.num(last("wd")), `${t("weekShort")} ${this.data.current_week - 1}`),
    ];
    this.el("gp-cards").innerHTML = cards.join("");

    // Who stands out: only groups with enough due spools get compared on on-time %, so one spool cannot make a group look best or worst.
    const lines = [];
    const eligible = plan.filter((g) => g.due >= 10 && g.onTimePct != null);
    if (eligible.length) {
      const best = eligible.reduce((a, b) => (b.onTimePct > a.onTimePct ? b : a));
      const worst = eligible.reduce((a, b) => (b.onTimePct < a.onTimePct ? b : a));
      lines.push(`${t("best")}: <strong>${this.esc(best.name)}</strong> (${best.onTimePct}%)`);
      lines.push(`${t("worst")}: <strong>${this.esc(worst.name)}</strong> (${worst.onTimePct}%)`);
    }
    const mostOverdue = plan.filter((g) => g.overdue).sort((a, b) => b.overdue - a.overdue)[0];
    if (mostOverdue) lines.push(`${t("mostOverdue")}: <strong>${this.esc(mostOverdue.name)}</strong> (${mostOverdue.overdue} ${t("spoolsShort")})`);
    ["fu", "wd"].forEach((m) => {
      const byGroup = new Map();
      this.data.output.forEach((o) => {
        if (o.g && o.wk === this.data.current_week - 1 && (!s.project || o.pc === s.project)) byGroup.set(o.g, (byGroup.get(o.g) || 0) + o[m]);
      });
      const top = Array.from(byGroup).sort((a, b) => b[1] - a[1])[0];
      if (top) lines.push(`${t(m === "fu" ? "topFu" : "topWd")}: <strong>${this.esc(top[0])}</strong> (${this.num(top[1])} DB)`);
    });
    this.el("gp-highlights").innerHTML = lines.join(" <span class=\"gp-dot\">·</span> ");
  },

  head(key, label, cls) {
    const s = this.state;
    const arrow = s.sortKey === key ? (s.sortDir > 0 ? " ▲" : " ▼") : "";
    return `<th data-sort="${key}" class="${cls === undefined ? "num" : cls}" tabindex="0">${this.esc(this.t(label))}${arrow}</th>`;
  },

  renderPlanTable(groups, total) {
    this.el("gp-empty").hidden = groups.length > 0;
    this.el("gp-table").hidden = groups.length === 0;
    if (!groups.length) return;
    const h = (key, label) => this.head(key, `production.gp.${label}`);
    this.el("gp-head").innerHTML = "<tr>" + this.head("name", "production.fitup.group", "")
      + h("spools", "spools") + h("db", "totalDb") + h("fuPct", "fuPct") + h("wdPct", "wdPct") + h("finished", "finished")
      + h("due", "due") + h("ontime", "onTime") + h("late", "late") + h("overdue", "overdue") + h("onTimePct", "onTimePct")
      + h("avgLate", "avgLate") + h("slipped", "slipped") + h("avgSlip", "avgSlip") + h("notStarted", "notStarted") + h("hold", "hold") + "</tr>";

    const cells = (g) => `<td class="num">${g.spools}</td><td class="num">${this.num(g.db)}</td>`
      + `<td class="num">${this.pctText(g.fuPct)}</td><td class="num">${this.pctText(g.wdPct)}</td><td class="num">${g.finished}</td>`
      + `<td class="num">${g.due}</td><td class="num">${g.ontime}</td><td class="num">${this.dash(g.late, g.late)}</td>`
      + `<td class="num">${g.overdue ? `<strong class="gp-bad">${g.overdue}</strong>` : "–"}</td>`;
    const tail = (g) => `<td class="num">${g.avgLate == null ? "–" : g.avgLate.toFixed(1)}</td><td class="num">${this.dash(g.slipped, g.slipped)}</td>`
      + `<td class="num">${g.avgSlip == null ? "–" : g.avgSlip.toFixed(1)}</td><td class="num">${this.dash(g.notStarted, g.notStarted)}</td><td class="num">${this.dash(g.hold, g.hold)}</td>`;
    const bar = (g) => `<td class="num gp-bar" style="--fill:${g.onTimePct == null ? 0 : g.onTimePct}%"><strong>${this.pctText(g.onTimePct)}</strong></td>`;

    this.el("gp-body-rows").innerHTML = groups.map((g) => `<tr data-group="${this.esc(g.name)}" class="${this.state.openGroup === g.name ? "is-open" : ""}" tabindex="0">`
      + `<td>${this.esc(g.name)}</td>${cells(g)}${bar(g)}${tail(g)}</tr>`).join("");
    this.el("gp-foot").innerHTML = `<tr><td>${this.esc(this.t("production.fitup.total"))}</td>${cells(total)}<td class="num">${this.pctText(total.onTimePct)}</td>${tail(total)}</tr>`;
  },

  renderOutputTable(groups) {
    this.el("gp-empty").hidden = groups.length > 0;
    this.el("gp-table").hidden = groups.length === 0;
    if (!groups.length) return;
    const weeks = this.weeks().filter((w) => this.inRange(w) && w <= this.data.current_week);
    const h = (key, label) => this.head(key, `production.gp.${label}`);
    const weekHead = weeks.map((w) => `<th class="num fitup-wk">${this.t("production.fitup.weekShort")}${w}</th>`).join("");
    this.el("gp-head").innerHTML = "<tr>" + this.head("name", "production.fitup.group", "")
      + h("range", "inRange") + h("last", "lastWeek") + h("avg4", "avg4") + h("prev4", "prev4") + h("trend", "trend")
      + h("balance", "balance") + h("clearWeeks", "clearWeeks") + weekHead + "</tr>";

    const maxCell = Math.max(1, ...groups.flatMap((g) => weeks.map((w) => g.weeks[w] || 0)));
    const heat = (v) => (v > 0 ? ` style="background: rgba(67,51,165,${(0.06 + 0.45 * v / maxCell).toFixed(2)})"` : "");
    const trend = (g) => (g.trend == null ? "–" : `<span class="${g.trend >= 0 ? "gp-good" : "gp-bad"}">${g.trend > 0 ? "+" : ""}${g.trend}%</span>`);
    const clear = (g) => (g.clearWeeks == null ? "–" : g.clearWeeks.toFixed(1));
    const row = (g, wk) => `<td class="num"><strong>${this.num(g.range)}</strong></td><td class="num">${this.dash(g.last, this.num(g.last))}</td>`
      + `<td class="num">${this.dash(g.avg4, this.num(g.avg4))}</td><td class="num">${this.dash(g.prev4, this.num(g.prev4))}</td><td class="num">${trend(g)}</td>`
      + `<td class="num">${this.dash(g.balance > 0, this.num(g.balance))}</td><td class="num">${clear(g)}</td>${wk}`;

    this.el("gp-body-rows").innerHTML = groups.map((g) => `<tr data-group="${this.esc(g.name)}"${g.name ? "" : " class=\"is-nogroup\""}>`
      + `<td>${this.esc(this.groupLabel(g.name))}</td>`
      + row(g, weeks.map((w) => `<td class="num"${heat(g.weeks[w] || 0)}>${g.weeks[w] ? this.num(g.weeks[w]) : "–"}</td>`).join("")) + "</tr>").join("");

    const sum = (fn) => groups.reduce((t, g) => t + fn(g), 0);
    const totals = { range: sum((g) => g.range), last: sum((g) => g.last), avg4: sum((g) => g.avg4), prev4: sum((g) => g.prev4), balance: sum((g) => g.balance) };
    totals.trend = totals.prev4 > 0 ? Math.round((100 * (totals.avg4 - totals.prev4)) / totals.prev4) : null;
    totals.clearWeeks = totals.balance > 0 && totals.avg4 > 0 ? totals.balance / totals.avg4 : null;
    this.el("gp-foot").innerHTML = `<tr><td>${this.esc(this.t("production.fitup.total"))}</td>${row(totals, weeks.map((w) => `<td class="num">${this.num(sum((g) => g.weeks[w] || 0))}</td>`).join(""))}</tr>`;
  },

  drillRows(rows) {
    const order = { overdue: 0, late: 1, notdue: 2, ontime: 3 };
    return rows.filter((r) => r.g === this.state.openGroup)
      .map((r) => ({ r, res: this.result(r) }))
      .filter((x) => this.state.drillFilter === "all" || x.res.key === this.state.drillFilter)
      .sort((a, b) => order[a.res.key] - order[b.res.key] || b.res.n - a.res.n);
  },

  resultText(res) {
    const t = (k) => this.t(`production.gp.${k}`);
    if (res.key === "overdue") return `${t("resOverdue")} ${res.n} ${t("wksShort")}`;
    if (res.key === "late") return `${t("resLate")} ${res.n} ${t("wksShort")}`;
    return t(res.key === "ontime" ? "resOnTime" : "resNotDue");
  },

  statusText(st) { return this.t(`production.gp.status${st}`); },

  renderDrill(rows) {
    const s = this.state;
    const panel = this.el("gp-drill");
    panel.hidden = s.view !== "plan" || s.openGroup === null;
    if (panel.hidden) return;
    const list = this.drillRows(rows);
    this.el("gp-drill-title").textContent = `${this.t("production.fitup.spoolsIn")} ${s.openGroup} (${list.length})`;
    document.querySelectorAll("[data-gp-drill-filter]").forEach((b) => b.classList.toggle("is-active", b.dataset.gpDrillFilter === s.drillFilter));
    this.el("gp-drill-body").innerHTML = list.map(({ r, res }) => `<tr class="gp-res-${res.key}">`
      + `<td>${this.esc(r.pn || r.pc)}</td><td>${this.esc(r.dr)}</td><td>${this.esc(r.sp)}</td>`
      + `<td class="num">${r.iw}</td><td class="num">${r.w == null ? "–" : r.w}</td>`
      + `<td class="num">${this.num(r.db)}</td><td class="num">${this.num(r.fu)}</td><td class="num">${this.num(r.wd)}</td>`
      + `<td>${this.esc(this.statusText(r.st))}${r.hold ? ` · ${this.esc(this.t("production.fitup.onHold"))}` : ""}</td>`
      + `<td class="num">${r.st === 2 ? (r.fw === 0 ? this.t("production.gp.beforeFy") : r.fw) : "–"}</td><td>${this.esc(this.resultText(res))}</td></tr>`).join("");
  },

  // ---- Excel ----------------------------------------------------------------------------------------------------------------------

  exportExcel() {
    if (typeof XLSX === "undefined") return;
    const s = this.state;
    const rows = this.planRows();
    const r1 = (v) => Math.round(v * 10) / 10;
    const plan = this.sorted(this.aggregatePlan(rows)).map((g) => ({
      Group: g.name, Spools: g.spools, "Total DB": r1(g.db), "Fit-Up DB %": g.fuPct, "Welding DB %": g.wdPct, "Spools finished": g.finished,
      "Due spools": g.due, "On time": g.ontime, Late: g.late, Overdue: g.overdue, "On-time %": g.onTimePct,
      "Avg weeks late": g.avgLate == null ? "" : r1(g.avgLate), "Spools slipped": g.slipped, "Avg weeks slipped": g.avgSlip == null ? "" : r1(g.avgSlip),
      "Not started": g.notStarted, "On hold": g.hold,
    }));

    // Weekly output for both Fit-Up and Welding, week by week.
    const weeks = this.weeks().filter((w) => this.inRange(w) && w <= this.data.current_week);
    const byGroup = new Map();
    this.data.output.forEach((o) => {
      if ((s.project && o.pc !== s.project) || !this.inRange(o.wk)) return;
      const key = o.g;
      if (!byGroup.has(key)) byGroup.set(key, {});
      const rec = byGroup.get(key);
      rec[`Fit-Up Wk ${o.wk}`] = (rec[`Fit-Up Wk ${o.wk}`] || 0) + o.fu;
      rec[`Welding Wk ${o.wk}`] = (rec[`Welding Wk ${o.wk}`] || 0) + o.wd;
    });
    const output = Array.from(byGroup, ([name, rec]) => {
      const out = { Group: this.groupLabel(name) };
      weeks.forEach((w) => { out[`Fit-Up Wk ${w}`] = r1(rec[`Fit-Up Wk ${w}`] || 0); });
      weeks.forEach((w) => { out[`Welding Wk ${w}`] = r1(rec[`Welding Wk ${w}`] || 0); });
      return out;
    }).sort((a, b) => String(a.Group).localeCompare(String(b.Group)));

    // Project, Drawing No and Spool No always travel together (the person's rule for any spool list).
    const spools = rows.map((r) => ({ r, res: this.result(r) })).sort((a, b) => a.r.g.localeCompare(b.r.g) || a.res.key.localeCompare(b.res.key) || b.res.n - a.res.n).map(({ r, res }) => ({
      Group: r.g, Project: r.pn || r.pc, "Drawing No": r.dr, "Spool No": r.sp, "Initial Week Planned": r.iw, "Current Week": r.w == null ? "" : r.w,
      "Total DB": r1(r.db), "Fit-Up DB done": r1(r.fu), "Welding DB done": r1(r.wd), Status: this.statusText(r.st),
      "Welding finished week": r.st === 2 ? r.fw : "", Result: this.resultText(res), "On hold": r.hold ? "Yes" : "",
    }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(plan), "Group performance");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(output), "Weekly output");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(spools), "Spools");
    const dateStamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `Group Performance - Week ${s.from}-${s.to} - ${dateStamp}.xlsx`);
  },
};
