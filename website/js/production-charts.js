/**
 * production-charts.js
 * ---------------------------------------------------------
 * Every chart on the Production dashboard. Aggregation itself
 * (sums, weighted averages) lives in ProductionAggregate
 * (production-filters.js) so the same logic drives every chart and
 * reacts to the metric + Project filters above them; this file only
 * shapes the aggregated numbers into Chart.js datasets. Every
 * per-spool number (category, Welding Finish, days per stage,
 * delayed flag) is still 100% computed in Python - see
 * src/production/.
 *
 * Target-vs-actual charts are grouped, never stacked (stacking would
 * hide the comparison). Stacked only where the parts make a whole:
 * Delayed vs. In Time by Project and Backlog by Operation.
 *
 * Charts:
 *   chart-category-pie        Spool count/metric by category (bar)
 *   chart-ideal-vs-actual     Target vs. actual total days, per category
 *   chart-delayed-by-project  Delayed vs. In Time spools per project
 *   chart-backlog             Spools at each operation, by days late
 *   chart-stage-ageing        Target vs. actual days per stage, for the
 *                             category picked above the chart
 *
 *   Material Handover (own source workbook, not affected by the metric
 *   and Project filters - see src/production/material_handover.py):
 *   chart-mh-weekly-inch-dia, chart-mh-timeliness,
 *   chart-mh-weekly-first-time, chart-mh-material
 */

