// Mobile QA (Pixel 7 + iPhone 13 emulation). Run:  . <qa-env.sh> && node qa/qa-mobile.js
// Needs ADMIN_ID, ADMIN_PASS_HASH, SESSION_SECRET, INSECURE_COOKIE=1 and QA_PW in the environment. Starts dev-server.js if nothing listens on PORT.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), net = require('net'), { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), PORT = +process.env.PORT || 8787, BASE = `http://localhost:${PORT}`;
const ID = process.env.ADMIN_ID, PW = process.env.QA_PW;
if (!ID || !PW) { console.error('Set ADMIN_ID and QA_PW'); process.exit(2); }
const SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const fail = []; let tag = ''; const ok = (c, m) => { if (!c) fail.push(tag + m); console.log((c ? 'PASS ' : 'FAIL ') + tag + m); };
const up = () => new Promise(r => { const s = net.connect(PORT, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
const wipe = () => fs.rmSync(path.join(ROOT, '.data'), { recursive: true, force: true });
const GU = 'પરીક્ષા સૂચના';

/* page-side audits */
const audit = () => ({
  hs: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  smallInputs: [...document.querySelectorAll('input,select,textarea')].filter(e => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id || e.dataset.p || e.name),
  smallBtns: [...document.querySelectorAll('button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 44 - .5 || r.height < 44 - .5); }).map(e => (e.dataset.act || e.textContent.trim().slice(0, 12)) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)),
  smallLinks: [...document.querySelectorAll('#side a,.btn[href],.foot a,.brand')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 44 - .5; }).map(e => e.textContent.trim().slice(0, 14) + ':' + Math.round(e.getBoundingClientRect().height))
});

async function run(name, dev, srvShots) {
  wipe(); tag = `[${name}] `;
  const browser = await chromium.launch(); const ctx = await browser.newContext({ ...dev });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  const shot = async n => { if (srvShots) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const vh = page.viewportSize().height;

  /* public home */
  await page.goto(BASE + '/'); await page.waitForSelector('.hero'); await page.waitForTimeout(300);
  let a = await page.evaluate(audit);
  ok(a.hs <= 0, 'home: no horizontal scroll'); ok(!a.smallInputs.length, 'home: inputs >= 16px ' + a.smallInputs); ok(!a.smallBtns.length, 'home: buttons >= 44px ' + a.smallBtns); ok(!a.smallLinks.length, 'home: nav/footer links >= 44px high ' + a.smallLinks);
  await shot('mobile-home');
  ok(await page.locator('link[rel=manifest]').count() === 1 && await page.locator('meta[name=theme-color]').count() === 1 && await page.locator('link[rel=apple-touch-icon]').count() === 1, 'manifest, theme-color and apple-touch-icon tags present');
  const mr = await page.request.get(BASE + '/manifest.webmanifest'); const mj = await mr.json();
  ok(mr.ok() && /manifest\+json/.test(mr.headers()['content-type']) && mj.name === 'SDS College' && mj.short_name === 'SDS' && mj.start_url === '/' && mj.display === 'standalone' && !!mj.theme_color, 'manifest served with the right type and fields');
  for (const i of mj.icons) ok((await page.request.get(BASE + i.src)).headers()['content-type'] === 'image/png', 'icon ' + i.src + ' is a PNG');
  ok((await page.request.get(BASE + '/apple-touch-icon.png')).ok(), 'apple-touch-icon.png served');

  /* login */
  await page.goto(BASE + '/#/editor'); await page.waitForSelector('#lid');
  ok(await page.getAttribute('#lid', 'autocomplete') === 'username' && await page.getAttribute('#lid', 'autocapitalize') === 'none' && await page.getAttribute('#lid', 'autocorrect') === 'off' && await page.getAttribute('#lpw', 'autocomplete') === 'current-password', 'login: autocomplete / autocapitalize / autocorrect attributes');
  a = await page.evaluate(audit); ok(a.hs <= 0 && !a.smallInputs.length && !a.smallBtns.length, 'login: no h-scroll, inputs >= 16px, buttons >= 44px ' + JSON.stringify(a));
  const unoffH = await page.evaluate(() => document.querySelector('#unoff').getBoundingClientRect().height); ok(unoffH < 40, 'editor banner is one short line (' + Math.round(unoffH) + 'px)');
  if (srvShots) { await page.fill('#lid', ID); await page.fill('#lpw', 'definitely-wrong-password'); await page.click('#lbtn'); await page.waitForFunction(() => document.querySelector('#lerr').textContent.length > 0);
    ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#lerr')).fontSize)) >= 18, 'login error text is large'); await shot('mobile-login'); }
  const loginResp = page.waitForResponse(r => r.url().endsWith('/api/login') && r.request().method() === 'POST' && r.ok());
  await page.fill('#lid', ID); await page.fill('#lpw', PW); await page.click('#lbtn'); const lr = await loginResp;
  ok(/Max-Age=2592000(;|$)/.test((await lr.allHeaders())['set-cookie'] || ''), 'session cookie Max-Age is 30 days (2592000)');
  const ck = (await ctx.cookies()).find(c => c.name === 'sds_s'); ok(ck && Math.abs(ck.expires - Date.now() / 1000 - 30 * 86400) < 3600, 'cookie expiry in the browser is about 30 days');
  await page.waitForSelector('#edsave');

  /* editor layout */
  await page.waitForTimeout(300);
  const lay = await page.evaluate(() => { const h = document.querySelector('#top').getBoundingClientRect().height, b = document.querySelector('#edbar'), r = b.getBoundingClientRect(); return { h, bar: r.height, pos: getComputedStyle(b).position, bottom: Math.round(r.bottom), vh: innerHeight, tabsRows: (() => { const t = [...document.querySelectorAll('.tabs button')]; return new Set(t.map(x => Math.round(x.getBoundingClientRect().top))).size; })(), sw: document.querySelector('.tabs').scrollWidth, cw: document.querySelector('.tabs').clientWidth }; });
  ok((lay.h + lay.bar) / lay.vh <= 0.25, `header (${Math.round(lay.h)}px) + bottom bar (${Math.round(lay.bar)}px) <= 25% of ${lay.vh}px`);
  ok(lay.pos === 'fixed' && lay.bottom === lay.vh && lay.bar <= 64, 'bottom bar is fixed, one ~56px row (' + Math.round(lay.bar) + 'px)');
  ok(lay.tabsRows === 1 && lay.sw > lay.cw, 'section chips are a single scrollable row');
  a = await page.evaluate(audit); ok(a.hs <= 0, 'editor: no horizontal scroll'); ok(!a.smallInputs.length, 'editor: inputs >= 16px ' + a.smallInputs); ok(!a.smallBtns.length, 'editor: buttons >= 44px ' + a.smallBtns);
  await shot('mobile-editor');
  /* more sheet */
  await page.tap('[data-act=edMore]'); await page.waitForSelector('dialog.sheet[open]');
  const sh = await page.evaluate(() => { const d = document.querySelector('dialog.sheet'), r = d.getBoundingClientRect(); return { txt: d.innerText, bottom: Math.round(r.bottom), vh: innerHeight, w: Math.round(r.width), vw: innerWidth, acts: [...d.querySelectorAll('[data-act]')].map(x => x.dataset.act) }; });
  ok(['edView', 'edHist', 'edLogout'].every(x => sh.acts.includes(x)) && /30 દિવસ/.test(sh.txt) && /30 days/.test(sh.txt) && /Add to Home screen/.test(sh.txt) && /હોમ સ્ક્રીન પર ઉમેરો/.test(sh.txt), '⋯ sheet has View site, History, Logout, 30-day note and Add to Home screen tip');
  ok(sh.bottom === sh.vh && sh.w === sh.vw, 'sheet is a full-width bottom sheet');
  a = await page.evaluate(audit); ok(!a.smallBtns.length, 'sheet: buttons >= 44px ' + a.smallBtns);
  await shot('mobile-more-sheet'); await page.tap('[data-act=closeDlg]'); await page.waitForFunction(() => !document.querySelector('#dlg[open]'));

  /* notices: add, collapsible card, Gujarati, autogrow */
  await page.tap('[data-act=edTab][data-v=notices]'); await page.waitForTimeout(200);
  const inView = await page.evaluate(() => { const t = document.querySelector('.tabs'), b = t.querySelector('[aria-selected=true]').getBoundingClientRect(), r = t.getBoundingClientRect(); return b.left >= r.left - 1 && b.right <= r.right + 1; });
  ok(inView, 'active chip is scrolled into view');
  await page.tap('[data-act=edAdd][data-k=notices]'); await page.waitForSelector('[data-p="notices.0.title.gu"]');
  await page.waitForTimeout(500);
  ok(await page.getAttribute('[data-item="notices.0"]', 'data-open') === 'true', 'new item opens expanded');
  ok(await page.evaluate(() => { const r = document.querySelector('[data-item="notices.0"]').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), 'new item is scrolled into view');
  const types = await page.evaluate(() => ({ d: document.querySelector('[data-p="notices.0.date"]').type, u: document.querySelector('[data-p="notices.0.link"]').type, um: document.querySelector('[data-p="notices.0.link"]').inputMode, ek: document.querySelector('[data-p="notices.0.title.gu"]').getAttribute('enterkeyhint') }));
  ok(types.d === 'date' && types.u === 'url' && types.um === 'url' && types.ek === 'next', 'notice fields: type=date, type=url + inputmode=url, enterkeyhint ' + JSON.stringify(types));
  await page.fill('[data-p="notices.0.title.gu"]', GU); await page.fill('[data-p="notices.0.title.en"]', 'Exam notice');
  ok((await page.textContent('[data-item="notices.0"] .tt b')).includes(GU), 'card header shows the title as you type');
  const h0 = await page.evaluate(() => document.querySelector('[data-p="notices.0.body.gu"]').getBoundingClientRect().height);
  await page.fill('[data-p="notices.0.body.gu"]', Array.from({ length: 10 }, (_, i) => 'લાઇન ' + i).join('\n'));
  const h1 = await page.evaluate(() => document.querySelector('[data-p="notices.0.body.gu"]').getBoundingClientRect().height);
  ok(h1 > h0 + 60, `textarea auto-grows (${Math.round(h0)} -> ${Math.round(h1)}px)`);
  await page.tap('[data-item="notices.0"] .ih'); ok(await page.getAttribute('[data-item="notices.0"]', 'data-open') === 'false' && !(await page.isVisible('[data-p="notices.0.title.gu"]')), 'tapping the card header collapses it');
  await page.tap('[data-item="notices.0"] .ih'); ok(await page.isVisible('[data-p="notices.0.title.gu"]'), '... and opens it again');
  await shot('mobile-editor-item-open');
  /* focused field stays clear of the fixed bar */
  await page.focus('[data-p="notices.0.link"]'); await page.waitForTimeout(900);
  const clear = await page.evaluate(() => { const f = document.activeElement.getBoundingClientRect(), b = document.querySelector('#edbar').getBoundingClientRect(); return f.bottom <= b.top + 1 && f.top >= 0; });
  ok(clear, 'focused field is scrolled clear of the bottom bar');
  /* save, toast placement */
  await page.tap('#edsave'); await page.waitForSelector('.toast');
  const tp = await page.evaluate(() => { const t = document.querySelector('.toast').getBoundingClientRect(), s = document.querySelector('#edsave').getBoundingClientRect(), f = document.querySelector('[data-p="notices.0.link"]').getBoundingClientRect(); const hit = (x, y) => !(x.right < y.left || x.left > y.right || x.bottom < y.top || x.top > y.bottom); return { t: [t.top, t.bottom], s: [s.top, s.bottom], f: [f.top, f.bottom, document.activeElement.id], text: document.querySelector('.toast').textContent, onSave: hit(t, s), onField: hit(t, f) }; });
  ok(/Saved|સાચવ્યું/.test(tp.text), 'save toast shown: ' + tp.text); ok(!tp.onSave && !tp.onField, 'toast does not cover the Save button or the focused field ' + JSON.stringify([tp.t, tp.s, tp.f]));
  ok(/All saved|બધું સાચવેલું/.test(await page.textContent('#edstate')), 'unsaved dot returns to "All saved" after saving');
  await page.fill('[data-p="notices.0.title.en"]', 'Exam notice 2'); ok(await page.locator('#edstate .dot:not(.ok)').count() === 1, 'unsaved-changes dot shows after typing');
  await page.tap('#edsave'); await page.waitForTimeout(300);
  a = await page.evaluate(audit); ok(a.hs <= 0 && !a.smallBtns.length && !a.smallInputs.length, 'editor with open card: no h-scroll, buttons >= 44, inputs >= 16 ' + JSON.stringify(a));
  /* every section, every item field type */
  for (const t of ['about', 'contact', 'faculty', 'events', 'programme', 'results', 'links']) {
    await page.tap(`[data-act=edTab][data-v=${t}]`); if (['faculty', 'events', 'results', 'links'].includes(t)) await page.tap(`[data-act=edAdd][data-k=${t}]`); await page.waitForTimeout(150);
    a = await page.evaluate(audit); ok(a.hs <= 0 && !a.smallBtns.length && !a.smallInputs.length, `section ${t}: no h-scroll, buttons >= 44, inputs >= 16 ${JSON.stringify(a)}`);
  }
  await page.tap('[data-act=edTab][data-v=contact]');
  ok(await page.evaluate(() => [document.querySelector('[data-p="contact.phone"]').type, document.querySelector('[data-p="contact.email"]').type]).then(x => x.join() === 'tel,email'), 'contact: type=tel and type=email');
  await page.reload(); await page.waitForSelector('#edsave'); await page.tap('[data-act=edTab][data-v=faculty]'); await page.tap('[data-act=edMore]'); await page.tap('[data-act=edLogout]');
  await page.waitForSelector('#lid'); ok(true, 'logout from the sheet works');
  await page.fill('#lid', ID); await page.fill('#lpw', PW); await page.click('#lbtn'); await page.waitForSelector('#edsave');

  /* public notices show the saved notice */
  await page.tap('[data-act=edMore]'); await page.tap('[data-act=edView]'); await page.waitForFunction(() => location.hash === '#/');
  await page.goto(BASE + '/#/notices'); await page.waitForFunction(t => document.querySelector('#main').innerText.includes(t), GU);
  ok(true, 'public notices page shows "' + GU + '"');
  a = await page.evaluate(audit); ok(a.hs <= 0 && !a.smallBtns.length, 'public notices page at device width OK ' + JSON.stringify(a));

  /* all public pages at 360px */
  await page.setViewportSize({ width: 360, height: 760 });
  for (const h of ['', 'about', 'courses', 'admission', 'faculty', 'facilities', 'notices', 'events', 'results', 'links', 'contact', 'editor']) {
    await page.goto(BASE + '/#/' + h); await page.waitForTimeout(150);
    a = await page.evaluate(audit); ok(a.hs <= 0 && !a.smallBtns.length && !a.smallInputs.length && !a.smallLinks.length, `360px #/${h}: no overflow, tap sizes and fonts OK ${a.hs > 0 || a.smallBtns.length || a.smallInputs.length || a.smallLinks.length ? JSON.stringify(a) : ''}`);
  }
  ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await browser.close();
}

(async () => {
  wipe(); let srv = null;
  if (!(await up())) { srv = spawn('node', ['dev-server.js'], { cwd: ROOT, env: process.env, stdio: 'ignore' }); for (let i = 0; i < 50 && !(await up()); i++) await new Promise(r => setTimeout(r, 100)); }
  await run('Pixel 7', devices['Pixel 7'], true);
  await run('iPhone 13', devices['iPhone 13'], false);
  if (srv) srv.kill(); wipe();
  console.log(fail.length ? `\n${fail.length} FAILED` : '\nALL PASSED'); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
