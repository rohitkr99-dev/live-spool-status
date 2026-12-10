/*
 * Work queues are a read-only view of the published dashboard bundle.
 * Shared assignments, handoffs and remarks live in Firestore and never write
 * back to fabrication source data or alter business-rule calculations.
 */
const WorkQueues = {
  rows: [],
  generatedAt: null,
  assignments: new Map(),
  remarks: new Map(),
  drafts: new Map(),
  remarksReady: false,
  remarksError: false,
  handoffs: [],
  user: null,
  firestoreReady: false,
  assignmentsReady: false,
  handoffsReady: false,
  storeErrors: false,
  activeView: "team",
  activeDepartments: new Set(),
  selectedHandoffFile: null,
  timer: null,

  init() {
    document.getElementById("footer-year").textContent = new Date().getFullYear();
    document.querySelectorAll(".wq-views button").forEach(button => button.addEventListener("click", () => {
      this.activeView = button.dataset.view;
      document.querySelectorAll(".wq-views button").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
      this.render();
    }));
    document.getElementById("search").addEventListener("input", () => this.render());
    document.querySelectorAll(".wq-dept-tab").forEach(button => button.addEventListener("click", event => this.toggleDepartment(button.dataset.dept, event)));
    document.getElementById("age-filter").addEventListener("change", () => this.render());
    document.getElementById("export-excel").addEventListener("click", () => this.exportExcel());
    const queueBody = document.getElementById("queue-body");
    queueBody.addEventListener("input", event => { if (event.target.matches("[data-remark]")) this.editRemark(event.target); });
    queueBody.addEventListener("click", event => { const button = event.target.closest("[data-save]"); if (button) this.saveRemark(button); });
    document.getElementById("handoff-form").addEventListener("submit", event => this.submitHandoff(event));
    document.getElementById("choose-handoff-file").addEventListener("click", () => document.getElementById("handoff-file").click());
    document.getElementById("handoff-file").addEventListener("change", event => this.selectHandoffFile(event.target.files?.[0] || null));
    document.getElementById("remove-handoff-file").addEventListener("click", () => this.resetHandoffFile());

    firebase.auth().onAuthStateChanged(user => {
      if (!user || this.user) return;
      this.user = user;
      this.connectSharedStore();
    });
    this.loadSpoolData();
  },

  async loadSpoolData() {
    const status = document.getElementById("data-status");
    try {
      const result = await SpoolData.fetchPublished();
      const store = result.store;
      this.generatedAt = result.generatedAt;
      this.rows = store.masterSpools.filter(row => row.Completed !== true && String(row["Current Stage"] || "") !== "Completed");
      document.getElementById("data-updated").textContent = `Published ${this.formatDate(result.generatedAt)} · ${this.rows.length.toLocaleString()} active spools`;
      status.dataset.state = "ok";
      status.textContent = `Live published spool data loaded · ${store.masterSpools.length.toLocaleString()} records · Generated ${this.formatDate(result.generatedAt)}`;
      this.render();
    } catch (error) {
      console.error("Could not load published spool data", error);
      status.dataset.state = "error";
      status.textContent = `The published spool data could not be loaded. ${error.message}`;
      document.getElementById("queue-empty").hidden = false;
      document.getElementById("queue-empty").textContent = "Live spool data is unavailable; refresh after the published bundle is reachable.";
    }
  },

  connectSharedStore() {
    try {
      const db = firebase.firestore();
      db.collection("work_queue_assignments").onSnapshot(snapshot => {
        this.assignments = new Map(snapshot.docs.map(doc => [doc.id, doc.data()]));
        this.assignmentsReady = true;
        this.updateSharedStatus();
        this.render();
      }, error => this.sharedStoreError(error));
      // Remarks fail on their own (e.g. rules not published yet) without taking claims and handoffs down.
      db.collection("work_queue_remarks").onSnapshot(snapshot => {
        this.remarks = new Map(snapshot.docs.map(doc => [doc.id, doc.data()]));
        this.remarksReady = true;
        this.remarksError = false;
        this.render();
      }, error => {
        console.warn("Remarks unavailable", error);
        this.remarksError = true;
        this.render();
      });
      db.collection("work_handoffs").where("status", "==", "open").onSnapshot(snapshot => {
        this.handoffs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        this.handoffs.sort((a, b) => this.timestampMs(b.createdAt) - this.timestampMs(a.createdAt));
        this.handoffsReady = true;
        this.updateSharedStatus();
        this.render();
      }, error => this.sharedStoreError(error));
    } catch (error) {
      this.sharedStoreError(error);
    }
  },

  sharedStoreError(error) {
    console.error("Shared work queue store unavailable", error);
    this.storeErrors = true;
    this.firestoreReady = false;
    const status = document.getElementById("data-status");
    status.dataset.state = "error";
    status.textContent = "Live spool records are shown, but shared claims and handoffs are unavailable. Check that Cloud Firestore is enabled and its work-queue rules are deployed.";
    this.render();
  },

  updateSharedStatus() {
    this.firestoreReady = this.assignmentsReady && this.handoffsReady && !this.storeErrors;
    if (!this.firestoreReady) return;
    const status = document.getElementById("data-status");
    status.dataset.state = "ok";
    if (this.rows.length) status.textContent = `Live published spool data and shared team actions are connected · ${this.rows.length.toLocaleString()} active spools`;
  },

  departmentForStage(stage) {
    if (["Production Order Not Released", "Spools Planned in Next Week"].includes(stage)) return "Projects";
    if (["Fit-Up", "Partial Fit-Up/Welding", "Welding", "PDQC"].includes(stage)) return "Production";
    if (stage === "Ready for Painting") return "Quality";
    if (stage === "Under Painting") return "Painting";
    if (["Packing", "Dispatch"].includes(stage)) return "Packing & Dispatch";
    return "Projects";
  },

  toggleDepartment(department, event) {
    const selected = this.activeDepartments.has(department);
    if (event.ctrlKey || event.metaKey) {
      if (selected) this.activeDepartments.delete(department);
      else this.activeDepartments.add(department);
    } else if (selected && this.activeDepartments.size === 1) {
      this.activeDepartments.clear();
    } else {
      this.activeDepartments.clear();
      this.activeDepartments.add(department);
    }
    document.querySelectorAll(".wq-dept-tab").forEach(button => button.setAttribute("aria-pressed", String(this.activeDepartments.has(button.dataset.dept))));
    this.render();
  },

  spoolKey(row) {
    return String(row["Composite Key"] || [row["Project Code"], row["Drawing No"], row["Spool No"]].join(" | "));
  },

  docId(key) {
    return encodeURIComponent(key).replaceAll("%", "_");
  },

  escape(value) {
    return String(value ?? "—").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;" }[char]));
  },

  stageAge(row) {
    if (row["Stage Age"] === null || row["Stage Age"] === undefined || row["Stage Age"] === "") return null;
    const value = Number(row["Stage Age"]);
    return Number.isFinite(value) ? value : null;
  },

  ageClass(age) {
    const thresholds = SPOOL_STATUS_CONFIG.ageThresholds;
    if (age === null) return "";
    if (age >= thresholds.criticalDays) return "wq-age--critical";
    if (age >= thresholds.warnDays) return "wq-age--warn";
    return "";
  },

  matches(row) {
    const stage = String(row["Current Stage"] || "");
    const key = this.spoolKey(row);
    const assignment = this.assignments.get(this.docId(key));
    const age = this.stageAge(row);
    const search = document.getElementById("search").value.trim().toLowerCase();
    const ageFilter = document.getElementById("age-filter").value;
    const dept = this.departmentForStage(stage);
    const haystack = [key, row["Project Code"], row["Project Name"], row["Drawing No"], row["Spool No"], stage, row["Next Stage"], row["Status Message"], row.Material, this.remarks.get(this.docId(key))?.remarks].join(" ").toLowerCase();
    if (this.activeDepartments.size && !this.activeDepartments.has(dept)) return false;
    if (this.activeView === "mine" && (!assignment || assignment.ownerUid !== this.user?.uid)) return false;
    if (this.activeView === "handoffs" && !this.handoffs.some(handoff => handoff.spoolKey === key && handoff.status === "open")) return false;
    if (ageFilter === "warn" && (age === null || age < SPOOL_STATUS_CONFIG.ageThresholds.warnDays)) return false;
    if (ageFilter === "critical" && (age === null || age < SPOOL_STATUS_CONFIG.ageThresholds.criticalDays)) return false;
    return !search || haystack.includes(search);
  },

  filteredRows() {
    return this.rows.filter(row => this.matches(row)).sort((a, b) => (this.stageAge(b) ?? -1) - (this.stageAge(a) ?? -1));
  },

  // The Excel report: a Summary sheet, then one sheet per department - the selected one(s), or with none selected every department
  // except Projects. It lists every spool matching the view, search and age band (not only the 500 the table draws), oldest first.
  // Returns null when nothing matches. The layout is written by mom-xlsx.js.
  reportSheets() {
    const labels = { Quality: "QC / Quality" };
    const order = ["Projects", "Production", "Quality", "Painting", "Packing & Dispatch"];
    const list = this.filteredRows();
    const departments = order.filter(dept => this.activeDepartments.size ? this.activeDepartments.has(dept) : dept !== "Projects")
      .map(dept => ({ name: labels[dept] || dept, rows: list.filter(row => this.departmentForStage(String(row["Current Stage"] || "")) === dept) }));
    const all = departments.flatMap(dept => dept.rows);
    if (!all.length) return null;

    const { warnDays, criticalDays } = SPOOL_STATUS_CONFIG.ageThresholds;
    const band = document.getElementById("age-filter").value;
    const search = document.getElementById("search").value.trim();
    const note = [
      `Spool data published ${this.formatDate(this.generatedAt)}`,
      band === "warn" ? `Stage age ${warnDays} days or more` : band === "critical" ? `Stage age ${criticalDays} days or more` : "All age bands",
      this.activeView === "mine" ? "My claims only" : this.activeView === "handoffs" ? "Open handoffs only" : "",
      search ? `Search: ${search}` : "",
    ].filter(Boolean).join("  |  ");
    const footer = "DEE Piping Systems - Work Queue Report";
    const strip = (text, style, width) => [{ v: text, s: style }, ...Array(width - 1).fill({ v: "", s: style })];
    const heading = titles => titles.map(v => ({ v, s: "head" }));
    const count = (rows, from, to = Infinity) => rows.filter(row => { const age = this.stageAge(row) ?? 0; return age >= from && age < to; }).length;
    // Only the age columns the filter can fill: all three, the last two with 14+, the last one with 30+.
    const ages = [[`Under ${warnDays} days`, 0, warnDays], [`${warnDays} to ${criticalDays - 1} days`, warnDays, criticalDays], [`${criticalDays} days or more`, criticalDays]]
      .slice(band === "critical" ? 2 : band === "warn" ? 1 : 0);
    const width = ages.length + 3;
    const totals = (name, rows, style, numbers = "num") => [{ v: name, s: style },
      ...[rows.length, ...ages.map(([, from, to]) => count(rows, from, to)), Math.max(0, ...rows.map(row => this.stageAge(row) ?? 0))]
        .map(v => ({ v, s: numbers }))];

    const summary = {
      name: "Summary", footer, hideGrid: true, cols: [30, ...Array(width - 1).fill(16)], rowHeights: { 1: 34, 2: 22, 4: 32 },
      rows: [
        strip("DEE Piping Systems - Work Queue Report", "title", width),
        strip(note, "subtitle", width),
        [],
        heading(["Department", "Spools", ...ages.map(([title]) => title), "Oldest (days)"]),
        ...departments.map(dept => totals(dept.name, dept.rows, "bodyBold")),
        totals("Total", all, "head", "head"),
        [],
        [{ v: "Stage age = days the spool has been in its current stage. Each department has its own sheet, oldest spool first.", s: "muted" }],
      ],
    };

    const columns = ["No.", "Project Code", "Project Name", "Drawing No", "Spool No", "Current Stage", "Next Stage", "Planned Week", "Stage Age (days)", "Status", "Remarks", "Remark By", "Remark Date", "Claimed By"];
    const sheets = departments.map(dept => ({
      name: dept.name, footer, cols: [7, 15, 22, 24, 27, 23, 23, 11, 11, 38, 40, 28, 13, 28], rowHeights: { 1: 30, 2: 20, 3: 32 }, freezeRow: 3, filterRow: 3,
      rows: [
        strip(`${dept.name}  -  ${dept.rows.length.toLocaleString("en-US")} spools`, "title", columns.length),
        strip(note, "subtitle", columns.length),
        heading(columns),
        ...(dept.rows.length ? dept.rows.map((row, i) => {
          const id = this.docId(this.spoolKey(row));
          const remark = this.remarks.get(id);
          const savedAt = remark ? this.timestampMs(remark.savedAt) : 0;
          const age = this.stageAge(row);
          const text = v => ({ v: v ?? "", s: "body" });
          return [{ v: i + 1, s: "num" }, text(row["Project Code"]), text(row["Project Name"]), text(row["Drawing No"]), { v: row["Spool No"] ?? "", s: "bodyBold" },
            text(row["Current Stage"]), text(row["Next Stage"]), { v: row.Week || "", s: "num" },
            { v: age ?? "", s: age >= criticalDays ? "ageCritical" : age >= warnDays ? "ageWarn" : "num" },
            text(row["Status Message"]), text(remark?.remarks), text(remark?.savedByEmail),
            // Excel date serial in local time
            { v: savedAt ? Math.floor((savedAt - new Date(savedAt).getTimezoneOffset() * 60000) / 86400000) + 25569 : "", s: "date" },
            text(this.assignments.get(id)?.ownerEmail)];
        }) : [[{ v: "No spools match these filters.", s: "muted" }]]),
      ],
    }));
    return [summary, ...sheets];
  },

  async exportExcel() {
    const sheets = this.reportSheets();
    if (!sheets) { this.toast("No spools match these filters."); return; }
    try {
      const blob = await MomXlsx.build(JSZip, sheets).generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", compression: "DEFLATE" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `work-queue-report-${new Date().toLocaleDateString("en-GB").replaceAll("/", "-")}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    } catch (error) {
      console.error("Excel export failed", error);
      this.toast("The Excel file could not be made. Please try again.");
    }
  },

  render() {
    const thresholds = SPOOL_STATUS_CONFIG.ageThresholds;
    const critical = this.rows.filter(row => (this.stageAge(row) ?? -1) >= thresholds.criticalDays).length;
    const warn = this.rows.filter(row => (this.stageAge(row) ?? -1) >= thresholds.warnDays).length;
    document.getElementById("kpi-open").textContent = this.rows.length.toLocaleString();
    document.getElementById("kpi-warn").textContent = warn.toLocaleString();
    document.getElementById("kpi-critical").textContent = critical.toLocaleString();
    document.getElementById("kpi-handoffs").textContent = this.handoffs.filter(item => item.status === "open").length.toLocaleString();
    document.getElementById("handoff-count").textContent = `${this.handoffs.filter(item => item.status === "open").length} open`;

    const list = this.filteredRows();
    document.getElementById("queue-count").textContent = `${list.length.toLocaleString()} spools`;
    const body = document.getElementById("queue-body");
    // A redraw (new claim, new remark from a teammate) must not drop what someone is typing.
    const typing = document.activeElement?.matches?.("[data-remark]") ? { id: document.activeElement.dataset.remark, start: document.activeElement.selectionStart, end: document.activeElement.selectionEnd } : null;
    body.innerHTML = list.slice(0, 500).map(row => {
      const key = this.spoolKey(row);
      const id = this.docId(key);
      const assignment = this.assignments.get(id);
      const age = this.stageAge(row);
      const isMine = assignment?.ownerUid === this.user?.uid;
      const claimed = Boolean(assignment);
      const claimText = !this.firestoreReady ? "Unavailable" : claimed ? (isMine ? "Release claim" : `Claimed · ${assignment.ownerEmail || "team member"}`) : "Claim";
      const claimAction = isMine ? "release" : "claim";
      return `<tr>
        <td data-label="Spool / drawing" data-col="spool"><div class="wq-spool"><strong>${this.escape(row["Spool No"])}</strong><span>${this.escape(row["Project Code"])} · ${this.escape(row["Drawing No"])}</span></div></td>
        <td data-label="Current stage"><span class="wq-stage">${this.escape(row["Current Stage"])}</span></td>
        <td data-label="Next stage">${this.escape(row["Next Stage"])}</td>
        <td data-label="Planned week" class="wq-week">${row.Week ? this.escape(row.Week) : "—"}</td>
        <td data-label="Stage age" class="wq-age ${this.ageClass(age)}">${age === null ? "—" : `${age} d`}</td>
        <td data-label="Status message" data-col="status" class="wq-status">${this.escape(row["Status Message"])}</td>
        ${this.remarkCell(key, id)}
        <td data-label="Claim" data-col="claim"><button class="wq-button ${!claimed ? "wq-button--primary" : ""}" data-claim="${this.escape(id)}" data-key="${this.escape(key)}" data-action="${claimAction}" ${(!this.firestoreReady || (claimed && !isMine)) ? "disabled" : ""}>${this.escape(claimText)}</button></td>
        <td data-label="Handoff" data-col="handoff"><button class="wq-button" data-handoff="${this.escape(id)}" ${!this.firestoreReady ? "disabled" : ""}>Send</button></td>
      </tr>`;
    }).join("");
    if (typing) {
      const field = body.querySelector(`[data-remark="${CSS.escape(typing.id)}"]`);
      if (field) { field.focus({ preventScroll: true }); field.setSelectionRange(typing.start, typing.end); }
    }
    document.getElementById("queue-empty").hidden = list.length > 0;
    if (list.length > 500) document.getElementById("queue-foot").textContent = `Showing the first 500 matching spools, ordered by existing stage age. ${list.length.toLocaleString()} match; narrow by department, stage age, or search. No queue action changes spool status or fabrication data.`;
    else document.getElementById("queue-foot").textContent = "Values are read from the published dashboard bundle. No queue action changes spool status or fabrication data.";
    body.querySelectorAll("[data-claim]").forEach(button => button.addEventListener("click", () => this.claim(button.dataset.key, button.dataset.action)));
    body.querySelectorAll("[data-handoff]").forEach(button => button.addEventListener("click", () => this.openHandoff(button.dataset.key)));
    this.renderHandoffs();
  },

  remarksUsable() {
    return Boolean(this.user) && this.remarksReady && !this.remarksError;
  },

  remarkCell(key, id) {
    const saved = this.remarks.get(id);
    const savedText = saved?.remarks || "";
    const text = this.drafts.has(id) ? this.drafts.get(id) : savedText;
    const usable = this.remarksUsable();
    const dirty = Boolean(text.trim()) && text.trim() !== savedText.trim();
    const savedAt = saved ? this.timestampMs(saved.savedAt) : 0;
    const note = saved ? `Saved by ${this.escape(saved.savedByEmail || "team member")} · ${savedAt ? this.escape(this.formatDate(savedAt)) : "just now"}`
      : this.remarksError ? "Remarks are unavailable right now" : "Not saved yet";
    return `<td data-label="Remarks" data-col="remarks"><div class="wq-remark">
          <textarea data-remark="${this.escape(id)}" maxlength="500" placeholder="Add a remark…" aria-label="Remark" ${usable ? "" : "disabled"}>\n${this.escape(text === "" ? "" : text)}</textarea>
          <button class="wq-button wq-button--primary" data-save="${this.escape(id)}" data-key="${this.escape(key)}" ${usable && dirty ? "" : "disabled"}>Save</button>
          <small>${note}</small></div></td>`;
  },

  editRemark(field) {
    const id = field.dataset.remark;
    const savedText = this.remarks.get(id)?.remarks || "";
    if (field.value === savedText) this.drafts.delete(id);
    else this.drafts.set(id, field.value);
    // Save needs real characters, and a change from what is already saved.
    field.closest(".wq-remark").querySelector("[data-save]").disabled = !(field.value.trim() && field.value.trim() !== savedText.trim());
  },

  async saveRemark(button) {
    const id = button.dataset.save;
    const field = button.closest(".wq-remark").querySelector("[data-remark]");
    const text = field.value.trim();
    if (!text || !this.remarksUsable()) return;
    button.disabled = true;
    try {
      await firebase.firestore().collection("work_queue_remarks").doc(id).set({
        spoolKey: button.dataset.key,
        remarks: text,
        savedByUid: this.user.uid,
        savedByEmail: this.user.email || "",
        savedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      this.drafts.delete(id);
      this.toast("Remark saved.");
      this.render();
    } catch (error) {
      button.disabled = false;
      this.toast(error.code === "permission-denied" ? "The remark could not be saved. The shared-store rules may not be published yet." : (error.message || "The remark could not be saved."));
    }
  },

  async claim(key, action) {
    if (!this.firestoreReady || !this.user) return;
    const reference = firebase.firestore().collection("work_queue_assignments").doc(this.docId(key));
    try {
      await firebase.firestore().runTransaction(async transaction => {
        const snapshot = await transaction.get(reference);
        if (action === "release") {
          if (!snapshot.exists || snapshot.data().ownerUid !== this.user.uid) throw new Error("Only the person who claimed this spool can release it.");
          transaction.delete(reference);
          return;
        }
        if (snapshot.exists) throw new Error("This spool has already been claimed by a teammate.");
        transaction.set(reference, { spoolKey: key, ownerUid: this.user.uid, ownerEmail: this.user.email || "", claimedAt: firebase.firestore.FieldValue.serverTimestamp() });
      });
      this.toast(action === "release" ? "Claim released for the team." : "Spool added to your shared queue.");
    } catch (error) { this.toast(error.message || "Could not update the claim. Check the shared-store setup."); }
  },

  openHandoff(key) {
    const row = this.rows.find(item => this.spoolKey(item) === key);
    if (!row) return;
    const dialog = document.getElementById("handoff-dialog");
    document.getElementById("handoff-spool").textContent = `${row["Project Code"]} · ${row["Drawing No"]} · ${row["Spool No"]} · ${row["Current Stage"]}`;
    document.getElementById("handoff-target").value = "";
    dialog.dataset.spoolKey = key;
    document.getElementById("handoff-note").value = "";
    this.resetHandoffFile();
    dialog.showModal();
  },

  selectHandoffFile(file) {
    if (!file) return;
    const extension = file.name.split(".").pop().toLowerCase();
    if (!["xls", "xlsx"].includes(extension)) {
      this.resetHandoffFile();
      this.toast("Choose an Excel workbook in .xls or .xlsx format.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      this.resetHandoffFile();
      this.toast("Excel handover files must be 15 MB or smaller.");
      return;
    }
    this.selectedHandoffFile = file;
    document.getElementById("handoff-file-name").textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB`;
    document.getElementById("remove-handoff-file").hidden = false;
  },

  resetHandoffFile() {
    this.selectedHandoffFile = null;
    const input = document.getElementById("handoff-file");
    if (input) input.value = "";
    const label = document.getElementById("handoff-file-name");
    if (label) label.textContent = "Optional · Excel .xls / .xlsx · max 15 MB";
    const remove = document.getElementById("remove-handoff-file");
    if (remove) remove.hidden = true;
  },

  async submitHandoff(event) {
    if (event.submitter?.value === "cancel") return;
    event.preventDefault();
    if (!this.firestoreReady || !this.user) { this.toast("Shared handoffs are unavailable until Firestore is connected."); return; }
    const key = document.getElementById("handoff-dialog").dataset.spoolKey;
    const row = this.rows.find(item => this.spoolKey(item) === key);
    const button = document.getElementById("send-handoff");
    button.disabled = true;
    let uploadedPath = null;
    try {
      const handoffRef = firebase.firestore().collection("work_handoffs").doc();
      let attachment = null;
      if (this.selectedHandoffFile) {
        const file = this.selectedHandoffFile;
        const extension = file.name.split(".").pop().toLowerCase();
        const safeName = file.name.replace(/[^a-z0-9._-]/gi, "_").slice(-100).replace(/\.(xls|xlsx)$/i, `.${extension}`);
        uploadedPath = `work_handoffs/${handoffRef.id}/${safeName}`;
        const storageRef = firebase.storage().ref().child(uploadedPath);
        await storageRef.put(file, {
          contentType: extension === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/vnd.ms-excel",
          customMetadata: { ownerUid: this.user.uid },
        });
        attachment = { name: file.name, size: file.size, path: uploadedPath };
      }
      await handoffRef.set({
        spoolKey: key,
        projectCode: row["Project Code"] || "",
        projectName: row["Project Name"] || "",
        drawingNo: row["Drawing No"] || "",
        spoolNo: row["Spool No"] || "",
        currentStage: row["Current Stage"] || "",
        nextStage: row["Next Stage"] || "",
        statusMessage: row["Status Message"] || "",
        fromDepartment: this.departmentForStage(String(row["Current Stage"] || "")),
        toDepartment: document.getElementById("handoff-target").value,
        note: document.getElementById("handoff-note").value.trim(),
        attachment,
        status: "open",
        createdByUid: this.user.uid,
        createdByEmail: this.user.email || "",
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      document.getElementById("handoff-dialog").close();
      this.resetHandoffFile();
      this.toast("Handoff sent to the shared team queue.");
    } catch (error) {
      if (uploadedPath) {
        try { await firebase.storage().ref().child(uploadedPath).delete(); } catch (cleanupError) { console.warn("Could not remove an unlinked handoff workbook", cleanupError); }
      }
      this.toast(error.message || "Could not send the handoff. Check the shared-store setup.");
    }
    finally { button.disabled = false; }
  },

  renderHandoffs() {
    const open = this.handoffs.filter(item => item.status === "open");
    const list = document.getElementById("handoff-list");
    if (!open.length) { list.innerHTML = '<p class="wq-muted">No open handoffs.</p>'; return; }
    list.innerHTML = open.slice(0, 60).map(item => `<article class="wq-handoff">
      <div class="wq-handoff__route"><span>${this.escape(item.fromDepartment)} → ${this.escape(item.toDepartment)}</span><span>${this.escape(this.timeAgo(item.createdAt))}</span></div>
      <h3>${this.escape(item.projectCode)} · ${this.escape(item.drawingNo)} · ${this.escape(item.spoolNo)}</h3>
      <p>${this.escape(item.currentStage)} → ${this.escape(item.nextStage)}</p>
      <p>${this.escape(item.note)}</p><p>Sent by ${this.escape(item.createdByEmail || "team member")}</p>
      ${item.attachment?.path ? '<button class="wq-button" data-download="' + this.escape(item.id) + '">Download Excel</button>' : ''}
      <div class="wq-handoff__actions"><button class="wq-button wq-button--primary" data-respond="${this.escape(item.id)}" data-response="acknowledged">Acknowledge</button><button class="wq-button" data-respond="${this.escape(item.id)}" data-response="clarification_requested">Request detail</button></div>
    </article>`).join("");
    list.querySelectorAll("[data-respond]").forEach(button => button.addEventListener("click", () => this.respond(button.dataset.respond, button.dataset.response)));
    list.querySelectorAll("[data-download]").forEach(button => button.addEventListener("click", () => this.downloadAttachment(button.dataset.download)));
  },

  async downloadAttachment(id) {
    const item = this.handoffs.find(handoff => handoff.id === id);
    if (!item?.attachment?.path) return;
    try {
      const url = await firebase.storage().ref().child(item.attachment.path).getDownloadURL();
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = item.attachment.name || "handover.xlsx";
      anchor.target = "_blank";
      anchor.rel = "noopener";
      anchor.click();
    } catch (error) { this.toast(error.message || "Could not download the attached Excel workbook."); }
  },

  async respond(id, status) {
    if (!this.firestoreReady || !this.user) return;
    let responseNote = "";
    if (status === "clarification_requested") {
      responseNote = window.prompt("What detail does your team need before accepting this handoff?") || "";
      if (!responseNote.trim()) return;
    }
    try {
      await firebase.firestore().collection("work_handoffs").doc(id).update({ status, responseNote: responseNote.trim(), respondedByUid: this.user.uid, respondedByEmail: this.user.email || "", respondedAt: firebase.firestore.FieldValue.serverTimestamp() });
      this.toast(status === "acknowledged" ? "Handoff acknowledged." : "Detail request recorded in the handoff.");
    } catch (error) { this.toast(error.message || "Could not record the response."); }
  },

  formatDate(value) {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.valueOf()) ? new Intl.DateTimeFormat(undefined, { dateStyle:"medium", timeStyle:"short" }).format(date) : "timestamp unavailable";
  },

  timestampMs(value) {
    if (value?.toDate) return value.toDate().getTime();
    if (value instanceof Date) return value.getTime();
    const parsed = Date.parse(value || "");
    return Number.isFinite(parsed) ? parsed : 0;
  },

  timeAgo(value) {
    const time = this.timestampMs(value);
    if (!time) return "just now";
    const hours = Math.max(0, Math.floor((Date.now() - time) / 3600000));
    return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
  },

  toast(message) {
    const element = document.getElementById("toast");
    element.textContent = message;
    element.classList.add("is-visible");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => element.classList.remove("is-visible"), 3200);
  },
};

document.addEventListener("DOMContentLoaded", () => WorkQueues.init());

