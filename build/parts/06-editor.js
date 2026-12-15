/* ===== EDITOR (#/editor): staff login + content forms. Talks only to /api/*; no secrets in the client. ===== */
const ED = { stage: 'init', user: null, data: null, orig: '', tab: 'about', dirty: false, expired: false, busy: false, booting: false, offline: false, focus: null, bypass: false };
const B = (g, e) => `${g} / ${e}`;
const TABS = [['about', 'કૉલેજ વિશે', 'About'], ['contact', 'સંપર્ક', 'Contact'], ['faculty', 'અધ્યાપકો', 'Faculty'], ['notices', 'સૂચનાઓ', 'Notices'], ['events', 'કાર્યક્રમો', 'Events'], ['programme', 'અભ્યાસક્રમ', 'Programme'], ['results', 'પરિણામ', 'Results'], ['links', 'ઉપયોગી કડીઓ', 'Links']];
const NEWITEM = {
  faculty: () => ({ name: LS0(), role: LS0(), qual: LS0(), subjects: LS0(), exp: LS0(), bio: LS0() }),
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
const getp = p => p.split('.').reduce((o, k) => o == null ? o : o[k], ED.data);
function setp(p, v) { const ks = p.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], ED.data)[last] = v; }
function edMark() {
  ED.dirty = !!ED.data && JSON.stringify(ED.data) !== ED.orig;
  const s = $('#edstate'); if (s) s.innerHTML = ED.dirty ? `<span class="dirty">● ${B('ફેરફારો સાચવ્યા નથી', 'Unsaved changes')}</span>` : `<span class="saved">✓ ${B('બધું સાચવેલું છે', 'All saved')}</span>`;
}
function edInput(el) {
  if (ED.stage !== 'edit' || !ED.data) return;
  const p = el.dataset.p; if (!p) return;
  setp(p, el.type === 'checkbox' ? el.checked : el.value); edMark();
  const e = $('[data-err-for="' + p + '"]'); if (e) e.textContent = '';
}
let eidN = 0;
function ctl(p, o) {
  const id = 'e' + (++eidN), v = getp(p), mx = o.max ? ` maxlength="${o.max}"` : '';
  if (o.area) return `<textarea id="${id}" data-p="${p}" rows="${o.rows || 4}"${mx}>${esc(v)}</textarea>`;
  return `<input id="${id}" data-p="${p}" type="${o.type || 'text'}" value="${esc(v)}"${mx}${o.mode ? ` inputmode="${o.mode}"` : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}>`;
}
/* bilingual field: Gujarati and English boxes side by side (stacked on mobile) */
const bi = (p, label, o = {}) => `<div class="f"><div class="lab"><b>${label}</b></div><div class="bi"><div><label>ગુજરાતી (Gujarati)</label>${ctl(p + '.gu', o)}</div><div><label>English (અંગ્રેજી)</label>${ctl(p + '.en', o)}</div></div></div>`;
const one = (p, label, o = {}) => `<div class="f"><label>${label}</label>${o.hint ? `<p class="small muted" style="margin:0 0 4px">${o.hint}</p>` : ''}${ctl(p, o)}<div class="ferr" data-err-for="${p}" role="alert"></div></div>`;
const help = (g, e) => `<p class="help">${g}<br><span class="muted">${e}</span></p>`;
function listSec(k, fields) {
  const arr = ED.data[k], nm = ITEMNAME[k];
  return arr.map((it, i) => {
    const pv = String(T(it.title) || T(it.name) || it.year || T(it.label) || '').slice(0, 60);
    return `<div class="item" data-item="${k}.${i}"><div class="ih"><span>${nm[0]} / ${nm[1]} ${i + 1}${pv ? ' · ' + esc(pv) : ''}</span><span class="ibt">
    <button type="button" class="btn sm" data-act="edMove" data-k="${k}" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="${B('ઉપર ખસેડો', 'Move up')}">${icon('up')} ${B('ઉપર', 'Up')}</button>
    <button type="button" class="btn sm" data-act="edMove" data-k="${k}" data-i="${i}" data-d="1" ${i === arr.length - 1 ? 'disabled' : ''} aria-label="${B('નીચે ખસેડો', 'Move down')}">${icon('down')} ${B('નીચે', 'Down')}</button>
    <button type="button" class="btn sm danger" data-act="edDel" data-k="${k}" data-i="${i}" aria-label="${B('કાઢી નાખો', 'Delete')}">${icon('trash')} ${B('કાઢી નાખો', 'Delete')}</button></span></div>${fields(`${k}.${i}`, it)}</div>`;
  }).join('') + (arr.length >= MAXN[k] ? `<p class="muted">${B('મહત્તમ સંખ્યા પહોંચી ગઈ', 'Maximum number reached')} (${MAXN[k]})</p>` : `<button type="button" class="btn pri" data-act="edAdd" data-k="${k}">${icon('plus')} ${B('ઉમેરો', 'Add')}: ${nm[0]} / ${nm[1]}</button>`) + (arr.length ? '' : `<p class="muted mt">${B('હજી કંઈ ઉમેર્યું નથી', 'Nothing added yet')}</p>`);
}
const dateF = p => one(p, B('તારીખ', 'Date'), { type: 'date', max: 10 });
const SEC = {
  about: () => help('કૉલેજનો પરિચય અને આચાર્યનો સંદેશ લખો. ગુજરાતી અને અંગ્રેજી બંને ભરો; એક ખાલી હશે તો બીજી ભાષા દેખાશે.', 'Write the college introduction and the Principal’s message. Fill both languages; if one is empty the other is shown.') +
    bi('about.intro', B('કૉલેજ પરિચય', 'About the college'), { area: 1, rows: 7, max: 4000 }) + bi('about.principalMsg', B('આચાર્યનો સંદેશ', 'Principal’s message'), { area: 1, rows: 7, max: 4000 }),
  contact: () => help('સરનામું, ફોન, ઇમેઇલ, સમય અને નકશાની લિંક. ખાલી છોડેલી વિગત સાઇટ પર દેખાશે નહીં (સરનામું ખાલી હોય તો જૂનું સરનામું દેખાશે).', 'Address, phone, email, hours and a map link. Anything left empty is not shown (an empty address keeps the built-in one).') +
    bi('contact.address', B('સરનામું', 'Address'), { area: 1, rows: 3, max: 400 }) + one('contact.phone', B('ફોન', 'Phone'), { type: 'tel', max: 60, ph: '+91 …' }) + one('contact.email', B('ઇમેઇલ', 'Email'), { max: 120, mode: 'email', ph: 'name@example.com' }) +
    bi('contact.hours', B('સમય', 'Office hours'), { max: 200 }) + one('contact.mapUrl', B('નકશાની લિંક', 'Map link'), { type: 'url', max: 400, ph: 'https://…', hint: B('https:// થી શરૂ થવી જોઈએ', 'must start with https://') }),
  faculty: () => help('દરેક અધ્યાપક માટે “ઉમેરો” દબાવો. ઉપર/નીચે બટનથી ક્રમ બદલો. છેલ્લે “સાચવો” દબાવવાનું ભૂલશો નહીં.', 'Press “Add” for each faculty member. Use Up/Down to change the order. Remember to press Save at the end.') +
    listSec('faculty', p => bi(p + '.name', B('નામ', 'Name'), { max: 120 }) + bi(p + '.role', B('હોદ્દો', 'Designation'), { max: 120 }) + bi(p + '.qual', B('લાયકાત', 'Qualification'), { max: 300 }) + bi(p + '.subjects', B('વિષયો', 'Subjects'), { max: 300 }) + bi(p + '.exp', B('અનુભવ', 'Experience'), { max: 120 }) + bi(p + '.bio', B('ટૂંકો પરિચય', 'Short bio'), { area: 1, rows: 3, max: 1500 })),
  notices: () => help('મહત્વની (pinned) સૂચનાઓ સૌથી ઉપર દેખાય છે, પછી નવી તારીખ પ્રમાણે. મુખ્ય પાના પર તાજી ૩ સૂચનાઓ દેખાય છે.', 'Pinned notices appear first, then newest first. The home page shows the latest 3.') +
    listSec('notices', p => dateF(p + '.date') + `<div class="f"><label class="check"><input type="checkbox" data-p="${p}.pinned" ${getp(p + '.pinned') ? 'checked' : ''}> ${B('મહત્વની — ઉપર બતાવો', 'Pinned — show at the top')}</label></div>` + bi(p + '.title', B('શીર્ષક', 'Title'), { max: 300 }) + bi(p + '.body', B('વિગત', 'Details'), { area: 1, rows: 4, max: 3000 }) + one(p + '.link', B('લિંક (વૈકલ્પિક)', 'Link (optional)'), { type: 'url', max: 400, ph: 'https://…', hint: B('https:// થી શરૂ થવી જોઈએ', 'must start with https://') })),
  events: () => help('આવનારા કાર્યક્રમો પહેલાં દેખાય છે, પછી જૂના.', 'Upcoming events are shown first, then past ones.') +
    listSec('events', p => dateF(p + '.date') + bi(p + '.title', B('કાર્યક્રમનું નામ', 'Event title'), { max: 300 }) + bi(p + '.body', B('વિગત', 'Details'), { area: 1, rows: 3, max: 2000 })),
  programme: () => help('બેઠકોની સંખ્યા, ફી અને નોંધો. ફક્ત ચોક્કસ ખાતરી થયેલી રકમ જ લખો.', 'Number of seats, fees and notes. Write only amounts you are sure about.') +
    one('programme.intake', B('પ્રવેશ ક્ષમતા (બેઠકો)', 'Intake (seats)'), { max: 20, mode: 'numeric' }) + bi('programme.fees', B('ફી', 'Fees'), { area: 1, rows: 4, max: 1000 }) + bi('programme.notes', B('નોંધો', 'Notes'), { area: 1, rows: 5, max: 3000 }),
  results: () => help('દરેક વર્ષ માટે પરિણામની વિગત ઉમેરો.', 'Add the result details for each year.') +
    listSec('results', p => one(p + '.year', B('વર્ષ (દા.ત. 2025-26)', 'Year (e.g. 2025-26)'), { max: 20 }) + bi(p + '.text', B('પરિણામની વિગત', 'Result details'), { area: 1, rows: 3, max: 1000 })),
  links: () => help('ઉપયોગી વેબસાઇટની કડીઓ. કડી https:// થી શરૂ થવી જોઈએ.', 'Links to useful websites. A link must start with https://.') +
    listSec('links', p => bi(p + '.label', B('નામ', 'Label'), { max: 200 }) + one(p + '.url', B('કડી', 'Link'), { type: 'url', max: 400, ph: 'https://…' }))
};
const eyeBtn = () => `<button type="button" class="btn" data-act="pwEye" aria-pressed="false" aria-label="${B('પાસવર્ડ બતાવો', 'Show password')}" title="${B('પાસવર્ડ બતાવો / છુપાવો', 'Show / hide password')}">${icon('eye')}</button>`;
const loginForm = () => `<form data-form="login" class="card ed" style="max-width:520px" novalidate>
  <div class="f"><label for="lid">${B('લૉગિન ID', 'Login ID')}</label><input id="lid" name="id" autocomplete="username" autocapitalize="off" spellcheck="false"></div>
  <div class="f"><label for="lpw">${B('પાસવર્ડ', 'Password')}</label><div class="pw"><input id="lpw" name="password" type="password" autocomplete="current-password">${eyeBtn()}</div></div>
  <div id="lerr" class="ferr" role="alert" aria-live="assertive"></div>
  <button class="btn pri block" type="submit" id="lbtn">${icon('lock')} ${B('લૉગિન', 'Log in')}</button></form>`;
