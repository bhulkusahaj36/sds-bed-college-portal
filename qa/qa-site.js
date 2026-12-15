// QA for the live-content site + editor. Run:  . <qa-env.sh> && node qa/qa-site.js
// Needs ADMIN_ID, ADMIN_PASS_HASH, SESSION_SECRET, INSECURE_COOKIE=1 and QA_PW in the environment (the password is never stored in the repo).
// Starts dev-server.js itself if nothing listens on PORT (default 8787). Wipes .data/ before and after.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), net = require('net'), { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), PORT = +process.env.PORT || 8787, BASE = `http://localhost:${PORT}`;
const ID = process.env.ADMIN_ID, PW = process.env.QA_PW;
if (!ID || !PW) { console.error('Set ADMIN_ID and QA_PW (see README)'); process.exit(2); }
const SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
const XSS = '<img src=x onerror=window.__x=1>';
const up = () => new Promise(r => { const s = net.connect(PORT, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
const wipe = () => fs.rmSync(path.join(ROOT, '.data'), { recursive: true, force: true });
(async () => {
  wipe(); let srv = null;
  if (!(await up())) { srv = spawn('node', ['dev-server.js'], { cwd: ROOT, env: process.env, stdio: 'ignore' }); for (let i = 0; i < 50 && !(await up()); i++) await new Promise(r => setTimeout(r, 100)); }
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const main = () => page.evaluate(() => document.querySelector('#main').innerText);
  const hscroll = async () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const toastText = async () => { await page.waitForSelector('.toast', { timeout: 5000 }).catch(() => { }); return page.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|')); };
  const fill = (p, v) => page.fill(`[data-p="${p}"]`, v);
  const save = async () => { await page.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); await page.click('#edsave'); return toastText(); };

  /* 1 public home */
  await page.goto(BASE + '/'); await page.waitForSelector('.hero'); await page.waitForTimeout(300);
  ok(errs.length === 0, 'public home loads with no console errors ' + JSON.stringify(errs));
  const banner = await page.textContent('#unoff');
  ok(banner.includes('પરીક્ષણ આવૃત્તિ — આ કૉલેજની સત્તાવાર વેબસાઇટ હજી નથી; માહિતી અધૂરી હોઈ શકે') && banner.includes('Testing version — not yet the college’s official website; information may be incomplete'), 'banner text (gu + en)');
  ok(await page.locator('#unoff a[href="https://sdsbedcollege.org/"]').count() === 1, 'banner keeps the Official website link');
  ok(await page.locator('meta[name=robots][content="noindex,nofollow"]').count() === 1, 'robots noindex meta');
  const home = await main(); ok(/Details will be added soon|વિગતો ટૂંક સમયમાં ઉમેરાશે/.test(home), 'empty notices show the friendly "details soon" text');
  ok(!/ડેમો|Demo|fictional/i.test(await page.evaluate(() => document.body.innerText)), 'no demo / fictional wording left on home');
  ok(await page.locator('#hdr a[href="#/editor"], #side a[href="#/editor"]').count() === 0 && await page.locator('#foot a[href="#/editor"]').count() === 1, 'Staff login link only in the footer');
  await page.screenshot({ path: SHOTS + '/home-1440.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(150); await page.screenshot({ path: SHOTS + '/home-390.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });

  /* 2 wrong password (one attempt only: the account locks after 10) */
  await page.goto(BASE + '/#/editor'); await page.waitForSelector('#lid');
  await page.screenshot({ path: SHOTS + '/editor-login-1440.png' });
  await page.fill('#lid', ID); await page.fill('#lpw', 'definitely-wrong-password'); await page.click('#lbtn');
  await page.waitForFunction(() => document.querySelector('#lerr').textContent.length > 0);
  ok(/ખોટો|Wrong/.test(await page.textContent('#lerr')), 'wrong password shows the error');
  /* eye toggle */
  await page.click('[data-act=pwEye]'); ok(await page.getAttribute('#lpw', 'type') === 'text', 'eye button shows the password'); await page.click('[data-act=pwEye]'); ok(await page.getAttribute('#lpw', 'type') === 'password', 'eye button hides it again');

  /* 3 login */
  await page.fill('#lid', ID); await page.fill('#lpw', PW); await page.click('#lbtn');
  await page.waitForSelector('#edsave', { timeout: 8000 }); ok(true, 'login with the QA account works');
  await page.reload(); await page.waitForSelector('#edsave', { timeout: 8000 }); ok(true, 'after reload /api/me keeps the session');

  /* 4 add faculty + notices, save */
  await page.click('[data-act=edTab][data-v=faculty]'); await page.click('[data-act=edAdd][data-k=faculty]');
  await fill('faculty.0.name.gu', 'ડૉ. ટેસ્ટ ઉમેદવાર'); await fill('faculty.0.name.en', 'Dr QA Tester ' + XSS); await fill('faculty.0.role.en', 'Professor');
  await fill('faculty.0.bio.gu', 'પહેલી લાઇન\nબીજી લાઇન');
  ok(/Unsaved|સાચવ્યા નથી/.test(await page.textContent('#edstate')), 'unsaved indicator appears after typing');
  await page.click('[data-act=edTab][data-v=notices]'); await page.click('[data-act=edAdd][data-k=notices]'); await page.click('[data-act=edAdd][data-k=notices]');
  await fill('notices.0.title.gu', 'જૂની મહત્વની સૂચના'); await fill('notices.0.title.en', 'Old pinned notice'); await fill('notices.0.date', '2020-01-01'); await page.check('[data-p="notices.0.pinned"]');
  await fill('notices.1.title.gu', 'નવી સૂચના'); await fill('notices.1.title.en', 'New plain notice'); await fill('notices.1.body.gu', XSS + '\nsecond line'); await fill('notices.1.link', 'https://example.org/page');
  let t = await save(); ok(/Saved|સાચવ્યું/.test(t) && /\d/.test(t), 'save shows a success toast with the time: ' + t);
  ok(/All saved|બધું સાચવેલું/.test(await page.textContent('#edstate')), 'indicator returns to "All saved"');
  /* link validation in the editor */
  await fill('notices.1.link', 'javascript:alert(1)'); t = await save();
  ok(/https:\/\//.test(await page.textContent('[data-err-for="notices.1.link"]')), 'editor refuses a javascript: link with a clear message');
  await fill('notices.1.link', 'https://example.org/page'); await page.click('[data-act=edTab][data-v=faculty]'); await fill('faculty.0.role.en', 'Professor v2'); t = await save(); ok(/Saved|સાચવ્યું/.test(t), 'second save works (history now has 2 versions)');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  ok(await hscroll() <= 0, 'editor (logged in) has no horizontal scroll at 390'); await page.screenshot({ path: SHOTS + '/editor-390.png' });
  await page.setViewportSize({ width: 360, height: 800 }); await page.waitForTimeout(150); ok(await hscroll() <= 0, 'editor has no horizontal scroll at 360');
  await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(150); await page.screenshot({ path: SHOTS + '/editor-1440.png' });

  /* 5 public pages show the content, safely */
  const pub = await ctx.newPage(); const perrs = []; pub.on('pageerror', e => perrs.push(e.message));
  await pub.goto(BASE + '/#/faculty'); await pub.waitForSelector('#main h1'); await pub.waitForFunction(() => /ટેસ્ટ|QA Tester/.test(document.querySelector('#main').innerText));
  let ft = await pub.evaluate(() => document.querySelector('#main').innerText);
  ok(ft.includes('ડૉ. ટેસ્ટ ઉમેદવાર'), 'faculty page shows the new member');
  await pub.click('[data-act=lang][data-v=en]'); ft = await pub.evaluate(() => document.querySelector('#main').innerText);
  ok(ft.includes('Dr QA Tester') && ft.includes('Professor') && !ft.includes('ડૉ. ટેસ્ટ'), 'EN mode shows the English values');
  ok(ft.includes(XSS), 'XSS value shows as literal text on the faculty page');
  ok(await pub.evaluate(() => window.__x) === undefined && await pub.locator('#main img[src=x]').count() === 0, 'XSS: window.__x stays undefined and no <img> was created');
  await pub.goto(BASE + '/#/notices'); await pub.waitForFunction(() => /Old pinned|New plain/.test(document.querySelector('#main').innerText));
  const titles = await pub.evaluate(() => [...document.querySelectorAll('#main .card h2')].map(h => h.innerText));
  ok(/Old pinned/.test(titles[0]) && /New plain/.test(titles[1]), 'notices: pinned first, then newest first ' + JSON.stringify(titles));
  const nt = await pub.evaluate(() => document.querySelector('#main').innerText);
  ok(nt.includes(XSS) && await pub.evaluate(() => window.__x) === undefined, 'XSS text in a notice body is literal');
  ok(await pub.locator('#main a[href="https://example.org/page"][rel~=noopener]').count() === 1, 'valid https link is a real link with rel=noopener');
  ok(await pub.evaluate(() => getComputedStyle(document.querySelector('#main p.pre')).whiteSpace) === 'pre-line', 'body text uses white-space:pre-line');
  await pub.goto(BASE + '/#/'); await pub.waitForFunction(() => /Old pinned/.test(document.querySelector('#main').innerText)); ok(true, 'home shows latest notices');
  /* javascript: link arriving from the API is still not clickable (server cleaning bypassed by a mock) */
  const mock = await ctx.newPage();
  await mock.route('**/api/content', r => r.request().method() === 'GET' ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ at: 1, content: { notices: [{ date: '2026-01-01', title: { gu: 'x', en: 'Bad link notice' }, body: { gu: '', en: '' }, link: 'javascript:alert(1)', pinned: false }], links: [{ label: { gu: '', en: 'Evil' }, url: 'javascript:alert(2)' }], contact: { mapUrl: 'javascript:alert(3)', phone: '', email: '' } } }) }) : r.continue());
  await mock.goto(BASE + '/#/notices'); await mock.waitForFunction(() => /Bad link notice/.test(document.querySelector('#main').innerText));
  await mock.goto(BASE + '/#/links'); await mock.waitForFunction(() => /Evil/.test(document.querySelector('#main').innerText));
  await mock.goto(BASE + '/#/contact'); await mock.waitForTimeout(300);
  ok(await mock.locator('a[href^="javascript" i]').count() === 0, 'javascript: links are never rendered as links');
  await mock.close();
  /* routes + no-scroll on public pages */
  for (const h of ['#/trainee', '#/student/dash', '#/office/admissions', '#/tour', '#/constructor']) { await pub.goto(BASE + '/' + h); await pub.waitForSelector('.hero'); ok(await pub.evaluate(() => location.hash) === '#/' && await pub.locator('.hero').count() === 1, 'old route ' + h + ' falls back to home'); }
  for (const w of [360, 1440]) { await pub.setViewportSize({ width: w, height: 800 }); let worst = 0; for (const h of ['', 'about', 'courses', 'admission', 'faculty', 'facilities', 'notices', 'events', 'results', 'links', 'contact', 'editor']) { await pub.goto(BASE + '/#/' + h); await pub.waitForTimeout(120); worst = Math.max(worst, await pub.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)); } ok(worst <= 0, `no horizontal scroll at ${w}px on all pages (overflow ${worst})`); }
  ok(perrs.length === 0, 'no page errors on public pages ' + JSON.stringify(perrs)); await pub.close();

  /* 6 history */
  await page.click('[data-act=edMore]'); await page.click('[data-act=edHist]'); await page.waitForSelector('.hist li');
  const hn = await page.locator('.hist li').count(); ok(hn >= 2, 'history lists ' + hn + ' versions (>= 2)');
  await page.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  await page.click('.hist li:last-child [data-act=edRestore]'); t = await toastText();
  ok(/Loaded|લોડ/.test(t), 'restore loads a version into the form');
  ok(/Unsaved|સાચવ્યા નથી/.test(await page.textContent('#edstate')), 'restored form is unsaved until the user presses Save');
  await page.click('[data-act=edTab][data-v=faculty]'); ok(await page.inputValue('[data-p="faculty.0.role.en"]') === 'Professor', 'restored value is the old one');
  /* 7 unsaved-changes guard */
  await page.reload(); await page.waitForSelector('#edsave'); await page.click('[data-act=edTab][data-v=faculty]'); await fill('faculty.0.role.en', 'Professor emeritus');
  await page.click('[data-act=edMore]'); await page.click('[data-act=edView]'); await page.waitForSelector('#dlg[open]');
  ok(await page.evaluate(() => location.hash) === '#/editor', 'unsaved changes: leaving is blocked and a dialog opens');
  await page.click('[data-act=confirmNo]'); ok(await page.evaluate(() => location.hash) === '#/editor' && await page.inputValue('[data-p="faculty.0.role.en"]') === 'Professor emeritus', 'Stay keeps the typed text');
  /* 8 delete with confirm + move */
  await page.click('[data-act=edTab][data-v=links]'); await page.click('[data-act=edAdd][data-k=links]'); await page.click('[data-act=edAdd][data-k=links]');
  await fill('links.0.label.en', 'First'); await fill('links.1.label.en', 'Second'); await page.click('[data-act=edMove][data-k=links][data-i="1"][data-d="-1"]');
  ok(await page.inputValue('[data-p="links.0.label.en"]') === 'Second', 'move up swaps the items');
  await page.click('[data-act=edDel][data-k=links][data-i="0"]'); await page.waitForSelector('#dlg[open]'); await page.click('[data-act=confirmNo]');
  ok(await page.locator('[data-p="links.1.label.en"]').count() === 1, 'delete is cancelled by Cancel');
  await page.click('[data-act=edDel][data-k=links][data-i="0"]'); await page.click('[data-act=confirmOk]');
  ok(await page.locator('[data-p="links.1.label.en"]').count() === 0 && await page.inputValue('[data-p="links.0.label.en"]') === 'First', 'delete removes the item after confirm');
  /* 9 session expiry keeps typed data */
  await ctx.clearCookies(); await page.evaluate(() => localStorage.removeItem('sds.tok')); await fill('links.0.label.en', 'Typed before expiry'); t = await save();
  ok(/expired|પૂરું/.test(await page.textContent('.alert')), 'a 401 on save shows "session expired, log in again"');
  ok(await page.inputValue('[data-p="links.0.label.en"]') === 'Typed before expiry', '... and keeps the typed data');
  await page.fill('#lid', ID); await page.fill('#lpw', PW); await page.click('#lbtn'); await page.waitForFunction(() => !document.querySelector('.alert'));
  t = await save(); ok(/Saved|સાચવ્યું/.test(t), 'after logging in again the kept data saves');

  /* 10 logout */
  await page.click('[data-act=edMore]'); await page.click('[data-act=edLogout]'); await page.waitForSelector('#lid'); ok(true, 'logout returns to the login form');
  const st = await page.evaluate(() => fetch('/api/content', { method: 'PUT', headers: { 'x-sds': '1', 'Content-Type': 'application/json' }, body: '{"content":{}}' }).then(r => r.status));
  ok(st === 401, 'after logout a PUT via fetch gets 401 (got ' + st + ')');
  const me = await page.evaluate(() => fetch('/api/me').then(r => r.json())); ok(me.loggedIn === false, '/api/me says logged out');
  ok(errs.filter(e => !/401|Failed to load resource/.test(e)).length === 0, 'no unexpected console errors on the main page ' + JSON.stringify(errs));
  await browser.close(); if (srv) srv.kill(); wipe();
  console.log(fail.length ? `\n${fail.length} FAILED` : '\nALL PASSED'); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
