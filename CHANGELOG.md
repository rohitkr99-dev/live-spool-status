# Changelog

A running, human-readable log of what changed in this repo and why - kept
separate from git history because changes are applied by hand through
GitHub's web UI (no local git/push access), so there's no commit log to
read instead.

---

## For Claude: read this first, every session

If you're Claude, working on this repo in a NEW conversation with no
memory of past sessions, start here:

1. **Read this whole file before touching any code.** It's the only
   record of the project's history and the reasoning behind decisions
   that aren't obvious from the code alone (e.g. why two dashboards
   compute the same thing differently, or why a field is deliberately
   left unused).
2. **At the end of your session** (once you've delivered a working zip),
   append a new dated entry below, under "## Session Log", following the
   exact format already used there: a `### YYYY-MM-DD - <short title>`
   heading, then a few bullet points covering what was asked, what you
   changed (file by file if it's substantial), and why - written for a
   human skimming months later, not a full transcript. Keep entries
   proportional to the change; a one-line fix gets one line.
3. **Include the updated CHANGELOG.md in that session's delivery zip.**
   The person applies it through GitHub's web UI same as every other
   changed file - it doesn't update itself.
4. Never rewrite or delete past entries. If something you documented
   earlier turns out to be wrong or gets reversed, add a new entry
   saying so - don't edit history.
5. This file is for the PROJECT's record. It's a different thing from
   Claude's own cross-session memory (if you have one) - that's for
   your own continuity; this is for anyone (human or Claude) reading
   the repo itself.

---

## Session Log

### 2026-11-26 - Item Master fills BOM descriptions; Preview plan button

The BOM sync takes Description, Category, Normal Size and Schedule of each item code from the newest `Item Master` workbook in Drive BOM/ (the 25-11 Drawing Line List had no size/schedule columns). A saved cutting plan with a short pipe description is completed when opened. New "Preview plan" button opens the PDF in a new tab.

### 2026-11-19 - Drive script v18: saving a plan again no longer leaves old pieces behind

Plan VOGT 198-039 WEEK-35 was saved twice under one number; the Status sheet kept 5 rows of the first version, so the new duplicate check wrongly blocked spools 0012/0013. The script now replaces a plan's unticked Status rows when the plan is saved again (ticked rows stay). Extra rows of 3 plans were removed once (backup copy made first).

### 2026-10-12 - Cutting Plan page (Coming Soon) + pipe cutting tool

- **Asked:** add the Cutting Plan tool to the website as a new page, keep it "Coming Soon", output both Excel and a real PDF, and guide the Google Drive part.
- **Added:** `website/cutting-plan.html` (+ `css/cutting-plan.css`, `js/cutting-plan.js`, `js/cutplan-engine.js`, `assets/icons/icon-cutting-plan.svg`) and a "Coming Soon" card on the hub (`index.html`). Visitors see only the Coming Soon panel; the working tool is revealed with `cutting-plan.html?preview=1`. Page sits behind the same Firebase login as every other page. Uses the already-vendored `xlsx.core.min.js` and `jspdf.umd.min.js` - no new dependencies.
- **How the tool works:** upload cut list (Project, Drawing No., Spool No., Item Code, Length, Group, Bevel) + available pipes (Barcode, Item Code, Length=current remain, Control No., Heat No.); enter plan no. and allowance (default 8 mm, charged per piece incl. the last - this reproduces the remain figures in the existing PDFs, e.g. NE 207-100 bar 642831: 6000 -> 5238). Matching is by Item Code only; only uploaded pipes are used; pieces with no pipe are `MNA`. Plan -> review -> Accept; undo only if no later plan used the same pipe. Output: PDF (drawn with jsPDF) and one Excel workbook (Cutting Plan, Pipes (remain), MNA, SPOOL updates, STORE updates) that the team pastes into their manual master workbook. Plates are out of scope for now; DCR sheet / Sheet1 of the master are ignored.
- **Update 2026-10-12 (later):** Coming Soon gate removed on request - the tool is now visible on the page and the hub card/page badge say "Testing". Remove the badge/notice when the team signs it off.
- **Update 2026-10-15:** layout bars recoloured (screen + PDF): six-colour cycle (neighbours always differ), white gaps, piece numbers inside segments wide enough to hold one, hatched grey remain, and a matching colour dot per row in the piece table. Chosen from three previewed options (B).
- **Update 2026-10-16:** Drive save confirmed working end-to-end by the owner (script runs as rohitkr99@gmail.com; `FOLDER_ID` = the Drive `Cutting` subfolder, shared with that account as Editor - the folder is owned by another account, which was the cause of the first "no access" error). Added a bottom-of-screen toast for save success/failure (green fades after 10 s, red stays until closed), the passcode box is cleared after a successful save, the Save button is disabled while saving, and Accepted plans now shows a Drive "Saved <date>" / "Not saved" column.
- **Update 2026-10-17 (shop-floor feedback on the PDF):** larger print (10.5 pt rows), at most 3 pipes per page (fewer when a pipe has many pieces; a very long pipe continues on the next page), a **Cut box** tick square per piece row flush with the right end of the bar, a divider line between one pipe's last piece and the next pipe's heading (drawn only when another pipe follows on the same page), wider Drawing/Spool columns, narrower Group, and long values shrink to 7 pt before being cut. Approved by the owner from preview PDFs (v6). On-screen layout and Excel unchanged. A Comments column (as on the old tool's PDF) was offered and not added.
- **Update 2026-10-19:** (1) Paste option: next to each file upload there is now a box for pasting rows copied from Excel (tab separated; with or without the heading row - without one the template column order is assumed; pasted rows win over an uploaded file). (2) Page restyled to match the other department pages: shared `app-shell` + `topbar` (brand, All Departments button, theme toggle, user menu, Testing badge), glass cards like the dashboards' chart cards, and the shared `kpi-strip`/`kpi-card` tiles for the plan summary (body has `is-ready`, otherwise the shared CSS keeps the KPI tiles invisible). The old hub-style header and the big Testing hero were removed; a short Testing note sits under the title.
- **Update 2026-10-20:** pasted data is now matched by HEADING, in any column order, extra columns ignored (replaces the earlier "assume template order" fallback). A heading row is required; after pasting, a preview shows how each column was read, with a dropdown above every column to assign a field when a heading is not recognised (required fields marked *; a field can belong to one column only; duplicate-looking columns warn). Tested: shuffled/extra columns, unrecognised headings fixed via dropdown, no heading row (blocked with a message), two REMAIN columns.
- **Update 2026-10-21 (Cutting Station, step 2):** the Drive script is now v2 (`Documents/Cutting Plan/drive-inbox.gs`): every request carries the user's Firebase ID token and the script verifies it with Google (identitytoolkit accounts:lookup) - no passcode on the page any more; the script keeps two private Google Sheet masters in the Drive Cutting folder (`Cutting and Beveling Status - MASTER`, `Material Handover - MASTER`, each with a History sheet). New page section **Cutting & Beveling Status** (`js/cutting-status.js`): pick a plan saved to Drive, tick Cutting / Beveling per piece or per pipe (editable dates, default today), Save sends only changed boxes, plus a Download report (Excel, filters project/week/dates, optional history). Week is looked up from the tracker's published spool data (`master_spools`) when a plan is opened. Material Handover section is step 3 (not built yet).
- **Update 2026-10-23 (Cutting Station, step 3):** new **Material Handover** section (`js/material-handover.js`): spool list from the tracker's published `master_spools` (shared single download via `CutStation.spools()`), filters Project/Week/Group/Status/Drawing/Spool, one tick per spool with handover date (default today), Received By (defaults to the spool's Group) and Remark, tick-all-shown, a warning (never a block) when the spool's pipe pieces are not all cut and bevelled (from the new script action `getCutSummary`), Save sends only changed spools, Excel report (project/week/handover-date filters, optional history). Drive script v3 also: saving a plan now seeds ALL its pieces into the Status sheet as not-yet-cut, and the first tick fills a blank Week. The old Material Handover workbook in Drive/production is untouched; switching the tracker to the new master is a later task.
- **Update 2026-10-24 (Cutting Station, step 4):** page and hub card renamed **Cutting Station & Material Handover** (still labelled Testing; file name `cutting-plan.html` unchanged so links keep working). The legacy PASSCODE script property was deleted, so every Drive call now needs a valid site login (Firebase token). Test data from the build (ZZ-TEST folder, test masters) was removed; masters are created fresh on first use.
- **Records** are kept in browser localStorage (export/import JSON). **Drive save is on** (2026-10-12): the Apps Script inbox is deployed (script + setup guide live outside this repo in `Documents/Cutting Plan/`; Drive folder `cutting`) and its URL is `DRIVE_URL` in `js/cutting-plan.js`. Verified from the page: GET answers, and a POST with a wrong passcode is refused (`Wrong passcode`). A real save with the correct passcode still needs the owner's first test.
- **Not built yet:** tracker pipeline reading the saved Excel/JSON from Drive, auto plan no., auto pipe choice, direct master-file update, plates.

### 2026-09-05 - Painting: new "Quantum of Work Pending" chart

Asked: "I want to add quantum of work pending at each stage as well
... show this in a single chart having first filter on spool count
and surface area, second filter on bay no., third filter on project
... it should have excel download button as well for detailed spool
report along with remarks where it is pending." Placement, given
explicitly: directly below the KPI cards, above every other chart -
the first thing on the page after the KPIs.

The exact classification rule took several rounds of clarification
(worth reading in full if this chart's logic is ever questioned) -
the short version: every spool lands in **at most one** bucket, its
single current bottleneck (the earliest unmet step below), so bars
sum to a meaningful total rather than double-counting a spool stuck
early as "also pending" at every later stage:

1. **Not Part of Painting Plan** - RFP done (DPR), missing from the
   Painting Plan file, DPR's own PDI Clearance still blank. (If DPR
   already shows Cleared despite being missing from the plan, it's
   excluded outright - already done, nothing to track, per the
   person: "we can ignore it... we do not need to track it in
   painting backlogs.") Same population as the existing "Missing from
   Plan" table, surfaced here as its own backlog bucket too so it
   doesn't hide inside a single KPI %.
2. **Pending Internal Blasting** - Reqd = Yes, no date yet.
3. **Pending External Blasting** - 1+ coats, no date yet.
4. **Pending Primer** - 1+ coats, no date yet.
5. **Pending Mid Coat** - 3 coats, Primer done, neither Mid Coat 1 nor
   2 date filled.
6. **Pending Top Coat** - 2 coats (Primer done, whichever field the
   spool's own 2nd coat actually used - Mid Coat 1/2 or Top Coat - not
   filled) or 3 coats (Primer + Mid Coat done, Top Coat not filled).
7. **Pending PDI Offer** - every applicable coat done (or none
   needed), the Painting Plan's own PDI Offer Date is blank.
8. **Offered, Pending DPR Clearance** - PDI Offer Date filled, DPR's
   own PDI Clearance Date still blank - kept as its own bucket rather
   than folded into #7, since "never offered" and "offered, DPR just
   hasn't logged it yet" are different real problems needing different
   people to act on them.

Anything with DPR's PDI Clearance Date filled is Complete and excluded
from the chart - checked FIRST, before any per-stage check, so a
spool DPR already confirms cleared can never get mis-filed into an
earlier "pending" bucket just because some intermediate Painting Plan
date happens to be a data-quality gap (found and fixed live - see
Errors and fixes below).

New `website/js/painting-pendingWork.js` - `classify()` reads only
fields already computed once in Python (`src/painting/summary.py ->
_build_record()`), the same client-side-filtering approach as
`painting-tables.js -> byFlag()` and `painting-chartExport.js`, for
the same reason (`summary.py -> build_anomalies()`'s own documented
comment): no second, denormalized copy of this from Python, just a
re-partition of the one spool list already shipped to the browser.
Horizontal bar chart (8 buckets), three filters in the section head:
Spools/Surface Area (m²) metric toggle, a Bay button-group (populated
from the distinct bays actually present), and a Project dropdown
(same population pattern as the existing project filters elsewhere on
this page) - all three combine, and leaving them on "All" shows the
full total. `website/painting.html`: new section placed directly
after the KPI strip and before every other chart section, per the
person's explicit placement instruction.

**Excel export** (`painting-chartExport.js -> pendingWorkRows()` /
`wirePendingWork()`): one row per spool that has a pending stage, a
"Pending Stage" remarks column, plus every date the classification
could have turned on (Internal/External Blasting, Primer, both Mid
Coat fields, Top Coat, PDI Offer, DPR PDI Clearance) so an anomaly is
checkable straight from the sheet. Respects the chart's current
Bay/Project filter (not the metric toggle, which doesn't change which
spools count) - re-wired every time the chart re-renders, same
dynamic-re-wiring pattern already used for the Output by Bay chart's
own export button.

**Error found and fixed while verifying in-browser**: the terminal
PDI check was originally the LAST thing evaluated, after every
per-stage check - so a spool DPR already showed as PDI Cleared could
still get caught by an earlier stage check (e.g. "Pending Internal
Blasting") if that spool happened to have a data-quality gap in its
own intermediate Painting Plan dates, undercounting the Complete
bucket. Caught by cross-checking the chart's own totals against the
KPI strip's independently-computed numbers - initially 4,322 spools
classified "Complete" against a real PDI Cleared count of 4,343, a
21-spool gap. Fixed by moving the DPR PDI Clearance check to the very
top of `classify()`, right after the not-in-plan check, so it always
overrides every later stage check. Re-verified after the fix: Complete
count (4,343), Not Part of Painting Plan count (373), and the sum of
every pending bucket (1,005) now match the KPI strip's PDI Cleared,
Missing from Plan, and Still Open figures exactly - all three
independently cross-checked, not just eyeballed.

### 2026-09-05 - Painting Excel export rebuilt (per-chart, spool-level) + combined PDF progress feedback

Feedback on the two most recent entries below:
> "1. Export all department charts button in Project is not working
> and not downloading anything... 2. I didn't ask for single excel
> download button in Painting page. What I asked was to put a
> download excel button with every chart separately, which will have
> the spool details of the data in that chart. So that people can
> download spool list and check for anomalies."
Clarified before starting: the Bottleneck chart's export should
include every spool in that segment, not be skipped.

**Painting Excel export - rebuilt from scratch.** The single combined
19-sheet workbook (`website/js/painting-excelExport.js`, shipped
2026-09-04) was the wrong shape entirely - deleted outright, along
with the header "Export Excel" button. Replaced with **one small
"Export to Excel" button per chart** (13 total: Stage Completion
Funnel, Bottleneck, Histogram, Aging, Weekly Trend, Blasting, 4×
Process Output stages, Output by Bay, Project Insight, Material
Insight), each downloading the actual **spool-level rows** behind
that specific chart - not aggregated numbers - so a project engineer
can open one chart's spool list and check it for anomalies.

New `website/js/painting-chartExport.js`. Follows the exact pattern
already established on Production (`production-charts.js` ->
`wireBacklogExportButtons()`/`exportBacklogRows()`): a small
`.btn-export` button inside each `.chart-card__head`, wired via
`[data-chart-export]`, `.onclick =` assignment so a re-render replaces
rather than stacks handlers. Every chart's cohort is filtered
client-side from `PaintingData.store.spools` - the same full per-spool
record set the page's own tables already use - rather than shipping a
second, denormalized copy from Python for every chart; this mirrors
`src/painting/summary.py -> build_anomalies()`'s own documented reason
for doing exactly that for the anomaly tables. Nothing here computes a
new number, only re-filters/re-labels fields Python already computed
in `_build_record()`.

Bottleneck's export (per the person's clarification) includes every
merged spool with all 5 segment-day columns - a spool a given segment
doesn't apply to just shows blank there rather than being dropped.
Output by Bay's button is dynamic: it re-wires itself (in
`painting-charts.js -> renderBayOutputTrend()`) to whichever process
is currently selected on screen, so its filename and cohort always
match what's on screen.

`website/css/painting.css`: added the `.btn-export` rule (already
existed in `production.css`/`quality.css`, missing here since this
page never had per-chart export buttons before). The Blasting chart's
own button gets an inline `position: static` override so it sits next
to the From/To range selects instead of colliding with them (the base
rule pins the button to its card's top-right corner via
`position: absolute`, which would otherwise land it on top of that
chart's own on-page date-range control).

Verified in-browser (local scratch preview): all 13 buttons wired and
enabled, `XLSX.writeFile` intercepted to inspect real output - correct
headers/values/row-counts for every chart (spot-checked funnel 5,348
rows, bottleneck 5,348, histogram 4,342 completed, aging 1,005 open,
blasting 4,283, per-stage outputs, bay-output including a live
re-filter after switching the on-page stage selector), no console
errors, no layout overlap (checked the Blasting button's bounding box
against the From/To selects directly).

**Combined PDF - fixed the "looks broken" problem, not a real hang.**
Re-tested `CombinedPdfExport.export()` directly on the live site: it
does complete successfully and does call the real (unpatched)
`doc.save()` - the code itself was not broken. The likely cause of
"not downloading anything": the run takes 20-90+ seconds (loading 4
other department pages one at a time, up to a 20-second budget each),
and the only feedback was a toast that auto-hides after ~2.6 seconds
(`app.js -> showToast()`) - for nearly the entire run, nothing visible
changes except a subtle dimmed button, easy to read as frozen and
click away from (which would abort the download).

Fixed in `website/js/combinedPdfExport.js` + `website/dashboard.html`:
the button's own label (wrapped in a new `#export-all-pdf-btn-label`
span) now updates continuously through the run - "Starting…" ->
"Loading Production… (1/4)" -> … -> "Finishing up…" - restored to its
default text in a `finally` block either way, plus a real completion
toast ("Combined PDF downloaded" / an error message) instead of
silence at the end. Button also now ignores a second click while
already running instead of starting a duplicate export. Verified live:
the label visibly steps through all 5 departments in sequence, the
export still completes correctly (39-page PDF, matches the prior
verification), no console errors.

### 2026-09-04 - Projects: "Export All Departments PDF" (part 4, final part of the same multi-part request)

Completes the request from the two entries below this one: "Also, I
want an extra export to pdf button in projects tab that will download
all charts from all tabs combined." Confirmed via `AskUserQuestion`:
all 5 department pages (Projects, Production, Quality, Painting,
Packing & Dispatch).

**New `website/js/combinedPdfExport.js`.** New "Export All Departments
PDF" button next to the existing "Export PDF" button in
`dashboard.html`'s header. There's no server here to pre-render the
other 4 pages, so each is loaded in a hidden, off-screen iframe
(same-origin, so no CORS issue reading its canvases) - one at a time,
not all 5 at once - waits for that page's own data-fetch + Chart.js
render to finish (every `{Dept}App.js` already adds `is-ready` to
`<body>` once rendered, real data or empty state alike - reused that
existing signal rather than inventing a new one), harvests its chart
canvases the same way `pdfExport.js -> collectSections()` already does
on the Projects page itself, and appends everything into ONE shared
jsPDF document with a department banner between each page's charts.
Projects' own charts are read straight from the live DOM (no iframe
needed, it's the page the button is on); the other 4 go through the
iframe path. Charts-only, matching every existing per-page export on
this site - Packing & Dispatch's own richer `packing-pdfExport.js`
(KPI/table sections beyond charts) is for ITS OWN single-page export
only, not replicated here.

**Two real bugs found and fixed while verifying in-browser** (local
scratch preview, `jsPDF.save`/`XLSX`-style monkey-patch to capture the
built PDF instead of downloading it, plus instrumented logging of
each department's load time and section/chart counts):
1. `iframe.onload` can fire once for the interim `about:blank`
   document before the real navigation lands. The first version
   captured `iframe.contentDocument` once, inside that first `onload`
   firing, and polled that single captured reference for `is-ready` -
   if that firing happened to be the `about:blank` one, the poll was
   watching a document that would never get `is-ready` and always
   burned the full timeout. Confirmed live: Production and Quality
   (both local-upload/IndexedDB-backed pages, no published bundle
   fetched instantly like Painting/Packing) reliably came back with 0
   charts every time before the fix, real charts every time after -
   fixed by re-reading `iframe.contentDocument` fresh on every poll
   tick instead of a cached snapshot.
2. The post-`is-ready` "let Chart.js finish painting" pause originally
   used a double `requestAnimationFrame` - confirmed live that rAF is
   unreliable (throttled or doesn't fire at all) for an iframe parked
   off-screen (`left: -10000px`), since browsers treat that similarly
   to a backgrounded tab for paint-timing purposes. Switched to a
   plain 400ms `setTimeout`, which doesn't have that failure mode.
   Also added a 250ms settling gap before spinning up each next
   iframe - starting one immediately after the previous was torn down
   made its load measurably less reliable than giving it a beat.

Verified end-to-end in-browser after both fixes, on a genuinely fresh
page load: all 5 departments came back with real chart content
(Projects + Production 25 charts + Quality 10 charts + Painting 13
charts + Packing & Dispatch 5 charts), assembled into one 39-page PDF,
no console errors. Per-department load time was consistently fast for
Production/Quality/Packing (~2s) but variable for Painting in this
particular sandboxed test environment (2s to ~16s across runs,
plausibly background-tab timer throttling specific to the automated
test harness rather than the app itself) - bounded in every case by
the existing 20-second per-department timeout, so the export can
never hang indefinitely; a department that can't be reached in time
shows "No charts available" instead of blocking the rest.

### 2026-09-04 - Painting: Export Excel button (part 2 of the same multi-part request)

Continuing the same request as the entry directly below this one -
Part 4 (a combined "export all tabs" PDF button on Projects) is still
outstanding after this. Asked: "I want you to add excel download
button with all charts possible in this painting page. If the data
volume seems big, then you may add filter options as well."

**New `website/js/painting-excelExport.js`.** One "Export Excel"
button next to the new Export PDF button, builds a single multi-sheet
workbook (`XLSX.utils.json_to_sheet` / `book_new` / `book_append_sheet`
/ `writeFile` - the same vendored SheetJS core build,
`vendor/xlsx.core.min.js`, that `production-charts.js` and
`quality-charts.js` already use for their own per-chart exports) with
19 sheets built straight from `PaintingData.store` /
`PaintingCharts`'s own already-computed state, so nothing is
recomputed and the export always matches what's on screen:
- Summary (12 KPIs), Stage Completion Funnel, Median Days per Stage
  (bottleneck), Cycle Time Histogram, Aging Buckets, Median Cycle Time
  by Week
- Output - Blasting (Int vs Ext) + one sheet each for Primer,
  Pickling, PDI Offer, PDI Clearance
- Bay - one sheet per process (Internal Blasting, External Blasting,
  Primer, Pickling, PDI Offer, PDI Clearance), dynamic Bay-4/Bay-6/
  Bay-6 Auto columns
- Insight - By Project, Insight - By Material

"Filter options" per the request: rather than a second filter UI just
for the export, the time-series sheets (Output-*, Bay-*) honour
whichever Day/Week/Month granularity is currently selected in that
section's own on-page toggle (`PaintingCharts.outputGranularity` /
`.bayOutputGranularity`) - switch the on-page toggle before exporting
to change the grain. Every time-series sheet always includes BOTH
Spool Count and Surface Area columns regardless of which metric is
selected on screen (a spreadsheet has no clutter cost a chart does).
The Blasting/Bay charts' own on-screen "last 20 periods" range picker
is deliberately NOT applied to the export - verified in-browser
(local preview, `XLSX.writeFile` monkey-patched to capture the
workbook instead of downloading it) that the export returns the FULL
24-week range while the on-screen chart was still showing its
windowed slice; that windowing was only ever a chart-legibility
affordance.

`website/painting.html`: added the `#export-excel-btn` button (same
markup pattern as `#export-pdf-btn`, placed just before it), added
`vendor/xlsx.core.min.js` and `js/painting-excelExport.js?v=20260904`
script tags.

Verified in-browser end-to-end (local scratch preview): all 19 sheets
built with correct headers and real values (spot-checked Summary,
Stage Completion Funnel, the Blasting sheet, one Bay sheet, and
Project Insight against the live KPI strip and charts on the same
page).

### 2026-09-04 - New thumb rule (F11=P11) + Export PDF on Production/Quality/Painting

Asked, alongside a bigger multi-part request (Excel export and a
combined-PDF button - both still in progress, see the entries above
this one once they land): "Make a thumb rule for this repo. Consider
F11=P11 wherever it shows... in the projects tab there is a export
PDF button at the top, I want that button for each page as well."
Confirmed via `AskUserQuestion` before building: merge repo-wide,
display as "P11"; and the per-page buttons should cover all 5
department pages (Packing & Dispatch already had its own, from an
earlier session - see `website/js/packing-pdfExport.js`).

**F11 = P11 thumb rule.** F11 and P11 are the same alloy steel grade
(1.25Cr-0.5Mo) - the DPR's "Item Category Code" column (which every
department's "Material" field ultimately comes from -
`column_mapping.json`'s `"Item Category Code": "Material"` rename,
see `docs/decision_log.md`) just spells it differently depending on
product form (Forging vs Pipe).
- `src/utils.py`: new `normalize_material_grade()` - maps "F11"
  (case-insensitive) to "P11", passes everything else through
  unchanged (including P22/P91, which stay distinct - this is NOT the
  same thing as `production/classify.py`'s own AS/Alloy-Steel bucket,
  which already groups F11+P11+P22+P91 together for a different
  purpose, its own SB/AS/CS-SS 3-way split; that bucket is unaffected).
- `src/reader.py` -> `ExcelReader.read_fabrication()`: applies it to
  the `Material` column once, right before returning the DataFrame.
  This is the single shared method every department's own reader
  calls to read the Fabrication (DPR) workbook (`src/pipeline.py` for
  Projects, `production/reader.py`, `quality/reader.py`,
  `painting/reader.py`, `packing/pipeline.py`) - so the merge applies
  everywhere "Material" is grouped, filtered, or displayed
  (Painting's Material Insight chart and its spool-table Material
  filter, included) with nothing to keep in sync department by
  department.
- `tests/test_material_grade_normalization.py` (new, 9 cases).

**Export PDF on Production, Quality, Painting.** New
`website/js/{production,quality,painting}-pdfExport.js`, each adapted
from the Projects dashboard's own `website/js/pdfExport.js` (same
technique: every chart is already a live Chart.js `<canvas>`, exports
its own current pixels via `toDataURL()` - no html2canvas / page-
screenshot needed) - swapped in each page's own `{Dept}Data`/
`{Dept}App` globals, cover title, and output filename; dropped the
Projects-only "Stage Ageing Summary" project-note special case, which
doesn't apply anywhere else. Added the matching "Export PDF" button
to each page's header (same markup as Projects/Packing) and the
`vendor/jspdf.umd.min.js` script tag each page was missing. Verified
directly in the browser (not just re-read the code): patched
`jsPDF.save()` to intercept rather than trigger a real download,
called `PaintingPdfExport.export()`, confirmed it completed with no
errors and would have saved `painting-charts-2026-09-04.pdf`, and
separately confirmed `collectSections()` picked up all 5 chart
sections / 13 charts on the page. Production and Quality weren't
independently browser-tested (identical code path, `ProductionApp`/
`ProductionData` and `QualityApp`/`QualityData` confirmed to exist
with the same shape by direct inspection first) - worth a quick check
if either misbehaves.

### 2026-09-04 - Every "by week" chart: fixed sort order across a fiscal-year boundary

Asked (after the person traced through the Week 50/51/52 example
themselves): "Yes, please fix the sort order, please see this should
be fixed for every chart of that page."

The earlier same-day fix (`_fiscal_week_key()` -> bare `"Week NN"`)
correctly matched DEE's fiscal calendar, but a plain string sort
still can't tell that Week 52 of last cycle needs to land BEFORE
Week 1 of this one - "Week 52" > "Week 01" alphabetically, same as
it would `> "Week 23"`, `> "Week 01"`, etc. Confirmed against real
data (147/127/162 spools RFP'd 9-26 March 2026, `TJ/25-26/...`
project codes) landing in Week 50/51/52 and sorting after Week 21
instead of before Week 1, where they belong.

Fix, in `src/painting/summary.py` - split the one function into two,
and added a third to bridge them:
- `_fiscal_week_key()` renamed `_fiscal_week_sort_key()` - now returns
  that week's own fiscal Monday as an ISO date string (e.g.
  `"2026-03-30"` for Week 1), not a label. An ISO date sorts correctly
  across any number of fiscal-year boundaries, the same way the
  existing daily/monthly keys already do - this is what every
  "weekly" bucket now actually groups AND sorts on internally.
- `_fiscal_week_label()` (new) - the human `"Week N"` text, now
  **not** zero-padded (was `"Week 01"`, now `"Week 1"`) - sorting no
  longer depends on this string's own characters, so there's no
  reason left to pad it; it also now matches the rest of the site's
  own "Week N" convention exactly, a small side benefit of the fix.
- `_relabel_weekly()` (new) - swaps the sort key for the display label
  in a `"period"`/`"week"` field, called as the LAST step before each
  of the four producers (`build_weekly_trend()`,
  `build_stage_output_trend()`, `build_blasting_output_trend()`,
  `build_bay_output_trend()`) hands its weekly list back - critically,
  `build_blasting_output_trend()` relabels only AFTER
  `_merge_period_rows()` has already merged and sorted both sides on
  their raw sort keys; relabeling any earlier would have thrown away
  the very ordering the fix depends on.
- No frontend changes needed - the "period"/"week" field the JSON
  bundle sends was always just echoed directly onto the chart's axis;
  fixing the VALUE and ORDER on the Python side was sufficient.
- `tests/test_painting_fiscal_week.py` rewritten (13 cases, up from 7) -
  the four new ones reproduce the exact reported scenario (a
  prior-cycle Week 50/52 record alongside a current-cycle Week 1/23
  one) for `build_weekly_trend()`, `build_stage_output_trend()`,
  `build_blasting_output_trend()`, and `build_bay_output_trend()` each,
  asserting the prior-cycle week comes first in every one.
- Verified against the real data before publishing: `weekly_trend`
  now reads `['Week 50', 'Week 51', 'Week 52', 'Week 1', 'Week 2', ...
  'Week 21']`; both `blasting_output_trend` and `bay_output_trend`'s
  weekly lists read `['Week 52', 'Week 1', 'Week 2', ... 'Week 23']` -
  confirmed correct on all three independently-computed chart
  families, not just the one the person happened to point at.
- Side effect worth knowing: the Blasting/Bay charts' own "last 20
  periods" default range picker was ALSO silently wrong before this
  fix, for the same underlying reason - with Week 52 misplaced at the
  END of a 24-week array, "last 20" would have kept that stale
  straggler while dropping a legitimately recent week to make room.
  Fixed for free by the same change, no separate code needed.

### 2026-09-04 - Output by Bay: data labels + a combined-total badge

Asked: "In Output by Bay chart, can you add data labels to each bar
and a combined total at the top?"

- `website/js/painting-charts.js` -> `renderBayOutputTrend()`: per-bar
  labels just needed the pre-existing `datalabels: { display: false }`
  removed (same one-line fix as every other chart on this page that
  got labels earlier today) - a formatter that hides the zero case was
  added alongside it for consistency with the rest of the page's
  convention, since the global bar-chart default alone would print a
  bare "0" instead of leaving it blank.
- Combined total: unlike the Blasting butterfly chart, these bars are
  GROUPED side by side per period (not stacked), so there's no single
  "top of stack" pixel to hang a total label off. New `groupTotalPlugin`
  finds the tallest bar in each period's group and draws the total
  just above it - same dark-pill visual language as the Blasting
  chart's own sum badge (`PAINTING_CONFIG.blastingColors.sumLabelBg`),
  so "combined total" reads the same way everywhere it appears on this
  page.
  - Caught the exact same bug as the Blasting chart while verifying
    live in the browser: the first offset chosen (14px above the
    tallest bar) collided with THAT bar's own per-bar label - visually
    identical symptom, a number peeking out from behind the pill.
    Fixed by pushing the pill further out (28px) and increasing the
    chart's own top layout padding (26px -> 42px) so the tallest
    pill still has room and isn't clipped by the canvas edge. Verified
    the fix directly (zoomed screenshot, both numbers fully legible,
    no overlap) before publishing, not just re-read the code.

### 2026-09-04 - Painting's "by week" charts were using calendar ISO weeks, not DEE's fiscal week

