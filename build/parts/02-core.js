/* ===== CORE: helpers, session prefs, shell (header, nav, footer), router ===== */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
/* every editable value goes through esc() before it touches innerHTML */
const esc = s => String(s == null ? '' : s).replace(/[&<>"'`]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
const GDG = '૦૧૨૩૪૫૬૭૮૯';
const toAscii = s => String(s).replace(/[૦-૯]/g, c => GDG.indexOf(c));
const iso = d => d.toISOString().slice(0, 10);
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const SES_DEF = () => ({ ts: 'm', lang: 'gu', dataSaver: 'auto' });
let SES = SES_DEF();
const L = (g, e) => (SES.lang === 'en' && e) ? e : g;
function loadSession() { try { const o = JSON.parse(localStorage.getItem('sds.session') || 'null'); if (o && typeof o === 'object') SES = Object.assign(SES_DEF(), { lang: o.lang === 'en' ? 'en' : 'gu', ts: /^[sml]$/.test(o.ts) ? o.ts : 'm', dataSaver: /^(auto|on|off)$/.test(o.dataSaver) ? o.dataSaver : 'auto' }); } catch (e) { } }
function saveSession() { try { localStorage.setItem('sds.session', JSON.stringify(SES)); } catch (e) { } }
const fmtDate = s => { if (!s) return ''; const d = new Date(/^\d{4}-\d\d-\d\d$/.test(s) ? s + 'T00:00:00' : s); return isNaN(d) ? String(s) : d.toLocaleDateString(SES.lang === 'en' ? 'en-IN' : 'gu-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
const fmtDT = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString(SES.lang === 'en' ? 'en-IN' : 'gu-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }); };
const ACT = {}, FORMS = {};
const IC = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6', user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5', check: 'M20 6L9 17l-5-5',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', x: 'M18 6L6 18M6 6l12 12', info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  plus: 'M12 5v14M5 12h14', file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8',
  star: 'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3-6.2 3.3L7 14.2 2 9.3l6.9-1z', cap: 'M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5',
  ext: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3', map: 'M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z',
  mail: 'M4 4h16v16H4zM4 6l8 7 8-7', eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  up: 'M12 19V5M5 12l7-7 7 7', down: 'M12 5v14M19 12l-7 7-7-7', trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14', save: 'M5 3h12l4 4v14H5zM8 3v6h8V3M8 21v-7h8v7',
  clockback: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2', out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9'
};
const icon = (k, c = '') => `<svg viewBox="0 0 24 24" class="ic ${c}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[k] || IC.info}"/></svg>`;
const OFFICIAL = 'https://sdsbedcollege.org/';
const NAV = [['', 'home', 'મુખ્ય પાનું', 'Home'], ['about', 'info', 'પરિચય', 'About'], ['courses', 'book', 'અભ્યાસક્રમ (B.Ed)', 'B.Ed programme'], ['admission', 'cap', 'પ્રવેશ', 'Admission'], ['faculty', 'users', 'અધ્યાપકો', 'Faculty'], ['facilities', 'home', 'સુવિધાઓ', 'Facilities'], ['notices', 'bell', 'સૂચનાઓ', 'Notices'], ['events', 'clock', 'કાર્યક્રમો', 'Events'], ['results', 'star', 'પરિણામ', 'Results'], ['links', 'ext', 'ઉપયોગી કડીઓ', 'Useful links'], ['contact', 'phone', 'સંપર્ક', 'Contact']];
const V = Object.create(null);
const ALIAS = { enquiry: 'contact', grievance: 'contact' };
function route() {
  const raw = (location.hash || '#/').replace(/^#\/?/, '');
  try { const [p, q] = decodeURIComponent(raw).split('?'); return { path: p.replace(/\/$/, ''), q: q || '' }; }
  catch (e) { return { path: raw, q: '' }; } // malformed percent encoding: let the router use its ordinary home fallback
}
function go(p) { if (location.hash === '#/' + p) render(); else location.hash = '#/' + p; }
const SITE_TITLE = () => L('શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ, મુન્દ્રા · પરીક્ષણ આવૃત્તિ', 'Shree S. D. Shethia College of Education, Mundra · Testing version');
function pageTitle(path) {
  const item = NAV.find(n => n[0] === path);
  const name = path === 'editor' ? (typeof ED !== 'undefined' && ED.stage === 'edit' ? L('સ્ટાફ વિભાગ', 'Staff area') : L('સ્ટાફ લૉગિન', 'Staff login')) : item && path ? L(item[2], item[3]) : '';
  return (name ? name + ' · ' : '') + SITE_TITLE();
}
function render() {
  let { path } = route(); path = ALIAS[path] || path;
  if (!(path in V)) { path = ''; try { history.replaceState(null, '', '#/'); lastHash = '#/'; } catch (e) { } }
  document.documentElement.lang = SES.lang === 'en' ? 'en' : 'gu'; document.documentElement.dataset.ts = SES.ts;
  document.body.classList.toggle('ed-on', path === 'editor');
  const sk = $('.skip'); if (sk) sk.textContent = L('મુખ્ય વિભાગ પર જાઓ', 'Skip to main content');
  renderHeader(); renderNav(path); renderFoot();
  $('#main').innerHTML = V[path]();
  document.title = pageTitle(path);
  if (typeof edPost === 'function') edPost();
}
const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
const seg = (opts, cur, act, lab) => `<span class="seg" role="group" aria-label="${esc(lab)}">${opts.map(([v, t, name]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${cur === v}"${name ? ` aria-label="${esc(t + ' — ' + name)}"` : ''}>${t}</button>`).join('')}</span>`;
const LANGSEG = () => seg([['gu', 'ગુજ', L('ગુજરાતી', 'Gujarati')], ['en', 'EN', L('અંગ્રેજી', 'English')]], SES.lang, 'lang', L('ભાષા', 'Language'));
const TEXTSEG = () => seg([['s', L('અ', 'A'), L('નાના અક્ષર', 'Small text')], ['m', L('અ+', 'A+'), L('સામાન્ય અક્ષર', 'Standard text')], ['l', L('અ++', 'A++'), L('મોટા અક્ષર', 'Large text')]], SES.ts, 'ts', L('અક્ષર કદ', 'Text size'));
function monogram(sz = 40) { return `<svg class="mono" width="${sz}" height="${sz}" viewBox="0 0 48 48" role="img" aria-label="${L('એસ.ડી.એસ. પ્રતીક', 'SDS monogram')}"><circle cx="24" cy="24" r="22" fill="#fff" stroke="#e58e26" stroke-width="2"/><circle cx="24" cy="24" r="18" fill="none" stroke="#0e5a62" stroke-width="1" stroke-dasharray="1.5 2.5"/><text x="24" y="29" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="14" fill="#0e5a62">SDS</text></svg>`; }
function renderHeader() {
  if (route().path === 'editor') {
    $('#unoff').innerHTML = `<b>${L('પરીક્ષણ આવૃત્તિ — સત્તાવાર નથી', 'Testing version — not official')}</b> · <a href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${L('સત્તાવાર સાઇટ', 'Official site')}</a>`;
    $('#hdr').innerHTML = `<a class="brand" href="#/" aria-label="${L('સાઇટ પર જાઓ', 'Go to the site')}">${monogram(34)}<span><span class="t">${L('એસ.ડી.એસ. કૉલેજ', 'SDS College')}</span>${typeof ED !== 'undefined' && ED.stage === 'edit' && ED.role ? `<span class="s" id="rolechip">${esc(chipTxt())}</span>` : ''}</span></a><div class="hctl">${LANGSEG()}</div>`;
    return;
  }
  $('#unoff').innerHTML = `<b>${L('પરીક્ષણ આવૃત્તિ — આ કૉલેજની સત્તાવાર વેબસાઇટ હજી નથી; માહિતી અધૂરી હોઈ શકે', 'Testing version — not yet the college’s official website; information may be incomplete')}</b> · <a href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${L('સત્તાવાર વેબસાઇટ', 'Official website')}</a>`;
  $('#hdr').innerHTML = `<a class="brand public-brand" href="#/">${monogram(42)}<span class="brand-copy"><span class="t">${L('શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ', 'Shree S. D. Shethia College of Education')}</span><span class="s brand-location">${L('મુન્દ્રા · કચ્છ', 'Mundra · Kachchh')}</span></span></a>
  <div class="hctl public-controls">${LANGSEG()}${TEXTSEG()}
  <a class="btn sm off" href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${icon('ext')} ${L('સત્તાવાર વેબસાઇટ', 'Official website')}</a></div>`;
}
/* Desktop links wrap; on narrower screens the same links remain in a scrollable strip.
   Scroll buttons supplement native touch, trackpad and keyboard scrolling. They never change routes. */
const navChevron = dir => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${dir < 0 ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6'}"/></svg>`;
const navButton = dir => `<button type="button" class="nav-scroll" data-act="navScroll" data-v="${dir}" aria-controls="nav-list" aria-label="${dir < 0 ? L('પહેલાનાં પાનાં જુઓ', 'Show preceding pages') : L('આગળનાં પાનાં જુઓ', 'Show more pages')}" aria-disabled="true">${navChevron(dir)}</button>`;
function syncNavScroll(align = false) {
  const nav = $('#side'), list = $('#nav-list'); if (!nav || !list) return;
  const max = Math.max(0, list.scrollWidth - list.clientWidth);
  if (align && max > 1 && list.clientWidth) {
    const cur = $('[aria-current="page"]', list);
    if (cur) {
      const item = cur.getBoundingClientRect(), strip = list.getBoundingClientRect();
      // Centre the selected item without altering the page's vertical scroll or moving focus.
      list.scrollLeft = Math.max(0, Math.min(max, list.scrollLeft + item.left - strip.left + (item.width - list.clientWidth) / 2));
    }
  }
  const canScroll = list.clientWidth > 0 && max > 1;
  nav.dataset.scrollable = String(canScroll);
  const prev = $('[data-act="navScroll"][data-v="-1"]', nav), next = $('[data-act="navScroll"][data-v="1"]', nav);
  if (prev) prev.setAttribute('aria-disabled', String(!canScroll || list.scrollLeft <= 1));
  if (next) next.setAttribute('aria-disabled', String(!canScroll || list.scrollLeft >= max - 1));
}
ACT.navScroll = el => {
  const list = $('#nav-list'); if (!list || el.getAttribute('aria-disabled') === 'true') return;
  const dir = el.dataset.v === '-1' ? -1 : 1;
  list.scrollBy({ left: dir * Math.max(100, list.clientWidth * .8), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
};
function renderNav(path) {
  const nav = $('#side'), refresh = nav.dataset.lang !== SES.lang || !$('#nav-list'), changed = refresh || nav.dataset.path !== path;
  if (refresh) {
    nav.setAttribute('aria-label', L('કૉલેજનાં પાનાં', 'College pages'));
    nav.innerHTML = `<div class="nav-toolbar"><span class="nav-hint">${L('પાનાં જુઓ', 'Browse pages')}</span><div class="nav-actions">${navButton(-1)}${navButton(1)}</div></div><div id="nav-list" class="nav-list">${NAV.map(([p, ic, g, e]) => `<a href="#/${p}">${icon(ic)} <span>${L(g, e)}</span></a>`).join('')}</div>`;
    $('#nav-list').addEventListener('scroll', () => syncNavScroll(), { passive: true });
    nav.dataset.lang = SES.lang;
  }
  if (changed) {
    $$('#nav-list a').forEach(a => { if (a.getAttribute('href') === '#/' + path) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    nav.dataset.path = path;
  }
  syncNavScroll(changed);
}
function renderFoot() {
  const a = T(C.contact.address);
  $('#foot').innerHTML = `<div class="in"><div><b>${L('શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ', 'Shree S. D. Shethia College of Education')}</b><br><span class="pre">${esc(a)}</span><br><a href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${L('સત્તાવાર વેબસાઇટ', 'Official website')}</a></div>
  <div class="small">${L('આ પરીક્ષણ આવૃત્તિ છે — કૉલેજની સત્તાવાર વેબસાઇટ નથી; માહિતી અધૂરી હોઈ શકે. કૉલેજનો લોગો વાપર્યો નથી.', 'This is a testing version — not the college’s official website; information may be incomplete. The college logo is not used.')}</div>
  <div class="small"><a class="stafflink" href="#/editor">${L('સ્ટાફ લૉગિન', 'Staff login')}</a></div></div>`;
}
ACT.retryContent = () => { CONTENT_STATE = 'loading'; rerender(); loadContent(); };
/* The native #main fragment would be interpreted as a page by our hash router. */
ACT.skip = () => {
  const main = $('#main'), top = $('#top');
  main.focus({ preventScroll: true });
  const cover = getComputedStyle(top).position === 'sticky' ? top.offsetHeight : 0;
  window.scrollTo({ top: Math.max(0, main.getBoundingClientRect().top + window.scrollY - cover - 12), behavior: 'instant' });
};
/* ---- language switch: re-render in place; typed values, focus, open cards, tab, scroll and an open dialog survive ---- */
const fkey = el => el.id && !/^e\d+$/.test(el.id) ? '#' + el.id : el.dataset.p ? 'p:' + el.dataset.p : el.dataset.m ? 'm:' + el.dataset.m + ':' + (el.dataset.s || '') : el.name ? el.name + (el.type === 'radio' ? '=' + el.value : '') : '';
const FIELDS = ':is(input,textarea,select)';
function snapUi() {
  const a = document.activeElement, s = { f: [], det: $$('#main details').map(d => d.open), res: !!($('#eres') && $('#eres').innerHTML), dy: ($('#dlg') || {}).scrollTop || 0 };
  $$('#main ' + FIELDS + ', #dlg ' + FIELDS).forEach(el => { const k = fkey(el); if (!k || el.type === 'file') return; s.f.push({ k, dlg: !!el.closest('#dlg'), v: el.value, c: el.checked, foc: el === a, a: el.selectionStart, b: el.selectionEnd }); });
  return s;
}
function restoreUi(s, onlyDlg) {
  if (!onlyDlg) $$('#main details').forEach((d, i) => { if (s.det[i] != null) d.open = s.det[i]; });
  s.f.forEach(o => {
    if (!!o.dlg !== !!onlyDlg) return;
    const el = $$((onlyDlg ? '#dlg ' : '#main ') + FIELDS).find(x => fkey(x) === o.k); if (!el) return;
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = o.c; else if (el.value !== o.v) el.value = o.v;
    if (el.tagName === 'TEXTAREA' && typeof grow === 'function') grow(el);
    if (o.foc) { try { el.focus({ preventScroll: true }); if (o.a != null && el.setSelectionRange && /^(text|search|url|tel|email|)$/.test(el.type)) el.setSelectionRange(o.a, o.b); } catch (e) { } }
  });
}
/* dialogs that can be rebuilt register a thunk with dlgRe(); the others are closed (they hold no data of their own) */
let dlgReFn = null, dlgReNext = null;
const dlgRe = fn => { dlgReNext = fn; fn(); };
ACT.lang = el => {
  const v = el.dataset.v === 'en' ? 'en' : 'gu'; if (v === SES.lang) return;
  const onToggle = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-act=lang]')), snap = snapUi(), d = $('#dlg'), wasDlg = d && d.open, re = dlgReFn;
  SES.lang = v; saveSession(); rerender(); restoreUi(snap);
  const ef = $('form[data-form=elig]'); if (snap.res && ef && FORMS.elig) FORMS.elig(ef, formData(ef));
  if (wasDlg) { if (re) { dlgRe(re); restoreUi(snap, true); d.scrollTop = snap.dy; if (typeof esPrev === 'function' && $('#es_lines')) esPrev(); if (typeof imNextState === 'function' && $('#imp')) imNextState(); } else { confirmFn = cancelFn = null; closeDlg(); } }
  /* toasts were written in the old language: drop the plain ones; an Undo toast stays (action kept) and is re-labelled in the new language */
  $$('#toasts .toast:not(.undo), #dlg .toast').forEach(t => t.remove());
  $$('#toasts .toast.undo').forEach(t => { const sp = t.querySelector('span'), b = t.querySelector('button'); if (sp) sp.textContent = UNDO && UNDO.t === t && UNDO.mf ? UNDO.mf() : L('છેલ્લો ફેરફાર થયો', 'Last change made'); if (b) b.textContent = L('પાછું લાવો', 'Undo'); });
  if (typeof langPv === 'function') langPv();
  const t = $((wasDlg && d.open ? '#dlg' : '#hdr') + ' [data-act=lang][data-v="' + v + '"]'); if (t && onToggle) t.focus({ preventScroll: true });
};
ACT.ts = el => {
  SES.ts = /^[sml]$/.test(el.dataset.v) ? el.dataset.v : 'm'; saveSession();
  document.documentElement.dataset.ts = SES.ts;
  $$('[data-act=ts]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === SES.ts)));
  syncNavScroll(true);
  // No page rebuild: the focused control, typed values and eligibility result remain intact.
};
function toast(msg, kind = '') {
  const d = $('#dlg'); let box;
  if (d.open) { box = d.querySelector('.dlg-toasts'); if (!box) { box = document.createElement('div'); box.className = 'dlg-toasts'; box.setAttribute('role', 'status'); d.appendChild(box); } } else box = $('#toasts');
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; box.appendChild(t);
  while (box.children.length > 3) box.removeChild(box.firstElementChild);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, 4500);
}
let dlgOnClose = null;
function openDlg(title, body, foot = '', opts = {}) {
  const d = $('#dlg'); d.className = (opts.wide ? 'wide ' : '') + (opts.sheet ? 'sheet' : '');
  dlgReFn = dlgReNext; dlgReNext = null;
  d.innerHTML = (title ? `<div class="dlg-h"><h2 id="dlgt">${title}</h2><span class="dlg-ctl">${LANGSEG()}<button class="ibtn" data-act="closeDlg" aria-label="${L('બંધ કરો', 'Close')}">${icon('x')}</button></span></div>` : '') + `<div class="dlg-b">${body}</div>` + (foot ? `<div class="dlg-f">${foot}</div>` : '');
  if (title) d.setAttribute('aria-labelledby', 'dlgt'); dlgOnClose = opts.onClose || null; if (!d.open) d.showModal();
  const f = d.querySelector('.dlg-f .btn.pri,.dlg-f .btn,.dlg-b button,.dlg-b a'); if (f) f.focus();
}
const closeDlg = () => { const d = $('#dlg'); if (d.open) d.close(); };
ACT.closeDlg = closeDlg;
let confirmFn = null, cancelFn = null;
/* title/text/ok are plain text here; they are escaped */
function confirmDlg(title, text, ok, fn, cancel, danger) {
  confirmFn = fn; cancelFn = cancel || null;
  openDlg(esc(title), `<p>${esc(text)}</p>`, `<button class="btn ghost" data-act="confirmNo">${L('રદ કરો', 'Cancel')}</button><button class="btn ${danger ? 'danger' : 'pri'}" data-act="confirmOk">${esc(ok)}</button>`);
  if (danger) $('#dlg [data-act=confirmNo]').focus();
}
ACT.confirmOk = () => { const f = confirmFn; confirmFn = cancelFn = null; closeDlg(); if (f) f(); };
ACT.confirmNo = () => { const f = cancelFn; confirmFn = cancelFn = null; closeDlg(); if (f) f(); };
function formData(f) { const o = {}; new FormData(f).forEach((v, k) => { o[k] = v; }); return o; }
let lastHash = location.hash;
function wireEvents() {
  document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); fn(el, e); } });
  document.addEventListener('submit', e => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); const fn = FORMS[f.dataset.form]; if (fn) fn(f, formData(f)); });
  const bind = e => { const el = e.target.closest('[data-p]'); if (el && typeof edInput === 'function') edInput(el, e); };
  document.addEventListener('input', bind); document.addEventListener('change', bind);
  $('#dlg').addEventListener('close', () => { const f = dlgOnClose; dlgOnClose = null; dlgReFn = null; if (f) f(); });
  $('#dlg').addEventListener('click', e => { if (e.target === $('#dlg')) closeDlg(); });
  window.addEventListener('resize', () => syncNavScroll(true), { passive: true });
  // Web fonts may change link widths after first paint; refresh the actual scroll boundaries.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => syncNavScroll(true));
  window.addEventListener('hashchange', () => {
    if (typeof navGuard === 'function' && navGuard(lastHash, location.hash)) return;
    lastHash = location.hash; closeDlg(); render(); window.scrollTo({ top: 0, behavior: 'instant' });
    $('#main').focus({ preventScroll: true });
  });
}
/* ui helpers */
const card = (t, b, cls = '') => `<section class="card ${cls}">${t ? `<h2>${t}</h2>` : ''}${b}</section>`;
const kpi = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
const chip = (t, k = '') => `<span class="chip ${k}">${t}</span>`;
const h1 = (t, sub) => `<h1>${t}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}<svg class="rogan deco" viewBox="0 0 140 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 9c10-10 18-10 24 0s14 10 24 0 18-10 24 0 14 10 24 0 14-10 16-4"/><circle cx="70" cy="9" r="2.4" fill="currentColor"/></svg>`;
const fld = (id, label, inner) => `<div class="f"><label for="${id}">${label}</label>${inner}</div>`;
const sel = (id, opts, cur) => `<select id="${id}" name="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
