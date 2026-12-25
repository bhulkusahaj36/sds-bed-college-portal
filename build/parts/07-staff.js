/* ===== STAFF AREA (#/editor, after login): my profile, trainees, attendance, marks.
   Trainees/attendance/marks are ONE private document (/api/private) that is never part of the public site.
   Minimal personal data on purpose: no phone, address, caste or ID numbers. Every value goes through esc(). ===== */
const MAXSTUD = 300, MAXEXAM = 300;
const newId = k => k + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const S0 = v => typeof v === 'string' ? v : '';
const LSn = v => ({ gu: S0(v && v.gu), en: S0(v && v.en) });
function normPriv(c) {
  c = c && typeof c === 'object' ? c : {};
  const students = (Array.isArray(c.students) ? c.students : []).map(s => s && typeof s === 'object' ? ({ id: S0(s.id), roll: S0(s.roll), enrol: S0(s.enrol), name: LSn(s.name), batch: S0(s.batch), sem: S0(s.sem), methods: S0(s.methods), active: s.active !== false }) : null).filter(s => s && s.id);
  const attendance = {};
  if (c.attendance && typeof c.attendance === 'object') for (const d of Object.keys(c.attendance)) { const day = {}; for (const [k, m] of Object.entries(c.attendance[d] || {})) if (/^[PAL]$/.test(m)) day[k] = m; attendance[d] = day; }
  const exams = (Array.isArray(c.exams) ? c.exams : []).map(e => { if (!e || typeof e !== 'object' || !e.id) return null; const marks = {}; for (const [k, m] of Object.entries(e.marks || {})) { const n = Number(m); if (Number.isFinite(n)) marks[k] = n; } return { id: S0(e.id), name: LSn(e.name), subject: LSn(e.subject), batch: S0(e.batch), sem: S0(e.sem), date: S0(e.date), max: Number(e.max) || 0, marks }; }).filter(Boolean);
  return { students, attendance, exams };
}
const lockNote = () => `<div class="lock" role="note">${icon('lock')}<span>${L('ફક્ત સ્ટાફ માટે — જાહેર વેબસાઇટ પર દેખાતું નથી', 'Staff only — not shown on the public website')}</span></div>`;
/* one language of names per list: the UI language only if EVERY listed trainee has a name in it, otherwise the other language for all */
const nmMode = list => { const w = SES.lang === 'en' ? 'en' : 'gu'; return list.every(s => (s.name[w] || '').trim()) ? w : w === 'en' ? 'gu' : 'en'; };
const nmIn = (s, m) => (m && (s.name[m] || '').trim()) || T(s.name);
const stName = (s, m) => nmIn(s, m) || s.roll || L('નામ વગર', 'Untitled');
const stPrev = i => { const s = ED.priv.students[i]; return ((s.roll ? s.roll + '. ' : '') + nmIn(s, nmMode(ED.priv.students.filter(x => stMatch(x, { q: 1 }))))).trim().slice(0, 60) || L('નામ વગર', 'Untitled'); };
const exPrev = e => (T(e.name) || L('નામ વગર', 'Untitled')).slice(0, 60);
const stSort = a => a.slice().sort((x, y) => x.roll.localeCompare(y.roll, undefined, { numeric: true }) || stName(x).localeCompare(stName(y)));
const uniq = a => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
function stMatch(s, o = {}) {
  const U = ED.ui;
  if (U.batch && s.batch !== U.batch) return false; if (U.sem && s.sem !== U.sem) return false; if (o.active && !s.active) return false;
  const q = o.q ? toAscii(U.q).trim().toLowerCase() : ''; if (q && !`${s.roll} ${s.enrol} ${s.name.gu} ${s.name.en}`.toLowerCase().includes(q)) return false;
  return true;
}
const visRows = () => stSort(ED.priv.students.filter(s => stMatch(s, { active: 1 })));
const parseNum = raw => { const t = toAscii(String(raw)).trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? Math.round(parseFloat(t) * 100) / 100 : NaN; };
const pctTxt = n => String(Math.round(n * 10) / 10);
function filterBar(search, extra, note) {
  const st = ED.priv.students, U = ED.ui, bs = uniq(st.map(s => s.batch)), ss = uniq(['1', '2', '3', '4'].concat(st.map(s => s.sem)));
  return `<div class="fbar${extra ? (note ? ' x1' : ' x3') : ''}">${search ? `<div class="fq"><input id="fq" type="search" value="${esc(U.q)}" placeholder="${esc(L('શોધો', 'Search') + ': ' + L('નામ, રોલ', 'name, roll'))}" aria-label="${esc(L('શોધો', 'Search'))}" autocomplete="off" enterkeyhint="search"></div>` : ''}
  ${note ? `<p class="small muted fnote" id="fnote" style="grid-column:1/-1;margin:0">${note}</p>` : `<div><label for="fbatch">${L('બેચ', 'Batch')}</label><select id="fbatch">${[['', L('બધા', 'All')]].concat(bs.map(b => [b, esc(b)])).map(([v, t]) => `<option value="${esc(v)}"${v === U.batch ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
  <div><label for="fsem">${L('સેમેસ્ટર', 'Semester')}</label><select id="fsem">${[['', L('બધા', 'All')]].concat(ss.map(b => [b, esc(b)])).map(([v, t]) => `<option value="${esc(v)}"${v === U.sem ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`}${extra || ''}</div>`;
}
const LIST = { trainees: () => trList(), attendance: () => attList(), marks: () => mkList() };
function refreshList() { const t = $('#tlist'); if (t && LIST[ED.tab]) t.innerHTML = LIST[ED.tab](); }

/* ---- My profile (own faculty entry, saved with PUT /api/profile) ---- */
SEC.me = () => `<p class="help">${icon('info')} ${L('આ માહિતી વેબસાઇટના અધ્યાપકો પાના પર દેખાશે', 'This appears on the public Faculty page')}</p>` +
  bi('profile.name', L('નામ', 'Name'), { max: 120 }) + bi('profile.role', L('હોદ્દો', 'Role'), { max: 120 }) + bi('profile.qual', L('લાયકાત', 'Qualification'), { max: 300 }) + bi('profile.subjects', L('વિષયો', 'Subjects'), { max: 300 }) + bi('profile.exp', L('અનુભવ', 'Experience'), { max: 120 }) + bi('profile.bio', L('ટૂંકો પરિચય', 'Short bio'), { area: 1, rows: 4, max: 1500 }).replace(/(data-p="profile\.bio\.(gu|en)"[^]*?<\/textarea>)/g, (m, a, k) => `${a}<small class="muted" data-count="${k}">${ED.profile.bio[k].length} / 1500</small>`);
document.addEventListener('input', e => { const m = /^profile\.bio\.(gu|en)$/.exec((e.target && e.target.dataset || {}).p || ''), c = m && $('[data-count="' + m[1] + '"]'); if (c) c.textContent = e.target.value.length + ' / 1500'; });

/* ---- Trainees ---- */
/* same roll in the same batch: a warning only (the server allows it) */
const sameRoll = (s, o) => o !== s && o.batch === s.batch && rollKey(o.roll) === rollKey(s.roll);
function dupMsg(i) { const s = ED.priv.students[i]; if (!s || !s.roll.trim()) return ''; const o = ED.priv.students.find(x => sameRoll(s, x)); return o ? '⚠ ' + L(`આ બેચમાં રોલ ${s.roll} પહેલેથી છે (${stName(o)})`, `Roll ${s.roll} already exists in this batch (${stName(o)})`) : ''; }
function dupRefresh(i) { const e = $(`[data-err-for="priv.students.${i}.roll"]`); if (e) e.textContent = dupMsg(i); }
/* next roll: the trailing number + 1, keeping zero padding (A-07 -> A-08); free in this batch */
function nextRoll(s) {
  const m = String(s.roll || '').trim().match(/^(.*?)(\d+)$/); if (!m) return '';
  const used = new Set(ED.priv.students.filter(x => x.batch === s.batch).map(x => rollKey(x.roll))); let n = +m[2];
  for (let k = 0; k < 400; k++) { n++; const r = m[1] + String(n).padStart(m[2].length, '0'); if (!used.has(rollKey(r))) return r; }
  return '';
}
function stCard(i) {
  const arr = ED.priv.students, s = arr[i], op = isOpen(s, arr), P = `priv.students.${i}`;
  const sems = uniq(['1', '2', '3', '4'].concat(s.sem));
  const sub = [s.batch, s.sem ? L('સેમ', 'Sem') + ' ' + s.sem : '', s.active ? '' : L('નિષ્ક્રિય', 'Inactive')].filter(Boolean).join(' · ') || `${L('તાલીમાર્થી', 'Trainee')} ${i + 1}`;
  return `<div class="item" data-item="students.${i}" data-open="${op}"><button type="button" class="ih" data-act="edToggle" aria-expanded="${op}" aria-controls="ib-students-${i}"><span class="tt"><b>${esc(stPrev(i))}</b><small>${esc(sub)}</small></span>${icon('down')}</button>
  <div class="ib" id="ib-students-${i}"><div class="ibt"><button type="button" class="btn sm" data-act="stOpen" data-s="${esc(s.id)}">${icon('user')} ${L('વિગત', 'Details')}</button><button type="button" class="btn sm danger" data-act="stDel" data-i="${i}">${icon('trash')} ${L('કાઢી નાખો', 'Delete')}</button></div>
  ${one(P + '.roll', L('રોલ નંબર', 'Roll no.'), { max: 20 }).replace('role="alert"></div>', `role="alert">${esc(dupMsg(i))}</div>`)}${bi(P + '.name', L('નામ', 'Name'), { max: 120 })}${one(P + '.enrol', L('એનરોલમેન્ટ નંબર', 'Enrolment no.'), { max: 40 })}${one(P + '.batch', L('બેચ (દા.ત. 2025-27)', 'Batch (e.g. 2025-27)'), { max: 20, ph: '2025-27' })}
  <div class="f"><label for="sem-${i}">${L('સેમેસ્ટર', 'Semester')}</label><select id="sem-${i}" data-p="${P}.sem"><option value="">—</option>${sems.map(x => `<option value="${esc(x)}"${x === s.sem ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
  ${one(P + '.methods', L('પદ્ધતિ વિષયો', 'Method subjects'), { max: 200, ph: L('દા.ત. ગુજરાતી, સામાજિક વિજ્ઞાન', 'e.g. Gujarati, Social Science') }).replace('enterkeyhint="next"', 'enterkeyhint="done"')}
  <div class="f"><label class="check"><input type="checkbox" data-p="${P}.active" ${s.active ? 'checked' : ''}> ${L('સક્રિય (હાજરી અને ગુણમાં દેખાશે)', 'Active (shown in attendance and marks)')}</label></div>
  ${ED.priv.students.length < MAXSTUD ? `<button type="button" class="btn pri block" data-act="stNext" data-i="${i}">${icon('plus')} ${L('સાચવો અને બીજો ઉમેરો', 'Add & next')}</button><div class="ferr" data-err-for="next-${i}" role="alert"></div>` : ''}</div></div>`;
}
function trList() {
  const all = ED.priv.students, idx = all.map((s, i) => i).filter(i => stMatch(all[i], { q: 1 }) && (!ED.ui.trLow || (all[i].active && (x => x.pc !== null && x.pc < 80)(attStats(all[i])))));
  if (!all.length) return `<p class="muted mt">${L('હજી કોઈ તાલીમાર્થી ઉમેર્યા નથી', 'No trainees added yet')}</p>`;
  return `<div class="qrow"><button type="button" class="btn sm" data-act="trLowT" aria-pressed="${!!ED.ui.trLow}">${ED.ui.trLow ? L('બધા બતાવો', 'Show all') : L('80% થી ઓછી હાજરી', 'Below 80% only')}</button></div><p class="cnt" id="tcnt">${L('કુલ', 'Total')}: ${all.length} · ${L('બતાવ્યા', 'Shown')}: ${idx.length}</p>` + (idx.length ? idx.map(stCard).join('') : ED.ui.trLow && !ED.ui.q ? `<div class="empty" id="trnone">✓ ${L('કોઈની હાજરી 80% થી ઓછી નથી', 'Nobody is below 80%')}</div>` : `<div class="empty">${L('કોઈ મળ્યું નહીં', 'No match')}</div>`);
}
SEC.trainees = () => lockNote() + help('દરેક તાલીમાર્થી માટે “ઉમેરો” દબાવો. રોલ નંબર, નામ (ગુજરાતી અને અંગ્રેજી), બેચ અને સેમેસ્ટર ભરો. ફોન, સરનામું કે આધાર જેવી અંગત વિગતો અહીં ન લખો. છેલ્લે “સાચવો” દબાવો.', 'Press “Add” for each trainee. Fill roll no., name (Gujarati and English), batch and semester. Do not enter phone, address or ID numbers here. Press Save at the end.') +
  (ED.priv.students.length >= MAXSTUD ? `<p class="muted">${L('મહત્તમ સંખ્યા પહોંચી ગઈ', 'Maximum number reached')} (${MAXSTUD})</p>` : `<button type="button" class="btn pri block" data-act="stAdd">${icon('plus')} ${L('ઉમેરો', 'Add')}: ${L('તાલીમાર્થી', 'Trainee')}</button><button type="button" class="btn block mt" data-act="imOpen" data-k="trainees">${icon('file')} ${L('Excel, Sheets, ફાઇલ કે WhatsApp થી આયાત', 'Import from Excel, Sheets, a file or WhatsApp')}</button>`) +
  `<div class="toolrow mt"><button type="button" class="btn" data-act="trTpl">${icon('file')} ${L('નમૂનો ડાઉનલોડ', 'Download template')}</button><button type="button" class="btn" data-act="trCsv">${icon('file')} ${L('તાલીમાર્થી CSV', 'Trainees CSV')}</button></div>` +
  `<div class="mt"></div>` + filterBar(true) + `<div id="tlist">${trList()}</div>`;
ACT.trLowT = () => { ED.ui.trLow = !ED.ui.trLow; refreshList(); };
ACT.stAdd = () => {
  const a = ED.priv.students; if (a.length >= MAXSTUD) return;
  a.forEach(x => ED.cs.set(x, false)); const last = a[a.length - 1];
  const s = { id: newId('s'), roll: '', enrol: '', name: { gu: '', en: '' }, batch: ED.ui.batch || (last ? last.batch : ''), sem: ED.ui.sem || (last ? last.sem : ''), methods: '', active: true };
  ED.cs.set(s, true); a.push(s); ED.ui.q = ''; ED.focus = `priv.students.${a.length - 1}.roll`; edMark(); rerender();
};
/* Add & next: this trainee stays as typed; a new one starts with the same batch, sem and methods and the next roll; the cursor lands in the name box */
ACT.stNext = el => {
  const a = ED.priv.students, i = +el.dataset.i, s = a[i]; if (!s || a.length >= MAXSTUD) return;
  const e = $('[data-err-for="next-' + i + '"]');
  if (!s.name.gu.trim() && !s.name.en.trim()) { if (e) e.textContent = L('પહેલાં નામ લખો', 'Enter a name first'); const n = $(`[data-p="priv.students.${i}.name.gu"]`); if (n) n.focus(); return; }
  a.forEach(x => ED.cs.set(x, false));
  const n = { id: newId('s'), roll: nextRoll(s), enrol: '', name: { gu: '', en: '' }, batch: s.batch, sem: s.sem, methods: s.methods, active: true };
  ED.cs.set(n, true); a.push(n); ED.ui.q = ''; ED.focus = `priv.students.${a.length - 1}.name.gu`; edMark(); rerender();
};
/* delete: no confirm, an 8-second Undo toast instead (the trainee, their attendance and their marks all come back) */
function delTrainee(id) {
  const a = ED.priv.students, i = a.findIndex(x => x.id === id); if (i < 0) return;
  const s = a[i], att = [], mk = [], bad = {};
  for (const d of Object.keys(ED.priv.attendance)) if (ED.priv.attendance[d][id]) att.push([d, ED.priv.attendance[d][id]]);
  ED.priv.exams.forEach(e => { if (id in e.marks) mk.push([e.id, e.marks[id]]); if ((e.id + ':' + id) in ED.bad) bad[e.id + ':' + id] = ED.bad[e.id + ':' + id]; });
  const nm = stPrev(i);
  a.splice(i, 1);
  for (const d of Object.keys(ED.priv.attendance)) { delete ED.priv.attendance[d][id]; if (!Object.keys(ED.priv.attendance[d]).length) delete ED.priv.attendance[d]; }
  ED.priv.exams.forEach(e => { delete e.marks[id]; delete ED.bad[e.id + ':' + id]; });
  edMark();
  undoToast(`${nm} — ${L('કાઢી નાખ્યો', 'deleted')}`, () => {
    ED.priv.students.splice(Math.min(i, ED.priv.students.length), 0, s);
    att.forEach(([d, m]) => { (ED.priv.attendance[d] || (ED.priv.attendance[d] = {}))[id] = m; });
    mk.forEach(([x, v]) => { const e = ED.priv.exams.find(q => q.id === x); if (e) e.marks[id] = v; });
    Object.assign(ED.bad, bad); edMark(); rerender();
  });
}
ACT.stDel = el => { const s = ED.priv.students[+el.dataset.i]; if (s) { delTrainee(s.id); rerender(); } };

/* ---- Attendance ---- */
const dayOf = () => ED.priv.attendance[ED.attDate] || {};
const MK = { P: ['હાજર', 'Present'], A: ['ગેરહાજર', 'Absent'], L: ['રજા', 'Leave'] };
const NEXTMK = { '': 'P', P: 'A', A: 'L', L: 'P' };
function attRow(s, m0) {
  const m = dayOf()[s.id], nm = stName(s, m0), sub = [s.roll, s.batch, s.sem ? L('સેમ', 'Sem') + ' ' + s.sem : ''].filter(Boolean).join(' · ');
  return `<div class="arow" data-sid="${esc(s.id)}"><button type="button" class="an" data-act="attCycle" data-s="${esc(s.id)}" aria-label="${esc(nm + ' — ' + L('દબાવો: P → A → L', 'tap: P → A → L'))}">${esc(nm)}${sub ? `<small>${esc(sub)}</small>` : ''}</button><div class="ap" role="group" aria-label="${esc(nm)}">${['P', 'A', 'L'].map(v => `<button type="button" class="pa ${v.toLowerCase()}" data-act="att" data-s="${esc(s.id)}" data-v="${v}" aria-pressed="${m === v}" aria-label="${esc(L(MK[v][0], MK[v][1]) + ' — ' + nm)}">${v}</button>`).join('')}</div></div>`;
}
/* live counts: Present / Absent / Leave / Not marked */
function attCounts(rows) {
  const d = dayOf(), c = { P: 0, A: 0, L: 0 }; rows.forEach(s => { if (d[s.id]) c[d[s.id]]++; });
  const cell = (k, n, g, e) => k === 'n' && n > 0 && rows.length ? `<button type="button" class="ac n" data-c="n" data-act="attNext" aria-label="${esc(L('પછીનું બાકી નામ બતાવો', 'Jump to the next unmarked name') + ' — ' + n)}"><b>${n}</b><span>${L(g, e)} ↓</span></button>` : `<div class="ac ${k}" data-c="${k}"><b>${n}</b><span>${L(g, e)}</span></div>`;
  return `<div class="acounts" id="attc">${cell('p', c.P, 'હાજર', 'Present')}${cell('a', c.A, 'ગેરહાજર', 'Absent')}${cell('l', c.L, 'રજા', 'Leave')}${rows.length && rows.length === c.P + c.A + c.L ? `<div class="ac n done" data-c="n"><b>0</b><span>✓ ${L('બધા નિશાન', 'All marked')}</span></div>` : cell('n', rows.length - c.P - c.A - c.L, 'બાકી', 'Not marked')}</div>`;
}
function attStats(s) {
  let p = 0, a = 0, l = 0; for (const d in ED.priv.attendance) { const m = ED.priv.attendance[d][s.id]; if (m === 'P') p++; else if (m === 'A') a++; else if (m === 'L') l++; }
  const t = p + a + l; return { p, a, l, t, pc: t ? Math.round(p / t * 1000) / 10 : null };
}
const daysRecorded = () => Object.keys(ED.priv.attendance).filter(d => Object.keys(ED.priv.attendance[d]).length).length;
function attList() {
  const rows = visRows(), AM = nmMode(rows);
  if (ED.ui.attSum) {
    const n = daysRecorded(), sm = ED.ui.sm || ED.attDate.slice(0, 7);
    return `<div class="toolrow"><button type="button" class="btn" data-act="attSumT">${L('← હાજરી લો', '← Take attendance')}</button><button type="button" class="btn pri" data-act="attCsv">${icon('file')} ${L('CSV ડાઉનલોડ', 'Download CSV')}</button></div>
    <div class="card"><div class="f mb0"><label for="sumMonth">${L('માસિક રિપોર્ટ — મહિનો', 'Monthly report — month')}</label><input id="sumMonth" type="month" value="${esc(sm)}"></div><button type="button" class="btn block mt" data-act="attPrint">${icon('file')} ${L('માસિક હાજરી છાપો કે PDF', 'Print monthly attendance or PDF')}</button></div>
    <div class="card warn" role="note"><p class="mb0 small">${L('B.Ed માં ઓછામાં ઓછી 80% હાજરી જરૂરી છે (શાળા ઇન્ટર્નશિપમાં 90%) — ચકાસો', 'B.Ed requires at least 80% attendance (90% for school internship) — verify')}.<br><span class="muted">${L('ટકા = હાજર (P) ÷ નોંધાયેલા દિવસો (P+A+L). રજા (L) હાજરી ગણાતી નથી.', 'Percent = present (P) ÷ recorded days (P+A+L). Leave (L) is not counted as present.')}</span></p></div>
    <p class="cnt">${L('નોંધાયેલા દિવસો', 'Days recorded')}: <b>${n}</b></p>` +
      (rows.length ? rows.map(s => { const x = attStats(s), low = x.pc !== null && x.pc < 80; return `<button type="button" class="srow btnlike${low ? ' low' : ''}" data-srow="${esc(s.id)}" data-act="stOpen" data-s="${esc(s.id)}"><span class="top"><b>${esc(stName(s, AM))}</b><span class="pc">${x.pc === null ? '—' : pctTxt(x.pc) + '%'}</span></span><span class="bar${low ? ' bad' : ''}" aria-hidden="true"><i style="width:${x.pc || 0}%"></i></span><span class="sub">${x.t ? `P ${x.p} · A ${x.a} · L ${x.l} · ${L('કુલ', 'Total')} ${x.t}` : L('હજી હાજરી નોંધાઈ નથી', 'No attendance recorded yet')}${low ? ` <span class="chip bad">${L('80% થી ઓછી', 'Below 80%')}</span>` : ''}</span></button>`; }).join('') : `<div class="empty">${L('કોઈ તાલીમાર્થી નથી', 'No trainees')}</div>`);
  }
  const tools = `<div class="toolrow mt"><button type="button" class="btn" data-act="attShare">${icon('ext')} ${L('WhatsApp પર મોકલો', 'Share')}</button><button type="button" class="btn" data-act="attSumT">${icon('book')} ${L('સારાંશ (%)', 'Summary (%)')}</button><button type="button" class="btn ghost" data-act="attClear">${icon('x')} ${L('ભૂંસો', 'Clear')}</button></div>`;
  return attCounts(rows) + `<div class="qrow"><button type="button" class="btn pri" data-act="attAll">${icon('check')} ${L('બધા હાજર', 'All present')}</button><button type="button" class="btn" data-act="attRollT" aria-expanded="${!!ED.ui.rollOpen}" aria-controls="rollbox"># ${L('રોલ નં.', 'Roll no.')}</button>${rows.length ? `<button type="button" class="btn" data-act="attCopy">${L('ગઈ વખત જેવી', 'Same as last')}</button>` : ''}${ED.attDate !== today() ? `<button type="button" class="btn" data-act="attToday">${L('આજે', 'Today')}</button>` : ''}</div>${ED.ui.rollOpen ? rollBox() : ''}<p class="legend">${L('પછી ગેરહાજરના નામ દબાવો: P → A → L', 'Then tap absentees’ names: P → A → L')}</p>` +
    (rows.length ? '<div class="agrid">' + rows.map((s, _i, a) => attRow(s, AM)).join('') + '</div>' + tools : `<div class="empty">${ED.priv.students.length ? L('આ પસંદગીમાં કોઈ સક્રિય તાલીમાર્થી નથી', 'No active trainees for this selection') : L('પહેલાં “તાલીમાર્થીઓ” વિભાગમાં તાલીમાર્થી ઉમેરો', 'First add trainees in the “Trainees” tab')}</div>`);
}
/* absentees by roll number: type "7, 23 41" -> those become Absent (and, when nobody is marked yet, everyone else Present) */
const rollBox = () => `<div class="rollbox" id="rollbox"><label for="rollabs" class="sr">${L('ગેરહાજર રોલ નંબર', 'Absent roll numbers')}</label><div class="row"><input id="rollabs" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" placeholder="${esc(L('ગેરહાજર રોલ નં. દા.ત. 7, 23, 41', 'Absent roll nos. e.g. 7, 23, 41'))}"><button type="button" class="btn pri" data-act="attRollGo">${L('લાગુ કરો', 'Apply')}</button></div><p>${L('રોલ નંબર અલ્પવિરામ કે જગ્યાથી જુદા કરો. હજી કોઈ નિશાન ન હોય તો બાકીના બધા હાજર થશે.', 'Separate roll numbers with commas or spaces. If nothing is marked yet, everyone else becomes Present.')}</p><div id="rollmsg" class="ferr" role="status"></div></div>`;
const rollKey = r => { const t = toAscii(String(r)).trim().toLowerCase(); return /^\d+$/.test(t) ? String(+t) : t; };
ACT.attRollT = () => { ED.ui.rollOpen = !ED.ui.rollOpen; refreshList(); if (ED.ui.rollOpen) setTimeout(() => { const i = $('#rollabs'); if (i) i.focus(); }, 0); };
ACT.attRollGo = () => {
  const inp = $('#rollabs'), msg = $('#rollmsg'); if (!inp) return;
  const want = toAscii(inp.value).split(/[\s,;.\u0964]+/).filter(Boolean); if (!want.length) { if (msg) msg.textContent = L('રોલ નંબર લખો', 'Type at least one roll number'); inp.focus(); return; }
  const rows = visRows(), byRoll = new Map(); rows.forEach(s => { const k = rollKey(s.roll); if (k) byRoll.set(k, (byRoll.get(k) || []).concat(s)); });
  const hit = [], miss = [], twin = [], unsure = new Set(); want.forEach(w => { const a = byRoll.get(rollKey(w)) || []; if (a.length > 1) { if (!twin.includes(w)) twin.push(w); a.forEach(s => unsure.add(s)); } else if (a[0]) { if (!hit.includes(a[0])) hit.push(a[0]); } else miss.push(w); });
  const twinMsg = () => L(`રોલ ${twin.join(', ')} એકથી વધુ તાલીમાર્થીને છે — બેચ કે સેમેસ્ટર પસંદ કરો, અથવા નામ પર દબાવો`, `Roll ${twin.join(', ')}: more than one trainee has it — choose a batch or semester, or tap the name`);
  if (!hit.length) { if (msg) msg.textContent = [twin.length ? twinMsg() : '', miss.length ? L('આ રોલ નંબર મળ્યા નથી: ', 'No trainee has these roll numbers: ') + miss.join(', ') : ''].filter(Boolean).join(' · '); inp.focus(); return; }
  const day = ED.priv.attendance[ED.attDate], before = day ? Object.assign({}, day) : null, fresh = !rows.some(s => (dayOf()[s.id]));
  if (fresh) rows.forEach(s => { if (!unsure.has(s)) setMark(s.id, 'P'); });
  hit.forEach(s => { if (dayOf()[s.id] !== 'A') setMark(s.id, 'A'); });
  const left = twin.concat(miss); ED.ui.rollOpen = left.length > 0; edMark(); refreshList(); stripDot();
  const m2 = $('#rollmsg'); if (m2 && left.length) { m2.textContent = [twin.length ? twinMsg() : '', miss.length ? L('મળ્યા નથી: ', 'Not found: ') + miss.join(', ') : ''].filter(Boolean).join(' · '); const i2 = $('#rollabs'); if (i2) i2.value = left.join(', '); }
  undoToast(`${L('ગેરહાજર', 'Absent')}: ${hit.length}${fresh ? ' · ' + L('બાકી બધા હાજર', 'rest present') : ''}`, () => { if (before) ED.priv.attendance[ED.attDate] = before; else delete ED.priv.attendance[ED.attDate]; edMark(); refreshList(); stripDot(); });
};
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'rollabs') { e.preventDefault(); ACT.attRollGo(); } });
/* jump to the next name that is not marked yet (after the one in view) */
ACT.attNext = () => {
  const d = dayOf(), rows = [...document.querySelectorAll('.arow')].filter(r => !d[r.dataset.sid]); if (!rows.length) return;
  const mid = innerHeight * .4, nxt = rows.find(r => r.getBoundingClientRect().top > mid + 4) || rows[0];
  nxt.scrollIntoView({ block: 'center', behavior: 'smooth' }); nxt.classList.remove('hl'); void nxt.offsetWidth; nxt.classList.add('hl');
};
/* date row with prev/next day, a warning for Sundays and future dates, and a month strip with a dot on every recorded day */
const WD = { gu: ['ર', 'સો', 'મં', 'બુ', 'ગુ', 'શુ', 'શ'], en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] };
const dayDate = d => new Date(d + 'T00:00:00');
const addDays = (d, n) => { const x = dayDate(d); x.setDate(x.getDate() + n); return iso0(x); };
const iso0 = x => { const p = n => String(n).padStart(2, '0'); return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate()); };
const monthTitle = ym => dayDate(ym + '-01').toLocaleDateString(SES.lang === 'en' ? 'en-IN' : 'gu-IN', { month: 'long', year: 'numeric' });
function attWarn() {
  const d = ED.attDate, w = [];
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) { if (dayDate(d).getDay() === 0) w.push(L('આ રવિવાર છે', 'This is a Sunday')); if (d > today()) w.push(L('આ ભવિષ્યની તારીખ છે', 'This date is in the future')); }
  return w.length ? `<div class="attwarn" role="alert">⚠ ${w.join(' · ')}</div>` : '';
}
function attTop() {
  const ym = ED.ui.cal || ED.attDate.slice(0, 7), [Y, M] = ym.split('-').map(Number), n = new Date(Y, M, 0).getDate(), ids = new Set(visRows().map(s => s.id)), wd = WD[SES.lang === 'en' ? 'en' : 'gu'], t = today();
  let days = '';
  for (let k = 1; k <= n; k++) {
    const d = ym + '-' + String(k).padStart(2, '0'), rec = Object.keys(ED.priv.attendance[d] || {}).some(x => ids.has(x)), w = dayDate(d).getDay();
    days += `<button type="button" class="dy${w === 0 ? ' sun' : ''}${d === t ? ' now' : ''}" data-act="attDay" data-d="${d}" aria-pressed="${d === ED.attDate}" aria-label="${esc(fmtDate(d) + (rec ? ' ✓' : ''))}"><small>${wd[w]}</small><b>${k}</b>${rec ? '<i class="dt" data-rec="1"></i>' : '<i class="dt" style="visibility:hidden"></i>'}</button>`;
  }
  return `<div class="f"><label for="attdate" class="datelab">${L('તારીખ', 'Date')}</label><div class="datebar"><button type="button" class="btn" data-act="attStep" data-n="-1" aria-label="${esc(L('આગલો દિવસ', 'Previous day'))}">‹</button><input id="attdate" type="date" value="${esc(ED.attDate)}"><button type="button" class="btn" data-act="attStep" data-n="1" aria-label="${esc(L('પછીનો દિવસ', 'Next day'))}">›</button></div></div>${attWarn()}
  <div class="calh"><button type="button" class="btn sm" data-act="attMon" data-n="-1" aria-label="${esc(L('પાછલો મહિનો', 'Previous month'))}">‹</button><b>${esc(monthTitle(ym))}</b><button type="button" class="btn sm" data-act="attMon" data-n="1" aria-label="${esc(L('આવતો મહિનો', 'Next month'))}">›</button></div><div class="strip" id="strip">${days}</div>`;
}
function attTopRefresh() { const t = $('#attTop'); if (t) { t.innerHTML = attTop(); attStripScroll(); } }
function attStripScroll() { const st = $('#strip'), a = st && st.querySelector('[aria-pressed=true]'); if (st && a) st.scrollLeft = Math.max(0, a.offsetLeft - (st.clientWidth - a.offsetWidth) / 2); }
SEC.attendance = () => help('તારીખ પસંદ કરો, “બધા હાજર” દબાવો, પછી ગેરહાજર હોય તેમના નામ પર દબાવો (P → A → L). છેલ્લે “સાચવો”.', 'Pick the date, tap “All present”, then tap the names of absentees (P → A → L). Finally press Save.') +
  `<div id="attTop">${attTop()}</div>` + filterBar(false) + `<div id="tlist">${attList()}</div>` + lockNote();