Asked: "I think the week number showing here are wrong. You remember
Week 1 started from 30th March till 5th April and then onwards?"
Correct - `utils.py` already has DEE's own fiscal week calendar
(`fiscal_week_info()`, Week 1 anchored to 1st April, given by the
person 2026-08-27) and it's what the rest of the site already uses
(e.g. dashboard.html's Weekly Progress chart, via the master dataset's
own "Week" column) - but the Painting pipeline's own weekly grouping
(`src/painting/summary.py` -> the old `_iso_week_key()`) used Python's
`isocalendar()` instead, a completely different calendar-ISO-8601
week numbering nobody asked for. This affected every "by week" chart
on the page, not just today's new ones: Process Output Over Time (all
6 processes, plus today's Blasting/Bay charts), and the original
"Median Cycle Time by RFP Week" trend chart from the very first build.

Fixed: renamed to `_fiscal_week_key()`, now calls the shared
`utils.fiscal_week_info()` and returns `"Week {week_number:02d}"`
(zero-padded so the plain-string `sorted()` every call site already
uses keeps working unchanged - no other line needed to change).
Verified against the person's own two dates directly:
`fiscal_week_info(date(2026,3,30))` and `(2026,4,5)` both -> Week 1;
`(2026,3,29)` -> Week 52 (previous cycle); `(2026,4,6)` -> Week 2.
`tests/test_painting_fiscal_week.py` (new, 7 cases) locks this in,
including one asserting March 30 2026 is ISO week 14 but fiscal
Week 1, so a future regression back to `isocalendar()` fails loudly.

**Known limitation, not fixed (matches an existing site-wide gap, not
a new one):** a handful of real spools (5, out of 5,348 - all dated
2026-03-27, 3 days before this fiscal year's Week 1 starts) fall in
"Week 52" of the PRIOR cycle. Since the week key carries no
fiscal-year prefix, plain-string sort puts "Week 52" after "Week 23"
(the current week) instead of before "Week 01" where it chronologically
belongs. Confirmed this isn't a new problem: `website/js/charts.js`'s
own Weekly Progress chart (`renderWeeklyChart()`) sorts purely by
week NUMBER (`parseInt` then numeric sort) with no fiscal-year
disambiguation either - the whole site has never handled a
fiscal-year boundary in its "Week N" charts. Left as-is rather than
inventing a fix nobody asked for; flagged to the person directly
rather than shipped silently.

Republished `website/data/b3f7e6a1d4.json` (`generated_at:
2026-09-04T02:26:42`) with the corrected week labels - same manual
regeneration technique as the entries above, still pending the Drive
`painting` subfolder for this to self-sustain automatically.

### 2026-09-04 - Blasting chart: Internal's own label was hiding behind the sum badge

Caught once real data was actually visible (the manual bundle republish
in the entry below this one) - with the global bar-chart datalabels
default (`anchor:"end", align:"end"` - `chartTheme.js`), Internal
Blasting's per-bar value label wasn't at the bar's far/outer (left)
tip as intended - it was sitting right at the zero line, directly
under the combined-total pill, mostly obscured (only a sliver of the
number visible peeking out from behind the pill). External's own
label was fine already.

Root cause: for indexAxis:"y" (horizontal bars), Chart.js's stacked-
segment "end" anchor for a NEGATIVE-valued dataset resolves to the
segment's near/base tip (at zero), not its far tip - the opposite of
what "end" means for External's POSITIVE segment, where the global
default's far-tip behavior is correct as-is. Confirmed live in the
browser before touching any file: temporarily overrode Internal's
`datalabels.anchor` to `"start"` on the running chart instance and
watched the label jump from behind the pill to the bar's actual far
tip, matching every one of its real values (37, 65, 89, 154...).

Fixed: `website/js/painting-charts.js` -> `renderBlastingOutputTrend()`
- Internal's dataset now sets `datalabels: { anchor: "start", align:
"start", ... }` explicitly (External is untouched, its default
"end"/"end" was always correct). Verified the same way, live in the
browser, before publishing.

### 2026-09-04 - Root cause found: Painting was never wired into "Sync from Google Drive" at all

The person ran "Sync from Google Drive" themselves and reported the
Blasting/Bay charts (and the whole page) still showed stale Sep-3 data
afterward: "You do the sync please. I synced the data already still it
is not showing here." Checked the live bundle directly
(`fetch('data/b3f7e6a1d4.json')` in the browser console against the
person's own already-open tab) - still `generated_at:
2026-09-03T09:22:51`, no `blasting_output_trend`/`bay_output_trend`
keys, confirming the sync genuinely hadn't touched Painting's data,
not a caching illusion.

Checked GitHub Actions: the person's manual "Sync from Google Drive"
run (#722) had completed successfully. So the workflow ran fine - it
just never had anything to do for Painting. Root cause, in
`.github/workflows/drive-sync.yml` and `scripts/sync_drive.py`:

1. `drive-sync.yml` runs `main.py` (Projects), `production_main.py`,
   and `quality_main.py` after every sync - but never
   `painting_main.py`. It was simply never added when the Painting
   dashboard was built earlier this session.
2. Even fixing (1) wouldn't have been enough: `sync_drive.py`'s own
   `DEPARTMENT_DRIVE_SUBFOLDERS` dict (which Drive subfolder mirrors
   into which `data/upload/` folder) only had `projects` / `packing` /
   `quality` - no `painting` entry, so the Painting Weekly Plan
   workbook was never even downloaded from Drive into
   `data/upload/painting/` in the first place. The script's own
   docstring had flagged this as a known gap ("When a currently-
   unbuilt department (production / painting) gets its pipeline wired
   into main.py later, add a matching line...") but it was never
   circled back to.

Fixed both:
- `.github/workflows/drive-sync.yml`: added a "Run the Painting
  dashboard pipeline" step (`python3 painting_main.py`), same
  `continue-on-error: true` pattern as the Production/Quality steps -
  a temporarily-missing Painting workbook should never block the
  Projects dashboard's own commit/push.
- `scripts/sync_drive.py`: added `"painting":
  Path("data/upload/painting")` to `DEPARTMENT_DRIVE_SUBFOLDERS`.
  Rewrote the module docstring's Drive-layout example and the
  now-stale "currently-unbuilt department (production / painting)"
  sentence - both Production and Painting are built now; Production
  still deliberately has no subfolder of its own since its real
  inputs (DPR/Weekly/Line History/SIOP, Rework Data/Material
  Handover) already arrive via the `projects`/`quality` subfolders,
  so that's not a gap, just Painting's own separate workbook was.

**Still needed from the person** (can't be done from here - no Drive
access): create a `painting` subfolder under the same shared Drive
root folder as the existing `projects`/`packing`/`quality`
subfolders, and put the Painting Weekly Plan workbook in it. Until
that subfolder exists, `sync_drive.py` logs "Drive subfolder
'painting' not found... skipping" and Painting's data stays exactly
as stale as it's been all along - the code fix alone isn't sufficient
without the matching Drive folder.

**Immediate unblock, not waiting on the Drive folder**: regenerated
the Painting bundle locally (same technique used earlier this session -
the real Painting Weekly Plan workbook plus a DPR stand-in built from
the previously-published bundle's own `spools`, since the real DPR
workbook isn't available outside the Drive-synced CI environment) and
republished `website/data/b3f7e6a1d4.json` directly - `generated_at`
now `2026-09-04T02:08:48`, both new trend fields present and
populated. This is a one-time manual bridge; the code fix above is
what makes it self-sustaining from the next real Drive sync once the
subfolder exists.

### 2026-09-04 - Painting: Blasting chart corrected to a real left/right butterfly, DEE brand colours

The chart shipped earlier the same day (next entry down) got "butterfly"
wrong - it drew Internal/External as vertical bars going up/down from a
zero line, not two horizontal wings. Caught by the person: "I think you
got wrong idea, please make the chart in butterfly format, left and
right wings. By vertical I meant make it long enough to accommodate
about 20 rows." (i.e. "vertical" meant the CHART's shape - tall enough
for ~20 rows - not the bars' own orientation.) Confirmed the corrected
direction against a quick chat sketch first, then asked to flip sides
and use "the color code of DEE logo and some complementing color for
the opposite side": Internal on the left, External on the right, using
the DEE logo's own two brand colours (`--ice` #4333A5 / `--ember`
#A82E30 - see css/styles.css's "DEE red and DEE blue as the two brand"
comment) instead of the original teal.

- `website/js/painting-charts.js` -> `renderBlastingOutputTrend()`:
  `indexAxis: "y"` (horizontal bars); Internal now renders as a
  negative value (extends left), External as positive (extends
  right) - the exact opposite sign convention from the version this
  replaces. `sumLabelPlugin` reworked to draw the combined-total pill
  at each row's center (x=0) instead of each column's zero line - same
  technique, x/y roles swapped. Canvas wrapper height is now set
  per-render from the row count
  (`Math.max(340, rows.length * 34 + 90)` px) so a 20-row default (or
  a widened From/To range) actually gets the vertical room to read,
  instead of being squeezed into a fixed box.
  - Bug caught while verifying this in the browser: setting
    `.style.height` on `.chart-card__body` did nothing (confirmed via
    `clientHeight` staying at 380 regardless of what height was set) -
    that element is `flex: 1` (css/styles.css), which resolves to
    `flex-basis: 0%`, and a 0-basis flex child ignores a plain
    `height` outright. Only `min-height` actually grows it (the same
    property the static CSS fallback was already relying on for its
    own 380px default) - fixed by setting `.style.minHeight` instead.
- `website/js/painting-config.js`: `blastingColors.external` changed
  from the teal placeholder to `#A82E30` (DEE red/`--ember`) -
  `internal` was already `#4333A5` (DEE blue/`--ice`) from the start,
  so only External needed to change once the palette became "the DEE
  logo's two colours" instead of a generic non-alarming pair. Noted
  in-line that this happens to be the exact same hex as
  `overIdealColor` elsewhere on the page - deliberate reuse of the
  brand colour, not a shared meaning; this one doesn't mean "over the
  ideal" here.
- Verified in the browser (not just re-read the code): dataset sign
  confirmed Internal bars render left of x=0 and External right of it;
  `dataset.__spoolBaseColor` (the pre-gradient hex chartTheme.js's
  spoolGradientBars plugin stores before converting to a canvas
  gradient) confirmed `#4333A5`/`#A82E30` exactly; canvas wrapper
  height confirmed 770px for the default 20-row view after the
  min-height fix (770 before the fix too, but that number was the
  inline `.style.height` being silently ignored - `clientHeight` was
  actually still 380 until the min-height fix, which is what caught
  the bug above).

### 2026-09-04 - Painting: Internal/External Blasting combined into a butterfly chart, data labels added to Process Output Over Time

Asked: "since Internal & External blasting are both done at same
machines, I want to show some chart showing those together itself in
a single chart... Use Butterfly chart for better view, make it
vertical, add data labels both side but also add a data label of
showing sum together. Show around 20 lines by default and add range
filter to select as per wish... Also, please add data labels to all
these charts."

- `src/painting/summary.py`: added `build_blasting_output_trend()` -
  reuses `_group_output()` (same grouping `build_stage_output_trend()`
  already does for `internal_blasting_date`/`external_blasting_date`)
  and merges the two fields' period lists via new `_merge_period_rows()`
  helper, so a period with activity on only one side still gets a zero
  entry for the other and both series line up on the same x-axis
  categories. Each row carries both sides' own count/surface-area plus
  a combined `total`.
