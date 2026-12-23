/* ===== PROFESSOR PHONE WORKFLOW: Today home, trainee detail, bulk add, share/print, local drafts, undo, offline notes.
   Everything is computed from the private data already loaded (ED.priv); nothing here talks to a new API. Every value goes through esc(). ===== */
const OFFMSG = () => L('ઇન્ટરનેટ નથી — ડ્રાફ્ટ ફોનમાં સાચવ્યો', 'No internet — draft kept on this phone');
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { } };
const enDate = d => fmtDate(d);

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
  const mf = typeof msg === 'function' ? msg : null, sp = document.createElement('span'); sp.textContent = mf ? mf() : msg;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.dataset.act = 'undo'; b.textContent = L('પાછું લાવો', 'Undo');
  t.append(sp, b); $('#toasts').appendChild(t); UNDO = { fn, t, mf, tm: setTimeout(clearUndo, 8000) };
}
ACT.undo = () => { const u = UNDO; if (!u) return; clearUndo(); u.fn(); };

/* ---- share (WhatsApp via the phone's share sheet; falls back to copying the text) and print ---- */
async function shareText(text) {
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  let done = false;
  try { await navigator.clipboard.writeText(text); done = true; } catch (e) { }
  if (!done) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0;left:0;top:0'; document.body.appendChild(t); t.focus(); t.select(); try { done = document.execCommand('copy'); } catch (e) { } t.remove(); }
  toast(done ? L('કૉપી કર્યું — WhatsApp માં પેસ્ટ કરો', 'Copied — paste it in WhatsApp') : L('કૉપી ન થયું', 'Could not copy'), done ? 'ok' : 'bad');
}
const COLLEGE = () => L('શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ, મુન્દ્રા', 'Shree S. D. Shethia College of Education, Mundra');
/* print view: an in-page sheet (no popup, so Android Chrome cannot block it); window.print() offers "Save as PDF" */
let pvRe = null;
function removePv() { const p = $('#pv'); if (p) p.remove(); document.body.classList.remove('pv-on'); pvRe = null; }
/* re = a function that builds the same sheet again (used when the language is switched while the sheet is open) */
function printSheet(html, landscape, re, quiet) {
  const had = !!$('#pv'), y = had ? $('#pv').scrollTop : 0; if (had) $('#pv').remove(); else removePv(); pvRe = re || null;
  const d = document.createElement('div'); d.id = 'pv'; d.className = 'pv';
  d.innerHTML = `<div class="pv-bar"><button type="button" class="btn" data-act="pvClose">← ${L('બંધ કરો', 'Close')}</button><button type="button" class="btn pri" data-act="pvPrint">${icon('file')} ${L('છાપો કે PDF', 'Print or PDF')}</button><span class="pv-lang">${LANGSEG()}</span></div>${landscape ? '<style>@page{size:A4 landscape;margin:10mm}</style>' : '<style>@page{size:A4;margin:12mm}</style>'}<div class="pv-page"><h1>${esc(COLLEGE())}</h1>${html}</div>`;
  document.body.appendChild(d); document.body.classList.add('pv-on');
  if (had) d.scrollTop = y; else { viewPush(); d.querySelector('.pv-bar').scrollIntoView(); }
  if (!quiet) setTimeout(() => { try { window.print(); } catch (e) { } }, 250);
}
const langPv = () => { if ($('#pv') && pvRe) pvRe(); };
ACT.pvPrint = () => { try { window.print(); } catch (e) { } };
ACT.pvClose = () => { removePv(); viewPop(); };
const nm2 = (s, m) => nmIn(s, m) || s.roll;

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
  ED.priv.students.filter(s => s.active).forEach(s => { const k = s.batch + '|' + s.sem; if (!m.has(k)) m.set(k, { batch: s.batch, sem: s.sem, n: 0, marked: 0, p: 0, abs: [] }); const g = m.get(k); g.n++; if (day[s.id]) { g.marked++; if (day[s.id] === 'P') g.p++; else if (day[s.id] === 'A') g.abs.push(s.roll || stName(s)); } });
  return [...m.values()].sort((a, b) => a.batch.localeCompare(b.batch, undefined, { numeric: true }) || a.sem.localeCompare(b.sem, undefined, { numeric: true }));
}
const grpLabel = g => [g.batch || L('બેચ વગર', 'No batch'), g.sem ? L('સેમ', 'Sem') + ' ' + g.sem : ''].filter(Boolean).join(' · ');
function lowList() { return ED.priv.students.filter(s => s.active).map(s => ({ s, x: attStats(s) })).filter(o => o.x.pc !== null && o.x.pc < 80).sort((a, b) => a.x.pc - b.x.pc); }
function pendingExams() {
  return ED.priv.exams.map(e => { const act = ED.priv.students.filter(s => s.active && (!e.batch || s.batch === e.batch) && (!e.sem || s.sem === e.sem)); return { e, n: act.filter(s => markVal(e, s.id) === null).length, t: act.length }; }).filter(o => o.n > 0 && o.t).sort((a, b) => (b.e.date || '').localeCompare(a.e.date || ''));
}
SEC.today = () => {
  const now = new Date(), nm = gName(), gs = groupsToday(), lows = lowList(), LM = nmMode(lows.slice(0, 8).map(o => o.s)), pe = pendingExams();
  const dateTxt = now.toLocaleDateString(SES.lang === 'en' ? 'en-IN' : 'gu-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hello = `<section class="card tint tdhello"><h2>${L('નમસ્તે', 'Hello')}${nm ? ', ' + esc(nm) : ''}</h2><p class="mb0" id="tdate"><b>${esc(dateTxt)}</b></p></section>`;
  const att = `<section class="card" id="tdatt"><h3>${icon('check')} ${L('આજની હાજરી', 'Today’s attendance')}</h3>` + (gs.length ? gs.map(g => g.marked ? `<div class="tdg ok" data-grp="${esc(g.batch + '|' + g.sem)}"><div><b>${esc(grpLabel(g))}</b><br><span class="tdtaken">${L(`✓ ${g.p}/${g.n} હાજર`, `✓ ${g.p}/${g.n} present`)}</span>${g.abs.length ? `<br><span class="small muted tdabs">${L('ગેરહાજર', 'Absent')}: ${esc(g.abs.slice(0, 12).join(', '))}${g.abs.length > 12 ? ' +' + (g.abs.length - 12) : ''}</span>` : ''}${g.marked < g.n ? ` <span class="chip warn">${g.n - g.marked} ${L('બાકી', 'not marked')}</span>` : ''}</div><button type="button" class="btn" data-act="todayTake" data-b="${esc(g.batch)}" data-s="${esc(g.sem)}">${L('સુધારો', 'Edit')}</button></div>` : `<div class="tdg" data-grp="${esc(g.batch + '|' + g.sem)}"><b>${esc(grpLabel(g))}</b> <span class="muted">· ${g.n} ${L('તાલીમાર્થી', 'trainees')}</span><button type="button" class="btn pri block" data-act="todayTake" data-b="${esc(g.batch)}" data-s="${esc(g.sem)}">${icon('check')} ${L('હાજરી લો', 'Take attendance')}</button></div>`).join('') : `<p class="muted mb0">${L('તાલીમાર્થી ઉમેરો', 'Add trainees to start')}</p>`) + `</section>`;
  const al = `<section class="card ${lows.length ? 'bad' : ''}" id="tdlow"><h3>${icon('bell')} ${L('80% થી ઓછી', 'Below 80%')}</h3>` + (lows.length ? lows.slice(0, 8).map((o, _i, a) => `<button type="button" class="srow btnlike low" data-act="stOpen" data-s="${esc(o.s.id)}"><span class="top"><b>${esc(stName(o.s, LM))}</b><span class="pc">${pctTxt(o.x.pc)}%</span></span><span class="sub">P ${o.x.p} · A ${o.x.a} · L ${o.x.l}</span></button>`).join('') + (lows.length > 8 ? `<p class="small muted mb0">+ ${lows.length - 8} ${L('વધુ — સારાંશમાં જુઓ', 'more — see the Summary')}</p>` : '') : `<p class="muted mb0">${daysRecorded() ? L('બધા 80%+ ✓', 'All at 80%+ ✓') : L('હજી હાજરી નથી', 'No attendance yet')}</p>`) + `</section>`;
  const mk = `<section class="card ${pe.length ? 'warn' : ''}" id="tdmk"><h3>${icon('star')} ${L('બાકી ગુણ', 'Marks pending')}</h3>` + (pe.length ? pe.slice(0, 6).map(o => `<button type="button" class="srow btnlike" data-act="todayExam" data-x="${esc(o.e.id)}"><span class="top"><b>${esc(exPrev(o.e))}</b><span class="pc">${o.n}</span></span><span class="sub">${L(`${o.n} બાકી`, `${o.n} to enter`)}${o.e.date ? ' · ' + esc(o.e.date) : ''}</span></button>`).join('') : `<p class="muted mb0">${ED.priv.exams.length ? L('બધા ગુણ લખાયા ✓', 'All marks in ✓') : L('હજી કોઈ પરીક્ષા નથી', 'No exams yet')}</p>`) + `</section>`;
  const q = `<section class="card" id="tdq"><div class="tdquick"><button type="button" class="btn" data-act="todayAdd">${icon('plus')} ${L('તાલીમાર્થી ઉમેરો', 'Add trainee')}</button><button type="button" class="btn" data-act="todayExamNew">${icon('plus')} ${L('નવી પરીક્ષા', 'New exam')}</button><button type="button" class="btn" data-act="todayMe">${icon('user')} ${L('મારી પ્રોફાઇલ', 'My profile')}</button></div></section>`;
  if (!ED.priv.students.length) {
    const step = (n, t) => `<li><span class="stepn">${n}</span><span>${t}</span></li>`;
    return hello + `<section class="card" id="tdfirst"><h3>${icon('plus')} ${L('શરૂઆત કરો', 'First steps')}</h3><ol class="steps">${step(1, L('તાલીમાર્થીઓ ઉમેરો', 'Add your trainees'))}${step(2, L('રોજ હાજરી લો', 'Take attendance each day'))}${step(3, L('પરીક્ષા બનાવી ગુણ લખો', 'Create an exam and enter marks'))}</ol><button type="button" class="btn pri block" data-act="todayAdd">${icon('plus')} ${L('તાલીમાર્થી ઉમેરો', 'Add trainee')}</button><button type="button" class="btn block mt" data-act="imOpen" data-k="trainees">${icon('file')} ${L('Excel કે ફાઇલથી આયાત', 'Import from Excel or a file')}</button></section>` + q;
  }
  return hello + att + al + mk + q;
};
const goTab = t => { ED.tab = t; ED.ui.attSum = false; rememberTab(); render(); window.scrollTo({ top: 0, behavior: 'instant' }); };
ACT.todayTake = el => { ED.ui.batch = el.dataset.b || ''; ED.ui.sem = el.dataset.s || ''; saveFilter(); ED.attDate = today(); ED.ui.cal = ''; goTab('attendance'); };
ACT.todayExam = el => { ED.examId = el.dataset.x; ED.ui.batch = ED.ui.sem = ''; saveFilter(); ED.ui.mkEmpty = false; goTab('marks'); setTimeout(() => ACT.mkNext && ACT.mkNext(), 60); };
ACT.todayAdd = () => { goTab('trainees'); ACT.stAdd(); };
ACT.todayExamNew = () => { ED.ui.newExam = true; goTab('marks'); setTimeout(() => { const i = $('#ex_gu'); if (i) { i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'center' }); } }, 0); };
ACT.todayMe = () => goTab('me');

