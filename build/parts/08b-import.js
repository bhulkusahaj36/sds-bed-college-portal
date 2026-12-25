/* ===== IMPORT / EXPORT: one wizard for trainees and marks (paste or CSV/TSV/TXT file -> map columns -> preview -> apply with Undo),
   CSV templates, the marks sheet, exports, and "Create a set" of exams. Nothing leaves the phone; applying only changes ED.priv
   (the user still taps Save). Every value that reaches the page goes through esc(). Excel .xlsx is not parsed (no library). ===== */
const GUJ = /[઀-૿]/;
const IM = { k: 'trainees', step: 1, text: '', sep: 'auto', head: null, grid: [], map: [], nw: {}, batch: '', sem: '', mode: 'update', over: false, fname: '', info: '' };
const IM_XLSX = () => L('Excel માં CSV તરીકે સાચવો, અથવા કોષો કોપી કરી અહીં પેસ્ટ કરો', 'In Excel use Save As CSV, or copy the cells and paste here');
const imClean = v => toAscii(String(v == null ? '' : v)).replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const imNorm = s => imClean(s).toLowerCase().replace(/\s*[(\[]\s*\d+(\.\d+)?\s*[)\]]\s*$/, '').replace(/\s*\/\s*\d+(\.\d+)?$/, '').trim();
const IM_SEPS = [['auto', 'આપોઆપ', 'Auto'], ['tab', 'ટૅબ (Excel, Sheets)', 'Tab (Excel, Sheets)'], ['comma', 'કૉમા ,', 'Comma ,'], ['semi', 'અર્ધવિરામ ;', 'Semicolon ;'], ['space', 'બે કે વધુ જગ્યા', 'Two or more spaces'], ['first', 'રોલ પછી નામ (WhatsApp)', 'Roll then name (WhatsApp)']];
const imSepName = id => { const s = IM_SEPS.find(x => x[0] === id) || IM_SEPS[0]; return L(s[1], s[2]); };

