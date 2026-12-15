/* ===== PROFESSOR PHONE WORKFLOW: Today home, trainee detail, bulk add, share/print, local drafts, undo, offline notes.
   Everything is computed from the private data already loaded (ED.priv); nothing here talks to a new API. Every value goes through esc(). ===== */
const OFFMSG = () => B('ઇન્ટરનેટ નથી — ડ્રાફ્ટ ફોનમાં સાચવ્યો', 'No internet — draft kept on this phone');
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { } };
const enDate = d => dayDate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/* ---- remember the last tab (2 hours) and the batch / semester filter on this device ---- */
const TABKEY = () => 'sds.prof.tab.' + (ED.user || '');
const FILTKEY = () => 'sds.prof.filter.' + (ED.user || '');
function rememberTab() { lsSet(TABKEY(), JSON.stringify({ t: ED.tab, at: Date.now() })); }
function lastTab() { try { const o = JSON.parse(lsGet(TABKEY()) || 'null'); if (o && Date.now() - o.at < 2 * 3600e3 && tabsFor(ED.role).some(t => t[0] === o.t)) return o.t; } catch (e) { } return ''; }
function saveFilter() { lsSet(FILTKEY(), JSON.stringify({ b: ED.ui.batch, s: ED.ui.sem })); }
function restoreFilter() {
  try { const o = JSON.parse(lsGet(FILTKEY()) || 'null'), st = ED.priv.students; if (!o) return; if (!o.b || st.some(s => s.batch === o.b)) ED.ui.batch = o.b || ''; if (!o.s || st.some(s => s.sem === o.s) || /^[1-4]$/.test(o.s)) ED.ui.sem = o.s || ''; } catch (e) { }
}

/* ---- undo toast (8 seconds) ---- */
let UNDO = null;
function clearUndo() { if (!UNDO) return; clearTimeout(UNDO.tm); const t = UNDO.t; UNDO = null; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }
function undoToast(msg, fn) {
  clearUndo(); const t = document.createElement('div'); t.className = 'toast undo';
  const sp = document.createElement('span'); sp.textContent = msg;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.dataset.act = 'undo'; b.textContent = B('પાછું લાવો', 'Undo');
  t.append(sp, b); $('#toasts').appendChild(t); UNDO = { fn, t, tm: setTimeout(clearUndo, 8000) };
}
ACT.undo = () => { const u = UNDO; if (!u) return; clearUndo(); u.fn(); };

/* ---- share (WhatsApp via the phone's share sheet; falls back to copying the text) and print ---- */
async function shareText(text) {
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  let done = false;
  try { await navigator.clipboard.writeText(text); done = true; } catch (e) { }
  if (!done) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0;left:0;top:0'; document.body.appendChild(t); t.focus(); t.select(); try { done = document.execCommand('copy'); } catch (e) { } t.remove(); }
  toast(done ? B('કૉપી કર્યું — WhatsApp માં પેસ્ટ કરો', 'Copied — paste it in WhatsApp') : B('કૉપી ન થયું', 'Could not copy'), done ? 'ok' : 'bad');
}
const COLLEGE = () => 'શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ, મુન્દ્રા · Shree S. D. Shethia College of Education, Mundra';
/* print view: an in-page sheet (no popup, so Android Chrome cannot block it); window.print() offers "Save as PDF" */
function removePv() { const p = $('#pv'); if (p) p.remove(); document.body.classList.remove('pv-on'); }
function printSheet(html, landscape) {
  removePv(); const d = document.createElement('div'); d.id = 'pv'; d.className = 'pv';
  d.innerHTML = `<div class="pv-bar"><button type="button" class="btn" data-act="pvClose">← ${B('બંધ કરો', 'Close')}</button><button type="button" class="btn pri" data-act="pvPrint">${icon('file')} ${B('છાપો', 'Print / PDF')}</button></div>${landscape ? '<style>@page{size:A4 landscape;margin:10mm}</style>' : '<style>@page{size:A4;margin:12mm}</style>'}<div class="pv-page"><h1>${esc(COLLEGE())}</h1>${html}</div>`;
  document.body.appendChild(d); document.body.classList.add('pv-on'); viewPush(); d.querySelector('.pv-bar').scrollIntoView();
  setTimeout(() => { try { window.print(); } catch (e) { } }, 250);
}
ACT.pvPrint = () => { try { window.print(); } catch (e) { } };
ACT.pvClose = () => { removePv(); viewPop(); };
const nm2 = s => [s.name.gu, s.name.en].filter(Boolean).join(' / ') || s.roll;