function setMark(sid, v) {
  const att = ED.priv.attendance, day = att[ED.attDate] || (att[ED.attDate] = {});
  if (v && day[sid] !== v) day[sid] = v; else delete day[sid];
  if (!Object.keys(day).length) delete att[ED.attDate];
  return v && (att[ED.attDate] || {})[sid] || '';
}
function markRow(sid, v) {
  const cur = setMark(sid, v), row = $('.arow[data-sid="' + sid + '"]');
  if (row) row.querySelectorAll('.pa').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === cur)));
  const c = $('#attc'); if (c) c.outerHTML = attCounts(visRows()); edMark(); stripDot();
}
/* keep the recorded-day dot on the strip in step with taps */
function stripDot() { const b = $('#strip .dy[data-d="' + ED.attDate + '"]'); if (!b) return; const ids = new Set(visRows().map(s => s.id)), rec = Object.keys(ED.priv.attendance[ED.attDate] || {}).some(x => ids.has(x)), d = b.querySelector('.dt'); if (d) { d.style.visibility = rec ? '' : 'hidden'; if (rec) d.dataset.rec = '1'; else delete d.dataset.rec; } }
ACT.att = el => markRow(el.dataset.s, el.dataset.v);
ACT.attCycle = el => markRow(el.dataset.s, NEXTMK[dayOf()[el.dataset.s] || '']);
ACT.attAll = () => {
  const day = ED.priv.attendance[ED.attDate], before = day ? Object.assign({}, day) : null;
  visRows().forEach(s => setMark(s.id, '') || setMark(s.id, 'P')); edMark(); refreshList(); stripDot();
  if (before && Object.keys(before).some(k => before[k] !== 'P')) undoToast(L('બધા હાજર કર્યા', 'Marked everyone present'), () => { ED.priv.attendance[ED.attDate] = before; if (!Object.keys(before).length) delete ED.priv.attendance[ED.attDate]; edMark(); refreshList(); stripDot(); });
};
ACT.attToday = () => attGo(today());
/* copy the marks of the latest earlier recorded day into the names that are still unmarked */
ACT.attCopy = () => {
  const rows = visRows(), ids = new Set(rows.map(s => s.id)), prev = Object.keys(ED.priv.attendance).filter(d => d < ED.attDate && Object.keys(ED.priv.attendance[d]).some(x => ids.has(x))).sort().pop();
  if (!prev) { toast(L('પહેલાંનો કોઈ દિવસ નોંધાયો નથી', 'No earlier day recorded'), 'bad'); return; }
  const day = ED.priv.attendance[ED.attDate], before = day ? Object.assign({}, day) : null, src = ED.priv.attendance[prev]; let n = 0;
  rows.forEach(s => { if (!dayOf()[s.id] && src[s.id]) { setMark(s.id, src[s.id]); n++; } });
  if (!n) { toast(L('બધા નામ પહેલેથી નિશાન કરેલા છે', 'Every name is already marked'), 'bad'); return; }
  edMark(); refreshList(); stripDot();
  undoToast(`${fmtDate(prev)} → ${n}`, () => { if (before) ED.priv.attendance[ED.attDate] = before; else delete ED.priv.attendance[ED.attDate]; edMark(); refreshList(); stripDot(); });
};
ACT.attClear = () => {
  const rows = visRows(), d = dayOf(), go = () => { rows.forEach(s => { if (dayOf()[s.id]) setMark(s.id, ''); }); edMark(); refreshList(); stripDot(); };
  if (rows.some(s => d[s.id])) confirmDlg(L('નિશાન ભૂંસવા?', 'Clear marks?'), L('આ તારીખના દેખાતા બધા નિશાન ભૂંસાઈ જશે. સાચવો ત્યાં સુધી ફેરફાર થતો નથી.', 'All marks shown for this date will be cleared. Nothing changes until you press Save.'), L('ભૂંસો', 'Clear'), go, null, true); else go();
};
ACT.attSumT = () => { ED.ui.attSum = !ED.ui.attSum; refreshList(); window.scrollTo({ top: 0, behavior: 'instant' }); };
/* changing the date (input, arrows, strip) always goes through here */
function attGo(v) {
  if (v === ED.attDate) { attTopRefresh(); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { attTopRefresh(); return; }
  if (!dirtyOf().priv) { attApply(v); return; }
  ED.pendDate = v;
  dlgRe(() => openDlg(L('ફેરફારો સાચવ્યા નથી', 'Unsaved changes'), `<p>${L('તમે તારીખ બદલી રહ્યા છો, પણ હાજરી/ગુણના ફેરફારો સાચવ્યા નથી. પહેલાં સાચવવા છે?', 'You are changing the date, but your attendance/marks changes are not saved. Save first?')}</p>`,
    `<button class="btn ghost" data-act="attDateNo">${L('રદ કરો', 'Cancel')}</button><button class="btn" data-act="attDateGo">${L('સાચવ્યા વિના બદલો', 'Change without saving')}</button><button class="btn pri" data-act="attDateSave">${L('સાચવો અને બદલો', 'Save and change')}</button>`,
    { onClose: () => attTopRefresh() }));
}
function attApply(v) { ED.attDate = v; ED.ui.cal = v.slice(0, 7); attTopRefresh(); refreshList(); }
const attDateChange = el => attGo(el.value);
ACT.attStep = el => attGo(addDays(ED.attDate, +el.dataset.n));
ACT.attDay = el => attGo(el.dataset.d);
ACT.attMon = el => { const [Y, M] = (ED.ui.cal || ED.attDate.slice(0, 7)).split('-').map(Number), x = new Date(Y, M - 1 + +el.dataset.n, 1); ED.ui.cal = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); attTopRefresh(); const st = $('#strip'); if (st) st.scrollLeft = 0; };
ACT.attDateNo = () => closeDlg();
ACT.attDateGo = () => { const d = ED.pendDate; closeDlg(); attApply(d); };
ACT.attDateSave = async () => { const d = ED.pendDate; closeDlg(); if (await ACT.edSave()) attApply(d); };