- `src/painting/pipeline.py`: bundle gained `blasting_output_trend`.
- `website/js/painting-charts.js`: `renderBlastingOutputTrend()` - a
  vertical diverging ("butterfly") Chart.js bar chart: Internal
  Blasting renders as a positive (upward) bar, External Blasting as a
  negative (downward) bar, both `stacked: true` on the same x category
  so they sit directly opposite each other from a shared zero line.
  Each bar gets its own value label (the plugin-wide bar-chart default
  from `chartTheme.js`, with a per-dataset `formatter` override on the
  External side so it shows the magnitude, not the negative number
  used internally for rendering). A new `sumLabelPlugin` (same
  chart-local-plugin technique as the existing `idealLinePlugin`) draws
  a small dark pill with the period's combined total directly at the
  zero line - a label that isn't tied to either dataset. Removed
  `internal_blasting`/`external_blasting` from `outputStages` (the
  loop that renders the section's single-series charts) - they're
  covered by this one chart now instead of two separate ones.
- Range filter: added `blasting-range-from`/`-to` `<select>`s - same
  UI pattern and wiring as `dashboard.html`'s existing Weekly Progress
  chart range control (`website/js/charts.js` ->
  `setupWeeklyRangeFilter()`/`refreshWeeklyRangeOptions()`), replicated
  here as `setupBlastingRangeFilter()`/`refreshBlastingRangeOptions()`.
  Defaults to the most recent 20 periods; an explicit choice survives
  metric/granularity toggles as long as both ends are still present in
  the new period list, otherwise resets to the last 20 of whatever's
  available (exactly the existing Weekly Progress chart's own
  last-N-then-preserve behavior, just N=20 instead of N=8).
- `website/painting.html`: the two single-process Blasting cards
  replaced with one `chart-card--full` card (spans the section's full
  3-column width) carrying the new chart + range control; Primer/
  Pickling/PDI Offer/PDI Clearance's remaining 4 cards reflow after it
  unchanged. `website/css/painting.css` gained an
  `.activity-charts-grid .chart-card--full` rule - the existing
  `--full` rule only covered `.charts-grid`, a different grid class
  this section doesn't use.
- Data labels on the other 4 Process Output Over Time charts
  (`renderOutputTrend()`): previously explicitly set
  `datalabels: { display: false }`. `chartTheme.js` already turns
  datalabels ON by default for every bar chart
  (`Chart.overrides.bar.plugins.datalabels`) - these four were opting
  out individually, so simply not opting out any more was enough
  (kept a `formatter` that hides the zero-value case, matching the
  global default's own convention).
- `tests/test_painting_blasting_output.py` (new, 7 cases) - covers
  `build_blasting_output_trend()`'s period-union merge, the total sum,
  and that a period present on only one side still appears with a
  zero entry for the other.
- Verified against the real workbook (same DPR stand-in technique as
  the Bay chart above): real weekly totals for both bars, the combined
  total, and the default 20-of-24-week window all confirmed correct;
  the From/To selects confirmed re-narrowing the chart live, and both
  the metric (Spools/Surface Area) and granularity (Day/Week/Month)
  toggles confirmed correctly resetting the range to the new period
  list's last 20 - via the same scratch-only auth-guard-stripped local
  copy as before, never the real `website/` files.
- `bay_output_trend` and `blasting_output_trend` both still need the
  next "Sync from Google Drive" run to appear with real data on the
  live site - the person noted the Bay chart was showing blank, which
  is expected until that next sync (no code issue).

### 2026-09-04 - Painting: "Output by Bay" chart

Asked: "Did you see something related to Bay No. in the painting
file? I also want to show output based on Bay No. per day/week/month.
Better to show as a comparison." The Painting Weekly Plan's BAY NO
column was already being read into every spool record
(`src/painting/reader.py`/`normalize.py` - `bay_no`) but nothing
downstream ever consumed it. Confirmed against the real file
(2026-09-04): values are `BAY-4`, `Bay-4`, `BAY-6`, `BAY-6 ` (trailing
space), `Bay-6 `, `BAY-6 AUTO`, and `NA` (no bay assigned) - case and
whitespace variants of the same 3 real bays, only whitespace-trimmed
before this, not case-normalized.

Asked which layout to build (one new standalone chart vs. splitting
the existing 6 process charts vs. both) - chose the standalone option.

- `src/painting/summary.py`: added `_canonical_bay()` (upper-cases and
  trims, maps `NA`/blank to `None`) and stamped `bay_no` onto every
  merged record. Added `build_bay_output_trend()` - same per-
  day/week/month grouping as the existing `build_stage_output_trend()`,
  across the same 6 processes, just split by bay instead of totalled;
  a spool with no bay assigned is left out, same convention as every
  other not-applicable field in this module.
- `src/painting/pipeline.py`: bundle gained `bay_output_trend`.
- `website/painting.html` / `painting-data.js` / `painting-charts.js`:
  new "Output by Bay" section - its own process/metric/day-week-month
  selectors, one Chart.js dataset per bay so they compare side by side
  rather than sum.
- `tests/test_painting_bay_output.py` (new, 13 cases) - covers
  `_canonical_bay()`'s case/whitespace/NA handling and
  `build_bay_output_trend()`'s per-bay, per-period grouping.
- Verified against the real workbook (no DPR access locally, so a
  Fabrication-shaped stand-in was built from the already-published
  bundle's own `spools` for the merge step): canonical bays come out
  as `BAY-4` (1920), `BAY-6` (1847), `BAY-6 AUTO` (685), 578
  unassigned - matches the raw value counts exactly once case/
  whitespace variants are collapsed. Chart verified rendering with
  real weekly totals per bay across all 6 processes, and the process/
  metric/period toggles all confirmed switching correctly, via a
  scratch-only copy of the site with `auth-guard.js` stripped (never
  committed) served on localhost - the real `website/` files are
  untouched by that.
- Not yet reflected on the live site: `bay_output_trend` only appears
  once the next "Sync from Google Drive" run regenerates the Painting
  bundle, same as the Production fix below.

### 2026-09-03 - Painting department dashboard built; Production "Release for Painting"/PDQC backlog Rework-exclusion fix

**Painting dashboard, built from scratch.** Last remaining department
without a dashboard. Cross-references DPR RFP-done spools against the
Painting Weekly Plan workbook (`config/painting_settings.json` ->
`file_pattern: "*Painting Weekly Plan*.xlsx"`, since the exact filename
varies run to run), computing RFP -> Internal Blasting / External
Blasting / Primer -> next coat (or PDI Offer fallback) / PDI Offer ->
PDI Clearance stage gaps, against a 4-day ideal cycle. New package
`src/painting/` (`reader.py`, `normalize.py`, `summary.py`,
`pipeline.py`), `painting_main.py`, `website/painting.html` +
`painting-{config,data,kpi,charts,tables,app}.js`. Then an 8-point
correction round from the person, against real data:
1. A spool not found in the Painting Plan but already packed/
   dispatched per the DPR is excluded from "missing from plan" -
   `merge_spools()`'s `excluded_already_packed`.
2. Respect the workbook's own "NA" per-process applicability (Internal
   Blasting Reqd flag; External Blasting/Primer gated on `No.of Coats
   >= 1`) rather than averaging every spool into every process.
3. Process Output Over Time - spools/surface-area completed per
   day/week/month, per process (`build_stage_output_trend()`).
4. Pickling info surfaced (the alternative route for the 0-coats/no-
   paint group).
5/6/7. No.of Coats drives primer applicability (0 = no primer); a
   spool with External Blasting implies Primer should exist too
   (flagged as an anomaly if not, `external_blasted_no_primer`).
8. More insights: median cycle time by project and by material
   (`build_project_insight()` / `build_material_insight()`).
Later split the single Process Output chart (with a stage dropdown)
into 6 separate charts, one per process, and added a Projects-style
filter bar (multi-select/numeric-range/sort/Selection-Summary) to the
"All RFP-Done Spools" table.

**Production: "Release for Painting" backlog was 3x too high because
Rework spools weren't excluded.** Asked: "The Ready for Painting
Backlog has 73 spools beyond 30 days, but QC says some are Rework or
Hold. Check why and fix it." Cross-referenced the real
`Production Rework Data.xlsx` workbook (the ABSOLUTE-RULE-#1
authority for PDQC/RFP status, `src/rework_pdqc_rule.py`) against the
published backlog: 49 of the 73 "Beyond 30 Days" spools were actually
in Rework (real backlog = 24). Root cause: Rework forces PDQC/RFP
blank the same way an open Hold does, but only Hold spools were ever
excluded from the backlog charts (`src/production/backlog.py`) - a
Rework spool looked exactly like a genuine stuck-at-this-stage entry
at every downstream stage.
- `src/production/ageing.py`: `SpoolRecord` gained
  `rework_latest_status`, populated from `rework_pdqc_rule.py`'s
  `REWORK_LATEST_STATUS` alongside the existing `currently_on_hold`.
- `src/production/backlog.py`: exclude a record from a stage's backlog
  chart when `rework_latest_status == "Rework"` - **except at PDQC
  itself.** First shipped as a uniform exclusion across every stage;
  the person caught it: "why is PDQC beyond 30 zero now?" then gave a
  real example (offered ~83 days ago, still in Rework) that should
  have shown up there and didn't. Corrected same day: PDQC's own chart
  IS that spool's not-yet-resolved verdict, not an unrelated blocker
  the way Hold is - excluding it there was hiding exactly the spools
  the chart most needs to surface. The exclusion now only applies
  downstream of PDQC (Release for Painting, PDI Clearance, Packed) and
  to Welding Finish.
- `src/production/summary.py` / `pipeline.py`: added
  `build_rework_by_project_stage()`, mirroring the existing
  `build_hold_by_project_stage()`, so the excluded population is shown
  in its own chart rather than silently dropped.
- `website/production.html` / `production-{data,charts}.js`: new
  "Currently in Rework" section, same layout as the existing Hold one.
- `tests/test_production_rework_exclusion.py` (new, 10 cases) -
  includes the specific PDQC-exception regression case.
- Verified: the person re-ran the real pipeline after the fix and
  confirmed the RFP-side backlog was corrected; the PDQC-exception
  correction landed the same session, still awaiting the person's next
  "Sync from Google Drive" run to confirm on real data.

### 2026-08-16 - Sheet detection is now content-based, not name-based

The Line History Sheet crash-resilience fix from 2026-08-15 stopped the
pipeline from crashing when a workbook's internal sheet got renamed, but
didn't actually fix the underlying problem - the sheet was still being
silently skipped every run since, which (confirmed by inspecting the
live published data directly) was quietly degrading `Welding Finish`
for nearly the entire dataset, since its per-joint Line History data
source was unavailable and it was falling through to a much cruder
fallback rule for almost every spool.

Asked: "why is the process searching for Sheet2 and why not just
consider the data in Line History sheet file? It can be named to any
sheet." Redesigned `ExcelReader._read_excel_sheet_or_none()`
(`src/reader.py`) to stop trusting the configured sheet name as
anything more than a first guess: when a caller passes
`standardize_key` + `required_columns`, every sheet in the workbook is
cheaply scanned (header row only, `nrows=0`) and run through the exact
same `standardize_columns()` / `column_mapping.json` machinery the real
read uses later - so a known raw-header alias is handled automatically,
nothing duplicated. The first sheet whose standardized columns contain
everything required is read in full and used, whatever it's actually
named. Wired into all 4 optional readers (Line History, SIOP Planned
Spools, Rework, Material Handover), each with its own distinctive
required-columns marker. Verified against a synthetic file reproducing
the real failure exactly (two decoy sheets + the real data under a
completely different name) - correctly found and used the right sheet,
and correctly still fails gracefully when truly nothing matches.

The person no longer needs to keep `config/settings.json`'s configured
sheet names in sync with whatever their export tool calls them this
month - only the FILE name pattern still needs to stay recognizable.

### 2026-08-15 - Welding Finish unified across both dashboards; pipeline crash resilience; this file

**Cross-dashboard number mismatch (the main fix this session).** The
person compared the Projects dashboard's Fabrication Line widget against
the Production dashboard's new Backlog charts and found the numbers for
Fit-Up/Welding/PDQC didn't match, sometimes by a lot. Root cause: the two
dashboards had always computed "is Welding done?" two different ways.
Projects used the DPR's own `First Welding` field (needs just the FIRST
joint welded). Production had its own `src/production/welding_finish.py`,
built back on 2026-07-30 specifically because the DPR's real completion
column was blank - it derives a stricter `Welding Finish` requiring
EVERY joint welded, with fallbacks through the Line History Sheet and
Welding DB. These were never reconciled; RFP/Painting/Packing matched
closely because those are single spool-level dates, not joint-level, so
the "first vs. last joint" ambiguity never applied to them.

Instructed: "the rules under Production pages are actual and Projects
numbers should have been updated as per that only." Fix:
- Moved `src/production/welding_finish.py` to shared `src/welding_finish.py`
  - both dashboards now import the identical function.
- `src/merge.py` (Projects' merge engine) gained `apply_welding_finish()`,
  called during `merge()` before the Rework PDQC override, writing a new
  `Welding Finish` column onto the master dataset. Deliberately uses the
  RAW (pre-rework-override) PDQC, matching what Production's own
  pipeline reads, for full consistency.
- `config/stages.json`: the "Welding" stage's `date_field` changed from
  `First Welding` to `Welding Finish`. `First Welding` itself is left
  computed and on the dataset unchanged, in case anything else still
  reads it - nothing for stage-gating does any more.
- `src/constants.py`: added `WELDING_FINISH = "Welding Finish"`.
- Verified against all 6 of `determine_welding_finish()`'s branches with
  synthetic data, re-ran the full 7-case Partial Fit-Up/Welding
  regression suite (unaffected, still passes), and confirmed Stage
  Ageing Summary / Stage Age calculations pick up the stricter field
  correctly downstream.

**Pipeline crash resilience.** A GitHub Actions run of `production_main.py`
crashed entirely (`ValueError: Worksheet named 'Sheet2' not found`) because
that month's Line History Sheet had been re-exported with a renamed
internal sheet, and the file-not-found path was the only failure mode
that had ever been handled gracefully for the 4 "optional" readers
(Line History, SIOP Planned Spools, Rework, Material Handover). Added
`ExcelReader._read_excel_sheet_or_none()` (`src/reader.py`) - wraps the
actual `pd.read_excel()` call, and on any failure logs the sheet names
actually found in the file (a direct diagnostic) and returns `None`
instead of raising, so the affected FILE is skipped rather than crashing
the entire pipeline. Wired into all 4 readers. Verified with a
synthetic wrong-sheet-name file - confirmed no crash, and confirmed the
warning message correctly surfaces the real sheet names.

**Data label / gridline chart fixes** (from screenshots the person sent
of doubled/overlapping label text). Root cause: `chartTheme.js`'s
existing `spoolGradientBars` plugin (bar shadow effect) used the plural
`beforeDatasetsDraw`/`afterDatasetsDraw` hooks for its shadow save/restore,
which only avoided colliding with the newer `chartjs-plugin-datalabels`
plugin by accident of registration order - once datalabels was added,
every label got drawn while the shadow was still active, producing
ghosted double text. Fixed by moving the shadow save/restore to the
SINGULAR `beforeDatasetDraw`/`afterDatasetDraw` hooks (once per dataset,
guaranteed to complete before the plural "after all datasets" phase
where datalabels draws) - not order-dependent any more. Also fixed a
separate, unrelated bug in the same file: the original datalabels setup
used `Chart.defaults.set("bar", {...})` trying to scope labels to bar
charts only - this silently did nothing, since Chart.js v4 keeps
per-chart-type defaults in a completely different object,
`Chart.overrides[type]`, not under `Chart.defaults`. Fixed to merge into
`Chart.overrides.bar.plugins.datalabels` directly. Also removed
remaining Y-axis gridlines from every bar chart across all 4 dashboards
(18 occurrences across 6 JS files) - line/curve charts (S-curve,
Rework Rate Over Time) deliberately left alone, gridlines still help
read a trend line's value at a glance.

**This file created.** See "For Claude" section above for how to keep it
updated.

### 2026-08-16 - Welder Performance section + auto-filled downloadable summaries (Quality dashboard)

Asked for two things: (1) automate the "Weld Reject Rate - Pipe"
summary sheet in his Welder Performance Record workbook from its raw
data sheet, add charts for it, and a download button in the Quality
section; (2) add a download button in the Quality section for the
Production Rework data + its "Compare Rework Status Monthly" /
"Rework Type Monthly" summaries, auto-filled from the SAME Rework
Data workbook the Quality dashboard already reads (no new source for
that one). Both new/changed data sources confirmed as recurring
Drive-synced inputs (latest-file-wins, like the rest of the
pipeline), and both download buttons regenerate live from whatever
data is currently loaded on the page (client-side, via the vendored
SheetJS build) rather than serving a static cached file.

New source - Welder Performance Record workbook (data/upload/
quality/*Welder*Performance*.xlsx, "Welder Performance - Pipe"
sheet): config/settings.json + config/column_mapping.json gain a
`welder_performance` entry; src/reader.py -> read_welder_performance()
(multi-file, transactional concat + exact-dup drop, same contract as
read_rework()); src/utils.py -> normalize_month_name()/MONTH_ORDER
(the raw sheet has no year field, so months are bucketed by bare
calendar name, Jan-Dec order - same limitation his own manual sheet
had). New src/quality/welder_performance.py recomputes his 5 manual
summary blocks (Month Wise NDT Length, Month Wise Joint, Project
Wise, Type of Defect, Welding Process) straight from the raw data -
verified against his real uploaded file, reproduces his manual
numbers exactly (e.g. January: 648 total / 635 accept / 13 reject
joints, defect/process breakdowns all matched). Optional/best-effort:
a missing file just hides the new Welder Performance section.

Rework export - src/quality/summary.py gains build_rework_status_
monthly() (Year-Month, not bare month name - the live workbook spans
multiple years, unlike his one-year manual sheet, so bare "April"
would otherwise conflate every year's April) and build_rework_type_
monthly(), which classifies each Rework row into his 7 template
categories (Punching/Orientation/Dimension/Visual/Damage Material-
Bend/Wrong Material/Incomplete) by keyword-matching the free-text QC
Observation column, per his explicit instruction - flagged to him
that real shop-floor remarks are messy enough that a large share
lands in a catch-all "Other" bucket rather than force a bad match;
the keyword lists (REWORK_TYPE_CATEGORIES) are meant to be tuned
against his real data once he's reviewed it. Verified against his
real uploaded Production_Final_Dimension file's "Projetc Name" sheet
(mapped to the standard Rework Data column names) - reproduces his
manual April total (1,585) exactly.

Both wired into src/quality/pipeline.py's existing bundle (rework_
export + welder_performance keys) - no new pipeline/workflow needed,
quality_main.py already runs on every Drive sync.

Website (website/quality.html, quality-data.js, quality-config.js,
quality-charts.js, quality.css): new "Welder Performance" section (5
charts: month-wise joint reject bar, month-wise NDT-length-reject %
line, project-wise reject % bar, defect-type pie, process-wise
rejected-joints bar) that stays hidden when the source workbook isn't
in the current bundle; a "Download Welder Performance Record" button
next to it and a "Download Production Rework Data" button on the
Overview section header - both client-side exports via the vendored
SheetJS build (website/vendor/xlsx.core.min.js, same one Production's
Backlog export buttons already use), 2 sheets each (raw data + a
multi-block summary sheet recreating the person's manual layout).
Added .btn-export to quality.css (previously only in production.css,
which quality.html doesn't load).

Not yet done / open for him to confirm: the Rework Type keyword
categories above should be reviewed against his real, larger Rework
Data workbook (only tested against a ~1,800-row 1-month sample) -
the "Other" bucket size there will show whether the categories need
adjusting.

### 2026-08-17 - Welder Performance: DPR-matched project labels + secondary-axis month chart

Two fixes on the Welder Performance section added yesterday, both
per his review of the live charts:

1. "Project Wise Reject %" was grouping by the raw "Project Name"
   column, which is really a hand-entered Project Code and
   inconsistent (e.g. "NE-VB" vs "NE- VB" showed as two separate
   bars). src/quality/welder_performance.py -> build_project_wise_
   summary() now takes the same DPR (Fabrication workbook) Project
   Code -> Project Name lookup the Rework charts already use
   (sources.project_names), normalizes each raw value (whitespace/
   hyphen-spacing/case only - verified "NE-VB" and "NE- VB" now
   merge into one bar) and resolves the DPR Project Name for
   display. Deliberately does NOT fuzzy-guess beyond that (e.g.
   won't merge "NE-VE" into "NE-VB") since a wrong guess would
   silently combine two different projects' reject rates - anything
   that doesn't match a known DPR code keeps its own bar (code only)
   and logs a warning so it can be fixed at the source. Chart label
   now matches the Project Progress chart's "Name on top / (Code)
   below" style - ported website/js/charts.js's twoPartYLabelsPlugin
   into quality-charts.js (duplicated, not shared - the two
   dashboards don't share a JS bundle).

2. "Month Wise Joint Reject Rate" plotted Total NDT Joints and
   Rejected Joints as two same-axis bars, which made the reject bar
   nearly invisible next to the much larger total. Rejected Joints
   is now a line on a secondary (right-hand) y-axis instead.

Bumped quality.html's cache-busting query strings for quality-
config.js and quality-charts.js (?v=20260817) - see the 2026-08-16
entry above for why this matters.

### 2026-08-17 (cont'd) - Project Master workbook (Code -> Name lookup) + corrected Welder Performance project matching

Turned out the "Project Wise Reject %" fix earlier today matched the
wrong direction: the Welder Performance file's raw "Project Name"
column holds an informal NAME ("Vogt-CB", "NE-Legend"), not a
Project Code as first assumed - confirmed once he shared his real
Project Master workbook (Project Code + Project Name, 70 rows). Also
caught that several Project Names in the master are shared by
multiple Project Codes (e.g. "TNS Duplex 4" across 4 codes) - normal
for multiple PO line items under one named project, not a data error.

New source - Project Master workbook (data/upload/projects/
*Project*Master*.xlsx, hand-maintained, updated "from time to time"
per the person - config/settings.json -> input_files.project_master):
src/reader.py -> read_project_master() (multi-file latest-wins per
Project Code, same contract as read_fabrication()); wired into
src/quality/reader.py, where it's merged on top of the existing
DPR-derived Project Code -> Name lookup, Project Master winning any
conflict (it's the one he directly maintains and keeps current for
projects that have aged out of the DPR export) - this same merged
lookup already feeds the Rework charts, so no separate change needed
there.

src/quality/welder_performance.py -> build_project_wise_summary()
rewritten to match by NAME (normalize + look up against the master's
Project Names) instead of by Code. Verified against his real files:
6 of 13 raw project values now resolve cleanly (NE-Delta, NE-Legend,
NE-Gregory, Tilenga, Vogt-CB, Vogt-FP); the other 7 (NE-VB/NE- VB,
NE-FF, NE-VE, VO-BISION, Vogt-Bision, VPI-CB, VPI-FP) don't match
anything in the master and are logged by name so he can confirm
whether each is a typo to fix or a project to add - not auto-guessed,
per the same "don't silently merge" reasoning as the Code-matching
attempt this morning. Also handles the "one Name, several Codes"
case (groups by Name, shows no single Code, logged separately from
the "no match at all" case).

Along the way, fixed a normalization bug from this morning's first
attempt (_normalize_project_key kept hyphens as literal hyphens
instead of treating them as word separators, so "NE-Legend" never
matched "NE Legend") and a pandas quirk where an unmatched group's
None values were coming out as float NaN instead of null in the JSON
bundle.

### 2026-08-17 (cont'd) - PDQC override: blank PDQC when not yet cleared by QC

The Rework PDQC override (added 2026-08-10) always set a spool's
PDQC to the later of (existing PDQC, latest Prod Offer Date in the
Rework Data workbook) - regardless of what that latest offer event's
Final Status actually said. The person flagged a gap in his own
original rule: he'd meant for that override to only apply when the
spool was actually cleared by QC, and forgot to say so at the time.

src/merge.py -> apply_rework_pdqc_override() now branches on the
Final Status of whichever row has the latest Prod Offer Date for a
spool (same "always take the latest-dated row's status" rule as
Rework Latest Status, confirmed 2026-08-10):

  - Accept (cleared): unchanged behavior - PDQC becomes the later of
    (existing, latest offer date), never moves backwards.
  - Anything else (Rework, or an "Other" like "Project hold") - NOT
    cleared: PDQC is forced BLANK, even overwriting an existing PDQC
    value from DPR/Line History - a stale earlier PDQC would
    otherwise overstate progress once the latest QC event says the
    spool is back in rework.

A spool not covered by the Rework Data workbook at all keeps its
existing PDQC untouched, same as before - confirmed with the person
this rule is only for spools the rework file has an opinion on. If
the workbook is ever missing its Final Status column entirely (he
confirmed he'll keep it populated, and will flag it if that ever
changes), this falls back to the pre-2026-08-17 unconditional
"later of the two" behavior rather than blanking every matched
spool's PDQC on a missing-column edge case - logged clearly either
way.

Verified with synthetic cases covering every branch: bump-forward,
protect-existing-later-date, set-from-blank, blank-on-not-cleared
(even overwriting an existing PDQC), unmatched-spool-untouched, and
the missing-Final-Status fallback - all behaved exactly as intended.

Expected downstream effect (per the person, and consistent with how
PDQC/RFP feed Ageing): average PDQC age will go up (spools that were
wrongly counted as QC-cleared now correctly show as still pending)
and average RFP age will go down, since fewer spools are wrongly
past the PDQC gate.

### 2026-08-17 (cont'd) - "Project Wise Reject %" reported blank + defensive hardening

Reported the "Project Wise Reject %" chart rendering completely
blank (card title/subtitle visible, canvas empty). Extensively
tested the exact chart config against his real pipeline-computed
data (14 project rows, all valid) using the real vendored Chart.js
4.5.1 build plus the site's full theme/datalabels/gradient-bar
plugins - rendered correctly every time, no exceptions, no blank
canvas. Couldn't reproduce locally, so this is most likely the same
class of issue as the 2026-08-16 cache-busting bug (a stale
JS/HTML/data-bundle mismatch on his end) rather than a code defect.

Bumped quality-charts.js's cache-busting version again (?v=20260817c)
regardless, and hardened website/js/quality-charts.js so this class
of problem is diagnosable if it recurs: each of the 5 Welder
Performance charts now renders inside its own try/catch (one
throwing no longer silently blocks the rest from rendering, which an
uncaught exception earlier in the render() sequence would have
done), and an empty/missing-data case now logs a console.warn with
the actual data received instead of failing silently. Asked him to
check the browser console (F12) if this recurs after a hard refresh.

### 2026-08-18 - Project Wise Reject %: use the real Project Code column, not name-matching

Third attempt at this chart. Both earlier attempts guessed at the
wrong source column - the workbook actually has a genuine Project
Code column all along, just labeled "Job No" in the raw header
(values like "TJ/25-26/170" - exactly the Project Master's format).
Confirmed against his real file: all 9 distinct Job No values match
a Project Master entry exactly, no typos at all - unlike the
"Project Name" column, which was hand-typed and inconsistent (the
source of both previous attempts' problems).

src/quality/welder_performance.py -> build_project_wise_summary()
rewritten again: groups by the Job No/Project Code column directly,
exact lookup only against the Project Code -> Name master (no
normalization, no fuzzy matching, no name-based reverse lookup -
all of that machinery, including _normalize_project_key(), removed
entirely as unnecessary). The workbook's "Project Name" column is no
longer read for this chart at all, per his explicit instruction.
Verified against his real files: all 9 projects now resolve cleanly
with zero unmatched codes (NE Legend, NE Gregory, VOGT CB, NE
Vicksburg, NE Delta, NE Franklin Farms, VOGT FP, Tilenga, VOGT
Bison) - a big improvement over the previous name-matching attempt's
6-of-13 resolved with several typo'd/unmatched bars.

### 2026-08-18 - Absolute Rules doc + Rework PDQC rule now applies everywhere

Diagnosed a real mismatch the person reported: Projects page showed
~400 spools "Ready for Painting", Production page showed 500+ for
what should be the same population. Root cause: the Rework PDQC rule
(latest Rework Data offer event overrides PDQC; blanked entirely if
not cleared - added 2026-08-10, corrected 2026-08-17) only ever
existed in src/merge.py, used by the Projects pipeline (main.py).
The Production pipeline (production_main.py -> src/production/
reader.py) read PDQC straight off the raw DPR sheet with zero
knowledge of the Rework Data workbook - so a spool still under
rework could count as "PDQC done" there while correctly showing as
not-yet-PDQC'd on Projects.

Per the person, in his own words: "Rework rule is absolute primary
... Same rule needs to be applied to everywhere." Two things done:

1. New docs/absolute-rules.md - a permanent, cross-dashboard rules
   document (distinct from docs/decision_log.md, which stays scoped
   to single-pipeline decisions). Every future Claude session must
   read this before touching PDQC or adding a new pipeline. Rule 1
   is this PDQC rule, in full.

2. Extracted the rule's entire implementation out of src/merge.py
   into a new shared module, src/rework_pdqc_rule.py ->
   apply_rework_pdqc_rule() - the single implementation every
   pipeline must call. src/merge.py -> MergeEngine.apply_rework_
   pdqc_override() is now a thin wrapper around it (verified
   byte-for-byte identical behavior against the same test cases used
   when the rule was first built - no regression). src/production/
   reader.py now also reads the Rework Data workbook (optional,
   same contract as Line History/SIOP), and src/production/
   pipeline.py -> run() calls the shared function on sources.
   fabrication's PDQC column immediately after load_sources(),
   before any stage/backlog/ageing computation reads it - so
   current_stage, the backlog charts, and ageing on the Production
   dashboard all now agree with the Projects dashboard on which
   spools are actually PDQC-cleared.

Verified the shared function directly and via the merge.py wrapper
against the full set of branch cases (bump-forward, protect-later-
existing, set-from-blank, blank-on-not-cleared, unmatched-untouched,
missing-Final-Status-column fallback) - all correct, matching the
original 2026-08-17 test results exactly. Could not run production_
main.py fully end-to-end in this environment (no real DPR/Weekly
Planning sample file available here) - recommend running it for real
after applying this and spot-checking a few spools that were
previously miscounted.

### 2026-08-19 - Absolute Rule #2: Hold is not Rework (PDQC/RFP anchoring)

Following up on Rule #1 (2026-08-17/18: PDQC blanked for spools not
cleared by QC), the person reported that this was inflating the
PDQC-stuck count on both dashboards for spools that were only on
administrative Hold, not genuine rework - "Production says a Hold
should not affect their ageing, QC says Hold should not affect
their ageing." Per his explicit instruction, added as Absolute Rule
#2 in docs/absolute-rules.md, implemented in the same shared
src/rework_pdqc_rule.py -> apply_rework_pdqc_rule() that implements
Rule #1, so both Projects and Production pick it up automatically
with no new call sites needed.

The Rework Data workbook's Final Status column maps to exactly 3
categories now (given by the person, his exact 6 raw text values):
Accept -> Accept; Rework, Rework/same RW, Not found, SPOOL DELETED
-> Rework; Project hold -> Hold (new). Any unrecognized value
defaults conservatively to Rework and logs a warning, rather than
being silently assumed Accept or Hold.

For a Hold-classified spool: PDQC is anchored to the EARLIEST offer
date it was ever seen on Hold (not the eventual Accept date,
however long the hold lasted) - later of that anchor vs. existing
DPR PDQC. RFP is set to the anchor + a standard 4-working-day gap
(STANDARD_PDQC_TO_RFP_WORKING_DAYS, derived from config/production_
rules.json's target_days table, confirmed uniform across all 6
categories as of today - flagged in code as needing a manual update
if that ever stops being true) rather than the true RFP date, which
would otherwise still carry almost the entire hold-caused delay.
Verified against the person's own worked example (offered 1 Aug,
held, cleared 11 Aug) exactly: PDQC anchors to 1 Aug, not 11 Aug.

Persistent memory: since a Hold row can be edited in place to Accept
(no new row added), the fact a spool was ever on Hold can vanish
from the workbook once resolved. Added state/hold_tracking.json,
committed by every pipeline run (.github/workflows/drive-sync.yml's
git add step updated to include state/) - loses this memory and
silently breaks Rule #2 if that ever stops being committed. A spool
that re-enters Hold after being previously resolved (an ambiguous
pattern the person said shouldn't normally happen) is NOT
auto-re-anchored - it's flagged via a new Exceptions tab entry
(src/summary.py -> generate_exceptions(), type "rework_hold_reentry")
per his explicit instruction to review and fix the source file by
hand rather than have the system guess.

Verified extensively with synthetic multi-run scenarios simulating
real GitHub Actions runs across time: fresh Hold detected while
still on hold (PDQC/RFP correctly anchored); resolution to Accept in
a later run via the SAME row edited in place (anchor correctly
preserved, not reset to the Accept date); full 6-value status
mapping; re-entering Hold after resolution (correctly flagged as an
exception, not silently re-anchored, verified it flows all the way
through to generate_exceptions()'s output); and a full mixed-batch
regression against every existing Rule #1 branch (bump-forward,
protect-later-existing, set-from-blank, blank-on-not-cleared,
unmatched-untouched) alongside the new Hold case in the same run,
confirming zero regression.

Could not run this against the person's real, larger Rework Data
workbook in this environment (only synthetic test data available
here) - recommended he run the real pipelines and spot-check a few
Hold-affected spools, and watch the Exceptions tab for any
rework_hold_reentry entries after the first run.

### 2026-08-20 - Drive-sync interval back to hourly; new "reversed stage dates" exception check

Changed .github/workflows/drive-sync.yml's cron schedule from every
15 minutes back to hourly ("0 * * * *"), per the person's request.

Separately, the person reported the Production dashboard's "Stage-
wise Ageing by Category" chart showing a HIGHER average actual
day-count for PDQC than for RFP in some categories - structurally
backwards, since RFP requires PDQC to have happened first. Confirmed
this could NOT be caused by the Rework PDQC/RFP rule
(src/rework_pdqc_rule.py) - verified directly that rule always sets
RFP to at least PDQC + 4 working days for any spool it touches, so
it can't invert the two for an individual spool. Also confirmed
Rule #1 (added 2026-08-17/18) has run successfully many times on the
Production pipeline since - the person confirmed this directly - and
verified separately that when it does run, it correctly wipes a
stale PDQC date for a spool that's since bounced back into active
rework, which would otherwise be the classic mechanism for exactly
this kind of inversion (an old PDQC date counted in that stage's
average while the spool never actually reached RFP for real).

Found the actual gap instead: the existing Exceptions check
(src/summary.py -> _out_of_order_stages()) only catches a LATER
stage being unexpectedly filled while an EARLIER one is still blank
- it says nothing about two stages that are BOTH filled but land in
the wrong chronological order relative to each other (e.g. an RFP
date earlier than the same spool's PDQC date). Those sail through
completely undetected today, since by the time both are filled,
Current Stage has already moved past both and there's nothing left
for that check to flag.

Added a new check, _reversed_stage_pairs(), covering every
consecutive pair in the stage list (not just PDQC/RFP - Fit-Up/
Welding, PDQC/RFP, RFP/PDI, etc.) - if both dates are present and
the later stage's date is earlier than the earlier stage's, it's now
surfaced on the Projects dashboard's Exceptions tab as a new
"reversed_stage_dates" exception type, naming the exact stage pair
and both dates. Verified it correctly fires on a synthetic PDQC-
after-RFP spool and produces zero false positives on a normal,
correctly-ordered one.

This surfaces the underlying data rather than guessing at or
silently "fixing" it - consistent with how Rework Type/Project
Master mismatches have been handled throughout this project.
Recommended the person run the pipeline and check the Exceptions
tab for any reversed_stage_dates entries - if there are real ones,
that will name the exact spools responsible for the chart anomaly he
reported, which he can then trace back to the source DPR/Rework data.

### 2026-08-20 (cont'd) - Fixed the actual chart: exclude untrustworthy spools from a stage's average

Following up on the reversed_stage_dates Exceptions check added
earlier today - the person's specific example (Under Painting
2026-05-29 -> Packing 2025-06-02) turned out to be a real 11-month
reversal, confirmed by him after re-reading the years (he'd initially
misread it as a normal 4-day gap). So the check itself is correctly
catching genuine data problems, not false-flagging normal backward-
cycling.

For the actual chart fix ("Stage-wise Ageing by Category" showing
PDQC's average higher than RFP's) - considered and rejected silently
"correcting" the bad dates (no way to know what the true date should
have been). Instead, src/production/summary.py gains
_trustworthy_actual_days(): for each spool, walks its own
stage_actual_days in TRACKED_STAGES order: if a stage's value is
LESS than an earlier tracked stage's own raw value (i.e. a date
reversal, same underlying condition the new Exceptions check
catches, computed independently here since Production doesn't use
the Projects pipeline's exception logic), that stage's value is
excluded from THAT STAGE'S average only - not from other stages, and
the underlying raw stage_actual_days/dates are untouched everywhere
else (current_stage, ageing, exports). build_stage_ageing() now
builds each stage's average from this filtered/trustworthy view
instead of the raw one.

Verified with a synthetic mixed case (one normal spool, one with a
genuine PDQC>RFP reversal): the reversal is correctly excluded from
RFP's average specifically (reached_count drops from 2 to 1 for that
stage), while PDQC's own average is untouched (nothing wrong with
its own value relative to earlier stages).

Important honest caveat, explained to the person: this guarantees
the averages are built only from internally-consistent (possible)
data - it does NOT mathematically guarantee PDQC's average will
always compute lower than RFP's forever, since the two are now
legitimately computed over slightly different trustworthy
sub-populations (a spool excluded from RFP's average for being
untrustworthy there may still validly count toward PDQC's). It
should substantially shrink or eliminate the inversion to the extent
it was driven by corrupted/reversed dates, which was the reported
symptom - but any small residual gap after this fix reflects genuine
sampling variance across real data, not a remaining calculation bug.

### 2026-08-20 (cont'd) - Packing & Dispatch backfill: flipped to DPR-wins

Root cause of the earlier "my DPR correction isn't showing up"
report: PDI/Packing/Dispatch were being unconditionally overwritten
by the separate Packing & Dispatch workbook (data/upload/packing/)
whenever it had ANY value for a spool - even if DPR's own value had
just been corrected. The person, in his own words: "In case if any
spool does not have PDI/Packing/Dispatch date in DPR file, then only
it looks at Packing folder file. Otherwise do not look."

src/merge.py -> MergeEngine.apply_packing_dates() flipped: DPR's own
PDI/Packing/Dispatch value now wins whenever present - the Packing &
Dispatch workbook is only consulted to fill in a spool's date when
DPR's own field is blank, never to overwrite an existing DPR value.
Verified with 3 cases: DPR-has-value + packing-workbook-has-different-
value -> DPR value kept unchanged; DPR-blank + packing-workbook-has-
value -> filled in; both blank -> stays blank. All correct.

### 2026-08-20 (cont'd) - Rework rule now also blanks RFP; new "Holds & Reworks" strip

The person shared a real Production Backlog export: 232 of 447 rows
(52%) counted as "stuck at PDQC" actually had PDQC blank but a
downstream date (RFP/PDI/Packed) already filled - spools that had
genuinely completed the full journey once, then got sent back into
rework, with only PDQC getting blanked (the original Rule 1 scope)
while their stale downstream dates from the previous pass stayed in
place. This both misrepresented "where" these spools actually are
and badly inflated the Production Backlog chart's overdue-day
figures, since the backlog calculation anchors to the spool's
original (now very old) Welding Finish date.

Proposed blanking every downstream stage (RFP/PDI/Packed) when a
spool re-enters genuine Rework. The person's actual instruction was
narrower: "if the spool has already been PDI cleared, that means its
rework has already been cleared... blank only PDQC and RFP dates for
Rework Spools" - he'll correct stale entries in the Rework Data
workbook directly rather than have the pipeline guess at PDI/Packed.
He's also flagged wanting a different overall approach to Rework
handling in a future session - this is the interim fix.

src/rework_pdqc_rule.py -> apply_rework_pdqc_rule(): the "not
cleared" (Rework) branch now blanks RFP alongside PDQC (previously
PDQC only); PDI Clearance and Packed are untouched by this rule, in
any branch. Verified with the exact real-world shape from his export
(PDQC blank, RFP/PDI already filled, Rework status) plus a full
regression against every existing branch (Accept bump-forward,
protect-later-existing, set-from-blank, Hold-anchoring) - all
correct, matching prior test results exactly except for the new RFP-
blanking behavior on Rework specifically.

Also finally built the "Holds & Reworks" reconciliation strip on the
Fabrication Line (Projects dashboard) that was requested earlier in
this project and got sidetracked into the Rework/Hold rule work -
src/summary.py -> generate_dashboard_summary() now includes a
"rework_quantum" count (spools whose REWORK_LATEST_STATUS is
currently Rework or Hold), rendered by website/js/fabline.js as a
small strip under the bottleneck note (hidden entirely when both
counts are zero) - website/dashboard.html and website/css/styles.css
updated to match.

### 2026-08-20 (cont'd) - Stale Rework status now an override, not just a scoping choice

The person reported still seeing PDI-cleared spools in the
Production PDQC Backlog chart after the earlier RFP-blanking fix.
Root cause: that fix used his "PDI cleared means rework is already
cleared" reasoning only to decide what NOT to blank (PDI/Packed),
not as an actual condition to skip blanking PDQC/RFP in the first
place. Since "current stage" is always the first blank stage in
order, a spool with PDQC freshly blanked but PDI/Packed still filled
would permanently register as "stuck at PDQC" no matter what -
exactly the spools he was still seeing.

Fixed properly this time: src/rework_pdqc_rule.py -> apply_rework_
pdqc_rule() now checks, for any spool whose latest status is Rework,
whether it already has a PDI Clearance or Packed date on record - if
so, PDQC/RFP are left completely untouched (not blanked at all), and
the spool is flagged via a new REWORK_STALE_STATUS_EXCEPTION column,
surfaced on the Projects dashboard's Exceptions tab as a new
"rework_status_stale" type (src/summary.py -> generate_exceptions()),
so the person can find and correct the stale Rework Data workbook
entry directly, same workflow as the earlier rework_hold_reentry
exception.

Verified: a spool with PDI already cleared, and a separate one with
Packed already filled, both correctly keep their existing PDQC/RFP
untouched and get flagged; a genuine Rework spool with nothing
downstream filled still gets blanked exactly as before. Full
regression against every existing branch (Accept, Hold, plain
Rework, Hold exceptions) re-run and confirmed unchanged.

### 2026-08-21/22 - Hold ledger replaces Rule 2's anchoring; Hold excluded from every backlog chart

The person's own idea, worked through with him step by step before
building: since Hold spools were being anchored to a fake "done
almost immediately" PDQC/RFP date (the 2026-08-19 Rule 2), a future
run couldn't tell how many real WORKING days a spool had actually
spent on Hold - and there was no way to handle a Hold that happened
AFTER RFP (during Under Painting) at all, since the anchor approach
only ever touched PDQC/RFP.

Replaced with a persistent Hold ledger (new src/hold_ledger.py,
still state/hold_tracking.json - only the schema changed, with a
migration for the old single-anchor format): every spool's real Hold
start/removal dates are recorded as a list of periods (any number of
them - re-entering Hold after a previous resolution is no longer an
ambiguous case, just another period). PDQC/RFP are no longer faked -
a Hold spool gets the same blank-until-cleared treatment as a
genuine Rework spool (src/rework_pdqc_rule.py rewritten accordingly,
new CURRENTLY_ON_HOLD column). Every ageing calculation that has an
age window overlapping a Hold period - Total Age and Stage Age on
the Projects dashboard (src/ageing.py), current-age-vs-target and
per-stage actual days on Production (src/production/ageing.py) -
subtracts the WORKING days held from that window
(hold_ledger.working_days_held_between(), same weekend/holiday
calendar as everywhere else). This is a plain date-overlap check, so
a post-RFP Hold correctly reduces Under Painting's stage age the
same way a pre-RFP Hold reduces Total Age or PDQC's window - verified
directly against a synthetic case matching his post-RFP scenario.

Also per his explicit follow-up request: "The hold spools should not
be visible as backlog at any stage" - a spool with an open Hold
right now (CURRENTLY_ON_HOLD) is excluded entirely from
src/production/backlog.py's charts and from src/summary.py's
current_stage_distribution on the Projects dashboard. They get their
own dedicated chart instead - "Project wise stage wise current Hold
quantity", his words - new build_hold_by_project_stage() in both
src/summary.py and src/production/summary.py, a {project: {stage:
count}} cross-tab, rendered as a stacked bar on both dashboards
(website/js/fabline.js for Projects, website/js/production-charts.js
for Production - new HTML sections in website/dashboard.html and
website/production.html).

The old rework_hold_reentry exception type no longer applies (multiple
Hold periods are handled natively now) - the narrower case still
worth flagging (an open Hold jumping straight to Rework with no
Accept in between, which the ledger genuinely can't resolve on its
own) is now rework_hold_ambiguous, same Exceptions tab.

Files changed: src/hold_ledger.py (new), src/rework_pdqc_rule.py
(Hold anchoring removed, ledger wired in), src/ageing.py,
src/production/ageing.py, src/production/backlog.py, src/summary.py,
src/production/summary.py, src/production/pipeline.py,
website/js/fabline.js, website/js/production-charts.js,
website/js/production-data.js, website/dashboard.html,
website/production.html, docs/absolute-rules.md (Rule 2 rewritten,
old anchoring approach kept as collapsed history for context).

Tests: new tests/test_hold_ledger.py (9), tests/test_rework_pdqc_
rule.py (6, direct Hold-behavior coverage - old anchor-specific
tests removed since that code path no longer exists),
tests/test_ageing_hold.py (4), tests/test_production_ageing_hold.py
(5, including the post-RFP/Under Painting case specifically),
tests/test_production_hold_summary.py (4), tests/test_summary_hold.py
(4) - 32 new tests, all passing. Full existing suite re-run
(168 passing / 23 failing) and cross-checked against a completely
untouched copy of the repo at the same "today" - the 23 failures are
pre-existing, date-dependent flakiness unrelated to this change (a
handful of tests hardcode "N calendar days ago = N working days",
which only holds depending which weekday the suite happens to run
on) - confirmed identical failure list on the pristine repo, so
nothing in this session introduced a regression.

Not verified against his real Excel data (none was available this
session) - worth a careful first-run check, especially: (1) that
state/hold_tracking.json's legacy entries migrate cleanly (a resolved
legacy Hold gets zero retroactive day-credit, by design - see
hold_ledger.py's docstring), and (2) the new Hold charts on both
dashboards render sensibly against his actual current Hold spools.

### 2026-08-24 - Bug fix: same-date offer ties in the Rework Data workbook were keeping the wrong row

Found while investigating a specific spool the person flagged (Drawing
2-V17565-PIND-0092 / Spool V17565-PIND-0092-01, "this spool is already
accepted, then why is it appearing" in PDQC Backlog): its Rework Data
history had a Rework row and an Accept row both dated the exact same
day (2026-06-25), identical QC Observation text - QC had appended the
Accept row after review without back-dating it to a later date.

src/rework_pdqc_rule.py's "latest offer event" selection used
groupby(COMPOSITE_KEY)[REWORK_OFFER_DATE].idxmax() - on a tie, idxmax()
silently keeps whichever row comes FIRST in the workbook, not whichever
was entered LAST. Since QC's real final answer for a spool is always
the later-entered row, this was blocking PDQC clearance for spools QC
had genuinely accepted, whenever a Rework/Hold row and its eventual
Accept happened to land on the same offer date.

Fixed: stable sort by Prod Offer Date, then take the LAST row per
composite key (kind="stable" preserves each tied group's original
sheet order) - so ties now correctly resolve to whichever row was
entered last, not whichever happened to be listed first.

Scope in the person's 2026-08-22 Rework Data workbook: 156 spools
across all projects were affected (153 wrongly blocked as Rework when
the true latest entry was Accept; 3 the other direction, wrongly shown
Accept when the true latest entry was a later Rework/Hold - also now
fixed). Of the 197 spools in his original PDQC Backlog export
specifically, 10 were misclassified this way (89 -> 79 genuine
Rework, 7 -> 17 correctly Accept once re-checked with the fix).

Files changed: src/rework_pdqc_rule.py (latest-offer-event selection
only - the rest of the Accept/Rework/Hold logic is unchanged).

Tests: tests/test_rework_pdqc_rule.py - two new tests
(test_same_date_tie_picks_the_later_sheet_row_not_the_first,
test_same_date_tie_reverse_order_also_picks_the_later_sheet_row,
covering both tie directions) using the person's real example. Full
suite re-run: 170 passing (up from 168 - the two new tests), same 23
pre-existing date-dependent failures as every prior session, unrelated
to this change.

Not re-verified against a fresh pipeline run with real output files
this session (no deployment access) - the person should re-run the
pipeline with this fix and the Rework Data workbook he already
supplied; the 17 "should now clear" spools in the corrected
PDQC_Backlog_Analysis are the ones to spot-check first.

### 2026-08-24 (later same day) - Query now maps to Hold, not Rework

Given by the person: "please note Query will also come under HOLD
category, so please amend accordingly." Previously an unrecognized
Final Status value (fell through to the conservative "treat as
Rework" default, with a warning logged). Added "QUERY": "Hold" to
_STATUS_MAP in src/rework_pdqc_rule.py - 2 spools in his current
Rework Data workbook were affected (both re-classified Rework ->
Hold; PDQC stays blank either way, only REWORK_LATEST_STATUS /
CURRENTLY_ON_HOLD / Hold-ledger tracking change).

Also cleaned up a dangling orphaned comment fragment left over from
the 2026-08-21 Hold-ledger rewrite (a leftover sentence referencing
the removed STANDARD_PDQC_TO_RFP_WORKING_DAYS constant, sitting
directly above _STATUS_MAP - harmless but confusing to read).

Tests: tests/test_rework_pdqc_rule.py - new
test_query_status_is_treated_as_hold. Full suite: 171 passing (up
from 170), same 23 pre-existing unrelated failures.

Separately, used the corrected pipeline logic (this Query fix +
2026-08-24's earlier same-date tie-break fix) to answer his direct
question - which spools are CURRENTLY Rework vs CURRENTLY Hold, from
his freshly-uploaded Production_Rework_Data.xlsx: 6,563 Accept, 159
Rework, 12 Hold (of 6,734 spools with any offer history). Delivered
as Currently_Rework_and_Hold_Spools_2026-08-24.xlsx (not a code
file - an analysis output, Project Name cross-referenced from the
2026-08-22 DPR upload since no fresh DPR was supplied this turn).

### 2026-08-24 (later still) - "Re insp due to RT" mapped to Rework

Follow-up to comparing QC's separate project-wise report
(Rework_Data_Project_Wise-24-08-2026.xlsx) against
Production_Rework_Data.xlsx: found 49 spools QC has flagged "Re insp
due to RT" (need radiography re-inspection) showing as Accept in the
pipeline, because that status doesn't exist anywhere in the Rework
Data workbook's Final Status column at all - QC tracks it in a
separate report that never reaches the file the pipeline reads.

Decided with the person: QC will start recording this directly in
Production_Rework_Data.xlsx's Final Status column going forward
("Re insp due to RT" - QC's own existing wording), and it should
count fully against PDQC ageing and stay visible on backlog, same as
any other unresolved QC item (NOT excluded from backlog / day-
subtracted from ageing the way Hold is).

Added "RE INSP DUE TO RT": "Rework" to _STATUS_MAP in
src/rework_pdqc_rule.py. Note: this value already fell through to
the conservative "unrecognized -> Rework" default, so this is mostly
a documentation/warning-suppression change, not a behavior change -
it makes the mapping explicit and stops the "unrecognized Final
Status" warning from firing every run once QC starts using this
value.

Tests: tests/test_rework_pdqc_rule.py - new
test_re_insp_due_to_rt_status_is_treated_as_rework. Full suite: 172
passing (up from 171), same 23 pre-existing unrelated failures.

Separately delivered (not a code file): QC_Report_vs_Pipeline_Gap_
Analysis_2026-08-24.xlsx, comparing QC's 134-spool project-wise
report against the pipeline's actual current-status logic - 54
spools showing Accept/Hold-stale in the pipeline that QC's report
says otherwise (49 RT-reinspection + 5 stale Hold), 1 spool entirely
missing from Production_Rework_Data.xlsx (Drawing
1-V17565-PIND-0093, Spool -02 - checked directly, not a matching
issue), 79 already consistent. The person should get QC's Production
Rework Data entry going forward to use "Re insp due to RT" literally
so this fix picks it up; the 54-spool "Gap - Shows Accept" sheet is
the list to have QC correct.

### 2026-08-26 - Material/Hold Status (Weekly Production Planning column BJ) now tracked; new "Hold & MNA by Project" chart

Given by the person, who spotted this himself ("Didn't you map Column
BJ 'Material/Hold Status'?"): the Weekly Production Planning
workbook's Master Planning Sheet has its own Hold/MNA (Material Not
Available) flag column that the pipeline never read at all - a
SEPARATE signal from the Rework Data workbook's Hold status, since a
spool can be Production-flagged Hold/MNA here without ever appearing
in the Rework workbook (this reflects material/scheduling status,
not QC inspection status). Raw values: "1. Confirm from Production"
(default/normal, 5,861 of 5,971 rows in his 2026-08-26 upload), "2.
MNA Spool" (37), "3. Hold Spool" (73). Also noticed a second, mostly
non-overlapping "Hold" Yes/No column (AT) in the same sheet (8 Yes) -
flagged as an FYI only, not acted on.

Added:
- config/column_mapping.json: raw header "Material/Hold Status" ->
  "Material Hold Status Raw"
- src/constants.py: MATERIAL_HOLD_STATUS_RAW / MATERIAL_HOLD_STATUS
- src/merge.py: apply_material_hold_status() normalizes the raw text
  to "Hold" / "MNA" / None, wired into MergeEngine.merge() right
  after the planning-sheet merge; new column added to the
  planning_columns whitelist
- src/summary.py: added to generate_master_spools()'s optional-field
  list (master_spools.json), and a new material_hold_by_project
  aggregation ({project: {"Hold": n, "MNA": n}}) in
  generate_dashboard_summary()
- website/js/tables.js + website/dashboard.html: new "Material Hold
  Status" column on the All Spools table (Hold in the critical-red
  age-chip style, MNA in warn-amber, matching existing color
  conventions)
- website/js/materialHold.js (new) + website/dashboard.html +
  website/js/app.js: new "Hold & MNA by Project" stacked-bar chart,
  placed directly below the Project S-Curve chart per the person's
  request - Projects dashboard only (he didn't ask for this on
  Production)

Tests: tests/test_material_hold_status.py (6, the normalization
logic), tests/test_material_hold_by_project.py (3, the chart
aggregation) - 9 new, all passing. Full suite: 181 passing (up from
172), same 23 pre-existing unrelated failures as every prior
session.

Not yet done: a mechanism to subtract MNA/Hold ageing days from
Production's ageing calculations (src/production/ageing.py) - the
person asked to be walked through the design options before this
gets built; see the conversation for that discussion, nothing
implemented yet.

### 2026-08-26 (later same day) - Remarks column removed, Material Hold Status filter added

Given by the person: "please add a filter option of Material Hold
Status column in the List... You can also remove the column named
Remarks from this list as it doesn't hold any importance."

website/dashboard.html + website/js/tables.js:
- Removed the "Remarks" column entirely from the All Spools table
  (both the <th> header and its DataTables column definition) -
  every column index after it shifted down by 1 accordingly (sort-by
  dropdown options, Material Hold Status's filter column index).
- Added a new "Material Hold Status" multi-select filter dropdown to
  the filter bar (same pattern as the existing Group/Material/Stage
  filters), wired to column index 20 (where Material Hold Status
  landed after Remarks's removal).
- Search placeholder text updated to drop the now-gone "remarks"
  mention.

Verified header count (21) matches column definition count (21)
exactly via a real HTML parser + regex extraction, both before and
after the edit - not just eyeballed.

Separately investigated why the person reported the Material Hold
Status column showing blank and the new chart not rendering: re-ran
the actual merge code (apply_material_hold_status(), same code
delivered earlier today) against his real uploaded Weekly Production
Planning file end-to-end in isolation - it correctly normalizes
flagged spools to Hold/MNA. Concluded the live dashboard he's
looking at most likely hasn't been regenerated with today's code yet
(the old bundle simply has no Material Hold Status / 
material_hold_by_project data to show) - asked him to confirm he's
redeployed AND re-run the pipeline since receiving today's earlier
zip.

### 2026-08-26 (later still) - Fixed: Hold & MNA chart bars rendering solid black

The person sent a screenshot: both Hold and MNA bars on the new
"Hold & MNA by Project" chart rendered solid black instead of
red/amber (chart WAS otherwise working correctly - confirms the
redeploy/rerun did happen and the underlying data was fine).

Root cause: website/js/materialHold.js set Chart.js's
backgroundColor to a raw CSS custom-property string
("var(--status-critical, #dc3545)"). That works fine for normal DOM/
CSS properties, but Chart.js draws onto an HTML5 Canvas 2D context,
and canvas fillStyle can't resolve var(...) - the browser silently
rejects the assignment and canvas keeps its default fillStyle
(black). No other file in this codebase passes a raw CSS var()
string to Chart.js for exactly this reason - every other chart uses
a literal resolved color.

Fixed: replaced with the literal hex values matching
website/css/styles.css's actual --status-critical (#A82E30) /
--status-warning (#B87A12) custom properties, so the chart now uses
the same visual palette as the rest of the dashboard (age chips,
KPI cards, the Fabrication Line bottleneck highlight) without
relying on canvas resolving a CSS variable it can't.

File changed: website/js/materialHold.js only.

### 2026-08-26 (later still x2) - Projects dashboard JS files weren't cache-busted at all; likely why the color fix didn't show up

The person reported still seeing black bars after uploading the
previous fix. Re-checked materialHold.js itself - the hex-color fix
was correct and consistent with how every other chart on the
dashboard supplies colors (chartTheme.js's spoolGradientBars plugin
turns a flat hex per dataset into a gradient automatically; nothing
about the fix should have failed to render).

Found the real explanation while comparing against production.html:
that dashboard's <script> tags already carry a "?v=YYYYMMDD" cache-
busting query param on every JS file (established some session
before this one) - but website/dashboard.html (Projects) had NONE
at all. A browser has no reason to re-fetch a same-URL <script src>
after a page reload, so his browser most likely kept serving the
OLD, cached materialHold.js (with the broken var(--...) color)
indefinitely, regardless of how many times the file was replaced on
GitHub - explaining why the fix "didn't take" even though nothing
was actually wrong with it.

Fixed: added "?v=20260826" to every JS <script> tag in
website/dashboard.html (matching production.html's existing
convention exactly - vendor/ scripts and user-menu.js left
unversioned, same as Production). This should force every browser
to fetch the current files immediately, for materialHold.js and
every other Projects-dashboard JS file. Going forward, this date
should be bumped on any Projects dashboard JS file's script tag
whenever that file changes (same discipline Production's dashboard
already follows) - CHANGELOG entries for JS-file changes should
call this out explicitly so it isn't missed.

File changed: website/dashboard.html only (script tag query params).

### 2026-08-26 (later still x3) - Material/Hold Status ageing reduction: Week Planned vs Initial Week Planned gap

Given by the person, in his own words: "in the Weekly Production
Planning file, there is a column CB 'Initial Week Planned' and there
is a column BT 'Week Planned'. What I do is first I keep both the
columns same when adding the spool for the first time... Now if a
spool comes under MNA/Hold category and it gets cleared after some
days/weeks, I change only column BT while keeping column CB
unchanged... if initial week is Week 10 and changed week is Week 12,
then there is a gap of 14 days (or 10 working days). You can reduce
the ageing days using this method. In case if subtraction results in
negative, make it zero."

Verified his week numbering matches the fiscal week system already
built into this repo (52-week cycle anchored 30th March -
utils.fiscal_week_info()) with a 100% match rate cross-checked
against his real uploaded Weekly Production Planning file's actual
Planned Start dates - so week numbers convert to real calendar dates
reliably, and from there to a working-day gap using the same
holiday-aware calculator (utils.working_day_variance(), config/
holidays.json) every other ageing figure in this app already uses -
not a flat 5-days-per-week guess. Flagged to him that this makes his
own hand-worked example (14 calendar days -> 10 working days)
resolve to 9 in practice, since June 3rd 2026 is a configured
company holiday inside that specific date range - more accurate, not
a bug.

Added:
- src/utils.py: week_number_to_start_date() (inverse of
  fiscal_week_info()) and material_hold_working_days_lost() - the
  single shared implementation of the whole calculation, used by
  BOTH dashboards so a given week gap means the same number of days
  lost either way.
- config/column_mapping.json: raw header "Initial Week Planned"
  mapped explicitly (identity mapping, for resilience to minor
  header text variation).
- src/constants.py: INITIAL_WEEK_PLANNED, MATERIAL_HOLD_WORKING_
  DAYS_LOST.
- src/merge.py: apply_material_hold_ageing_reduction() (Projects
  pipeline) - computes the per-spool figure, wired into
  MergeEngine.merge() right after apply_material_hold_status().
- src/production/ageing.py: build_spool_records() builds its own
  material-hold-days-lost lookup directly from master_planning_df
  (Production's pipeline never goes through MergeEngine.merge() at
  all, so the Projects-side fix alone would not have reached
  Production ageing) - subtracted from current_age_days only
  (floored at 0, per his explicit instruction), NOT from individual
  stage_actual_days entries, since this is a single flat number with
  no real start/end dates behind it (unlike the Rework Hold ledger),
  so it can't be attributed to one specific stage the way a real
  dated Hold period can - flagged as a known limitation. New
  material_hold_days_lost field added to SpoolRecord for visibility.

Scope, per his own original wording ("reduce ageing days... from
Production ageing"): Production dashboard only - Projects' Total Age
is untouched by this feature.

Tests: tests/test_material_hold_ageing_reduction.py (5, the merge.py
side), tests/test_production_material_hold_ageing.py (4, the
Production side, including the floor-at-zero case and a missing-
columns safe no-op) - 9 new, all passing. Full suite: 190 passing (up
from 181), same ~23 pre-existing date-dependent failures as every
prior session - reconfirmed via a fresh side-by-side run against an
untouched copy of the repo, which now happens to fail a different
ROTATING subset of tests (test_ageing.py's Total Age/Stage Age tests
this time, not the previous session's test_summary.py set) since
real time has moved on since this repo was last touched - same
underlying flakiness (hardcoded "N calendar days ago = N working
days" assumptions), not a new issue.

### 2026-08-26 (later still x4) - Two new columns on Projects list: Total/Stage Age (excl. Hold Period)

Given by the person: "in the list in Projects page, lets add 2 more
column showing Total Age (excl Hold Period) & Stage age (excl. Hold
Period)... 1st will be Total Age (current existing column), 2nd will
be Total age (excl. Hold Period), 3rd will be Stage age (current
existing column), 4th will be Stage age (excl Hold Period)". When
asked which Hold source these should subtract, he chose: only the
Material/Hold Status Week-gap figure (Week Planned vs Initial Week
Planned - 2026-08-26 earlier today), explicitly NOT the Rework Data
workbook's Hold ledger.

Since he wanted Total Age listed before Stage Age (they were the
other way round before), this also REORDERED the two existing
columns, not just inserted two new ones - every column index after
that point on the All Spools table shifted, so every index-dependent
reference needed updating: the default sort ([[10,"desc"]] ->
[[9,"desc"]]), the Stage/Total Age numeric range filters
(AGE_COLUMNS), the Planning/Status dropdown filters, the Material
Hold Status filter added earlier today, and every "Sort by" dropdown
option after Stage Age - plus two new sort options added for the new
columns themselves. Verified the final 23-header/23-column table
lines up exactly via a real HTML parser (not just eyeballed),
matching the same verification method used for every column-index
change this session.

Added:
- src/constants.py: TOTAL_AGE_EXCL_HOLD, STAGE_AGE_EXCL_HOLD
- src/ageing.py: AgeingEngine._exclude_material_hold_days() -
  subtracts MATERIAL_HOLD_WORKING_DAYS_LOST (the same per-spool
  figure already computed by merge.py -> apply_material_hold_
  ageing_reduction(), which already runs as part of the Projects
  pipeline) from both Total Age and Stage Age, floored at 0. Same
  known limitation as the Production-side version: a single flat
  number, not attributable to one specific stage the way a real
  dated Hold period is.
- src/summary.py: both new fields added to generate_master_spools()'s
  optional-field list (master_spools.json)
- website/js/tables.js + website/dashboard.html: reordered/added
  columns, updated every index-dependent reference listed above;
  tables.js's cache-busting version bumped to ?v=20260826b

Tests: tests/test_ageing_material_hold_exclusion.py (6, including
the apply()-level end-to-end check). Full suite: 196 passing (up
from 190), same ~23 pre-existing date-dependent failures as every
prior session.

Per his instruction to include the previous chat's change in this
same delivery: this zip also contains everything from the earlier
2026-08-26 ageing-reduction delivery (src/utils.py, src/merge.py,
config/column_mapping.json, src/production/ageing.py and their
tests) so this is a complete, standalone package.

### 2026-08-26 (later still x5) - Quality dashboard: Rework Rate Over Time now starts at Week 1, fiscal week numbering

Investigated a screenshot the person sent of this chart showing a
long flat 0% stretch (Sept 2025 - mid March 2026) before jumping to
16%+ - verified directly against his real Rework Data workbook that
this is genuine, not a bug: every one of the 1,562 offer events in
that period has Final Status Accept, zero Rework, full stop. Real
reworks only start appearing mid-March 2026 onward.

Separately found (not yet fixed - flagged to him, no decision yet):
src/quality/summary.py's own status classifier (_normalize_status())
is an independent, much simpler duplicate of rework_pdqc_rule.py's
_STATUS_MAP - only recognizes exact "ACCEPT"/"REWORK" text, so every
other real Final Status value in the workbook ("Project hold",
"Query", "Re insp due to RT", "Not Found", "REWORK/SAME RW", "SPOOL
DELETED") falls into a generic "Other" bucket that's counted in every
rate's denominator but never the numerator - quietly diluting every
rate on the Quality dashboard, not just this chart.

What WAS changed, per his request ("Better to show chart from Week 1
onwards", confirmed to mean the SAME fiscal week system already used
for "Week Planned" elsewhere - utils.fiscal_week_info(), a 52-week
cycle anchored 30th March each year): the chart's "week" granularity
now only covers the CURRENT fiscal cycle (from its own Week 1
onward, dropping the empty tail-end of the previous cycle entirely)
and labels periods "Week 1", "Week 2", etc. instead of calendar
dates. Deliberately NOT just a label rename - the old "Monday of that
ISO calendar week" grouping is a different, unrelated week concept
from the fiscal one used everywhere else "Week" appears in this app,
and simply relabeling it would have made week numbers look like they
reset partway through the chart the moment it crossed 30th March.
"day" and "month" granularities are unchanged - full history,
calendar dates, same as before.

File changed: src/quality/summary.py (build_rework_trend(),
_period_labels()) only - no frontend change needed, since
website/js/quality-charts.js's chart already uses plain category
labels (not date-parsed), so relabeling "period" values was
sufficient.

Tests: tests/test_quality_rework_trend.py (5, including one
specifically checking week numbers sort numerically - "Week 10"
after "Week 2" - not alphabetically). Full suite: 201 passing (up
from 196), same ~23 pre-existing date-dependent failures.

Open item for the person: whether to fix the Quality dashboard's
separate, cruder status classifier (affects every rate on that
dashboard, not just this chart) - not done this session, needs his
go-ahead first.

### 2026-08-27 - Fixed: fiscal Week 1 anchor was hardcoded to 30th March every year - it actually moves

The person corrected an assumption made throughout this week's
Material/Hold Status work: "Week 1 is not anchored to 30th March
every year. It will change every year." The real rule, in his own
words: "it depends 1st April lies on which day in a week. In this
year it was on Wednesday so we considered 30th March (Monday of
that week) as Week 1. Next year 1st April will lie on Thursday so we
want to keep it part of Week 53 only and new Week 1 (FY28) will
start from next Monday i.e. 5th April." Confirmed with him precisely
before building: if 1st April falls Mon/Tue/Wed, Week 1 starts the
Monday of that same week; if it falls Thu/Fri/Sat/Sun, that week
stays the tail of the PREVIOUS fiscal year and Week 1 starts the
following Monday instead.

src/utils.py previously had FISCAL_WEEK_ANCHOR_MONTH=3 / _DAY=30 as
fixed constants, used by both fiscal_week_info() and week_number_
to_start_date() - correct for FY26/27's current cycle (which
genuinely starts 30 March 2026) but would have silently produced
wrong week numbers starting FY28 (5 April 2027), affecting
everywhere "Week" is used: the Material/Hold Status ageing reduction
(src/merge.py, src/production/ageing.py), the two Projects "excl.
Hold Period" columns (src/ageing.py), and the Quality dashboard's
Rework Rate "week" granularity (src/quality/summary.py) added
yesterday.

Fixed: replaced the fixed constants with _fiscal_week1_start(year), a
proper implementation of the person's rule (1st April's weekday
determines whether that week's Monday or the following one is
Week 1). fiscal_week_info() and week_number_to_start_date() now call
this instead of a hardcoded date - no other file needed changes,
since every consumer already goes through these two functions.

Tests: tests/test_fiscal_week_anchor.py (7 - both his worked
examples, both boundary cases of the rule - Monday and Saturday for
1st April - and confirming week_number_to_start_date() picks the
correct year's anchor). Full suite: 208 passing (up from 201), same
23 pre-existing unrelated failures - confirmed today's real dates
(FY26, anchored 30 March 2026) are completely unaffected by this
fix, so nothing computed this week needs to be redone.

### 2026-09-02 - Overview section (Quality dashboard) now sourced from a new Inspection Data workbook, not Rework Data

Asked to bring in a new recurring QC export - "INSPECTION DATA ... .xlsx" (filename varies, always starts with "INSPECTION DATA"), QC's own continuous PDQC log going back to 2023, first-time status only per offer. Explicit instructions: check whether every sheet but the first (summary) sheet shares one header; combine the data sheets into one; build a rework count summary matching his screenshot of the dashboard's existing Overview section (KPI cards + First Offer Outcome / Rework by Project / Rework Rate Over Time / Rework Cycles per Spool). Repeated twice, unprompted: this must never touch the PDQC/RFP Absolute Rules or any other rework calculation criteria - display only.

Investigation before writing any code, since his screenshot turned out to BE the dashboard's current live Overview section (build_kpis/build_first_offer_split/build_rework_by_project/build_rework_trend/build_rework_cycles in src/quality/summary.py), currently sourced from the Rework Data workbook. Confirmed with him directly: replace that data source for those 5 widgets specifically (not add a parallel section) - Rework Data stays exactly as-is for everything else (top_rework_types, the Rework Data export, Welder Performance).

Real-file findings that shaped the design (his real Aug-2026 export inspected directly, 71,700 rows, 160 sheets):

- His "except the first sheet" assumption doesn't quite hold: 159 of 160 sheets are weekly data, but a SECOND hand-built summary/tally sheet ("Sheet1", same shape as the intended first one) is buried at position 112, not first. Neither can be trusted by position or name - see design below.
- Headers are NOT identical: 140 of 159 data sheets share one standard 9-column shape; 19 older (2023) sheets vary (some add "Inch Dia", some also add "Type" and reorder "Prod Eng", 4 are missing "Prod Eng" entirely).
- "Final Status" is free text - the word "Accept", or (in ~9% of rows) the specific rework/defect-type reason itself (e.g. "Bend", "Not Found", "Punching") rather than a generic "Rework" label - not a small controlled vocabulary like the Rework Data workbook's status column.
- The file's real date range (2023-2026) is far wider than its filename ("29 MAY TO 28 AUGUST 2026") suggests.
- ~1,000 "Prod. Offer" cells hold the same multi-date-in-one-cell pattern the Rework Data workbook has (e.g. "17-08-2026/20-08-2026/21-08-2026") - confirmed this misparses into a bogus, non-physical tz offset if handed to the date parser unresolved, breaking every sort/compare on the column.

Confirmed 4 decisions with him before building, each because a wrong default would have materially changed the live numbers: (1) "Hold" status -> the Overview's existing "Other" bucket, everything else non-Accept -> Rework; (2) first-offer-only for the outcome/repeat-offender metrics, every offer event for the rate/trend/by-project metrics; (3) full file history always (checked: a strict FY26/27-only cutoff would have shown TJ/25-26/172 as 0 rows and TJ/25-26/184 as 6, both effectively invisible, since their inspection activity had already wound down before 30 March 2026); (4) harmonize the 19 older sheets down to the standard schema, dropping Inch Dia/Type, blank Prod Engineer where genuinely absent.

Design (content-based, same philosophy as the 2026-08-16 Line History sheet-detection fix, extended here to combine ALL matching sheets rather than picking one "best" sheet):

- config/settings.json + config/column_mapping.json: new input_files.inspection_data entry (data/upload/quality/, file_pattern "*INSPECTION*DATA*.xlsx") and "inspection_data" column mapping section.
- src/constants.py: INSPECTION_DATA (standardize_key) + INSPECTION_DATA_COLUMNS (the fixed 9-column harmonized shape).
- reader.py -> read_inspection_data(): opens each matching file ONCE (pd.ExcelFile, reused across all its sheets - a naive per-sheet pd.read_excel() re-opens/re-parses the whole workbook every time, which against a ~150-sheet file took over 2 minutes; reusing the already-parsed ExcelFile brought that under 25 seconds), scans every sheet's header, and combines every sheet whose standardized columns contain the full required set - a summary/tally sheet never has those columns, so both "Sheet2" and the buried "Sheet1" are skipped automatically regardless of name or position. resolve_multi_date_text_cells() (already existed for the Rework Data workbook's identical pattern) runs before convert_excel_serial_dates() to resolve the multi-date cells correctly. Optional/best-effort, same contract as every other Quality source - a missing file only empties the Overview section, nothing else.
- src/quality/summary.py: new _normalize_inspection_status()/_with_inspection_status() (Accept/Hold-as-Other/Rework, deliberately NOT reusing rework_pdqc_rule.normalize_rework_status() - a different workbook with ~150 free-text values would misfire that function's "unrecognized status" warning on nearly every rework row). build_kpis/build_first_offer_split/build_rework_by_project/build_rework_trend/build_rework_cycles switched to read from this instead of the Rework Data workbook's "Packing Release Date" column; build_top_rework_types and the two monthly export functions are untouched, still on the original _with_status()/rework_pdqc_rule path.
- src/quality/reader.py + pipeline.py: QualitySources gains inspection_data (optional); a missing/unsynced file falls back to an empty, correctly-shaped dataframe rather than crashing the pipeline, same as any other optional source having nothing to show yet.
- Website: zero changes - the JSON bundle's keys/shape (kpis, first_offer_split, rework_by_project, rework_trend, rework_cycles) are unchanged, only what feeds them.

Verified end-to-end against his real Aug-2026 file (71,691 rows after exact-duplicate removal, 158 of 160 sheets matched): Overview KPIs (71,245 spools, 9.1% overall rework rate, 121 spools needing 2+ rework, coverage 2023-01-01 to 2026-08-28 - the 2023-01-01 floor is 5 genuinely present placeholder-dated rows in the source file under one old project, left as-is rather than guessed at, consistent with how this codebase always surfaces a data question rather than silently fixing it), First Offer Split, Rework by Project (spot-checked all 7 of his named active project codes - each now shows real, sensible numbers under full-history scope, confirming the FY-cutoff concern was justified), and both Rework Rate Over Time granularities all computed correctly. `TE/25-26/196` (one of his 8 named codes) does not appear anywhere in this file under that exact code - flagged for him to check for a typo or confirm it simply hasn't been offered yet.

Tests: tests/test_inspection_data_reader.py (5 - summary-sheet exclusion regardless of position, schema harmonization, multi-date resolution, missing/disabled-file handling) and tests/test_inspection_data_status.py (18 - status classification per his exact rule, and the 4 Overview functions against a small synthetic dataset with a first-offer-vs-eventual-outcome case). Full suite: 222 passing (up from 199), same 32 pre-existing date-dependent failures as before this session, none of them in anything this session touched.

Not verified against a real production run of quality_main.py this session (no real Rework Data workbook available in this environment, which load_sources() still requires) - recommended he sync the real Inspection Data file into the Drive Quality folder and let the next scheduled drive-sync run confirm the published Overview section end-to-end.

### 2026-09-02 (cont'd) - Inspection Data: multi-date offer + literal "Accept" now counts as Rework

The person asked directly, after the Overview switch-over above went live: "what are you doing with spools which has 03-08-2026/07-08-2026 dates?" - a fair question, since a "/"-separated multi-date Prod Offer cell (a re-offer typed into the same cell instead of a new row, same pattern as the Rework Data workbook) had only ever had its DATE resolved (to the latest piece); the row's single Final Status was always taken at face value. Checked his exact example directly: Final Status "Dimension" - correctly already counted as 1 rework event. But checking the pattern more broadly turned up a real gap: of 956 multi-date cells in his real file, 262 have Final Status literally "Accept" - e.g. dates "17-08/20-08/21-08-2026", Insp Remark "tag/punching balance, SS tag required", Final Status "Accept". The remark makes clear a real deficiency existed and was corrected before acceptance; the single "Accept" status alone hid that entirely, silently undercounting rework - always in the direction of looking cleaner than reality (zero multi-date+Hold rows exist, so there was no equivalent risk the other way).

Confirmed with him (his choice, the recommended option): a row with a multi-date offer AND literal Final Status "Accept" now counts as Rework, dated at its EARLIEST offer date (when the deficiency was first found) rather than the latest (which every OTHER multi-date cell still uses, unchanged - that's the existing, already-confirmed 2026-08-10 convention for cells where the final status already reflects the real outcome).

reader.py -> read_inspection_data(): new INSPECTION_REOFFERED_BEFORE_ACCEPT flag (src/constants.py), computed BEFORE the existing multi-date resolution step so the raw multi-date text is still available; flagged rows get their Prod Offer Date resolved to the earliest piece instead of the latest. src/quality/summary.py -> _with_inspection_status(): a flagged row's `_status` is forced to "Rework" regardless of its literal Final Status - applies automatically to every Overview function (build_kpis, build_first_offer_split, build_rework_by_project, build_rework_trend, build_rework_cycles), no per-function changes needed.

Real-file impact (261 rows after exact-duplicate removal, of the file's 71,690 total): rework_events 6,543 -> 6,804, overall_rework_rate_pct 9.1% -> 9.5%, spools_needing_2plus_rework 121 -> 150, needed_rework (first-offer split) 6,386 -> 6,614.

Tests: tests/test_inspection_data_reader.py gains test_reoffered_before_accept_flagged_and_dated_earliest (flag + earliest-date behavior, alongside the existing plain-Accept and multi-date-latest-wins cases) and test_columns_harmonized_to_standard_schema updated for the new column. tests/test_inspection_data_status.py gains test_reoffered_before_accept_overrides_literal_accept_to_rework and test_with_inspection_status_works_without_the_flag_column (the pipeline's empty-fallback frame, which has no flag column at all, must not crash). Full suite: 225 passing (up from 222), same 32 pre-existing unrelated failures.

### 2026-09-02 (cont'd) - convert_excel_serial_dates() no longer crashes the whole pipeline on one bad cell

Manually triggering "Sync from Google Drive" (Run 705, to confirm the reoffer-before-accept fix above went live) surfaced an unrelated failure: "Run the Production dashboard pipeline" finished in 3s instead of its usual ~55s, with an annotation "Process completed with exit code 1." Traceback: reader.py -> read_fabrication() -> utils.py -> convert_excel_serial_dates() -> pandas' pd.to_datetime(unit="D") -> deep inside numpy's internal unit-conversion arithmetic -> FloatingPointError: overflow encountered in multiply. continue-on-error: true on that step kept it from blocking the Projects/Quality pipelines or the commit/push step, but the Production dashboard itself didn't refresh that run. Confirmed this is a NEW, intermittent failure - Run 704 (~20 minutes earlier, otherwise the same setup) completed that same step cleanly in 55s.

The person asked to look into it. Root cause: convert_excel_serial_dates()'s errors="coerce" only catches ordinary per-value parsing failures (an unparseable string, an out-of-range-but-representable number) - it can't catch a genuine overflow trap raised from inside numpy's own C code partway through converting the WHOLE column at once. Couldn't reproduce the exact trigger locally (Windows, same pinned numpy==2.3.1/pandas==2.3.1 versions as requirements.txt) even with deliberately extreme values (1e300, inf, values pushed through np.errstate(over="raise")) - this looks like a platform-dependent floating-point trap difference between the Windows wheel used for local testing and the Linux (ubuntu-latest) GitHub Actions runner, not a version mismatch. Given the exact bad DPR cell value couldn't be pinned down or reproduced, the fix targets the FAILURE MODE generically rather than a specific value.

utils.py -> convert_excel_serial_dates(): the vectorized pd.to_datetime(unit="D") call is now wrapped in try/except (OverflowError, FloatingPointError, ValueError) - on failure, logs a warning naming the column and falls back to a new _safe_serial_to_datetime(), which converts the column one value at a time inside np.errstate(all="ignore") (suppressing the same class of trap for the fallback path too), catching the same exception set (plus pandas.errors.OutOfBoundsDatetime) per value and returning NaT for whichever cell(s) are actually bad. Every other, non-flaky cell in the column still converts to its real date - only the genuinely corrupted one(s) go blank, same graceful-degradation contract errors="coerce" was always supposed to provide.

This is a shared utility used by every reader that has a .xlsb date column (Fabrication, Planning, Line History, SIOP Planned) - fixed once here rather than in read_fabrication() specifically, so any of them are protected the same way if it recurs.

Tests: new tests/test_convert_excel_serial_dates_overflow.py (3) - since the real trigger doesn't reproduce locally, these fake the failure by monkeypatching pd.to_datetime to raise FloatingPointError (matching the real traceback) on the vectorized call, confirming: good values in the column still convert correctly via the fallback; an inf value (a textbook overflow trigger) becomes NaT instead of propagating; and the ordinary no-monkeypatching path is completely unaffected. Full suite: 228 passing (up from 225), same 32 pre-existing unrelated failures.

Not verified against the actual bad DPR cell (its exact value/location is still unknown - the fix is defensive by design, not a diagnosis of that specific cell). Recommended: watch the next few scheduled Production dashboard pipeline runs; if this class of error recurs, the new warning log will name the exact column, which narrows down which DPR field to inspect by hand.

### 2026-09-02 (cont'd) - Fixed: Overview was using full history for every project, not just the named ones

The person caught a real mistake in the 2026-09-02 Overview switch-over above, asking directly: "I asked you to only work on sheets that were 30 March 2026 to till today, however, I gave you a list of some projects whose data was to be taken even from previous sheets. But I think you have considered every sheet from this excel. Am I right?" - correct. His actual instruction (given while working through the "Coverage window" question that session) was: current fiscal cycle only (30 March 2026 onward) by default, EXCEPT the 8 named projects (TJ/25-26/172, 184, 182, 183, 188, 189, 206, TE/25-26/196), which should reach back into older sheets too. That session's follow-up question ("full history vs. strict cutoff") was framed for the WHOLE file rather than per-project, and "full history" was applied everywhere as a result - correct for the 8 named projects, wrong for the other ~150 project codes in the file, whose entire multi-year history was being counted every run instead of just their current-cycle activity.

src/quality/summary.py: new NAMED_PROJECT_CODES_WITH_FULL_HISTORY (the 8 codes) and scope_inspection_data_to_current_cycle() - keeps a row if its Prod Offer Date is on/after the current fiscal cycle's Week 1 (reusing utils.fiscal_week_info()/week_number_to_start_date() - the same rolling anchor already used elsewhere, confirmed with the person: rolls forward to 5 April 2027 for FY27/28 on its own, never needs a manual date bump) OR its Project Code is in the named list (any date, including an unparseable one). pipeline.py calls this once, right after the empty-fallback dataframe is built, before any of the 5 Overview functions run - they're unaware anything changed.

Real-file impact (recomputed against his file): total_spools 71,245 -> 7,948, total_offer_events 71,690 -> 7,953, rework_events 6,804 -> 755, spools_needing_2plus_rework 150 -> 1, date_range_start 2023-01-01 -> 2025-08-21 (TJ/25-26/172's earliest date, the oldest of the 8 named projects' history). overall_rework_rate_pct happens to still round to 9.5% - coincidence, not a sign the scope change didn't matter. Checked directly: every single row in the entire 71,690-row file dated on/after 30 March 2026 already belongs to one of the 8 named projects - no other project has had any inspection activity in the current cycle at all, so this scope change doesn't silently exclude any other currently-active project; it only removes ~150 other, already-inactive project codes' old history from counting toward the Overview.

Tests: new tests/test_inspection_data_scope.py (7) - non-named project before/at cycle start, named project before cycle start (and with an unparseable date), a mixed dataframe, and the empty-dataframe passthrough. Uses the real rolling fiscal-cycle start (not a hardcoded date) so these keep passing after the cycle rolls over. Full suite: 235 passing (up from 228), same 32 pre-existing unrelated failures.

### 2026-09-03 - Top 10 Rework Types chart also switched to Inspection Data, with real defect-type categorization

Worked through this in chat first (per the person: "Show me summary here, then we decide whether to move it to Repo or not") before touching any code. Asked directly: "Do you see the Top 10 rework chart in Quality section of this repo?" - confirmed yes, build_top_rework_types() (still Rework Data workbook's "Rework Type" column at that point) - then: "Yes, replace it."

Computed by hand first: Inspection Data's Final Status is far messier for this purpose than the Rework Data workbook's "Rework Type" column - 105 distinct raw values in the person's real (cycle-scoped) file, e.g. "MSN TAG BAL" / "TAG BALANCE" / "TAG WRONG" / "MSN TAG BALANCE" all really meaning the same "Tag" defect. Per the person ("use your knowledge to categorize them"): consolidated obvious spelling/wording variants of the same defect into one category, but deliberately did NOT merge "Degree" into "Orientation" - the shop's own Sheet2 tally inside the Inspection Data workbook already treats them as two distinct categories, and nothing here should second-guess the shop floor's own convention. Also had to decide what to do with the 15 (of 755) rows flagged Reoffered Before Accept (2026-09-02, literal Final Status "Accept", no real defect word) - keyword-matched their Insp Remark text instead (e.g. "tag/punching balance, SS tag required" -> Tag, "nozzle height required..." -> Dimension), same approach the person confirmed by picking it directly when asked.

src/quality/summary.py: new INSPECTION_DEFECT_TYPE_CATEGORIES (105-entry exact-value map, chosen over keyword-matching here since exact values are unambiguous and keyword matching would risk false-positive collisions - e.g. "PUNCH BAL" containing "bal") and INSPECTION_REMARK_DEFECT_KEYWORDS (ordered keyword list for the Reoffered-Before-Accept fallback only - "direction"/"orientation" checked before the generic "handwheel" keyword so a remark like "Handwheel in +X direction but need +Y" lands under Orientation, not a generic bucket, while a bare "Handwheel not available" still falls through correctly). New _classify_inspection_defect_type() dispatches between the two. build_top_rework_types() rewritten to use these against the Inspection Data workbook (via _with_inspection_status(), same as the other 5 functions) instead of the Rework Data workbook - same output shape (top N + "Others" fold-in), so no website changes needed. A row that matches neither map (a genuinely new defect wording, or an unhelpful remark like "Satisfactory") falls into "Unclassified" and gets logged with a sample of the unmapped Final Status values, so new wording can be added to the map later - same diagnosability convention as REWORK_TYPE_CATEGORIES elsewhere in this file. pipeline.py: top_rework_types now built from the same scoped inspection_data dataframe as everything else, not sources.rework.

Real-file result (current-cycle + 8 named projects, 755 total rework events - matches the Overview's rework_events count exactly, a useful cross-check): Dimension 157 (20.8%), Bend 122 (16.2%), Degree 81 (10.7%), Bevel 78 (10.3%), Punching 54 (7.2%), Welding 42 (5.6%), Tag 28 (3.7%), Orientation 25 (3.3%), Hold/Query 21 (2.8%), Inside Cleaning 16 (2.1%), Others 131 (17.4% - 20 smaller categories, each under 2%, plus 7 genuinely unclassified rows). Verified the code's output against the by-hand computation shown to the person in chat - exact match on every category and count.

Tests: new tests/test_inspection_data_top_rework_types.py (32) - _classify_inspection_defect_type() against representative Final Status values (including an unrecognized one -> Unclassified) and all the real remark examples from the person's file (including both "Satisfactory" rows, which correctly land in Unclassified), plus build_top_rework_types() end-to-end (ranking, Others fold-in, Accept/Hold exclusion, Reoffered-Before-Accept inclusion, empty input). Full suite: 268 passing (up from 235), same ~31 pre-existing unrelated failures (one fewer than last count - date-boundary flakiness, not a regression; confirmed by comparing the failure list file-by-file, none of them touch anything this session changed).

### 2026-09-03 (cont'd) - Top 10 Rework Types: show the % on the bar itself, not just on hover

The person checked the live chart, confirmed the new categorization looked right, then asked for one more thing: "show % as well in brackets for e.g. Dimension line to show 157 (20.8%)" - the bar's permanent on-chart label, not just its hover tooltip (which already showed the % - see the 2026-09-02 Overview entry).

website/js/quality-charts.js -> renderTopReworkTypes(): every bar chart on this dashboard already gets a data label at the end of each bar via chartjs-plugin-datalabels (global default in chartTheme.js, 2026-08-13/14) - it was just showing the plain count. Added a per-chart plugins.datalabels.formatter override here (Chart.js merges per-chart plugin options into the type-level defaults rather than replacing them, so only formatter changes - color/font/anchor/align/clip all still come from chartTheme.js untouched) producing "157 (20.8%)" instead of "157".

Verified in a browser rather than by reading the diff - no JS test framework exists in this repo, frontend changes are checked by hand here, same as every other website-only change in this file's history. Built a minimal standalone harness (Chart.js + the plugin + the real chartTheme.js/quality-charts.js, fed the real 755-row categorized data, calling renderTopReworkTypes() directly - no server/auth needed, quality.html itself has a Firebase auth-guard redirect that makes testing the full page locally impractical) rather than trying to run the live site locally. Caught a real (if minor) side effect this way that a code read alone would have missed: the longer "(pct%)" text pushed the label for the single LONGEST bar (Dimension, closest to the x-axis's own auto-computed max) past the canvas's right edge, invisible despite plugins.datalabels.clip:false (that only prevents chart-AREA clipping, not the canvas's own hard boundary) - every other bar had enough headroom and rendered fine immediately. Fixed with layout.padding.right: 64 on this chart specifically (confirmed 157 (20.8%) - now the widest label on the chart - renders in full with room to spare; not applied globally, since no other bar chart on this dashboard has labels this long).

No Python changes, no new tests (nothing in src/ changed) - just this file and quality.html's cache-busting query string bump (?v=20260903, chartTheme.js's own 2026-08-16 established convention for exactly this reason: a browser has no reason to re-fetch a same-URL <script src> after a reload).

### 2026-09-07 - Painting: "Median Cycle Time by RFP Week" now also shows how many of that week's spools are still open

The person, looking at the chart's recent weeks trending toward a much lower median: "There might be a case that reducing median cycle time is showing that now more close RFP spools are being cleared from painting. But there could also be a case that painting team is deliberately picking up recent spools instead of old ones. I want to see these both trends together." First asked about overlaying the Painting Plan's own "Planned Week" field - stopped mid-explanation to reframe: "Is it possible to show remaining spools of those RFP cleared weeks in the same chart? Using same Week bucket of RFP week? ... The final chart can be combo chart with dual axis." I.e. for the SAME RFP-week bucket the median-days line already uses, also show how many spools RFP'd that same week are still sitting open (not yet PDI cleared) - so a shrinking median next to a growing "still open" bar reads as backlog/cherry-picking, not genuine speed.

No new data source needed - `is_complete` (`pdi_clearance is not None`) and `rfp_date` are already on every merged record. `src/painting/summary.py -> build_weekly_trend()`: now splits each RFP-week bucket into `completed_by_week` (unchanged: median of `total_cycle_days`, only where `is_complete` and the value is present/non-negative) and `open_by_week` (count of `not is_complete` records with that RFP week) - the exact same `open_count` definition `build_kpi_summary()`'s own "Still Open" KPI already uses, just re-grouped per week instead of totalled once. Weeks with open spools but zero completions yet (e.g. the most recent 1-2 weeks, nothing's had time to clear) now appear in the list too, with `median_days: null` - previously those weeks were simply absent from the chart.

`website/js/painting-charts.js -> renderTrend()`: switched to a mixed Chart.js dataset (same combo-chart pattern already used by `quality-charts.js -> renderWelderMonthJoint()` - per-dataset `type`, `yAxisID`, `order`) - a new bar series "Still open (RFP'd that week)" on a new right-hand `y1` axis (DEE blue, `PAINTING_CONFIG.stageColor`), alongside the existing median-cycle-days line (left `y` axis, unchanged red) and the 4-day-ideal dashed line. Tooltip's `afterTitle` now reports both counts together. `website/painting.html`: updated the chart's hint text to explain the combo reading directly ("a shrinking median with a growing bar isn't speed, it's backlog"); bumped `painting-charts.js` to `?v=20260907`.

Verified against the real published bundle (not a synthetic one) - patched a scratch copy of the live `b3f7e6a1d4.json`'s `weekly_trend` using the actual new `build_weekly_trend()` (not a reimplementation) and served it locally (auth-guard stripped from that scratch copy only, to preview without Firebase login). Confirms the person's suspicion #2 was right, not #1: Week 19-23 median drops 14 -> 10 -> 8 -> null -> null working days while `open_count` for those same weeks climbs 76 -> 189 -> 229 -> 265 -> 266 - the recent "improvement" is mostly unfinished backlog sitting behind a small fast-cleared minority, not the team actually getting faster. Confirmed via Chart.js instance inspection (dataset types/axes/values) and a screenshot of the rendered chart; full page loaded with no console errors and `body.is-ready` set (no regression to the rest of the page).

### 2026-09-07 (cont'd) - Same chart: bar now plots surface area, not spool count

Immediately after the above, the person: "instead of spool count, please show surface area" - the bar should reflect the paint shop's actual open WORKLOAD (a small fitting and a large spool aren't equal), matching the same count-vs-surface-area distinction the "Quantum of Work Pending" chart's own metric toggle already draws (2026-09-05 entry).

`build_weekly_trend()`: added `open_area_by_week` (sums each open record's `surface_area`, same `... or 0` null-handling as `PaintingPendingWork.metricValue()` on the frontend) alongside the existing `open_count_by_week` - both are still returned (`open_count` kept for the tooltip's spool-count context, `open_surface_area` is the new field the chart itself plots). `renderTrend()`: the bar series now reads `open_surface_area`; right axis retitled "Still open (surface area, m²)"; tooltip's `afterTitle` reports both together, e.g. "137 spool(s) cleared · 229 still open (375.1 m²), RFP'd that week". `painting.html` hint text updated to match; `painting-charts.js` version bumped again, `?v=20260907b`.

Re-verified the same way as the first pass (real bundle, actual `build_weekly_trend()`, local preview, Chart.js instance inspection + screenshot) - Week 21's bar now reads 375.1 m² (229 spools) instead of the bare count, chart renders with no console errors.

### 2026-09-07 (cont'd) - Same chart: added a second "still pending" bar, grouped by Planned Week instead of RFP Week

Asked (after discussing whether this chart could pull from DPR instead of Painting's own workbook - it already does, see the entry below this one): "Is it more possible to add remaining spools of planned week as per Weekly production file in this same chart?" then, after a design back-and-forth (an initial idea to overlay the Painting Plan's own "Planned Week" field - Painting's own workbook doesn't have one), landed on the real ask: "What I want to show is how old is the spool pending for PDI that was taken into the planning for production along with how old RFP'd spools are also pending for PDI. We can use Week No. as the base irrespective of how it is viewed for RFP or Planned spool."

**New third data source.** "Week Planned" lives in the Weekly Production Planning workbook's Master Planning Sheet (column BT, `src/constants.py -> WEEK`) - a workbook Painting's pipeline had never read before (it only reads the Fabrication/DPR file and its own Painting Weekly Plan workbook). Confirmed before writing any code that this is NOT the same staleness risk as Painting's own workbook: `src/pipeline.py -> run()` already reads it every cycle as part of the reliably-synced `projects` upload folder (the same one DPR itself comes through) - unlike `data/upload/painting/`, which only gets a fresh file when the person manually re-uploads one.

- `src/painting/reader.py -> read_planned_weeks()` (new): calls `ExcelReader().read_planning()["master_sheet"]` (the exact same call `src/pipeline.py` already makes for the core dashboard) and returns `{composite_key: "Week N"}` for every spool with a Week Planned value. Best-effort, matching `read_dpr_rfp_spools()`'s own contract - an empty `{}` (never raises) if the Planning workbook can't be read, so a problem here can't take down the rest of the Painting bundle.
- `src/painting/summary.py -> merge_spools()` / `_build_record()`: threaded a new `planned_weeks` dict through, stamping `week_planned` onto every merged record (`None` where the spool wasn't found in the Planning workbook - roughly 6% of RFP-done spools in the real file, confirmed).
- `src/painting/pipeline.py -> run()`: new `planned_weeks` parameter (same injection pattern as the existing `dpr_rows` one, for tests/local runs), calls `read_planned_weeks()` when not supplied, passes it into `merge_spools()`.

**New series, not a new chart.** `build_weekly_trend()` now also computes `planned_open_surface_area`: same "still pending PDI" (`not is_complete`) filter and same surface-area summing as the existing `open_surface_area`, but grouped by the spool's own Week Planned instead of its RFP week - converted to the same fiscal-week sort-key space via a new `_planned_week_sort_key()` helper (built on `utils.week_number_to_start_date()`, which already exists for exactly this "convert a planning workbook's raw week number to a real date" conversion). The two series don't share a population and don't need to - a spool's planned week and RFP week are usually different numbers (planning happens before RFP), so `all_weeks` is now the union of three key sets (completed / RFP-open / planned-open), not just one - a week with only planned-but-not-yet-RFP'd spools now shows up on the chart with a bar and no line, correctly.

**Chart** (`painting-charts.js -> renderTrend()`): now three data series plus the ideal line - "Pending PDI, by planned week" (bar, left of each week's pair) and "Pending PDI, by RFP week" (bar, right), both on the existing right-hand axis, plus the median-days line (left axis, unchanged position). Colors and styling were worked out live against a real-data preview built with the `mcp__visualize` tool (real numbers pulled from the published bundles, not mockup data) before touching any site code - several rounds of person feedback landed on: both bars semi-transparent with a solid-color outline so the line stays visible through them; planned-week bar in `PAINTING_CONFIG.plannedPendingColor` (`#8A3E82`, deep magenta - an amber/yellow first draft was rejected: "please use some other color instead of yellowish"); median line recolored from the chart's original DEE red to a neutral grey, `PAINTING_CONFIG.medianTrendColor` (`#5F5E5A`) - deliberately a NEW named color rather than reusing `overIdealColor`, which still carries its "over the ideal" meaning everywhere else on this page; gridlines removed on all three axes per direct request. `painting.html` hint text updated; `painting-config.js` and `painting-charts.js` versions bumped.

**Real numbers, not projected** - the story the chart now tells: several recent weeks (17-23) show a MUCH larger planned-week bar than RFP-week bar for the same week number (e.g. Week 17: 298 m² planned-pending vs 10.9 m² RFP-pending) - spools already committed to the production schedule for that week, not yet even RFP'd, invisible to the RFP-only view entirely. This is exactly the signal the person was after: whether the painting backlog looks better than it really is because the RFP-only view can't see work that's scheduled but hasn't reached the shop floor yet.

### 2026-09-15 - Quality dashboard: new "Open Rework & Hold by Project" chart, sourced from the Rework Data workbook directly

An ad-hoc data investigation (Projects page's Stage Ageing Summary, VOGT FP's inflated RFP dwell time, later a spool-level QC audit against the Inspection Data workbook and DPR) led into a feature request: "put a chart in Quality section for open Rework and Holds. The summary should be Project wise." Confirmed the classification rule directly with the person before building: "FQC Accept, Packing Release, RFP" = Accept, "Not Found, Rework" = Rework, "Project Hold, Query" = Hold - exactly `src/rework_pdqc_rule.py`'s existing `_STATUS_MAP`, so no new classification logic was written; the new function just reuses `normalize_rework_status()`.

**Deliberately NOT sourced from the Inspection Data workbook**, unlike every other chart added to this dashboard since 2026-09-02 - the person pointed at `Production Rework Data.xlsx` specifically, and asked for "current open" status off that workbook's own "Packing Release Date" column. `src/quality/summary.py -> build_open_rework_hold_by_project(dataframe, project_names)`: for each spool, takes only its LATEST offer event (by Prod Offer Date, the same "last row wins" stable-sort rule used everywhere else in this codebase), classifies it Accept/Hold/Rework, and counts Rework/Hold separately per project - Accept is excluded, so the chart only shows what's currently open. `src/quality/pipeline.py`: wired in as `"open_rework_hold_by_project": build_open_rework_hold_by_project(sources.rework, sources.project_names)` - `sources.rework`, not `inspection_data`, called out explicitly in a comment since it's the one exception on this page.

**Chart**: stacked bar, one bar per project (Rework + Hold stacked so the total bar height reads as "total currently open" at a glance), two-line "Project Name / (Code)" x-axis labels matching the existing Rework by Project chart's convention. New `website/js/quality-charts.js -> renderOpenReworkHoldByProject()`, new section in `website/quality.html` right after "Rework by Project", new `openReworkHoldByProject` field wired through `quality-data.js`. Versions bumped on `quality-config.js`, `quality-data.js`, `quality-charts.js`.

**Design correction, same day**: the first version used a new red/amber color pair and picked up chartTheme.js's global bar-chart default (`borderRadius: 6`, `borderSkipped: false`) unmodified - on a STACKED bar that rounds every corner of both segments, including where Rework meets Hold, which looked broken right at the seam. The person flagged it directly: "check the bar design, it looks quite bad. Use the same color combo as previous charts and keep the bar in perfect rectangular shape without rounded corners." Fixed by reusing `QUALITY_CONFIG.projectBarColor` (indigo `#4333A5`) / `otherColor` (grey `#8A8FA6`) - the exact pair the Rework by Project chart directly above it already uses - and setting `borderRadius: 0` on both datasets to override the global default (every other bar chart on this page is single-series per bar, so the rounding never caused a visible problem there). The never-shipped `QUALITY_CONFIG.holdColor` addition was removed as unused.

Verified against the real `Production Rework Data.xlsx` (W: drive) before shipping: 6 projects currently have open Rework/Hold (166 spools total - 137 Rework, 29 Hold), largest being NE Gregory (TJ/25-26/189) at 75 Rework + 17 Hold. Note this master workbook's own data only goes up to 2026-09-11 - a few days behind a fresher per-project export the person had shared earlier the same session - so the live chart's numbers will shift slightly once a newer sync picks up an updated copy; this is a data-freshness fact about the source file, not a bug in the chart.

Verified in a browser rather than by reading the diff, same as every other website-only change in this file's history (this page's Firebase auth-guard makes testing the full live page locally impractical) - built a real bundle from the actual `build_open_rework_hold_by_project()` output (not mock data) into a local auth-stripped copy of `website/`, served it, and confirmed via Chart.js instance inspection that the rendered dataset values matched the Python output exactly, no console errors.

**Housekeeping note**: this session's edits were first made by mistake directly in the primary `live-spool-status` checkout, which was found to be 3 commits behind `origin/main` (HEAD `dc35131` vs. `origin/main` `057d0f9`) - the same stale-checkout gotcha documented in earlier NEXT-SESSION.md entries. Caught before committing; the stray edits were reverted there (`git checkout --`) and redone cleanly in a fresh worktree (`../lss-worktree-quality`, branched from `origin/main`) before this entry's commit. Future sessions: always check `git log -1 --oneline` against `git log -1 --oneline origin/main` before editing the primary checkout, or just work in a fresh worktree from the start.

### 2026-09-15 (cont'd) - Open Rework & Hold by Project: added a "Download Open Rework & Hold" button

Asked directly after the chart shipped: "Can you add a button to download current hold and rework excel file on this chart? I want to show type of rework and qc observation." - `Rework Type` and `QC Observation` are raw Rework Data workbook columns already read by `sources.rework`, just never surfaced on this chart (the aggregated per-project counts have no room for row-level free text).

New `src/quality/summary.py -> build_open_rework_hold_export(dataframe, project_names)`: same population, same latest-offer-event rule as `build_open_rework_hold_by_project()` right above it (deliberately not shared/refactored into one function - each `build_*` function in this file is already self-contained, and the "latest event per spool" snippet is short enough that duplicating it keeps both functions independently readable, same reasoning `rework_pdqc_rule.py`'s own separate copy of this pattern already follows) - but returns one row per currently-open spool instead of counts, via `utils.dataframe_to_json_records()` (already used elsewhere in this pipeline, not reimplemented): Project Name, Project Code, Drawing No, Spool No, Prod Offer Date, Status, Rework Type, QC Observation, Prod Engineer. Wired into `pipeline.py`'s bundle as `open_rework_hold_export`.

**Button**: `website/quality.html`'s "Open Rework & Hold by Project" section head restructured (title+hint wrapped in one div, button as the second flex child, `position:static` override) so the button sits top-right of the section without `.btn-export`'s default absolute positioning fighting the hint text - same technique the "Download Production Rework Data" button already uses one section up. New `website/js/quality-charts.js -> wireOpenReworkHoldExportButton()` / `exportOpenReworkHoldWorkbook()`, copying `wireReworkExportButton()`/`exportReworkWorkbook()`'s exact client-side, no-second-Python-pass pattern (SheetJS, one sheet, no monthly summary needed for this one). New `openReworkHoldExport` field wired through `quality-data.js`. Versions bumped (`quality-data.js`, `quality-charts.js` -> `20260915b`).

Verified against the real `Production Rework Data.xlsx`: 166 rows (matching the chart's own 137+29 total), correct 9-column header, spot-checked the first row's Rework Type ("Dimension") and QC Observation text against the source workbook. Verified in a browser, same auth-stripped local-copy method as every other website-only change in this file - clicked the button live (no console errors) and independently rebuilt the same workbook via the browser's own JS console to confirm the exact header row and row count SheetJS would write.

### 2026-09-15 (cont'd) - Removed the "Showing the latest published data" toast

The person noticed a black toast box flashing for 1-2 seconds on every page refresh and asked what it was - `website/js/quality-app.js -> loadInitialData()` fires it every time the page successfully fetches the published bundle, which is the routine, expected path on every load. Asked what to recommend: pointed out the header's "DATA AS OF" timestamp already confirms freshness permanently, and a toast is most useful for the OTHER paths in that same function - a restored manual upload, a local-only preview, an error - where what's on screen might not be what's expected. The person agreed: "yes, go ahead."

Removed the `this.showToast("Showing the latest published data")` call on the successful-fetch branch only; the upload/preview/error toasts elsewhere in the same file are untouched. Verified in a browser (auth-stripped local copy, same as every other website-only change here): toast element stays `is-visible: false` and empty after a successful load, header timestamp still populates correctly, no console errors. Version bumped: `quality-app.js` -> `20260915`.

Verified against the real published bundles (painting bundle + the Projects/master bundle, standing in locally for a real `read_planned_weeks()` read against actual Planning-workbook data, since the raw workbook itself isn't available on this laptop - same constraint documented in the housekeeping note below) - the actual `build_weekly_trend()` function, not a reimplementation, produced numbers matching the live-data preview shown to the person before building. Local preview rendered with no console errors, `body.is-ready` set, and dataset order/colors/axis confirmed via both Chart.js instance inspection and a screenshot.

### 2026-09-21 - Fabrication Line: new "Spools Planned in Next Week" card, plus a long-standing card-width bug fixed

Asked directly: the Fit-Up card on the main dashboard's Fabrication Line counts every spool with a released production order that hasn't started Fit-Up yet - "planned and not started" and "not due to start until next week" both land in the same bucket today, and the person wanted them told apart: "the spools that are planned for next week, should not be shown here [Fit-Up card]... add a card between Production Order Not Released and Fit-up... called Spools planned in next week." Confirmed the exact scope before building: today (2026-09-21) is fiscal Week 26, so "next week" = Week 27, matching the person's own worked example exactly.

`src/summary.py -> generate_dashboard_summary()`: new module constant `PLANNED_NEXT_WEEK_LABEL = "Spools Planned in Next Week"`. After the existing `stage_counts` value_counts, a spool counts toward this new bucket if its `Current Stage` is the first configured stage (`Fit-Up`) AND its `Week` field (already on every spool via the Weekly Production Planning workbook - no new data plumbing needed) equals next week's fiscal label, computed as `fiscal_week_info(today() + timedelta(days=7))["week_label"]` - reusing the exact same fiscal-week machinery every other "Week N" comparison in this codebase already uses, so it rolls over correctly at a fiscal year boundary with no special-casing. That count is subtracted from `Fit-Up`'s own count and added as a new key. Deliberately does NOT touch the `Current Stage` column value stored on each spool - only the `current_stage_distribution` dict this ONE function returns is reshaped, so every other KPI/chart that reads `Current Stage` (average age, hold-by-project-stage, group/project summaries, the Production dashboard's own independent classification) is completely unaffected, per the person's explicit "no other chart/data needs to be changed."

Real numbers today: of 1,004 spools at Fit-Up, 674 are tagged Week 27 - Fit-Up drops to 330 (the genuinely-overdue count), Spools Planned in Next Week shows 674.

**Card position and color are frontend-only**: `website/js/config.js -> SPOOL_STATUS_CONFIG.stageOrder` (the array that actually decides render order in `fabline.js` - the backend dict's key order doesn't matter) got the new label inserted between "Production Order Not Released" and "Fit-Up"; `stageColor` got a new sky-blue `#2E86C9`, distinct from its two neighbors. `website/js/fabline.js -> EXCLUDED_FROM_BOTTLENECK` also got the new label added, per the person's confirmation ("Yes, correct reasoning") that a not-yet-due card shouldn't ever earn the "Bottleneck" badge, same treatment as "Production Order Not Released" already gets.

**Also fixed, same request**: the person separately flagged that long card labels ("Production Order Not Released", "Ready for Painting") were forcing their cards wider than every other card in the row. Root cause: `.fabline__stage-name` had `white-space: nowrap`, which makes a flex item's content-based sizing equal to the FULL unwrapped line width (nowrap collapses min-content and max-content to the same value) - and since `.fabline__stage` has `flex-shrink: 0`, that box could never be sized below that width no matter what `flex-grow` said. The `overflow: hidden; text-overflow: ellipsis` sitting right next to `nowrap` never actually fired, because the box was never constrained smaller in the first place. Fixed in `website/css/styles.css` by letting the label wrap (`white-space: normal; overflow-wrap: break-word`) instead - wrapping gives the browser a much smaller min-content width (the longest single word) to size the box from, so every card's width goes back to being governed by `flex-grow`/count alone, exactly like the short-labeled cards always were.

Verified in a browser (auth-stripped local copy of `website/`, same method as every other website-only change in this file): rebuilt `dashboard_summary` from the real published bundle's `master_spools` through the actual updated `generate_dashboard_summary()` (not a reimplementation) - confirmed via `SpoolData.store.dashboardSummary.current_stage_distribution` in the browser's own console that the rendered numbers matched exactly (Fit-Up 330, Spools Planned in Next Week 674, all others unchanged). Screenshot confirmed: new card renders in the right position with its own color, "Production Order Not Released" now wraps onto two lines instead of stretching its card, "Bottleneck" badge correctly still lands on "Under Painting" (746, the real busiest stage) and not on the new card. No console errors.

### 2026-09-21 (cont'd) - Fabrication Line row was still overflowing on real desktop screens - redesigned as a uniform 2-row grid

The wrap fix above was verified at a narrow (710px) test viewport, where a completely different, pre-existing rule (`.fabline { flex-wrap: wrap }`, only active below 720px) was already wrapping cards onto multiple rows - masking the real desktop behavior entirely. The person reported the live page still showed cards cut off ("it is still not wrapped, and overflowing") with a screenshot from an actual desktop-width browser. Reproduced properly this time at 1440px: `fabline.scrollWidth` (1430px) exceeded `fabline.clientWidth` (1320px) by 110px, with `overflow-x: visible` and no scrollbar - the excess silently spilled past the section and got clipped by an ancestor. Root cause wasn't the wrap fix itself (nowrap would have been worse) - adding an 11th stage card tipped an already-tight width budget over the edge, since several labels still need 150-225px even wrapped onto 2 lines, and `flex-shrink: 0` meant nothing could compress to fit.

Presented 3 options (horizontal scroll / let the row wrap onto more rows / shrink everything to force-fit) and asked which the person wanted before touching anything further, rather than guessing again. Given a fourth answer instead: "Make 2 rows and make the cards of equal shape and size so that it looks balanced and good" - dropping the "width shows count" visual metaphor entirely in favor of a uniform, balanced grid.

**`website/js/fabline.js`**: removed the `flex-grow`-proportional-to-count sizing entirely (`const proportion = count / maxCount; block.style.flexGrow = ...`) - card size no longer reflects spool count at all; the Bottleneck badge + the count number are what carry that signal now. Added one line setting the container's `grid-template-columns` inline to `repeat(Math.ceil(stageCount / 2), 1fr)`, so the row is always exactly 2 rows no matter how many stages are configured, not a hardcoded "6".

**`website/css/styles.css`**: `.fabline` changed from `display: flex` to `display: grid` (column count set by the JS above); `.fabline__stage` given a fixed `height: 108px` (same value the old flex row already used) so every card is now identical in both width (equal grid columns) and height - "shape and size" both uniform, per the person's exact wording. The mobile breakpoint's old flex-basis rule was replaced with a 3-column override on `.fabline` using `!important` (the only way to beat the JS-set inline `grid-template-columns` at that breakpoint) - phone-width screens get more, narrower rows instead of forcing 6 columns.

**`website/dashboard.html`**: the section's own descriptive copy ("Width shows how many spools are sitting there. The widest block is where work is piling up.") was now describing a mechanic that no longer exists - updated to "Each block is a stage and shows how many spools are sitting there right now. The busiest stage is flagged Bottleneck."

Verified at both a real desktop width (1440px) and mobile (375px), same auth-stripped local-copy method: at 1440px, `fabline.scrollWidth === fabline.clientWidth` (1320 === 1320, zero overflow) and every one of the 11 cards measured exactly 213×108px - perfectly uniform. At 375px, the `!important` mobile override was confirmed via `getComputedStyle` to actually win (3 columns, 92px each), also zero overflow. Bottleneck badge on "Under Painting" no longer overlaps the stage name (cards are wide enough now regardless of label length). No console errors at either width.

### 2026-09-21 (cont'd) - Fabrication Line card wording changed to read as active/in-progress states

The person asked to reword several of that same row's card names: "use words such as Under Fit-Up, Under Welding, Under PDQC, Pending Ready for Painting, Under Packing, Under Dispatch, for Completed please use Shipment complete." Confirmed the exact mapping before touching code, since "Completed" -> "Shipment complete" changes the word entirely rather than just prefixing it.

This is display wording only - the underlying `Current Stage` value every spool carries (`"Fit-Up"`, `"Welding"`, `"PDQC"`, `"Ready for Painting"`, `"Packing"`, `"Dispatch"`, `"Completed"`) is untouched everywhere else it's used: the All Spools table, its filters, CSV exports, the Production dashboard's own stage tracking, and `current_stage_distribution`'s own keys. Renaming those strings directly would have silently broken every one of those.

**`website/js/config.js`**: new `SPOOL_STATUS_CONFIG.stageDisplayLabel` lookup, consulted only by `fabline.js`'s rendering: `Fit-Up -> "Under Fit-Up"`, `Welding -> "Under Welding"`, `PDQC -> "Under PDQC"`, `Ready for Painting -> "Pending Ready for Painting"`, `Packing -> "Under Packing"`, `Dispatch -> "Under Dispatch"`, `Completed -> "Shipment Complete"`. A stage not listed (e.g. "Production Order Not Released", "Spools Planned in Next Week", "Partial Fit-Up/Welding", "Under Painting" - which is already the raw stage name, so it happens to need no entry) just displays its own raw name, unchanged.

**`website/js/fabline.js`**: the card name, its hover tooltip, and the "Busiest stage right now" note's bolded stage name all now resolve through `stageDisplayLabel[stage] || stage` instead of the raw `stage` string directly. Every lookup that has to match the real data (`distribution[stage]`, `stageColor[stage]`, the bottleneck exclusion list) still uses the untouched raw `stage` value - only the three places text actually reaches the screen were changed.

Verified in a browser (auth-stripped local copy, same method as prior entries): rebuilt `dashboard_summary` from the real published bundle through the actual `generate_dashboard_summary()`. Confirmed via `document.querySelectorAll('.fabline__stage')` that all 7 renamed cards show the new wording in both their visible label and `title` tooltip (e.g. "Under Fit-Up: 277 spools"), and that the four unmentioned stages ("Production Order Not Released", "Spools Planned in Next Week", "Partial Fit-Up/Welding", "Under Painting") rendered unchanged. That day's real bottleneck happened to land on "Under Painting" (unmapped), confirming the note's fallback-to-raw-name path works correctly for a stage with no display label. No console errors.

### 2026-09-22 - English/Thai language toggle, site-wide

The person floated this once before (see the 2026-09-21 handoff, "parked, not implemented") and brought it back up. Scoped it with two questions first: which pages (answer: all of them) and how deep - UI chrome only (nav, headers, labels, buttons, tooltips, static copy) vs. also translating chart/table-generated content. Chose UI chrome only: dynamically-rendered chart legends/axis labels and `<table>` column headers stay English, since those are generated per-chart across a dozen-plus JS files and would have made this a much larger, riskier change for comparatively little gain (a Thai-speaking floor supervisor mainly needs the page's labels and headings, not axis tick text).

**New `website/js/i18n.js`**: mirrors the existing `theme.js` pattern (immediately-invoked module, a visible pill-button widget mounted into `<div class="lang-toggle" id="lang-toggle"></div>`, `window.I18N` exposed for other scripts) but deliberately differs on one point - language is stored under a single SITE-WIDE `localStorage` key (`lang`), not per-page like theme, because a person's language is a property of them, not of which dashboard tab happens to be open. A ~240-entry `DICT` of `{ key: { en, th } }` pairs, an `apply(lang)` pass that walks `[data-i18n]` (textContent), `[data-i18n-title]`, `[data-i18n-placeholder]`, `[data-i18n-aria-label]` and re-runs instantly on every toggle click (no page reload needed, unlike the theme toggle - nothing here touches a Chart.js canvas).

**Every page** (`index.html`, `dashboard.html`, `production.html`, `quality.html`, `packing-dispatch.html`, `painting.html`, `login.html`) got the toggle widget wired in next to the theme toggle (top-right, fixed position on `login.html`, which has no header), plus `js/i18n.js` loaded after `js/user-menu.js` - that ordering matters: `user-menu.js`'s own `DOMContentLoaded` handler (which builds its portaled dropdown and snapshots its "Logout" label text) has to run before `i18n.js`'s translation pass, or the dropdown's dynamically-built markup wouldn't have `data-i18n` attributes yet to translate. `website/js/user-menu.js` itself got `data-i18n`/`data-i18n-title` attributes added to its templated HTML, and its "Signed in as"/"Logout"/"Click to confirm"/"Couldn't sign out" strings now resolve through `window.I18N.t()` at the moment they're shown rather than being hardcoded - the "Logout" default-label reset in particular had to become a function call instead of a value snapshotted once at build time, otherwise it would freeze in whichever language was active before `i18n.js`'s own pass ran.

**Coverage differs by page**, proportional to how much was already open in this session: `index.html` (hub) and `dashboard.html` (Projects) got full topbar + KPI strip + every chart-card heading + tabs + filter-bar labels + footer. `packing-dispatch.html` and `painting.html` got the same depth (topbar, KPI strip, every chart-card heading, tabs, filter labels, footer). `production.html` and `quality.html` got topbar + KPI strip + footer + (production only) the global chart filter labels, but NOT their own chart-card headings (e.g. "Spool Distribution", "Top 10 Rework Types" are still English) - a scope cut made to keep the session tractable, not a technical limitation. `login.html` got its tagline, field labels, submit button, and all 5 Firebase auth error messages translated. Across every page, `<table>` column headers, dynamically-populated dropdown option lists (project/week/material/etc.), and Chart.js-rendered text (axis labels, legends, datalabels) are unchanged - by design, per the UI-chrome-only scope.

**Bug caught during verification, fixed**: three files rebuild a project-filter `<select>`'s default option at runtime from a hardcoded English string, discarding whatever `data-i18n` markup was there originally the moment real data loads - `website/js/stageAgeing.js` (`dashboard.html`'s Stage Ageing "Project" filter), `website/js/packing-tables.js` (`packing-dispatch.html`'s table project filter), `website/js/painting-tables.js` (`painting.html`'s table project filter). All three now build that option's text through `window.I18N.t("common.allProjects")` (with an English fallback if `I18N` somehow isn't loaded) and keep the `data-i18n` attribute on the freshly-built element, so a language toggle *after* the dropdown repopulates still re-translates it correctly. Found by literally reading the live-data preview's page text after toggling to Thai and noticing "All Projects" hadn't translated on two of three project-filter dropdowns - `pending-project-filter` on `painting.html` was unaffected because that one only ever `appendChild`s new options and never touches the existing default option's markup.

Verified in a browser (auth-stripped local copy of `website/`, same method as prior entries, against the repo's real published data bundle - 13,139 real spool rows on the Projects dashboard, not synthetic data): loaded all 7 pages, toggled EN↔TH on each, confirmed the translated text swaps instantly with no reload and no console errors, confirmed the language choice persists across page navigation (site-wide `localStorage` key, as designed), and specifically re-checked all three "All Projects" dropdowns after the bug fix. Every `data-i18n*` reference across every page cross-checked programmatically against `DICT`'s keys - zero missing. Pushed to `origin/main` as commit `6cc5f34` after the person confirmed.

### 2026-09-22 (cont'd) - Language toggle: brought Production and Quality up to full depth

The person asked "are all pages covered?" after the previous entry's push, which surfaced the known gap directly - confirmed `production.html`/`quality.html` only had topbar/KPI/footer, not their own chart-card headings. Asked to bring those two up to the same depth as the other four pages; they said yes.

Added ~55 more `DICT` entries to `website/js/i18n.js` (production.* and quality.*) and `data-i18n` attributes to every remaining static heading/button on both pages: every `charts-grid__head`/`chart-card__head` `<h3>` (Spool Distribution, Ideal vs. Actual Time, Delayed vs. In Time by Project, the full Backlog by Operation sub-tree, Currently on Hold, Currently in Rework, the entire (currently `hidden`) Material Handover section including its own 4-card KPI strip, Stage-wise Ageing by Category's 6 joint-count sub-cards, on `production.html`; Overview, Top 10 Rework Types, First Offer Outcome, Rework by Project, Open Rework & Hold by Project, Trend & Repeat Cycles, Rework Rate Over Time, the (currently `hidden`) Welder Performance section's 5 sub-charts, on `quality.html`), every `Export to Excel`/`Download ...` button (reusing the existing `common.exportToExcel` key where the text is identical), the "Group by"/Day/Week/Month trend-granularity control on `quality.html`, and `production.html`'s Spool List table chrome - the heading, "Clear All Filters", and the "← Prev"/"Next →" pagination buttons (the arrow glyphs stay outside the translated `<span>` so they don't get swapped with the text). Table `<th>` headers and everything Chart.js draws stay English, same scope boundary as every other page.

Checked before assuming it was safe to translate: grepped every touched button/heading's `id` against `production-charts.js`, `production-table.js` for any `.textContent =`/`.innerHTML =` reassignment that would silently clobber a translation the way the previous entry's bug did - none of the export/download/pagination buttons on either page get their displayed text rewritten at runtime (only `.disabled`/`.onclick`, or a separate `dataset.backlogLabel` used purely for the exported Excel sheet name, untouched by the `data-i18n` attribute added alongside it).

Verified the same way as the initial rollout: auth-stripped local preview against the real published bundle (10,121 rows on Production, real Quality rework data), EN↔TH toggle on both pages, no console errors, and the same programmatic zero-duplicate/zero-missing-key check re-run against the now-297-entry dictionary. Pushed to `origin/main`.

### 2026-09-23 - Design polish pass: Projects (clean), Painting and Production (two real mobile/overflow bugs fixed)

The person asked for an Impeccable-skill "polish" pass. Scoped it first rather than running loose across all 7 pages on a live production tool - agreed to start with the Projects dashboard. That page turned up nothing: checked desktop (1440px) and mobile (390px) layout, dark mode, text contrast on every secondary/hint label (measured programmatically, 5.3-6.8:1, all clear of WCAG AA), focus-ring visibility, and console/network (136 requests, zero errors) - all clean, consistent with how much prior work this exact page has already been through per this file's own history (contrast fixes, overflow fixes, badge positioning, entrance animation, dark-mode tokens). Reported that honestly rather than inventing changes to justify the pass, and asked what to check next; the person named Painting and Production.

Same method on both: real published data, desktop + mobile + dark mode, contrast measured not eyeballed, console/network checked. Two initial "finds" turned out to be false alarms worth recording so a future pass doesn't re-chase them - a seemingly cramped 10-project chart legend on the earlier Projects check (verified via Chart.js instance inspection: canvas dimensions were proportionate, just hard to judge from a downscaled screenshot) and an apparently 862px-tall, oddly oversized "Internal vs External Blasting" chart card on Painting (verified via the chart's own config: `indexAxis: 'y'`, 20 weekly bar-pairs, `maintainAspectRatio: false` - the height is deliberately data-driven, already explained in a `painting.css` comment from 2026-09-04, not a bug).

Two real ones, both fixed:

**`website/css/painting.css`** - the 8-tab table-toolbar tablist (`All RFP-Done Spools` through `In Plan, Not RFP in DPR`) wraps via `flex-wrap: wrap` once it doesn't fit one row, which is true at almost every real viewport width - the tabs' natural content width (~1340px) only fits below the site's own 1440px `--max-width` container, and 8 items of uneven width wrapping via flexbox pack however many fit per line, producing a ragged 2-then-1-then-2-then-1 pattern rather than a scannable list. Confirmed this was specific to this page (not a shared-CSS problem): `packing-dispatch.html`'s 4 tabs fit one row cleanly at 390px and were left untouched. Fix: an unconditional 2-column CSS grid for `.tables-toolbar .tabs` on this page only, so every tab is the same width and rows always align - deliberately not a pixel breakpoint chasing the single-row case, since (a) the margin between "fits" and "wraps" is only ~100px wide at exactly the container's own max-width, and (b) these same 8 tabs now have Thai translations (this file's own EN/TH work, one entry up) that shift label length, which would keep invalidating any fixed breakpoint. Verified at 390px, 1000px, 1400px, and dark mode - clean aligned grid at all of them, tab click/pane-switch interaction still works, `impeccable detect --json` clean.

**`website/css/production.css`** - a real, user-facing bug, not just cosmetic: the global chart filter bar's "Project" group (label + the multi-select, which has its own `min-width: 160px`, + the "All Projects" reset button) is ~385px wide, wider than a ~360px mobile content area. The parent bar's `flex-wrap: wrap` only wraps whole groups onto new lines, not the items inside one group, so the oversized group's own overflow got silently clipped by the filter bar's rounded corners - the "All Projects" button was fully invisible on a phone, not just cramped. Fix: `flex-wrap: wrap` added to `.production-global-filters__group` itself, so the button drops to its own line instead of disappearing. Verified at 390px (button now fully visible and clickable, `scrollWidth` now equals `clientWidth`) and 1440px (still one row, no regression - `impeccable detect --json` clean on both changed files).

Not yet pushed to `origin/main`; waiting on the person's go-ahead.

### 2026-09-24 - Dashboard "Project Progress" chart: stages consolidated (this chart only)

Per the person: on the Dashboard page's Project Progress chart, Fit-Up + Partial Fit-Up/Welding + Welding + PDQC now show as one **Under Production** segment, Ready for Painting is relabelled **Under QC**, and Packing + Dispatch show as one **Packed** segment. Production Order Not Released, Under Painting and Completed are unchanged. The person explicitly scoped this to that one chart - nothing else was touched.

Implementation is entirely inside `drawProjectChart()` in `website/js/charts.js`: it regroups the per-project stage values after `buildStageBreakdown()` and passes an explicit stage order to `stageDatasets()` (which gained an optional second parameter defaulting to the old `SPOOL_STATUS_CONFIG.stageOrder`, so Weekly Progress still calls it unchanged). Merged segments reuse existing stage colours (Production = Fit-Up amber, Under QC = Ready for Painting purple, Packed = Dispatch magenta) rather than adding new ones. `config.js`, the data JSON, tooltips' underlying stage values, filters, tables and exports are unchanged. `dashboard.html`'s `charts.js?v=` cache-buster bumped to `20260924`.

Verified in a local auth-stripped preview: legend reads six items, dataset totals match the raw stage sums (773+208+78+185 = 1244 Production; 101+4714 = 4815 Packed), Weekly Progress legend still shows all eight raw stages, no new console errors. No Thai strings were added (the chart legend takes its labels straight from the data, not from `i18n.js`) - if Thai labels for these three names are wanted, that is a separate small change.

### 2026-09-25 - Fabrication Line: "Planned" card now counts every future planned week

Per the person: the card previously counted only spools at Fit-Up whose Week equalled today+7 (Week 27 when today was Week 26 = 674), so the 464 Week 28 spools stayed inside plain Fit-Up. They plan 3-4+ weeks ahead, so it now counts every non-hold Fit-Up spool whose planned Week number is greater than the current fiscal week (`src/summary.py -> generate_dashboard_summary()`; week number parsed from the "Week N" text). Against the 2026-09-25 published data that gives 1,138 (674 + 464), leaving Fit-Up at 60. The `current_stage_distribution` key is unchanged ("Spools Planned in Next Week"); the card now *displays* as "Spools Planned in Future Weeks" via `stageDisplayLabel` in `website/js/config.js`. Known limit: Week labels carry no year, so near the fiscal-year wrap (e.g. today Week 51, plan for Week 3) those spools would not count as future. Takes effect on the next pipeline run/sync; verified the mask logic against the published master_spools, not a full pipeline run.

### 2026-09-25 (cont'd) - Drive sync now triggers the website deploy

Found while checking a sync: `drive-sync.yml` commits fresh `website/data/*.json`, but it pushes with the default `GITHUB_TOKEN`, and GitHub does not fire other workflows for such pushes - so `deploy.yml`'s `on: push` never ran and the live site kept serving the previous data until someone dispatched "Deploy Website" by hand. Fix: `drive-sync.yml` gained `actions: write` permission and, right after its `git push`, runs `gh workflow run deploy.yml --ref main` (only when a commit was actually made). Not yet proven on a scheduled run - confirm after the next hourly sync that a "Deploy Website" run (event `workflow_dispatch`) appears right after it.

### 2026-10-02 - Sync workflow: added a guaranteed daily 10:30 AM run

Per the person: `drive-sync.yml` gained a second cron, `30 3 * * *` (10:30 AM Thailand time = 03:30 UTC; assumed UTC+7 from the repo's commit timestamps). The existing hourly cron (`0 * * * *`) is untouched - note it is hourly, not every 4 hours or every 15 minutes as the person and the old comment believed. Because the pipelines normally run only when Drive files changed, the 10:30 run is made unconditional: the `if:` on the four pipeline steps and the commit step now also accepts `github.event.schedule == '30 3 * * *'`. This keeps date-dependent outputs (e.g. the Fabrication Line planned-weeks card, which rolls over each fiscal week) fresh even on days with no uploads. The commit step then dispatches the deploy as before. GitHub may delay scheduled runs by several minutes at busy times; verify after the first 10:30 run. The stale "Every 15 minutes" comment above the hourly cron was left as is.

### 2026-10-02 (cont'd) - Sync workflow: hourly schedule changed to every 4 hours

Per the person: `drive-sync.yml`'s base cron went from `0 * * * *` (hourly) to `0 */4 * * *` (00:00, 04:00, 08:00, 12:00, 16:00, 20:00 UTC = 07:00, 11:00, 15:00, 19:00, 23:00, 03:00 Thailand time), matching what the person already believed it was. The stale "Every 15 minutes" comment above it was corrected at the same time. The daily 10:30 AM run (`30 3 * * *`) is unchanged and still always re-runs the pipelines. Consequence: an upload to Drive can now take up to ~4 hours to appear unless the person triggers "Run workflow" by hand or it lands just before the 10:30 run.

### 2026-10-02 (cont'd) - Planned-in-future-weeks card: now also counts SIOP-only spools

The person asked why the card (463 that day) missed Week 29 spools from the October SIOP Planned Spools file. Traced: that file *is* read (7,557 rows), but only as a fallback that fills a blank **Planned Start**; the **Week** column comes solely from the Weekly Production Planning workbook. So 175 Fit-Up spools (Siemens 131, VOGT Tallgrass 2 26, VOGT Tallgrass 1 9, NE Viola 9), all with Planned Start in fiscal Week 29, had a date but no Week, and the card's Week-based test skipped them. Fix (`src/summary.py -> generate_dashboard_summary()`): when Week is blank, use the fiscal week of Planned Start. Checked against the published data: 463 -> 638 (463 Week 28 + 175 Week 29). The `Week` column on the spools themselves is deliberately NOT filled, so Weekly Progress and the All Spools table are unchanged. Still uncounted: 3,047 "Production Order Not Released" spools and 4 Fit-Up spools with neither Week nor Planned Start. Whether the SIOP file lists further spools that are absent from the DPR (and so cannot appear on the dashboard at all) was not checked.

### 2026-10-08 - Spool Traveler: spool search enabled (joint details still unavailable)

The Spool Traveler page (added as a Coming Soon page in PR #4) now searches the real published spool records. The landing-page tile is unchanged and still reads Coming Soon. Search matches Project (code or name), Drawing and Spool; Project + Drawing + Spool (the record's Composite Key, confirmed unique across all 14,475 records) is the item. One match opens directly; several matches show a candidate list and nothing renders until one is picked, and only that record is ever read for the status trail. Example: spool `V17565-PIND-0012-01` exists under both `1-V17565-PIND-0012` and `2-V17565-PIND-0012` in the same project, so it correctly offers two candidates with different PDQC dates.

Stage dates come from the spool record (release, PDQC, ready for painting, painting, packing, dispatch); PDQC is labelled Production and Ready for Painting is labelled QC. Material, Plan and FQC have no published date and say "No date published". Fit-up and welding dates are deliberately NOT read from the spool record.

Joint-level details are not shown: the repository has no signed-in-only data path (Firestore/Storage are described in `docs/work-queues-setup.md` but not enabled, and every data file is a static file in a public repo), so the joint section shows "Joint details unavailable" with an explanation. Nothing new is published: no new data file, endpoint or stored copy, no workbook filenames in the page. What a secure connection needs is written up in `docs/spool-traveler-joint-data.md`, including the matching rules and an acceptance case. QR lookup is left for later; no QR codes were generated and no labels changed.

Files: `website/spool-traveler.html`, `website/js/spool-traveler.js` (new), `website/css/spool-traveler.css`, `docs/spool-traveler-joint-data.md` (new). Verified in an auth-stripped local preview against the real published data: ambiguous query, candidate selection, single-item isolation (switching between the two drawings above), unique match, no match, too-short query, load-failure state, and 375px width with no horizontal overflow. Opened as a PR for review; not merged or deployed.

### 2026-10-08 (cont'd) - Spool Traveler: Plan, Material and FQC dates

Per the person: Plan is the Planned Start date, Material is the Material Handover workbook's handover date, and FQC is the DPR Detailed Sheet's column BE. All three now show on the Spool Traveler's status trail.

Plan needed no pipeline change (`Planned Start` was already published). FQC: `src/reader.py -> read_fabrication()` takes the column at letter `fqc_column_letter` (`BE` in `config/settings.json`) by position, before the header rename, converts it as a date and publishes it as `FQC`. Position is used because the header text at BE was not known; the header found there is logged on every run (`reading FQC dates from column BE (header '...')`) so a layout change shows up in the log. If the sheet is narrower than BE it warns and FQC stays blank. Material: `src/merge.py -> apply_material_handover()` joins the workbook's `MH Handover Date` onto the master by the full Project + Drawing + Spool key (latest date if a spool repeats) and publishes it as `Material Handover`; the pipeline reads it best-effort, so a missing workbook just leaves it blank. Both new fields are display-only; no stage, ageing or rule reads them.

`scripts/sync_drive.py` gained a `production` Drive subfolder -> `data/upload/production/`, because the Material Handover workbook was never being synced (the old docstring said Production needed no subfolder, but the workbook is read from that local folder). A missing Drive subfolder is skipped with a message, as for the others. Side effect: the Production dashboard's Material Handover section, which has had no data, will start populating once the file is in that Drive folder.

Front end (`website/js/spool-traveler.js`): the three stages read `Planned Start`, `Material Handover` and `FQC`. A field the published data does not carry at all shows "No date published"; a blank one shows "Not yet".

Verified: 5 new unit tests (`tests/test_spool_traveler_dates.py`); the full suite has the same 34 failures before and after, which pre-date this change (date-dependent summary tests; `tests/test_production_classify.py` imports a module that no longer exists). UI checked in a local preview with sample values injected for the two `V17565-PIND-0012-01` drawings. NOT verified against the real DPR: the actual header at column BE, and real handover dates, appear only after the first sync from this change - check the run log line above.

### 2026-10-08 (cont'd) - Spool Traveler: FQC removed

Per the person: FQC was confusing and Ready for Painting already marks the QC sign-off, so it is removed from the Spool Traveler completely. Checked against the published data first: of spools with both dates, FQC fell before PDQC for 1,712 and on the same day for 4,878, so placed after PDQC the trail would have contradicted itself about as often as it agreed. This also restores the original decision in `docs/decision_log.md` that `7. FQC` is not tracked.

Removed: the FQC stage on the page (the trail is now 8 stages, grid columns 9 -> 8), the DPR column-BE read (`extract_column_by_letter()` in `src/reader.py`), the `FQC` constant, the `fqc_column_letter` settings keys, the `FQC` field in `master_spools`, and their tests. Plan (Planned Start) and Material (Material Handover) are unchanged. After the next sync the published bundle no longer carries `FQC`. The 34 failing tests noted earlier are unrelated and unchanged.

### 2026-10-08 (cont'd) - Production: Material Handover charts start at the current FY's Week 1

Once the Material Handover workbook began syncing (see the Spool Traveler entry above), the Production page's Material Handover section filled with all history back to June 2025 (7,380 items, 70 weekly bars). Per the person, those charts now start from the current fiscal year's Week 1 only.

`src/production/material_handover.py -> restrict_to_current_fiscal_year()` runs once at the top of `build_material_handover_summary()`, so every KPI and chart (status donut, pending reasons, department, material, monthly volume, weekly inch-dia, first-time split, first-pass yield, timeliness) uses the same slice. An item stays if its Handover Date is on or after FY Week 1 (a Monday, from `utils.py -> week_number_to_start_date(1)`; 30 Mar 2026 for FY27) or if it has no Handover Date. Dateless items are kept because they are still open, so dropping them would understate today's pending count; there is no date to place them in a year by. This is a judgment call and easy to flip. The bundle gains `fiscal_year_start`, and the section header shows "Current fiscal year only: handovers from FY Week 1 (30 Mar 2026), plus items still open." The monthly chart's first bar is a partial "Mar 2026" (30-31 Mar). The filter follows the fiscal year automatically, so it moves to FY28 Week 1 (6 Apr 2027) by itself.

Verified: 4 new unit tests (`tests/test_material_handover_fy.py`), page text checked in a local preview with `fiscal_year_start` injected. Not yet seen with real data; the numbers change on the next sync after merge.

### 2026-10-08 (cont'd) - Material Handover: F11 = P11 merged, "By Concern Department" chart removed

Per the person. (1) The F11 = P11 thumb rule (2026-09-04) was applied only to the DPR's Material column, but the Material Handover workbook has its own Material column, so "By Material" still showed one stray F11. `read_material_handover()` in `src/reader.py` now applies `normalize_material_grade()` too. A new test reads a small real workbook and fails without the fix. (2) The "By Concern Department" chart is removed as not useful: the card, its render call and `department_breakdown` in the Production bundle, `build_department_breakdown()` and the `MH_DEPARTMENT` constant, and its translation string. The workbook column mapping is left as is, so the column is still read, just unused. The two remaining breakdown cards now fill the row (`.activity-charts-grid--two` in `website/css/production.css`, desktop width only; below 900px they still stack as before).

Verified: 14 Material Handover and grade tests pass; local preview shows 2 equal cards at 1280px and one column at narrow width. The published numbers change on the next sync after merge (F11 disappears from "By Material", its 1 item moves into P11).

### 2026-10-12 - Stage Age (excl. Hold Period) no longer subtracts the material-hold weeks

Reported on spool `1-V17565-PIND-0085` / `V17565-PIND-0085-02` (Ready for Painting 15 Sep, now Under Painting): Stage Age 19 but Stage Age (excl. Hold Period) 0. Cause: the Material/Hold Status week gap (Week Planned vs Initial Week Planned, 67 working days for this spool, Total Age 93 -> 26) is one flat number, and it was subtracted from Stage Age as well as Total Age, then floored at 0. The delay happened before the spool reached its current stage, so a spool with a big material delay showed 0 at every later stage.

Per the person (option A): the reduction now applies to Total Age (excl. Hold Period) only. `src/ageing.py -> apply()` sets Stage Age (excl. Hold Period) equal to Stage Age (which already excludes Rework Hold ledger periods); the column stays so the website and exports keep working, and the column tooltip in `website/dashboard.html` says so. The Production dashboard's own age figures are a separate code path and are unchanged.

Tests: `tests/test_ageing_material_hold_exclusion.py` updated (new test uses a 67-day gap on an Under Painting spool). The 10 failures in `tests/test_ageing.py` are identical before and after (pre-existing, date-dependent). Numbers change on the next sync after merge.

### 2026-10-24 - Cutting Station: Accepted plans filters, DD-MM-YYYY dates, Whole plan boxes, Release a piece (script v5)

Per the person, after the team's first feedback. (1) **Accepted plans** (Cutting Plan section): Project Code column before Plan No., filters (plan no. search, Project Code, Saved/Not saved on Drive, plan date from/to) and a Download list (Excel) button; each row also has its own Save to Drive button. (2) **Whole plan** boxes (Cutting: all pipes, Beveling: all pipes) on the Cutting & Beveling Status screen. (3) **All dates DD-MM-YYYY** on the whole Cutting Station page: typed date boxes (a browser date box cannot be forced to this format), PDF, file names, Drive plan files and Drive master sheets; every Excel download now holds real Excel dates (dd-mm-yyyy), not text. The page still sends YYYY-MM-DD to the script, which stores DD-MM-YYYY and reads both forms, so old rows keep working. (4) **Release a piece** (cannot be cut at the shop - damaged or rusted end etc.): Release button per piece with reason, remark and whether the length goes back to the pipe (editable amount) or is scrap; the piece is greyed and no longer counts in progress or in the handover warning; Undo release; a Released pieces list with an Excel (re-plan cut list in the cut-list columns, master workbook spool and pipe corrections); Download plan (PDF) from the status screen marks released pieces and corrects each pipe's remain.

Files: `website/js/cutting-plan.js` (date helper `CutStation.D`, Accepted plans, PDF marks), `website/js/cutting-status.js`, `website/js/material-handover.js`, `website/cutting-plan.html`, `website/css/cutting-plan.css`; Apps Script `drive-inbox.gs` v5 (deployed 2026-10-24: new Releases sheet created automatically in the Cutting master; actions releasePiece, undoRelease, getReleases; openPlan, getCutSummary and getReport aware of releases). The pipe-length mismatch warning in the Cutting Plan section still reads accepted plans from the browser that accepted them, so it can show a harmless warning after a release.

### 2026-10-24 - Cutting Station: Material Handover is now per ITEM (BOM), not per spool (script v6, new hourly BOM job)

Per the person. The Material Handover section lists each spool's BOM items and the user ticks, per item, (1) **Received** from store / cutting station and (2) **Handed over** to the groups. Pipe lines (unit MM) are not ticked by hand: they count as received when the matching cutting piece is cut AND bevelled in the Cutting & Beveling Status (matched by item code + length, else item code). Per spool a Status badge is computed from the Received ticks: all received = Complete material available, some = Partial MNA, none = Material balance. Plates are shown like fittings. The old per-spool handover records are kept untouched in their sheet (fresh start, per the person); the page no longer uses them.

Speed and storage: the page loads nothing big until the user picks a Project (+ optional week/group/drawing/spool) and presses **Load data**; one project is a 0.4-1.1 MB file. Only ticked items are saved (sheet `Items` in the private Material Handover master; one compact History row per spool per save in `ItemHistory`). The full BOM would be ~1 M cells (limit 10 M), and only touched items are stored anyway.

How the BOM gets to the page: the daily `Drawing Line List DD-MM-YYYY.xlsx` (28 MB, ~390 MB of sheet XML, 92,456 item lines, 12 projects on 2026-10-16) is uploaded by the team into the Drive `BOM/` folder. `scripts/build_bom.py` (workflow `.github/workflows/bom-build.yml`, hourly at :20, or Run workflow) streams the newest file and writes `BOM/data/<project>.json` + `_manifest.json` back to Drive (needs the tracker service account to have EDITOR on `BOM/`; nothing goes into this public repo). Apps Script v6 (`drive-inbox.gs`) serves them (actions getBomManifest, getBomProject, getItemStates, getPipeStatus, saveItemStates). Item identity = Project|Drawing|Spool|Item code|n-th line with that code. Week and Group come from the tracker's published spool data (projects not in the tracker, e.g. TJ/25-26/170 and 171, show blank week/group).

Files: `website/js/material-handover.js` (rewritten), `website/cutting-plan.html` (section markup), `website/css/cutting-plan.css`, `scripts/build_bom.py`, `.github/workflows/bom-build.yml`; Apps Script `Documents/Cutting Plan/drive-inbox.gs` v6 (deployed).

### 2026-10-24 (cont'd) - Material Handover: Project list shows only the code; Week and Group accept pasted lists

Per the person. The Project dropdown now shows only the project code. Week and Group are multi-line boxes: type one value or paste a list copied from Excel (one per line, or separated by commas, semicolons or tabs); a spool is kept if it matches ANY value. Week matches by number ("27", "W27" and "Week 27" are the same week, and "1" does not match "Week 12"); Group matches the exact name (case does not matter). After loading, a line lists the weeks and groups found in that project to copy from. File: `website/js/material-handover.js`, `website/cutting-plan.html`, `website/css/cutting-plan.css`.

### 2026-10-24 (cont'd) - Material Handover: Week and Group are pick-list dropdowns (plus type / paste)

Per the person. Week and Group are now dropdowns with a tick box per value (the weeks and groups of the chosen project, with spool counts, from the tracker data), and each dropdown also has a box above the list to type or paste values. A spool is kept if it matches any ticked or typed value. The list is read only when a dropdown is first opened (it is the tracker's published spool file, downloaded once and shared with Load data); a Clear button empties the selection; changing the project resets both. Files: `website/js/material-handover.js`, `website/cutting-plan.html`, `website/css/cutting-plan.css`.

### 2026-10-16 - Projects page: global project filter

Per the person: a Project filter between the KPI cards and the Fabrication Line that scopes everything below it. One select ("All Projects" or a project). It filters the Fabrication Line (including the Holds & Reworks strip and the "planned in future weeks" card), Overview charts (Project Progress, Weekly Progress, Ageing Distribution), Stage Activity (Fit-Up DB, Welding DB, Painting), Stage Throughput, Stage Ageing, S-Curve, the Hold & MNA chart, and the three tables (All Spools, Oldest, Exceptions). The KPI cards stay on all projects, as the filter sits below them; a line under the filter says so.

Two pipeline additions make this exact instead of approximate. `dashboard_summary.by_project[code]` now carries each project's own Fabrication Line distribution and Holds & Reworks counts, computed by the same code as the all-projects line (`src/summary.py -> _fabline_block()`, split out of `generate_dashboard_summary()`); the browser cannot derive it because the hold flag is not published per spool. `activity_metrics` records are now one per day and project (`project_code`), and the page still sums records per bucket, so the all-projects charts are unchanged (about 1.5k records instead of 333). Stage Ageing and S-Curve already had a project select; the filter now drives that select and locks it while a project is chosen. The two hold charts are keyed by Project Name, so a project whose name is shared with another code would also show that code's holds.

Front end: `website/js/projectFilter.js` (new) builds a filtered view of the loaded store and hands it to each section; `app.js` gets `renderScoped()`; `tables.js` gets `applyScope()` (re-scopes the tables in place and rebuilds their filter options); `data.js` helpers take an optional row set. An older data file without `by_project` shows a notice instead of all-project numbers under a project's name.

Verified: 3 new unit tests (`tests/test_project_filter_data.py`: per-project lines add up to the overall line, held spools excluded, activity rows per day and project). The 10 failures across `tests/test_summary.py` and `tests/test_pipeline.py` are identical before and after (pre-existing). Browser check with stand-in per-project data injected into a local copy (the real data file has no `by_project` until the first sync): switching to one project updated the Fabrication Line, all three Overview charts, the activity charts, the tables (2,904 spools, 23 exceptions), the Oldest table, and locked the Stage Ageing select; switching back restored every number. The real per-project numbers appear after the first sync following merge.

### 2026-10-16 (cont'd) - Packing & Dispatch: All Spools table headers were shifted one column

The All Spools table's data was right but its headers sat one column off: "Project Code" over the project name, "Spool No." over the drawing, and so on, ending with a blank header over Item Category. Cause: the table has a hidden Project Code column (for the project filter), so DataTables counts 13 columns, but `website/packing-dispatch.html` had only 12 header cells, with no cell for the hidden one, so every label after the first slid left. Fix: header row now reads Project Name, Project Code (hidden), Drawing No., Spool No., Box No., ... like the Boxes table already does. Checked every table on the page (Project Summary, Shipments, Boxes, Spools): the others already had matching header counts. Excel export headers were affected the same way and are fixed by the same change.

### 2026-10-16 (cont'd) - Project filter now drives the KPI cards too

The first version of the Projects page's project filter left the KPI cards on all projects (the filter sits below them, and the request said "everything below"). The person asked whether the cards should follow it; they should, so they now do. `src/summary.py` splits the KPI numbers into `_kpis()` and publishes them per project as `dashboard_summary.by_project[code].kpis` (same function as the all-projects cards, so oldest spool and planning variance are real per-project values, not browser arithmetic). The page feeds the cards the filtered view; the line under the filter now reads "Applies to the key metrics above and everything below." An older data file without per-project KPIs shows the existing notice. Tests: one new case (per-project KPIs match each project's own spools and add up to the overall total); the 10 failures in `test_summary.py`/`test_pipeline.py` are unchanged. Browser check with stand-in per-project KPIs injected: one project showed 2,904 spools matching the table count, and switching back restored 14,482. Real per-project values appear after the first sync following merge.

### 2026-10-19 - New look: "Studio" skin in DEE Maroon (tonal), site-wide

- **Asked:** try the HorizonX Studio Kit look on the site, finalise the DEE Maroon (tonal) variant, close up the white gap between stacked bar segments, theme the hub plus the Testing and Coming Soon pages, and push it live.
- **What it is:** a front-end-only skin. `website/css/studio.css` (new) overrides the existing design tokens (flat white cards, 21px corners, pill buttons and filters, large KPI numerals that scale with their card, maroon colour blocks) and a few component rules; it carries no data or behaviour. Every page has `data-skin="studio"` on `<html>` and links the file last in `<head>`.
- **Charts:** `website/js/studio-theme.js` (new, loaded right after `chartTheme.js` on Projects, Production, Quality, Painting and Packing & Dispatch) switches off the gradient and drop-shadow bars, uses flat bars with a 4px corner, maroon tooltips and dark labels on light treemap boxes. Data colours are untouched, so a stage looks the same on every page. Stacked segments are separated by a hairline (0.5px border, 2px corner) instead of the old 2px white border.
- **Landing page and the rest:** hub tiles now use one maroon family (Live = dark pill, Testing / Coming Soon = soft pill; the alternating indigo accent is gone). Work Queues and Spool Traveler point their own `--ice` / `--bg-0` / `--surface` fallbacks at the skin. The page header's corner flag and the maroon-to-indigo hairlines (header, sign-in card) are now maroon only. The three Testing / Coming Soon SVG icons use dark maroon instead of indigo (`icon-cutting-plan.svg`, `icon-spool-traveler.svg`, `icon-work-queues.svg`). The department PNG icons are unchanged.
- **Dark mode:** the skin has dark variants of every colour block; checked on Work Queues, other pages follow the shared dark tokens.
- **How to undo:** remove `data-skin="studio"` from `<html>` (the CSS is all scoped to it) and the `studio-theme.js` script tag; nothing else depends on the skin.
- **Verified:** loaded the hub, Projects, Production, Work Queues, Spool Traveler, Cutting Station and sign-in pages locally with the real published data: skin applied, no console errors, charts built (12 on Projects). Not checked: the wide-desktop layout in the browser pane (the pane is about 700px wide), and Quality / Painting / Packing in dark mode.

### 2026-10-21 - Material Handover round 2 is LIVE (script v7)

Per the person's suggestions. Items: (1) Remark box per item (user-typed, e.g. why it is MNA), included in both Excel files. (2) Surface area per item from the BOM column Surface Area Out, shown to 3 decimals, plus a spool total (build_bom.py FORMAT 2 adds it as the 8th value of each line). (3) Return a received fitting (Dent / Wrong ICD / Other): the item goes back to not received and not handed over, is listed under Returned items (own card + Excel), and the return closes when it is received again (sheet Returns). (4) The Group of a spool can be edited on its row and is saved with the data (sheet SpoolGroups, change logged in ItemHistory). (5) ICD, Drawing No. and Spool No. accept several values (type or paste a list; partial match from any end); Drawing/Spool moved into the Filter and tick card. (6) Status keeps the same wording with ', but spool handed over' added when items were handed over. (7) Download shown items (Excel, with Remark) and Download MNA list (all not-received items of the project). (8) Plan files are saved in Excel / PDF / JSON sub-folders inside each project folder; the existing VOGT 209-096 files were moved. No 'handed over before system start' feature (the person chose the simple version; the 'handed over but not received' pop-up stays). Files: `website/js/material-handover.js`, `website/cutting-plan.html`, `website/css/cutting-plan.css`, `scripts/build_bom.py`; Apps Script v7 (`drive-inbox.gs`: actions returnItem, getReturns, getSpoolGroups, saveSpoolGroups). Live test on a dummy project (save, return, group, receive again closes the return) passed and its rows were removed.

### 2026-10-21 (cont'd) - Cutting Plan: leading slash dropped from Group and Bevel

Per the person. Pasted or uploaded cut lists carry Group and Bevel as `/NPA11` and `/1F+1B`; the leading slash is now removed when the list is read, so the plan, PDF and Excel show `NPA11` and `1F+1B` (a slash inside a value stays). Already saved plans (VOGT 209-096) are unchanged. File: `website/js/cutting-plan.js`.

### 2026-10-21 - PDI date now comes from the RFP Spools Latest workbook (PDI Accept date)

- **Asked (Painting disagreed with the dates):** the site's PDI date was the Packing release date, not the date Painting's PDI was accepted. The person's rule: take the **PDI Accept date** from `RFP Spools Latest.xlsb` first and change every PDI date it covers (the file wins even when it differs); for anything it does not cover, keep the existing workflow. RFP is deliberately not touched.
- **How:** new optional source `input_files.pdi_accept` (pattern `*RFP*Spools*Latest*.xlsb`, Sheet1) read from `data/upload/quality/`, i.e. the Drive `quality/` folder the sync already mirrors; the person uploads it daily. `reader.py` -> `read_pdi_accept_dates()` returns one date per spool (Project Code + Drawing No + Spool No); `_apply_pdi_accept_dates()` overwrites the DPR's `PDI` column at the end of `read_fabrication()`, which every pipeline (Projects, Production, Quality, Painting, Packing) reads the DPR through, so they all see the same date. The Packing & Dispatch workbook then still fills a PDI that is blank after this (unchanged `merge.py` logic).
- **Reading the column:** it mixes Excel dates and text. A text cell can hold several DD-MM-YYYY dates separated by `/` (e.g. `12-11-2025/14-11-2025/17-11-2025`); the **latest** date wins, and so does the latest of any repeated rows for a spool. Blank cells and notes such as "Spool deleted" mean no date. New helper `utils.latest_date_in_mixed_cell()` (the older multi-date helper cannot cope with a column mixing numbers and text). Best-effort like the other optional sources: a missing or unreadable file only logs a warning.
- **Expected effect (measured on the published data of 2026-10-21 against the real file):** 8,710 spools take the file's date; 6,175 differ from the DPR - 6,095 move earlier (median 1 day, 90% within 4 days) and 12 move later; 68 spools that had no PDI (all at Under Painting, TJ/25-26/206 x39, TJ/25-26/188 x27, TJ/25-26/189 x2) get a date and so move to the **Packing** stage. 42 spools show a PDI on the site but have none in the file (TJ/22-23/097 x39, TJ/25-26/189 x3); they keep their current date.
- **Note:** the older comment under `packing_dispatch_merge` in `config/business_rules.json` still says the Packing workbook overrides the DPR; since 2026-08-20 it only fills a blank DPR value (see `merge.py` -> `apply_packing_dates()`). Not changed here.
- **Verified:** 5 new tests (`tests/test_pdi_accept_date.py`); the full suite shows the same 35 failures before and after (pre-existing). Dry run against the real file reproduced the numbers above. Not run: the full pipeline end to end (the DPR is only on Drive), so the first sync after merging is the real check.

### 2026-10-21 (cont'd) - Cutting Station: only allowed login emails can save; admin-only Daily summary (script v8)

Per the person. (1) Saving in the Cutting Station (save plan, save cutting/beveling ticks, release / undo release) is refused by the Apps Script unless the signed-in email is on the sheet **Allowed** of the Cutting and Beveling Status master (seeded once with cutting.station@, rajat.kumar@, rohitk.choubey@ and amit.kumar@deepiping.co.th; afterwards edit the sheet; an empty sheet allows nobody). Material Handover is not restricted. The page shows a yellow banner and greys out Save to Drive / Save changes / Release for people not on the list. (2) A **Daily summary** tab (button and section are only added for admins; the script refuses everyone else): per day, people who opened the page (new sheet **Visits**, one row per person per day, from go-live), plans saved, cutting and beveling ticks, releases, items received / handed over / returned, group changes, people who saved; click a day for the people; Excel with two sheets. Admins are the constant ADMINS in the script (rohitk.choubey@deepiping.co.th). Files: `website/js/daily-summary.js` (new), `website/js/cutting-plan.js`, `website/js/cutting-status.js` (section list is now CS.secNames), `website/cutting-plan.html`, `website/css/cutting-plan.css`. Live-checked: getAccess for the owner returns allowed and admin; the summary loads real data. Not live-tested: a refused save by a non-listed login (needs a second login; the check was simulated).

### 2026-10-21 (cont'd) - Daily summary moved to the home page; website sign-ins counted (script v9)

Per the person. The admin-only Daily summary is no longer a tab of the Cutting Station page: it is a panel at the bottom of the HOME page (`website/index.html`, built by `website/js/daily-summary.js` only when the script says the user is an admin; nobody else gets any markup). New column "People signed in to the website": `website/auth-guard.js` (on every page) sends one `logVisit` with area `site` per person per day (remembered in localStorage key `siteSeen`; the script de-duplicates anyway). The Visits sheet gets a 4th column Area (`site` or `cutting`; rows without it count as cutting). Counts start at go-live. The browser may keep an old auth-guard.js for up to ~10 minutes after a deploy. Live-checked with the owner's login: panel loads, sign-in count 1 for today.

### 2026-10-26 - Source files are found by name and read by their data, never by Excel file type

- **What happened:** the Painting Weekly Plan was uploaded to Drive as `Painting Weekly Plan-2-Sep-26.xlsb`. The Painting pipeline only looked for `*Painting Weekly Plan*.xlsx` (and opened it with openpyxl), so it logged "No workbooks found" and exited with code 1; the Painting page stayed on its last data (Sync run on `edfd10c`).
- **Rule now (asked by the person):** no source workbook may depend on a single file type. New `src/excel_compat.py`: `glob_excel()` matches the name only (any of .xlsx / .xlsm / .xlsb, case-insensitive, `~$` lock files skipped; a leftover extension in a configured pattern is ignored), `excel_engine_for()` picks pyxlsb for .xlsb and openpyxl otherwise, `load_workbook_any()` gives the Painting and Packing readers one workbook object for every format (.xlsb is copied in memory; whole numbers become ints again).
- **Applied to every source:** `reader.py` (DPR, Weekly, Line History, SIOP, RFP Spools Latest, Rework, Material Handover, Welder Performance, Project Master, Inspection Data) now chooses the engine from the file; the `file_pattern` values in `config/settings.json`, `painting_settings.json` and `packing_settings.json` are name-only (no extension). Painting and Packing find their sheets by name first and otherwise by the header row ("Project Code" / "Box No."), so a renamed sheet no longer matters. In date columns an Excel serial number is read as a date (an .xlsb hands dates over as numbers). `scripts/build_bom.py` (the separate hourly BOM job) now accepts `Drawing Line List DD-MM-YYYY` in .xlsx / .xlsm / .xlsb, and its workflow installs pyxlsb.
- **Not changed:** legacy .xls (the old binary format) is not read; the formats are the three above. Sheet names the configured pipelines look for first (e.g. DPR "Detailed Sheet") are unchanged; the optional sources already fall back to scanning every sheet for the right columns.
- **Verified:** 5 new tests (`tests/test_excel_any_format.py`); the full suite still shows the same 35 failures as before (pre-existing). The real `RFP Spools Latest.xlsb` loads through the new loader (2 sheets, 10,391 rows, ints preserved) and through the BOM `.xlsb` reader. **Not verified:** the actual new Painting workbook (it is only on Drive, so its layout is unseen); the first sync after merging is the real check - look for "read N spool row(s)" for the Painting file in the Painting pipeline step.

### 2026-10-30 - Week from the SIOP Planned Spools workbook when the Weekly workbook has none

- **Asked:** if a spool is not in the Weekly Production Planning workbook, take its Week No. from the SIOP Planned Spools workbook ("November SIOP Planned Spools"; the name changes every month, "SIOP Planned Spools" stays).
- **Change:** `merge.py` -> `apply_siop_fallback()` now fills a blank **Week** (as well as a blank Planned Start) from the SIOP workbook's "Week No." column (`config/column_mapping.json` maps "Week No." / "Week No" to `SIOP Week`). A Week the Weekly workbook provided is never overwritten. A bare number (31) is written like the Weekly file does ("Week 31"). The file is still found by `*SIOP*Planned*Spools*`, so a new month's name needs no change; if several months' files are in Drive, the newest file's row wins per spool.
- **Related fix:** a month-only filename was dated as last year when its month had not started ("November SIOP Planned Spools" in late October read as November 2025, i.e. older than the March and October files, so an older file would have won). `utils.extract_file_period()` now allows a month up to two months ahead to belong to the current year.
- **Checked on the real October SIOP file:** Sheet1 has "Week No." (text "Week N") for all 8,005 rows. Against the published data of 2026-10-30, none of the 5,981 spools with a blank Week is in that file, and 736 of its spools carry a different Week than the Weekly workbook - those keep the Weekly value by this rule. The November file was not available locally, so the effect of the change is only visible after the first sync (log line "SIOP Planned Spools fallback: filled Week for N spool(s)").
- **Verified:** 4 new tests (`tests/test_siop_week_fallback.py`); the suite shows the same 34 pre-existing failures as `main`.

### 2026-11-03 - Cut plan engine: kerf on the last piece, and shortest pipes (leftovers) first

Two user reports. (1) A job of 46 pieces on nine 6000 mm pipes planned only 42 and left a 6000 and three 5995 mm pieces as MNA: the engine charged the 8 mm kerf on every piece including the last, so those pieces needed 6008 / 6003 mm. (2) A user's email: the system opened the long pipe (4841) first and never used the 860 mm leftover. Fix in `website/js/cutplan-engine.js`: the pipes are now taken from the SHORTEST up and, for each pipe, the combination of the pieces still to cut that leaves the least waste is chosen (subset-sum on piece + kerf against pipe length + kerf, so the last piece of a pipe needs no kerf; a piece that fits only without kerf, e.g. 6000 on 6000, is accepted and leaves what is left). If that order would leave pieces over, the first-fit rule, the looser kerf rule and an exact search are tried and the one leaving the fewest pieces wins. Checked: the 46-piece job plans all 46 on 9 pipes; the email case puts 578 on the 860 pipe and 1067 + 301 on the 4841 pipe; plan VOGT 209-096 gives identical pipes and remain figures; 600 random cases were never worse than the previous engine and had no invalid pipe. Known effect: a short pipe is always used first even for one small piece.

### 2026-11-03 (cont'd) - Cutting plan PDF: as many pipes per page as fit

Per the person (shop floor wants the page used to the maximum, same font). The PDF no longer stops at 3 pipes per page: a page takes as many whole pipes as fit, and a pipe is never split across two pages (if it does not fit in the space left it starts the next page; only a pipe taller than a page still continues, marked "(continued)"). Example: plan VOGT_206-392_WEEK-33 (81 pieces, 27 pipes) went from 10 pages to 8. File: `website/js/cutting-plan.js` (buildPdf, MAXBARS removed).

### 2026-11-03 (cont'd) - Accepted plans lists Drive plans; pipe description on each pipe

Per the person. (1) The Accepted plans list now also shows the plans saved to Drive by anybody (Apps Script listPlans; Drive stores the project as TJ_25-26_206, shown as TJ/25-26/206), marked "from Drive", with View (opens the plan via openPlan), Excel list included; no Undo for them (undo only concerns this browser); a plan that is also in this browser shows the browser's row. A plan accepted on another computer and saved to Drive can therefore be found. (2) Each pipe now shows, under its heading on screen and in the PDF (not in the Excel files), the line "Description, Item Category Code, Nominal Size, Schedule" of its Item Code from the Drawing Line List, e.g. SP010440 -> "Seamless Pipe, CS, DN 100, SCH 40/STD". It is looked up in the background (getBomProject, once per project per page visit; the plan is never delayed), stored in the plan record as `bars[].spec` when the plan is accepted, and filled in on screen for older plans; empty when the item is not in the BOM or the BOM is unavailable. `scripts/build_bom.py` FORMAT 3 keeps the Schedule as the 9th value of each item line (the job must run once to refill the files). Files: `website/js/cutting-plan.js`, `website/css/cutting-plan.css`, `website/cutting-plan.html`, `scripts/build_bom.py`.

### 2026-11-06 - Remain inventory (leftover pipe pieces) with Scrap list (script v10)

Per the person, as agreed question by question: a LIST ONLY (no change to the Cutting Plan, no auto-fill of Available pipes yet). New section button "Remain inventory" with two views: the Cut piece remain list (every leftover of any length; a pipe with 0 mm is not shown) and the Scrap list. Each row has a Scrap tick box (asks to confirm); the Scrap list has Bring back. Filters: Item Code, Barcode, Project, Remain from / to; Excel download of the shown view; description from the BOM (stored with the plan, filled in from the BOM for older plans). Updated when a plan is SAVED TO DRIVE (script savePlan_ -> invApply_): one row per pipe barcode in the sheet **Inventory** of the Cutting master, the newest plan by creation time wins, Original Length = length first seen, a re-save of a plan changes nothing, a pipe used again in a plan leaves the Scrap list. A released piece adds its length back to the pipe (undo takes it away). Only logins on the Allowed list can scrap / bring back (action setScrap is a "cut" action; others see greyed controls and a note). Every plan update, scrap and bring-back is logged in the sheet **InventoryHistory** (user, time). Backfilled once on 2026-11-06 from all 91 saved plans + active releases (295 pipes) with a temporary function (removed). Files: `website/js/remain-inventory.js` (new), `website/cutting-plan.html`, `website/js/cutting-status.js`, `website/js/cutting-plan.js`, `website/css/cutting-plan.css`; script `drive-inbox.gs` v10 (getInventory, setScrap, invApply_, invAdjust_).

### 2026-11-06 (cont'd) - Remain inventory: History of a pipe (main length) (script v11)

Per the person (Option A chosen; the Barcode history search was dropped). Every row of the Cut piece remain list and the Scrap list has a **History** button that opens a panel under the list for that pipe (barcode): original length, number of plans, total cut (mm and pieces), remain now, status (in the remain list / in the Scrap list / nothing left), a table with one row per saved plan that used the pipe (date, plan, length before, pieces cut, total cut, remain after, saved by), the other events of the pipe (plan saved, piece released, release undone, marked as scrap, brought back, with user and time) and Download this history (Excel, sheets Plans and Events). Data: new sheet **PipeHistory** in the Cutting master (one row per pipe and plan, written when a plan is saved to Drive for the first time; a re-save adds nothing), action getPipeHistory (anyone signed in; view only). Filled once on 2026-11-06 from the 91 saved plans (320 pipe-plan rows) with a temporary function (removed). Files: `website/js/remain-inventory.js`, `website/cutting-plan.html`, `website/css/cutting-plan.css`; script v11.

### 2026-11-06 (cont'd) - Remain inventory: sortable columns and multi-select with one Save (script v12)

Per the person (ticking Scrap box by box with a message every time was too slow). (1) Every data column of the Cut piece remain list and the Scrap list sorts by clicking its heading (click again to reverse; numbers numerically, dates by date, text naturally; the Excel follows the sort). (2) Like the Material Handover section: ticks are collected (rows turn yellow), a tick-all box in the Scrap / Bring back column heading ticks every shown pipe (respects the filters), a sticky bar shows "N pipes will move to the Scrap list. Not saved yet." with Discard and Save changes; ONE request and ONE message per Save; leaving with unsaved ticks asks once. No pop-up per tick any more. Script: setScrap accepts `barcodes: [...]` (all or nothing, one sheet write, one InventoryHistory row per pipe); a single `barcode` still works. Files: `website/js/remain-inventory.js`, `website/cutting-plan.html`, `website/css/cutting-plan.css`; script v12.

### 2026-11-10 - BOM job reads the newest BOM workbook whatever its file name

Reported: a revised spool (20LCA20BR001_SP4, project TE/25-26/196) still showed old data. Cause: the job only recognised names like `Drawing Line List DD-MM-YYYY.xlsx` (4-digit year); the newest upload `Drawing Line List  06-11-26.xlsx` (2-digit year, two spaces) was silently ignored, so the site stayed on the 02-11-2026 file. Fix in `scripts/build_bom.py`: every Excel file (xlsx/xlsm/xlsb) in the Drive BOM folder whose name mentions "Line List" or "BOM" (any spacing, underscores, wording) is a candidate; temporary `~$` files and non-Excel files are ignored; the newest = the date written in the name (DD-MM-YYYY, DD-MM-YY, any of - . / _ space as separator), a file without a readable date counts from its Drive modified date, ties go to the file modified last (an old file re-saved later does NOT beat a newer dated one). The job prints every file it saw and which date it used, and fails loudly (ACTION NEEDED, run shows red) when no BOM workbook is found. It also rebuilds when the same file name is uploaded again with a different modified time or size (manifest field `modified`), which closes the "same size correction is missed" gap. Run once on 2026-11-10: picked `Drawing Line List  06-11-26.xlsx`, 14 projects updated. Tested with seven fake folder layouts (all passed).

### 2026-11-11 - Material Handover: pick a week first or a project first (live)

Asked: besides project-first (weeks then show only that project's weeks), let a user pick a week first so the Project list shows only the projects planned in that week. Load data needs a project OR a week. Decided with the user: a week on its own loads every project of that week at once (measured live: 14 projects at once ~7 s, one after another ~41 s; so projects are fetched together). Files: `website/js/material-handover.js`, `website/cutting-plan.html` (cache-bust v20261112). Details: the page now holds several projects (`projects`, `sp.project`, spool key = `project|drawing|spool`, group key the same); a Project column appears in the spool list and Returned list when more than one project is loaded; saves, returns and group changes go to each spool's own project; Excel/MNA files carry the real project per row (file name `...-N-projects-...`). Week list without a project shows all weeks of projects that have a BOM; Group list follows the project or the chosen weeks. Choosing a project keeps only the chosen weeks it has. Tested on the local mock (real tracker spools, mocked Drive script). Approved by the user and pushed. Nothing in the Drive script changed.

### 2026-11-11 - Duplicate Status rows: handover pipe ticks fixed (script v13)

Spool V17566-PIND-0404-04 (plan VOGT_206-392_WEEK-33) showed 1 of 6 pipes cut + bevelled on Material Handover. The Status sheet held 62 Piece IDs of that plan twice (a "not cut" row and a later "cut + bevelled" row); the page matches a BOM pipe line to the first piece row of that code and length. Fix: script v13 `statusRows_()` keeps one row per Piece ID (last wins, like the plan view) for `getPipeStatus_` and `getCutSummary_` (whose counts were inflated too); one-off `tmpDedupeStatus` removed the 62 old copies (backup sheet "Status backup 11-11-2026" left in the master). Tested on the real rows, then live. How the duplicates were created is not known. No website change. Files: `Documents/Cutting Plan/drive-inbox.gs` (v12 backup `drive-inbox.v12.bak`, one-off `tmp-dedupe-status.gs`).

### 2026-11-11 - Accepted plans: search by Drawing No. / Spool No. (script v14)

Asked: find which cutting plan(s) a spool is in. Added two filter boxes (Drawing No., Spool No.; part of a number, several with commas, both = a piece must match both) to the Accepted plans tab. Plans in the browser are searched on the page; plans saved to Drive by the new read-only script action `findPlans` (reads the Status sheet through `statusRows_`), so plans made on another computer are found too; the matching spool(s) are shown under the plan number; if the Drive search fails the browser plans still show with a note. Files: `website/js/cutting-plan.js`, `website/cutting-plan.html`, `Documents/Cutting Plan/drive-inbox.gs` (v14, v13 backup `drive-inbox.v13.bak`). Not covered: plans never saved to Drive and not in this browser.

### 2026-11-11 - SIOP Meeting Tracker page (MoM Tracker workbook) - in a PR

Asked: bring the SIOP MoM Tracker workbook (Drive Projects folder; weekly meeting notes) into the site. Decided with the person: Option A (the data goes into the public repo like every other dashboard - "these are comments anyway"); simple version, no formula logic: actions from the workbook's "Current Open Cases" sheet as it shows them, history from the "Weekly Log" grouped by Project. New: `config/mom_settings.json`, `src/mom/` (reader, summary, pipeline, logger), `mom_main.py`, a "Run the SIOP Meeting Tracker pipeline" step in `.github/workflows/drive-sync.yml` (continue-on-error), `website/mom.html` + `css/mom.css` + `js/mom.js`, a hub card (Coming Soon, like Work Queues) and `tests/test_mom_tracker.py` (5 tests). The workbook is found by name only (`*MoM*Tracker*`, any Excel format, newest wins); its two sheets are found by their column headers ("Case ID" + "Latest Remarks"; "Meeting Date" + "Remarks / Update" + "Case ID" + "Project"), so sheet names/positions do not matter and the "Case History" sheet is never read. Cached cell values are read, so the file must be saved by Excel (a file written by a script without recalculation has empty formula cells). A log row with a blank Case ID takes it from the "Follow-up of" column (first 6 characters); a blank Project/Dept borrows from another row of the same case. A case's status is its latest update's status; Hold counts as open. Page: KPI strip (open, on hold, raised / closed at the last meeting), "Current actions" table (search + department filter, "History" button), "History by project" (project list with open/closed counts; every case newest first with its full update timeline). All workbook text is inserted as plain text (no HTML). Output file: `website/data/c7d41e98ab.json`. Checked against the real file (8 current cases, 36 log rows, 10 projects, 5 meetings) and in the browser (login-free copy). Not built (parked): history by department, trend chart, live spool numbers per project. The workbook has a stray self-referencing formula in Weekly Log cell B13 and typed (not formula) Case IDs from G13 down - harmless to this reader, but worth tidying in Excel. 35 tests in the existing suite already failed on main before this change (plus a collection error in `tests/test_production_classify.py`: `production.welding_finish` does not exist); unrelated and untouched.

### 2026-11-11 (cont'd) - SIOP Meeting Tracker: larger text

Reported by the person: the fonts were too small to read. The page inherited the Work Queues sizes (8-11px). `website/css/mom.css` now sets 12-16px for everything on the page (body text 15px, KPI numbers 30px, headings 18-48px), scoped to `body.mom` so the Work Queues page itself is unchanged; `mom.html` body class `work-queues mom`, stylesheet cache-buster `?v=20261111b`. CSS-only, pushed straight to main. Checked in the browser (computed sizes on both tabs, no horizontal overflow at 1024px).

### 2026-11-11 - Admin-only Cancel plan for plans saved to Drive (script v15)

Asked: cancel an accepted plan (SIEMENS_196-310, an exact duplicate of SIEMENS_196-311_WEEK-34, nothing cut) and give the admin a provision for it. New script action `cancelPlan {planNo, reason, dryRun}` (`admin: true`, so only ADMINS can call it): refuses while any piece is cut / bevelled or released; otherwise moves the plan out of Plans into the new sheet CancelledPlans (who / when / why), deletes its Status and PipeHistory rows, puts a pipe back to its earlier plan's remain when this was its last plan (a pipe no earlier plan used leaves the Inventory), logs InventoryHistory + History, and moves its PDF / Excel / JSON to `<project>/Cancelled` (nothing is deleted). Page: admin-only Cancel plan button on Drive-saved plans in Accepted plans (check, confirm, reason); a browser copy of a cancelled plan shows Cancelled in Drive. Files: `website/js/cutting-plan.js`, `website/cutting-plan.html`, `Documents/Cutting Plan/drive-inbox.gs` (v14 backup `drive-inbox.v14.bak`). No undo from the website.

SIEMENS_196-310 was cancelled with this feature on 2026-11-11 (reason: duplicate of SIEMENS_196-311_WEEK-34): 3 files moved to the Cancelled folder, SIEMENS_196-311_WEEK-34 and the four pipes' remain lengths unchanged.

### 2026-11-12 - SIOP Meeting Tracker: structured table, Add update screen, Firestore storage - in a PR

Asked: show each comment as a table / graphic (not plain English), and let the team type the meeting notes on the site itself. Decided with the person: Firestore (the Firebase project already used for logins and Work Queues), any signed-in user can write, notes are add-only, the website becomes the master after a one-time import of the Excel history, and the person keeps the comment-writing convention simple (a total and how it splits; no colour/unit boxes). Page: every update shows a small table (What / How many with a bar / By when or why); a total row has a split bar with its parts indented, and an amber chip says how many are 'not accounted for' when the parts do not add up; the full comment is one click away. New tab 'Add update': pick an open case or 'New case', choose the status (Open / Hold / Closed / Cancelled), type one total with two parts (add parts or another line if needed), optional comment, Save; the colour of a line is picked from its words (hold/stuck amber, done/offered green, late/rework/impact red, 'to be cleared' counts as a plan); Enter in a box never saves; Closed/Cancelled cases leave Current actions, Hold stays. Storage (`website/js/mom-data.js`): collections `mom_cases` (one per case, with its latest update copied in so the open-cases list needs no extra reads) and `mom_updates` (one per update: date, status, remarks, items, who, when); case numbers are allocated in a transaction (retries if two people take the same number); live updates reach every open page. Three modes: LIVE; EMPTY (database connected but nothing imported: shows the published tracker read-only and offers a one-click import of `website/data/mom-import.json` = the 36 existing updates, 16 of them with their table lines; fixed document ids so a second import cannot duplicate); PUBLISHED (database missing / rules not published / offline: read-only fallback to `data/c7d41e98ab.json`, with the reason shown). `firestore.rules` gains `mom_cases` and `mom_updates` (signed-in read; create with field checks; update of a case may not change its project / first-raised date; updates can never be edited or deleted; no deletes anywhere). BEFORE THIS WORKS LIVE (person's steps, not done by Claude: a database region cannot be changed and rules are a security setting): (1) Firebase console > Firestore Database > Create database (it did NOT exist on 2026-11-12 - the console showed the intro page; this also means Work Queues handoffs could not work), Standard edition, production mode, region chosen by the person (suggested asia-southeast1 / Singapore); (2) Rules tab: paste the whole `firestore.rules` and Publish; (3) merge the PR, let Deploy finish; (4) open the Add update tab and press 'Import the existing history' once. Tested with an in-memory stand-in for Firestore (import, save, new case, close, history, permission-denied fallback) - NOT against the real database or the real rules (no emulator available), so the first real save must be checked. Free plan (Spark) limits are far above this use (about 1.6 MB a year, a few thousand reads a day). No backup on the free plan: an 'Export to Excel' button is a sensible follow-up. The Excel pipeline (`mom_main.py` + the Sync step) still publishes the old tracker and is now only the read-only fallback; remove it once the live database is trusted. Not built: correcting an entry after saving, an allow-list of writers, an Excel export.

### 2026-11-11 - Bulk handover update, spools planned up to Week 33 (data only, no code)

At the user's request (entries said to be missing in the backend): all lines of spools planned Week 1-33 with a BOM were marked handed over (non-pipe lines also received) with today's date and the tracker group, except the 46 lines of the user's not-available list (left not received / not handed over) and the whole spool V17566-PIND-0324-06 (ignored on request). 47,864 rows written through `saveItemStates` in batches; Items 4,473 -> 51,974 rows. Backup copy of the master made first (see NEXT-SESSION.md). Verified by reading back.

### 2026-11-12 (cont'd) - SIOP Meeting Tracker: one record per project, no case numbers, no status - in a PR

Asked by the person after using the case-number version: case numbers split one story across several numbers (the old tracker closed a case every week and opened a new one) and a closed case could not be reopened. Tried and rejected on the way: Project + Department topics. Decided: **Project only, and no Open / Hold / Closed / Cancelled status at all.** Each project has one running record; every meeting adds a dated note to it. Page: tabs 'Latest updates' (one row per project: the table of its latest note, the date it was last discussed, number of updates; a project not discussed at the latest meeting carries an amber 'Not discussed at the last meeting' tag), 'History by project' (one timeline of every meeting, newest first) and 'Add update' (pick a project, meeting date, a total with its parts, optional comment, Save). KPIs: Projects tracked / Discussed at last meeting / Not discussed since / Total updates. '+ Add project' (new projects are rare): type the name; capitals, spaces and punctuation never make a different project (the record id is the slugged name); an exact match opens the existing project, a close match ('Siemens 2', 'Tallgrass 1', a typo away) asks 'Did you mean ...?', a new name needs a confirmation that says projects cannot be deleted from the page; the record is only written when its first note is saved. The project list on the Add update screen is the SIOP tracker's Lists sheet (`PROJECT_NAMES` in `website/js/mom-entry.js`) plus any project that has notes. Storage: collections `mom_projects` (one per project, latest note copied in) and `mom_notes` (one per note, add-only: no edit, no delete); a note typed for an earlier date never replaces the project's latest. The old numbered collections (`mom_cases`, `mom_updates`, 24 cases / 36 updates imported on 2026-11-12) are no longer read or covered by the rules; the data stays in Firestore unused and can be deleted in the Firebase console. The one-time import now merges the 24 old cases into 10 projects (NE Gregory's QC and Production items are one project) and keeps each old note's department as a small grey label; the old status is dropped. `firestore.rules`: mom_projects / mom_notes replace mom_cases / mom_updates (Work Queues rules unchanged). Tested in the browser against an in-memory stand-in (import, save, first note of a project, back-dated note, every Add project path, permission-denied fallback), not against the real database or rules.

### 2026-11-12 (cont'd) - SIOP Meeting Tracker: Export to Excel

Asked: an Export to Excel button, because the free Firebase plan has no automatic backup. Button on the SIOP page (visible on every tab) that builds a workbook in the browser with the Excel library the site already bundles (`vendor/xlsx.core.min.js`, fetched only when the button is pressed) and downloads `SIOP-meeting-tracker-YYYY-MM-DD.xlsx` with three sheets: 'Latest updates' (one row per project: last discussed, discussed at last meeting yes/no, number of updates, latest comment and table), 'All updates' (one row per note: project, meeting date, department of the old notes, comment, table as one line, who entered it) and 'Table lines' (one row per table line: project, date, Total / Part / Line, what, how many, unit, by when, note). Dates are real Excel dates (serial numbers formatted dd-mmm-yyyy). Everyone who can sign in can export; in live mode it reads every note once (`MomData.loadAllNotes`), in fallback mode it exports the published tracker. Tested in the browser against the in-memory Firestore stand-in (sheet names, row counts, date cells, a comment starting with '='); the actual file download was not triggered in the test.

### 2026-11-12 (cont'd) - SIOP Meeting Tracker: presentable minutes-of-meeting Excel; old Excel pipeline removed

Reported: the first Excel export was not properly formatted; it must be presentable to management and others as a MOM (minutes of meeting). The bundled SheetJS community build cannot format cells, so the export now writes the .xlsx itself with the bundled JSZip (`website/js/mom-xlsx.js`: styles, borders, wrapped text, column widths, frozen header, filters, landscape fit-to-width, page footer, print titles; no empty zip folders; control characters stripped; text kept as text) and the layout lives in `website/js/mom-minutes.js`. The export code is fetched only when the button is pressed. Controls: a date box 'Minutes of meeting on' (defaults to the latest meeting) next to 'Export to Excel'; file `SIOP-MOM-YYYY-MM-DD.xlsx`; a date with no notes shows 'No notes on that date' and downloads nothing. Sheet 1 'MOM <date>' = the minutes of that one meeting: maroon title band 'DEE Piping Systems - SIOP Meeting', 'Minutes of Meeting - <long date>', meeting date, 'Projects discussed N of M' (M = projects that already had a note by that meeting), generated-on date, then a bordered table No. / Project / Discussion (the table lines as bullets with parts indented, or the comment when there is no table) / Remarks (the full comment), then 'Not discussed at this meeting' with each project's last-discussed date, then a footer line. Sheet 2 'History' = every note (project, date, department of old notes, discussion, remarks, entered by) and sheet 3 'Table lines' = every table line (Total / Part / Line), both with frozen header and filters. Verified by building the real history in Node and reading the files back with openpyxl (10 Nov and 2 Nov meetings; styles, widths, frozen panes, filters, print setup, dates) and in the browser (button, download name, no-notes path). NOT verified: how Excel itself draws it (no Office on this machine) - in particular wrapped rows rely on Excel auto-fitting row heights on open. Removed the old Excel pipeline: `mom_main.py`, `src/mom/`, `config/mom_settings.json`, `tests/test_mom_tracker.py`, the 'Run the SIOP Meeting Tracker pipeline' step of `drive-sync.yml` and the published `website/data/c7d41e98ab.json` (it stays in git history, the repo being public). The read-only fallback of the page and the one-time import now both use the frozen `website/data/mom-import.json`; status texts say 'saved history'. The tracker workbook in Drive is no longer read by anything.

### 2026-11-16 - Dashboard: Oldest Spool card shows the oldest spool still in process

Asked: the KPI card 'Oldest Spool' showed a spool that is already packed (VOGT FP V17556-PIND-0314-01, 153 d, Dispatch), because it took the highest Total Age over every spool and a packed spool's age is just the time it took. Now `src/summary.py` -> `_kpis()` publishes two figures: `oldest_spool` = the oldest spool that is IN THE PROCESS (some work done: any stage date - First Fit-Up, Welding Finish, PDQC, RFP, PDI - or a Line History Stage; and not Completed, i.e. not packed or dispatched; spools in 'Production Order Not Released' stay excluded as before) and `oldest_spool_overall` = the oldest spool counting packed ones too (work done or packed). Loose items that exist only on paper (e.g. 'JACKSCREW &PLUG', released on 18 Jun but with no fit-up/welding/painting date at all) are in neither. Card: the label is now 'Oldest Spool in Process' (Thai: ... ระหว่างผลิต, new wording - ask the person to check it); big figure = in-process spool's age; line below = project (code) · spool no. · current stage; a small divided line 'Incl. packed: 153d · VOGT FP (TJ/25-26/172) · V17556-PIND-0314-01 · Dispatch' (Thai 'รวมที่แพ็คแล้ว:'), hidden when it is the same spool; a project with nothing in process shows '—' / 'no spool in process' and still the small line. Works with the project filter (per-project `_kpis`). Studio skin gives the card elements explicit `order`, so the new line needs `order: 3` in `website/css/studio.css`. On the 16 Nov data the card moves from 153 d (packed) to VOGT Bison V17565-PIND-0084-03, 101 d, Packing; the small line keeps 153 d. The page shows it only after the next Sync run. 'Oldest Spools' TAB (table of the 25 oldest, `SpoolData.oldestSpools`) is unchanged and still lists packed spools - not asked, ask before changing. Tests: new `tests/test_oldest_spool_kpi.py` (6); the two assertions in `tests/test_summary.py` that encoded the old rule were updated; the 35 tests that fail on main for unrelated reasons are unchanged.

### 2026-11-17 - Work Queues & Handoffs: larger text

Reported by the person: the fonts on the Work Queues & Handoffs page were too small to read. `website/css/work-queues.css`: every text size raised one step (8-11 px -> 11-14 px; table body 10 -> 14 px; table headings 8 -> 11 px; KPI numbers 20 -> 26 px; page title clamp(31px,4vw,42px) -> clamp(34px,4vw,45px); panel headings 13 -> 16 px; the handoff list and the handoff dialog too), buttons / tabs / form buttons a few pixels taller to match, and the Status column's min-width 150 -> 120 px so the 7-column worklist still fits at a 1280 px window without a sideways scroll. Cache-buster `?v=20261117` on the stylesheet link. CSS only; pushed straight to main. Checked in a browser with the real data (16,002 records): 1500, 1280 and 390 px wide, no page scroll, no console errors. Not checked: opening the handoff dialog (needs the shared database). The SIOP page loads the same stylesheet but sets its own sizes under `.mom`, so it should be unchanged.

### 2026-11-17 - SIOP Meeting Tracker: editors can correct a saved update - in a PR

Asked: a way to correct an update that was saved wrongly, available to the person only. Until now saved notes were add-only on purpose (no edit, no delete in `firestore.rules`). Now: every entry in 'History by project' and the 'Last update' box on 'Add update' (button 'Edit last update') get an 'Edit' button for editors only. It opens the Add update form filled with the saved date, table lines and comment (title 'Edit update - <project>', button 'Save changes', Cancel goes back to the project's history); saving replaces the date, table and comment, marks the entry 'edited' and rebuilds the project's 'latest' copy from its newest note (so the Latest updates tab follows, and moving the newest note's date back makes the next newest the latest). The project cannot be changed, nothing can be deleted, and the original author and time are kept (`createdByEmail` / `createdAt`); the editor and time are stored as `editedByEmail` / `editedAt`. The form has no box for a line's unit, colour or the split between 'when' and 'why', so those are kept from the saved line and put back unless that line's text was changed. WHO: the editor list is `rohitk.choubey@deepiping.co.th`, in TWO places that must be kept in step: `EDITORS` in `website/js/mom-data.js` (hides the button from others) and `momEditor()` in `firestore.rules` (the database refuses an edit from anyone else; compared in lower case). Other people can still add normal updates. NOT airtight: the rules still let any signed-in user write a project's 'latest' summary copy (needed so everyone can add updates), so a technically skilled signed-in user could in theory change that copy, though not the saved notes themselves; sign-up is disabled so every signed-in user is staff. Needs the person to PUBLISH the updated `firestore.rules` (Claude may not) - until then the page works but an edit says 'The database refused this change'. Tested in the browser with the in-memory Firestore stand-in: edit newest / older note, change a date, remove the table (field removed), nothing-typed refused, Edit last update, Cancel, another person (no buttons, direct call refused) and database consistency after the edits (10 projects, 36 notes, every latest in step). NOT tested against the real database or the real rules. `removeLine` now ignores a click on a row that no longer exists.

### 2026-11-18 - Plan data check, handover pipe matching, corrections

Report: plan SIEMENS 196-296 WEEK-34 (no Project Code) showed cut pipes as waiting in Material Handover. Page: every column of the templates is required and a missing column / blank rows stop the plan with a clear message (no silent fill-in); Save to Drive refuses plans with blank-project pieces; the handover page matches pipe lines first by item code AND length, then any piece of the code, preferring a cut piece (exactly 6 lines changed on live data, all correctly). Data corrections (one-off script functions, run once and removed): project set on the 2 pieces of plan 296 and on its Plans row; plan VOGT_206-463_WEEK-34 completed in the plan list and PipeHistory; item code of the 1170 mm piece of V17566-PIND-0323-02 corrected to SP910180-TYPE-2. A full data audit of users' entries was made (report in Documents/Cutting Plan) and a one-page 'Working correctly' sheet written. Files: `website/js/cutting-plan.js`, `website/js/material-handover.js`, `website/cutting-plan.html` (v20261118). Working rule: entries are corrected, never withdrawn.

### 2026-11-19 - Spools made N times show every item N times (1 of 2, 2 of 2)

Asked: ASSEMBLY BOM-196 | 479736-PM010818 is 2 NOS, so every item has 2 pieces. Chosen by the user: each item appears N times, each ticked on its own. `scripts/build_bom.py` (FORMAT 4) reads the Quantity of each spool's header row and writes `qty {drawing|spool: N}` for spools with N >= 2 (log prints the header-quantity overview); `website/js/material-handover.js` shows N lines per BOM line (copy 1 keeps the old key, copy c uses n + 1000*(c-1)), area per copy = BOM area / N (the BOM area is for all copies), Excel item and MNA lists get a Piece column. Assumption to verify on the first run: the spool quantity is in the Quantity column of the spool header row.

### 2026-11-20 - New checks, Quick check by drawing, handed-over pipes count as received (script v16)

Plan page: `checkPlan` (script) compares a new plan with the BOM and the other plans - the same pipes planned again BLOCK the plan, spool / item code / length that do not fit the BOM only WARN. Handover page: an item can only be ticked handed over when received, a pipe when cut + bevelled (spools without any cutting plan exempt); the save is blocked for handed-not-received, pipe-not-cut, handover dated before receipt, wrong group; Quick check card (`getDrawing`): one drawing or spool without loading the whole project. Status fix: a pipe line counts as received when cut + bevelled OR handed over, so handed-over spools are Complete and leave the MNA list (live numbers: complete 647 -> 9,141 of the 9,187 spools planned up to Week 33). Files: `website/js/cutting-plan.js`, `website/js/material-handover.js`, `website/cutting-plan.html` (v20261120), `Documents/Cutting Plan/drive-inbox.gs` (v16, v15 backup `drive-inbox.v15.bak`). Also done in data (no code): handover update up to Week 34 with the user's new MNA list (see NEXT-SESSION.md).

### 2026-11-28 - Dashboard section on the Cutting Station page

New tab **Dashboard** (`website/js/mh-dashboard.js`) for management, read only, seen by everyone signed in: weekly scope, cut and beveled, received from store, handed to
production, MNA status, material status by group, items not yet received by type (from the BOM description) and a week-by-week comparison, with Week and Group filters.
It uses only existing Drive-script actions (no script change). Pipe matching moved into `CS.mhBuild` (material-handover.js) so both sections count the same way; checked on
stand-in data: Week 35 gave identical spool / complete / partial / balance counts in both. The comparison starts at the week of 2026-11-09 (`TREND_FROM`), because ticks of
older weeks are not all in this system. The last view is kept in the browser and shown at once while it refreshes (first load on live data takes roughly 20-30 s).
Inch Dia on the dashboard is not built yet (to be agreed with the person).

### 2026-11-28 - Dashboard weeks are the Initial Week Planned

The person's rule: use the Weekly Production file's "Initial Week Planned" column for the Cutting Station Dashboard, because "Week" is changed when material is late or
the customer puts a hold. `master_spools` now carries that column (`summary.py`), and `mh-dashboard.js` groups by it. The Material Handover section still filters by the
current Week, so its counts for a week no longer have to equal the Dashboard's.

### 2026-11-28 - Handover target and work front of partial spools

Person's rule: every spool starting in week N (Initial Week Planned) is to be handed over by the end of week N-1. Dashboard shows a "Handover target" card (on time / after /
not handed over, spools and Inch Dia) and a third line on the week-by-week chart. Dates are used as recorded: production ticks in batches and the person said to leave that
visible, no date check or correction. Work front = Inch Dia of available items / Inch Dia of all items of a partial spool: Dashboard card and per spool in Material Handover
(+ Excel column). `build_bom.py` now carries the BOM "Inch Dia" per item (FORMAT 5).

### 2026-11-28 - Inch Dia on the Dashboard's top cards

Each of the four top cards has an Inch Dia line (from the BOM). A spool's Inch Dia counts only when the whole spool is done for that card: all pipe cut and beveled, all
fittings received (a spool with none counts), handed over as the spool count does. Approved by the person from a preview with live Week 35 figures
(3,866 planned / 3,745 cut / 2,101 received / 1,770 handed over).

### 2026-11-28 - Cutting Station and SIOP Meeting Tracker marked Live

On the person's request: both home-page cards now show Live (Cutting was Testing, the tracker Coming Soon). The Cutting page's Testing badge and "keep using your master
workbook" wording are removed; "Check each plan before cutting." stays.

### 2026-12-01 - Loose spools counted on their own

Person's rule: loose spools (0 joints and 0 Inch Dia) are counted separately and are not Fit-up or Welding data. Projects page: new "Loose (awaiting PDQC)" fabrication-line
box (loose planned for later weeks stay under "planned in future weeks"), "Under PDQC" renamed "Fab Spool under PDQC", loose left out of Fit-Up / Welding stage ageing.
Production page: Welding In Progress / Not Started leave loose out; new Loose spools card (awaiting PDQC / planned later / painting to packing / packed or dispatched).
Also fixed on the way: a spool with no week and no planned start gave <NA> in the "planned later" mask.
Not changed: the Project / Weekly progress charts still show loose spools under their current stage.

### 2026-12-01 - Deploy retries by itself

"Deploy Website" failed 10 times in the last 100 runs with "No artifacts named github-pages were found". The upload reports success with an artifact ID, but the deploy
step's lookup about 0.3 s later finds 0, and today's first upload was still not listed when the rerun looked. So the second try in `deploy.yml` uploads again (as
`github-pages-retry`) instead of only waiting. Successful runs are unchanged. The cause is on GitHub's side; nothing published about it was found.

### 2026-12-01 - Production cards: Fabrication In Progress / Not Started

"Welding In Progress" showed 1,088, but 850 of those had no fit-up or weld date on any joint: the status behind it only means "listed in Line History, welding not finished, no PDQC".
The two cards are renamed to "Fabrication In Progress" and "Fabrication Not Started" (person's wording) and split on recorded work: Line History for spools listed there, else a
Fit-Up DB / Welding DB entry. Not Started shows how many are planned for later weeks. Welding Finish dates, ageing and charts are unchanged; the JSON keys keep their old names.
Expected on the 2026-12-01 data: 239 in progress, 853 not started (233 later).

### 2026-12-02 - Work Queues: Remarks column

New "Remarks" column in the Active spool worklist (after Status message): a text box and a Save button per spool. Any signed-in user can save; the saver's email and the time are
recorded and shown under the text. One remark per spool - a new save replaces the old one (no history). Empty or blank text cannot be saved (button and rule). Stored in the new
Firestore collection `work_queue_remarks`, so `firestore.rules` must be published for Save to work; until then the boxes are disabled and claims/handoffs are unaffected. The page
search also finds words inside remarks. The worklist panel is wider and the Handoffs panel narrower (250 px) so the table needs no sideways scroll.

### 2026-12-04 - Work Queues: Planned week column

New "Planned week" column in the Active spool worklist (after Next stage). It shows the spool's Week Planned from column BT of the Weekly Production Planning
Master Planning Sheet - the "Week" field already in the published bundle, no pipeline change. Shows "-" when the spool has no planned week (live: 4,103 of 7,580
active spools, mostly 3,779 Production Order Not Released). Remark box narrowed 240 -> 216 px so the table still needs no sideways scroll.

### 2026-12-09 - Cutting Station: Dashboard failed to load ("Could not reach Google")

Reported: the Cutting Dashboard was not loading. Apps Script's execution log showed doPost runs marked "Failed" after 0 s (31 in 7 days: 11 on 4 Dec, 20 on 9 Dec),
i.e. Google rejected them before the script started. The browser then waited 120 s with no answer, and one lost request fails the whole dashboard. Fix (page only,
`js/cutting-plan.js`): reading actions (get/list/find/open/check) are abandoned after 45 s and asked again, up to 3 tries, the last one untimed; slowest normal
request seen was 29 s. Saving actions are still sent exactly once. The Drive script is unchanged. Why Google rejects them is not known.

### 2026-12-10 - Work Queues: Export to Excel

New "Export to Excel" button next to the age band filter. It exports every spool matching the current view, search and age band (not only the 500 the table draws),
one sheet per department. With department(s) selected: only those. With none selected: Production, Quality, Painting and Packing & Dispatch - Projects is left out
(the person's rule). A department with no matching spool still gets its sheet, headings only. Columns: Project Code, Drawing No, Spool No, stages, Planned week,
Stage age, Status message, Remarks (with who and when), Claimed by. Uses the SheetJS file already in `vendor/`; front-end only.

### 2026-12-10 - Work Queues: the Excel export is now a formatted report

The person wants to send it to all departments. First sheet "Summary" (spools per department: under 14 days, 14-29, 30+, oldest, with a total), then one sheet per
department with a title band, the data date and filters used, red column headings frozen and filterable, borders, stage age coloured amber (14+) and red (30+),
Project Name added, landscape print layout with repeated headings and page numbers. Written with the SIOP tracker's `js/mom-xlsx.js` + JSZip (SheetJS cannot format
cells); `mom-xlsx.js` gained two age styles and a per-sheet footer (SIOP footer unchanged). Department rules are the same as before.

### 2026-12-10 - Work Queues report: Summary shows only the age columns that apply

Reported: with the 14+ filter the Summary still had an "Under 14 days" column, all zeros. Now: all age bands = three age columns; 14+ = "14 to 29 days" and
"30 days or more"; 30+ = "30 days or more" only.

### 2026-12-14 - Production page: Fit-Up Balance DB by Group (week range filter)

The person asked for the pending Fit-Up DB per group (the team-wise numbers worked out in chat on 2026-12-11) as a table on the Production page, with a week range filter.
**Pipeline:** `src/production/ageing.py` reads Group, Initial Week Planned and Week from the Weekly Master Planning Sheet and sums each spool's Fit-Up DB sheet Inch Dia
(`build_fitup_done_lookup`; cancelled joints skipped). `summary.py -> build_fitup_pendency` adds `fitup_pendency` to the production bundle (`9c94afa0a9.json`): one row per released,
non-loose spool whose welding is not finished and that still has balance (balance = Inch Dia minus Fit-Up DB entries, never below 0). About 900 rows, +0.15 MB.
**Page:** new section before "Currently on Hold" (`js/production-fitup-balance.js`, `production.html`, `css/production.css`, Thai/English labels in `js/i18n.js`). From/To week
(default: up to last week, i.e. fiscal week 37 today) on **Initial Week Planned** (person's rule) or Current Week; presets; project filter; "show week by week" heat-map columns;
tick boxes for spools on hold (off) and spools with no week / not in the Weekly file (off, shown as "No group"); click a group for its spools (Project, Drawing No, Spool No together);
Export to Excel (group sheet + spool sheet). Tests: `tests/test_fitup_pendency.py`.
**Checked:** default range 281 spools / 4,170 DB (matches an independent sum of the bundle); all weeks 14,774 DB with a group + 1,545 DB (72 spools) with none; drill-down, week
columns, Thai, and the Excel sheets were exercised in the browser on the real December files (login bypassed in a throwaway copy). **Why not the Weekly sheet's own "Fit-Up bal. as on date":**
it agrees with the Fit-Up DB sheet on all but 22 in-scope spools (about 215 DB lower overall) and is missing for spools not in the Weekly file; the sheet sum covers every spool.
Thai wording is a suggestion, not confirmed by the shop floor. The new field appears on the live page after the first sync that runs the new code.

### 2026-12-15 - Production page: Group Performance section (plan performance + weekly output) and "Not in Weekly file" wording

The person asked for a group performance section with as wide a summary as possible. Groups are sometimes changed internally and the person is still getting that history from
production, so everything is credited to the spool's **current** Group (Weekly Master Planning Sheet, column "Group") for now.
**Pipeline:** `summary.py -> build_group_performance` / `build_group_output` add `group_performance` to the production bundle: one row per released, non-loose spool that is in the Weekly
Master Planning Sheet (group, Initial / current week, Inch Dia, Fit-Up and Welding DB done capped at the spool's Inch Dia, status, fiscal week welding finished, hold; about 10,800 rows, about 2 MB
before compression) plus Fit-Up / Welding DB done per fiscal week by group and project (this fiscal year only; cancelled joints skipped). `ageing.py` gained `weld_done_db` (the done lookup
now serves both DB sheets). Tests: `tests/test_group_performance.py`.
**Page:** new section after Fit-Up Balance (`js/production-group-performance.js`). Week range and project filter; summary tiles (groups, DB planned, Fit-Up / Welding % done, welding finished, on time %, finished late,
overdue, re-planned later, not started / on hold, Fit-Up and Welding DB last week) and highlight line (best / lowest on time, most overdue, top output last week). **Plan view** per group: spools, DB, Fit-Up %, Welding %,
finished, due, on time, late, overdue, on-time %, average weeks late, re-planned count and average weeks, not started, on hold; click a group for its spools with the result of each. **Weekly output view:** done in range, last week,
4-week average, previous 4 weeks, trend, balance and weeks to clear, week-by-week heat map, Fit-Up or Welding DB. Excel export (3 sheets). Definitions: DUE = Initial Week has ended; ON TIME = welding finished by the end of the Initial Week;
LATE = finished after; OVERDUE = due and not finished. Checked on the real December files against independent sums (DP4: 529 spools, 155 on time, 332 late, 42 overdue).
**Planned = in the Weekly Master Planning Sheet or in the month's SIOP Planned Spools workbook (the person's rule, 2026-12-15).** A released spool in neither is *not planned yet* and its release
means nothing. `ageing.py`: `SpoolRecord.not_planned` / `plan_source`; spools only in the SIOP file take its `Group` and `SIOP Week` (Weekly always wins). Of the 72 spools first shown as "No group", 32 are in the SIOP file (now
counted, with their SIOP group / week); 40 (1,059 DB; 27 NE Taweelah, 11 VOGT Tallgrass 2, 2 VOGT Bison) are in neither: hidden by default in the Fit-Up table (tick box "Include spools not planned yet"), left out of Group Performance
(counted in its note), and **left out of the Fabrication In Progress / Not Started cards** (on 14-Dec data 181 -> 180 and 762 -> 723), with a new "N not planned yet (not counted)" line on the Not Started card (`kpis.welding_not_planned`).
Every one of the 11,525 Weekly rows has a Group, so "no group" was never a blank group.
Not changed on purpose: group names that differ only in spelling in the Weekly file (DP02 / DP2, NP10 / NPA10, DEE DT / DEE-DT, DEE RK / DEE-RK, SBS 6 / SBS6, SBS 1 / SBS1) stay as written - the owners fix the sheet.
**Found, not changed:** `config/production_rules.json -> welding_finish_fields.siop_planned_start_field` is "Start Date" but the SIOP workbook's column is "SIOP Planned Start", so the SIOP fallback for Planned Start has never filled any spool (`spools_planned_start_from_siop` is 0).

### 2026-12-15 - Production: SIOP Planned Start fallback now actually fills

`config/production_rules.json -> welding_finish_fields.siop_planned_start_field` said "Start Date", a column that does not exist after the SIOP workbook is read (its "Planned Start Date" is renamed to "SIOP Planned Start" by
`config/column_mapping.json`), so the SIOP fallback for Planned Start never filled any spool. Now "SIOP Planned Start". Checked on the December files, before and after: exactly 32 spools change - all NE Taweelah, in the SIOP file but not in the Weekly sheet, Planned Start
14-Dec-2026 from SIOP; status "No Planned Start" -> "Welding Finish", delay status "On Time". "With Planned Start" 11,525 -> 11,557, "Missing Planned Start" 3,103 -> 3,071, "From SIOP" 0 -> 32; no other KPI changes. Weekly always wins; SIOP only fills a gap.

### 2026-12-15 - Tests: all 35 old failures and the production_classify import error fixed (tests only)

The full suite is green again: 420 passed, 0 failed (it was 35 failed + 1 uncollectable file). No code under `src/` or `config/` changed - every failure was a test that had fallen behind deliberate behaviour:
- `test_ageing`, `test_summary`: ages and planning variance count WORKING days (`utils.days_between` / `working_day_variance`: no Sat/Sun, no `config/holidays.json` dates), not calendar days; the Welding stage's date field is "Welding Finish" (`config/stages.json`); Fit-Up Age with no Line History is PDQC (or today) minus Planned Start; the Line History column is "LH Fit-Up Last Date" (was "LH Fit-Up Age"). Expectations are now computed with the same working-day helper.
- `test_business_rules`, `test_merge`: the "Partial Fit-Up/Welding" stage (added 2026-08-10) is the next stage after Fit-Up, and a mix of fitted/not-fitted joints classifies as that stage, not "Fit-Up".
- `test_rework_pdqc_rule`: the rule reads the "Packing Release Date" column (since 2026-08-31), not "Final Status"; the test rows now use it ("Accept" is written as "Packing Release").
- `test_painting_fiscal_week`: `build_weekly_trend` now also counts pending spools, so the test spools carry `is_complete`, `surface_area`, `week_planned` and the expected rows the three new open-spool fields.
- `test_pipeline`: the bundle file name comes from `output_files.dashboard_bundle` (an obfuscated name), not "dashboard_data.json"; the Line History test frame uses real dates (`pd.Timestamp` / `NaT`) like the reader gives, because a str/None mix cannot be compared.
- `test_production_classify`: `welding_finish` lives in `src/welding_finish.py` (shared), not `src/production/`.
No production bug was found while fixing these.

### 2026-12-17 - Production: Fit-Up Balance DB now comes from the Line History joints

The person's rule: for a spool in the Line History Sheet (matched on project code, drawing no. and spool no.), only rows with a Joint No count; balance = the sum of the joint size over rows where Weld FitUp Date, Welding RR Date and Welding FRun Date are ALL blank; total = the sum over all its joint rows; done = total - balance. A spool not in the sheet keeps the old rule (DPR Inch Dia minus its Fit-Up DB entries).
The size is "Icd Size" for now. The person is adding a "Joint Inch Dia" column to the sheet; it is read automatically as soon as it exists, row by row, with Icd Size where a row is still blank (`config/production_rules.json -> line_history_balance_size_fields`). Do NOT use the sheet's "Inch Dia" column: it is blank on every joint still open.
- `src/production/ageing.py` (`build_line_history_sizes`, `SpoolRecord.lh_sizes`), `summary.py` (`fitup_totals`, used by the Fit-Up Balance table and by the Fit-Up balance in Group Performance's weekly output view, new row field `fb`), `pipeline.py`, both config files, the hint text under the table (EN/TH, Thai is Claude's wording), 3 new tests (423 pass).
- Checked with the 17-Dec files (local run, no Rework workbook): three example spools match the person-reviewed figures; table 692 spools / 13,234 DB (652 / 12,144 without the not-planned ones).
- Group Performance's plan view (Total DB, Fit-Up %) is unchanged: it still uses DPR Inch Dia and the Fit-Up DB entries.

### 2026-12-17 - Production: Group Performance cards and plan view use the new Fit-Up balance; finished spools count as welded

Asked by the person after the Line History balance went live: the cards and plan view still showed Inch Dia minus Fit-Up DB entries.
- Fit-Up to go / Fit-Up % / Fit-Up done (cards, plan table, drill-down, Excel) now follow the Fit-Up Balance table's rule (`fitup_totals`).
- A welding-finished spool counts as 100% fitted up AND welded, whatever entries are missing from the Fit-Up / Welding DB.
- "To go" is added up from the balance (`fb`), not Total DB minus done: some spools' Line History balance is above their DPR Inch Dia. Total DB is still DPR Inch Dia. Weekly output figures (work done by date) and the top KPI cards are unchanged.
- Note text under the plan view updated (EN/TH, Thai is Claude's wording). 424 tests pass. Page checked locally on a test page holding only this section (the real page needs a sign-in).

### 2026-12-17 - Production: the Hold box in the Fit-Up Balance table counts MNA and Hold spools from the Weekly sheet

The person's rule: Weekly sheet "Material/Hold Status" has "1. Confirm from Production" (free), "2. MNA Spool", "3. Hold Spool"; 2 and 3 count for the hold tick box.
- `ageing.py` (`is_material_hold`, `SpoolRecord.material_hold`); the Fit-Up Balance and Group Performance rows' `hold` = Rework-workbook hold OR MNA/Hold. Backlog charts, ageing and the "Currently on Hold" chart are unchanged.
- Box label is now "Include Hold / MNA spools". 425 tests pass; local run with the 17-Dec files: 76 spools / 1,349 DB held; table unticked 576 / 10,796 (652 / 12,144 ticked).
- Group Performance has no tick box: its "On hold" column counts them, its balance and Fit-Up % still include them.

### 2026-12-22 - Licence changed from MIT to "All rights reserved"

Asked for by the owner. `LICENSE` and the README licence section only; no code or website change. Earlier versions stay under MIT for anyone who already has a copy.

### 2026-12-22 - Fewer charts: 10 removed, 18 combined into 4 (66 -> 42)

Asked for by the person ("declutter, max info with least clutter"); they decided chart by chart.
- Removed: Projects "Spools by Stage"; Production "Currently on Hold", "Currently in Rework", "Handover Status", "Handover Volume by Month", "Top Pending / Hold Reasons" (the reason is now written on the Open Hold Reasons card), "Weekly First-Pass Yield"; Painting "Stage Completion Funnel", "Median Cycle Time by Material"; Packing "Packing Status".
- Combined: 5 backlog charts -> one stacked "Backlog by Operation" (five Excel buttons kept); 6 stage-wise ageing charts -> one with a category picker; Painting Primer / Pickling / PDI Offer / PDI Clearance output -> "Output by Bay"; Packing Trend + Dispatch Trend -> one chart, one set of buttons.
- Output by Bay used to leave out spools with no bay, so it did not match the process totals. `src/painting/summary.py` now counts them as "No bay" (blank, NA or "0" in BAY NO); its Excel export includes them too. Checked on the 22-Dec data: all 6 processes x day / week / month equal the old charts. Bars are now stacked by bay. The page needs a sync after the merge to show "No bay".
- Internal vs External Blasting is shorter: last 12 periods by default instead of 20, thinner rows; the From / To lists still reach every period.
- Phones: filter buttons wrap instead of pushing the page sideways (Painting already had this); long bar series no longer lose their bars behind the theme's outline (`studio-theme.js`).
- The hold / rework by stage figures and the handover status, monthly and first-pass-yield figures are still in the data files, only not drawn.
- Exporting to PDF prints only the ageing category picked on screen.
- "Handover By Material" stays until the person decides. Thai wording of the new labels is Claude's.
