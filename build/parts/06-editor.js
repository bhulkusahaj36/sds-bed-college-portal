/* ===== EDITOR (#/editor): staff login + content forms. Talks only to /api/*; no secrets in the client. ===== */
/* three save areas: pub = public site content (admin), prof = the professor's own faculty entry, priv = staff-only data (trainees, attendance, marks) */
const ED = { stage: 'init', user: null, uid: null, role: '', data: null, orig: '', pubAt: 0, profile: null, profOrig: '', priv: null, privOrig: '', privAt: 0, tab: 'about', dirty: false, dirtyA: {}, dirtySince: {}, draftOffer: {}, saved: {}, conflict: null, bad: {}, ui: null, examId: '', attDate: '', expired: false, busy: false, booting: false, offline: false, focus: null, bypass: false, cs: new WeakMap() };
const uiDef = () => ({ q: '', batch: '', sem: '', attSum: false, newExam: false, det: '', pushed: false, swallow: 0, mkSort: 'roll', dm: '', cal: '' });
ED.ui = uiDef();
const ROLES = { admin: ['એડમિન', 'Admin'], professor: ['પ્રાધ્યાપક', 'Professor'] };
const roleLabel = r => { const x = ROLES[r] || ROLES.professor; return L(x[0], x[1]); };
/* header line under the college name: "Name · role" (the professor's own name from the profile; the admin's login ID) */
const chipTxt = () => { const n = ED.role === 'admin' ? (ED.user || '') : (ED.profile ? (T(ED.profile.name) || '') : ''); return (n ? n + ' · ' : '') + roleLabel(ED.role); };
const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v);
const PUBTABS = [['about', 'કૉલેજ વિશે', 'About'], ['contact', 'સંપર્ક', 'Contact'], ['faculty', 'અધ્યાપકો', 'Faculty'], ['notices', 'સૂચનાઓ', 'Notices'], ['events', 'કાર્યક્રમો', 'Events'], ['programme', 'અભ્યાસક્રમ', 'Programme'], ['results', 'પરિણામ', 'Results'], ['links', 'ઉપયોગી કડીઓ', 'Links']];
const STAFFTABS = [['trainees', 'તાલીમાર્થીઓ', 'Trainees'], ['attendance', 'હાજરી', 'Attendance'], ['marks', 'ગુણ', 'Marks']];
const METAB = ['me', 'મારી પ્રોફાઇલ', 'My profile'];
const TODAYTAB = ['today', 'આજે', 'Today'];
/* professor: Today first, then the daily jobs; admin keeps the site tabs plus the staff tabs */
const tabsFor = r => r === 'admin' ? PUBTABS.concat(STAFFTABS) : [TODAYTAB, STAFFTABS[1], STAFFTABS[2], STAFFTABS[0], METAB];
const tabArea = t => t === 'today' || STAFFTABS.some(x => x[0] === t) ? 'priv' : t === 'me' ? 'prof' : 'pub';
/* Save acts on a whole data area, not just the currently visible tab. */
const saveScope = a => a === 'pub' ? L('સાઇટની માહિતી સાચવો', 'Save site content') : a === 'prof' ? L('પ્રોફાઇલ સાચવો', 'Save profile') : L('સ્ટાફ માહિતી સાચવો', 'Save staff data');
const saveStatus = (d, a) => {
  const other = Object.keys(d).some(k => k !== a && d[k]);
  if (d[a]) return other ? L('બંને વિભાગમાં ફેરફારો સાચવ્યા નથી', 'Unsaved changes in both areas') : L('ફેરફારો સાચવ્યા નથી', 'Unsaved changes');
  return other ? L('બીજા વિભાગમાં ફેરફારો બાકી', 'Unsaved elsewhere') : L('બધું સાચવેલું છે', 'All saved');
};
const NEWITEM = {
  faculty: () => ({ owner: '', name: LS0(), role: LS0(), qual: LS0(), subjects: LS0(), exp: LS0(), bio: LS0() }),
  notices: () => ({ date: '', title: LS0(), body: LS0(), link: '', pinned: false }),
  events: () => ({ date: '', title: LS0(), body: LS0() }),
  results: () => ({ year: '', text: LS0() }),
  links: () => ({ label: LS0(), url: '' })
};
const MAXN = { faculty: 40, notices: 60, events: 60, results: 20, links: 20 };
const FIRSTF = { faculty: 'name.gu', notices: 'title.gu', events: 'title.gu', results: 'year', links: 'label.gu' };
const ITEMNAME = { faculty: ['અધ્યાપક', 'Faculty member'], notices: ['સૂચના', 'Notice'], events: ['કાર્યક્રમ', 'Event'], results: ['પરિણામ', 'Result'], links: ['કડી', 'Link'] };
/* make a live item have exactly the fields of the template */
function fillItem(tpl, it) {
  const o = {};
  for (const k in tpl) { const t = tpl[k], v = it && typeof it === 'object' ? it[k] : undefined; o[k] = isLS(t) ? { gu: v && typeof v.gu === 'string' ? v.gu : '', en: v && typeof v.en === 'string' ? v.en : '' } : typeof t === 'boolean' ? v === true : (typeof v === 'string' ? v : ''); }
  return o;
}
function normalize(content) {
  const d = mergeC(DEFAULTS(), content);
  for (const k in NEWITEM) d[k] = (Array.isArray(d[k]) ? d[k] : []).map(it => fillItem(NEWITEM[k](), it));
  return d;
}
const PROFT = () => { const t = NEWITEM.faculty(); delete t.owner; return t; };
/* data-p paths: "profile.*" and "priv.*" start at ED, everything else at the public content */
const rootFor = p => /^(profile|priv)\./.test(p) ? ED : ED.data;
const getp = p => p.split('.').reduce((o, k) => o == null ? o : o[k], rootFor(p));
function setp(p, v) { const ks = p.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], rootFor(p))[last] = v; }
function dirtyOf() { return { pub: ED.role === 'admin' && !!ED.data && canon(ED.data) !== ED.orig, prof: ED.role !== 'admin' && !!ED.profile && canon(ED.profile) !== ED.profOrig, priv: !!ED.priv && canon(ED.priv) !== ED.privOrig }; }
function edMark() {
  const d = dirtyOf(); ED.dirtyA = d; ED.dirty = d.pub || d.prof || d.priv; const now = Date.now();
  for (const a of ['pub', 'prof', 'priv']) { if (d[a]) { if (!ED.dirtySince[a]) ED.dirtySince[a] = now; } else delete ED.dirtySince[a]; }
  $$('.tabs button').forEach(b => {
    const dirty = !!d[tabArea(b.dataset.v)]; b.dataset.dirty = String(dirty);
    const label = dirty ? `${b.textContent} — ${L('ફેરફારો સાચવ્યા નથી', 'Unsaved changes')}` : b.textContent;
    if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
  });
  /* only touch the DOM when the text changed: replacing the node under a finger between touch-down and touch-up (the blur "change" event of a field you just typed in) would swallow the Save tap */
  const status = saveStatus(d, tabArea(ED.tab));
  const s = $('#edstate'), h = ED.dirty ? `<i class="dot" aria-hidden="true"></i><span class="dirty">${status}</span>` : `<i class="dot ok" aria-hidden="true"></i><span class="saved">${status}</span>`;
  if (s && s.dataset.h !== h) { s.innerHTML = h; s.dataset.h = h; }
  const announce = $('#edannounce'), message = `${saveScope(tabArea(ED.tab))}: ${status}`;
  if (announce && announce.textContent !== message) announce.textContent = message;
  const l = $('#edlast'), lt = lastSavedTxt(); if (l && l.textContent !== lt) l.textContent = lt;
  if (typeof remindUpdate === 'function') remindUpdate();
}
function edInput(el) {
  if (ED.stage !== 'edit') return;
  const p = el.dataset.p; if (!p) return;
  setp(p, el.type === 'checkbox' ? el.checked : el.value); edMark();
  const e = $('[data-err-for="' + p + '"]'); if (e) e.textContent = '';
  if (el.tagName === 'TEXTAREA') grow(el);
  if (/^profile\.name\./.test(p)) { const c = $('#rolechip'); if (c) c.textContent = chipTxt(); }
  const m = p.match(/^(\w+)\.(\d+)\.(?:title|name|year|label)/); if (m) { const t = $(`[data-item="${m[1]}.${m[2]}"] .tt b`); if (t) t.textContent = itemPrev(m[1], +m[2]); }
  const rb = p.match(/^priv\.students\.(\d+)\.(?:roll|batch)$/); if (rb && typeof dupRefresh === 'function') dupRefresh(+rb[1]);
  const eb = p.match(/^priv\.exams\.(\d+)\.(?:batch|sem)$/); if (eb && typeof exRefreshUi === 'function') exRefreshUi();
  const q = p.match(/^priv\.(students|exams)\.(\d+)\.(?:name|roll|date)/); if (q) { const t = $(`[data-item="${q[1]}.${q[2]}"] .tt b`); if (t) t.textContent = q[1] === 'students' ? stPrev(+q[2]) : exPrev(ED.priv.exams[+q[2]]); }
}
/* textareas grow as you type */
function grow(t) { if (!t.offsetParent) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
const growAll = (r = document) => $$('textarea', r).forEach(grow);
const isOpen = (it, arr) => ED.cs.has(it) ? ED.cs.get(it) : arr.length === 1;
const listOf = k => k === 'students' ? ED.priv.students : k === 'exams' ? ED.priv.exams : ED.data[k];
const itemPrev = (k, i) => { const it = ED.data[k][i]; return String(T(it.title) || T(it.name) || it.year || T(it.label) || '').slice(0, 60) || L('નામ વગર', 'Untitled'); };
function openFor(p) { p = String(p); let m = p.match(/^priv\.(students|exams)\.(\d+)\./); if (m) { const it = listOf(m[1])[+m[2]]; if (it) ED.cs.set(it, true); return; } m = p.match(/^(\w+)\.(\d+)\./); if (m && ED.data && ED.data[m[1]] && ED.data[m[1]][+m[2]]) ED.cs.set(ED.data[m[1]][+m[2]], true); }
let eidN = 0;
function ctl(p, o) {
  const id = 'e' + (++eidN), v = getp(p), mx = o.max ? ` maxlength="${o.max}"` : '';
  const lg = o.lower ? ' autocapitalize="none" autocorrect="off" spellcheck="false"' : /\.gu$/.test(p) ? ' lang="gu" autocapitalize="none" spellcheck="false"' : /\.en$/.test(p) ? ' lang="en" autocapitalize="sentences"' : '';
  if (o.area) return `<textarea id="${id}" data-p="${p}" rows="${o.rows || 4}"${mx} autocomplete="off"${lg}>${esc(v)}</textarea>`;
  const t = o.type || 'text', mode = o.mode || (t === 'url' ? 'url' : t === 'email' ? 'email' : t === 'tel' ? 'tel' : '');
  return `<input id="${id}" data-p="${p}" type="${t}" value="${esc(v)}"${mx}${mode ? ` inputmode="${mode}"` : ''} enterkeyhint="next" autocomplete="off"${t === 'url' || t === 'email' ? ' autocapitalize="none" autocorrect="off" spellcheck="false"' : lg}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}>`;
}
/* bilingual field: Gujarati and English boxes side by side (stacked on mobile) */
const bi = (p, label, o = {}) => { const n = eidN; return `<div class="f"><div class="lab"><b>${label}</b></div><div class="bi"><div><label for="e${n + 1}">${L('ગુજરાતીમાં', 'In Gujarati')}<span class="sr"> — ${esc(label.replace(/<[^>]*>/g, ''))}</span></label>${ctl(p + '.gu', o)}</div><div><label for="e${n + 2}">${L('અંગ્રેજીમાં', 'In English')}<span class="sr"> — ${esc(label.replace(/<[^>]*>/g, ''))}</span></label>${ctl(p + '.en', o)}</div></div></div>`; };
const one = (p, label, o = {}) => `<div class="f"><label for="e${eidN + 1}">${label}</label>${o.hint ? `<p class="small muted" style="margin:0 0 4px">${o.hint}</p>` : ''}${ctl(p, o)}<div class="ferr" data-err-for="${p}" role="alert"></div></div>`;
const help = (g, e) => `<details class="help"><summary>${icon('info')} ${L('મદદ', 'Help')}</summary><p>${L(g, e)}</p></details>`;
function listSec(k, fields) {
  const arr = ED.data[k], nm = ITEMNAME[k];
  const addBtn = arr.length >= MAXN[k] ? `<p class="muted">${L('મહત્તમ સંખ્યા પહોંચી ગઈ', 'Maximum number reached')} (${MAXN[k]})</p>` : `<button type="button" class="btn pri block${arr.length >= 3 ? ' addtop' : ''}" data-act="edAdd" data-k="${k}">${icon('plus')} ${L('ઉમેરો', 'Add')}: ${L(nm[0], nm[1])}</button>`;
  /* with 3+ items the Add button sits ABOVE the list (no scrolling past 12 notices); notices/events are listed newest first */
  const order = arr.map((x, i) => i); if (k === 'notices' || k === 'events') order.sort((a, b) => (arr[b].date || '9999').localeCompare(arr[a].date || '9999') || b - a);
  return (arr.length >= 3 ? addBtn : '') + order.map(i => { const it = arr[i];
    const op = isOpen(it, arr);
    return `<div class="item" data-item="${k}.${i}" data-open="${op}"><button type="button" class="ih" data-act="edToggle" aria-expanded="${op}" aria-controls="ib-${k}-${i}"><span class="tt"><b>${esc(itemPrev(k, i))}</b><small>${L(nm[0], nm[1])} ${i + 1}${it.date ? ' · ' + esc(it.date) : ''}</small></span>${icon('down')}</button>
    <div class="ib" id="ib-${k}-${i}"><div class="ibt">
    <button type="button" class="btn sm" data-act="edMove" data-k="${k}" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''}>${icon('up')} ${L('ઉપર', 'Up')}</button>
    <button type="button" class="btn sm" data-act="edMove" data-k="${k}" data-i="${i}" data-d="1" ${i === arr.length - 1 ? 'disabled' : ''}>${icon('down')} ${L('નીચે', 'Down')}</button>
    <button type="button" class="btn sm danger" data-act="edDel" data-k="${k}" data-i="${i}">${icon('trash')} ${L('કાઢી નાખો', 'Delete')}</button></div>${fields(`${k}.${i}`, it)}</div></div>`;
  }).join('') + (arr.length < 3 ? addBtn : '') + (arr.length ? '' : `<p class="muted mt">${L('હજી કંઈ ઉમેર્યું નથી', 'Nothing added yet')}</p>`);
}
const dateF = p => one(p, L('તારીખ', 'Date'), { type: 'date', max: 10 });
const SEC = {
  about: () => help('કૉલેજનો પરિચય અને આચાર્યનો સંદેશ લખો. ગુજરાતી અને અંગ્રેજી બંને ભરો; એક ખાલી હશે તો બીજી ભાષા દેખાશે.', 'Write the college introduction and the Principal’s message. Fill both languages; if one is empty the other is shown.') +
    bi('about.intro', L('કૉલેજ પરિચય', 'About the college'), { area: 1, rows: 7, max: 4000 }) + bi('about.principalMsg', L('આચાર્યનો સંદેશ', 'Principal’s message'), { area: 1, rows: 7, max: 4000 }),
  contact: () => help('સરનામું, ફોન, ઇમેઇલ, સમય અને નકશાની લિંક. ખાલી છોડેલી વિગત સાઇટ પર દેખાશે નહીં (સરનામું ખાલી હોય તો જૂનું સરનામું દેખાશે).', 'Address, phone, email, hours and a map link. Anything left empty is not shown (an empty address keeps the built-in one).') +
    bi('contact.address', L('સરનામું', 'Address'), { area: 1, rows: 3, max: 400 }) + one('contact.phone', L('ફોન', 'Phone'), { type: 'tel', max: 60, ph: '+91 …' }) + one('contact.email', L('ઇમેઇલ', 'Email'), { type: 'email', max: 120, ph: 'name@example.com' }) +
    bi('contact.hours', L('સમય', 'Office hours'), { max: 200 }) + one('contact.mapUrl', L('નકશાની લિંક', 'Map link'), { type: 'url', max: 400, ph: 'https://…', hint: L('https:// થી શરૂ થવી જોઈએ', 'must start with https://') }),
  faculty: () => help('દરેક અધ્યાપક માટે “ઉમેરો” દબાવો. ઉપર/નીચે બટનથી ક્રમ બદલો. છેલ્લે “સાચવો” દબાવવાનું ભૂલશો નહીં.', 'Press “Add” for each faculty member. Use Up/Down to change the order. Remember to press Save at the end.') +
    listSec('faculty', p => one(p + '.owner', L('લૉગિન ID (માલિક)', 'Login ID (owner)'), { max: 40, lower: 1, ph: 'prof1', hint: L('પ્રાધ્યાપકનું લૉગિન ID લખો — તે પોતાની પ્રોફાઇલ જાતે સુધારી શકશે. જાહેર સાઇટ પર દેખાતું નથી.', 'The professor’s login ID — they can then edit this entry themselves. Never shown on the public site.') }) + bi(p + '.name', L('નામ', 'Name'), { max: 120 }) + bi(p + '.role', L('હોદ્દો', 'Designation'), { max: 120 }) + bi(p + '.qual', L('લાયકાત', 'Qualification'), { max: 300 }) + bi(p + '.subjects', L('વિષયો', 'Subjects'), { max: 300 }) + bi(p + '.exp', L('અનુભવ', 'Experience'), { max: 120 }) + bi(p + '.bio', L('ટૂંકો પરિચય', 'Short bio'), { area: 1, rows: 3, max: 1500 })),
  notices: () => help('મહત્વની (પિન કરેલી) સૂચનાઓ સૌથી ઉપર દેખાય છે, પછી નવી તારીખ પ્રમાણે. મુખ્ય પાના પર તાજી ૩ સૂચનાઓ દેખાય છે.', 'Pinned notices appear first, then newest first. The home page shows the latest 3.') +
    listSec('notices', p => dateF(p + '.date') + `<div class="f"><label class="check"><input type="checkbox" data-p="${p}.pinned" ${getp(p + '.pinned') ? 'checked' : ''}> ${L('મહત્વની — ઉપર બતાવો', 'Pinned — show at the top')}</label></div>` + bi(p + '.title', L('શીર્ષક', 'Title'), { max: 300 }) + bi(p + '.body', L('વિગત', 'Details'), { area: 1, rows: 4, max: 3000 }) + one(p + '.link', L('લિંક (વૈકલ્પિક)', 'Link (optional)'), { type: 'url', max: 400, ph: 'https://…', hint: L('https:// થી શરૂ થવી જોઈએ', 'must start with https://') })),
  events: () => help('આવનારા કાર્યક્રમો પહેલાં દેખાય છે, પછી જૂના.', 'Upcoming events are shown first, then past ones.') +
    listSec('events', p => dateF(p + '.date') + bi(p + '.title', L('કાર્યક્રમનું નામ', 'Event title'), { max: 300 }) + bi(p + '.body', L('વિગત', 'Details'), { area: 1, rows: 3, max: 2000 })),
  programme: () => help('બેઠકોની સંખ્યા, ફી અને નોંધો. ફક્ત ચોક્કસ ખાતરી થયેલી રકમ જ લખો.', 'Number of seats, fees and notes. Write only amounts you are sure about.') +
    one('programme.intake', L('પ્રવેશ ક્ષમતા (બેઠકો)', 'Intake (seats)'), { max: 20, mode: 'numeric' }) + bi('programme.fees', L('ફી', 'Fees'), { area: 1, rows: 4, max: 1000 }) + bi('programme.notes', L('નોંધો', 'Notes'), { area: 1, rows: 5, max: 3000 }),
  results: () => help('દરેક વર્ષ માટે પરિણામની વિગત ઉમેરો.', 'Add the result details for each year.') +
    listSec('results', p => one(p + '.year', L('વર્ષ (દા.ત. 2025-26)', 'Year (e.g. 2025-26)'), { max: 20 }) + bi(p + '.text', L('પરિણામની વિગત', 'Result details'), { area: 1, rows: 3, max: 1000 })),
  links: () => help('ઉપયોગી વેબસાઇટની કડીઓ. કડી https:// થી શરૂ થવી જોઈએ.', 'Links to useful websites. A link must start with https://.') +
    listSec('links', p => bi(p + '.label', L('નામ', 'Label'), { max: 200 }) + one(p + '.url', L('કડી', 'Link'), { type: 'url', max: 400, ph: 'https://…' }))
};
const eyeBtn = () => `<button type="button" class="btn" data-act="pwEye" aria-pressed="false" aria-label="${L('પાસવર્ડ બતાવો', 'Show password')}" title="${L('પાસવર્ડ બતાવો કે છુપાવો', 'Show or hide password')}">${icon('eye')}</button>`;
const loginForm = () => `<form data-form="login" class="card ed" style="max-width:520px" novalidate>
  <div class="f"><label for="lid">${L('લૉગિન ID', 'Login ID')}</label><input id="lid" name="username" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next"></div>
  <div class="f"><label for="lpw">${L('પાસવર્ડ', 'Password')}</label><div class="pw"><input id="lpw" name="password" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" enterkeyhint="go">${eyeBtn()}</div></div>
  <div id="lerr" class="ferr lerr" role="alert" aria-live="assertive">${esc(typeof LERR === 'function' ? LERR() : (LERR || ''))}</div>
  <button class="btn pri block" type="submit" id="lbtn">${icon('lock')} ${L('લૉગિન', 'Log in')}</button></form>`;
const conflictBox = area => ED.conflict !== area ? '' : `<div class="alert" role="alert" id="cfl"><b>${L('બીજા કોઈએ હમણાં ફેરફાર સાચવ્યા છે', 'Someone else saved changes just now')}</b><br><span class="small">${L('તમારા ફેરફારો નીચે જેમ છે તેમ જ છે, ગુમ થયા નથી. તેમનું સંસ્કરણ લોડ કરશો તો તમારા ન સાચવેલા ફેરફારો બદલાઈ જશે — પહેલાં તમારું લખેલું નોંધી લો.', 'Your edits are still shown below, nothing is lost. Loading their version replaces your unsaved edits here — note down what you typed first.')}</span><div class="row mt"><button type="button" class="btn pri" data-act="cflLoad" data-area="${area}">${L('તેમનું સંસ્કરણ લોડ કરો', 'Load their version')}</button><button type="button" class="btn" data-act="cflKeep">${L('મારા ફેરફારો રાખો', 'Keep my edits')}</button></div></div>`;
V.editor = () => {
  if (ED.stage === 'init') return `<div class="ed"><p class="muted">${L('તપાસી રહ્યા છીએ…', 'Checking…')}</p></div>`;
  if (ED.stage === 'login') return `<div class="ed">${h1(L('સ્ટાફ લૉગિન', 'Staff login'))}<p class="help">${L('આ ફક્ત કૉલેજના અધિકૃત સ્ટાફ માટે છે.', 'This page is only for authorised college staff.')}</p>${ED.offline ? `<div class="alert">${L('સર્વર સાથે જોડાઈ શકાતું નથી — સાઇટ સર્વર પરથી ખોલો (ફાઇલ તરીકે નહીં).', 'Cannot reach the server — open the site from the server (not as a local file).')}</div>` : ''}${loginForm()}<p><a href="#/">← ${L('સાઇટ પર પાછા', 'Back to the site')}</a></p></div>`;
  const tabs = tabsFor(ED.role), tab = tabs.find(t => t[0] === ED.tab) || tabs[0]; ED.tab = tab[0];
  const dd = ED.dirtyA || {};
  if (ED.ui.det && ED.priv && ED.priv.students.some(x => x.id === ED.ui.det)) return `<div class="ed">${offBar()}${detailView(ED.ui.det)}${barHtml()}</div>`;
  ED.ui.det = '';
  return `<div class="ed tab-${tab[0]}">${offBar()}${h1(ED.role === 'admin' ? L('સાઇટ અને સ્ટાફ માહિતી', 'Site and staff data') : L('સ્ટાફ વિભાગ', 'Staff area'))}
  ${ED.expired ? `<div class="alert" role="alert">${L('સત્ર પૂરું થયું — ફરી લૉગિન કરો. તમે લખેલી માહિતી સલામત છે.', 'Session expired — log in again. What you typed is kept.')}</div>${loginForm()}` : ''}
  <div class="tabs" role="tablist" aria-label="${L('વિભાગો', 'Sections')}">${tabs.map(t => `<button type="button" role="tab" id="edtab-${t[0]}" aria-controls="edpanel-${t[0]}" tabindex="${t[0] === tab[0] ? 0 : -1}" data-act="edTab" data-v="${t[0]}" data-dirty="${!!dd[tabArea(t[0])]}" aria-selected="${t[0] === tab[0]}">${L(t[1], t[2])}</button>`).join('')}</div>
  ${tabs.map(t => t[0] === tab[0] ? `<div role="tabpanel" id="edpanel-${t[0]}" aria-labelledby="edtab-${t[0]}" tabindex="0"><h2 class="sec">${L(t[1], t[2])}</h2>${draftBanner(tabArea(t[0]))}${conflictBox(tabArea(t[0]))}${SEC[t[0]]()}</div>` : `<div role="tabpanel" id="edpanel-${t[0]}" aria-labelledby="edtab-${t[0]}" hidden></div>`).join('')}
  ${barHtml()}</div>`;
};
/* the fixed bottom bar: Save (+ state + last saved time), the 2-minute reminder, and the ⋯ sheet button */
const barHtml = () => `<div class="edbar" id="edbar"><div class="remind" id="remind" hidden></div><span class="sr" id="edannounce" role="status" aria-atomic="true"></span><button type="button" class="btn pri save" data-act="edSave" id="edsave" aria-label="${saveScope(tabArea(ED.tab))}" aria-describedby="edstate edlast"${ED.busy ? ' disabled' : ''}>${icon('save')}<span class="sl"><span>${saveScope(tabArea(ED.tab))}</span><span class="st1"><span id="edstate"></span><span id="edlast" class="last">${esc(lastSavedTxt())}</span></span></span></button><button type="button" class="btn more" data-act="edMore" aria-haspopup="dialog" aria-label="${L('વધુ', 'More')}">⋯</button></div>`;
const offBar = () => `<div class="offbar" id="offbar" role="status" ${navigator.onLine === false ? '' : 'hidden'}>${L('ઇન્ટરનેટ નથી — ડ્રાફ્ટ ફોનમાં સાચવ્યો', 'No internet — draft kept on this phone')}</div>`;
const lastSavedTxt = () => { const at = ED.saved[tabArea(ED.tab)]; if (!at) return ''; const t = new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); return `${L('છેલ્લે સાચવ્યું', 'Last saved')}: ${t}`; };
/* after each render: start the session check, restore focus, refresh the status text */
function edPost() {
  if (route().path !== 'editor') return;
  if (ED.stage === 'init') edBoot();
  if (ED.stage === 'edit') {
    edMark(); growAll();
    const tb = $('.tabs'), a = $('.tabs [aria-selected=true]'); if (tb && a) tb.scrollLeft = Math.max(0, a.offsetLeft - (tb.clientWidth - a.offsetWidth) / 2);
  }
  if (ED.stage === 'edit' && typeof postStaff === 'function') postStaff();
  if (ED.focus) { const el = $('[data-p="' + ED.focus + '"]'); ED.focus = null; if (el) setTimeout(() => { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); }, 0); }
}
const J = { 'Content-Type': 'application/json' };
async function edBoot() {
  if (ED.booting) return; ED.booting = true;
  try {
    if (location.protocol === 'file:') throw new Error('file');
    const r = await apiFetch('/api/me', { cache: 'no-store' }); const j = await r.json();
    if (j && j.loggedIn) { ED.user = j.id; ED.role = j.role; await edLoad(true); } else ED.stage = 'login';
  } catch (e) { ED.stage = 'login'; ED.offline = true; }
  ED.booting = false; if (route().path === 'editor') render();
}
async function privLoad() {
  const r = await apiFetch('/api/private', { cache: 'no-store' });
  if (!r.ok) throw new Error('load');
  const j = await r.json(); ED.priv = normPriv(j.content); ED.privAt = j.at || 0; ED.privOrig = canon(ED.priv); ED.bad = {};
}
async function pubLoad() {
  const r = await apiFetch('/api/content?full=1', { cache: 'no-store' });
  if (!r.ok) throw new Error('load');
  const j = await r.json(); ED.data = normalize(j.content); ED.pubAt = j.at || 0; ED.orig = canon(ED.data);
}
async function profLoad() {
  const r = await apiFetch('/api/profile', { cache: 'no-store' });
  if (!r.ok) throw new Error('load');
  const j = await r.json(); ED.profile = fillItem(PROFT(), j.profile); ED.profOrig = canon(ED.profile);
}
async function edLoad(resume) {
  ED.data = ED.profile = ED.priv = null;
  if (ED.role === 'admin') await pubLoad(); else await profLoad();
  await privLoad();
  ED.uid = ED.user; ED.stage = 'edit'; ED.busy = false; ED.expired = false; ED.conflict = null; ED.dirty = false; ED.dirtyA = {}; ED.dirtySince = {}; ED.draftOffer = {};
  ED.saved = { priv: ED.privAt, pub: ED.pubAt };
  ED.tab = (resume && lastTab()) || tabsFor(ED.role)[0][0]; ED.examId = ''; ED.attDate = today(); ED.ui = uiDef();
  restoreFilter(); draftCheck();
}
let LERR = null;
const loginErr = m => { LERR = m || null; const e = $('#lerr'); if (e) e.textContent = typeof m === 'function' ? m() : (m || ''); };
FORMS.login = async (f, d) => {
  const id = (d.username || d.id || '').trim(), pw = d.password || '';
  if (!id || !pw) return loginErr(() => L('લૉગિન ID અને પાસવર્ડ બંને લખો', 'Enter both login ID and password'));
  const btn = $('#lbtn'); btn.disabled = true; loginErr('');
  try {
    const r = await apiFetch('/api/login', { method: 'POST', headers: J, body: JSON.stringify({ id, password: pw }) });
    if (r.ok) {
      const j = await r.json(); const same = ED.stage === 'edit' && ED.uid === (j.id || id) && ED.role === j.role; ED.user = j.id || id; ED.role = j.role; ED.offline = false;
      if (same) { ED.expired = false; ED.stage = 'edit'; render(); toast(L('ફરી લૉગિન થયું — હવે “સાચવો” દબાવો', 'Logged in again — now press Save'), 'ok'); }
      else { ED.stage = 'init'; await edLoad(); render(); }
      return;
    }
    $('#lpw').value = '';
    if (r.status === 429) { const j = await r.json().catch(() => ({})); const m = Math.max(1, Math.ceil((j.retryInSec || 900) / 60)); loginErr(() => '🔒 ' + L(`લૉક થયું છે — ${m} મિનિટ પછી ફરી પ્રયત્ન કરો`, `Locked — try again after ${m} minutes`)); }
    else if (r.status === 401) loginErr(() => L('લૉગિન ID અથવા પાસવર્ડ ખોટો છે', 'Wrong login ID or password'));
    else loginErr(() => L('કંઈક ખોટું થયું', 'Something went wrong') + ' (' + r.status + ')');
  } catch (e) { loginErr(() => L('સર્વર સાથે જોડાઈ શકાતું નથી', 'Cannot reach the server')); }
  finally { const b = $('#lbtn'); if (b) b.disabled = false; }
};
ACT.pwEye = el => { const i = $('#lpw'); if (!i) return; const show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.setAttribute('aria-pressed', String(show)); el.setAttribute('aria-label', show ? L('પાસવર્ડ છુપાવો', 'Hide password') : L('પાસવર્ડ બતાવો', 'Show password')); };
ACT.edTab = el => {
  ED.tab = el.dataset.v; ED.ui.attSum = false; rememberTab(); render(); window.scrollTo({ top: 0, behavior: 'instant' });
  // render() replaces the tab buttons, so transfer focus to the new selected tab.
  const selected = $('.tabs [aria-selected=true]'); if (selected) selected.focus({ preventScroll: true });
};
/* Manual-activation tab list: arrow keys move focus; Enter/Space selects via the native button click. */
document.addEventListener('keydown', e => {
  const el = e.target; if (e.isComposing || !el.matches || !el.matches('.tabs [role=tab]')) return;
  const tabs = $$('[role=tab]', el.closest('.tabs')), i = tabs.indexOf(el);
  let next;
  if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
  else if (e.key === 'ArrowLeft') next = tabs[(i + tabs.length - 1) % tabs.length];
  else if (e.key === 'Home') next = tabs[0];
  else if (e.key === 'End') next = tabs[tabs.length - 1];
  else return;
  e.preventDefault(); tabs.forEach(t => t.tabIndex = t === next ? 0 : -1);
  next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
document.addEventListener('focusout', e => {
  const list = e.target.closest && e.target.closest('.tabs[role=tablist]');
  if (list && (!e.relatedTarget || !list.contains(e.relatedTarget))) $$('[role=tab]', list).forEach(t => t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1);
});
ACT.edToggle = el => {
  const c = el.closest('.item'), [k, i] = c.dataset.item.split('.'), o = c.dataset.open !== 'true';
  ED.cs.set(listOf(k)[+i], o); c.dataset.open = o; el.setAttribute('aria-expanded', String(o)); if (o) growAll(c);
};
ACT.edAdd = el => { const k = el.dataset.k; if (ED.data[k].length >= MAXN[k]) return; const arr = ED.data[k]; arr.forEach(x => ED.cs.set(x, isOpen(x, arr))); const it = NEWITEM[k](); if (k === 'notices') it.date = today(); ED.cs.set(it, true); arr.push(it); ED.focus = `${k}.${ED.data[k].length - 1}.${FIRSTF[k]}`; edMark(); rerender(); };
ACT.edMove = el => { const k = el.dataset.k, i = +el.dataset.i, j = i + +el.dataset.d, a = ED.data[k]; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; edMark(); rerender(); const m = $(`[data-item="${k}.${j}"]`); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'center' }); };
ACT.edDel = el => {
  const k = el.dataset.k, i = +el.dataset.i, it = ED.data[k][i], nm = ITEMNAME[k];
  const pv = String(T(it.title) || T(it.name) || it.year || T(it.label) || '').slice(0, 60);
  confirmDlg(L('કાઢી નાખવું?', 'Delete?'), `${L(nm[0], nm[1])} ${i + 1}${pv ? ' (' + pv + ')' : ''} — ${L('આ કાઢી નાખવું છે? સાચવો ત્યાં સુધી સાઇટ પર ફેરફાર થતો નથી.', 'Delete this? The site does not change until you press Save.')}`, L('કાઢી નાખો', 'Delete'), () => { ED.data[k].splice(i, 1); edMark(); rerender(); }, null, true);
};
function edValidate() {
  const chk = (p, tab, name) => { const v = String(getp(p) || '').trim(); if (v && !URLOK.test(v)) return { p, tab, msg: `${name}: ${L('લિંક https:// થી શરૂ થવી જોઈએ', 'the link must start with https://')}` }; };
  let b = chk('contact.mapUrl', 'contact', L('નકશાની લિંક', 'Map link')); if (b) return b;
  for (let i = 0; i < ED.data.notices.length; i++) if ((b = chk(`notices.${i}.link`, 'notices', `${L('સૂચના', 'Notice')} ${i + 1}`))) return b;
  for (let i = 0; i < ED.data.links.length; i++) if ((b = chk(`links.${i}.url`, 'links', `${L('કડી', 'Link')} ${i + 1}`))) return b;
  const seen = new Set();
  for (let i = 0; i < ED.data.faculty.length; i++) {
    const f = ED.data.faculty[i]; f.owner = f.owner.trim().toLowerCase(); const p = `faculty.${i}.owner`, nm = `${L('અધ્યાપક', 'Faculty member')} ${i + 1}`;
    if (f.owner && !/^[a-z0-9._-]{1,40}$/.test(f.owner)) return { p, tab: 'faculty', msg: `${nm}: ${L('લૉગિન ID માં ફક્ત અંગ્રેજી અક્ષરો, આંકડા . _ - જ હોઈ શકે', 'the login ID can only have English letters, digits . _ -')}` };
    if (f.owner && seen.has(f.owner)) return { p, tab: 'faculty', msg: `${nm}: ${L('આ લૉગિન ID બીજા અધ્યાપકને પહેલેથી આપ્યું છે', 'this login ID is already linked to another entry')}` };
    seen.add(f.owner);
  }
  return null;
}
const expire = () => { ED.expired = true; ED.user = null; if (route().path === 'editor') { rerender(); window.scrollTo(0, 0); } };
const savedToast = at => { const t = new Date(at || Date.now()).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); toast(L(`સાચવ્યું ✓ ${t}`, `Saved ✓ ${t}`), 'ok'); };
/* one Save button: saves the area the current tab belongs to */
ACT.edSave = async () => {
  if (ED.busy || ED.stage !== 'edit') return false;
  let done = false;
  const area = tabArea(ED.tab); let url, body, bad;
  if (area === 'pub') {
    bad = edValidate();
    url = '/api/content'; body = { content: ED.data, baseAt: ED.pubAt };
  } else if (area === 'prof') {
    bad = !(ED.profile.name.gu.trim() || ED.profile.name.en.trim()) ? { p: 'profile.name.gu', tab: 'me', msg: L('નામ લખો', 'Enter your name') } : null;
    url = '/api/profile'; body = { profile: ED.profile };
  } else {
    bad = privValidate();
    url = '/api/private'; body = { content: ED.priv, baseAt: ED.privAt };
  }
  if (bad) {
    ED.tab = bad.tab; ED.focus = bad.p; if (bad.ex) { ED.examId = bad.ex; ED.ui.batch = ED.ui.sem = ''; } openFor(bad.p); render();
    const e = $('[data-err-for="' + bad.p + '"]'); if (e) e.textContent = bad.msg; toast(bad.msg, 'bad');
    if (bad.mk) { const m = $('[data-m="mark"][data-s="' + bad.mk + '"]'); if (m) { m.focus({ preventScroll: true }); m.scrollIntoView({ block: 'center' }); } }
    return false;
  }
  if (navigator.onLine === false) { draftWrite(area, true); toast(OFFMSG(), 'bad'); return false; }
  // Freeze exactly what the request sends. Staff can keep editing while the network is busy.
  const payload = JSON.stringify(body), sent = JSON.parse(payload), editorSession = ED.ui;
  ED.busy = true; const sb = $('#edsave'); if (sb) sb.disabled = true;
  try {
    const r = await apiFetch(url, { method: 'PUT', headers: J, body: payload });
    if (ED.ui !== editorSession) return false; // logout or a new editor session while in flight
    if (r.ok) {
      const j = await r.json().catch(() => ({}));
      if (ED.ui !== editorSession) return false;
      if (area === 'pub') { ED.orig = canon(sent.content); ED.pubAt = j.at || ED.pubAt; C = mergeC(DEFAULTS(), Object.assign({}, sent.content, { faculty: sent.content.faculty.map(({ owner, ...f }) => f) })); CONTENT_AT = j.at || Date.now(); }
      else if (area === 'prof') { ED.profOrig = canon(sent.profile); loadContent(); }
      else { ED.privOrig = canon(sent.content); ED.privAt = j.at || ED.privAt; }
      if (ED.conflict === area) ED.conflict = null;
      ED.saved[area] = j.at || Date.now(); delete ED.draftOffer[area];
      const pending = dirtyOf()[area]; if (pending) draftWrite(area, true); else draftClear(area);
      ED.expired = false; edMark(); if (route().path === 'editor' && tabArea(ED.tab) === area) { const c = $('#cfl'); if (c) c.remove(); const d = $('#drf'); if (d) d.remove(); }
      if (pending) toast(L('પહેલાના ફેરફારો સાચવ્યા — નવા ફેરફારો હજુ સાચવવાના બાકી છે', 'Earlier changes saved — newer changes are still unsaved'), 'ok'); else savedToast(j.at);
      done = !pending;
    } else if (r.status === 401) { expire(); toast(L('સત્ર પૂરું થયું, ફરી લૉગિન કરો', 'Session expired, log in again'), 'bad'); }
    else if (r.status === 409) { ED.conflict = area; rerender(); const c = $('#cfl'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'center' }); toast(L('બીજા કોઈએ હમણાં ફેરફાર સાચવ્યા છે', 'Someone else saved changes just now'), 'bad'); }
    else if (r.status === 403) toast(L('આ ભૂમિકાને આની પરવાનગી નથી', 'Your role is not allowed to do this'), 'bad');
    else if (r.status === 413) toast(L('માહિતી ખૂબ મોટી છે', 'The content is too large'), 'bad');
    else toast(L('સાચવી શકાયું નહીં, ફરી પ્રયત્ન કરો', 'Could not save, please try again') + ' (' + r.status + ')', 'bad');
  } catch (e) { if (ED.ui === editorSession) { draftWrite(area, true); toast(OFFMSG() + ' · ' + L('સર્વર સાથે જોડાઈ શકાતું નથી', 'Cannot reach the server'), 'bad'); } }
  finally { if (ED.ui === editorSession) { ED.busy = false; const b = $('#edsave'); if (b) b.disabled = false; } }
  return done;
};
/* conflict: offer their version; never merge silently */
ACT.cflKeep = () => { ED.conflict = null; rerender(); };
ACT.cflLoad = el => {
  const area = el.dataset.area;
  confirmDlg(L('તેમનું સંસ્કરણ લોડ કરવું?', 'Load their version?'), L('અહીંના તમારા ન સાચવેલા ફેરફારો તેમના સંસ્કરણથી બદલાઈ જશે.', 'Your unsaved edits in this area will be replaced by their version.'), L('લોડ કરો', 'Load'), async () => {
    try { if (area === 'pub') await pubLoad(); else await privLoad(); ED.conflict = null; rerender(); toast(L('તેમનું સંસ્કરણ લોડ થયું', 'Their version is loaded'), 'ok'); }
    catch (e) { toast(L('લોડ ન થયું', 'Could not load'), 'bad'); }
  }, null, true);
};
ACT.edView = () => { closeDlg(); location.hash = '#/'; };
ACT.edMore = () => dlgRe(() => openDlg(L('વધુ', 'More'), `<p class="small muted mb0">${L('લૉગિન', 'Logged in as')}: <b>${esc(ED.user || '—')}</b> · ${esc(roleLabel(ED.role))}</p>
  <button type="button" class="btn" data-act="edView">${icon('ext')} ${L('સાઇટ જુઓ', 'View site')}</button>
  <button type="button" class="btn" data-act="edHist">${icon('clockback')} ${L('ઇતિહાસ', 'History')}</button>
  <button type="button" class="btn ghost" data-act="edLogout">${icon('out')} ${L('લૉગઆઉટ', 'Logout')}</button>
  <p class="small muted mb0">${L('તમારા ફોનમાં 30 દિવસ લૉગિન રહેશે; બીજાના ફોન પર હોય તો લૉગઆઉટ કરો', 'Stays logged in for 30 days; log out if using someone else\'s phone')}</p>
  <div class="tip"><b>${icon('plus')} ${L('હોમ સ્ક્રીન પર ઉમેરો', 'Add to Home screen')}</b><ol><li>${L('Chrome: ઉપર જમણે ⋮ દબાવો', 'Chrome: tap ⋮ (top right)')}</li><li>${L('“હોમ સ્ક્રીન પર ઉમેરો” → “ઉમેરો”', '“Add to Home screen” → “Add”')}</li></ol></div>`,
  `<button type="button" class="btn ghost" data-act="closeDlg">${L('બંધ કરો', 'Close')}</button>`, { sheet: true }));
