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
function filterBar(search, extra) {
  const st = ED.priv.students, U = ED.ui, bs = uniq(st.map(s => s.batch)), ss = uniq(['1', '2', '3', '4'].concat(st.map(s => s.sem)));
  return `<div class="fbar${extra ? ' x3' : ''}">${search ? `<div class="fq"><input id="fq" type="search" value="${esc(U.q)}" placeholder="${esc(B('શોધો', 'Search') + ': ' + B('નામ, રોલ', 'name, roll'))}" aria-label="${esc(B('શોધો', 'Search'))}" autocomplete="off" enterkeyhint="search"></div>` : ''}
  <div><label for="fbatch">${B('બેચ', 'Batch')}</label><select id="fbatch">${[['', B('બધા', 'All')]].concat(bs.map(b => [b, esc(b)])).map(([v, t]) => `<option value="${esc(v)}"${v === U.batch ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
  <div><label for="fsem">${B('સેમેસ્ટર', 'Semester')}</label><select id="fsem">${[['', B('બધા', 'All')]].concat(ss.map(b => [b, esc(b)])).map(([v, t]) => `<option value="${esc(v)}"${v === U.sem ? ' selected' : ''}>${t}</option>`).join('')}</select></div>${extra || ''}</div>`;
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
  <div class="ib" id="ib-students-${i}"><div class="ibt"><button type="button" class="btn sm" data-act="stOpen" data-s="${esc(s.id)}">${icon('user')} ${B('વિગત', 'Details')}</button><button type="button" class="btn sm danger" data-act="stDel" data-i="${i}">${icon('trash')} ${B('કાઢી નાખો', 'Delete')}</button></div>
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
  (ED.priv.students.length >= MAXSTUD ? `<p class="muted">${B('મહત્તમ સંખ્યા પહોંચી ગઈ', 'Maximum number reached')} (${MAXSTUD})</p>` : `<button type="button" class="btn pri block" data-act="stAdd">${icon('plus')} ${B('ઉમેરો', 'Add')}: ${B('તાલીમાર્થી', 'Trainee')}</button><button type="button" class="btn block mt" data-act="bkOpen">${icon('file')} ${B('યાદી પેસ્ટ કરો', 'Paste a list')}</button>`) +
  `<div class="mt"></div>` + filterBar(true) + `<div id="tlist">${trList()}</div>`;
ACT.stAdd = () => {
  const a = ED.priv.students; if (a.length >= MAXSTUD) return;
  a.forEach(x => ED.cs.set(x, false)); const last = a[a.length - 1];
  const s = { id: newId('s'), roll: '', enrol: '', name: { gu: '', en: '' }, batch: ED.ui.batch || (last ? last.batch : ''), sem: ED.ui.sem || (last ? last.sem : ''), methods: '', active: true };
  ED.cs.set(s, true); a.push(s); ED.ui.q = ''; ED.focus = `priv.students.${a.length - 1}.roll`; edMark(); rerender();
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
  undoToast(`${nm} — ${B('કાઢી નાખ્યો', 'deleted')}`, () => {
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
function attRow(s) {
  const m = dayOf()[s.id], nm = stName(s), sub = [s.roll, s.batch, s.sem ? B('સેમ', 'Sem') + ' ' + s.sem : ''].filter(Boolean).join(' · ');
  return `<div class="arow" data-sid="${esc(s.id)}"><button type="button" class="an" data-act="attCycle" data-s="${esc(s.id)}" aria-label="${esc(nm + ' — ' + B('દબાવો: P → A → L', 'tap: P → A → L'))}">${esc(nm)}${sub ? `<small>${esc(sub)}</small>` : ''}</button><div class="ap" role="group" aria-label="${esc(nm)}">${['P', 'A', 'L'].map(v => `<button type="button" class="pa ${v.toLowerCase()}" data-act="att" data-s="${esc(s.id)}" data-v="${v}" aria-pressed="${m === v}" aria-label="${esc(B(MK[v][0], MK[v][1]) + ' — ' + nm)}">${v}</button>`).join('')}</div></div>`;
}
/* live counts: Present / Absent / Leave / Not marked */
function attCounts(rows) {
  const d = dayOf(), c = { P: 0, A: 0, L: 0 }; rows.forEach(s => { if (d[s.id]) c[d[s.id]]++; });
  const cell = (k, n, g, e) => k === 'n' && n > 0 && rows.length ? `<button type="button" class="ac n" data-c="n" data-act="attNext" aria-label="${esc(B('પછીનું બાકી નામ બતાવો', 'Jump to the next unmarked name') + ' — ' + n)}"><b>${n}</b><span>${g}<br>${e} ↓</span></button>` : `<div class="ac ${k}" data-c="${k}"><b>${n}</b><span>${g}<br>${e}</span></div>`;
  return `<div class="acounts" id="attc">${cell('p', c.P, 'હાજર', 'Present')}${cell('a', c.A, 'ગેરહાજર', 'Absent')}${cell('l', c.L, 'રજા', 'Leave')}${cell('n', rows.length - c.P - c.A - c.L, 'બાકી', 'Not marked')}</div>`;
}
function attStats(s) {
  let p = 0, a = 0, l = 0; for (const d in ED.priv.attendance) { const m = ED.priv.attendance[d][s.id]; if (m === 'P') p++; else if (m === 'A') a++; else if (m === 'L') l++; }
  const t = p + a + l; return { p, a, l, t, pc: t ? Math.round(p / t * 1000) / 10 : null };
}
const daysRecorded = () => Object.keys(ED.priv.attendance).filter(d => Object.keys(ED.priv.attendance[d]).length).length;
function attList() {
  const rows = visRows();
  if (ED.ui.attSum) {
    const n = daysRecorded(), sm = ED.ui.sm || ED.attDate.slice(0, 7);
    return `<div class="toolrow"><button type="button" class="btn" data-act="attSumT">${B('← હાજરી લો', '← Take attendance')}</button><button type="button" class="btn pri" data-act="attCsv">${icon('file')} ${B('CSV ડાઉનલોડ', 'Download CSV')}</button></div>
    <div class="card"><div class="f mb0"><label for="sumMonth">${B('માસિક રિપોર્ટ — મહિનો', 'Monthly report — month')}</label><input id="sumMonth" type="month" value="${esc(sm)}"></div><button type="button" class="btn block mt" data-act="attPrint">${icon('file')} ${B('માસિક હાજરી છાપો / PDF', 'Print monthly attendance / PDF')}</button></div>
    <div class="card warn" role="note"><p class="mb0 small">${B('B.Ed માં ઓછામાં ઓછી 80% હાજરી જરૂરી છે (શાળા ઇન્ટર્નશિપમાં 90%) — ચકાસો', 'B.Ed requires at least 80% attendance (90% for school internship) — verify')}.<br><span class="muted">${B('ટકા = હાજર (P) ÷ નોંધાયેલા દિવસો (P+A+L). રજા (L) હાજરી ગણાતી નથી.', 'Percent = present (P) ÷ recorded days (P+A+L). Leave (L) is not counted as present.')}</span></p></div>
    <p class="cnt">${B('નોંધાયેલા દિવસો', 'Days recorded')}: <b>${n}</b></p>` +
      (rows.length ? rows.map(s => { const x = attStats(s), low = x.pc !== null && x.pc < 80; return `<button type="button" class="srow btnlike${low ? ' low' : ''}" data-srow="${esc(s.id)}" data-act="stOpen" data-s="${esc(s.id)}"><span class="top"><b>${esc(stName(s))}</b><span class="pc">${x.pc === null ? '—' : pctTxt(x.pc) + '%'}</span></span><span class="bar${low ? ' bad' : ''}" aria-hidden="true"><i style="width:${x.pc || 0}%"></i></span><span class="sub">${x.t ? `P ${x.p} · A ${x.a} · L ${x.l} · ${B('કુલ', 'Total')} ${x.t}` : B('હજી હાજરી નોંધાઈ નથી', 'No attendance recorded yet')}${low ? ` <span class="chip bad">${B('80% થી ઓછી', 'Below 80%')}</span>` : ''}</span></button>`; }).join('') : `<div class="empty">${B('કોઈ તાલીમાર્થી નથી', 'No trainees')}</div>`);
  }
  const tools = `<div class="toolrow mt"><button type="button" class="btn" data-act="attShare">${icon('ext')} ${B('WhatsApp પર મોકલો', 'Share')}</button><button type="button" class="btn" data-act="attSumT">${icon('book')} ${B('સારાંશ (%)', 'Summary (%)')}</button><button type="button" class="btn ghost" data-act="attClear">${icon('x')} ${B('ભૂંસો', 'Clear')}</button></div>`;
  return attCounts(rows) + `<div class="qrow"><button type="button" class="btn pri" data-act="attAll">${icon('check')} ${B('બધા હાજર', 'All present')}</button><button type="button" class="btn" data-act="attRollT" aria-expanded="${!!ED.ui.rollOpen}" aria-controls="rollbox"># ${B('રોલ નં.', 'Roll no.')}</button></div>${ED.ui.rollOpen ? rollBox() : ''}<p class="legend">${B('પછી ગેરહાજરના નામ દબાવો: P → A → L', 'Then tap absentees’ names: P → A → L')}</p>` +
    (rows.length ? '<div class="agrid">' + rows.map(attRow).join('') + '</div>' + tools : `<div class="empty">${ED.priv.students.length ? B('આ પસંદગીમાં કોઈ સક્રિય તાલીમાર્થી નથી', 'No active trainees for this selection') : B('પહેલાં “તાલીમાર્થીઓ” વિભાગમાં તાલીમાર્થી ઉમેરો', 'First add trainees in the “Trainees” tab')}</div>`);
}
/* absentees by roll number: type "7, 23 41" -> those become Absent (and, when nobody is marked yet, everyone else Present) */
const rollBox = () => `<div class="rollbox" id="rollbox"><label for="rollabs" class="sr">${B('ગેરહાજર રોલ નંબર', 'Absent roll numbers')}</label><div class="row"><input id="rollabs" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" placeholder="${esc(B('ગેરહાજર રોલ નં. દા.ત. 7, 23, 41', 'Absent roll nos. e.g. 7, 23, 41'))}"><button type="button" class="btn pri" data-act="attRollGo">${B('લાગુ કરો', 'Apply')}</button></div><p>${B('રોલ નંબર અલ્પવિરામ કે જગ્યાથી જુદા કરો. હજી કોઈ નિશાન ન હોય તો બાકીના બધા હાજર થશે.', 'Separate roll numbers with commas or spaces. If nothing is marked yet, everyone else becomes Present.')}</p><div id="rollmsg" class="ferr" role="status"></div></div>`;
const rollKey = r => { const t = toAscii(String(r)).trim().toLowerCase(); return /^\d+$/.test(t) ? String(+t) : t; };
ACT.attRollT = () => { ED.ui.rollOpen = !ED.ui.rollOpen; refreshList(); if (ED.ui.rollOpen) setTimeout(() => { const i = $('#rollabs'); if (i) i.focus(); }, 0); };
ACT.attRollGo = () => {
  const inp = $('#rollabs'), msg = $('#rollmsg'); if (!inp) return;
  const want = toAscii(inp.value).split(/[\s,;.\u0964]+/).filter(Boolean); if (!want.length) { if (msg) msg.textContent = B('રોલ નંબર લખો', 'Type at least one roll number'); inp.focus(); return; }
  const rows = visRows(), byRoll = new Map(); rows.forEach(s => { const k = rollKey(s.roll); if (k && !byRoll.has(k)) byRoll.set(k, s); });
  const hit = [], miss = []; want.forEach(w => { const s = byRoll.get(rollKey(w)); if (s) { if (!hit.includes(s)) hit.push(s); } else miss.push(w); });
  if (!hit.length) { if (msg) msg.textContent = B('આ રોલ નંબર મળ્યા નથી: ', 'No trainee has these roll numbers: ') + miss.join(', '); inp.focus(); return; }
  const day = ED.priv.attendance[ED.attDate], before = day ? Object.assign({}, day) : null, fresh = !rows.some(s => (dayOf()[s.id]));
  if (fresh) rows.forEach(s => setMark(s.id, 'P'));
  hit.forEach(s => { if (dayOf()[s.id] !== 'A') setMark(s.id, 'A'); });
  ED.ui.rollOpen = miss.length > 0; edMark(); refreshList(); stripDot();
  const m2 = $('#rollmsg'); if (m2 && miss.length) { m2.textContent = B('મળ્યા નથી: ', 'Not found: ') + miss.join(', '); const i2 = $('#rollabs'); if (i2) i2.value = miss.join(', '); }
  undoToast(`${B('ગેરહાજર', 'Absent')}: ${hit.length}${fresh ? ' · ' + B('બાકી બધા હાજર', 'rest present') : ''}`, () => { if (before) ED.priv.attendance[ED.attDate] = before; else delete ED.priv.attendance[ED.attDate]; edMark(); refreshList(); stripDot(); });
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
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) { if (dayDate(d).getDay() === 0) w.push(B('આ રવિવાર છે', 'This is a Sunday')); if (d > today()) w.push(B('આ ભવિષ્યની તારીખ છે', 'This date is in the future')); }
  return w.length ? `<div class="attwarn" role="alert">⚠ ${w.join(' · ')}</div>` : '';
}
function attTop() {
  const ym = ED.ui.cal || ED.attDate.slice(0, 7), [Y, M] = ym.split('-').map(Number), n = new Date(Y, M, 0).getDate(), ids = new Set(visRows().map(s => s.id)), wd = WD[SES.lang === 'en' ? 'en' : 'gu'], t = today();
  let days = '';
  for (let k = 1; k <= n; k++) {
    const d = ym + '-' + String(k).padStart(2, '0'), rec = Object.keys(ED.priv.attendance[d] || {}).some(x => ids.has(x)), w = dayDate(d).getDay();
    days += `<button type="button" class="dy${w === 0 ? ' sun' : ''}${d === t ? ' now' : ''}" data-act="attDay" data-d="${d}" aria-pressed="${d === ED.attDate}" aria-label="${esc(fmtDate(d) + (rec ? ' ✓' : ''))}"><small>${wd[w]}</small><b>${k}</b>${rec ? '<i class="dt" data-rec="1"></i>' : '<i class="dt" style="visibility:hidden"></i>'}</button>`;
  }
  return `<div class="f"><label for="attdate" class="datelab">${B('તારીખ', 'Date')}</label><div class="datebar"><button type="button" class="btn" data-act="attStep" data-n="-1" aria-label="${esc(B('આગલો દિવસ', 'Previous day'))}">‹</button><input id="attdate" type="date" value="${esc(ED.attDate)}"><button type="button" class="btn" data-act="attStep" data-n="1" aria-label="${esc(B('પછીનો દિવસ', 'Next day'))}">›</button></div></div>${attWarn()}
  <div class="calh"><button type="button" class="btn sm" data-act="attMon" data-n="-1" aria-label="${esc(B('પાછલો મહિનો', 'Previous month'))}">‹</button><b>${esc(monthTitle(ym))}</b><button type="button" class="btn sm" data-act="attMon" data-n="1" aria-label="${esc(B('આવતો મહિનો', 'Next month'))}">›</button></div><div class="strip" id="strip">${days}</div>`;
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
  if (before && Object.keys(before).some(k => before[k] !== 'P')) undoToast(B('બધા હાજર કર્યા', 'Marked everyone present'), () => { ED.priv.attendance[ED.attDate] = before; if (!Object.keys(before).length) delete ED.priv.attendance[ED.attDate]; edMark(); refreshList(); stripDot(); });
};
ACT.attClear = () => {
  const rows = visRows(), d = dayOf(), go = () => { rows.forEach(s => { if (dayOf()[s.id]) setMark(s.id, ''); }); edMark(); refreshList(); stripDot(); };
  if (rows.some(s => d[s.id])) confirmDlg(B('નિશાન ભૂંસવા?', 'Clear marks?'), B('આ તારીખના દેખાતા બધા નિશાન ભૂંસાઈ જશે. સાચવો ત્યાં સુધી ફેરફાર થતો નથી.', 'All marks shown for this date will be cleared. Nothing changes until you press Save.'), B('ભૂંસો', 'Clear'), go, null, true); else go();
};
ACT.attSumT = () => { ED.ui.attSum = !ED.ui.attSum; refreshList(); window.scrollTo({ top: 0, behavior: 'instant' }); };
/* changing the date (input, arrows, strip) always goes through here */
function attGo(v) {
  if (v === ED.attDate) { attTopRefresh(); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { attTopRefresh(); return; }
  if (!dirtyOf().priv) { attApply(v); return; }
  ED.pendDate = v;
  openDlg(B('ફેરફારો સાચવ્યા નથી', 'Unsaved changes'), `<p>${B('તમે તારીખ બદલી રહ્યા છો, પણ હાજરી/ગુણના ફેરફારો સાચવ્યા નથી. પહેલાં સાચવવા છે?', 'You are changing the date, but your attendance/marks changes are not saved. Save first?')}</p>`,
    `<button class="btn ghost" data-act="attDateNo">${B('રદ કરો', 'Cancel')}</button><button class="btn" data-act="attDateGo">${B('સાચવ્યા વિના બદલો', 'Change without saving')}</button><button class="btn pri" data-act="attDateSave">${B('સાચવો અને બદલો', 'Save and change')}</button>`,
    { onClose: () => attTopRefresh() });
}
function attApply(v) { ED.attDate = v; ED.ui.cal = v.slice(0, 7); attTopRefresh(); refreshList(); }
const attDateChange = el => attGo(el.value);
ACT.attStep = el => attGo(addDays(ED.attDate, +el.dataset.n));
ACT.attDay = el => attGo(el.dataset.d);
ACT.attMon = el => { const [Y, M] = (ED.ui.cal || ED.attDate.slice(0, 7)).split('-').map(Number), x = new Date(Y, M - 1 + +el.dataset.n, 1); ED.ui.cal = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); attTopRefresh(); const st = $('#strip'); if (st) st.scrollLeft = 0; };
ACT.attDateNo = () => closeDlg();
ACT.attDateGo = () => { const d = ED.pendDate; closeDlg(); attApply(d); };
ACT.attDateSave = async () => { const d = ED.pendDate; closeDlg(); if (await ACT.edSave()) attApply(d); };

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
const mkPct = (ex, sid) => { const n = markVal(ex, sid); return n === null || !ex.max ? '' : pctTxt(n / ex.max * 100) + '%'; };
/* rows for the marks screen / share / print: by roll (default) or by marks, highest first, not-entered last */
function mkRows(ex) {
  const r = visRows(); if (ED.ui.mkSort !== 'marks') return r;
  return r.map((s, i) => [s, i]).sort((a, b) => { const x = markVal(ex, a[0].id), y = markVal(ex, b[0].id); return (x === null) - (y === null) || (y || 0) - (x || 0) || a[1] - b[1]; }).map(x => x[0]);
}
function mkStatsHtml(ex, rows) {
  const v = rows.map(s => markVal(ex, s.id)).filter(n => n !== null), k = (id, val, l) => id === 'n' && v.length < rows.length ? `<button type="button" class="kpi n mkbtn" data-st="n" data-act="mkNext" aria-label="${esc(B('પછીનો ખાલી ગુણ', 'Jump to the next empty mark'))}"><div class="v">${val}</div><div class="l">${l} ↓</div></button>` : `<div class="kpi" data-st="${id}"><div class="v">${val}</div><div class="l">${l}</div></div>`;
  return `<div class="stats" id="mkstats">${k('avg', v.length ? f2(v.reduce((a, b) => a + b, 0) / v.length) : '—', B('સરેરાશ', 'Average'))}${k('max', v.length ? f2(Math.max(...v)) : '—', B('સૌથી વધુ', 'Highest'))}${k('min', v.length ? f2(Math.min(...v)) : '—', B('સૌથી ઓછા', 'Lowest'))}${k('n', `${v.length}/${rows.length}`, B('ગુણ લખાયા', 'Entered'))}</div>`;
}
function mkRow(ex, s) {
  const key = ex.id + ':' + s.id, raw = key in ED.bad ? ED.bad[key] : (ex.marks[s.id] != null ? String(ex.marks[s.id]) : ''), err = markErr(ex, s.id), nm = stName(s);
  return `<div class="mrow${err ? ' bad' : ''}" data-row="${esc(s.id)}"><button type="button" class="an" data-act="stOpen" data-s="${esc(s.id)}">${esc(nm)}${s.roll ? `<small>${esc(s.roll)}</small>` : ''}</button><input class="mv" data-m="mark" data-s="${esc(s.id)}" type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${esc(raw)}" aria-label="${esc(nm)}"${err ? ' aria-invalid="true"' : ''}><span class="of" data-of>/ ${ex.max}<b class="mpc" data-pc>${esc(mkPct(ex, s.id))}</b></span><div class="merr" data-merr="${esc(s.id)}" role="alert">${err}</div></div>`;
}
function mkList() {
  const ex = curExam(); if (!ex) return '';
  const rows = visRows(), srt = mkRows(ex);
  return mkStatsHtml(ex, rows) +
    (rows.length ? srt.map(s => mkRow(ex, s)).join('') : `<div class="empty">${ED.priv.students.length ? B('આ પસંદગીમાં કોઈ સક્રિય તાલીમાર્થી નથી', 'No active trainees for this selection') : B('પહેલાં “તાલીમાર્થીઓ” વિભાગમાં તાલીમાર્થી ઉમેરો', 'First add trainees in the “Trainees” tab')}</div>`) +
    `<div class="toolrow mt"><button type="button" class="btn" data-act="mkShare">${icon('ext')} ${B('WhatsApp પર મોકલો', 'Share')}</button><button type="button" class="btn" data-act="mkPrint">${icon('file')} ${B('છાપો / PDF', 'Print / PDF')}</button><button type="button" class="btn" data-act="mkCsv">${icon('file')} ${B('CSV ડાઉનલોડ', 'Download CSV')}</button></div>`;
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
  const a = ED.priv.exams, ex = curExam(), canNew = a.length < MAXEXAM;
  const newBtn = ex ? `<button type="button" class="btn" data-act="exNewT" aria-expanded="${!!ED.ui.newExam}">${icon('plus')} ${B('નવી', 'New')}</button>` : `<button type="button" class="btn pri block" data-act="exNewT">${icon('plus')} ${B('નવી પરીક્ષા', 'New exam')}</button>`;
  const sortSel = `<div><label for="mksort">${B('ક્રમ', 'Sort')}</label><select id="mksort"><option value="roll"${ED.ui.mkSort !== 'marks' ? ' selected' : ''}>${B('રોલ', 'Roll')}</option><option value="marks"${ED.ui.mkSort === 'marks' ? ' selected' : ''}>${B('ગુણ ↓', 'Marks ↓')}</option></select></div>`;
  return help('પહેલાં “નવી પરીક્ષા” બનાવો (નામ, તારીખ, કુલ ગુણ). પછી પરીક્ષા પસંદ કરી દરેક તાલીમાર્થીના ગુણ લખો. કુલ ગુણથી વધુ ગુણ સાચવી શકાશે નહીં.', 'First create a “New exam” (name, date, max marks). Then pick the exam and enter each trainee’s marks. Marks above the maximum cannot be saved.') +
    (ex ? `<div class="newrow"><div class="f"><label for="examsel" class="sr">${B('પરીક્ષા પસંદ કરો', 'Choose exam')}</label><select id="examsel">${a.map(e => `<option value="${esc(e.id)}"${e === ex ? ' selected' : ''}>${esc(exPrev(e) + (e.date ? ' · ' + e.date : '') + ' (' + e.max + ')')}</option>`).join('')}</select></div>${canNew && !ED.ui.newExam ? newBtn : ''}</div>` : '') +
    (ED.ui.newExam ? newExamForm() : (!ex && canNew ? newBtn : '')) +
    (ex ? `${exCard(ex)}${filterBar(false, sortSel)}<div id="tlist">${mkList()}</div>${lockNote()}` : `<p class="muted mt">${B('હજી કોઈ પરીક્ષા નથી', 'No exams yet')}</p>${lockNote()}`);
};
ACT.mkNext = () => {
  const inp = [...document.querySelectorAll('.mrow .mv')].filter(i => i.value.trim() === ''); if (!inp.length) return;
  const mid = innerHeight * .4, nx = inp.find(i => i.closest('.mrow').getBoundingClientRect().top > mid + 4) || inp[0];
  nx.scrollIntoView({ block: 'center' }); nx.focus({ preventScroll: true }); const r = nx.closest('.mrow'); r.classList.remove('hl'); void r.offsetWidth; r.classList.add('hl');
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
/* delete exam: an exam that has marks still asks first; either way an 8-second Undo brings it back */
function doDelExam(ex) {
  const i = ED.priv.exams.indexOf(ex); if (i < 0) return; const bad = {};
  Object.keys(ED.bad).forEach(k => { if (k.startsWith(ex.id + ':')) { bad[k] = ED.bad[k]; delete ED.bad[k]; } });
  ED.priv.exams.splice(i, 1); ED.examId = ''; edMark(); rerender();
  undoToast(`${exPrev(ex)} — ${B('કાઢી નાખી', 'deleted')}`, () => { ED.priv.exams.splice(Math.min(i, ED.priv.exams.length), 0, ex); Object.assign(ED.bad, bad); ED.examId = ex.id; edMark(); rerender(); });
}
ACT.exDel = () => {
  const ex = curExam(); if (!ex) return;
  if (Object.keys(ex.marks).length) confirmDlg(B('પરીક્ષા કાઢી નાખવી?', 'Delete this exam?'), `${exPrev(ex)} — ${B('તેના બધા ગુણ કાઢી નખાશે. સાચવો ત્યાં સુધી ફેરફાર થતો નથી.', 'All its marks are removed. Nothing changes until you press Save.')}`, B('કાઢી નાખો', 'Delete'), () => doDelExam(ex), null, true); else doDelExam(ex);
};
ACT.mkCsv = () => {
  const ex = curExam(); if (!ex) return; const rows = mkRows(ex);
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
  const pc = row && row.querySelector('[data-pc]'); if (pc) pc.textContent = mkPct(ex, sid);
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
document.addEventListener('input', e => { const el = e.target; if (!el || !el.matches) return; if (el.id === 'fq') { ED.ui.q = el.value; refreshList(); } else if (/^bk_/.test(el.id)) bkPreview(); else if (el.matches('[data-m]')) numInput(el); });
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.id) return;
  if (el.id === 'fbatch') { ED.ui.batch = el.value; saveFilter(); refreshList(); attTopRefresh(); } else if (el.id === 'fsem') { ED.ui.sem = el.value; saveFilter(); refreshList(); attTopRefresh(); }
  else if (el.id === 'mksort') { ED.ui.mkSort = el.value === 'marks' ? 'marks' : 'roll'; refreshList(); } else if (el.id === 'sumMonth') { if (/^\d{4}-\d{2}$/.test(el.value)) ED.ui.sm = el.value; }
  else if (el.id === 'examsel') { ED.examId = el.value; rerender(); } else if (el.id === 'attdate') attDateChange(el);
});