/* ---- history state: the Android back button closes the trainee screen / print sheet instead of leaving the page ---- */
const VIEW = { pushed: 0, swallow: 0 };
function viewPush() { try { history.pushState({ sdsView: 1 }, '', location.href); VIEW.pushed++; } catch (e) { } }
function viewPop() { if (VIEW.pushed > 0) { VIEW.pushed--; VIEW.swallow++; try { history.back(); } catch (e) { VIEW.swallow--; } } }
window.addEventListener('popstate', () => {
  if (VIEW.swallow > 0) { VIEW.swallow--; return; }
  if (VIEW.pushed > 0) VIEW.pushed--;
  if ($('#pv')) { removePv(); return; }
  if (ED.ui && ED.ui.det) { ED.ui.det = ''; render(); window.scrollTo(0, ED.ui.detY || 0); }
});

/* ---- Today ---- */
const gName = () => (ED.profile && T(ED.profile.name)) || (ED.role === 'admin' ? ED.user : '') || '';
function groupsToday() {
  const m = new Map(), day = ED.priv.attendance[today()] || {};
  ED.priv.students.filter(s => s.active).forEach(s => { const k = s.batch + '|' + s.sem; if (!m.has(k)) m.set(k, { batch: s.batch, sem: s.sem, n: 0, marked: 0, p: 0 }); const g = m.get(k); g.n++; if (day[s.id]) { g.marked++; if (day[s.id] === 'P') g.p++; } });
  return [...m.values()].sort((a, b) => a.batch.localeCompare(b.batch, undefined, { numeric: true }) || a.sem.localeCompare(b.sem, undefined, { numeric: true }));
}
const grpLabel = g => [g.batch || B('બેચ વગર', 'No batch'), g.sem ? B('સેમ', 'Sem') + ' ' + g.sem : ''].filter(Boolean).join(' · ');
function lowList() { return ED.priv.students.filter(s => s.active).map(s => ({ s, x: attStats(s) })).filter(o => o.x.pc !== null && o.x.pc < 80).sort((a, b) => a.x.pc - b.x.pc); }
function pendingExams() {
  const act = ED.priv.students.filter(s => s.active);
  return ED.priv.exams.map(e => ({ e, n: act.filter(s => markVal(e, s.id) === null).length })).filter(o => o.n > 0 && act.length).sort((a, b) => (b.e.date || '').localeCompare(a.e.date || ''));
}
SEC.today = () => {
  const now = new Date(), nm = gName(), gs = groupsToday(), lows = lowList(), pe = pendingExams();
  const dateGu = now.toLocaleDateString('gu-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), dateEn = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hello = `<section class="card tint tdhello"><h2>${B('નમસ્તે', 'Hello')}${nm ? ', ' + esc(nm) : ''}</h2><p class="mb0" id="tdate"><b>${esc(dateGu)}</b><br><span class="muted">${esc(dateEn)}</span></p></section>`;
  const att = `<section class="card" id="tdatt"><h3>${icon('check')} ${B('આજની હાજરી', 'Today’s attendance')}</h3>` + (gs.length ? gs.map(g => g.marked ? `<div class="tdg ok" data-grp="${esc(g.batch + '|' + g.sem)}"><div><b>${esc(grpLabel(g))}</b><br><span class="tdtaken">${B(`હાજરી લીધી ✓ ${g.p}/${g.n}`, `Attendance taken ✓ ${g.p}/${g.n}`)}</span>${g.marked < g.n ? ` <span class="chip warn">${g.n - g.marked} ${B('બાકી', 'not marked')}</span>` : ''}</div><button type="button" class="btn" data-act="todayTake" data-b="${esc(g.batch)}" data-s="${esc(g.sem)}">${B('જુઓ / સુધારો', 'View / edit')}</button></div>` : `<div class="tdg" data-grp="${esc(g.batch + '|' + g.sem)}"><b>${esc(grpLabel(g))}</b> <span class="muted">· ${g.n} ${B('તાલીમાર્થી', 'trainees')}</span><button type="button" class="btn pri block" data-act="todayTake" data-b="${esc(g.batch)}" data-s="${esc(g.sem)}">${icon('check')} ${B('હાજરી લો', 'Take attendance')}</button></div>`).join('') : `<p class="muted mb0">${B('હજી કોઈ સક્રિય તાલીમાર્થી નથી — નીચેથી ઉમેરો', 'No active trainees yet — add some below')}</p>`) + `</section>`;
  const al = `<section class="card ${lows.length ? 'bad' : ''}" id="tdlow"><h3>${icon('bell')} ${B('80% થી ઓછી હાજરી', 'Below 80% attendance')}</h3>` + (lows.length ? lows.slice(0, 8).map(o => `<button type="button" class="srow btnlike low" data-act="stOpen" data-s="${esc(o.s.id)}"><span class="top"><b>${esc(stName(o.s))}</b><span class="pc">${pctTxt(o.x.pc)}%</span></span><span class="sub">P ${o.x.p} · A ${o.x.a} · L ${o.x.l}</span></button>`).join('') + (lows.length > 8 ? `<p class="small muted mb0">+ ${lows.length - 8} ${B('વધુ — સારાંશમાં જુઓ', 'more — see the Summary')}</p>` : '') : `<p class="muted mb0">${daysRecorded() ? B('બધા 80% કે વધુ ✓', 'Everyone is at 80% or more ✓') : B('હજી હાજરી નોંધાઈ નથી', 'No attendance recorded yet')}</p>`) + `</section>`;
  const mk = `<section class="card ${pe.length ? 'warn' : ''}" id="tdmk"><h3>${icon('star')} ${B('બાકી ગુણ', 'Marks pending')}</h3>` + (pe.length ? pe.slice(0, 6).map(o => `<button type="button" class="srow btnlike" data-act="todayExam" data-x="${esc(o.e.id)}"><span class="top"><b>${esc(exPrev(o.e))}</b><span class="pc">${o.n}</span></span><span class="sub">${B(`${o.n} ગુણ બાકી`, `${o.n} marks pending`)}${o.e.date ? ' · ' + esc(o.e.date) : ''}</span></button>`).join('') : `<p class="muted mb0">${ED.priv.exams.length ? B('બધા ગુણ લખાઈ ગયા ✓', 'All marks are entered ✓') : B('હજી કોઈ પરીક્ષા નથી', 'No exams yet')}</p>`) + `</section>`;
  const q = `<section class="card" id="tdq"><div class="tdquick"><button type="button" class="btn" data-act="todayAdd">${icon('plus')} ${B('તાલીમાર્થી ઉમેરો', 'Add trainee')}</button><button type="button" class="btn" data-act="todayExamNew">${icon('plus')} ${B('નવી પરીક્ષા', 'New exam')}</button><button type="button" class="btn" data-act="todayMe">${icon('user')} ${B('મારી પ્રોફાઇલ', 'My profile')}</button></div></section>`;
  return hello + att + al + mk + q;
};
const goTab = t => { ED.tab = t; ED.ui.attSum = false; rememberTab(); render(); window.scrollTo({ top: 0, behavior: 'instant' }); };
ACT.todayTake = el => { ED.ui.batch = el.dataset.b || ''; ED.ui.sem = el.dataset.s || ''; saveFilter(); ED.attDate = today(); ED.ui.cal = ''; goTab('attendance'); };
ACT.todayExam = el => { ED.examId = el.dataset.x; ED.ui.batch = ED.ui.sem = ''; saveFilter(); goTab('marks'); };
ACT.todayAdd = () => { goTab('trainees'); ACT.stAdd(); };
ACT.todayExamNew = () => { ED.ui.newExam = true; goTab('marks'); setTimeout(() => { const i = $('#ex_gu'); if (i) { i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'center' }); } }, 0); };
ACT.todayMe = () => goTab('me');