/* history is per area: admin on a public tab sees the site history; everything else sees the staff-data history */
const histArea = () => ED.role === 'admin' && tabArea(ED.tab) === 'pub' ? 'pub' : 'priv';
// Ignore late history/restore responses after local logout, a new login or a
// visit to a public page, including responses whose JSON parsing finishes late.
const activeHistorySession = session => ED.ui === session && ED.stage === 'edit' && !ED.expired && route().path === 'editor';
ACT.edHist = async () => {
  const area = histArea(), nm = area === 'pub' ? L('સાઇટની માહિતી', 'Site content') : L('સ્ટાફ ડેટા (તાલીમાર્થી, હાજરી, ગુણ)', 'Staff data (trainees, attendance, marks)');
  const session = ED.ui;
  if (!activeHistorySession(session)) return;
  try {
    const r = await apiFetch((area === 'pub' ? '/api/content' : '/api/private') + '?history=1', { cache: 'no-store' });
    if (!activeHistorySession(session)) return;
    if (r.status === 401) { expire(); toast(L('સત્ર પૂરું થયું, ફરી લૉગિન કરો', 'Session expired, log in again'), 'bad'); return; }
    if (!r.ok) throw new Error(r.status); const v = (await r.json()).versions || [];
    if (!activeHistorySession(session)) return;
    openDlg(L('ઇતિહાસ', 'History'), `<p class="small"><b>${nm}</b></p>` + (v.length ? `<p class="small muted">${L('જૂનું સંસ્કરણ ફોર્મમાં લોડ થશે; પછી “સાચવો” દબાવો.', 'An old version is loaded into the form; then press Save.')}</p><ul class="hist">${v.map((x, i) => `<li><span>${esc(fmtDT(x.at))}${i === 0 ? ` <span class="chip ok">${L('વર્તમાન', 'Current')}</span>` : ''}</span><button type="button" class="btn sm" data-act="edRestore" data-area="${area}" data-at="${esc(x.at)}">${L('પાછું લાવો', 'Restore')}</button></li>`).join('')}</ul>` : `<p>${L('હજી કોઈ સંસ્કરણ સાચવ્યું નથી.', 'No saved versions yet.')}</p>`), `<button class="btn ghost" data-act="closeDlg">${L('બંધ કરો', 'Close')}</button>`);
  } catch (e) { if (activeHistorySession(session)) toast(L('ઇતિહાસ લોડ ન થયો', 'Could not load history'), 'bad'); }
};
ACT.edRestore = async el => {
  const area = el.dataset.area === 'pub' ? 'pub' : 'priv', session = ED.ui;
  if (!activeHistorySession(session)) return;
  try {
    const r = await apiFetch((area === 'pub' ? '/api/content' : '/api/private') + '?restore=' + encodeURIComponent(el.dataset.at), { cache: 'no-store' });
    if (!activeHistorySession(session)) return;
    if (r.status === 401) { closeDlg(); expire(); return; }
    if (!r.ok) throw new Error(r.status); const j = await r.json();
    if (!activeHistorySession(session)) return;
    if (area === 'pub') ED.data = normalize(j.content); else { ED.priv = normPriv(j.content); ED.bad = {}; }
    closeDlg(); edMark(); render(); toast(L('ફોર્મમાં લોડ થયું — લાગુ કરવા “સાચવો” દબાવો', 'Loaded into the form — press Save to apply'), 'ok');
  } catch (e) { if (activeHistorySession(session)) toast(L('સંસ્કરણ લોડ ન થયું', 'Could not load that version'), 'bad'); }
};
ACT.edLogout = () => {
  closeDlg();
  const out = () => {
    // The local sign-out must not wait for a remote response.
    apiFetch('/api/logout', { method: 'POST', headers: J }).catch(() => {});
    ['pub', 'prof', 'priv'].forEach(a => { try { draftClear(a); } catch (e) { } }); // no trainee data left on the device after logout
    ED.stage = 'login'; ED.busy = false; ED.user = ED.uid = null; ED.role = ''; ED.data = ED.profile = ED.priv = null; ED.orig = ED.profOrig = ED.privOrig = ''; ED.dirty = false; ED.dirtyA = {}; ED.dirtySince = {}; ED.draftOffer = {}; ED.conflict = null; ED.expired = false; ED.tab = 'about'; ED.ui = uiDef();
    render(); toast(L('લૉગઆઉટ થયા', 'Logged out'), 'ok');
  };
  if (ED.dirty) confirmDlg(L('લૉગઆઉટ?', 'Log out?'), L('ફેરફારો સાચવ્યા નથી — લૉગઆઉટ કરવાથી તે ભૂંસાઈ જશે. પહેલાં સાચવો.', 'You have unsaved changes — logging out will discard them. Save first.'), L('લૉગઆઉટ', 'Log out'), out, null, true); else out();
};
/* leaving #/editor with unsaved changes asks first */
function navGuard(prev, next) {
  if (ED.bypass) { ED.bypass = false; return false; }
  if (!(ED.dirty && /^#\/editor/.test(prev || '') && !/^#\/editor/.test(next || ''))) return false;
  try { history.replaceState(null, '', prev); } catch (e) { }
  confirmDlg(L('ફેરફારો સાચવ્યા નથી', 'Unsaved changes'), L('તમે સાચવ્યા વિના જઈ રહ્યા છો. સાઇટ પર નવા ફેરફારો દેખાશે નહીં.', 'You are leaving without saving. The site will not show your new changes.'), L('છતાં જાઓ', 'Leave anyway'), () => { ED.bypass = true; lastHash = prev; location.hash = next; }, null, true);
  return true;
}
/* phone keyboard: keep the focused field visible, lift the fixed bar over the keyboard (iOS), Enter = next field */
let focT = 0;
const keepVisible = el => { if (document.activeElement === el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
document.addEventListener('focusin', e => { const el = e.target; if (el.matches && el.matches('#main input.mv') && el.select) { try { el.select(); } catch (x) { } } if (!(el.matches && el.matches('#main [data-p],#main [data-m],#main #lid,#main #lpw'))) return; clearTimeout(focT); focT = setTimeout(() => keepVisible(el), 350); });
if (window.visualViewport) {
  const vv = window.visualViewport;
  const upd = () => {
    const kb = vv.scale > 1.01 ? 0 : Math.max(0, Math.round(innerHeight - vv.height * vv.scale - vv.offsetTop));
    document.documentElement.style.setProperty('--kb', kb + 'px');
    const a = document.activeElement; if (kb > 0 && a && a.matches && a.matches('#main [data-p],#main [data-m],#main #lid,#main #lpw')) { clearTimeout(focT); focT = setTimeout(() => keepVisible(a), 120); }
  };
  vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd);
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return; const el = e.target;
  if (!(el.matches && el.matches('#main input[data-p],#main input[data-m]')) || el.type === 'checkbox' || el.type === 'date') return;
  if (el.classList.contains('mv') && el.value === '' && Date.now() - (ED.adv || 0) < 1500) { e.preventDefault(); return; } /* habit Enter right after auto-advance */
  e.preventDefault(); const all = $$('#main [data-p],#main [data-m]').filter(x => x.offsetParent && x.type !== 'checkbox'), n = all[all.indexOf(el) + 1]; if (n) n.focus(); else el.blur();
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => growAll());
window.addEventListener('beforeunload', e => { if (ED.dirty) { e.preventDefault(); e.returnValue = ''; } });
