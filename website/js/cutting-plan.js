/*
 * cutting-plan.js - UI for the Cutting Plan page (engine: cutplan-engine.js).
 * Runs entirely in the browser. Accepted plans are kept in localStorage and can
 * optionally be saved to Google Drive through the Apps Script inbox (DRIVE_URL).
 * The page has been Live since 2026-11-28.
 */
(function () {
  'use strict';

  // Apps Script web-app URL of the Drive inbox (setup: Cutting Plan/DRIVE-SETUP.md). Public by design; the passcode protects it.
  var DRIVE_URL = 'https://script.google.com/macros/s/AKfycbzcxLVu9YxbFQKQzK56zZyzdFihEnfG3QrhRZEA-ESM89cxlqQ8lPHCPz2ZRKr4UgVZ/exec';

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };


  /* Dates: shown and stored as DD-MM-YYYY. Internally (state, wire to the Drive script) ISO YYYY-MM-DD is used, and both forms are accepted. */
  var D = (function () {
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var d = {
      todayIso: function () { var t = new Date(); return t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate()); },
      dmy: function (s) { return String(s == null ? '' : s).trim().replace(/^(\d{4})-(\d{2})-(\d{2})(?=$| \d{2}:\d{2})/, '$3-$2-$1'); },
      iso: function (s) {   // DD-MM-YYYY (or / or . separators) or YYYY-MM-DD -> YYYY-MM-DD; '' when it is not a real date
        s = String(s == null ? '' : s).trim();
        var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s), y, mo, da;
        if (m) { y = +m[1]; mo = +m[2]; da = +m[3]; } else { m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s); if (!m) return ''; da = +m[1]; mo = +m[2]; y = +m[3]; }
        var t = new Date(Date.UTC(y, mo - 1, da));
        return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === da ? y + '-' + p2(mo) + '-' + p2(da) : '';
      },
      fromMs: function (ms) { var t = new Date(ms); return p2(t.getDate()) + '-' + p2(t.getMonth() + 1) + '-' + t.getFullYear(); },
      now: function () { var t = new Date(); return d.fromMs(+t) + ' ' + p2(t.getHours()) + ':' + p2(t.getMinutes()) + ':' + p2(t.getSeconds()); },
      field: function (id) { var v = document.getElementById(id).value.trim(); return v ? (d.iso(v) || null) : ''; },   // '' empty, null invalid, else ISO
      // Turn DD-MM-YYYY (and DD-MM-YYYY HH:MM:SS) text cells into real Excel dates shown as dd-mm-yyyy
      fixDates: function (ws) {
        Object.keys(ws).forEach(function (a) {
          if (a.charAt(0) === '!') return;
          var c = ws[a], m = c && c.t === 's' && /^(\d{2})-(\d{2})-(\d{4})(?: (\d{2}):(\d{2}):(\d{2}))?$/.exec(c.v);
          if (!m || !d.iso(m[1] + '-' + m[2] + '-' + m[3])) return;
          c.t = 'n'; c.z = m[4] ? 'dd-mm-yyyy hh:mm:ss' : 'dd-mm-yyyy'; delete c.w;
          c.v = (Date.UTC(+m[3], +m[2] - 1, +m[1]) - Date.UTC(1899, 11, 30)) / 864e5 + (m[4] ? (+m[4] * 3600 + +m[5] * 60 + +m[6]) / 86400 : 0);
        });
        return ws;
      }
    };
    return d;
  })();

  var KEY = 'cutplan.records.v1';
  function loadRecs() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  /* Plans saved to Drive by anybody (Apps Script listPlans) are listed in Accepted plans too, so a plan accepted on another
     computer can still be found. A plan that is also in this browser shows the browser's own row. */
  var drivePlans = [], drivePlansLoaded = false, isAdmin = false;      // isAdmin: the script says this login may cancel plans (the script checks it again)
  function inDrive(planNo) { var k = String(planNo).toLowerCase(); return drivePlans.some(function (p) { return String(p.planNo).toLowerCase() === k; }); }
  function cancelledInDrive(r) { return !r.fromDrive && !!r.driveSavedAt && drivePlansLoaded && !inDrive(r.planNo); }   // saved to Drive once, no longer there
  function stampMs(t) {              // 'DD-MM-YYYY HH:MM:SS' or 'YYYY-MM-DD HH:MM:SS' -> ms (0 when unknown)
    var m = /^(\S+)(?: (\d\d:\d\d:\d\d))?/.exec(String(t || '').trim()), d = m && D.iso(m[1]);
    return d ? Date.parse(d + 'T' + (m[2] || '00:00:00')) : 0;
  }
  function projCode(p) { p = String(p || ''); return /^[A-Za-z]+_\d\d-\d\d_\d+$/.test(p) ? p.replace(/_/g, '/') : p; }   // Drive folders are named TJ_25-26_209
  function allPlans() {
    var local = loadRecs().sort(function (a, b) { return b.createdAt - a.createdAt; }), have = {};
    local.forEach(function (r) { have[String(r.planNo).toLowerCase()] = 1; });
    var drive = drivePlans.filter(function (p) { return !have[String(p.planNo).toLowerCase()]; }).map(function (p) {
      var ms = stampMs(p.savedAt);
      return { fromDrive: true, planNo: p.planNo, project: projCode(p.project), date: p.date, pipes: p.pipes, pieces: p.pieces, savedBy: p.savedBy, createdAt: ms, driveSavedAt: ms || 1 };
    });
    return { local: local, all: local.concat(drive).sort(function (a, b) { return b.createdAt - a.createdAt; }) };
  }
  function loadDrivePlans() {
    if (!DRIVE_URL) return;
    api('listPlans').then(function (r) { drivePlans = r.plans || []; drivePlansLoaded = true; if (!$('paneRec').hidden) renderRecs(); }).catch(function () {});
  }
  function saveRecs(r) { try { localStorage.setItem(KEY, JSON.stringify(r)); return true; } catch (e) { return false; } }
  $('date').value = D.dmy(D.todayIso());

  /* ---------- reading files ---------- */
  var SYN = {
    project: ['project', 'project code', 'project no', 'project no.'], drawing: ['drawing no', 'drawing no.', 'drawing', 'dwg no'], spool: ['spool no', 'spool no.', 'spool'],
    item: ['item code', 'current aicd', 'aicd', 'item'], length: ['length', 'cut length', 'quantity', 'remain', 'remaining length'], qty: ['qty', 'nos'],
    group: ['group'], bevel: ['bevel', 'bevel detail', 'rajat'], barcode: ['barcode', 'bar code'], control: ['control no', 'control no.', 'control'], heat: ['heat no', 'heat no.', 'heat']
  };
  function mapRows(rows) {
    return rows.map(function (r) {
      var low = {}; Object.keys(r).forEach(function (k) { low[k.trim().toLowerCase()] = r[k]; });
      var o = {};
      for (var f in SYN) { var hit = SYN[f].find(function (n) { return n in low; }); o[f] = hit ? low[hit] : ''; }
      o.barcode = String(o.barcode).trim();
      o.group = noSlash(o.group); o.bevel = noSlash(o.bevel);
      return o;
    });
  }
  function noSlash(v) { return String(v == null ? '' : v).trim().replace(/^\/+/, ''); }      // Group / Bevel come as /NPA11, /1F+1B: the leading slash is dropped
  function readFile(f) {
    return f.arrayBuffer().then(function (buf) {
      var wb = XLSX.read(buf, { type: 'array' });
      return mapRows(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }));
    });
  }
  /* ---------- pasted data ----------
     Copy cells from Excel (tab separated) including the heading row. Columns are matched by their heading, in any
     order; extra columns are ignored. A small preview under the box shows how every pasted column was read, and
     each column has a dropdown so a heading that was not recognised can be assigned by hand. */
  var FIELDS = {
    cut: [['project', 'Project Code', 1], ['drawing', 'Drawing No.', 1], ['spool', 'Spool No.', 1], ['item', 'Item Code', 1], ['length', 'Length', 1], ['group', 'Group', 1], ['bevel', 'Bevel', 1], ['qty', 'Qty']],
    bar: [['barcode', 'Barcode', 1], ['item', 'Item Code', 1], ['length', 'Length', 1], ['control', 'Control No.', 1], ['heat', 'Heat No.', 1]]
  };
  var KIND_LABEL = { cut: 'cut list', bar: 'available pipes' };
  var paste = { cut: null, bar: null };
  function hnorm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[.:]/g, '').replace(/\s+/g, ' ').trim(); }
  function fieldOf(heading, kind) {
    var n = hnorm(heading), hit = '';
    FIELDS[kind].some(function (f) { if (SYN[f[0]].some(function (s) { return hnorm(s) === n; })) { hit = f[0]; return true; } return false; });
    return hit;
  }
  function parsePaste(text, kind) {
    var wb = XLSX.read(text.replace(/\r\n?/g, '\n').trim(), { type: 'string', raw: true });
    var aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', blankrows: false })
      .filter(function (row) { return row.some(function (c) { return String(c).trim() !== ''; }); });
    if (!aoa.length) return null;
    var head = aoa.shift().map(function (c) { return String(c == null ? '' : c).trim(); });
    var map = [], taken = {}, dups = [];
    head.forEach(function (h) {
      var f = fieldOf(h, kind);
      if (f && taken[f]) { dups.push(h); map.push(''); } else { if (f) taken[f] = 1; map.push(f); }
    });
    return { text: text, head: head, rows: aoa, map: map, dups: dups };
  }
  function missingFields(st, kind) {
    return FIELDS[kind].filter(function (f) { return f[2] && st.map.indexOf(f[0]) < 0; }).map(function (f) { return f[1]; });
  }
  function renderMap(kind) {
    var el = $(kind + 'Map'), st = paste[kind];
    if (!st) { el.innerHTML = ''; return; }
    var opts = '<option value="">- ignore -</option>' + FIELDS[kind].map(function (f) { return '<option value="' + f[0] + '">' + esc(f[1]) + (f[2] ? ' *' : '') + '</option>'; }).join('');
    var th = st.head.map(function (h, i) { return '<th><select data-k="' + kind + '" data-i="' + i + '" aria-label="Field for pasted column ' + esc(h || i + 1) + '">' + opts + '</select><div class="cp-asp">pasted heading: ' + esc(h || '(empty)') + '</div></th>'; }).join('');
    var show = st.rows.slice(0, 4);
    var tr = show.map(function (r) { return '<tr>' + st.head.map(function (h, i) { return '<td>' + esc(r[i] == null ? '' : r[i]) + '</td>'; }).join('') + '</tr>'; }).join('');
    var miss = missingFields(st, kind), unknown = st.head.filter(function (h, i) { return !st.map[i] && h && st.dups.indexOf(h) < 0; });
    var recognised = st.map.filter(Boolean).length, msg = '';
    if (!recognised) msg += '<p class="cp-bad">No heading row found. Copy the heading row from Excel together with the data. If your headings use other names, pick the field for each column below (the first pasted row is always read as the headings).</p>';
    else if (miss.length) msg += '<p class="cp-bad">Choose a column for: ' + miss.map(esc).join(', ') + ' (required, marked *).</p>';
    if (st.dups.length) msg += '<p class="cp-warn">More than one column looks like the same field; only the first is used: ' + st.dups.map(esc).join(', ') + '. Change the dropdowns if the wrong one was picked.</p>';
    if (recognised && unknown.length) msg += '<p class="cp-note">Not used: ' + unknown.map(esc).join(', ') + '. Pick a field in its dropdown if it is needed.</p>';
    if (recognised && !miss.length) msg = '<p class="cp-ok">' + st.rows.length + ' rows ready.</p>' + msg;
    el.innerHTML = msg + '<div class="cp-tw"><table class="cp-maptbl"><tr>' + th + '</tr>' + tr + '</table></div>' + (st.rows.length > 4 ? '<p class="cp-note">... and ' + (st.rows.length - 4) + ' more rows</p>' : '');
    Array.prototype.forEach.call(el.querySelectorAll('select'), function (sel) {
      sel.value = st.map[+sel.dataset.i] || '';
      sel.onchange = function () {                       // a field can belong to one column only
        var i = +sel.dataset.i, v = sel.value;
        if (v) st.map.forEach(function (x, j) { if (j !== i && x === v) st.map[j] = ''; });
        st.map[i] = v; st.dups = []; renderMap(kind);
      };
    });
  }
  ['cut', 'bar'].forEach(function (kind) {
    $(kind + 'Paste').addEventListener('input', function () {
      var t = $(kind + 'Paste').value;
      paste[kind] = t.trim() ? parsePaste(t, kind) : null; renderMap(kind);
    });
  });
  function readInput(kind) {          // pasted text wins over an uploaded file
    var txt = $(kind + 'Paste').value.trim(), f = $(kind + 'File').files[0];
    if (txt) {
      var st = paste[kind];
      if (!st || st.text.trim() !== txt) { st = paste[kind] = parsePaste($(kind + 'Paste').value, kind); renderMap(kind); }
      if (!st) return Promise.reject(new Error('The pasted ' + KIND_LABEL[kind] + ' is empty.'));
      var miss = missingFields(st, kind);
      if (miss.length) return Promise.reject(new Error('Pasted ' + KIND_LABEL[kind] + ': no column found for ' + miss.map(function (m) { return m.replace(/\.$/, ''); }).join(' and ') + '. If your list has it under another heading, choose it in the boxes under the paste area; if your list does not have it, add the column and paste again. All columns of the template are required.'));
      return Promise.resolve(st.rows.map(function (r) {
        var o = {}; FIELDS[kind].forEach(function (fl) { o[fl[0]] = ''; });
        st.map.forEach(function (fld, i) { if (fld) o[fld] = r[i] == null ? '' : r[i]; });
        if ('barcode' in o) o.barcode = String(o.barcode).trim();
        if ('group' in o) { o.group = noSlash(o.group); o.bevel = noSlash(o.bevel); }
        return o;
      }));
    }
    if (f) return readFile(f);
    return Promise.reject(new Error('Add the ' + KIND_LABEL[kind] + ': upload a file or paste the rows.'));
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-clear]'), function (b) {
    b.onclick = function () { var k = b.dataset.clear.slice(0, 3); $(b.dataset.clear).value = ''; paste[k] = null; renderMap(k); };
  });
  function template(h, n) { var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([h]), 'Sheet1'); XLSX.writeFile(wb, n); }
  $('tplCut').onclick = function () { template(['Project', 'Drawing No.', 'Spool No.', 'Item Code', 'Length', 'Group', 'Bevel'], 'cut-list-template.xlsx'); };
  $('tplBar').onclick = function () { template(['Barcode', 'Item Code', 'Length', 'Control No.', 'Heat No.'], 'available-pipes-template.xlsx'); };

  /* ---------- tabs ---------- */
  function tab(rec) {
    $('tabPlan').setAttribute('aria-selected', String(!rec)); $('tabRec').setAttribute('aria-selected', String(rec));
    $('tabPlan').className = 'btn ' + (rec ? 'btn--ghost' : 'btn--primary'); $('tabRec').className = 'btn ' + (rec ? 'btn--primary' : 'btn--ghost');
    $('panePlan').hidden = rec; $('paneRec').hidden = !rec; $('sheet').hidden = true;
    if (rec) { renderRecs(); loadDrivePlans(); }
  }
  $('tabPlan').onclick = function () { tab(false); }; $('tabRec').onclick = function () { tab(true); };

  /* ---------- planning ---------- */
  var draft = null;
  function slimPiece(p) { return { project: p.project, drawing: p.drawing, spool: p.spool, item: p.item, group: p.group, bevel: p.bevel, length: p.length, reason: p.reason }; }
  function slimBar(b) { return { barcode: b.barcode, item: b.item, control: b.control, heat: b.heat, startLength: b.startLength, remain: b.remain, pieces: b.pieces.map(slimPiece) }; }
  function topProject(pieces) {
    var n = {}, best = '';
    pieces.forEach(function (p) { var k = String(p.project || '').trim(); if (k) { n[k] = (n[k] || 0) + 1; if (!best || n[k] > n[best]) best = k; } });
    return best;
  }

  /* Tell the user what is wrong with the data instead of fixing it quietly: every column of the template is required (Qty is optional).
     A column that is missing or empty, or rows with an empty cell, stop the plan with a message that says exactly what to fix. */
  function checkRows(rows, kind) {
    var label = kind === 'cut' ? 'Cut list' : 'Available pipes', out = [];
    FIELDS[kind].filter(function (f) { return f[2]; }).forEach(function (f) {
      var blank = rows.filter(function (r) { return String(r[f[0]] == null ? '' : r[f[0]]).trim() === ''; });
      if (!blank.length) return;
      var ex = blank[0], where = kind === 'cut' ? [ex.drawing, ex.spool].filter(Boolean).join(' / ') : (ex.barcode || '');
      if (blank.length === rows.length) out.push(label + ': there is no "' + f[1] + '" column, or it is empty. Add it to your file (or choose the column under the paste area).');
      else out.push(label + ': ' + blank.length + ' of ' + rows.length + ' rows have no ' + f[1] + (where ? ' (first: ' + where + ')' : '') + '.');
    });
    return out;
  }

  /* The Drive script checks the new plan against the BOM and the other plans (checkPlan): the same pipes planned again BLOCK the plan, a spool or
     item code or length that does not fit the BOM only WARNS. Returns null when the check could not be made (offline): the plan is then made with a note. */
  function remoteCheck(planNo, pieces) {
    if (!DRIVE_URL) return Promise.resolve(undefined);
    var others = [];
    loadRecs().forEach(function (r) {
      if (r.driveSavedAt || String(r.planNo).toLowerCase() === planNo.toLowerCase()) return;     // plans saved to Drive are read by the script
      r.bars.forEach(function (b) { b.pieces.forEach(function (p) { others.push({ project: p.project, drawing: p.drawing, spool: p.spool, item: p.item || b.item, length: p.length, plan: r.planNo }); }); });
    });
    return api('checkPlan', { planNo: planNo, pieces: pieces.map(function (p) { return { project: p.project, drawing: p.drawing, spool: p.spool, item: p.item, length: p.length }; }), others: others })
      .then(function (x) { return x; }, function () { return null; });
  }

  $('run').onclick = function () {
    var msg = $('msg'); msg.className = ''; msg.textContent = ''; $('warns').hidden = true;
    var planNo = $('planNo').value.trim();
    var fail = function (m) { msg.textContent = m; msg.className = 'cp-bad'; };
    if (!planNo) return fail('Enter the Cutting Plan No.');
    var planDate = D.iso($('date').value);
    if (!planDate) return fail('Enter the date as DD-MM-YYYY, for example ' + D.dmy(D.todayIso()) + '.');
    if (loadRecs().some(function (r) { return r.planNo.toLowerCase() === planNo.toLowerCase(); })) return fail('Plan No. ' + planNo + ' is already accepted. Use a new number, or undo it first.');
    Promise.all([readInput('cut'), readInput('bar')]).then(function (r) {
      var pieces = r[0], bars = r[1], bad = checkRows(pieces, 'cut').concat(checkRows(bars, 'bar'));
      if (bad.length) {
        $('warns').hidden = false; $('warns').innerHTML = '<div class="cp-card__head"><h3 class="cp-bad">Plan not made - please fix your data and try again</h3></div>' + bad.map(esc).join('<br>');
        throw new Error('Plan not made: ' + bad.length + ' problem' + (bad.length === 1 ? '' : 's') + ' in your data (see below).');
      }
      return remoteCheck(planNo, pieces).then(function (chk) {
      if (chk && chk.duplicates && chk.duplicates.length) {
        $('warns').hidden = false; $('warns').innerHTML = '<div class="cp-card__head"><h3 class="cp-bad">Plan not made - the same pipes are planned again</h3></div>' + chk.duplicates.map(function (d) {
          return esc('Spool ' + d.spool + ' (' + d.item + '): ' + d.length + ' mm is planned ' + (d.in_other_plans + d.in_this_plan) + ' times (' + (d.in_other_plans ? d.in_other_plans + ' already in plan ' + d.plans.join(', ') + ' and ' : '') + d.in_this_plan + ' in your list), but the BOM of the spool needs ' + d.bom_needs + '. Remove the pieces that are already planned and try again.');
        }).join('<br>');
        throw new Error('Plan not made: ' + chk.duplicates.length + ' piece length' + (chk.duplicates.length === 1 ? ' is' : 's are') + ' planned more often than the BOM needs (see below).');
      }
      var res = CutPlan.plan(pieces, bars, { kerf: +$('kerf').value || 0, trim: +$('trim').value || 0 });
      draft = { planNo: planNo, project: topProject(pieces), date: D.dmy(planDate), kerf: res.opts.kerf, trim: res.opts.trim, createdAt: Date.now(), bars: res.bars.map(slimBar), unplaced: res.unplaced.map(slimPiece), summary: res.summary };
      var w = res.errors.slice(), recs = loadRecs().sort(function (a, c) { return c.createdAt - a.createdAt; });
      if (chk === null) w.push('The plan could not be checked against the BOM and the other plans (no connection to Google). Check it yourself, or make it again later.');
      else if (chk) chk.warnings.forEach(function (x) { w.push('Spool ' + x.spool + ' (' + x.item + '): ' + x.why + '.'); });
      bars.forEach(function (b) { // ledger check: uploaded length vs the last recorded remain
        var last = null;
        recs.some(function (rec) { var x = rec.bars.find(function (y) { return y.barcode === b.barcode; }); if (x) last = x; return !!x; });
        if (last && last.remain !== Number(b.length)) w.push('Barcode ' + b.barcode + ': your file says ' + b.length + ' mm, but the last accepted plan left ' + last.remain + ' mm. Your file was used.');
      });
      if (w.length) { $('warns').hidden = false; $('warns').innerHTML = '<div class="cp-card__head"><h3 class="cp-warn">Please check</h3></div>' + w.map(esc).join('<br>'); }
      show(draft, false); msg.textContent = pieces.length + ' pieces, ' + bars.length + ' pipes read' + ($('cutPaste').value.trim() || $('barPaste').value.trim() ? ' (pasted data used where pasted)' : '') + '.'; msg.className = 'cp-ok';
      });
    }).catch(function (e) { fail(e.message || 'Could not read the data.'); });
  };

  /* ---------- pipe description from the Drawing Line List (BOM) ----------
     Description, Item Category Code, Nominal Size, Schedule of the pipe's Item Code, shown in front of each pipe and printed in the PDF.
     It is looked up in the background after a plan is shown (nothing waits for it) and kept in the plan, so saved plans carry it. */
  var specCache = {}, shown = null;
  function bomSpecs(project) {          // -> Promise of {ITEM CODE: 'Description, Category, Size, Schedule'}, null when the BOM is not available
    if (!specCache[project]) specCache[project] = api('getBomProject', { project: project }).then(function (r) {
      var map = {};
      Object.keys((r.bom && r.bom.spools) || {}).forEach(function (k) {
        r.bom.spools[k].forEach(function (l) {
          var code = String(l[1] || '').trim().toUpperCase();
          if (code && !map[code]) map[code] = [l[2], l[5], l[6], l[8]].map(function (v) { return String(v == null ? '' : v).trim(); }).filter(Boolean).join(', ');
        });
      });
      return map;
    }).catch(function () { delete specCache[project]; return null; });
    return specCache[project];
  }
  function fillSpecs(rec) {
    if (!DRIVE_URL) return;
    var byProject = {};
    rec.bars.forEach(function (b, i) {
      if (typeof b.spec === 'string' && b.spec.split(', ').length >= 4) return;     // description, category, size and schedule are there
      var p = (b.pieces[0] && b.pieces[0].project) || rec.project || '';
      if (p) (byProject[p] = byProject[p] || []).push(i);
    });
    Object.keys(byProject).forEach(function (p) {
      bomSpecs(p).then(function (map) {
        if (!map) return;
        byProject[p].forEach(function (i) {
          var b = rec.bars[i], found = map[String(b.item || '').trim().toUpperCase()] || '';
          if (typeof b.spec !== 'string' || found.length > b.spec.length) b.spec = found;     // a saved short description is replaced by a fuller one
          var el = shown === rec && document.querySelector('[data-spec="' + i + '"]');
          if (el) el.textContent = b.spec;
        });
      });
    });
  }

  /* ---------- plan view ---------- */
  function show(rec, accepted) {
    shown = rec;
    $('sheet').hidden = false;
    var s = rec.summary, m = function (v) { return (v / 1000).toFixed(2); };
    $('actions').innerHTML = (accepted ? '' : '<button class="btn btn--primary" id="acc" type="button">Accept plan</button> ') +
      '<button class="btn btn--ghost" id="pv" type="button">Preview plan</button> <button class="btn btn--ghost" id="pdf" type="button">Download plan (PDF)</button> <button class="btn btn--ghost" id="xl" type="button">Download plan &amp; updates (Excel)</button>' +
      (accepted && DRIVE_URL ? ' <button class="btn btn--ghost" id="drv" type="button">Save to Drive</button>' : '') +
      '<p class="cp-note" id="actnote">' + (accepted ? '' : 'Nothing is recorded until you accept.') + '</p>';
    var k = [['Pieces', s.pieces], ['Planned', s.placed], ['MNA (no pipe)', s.unplaced], ['Pipes used', s.bars], ['Pipe length used (m)', m(s.startMm)], ['Net cut (m)', m(s.netMm)], ['Remain after (m)', m(s.remainMm)], ['Yield %', s.yieldPct.toFixed(1)]];
    $('kpis').innerHTML = k.map(function (x) { return '<div class="kpi-card"><span class="kpi-card__label">' + esc(x[0]) + '</span><span class="kpi-card__value">' + esc(x[1]) + '</span></div>'; }).join('');
    $('mnaBox').innerHTML = rec.unplaced.length ? '<div class="cp-card cp-mna"><div class="cp-card__head"><h3 class="cp-warn">MNA - no pipe available (' + rec.unplaced.length + ')</h3><span class="cp-hint">These pieces are not on any plan; mark them MNA in the master.</span></div><div class="cp-tw"><table><tr><th>Project</th><th>Drawing No.</th><th>Spool No.</th><th>Item Code</th><th>Group</th><th>Bevel</th><th class="n">Length</th><th>Reason</th></tr>' +
      rec.unplaced.map(function (p) { return '<tr><td>' + esc(p.project) + '</td><td>' + esc(p.drawing) + '</td><td>' + esc(p.spool) + '</td><td>' + esc(p.item) + '</td><td>' + esc(p.group) + '</td><td>' + esc(p.bevel) + '</td><td class="n">' + p.length + '</td><td>' + esc(p.reason) + '</td></tr>'; }).join('') + '</table></div></div>' : '';
    $('bars').innerHTML = rec.bars.map(function (b, i) {
      var seg = b.pieces.map(function (p, j) { var w = (p.length + rec.kerf) / b.startLength * 100; return '<i style="width:' + w + '%;background:' + colorOf(j) + '" title="#' + (j + 1) + ': ' + p.length + '">' + (w >= 3.5 ? j + 1 : '') + '</i>'; }).join('') + '<i class="rem" style="flex:1"></i>';
      var rows = b.pieces.map(function (p, j) { return '<tr><td><span class="cp-dot" style="background:' + colorOf(j) + '"></span>' + (j + 1) + '</td><td>' + esc(p.project) + '</td><td>' + esc(p.drawing) + '</td><td>' + esc(p.spool) + '</td><td>' + esc(p.group) + '</td><td>' + esc(p.bevel) + '</td><td class="n">' + p.length + '</td></tr>'; }).join('');
      return '<div class="cp-card cp-bar"><div class="cp-barhd"><h3>' + barTitle(b, i) + '</h3><small>Barcode ' + esc(b.barcode) + '</small><small>Heat ' + esc(b.heat) + '</small><small>Length ' + b.startLength + '</small><b>Remain ' + b.remain + '</b></div><div class="cp-spec" data-spec="' + i + '">' + esc(b.spec || '') + '</div>' +
        '<div class="cp-lay">' + seg + '</div><div class="cp-tw"><table><tr><th>#</th><th>Project</th><th>Drawing No.</th><th>Spool No.</th><th>Group</th><th>Bevel</th><th class="n">Length</th></tr>' + rows + '</table></div></div>';
    }).join('');
    $('pv').onclick = function () { window.open(buildPdf(rec).output('bloburl'), '_blank'); };     // the same PDF, shown in a new tab instead of saved
    $('pdf').onclick = function () { buildPdf(rec).save(fileBase(rec) + '.pdf'); };
    $('xl').onclick = function () { XLSX.writeFile(buildWorkbook(rec), fileBase(rec) + '.xlsx'); };
    if (!accepted) $('acc').onclick = accept;
    if (accepted && DRIVE_URL && $('drv')) $('drv').onclick = function () { saveToDrive(rec); };
    fillSpecs(rec);
  }
  // Piece colours cycle through six; neighbours always differ and each piece also carries its number.
  var COLORS = ['#1F4E9E', '#C2410C', '#15803D', '#7E22CE', '#BE123C', '#0E7490'];
  function colorOf(j) { return COLORS[j % COLORS.length]; }
  function barId(i) { return 'B' + String(i + 1).padStart(2, '0'); }
  function barLabel(b) { return b.item + ' / ' + b.control + ' / ' + String(b.barcode).slice(-6); }
  function barTitle(b, i) { return barId(i) + ' &nbsp; ' + esc(barLabel(b)); }
  function fileBase(rec) { return 'cutting-plan-' + rec.planNo.replace(/[^\w-]+/g, '_'); }

  function accept() {
    var recs = loadRecs(); recs.push(draft);
    if (!saveRecs(recs)) { $('msg').textContent = 'Could not save in this browser. Download the PDF/Excel now and do not close this page.'; $('msg').className = 'cp-bad'; return; }
    show(draft, true); $('msg').textContent = 'Plan ' + draft.planNo + ' accepted and recorded.'; $('msg').className = 'cp-ok';
  }

  /* ---------- Excel ---------- */
  function buildWorkbook(rec) {
    var plan = [['Bar', 'Item Code', 'Control No', 'Barcode', 'Heat No', 'Project', 'Drawing No.', 'Spool No.', 'Group', 'Bevel', 'Cut Length', 'Pipe Length', 'Remain After']];
    var pipes = [['Barcode', 'Item Code', 'Control No', 'Heat No', 'Length Before', 'Pieces', 'Total Cut', 'REMAIN']];
    var sp = [['Project Code', 'Drawing No.', 'Spool No', 'Current AICD', 'Length', 'Group', 'Bevel', 'CUTTING PLAN', 'STATUS', 'Control No', 'BARCODE', 'DATE']];
    var st = [['Barcode', 'Item Code', 'Control No', 'Heat No', 'Length before', 'STATUS', 'C.PLAN NO.', 'REMAIN']];
    var mna = [['Project', 'Drawing No.', 'Spool No.', 'Item Code', 'Group', 'Bevel', 'Length', 'Reason']];
    rec.bars.forEach(function (b, i) {
      var tot = 0;
      b.pieces.forEach(function (p) {
        tot += p.length;
        plan.push([barId(i), b.item, b.control, b.barcode, b.heat, p.project, p.drawing, p.spool, p.group, p.bevel, p.length, b.startLength, b.remain]);
        sp.push([p.project, p.drawing, p.spool, b.item, p.length, p.group, p.bevel, rec.planNo, 'CUTTING PLAN OK', b.control, b.barcode, D.dmy(rec.date)]);
      });
      pipes.push([b.barcode, b.item, b.control, b.heat, b.startLength, b.pieces.length, tot, b.remain]);
      st.push([b.barcode, b.item, b.control, b.heat, b.startLength, 'USED', rec.planNo, b.remain]);
    });
    rec.unplaced.forEach(function (p) {
      mna.push([p.project, p.drawing, p.spool, p.item, p.group, p.bevel, p.length, p.reason]);
      sp.push([p.project, p.drawing, p.spool, p.item, p.length, p.group, p.bevel, rec.planNo, 'MNA', '', '', D.dmy(rec.date)]);
    });
    var wb = XLSX.utils.book_new();
    [['Cutting Plan', plan], ['Pipes (remain)', pipes], ['MNA', mna], ['SPOOL updates', sp], ['STORE updates', st]].forEach(function (x) { XLSX.utils.book_append_sheet(wb, D.fixDates(XLSX.utils.aoa_to_sheet(x[1])), x[0]); });
    return wb;
  }

  /* ---------- PDF (A4 portrait, drawn with jsPDF) ----------
     Large print for the shop floor: as many pipes per page as fit (a pipe is never split across two pages, it moves to
     the next page; only a pipe taller than a page continues), and a "Cut box" square on every piece row for the cutter to tick. */
  function buildPdf(rec) {
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    var L = 12, W = 186, H = 297, TOP = 14, BOT = 16, RH = 7.6;
    var cols = [['#', 10, 'l'], ['Project', 24, 'l'], ['Drawing No.', 41, 'l'], ['Spool No.', 41, 'l'], ['Group', 20, 'l'], ['Bevel', 15, 'l'], ['Length', 16, 'r'], ['Cut box', 19, 'c']];
    var y = 0, barsOnPage = 0;
    // long values shrink (down to 7 pt) before they are cut, so drawing/spool numbers stay readable
    function fit(t, w, size) { t = String(t == null ? '' : t); doc.setFontSize(size); while (size > 7 && doc.getTextWidth(t) > w - 1.5) { size -= 0.5; doc.setFontSize(size); } while (t.length > 1 && doc.getTextWidth(t) > w - 1.5) t = t.slice(0, -1); return t; }
    function newPage() {
      doc.addPage(); y = TOP; barsOnPage = 0;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90, 90, 90);
      doc.text('Cutting Plan ' + rec.planNo + '   |   Project ' + (rec.project || '-') + '   |   ' + D.dmy(rec.date), L, y); doc.setTextColor(0, 0, 0); y += 8;
    }
    function tableHead() {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
      var x = L;
      cols.forEach(function (c) { var ax = c[2] === 'r' ? x + c[1] - 1 : c[2] === 'c' ? x + c[1] : x + 0.8; doc.text(c[0], ax, y, { align: c[2] === 'l' ? 'left' : 'right' }); x += c[1]; });
      doc.setDrawColor(120); doc.setLineWidth(0.4); doc.line(L, y + 1.8, L + W, y + 1.8); y += 7;
    }
    // vals aligned with cols; dot = piece colour; box = draw the tick square
    function row(vals, dot, box, tag) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
      var x = L;
      if (dot) { doc.setFillColor(dot); doc.circle(L + 2.2, y - 1.4, 1.5, 'F'); }
      cols.forEach(function (c, i) {
        if (c[2] === 'c') {
          if (box) { doc.setDrawColor(0); doc.setLineWidth(0.5); doc.rect(x + c[1] - 6, y - 5, 6, 6); }
          else if (tag) { doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(185, 28, 28); doc.text(tag, x + c[1], y, { align: 'right' }); doc.setTextColor(0, 0, 0); doc.setFont('helvetica', 'normal'); }
        }
        else { var t = fit(vals[i], c[1], 10.5); doc.text(t, c[2] === 'r' ? x + c[1] - 1 : x + (i === 0 && dot ? 5.2 : 0.8), y, { align: c[2] === 'r' ? 'right' : 'left' }); }
        x += c[1];
      });
      doc.setDrawColor(200); doc.setLineWidth(0.2); doc.line(L, y + 2.2, L + W, y + 2.2); y += RH;
    }
    function specLines(b) {
      if (!b.spec) return [];
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
      return doc.splitTextToSize(String(b.spec), W).slice(0, 2);
    }
    function barHead(b, i, cont) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(barId(i) + '   ' + barLabel(b) + (cont ? '   (continued)' : ''), L, y); y += 6;
      var base = 'Barcode ' + b.barcode + '    Heat ' + b.heat + '    Length ' + b.startLength + '    ';
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.text(base, L, y);
      var wBase = doc.getTextWidth(base);
      doc.setFont('helvetica', 'bold'); doc.text('Remain ' + b.remain, L + wBase, y); y += 4.5;
      specLines(b).forEach(function (t) { doc.text(t, L, y + 0.5); y += 4.5; });      // Description, Category, Size, Schedule
    }
    function barGraphic(b) {
      var x = L, BH = 9;
      b.pieces.forEach(function (p, j) {
        var w = (p.length + rec.kerf) / b.startLength * W;
        doc.setFillColor(p.released ? '#B8BCC6' : colorOf(j)); doc.rect(x, y, w, BH, 'F');
        doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.5); doc.line(x + w, y, x + w, y + BH);
        if (w >= 6) { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(255, 255, 255); doc.text(String(j + 1), x + w / 2, y + 6.2, { align: 'center' }); doc.setTextColor(0, 0, 0); }
        x += w;
      });
      var rw = L + W - x;                                  // remain: light grey with diagonal hatch
      if (rw > 0.2) {
        doc.setFillColor(238, 238, 242); doc.rect(x, y, rw, BH, 'F'); doc.setDrawColor(190, 190, 200); doc.setLineWidth(0.2);
        for (var hx = 0; hx < rw; hx += 1.8) { var run = Math.min(BH, rw - hx); doc.line(x + hx, y + BH, x + hx + run, y + BH - run); }
      }
      doc.setDrawColor(150); doc.setLineWidth(0.2); doc.rect(L, y, W, BH); y += BH + 5;
    }

    // first page header
    y = TOP;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text('DEE Piping Systems - Cutting Plan ' + rec.planNo, L, y); y += 7;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
    doc.text('Project ' + (rec.project || '-') + '   |   Date ' + D.dmy(rec.date) + '   |   Cutting allowance ' + rec.kerf + ' mm   |   Trim ' + rec.trim + ' mm', L, y); y += 5.5;
    var s = rec.summary;
    doc.text('Pieces ' + s.pieces + '   Planned ' + s.placed + '   MNA ' + s.unplaced + '   Pipes ' + s.bars + '   Pipe length ' + (s.startMm / 1000).toFixed(2) + ' m   Net cut ' + (s.netMm / 1000).toFixed(2) + ' m   Yield ' + s.yieldPct.toFixed(1) + '%', L, y); y += rec.relCount ? 5.5 : 9;
    if (rec.relCount) { doc.setFont('helvetica', 'bold'); doc.setTextColor(185, 28, 28); doc.text('REVISED: ' + rec.relCount + ' piece' + (rec.relCount === 1 ? '' : 's') + ' released (shown in grey, marked RELEASED) - do not cut. Remain shows the pipe length after release.', L, y); doc.setTextColor(0, 0, 0); y += 9; }

    var sep = null;
    rec.bars.forEach(function (b, i) {
      var need = 6 + 4.5 + specLines(b).length * 4.5 + 9 + 5 + 7 + b.pieces.length * RH + 6;   // whole pipe block
      if (barsOnPage > 0 && y + need > H - BOT) newPage();
      if (sep && sep.page === doc.getNumberOfPages()) { doc.setDrawColor(80, 80, 80); doc.setLineWidth(0.7); doc.line(L, sep.y, L + W, sep.y); }
      sep = null;
      barsOnPage++;
      barHead(b, i, false); barGraphic(b); tableHead();
      b.pieces.forEach(function (p, j) {
        if (y + RH > H - BOT) { newPage(); barsOnPage = 1; barHead(b, i, true); tableHead(); }   // very long pipe: continue on next page
        row([j + 1, p.project, p.drawing, p.spool, p.group, p.bevel, p.length, ''], p.released ? '#B8BCC6' : colorOf(j), !p.released, p.released ? 'RELEASED' : '');
      });
      sep = { page: doc.getNumberOfPages(), y: y - RH + 7.4 };   // divider goes in the gap below the last row, drawn only if another pipe follows on this page
      y += 10;
    });

    if (rec.unplaced.length) {
      if (y + 30 > H - BOT) newPage();
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('MNA - no pipe available (' + rec.unplaced.length + ')', L, y); y += 7;
      tableHead();
      rec.unplaced.forEach(function (p) { if (y + RH > H - BOT) { newPage(); tableHead(); } row(['', p.project, p.drawing, p.spool, p.group, p.bevel, p.length, ''], null, false); });
    }
    var n = doc.getNumberOfPages();
    for (var pg = 1; pg <= n; pg++) { doc.setPage(pg); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90, 90, 90); doc.text('Plan ' + rec.planNo + '  -  page ' + pg + ' of ' + n, L + W, H - 7, { align: 'right' }); doc.setTextColor(0, 0, 0); }
    return doc;
  }

  /* ---------- Google Drive (Apps Script inbox) ---------- */
  // Big, hard-to-miss message at the bottom of the screen. Success fades after 10 s; errors stay until closed.
  var toastTimer = null;
  function toast(ok, text) {
    var t = $('cp-toast');
    if (!t) { t = document.createElement('div'); t.id = 'cp-toast'; t.setAttribute('role', 'alert'); document.body.appendChild(t); }
    t.className = 'cp-toast ' + (ok ? 'cp-toast--ok' : 'cp-toast--bad');
    t.innerHTML = '<span>' + esc(text) + '</span><button type="button" aria-label="Close">&times;</button>';
    t.querySelector('button').onclick = function () { t.hidden = true; };
    t.hidden = false; clearTimeout(toastTimer);
    if (ok) toastTimer = setTimeout(function () { t.hidden = true; }, 10000);
  }
  // Every request to the Drive script carries the signed-in user's site login proof; the script checks it with Google.
  // Google sometimes marks a request "Failed" before the script starts and then never answers (2026-12-09: the browser gave up after 120 s and the whole
  // Dashboard failed). Reading is safe to ask again: give up after 45 s and retry; the last try waits as long as the browser does. Saving is sent once.
  function send(payload, tries) {
    var stop = tries > 1 ? new AbortController() : null, timer = stop && setTimeout(function () { stop.abort(); }, 45000);
    return fetch(DRIVE_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: payload, signal: stop ? stop.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); if (tries > 1) return send(payload, tries - 1); throw e; });
  }
  function api(action, body) {
    var u = window.firebase && firebase.auth().currentUser;
    if (!u) return Promise.reject(new Error('You are signed out. Sign in again.'));
    return u.getIdToken().then(function (tok) {
      return send(JSON.stringify(Object.assign({ action: action, idToken: tok }, body || {})), /^(get|list|find|open|check)/.test(action) ? 3 : 1);
    }).then(function (r) {
      if (!r.ok) throw new Error(r.error || 'Request failed');
      return r;
    }, function () { throw new Error('Could not reach Google. Check your internet and try again.'); });
  }
  function saveToDrive(rec, rowBtn) {
    if (rec.bars.some(function (b) { return b.pieces.some(function (p) { return !String(p.project || '').trim(); }); })) {
      toast(false, 'NOT saved to Drive: some pieces of plan ' + rec.planNo + ' have no Project Code, so the handover could not find them. Undo the plan and make it again with the Project Code.');
      return;
    }
    var note = rowBtn ? document.createElement('p') : $('actnote'), btn = rowBtn || $('drv'), label = rowBtn ? 'Save to Drive' : btn.textContent;
    note.className = 'cp-note'; note.textContent = 'Saving to Drive...'; btn.disabled = true; btn.textContent = 'Saving...';
    var done = function () { btn.disabled = false; btn.textContent = label; };
    var b64 = function (u) { return u.split(',')[1]; };
    var xl = XLSX.write(buildWorkbook(rec), { type: 'base64', bookType: 'xlsx' });
    var pdf = b64(buildPdf(rec).output('datauristring'));
    var json = btoa(unescape(encodeURIComponent(JSON.stringify(rec))));
    var base = fileBase(rec);
    api('savePlan', { planNo: rec.planNo, project: rec.project || 'Unassigned',
      files: [{ name: base + '.xlsx', b64: xl }, { name: base + '.pdf', b64: pdf }, { name: base + '.json', b64: json }] }).then(function (r) {
      done();
      var all = loadRecs(); all.forEach(function (x) { if (x.createdAt === rec.createdAt) x.driveSavedAt = Date.now(); }); saveRecs(all);
      note.textContent = 'Saved to Drive (' + r.saved + ' files) on ' + D.now() + '.'; note.className = 'cp-note cp-ok';
      toast(true, 'Saved to Drive: plan ' + rec.planNo + ' (' + r.saved + ' files).');
      if (rowBtn) renderRecs();
    }).catch(function (e) {
      done(); note.textContent = 'Not saved: ' + e.message; note.className = 'cp-note cp-bad';
      toast(false, 'NOT saved to Drive: ' + e.message);
    });
  }
  // PDF of a saved plan with the released pieces greyed out and each pipe's remain corrected (released: pieceId -> {returned})
  function pdfFor(rec, released) {
    var c = JSON.parse(JSON.stringify(rec)); c.relCount = 0;
    c.bars.forEach(function (b) {
      b.pieces.forEach(function (p, j) { var r = released && released[c.planNo + '|' + b.barcode + '|' + (j + 1)]; if (r) { p.released = r.reason || true; b.remain += Number(r.returned) || 0; c.relCount++; } });
    });
    return buildPdf(c);
  }
  // who may save in the Cutting Station is decided by the script (sheet "Allowed"); here we only show it
  if (window.firebase) firebase.auth().onAuthStateChanged(function (u) {
    if (u) api('getAccess').then(function (r) {
      document.body.classList.toggle('cp-viewonly', !r.allowed);
      isAdmin = !!r.admin; if (!$('paneRec').hidden) renderRecs();
      api('logVisit').catch(function () {});          // one row per person per day, for the admin's Daily summary (home page)
    }, function () {});
  });
  window.CutStation = { api: api, esc: esc, toast: toast, el: $, D: D, pdfFor: pdfFor, bomSpecs: bomSpecs };

  /* ---------- accepted plans ---------- */
  function undoBlock(rec, recs) { // a plan can be undone only if no later plan used any of its pipes
    var mine = {}; rec.bars.forEach(function (b) { mine[b.barcode] = 1; });
    var later = recs.filter(function (r) { return r.createdAt > rec.createdAt && r.bars.some(function (b) { return mine[b.barcode]; }); });
    return later.length ? 'Used by later plan ' + later.map(function (r) { return r.planNo; }).join(', ') : '';
  }
  /* Find plans by Drawing No. / Spool No. (part of a number is enough, several separated by commas). Plans in this browser are searched here; plans
     saved to Drive are searched by the Drive script (findPlans, from its Status sheet), so a plan made on another computer is found too. */
  var findKey = '', findHits = null, findState = '', findErr = '', findTimer = null;
  function tok(v) { return String(v || '').split(/[\n\r,;\t]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean); }
  function searchKey() { return $('recDwg').value.trim() + '\n' + $('recSpl').value.trim(); }
  function searching() { return !!(tok($('recDwg').value).length || tok($('recSpl').value).length); }
  function spoolsOf(r) {             // the spools of this plan that match the Drawing / Spool boxes
    var dt = tok($('recDwg').value), st = tok($('recSpl').value), seen = {}, out = [];
    var add = function (sp) { if (sp && !seen[sp]) { seen[sp] = 1; out.push(sp); } };
    (r.bars || []).forEach(function (b) { (b.pieces || []).forEach(function (p) {
      var d = String(p.drawing).toLowerCase(), s = String(p.spool).toLowerCase();
      if ((!dt.length || dt.some(function (t) { return d.indexOf(t) >= 0; })) && (!st.length || st.some(function (t) { return s.indexOf(t) >= 0; }))) add(p.spool);
    }); });
    var h = findKey === searchKey() && findHits && findHits[String(r.planNo).toLowerCase()];
    if (h) h.spools.forEach(add);
    return out;
  }
  function runFind() {
    var key = searchKey();
    if (!searching()) { findKey = ''; findHits = null; findState = ''; renderRecs(); return; }
    if (key === findKey || !DRIVE_URL) return;
    findKey = key; findHits = null; findState = 'searching'; renderRecs();
    api('findPlans', { drawing: $('recDwg').value.trim(), spool: $('recSpl').value.trim() }).then(function (r) {
      if (key !== findKey) return;
      findHits = {}; Object.keys(r.plans || {}).forEach(function (k) { findHits[k.toLowerCase()] = r.plans[k]; });
      findState = 'done'; renderRecs();
    }).catch(function (e) { if (key !== findKey) return; findState = 'error'; findErr = e.message; renderRecs(); });
  }
  function recFiltered(recs) {
    var q = $('recQ').value.trim().toLowerCase(), pr = $('recProj').value, dv = $('recDrv').value, f = D.field('recFrom'), t = D.field('recTo'), sp = searching();
    return recs.filter(function (r) {
      var di = D.iso(r.date);
      return (!q || r.planNo.toLowerCase().indexOf(q) >= 0) && (!pr || (r.project || '') === pr) && (!dv || (dv === 'saved') === !!r.driveSavedAt) &&
        (!f || (di && di >= f)) && (!t || (di && di <= t)) && (!sp || spoolsOf(r).length > 0);
    });
  }
  function spoolNote(r) {
    if (!searching()) return '';
    var l = spoolsOf(r); if (!l.length) return '';
    return '<br><small class="cp-note">Spool: ' + l.slice(0, 4).map(esc).join(', ') + (l.length > 4 ? ' +' + (l.length - 4) + ' more' : '') + '</small>';
  }
  function renameBtn(i) { return '<button class="btn btn--ghost" data-n="' + i + '" type="button" title="Change the number of this plan saved in Drive (cutting and beveling ticks stay)">Rename</button> '; }
  /* Rename a plan saved to Drive (a wrong number typed). Open to everyone with cutting access; the script moves ticks, pipe history and inventory to the new number. */
  function renamePlan(r, btn) {
    var nn = (prompt('New number for plan ' + r.planNo + ':', r.planNo) || '').trim();
    if (!nn || nn === r.planNo) return;
    if (!confirm('Rename plan ' + r.planNo + '\nto ' + nn + '?\n\nCutting and beveling ticks stay. The PDF and Excel already in Drive keep the old number in their file name - download the plan again to get the new one.')) return;
    btn.disabled = true;
    api('renamePlan', { planNo: r.planNo, newPlanNo: nn }).then(function (y) {
      var k = String(r.planNo).toLowerCase();
      saveRecs(loadRecs().map(function (z) { if (String(z.planNo).toLowerCase() === k) z.planNo = y.planNo; return z; }));        // this browser's own copy
      toast(true, 'Plan ' + r.planNo + ' is now ' + y.planNo + '.');
      renderRecs(); loadDrivePlans();
    }).catch(function (e) { toast(false, 'NOT renamed: ' + e.message); }).then(function () { btn.disabled = false; });
  }
  function cancelBtn(i) { return isAdmin ? '<button class="btn btn--ghost" data-x="' + i + '" type="button" title="Admin only: cancel this plan in Drive">Cancel plan</button> ' : ''; }
  /* Admin only: cancel a plan saved to Drive. A check first (nothing changes), then a confirmation and a reason; the script does the work and
     refuses while any piece is cut / bevelled or released. */
  function cancelPlan(r, btn) {
    btn.disabled = true;
    api('cancelPlan', { planNo: r.planNo, dryRun: true }).then(function (x) {
      if (x.blockers.length) { alert('Plan ' + r.planNo + ' cannot be cancelled yet:\n- ' + x.blockers.join('\n- ')); return; }
      var msg = 'Cancel plan ' + r.planNo + '?\n\n' + x.pieces + ' pieces on ' + x.pipes + ' pipes, ' + x.spools + ' spools. None is cut or bevelled.\nIts files move to the "Cancelled" folder in Drive (nothing is deleted).' +
        (x.laterPlans.length ? '\n\nThe same pipes are also in later plan(s): ' + x.laterPlans.join(', ') + '. Their lengths stay as planned.' : '') + '\n\nThis cannot be undone from the website.';
      if (!confirm(msg)) return;
      var reason = (prompt('Reason for cancelling plan ' + r.planNo + ' (required):', '') || '').trim();
      if (!reason) return toast(false, 'Not cancelled: a reason is required.');
      return api('cancelPlan', { planNo: r.planNo, reason: reason }).then(function (y) {
        var k = String(r.planNo).toLowerCase();
        saveRecs(loadRecs().filter(function (z) { return String(z.planNo).toLowerCase() !== k; }));        // this browser's own copy
        drivePlans = drivePlans.filter(function (p) { return String(p.planNo).toLowerCase() !== k; });
        toast(true, 'Plan ' + r.planNo + ' cancelled' + (y.moved ? ' (' + y.moved + ' files moved to the Cancelled folder in Drive).' : '.'));
        renderRecs(); loadDrivePlans();
      });
    }).catch(function (e) { toast(false, 'NOT cancelled: ' + e.message); }).then(function () { btn.disabled = false; });
  }
  function renderRecs() {
    var ap = allPlans(), recs = ap.all, local = ap.local;
    var sel = $('recProj'), cur = sel.value, seen = {}, opts = '<option value="">All projects</option>';
    recs.forEach(function (r) { var p = r.project || ''; if (p && !seen[p]) { seen[p] = 1; opts += '<option value="' + esc(p) + '">' + esc(p) + '</option>'; } });
    sel.innerHTML = opts; sel.value = seen[cur] ? cur : '';
    var rows = recFiltered(recs);
    $('recEmpty').hidden = !!recs.length; $('recFilters').hidden = !recs.length;
    $('recCount').textContent = recs.length ? 'Showing ' + rows.length + ' of ' + recs.length + ' plans' + (searching() ? (findState === 'searching' ? ' - searching the plans saved to Drive...' : findState === 'error' ? ' - could not search the plans saved to Drive (' + findErr + '); only plans in this browser were searched' : '') : '') : '';
    $('recTbl').innerHTML = rows.length ? '<tr><th>Project Code</th><th>Plan No.</th><th>Date</th><th class="n">Pipes</th><th class="n">Planned</th><th class="n">MNA</th><th>Drive</th><th></th></tr>' + rows.map(function (r) {
      var i = recs.indexOf(r);
      if (r.fromDrive) return '<tr><td>' + esc(r.project) + '</td><td>' + esc(r.planNo) + spoolNote(r) + '</td><td>' + esc(D.dmy(r.date)) + '</td><td class="n">' + r.pipes + '</td><td class="n">' + r.pieces + '</td><td class="n">-</td><td><span class="cp-ok">Saved ' + esc(r.createdAt ? D.fromMs(r.createdAt) : '') + '</span> <small class="cp-note">by ' + esc(String(r.savedBy || '').split('@')[0]) + '</small></td><td>' +
        '<button class="btn btn--ghost" data-v="' + i + '" type="button">View</button> ' + renameBtn(i) + cancelBtn(i) + '<small class="cp-note">from Drive</small></td></tr>';
      var blk = undoBlock(r, local);
      return '<tr><td>' + esc(r.project) + '</td><td>' + esc(r.planNo) + spoolNote(r) + '</td><td>' + esc(D.dmy(r.date)) + '</td><td class="n">' + r.bars.length + '</td><td class="n">' + r.summary.placed + '</td><td class="n">' + r.summary.unplaced + '</td><td>' + (cancelledInDrive(r) ? '<span class="cp-warn">Cancelled in Drive</span>' : r.driveSavedAt ? '<span class="cp-ok">Saved ' + esc(D.fromMs(r.driveSavedAt)) + '</span>' : '<span class="cp-note">Not saved</span>') + '</td><td>' +
        '<button class="btn btn--ghost" data-v="' + i + '" type="button">View</button> ' + (DRIVE_URL && !cancelledInDrive(r) ? '<button class="btn btn--ghost" data-d="' + i + '" type="button">' + (r.driveSavedAt ? 'Save again' : 'Save to Drive') + '</button> ' : '') + (r.driveSavedAt && !cancelledInDrive(r) ? renameBtn(i) + cancelBtn(i) : '') + '<button class="btn btn--ghost" data-u="' + i + '" type="button"' + (blk ? ' disabled title="' + esc(blk) + '"' : '') + '>Undo</button> <small class="cp-warn">' + esc(blk) + '</small></td></tr>';
    }).join('') : '';
    Array.prototype.forEach.call($('recTbl').querySelectorAll('[data-v]'), function (b) { b.onclick = function () {
        var r = recs[b.dataset.v];
        if (!r.fromDrive) { $('paneRec').hidden = true; show(r, true); window.scrollTo(0, 0); return; }
        b.disabled = true;
        api('openPlan', { planNo: r.planNo }).then(function (x) { $('paneRec').hidden = true; show(x.rec, true); window.scrollTo(0, 0); })
          .catch(function (e) { toast(false, 'Could not open the plan from Drive: ' + e.message); }).then(function () { b.disabled = false; });
      }; });
    Array.prototype.forEach.call($('recTbl').querySelectorAll('[data-d]'), function (b) { b.onclick = function () { saveToDrive(recs[b.dataset.d], b); }; });
    Array.prototype.forEach.call($('recTbl').querySelectorAll('[data-n]'), function (b) { b.onclick = function () { renamePlan(recs[b.dataset.n], b); }; });
    Array.prototype.forEach.call($('recTbl').querySelectorAll('[data-x]'), function (b) { b.onclick = function () { cancelPlan(recs[b.dataset.x], b); }; });
    Array.prototype.forEach.call($('recTbl').querySelectorAll('[data-u]'), function (b) {
      b.onclick = function () {
        var r = recs[b.dataset.u];
        if (!confirm('Undo plan ' + r.planNo + '?\nThe pipes go back to their previous lengths in this tool. Also undo it in your master workbook.')) return;
        saveRecs(loadRecs().filter(function (x) { return x.createdAt !== r.createdAt; })); renderRecs();
      };
    });
  }
  ['recQ', 'recFrom', 'recTo'].forEach(function (id) { $(id).oninput = renderRecs; });
  ['recDwg', 'recSpl'].forEach(function (id) { $(id).oninput = function () { renderRecs(); clearTimeout(findTimer); findTimer = setTimeout(runFind, 400); }; });
  ['recProj', 'recDrv'].forEach(function (id) { $(id).onchange = renderRecs; });
  $('recClear').onclick = function () { ['recQ', 'recDwg', 'recSpl', 'recFrom', 'recTo'].forEach(function (id) { $(id).value = ''; }); $('recProj').value = ''; $('recDrv').value = ''; runFind(); renderRecs(); };
  $('recXl').onclick = function () {
    var rows = recFiltered(allPlans().all);
    if (!rows.length) return toast(false, 'No plans to download. Check the filters.');
    var aoa = [['Project Code', 'Plan No.', 'Plan Date', 'Pipes', 'Pieces planned', 'MNA', 'Accepted on', 'Saved to Drive']].concat(rows.map(function (r) {
      if (r.fromDrive) return [r.project || '', r.planNo, D.dmy(r.date), r.pipes, r.pieces, '', r.createdAt ? D.fromMs(r.createdAt) : '', r.createdAt ? D.fromMs(r.createdAt) : 'Saved'];
      return [r.project || '', r.planNo, D.dmy(r.date), r.bars.length, r.summary.placed, r.summary.unplaced, D.fromMs(r.createdAt), r.driveSavedAt ? D.fromMs(r.driveSavedAt) : 'Not saved'];
    }));
    var ws = D.fixDates(XLSX.utils.aoa_to_sheet(aoa)); ws['!cols'] = [14, 18, 12, 8, 14, 8, 13, 14].map(function (w) { return { wch: w }; });
    var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Accepted plans');
    XLSX.writeFile(wb, 'accepted-plans-' + D.dmy(D.todayIso()) + '.xlsx');
  };
  $('exp').onclick = function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(loadRecs(), null, 1)], { type: 'application/json' }));
    a.download = 'cutting-records-' + D.dmy(D.todayIso()) + '.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  $('imp').onchange = function (e) {
    var f = e.target.files[0]; if (!f) return;
    f.text().then(function (t) {
      var inc = JSON.parse(t); if (!Array.isArray(inc)) throw new Error('bad');
      var have = loadRecs(), ids = {}; have.forEach(function (r) { ids[r.createdAt] = 1; });
      saveRecs(have.concat(inc.filter(function (r) { return r && r.planNo && Array.isArray(r.bars) && !ids[r.createdAt]; }))); renderRecs();
    }).catch(function () { alert('That file is not a valid records export.'); });
    e.target.value = '';
  };
})();