V.editor = () => {
  if (ED.stage === 'init') return `<div class="ed"><p class="muted">${B('તપાસી રહ્યા છીએ…', 'Checking…')}</p></div>`;
  if (ED.stage === 'login') return `<div class="ed">${h1(B('સ્ટાફ લૉગિન', 'Staff login'))}<p class="help">${B('આ ફક્ત કૉલેજના અધિકૃત સ્ટાફ માટે છે.', 'This page is only for authorised college staff.')}</p>${ED.offline ? `<div class="alert">${B('સર્વર સાથે જોડાઈ શકાતું નથી — સાઇટ સર્વર પરથી ખોલો (ફાઇલ તરીકે નહીં).', 'Cannot reach the server — open the site from the server (not as a local file).')}</div>` : ''}${loginForm()}<p><a href="#/">← ${B('સાઇટ પર પાછા', 'Back to the site')}</a></p></div>`;
  const tab = TABS.find(t => t[0] === ED.tab) || TABS[0];
  return `<div class="ed">${h1(B('સાઇટની માહિતી સંપાદિત કરો', 'Edit site content'))}<p class="small muted">${B('લૉગિન', 'Logged in as')}: <b>${esc(ED.user || '—')}</b></p>
  ${ED.expired ? `<div class="alert" role="alert">${B('સત્ર પૂરું થયું — ફરી લૉગિન કરો. તમે લખેલી માહિતી સલામત છે.', 'Session expired — log in again. What you typed is kept.')}</div>${loginForm()}` : ''}
  <div class="tabs" role="tablist" aria-label="${B('વિભાગો', 'Sections')}">${TABS.map(t => `<button type="button" role="tab" data-act="edTab" data-v="${t[0]}" aria-selected="${t[0] === tab[0]}">${t[1]} / ${t[2]}</button>`).join('')}</div>
  <h2>${tab[1]} / ${tab[2]}</h2>${SEC[tab[0]]()}
  <div class="edbar"><button type="button" class="btn pri" data-act="edSave" id="edsave">${icon('save')} ${B('સાચવો', 'Save')}</button><button type="button" class="btn" data-act="edView">${icon('ext')} ${B('પૂર્વદર્શન', 'View site')}</button><button type="button" class="btn" data-act="edHist">${icon('clockback')} ${B('ઇતિહાસ', 'History')}</button><button type="button" class="btn ghost" data-act="edLogout">${icon('out')} ${B('લૉગઆઉટ', 'Logout')}</button><span class="sp"></span><span id="edstate" aria-live="polite"></span></div></div>`;
};
/* after each render: start the session check, restore focus, refresh the status text */
function edPost() {
  if (route().path !== 'editor') return;
  if (ED.stage === 'init') edBoot();
  if (ED.stage === 'edit') edMark();
  if (ED.focus) { const el = $('[data-p="' + ED.focus + '"]'); ED.focus = null; if (el) { el.focus(); if (el.scrollIntoView) el.scrollIntoView({ block: 'center' }); } }
}
const J = { 'Content-Type': 'application/json', 'x-sds': '1' };
async function edBoot() {
  if (ED.booting) return; ED.booting = true;
  try {
    if (location.protocol === 'file:') throw new Error('file');
    const r = await fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' }); const j = await r.json();
    if (j && j.loggedIn) { ED.user = j.id; await edLoad(); } else ED.stage = 'login';
  } catch (e) { ED.stage = 'login'; ED.offline = true; }
  ED.booting = false; if (route().path === 'editor') render();
}
async function edLoad() {
  const r = await fetch('/api/content', { cache: 'no-store', credentials: 'same-origin' });
  if (!r.ok) throw new Error('load');
  const j = await r.json(); ED.data = normalize(j.content); ED.orig = JSON.stringify(ED.data); ED.dirty = false; ED.stage = 'edit'; ED.expired = false;
}
const loginErr = m => { const e = $('#lerr'); if (e) e.textContent = m; };
FORMS.login = async (f, d) => {
  const id = (d.id || '').trim(), pw = d.password || '';
  if (!id || !pw) return loginErr(B('લૉગિન ID અને પાસવર્ડ બંને લખો', 'Enter both login ID and password'));
  const btn = $('#lbtn'); btn.disabled = true; loginErr('');
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: J, credentials: 'same-origin', body: JSON.stringify({ id, password: pw }) });
    if (r.ok) {
      const j = await r.json(); ED.user = j.id || id; ED.offline = false;
      if (ED.data) { ED.expired = false; ED.stage = 'edit'; render(); toast(B('ફરી લૉગિન થયું — હવે “સાચવો” દબાવો', 'Logged in again — now press Save'), 'ok'); }
      else { await edLoad(); render(); }
      return;
    }
    $('#lpw').value = '';
    if (r.status === 429) { const j = await r.json().catch(() => ({})); const m = Math.max(1, Math.ceil((j.retryInSec || 900) / 60)); loginErr(`લૉક થયું છે — ${m} મિનિટ પછી ફરી પ્રયત્ન કરો / Locked — try again after ${m} minutes`); }
    else if (r.status === 401) loginErr(B('લૉગિન ID અથવા પાસવર્ડ ખોટો છે', 'Wrong login ID or password'));
    else loginErr(B('કંઈક ખોટું થયું', 'Something went wrong') + ' (' + r.status + ')');
  } catch (e) { loginErr(B('સર્વર સાથે જોડાઈ શકાતું નથી', 'Cannot reach the server')); }
  finally { const b = $('#lbtn'); if (b) b.disabled = false; }
};
ACT.pwEye = el => { const i = $('#lpw'); if (!i) return; const show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.setAttribute('aria-pressed', String(show)); el.setAttribute('aria-label', show ? B('પાસવર્ડ છુપાવો', 'Hide password') : B('પાસવર્ડ બતાવો', 'Show password')); };
ACT.edTab = el => { ED.tab = el.dataset.v; render(); window.scrollTo(0, 0); };
ACT.edAdd = el => { const k = el.dataset.k; if (ED.data[k].length >= MAXN[k]) return; const it = NEWITEM[k](); if (k === 'notices') it.date = today(); ED.data[k].push(it); ED.focus = `${k}.${ED.data[k].length - 1}.${FIRSTF[k]}`; edMark(); rerender(); };
ACT.edMove = el => { const k = el.dataset.k, i = +el.dataset.i, j = i + +el.dataset.d, a = ED.data[k]; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; edMark(); rerender(); const m = $(`[data-item="${k}.${j}"]`); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'center' }); };
ACT.edDel = el => {
  const k = el.dataset.k, i = +el.dataset.i, it = ED.data[k][i], nm = ITEMNAME[k];
  const pv = String(T(it.title) || T(it.name) || it.year || T(it.label) || '').slice(0, 60);
  confirmDlg(B('કાઢી નાખવું?', 'Delete?'), `${nm[0]} / ${nm[1]} ${i + 1}${pv ? ' (' + pv + ')' : ''} — ${B('આ કાઢી નાખવું છે? સાચવો ત્યાં સુધી સાઇટ પર ફેરફાર થતો નથી.', 'Delete this? The site does not change until you press Save.')}`, B('કાઢી નાખો', 'Delete'), () => { ED.data[k].splice(i, 1); edMark(); rerender(); }, null, true);
};
function edValidate() {
  const chk = (p, tab, name) => { const v = String(getp(p) || '').trim(); if (v && !URLOK.test(v)) return { p, tab, msg: `${name}: ${B('લિંક https:// થી શરૂ થવી જોઈએ', 'the link must start with https://')}` }; };
  let b = chk('contact.mapUrl', 'contact', B('નકશાની લિંક', 'Map link')); if (b) return b;
  for (let i = 0; i < ED.data.notices.length; i++) if ((b = chk(`notices.${i}.link`, 'notices', `${B('સૂચના', 'Notice')} ${i + 1}`))) return b;
  for (let i = 0; i < ED.data.links.length; i++) if ((b = chk(`links.${i}.url`, 'links', `${B('કડી', 'Link')} ${i + 1}`))) return b;
  return null;
}
const expire = () => { ED.expired = true; ED.user = null; if (route().path === 'editor') { rerender(); window.scrollTo(0, 0); } };
ACT.edSave = async () => {
  if (ED.busy || ED.stage !== 'edit') return;
  const bad = edValidate();
  if (bad) { ED.tab = bad.tab; ED.focus = bad.p; render(); const e = $('[data-err-for="' + bad.p + '"]'); if (e) e.textContent = bad.msg; toast(bad.msg, 'bad'); return; }
  ED.busy = true; const sb = $('#edsave'); if (sb) sb.disabled = true;
  try {
    const r = await fetch('/api/content', { method: 'PUT', headers: J, credentials: 'same-origin', body: JSON.stringify({ content: ED.data }) });
    if (r.ok) {
      const j = await r.json().catch(() => ({})); ED.orig = JSON.stringify(ED.data); C = mergeC(DEFAULTS(), ED.data); CONTENT_AT = j.at || Date.now(); ED.expired = false; edMark();
      const t = new Date(j.at || Date.now()).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      toast(`સાચવ્યું ✓ ${t} / Saved ✓ ${t}`, 'ok');
    } else if (r.status === 401) { expire(); toast(B('સત્ર પૂરું થયું, ફરી લૉગિન કરો', 'Session expired, log in again'), 'bad'); }
    else if (r.status === 413) toast(B('માહિતી ખૂબ મોટી છે', 'The content is too large'), 'bad');
    else toast(B('સાચવી શકાયું નહીં, ફરી પ્રયત્ન કરો', 'Could not save, please try again') + ' (' + r.status + ')', 'bad');
  } catch (e) { toast(B('સર્વર સાથે જોડાઈ શકાતું નથી — માહિતી હજી અહીં છે', 'Cannot reach the server — your text is still here'), 'bad'); }
  finally { ED.busy = false; const b = $('#edsave'); if (b) b.disabled = false; }
};
ACT.edView = () => { location.hash = '#/'; };
ACT.edHist = async () => {
  try {
    const r = await fetch('/api/content?history=1', { cache: 'no-store', credentials: 'same-origin' });
    if (r.status === 401) { expire(); toast(B('સત્ર પૂરું થયું, ફરી લૉગિન કરો', 'Session expired, log in again'), 'bad'); return; }
    if (!r.ok) throw new Error(r.status); const v = (await r.json()).versions || [];
    openDlg(B('ઇતિહાસ', 'History'), v.length ? `<p class="small muted">${B('જૂનું સંસ્કરણ ફોર્મમાં લોડ થશે; પછી “સાચવો” દબાવો.', 'An old version is loaded into the form; then press Save.')}</p><ul class="hist">${v.map((x, i) => `<li><span>${esc(fmtDT(x.at))}${i === 0 ? ` <span class="chip ok">${B('વર્તમાન', 'Current')}</span>` : ''}</span><button type="button" class="btn sm" data-act="edRestore" data-at="${esc(x.at)}">${B('પાછું લાવો', 'Restore')}</button></li>`).join('')}</ul>` : `<p>${B('હજી કોઈ સંસ્કરણ સાચવ્યું નથી.', 'No saved versions yet.')}</p>`, `<button class="btn ghost" data-act="closeDlg">${B('બંધ કરો', 'Close')}</button>`);
  } catch (e) { toast(B('ઇતિહાસ લોડ ન થયો', 'Could not load history'), 'bad'); }
};
ACT.edRestore = async el => {
  try {
    const r = await fetch('/api/content?restore=' + encodeURIComponent(el.dataset.at), { cache: 'no-store', credentials: 'same-origin' });
    if (r.status === 401) { closeDlg(); expire(); return; }
    if (!r.ok) throw new Error(r.status); const j = await r.json();
    ED.data = normalize(j.content); closeDlg(); edMark(); render(); toast(B('ફોર્મમાં લોડ થયું — લાગુ કરવા “સાચવો” દબાવો', 'Loaded into the form — press Save to apply'), 'ok');
  } catch (e) { toast(B('સંસ્કરણ લોડ ન થયું', 'Could not load that version'), 'bad'); }
};
ACT.edLogout = () => {
  const out = async () => {
    try { await fetch('/api/logout', { method: 'POST', headers: J, credentials: 'same-origin' }); } catch (e) { }
    ED.stage = 'login'; ED.user = null; ED.data = null; ED.orig = ''; ED.dirty = false; ED.expired = false; ED.tab = 'about';
    render(); toast(B('લૉગઆઉટ થયા', 'Logged out'), 'ok');
  };
  if (ED.dirty) confirmDlg(B('લૉગઆઉટ?', 'Log out?'), B('ફેરફારો સાચવ્યા નથી. છતાં લૉગઆઉટ કરવું છે?', 'You have unsaved changes. Log out anyway?'), B('લૉગઆઉટ', 'Log out'), out, null, true); else out();
};
/* leaving #/editor with unsaved changes asks first */
function navGuard(prev, next) {
  if (ED.bypass) { ED.bypass = false; return false; }
  if (!(ED.dirty && /^#\/editor/.test(prev || '') && !/^#\/editor/.test(next || ''))) return false;
  try { history.replaceState(null, '', prev); } catch (e) { }
  confirmDlg(B('ફેરફારો સાચવ્યા નથી', 'Unsaved changes'), B('તમે સાચવ્યા વિના જઈ રહ્યા છો. સાઇટ પર નવા ફેરફારો દેખાશે નહીં.', 'You are leaving without saving. The site will not show your new changes.'), B('છતાં જાઓ', 'Leave anyway'), () => { ED.bypass = true; lastHash = prev; location.hash = next; }, null, true);
  return true;
}
window.addEventListener('beforeunload', e => { if (ED.dirty) { e.preventDefault(); e.returnValue = ''; } });
