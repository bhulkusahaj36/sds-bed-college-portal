/* API location: GitHub Pages uses the Cloudflare Worker; local dev uses the same origin. Login token kept on this device only. */
const API_BASE = /\.github\.io$/.test(location.hostname) ? 'https://sds-college-api.shjpatel21.workers.dev' : '';
const TOK_KEY = 'sds.tok';
const getTok = () => { try { return localStorage.getItem(TOK_KEY) || ''; } catch (e) { return ''; } };
const setTok = t => { try { t ? localStorage.setItem(TOK_KEY, t) : localStorage.removeItem(TOK_KEY); } catch (e) { } };
async function apiFetch(path, opts = {}) {
  const headers = Object.assign({}, opts.headers || {}); const t = getTok(); if (t) headers.Authorization = 'Bearer ' + t;
  const r = await fetch(API_BASE + path, Object.assign({}, opts, { headers, credentials: API_BASE ? 'omit' : 'same-origin' }));
  if (path === '/api/login' && r.ok) { try { const j = await r.clone().json(); if (j.token) setTok(j.token); } catch (e) { } }
  if (path === '/api/logout') setTok('');
  return r;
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
const SOON = () => `<div class="empty">${L('વિગતો ટૂંક સમયમાં ઉમેરાશે', 'Details will be added soon')}</div>`;
const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');
const sortedNotices = () => C.notices.slice().sort((a, b) => (b.pinned === true) - (a.pinned === true) || byDateDesc(a, b));
const sortedEvents = () => { const t = today(); const up = C.events.filter(e => e.date && e.date >= t).sort((a, b) => a.date.localeCompare(b.date)); const rest = C.events.filter(e => !(e.date && e.date >= t)).sort(byDateDesc); return up.concat(rest); };
async function loadContent() {
  if (location.protocol === 'file:') return;
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 8000);
    const r = await apiFetch('/api/content', { cache: 'no-store', signal: ctl.signal }); clearTimeout(tm);
    if (!r.ok) return; const d = await r.json();
    if (d && d.content && typeof d.content === 'object') { C = mergeC(DEFAULTS(), d.content); CONTENT_AT = d.at || 0; if (!(typeof ED !== 'undefined' && route().path === 'editor')) rerender(); }
  } catch (e) { /* built-in defaults stay, silently */ }
}