const ProductionCharts = {

  instances: {},

  // Category shown in the Stage-wise Ageing chart.
  stageCategory: "le8_cs_ss",

  // Matches website/js/charts.js -> SpoolCharts.chartFont exactly, so
  // every bar chart's axis ticks/legend/tooltip text look identical
  // to the Projects dashboard's own charts.
  chartFont: {
    family: "Inter, sans-serif",
    size: 11,
  },

  render(store) {
    this.destroyAll();

    const metric = ProductionFilters.getMetric(store);
    const chartSpools = ProductionFilters.spoolsForCharts(store);

    const distribution = ProductionAggregate.categoryDistribution(chartSpools, store.categories, metric);
    const stageAgeing = ProductionAggregate.stageAgeing(
      chartSpools, store.categories, store.categoryStages, store.targetDays, metric
    );
    const idealVsActual = ProductionAggregate.idealVsActual(
      chartSpools, store.categories, store.categoryStages, store.targetDays, metric
    );
    const delayedByProject = ProductionAggregate.delayedByProject(chartSpools);

    this.renderCategoryPie(distribution, metric);
    this.renderDelayedByProject(delayedByProject);
    this.renderStageChart(stageAgeing, metric);
    this.renderIdealVsActual(idealVsActual, metric);
    this.renderBacklogCharts(store.backlog, metric);
    this.renderMaterialHandover(store.materialHandover);

    document.getElementById("chart-spool-count-note").textContent =
      `${chartSpools.length.toLocaleString()} spool(s) in this view`;
  },

  destroyAll() {
    Object.values(this.instances).forEach((chart) => chart && chart.destroy());
    this.instances = {};
  },

  _ctx(id) {
    const canvas = document.getElementById(id);
    return canvas ? canvas.getContext("2d") : null;
  },

  renderCategoryPie(distribution, metric) {
    const ctx = this._ctx("chart-category-pie");
    if (!ctx || !distribution) return;

    // Bar, not pie (changed 2026-09-20): 6 wedges is past where angle
    // comparison stays reliable, and two of the six category colours
    // measured Delta E just under the normal-vision floor - a length
    // comparison (bar) degrades far more gracefully than an angle
    // comparison (pie) when colours are this close.
    const sorted = [...distribution].sort((a, b) => b.value - a.value);
    const labels = sorted.map((c) => c.short_label);
    const data = sorted.map((c) => c.value);
    const colors = sorted.map((c) => PRODUCTION_CONFIG.categoryColor[c.key] || "#7b88d8");

    this.instances.pie = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderColor: "#FFFFFF",
          borderWidth: 2,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        // Bars are sorted largest-first and self-labelled on the axis,
        // so the legend's job is now just to spell out each %, still
        // useful since the same categoryColor mapping recurs in the
        // "target"/"actual" bars and table elsewhere on this page.
        plugins: {
          legend: {
            position: window.innerWidth < 640 ? "bottom" : "right",
            align: "center",
            labels: {
              boxWidth: 13,
              boxHeight: 13,
              padding: 14,
              font: { size: 12.5, weight: "600" },
              generateLabels(chart) {
                const data = chart.data;
                if (!data.labels.length || !data.datasets.length) return [];
                const dataset = data.datasets[0];
                const total = dataset.data.reduce((a, b) => a + b, 0);
                return data.labels.map((label, i) => {
                  const value = dataset.data[i];
                  const pct = total ? ((value / total) * 100).toFixed(1) : "0.0";
                  return {
                    text: `${label} \u2013 ${pct}%`,
                    fillStyle: dataset.backgroundColor[i],
                    strokeStyle: dataset.borderColor,
                    lineWidth: dataset.borderWidth,
                    // Chart.js's own default generateLabels sets this from
                    // the same option (see its doughnut/pie overrides) -
                    // a custom generateLabels has to set it itself, or the
                    // legend text silently falls back to canvas-default
                    // black regardless of the dark/light theme.
                    fontColor: chart.legend.options.labels.color,
                    hidden: false,
                    index: i,
                  };
                });
              },
            },
          },
          tooltip: {
            callbacks: {
              label(item) {
                const total = item.dataset.data.reduce((a, b) => a + b, 0);
                const pct = total ? ((item.raw / total) * 100).toFixed(1) : "0.0";
                return ` ${item.label}: ${item.raw.toLocaleString()} ${metric.unit} (${pct}%)`;
              },
            },
          },
        },
        scales: {
          x: { beginAtZero: true, grid: { display: false }, ticks: { font: this.chartFont } },
          y: { grid: { display: false }, ticks: { font: this.chartFont } },
        },
      },
    });
  },

  renderDelayedByProject(rows) {
    const ctx = this._ctx("chart-delayed-by-project");
    if (!ctx || !rows || !rows.length) return;

    const labels = rows.map((r) => r.project);
    const delayedData = rows.map((r) => r.delayed);
    const onTimeData = rows.map((r) => r.onTime);

    this.instances.delayedByProject = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Delayed",
            data: delayedData,
            backgroundColor: PRODUCTION_CONFIG.delayedColor,
            borderRadius: 2,
          },
          {
            label: "In Time",
            data: onTimeData,
            backgroundColor: PRODUCTION_CONFIG.onTimeColor,
            borderRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          datalabels: { display: false },
        },
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
            ticks: {
              // Project Name leads, Code in brackets on its own
              // line (2026-08-08 site-wide convention - see
              // docs/ageing-and-project-naming-conventions.md).
              // Chart.js renders every line of a multi-line tick in
              // the SAME font/size (no true two-size text without a
              // custom-drawn axis, which isn't worth it for an X-
              // axis with autoSkip/rotation already doing real work
              // here - see that doc for why this one chart is the
              // documented exception to the smaller-code rule).
              callback(value, index) {
                const row = rows[index];
                if (!row) return "";
                return row.projectName ? [row.projectName, `(${row.project})`] : [row.project];
              },
              font: { family: "IBM Plex Mono, monospace", size: 10 },
              maxRotation: 0,
              autoSkip: true,
            },
          },
          y: {
            stacked: true,
            beginAtZero: true,
            grid: { display: false },
            ticks: { font: this.chartFont },
            title: { display: true, text: "Spool count", font: this.chartFont },
          },
        },
        plugins: {
          legend: { position: "top", align: "end", labels: { font: this.chartFont, boxWidth: 10, usePointStyle: true, pointStyle: "circle" } },
          tooltip: {
            titleFont: this.chartFont,
            bodyFont: this.chartFont,
            callbacks: {
              title(items) {
                const row = rows[items[0].dataIndex];
                return row.projectName ? `${row.projectName} (${row.project})` : row.project;
              },
              afterBody(items) {
                const row = rows[items[0].dataIndex];
                const total = row.delayed + row.onTime;
                const pct = total ? Math.round((row.delayed / total) * 100) : 0;
                return [`${pct}% of this project's tracked spools are delayed`];
              },
            },
          },
        },
      },
    });
  },

  // One chart; the buttons above it pick the category (2026-12-22; was
  // one chart per category).
  renderStageChart(stageAgeing, metric) {
    const filter = document.getElementById("stage-category-filter");
    const ctx = this._ctx("chart-stage-ageing");
    if (!filter || !ctx) return;

    filter.querySelectorAll("[data-category]").forEach((button) => {
      const active = button.dataset.category === this.stageCategory;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
      if (active) document.getElementById("stage-category-title").textContent = button.textContent;
      button.onclick = () => {
        this.stageCategory = button.dataset.category;
        this.renderStageChart(stageAgeing, metric);
      };
    });

    if (this.instances.stageAgeing) this.instances.stageAgeing.destroy();
    delete this.instances.stageAgeing;

    const key = this.stageCategory;
    const catData = stageAgeing ? stageAgeing[key] : null;
    if (!catData) return;

    const stages = catData.stages || [];
    const labels = stages.map((s) => s.label);
    const targetData = stages.map((s) => s.target_days);
    const actualData = stages.map((s) => s.avg_actual_days);
    const color = PRODUCTION_CONFIG.categoryColor[key] || PRODUCTION_CONFIG.actualColor;

    const actualLabel = metric.key === "spool_count"
      ? "Actual avg. (spools that reached this stage)"
      : `Actual avg., weighted by ${metric.label}`;

    this.instances.stageAgeing = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Target (days from Planned Start)",
            data: targetData,
            backgroundColor: PRODUCTION_CONFIG.targetColor,
            borderRadius: 3,
          },
          {
            label: actualLabel,
            data: actualData,
            backgroundColor: color,
            borderRadius: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: "IBM Plex Mono, monospace", size: 10 }, maxRotation: 0, autoSkip: true },
          },
          y: {
            beginAtZero: true,
            grace: "12%",
            grid: { display: false },
            ticks: { font: this.chartFont },
            title: { display: true, text: "Days from Planned Start", font: this.chartFont },
          },
        },
        plugins: {
          legend: { position: "top", align: "end", labels: { font: this.chartFont, boxWidth: 10, usePointStyle: true, pointStyle: "circle" } },
          tooltip: {
            titleFont: this.chartFont,
            bodyFont: this.chartFont,
            callbacks: {
              afterBody(items) {
                const stage = stages[items[0].dataIndex];
                const lines = [`Reached so far: ${stage.reached_count} spool(s)`];
                if (stage.pending_count) {
                  lines.push(
                    `Still short of this stage: ${stage.pending_count} spool(s)` +
                    (stage.avg_pending_age_days != null
                      ? `, avg. age ${stage.avg_pending_age_days}d`
                      : "")
                  );
                }
                return lines;
              },
            },
          },
        },
      },
    });
  },

  renderIdealVsActual(idealVsActual, metric) {
    const ctx = this._ctx("chart-ideal-vs-actual");
    if (!ctx || !idealVsActual) return;

    const labels = idealVsActual.map((c) => c.short_label);
    const targetData = idealVsActual.map((c) => c.target_total_days);
    const actualData = idealVsActual.map((c) => c.avg_actual_total_days);

    const actualLabel = metric.key === "spool_count"
      ? "Actual avg. total (completed spools only)"
      : `Actual avg. total, weighted by ${metric.label}`;

    this.instances.idealVsActual = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Target total (Planned Start \u2192 final stage)",
            data: targetData,
            backgroundColor: PRODUCTION_CONFIG.targetColor,
            borderRadius: 3,
          },
          {
            label: actualLabel,
            data: actualData,
            backgroundColor: PRODUCTION_CONFIG.actualColor,
            borderRadius: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: "IBM Plex Mono, monospace", size: 10 }, maxRotation: 0, autoSkip: true },
          },
          y: {
            beginAtZero: true,
            grid: { display: false },
            ticks: { font: this.chartFont },
            title: { display: true, text: "Days from Planned Start", font: this.chartFont },
          },
        },
        plugins: {
          legend: { position: "top", align: "end", labels: { font: this.chartFont, boxWidth: 10, usePointStyle: true, pointStyle: "circle" } },
          tooltip: {
            titleFont: this.chartFont,
            bodyFont: this.chartFont,
            callbacks: {
              afterBody(items) {
                const row = idealVsActual[items[0].dataIndex];
                const lines = [`Completed: ${row.completed_count}`];
                if (row.open_count) {
                  lines.push(
                    `Still open: ${row.open_count}` +
                    (row.avg_open_age_days != null ? `, avg. age ${row.avg_open_age_days}d` : "")
                  );
                }
                return lines;
              },
            },
          },
        },
      },
    });
  },

  // -----------------------------------------------------------
  // Material Handover section - independent of the metric/Project
  // filters above (different source workbook, always shows every
  // spool in the Material Handover file). See
  // src/production/material_handover.py for how each field below
  // is computed.
  // -----------------------------------------------------------

  // -----------------------------------------------------
  // Backlog by Operation section (src/production/backlog.py).
  // Reacts to the metric selector above (same METRICS list as
  // every other chart on this page), but NOT the Project filter -
  // each bucket is pre-aggregated across ALL five metrics in
  // Python already, so re-slicing it by Project client-side isn't
  // possible without shipping per-spool rows down to the browser,
  // which nothing here currently does.
  // -----------------------------------------------------

  renderBacklogCharts(backlog, metric) {
    if (!backlog) return;

    const metricField = metric.field || "spool_count";

    // One bar per operation, split by days late (2026-12-22; was one
    // chart per operation).
    const ctx = this._ctx("chart-backlog");
    const stages = Object.values(backlog).filter((stage) => stage && stage.buckets);
    if (ctx && stages.length) {
      const operationLabel = (stage) => (stage.label === "Packed" ? "Packing" : stage.label);
      this.instances.backlog = new Chart(ctx, {
        type: "bar",
        data: {
          labels: stages.map(operationLabel),
          datasets: stages[0].buckets.map(({ bucket }) => ({
            label: bucket,
            data: stages.map((stage) => stage.buckets.find((b) => b.bucket === bucket)?.[metricField] ?? 0),
            backgroundColor: PRODUCTION_CONFIG.backlogBucketColor[bucket] || PRODUCTION_CONFIG.mhNeutralColor,
            maxBarThickness: 90,
          })),
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            datalabels: { anchor: "center", align: "center", offset: 0, color: "#FFFFFF" },
            legend: { position: "top", align: "end", labels: { font: this.chartFont, boxWidth: 10, usePointStyle: true, pointStyle: "circle" } },
            tooltip: {
              titleFont: this.chartFont,
              bodyFont: this.chartFont,
              callbacks: { label: (item) => ` ${item.dataset.label}: ${Number(item.raw).toLocaleString()}` },
            },
          },
          scales: {
            x: { stacked: true, grid: { display: false }, ticks: { font: this.chartFont } },
            y: {
              stacked: true,
              beginAtZero: true,
              grid: { display: false },
              ticks: { font: this.chartFont, precision: 0 },
              title: { display: true, text: metric.label, font: this.chartFont },
            },
          },
        },
      });
    }

    this.wireBacklogExportButtons(backlog);
  },

  // "Export to Excel" buttons (2026-08-13) - client-side only, no
  // second Python pass: each button reads the SAME per-spool `rows`
  // list already sitting in the bundle behind that chart's buckets
  // (src/production/backlog.py -> build_backlog_chart()), so the
  // export always matches exactly what the chart is showing. Uses
  // the vendored SheetJS build (website/vendor/xlsx.core.min.js) -
  // Production dashboard has no jQuery/DataTables dependency
  // elsewhere, so this is lighter than pulling in the DataTables
  // Buttons stack the Projects dashboard's tables use for the same
  // purpose (website/js/tables.js -> exportButtons()).
  //
  // Buttons use .onclick (assignment, not addEventListener) so that
  // repeated render() calls (e.g. on metric-switcher change) simply
  // REPLACE the handler rather than stacking up duplicate listeners
  // that would each fire on a single click.
  wireBacklogExportButtons(backlog) {
    const buttons = document.querySelectorAll("[data-backlog-export]");

    buttons.forEach((button) => {
      const stageKey = button.dataset.backlogExport;
      const stageLabel = button.dataset.backlogLabel || stageKey;
      const stageBacklog = backlog[stageKey];

      const hasRows = stageBacklog && stageBacklog.rows && stageBacklog.rows.length;
      button.disabled = !hasRows;

      button.onclick = () => {
        if (!hasRows || typeof XLSX === "undefined") return;
        this.exportBacklogRows(stageBacklog.rows, stageLabel);
      };
    });
  },

  exportBacklogRows(rows, stageLabel) {
    const sheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Backlog");

    const dateStamp = new Date().toISOString().slice(0, 10);
    const safeLabel = stageLabel.replace(/[&/\\?%*:|"<>]/g, "-");
    XLSX.writeFile(workbook, `${safeLabel} - ${dateStamp}.xlsx`);
  },

  renderMaterialHandover(materialHandover) {
    const section = document.getElementById("material-handover-section");
    if (!section) return;

    if (!materialHandover || !materialHandover.available) {
      section.hidden = true;
      return;
    }
    section.hidden = false;

    // Only the current fiscal year is charted (pipeline filters, see
    // production/material_handover.py -> restrict_to_current_fiscal_year()).
    const fyStart = materialHandover.fiscal_year_start;
    this._setText("mh-fy-note", fyStart
      ? `Current fiscal year only: handovers from FY Week 1 (${new Date(fyStart + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}), plus items still open.`
      : "");

    const kpis = materialHandover.kpis || {};
    this._setText("mh-kpi-total", (kpis.total_items ?? 0).toLocaleString());
    this._setText("mh-kpi-resolved", `${kpis.resolved_pct ?? 0}%`);
    this._setText("mh-kpi-pending", (kpis.pending_count ?? 0).toLocaleString());
    this._setText("mh-kpi-hold-reasons", (kpis.distinct_pending_reasons ?? 0).toLocaleString());
    this._setText("mh-kpi-hold-reason-names",
      (materialHandover.pending_breakdown || []).slice(0, 3).map((r) => `${r.label}: ${r.value.toLocaleString()}`).join(", "));

    this.renderMHBar("chart-mh-material", materialHandover.material_breakdown, {
      color: PRODUCTION_CONFIG.actualColor,
      axisTitle: "Items",
    });
    this.renderMHTimeSeriesBar(
      "chart-mh-weekly-inch-dia",
      materialHandover.weekly_inch_dia,
      {
        label: "Inch dia handed over",
        color: PRODUCTION_CONFIG.actualColor,
        axisTitle: "Inch Dia",
      }
    );
    this.renderMHTimeliness(
      materialHandover.timeliness_split,
      materialHandover.timeliness_unmatched_count
    );
    this.renderMHWeeklyFirstTimeSplit(materialHandover.weekly_first_time_split);
  },

  _setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  },

  renderMHTimeliness(split, unmatchedCount) {
    const ctx = this._ctx("chart-mh-timeliness");
    if (!ctx || !split || !split.length) return;

    const colorByKey = {
      timely: PRODUCTION_CONFIG.onTimeColor,
      delayed_issue: PRODUCTION_CONFIG.mhIssueColor,
      delayed_no_issue: PRODUCTION_CONFIG.mhPendingColor,
    };

    const labels = split.map((s) => s.label);
    const data = split.map((s) => s.value);
    const colors = split.map((s) => colorByKey[s.key] || PRODUCTION_CONFIG.mhNeutralColor);

    this.instances.mhTimeliness = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels,
        datasets: [{ data, backgroundColor: colors, borderColor: "#FFFFFF", borderWidth: 2 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%",
        plugins: {
          legend: {
            position: window.innerWidth < 640 ? "bottom" : "right",
            align: "center",
            labels: {
              boxWidth: 13,
              boxHeight: 13,
              padding: 14,
              font: { size: 12.5, weight: "600" },
              generateLabels(chart) {
                const data = chart.data;
                if (!data.labels.length || !data.datasets.length) return [];
                const dataset = data.datasets[0];
                const total = dataset.data.reduce((a, b) => a + b, 0);
                return data.labels.map((label, i) => {
                  const value = dataset.data[i];
                  const pct = total ? ((value / total) * 100).toFixed(1) : "0.0";
                  return {
                    text: `${label} \u2013 ${pct}%`,
                    fillStyle: dataset.backgroundColor[i],
                    strokeStyle: dataset.borderColor,
                    lineWidth: dataset.borderWidth,
                    // Chart.js's own default generateLabels sets this from
                    // the same option (see its doughnut/pie overrides) -
                    // a custom generateLabels has to set it itself, or the
                    // legend text silently falls back to canvas-default
                    // black regardless of the dark/light theme.
                    fontColor: chart.legend.options.labels.color,
                    hidden: false,
                    index: i,
                  };
                });
              },
            },
          },
          tooltip: {
            callbacks: {
              label(item) {
                const total = item.dataset.data.reduce((a, b) => a + b, 0);
                const pct = total ? ((item.raw / total) * 100).toFixed(1) : "0.0";
                return ` ${item.label}: ${item.raw.toLocaleString()} (${pct}%)`;
              },
            },
          },
        },
      },
    });

    // Transparency note: items handed over but with no Planned
    // Start match (Weekly workbook nor SIOP fallback) are excluded
    // from this chart entirely, not silently folded into one of the
    // three buckets - surfaced here so the count is visible, not
    // hidden. See build_timeliness_split() in material_handover.py.
    const hint = document.querySelector(
      '[aria-label="Material Handover weekly throughput and timeliness"] .chart-card:last-child .chart-card__hint'
    );
    if (hint && unmatchedCount) {
      hint.textContent =
        `vs. Planned Start (Weekly Production Planning, SIOP fallback) \u2013 ` +
        `${unmatchedCount.toLocaleString()} handed-over item(s) excluded, no Planned Start found`;
    }
  },

  // Shared renderer for the three simple single-series MH bar
  // charts (pending reasons, department, material) - only the
  // canvas id, orientation, and colour differ between them.
  renderMHBar(canvasId, rows, { indexAxis = "x", color, axisTitle }) {
    const ctx = this._ctx(canvasId);
    if (!ctx || !rows || !rows.length) return;

    const labels = rows.map((r) => r.label);
    const data = rows.map((r) => r.value);
    const valueAxis = indexAxis === "y" ? "x" : "y";

    this.instances[canvasId] = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [{ data, backgroundColor: color, borderRadius: 4 }],
      },
      options: {
        indexAxis,
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          [indexAxis]: {
            grid: { display: false },
            ticks: { font: this.chartFont, autoSkip: true, maxRotation: indexAxis === "x" ? 0 : undefined },
          },
          [valueAxis]: {
            beginAtZero: true,
            grid: { display: false },
            ticks: { font: this.chartFont, precision: 0 },
            title: { display: true, text: axisTitle, font: this.chartFont },
          },
        },
      },
    });
  },

  renderMHTimeSeriesBar(canvasId, rows, { label, color, axisTitle }) {
    const ctx = this._ctx(canvasId);
    if (!ctx || !rows || !rows.length) return;

    const labels = rows.map((r) => r.label);
    const data = rows.map((r) => r.value);

    this.instances[canvasId] = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [{
          label,
          data,
          backgroundColor: color,
          borderRadius: 4,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: "IBM Plex Mono, monospace", size: 10 }, maxRotation: 0, autoSkip: true },
          },
          y: {
            beginAtZero: true,
            grid: { display: false },
            ticks: { font: this.chartFont, precision: 0 },
            title: { display: true, text: axisTitle, font: this.chartFont },
          },
        },
      },
    });
  },

  renderMHWeeklyFirstTimeSplit(rows) {
    const ctx = this._ctx("chart-mh-weekly-first-time");
    if (!ctx || !rows || !rows.length) return;

    const labels = rows.map((r) => r.label);

    this.instances.mhWeeklyFirstTime = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Clean on first check",
            data: rows.map((r) => r.clean_first_time),
            backgroundColor: PRODUCTION_CONFIG.mhCleanColor,
            borderRadius: 3,
            stack: "handover",
          },
          {
            label: "Issue found first time",
            data: rows.map((r) => r.issue_first_time),
            backgroundColor: PRODUCTION_CONFIG.mhIssueColor,
            borderRadius: 3,
            stack: "handover",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom", labels: { font: { size: 12 }, boxWidth: 12, boxHeight: 12 } },
          datalabels: { display: false },
        },
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
            ticks: { font: { family: "IBM Plex Mono, monospace", size: 10 }, maxRotation: 0, autoSkip: true },
          },
          y: {
            stacked: true,
            beginAtZero: true,
            grid: { display: false },
            ticks: { font: this.chartFont, precision: 0 },
            title: { display: true, text: "Items handed over", font: this.chartFont },
          },
        },
      },
    });
  },
};