/* ---- share / print: attendance ---- */
function attShareText() {
  const rows = visRows(), d = dayOf(), U = ED.ui, ab = rows.filter(s => d[s.id] === 'A'), p = rows.filter(s => d[s.id] === 'P').length, nm = rows.length - rows.filter(s => d[s.id]).length;
  const who = s => [s.roll, T(s.name)].filter(Boolean).join(' ');
  const lines = [`હાજરી / Attendance — ${enDate(ED.attDate)}`, `બેચ / Batch: ${U.batch || 'બધા / All'}${U.sem ? ' · સેમ / Sem ' + U.sem : ''}`, `હાજર / Present: ${p}/${rows.length}`];
  if (nm) lines.push(`બાકી / Not marked: ${nm}`);
  lines.push(ab.length ? `ગેરહાજર / Absent (${ab.length}):` : 'ગેરહાજર / Absent: કોઈ નહીં / None'); ab.forEach(s => lines.push(who(s)));
  return lines.join('\n');
}
ACT.attShare = () => shareText(attShareText());
ACT.attPrint = () => {
  const ym = ED.ui.sm || ED.attDate.slice(0, 7), days = Object.keys(ED.priv.attendance).filter(d => d.startsWith(ym) && Object.keys(ED.priv.attendance[d]).length).sort(), rows = visRows();
  const th = days.map(d => `<th>${+d.slice(8)}</th>`).join('');
  const body = rows.map(s => { let p = 0, t = 0; const cells = days.map(d => { const m = ED.priv.attendance[d][s.id] || ''; if (m) { t++; if (m === 'P') p++; } return `<td class="c ${m.toLowerCase()}">${m}</td>`; }).join(''); return `<tr><td>${esc(s.roll)}</td><td>${esc(nm2(s))}</td>${cells}<td class="c">${p}</td><td class="c">${t}</td><td class="c"><b>${t ? pctTxt(p / t * 100) + '%' : '—'}</b></td></tr>`; }).join('');
  printSheet(`<h2>${B('માસિક હાજરી રિપોર્ટ', 'Monthly attendance report')} — ${esc(monthTitle(ym))}</h2><p class="small">${B('બેચ', 'Batch')}: ${esc(ED.ui.batch || B('બધા', 'All'))}${ED.ui.sem ? ' · ' + B('સેમ', 'Sem') + ' ' + esc(ED.ui.sem) : ''} · ${B('નોંધાયેલા દિવસો', 'Days recorded')}: ${days.length} · P = ${B('હાજર', 'Present')}, A = ${B('ગેરહાજર', 'Absent')}, L = ${B('રજા', 'Leave')}</p>` +
    (days.length ? `<div class="tw"><table class="pt"><thead><tr><th>${B('રોલ', 'Roll')}</th><th>${B('નામ', 'Name')}</th>${th}<th>P</th><th>${B('કુલ', 'Total')}</th><th>%</th></tr></thead><tbody>${body}</tbody></table></div>` : `<p class="empty">${B('આ મહિનામાં હાજરી નોંધાઈ નથી', 'No attendance recorded this month')}</p>`), true);
};
/* ---- share / print: marks ---- */
function mkShareText() {
  const ex = curExam(); if (!ex) return ''; const v = visRows().map(s => markVal(ex, s.id)).filter(n => n !== null), n = visRows().length;
  return [`પરીક્ષા / Exam: ${T(ex.name)} (${ex.max})`, ex.date ? `તારીખ / Date: ${enDate(ex.date)}` : '', `સરેરાશ / Average: ${v.length ? f2(v.reduce((a, b) => a + b, 0) / v.length) : '—'}`, `સૌથી વધુ / Highest: ${v.length ? f2(Math.max(...v)) : '—'}`, `સૌથી ઓછા / Lowest: ${v.length ? f2(Math.min(...v)) : '—'}`, `ગુણ લખાયા / Entered: ${v.length}/${n}`].filter(Boolean).join('\n');
}
ACT.mkShare = () => { const t = mkShareText(); if (t) shareText(t); };
ACT.mkPrint = () => {
  const ex = curExam(); if (!ex) return; const rows = mkRows(ex), v = rows.map(s => markVal(ex, s.id)).filter(n => n !== null);
  const body = rows.map(s => { const n = markVal(ex, s.id); return `<tr><td>${esc(s.roll)}</td><td>${esc(nm2(s))}</td><td class="c">${n === null ? '' : esc(f2(n))}</td><td class="c">${esc(mkPct(ex, s.id))}</td></tr>`; }).join('');
  printSheet(`<h2>${esc(nm2({ name: ex.name, roll: '' }) || exPrev(ex))}</h2><p class="small">${B('તારીખ', 'Date')}: ${esc(ex.date ? enDate(ex.date) : '—')} · ${B('કુલ ગુણ', 'Max marks')}: ${esc(ex.max)}${ED.ui.batch ? ' · ' + B('બેચ', 'Batch') + ': ' + esc(ED.ui.batch) : ''}${ED.ui.sem ? ' · ' + B('સેમ', 'Sem') + ' ' + esc(ED.ui.sem) : ''}</p><table class="pt"><thead><tr><th>${B('રોલ', 'Roll')}</th><th>${B('નામ', 'Name')}</th><th>${B('ગુણ', 'Marks')}</th><th>%</th></tr></thead><tbody>${body}</tbody></table>` +
    (v.length ? `<p class="small">${B('સરેરાશ', 'Average')}: <b>${f2(v.reduce((a, b) => a + b, 0) / v.length)}</b> · ${B('સૌથી વધુ', 'Highest')}: <b>${f2(Math.max(...v))}</b> · ${B('સૌથી ઓછા', 'Lowest')}: <b>${f2(Math.min(...v))}</b> · ${B('ગુણ લખાયા', 'Entered')}: <b>${v.length}/${rows.length}</b></p>` : ''), false);
};

