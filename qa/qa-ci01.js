// QA for continuous-improvement cycle 1 (docs/ci/cycle-01.md): faster attendance / marks on 50 trainees, roll-number absentees,
// jump-to-unmarked, Add-on-top and labelled fields for the admin, one-tap Call/WhatsApp, "New" notice chip, skeleton / retry / cached content,
// compact public banner. Run:  . /path/to/qa-env.sh && node qa/qa-ci01.js
const { chromium, devices } = require('playwright');
const L = require('./lib');
const { ok, done } = L.reporter();
const { admin, prof } = L.creds('ADMIN', 'PROF');

const FIRST = ['પ્રિયા', 'હિતેશ', 'કિંજલ', 'જીગ્નેશ', 'નીતા', 'મહેશ', 'રિદ્ધિ', 'દિપક', 'હેતલ', 'વિશાલ'];
const LAST = ['પટેલ', 'શાહ', 'ગઢવી', 'મહેતા', 'જોશી', 'સોલંકી', 'ચૌધરી', 'વાઘેલા'];
const iso = d => d.toISOString().slice(0, 10);
const daysAgo = n => iso(new Date(Date.now() - n * 864e5));

(async () => {
  const stack = await L.startStack(); const browser = await chromium.launch(); const errs = [];
  const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/status of (401|403|409)|Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); }); };

  /* ---- seed: 50 Gujarati trainees, 30 attendance days, 3 exams (the last one empty); public content with a phone, 12 notices ---- */
  const students = Array.from({ length: 50 }, (_, i) => ({ id: 's' + (i + 1), roll: String(i + 1), enrol: '2025' + (1000 + i), name: { gu: `${FIRST[i % 10]} ${LAST[(i * 3) % 8]}`, en: 'Trainee ' + (i + 1) }, batch: '2025-27', sem: '1', methods: '', active: true }));
  const attendance = {}; for (let k = 1; k <= 30; k++) { const day = {}; students.forEach((s, i) => { day[s.id] = (i + k) % 9 === 0 ? 'A' : 'P'; }); attendance[daysAgo(k)] = day; }
  const exams = [20, 50, 25].map((max, j) => ({ id: 'x' + (j + 1), name: { gu: 'કસોટી ' + (j + 1), en: 'Test ' + (j + 1) }, date: daysAgo(10 * (j + 1)), max, marks: j === 2 ? {} : Object.fromEntries(students.map((s, i) => [s.id, Math.min(max, (i * 7 + j) % (max + 1))])) }));
  let r = await L.authed(prof, '/api/private', 'PUT', { content: { students, attendance, exams }, baseAt: 0 }); ok(r.status === 200, 'seed private data (50 trainees, 30 days, 3 exams)');
  const notices = Array.from({ length: 12 }, (_, i) => ({ date: daysAgo(i === 0 ? 2 : 20 + i * 5), title: { gu: 'સૂચના ' + (i + 1), en: 'Notice ' + (i + 1) }, body: { gu: '', en: '' }, link: '', pinned: false }));
  const content = (phone) => ({ about: { intro: { gu: 'પરિચય', en: 'About' }, principalMsg: { gu: '', en: '' } }, contact: { address: { gu: 'મુન્દ્રા', en: 'Mundra' }, phone, email: 'office@example.org', hours: { gu: '', en: '' }, mapUrl: '' }, faculty: [], notices, events: [], programme: { intake: '50', fees: { gu: '', en: '' }, notes: { gu: '', en: '' } }, results: [], links: [] });
  const put = async phone => { const cur = await L.authed(admin, '/api/content?full=1'); return L.authed(admin, '/api/content', 'PUT', { content: content(phone), baseAt: cur.json.at }); };
  r = await put('+91 98250 12345'); ok(r.status === 200, 'seed public content');

  /* ================= professor on Pixel 7 ================= */
  const ctx = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctx);
  const p = await ctx.newPage(); watch(p);
  await L.loginUI(p, prof);
  const tab = async v => { await p.click(`[data-act=edTab][data-v=${v}]`); await p.waitForTimeout(150); };
  const vh = p.viewportSize().height;

  await tab('attendance');
  const geom = await p.evaluate(() => { const r = document.querySelector('.arow').getBoundingClientRect(); const bar = document.querySelector('#edbar').getBoundingClientRect(); return { top: r.top + scrollY, barTop: bar.top, vh: innerHeight }; });
  ok(geom.top < 680 && geom.top < geom.barTop - 40, `attendance: the first trainee row is on the first screen (row top ${Math.round(geom.top)}px, was 887px; save bar at ${Math.round(geom.barTop)}px)`);
  ok(await p.locator('.ed > h1').evaluate(e => e.getBoundingClientRect().width <= 2) && await p.locator('h2.sec').count() === 1, 'attendance: page headings stay in the DOM for screen readers (visually hidden)');
  ok(/ફક્ત સ્ટાફ માટે/.test(await p.textContent('.lock')), 'attendance: the staff-only note is kept (moved below the list)');
  ok(await p.evaluate(() => { const lk = document.querySelector('.lock').getBoundingClientRect().top, ar = document.querySelector('.arow').getBoundingClientRect().top; return lk > ar; }), 'attendance: staff-only note sits after the rows, not before them');
  ok((await p.locator('#fbatch').evaluate(e => e.labels.length)) === 1 && (await p.locator('#attdate').evaluate(e => e.labels.length)) === 1, 'attendance: filter selects and the date input keep their labels');
  let a = await p.evaluate(L.audit); ok(a.hs <= 0 && !a.smallInputs.length && !a.smallBtns.length, 'attendance 50 rows: no h-scroll, inputs >= 16px, buttons >= 44px ' + JSON.stringify(a));

  /* the "Not marked" tile is a button that jumps to the next unmarked name */
  for (const i of [1, 2, 3, 4, 5]) await p.click(`.arow[data-sid=s${i}] .pa.p`);
  ok(await p.textContent('#attc .ac.n b') === '45' && await p.getAttribute('#attc .ac.n', 'data-act') === 'attNext', 'Not marked is a button showing 45 after 5 taps');
  await p.evaluate(() => window.scrollTo(0, 0)); await p.click('#attc .ac.n'); await p.waitForTimeout(700);
  const hl = await p.evaluate(() => { const r = document.querySelector('.arow.hl'); if (!r) return null; const b = r.getBoundingClientRect(); return { sid: r.dataset.sid, inView: b.top >= 0 && b.bottom <= innerHeight }; });
  ok(hl && hl.sid === 's6' && hl.inView, 'jump-to-unmarked scrolls to roll 6 (first unmarked) and highlights it: ' + JSON.stringify(hl));
  ok(await p.getAttribute('#attc .ac.n', 'aria-label').then(x => /45/.test(x)), 'jump button has a screen-reader name with the count');

  /* roll-number absentees (today has no marks yet -> everyone else becomes Present, with Undo) */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.evaluate(() => document.querySelector('[data-act=attClear]').scrollIntoView()); await p.click('[data-act=attClear]'); await p.waitForSelector('#dlg[open]'); await p.click('[data-act=confirmOk]');
  await p.waitForTimeout(200);
  ok(await p.textContent('#attc .ac.n b') === '50', 'cleared today: 50 not marked');
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.click('[data-act=attRollT]'); await p.waitForSelector('#rollabs');
  ok(await p.evaluate(() => document.activeElement.id) === 'rollabs', 'roll box opens with the keyboard on the input');
  ok((await p.locator('#rollabs').evaluate(e => e.labels.length)) === 1 && parseFloat(await p.locator('#rollabs').evaluate(e => getComputedStyle(e).fontSize)) >= 16, 'roll input is labelled and 16px+');
  a = await p.evaluate(L.audit); ok(a.hs <= 0 && !a.smallInputs.length && !a.smallBtns.length, 'roll box open: audit clean ' + JSON.stringify(a));
  await p.fill('#rollabs', '7, 23 ૪૧ 99'); await p.click('[data-act=attRollGo]'); await p.waitForTimeout(250);
  const c = async () => (await Promise.all(['p', 'a', 'l', 'n'].map(k => p.textContent(`#attc .ac.${k} b`)))).join();
  ok(await c() === '47,3,0,0', 'roll numbers 7, 23, ૪૧ (Gujarati digits) -> 3 absent, 47 present: ' + await c());
  ok(await p.evaluate(() => ['s7', 's23', 's41'].every(i => document.querySelector(`.arow[data-sid=${i}] .pa.a`).getAttribute('aria-pressed') === 'true')), 'the right three rows are Absent');
  ok(/99/.test(await p.textContent('#rollmsg')) && await p.inputValue('#rollabs') === '99', 'the unknown roll 99 is reported and kept in the box');
  ok(await p.locator('.toast.undo').count() === 1, 'an Undo toast is offered');
  await p.click('.toast.undo [data-act=undo]'); await p.waitForTimeout(200);
  ok(await c() === '0,0,0,50', 'Undo restores: all 50 not marked again');
  await p.fill('#rollabs', '12'); await p.press('#rollabs', 'Enter'); await p.waitForTimeout(200);
  ok(await c() === '49,1,0,0', 'Enter in the box applies it too');
  /* second application on a marked day only flips the listed ones */
  await p.click('[data-act=attRollT]'); await p.waitForSelector('#rollabs'); await p.fill('#rollabs', '3'); await p.click('[data-act=attRollGo]'); await p.waitForTimeout(150);
  ok(await c() === '48,2,0,0', 'on an already-marked day only the listed roll changes');
  const saveBtn = async () => { await p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); await p.click('#edsave'); await p.waitForSelector('.toast', { timeout: 8000 }); };
  await saveBtn();
  const pv = (await L.authed(prof, '/api/private')).json.content; const today = await p.evaluate(() => today());
  ok(pv.attendance[today] && pv.attendance[today].s12 === 'A' && pv.attendance[today].s3 === 'A' && pv.attendance[today].s1 === 'P', 'saved to the server: roll 12 and 3 absent, the rest present');

  /* marks: first rows on the first screen, Entered tile jumps to the first blank */
  await tab('marks');
  ok(await p.evaluate(() => { const r = document.querySelector('.mrow').getBoundingClientRect(); return r.top + scrollY < 560; }), 'marks: first trainee row starts above 560px (was 938px)');
  await p.selectOption('#examsel', 'x3'); await p.waitForTimeout(150);
  ok(await p.textContent('#mkstats [data-st=n] .v') === '0/50' && await p.getAttribute('#mkstats [data-st=n]', 'data-act') === 'mkNext', 'empty exam: Entered 0/50 is a jump button');
  await p.click('.mrow .mv >> nth=0'); await p.keyboard.type('11'); await p.keyboard.press('Enter'); await p.keyboard.type('12'); await p.keyboard.press('Enter');
  await p.evaluate(() => window.scrollTo(0, 0)); await p.click('#mkstats [data-act=mkNext]'); await p.waitForTimeout(250);
  const mk = await p.evaluate(() => { const e = document.activeElement; const b = e.closest('.mrow') && e.closest('.mrow').getBoundingClientRect(); return { sid: e.dataset.s, inView: !!b && b.top >= 0 && b.bottom <= innerHeight }; });
  ok(mk.sid === 's3' && mk.inView, 'Entered tile focuses the first blank mark (roll 3) in view: ' + JSON.stringify(mk));
  a = await p.evaluate(L.audit); ok(a.hs <= 0 && !a.smallInputs.length && !a.smallBtns.length, 'marks 50 rows: audit clean ' + JSON.stringify(a));
  ok((await p.locator('#mksort').evaluate(e => e.labels.length)) === 1 && (await p.locator('#examsel').evaluate(e => e.labels.length)) === 1, 'marks: sort and exam selects are labelled');
  await p.selectOption('#mksort', 'marks'); ok(await p.locator('.mrow').count() === 50, 'sort by marks still lists 50'); await p.selectOption('#mksort', 'roll');
  await p.fill('.mrow .mv >> nth=2', '5'); await p.evaluate(() => document.querySelector('#mkstats').scrollIntoView());
  ok(/3\/50/.test(await p.textContent('#mkstats [data-st=n] .v')), 'entered count updates live (3/50)');

  /* ================= admin on Pixel 7: Add on top, labelled fields, notices newest first ================= */
  const ctxA = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctxA); const ad = await ctxA.newPage(); watch(ad);
  await L.loginUI(ad, admin); await ad.click('[data-act=edTab][data-v=notices]'); await ad.waitForTimeout(200);
  ok(await ad.evaluate(() => { const b = document.querySelector('[data-act=edAdd][data-k=notices]'), i = document.querySelector('.item'); return !!b && !!i && !!(b.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING) && document.querySelectorAll('[data-act=edAdd]').length === 1; }), 'notices (12): the Add button is above the list, once');
  ok(await ad.evaluate(() => { const b = document.querySelector('[data-act=edAdd]').getBoundingClientRect(); return b.top < innerHeight - 100; }), 'Add notice is reachable without scrolling');
  const firstTitle = await ad.textContent('.item .ih b'); ok(/સૂચના 1$/.test(firstTitle), 'notices are listed newest first: ' + firstTitle);
  await ad.click('.item .ih'); await ad.waitForTimeout(150);
  const unl = await ad.evaluate(() => [...document.querySelectorAll('.ed input:not([type=checkbox]),.ed textarea,.ed select')].filter(e => e.offsetParent && !(e.labels && e.labels.length) && !e.getAttribute('aria-label')).map(e => e.dataset.p || e.id));
  ok(unl.length === 0, 'every visible field has a programmatic label ' + JSON.stringify(unl));
  ok(await ad.evaluate(() => document.querySelector('label[for]') && [...document.querySelectorAll('.ed label[for]')].every(l => document.getElementById(l.getAttribute('for')))), 'every label[for] points at a real field');
  await ad.click('[data-act=edAdd][data-k=notices]'); await ad.waitForTimeout(250);
  ok(/./.test(await ad.evaluate(() => document.activeElement.dataset.p || '')) && /^notices\.12\./.test(await ad.evaluate(() => document.activeElement.dataset.p)), 'adding a notice focuses its first field');
  await ad.click('[data-act=edTab][data-v=contact]'); await ad.waitForTimeout(150);
  const unl2 = await ad.evaluate(() => [...document.querySelectorAll('.ed input,.ed textarea,.ed select')].filter(e => e.offsetParent && !(e.labels && e.labels.length) && !e.getAttribute('aria-label')).map(e => e.dataset.p || e.id));
  ok(unl2.length === 0, 'contact tab: all fields labelled ' + JSON.stringify(unl2));
  a = await ad.evaluate(L.audit); ok(a.hs <= 0 && !a.smallInputs.length && !a.smallBtns.length, 'admin contact: audit clean ' + JSON.stringify(a));

  /* ================= public visitor on Pixel 7 ================= */
  const ctxP = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctxP); const pub = await ctxP.newPage(); watch(pub);
  await pub.goto(L.BASE + '/#/'); await pub.waitForSelector('#main .hero'); await pub.waitForFunction(() => /Notice|સૂચના 1/.test(document.querySelector('#main').innerText));
  const ban = await pub.evaluate(() => { const b = document.querySelector('#unoff'); return { h: b.getBoundingClientRect().height, t: b.textContent }; });
  ok(ban.h <= 58 && /પરીક્ષણ આવૃત્તિ — આ કૉલેજની સત્તાવાર વેબસાઇટ હજી નથી/.test(ban.t) && !/Testing version/.test(ban.t), `testing banner is shorter on the phone (${Math.round(ban.h)}px, was 88px) and keeps its full text`);
  ok(await pub.locator('.hero .btn.ghost[href^="tel:"]').count() === 1 && await pub.locator('.hero a.btn').first().evaluate(e => e.getBoundingClientRect().height >= 44), 'home hero has a one-tap Call button');
  ok(await pub.locator('#main .chip.new').count() === 1, 'home: exactly one "New" chip (the notice from 2 days ago)');
  await pub.goto(L.BASE + '/#/notices'); await pub.waitForTimeout(250);
  ok(await pub.locator('#main .chip.new').count() === 1 && /સૂચના 1/.test(await pub.locator('#main .card').first().textContent()), 'notices page: newest first with the New chip on it only');
  await pub.goto(L.BASE + '/#/contact'); await pub.waitForTimeout(250);
  const cb = await pub.evaluate(() => [...document.querySelectorAll('.cbtns a')].map(a => ({ href: a.getAttribute('href'), h: Math.round(a.getBoundingClientRect().height), t: a.textContent.trim() })));
  ok(cb.length === 3 && cb[0].href === 'tel:+919825012345' && cb[1].href === 'https://wa.me/919825012345' && cb[2].href === 'mailto:office@example.org' && cb.every(x => x.h >= 44), 'contact: Call / WhatsApp / Email buttons built from the editor fields, all 44px+ ' + JSON.stringify(cb));
  ok(await pub.locator('.cbtns a.wa').getAttribute('rel') === 'noopener noreferrer', 'WhatsApp link opens with rel=noopener noreferrer');
  a = await pub.evaluate(L.audit); ok(a.hs <= 0 && !a.smallBtns.length, 'public contact: no h-scroll, buttons >= 44px ' + JSON.stringify(a));
  await pub.click('[data-act=lang][data-v=en]'); await pub.waitForTimeout(150);
  ok(/Call/.test(await pub.textContent('.cbtns')) && /Email/.test(await pub.textContent('.cbtns')), 'English mode: Call / Email labels');
  await pub.goto(L.BASE + '/#/notices'); ok(/New/.test(await pub.textContent('#main .chip.new')), 'English mode: "New" chip');

  /* landline / empty phone / hostile text: no WhatsApp, esc() holds */
  await put('02838 222333'); await pub.goto(L.BASE + '/#/contact'); await pub.reload(); await pub.waitForTimeout(600);
  ok(await pub.locator('.cbtns a.call').count() === 1 && await pub.locator('.cbtns a.wa').count() === 0, 'landline number: Call only, no WhatsApp');
  await put('<img src=x onerror=alert(1)>'); await pub.reload(); await pub.waitForTimeout(600);
  ok(await pub.locator('.cbtns a.call, .cbtns a.wa').count() === 0 && await pub.locator('#main img').count() === 0, 'hostile phone text: no buttons, nothing injected');
  await put(''); await pub.reload(); await pub.waitForTimeout(600);
  ok(await pub.locator('.cbtns a.call, .cbtns a.wa').count() === 0, 'empty phone: no Call / WhatsApp buttons');
  await put('+91 98250 12345');

  /* ---- loading: skeleton while the content is slow, retry on failure, cached paint on a repeat visit ---- */
  const ctxS = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctxS); const sp = await ctxS.newPage(); watch(sp);
  let delay = 1500, fail = false;
  await sp.route('**/api/content', async rt => { if (fail) return rt.abort(); await new Promise(x => setTimeout(x, delay)); rt.continue(); });
  await sp.goto(L.BASE + '/#/notices'); await sp.waitForTimeout(500);
  ok(await sp.locator('#main .skel').count() >= 3 && !/ટૂંક સમયમાં|will be added soon/.test(await sp.textContent('#main')), 'slow content: skeleton placeholders, not the "coming soon" message');
  await sp.waitForSelector('#main .chip.new', { timeout: 8000 }); ok(await sp.locator('#main .skel').count() === 0 && await sp.locator('#main .card').count() >= 12, 'content arrives and replaces the skeleton');
  await sp.goto(L.BASE + '/#/'); await sp.reload(); await sp.waitForTimeout(400);
  ok(await sp.locator('#main .chip.new').count() === 1 && /સૂચના 1/.test(await sp.textContent('#main')), 'repeat visit: cached notices paint immediately while the refresh is still pending');
  const ctxF = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctxF); const fp = await ctxF.newPage(); watch(fp);
  let failing = true; await fp.route('**/api/content', rt => failing ? rt.abort() : rt.continue());
  await fp.goto(L.BASE + '/#/notices'); await fp.waitForSelector('[data-act=retryContent]', { timeout: 8000 });
  ok(/ફરી પ્રયાસ|Try again/.test(await fp.textContent('[data-act=retryContent]')) && /લોડ થઈ શકી નથી/.test(await fp.textContent('#main')), 'failed load: clear message and a Try again button (not "coming soon")');
  ok(await fp.locator('[data-act=retryContent]').evaluate(e => e.getBoundingClientRect().height >= 44), 'Try again is 44px+ high');
  failing = false; await fp.click('[data-act=retryContent]'); await fp.waitForSelector('#main .chip.new', { timeout: 8000 });
  ok(true, 'Try again loads the notices');

  /* ---- empty state (fresh data) still says so; desktop 1440 attendance has no h-scroll ---- */
  const ctxD = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await L.stubFonts(ctxD); const dp = await ctxD.newPage(); watch(dp);
  await L.loginUI(dp, prof); await dp.click('[data-act=edTab][data-v=attendance]'); await dp.waitForTimeout(200);
  a = await dp.evaluate(L.audit); ok(a.hs <= 0 && !a.smallInputs.length, '1440 attendance: no h-scroll, inputs >= 16px ' + JSON.stringify(a));
  ok(await dp.evaluate(() => document.querySelector('.arow').getBoundingClientRect().top < innerHeight - 60), '1440: first row visible without scrolling');
  ok(await dp.evaluate(() => { const r = [...document.querySelectorAll('.arow')].slice(0, 2).map(e => e.getBoundingClientRect().top); return Math.abs(r[0] - r[1]) < 4; }), 'CI02 1440: attendance rows in two columns');
  ok(await dp.evaluate(() => { const l = document.querySelector('#edlast'), s = document.querySelector('#edstate'); return !l || !l.textContent || Math.abs(l.getBoundingClientRect().top - s.getBoundingClientRect().top) < 8; }), 'CI02 save bar: state and last-saved on one line');
  /* CI02 marks auto-advance: exam 3 (max 25, empty). "3" cannot grow -> next row; "2" can (25) -> stays */
  await dp.click('[data-act=edTab][data-v=marks]'); await dp.waitForTimeout(200);
  await dp.selectOption('#examsel', 'x3').catch(() => {}); await dp.waitForTimeout(200);
  const mv = dp.locator('.mrow .mv'); await mv.nth(0).focus(); await dp.keyboard.type('2'); await dp.waitForTimeout(700);
  ok(await dp.evaluate(() => document.querySelectorAll('.mrow .mv')[0] === document.activeElement), 'CI02 marks: "2" (max 25) stays on the row');
  await dp.keyboard.type('0'); await dp.waitForTimeout(700);
  ok(await dp.evaluate(() => document.querySelectorAll('.mrow .mv')[0].value === '20' && document.querySelectorAll('.mrow .mv')[0] !== document.activeElement) || await dp.evaluate(() => document.querySelectorAll('.mrow .mv')[1] === document.activeElement), 'CI02 marks: "20" (max 25) moves on');
  await dp.keyboard.type('7'); await dp.waitForTimeout(700);
  ok(await dp.evaluate(() => document.querySelectorAll('.mrow .mv')[2] === document.activeElement && document.querySelectorAll('.mrow .mv')[1].value === '7'), 'CI02 marks: "7" auto-advances to the next row');

  ok(errs.length === 0, 'no console / page errors' + (errs.length ? ' ' + JSON.stringify(errs.slice(0, 4)) : ''));
  await browser.close(); await stack.stop(); process.exit(done());
})().catch(e => { console.error(e); process.exit(1); });
