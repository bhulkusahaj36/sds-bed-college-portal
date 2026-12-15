/* ===== CORE: helpers, state, session, icons, shell ===== */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GDG = '૦૧૨૩૪૫૬૭૮૯';
const toAscii = s => String(s).replace(/[૦-૯]/g, c => GDG.indexOf(c));
const sum = a => a.reduce((x, y) => x + y, 0);
const pct = (a, b) => b ? Math.round(a * 1000 / b) / 10 : 0;
const iso = d => d.toISOString().slice(0, 10);
const today = () => iso(new Date());
const nowISO = () => new Date().toISOString();
const money = n => '₹' + Number(n).toLocaleString('en-IN');
const fmtDate = s => { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? s : d.toLocaleDateString(SES.lang === 'en' ? 'en-IN' : 'gu-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
const SES_DEF = () => ({ role: 'visitor', ts: 'm', lang: 'gu', dataSaver: 'auto', tour: { active: false, step: 0 }, lastActiveAt: null });
let SES = SES_DEF();
const L = (g, e) => (SES.lang === 'en' && e) ? e : g;
const nm = p => p ? esc(L(p.n, p.e)) : '—';
function loadSession() { try { const o = JSON.parse(localStorage.getItem('sds.session') || 'null'); if (o) SES = Object.assign(SES_DEF(), o); } catch (e) { } }
function saveSession() { try { localStorage.setItem('sds.session', JSON.stringify(SES)); } catch (e) { } }
let storageOK = true;
function save() { try { localStorage.setItem('sds.state.v1', JSON.stringify(S)); } catch (e) { storageOK = false; } }
function load() { try { const o = JSON.parse(localStorage.getItem('sds.state.v1') || 'null'); S = o && o.v === 1 ? o : seed(); } catch (e) { S = seed(); } }
let S = null;
const ACT = {}, FORMS = {}, CHG = {}, INP = {};
const IC = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6', user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5', check: 'M20 6L9 17l-5-5',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', print: 'M6 9V2h12v7M6 18H4v-7h16v7h-2M6 14h12v8H6z', download: 'M21 15v4H3v-4M7 10l5 5 5-5M12 15V3',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3', x: 'M18 6L6 18M6 6l12 12', info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  alert: 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01', plus: 'M12 5v14M5 12h14',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8', rupee: 'M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4 4 0 0 0 0-8',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', star: 'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3-6.2 3.3L7 14.2 2 9.3l6.9-1z',
  cap: 'M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5', ext: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20', map: 'M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  play: 'M6 4l14 8-14 8z'
};
const icon = (k, c = '') => `<svg viewBox="0 0 24 24" class="ic ${c}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[k] || IC.info}"/></svg>`;
const demo = () => `<span class="demo-chip">${L('ડેમો', 'Demo')}</span>`;
const verify = () => `<span class="chip warn">${L('(ચકાસો / verify)', '(verify)')}</span>`;
const ROLES = {
  visitor: { gu: 'મુલાકાતી', en: 'Visitor', home: '' }, student: { gu: 'તાલીમાર્થી શિક્ષક', en: 'Trainee teacher', home: 'student/dash' },
  faculty: { gu: 'અધ્યાપક', en: 'Faculty', home: 'faculty/att' }, mentor: { gu: 'માર્ગદર્શક શિક્ષક (પ્રેક્ટિસ શાળા)', en: 'Mentor teacher (practice school)', home: 'mentor/trainees' },
  principal: { gu: 'આચાર્ય', en: 'Principal', home: 'principal/dash' }, trustee: { gu: 'ટ્રસ્ટી', en: 'Trustee', home: 'trustee/dash' }, office: { gu: 'ઓફિસ / ક્લાર્ક', en: 'Office / clerk', home: 'office/admissions' }
};
const ME = { student: 'ST01', faculty: 'F02', mentor: 'M01', principal: 'F01', trustee: 'TR1', office: 'C01', visitor: 'V1' };
const STAFF_ROLES = ['faculty', 'mentor', 'principal', 'trustee', 'office'];
const isStaff = r => STAFF_ROLES.includes(r || SES.role);
const OFFICIAL = 'https://sdsbedcollege.org/';
const NAV = {
  visitor: [['', 'home', 'મુખ્ય પાનું', 'Home'], ['about', 'info', 'પરિચય', 'About'], ['courses', 'book', 'અભ્યાસક્રમ (B.Ed)', 'B.Ed course'], ['admission', 'cap', 'પ્રવેશ', 'Admission'], ['enquiry', 'search', 'પૂછપરછ / ટ્રૅક', 'Enquiry / track'], ['faculty', 'users', 'અધ્યાપકો', 'Faculty'], ['facilities', 'home', 'સુવિધાઓ', 'Facilities'], ['notices', 'bell', 'સૂચનાઓ', 'Notices'], ['events', 'clock', 'કાર્યક્રમો', 'Events'], ['gallery', 'star', 'ગૅલેરી', 'Gallery'], ['disclosure', 'file', 'ફરજિયાત જાહેરાત', 'Mandatory disclosure'], ['grievance', 'shield', 'ફરિયાદ · રેગિંગ · ICC', 'Grievance · ICC']],
  student: [['student/dash', 'home', 'ડેશબોર્ડ', 'Dashboard'], ['student/plans', 'file', 'પાઠ આયોજન', 'Lesson plans'], ['student/intern', 'cap', 'શાળા ઇન્ટર્નશિપ', 'Internship'], ['student/micro', 'play', 'સૂક્ષ્મ શિક્ષણ', 'Micro-teaching'], ['student/results', 'star', 'પરિણામ (આંતરિક)', 'Results'], ['student/fees', 'rupee', 'ફી રસીદ', 'Fees'], ['student/epc', 'check', 'EPC પ્રવૃત્તિ', 'EPC']],
  faculty: [['faculty/att', 'check', 'હાજરી', 'Attendance'], ['faculty/plans', 'file', 'પાઠ આયોજન સમીક્ષા', 'Plan review'], ['faculty/micro', 'play', 'સૂક્ષ્મ શિક્ષણ', 'Micro-teaching'], ['faculty/intern', 'cap', 'ઇન્ટર્નશિપ નિરીક્ષણ', 'Internship'], ['faculty/marks', 'star', 'આંતરિક ગુણ', 'Internal marks'], ['faculty/assign', 'book', 'અસાઇનમેન્ટ', 'Assignments']],
  mentor: [['mentor/trainees', 'users', 'મારા તાલીમાર્થી', 'My trainees'], ['mentor/lessons', 'check', 'પાઠ પુષ્ટિ', 'Confirm lessons']],
  principal: [['principal/dash', 'home', 'ડેશબોર્ડ', 'Dashboard'], ['principal/inbox', 'bell', 'મંજૂરી ઇનબોક્સ', 'Approvals'], ['principal/notices', 'file', 'સૂચનાઓ', 'Notices'], ['principal/naac', 'star', 'NAAC / IQAC', 'NAAC / IQAC'], ['principal/audit', 'shield', 'ઑડિટ લોગ', 'Audit log']],
  trustee: [['trustee/dash', 'home', 'ટ્રસ્ટી ડેશબોર્ડ', 'Trustee dashboard']],
  office: [['office/admissions', 'users', 'પ્રવેશ · દસ્તાવેજ', 'Admissions'], ['office/fees', 'rupee', 'ફી કાઉન્ટર', 'Fee counter'], ['office/certs', 'file', 'પ્રમાણપત્ર', 'Certificates'], ['office/schol', 'star', 'શિષ્યવૃત્તિ', 'Scholarships'], ['office/export', 'download', 'પરીક્ષા ફૉર્મ ડેટા', 'Exam form data']]
};
const V = {};
const NAV_BADGE = {
  'faculty/plans': () => S.plans.filter(p => p.status === 'submitted').length, 'principal/inbox': () => inboxItems().length,
  'mentor/trainees': () => S.lessons.filter(l => l.school === mySchool() && l.status === 'taught' && !l.obs).length,
  'office/admissions': () => S.enq.filter(e => e.status === 'new' || e.status === 'approved').length
};
function route() { const h = decodeURIComponent((location.hash || '#/').replace(/^#\/?/, '')); const [p, q] = h.split('?'); return { path: p.replace(/\/$/, ''), q: q || '' }; }
function go(p) { if (location.hash === '#/' + p) render(); else location.hash = '#/' + p; }
function render() {
  const { path } = route(); const seg = path.split('/')[0]; const pr = ROLES[seg] && seg !== 'visitor' ? seg : null;
  document.body.dataset.role = SES.role; document.documentElement.lang = SES.lang === 'en' ? 'en' : 'gu';
  document.documentElement.dataset.ts = SES.ts; document.body.classList.toggle('tour-on', !!(SES.tour && SES.tour.active));
  const sk = $('.skip'); if (sk) sk.textContent = L('મુખ્ય વિભાગ પર જાઓ', 'Skip to main content');
  renderHeader(); renderNav(path, pr); renderFoot();
  const m = $('#main'); let h;
  if (pr && pr !== SES.role) h = viewGate(pr);
  else if (path === 'tour') h = V.tour(); else { const f = V[path]; h = f ? f() : view404(); }
  m.innerHTML = h; if (typeof tourRail === 'function') tourRail();
  document.title = L('શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ, મુન્દ્રા · બિનસત્તાવાર ડેમો', 'Shree S. D. Shethia College of Education, Mundra · Unofficial demo');
  if (window.I18N) I18N.sync();
}
let renderRaw = render;
const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
const commit = fn => { fn(); save(); rerender(); };
const view404 = () => `<div class="card"><h1>404</h1><p>${L('આ પાનું મળ્યું નથી.', 'Page not found.')}</p><a class="btn pri" href="#/">${L('મુખ્ય પાનું', 'Home')}</a></div>`;
const viewGate = pr => `<div class="card" style="max-width:520px;margin:20px auto;text-align:center"><h1>${icon('lock')} ${L('ભૂમિકા બદલો', 'Switch role')}</h1><p>${L('આ વિભાગ માટે ભૂમિકા:', 'This section needs the role:')} <b>${esc(L(ROLES[pr].gu, ROLES[pr].en))}</b> ${demo()}</p><button class="btn pri" data-act="setRole" data-role="${pr}" data-stay="1">${L('આ ભૂમિકામાં જાઓ', 'Switch to this role')}</button></div>`;
function monogram(sz = 40) { return `<svg class="mono" width="${sz}" height="${sz}" viewBox="0 0 48 48" role="img" aria-label="SDS monogram"><circle cx="24" cy="24" r="22" fill="#fff" stroke="#e58e26" stroke-width="2"/><circle cx="24" cy="24" r="18" fill="none" stroke="#0e5a62" stroke-width="1" stroke-dasharray="1.5 2.5"/><text x="24" y="29" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="14" fill="#0e5a62">SDS</text></svg>`; }
const seg = (opts, cur, act, lab) => `<span class="seg" role="group" aria-label="${lab}">${opts.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</span>`;
function renderHeader() {
  $('#unoff').innerHTML = `<b>આ બિનસત્તાવાર ડેમો કન્સેપ્ટ છે — સત્તાવાર વેબસાઇટ નથી</b> / <b>Unofficial demo concept — not the official website</b> · <a href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${L('સત્તાવાર વેબસાઇટ', 'Official website')}</a>`;
  const r = ROLES[SES.role];
  $('#hdr').innerHTML = `<a class="brand" href="#/">${monogram(42)}<span><span class="t">${L('શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ', 'Shree S. D. Shethia College of Education')}</span><span class="s">${L('મુન્દ્રા · કચ્છ · ડેમો કન્સેપ્ટ', 'Mundra · Kachchh · Demo concept')}</span></span></a>
  <div class="hctl">${seg([['gu', 'ગુજ'], ['en', 'EN']], SES.lang, 'lang', 'Language')}${seg([['s', 'અ'], ['m', 'અ+'], ['l', 'અ++']], SES.ts, 'ts', L('અક્ષર કદ', 'Text size'))}
  <button class="btn sm" data-act="rolePicker">${icon('user')} ${esc(L(r.gu, r.en))}</button>${isStaff() ? `<button class="btn sm" data-act="lockNow" aria-label="${L('લૉક', 'Lock')}">${icon('lock')}</button>` : ''}
  <a class="btn sm" href="#/tour">${icon('play')} ${L('ટૂર', 'Tour')}</a><a class="btn sm off" href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${icon('ext')} ${L('સત્તાવાર વેબસાઇટ', 'Official website')}</a></div>`;
}
function renderNav(path, pr) {
  const role = pr || 'visitor'; const items = NAV[role];
  $('#side').setAttribute('aria-label', L('મેનુ', 'Menu'));
  $('#side').innerHTML = (pr ? `<a href="#/">${icon('home')} ${L('જાહેર સાઇટ', 'Public site')}</a><span class="grp">${esc(L(ROLES[pr].gu, ROLES[pr].en))}</span>` : '') + items.map(([p, ic, g, e]) => { const f = NAV_BADGE[p]; const n = f && pr ? f() : 0; return `<a href="#/${p}" ${p === path ? 'aria-current="page"' : ''}>${icon(ic)} ${L(g, e)}${n ? ` <span class="nb">${n}</span>` : ''}</a>`; }).join('');
  const cur = $('#side [aria-current]'); if (cur && cur.scrollIntoView && innerWidth < 900) { const s = $('#side'); s.scrollLeft = Math.max(0, cur.offsetLeft - 40); }
}
function renderFoot() {
  $('#foot').innerHTML = `<div class="in"><div><b>${L('શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ', 'Shree S. D. Shethia College of Education')}</b><br>${L('નજીક મહેશ નગર, અંજાર રોડ, સામે કુદરતી ઉપચાર કેન્દ્ર, મુન્દ્રા, જિ. કચ્છ, ગુજરાત', 'Near Mahesh Nagar, Anjar Road, Opp. Kudarati Upchar Kendra, Mundra, Dist. Kachchh, Gujarat')}<br>${L('સંપર્ક વિગતો: સત્તાવાર વેબસાઇટ જુઓ', 'Contact details: see the official website')} · <a href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${L('સત્તાવાર વેબસાઇટ', 'Official website')}</a></div>
  <div class="small">${L('આ બિનસત્તાવાર ડેમો કન્સેપ્ટ છે. બધા લોકો અને રેકોર્ડ કાલ્પનિક (ડેમો) છે; લોગો કૉપી કર્યો નથી.', 'This is an unofficial demo concept. All people and records are fictional (demo); the college logo is not used.')}</div>
  <div class="row small">${L('ડેટા-સેવર', 'Data saver')}: ${seg([['auto', 'Auto'], ['on', L('ચાલુ', 'On')], ['off', L('બંધ', 'Off')]], SES.dataSaver, 'saver', 'Data saver')}</div></div>`;
}
ACT.lang = el => { SES.lang = el.dataset.v; saveSession(); if (window.I18N) I18N.sync(); render(); };
ACT.ts = el => { SES.ts = el.dataset.v; saveSession(); render(); };
ACT.saver = el => { SES.dataSaver = el.dataset.v; saveSession(); document.documentElement.setAttribute('data-saver', el.dataset.v === 'on' ? 'on' : (el.dataset.v === 'off' ? 'off' : document.documentElement.getAttribute('data-saver'))); render(); };
ACT.rolePicker = () => openDlg(L('ભૂમિકા પસંદ કરો', 'Choose a role'), `<p class="small muted">${L('બધા વ્યક્તિ કાલ્પનિક છે (ડેમો). સ્ટાફ ભૂમિકાઓ માટે ડેમો PIN ૧૨૩૪.', 'All people are fictional (demo). Demo PIN for staff roles: 1234.')}</p><div class="g2">${Object.keys(ROLES).map(k => `<button class="btn ${k === SES.role ? 'pri' : ''}" data-act="setRole" data-role="${k}">${icon('user')} ${esc(L(ROLES[k].gu, ROLES[k].en))}</button>`).join('')}</div>`);
ACT.setRole = el => { const to = el.dataset.role; SES.role = to; saveSession(); closeDlg(); audit('role', 'session', ME[to]); save(); if (el.dataset.stay) render(); else go(ROLES[to].home); };
function toast(msg, kind = '') {
  const d = $('#dlg'); let box;
  if (d.open) { box = d.querySelector('.dlg-toasts'); if (!box) { box = document.createElement('div'); box.className = 'dlg-toasts'; box.setAttribute('role', 'status'); d.appendChild(box); } } else box = $('#toasts');
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; box.appendChild(t);
  while (box.children.length > 3) box.removeChild(box.firstElementChild);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, 3600);
}
let dlgOnClose = null;
function openDlg(title, body, foot = '', opts = {}) {
  const d = $('#dlg'); d.className = opts.wide ? 'wide' : '';
  d.innerHTML = (title ? `<div class="dlg-h"><h2 id="dlgt">${title}</h2><button class="ibtn" data-act="closeDlg" aria-label="${L('બંધ કરો', 'Close')}">${icon('x')}</button></div>` : '') + `<div class="dlg-b">${body}</div>` + (foot ? `<div class="dlg-f">${foot}</div>` : '');
  if (title) d.setAttribute('aria-labelledby', 'dlgt'); dlgOnClose = opts.onClose || null; if (!d.open) d.showModal();
  if (window.I18N) I18N.walk(d);
  const f = d.querySelector('input:not([type=hidden]),select,textarea,.dlg-f .btn.pri,.dlg-f .btn'); if (f) f.focus();
}
const closeDlg = () => { const d = $('#dlg'); if (d.open) d.close(); };
ACT.closeDlg = closeDlg;
let confirmFn = null;
function confirmDlg(title, text, ok, fn) { confirmFn = fn; openDlg(esc(title), `<p>${text}</p>`, `<button class="btn ghost" data-act="closeDlg">${L('રદ કરો', 'Cancel')}</button><button class="btn pri" data-act="confirmOk">${esc(ok)}</button>`); }
ACT.confirmOk = () => { const f = confirmFn; confirmFn = null; closeDlg(); if (f) f(); };
function sealSvg() { return `<svg class="seal" viewBox="0 0 96 96" width="84" height="84" aria-hidden="true"><defs><path id="sp" d="M48 48m-33 0a33 33 0 1 1 66 0a33 33 0 1 1-66 0"/></defs><circle cx="48" cy="48" r="45" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="48" cy="48" r="23" fill="none" stroke="currentColor"/><text font-size="8" font-weight="700" fill="currentColor"><textPath href="#sp">DEMO · SDS · MUNDRA · KACHCHH ·</textPath></text><text x="48" y="53" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">SDS</text></svg>`; }
const wm = () => `<div class="wm" aria-hidden="true">${L('નમૂનો / ડેમો — માન્ય નથી', 'SAMPLE / DEMO — NOT VALID')}</div>`;
function printDoc(html) { $('#print').innerHTML = wm() + html; document.body.classList.add('printing'); try { window.print(); } catch (e) { } }
window.addEventListener('afterprint', () => { document.body.classList.remove('printing'); $('#print').innerHTML = ''; });
const docHead = () => `<div class="lh">${monogram(54)}<div><b>${L('શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ, મુન્દ્રા', 'Shree S. D. Shethia College of Education, Mundra')}</b><br><span class="small">${L('અંજાર રોડ, મુન્દ્રા – કચ્છ 370421 · ડેમો નમૂનો', 'Anjar Road, Mundra – Kachchh 370421 · Demo sample')}</span></div></div>`;
function formData(f) { const o = {}; new FormData(f).forEach((v, k) => { o[k] = v; }); return o; }
function copyText(t) { const done = () => toast(L('કૉપી થયું', 'Copied'), 'ok'); try { navigator.clipboard.writeText(t).then(done, () => fb(t, done)); } catch (e) { fb(t, done); } }
function fb(t, done) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) { } a.remove(); done(); }
function download(name, text) { const b = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 500); }
ACT.copy = el => copyText(el.dataset.t);
function wireEvents() {
  document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); fn(el, e); } });
  document.addEventListener('submit', e => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); const fn = FORMS[f.dataset.form]; if (fn) fn(f, formData(f)); });
  document.addEventListener('input', e => { const el = e.target.closest('[data-inp]'); if (el && INP[el.dataset.inp]) INP[el.dataset.inp](el, e); });
  document.addEventListener('change', e => { const el = e.target.closest('[data-chg]'); if (el && CHG[el.dataset.chg]) CHG[el.dataset.chg](el, e); });
  $('#dlg').addEventListener('close', () => { const f = dlgOnClose; dlgOnClose = null; if (f) f(); });
  $('#dlg').addEventListener('click', e => { if (e.target === $('#dlg')) closeDlg(); });
  window.addEventListener('hashchange', () => { closeDlg(); render(); window.scrollTo(0, 0); });
}
/* ui helpers */
const card = (t, b, cls = '') => `<section class="card ${cls}">${t ? `<h2>${t}</h2>` : ''}${b}</section>`;
const kpi = (v, l, cls = '') => `<div class="kpi ${cls}"><div class="v">${v}</div><div class="l">${l}</div></div>`;
const bar = (p, cls = '') => `<div class="bar ${cls}" role="img" aria-label="${p}%"><i style="width:${Math.min(100, Math.max(0, p))}%"></i></div>`;
const tbl = (head, rows) => `<div class="tw"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${head.length}" class="muted">${L('કોઈ નોંધ નથી', 'No records')}</td></tr>`}</tbody></table></div>`;
const chip = (t, k = '') => `<span class="chip ${k}">${t}</span>`;
const h1 = (t, sub) => `<h1>${t} ${demo()}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}<svg class="rogan deco" viewBox="0 0 140 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 9c10-10 18-10 24 0s14 10 24 0 18-10 24 0 14 10 24 0 14-10 16-4"/><circle cx="70" cy="9" r="2.4" fill="currentColor"/></svg>`;
const fld = (id, label, inner) => `<div class="f"><label for="${id}">${label}</label>${inner}</div>`;
const sel = (id, opts, cur) => `<select id="${id}" name="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const timeAgo = at => fmtDate(at);