/* ---- trainee detail (own screen; Android back closes it) ---- */
function calGrid(sid, ym) {
  const [Y, M] = ym.split('-').map(Number), n = new Date(Y, M, 0).getDate(), first = new Date(Y, M - 1, 1).getDay(), wd = WD[SES.lang === 'en' ? 'en' : 'gu'];
  let h = wd.map(x => `<span class="ch">${x}</span>`).join(''); for (let i = 0; i < first; i++) h += '<span class="cd"></span>';
  for (let k = 1; k <= n; k++) { const d = ym + '-' + String(k).padStart(2, '0'), m = (ED.priv.attendance[d] || {})[sid] || ''; h += `<span class="cd ${m ? m.toLowerCase() : ''}" data-d="${d}" data-m="${m}">${k}</span>`; }
  return `<div class="calg" id="calg">${h}</div>`;
}
function detailView(id) {
  const s = ED.priv.students.find(x => x.id === id), x = attStats(s), low = x.pc !== null && x.pc < 80, ym = ED.ui.dm || today().slice(0, 7);
  const kv = (g, e, v) => v ? `<div class="kv"><span>${B(g, e)}</span><b>${esc(v)}</b></div>` : '';
  const exs = ED.priv.exams.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')), pcs = [];
  const mrows = exs.map(e => { const n = markVal(e, id), pc = n !== null && e.max ? Math.round(n / e.max * 1000) / 10 : null; if (pc !== null) pcs.push(pc); return `<div class="kv mk" data-ex="${esc(e.id)}"><span>${esc(exPrev(e))}${e.date ? `<small>${esc(e.date)}</small>` : ''}</span><b>${n === null ? '—' : esc(f2(n)) + ' / ' + esc(e.max)}${pc !== null ? ` <span class="chip">${pctTxt(pc)}%</span>` : ''}</b></div>`; }).join('');
  return `<div class="det" data-det="${esc(id)}"><div class="toolrow"><button type="button" class="btn" data-act="detBack">← ${B('પાછા', 'Back')}</button></div>
  <h1 class="dn">${esc(stName(s))}</h1><p class="muted">${esc([s.roll ? B('રોલ', 'Roll') + ' ' + s.roll : '', s.batch, s.sem ? B('સેમ', 'Sem') + ' ' + s.sem : '', s.active ? '' : B('નિષ્ક્રિય', 'Inactive')].filter(Boolean).join(' · '))}</p>
  <div class="toolrow"><button type="button" class="btn pri" data-act="detEdit" data-s="${esc(id)}">${icon('file')} ${B('ફેરફાર કરો', 'Edit')}</button><button type="button" class="btn danger" data-act="detDel" data-s="${esc(id)}">${icon('trash')} ${B('કાઢી નાખો', 'Delete')}</button></div>
  <section class="card ${low ? 'bad' : ''}" id="detatt"><h3>${icon('check')} ${B('હાજરી', 'Attendance')}</h3><div class="top detpc"><span class="pcbig${low ? ' low' : ''}" id="detpc">${x.pc === null ? '—' : pctTxt(x.pc) + '%'}</span><span class="small" id="detcnt">${x.t ? `P ${x.p} · A ${x.a} · L ${x.l} · ${B('કુલ', 'Total')} ${x.t}` : B('હજી હાજરી નોંધાઈ નથી', 'No attendance recorded yet')}${low ? ` <span class="chip bad">${B('80% થી ઓછી', 'Below 80%')}</span>` : ''}</span></div>
  <div class="calh"><button type="button" class="btn sm" data-act="detMon" data-n="-1" aria-label="${esc(B('પાછલો મહિનો', 'Previous month'))}">‹</button><b>${esc(monthTitle(ym))}</b><button type="button" class="btn sm" data-act="detMon" data-n="1" aria-label="${esc(B('આવતો મહિનો', 'Next month'))}">›</button></div>${calGrid(id, ym)}</section>
  <section class="card"><h3>${icon('star')} ${B('ગુણ', 'Marks')}</h3>${mrows || `<p class="muted mb0">${B('હજી કોઈ પરીક્ષા નથી', 'No exams yet')}</p>`}${pcs.length ? `<p class="small mb0 mt">${B('સરેરાશ', 'Average')}: <b id="detavg">${pctTxt(pcs.reduce((a, b) => a + b, 0) / pcs.length)}%</b></p>` : ''}</section>
  <section class="card"><h3>${B('વિગતો', 'Details')}</h3>${kv('રોલ નંબર', 'Roll no.', s.roll)}${kv('નામ (ગુજરાતી)', 'Name (Gujarati)', s.name.gu)}${kv('નામ (English)', 'Name (English)', s.name.en)}${kv('એનરોલમેન્ટ', 'Enrolment', s.enrol)}${kv('બેચ', 'Batch', s.batch)}${kv('સેમેસ્ટર', 'Semester', s.sem)}${kv('પદ્ધતિ વિષયો', 'Method subjects', s.methods)}</section></div>`;
}
function openDetail(id) {
  if (!ED.priv.students.some(x => x.id === id)) return; ED.ui.detY = window.scrollY; ED.ui.det = id; ED.ui.dm = ''; if (!VIEW.pushed) viewPush(); render(); window.scrollTo({ top: 0, behavior: 'instant' });
}
function closeDetail() { const y = ED.ui.detY || 0; ED.ui.det = ''; viewPop(); render(); window.scrollTo(0, y); }
ACT.stOpen = el => openDetail(el.dataset.s);
ACT.detBack = () => closeDetail();
ACT.detMon = el => { const [Y, M] = (ED.ui.dm || today().slice(0, 7)).split('-').map(Number), x = new Date(Y, M - 1 + +el.dataset.n, 1); ED.ui.dm = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); const y = window.scrollY; render(); window.scrollTo(0, y); };
ACT.detEdit = el => {
  const i = ED.priv.students.findIndex(x => x.id === el.dataset.s); if (i < 0) return; const s = ED.priv.students[i];
  ED.ui.det = ''; viewPop(); ED.ui.q = ''; if (!stMatch(s)) { ED.ui.batch = ED.ui.sem = ''; saveFilter(); } ED.priv.students.forEach(x => ED.cs.set(x, false)); ED.cs.set(s, true); ED.focus = `priv.students.${i}.roll`; ED.tab = 'trainees'; rememberTab(); render();
};
ACT.detDel = el => { ED.ui.det = ''; viewPop(); delTrainee(el.dataset.s); render(); window.scrollTo(0, ED.ui.detY || 0); };

