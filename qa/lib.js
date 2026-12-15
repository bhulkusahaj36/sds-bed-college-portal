// Shared QA helpers: credentials from the environment, and a fresh local stack per run:
//   wrangler dev (the real Worker, KV in a brand-new temp dir)  ->  :API_PORT
//   dev-server.js (serves the site, proxies /api/*)              ->  :PORT
// Run any suite with:  . /path/to/qa-env.sh && node qa/qa-site.js
// qa-env.sh exports QA_ADMIN_ID/PW, QA_PROF_ID/PW, QA_PROF2_ID/PW. Passwords are never printed or stored in the repo.
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
const ROOT = path.resolve(__dirname, '..');
const PORT = +process.env.PORT || 8787, API_PORT = +process.env.API_PORT || 8788, BASE = `http://localhost:${PORT}`;

function creds(...who) {
  const out = {}, missing = [];
  for (const w of who) { const id = process.env[`QA_${w}_ID`], pw = process.env[`QA_${w}_PW`]; if (!id || !pw) missing.push(`QA_${w}_ID / QA_${w}_PW`); out[w.toLowerCase()] = { id, pw }; }
  if (missing.length) { console.error('Missing in the environment: ' + missing.join(', ') + ' (source qa-env.sh first)'); process.exit(2); }
  return out;
}
const portUp = p => new Promise(r => { const s = net.connect(p, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
async function waitFor(fn, ms, what) { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return; await new Promise(r => setTimeout(r, 250)); } throw new Error('timed out waiting for ' + what); }

async function startStack() {
  for (const p of [PORT, API_PORT]) if (await portUp(p)) throw new Error(`port ${p} is already in use; stop the other server first`);
  const persist = fs.mkdtempSync(path.join(os.tmpdir(), 'sds-qa-'));   // fresh, empty data on every run (like mktemp -d)
  const log = fs.openSync(path.join(persist, 'wrangler.log'), 'a');
  const api = spawn('npx', ['wrangler', 'dev', '--port', String(API_PORT), '--local', '--persist-to', persist, '--var', `ALLOWED_ORIGINS:http://localhost:${PORT}`], { cwd: path.join(ROOT, 'worker'), detached: true, stdio: ['ignore', log, log] });
  const site = spawn('node', ['dev-server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), API_PORT: String(API_PORT) }, detached: true, stdio: 'ignore' });
  const kill = () => { for (const c of [api, site]) { try { process.kill(-c.pid, 'SIGTERM'); } catch (e) { } } };
  process.on('exit', kill);
  /* stop() returns a promise that resolves when both ports are free again, so a suite can start a second stack */
  const stop = async () => { kill(); await waitFor(async () => !(await portUp(PORT)) && !(await portUp(API_PORT)), 15000, 'ports to free').catch(() => { }); };
  try {
    await waitFor(async () => { try { const r = await fetch(`${BASE}/api/content`); return r.ok; } catch (e) { return false; } }, 90000, 'the Worker (see ' + path.join(persist, 'wrangler.log') + ')');
  } catch (e) { kill(); throw e; }
  return { stop, persist, base: BASE };
}

/* page-side audit: horizontal scroll, input font sizes, tap targets */
const audit = () => ({
  hs: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  smallInputs: [...document.querySelectorAll('input,select,textarea')].filter(e => e.offsetParent && e.type !== 'checkbox' && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id || e.dataset.p || e.name),
  smallBtns: [...document.querySelectorAll('button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 44 - .5 || r.height < 44 - .5); }).map(e => (e.dataset.act || e.textContent.trim().slice(0, 12)) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)),
  smallLinks: [...document.querySelectorAll('#side a,.btn[href],.foot a,.brand')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 44 - .5; }).map(e => e.textContent.trim().slice(0, 14) + ':' + Math.round(e.getBoundingClientRect().height)),
  smallChecks: [...document.querySelectorAll('input[type=checkbox]')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.width < 24 || r.height < 24); }).map(e => e.dataset.p)
});

function reporter() {
  const fail = []; let tag = '';
  const ok = (c, m) => { if (!c) fail.push(tag + m); console.log((c ? 'PASS ' : 'FAIL ') + tag + m); };
  return { ok, fail, setTag: t => { tag = t; }, done: () => { console.log(fail.length ? `\n${fail.length} FAILED` : '\nALL PASSED'); return fail.length ? 1 : 0; } };
}
/* the Google Fonts request is stubbed so the suites run offline */
const stubFonts = ctx => ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
async function loginUI(page, c) {
  await page.goto(BASE + '/#/editor'); await page.waitForSelector('#lid');
  await page.fill('#lid', c.id); await page.fill('#lpw', c.pw); await page.click('#lbtn');
  await page.waitForSelector('#edsave', { timeout: 10000 });
}
const api = async (path, opts = {}) => { const r = await fetch(BASE + path, opts); let j = null; try { j = await r.json(); } catch (e) { } return { status: r.status, json: j }; };
async function token(c) { const r = await api('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: c.id, password: c.pw }) }); return r.json && r.json.token; }
const authed = async (c, path, method = 'GET', body) => { const t = await token(c); return api(path, { method, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t }, body: body ? JSON.stringify(body) : undefined }); };

module.exports = { ROOT, BASE, PORT, API_PORT, creds, startStack, audit, reporter, stubFonts, loginUI, api, authed, token };