/* ---- share / print: attendance ---- */
function attShareText() {
  const rows = visRows(), d = dayOf(), U = ED.ui, ab = rows.filter(s => d[s.id] === 'A'), p = rows.filter(s => d[s.id] === 'P').length, nm = rows.length - rows.filter(s => d[s.id]).length;
  const wm = nmMode(rows), who = s => [s.roll, nmIn(s, wm)].filter(Boolean).join(' ');
  const lines = [`${L('હાજરી', 'Attendance')} — ${enDate(ED.attDate)}`, `${L('બેચ', 'Batch')}: ${U.batch || L('બધા', 'All')}${U.sem ? ' · ' + L('સેમ', 'Sem') + ' ' + U.sem : ''}`, `${L('હાજર', 'Present')}: ${p}/${rows.length}`];
  if (nm) lines.push(`${L('બાકી', 'Not marked')}: ${nm}`);
  lines.push(ab.length ? `${L('ગેરહાજર', 'Absent')} (${ab.length}):` : `${L('ગેરહાજર', 'Absent')}: ${L('કોઈ નહીં', 'None')}`); ab.forEach(s => lines.push(who(s)));
  return lines.join('\n');
}
ACT.attShare = () => shareText(attShareText());
ACT.attPrint = (el, q) => {
  const ym = ED.ui.sm || ED.attDate.slice(0, 7), days = Object.keys(ED.priv.attendance).filter(d => d.startsWith(ym) && Object.keys(ED.priv.attendance[d]).length).sort(), rows = visRows(), PM = nmMode(rows);
  const th = days.map(d => `<th>${+d.slice(8)}</th>`).join('');
  const body = rows.map(s => { let p = 0, t = 0; const cells = days.map(d => { const m = ED.priv.attendance[d][s.id] || ''; if (m) { t++; if (m === 'P') p++; } return `<td class="c ${m.toLowerCase()}">${m}</td>`; }).join(''); return `<tr><td>${esc(s.roll)}</td><td>${esc(nm2(s, PM))}</td>${cells}<td class="c">${p}</td><td class="c">${t}</td><td class="c"><b>${t ? pctTxt(p / t * 100) + '%' : '—'}</b></td></tr>`; }).join('');
  printSheet(`<h2>${L('માસિક હાજરી રિપોર્ટ', 'Monthly attendance report')} — ${esc(monthTitle(ym))}</h2><p class="small">${L('બેચ', 'Batch')}: ${esc(ED.ui.batch || L('બધા', 'All'))}${ED.ui.sem ? ' · ' + L('સેમ', 'Sem') + ' ' + esc(ED.ui.sem) : ''} · ${L('નોંધાયેલા દિવસો', 'Days recorded')}: ${days.length} · P = ${L('હાજર', 'Present')}, A = ${L('ગેરહાજર', 'Absent')}, L = ${L('રજા', 'Leave')}</p>` +
    (days.length ? `<div class="tw"><table class="pt"><thead><tr><th>${L('રોલ', 'Roll')}</th><th>${L('નામ', 'Name')}</th>${th}<th>P</th><th>${L('કુલ', 'Total')}</th><th>%</th></tr></thead><tbody>${body}</tbody></table></div>` : `<p class="empty">${L('આ મહિનામાં હાજરી નોંધાઈ નથી', 'No attendance recorded this month')}</p>`), true, () => ACT.attPrint(null, true), q === true);
};
/* ---- share / print: marks ---- */
function mkShareText() {
  const ex = curExam(); if (!ex) return ''; const bs = mkBase(ex), v = bs.map(s => markVal(ex, s.id)).filter(n => n !== null), n = bs.length;
  return [`${L('પરીક્ષા', 'Exam')}: ${T(ex.name)} (${ex.max})`, ex.date ? `${L('તારીખ', 'Date')}: ${enDate(ex.date)}` : '', `${L('સરેરાશ', 'Average')}: ${v.length ? f2(v.reduce((a, b) => a + b, 0) / v.length) : '—'}`, `${L('સૌથી વધુ', 'Highest')}: ${v.length ? f2(Math.max(...v)) : '—'}`, `${L('સૌથી ઓછા', 'Lowest')}: ${v.length ? f2(Math.min(...v)) : '—'}`, `${L('ગુણ લખાયા', 'Entered')}: ${v.length}/${n}`].filter(Boolean).join('\n');
}
ACT.mkShare = () => { const t = mkShareText(); if (t) shareText(t); };
ACT.mkPrint = (el, q) => {
  const ex = curExam(); if (!ex) return; const rows = mkRows(ex), PM = nmMode(rows), v = rows.map(s => markVal(ex, s.id)).filter(n => n !== null);
  const body = rows.map(s => { const n = markVal(ex, s.id); return `<tr><td>${esc(s.roll)}</td><td>${esc(nm2(s, PM))}</td><td class="c">${n === null ? '' : esc(f2(n))}</td><td class="c">${esc(mkPct(ex, s.id))}</td></tr>`; }).join('');
  printSheet(`<h2>${esc(nm2({ name: ex.name, roll: '' }) || exPrev(ex))}</h2><p class="small">${L('તારીખ', 'Date')}: ${esc(ex.date ? enDate(ex.date) : '—')} · ${L('કુલ ગુણ', 'Max marks')}: ${esc(ex.max)}${ex.batch || ED.ui.batch ? ' · ' + L('બેચ', 'Batch') + ': ' + esc(ex.batch || ED.ui.batch) : ''}${ex.sem || ED.ui.sem ? ' · ' + L('સેમ', 'Sem') + ' ' + esc(ex.sem || ED.ui.sem) : ''}</p><table class="pt"><thead><tr><th>${L('રોલ', 'Roll')}</th><th>${L('નામ', 'Name')}</th><th>${L('ગુણ', 'Marks')}</th><th>%</th></tr></thead><tbody>${body}</tbody></table>` +
    (v.length ? `<p class="small">${L('સરેરાશ', 'Average')}: <b>${f2(v.reduce((a, b) => a + b, 0) / v.length)}</b> · ${L('સૌથી વધુ', 'Highest')}: <b>${f2(Math.max(...v))}</b> · ${L('સૌથી ઓછા', 'Lowest')}: <b>${f2(Math.min(...v))}</b> · ${L('ગુણ લખાયા', 'Entered')}: <b>${v.length}/${rows.length}</b></p>` : ''), false, () => ACT.mkPrint(null, true), q === true);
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
  const kv = (g, e, v) => v ? `<div class="kv"><span>${L(g, e)}</span><b>${esc(v)}</b></div>` : '';
  const exs = ED.priv.exams.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')), pcs = [];
  const mrows = exs.map(e => { const n = markVal(e, id), pc = n !== null && e.max ? Math.round(n / e.max * 1000) / 10 : null; if (pc !== null) pcs.push(pc); return `<button type="button" class="kv mk" data-ex="${esc(e.id)}" data-act="detExam" aria-label="${esc(exPrev(e) + ' — ' + L('ગુણ ખોલો', 'open marks'))}"><span>${esc(exPrev(e))}${e.date ? `<small>${esc(e.date)}</small>` : ''}</span><b>${n === null ? '—' : esc(f2(n)) + ' / ' + esc(e.max)}${pc !== null ? ` <span class="chip">${pctTxt(pc)}%</span>` : ''}</b></button>`; }).join('');
  return `<div class="det" data-det="${esc(id)}"><div class="toolrow"><button type="button" class="btn" data-act="detBack">← ${L('પાછા', 'Back')}</button></div>
  <h1 class="dn">${esc(stName(s))}</h1><p class="muted">${esc([s.roll ? L('રોલ', 'Roll') + ' ' + s.roll : '', s.batch, s.sem ? L('સેમ', 'Sem') + ' ' + s.sem : '', s.active ? '' : L('નિષ્ક્રિય', 'Inactive')].filter(Boolean).join(' · '))}</p>
  <div class="toolrow"><button type="button" class="btn pri" data-act="detEdit" data-s="${esc(id)}">${icon('file')} ${L('ફેરફાર કરો', 'Edit')}</button><button type="button" class="btn danger" data-act="detDel" data-s="${esc(id)}">${icon('trash')} ${L('કાઢી નાખો', 'Delete')}</button></div>
  <section class="card ${low ? 'bad' : ''}" id="detatt"><h3>${icon('check')} ${L('હાજરી', 'Attendance')}</h3><div class="top detpc"><span class="pcbig${low ? ' low' : ''}" id="detpc">${x.pc === null ? '—' : pctTxt(x.pc) + '%'}</span><span class="small" id="detcnt">${x.t ? `P ${x.p} · A ${x.a} · L ${x.l} · ${L('કુલ', 'Total')} ${x.t}` : L('હજી હાજરી નથી', 'No attendance yet')}${low ? ` <span class="chip bad">${L('80% થી ઓછી', 'Below 80%')}</span>` : ''}</span></div>
  <div class="calh"><button type="button" class="btn sm" data-act="detMon" data-n="-1" aria-label="${esc(L('પાછલો મહિનો', 'Previous month'))}">‹</button><b>${esc(monthTitle(ym))}</b><button type="button" class="btn sm" data-act="detMon" data-n="1" aria-label="${esc(L('આવતો મહિનો', 'Next month'))}">›</button></div>${calGrid(id, ym)}</section>
  <section class="card"><h3>${icon('star')} ${L('ગુણ', 'Marks')}</h3>${mrows || `<p class="muted mb0">${L('હજી કોઈ પરીક્ષા નથી', 'No exams yet')}</p>`}${pcs.length ? `<p class="small mb0 mt">${L('સરેરાશ', 'Average')}: <b id="detavg">${pctTxt(pcs.reduce((a, b) => a + b, 0) / pcs.length)}%</b></p>` : ''}</section>
  <section class="card"><h3>${L('વિગતો', 'Details')}</h3>${kv('રોલ નંબર', 'Roll no.', s.roll)}${kv('નામ (ગુજરાતી)', 'Name (Gujarati)', s.name.gu)}${kv('નામ (અંગ્રેજી)', 'Name (English)', s.name.en)}${kv('એનરોલમેન્ટ', 'Enrolment', s.enrol)}${kv('બેચ', 'Batch', s.batch)}${kv('સેમેસ્ટર', 'Semester', s.sem)}${kv('પદ્ધતિ વિષયો', 'Method subjects', s.methods)}</section></div>`;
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
ACT.detExam = el => { ED.ui.det = ''; viewPop(); ED.examId = el.dataset.ex; ED.ui.batch = ED.ui.sem = ''; ED.ui.mkEmpty = false; saveFilter(); goTab('marks'); };
ACT.detDel = el => { ED.ui.det = ''; viewPop(); delTrainee(el.dataset.s); render(); window.scrollTo(0, ED.ui.detY || 0); };

/* ---- local drafts: unsaved work is copied to this phone every few seconds and offered back after a reload ---- */
const DRKEY = a => `sds.draft.${ED.uid || ED.user}.${a}`;
const areaData = a => a === 'priv' ? ED.priv : a === 'pub' ? ED.data : ED.profile;
const areaAt = a => a === 'priv' ? ED.privAt : a === 'pub' ? ED.pubAt : 0;
// The draft's server version, not the phone's clock, tells us whether it can be restored safely.
const staleDraft = (a, d) => a !== 'prof' && (typeof d.base !== 'number' || d.base !== areaAt(a));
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
    if (norm === cur) { draftClear(a); continue; }
    ED.draftOffer[a] = d;
  }
}
function draftTick() {
  if (ED.stage !== 'edit' || ED.busy) return; const d = dirtyOf();
  for (const a of ['pub', 'prof', 'priv']) { if (!areaData(a)) continue; if (d[a]) draftWrite(a); else if (!ED.draftOffer[a] && DW[a] !== null) draftClear(a); }
}
const draftBanner = a => {
  const o = ED.draftOffer[a]; if (!o) return '';
  const stale = staleDraft(a, o);
  return `<div class="alert info" role="alert" id="drf"><b>${stale ? L('જૂનો ડ્રાફ્ટ મળ્યો', 'An older draft was found') : L('સાચવ્યા વગરના ફેરફારો મળ્યા — પાછા લાવો?', 'Unsaved changes found — restore?')}</b><br><span class="small">${esc(fmtDT(o.at))}</span>${stale ? `<p class="small">${L('સર્વર પર માહિતી બદલાઈ છે. નવા ફેરફારો ભૂંસાઈ ન જાય તે માટે જૂનો ડ્રાફ્ટ પાછો લાવી શકાતો નથી. હાલની માહિતીમાં તમારા ફેરફારો ફરી લખો.', 'The server data has changed. Restoring this draft could overwrite newer changes, so re-enter your edits on the current version.')}</p>` : ''}<div class="row mt">${stale ? '' : `<button type="button" class="btn pri" data-act="drRestore" data-area="${a}">${L('પાછા લાવો', 'Restore')}</button>`}<button type="button" class="btn" data-act="drDiscard" data-area="${a}">${L('કાઢી નાખો', 'Discard')}</button></div></div>`;
};
ACT.drRestore = el => {
  const a = el.dataset.area, o = ED.draftOffer[a]; if (!o) return;
  if (staleDraft(a, o)) { render(); toast(L('જૂનો ડ્રાફ્ટ સુરક્ષિત રીતે પાછો લાવી શકાતો નથી', 'This older draft cannot be safely restored'), 'bad'); return; }
  try { if (a === 'priv') { ED.priv = normPriv(o.data); ED.bad = {}; } else if (a === 'pub') ED.data = normalize(o.data); else ED.profile = fillItem(PROFT(), o.data); } catch (e) { toast(L('ડ્રાફ્ટ ખુલ્યો નહીં', 'Could not open the draft'), 'bad'); return; }
  delete ED.draftOffer[a]; DW[a] = null; edMark(); render(); toast(L('ડ્રાફ્ટ પાછો આવ્યો — “સાચવો” દબાવો', 'Draft restored — press Save'), 'ok');
};
ACT.drDiscard = el => { const a = el.dataset.area; delete ED.draftOffer[a]; draftClear(a); render(); };
/* a gentle reminder above the Save bar after 2 minutes of unsaved changes */
function remindUpdate() {
  const r = $('#remind'); if (!r) return; const since = ED.dirtySince[tabArea(ED.tab)], show = !!since && Date.now() - since > 120000;
  if (show && r.hidden) r.innerHTML = `<button type="button" class="rbtn" data-act="edSave">${icon('save')} ${L('ફેરફારો 2 મિનિટથી સાચવ્યા નથી — હમણાં સાચવો', 'Unsaved for over 2 minutes — save now')}</button>`;
  r.hidden = !show;
}
setInterval(() => { try { draftTick(); remindUpdate(); } catch (e) { } }, 3000);