/* ---- bulk add: "roll, Gujarati name, English name (optional)" per line; tab or comma ---- */
const GUJ = /[઀-૿]/;
function parseBulk(text, batch) {
  const have = new Set(ED.priv.students.filter(s => s.batch === batch).map(s => s.roll.trim().toLowerCase())), out = [];
  String(text).split(/\r?\n/).forEach((raw, i) => {
    const ln = raw.trim(); if (!ln) return;
    const parts = (ln.includes('\t') ? ln.split('\t') : ln.split(/[,;|،，]/)).map(x => x.trim()); while (parts.length > 2 && parts[parts.length - 1] === '') parts.pop();
    const r = { n: i + 1, raw: ln, st: 'ok', msg: '' }, roll = toAscii(parts[0] || '').trim();
    if (parts.length < 2 || !parts[1]) { r.st = 'bad'; r.msg = B('રોલ અને નામ બંને જોઈએ', 'roll and name are both needed'); }
    else if (parts.length > 3) { r.st = 'bad'; r.msg = B('વધુ પડતા ભાગ (ફક્ત રોલ, ગુજરાતી નામ, અંગ્રેજી નામ)', 'too many parts (only roll, Gujarati name, English name)'); }
    else if (!/^[A-Za-z0-9][A-Za-z0-9\-\/.]{0,19}$/.test(roll)) { r.st = 'bad'; r.msg = B('રોલ નંબર ખોટો', 'invalid roll number'); }
    else {
      let gu = parts[1], en = parts[2] || ''; if (!en && !GUJ.test(gu)) { en = gu; gu = ''; }
      if (gu.length > 120 || en.length > 120) { r.st = 'bad'; r.msg = B('નામ ખૂબ લાંબું', 'name too long'); }
      else { r.roll = roll; r.gu = gu; r.en = en; const k = roll.toLowerCase(); if (have.has(k)) { r.st = 'dup'; r.msg = B('આ બેચમાં આ રોલ પહેલેથી છે — છોડાશે', 'this roll is already in the batch — skipped'); } else have.add(k); }
    }
    out.push(r);
  });
  return out;
}
function bulkVals() { const g = id => { const e = $('#' + id); return e ? e.value : ''; }; return { text: g('bk_txt'), batch: g('bk_batch').trim().slice(0, 20), sem: g('bk_sem') }; }
function bkPreview() {
  const v = bulkVals(), rs = parseBulk(v.text, v.batch), ok = rs.filter(r => r.st === 'ok'), dup = rs.filter(r => r.st === 'dup'), bad = rs.filter(r => r.st === 'bad'), room = MAXSTUD - ED.priv.students.length;
  const box = $('#bk_prev'); if (!box) return;
  box.innerHTML = rs.length ? `<div class="chips" id="bk_sum">${chip(`${ok.length} ${B('ઉમેરાશે', 'will be added')}`, 'ok')}${dup.length ? chip(`${dup.length} ${B('ડુપ્લિકેટ', 'duplicate')}`, 'warn') : ''}${bad.length ? chip(`${bad.length} ${B('ભૂલ', 'error')}`, 'bad') : ''}</div>` + (ok.length > room ? `<div class="alert">${B(`ફક્ત ${Math.max(room, 0)} જગ્યા બાકી છે (મહત્તમ ${MAXSTUD})`, `Only ${Math.max(room, 0)} places left (maximum ${MAXSTUD})`)}</div>` : '') +
    `<ul class="bkl">${rs.map(r => `<li class="${r.st}"><b>${r.st === 'ok' ? '✓' : r.st === 'dup' ? '⚠' : '✗'}</b><span>${r.st === 'bad' ? `${B('લાઇન', 'Line')} ${r.n}: ${esc(r.msg)}<small>${esc(r.raw)}</small>` : `${esc(r.roll)} · ${esc(r.gu || r.en)}${r.gu && r.en ? ' · ' + esc(r.en) : ''}${r.st === 'dup' ? `<small>${B('લાઇન', 'Line')} ${r.n}: ${esc(r.msg)}</small>` : ''}`}</span></li>`).join('')}</ul>` : '';
  const go = $('#bk_go'); if (go) { go.disabled = !ok.length || room <= 0; go.querySelector('span').textContent = `${B('ઉમેરો', 'Add')} (${Math.min(ok.length, Math.max(room, 0))})`; }
}
ACT.bkOpen = () => {
  const last = ED.priv.students[ED.priv.students.length - 1], b = ED.ui.batch || (last ? last.batch : ''), sm = ED.ui.sem || (last ? last.sem : '');
  openDlg(B('યાદી પેસ્ટ કરો', 'Paste a list'), `<div class="bk"><p class="small muted">${B('દરેક લીટીમાં: રોલ, ગુજરાતી નામ, અંગ્રેજી નામ (વૈકલ્પિક). કૉમા કે ટૅબ ચાલશે.', 'One per line: roll, Gujarati name, English name (optional). Comma or tab works (Excel / WhatsApp).')}</p>
    <div class="f"><label for="bk_txt">${B('યાદી', 'List')}</label><textarea id="bk_txt" rows="4" autocomplete="off" spellcheck="false" placeholder="1, આરતી પટેલ, Aarti Patel&#10;2, કેતન ઠક્કર"></textarea></div>
    <div class="bi"><div><label for="bk_batch">${B('બેચ (બધા માટે)', 'Batch (for all)')}</label><input id="bk_batch" maxlength="20" value="${esc(b)}" placeholder="2025-27" autocomplete="off"></div><div><label for="bk_sem">${B('સેમેસ્ટર (બધા માટે)', 'Semester (for all)')}</label><select id="bk_sem">${[''].concat(uniq(['1', '2', '3', '4'])).map(x => `<option value="${esc(x)}"${x === sm ? ' selected' : ''}>${x ? esc(x) : '—'}</option>`).join('')}</select></div></div>
    <div id="bk_prev" role="status"></div></div>`,
    `<button type="button" class="btn ghost" data-act="closeDlg">${B('રદ કરો', 'Cancel')}</button><button type="button" class="btn pri" id="bk_go" data-act="bkAdd" disabled>${icon('check')} <span>${B('ઉમેરો', 'Add')} (0)</span></button>`, { wide: true });
  const t = $('#bk_txt'); if (t) t.focus();
};
document.addEventListener('change', e => { if (e.target && e.target.id === 'bk_sem') bkPreview(); });
ACT.bkAdd = () => {
  const v = bulkVals(), ok = parseBulk(v.text, v.batch).filter(r => r.st === 'ok').slice(0, Math.max(0, MAXSTUD - ED.priv.students.length)); if (!ok.length) return;
  const all = parseBulk(v.text, v.batch), dup = all.filter(r => r.st === 'dup').length, bad = all.filter(r => r.st === 'bad').length;
  ok.forEach(r => ED.priv.students.push({ id: newId('s'), roll: r.roll, enrol: '', name: { gu: r.gu, en: r.en }, batch: v.batch, sem: v.sem, methods: '', active: true }));
  ED.ui.batch = v.batch; ED.ui.sem = v.sem; ED.ui.q = ''; saveFilter(); closeDlg(); edMark(); rerender();
  toast(`${ok.length} ${B('તાલીમાર્થી ઉમેર્યા', 'trainees added')}${dup ? ` · ${dup} ${B('ડુપ્લિકેટ છોડ્યા', 'duplicates skipped')}` : ''}${bad ? ` · ${bad} ${B('ભૂલ', 'errors')}` : ''} — ${B('હવે “સાચવો” દબાવો', 'now press Save')}`, 'ok');
};