/* ---- detect the separator ---- */
const imQCount = (l, ch) => { let n = 0, q = false; for (const c of l) { if (c === '"') q = !q; else if (!q && c === ch) n++; } return n; };
function imDetect(text) {
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim()).slice(0, 40); if (!lines.length) return 'tab';
  const need = Math.max(1, Math.ceil(lines.length * .6)); let best = null;
  for (const [id, ch, bonus] of [['tab', '\t', 3], ['semi', ';', 2], ['comma', ',', 1]]) {
    const c = lines.map(l => imQCount(l, ch)).filter(n => n > 0); if (c.length < need) continue;
    const freq = {}; c.forEach(n => { freq[n] = (freq[n] || 0) + 1; }); const sc = Math.max(...Object.values(freq)) * 10 + bonus;
    if (!best || sc > best.sc) best = { id, sc };
  }
  if (best) return best.id;
  return lines.filter(l => /\S\s{2,}\S/.test(l)).length >= need ? 'space' : 'first';
}
/* "12. આરતી પટેલ Aarti Patel" -> roll, Gujarati part, Latin part */
function imFirst(l) {
  const m = l.match(/^\s*#?([A-Za-z]{0,3}[0-9૦-૯][A-Za-z0-9૦-૯\-\/]*)\s*[.)\-:–—]*\s+(.+)$/); if (!m) return [l];
  const rest = m[2].trim(), tk = rest.split(' '); let cut = -1;
  for (let i = 1; i < tk.length; i++) if (GUJ.test(tk[i - 1]) !== GUJ.test(tk[i])) { if (cut >= 0) return [m[1], rest]; cut = i; }
  return cut > 0 ? [m[1], tk.slice(0, cut).join(' '), tk.slice(cut).join(' ')] : [m[1], rest];
}
function imParse(text, sep) {
  text = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); let rows;
  if (sep === 'space' || sep === 'first') rows = text.split('\n').map(l => l.trim()).filter(Boolean).map(l => sep === 'space' ? l.split(/\s{2,}|\s*\|\s*/) : imFirst(l));
  else {
    const ch = sep === 'tab' ? '\t' : sep === 'semi' ? ';' : ','; rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"' && f === '') q = true;
      else if (c === ch) { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    row.push(f); rows.push(row);
  }
  rows = rows.map(r => r.map(imClean)).filter(r => r.some(Boolean));
  const w = Math.min(20, Math.max(0, ...rows.map(r => { let n = r.length; while (n && !r[n - 1]) n--; return n; })));
  return rows.map(r => Array.from({ length: w }, (x, i) => r[i] || ''));
}
/* header row? header words, or no number in row 1 but a number in row 2 */
const IM_HEADW = /roll|રોલ|ક્રમ|name|નામ|enrol|નોંધણી|એનરોલ|batch|બેચ|\bsem|સેમ|method|પદ્ધતિ|marks?\b|ગુણ|serial|subject|વિષય|out of|\bmax/i;
const imNum = c => /^\d+(\.\d+)?$/.test(c);
function imHasHead(g) {
  if (!g.length) return false; const r0 = g[0], hit = r0.some(c => IM_HEADW.test(c)), n0 = r0.some(imNum);
  if (hit && !n0) return true; return !n0 && g.length > 1 && g[1].some(imNum);
}

/* ---- guess the column meaning (header words in English / Gujarati first, then the content) ---- */
const IM_H = { enrol: /enrol|એનરોલ|એન્રોલ|નોંધણી|registration|gr\.?\s*no/i, batch: /batch|બેચ|બૅચ|વર્ષ|\byear\b/i, sem: /^sem|semester|સેમ|સત્ર/i, methods: /method|પદ્ધતિ|મેથડ|મેથોડ/i, name: /name|નામ/i, roll: /roll|રોલ|ક્રમ|^sr\b|serial|^no\.?$|^#$|^id$|^નં|^નંબર/i };
function imGuessTr(g, head) {
  const w = g[0] ? g[0].length : 0, body = g.slice(head ? 1 : 0), map = Array(w).fill('ignore'), used = new Set();
  const take = (i, f) => { if (used.has(f)) return false; used.add(f); map[i] = f; return true; };
  const col = i => body.map(r => r[i]).filter(Boolean), ratio = (i, re) => { const v = col(i); return v.length ? v.filter(x => re.test(x)).length / v.length : 0; };
  if (head) g[0].forEach((h, i) => {
    if (!h) return;
    if (IM_H.enrol.test(h)) take(i, 'enrol'); else if (IM_H.batch.test(h)) take(i, 'batch'); else if (IM_H.sem.test(h)) take(i, 'sem'); else if (IM_H.methods.test(h)) take(i, 'methods');
    else if (IM_H.name.test(h)) { const f = /guj|ગુજ/i.test(h) ? 'gu' : /eng|અંગ્ર/i.test(h) ? 'en' : (ratio(i, GUJ) > .5 ? 'gu' : 'en'); take(i, f) || take(i, f === 'gu' ? 'en' : 'gu'); }
    else if (IM_H.roll.test(h)) take(i, 'roll');
  });
  for (let i = 0; i < w; i++) {
    if (map[i] !== 'ignore' || (head && g[0][i])) continue; if (!col(i).length) continue;
    if (!used.has('roll') && ratio(i, /^[A-Za-z]{0,3}\d{1,5}$/) >= .7) take(i, 'roll');
    else if (ratio(i, GUJ) > .5) take(i, 'gu') || take(i, 'en');
    else if (ratio(i, /[A-Za-z]{2}/) > .5) take(i, 'en') || take(i, 'gu');
    else if (ratio(i, /^\d{4}-\d{2,4}$/) >= .7) take(i, 'batch');
    else if (ratio(i, /^\d{6,}$/) >= .7) take(i, 'enrol');
    else if (used.has('roll') && ratio(i, /^[1-8]$/) >= .7) take(i, 'sem');
  }
  return map;
}
const IM_ABS = /^(ab|a|abs|absent|ગેરહાજર|ગેર|na|n\/a|-|–|—|\*)$/i;
const imCellNum = v => IM_ABS.test(v) || !Number.isNaN(parseNum(v));
function imExamFor(h) {
  const n = imNorm(h); if (!n) return null;
  const c = ED.priv.exams.filter(e => [e.name.gu, e.name.en, e.name.gu + ' / ' + e.name.en].some(x => x && imNorm(x) === n));
  return c.length <= 1 ? c[0] || null : c.find(e => e.id === ED.examId) || c.find(e => e.batch === IM.batch) || c[0];
}
function imGuessMk(g, head) {
  const w = g[0] ? g[0].length : 0, body = g.slice(head ? 1 : 0), map = Array(w).fill('ignore'), used = new Set();
  const col = i => body.map(r => r[i]).filter(Boolean), numRatio = i => { const v = col(i); return v.length ? v.filter(imCellNum).length / v.length : 0; };
  const cur = ED.priv.exams.find(e => e.id === ED.examId), nm = [];
  g[0].forEach((h, i) => {
    if (head && h && IM_H.roll.test(h) && !IM_H.enrol.test(h) && !used.has('roll')) { used.add('roll'); map[i] = 'roll'; }
    else if (head && h && IM_H.name.test(h) && !used.has('name')) { used.add('name'); map[i] = 'name'; }
  });
  for (let i = 0; i < w; i++) {
    if (map[i] !== 'ignore') continue; const h = head ? g[0][i] : '', v = col(i); if (!v.length) continue;
    if (head && h && IM_H.enrol.test(h)) continue;
    const ex = head && h ? imExamFor(h) : null;
    if (ex) map[i] = 'x:' + ex.id;
    else if (!head && !used.has('roll') && v.every(x => /^[A-Za-z]{0,3}\d{1,5}$/.test(x))) { used.add('roll'); map[i] = 'roll'; }
    else if (!head && !used.has('name') && v.filter(x => /[^\d.\s-]/.test(x) && !IM_ABS.test(x)).length / v.length > .6) { used.add('name'); map[i] = 'name'; }
    else if (numRatio(i) >= .7) nm.push(i);
  }
  /* one unnamed marks column + a current exam: that exam; otherwise each numeric column becomes a new exam */
  nm.forEach(i => { map[i] = nm.length === 1 && cur && (!head || /^(marks?|ગુણ|score|total)?$/i.test(g[0][i])) ? 'x:' + cur.id : 'new'; });
  return map;
}
/* max marks written in a header: "(out of 25)", "out of 25", "/25", "(25)", "કુલ 25", "25 ગુણ" (Gujarati digits too); returns the exam name without it */
const IM_N = '([0-9૦-૯]+(?:[.,][0-9૦-૯]+)?)';
const IM_MAXRE = [new RegExp('[(\\[]?\\s*out\\s+of\\s*' + IM_N + '\\s*[)\\]]?', 'i'), new RegExp('[(\\[]?\\s*(?:કુલ|total|max(?:imum)?)\\s*[:\\-]?\\s*' + IM_N + '\\s*(?:ગુણ|marks?)?\\s*[)\\]]?', 'i'), new RegExp('[(\\[]?\\s*' + IM_N + '\\s*(?:ગુણ|marks?)\\s*[)\\]]?', 'i'), new RegExp('\\s*[(\\[]\\s*' + IM_N + '\\s*[)\\]]\\s*$'), new RegExp('\\s*/\\s*' + IM_N + '\\s*$')];
function imHeadMax(h) {
  let t = imClean(h);
  for (const re of IM_MAXRE) { const m = t.match(re); if (m) { const mx = parseNum(m[1]); if (mx > 0) return { name: t.replace(re, ' ').replace(/[\s\-–:,(\[/]+$/, '').replace(/^[\s\-–:,)\]]+/, '').trim(), max: mx }; } }
  return { name: t, max: 0 };
}
const imSeenMax = i => { const body = IM.grid.slice(IM.headUsed ? 1 : 0); let mx = 0; body.forEach(r => { const n = parseNum(r[i] || ''); if (!Number.isNaN(n) && !IM_ABS.test(r[i] || '')) mx = Math.max(mx, n); }); return mx; };
const imHead = i => IM.headUsed && IM.grid[0] ? IM.grid[0][i] || '' : '';
function imNewInfo(i) { if (!IM.nw[i]) { const h = imHeadMax(imHead(i)); IM.nw[i] = { name: h.name || `${L('ગુણ', 'Marks')} ${i + 1}`, max: h.max ? String(h.max) : '', seen: imSeenMax(i) }; } return IM.nw[i]; }

/* ---- the wizard ---- */
function imRead() {
  const txt = IM.text; IM.sepUsed = IM.sep === 'auto' ? imDetect(txt) : IM.sep;
  IM.grid = imParse(txt, IM.sepUsed); IM.headUsed = IM.head === null ? imHasHead(IM.grid) : IM.head; IM.guessHead = IM.headUsed;
}
function imGuess() {
  IM.map = IM.k === 'trainees' ? imGuessTr(IM.grid, IM.headUsed) : imGuessMk(IM.grid, IM.headUsed); IM.nw = {};
}
ACT.imOpen = el => {
  IM.k = el.dataset.k === 'marks' ? 'marks' : 'trainees'; IM.step = 1; IM.text = ''; IM.sep = 'auto'; IM.head = null; IM.grid = []; IM.map = []; IM.nw = {}; IM.mode = 'update'; IM.over = false; IM.incMm = false; IM.fname = ''; IM.info = '';
  const last = ED.priv.students[ED.priv.students.length - 1], ex = IM.k === 'marks' ? curExam() : null;
  IM.batch = (ex && ex.batch) || ED.ui.batch || (IM.k === 'trainees' && last ? last.batch : ''); IM.sem = (ex && ex.sem) || ED.ui.sem || (IM.k === 'trainees' && last ? last.sem : '');
  dlgRe(() => { openDlg(IM.k === 'marks' ? L('ગુણ આયાત', 'Import marks') : L('તાલીમાર્થી આયાત', 'Import trainees'), '<div class="bk imp" id="imp"></div>', '<span></span>', { wide: true }); imRender(); });
};
const imStepHdr = () => `<p class="imstep" id="imstep"><b>${L('પગલું', 'Step')} ${IM.step} / 3</b> · ${[L('ડેટા', 'Data'), L('કૉલમ', 'Columns'), L('પ્રિવ્યૂ', 'Preview')][IM.step - 1]}</p>`;
function imRender() {
  const b = $('#imp'), f = $('#dlg .dlg-f'); if (!b || !f) return;
  b.innerHTML = imStepHdr() + (IM.step === 1 ? imStep1() : IM.step === 2 ? imStep2() : imStep3());
  f.innerHTML = IM.step === 1 ? `<button type="button" class="btn ghost" data-act="closeDlg">${L('રદ કરો', 'Cancel')}</button><button type="button" class="btn pri" id="im_next" data-act="imNext">${L('આગળ', 'Next')} →</button>`
    : IM.step === 2 ? `<button type="button" class="btn ghost" data-act="imBack">← ${L('પાછા', 'Back')}</button><button type="button" class="btn pri" id="im_next" data-act="imNext">${L('પ્રિવ્યૂ', 'Preview')} →</button>`
    : `<button type="button" class="btn ghost" data-act="imBack">← ${L('પાછા', 'Back')}</button><button type="button" class="btn pri" id="im_go" data-act="imGo">${icon('check')} <span></span></button>`;
  if (IM.step === 3) imGoState();
  if (IM.step === 1) { const t = $('#im_txt'); if (t) t.value = IM.text; imNextState(); }
  const d = $('#dlg'); if (d) d.scrollTop = 0;
}
const imErr = m => { const e = $('#im_err'); if (e) e.textContent = m || ''; };
function imNextState() { const n = $('#im_next'); if (n && IM.step === 1) n.disabled = !IM.text.trim(); }
function imStep1() {
  const tr = IM.k === 'trainees';
  return `<p class="small">${tr ? L('Excel, Google Sheets કે WhatsApp માંથી યાદી કોપી કરી અહીં પેસ્ટ કરો, અથવા CSV ફાઇલ પસંદ કરો.', 'Copy the list from Excel, Google Sheets or WhatsApp and paste it here, or pick a CSV file.') : L('Excel કે Sheets માંથી રોલ અને ગુણના કોષો કોપી કરી અહીં પેસ્ટ કરો, અથવા CSV ફાઇલ પસંદ કરો.', 'Copy the roll and marks cells from Excel / Sheets and paste here, or pick a CSV file.')}</p>
  <div class="f"><label for="im_txt">${L('અહીં પેસ્ટ કરો', 'Paste here')}</label><textarea id="im_txt" rows="5" autocomplete="off" spellcheck="false" placeholder="${esc(tr ? L('રોલ\tનામ\n1\tઆરતી પટેલ', 'Roll\tName\n1\tAarti Patel') : L('રોલ\tકસોટી 1\n1\t18', 'Roll\tTest 1\n1\t18'))}"></textarea></div>
  <div class="f"><label for="im_file">${L('અથવા ફાઇલ પસંદ કરો (.csv, .tsv, .txt)', 'Or pick a file (.csv, .tsv, .txt)')}</label><input id="im_file" type="file" accept=".csv,.tsv,.txt,text/*"></div>
  <p class="small muted">${IM_XLSX()}</p><div id="im_err" class="ferr" role="alert">${esc(IM.info)}</div>
  <div class="toolrow"><button type="button" class="btn" data-act="${tr ? 'trTpl' : 'mkSheet'}">${icon('file')} ${tr ? L('નમૂનો ડાઉનલોડ', 'Download template') : L('ગુણ શીટ ડાઉનલોડ', 'Download marks sheet')}</button></div>`;
}
function imReadFile(f) {
  if (!f) return; const err = m => { IM.info = m; imErr(m); };
  if (/\.(xlsx|xls|xlsm|ods|numbers)$/i.test(f.name)) return err(L('આ Excel ફાઇલ વાંચી શકાતી નથી. ', 'Excel files cannot be read here. ') + IM_XLSX());
  if (f.size > 1048576) return err(L('ફાઇલ ખૂબ મોટી છે (1 MB થી વધુ)', 'The file is too large (over 1 MB)'));
  const rd = new FileReader();
  rd.onerror = () => err(L('ફાઇલ વાંચી ન શકાઈ', 'Could not read the file'));
  rd.onload = () => {
    const u = new Uint8Array(rd.result), enc = u[0] === 0xFF && u[1] === 0xFE ? 'utf-16le' : u[0] === 0xFE && u[1] === 0xFF ? 'utf-16be' : 'utf-8';
    let t = ''; try { t = new TextDecoder(enc).decode(u); } catch (e) { t = ''; } t = t.replace(/^\ufeff/, '');
    if (!t.trim()) return err(L('ફાઇલ ખાલી છે', 'The file is empty'));
    IM.text = t; IM.fname = f.name; IM.info = t.includes('�') ? L('અક્ષરો બરાબર ન દેખાય તો Excel માં “CSV UTF-8” તરીકે સાચવો', 'If letters look wrong, save from Excel as “CSV UTF-8”') : '';
    IM.sep = 'auto'; IM.head = null; imNext();
  };
  rd.readAsArrayBuffer(f);
}
function imNext() {
  if (IM.step === 1) {
    if (!IM.text.trim()) return; imRead();
    if (!IM.grid.length) { imErr(L('કોઈ લીટી મળી નહીં', 'No rows found')); return; }
    imGuess(); IM.step = 2; imRender();
  } else if (IM.step === 2) {
    const M = IM.map;
    if (IM.k === 'trainees') {
      if (!M.includes('roll')) return imErr(L('કોઈ કૉલમ “રોલ નંબર” તરીકે પસંદ કરો', 'Choose a column as “Roll no.”'));
      if (!M.includes('gu') && !M.includes('en')) return imErr(L('કોઈ કૉલમ નામ તરીકે પસંદ કરો', 'Choose a column as a name'));
    } else {
      if (!M.includes('roll') && !M.includes('name')) return imErr(L('“રોલ” અથવા “નામ” કૉલમ પસંદ કરો', 'Choose a Roll or Name column'));
      if (!M.some(m => m === 'new' || /^x:/.test(m))) return imErr(L('ઓછામાં ઓછી એક ગુણની કૉલમ પસંદ કરો', 'Choose at least one marks column'));
      const ids = M.filter(m => /^x:/.test(m)); if (new Set(ids).size < ids.length) return imErr(L('એક પરીક્ષા બે કૉલમ સાથે જોડાઈ છે', 'One exam is linked to two columns'));
      for (let i = 0; i < M.length; i++) if (M[i] === 'new') { const n = imNewInfo(i), mx = parseNum(n.max); if (!(mx > 0 && mx <= 1000)) return imErr(L('નવી પરીક્ષાના કુલ ગુણ લખો (1 થી 1000)', 'Enter the max marks of each new exam (1 to 1000)')); if (!n.name.trim()) return imErr(L('નવી પરીક્ષાનું નામ લખો', 'Enter the new exam name')); }
    }
    IM.step = 3; IM.over = false; IM.incMm = false; imRender();
  }
}
ACT.imNext = () => imNext();
ACT.imBack = () => { if (IM.step > 1) { IM.step--; imRender(); } };

/* step 2: columns */
const IM_TR_OPTS = [['roll', 'રોલ નંબર', 'Roll no.'], ['gu', 'નામ (ગુજરાતી)', 'Name (Gujarati)'], ['en', 'નામ (અંગ્રેજી)', 'Name (English)'], ['enrol', 'એનરોલમેન્ટ', 'Enrolment'], ['batch', 'બેચ', 'Batch'], ['sem', 'સેમેસ્ટર', 'Semester'], ['methods', 'પદ્ધતિ વિષયો', 'Methods'], ['ignore', 'અવગણો', 'Ignore']];
function imColOpts(i) {
  const cur = IM.map[i];
  if (IM.k === 'trainees') return IM_TR_OPTS.map(([v, g, e]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${L(g, e)}</option>`).join('');
  const o = [['roll', L('રોલ નંબર', 'Roll no.')], ['name', L('નામ', 'Name')], ['ignore', L('અવગણો', 'Ignore')], ['new', L('નવી પરીક્ષા', 'New exam') + ': ' + (imHead(i) || L('કૉલમ', 'Column') + ' ' + (i + 1))]].map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('');
  return o + `<optgroup label="${esc(L('ગુણ → હાલની પરીક્ષા', 'Marks → existing exam'))}">${ED.priv.exams.map(e => `<option value="${esc('x:' + e.id)}"${('x:' + e.id) === cur ? ' selected' : ''}>${esc(exPrev(e) + (exGroup(e) ? ' · ' + exGroup(e) : ''))}</option>`).join('')}</optgroup>`;
}
function imCols() {
  const body = IM.grid.slice(IM.headUsed ? 1 : 0), sm = i => body.slice(0, 3).map(r => r[i]).filter(Boolean).join(' · ');
  return IM.grid[0].map((h, i) => {
    const nw = IM.map[i] === 'new' ? imNewInfo(i) : null;
    return `<div class="imcol"><label for="im_c${i}"><b>${L('કૉલમ', 'Column')} ${i + 1}</b>${IM.headUsed && h ? ` · “${esc(h)}”` : ''}</label><small>${esc(sm(i).slice(0, 80))}</small><select id="im_c${i}" data-imcol="${i}">${imColOpts(i)}</select>` +
      (nw ? `<div class="bi" style="grid-template-columns:3fr 2fr!important"><div><label for="im_nm${i}">${L('નવી પરીક્ષાનું નામ', 'New exam name')}</label><input id="im_nm${i}" data-imnm="${i}" maxlength="200" value="${esc(nw.name)}" autocomplete="off"></div><div><label for="im_mx${i}">${L('કુલ ગુણ', 'Max marks')}${nw.max ? '' : ` <span class="muted">(${L('જરૂરી', 'required')}${nw.seen ? ' · ' + L('ફાઇલમાં સૌથી વધુ', 'highest in file') + ' ' + esc(f2(nw.seen)) : ''})</span>`}</label><input id="im_mx${i}" data-immx="${i}" type="text" inputmode="decimal" value="${esc(nw.max)}" placeholder="${nw.seen ? esc(f2(nw.seen)) : ''}" autocomplete="off"></div></div>` : '') + `</div>`;
  }).join('');
}
function imStep2() {
  const tr = IM.k === 'trainees', ss = uniq(['1', '2', '3', '4'].concat(IM.sem));
  return `<div class="bi" style="grid-template-columns:1fr!important"><div class="f"><label for="im_sep">${L('અલગ કરનાર', 'Separator')}</label><select id="im_sep">${IM_SEPS.map(([v, g, e]) => `<option value="${v}"${v === IM.sep ? ' selected' : ''}>${L(g, e)}${v === 'auto' ? ' — ' + esc(imSepName(IM.sepUsed)) : ''}</option>`).join('')}</select></div>
    <div class="f"><label class="check"><input type="checkbox" id="im_head"${IM.headUsed ? ' checked' : ''}> ${L('પહેલી લીટી હેડર છે', 'First row is a header')}</label></div></div>
  <p class="small muted">${IM.grid.length - (IM.headUsed ? 1 : 0)} ${L('લીટી મળી', 'rows found')} · ${IM.grid[0].length} ${L('કૉલમ', 'columns')}${IM.fname ? ' · ' + esc(IM.fname) : ''}</p>
  ${imCols()}
  <div class="bi"><div class="f"><label for="im_batch">${tr ? L('બેચ (બધા માટે, જો ફાઇલમાં કૉલમ ન હોય)', 'Batch (for all rows when the file has no batch column)') : L('બેચ (નવી પરીક્ષા માટે)', 'Batch (for new exams)')}</label><input id="im_batch" maxlength="20" value="${esc(IM.batch)}" placeholder="2025-27" autocomplete="off"></div>
  <div class="f"><label for="im_sem">${tr ? L('સેમેસ્ટર (બધા માટે)', 'Semester (for all)') : L('સેમેસ્ટર (નવી પરીક્ષા માટે)', 'Semester (for new exams)')}</label><select id="im_sem">${[''].concat(ss).map(x => `<option value="${esc(x)}"${x === IM.sem ? ' selected' : ''}>${x ? esc(x) : '—'}</option>`).join('')}</select></div></div>
  <div id="im_err" class="ferr" role="alert"></div>`;
}

/* ---- plans (pure: read ED.priv, change nothing) ---- */
const IM_FIELDS = [['gu', 'નામ (ગુજરાતી)', 'Name (Gujarati)'], ['en', 'નામ (અંગ્રેજી)', 'Name (English)'], ['enrol', 'એનરોલમેન્ટ', 'Enrolment'], ['sem', 'સેમ', 'Sem'], ['methods', 'પદ્ધતિ', 'Methods']];
const IM_RE_ROLL = /^[A-Za-z0-9][A-Za-z0-9\-\/.]{0,19}$/;
function imPlanTr() {
  const M = IM.map, ci = f => M.indexOf(f), body = IM.grid.slice(IM.headUsed ? 1 : 0), val = (r, f) => { const i = ci(f); return i < 0 ? '' : r[i] || ''; };
  const seen = new Set(), out = []; let room = MAXSTUD - ED.priv.students.length;
  body.forEach((r, k) => {
    const o = { n: k + 1 + (IM.headUsed ? 1 : 0), roll: val(r, 'roll'), gu: val(r, 'gu'), en: val(r, 'en'), enrol: val(r, 'enrol'), batch: val(r, 'batch') || IM.batch, sem: val(r, 'sem') || IM.sem, methods: val(r, 'methods'), st: 'new', msg: '', ch: [], ex: null };
    if (o.gu && !o.en && !GUJ.test(o.gu)) { o.en = o.gu; o.gu = ''; } else if (o.en && !o.gu && GUJ.test(o.en)) { o.gu = o.en; o.en = ''; }
    const bad = m => { o.st = 'err'; o.msg = m; };
    if (!o.roll) bad(L('રોલ નંબર નથી', 'missing roll no.')); else if (!IM_RE_ROLL.test(o.roll)) bad(L('રોલ નંબર ખોટો', 'invalid roll no.'));
    else if (!o.gu && !o.en) bad(L('નામ નથી', 'missing name'));
    else if (o.gu.length > 120 || o.en.length > 120) bad(L('નામ ખૂબ લાંબું', 'name too long'));
    else if (o.enrol.length > 40 || o.batch.length > 20 || o.methods.length > 200 || o.sem.length > 4) bad(L('કોઈ વિગત ખૂબ લાંબી છે', 'a value is too long'));
    if (o.st === 'err') { out.push(o); return; }
    const key = o.batch + '|' + rollKey(o.roll);
    if (seen.has(key)) { o.st = 'dupf'; o.msg = L('ફાઇલમાં ફરી આવ્યો — છોડાશે', 'repeated in the file — skipped'); out.push(o); return; } seen.add(key);
    const ex = ED.priv.students.find(s => s.batch === o.batch && rollKey(s.roll) === rollKey(o.roll));
    if (ex) {
      o.ex = ex; const cur = { gu: ex.name.gu, en: ex.name.en, enrol: ex.enrol, sem: ex.sem, methods: ex.methods };
      IM_FIELDS.forEach(([f, g, e]) => { if (o[f] && o[f] !== cur[f]) o.ch.push({ f, g, e, old: cur[f], nw: o[f] }); });
      o.st = IM.mode === 'skip' ? 'skip' : o.ch.length ? 'upd' : 'same';
    } else if (room <= 0) bad(L(`જગ્યા નથી (મહત્તમ ${MAXSTUD})`, `no room (maximum ${MAXSTUD})`)); else room--;
    out.push(o);
  });
  return out;
}
function imScope(sc, roll, name) {
  const pool = ED.priv.students.filter(s => (!sc.batch || s.batch === sc.batch) && (!sc.sem || s.sem === sc.sem)), rk = roll ? rollKey(roll) : '';
  if (rk) { const c = pool.filter(s => rollKey(s.roll) === rk); if (c.length === 1) return { s: c[0] }; if (c.length > 1) return { err: L('આ રોલ એકથી વધુ તાલીમાર્થીનો છે — બેચ પસંદ કરો', 'Roll matches several trainees — choose a batch') }; }
  const nk = imClean(name).toLowerCase();
  if (nk) { const c = pool.filter(s => [s.name.gu, s.name.en].some(x => x && imClean(x).toLowerCase() === nk)); if (c.length === 1) return { s: c[0], byName: true }; if (c.length > 1) return { err: L('આ નામ એકથી વધુ વાર છે', 'Several trainees have this name') }; }
  return { err: roll || name ? L('તાલીમાર્થી મળ્યો નથી', 'trainee not found') : L('રોલ કે નામ નથી', 'no roll or name') };
}
const imNK = x => imClean(x).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
function imNameOk(fn, s) {
  const f = imNK(fn); if (!f) return true; const fk = f.replace(/ /g, ''), ft = f.split(' ').filter(x => x.length > 1);
  return [s.name.gu, s.name.en].some(x => { const a = imNK(x || ''); if (!a) return false; const ak = a.replace(/ /g, ''); if (ak === fk || (fk.length > 2 && ak.includes(fk)) || (ak.length > 2 && fk.includes(ak))) return true; const at = a.split(' '); return ft.some(t => at.includes(t)); });
}
function imPlanMk() {
  const M = IM.map, body = IM.grid.slice(IM.headUsed ? 1 : 0), ri = M.indexOf('roll'), ni = M.indexOf('name'), cols = [];
  M.forEach((m, i) => {
    if (m === 'new') { const n = imNewInfo(i); cols.push({ i, ex: null, name: n.name.trim(), max: parseNum(n.max), sc: { batch: IM.batch, sem: IM.sem } }); }
    else if (/^x:/.test(m)) { const ex = ED.priv.exams.find(e => 'x:' + e.id === m); if (ex) cols.push({ i, ex, name: exPrev(ex), max: ex.max, sc: { batch: ex.batch, sem: ex.sem } }); }
  });
  const seen = new Set(), rows = [], tot = { rows: 0, nw: 0, over: 0, same: 0, abs: 0, err: 0, nf: 0, dupf: 0, byName: 0, mm: 0, mmx: 0 };
  body.forEach((r, k) => {
    const o = { n: k + 1 + (IM.headUsed ? 1 : 0), roll: ri < 0 ? '' : r[ri] || '', name: ni < 0 ? '' : r[ni] || '', cells: [], st: 'ok', msg: '' };
    if (!o.roll && !o.name && !cols.some(c => r[c.i])) return;
    cols.forEach(c => {
      const raw = r[c.i] || '', m = imScope(c.sc, o.roll, o.name), cell = { c, raw };
      if (m.err) { cell.t = raw ? 'nf' : 'empty'; cell.m = m.err; }
      else if (!m.byName && o.name && !imNameOk(o.name, m.s)) { cell.s = m.s; cell.mm = true; cell.t = raw ? (IM.incMm ? 'chk' : 'mm') : 'empty'; cell.m = L('નામ મેળ ખાતું નથી', 'Name mismatch'); }
      if (!m.err && cell.t !== 'mm' && cell.t !== 'empty') {
        cell.s = m.s; cell.byName = !!m.byName; delete cell.t; const k2 = (c.ex ? c.ex.id : 'n' + c.i) + ':' + m.s.id;
        if (!raw) cell.t = 'empty'; else if (seen.has(k2)) { cell.t = 'dupf'; cell.m = L('ફાઇલમાં ફરી આવ્યો', 'repeated in the file'); } else {
          seen.add(k2);
          if (IM_ABS.test(raw)) cell.t = 'abs';
          else { const n = parseNum(raw); if (Number.isNaN(n)) { cell.t = 'err'; cell.m = raw + ': ' + L('અંક નથી', 'not a number'); } else if (!(c.max > 0)) { cell.t = 'err'; cell.m = L('કુલ ગુણ ખોટા', 'invalid max'); } else if (n > c.max) { cell.t = 'err'; cell.m = L(`${f2(n)} કુલ ગુણ ${f2(c.max)} થી વધુ`, `${f2(n)} is above the max ${f2(c.max)}`); } else {
            const old = c.ex ? c.ex.marks[m.s.id] : undefined; cell.n = n; if (typeof old !== 'number') cell.t = 'new'; else if (old === n) { cell.t = 'same'; cell.old = old; } else { cell.t = 'over'; cell.old = old; }
          } }
        }
      }
      o.cells.push(cell);
    });
    const real = o.cells.filter(c => c.t !== 'empty'); if (!real.length) return;
    o.s = (o.cells.find(c => c.s) || {}).s; const nfc = real.find(c => c.t === 'nf'); if (nfc) o.msg = nfc.m;
    if (o.cells.some(c => c.mm)) { tot.mm++; if (real.every(c => c.t === 'mm')) { o.st = 'mm'; tot.mmx++; } }
    if (o.st === 'mm') { /* excluded */ }
    else if (real.every(c => c.t === 'nf')) { o.st = 'nf'; tot.nf++; }
    else if (real.some(c => c.t === 'err' || c.t === 'nf')) { o.st = 'err'; }
    else if (real.every(c => c.t === 'dupf')) { o.st = 'dupf'; tot.dupf++; }
    if (o.cells.some(c => c.byName)) tot.byName++;
    o.cells.forEach(c => { if (c.t === 'new') tot.nw++; else if (c.t === 'over') tot.over++; else if (c.t === 'same') tot.same++; else if (c.t === 'abs') tot.abs++; else if (c.t === 'err') tot.err++; });
    tot.rows++; rows.push(o);
  });
  return { cols, rows, tot };
}

/* ---- step 3: preview ---- */
const IM_ST = { new: ['નવા', 'New', 'ok'], upd: ['અપડેટ', 'Update', 'new'], same: ['બદલાવ નથી', 'Unchanged', ''], skip: ['છોડ્યા', 'Skipped', 'warn'], dupf: ['ફાઇલમાં ડુપ્લિકેટ', 'Duplicate in file', 'warn'], err: ['ભૂલ', 'Error', 'bad'] };
const imChip = (k, n) => `<span class="chip ${IM_ST[k][2]}" data-k="${k}">${n} ${L(IM_ST[k][0], IM_ST[k][1])}</span>`;
function imPreview() { return IM.k === 'trainees' ? imPrevTr() : imPrevMk(); }
function imPrevTr() {
  const rs = imPlanTr(), c = k => rs.filter(r => r.st === k).length, room = MAXSTUD - ED.priv.students.length;
  IM.plan = rs;
  const rows = rs.slice(0, 400).map(r => `<tr class="imr st-${r.st}" data-st="${r.st}"><td><span class="chip ${IM_ST[r.st][2]}">${L(IM_ST[r.st][0], IM_ST[r.st][1])}</span></td><td>${esc(r.roll)}</td><td>${esc(r.gu || r.en)}${r.gu && r.en ? `<small>${esc(r.en)}</small>` : ''}${r.msg ? `<small class="bad">${esc(L('લીટી', 'Line'))} ${r.n}: ${esc(r.msg)}</small>` : ''}${r.st === 'upd' ? r.ch.map(x => `<small>${esc(L(x.g, x.e))}: ${esc(x.old || '—')} → <b>${esc(x.nw)}</b></small>`).join('') : ''}${r.st === 'new' ? `<small>${esc([r.batch, r.sem ? L('સેમ', 'Sem') + ' ' + r.sem : ''].filter(Boolean).join(' · '))}</small>` : ''}</td></tr>`).join('');
  return `<div class="chips" id="im_sum">${imChip('new', c('new'))}${imChip('upd', c('upd'))}${c('same') ? imChip('same', c('same')) : ''}${c('skip') ? imChip('skip', c('skip')) : ''}${imChip('dupf', c('dupf'))}${imChip('err', c('err'))}</div>
  <fieldset class="imode"><legend class="small">${L('જે રોલ પહેલેથી છે તેનું શું?', 'What about rolls that already exist?')}</legend><label class="check"><input type="radio" name="im_mode" value="update"${IM.mode === 'update' ? ' checked' : ''}> ${L('ફેરફાર કરો', 'Update existing')}</label><label class="check"><input type="radio" name="im_mode" value="skip"${IM.mode === 'skip' ? ' checked' : ''}> ${L('છોડી દો', 'Skip existing')}</label></fieldset>
  ${c('new') > room ? `<div class="alert">${L(`ફક્ત ${Math.max(room, 0)} જગ્યા બાકી છે (મહત્તમ ${MAXSTUD})`, `Only ${Math.max(room, 0)} places left (maximum ${MAXSTUD})`)}</div>` : ''}
  <p class="ferr" id="im_why" role="status"></p><table class="imt"><thead><tr><th>${L('સ્થિતિ', 'Status')}</th><th>${L('રોલ', 'Roll')}</th><th>${L('નામ', 'Name')}</th></tr></thead><tbody>${rows}</tbody></table>${rs.length > 400 ? `<p class="small muted">… ${rs.length - 400}</p>` : ''}`;
}
function imCellTxt(c) {
  const mx = c.c.max;
  if (c.t === 'new') return `<b>${esc(f2(c.n))}</b> <span class="muted">/ ${esc(f2(mx))}</span>`;
  if (c.t === 'over') return `${esc(f2(c.old))} → <b>${esc(f2(c.n))}</b>`;
  if (c.t === 'same') return `${esc(f2(c.n))} <span class="muted">(${L('એ જ', 'same')})</span>`;
  if (c.t === 'abs') return `<span class="chip warn">AB</span> <span class="muted">${L('નોંધ્યા નથી', 'not entered')}</span>`;
  if (c.t === 'dupf') return `<span class="bad">${esc(c.m)}</span>`;
  if (c.t === 'empty') return '<span class="muted">—</span>';
  return `<span class="bad">${esc(c.m)}</span>`;
}
function imPrevMk() {
  const p = imPlanMk(), t = p.tot, nNew = p.cols.filter(c => !c.ex && p.rows.some(r => r.cells.some(x => x.c === c && x.t === 'new'))).length; IM.plan = p;
  const chips = [[t.rows - t.nf - t.dupf - t.mmx, L('તાલીમાર્થી મળ્યા', 'trainees matched'), 'ok', 'match'], [t.nw, L('નવા ગુણ', 'new marks'), 'ok', 'new'], [t.over, L('બદલાશે', 'to overwrite'), t.over ? 'warn' : '', 'over'], [t.abs, L('ગેરહાજર (AB)', 'absent (AB)'), '', 'abs'], [t.err, L('ભૂલ', 'errors'), t.err ? 'bad' : '', 'err'], [t.nf, L('મળ્યા નહીં', 'not found'), t.nf ? 'bad' : '', 'nf'], [t.mm, L('નામ મેળ ખાતું નથી', 'Name mismatch'), t.mm ? 'warn' : '', 'mm']].map(([n, l, k, id]) => `<span class="chip ${k}" data-k="${id}">${n} ${l}</span>`).join('');
  const hd = p.cols.map(c => `<li><b>${esc(c.ex ? exPrev(c.ex) : c.name)}</b> <span class="muted">/ ${esc(f2(c.max || 0))}</span>${c.ex ? '' : ` <span class="chip new">${L('નવી પરીક્ષા', 'New exam')}</span>`}</li>`).join('');
  const pm = nmMode(p.rows.map(r => r.s).filter(Boolean)), fnm = r => imNK(r.name);
  const rows = p.rows.slice(0, 400).map(r => { const sn = r.s ? nmIn(r.s, pm) : '', shown = sn || r.name, diff = r.s && r.name && imNK(sn) !== fnm(r); return `<tr class="imr st-${r.st}" data-st="${r.st}"><td>${esc(r.roll)}</td><td>${esc(shown)}${diff ? `<small>${L('ફાઇલમાં', 'In file')}: ${esc(r.name)}</small>` : ''}${r.cells.some(c => c.byName) ? `<small class="warnt">⚠ ${L('રોલ નહીં, નામથી મેળવ્યો', 'matched by name, not roll')}</small>` : ''}${r.cells.some(c => c.mm) ? `<small class="warnt">⚠ ${L('નામ મેળ ખાતું નથી', 'Name mismatch')}${IM.incMm ? '' : ' — ' + L('બાકાત', 'excluded')}</small>` : ''}${r.msg ? `<small class="bad">${esc(r.msg)}</small>` : ''}</td><td>${r.cells.map(c => `<div class="imc" data-t="${c.t}">${p.cols.length > 1 ? `<span class="muted">${esc((c.c.ex ? exPrev(c.c.ex) : c.c.name).slice(0, 18))}:</span> ` : ''}${c.t === 'nf' || c.t === 'mm' ? '<span class="muted">—</span>' : imCellTxt(c)}</div>`).join('')}</td></tr>`; }).join('');
  return `<div class="chips" id="im_sum">${chips}</div><ul class="imex">${hd}</ul>${nNew ? `<p class="small muted">${nNew} ${L('નવી પરીક્ષા બનશે', 'new exam(s) will be created')}</p>` : ''}
  ${t.mm ? `<label class="check imover"><input type="checkbox" id="im_mm"${IM.incMm ? ' checked' : ''}> ${L(`${t.mm} લીટીમાં નામ મેળ ખાતું નથી — તોય સામેલ કરો`, `${t.mm} row(s) have a name that does not match — include them`)}</label>` : ''}
  ${t.over ? `<label class="check imover"><input type="checkbox" id="im_over"${IM.over ? ' checked' : ''}> ${L(`${t.over} જૂના ગુણ બદલવા સંમત છું`, `Overwrite ${t.over} existing marks`)}</label>` : ''}
  <p class="ferr" id="im_why" role="status"></p><table class="imt"><thead><tr><th>${L('રોલ', 'Roll')}</th><th>${L('નામ', 'Name')}</th><th>${L('ગુણ', 'Marks')}</th></tr></thead><tbody>${rows}</tbody></table>${p.rows.length > 400 ? `<p class="small muted">… ${p.rows.length - 400}</p>` : ''}`;
}
function imGoState() {
  const g = $('#im_go'); if (!g || IM.step !== 3) return; let n = 0, blocked = false, why = '';
  if (IM.k === 'trainees') { const rs = IM.plan || []; n = rs.filter(r => r.st === 'new' || r.st === 'upd').length; }
  else { const p = IM.plan; n = p ? p.tot.nw + (IM.over ? p.tot.over : 0) : 0; if (p && p.tot.over && !IM.over) why = L(`આયાત કરવા “${p.tot.over} જૂના ગુણ બદલવા સંમત છું” પર ટિક કરો`, `To import, tick “Overwrite ${p.tot.over} existing marks”`); blocked = !!(p && p.tot.over && !IM.over) || (IM.map || []).some((m, i) => m === 'new' && !(parseNum(imNewInfo(i).max) > 0)); }
  g.disabled = !n || blocked; const w = $('#im_why'); if (w) w.textContent = why || (n ? '' : L('આયાત કરવા જેવું કંઈ નવું નથી', 'Nothing new to import')); g.querySelector('span').textContent = `${L('આયાત કરો', 'Import')} (${n})`;
}

/* ---- apply (+ Undo) ---- */
const imFilterOf = (rows, f) => { const v = [...new Set(rows.map(r => r[f]))]; return v.length === 1 ? v[0] : null; };
function imApplyTr() {
  const rs = (IM.plan || []).filter(r => r.st === 'new' || r.st === 'upd'); if (!rs.length) return;
  const added = [], changed = [];
  rs.forEach(r => {
    if (r.st === 'new') { const s = { id: newId('s'), roll: r.roll, enrol: r.enrol, name: { gu: r.gu, en: r.en }, batch: r.batch, sem: r.sem, methods: r.methods, active: true }; ED.priv.students.push(s); added.push(s); }
    else { const s = r.ex, prev = { gu: s.name.gu, en: s.name.en, enrol: s.enrol, sem: s.sem, methods: s.methods }; r.ch.forEach(x => { if (x.f === 'gu' || x.f === 'en') s.name[x.f] = x.nw; else s[x.f] = x.nw; }); changed.push([s, prev]); }
  });
  const b = imFilterOf(rs, 'batch'), sm = imFilterOf(rs, 'sem'), oldF = [ED.ui.batch, ED.ui.sem];
  if (b !== null) ED.ui.batch = b; if (sm !== null && b !== null) ED.ui.sem = sm; ED.ui.q = ''; saveFilter();
  closeDlg(); edMark(); rerender();
  const sum = IM.plan; undoToast(() => `${added.length} ${L('નવા', 'new')} · ${changed.length} ${L('અપડેટ', 'updated')}${imPlanSummary(sum)} — ${L('હવે “સાચવો” દબાવો', 'now press Save')}`, () => {
    added.forEach(s => { const i = ED.priv.students.indexOf(s); if (i >= 0) ED.priv.students.splice(i, 1); });
    changed.forEach(([s, p]) => { s.name.gu = p.gu; s.name.en = p.en; s.enrol = p.enrol; s.sem = p.sem; s.methods = p.methods; });
    ED.ui.batch = oldF[0]; ED.ui.sem = oldF[1]; saveFilter(); edMark(); rerender();
  });
}
function imPlanSummary(pl) { const rs = pl || IM.plan || [], f = k => rs.filter(r => r.st === k).length, x = []; if (f('dupf')) x.push(f('dupf') + ' ' + L('ડુપ્લિકેટ', 'duplicate')); if (f('err')) x.push(f('err') + ' ' + L('ભૂલ', 'error')); if (f('skip')) x.push(f('skip') + ' ' + L('છોડ્યા', 'skipped')); return x.length ? ' · ' + x.join(' · ') : ''; }
function imApplyMk() {
  const p = IM.plan; if (!p) return; const created = [], log = []; let n = 0;
  for (const c of p.cols) {
    if (c.ex) continue; if (!p.rows.some(r => r.cells.some(x => x.c === c && (x.t === 'new' || x.t === 'over')))) continue;
    if (ED.priv.exams.length + created.length >= MAXEXAM) { toast(L('પરીક્ષાની મહત્તમ સંખ્યા પહોંચી ગઈ', 'Maximum number of exams reached'), 'bad'); break; }
    const nm = c.name, ex = { id: newId('x'), name: { gu: nm, en: nm }, subject: { gu: '', en: '' }, batch: IM.batch, sem: IM.sem, date: today(), max: c.max, marks: {} };
    created.push(ex); c.made = ex;
  }
  p.rows.forEach(r => r.cells.forEach(x => {
    if (!(x.t === 'new' || (x.t === 'over' && IM.over))) return; const ex = x.c.ex || x.c.made; if (!ex) return;
    log.push([ex, x.s.id, ex.marks[x.s.id], ex.id + ':' + x.s.id in ED.bad ? ED.bad[ex.id + ':' + x.s.id] : undefined]); ex.marks[x.s.id] = x.n; delete ED.bad[ex.id + ':' + x.s.id]; n++;
  }));
  if (!n) return;
  created.forEach(e => ED.priv.exams.push(e));
  const first = (p.cols.find(c => c.ex) || p.cols.find(c => c.made) || {}); const target = first.ex || first.made; const prevEx = ED.examId; if (target) ED.examId = target.id;
  closeDlg(); edMark(); rerender();
  undoToast(() => `${n} ${L('ગુણ લખાયા', 'marks written')}${created.length ? ` · ${created.length} ${L('નવી પરીક્ષા', 'new exam(s)')}` : ''} — ${L('હવે “સાચવો” દબાવો', 'now press Save')}`, () => {
    log.reverse().forEach(([ex, sid, old, bad]) => { if (typeof old === 'number') ex.marks[sid] = old; else delete ex.marks[sid]; if (bad !== undefined) ED.bad[ex.id + ':' + sid] = bad; });
    created.forEach(e => { const i = ED.priv.exams.indexOf(e); if (i >= 0) ED.priv.exams.splice(i, 1); }); ED.examId = prevEx; edMark(); rerender();
  });
}
ACT.imGo = () => { if (IM.step !== 3) return; if (IM.k === 'trainees') imApplyTr(); else { if (IM.plan && IM.plan.tot.over && !IM.over) return; imApplyMk(); } };

/* events inside the wizard (the dialog is rebuilt per step, so listen on the document) */
function imEv(e) {
  const el = e.target; if (!el || !el.closest || !el.closest('#imp')) return; const id = el.id || '', ty = e.type;
  if (id === 'im_txt') { IM.text = el.value; IM.info = ''; imErr(''); imNextState(); }
  else if (id === 'im_file' && ty === 'change') { imReadFile(el.files && el.files[0]); el.value = ''; }
  else if (id === 'im_sep' && ty === 'change') { IM.sep = el.value; imRead(); imGuess(); imRender(); }
  else if (id === 'im_head' && ty === 'change') { IM.head = el.checked; imRead(); imGuess(); imRender(); }
  else if (el.dataset.imcol !== undefined && ty === 'change') {
    const i = +el.dataset.imcol, was = IM.map[i], v = el.value; IM.map[i] = v;
    if (IM.k === 'trainees' && v !== 'ignore') IM.map.forEach((m, j) => { if (j !== i && m === v) { IM.map[j] = 'ignore'; const s = $('#im_c' + j); if (s) s.value = 'ignore'; } });
    if (IM.k === 'marks') { if (/^x:/.test(v)) IM.map.forEach((m, j) => { if (j !== i && m === v) { IM.map[j] = 'ignore'; } }); if (['roll', 'name'].includes(v)) IM.map.forEach((m, j) => { if (j !== i && m === v) IM.map[j] = 'ignore'; }); if (was === 'new' || v === 'new' || /^x:/.test(v)) { const y = $('#dlg').scrollTop; IM.nw = Object.fromEntries(Object.entries(IM.nw).filter(([k]) => IM.map[k] === 'new')); $('#imp').innerHTML = imStepHdr() + imStep2(); $('#dlg').scrollTop = y; } }
  }
  else if (el.dataset.imnm !== undefined) imNewInfo(+el.dataset.imnm).name = el.value;
  else if (el.dataset.immx !== undefined) { const n = imNewInfo(+el.dataset.immx); n.max = el.value; }
  else if (id === 'im_batch') IM.batch = el.value.trim().slice(0, 20);
  else if (id === 'im_sem' && ty === 'change') IM.sem = el.value;
  else if (el.name === 'im_mode' && ty === 'change') { IM.mode = el.value === 'skip' ? 'skip' : 'update'; const y = $('#dlg').scrollTop; $('#imp').innerHTML = imStepHdr() + imStep3(); $('#dlg').scrollTop = y; imGoState(); }
  else if (id === 'im_over' && ty === 'change') { IM.over = el.checked; imGoState(); }
  else if (id === 'im_mm' && ty === 'change') { IM.incMm = el.checked; IM.over = false; const y = $('#dlg').scrollTop; $('#imp').innerHTML = imStepHdr() + imStep3(); $('#dlg').scrollTop = y; imGoState(); }
}
const imStep3 = () => `<div id="imprev">${imPreview()}</div>`;
document.addEventListener('input', imEv); document.addEventListener('change', imEv);

/* ---- templates and exports (UTF-8 BOM through csvDl, so Excel shows Gujarati) ---- */
const TR_HEAD = () => csvHead().concat([L('પદ્ધતિ વિષયો', 'Methods')]);
ACT.trTpl = () => csvDl('trainees-template.csv', [TR_HEAD(), ['1', 'આરતી પટેલ', 'Aarti Patel', 'EN001', '2025-27', '1', 'Gujarati, Social Science'], ['2', 'કેતન ઠક્કર', 'Ketan Thakkar', 'EN002', '2025-27', '1', 'Maths, Science']]);
ACT.trCsv = () => {
  const rows = [TR_HEAD().concat([L('સક્રિય', 'Active')])]; stSort(ED.priv.students.filter(s => stMatch(s))).forEach(s => rows.push([s.roll, s.name.gu, s.name.en, s.enrol, s.batch, s.sem, s.methods, s.active ? L('હા', 'Yes') : L('ના', 'No')]));
  csvDl('trainees' + (ED.ui.batch ? '-' + ED.ui.batch : '') + '.csv', rows);
};
const examsFor = (batch, sem) => ED.priv.exams.filter(e => (!batch || !e.batch || e.batch === batch) && (!sem || !e.sem || e.sem === sem));
function mkGrid(batch, sem, exams, fill) {
  const studs = stSort(ED.priv.students.filter(s => s.active && (!batch || s.batch === batch) && (!sem || s.sem === sem)));
  return [csvHead().slice(0, 3).concat(exams.map(e => (e.name.gu || e.name.en) + ' (' + e.max + ')'))].concat(studs.map(s => [s.roll, s.name.gu, s.name.en].concat(exams.map(e => fill && typeof e.marks[s.id] === 'number' ? e.marks[s.id] : ''))));
}
ACT.mkAllCsv = () => {
  const ex = curExam(), b = (ex && ex.batch) || ED.ui.batch, sm = (ex && ex.sem) || ED.ui.sem; csvDl('marks-' + (b || 'all') + (sm ? '-sem' + sm : '') + '.csv', mkGrid(b, sm, examsFor(b, sm), true));
};
/* marks sheet: pick the batch / sem and the exams; downloads Roll + names and an empty marks column per exam */
const msState = { b: '', s: '', ids: new Set() };
function msBody() {
  const st = ED.priv.students, bs = uniq(st.map(s => s.batch)), ss = uniq(['1', '2', '3', '4'].concat(st.map(s => s.sem))), ex = examsFor(msState.b, msState.s);
  return `<p class="small muted">${L('Excel કે Sheets માં ભરો, પછી “ગુણ આયાત” થી પાછી લાવો.', 'Fill it in Excel / Sheets, then bring it back with “Import marks”.')}</p>
  <div class="bi"><div class="f"><label for="ms_b">${L('બેચ', 'Batch')}</label><select id="ms_b">${[['', L('બધા', 'All')]].concat(bs.map(b => [b, esc(b)])).map(([v, t]) => `<option value="${esc(v)}"${v === msState.b ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
  <div class="f"><label for="ms_s">${L('સેમેસ્ટર', 'Semester')}</label><select id="ms_s">${[['', L('બધા', 'All')]].concat(ss.map(b => [b, esc(b)])).map(([v, t]) => `<option value="${esc(v)}"${v === msState.s ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div>
  <p class="small"><b>${L('પરીક્ષાઓ', 'Exams')}</b></p>${ex.length ? ex.map(e => `<label class="check"><input type="checkbox" data-msx="${esc(e.id)}"${msState.ids.has(e.id) ? ' checked' : ''}> ${esc(exPrev(e) + ' (' + e.max + ')')}</label>`).join('') : `<p class="muted">${L('આ બેચ માટે કોઈ પરીક્ષા નથી — ફક્ત રોલ અને નામ ડાઉનલોડ થશે.', 'No exams for this batch — only roll and names are downloaded.')}</p>`}`;
}
ACT.mkSheet = () => {
  const ex = curExam(); msState.b = (ex && ex.batch) || ED.ui.batch || ''; msState.s = (ex && ex.sem) || ED.ui.sem || ''; msState.ids = new Set(ex && examsFor(msState.b, msState.s).includes(ex) ? [ex.id] : []);
  dlgRe(() => openDlg(L('ગુણ શીટ ડાઉનલોડ', 'Download marks sheet'), `<div id="ms">${msBody()}</div>`, `<button type="button" class="btn ghost" data-act="closeDlg">${L('રદ કરો', 'Cancel')}</button><button type="button" class="btn pri" data-act="msGo">${icon('file')} ${L('ડાઉનલોડ', 'Download')}</button>`));
};
ACT.msGo = () => { const ex = examsFor(msState.b, msState.s).filter(e => msState.ids.has(e.id)); csvDl('marks-sheet' + (msState.b ? '-' + msState.b : '') + '.csv', mkGrid(msState.b, msState.s, ex, false)); closeDlg(); };
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.closest || !el.closest('#ms')) return;
  if (el.id === 'ms_b') { msState.b = el.value; msState.ids = new Set([...msState.ids].filter(id => examsFor(msState.b, msState.s).some(x => x.id === id))); $('#ms').innerHTML = msBody(); }
  else if (el.id === 'ms_s') { msState.s = el.value; msState.ids = new Set([...msState.ids].filter(id => examsFor(msState.b, msState.s).some(x => x.id === id))); $('#ms').innerHTML = msBody(); }
  else if (el.dataset.msx) { if (el.checked) msState.ids.add(el.dataset.msx); else msState.ids.delete(el.dataset.msx); }
});

/* ---- Create a set of exams: one per line, "name, max" ---- */
const ES_EXAMPLE = () => L('એકમ કસોટી 1, 25\nએકમ કસોટી 2, 25\nસત્ર પરીક્ષા, 50', 'Unit test 1, 25\nUnit test 2, 25\nTerm exam, 50');
function esParse(text) {
  return String(text).split(/\r?\n/).map((raw, i) => ({ raw: raw.trim(), n: i + 1 })).filter(x => x.raw).map(x => {
    const m = x.raw.match(/^(.*?)\s*[,;\t|]\s*([0-9૦-૯]+(?:[.,][0-9૦-૯]+)?)\s*$/), o = { n: x.n, raw: x.raw };
    if (!m || !imClean(m[1])) { o.err = L('“નામ, કુલ ગુણ” લખો', 'write “name, max”'); return o; }
    const nm = imClean(m[1]), mx = parseNum(m[2]); if (!(mx > 0 && mx <= 1000)) { o.err = L('કુલ ગુણ 1 થી 1000', 'max must be 1 to 1000'); return o; }
    const parts = nm.split(/\s+\/\s+/); o.max = mx; o.name = parts.length === 2 ? { gu: parts[0], en: parts[1] } : GUJ.test(nm) ? { gu: nm, en: '' } : { gu: '', en: nm }; return o;
  });
}
function esPrev() {
  const t = $('#es_lines'), pv = $('#es_prev'), go = $('#es_go'); if (!t || !pv) return; const r = esParse(t.value), ok = r.filter(x => !x.err), bad = r.filter(x => x.err), room = MAXEXAM - ED.priv.exams.length;
  pv.innerHTML = r.length ? `<div class="chips">${chip(`${ok.length} ${L('પરીક્ષા બનશે', 'exams will be created')}`, 'ok')}${bad.length ? chip(`${bad.length} ${L('ભૂલ', 'error')}`, 'bad') : ''}</div>` + bad.map(x => `<p class="small bad">${L('લીટી', 'Line')} ${x.n}: ${esc(x.err)} — ${esc(x.raw)}</p>`).join('') + (ok.length > room ? `<div class="alert">${L('પરીક્ષાની મહત્તમ સંખ્યા પહોંચી જશે', 'This would pass the maximum number of exams')}</div>` : '') : '';
  if (go) { go.disabled = !ok.length || bad.length > 0 || ok.length > room; go.querySelector('span').textContent = `${L('બનાવો', 'Create')} (${ok.length})`; }
}
ACT.exSetOpen = () => {
  const ex = curExam(), b = (ex && ex.batch) || ED.ui.batch || '', sm = (ex && ex.sem) || ED.ui.sem || '', ss = uniq(['1', '2', '3', '4'].concat(sm));
  dlgRe(() => openDlg(L('પરીક્ષાઓનો સેટ બનાવો', 'Create a set of exams'), `<div class="bk" id="es"><p class="small">${L('એક બેચ/સેમેસ્ટર માટે એકસાથે ઘણી પરીક્ષા: દરેક લીટીમાં “નામ, કુલ ગુણ”.', 'Several exams at once for one batch / semester: one per line as “name, max”.')}</p>
  <div class="bi"><div class="f"><label for="es_batch">${L('બેચ', 'Batch')}</label><input id="es_batch" maxlength="20" value="${esc(b)}" placeholder="2025-27" autocomplete="off"></div><div class="f"><label for="es_sem">${L('સેમેસ્ટર', 'Semester')}</label><select id="es_sem">${[''].concat(ss).map(x => `<option value="${esc(x)}"${x === sm ? ' selected' : ''}>${x ? esc(x) : '—'}</option>`).join('')}</select></div></div>
  <div class="bi"><div class="f"><label for="es_sub_gu">${L('વિષય (ગુજરાતી)', 'Subject (Gujarati)')}</label><input id="es_sub_gu" lang="gu" maxlength="200" autocomplete="off"></div><div class="f"><label for="es_sub_en">${L('વિષય (અંગ્રેજી)', 'Subject (English)')}</label><input id="es_sub_en" lang="en" maxlength="200" autocomplete="off"></div></div>
  <div class="f"><label for="es_date">${L('તારીખ', 'Date')}</label><input id="es_date" type="date" value="${esc(today())}"></div>
  <div class="f"><label for="es_lines">${L('પરીક્ષાઓ (દરેક લીટીમાં એક)', 'Exams (one per line)')}</label><textarea id="es_lines" rows="5" autocomplete="off" spellcheck="false">${esc(ES_EXAMPLE())}</textarea></div>
  <p class="small muted esex">⚠ ${L('આ ફક્ત ઉદાહરણો છે, સત્તાવાર નિયમ નથી — તમારી જરૂર મુજબ બદલો કે કાઢી નાખો.', 'These lines are examples only, not official rules — edit or delete them to suit you.')}</p>
  <div id="es_prev" role="status"></div></div>`, `<button type="button" class="btn ghost" data-act="closeDlg">${L('રદ કરો', 'Cancel')}</button><button type="button" class="btn pri" id="es_go" data-act="exSetGo">${icon('check')} <span></span></button>`, { wide: true }));
  esPrev();
};
document.addEventListener('input', e => { if (e.target && e.target.id === 'es_lines') esPrev(); });
ACT.exSetGo = () => {
  const r = esParse($('#es_lines').value); if (!r.length || r.some(x => x.err) || ED.priv.exams.length + r.length > MAXEXAM) return;
  const g = id => ($('#' + id) || {}).value || '', batch = g('es_batch').trim().slice(0, 20), sem = /^\d{1,2}$/.test(g('es_sem')) ? g('es_sem') : '', date = /^\d{4}-\d{2}-\d{2}$/.test(g('es_date')) ? g('es_date') : today();
  const made = r.map(x => ({ id: newId('x'), name: x.name, subject: { gu: g('es_sub_gu').trim(), en: g('es_sub_en').trim() }, batch, sem, date, max: x.max, marks: {} }));
  made.forEach(e => ED.priv.exams.push(e)); ED.examId = made[0].id; closeDlg(); edMark(); rerender();
  undoToast(() => `${made.length} ${L('પરીક્ષા બની', 'exams created')} — ${L('હવે “સાચવો” દબાવો', 'now press Save')}`, () => { made.forEach(e => { const i = ED.priv.exams.indexOf(e); if (i >= 0) ED.priv.exams.splice(i, 1); }); ED.examId = ''; edMark(); rerender(); });
};
