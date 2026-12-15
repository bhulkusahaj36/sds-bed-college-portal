/* ===== STAFF AREA (#/editor, after login): my profile, trainees, attendance, marks.
   Trainees/attendance/marks are ONE private document (/api/private) that is never part of the public site.
   Minimal personal data on purpose: no phone, address, caste or ID numbers. Every value goes through esc(). ===== */
const MAXSTUD = 300, MAXEXAM = 80;
const newId = k => k + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const S0 = v => typeof v === 'string' ? v : '';
const LSn = v => ({ gu: S0(v && v.gu), en: S0(v && v.en) });
function normPriv(c) {
  c = c && typeof c === 'object' ? c : {};
  const students = (Array.isArray(c.students) ? c.students : []).map(s => s && typeof s === 'object' ? ({ id: S0(s.id), roll: S0(s.roll), enrol: S0(s.enrol), name: LSn(s.name), batch: S0(s.batch), sem: S0(s.sem), methods: S0(s.methods), active: s.active !== false }) : null).filter(s => s && s.id);
  const attendance = {};
  if (c.attendance && typeof c.attendance === 'object') for (const d of Object.keys(c.attendance)) { const day = {}; for (const [k, m] of Object.entries(c.attendance[d] || {})) if (/^[PAL]$/.test(m)) day[k] = m; attendance[d] = day; }
  const exams = (Array.isArray(c.exams) ? c.exams : []).map(e => { if (!e || typeof e !== 'object' || !e.id) return null; const marks = {}; for (const [k, m] of Object.entries(e.marks || {})) { const n = Number(m); if (Number.isFinite(n)) marks[k] = n; } return { id: S0(e.id), name: LSn(e.name), date: S0(e.date), max: Number(e.max) || 0, marks }; }).filter(Boolean);
  return { students, attendance, exams };
}
const lockNote = () => `<div class="lock" role="note">${icon('lock')}<span>${B('ફક્ત સ્ટાફ માટે — જાહેર વેબસાઇટ પર દેખાતું નથી', 'Staff only — not shown on the public website')}</span></div>`;
const stName = s => T(s.name) || s.roll || B('નામ વગર', 'Untitled');
const stPrev = i => { const s = ED.priv.students[i]; return ((s.roll ? s.roll + '. ' : '') + T(s.name)).trim().slice(0, 60) || B('નામ વગર', 'Untitled'); };
const exPrev = e => (T(e.name) || B('નામ વગર', 'Untitled')).slice(0, 60);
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
function filterBar(search) {
  const st = ED.priv.students, U = ED.ui, bs = uniq(st.map(s => s.batch)), ss = uniq(['1', '2', '3', '4'].concat(st.map(s => s.sem)));
  return `<div class="fbar">${search ? `<div class="fq"><input id="fq" type="search" value="${esc(U.q)}" placeholder="${esc(B('શોધો', 'Search') + ': ' + B('નામ, રોલ', 'name, roll'))}" aria-label="${esc(B('શોધો', 'Search'))}" autocomplete="off" enterkeyhint="search"></div>` : ''}
  <div><label for="fbatch">${B('બેચ', 'Batch')}</label><select id="fbatch">${[['', B('બધા', 'All')]].concat(bs.map(b => [b, esc(b)])).map(([v, t]) => `<option value="${esc(v)}"${v === U.batch ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
  <div><label for="fsem">${B('સેમેસ્ટર', 'Semester')}</label><select id="fsem">${[['', B('બધા', 'All')]].concat(ss.map(b => [b, esc(b)])).map(([v, t]) => `<option value="${esc(v)}"${v === U.sem ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div>`;
}
const LIST = { trainees: () => trList(), attendance: () => attList(), marks: () => mkList() };
function refreshList() { const t = $('#tlist'); if (t && LIST[ED.tab]) t.innerHTML = LIST[ED.tab](); }

/* ---- My profile (own faculty entry, saved with PUT /api/profile) ---- */
SEC.me = () => `<p class="help">${icon('info')} ${B('આ માહિતી વેબસાઇટના અધ્યાપકો પાના પર દેખાશે', 'This appears on the public Faculty page')}</p>` +
  bi('profile.name', B('નામ', 'Name'), { max: 120 }) + bi('profile.role', B('હોદ્દો', 'Role'), { max: 120 }) + bi('profile.qual', B('લાયકાત', 'Qualification'), { max: 300 }) + bi('profile.subjects', B('વિષયો', 'Subjects'), { max: 300 }) + bi('profile.exp', B('અનુભવ', 'Experience'), { max: 120 }) + bi('profile.bio', B('ટૂંકો પરિચય', 'Short bio'), { area: 1, rows: 4, max: 1500 });

/* ---- Trainees ---- */
function stCard(i) {
  const arr = ED.priv.students, s = arr[i], op = isOpen(s, arr), P = `priv.students.${i}`;
  const sems = uniq(['1', '2', '3', '4'].concat(s.sem));
  const sub = [s.batch, s.sem ? B('સેમ', 'Sem') + ' ' + s.sem : '', s.active ? '' : B('નિષ્ક્રિય', 'Inactive')].filter(Boolean).join(' · ') || `${B('તાલીમાર્થી', 'Trainee')} ${i + 1}`;
  return `<div class="item" data-item="students.${i}" data-open="${op}"><button type="button" class="ih" data-act="edToggle" aria-expanded="${op}" aria-controls="ib-students-${i}"><span class="tt"><b>${esc(stPrev(i))}</b><small>${esc(sub)}</small></span>${icon('down')}</button>
  <div class="ib" id="ib-students-${i}"><div class="ibt"><button type="button" class="btn sm danger" data-act="stDel" data-i="${i}">${icon('trash')} ${B('કાઢી નાખો', 'Delete')}</button></div>
  ${one(P + '.roll', B('રોલ નંબર', 'Roll no.'), { max: 20 })}${bi(P + '.name', B('નામ', 'Name'), { max: 120 })}${one(P + '.enrol', B('એનરોલમેન્ટ નંબર', 'Enrolment no.'), { max: 40 })}${one(P + '.batch', B('બેચ (દા.ત. 2025-27)', 'Batch (e.g. 2025-27)'), { max: 20, ph: '2025-27' })}
  <div class="f"><label for="sem-${i}">${B('સેમેસ્ટર', 'Semester')}</label><select id="sem-${i}" data-p="${P}.sem"><option value="">—</option>${sems.map(x => `<option value="${esc(x)}"${x === s.sem ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
  ${one(P + '.methods', B('પદ્ધતિ વિષયો', 'Method subjects'), { max: 200, ph: B('દા.ત. ગુજરાતી, સામાજિક વિજ્ઞાન', 'e.g. Gujarati, Social Science') })}
  <div class="f"><label class="check"><input type="checkbox" data-p="${P}.active" ${s.active ? 'checked' : ''}> ${B('સક્રિય (હાજરી અને ગુણમાં દેખાશે)', 'Active (shown in attendance and marks)')}</label></div></div></div>`;
}
function trList() {
  const all = ED.priv.students, idx = all.map((s, i) => i).filter(i => stMatch(all[i], { q: 1 }));
  if (!all.length) return `<p class="muted mt">${B('હજી કોઈ તાલીમાર્થી ઉમેર્યા નથી', 'No trainees added yet')}</p>`;
  return `<p class="cnt" id="tcnt">${B('કુલ', 'Total')}: ${all.length} · ${B('બતાવ્યા', 'Shown')}: ${idx.length}</p>` + (idx.length ? idx.map(stCard).join('') : `<div class="empty">${B('કોઈ મળ્યું નહીં', 'No match')}</div>`);
}
SEC.trainees = () => lockNote() + help('દરેક તાલીમાર્થી માટે “ઉમેરો” દબાવો. રોલ નંબર, નામ (ગુજરાતી અને અંગ્રેજી), બેચ અને સેમેસ્ટર ભરો. ફોન, સરનામું કે આધાર જેવી અંગત વિગતો અહીં ન લખો. છેલ્લે “સાચવો” દબાવો.', 'Press “Add” for each trainee. Fill roll no., name (Gujarati and English), batch and semester. Do not enter phone, address or ID numbers here. Press Save at the end.') +
  (ED.priv.students.length >= MAXSTUD ? `<p class="muted">${B('મહત્તમ સંખ્યા પહોંચી ગઈ', 'Maximum number reached')} (${MAXSTUD})</p>` : `<button type="button" class="btn pri block" data-act="stAdd">${icon('plus')} ${B('ઉમેરો', 'Add')}: ${B('તાલીમાર્થી', 'Trainee')}</button>`) +
  `<div class="mt"></div>` + filterBar(true) + `<div id="tlist">${trList()}</div>`;
ACT.stAdd = () => {
  const a = ED.priv.students; if (a.length >= MAXSTUD) return;
  a.forEach(x => ED.cs.set(x, false)); const last = a[a.length - 1];
  const s = { id: newId('s'), roll: '', enrol: '', name: { gu: '', en: '' }, batch: ED.ui.batch || (last ? last.batch : ''), sem: ED.ui.sem || (last ? last.sem : ''), methods: '', active: true };
  ED.cs.set(s, true); a.push(s); ED.ui.q = ''; ED.focus = `priv.students.${a.length - 1}.roll`; edMark(); rerender();
};
ACT.stDel = el => {
  const i = +el.dataset.i, s = ED.priv.students[i]; if (!s) return;
  confirmDlg(B('કાઢી નાખવું?', 'Delete?'), `${stPrev(i)} — ${B('આ તાલીમાર્થી કાઢી નાખવો છે? તેની હાજરી અને ગુણ પણ કાઢી નખાશે. સાચવો ત્યાં સુધી ફેરફાર થતો નથી.', 'Delete this trainee? Their attendance and marks are removed too. Nothing changes until you press Save.')}`, B('કાઢી નાખો', 'Delete'), () => {
    ED.priv.students.splice(i, 1);
    for (const d of Object.keys(ED.priv.attendance)) { delete ED.priv.attendance[d][s.id]; if (!Object.keys(ED.priv.attendance[d]).length) delete ED.priv.attendance[d]; }
    ED.priv.exams.forEach(e => { delete e.marks[s.id]; delete ED.bad[e.id + ':' + s.id]; });
    edMark(); rerender();
  }, null, true);
};

/* ---- Attendance ---- */
const dayOf = () => ED.priv.attendance[ED.attDate] || {};
const MK = { P: ['હાજર', 'Present'], A: ['ગેરહાજર', 'Absent'], L: ['રજા', 'Leave'] };
function attRow(s) {
  const m = dayOf()[s.id], nm = stName(s), sub = [s.roll, s.batch, s.sem ? B('સેમ', 'Sem') + ' ' + s.sem : ''].filter(Boolean).join(' · ');
  return `<div class="arow" data-sid="${esc(s.id)}"><div class="an">${esc(nm)}${sub ? `<small>${esc(sub)}</small>` : ''}</div><div class="ap" role="group" aria-label="${esc(nm)}">${['P', 'A', 'L'].map(v => `<button type="button" class="pa ${v.toLowerCase()}" data-act="att" data-s="${esc(s.id)}" data-v="${v}" aria-pressed="${m === v}" aria-label="${esc(B(MK[v][0], MK[v][1]) + ' — ' + nm)}">${v}</button>`).join('')}</div></div>`;
}
function attCounts(rows) {
  const d = dayOf(), c = { P: 0, A: 0, L: 0 }; rows.forEach(s => { if (d[s.id]) c[d[s.id]]++; });
  return `<div class="chips" id="attc">${chip(`P ${c.P}`, 'ok')}${chip(`A ${c.A}`, 'bad')}${chip(`L ${c.L}`, 'warn')}${chip(`${B('બાકી', 'Unmarked')} ${rows.length - c.P - c.A - c.L}`)}</div>`;
}
function attStats(s) {
  let p = 0, a = 0, l = 0; for (const d in ED.priv.attendance) { const m = ED.priv.attendance[d][s.id]; if (m === 'P') p++; else if (m === 'A') a++; else if (m === 'L') l++; }
  const t = p + a + l; return { p, a, l, t, pc: t ? Math.round(p / t * 1000) / 10 : null };
}
const daysRecorded = () => Object.keys(ED.priv.attendance).filter(d => Object.keys(ED.priv.attendance[d]).length).length;
function attList() {
  const rows = visRows();
  if (ED.ui.attSum) {
    const n = daysRecorded();
    return `<div class="toolrow"><button type="button" class="btn" data-act="attSumT">${B('← હાજરી લો', '← Take attendance')}</button><button type="button" class="btn pri" data-act="attCsv">${icon('file')} ${B('CSV ડાઉનલોડ', 'Download CSV')}</button></div>
    <div class="card warn" role="note"><p class="mb0 small">${B('B.Ed માં ઓછામાં ઓછી 80% હાજરી જરૂરી છે (શાળા ઇન્ટર્નશિપમાં 90%) — ચકાસો', 'B.Ed requires at least 80% attendance (90% for school internship) — verify')}.<br><span class="muted">${B('ટકા = હાજર (P) ÷ નોંધાયેલા દિવસો (P+A+L). રજા (L) હાજરી ગણાતી નથી.', 'Percent = present (P) ÷ recorded days (P+A+L). Leave (L) is not counted as present.')}</span></p></div>
    <p class="cnt">${B('નોંધાયેલા દિવસો', 'Days recorded')}: <b>${n}</b></p>` +
      (rows.length ? rows.map(s => { const x = attStats(s), low = x.pc !== null && x.pc < 80; return `<div class="srow${low ? ' low' : ''}" data-srow="${esc(s.id)}"><div class="top"><b>${esc(stName(s))}</b><span class="pc">${x.pc === null ? '—' : pctTxt(x.pc) + '%'}</span></div><div class="bar${low ? ' bad' : ''}" aria-hidden="true"><i style="width:${x.pc || 0}%"></i></div><div class="sub">${x.t ? `P ${x.p} · A ${x.a} · L ${x.l} · ${B('કુલ', 'Total')} ${x.t}` : B('હજી હાજરી નોંધાઈ નથી', 'No attendance recorded yet')}${low ? ` <span class="chip bad">${B('80% થી ઓછી', 'Below 80%')}</span>` : ''}</div></div>`; }).join('') : `<div class="empty">${B('કોઈ તાલીમાર્થી નથી', 'No trainees')}</div>`);
  }
  return `<div class="toolrow"><button type="button" class="btn pri" data-act="attAll">${icon('check')} ${B('બધા હાજર', 'All present')}</button><button type="button" class="btn" data-act="attClear">${icon('x')} ${B('ભૂંસો', 'Clear')}</button><button type="button" class="btn" data-act="attSumT">${icon('book')} ${B('સારાંશ (%)', 'Summary (%)')}</button></div>
  <p class="legend">P = ${B('હાજર', 'Present')} · A = ${B('ગેરહાજર', 'Absent')} · L = ${B('રજા', 'Leave')}</p>${attCounts(rows)}` +
    (rows.length ? rows.map(attRow).join('') : `<div class="empty">${ED.priv.students.length ? B('આ પસંદગીમાં કોઈ સક્રિય તાલીમાર્થી નથી', 'No active trainees for this selection') : B('પહેલાં “તાલીમાર્થીઓ” વિભાગમાં તાલીમાર્થી ઉમેરો', 'First add trainees in the “Trainees” tab')}</div>`);
}
SEC.attendance = () => lockNote() + help('તારીખ પસંદ કરો, પછી દરેક તાલીમાર્થી માટે P (હાજર), A (ગેરહાજર) કે L (રજા) દબાવો. ફરી દબાવો તો નિશાન ભૂંસાશે. “સાચવો” દબાવવાનું ભૂલશો નહીં.', 'Pick the date, then tap P (present), A (absent) or L (leave) for each trainee. Tap again to clear. Do not forget to press Save.') +
  `<div class="f"><label for="attdate">${B('તારીખ', 'Date')}</label><input id="attdate" type="date" value="${esc(ED.attDate)}"></div>` + filterBar(false) + `<div id="tlist">${attList()}</div>`;
function setMark(sid, v) {
  const att = ED.priv.attendance, day = att[ED.attDate] || (att[ED.attDate] = {});
  if (v && day[sid] !== v) day[sid] = v; else delete day[sid];
  if (!Object.keys(day).length) delete att[ED.attDate];
  return v && (att[ED.attDate] || {})[sid] || '';
}
ACT.att = el => {
  const cur = setMark(el.dataset.s, el.dataset.v), row = el.closest('.arow');
  if (row) row.querySelectorAll('.pa').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === cur)));
  const c = $('#attc'); if (c) c.outerHTML = attCounts(visRows()); edMark();
};
ACT.attAll = () => { visRows().forEach(s => setMark(s.id, '') || setMark(s.id, 'P')); edMark(); refreshList(); };
ACT.attClear = () => {
  const rows = visRows(), d = dayOf(), go = () => { rows.forEach(s => { if (dayOf()[s.id]) setMark(s.id, ''); }); edMark(); refreshList(); };
  if (rows.some(s => d[s.id])) confirmDlg(B('નિશાન ભૂંસવા?', 'Clear marks?'), B('આ તારીખના દેખાતા બધા નિશાન ભૂંસાઈ જશે. સાચવો ત્યાં સુધી ફેરફાર થતો નથી.', 'All marks shown for this date will be cleared. Nothing changes until you press Save.'), B('ભૂંસો', 'Clear'), go, null, true); else go();
};
ACT.attSumT = () => { ED.ui.attSum = !ED.ui.attSum; refreshList(); window.scrollTo({ top: 0, behavior: 'instant' }); };
function attDateChange(el) {
  const v = el.value; if (v === ED.attDate) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { el.value = ED.attDate; return; }
  if (!dirtyOf().priv) { ED.attDate = v; refreshList(); return; }
  ED.pendDate = v;
  openDlg(B('ફેરફારો સાચવ્યા નથી', 'Unsaved changes'), `<p>${B('તમે તારીખ બદલી રહ્યા છો, પણ હાજરી/ગુણના ફેરફારો સાચવ્યા નથી. પહેલાં સાચવવા છે?', 'You are changing the date, but your attendance/marks changes are not saved. Save first?')}</p>`,
    `<button class="btn ghost" data-act="attDateNo">${B('રદ કરો', 'Cancel')}</button><button class="btn" data-act="attDateGo">${B('સાચવ્યા વિના બદલો', 'Change without saving')}</button><button class="btn pri" data-act="attDateSave">${B('સાચવો અને બદલો', 'Save and change')}</button>`,
    { onClose: () => { const i = $('#attdate'); if (i) i.value = ED.attDate; } });
}
ACT.attDateNo = () => closeDlg();
ACT.attDateGo = () => { ED.attDate = ED.pendDate; refreshList(); closeDlg(); };
ACT.attDateSave = async () => { const d = ED.pendDate; closeDlg(); if (await ACT.edSave()) { ED.attDate = d; refreshList(); const i = $('#attdate'); if (i) i.value = d; } };

/* ---- CSV (UTF-8 with BOM so Excel shows Gujarati; cells that start with = + - @ are neutralised) ---- */
const csvCell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function csvDl(fn, rows) {
  const blob = new Blob(['﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
ACT.attCsv = () => {
  const rows = [['Roll', 'Name (Gujarati)', 'Name (English)', 'Enrolment', 'Batch', 'Sem', 'Present', 'Absent', 'Leave', 'Days recorded', 'Percent', 'Below 80%']];
  visRows().forEach(s => { const x = attStats(s); rows.push([s.roll, s.name.gu, s.name.en, s.enrol, s.batch, s.sem, x.p, x.a, x.l, x.t, x.pc === null ? '' : pctTxt(x.pc), x.pc !== null && x.pc < 80 ? 'YES' : '']); });
  csvDl('attendance-summary.csv', rows);
};

/* ---- Marks ---- */
const curExam = () => { const a = ED.priv.exams; let e = a.find(x => x.id === ED.examId); if (!e && a.length) { e = a[0]; ED.examId = e.id; } return e || null; };
const rangeMsg = ex => B(`0 થી ${ex.max} વચ્ચેનો અંક લખો`, `Enter a number from 0 to ${ex.max}`);
function markErr(ex, sid) { if ((ex.id + ':' + sid) in ED.bad) return rangeMsg(ex); const n = ex.marks[sid]; return typeof n === 'number' && (n < 0 || n > ex.max) ? rangeMsg(ex) : ''; }
const markVal = (ex, sid) => { const n = ex.marks[sid]; return typeof n === 'number' && n >= 0 && n <= ex.max ? n : null; };
const f2 = n => String(Math.round(n * 100) / 100);
function mkStatsHtml(ex, rows) {
  const v = rows.map(s => markVal(ex, s.id)).filter(n => n !== null), k = (id, val, l) => `<div class="kpi" data-st="${id}"><div class="v">${val}</div><div class="l">${l}</div></div>`;
  return `<div class="stats" id="mkstats">${k('avg', v.length ? f2(v.reduce((a, b) => a + b, 0) / v.length) : '—', B('સરેરાશ', 'Average'))}${k('max', v.length ? f2(Math.max(...v)) : '—', B('સૌથી વધુ', 'Highest'))}${k('min', v.length ? f2(Math.min(...v)) : '—', B('સૌથી ઓછા', 'Lowest'))}${k('n', `${v.length}/${rows.length}`, B('ગુણ લખાયા', 'Entered'))}</div>`;
}
function mkRow(ex, s) {
  const key = ex.id + ':' + s.id, raw = key in ED.bad ? ED.bad[key] : (ex.marks[s.id] != null ? String(ex.marks[s.id]) : ''), err = markErr(ex, s.id), nm = stName(s);
  return `<div class="mrow${err ? ' bad' : ''}" data-row="${esc(s.id)}"><div class="an">${esc(nm)}${s.roll ? `<small class="muted" style="display:block;font-weight:400;font-size:.8rem">${esc(s.roll)}</small>` : ''}</div><input class="mv" data-m="mark" data-s="${esc(s.id)}" type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${esc(raw)}" aria-label="${esc(nm)}"${err ? ' aria-invalid="true"' : ''}><span class="of" data-of>/ ${ex.max}</span><div class="merr" data-merr="${esc(s.id)}" role="alert">${err}</div></div>`;
}
function mkList() {
  const ex = curExam(); if (!ex) return '';
  const rows = visRows();
  return mkStatsHtml(ex, rows) +
    (rows.length ? rows.map(s => mkRow(ex, s)).join('') : `<div class="empty">${ED.priv.students.length ? B('આ પસંદગીમાં કોઈ સક્રિય તાલીમાર્થી નથી', 'No active trainees for this selection') : B('પહેલાં “તાલીમાર્થીઓ” વિભાગમાં તાલીમાર્થી ઉમેરો', 'First add trainees in the “Trainees” tab')}</div>`) +
    `<div class="toolrow mt"><button type="button" class="btn" data-act="mkCsv">${icon('file')} ${B('CSV ડાઉનલોડ', 'Download CSV')}</button></div>`;
}
function exCard(ex) {
  const i = ED.priv.exams.indexOf(ex), P = `priv.exams.${i}`, op = ED.cs.get(ex) === true;
  return `<div class="item" data-item="exams.${i}" data-open="${op}"><button type="button" class="ih" data-act="edToggle" aria-expanded="${op}" aria-controls="ib-exams-${i}"><span class="tt"><b>${esc(exPrev(ex))}</b><small>${B('પરીક્ષાની વિગત', 'Exam details')}</small></span>${icon('down')}</button>
  <div class="ib" id="ib-exams-${i}"><div class="ibt"><button type="button" class="btn sm danger" data-act="exDel">${icon('trash')} ${B('પરીક્ષા કાઢી નાખો', 'Delete exam')}</button></div>
  ${bi(P + '.name', B('પરીક્ષાનું નામ', 'Exam name'), { max: 200 })}${one(P + '.date', B('તારીખ', 'Date'), { type: 'date', max: 10 })}
  <div class="f"><label for="exmax">${B('કુલ ગુણ', 'Max marks')}</label><input id="exmax" data-m="max" type="text" inputmode="decimal" value="${esc(ex.max)}" autocomplete="off"><div class="ferr" data-err-for="exmax" role="alert"></div></div></div></div>`;
}
const newExamForm = () => `<form data-form="newExam" class="card" novalidate><h3>${B('નવી પરીક્ષા', 'New exam')}</h3>
  <div class="bi"><div><label for="ex_gu">ગુજરાતી (Gujarati)</label><input id="ex_gu" name="ex_gu" lang="gu" maxlength="200" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"></div><div><label for="ex_en">English (અંગ્રેજી)</label><input id="ex_en" name="ex_en" lang="en" maxlength="200" autocomplete="off" enterkeyhint="next"></div></div>
  <div class="bi"><div><label for="ex_date">${B('તારીખ', 'Date')}</label><input id="ex_date" name="ex_date" type="date" value="${esc(today())}"></div><div><label for="ex_max">${B('કુલ ગુણ', 'Max marks')}</label><input id="ex_max" name="ex_max" type="text" inputmode="decimal" autocomplete="off" placeholder="20" enterkeyhint="done"></div></div>
  <div id="exerr" class="ferr" role="alert"></div><div class="row"><button type="submit" class="btn pri">${icon('check')} ${B('બનાવો', 'Create')}</button><button type="button" class="btn ghost" data-act="exNewT">${B('રદ કરો', 'Cancel')}</button></div></form>`;
SEC.marks = () => {
  const a = ED.priv.exams, ex = curExam();
  return lockNote() + help('પહેલાં “નવી પરીક્ષા” બનાવો (નામ, તારીખ, કુલ ગુણ). પછી પરીક્ષા પસંદ કરી દરેક તાલીમાર્થીના ગુણ લખો. કુલ ગુણથી વધુ ગુણ સાચવી શકાશે નહીં.', 'First create a “New exam” (name, date, max marks). Then pick the exam and enter each trainee’s marks. Marks above the maximum cannot be saved.') +
    (ED.ui.newExam ? newExamForm() : (a.length >= MAXEXAM ? '' : `<button type="button" class="btn pri block" data-act="exNewT">${icon('plus')} ${B('નવી પરીક્ષા', 'New exam')}</button>`)) +
    (ex ? `<div class="f mt"><label for="examsel">${B('પરીક્ષા પસંદ કરો', 'Choose exam')}</label><select id="examsel">${a.map(e => `<option value="${esc(e.id)}"${e === ex ? ' selected' : ''}>${esc(exPrev(e) + (e.date ? ' · ' + e.date : '') + ' (' + e.max + ')')}</option>`).join('')}</select></div>${exCard(ex)}${filterBar(false)}<div id="tlist">${mkList()}</div>` : `<p class="muted mt">${B('હજી કોઈ પરીક્ષા નથી', 'No exams yet')}</p>`);
};
ACT.exNewT = () => { ED.ui.newExam = !ED.ui.newExam; rerender(); if (ED.ui.newExam) setTimeout(() => { const i = $('#ex_gu'); if (i) { i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'center' }); } }, 0); };
FORMS.newExam = (f, d) => {
  const gu = (d.ex_gu || '').trim(), en = (d.ex_en || '').trim(), max = parseNum(d.ex_max), date = /^\d{4}-\d{2}-\d{2}$/.test(d.ex_date || '') ? d.ex_date : today();
  const err = m => { $('#exerr').textContent = m; };
  if (!gu && !en) return err(B('પરીક્ષાનું નામ લખો', 'Enter the exam name'));
  if (!(max > 0 && max <= 1000)) return err(B('કુલ ગુણ 1 થી 1000 વચ્ચે લખો', 'Enter max marks between 1 and 1000'));
  if (ED.priv.exams.length >= MAXEXAM) return err(B('મહત્તમ સંખ્યા પહોંચી ગઈ', 'Maximum number reached'));
  const ex = { id: newId('x'), name: { gu, en }, date, max, marks: {} };
  ED.priv.exams.push(ex); ED.examId = ex.id; ED.ui.newExam = false; edMark(); rerender();
};
ACT.exDel = () => {
  const ex = curExam(); if (!ex) return;
  confirmDlg(B('પરીક્ષા કાઢી નાખવી?', 'Delete this exam?'), `${exPrev(ex)} — ${B('તેના બધા ગુણ કાઢી નખાશે. સાચવો ત્યાં સુધી ફેરફાર થતો નથી.', 'All its marks are removed. Nothing changes until you press Save.')}`, B('કાઢી નાખો', 'Delete'), () => {
    ED.priv.exams.splice(ED.priv.exams.indexOf(ex), 1); Object.keys(ED.bad).forEach(k => { if (k.startsWith(ex.id + ':')) delete ED.bad[k]; });
    ED.examId = ''; edMark(); rerender();
  }, null, true);
};
ACT.mkCsv = () => {
  const ex = curExam(); if (!ex) return; const rows = visRows();
  const out = [['Exam', ex.name.gu || ex.name.en, ex.name.en, ex.date, 'Max ' + ex.max], ['Roll', 'Name (Gujarati)', 'Name (English)', 'Enrolment', 'Batch', 'Sem', 'Marks', 'Out of', 'Percent']];
  rows.forEach(s => { const n = markVal(ex, s.id); out.push([s.roll, s.name.gu, s.name.en, s.enrol, s.batch, s.sem, n === null ? '' : n, ex.max, n === null || !ex.max ? '' : pctTxt(n / ex.max * 100)]); });
  const v = rows.map(s => markVal(ex, s.id)).filter(n => n !== null);
  if (v.length) out.push([], ['', 'Average', f2(v.reduce((a, b) => a + b, 0) / v.length)], ['', 'Highest', f2(Math.max(...v))], ['', 'Lowest', f2(Math.min(...v))]);
  csvDl('marks-' + (ex.date || 'exam') + '.csv', out);
};
function numInput(el) {
  const ex = curExam(); if (!ex) return;
  if (el.dataset.m === 'max') {
    const n = parseNum(el.value), e = $('[data-err-for="exmax"]');
    if (n > 0 && n <= 1000) { ex.max = n; if (e) e.textContent = ''; el.removeAttribute('aria-invalid'); refreshList(); edMark(); }
    else { if (e) e.textContent = B('1 થી 1000 વચ્ચે લખો', 'Enter 1 to 1000'); el.setAttribute('aria-invalid', 'true'); }
    return;
  }
  const sid = el.dataset.s, key = ex.id + ':' + sid, raw = el.value.trim();
  if (raw === '') { delete ex.marks[sid]; delete ED.bad[key]; }
  else { const n = parseNum(raw); if (Number.isNaN(n)) { ED.bad[key] = raw; delete ex.marks[sid]; } else { delete ED.bad[key]; ex.marks[sid] = n; } }
  const err = markErr(ex, sid), row = el.closest('.mrow'), me = row && row.querySelector('.merr');
  if (row) row.classList.toggle('bad', !!err); if (err) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); if (me) me.textContent = err;
  const st = $('#mkstats'); if (st) st.outerHTML = mkStatsHtml(ex, visRows()); edMark();
}
/* what must be fixed before the private document can be saved */
function privValidate() {
  const st = ED.priv.students;
  for (let i = 0; i < st.length; i++) if (!st[i].name.gu.trim() && !st[i].name.en.trim()) return { p: `priv.students.${i}.name.gu`, tab: 'trainees', msg: `${B('તાલીમાર્થી', 'Trainee')} ${i + 1}: ${B('નામ લખો', 'enter a name')}` };
  for (const ex of ED.priv.exams) {
    for (const s of st) if (ex.id + ':' + s.id in ED.bad || (typeof ex.marks[s.id] === 'number' && (ex.marks[s.id] < 0 || ex.marks[s.id] > ex.max))) return { p: '', tab: 'marks', ex: ex.id, mk: s.id, msg: `${exPrev(ex)} — ${stName(s)}: ${rangeMsg(ex)}` };
  }
  return null;
}
/* delegated events for the staff widgets */
document.addEventListener('input', e => { const el = e.target; if (!el || !el.matches) return; if (el.id === 'fq') { ED.ui.q = el.value; refreshList(); } else if (el.matches('[data-m]')) numInput(el); });
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.id) return;
  if (el.id === 'fbatch') { ED.ui.batch = el.value; refreshList(); } else if (el.id === 'fsem') { ED.ui.sem = el.value; refreshList(); }
  else if (el.id === 'examsel') { ED.examId = el.value; rerender(); } else if (el.id === 'attdate') attDateChange(el);
});