/* ---- offline banner ---- */
function netUpdate() { const b = $('#offbar'); if (b) b.hidden = navigator.onLine !== false; }
window.addEventListener('offline', netUpdate); window.addEventListener('online', () => { netUpdate(); if (ED.stage === 'edit') toast(L('ઇન્ટરનેટ પાછું આવ્યું', 'Back online'), 'ok'); });
function postStaff() { attStripScroll(); netUpdate(); remindUpdate(); }

/* ---- readable date under every date input (the native control can show mm/dd/yyyy) ---- */
function dateHint(el) { const anchor = el.closest('.datebar') || el; let h = anchor.nextElementSibling; if (!h || !h.classList.contains('dtxt')) { if (!el.value) return; h = document.createElement('small'); h.className = 'dtxt'; h.setAttribute('aria-hidden', 'true'); anchor.after(h); } h.textContent = el.value ? new Date(el.value + 'T00:00:00').toLocaleDateString(SES.lang === 'en' ? 'en-IN' : 'gu-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : ''; }
let dhT = 0; const dateHintAll = () => { dhT = 0; document.querySelectorAll('#main input[type=date]').forEach(dateHint); };
new MutationObserver(() => { if (!dhT) dhT = setTimeout(dateHintAll, 30); }).observe(document.body, { childList: true, subtree: true });
document.addEventListener('input', e => { if (e.target && e.target.type === 'date') dateHint(e.target); });