/* CSV column headers follow the current language; the importer (08b) recognises both languages' headers */
const csvHead = () => [L('રોલ', 'Roll'), L('નામ (ગુજરાતી)', 'Name (Gujarati)'), L('નામ (અંગ્રેજી)', 'Name (English)'), L('એનરોલમેન્ટ', 'Enrolment'), L('બેચ', 'Batch'), L('સેમેસ્ટર', 'Sem')];
/* ---- CSV (UTF-8 with BOM so Excel shows Gujarati; cells that start with = + - @ are neutralised) ---- */
const csvCell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function csvDl(fn, rows) {
  const blob = new Blob(['﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
ACT.attCsv = () => {
  const rows = [csvHead().concat([L('હાજર', 'Present'), L('ગેરહાજર', 'Absent'), L('રજા', 'Leave'), L('નોંધાયેલા દિવસો', 'Days recorded'), L('ટકા', 'Percent'), L('80% થી ઓછી', 'Below 80%')])];
  visRows().forEach(s => { const x = attStats(s); rows.push([s.roll, s.name.gu, s.name.en, s.enrol, s.batch, s.sem, x.p, x.a, x.l, x.t, x.pc === null ? '' : pctTxt(x.pc), x.pc !== null && x.pc < 80 ? L('હા', 'YES') : '']); });
  csvDl('attendance-summary.csv', rows);
};

/* ---- Marks ---- */
const curExam = () => { const a = ED.priv.exams; let e = a.find(x => x.id === ED.examId); if (!e && a.length) { e = a[0]; ED.examId = e.id; } return e || null; };
const rangeMsg = ex => L(`0 થી ${ex.max} વચ્ચેનો અંક લખો`, `Enter a number from 0 to ${ex.max}`);
function markErr(ex, sid) { if ((ex.id + ':' + sid) in ED.bad) return rangeMsg(ex); const n = ex.marks[sid]; return typeof n === 'number' && (n < 0 || n > ex.max) ? rangeMsg(ex) : ''; }
const markVal = (ex, sid) => { const n = ex.marks[sid]; return typeof n === 'number' && n >= 0 && n <= ex.max ? n : null; };
const f2 = n => String(Math.round(n * 100) / 100);
const mkPct = (ex, sid) => { const n = markVal(ex, sid); return n === null || !ex.max ? '' : pctTxt(n / ex.max * 100) + '%'; };
/* rows for the marks screen / share / print: by roll (default) or by marks, highest first, not-entered last */
/* the trainees an exam is for: its own batch / sem when set (old exams: empty = every batch, then the screen filter applies) */
function mkBase(ex) {
  const U = ED.ui, b = ex.batch || U.batch, m = ex.sem || U.sem;
  return stSort(ED.priv.students.filter(s => s.active && (!b || s.batch === b) && (!m || s.sem === m)));
}
const exScope = ex => ex.batch || ex.sem ? L('બેચ', 'Batch') + ': ' + esc(ex.batch || L('બધા', 'All')) + (ex.sem ? ' · ' + L('સેમ', 'Sem') + ' ' + esc(ex.sem) : '') + ' (' + L('પરીક્ષાની સેટિંગ', 'exam setting') + ')' : '';
/* the exam's batch / sem box changed: refresh the list, the note and the picker in place (no re-render, so a Save tap is never swallowed) */
function exRefreshUi() {
  const ex = curExam(); if (!ex || ED.tab !== 'marks') return;
  const n = $('#fnote'); if (n) n.innerHTML = exScope(ex); const sel = $('#examsel'); if (sel) sel.innerHTML = examOptions(ED.priv.exams, ex);
  refreshList();
}
function mkRows(ex) {
  let r = mkBase(ex); if (ED.ui.mkEmpty) r = r.filter(s => markVal(ex, s.id) === null);
  if (ED.ui.mkSort !== 'marks') return r;
  return r.map((s, i) => [s, i]).sort((a, b) => { const x = markVal(ex, a[0].id), y = markVal(ex, b[0].id); return (x === null) - (y === null) || (y || 0) - (x || 0) || a[1] - b[1]; }).map(x => x[0]);
}
function mkStatsHtml(ex, rows) {
  const v = rows.map(s => markVal(ex, s.id)).filter(n => n !== null), k = (id, val, l) => id === 'n' && v.length < rows.length ? `<button type="button" class="kpi n mkbtn" data-st="n" data-act="mkNext" aria-label="${esc(L('પછીનો ખાલી ગુણ', 'Jump to the next empty mark'))}"><div class="v">${val}</div><div class="l">${l} ↓</div></button>` : `<div class="kpi" data-st="${id}"><div class="v">${val}</div><div class="l">${l}</div></div>`;
  return `<div class="stats" id="mkstats">${k('avg', v.length ? f2(v.reduce((a, b) => a + b, 0) / v.length) : '—', L('સરેરાશ', 'Average'))}${k('max', v.length ? f2(Math.max(...v)) : '—', L('સૌથી વધુ', 'Highest'))}${k('min', v.length ? f2(Math.min(...v)) : '—', L('સૌથી ઓછા', 'Lowest'))}${k('n', `${v.length}/${rows.length}`, L('ગુણ લખાયા', 'Entered'))}</div>`;
}
function mkRow(ex, s, m0) {
  const key = ex.id + ':' + s.id, raw = key in ED.bad ? ED.bad[key] : (ex.marks[s.id] != null ? String(ex.marks[s.id]) : ''), err = markErr(ex, s.id), nm = stName(s, m0);
  return `<div class="mrow${err ? ' bad' : ''}" data-row="${esc(s.id)}"><button type="button" class="an" data-act="stOpen" data-s="${esc(s.id)}">${esc(nm)}${s.roll ? `<small>${esc(s.roll)}</small>` : ''}</button><input class="mv" data-m="mark" data-s="${esc(s.id)}" type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${esc(raw)}" aria-label="${esc(nm)}"${err ? ' aria-invalid="true"' : ''}><span class="of" data-of>/ ${ex.max}<b class="mpc" data-pc>${esc(mkPct(ex, s.id))}</b></span><div class="merr" data-merr="${esc(s.id)}" role="alert">${err}</div></div>`;
}
function mkList() {
  const ex = curExam(); if (!ex) return '';
  const rows = mkBase(ex), srt = mkRows(ex), MM = nmMode(rows);
  const em = rows.some(s => markVal(ex, s.id) === null);
  return mkStatsHtml(ex, rows) + (em || ED.ui.mkEmpty ? `<div class="qrow"><button type="button" class="btn sm" data-act="mkEmptyT" aria-pressed="${!!ED.ui.mkEmpty}">${ED.ui.mkEmpty ? L('બધા બતાવો', 'Show all') : L('ફક્ત ખાલી બતાવો', 'Show empty only')}</button></div>` : '') +
    (rows.length && !srt.length ? `<div class="empty" id="mkdone">✓ ${L('બધા ગુણ લખાયા', 'All marks entered')}</div>` : rows.length ? srt.map((s, i, ar) => mkRow(ex, s, MM).replace('enterkeyhint="next"', i === ar.length - 1 ? 'enterkeyhint="done"' : 'enterkeyhint="next"')).join('') : `<div class="empty">${ED.priv.students.length ? L('આ પસંદગીમાં કોઈ સક્રિય તાલીમાર્થી નથી', 'No active trainees for this selection') : L('પહેલાં “તાલીમાર્થીઓ” વિભાગમાં તાલીમાર્થી ઉમેરો', 'First add trainees in the “Trainees” tab')}</div>`) +
    `<div class="toolrow mt"><button type="button" class="btn" data-act="mkShare">${icon('ext')} ${L('WhatsApp પર મોકલો', 'Share')}</button><button type="button" class="btn" data-act="mkPrint">${icon('file')} ${L('છાપો કે PDF', 'Print or PDF')}</button><button type="button" class="btn" data-act="mkCsv">${icon('file')} ${L('CSV ડાઉનલોડ', 'Download CSV')}</button><button type="button" class="btn" data-act="mkAllCsv">${icon('file')} ${L('બેચના બધા ગુણ CSV', 'All marks CSV (batch)')}</button></div>`;
}
function exCard(ex) {
  const i = ED.priv.exams.indexOf(ex), P = `priv.exams.${i}`, op = ED.cs.get(ex) === true;
  return `<div class="item" data-item="exams.${i}" data-open="${op}"><button type="button" class="ih" data-act="edToggle" aria-expanded="${op}" aria-controls="ib-exams-${i}"><span class="tt"><b>${esc(exPrev(ex))}</b><small>${L('પરીક્ષાની વિગત', 'Exam details')}</small></span>${icon('down')}</button>
  <div class="ib" id="ib-exams-${i}"><div class="ibt"><button type="button" class="btn sm" data-act="exDup">${icon('file')} ${L('નકલ', 'Duplicate exam')}</button><button type="button" class="btn sm danger" data-act="exDel">${icon('trash')} ${L('પરીક્ષા કાઢી નાખો', 'Delete exam')}</button></div>
  ${bi(P + '.name', L('પરીક્ષાનું નામ', 'Exam name'), { max: 200 })}${bi(P + '.subject', L('વિષય (વૈકલ્પિક)', 'Subject (optional)'), { max: 200 })}${one(P + '.date', L('તારીખ', 'Date'), { type: 'date', max: 10 })}
  <div class="bi"><div>${one(P + '.batch', L('બેચ (ખાલી = બધા)', 'Batch (empty = all)'), { max: 20, ph: '2025-27' })}</div><div class="f"><label for="exsem-${i}">${L('સેમેસ્ટર', 'Semester')}</label><select id="exsem-${i}" data-p="${P}.sem"><option value="">${L('બધા', 'All')}</option>${uniq(['1', '2', '3', '4'].concat(ex.sem)).map(x => `<option value="${esc(x)}"${x === ex.sem ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div>
  <div class="f"><label for="exmax">${L('કુલ ગુણ', 'Max marks')}</label><input id="exmax" data-m="max" type="text" inputmode="decimal" value="${esc(ex.max)}" autocomplete="off"><div class="ferr" data-err-for="exmax" role="alert"></div></div></div></div>`;
}
/* picker: grouped by batch / sem / subject; old exams (no batch, sem or subject) stay a flat list */
const exGroup = e => [e.batch ? e.batch : '', e.sem ? L('સેમ', 'Sem') + ' ' + e.sem : '', T(e.subject)].filter(Boolean).join(' · ');
function examOptions(a, cur) {
  const opt = e => `<option value="${esc(e.id)}"${e === cur ? ' selected' : ''}>${esc(exPrev(e) + (e.date ? ' · ' + e.date : '') + ' (' + e.max + ')')}</option>`;
  if (!a.some(e => exGroup(e))) return a.map(opt).join('');
  const g = new Map(); a.forEach(e => { const k = exGroup(e) || L('બધા બેચ', 'All batches'); if (!g.has(k)) g.set(k, []); g.get(k).push(e); });
  const keys = [...g.keys()].sort((x, y) => (x === L('બધા બેચ', 'All batches')) - (y === L('બધા બેચ', 'All batches')) || x.localeCompare(y, undefined, { numeric: true }));
  return keys.map(k => `<optgroup label="${esc(k)}">${g.get(k).map(opt).join('')}</optgroup>`).join('');
}
ACT.exDup = () => {
  const ex = curExam(); if (!ex) return; if (ED.priv.exams.length >= MAXEXAM) { toast(L('મહત્તમ સંખ્યા પહોંચી ગઈ', 'Maximum number reached'), 'bad'); return; }
  const sfx = (v, t) => v ? v + ' (' + t + ')' : '';
  const n = { id: newId('x'), name: { gu: sfx(ex.name.gu, 'નકલ'), en: sfx(ex.name.en, 'copy') }, subject: LSn(ex.subject), batch: ex.batch, sem: ex.sem, date: ex.date, max: ex.max, marks: {} };
  ED.priv.exams.forEach(x => ED.cs.set(x, false)); ED.cs.set(n, true); ED.priv.exams.push(n); ED.examId = n.id; ED.focus = `priv.exams.${ED.priv.exams.length - 1}.name.gu`; edMark(); rerender();
  undoToast(`${exPrev(n)} — ${L('નકલ બની (ગુણ વગર)', 'duplicated (without marks)')}`, () => { const i = ED.priv.exams.indexOf(n); if (i >= 0) ED.priv.exams.splice(i, 1); ED.examId = ex.id; edMark(); rerender(); });
};
const newExamForm = () => `<form data-form="newExam" class="card" novalidate><h3>${L('નવી પરીક્ષા', 'New exam')}</h3>
  <div class="bi"><div><label for="ex_gu">${L('ગુજરાતીમાં', 'In Gujarati')}</label><input id="ex_gu" name="ex_gu" lang="gu" maxlength="200" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"></div><div><label for="ex_en">${L('અંગ્રેજીમાં', 'In English')}</label><input id="ex_en" name="ex_en" lang="en" maxlength="200" autocomplete="off" enterkeyhint="next"></div></div>
  <div class="bi"><div><label for="ex_sub_gu">${L('વિષય (ગુજરાતી)', 'Subject (Gujarati)')}</label><input id="ex_sub_gu" name="ex_sub_gu" lang="gu" maxlength="200" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"></div><div><label for="ex_sub_en">${L('વિષય (અંગ્રેજી)', 'Subject (English)')}</label><input id="ex_sub_en" name="ex_sub_en" lang="en" maxlength="200" autocomplete="off" enterkeyhint="next"></div></div>
  <div class="bi"><div><label for="ex_batch">${L('બેચ (ખાલી = બધા)', 'Batch (empty = all)')}</label><input id="ex_batch" name="ex_batch" maxlength="20" value="${esc(ED.ui.batch)}" placeholder="2025-27" autocomplete="off" enterkeyhint="next"></div><div><label for="ex_sem">${L('સેમેસ્ટર', 'Semester')}</label><select id="ex_sem" name="ex_sem"><option value="">${L('બધા', 'All')}</option>${uniq(['1', '2', '3', '4'].concat(ED.ui.sem)).map(x => `<option value="${esc(x)}"${x === ED.ui.sem ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div>
  <div class="bi"><div><label for="ex_date">${L('તારીખ', 'Date')}</label><input id="ex_date" name="ex_date" type="date" value="${esc(today())}"></div><div><label for="ex_max">${L('કુલ ગુણ', 'Max marks')}</label><input id="ex_max" name="ex_max" type="text" inputmode="decimal" autocomplete="off" placeholder="20" value="${esc((ED.priv.exams[ED.priv.exams.length - 1] || {}).max || '')}" enterkeyhint="done"></div></div>
  <div id="exerr" class="ferr" role="alert"></div><div class="row"><button type="submit" class="btn pri">${icon('check')} ${L('બનાવો', 'Create')}</button><button type="button" class="btn ghost" data-act="exNewT">${L('રદ કરો', 'Cancel')}</button></div></form>`;
SEC.marks = () => {
  const a = ED.priv.exams, ex = curExam(), canNew = a.length < MAXEXAM;
  const newBtn = ex ? `<button type="button" class="btn" data-act="exNewT" aria-expanded="${!!ED.ui.newExam}">${icon('plus')} ${L('નવી', 'New')}</button>` : `<button type="button" class="btn pri block" data-act="exNewT">${icon('plus')} ${L('નવી પરીક્ષા', 'New exam')}</button>`;
  const mkTools = (canNew && !ED.ui.newExam ? `<div class="toolrow"><button type="button" class="btn" data-act="exSetOpen">${icon('plus')} ${L('સેટ બનાવો', 'Create a set')}</button><button type="button" class="btn" data-act="imOpen" data-k="marks">${icon('file')} ${L('ગુણ આયાત', 'Import marks')}</button><button type="button" class="btn" data-act="mkSheet">${icon('file')} ${L('ગુણ શીટ ડાઉનલોડ', 'Download marks sheet')}</button></div>` : '');
  const sortSel = `<div><label for="mksort">${L('ક્રમ', 'Sort')}</label><select id="mksort"><option value="roll"${ED.ui.mkSort !== 'marks' ? ' selected' : ''}>${L('રોલ', 'Roll')}</option><option value="marks"${ED.ui.mkSort === 'marks' ? ' selected' : ''}>${L('ગુણ ↓', 'Marks ↓')}</option></select></div>`;
  return help('પહેલાં “નવી પરીક્ષા” બનાવો (નામ, તારીખ, કુલ ગુણ). પછી પરીક્ષા પસંદ કરી દરેક તાલીમાર્થીના ગુણ લખો. કુલ ગુણથી વધુ ગુણ સાચવી શકાશે નહીં.', 'First create a “New exam” (name, date, max marks). Then pick the exam and enter each trainee’s marks. Marks above the maximum cannot be saved.') +
    (ex ? `<div class="newrow"><div class="f"><label for="examsel" class="sr">${L('પરીક્ષા પસંદ કરો', 'Choose exam')}</label><select id="examsel">${examOptions(a, ex)}</select></div>${canNew && !ED.ui.newExam ? newBtn : ''}</div>` : '') +
    (ED.ui.newExam ? newExamForm() : (!ex && canNew ? newBtn : '')) +
    (ex ? `${exCard(ex)}${filterBar(false, sortSel, exScope(ex))}<div id="tlist">${mkList()}</div>${mkTools}${lockNote()}` : `<p class="muted mt">${L('હજી કોઈ પરીક્ષા નથી', 'No exams yet')}</p>${mkTools}${lockNote()}`);
};
ACT.mkEmptyT = () => { ED.ui.mkEmpty = !ED.ui.mkEmpty; refreshList(); };
ACT.mkNext = () => {
  const inp = [...document.querySelectorAll('.mrow .mv')].filter(i => i.value.trim() === ''); if (!inp.length) return;
  const mid = innerHeight * .4, nx = inp.find(i => i.closest('.mrow').getBoundingClientRect().top > mid + 4) || inp[0];
  nx.scrollIntoView({ block: 'center' }); nx.focus({ preventScroll: true }); const r = nx.closest('.mrow'); r.classList.remove('hl'); void r.offsetWidth; r.classList.add('hl');
};
ACT.exNewT = () => { ED.ui.newExam = !ED.ui.newExam; rerender(); if (ED.ui.newExam) setTimeout(() => { const i = $('#ex_gu'); if (i) { i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'center' }); } }, 0); };
FORMS.newExam = (f, d) => {
  const gu = (d.ex_gu || '').trim(), en = (d.ex_en || '').trim(), max = parseNum(d.ex_max), date = /^\d{4}-\d{2}-\d{2}$/.test(d.ex_date || '') ? d.ex_date : today();
  const err = (m, id) => { $('#exerr').textContent = m; if (id) $('#' + id).focus(); };
  if (!gu && !en) return err(L('પરીક્ષાનું નામ લખો', 'Enter the exam name'), 'ex_gu');
  if (!(max > 0 && max <= 1000)) return err(L('કુલ ગુણ 1 થી 1000 વચ્ચે લખો', 'Enter max marks between 1 and 1000'), 'ex_max');
  if (ED.priv.exams.length >= MAXEXAM) return err(L('મહત્તમ સંખ્યા પહોંચી ગઈ', 'Maximum number reached'));
  const ex = { id: newId('x'), name: { gu, en }, subject: { gu: (d.ex_sub_gu || '').trim(), en: (d.ex_sub_en || '').trim() }, batch: (d.ex_batch || '').trim().slice(0, 20), sem: /^\d{1,2}$/.test(d.ex_sem || '') ? d.ex_sem : '', date, max, marks: {} };
  ED.priv.exams.push(ex); ED.examId = ex.id; ED.ui.newExam = false; edMark(); rerender();
};
/* delete exam: an exam that has marks still asks first; either way an 8-second Undo brings it back */
function doDelExam(ex) {
  const i = ED.priv.exams.indexOf(ex); if (i < 0) return; const bad = {};
  Object.keys(ED.bad).forEach(k => { if (k.startsWith(ex.id + ':')) { bad[k] = ED.bad[k]; delete ED.bad[k]; } });
  ED.priv.exams.splice(i, 1); ED.examId = ''; edMark(); rerender();
  undoToast(`${exPrev(ex)} — ${L('કાઢી નાખી', 'deleted')}`, () => { ED.priv.exams.splice(Math.min(i, ED.priv.exams.length), 0, ex); Object.assign(ED.bad, bad); ED.examId = ex.id; edMark(); rerender(); });
}
ACT.exDel = () => {
  const ex = curExam(); if (!ex) return;
  if (Object.keys(ex.marks).length) confirmDlg(L('પરીક્ષા કાઢી નાખવી?', 'Delete this exam?'), `${exPrev(ex)} — ${L('તેના બધા ગુણ કાઢી નખાશે. સાચવો ત્યાં સુધી ફેરફાર થતો નથી.', 'All its marks are removed. Nothing changes until you press Save.')}`, L('કાઢી નાખો', 'Delete'), () => doDelExam(ex), null, true); else doDelExam(ex);
};
ACT.mkCsv = () => {
  const ex = curExam(); if (!ex) return; const rows = mkRows(ex);
  const out = [[L('પરીક્ષા', 'Exam'), ex.name.gu || ex.name.en, ex.name.en, ex.date, L('કુલ ગુણ', 'Max') + ' ' + ex.max], csvHead().concat([L('ગુણ', 'Marks'), L('કુલ ગુણ', 'Out of'), L('ટકા', 'Percent')])];
  rows.forEach(s => { const n = markVal(ex, s.id); out.push([s.roll, s.name.gu, s.name.en, s.enrol, s.batch, s.sem, n === null ? '' : n, ex.max, n === null || !ex.max ? '' : pctTxt(n / ex.max * 100)]); });
  const v = rows.map(s => markVal(ex, s.id)).filter(n => n !== null);
  if (v.length) out.push([], ['', L('સરેરાશ', 'Average'), f2(v.reduce((a, b) => a + b, 0) / v.length)], ['', L('સૌથી વધુ', 'Highest'), f2(Math.max(...v))], ['', L('સૌથી ઓછા', 'Lowest'), f2(Math.min(...v))]);
  csvDl('marks-' + (ex.date || 'exam') + '.csv', out);
};
function numInput(el) {
  const ex = curExam(); if (!ex) return;
  if (el.dataset.m === 'max') {
    const n = parseNum(el.value), e = $('[data-err-for="exmax"]');
    if (n > 0 && n <= 1000) { ex.max = n; if (e) e.textContent = ''; el.removeAttribute('aria-invalid'); refreshList(); edMark(); }
    else { if (e) e.textContent = L('1 થી 1000 વચ્ચે લખો', 'Enter 1 to 1000'); el.setAttribute('aria-invalid', 'true'); }
    return;
  }
  clearTimeout(ED.advT); /* a typed "." (12.5) cancels a pending auto-advance */
  const sid = el.dataset.s, key = ex.id + ':' + sid, raw = el.value.trim();
  if (raw === '') { delete ex.marks[sid]; delete ED.bad[key]; }
  else { const n = parseNum(raw); if (Number.isNaN(n)) { ED.bad[key] = raw; delete ex.marks[sid]; } else { delete ED.bad[key]; ex.marks[sid] = n; } }
  const err = markErr(ex, sid), row = el.closest('.mrow'), me = row && row.querySelector('.merr');
  if (row) row.classList.toggle('bad', !!err); if (err) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); if (me) me.textContent = err;
  const pc = row && row.querySelector('[data-pc]'); if (pc) pc.textContent = mkPct(ex, sid);
  const st = $('#mkstats'); if (st) st.outerHTML = mkStatsHtml(ex, mkBase(ex)); edMark();
  /* auto-advance (after 450 ms so 12.5 still works): whole number that cannot grow within max (typing 3 when max is 20) moves to the next empty row */
  if (!err && raw !== '' && /^\d+$/.test(toAscii(raw)) && el.selectionStart === el.value.length && +toAscii(raw) * 10 > ex.max) { const all = [...document.querySelectorAll('.mrow .mv')], nx = all[all.indexOf(el) + 1]; if (nx) ED.advT = setTimeout(() => { if (document.activeElement !== el) return; ED.adv = Date.now(); nx.focus({ preventScroll: true }); nx.scrollIntoView({ block: 'nearest' }); }, 450); }
}
/* what must be fixed before the private document can be saved */
function privValidate() {
  const st = ED.priv.students;
  for (let i = 0; i < st.length; i++) if (!st[i].name.gu.trim() && !st[i].name.en.trim()) return { p: `priv.students.${i}.name.gu`, tab: 'trainees', msg: `${L('તાલીમાર્થી', 'Trainee')} ${i + 1}: ${L('નામ લખો', 'enter a name')}` };
  for (const ex of ED.priv.exams) {
    for (const s of st) if (ex.id + ':' + s.id in ED.bad || (typeof ex.marks[s.id] === 'number' && (ex.marks[s.id] < 0 || ex.marks[s.id] > ex.max))) return { p: '', tab: 'marks', ex: ex.id, mk: s.id, msg: `${exPrev(ex)} — ${stName(s)}: ${rangeMsg(ex)}` };
  }
  return null;
}
/* delegated events for the staff widgets */
document.addEventListener('input', e => { const el = e.target; if (!el || !el.matches) return; if (el.id === 'fq') { ED.ui.q = el.value; refreshList(); } else if (el.matches('[data-m]')) numInput(el); });
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.id) return;
  if (el.id === 'fbatch') { ED.ui.batch = el.value; saveFilter(); refreshList(); attTopRefresh(); } else if (el.id === 'fsem') { ED.ui.sem = el.value; saveFilter(); refreshList(); attTopRefresh(); }
  else if (el.id === 'mksort') { ED.ui.mkSort = el.value === 'marks' ? 'marks' : 'roll'; refreshList(); } else if (el.id === 'sumMonth') { if (/^\d{4}-\d{2}$/.test(el.value)) ED.ui.sm = el.value; }
  else if (el.id === 'examsel') { ED.examId = el.value; rerender(); } else if (el.id === 'attdate') attDateChange(el);
});
