/* API location: GitHub Pages uses the Cloudflare Worker; local dev uses the same origin. Login token kept on this device only. */
const API_BASE = /\.github\.io$/.test(location.hostname) ? 'https://sds-college-api.shjpatel21.workers.dev' : '';
const TOK_KEY = 'sds.tok';
const getTok = () => { try { return localStorage.getItem(TOK_KEY) || ''; } catch (e) { return ''; } };
const setTok = t => { try { t ? localStorage.setItem(TOK_KEY, t) : localStorage.removeItem(TOK_KEY); } catch (e) { } };
async function apiFetch(path, opts = {}) {
  const headers = Object.assign({}, opts.headers || {}); const t = getTok(); if (t) headers.Authorization = 'Bearer ' + t;
  // End the local session even when the device is offline or the API is unreachable.
  // Send the captured token with a best-effort logout request, but never persist it again.
  let logoutTimer;
  if (path === '/api/logout') {
    setTok('');
    if (!opts.signal) { const ctl = new AbortController(); logoutTimer = setTimeout(() => ctl.abort(), 3000); opts = Object.assign({}, opts, { signal: ctl.signal }); }
  }
  try {
    const r = await fetch(API_BASE + path, Object.assign({}, opts, { headers, credentials: API_BASE ? 'omit' : 'same-origin' }));
    if (path === '/api/login' && r.ok) { try { const j = await r.clone().json(); if (j.token) setTok(j.token); } catch (e) { } }
    return r;
  } finally { clearTimeout(logoutTimer); }
}
/* ===== CONTENT: built-in defaults (facts from docs/00-brief.md only) + live content merged over them ===== */
const LS0 = (gu = '', en = '') => ({ gu, en });
const DEFAULTS = () => ({
  about: { intro: LS0(), principalMsg: LS0() },
  contact: { address: LS0('નજીક મહેશ નગર, અંજાર રોડ, સામે કુદરતી ઉપચાર કેન્દ્ર, મુન્દ્રા, જિ. કચ્છ, ગુજરાત', 'Near Mahesh Nagar, Anjar Road, Opp. Kudarati Upchar Kendra, Mundra, Dist. Kachchh, Gujarat'), phone: '', email: '', hours: LS0(), mapUrl: '' },
  faculty: [], notices: [], events: [],
  programme: { intake: '50', fees: LS0(), notes: LS0() },
  results: [], links: []
});
let C = DEFAULTS(), CONTENT_AT = 0;
/* public content is remembered on this device: a repeat visit paints at once from it, then refreshes in the background.
   CONTENT_STATE: 'loading' (first visit, nothing cached yet) | 'ok' | 'fail' (could not load and nothing cached) */
const PUBKEY = 'sds.pubc';
let CONTENT_STATE = location.protocol === 'file:' ? 'ok' : 'loading';
const isLS = o => o && typeof o === 'object' && !Array.isArray(o) && ('gu' in o || 'en' in o);
/* merge live over defaults: an empty live value keeps the default; arrays from live replace defaults */
function mergeC(def, live) {
  if (Array.isArray(def)) return Array.isArray(live) ? live : def;
  if (def && typeof def === 'object') {
    const o = {}; for (const k of Object.keys(def)) o[k] = mergeC(def[k], live && typeof live === 'object' ? live[k] : undefined); return o;
  }
  return typeof live === 'string' && live !== '' ? live : def;
}
/* text for the current language, falling back to the other language when empty */
const T = v => { if (v == null) return ''; if (typeof v === 'string') return v; const a = SES.lang === 'en' ? [v.en, v.gu] : [v.gu, v.en]; return a.find(x => typeof x === 'string' && x.trim() !== '') || ''; };
const tx = v => esc(T(v));
/* links are only ever put in href after this check */
const URLOK = /^(https?:\/\/|mailto:|tel:)/i;
const safeUrl = u => { u = String(u == null ? '' : u).trim(); return URLOK.test(u) && !/[\s<>"]/.test(u) ? u : ''; };
const link = (u, label) => { const s = safeUrl(u); const ext = /^https?:/i.test(s); return s ? `<a href="${esc(s)}" rel="noopener noreferrer"${ext ? ' target="_blank"' : ''}>${esc(label)}</a>` : esc(label); };
const SKEL = () => `<div class="card skel-card" role="status" aria-busy="true" aria-label="${esc(L('લોડ થઈ રહ્યું છે', 'Loading'))}"><div class="skel l1"></div><div class="skel l2"></div><div class="skel l3"></div></div>`;
const SOON = () => CONTENT_STATE === 'loading' ? SKEL() + SKEL()
  : CONTENT_STATE === 'fail' ? `<div class="empty retry" role="alert"><span>${L('માહિતી લોડ થઈ શકી નથી. ઇન્ટરનેટ તપાસીને ફરી પ્રયાસ કરો.', 'Could not load the latest information. Check your internet and try again.')}</span><button type="button" class="btn" data-act="retryContent">${L('ફરી પ્રયાસ', 'Try again')}</button></div>`
  : `<div class="empty">${L('વિગતો ટૂંક સમયમાં ઉમેરાશે', 'Details will be added soon')}</div>`;
const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');
const sortedNotices = () => C.notices.slice().sort((a, b) => (b.pinned === true) - (a.pinned === true) || byDateDesc(a, b));
const sortedEvents = () => { const t = today(); const up = C.events.filter(e => e.date && e.date >= t).sort((a, b) => a.date.localeCompare(b.date)); const rest = C.events.filter(e => !(e.date && e.date >= t)).sort(byDateDesc); return up.concat(rest); };
function loadCached() {
  try { const o = JSON.parse(localStorage.getItem(PUBKEY) || 'null'); if (o && o.content && typeof o.content === 'object') { C = mergeC(DEFAULTS(), o.content); CONTENT_AT = o.at || 0; CONTENT_STATE = 'ok'; } } catch (e) { }
}
async function loadContent() {
  if (location.protocol === 'file:') return;
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 12000);
    const r = await apiFetch('/api/content', { cache: 'no-store', signal: ctl.signal }); clearTimeout(tm);
    if (!r.ok) throw new Error('http');
    const d = await r.json(); const was = CONTENT_STATE;
    if (d && d.content && typeof d.content === 'object') {
      const changed = d.at !== CONTENT_AT || was !== 'ok'; C = mergeC(DEFAULTS(), d.content); CONTENT_AT = d.at || 0; CONTENT_STATE = 'ok';
      try { localStorage.setItem(PUBKEY, JSON.stringify({ at: CONTENT_AT, content: d.content })); } catch (e) { }
      if (changed && !(typeof ED !== 'undefined' && route().path === 'editor')) rerender();
    } else { CONTENT_STATE = 'ok'; if (was !== 'ok' && !(typeof ED !== 'undefined' && route().path === 'editor')) rerender(); }
  } catch (e) { /* cached or built-in content stays; with nothing cached the pages say so and offer Try again */
    if (CONTENT_STATE === 'loading') { CONTENT_STATE = 'fail'; if (!(typeof ED !== 'undefined' && route().path === 'editor')) rerender(); }
  }
}