/* ---- local drafts: unsaved work is copied to this phone every few seconds and offered back after a reload ---- */
const DRKEY = a => `sds.draft.${ED.uid || ED.user}.${a}`;
const areaData = a => a === 'priv' ? ED.priv : a === 'pub' ? ED.data : ED.profile;
const areaAt = a => a === 'priv' ? ED.privAt : a === 'pub' ? ED.pubAt : 0;
const DW = {};
function draftWrite(a, force) {
  if (ED.draftOffer[a]) return; const data = areaData(a); if (!data) return;
  const c = canon(data); if (!force && DW[a] === c) return;
  if (lsSet(DRKEY(a), JSON.stringify({ v: 1, at: Date.now(), base: areaAt(a), data }))) DW[a] = c;
}
function draftClear(a) { lsDel(DRKEY(a)); DW[a] = null; }
function draftCheck() {
  for (const a of ED.role === 'admin' ? ['pub', 'priv'] : ['prof', 'priv']) {
    let d = null; try { d = JSON.parse(lsGet(DRKEY(a)) || 'null'); } catch (e) { }
    if (!d || !d.data || !(d.at > 0)) { if (d) draftClear(a); continue; }
    let norm, cur = a === 'priv' ? ED.privOrig : a === 'pub' ? ED.orig : ED.profOrig;
    try { norm = canon(a === 'priv' ? normPriv(d.data) : a === 'pub' ? normalize(d.data) : fillItem(PROFT(), d.data)); } catch (e) { draftClear(a); continue; }
    if (norm === cur || !(d.at > areaAt(a))) { draftClear(a); continue; }
    ED.draftOffer[a] = d;
  }
}
function draftTick() {
  if (ED.stage !== 'edit' || ED.busy) return; const d = dirtyOf();
  for (const a of ['pub', 'prof', 'priv']) { if (!areaData(a)) continue; if (d[a]) draftWrite(a); else if (!ED.draftOffer[a] && DW[a] !== null) draftClear(a); }
}
const draftBanner = a => { const o = ED.draftOffer[a]; return o ? `<div class="alert info" role="alert" id="drf"><b>${B('સાચવ્યા વગરના ફેરફારો મળ્યા — પાછા લાવો?', 'Unsaved changes found — restore?')}</b><br><span class="small">${esc(fmtDT(o.at))}</span><div class="row mt"><button type="button" class="btn pri" data-act="drRestore" data-area="${a}">${B('પાછા લાવો', 'Restore')}</button><button type="button" class="btn" data-act="drDiscard" data-area="${a}">${B('કાઢી નાખો', 'Discard')}</button></div></div>` : ''; };
ACT.drRestore = el => {
  const a = el.dataset.area, o = ED.draftOffer[a]; if (!o) return;
  try { if (a === 'priv') { ED.priv = normPriv(o.data); ED.bad = {}; } else if (a === 'pub') ED.data = normalize(o.data); else ED.profile = fillItem(PROFT(), o.data); } catch (e) { toast(B('ડ્રાફ્ટ ખુલ્યો નહીં', 'Could not open the draft'), 'bad'); return; }
  delete ED.draftOffer[a]; DW[a] = null; edMark(); render(); toast(B('ડ્રાફ્ટ પાછો આવ્યો — “સાચવો” દબાવો', 'Draft restored — press Save'), 'ok');
};
ACT.drDiscard = el => { const a = el.dataset.area; delete ED.draftOffer[a]; draftClear(a); render(); };
/* a gentle reminder above the Save bar after 2 minutes of unsaved changes */
function remindUpdate() {
  const r = $('#remind'); if (!r) return; const since = ED.dirtySince[tabArea(ED.tab)], show = !!since && Date.now() - since > 120000;
  if (show && r.hidden) r.innerHTML = `<button type="button" class="rbtn" data-act="edSave">${icon('save')} ${B('ફેરફારો 2 મિનિટથી સાચવ્યા નથી — હમણાં સાચવો', 'Unsaved for over 2 minutes — save now')}</button>`;
  r.hidden = !show;
}
setInterval(() => { try { draftTick(); remindUpdate(); } catch (e) { } }, 3000);

/* ---- offline banner ---- */
function netUpdate() { const b = $('#offbar'); if (b) b.hidden = navigator.onLine !== false; }
window.addEventListener('offline', netUpdate); window.addEventListener('online', () => { netUpdate(); if (ED.stage === 'edit') toast(B('ઇન્ટરનેટ પાછું આવ્યું', 'Back online'), 'ok'); });
function postStaff() { attStripScroll(); netUpdate(); remindUpdate(); }
