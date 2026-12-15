// QA for roles + staff data (professor profile, trainees, attendance, marks, conflicts) on Pixel 7.
// Run:  . /path/to/qa-env.sh && node qa/qa-roles.js      (starts wrangler dev + dev-server itself, fresh empty data each run)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const L = require('./lib');
const { BASE } = L;
const { ok, done } = L.reporter();
const { admin, prof, prof2 } = L.creds('ADMIN', 'PROF', 'PROF2');
const SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const CONFLICT = 'બીજા કોઈએ હમણાં ફેરફાર સાચવ્યા છે';
const NAMES = [['1', 'આરતી પટેલ', 'Aarti Patel', '2025-27', '1'], ['2', 'કેતન ઠક્કર', 'Ketan Thakkar', '2025-27', '1'], ['3', 'ફાતિમા સુમરા', 'Fatima Sumra', '2024-26', '3']];

(async () => {
  const stack = await L.startStack(); const browser = await chromium.launch(); const errs = [];
  const mk = async (c) => { const ctx = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctx); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/status of (401|403|409)/.test(m.text())) errs.push(m.text()); }); if (c) await L.loginUI(pg, c); return { ctx, pg }; };
  const toasts = pg => pg.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'));
  const clearToasts = pg => pg.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  const save = async pg => { await clearToasts(pg); await pg.click('#edsave'); await pg.waitForSelector('.toast', { timeout: 6000 }); return toasts(pg); };
  const tab = async (pg, v) => { await pg.click(`[data-act=edTab][data-v=${v}]`); await pg.waitForTimeout(120); };
  const state = pg => pg.textContent('#edstate');
  const aud = async (pg, what) => { const a = await pg.evaluate(L.audit); ok(a.hs <= 0 && !a.smallInputs.length && !a.smallBtns.length && !a.smallChecks.length, `Pixel 7 ${what}: no h-scroll, inputs >= 16px, buttons >= 44px, checkboxes >= 24px ${JSON.stringify(a)}`); };
  const priv = async c => (await L.authed(c, '/api/private')).json;

  /* ---------- API level ---------- */
  ok((await L.api('/api/private')).status === 401, 'GET /api/private logged out -> 401');
  ok((await L.api('/api/private', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{"content":{}}' })).status === 401, 'PUT /api/private logged out -> 401');
  ok((await L.authed(prof, '/api/content', 'PUT', { content: {} })).status === 403, 'PUT /api/content as professor -> 403');
  ok((await L.authed(prof, '/api/content?full=1')).status === 403, 'GET /api/content?full=1 as professor -> 403');
  ok((await L.authed(prof, '/api/content?history=1')).status === 403, 'GET /api/content?history=1 as professor -> 403');
  ok((await L.authed(admin, '/api/content?full=1')).status === 200, 'admin can GET /api/content?full=1');
  const me = (await L.authed(prof, '/api/me')).json; ok(me.loggedIn && me.role === 'professor', '/api/me tells the professor role');

  /* ---------- professor: tabs, role, profile ---------- */
  const P = await mk(); const p = P.pg;
  await L.loginUI(p, prof);
  const tabs = await p.locator('[data-act=edTab]').evaluateAll(els => els.map(e => e.dataset.v));
  ok(JSON.stringify(tabs) === JSON.stringify(['today', 'attendance', 'marks', 'trainees', 'me']), 'professor sees exactly 5 tabs, Today first: ' + tabs);
  ok(await p.getAttribute('[data-act=edTab][data-v=today]', 'aria-selected') === 'true', 'Today is the default tab after login');
  const tabTxt = await p.locator('.tabs').innerText();
  ok(/આજે/.test(tabTxt) && /મારી પ્રોફાઇલ/.test(tabTxt) && /તાલીમાર્થીઓ/.test(tabTxt) && /હાજરી/.test(tabTxt) && /ગુણ/.test(tabTxt) && !/[A-Za-z]{3}/.test(tabTxt), 'tab labels are Gujarati only (default language)');
  ok(!/Notices|Events|Links|About|Faculty|Contact|Programme/.test(tabTxt), 'professor does not see the public-content tabs');
  ok(/પ્રાધ્યાપક/.test(await p.textContent('#hdr')) && !/Professor/.test(await p.textContent('#hdr')), 'header shows the role "પ્રાધ્યાપક" (Gujarati only)');
  await tab(p, 'me');
  ok(await p.locator('[data-p^="about"],[data-p^="notices"],[data-p^="contact"]').count() === 0, 'no public-content fields in the professor page');
  ok(/આ માહિતી વેબસાઇટના અધ્યાપકો પાના પર દેખાશે/.test(await p.textContent('#main')) && !/This appears on the public/.test(await p.textContent('#main')), 'profile page shows the "appears on the public Faculty page" line');
  await p.waitForTimeout(250); await clearToasts(p); await p.screenshot({ path: SHOTS + '/role-prof-tabs.png' });
  const st = await p.evaluate(async () => (await apiFetch('/api/content', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: {}, baseAt: 0 }) })).status);
  ok(st === 403, 'PUT /api/content made from the professor page -> 403 (got ' + st + ')');
  await aud(p, 'my profile');
  await p.fill('[data-p="profile.name.gu"]', 'ડૉ. પ્રિયા પટેલ'); await p.fill('[data-p="profile.name.en"]', 'Dr Priya Patel');
  await p.fill('[data-p="profile.role.gu"]', 'પ્રાધ્યાપક'); await p.fill('[data-p="profile.role.en"]', 'Professor');
  await p.fill('[data-p="profile.qual.en"]', 'M.Ed., Ph.D.'); await p.fill('[data-p="profile.subjects.en"]', 'Pedagogy of Science'); await p.fill('[data-p="profile.exp.en"]', '12 years'); await p.fill('[data-p="profile.bio.gu"]', 'પહેલી લાઇન\nબીજી લાઇન');
  ok(/Unsaved|સાચવ્યા નથી/.test(await state(p)), 'profile: unsaved indicator after typing');
  let t = await save(p); ok(/Saved|સાચવ્યું/.test(t), 'professor saves the profile: ' + t);
  ok(/All saved|બધું સાચવેલું/.test(await state(p)), 'profile: "All saved" afterwards');
  await p.reload(); await p.waitForSelector('#edsave'); ok(await p.inputValue('[data-p="profile.name.gu"]') === 'ડૉ. પ્રિયા પટેલ', 'profile survives a reload');

  /* ---------- public page: profile visible, no owner/login id ---------- */
  const A = await mk(); const anon = A.pg;
  await anon.goto(BASE + '/#/faculty'); await anon.waitForFunction(() => /પ્રિયા/.test(document.querySelector('#main').innerText), null, { timeout: 8000 });
  ok(true, 'the professor profile appears on the public Faculty page');
  const bodyHtml = () => anon.evaluate(() => { const b = document.body.cloneNode(true); b.querySelectorAll('script').forEach(x => x.remove()); return b.outerHTML; });
  const html = await bodyHtml();
  const idRe = id => new RegExp('(^|[^A-Za-z0-9._-])' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z0-9._-]|$)', 'i');
  ok(!idRe(prof.id).test(html) && !/owner/i.test(html), 'public page HTML contains no owner / login ID');
  const pubJson = JSON.stringify((await L.api('/api/content')).json);
  ok(!/"owner"/.test(pubJson) && !idRe(prof.id).test(pubJson), '/api/content response has no owner and no login ID');
  ok((await L.api('/api/content')).json.content.faculty.length === 1, 'public faculty list has the one entry');

  /* ---------- admin: links an owner; other edits keep the professor profile ---------- */
  const D = await mk(); const a = D.pg;
  await L.loginUI(a, admin);
  const atabs = await a.locator('[data-act=edTab]').evaluateAll(els => els.map(e => e.dataset.v));
  ok(JSON.stringify(atabs) === JSON.stringify(['about', 'contact', 'faculty', 'notices', 'events', 'programme', 'results', 'links', 'trainees', 'attendance', 'marks']), 'admin sees all public tabs + Trainees, Attendance, Marks');
  ok(/એડમિન/.test(await a.textContent('#hdr')) && !/Admin/.test(await a.textContent('#hdr')), 'header shows the role "એડમિન" (Gujarati only)');
  await tab(a, 'faculty');
  ok(await a.locator('[data-p="faculty.0.owner"]').count() === 1 && await a.inputValue('[data-p="faculty.0.owner"]') === prof.id.toLowerCase(), 'admin Faculty tab shows the professor entry with its login ID (owner)');
  ok(/લૉગિન ID \(માલિક\)/.test(await a.textContent('#main')), 'owner field is labelled "લૉગિન ID (માલિક)"');
  await a.click('[data-act=edAdd][data-k=faculty]'); await a.fill('[data-p="faculty.1.name.gu"]', 'એડમિને બનાવેલ'); await a.fill('[data-p="faculty.1.name.en"]', 'Made by admin'); await a.fill('[data-p="faculty.1.owner"]', prof2.id.toUpperCase());
  await a.click('[data-act=edToggle]'); /* collapse the first card so the owner field of the second is in view */
  await a.evaluate(() => document.querySelector('[data-item="faculty.1"]').scrollIntoView({ block: 'start' })); await a.evaluate(() => window.scrollBy(0, -150)); await a.waitForTimeout(250); await clearToasts(a); await a.screenshot({ path: SHOTS + '/admin-faculty-owner.png' });
  await aud(a, 'admin faculty tab');
  await tab(a, 'notices'); await a.click('[data-act=edAdd][data-k=notices]'); await a.fill('[data-p="notices.0.title.gu"]', 'સૂચના ટેસ્ટ'); await a.fill('[data-p="notices.0.title.en"]', 'Notice test');
  t = await save(a); ok(/Saved|સાચવ્યું/.test(t), 'admin saves other edits + the new owner link: ' + t);
  const full = (await L.authed(admin, '/api/content?full=1')).json.content;
  const keep = full.faculty.find(f => f.owner === prof.id.toLowerCase());
  ok(keep && keep.name.gu === 'ડૉ. પ્રિયા પટેલ' && keep.bio.gu === 'પહેલી લાઇન\nબીજી લાઇન', 'admin save kept the professor profile intact');
  ok(full.faculty.some(f => f.owner === prof2.id.toLowerCase() && f.name.en === 'Made by admin'), 'admin-linked owner (lower-cased) is stored');
  ok(!!(await L.authed(admin, '/api/content?full=1')).json.at && (await L.authed(admin, '/api/content', 'PUT', { content: full, baseAt: 1 })).status === 409, 'stale baseAt on /api/content -> 409');
  const pubNow = (await L.api('/api/content')).json.content; ok(pubNow.faculty.length === 2 && !JSON.stringify(pubNow).includes('"owner"'), 'public content still hides owners after the admin save');
  const P2 = await mk(prof2); await tab(P2.pg, 'me'); ok(await P2.pg.inputValue('[data-p="profile.name.en"]') === 'Made by admin', 'professor 2 sees the entry the admin linked to their login');

  /* ---------- trainees ---------- */
  await tab(p, 'trainees');
  const lock = await p.textContent('.lock');
  ok(/ફક્ત સ્ટાફ માટે — જાહેર વેબસાઇટ પર દેખાતું નથી/.test(lock) && !/Staff only/.test(lock), 'trainees: staff-only lock note (Gujarati only)');
  for (const [i, [roll, gu, en, batch, sem]] of NAMES.entries()) {
    await p.click('[data-act=stAdd]'); await p.waitForSelector(`[data-p="priv.students.${i}.roll"]`);
    await p.fill(`[data-p="priv.students.${i}.roll"]`, roll); await p.fill(`[data-p="priv.students.${i}.name.gu"]`, gu); await p.fill(`[data-p="priv.students.${i}.name.en"]`, en);
    await p.fill(`[data-p="priv.students.${i}.enrol"]`, 'EN00' + roll); await p.fill(`[data-p="priv.students.${i}.batch"]`, batch); await p.selectOption(`[data-p="priv.students.${i}.sem"]`, sem); await p.fill(`[data-p="priv.students.${i}.methods"]`, 'ગુજરાતી, Social Science');
  }
  const fieldTxt = await p.locator('[data-item="students.2"]').innerText();
  ok(!/phone|mobile|address|caste|aadhaar|aadhar|ફોન|સરનામું|જાતિ|આધાર/i.test(fieldTxt), 'trainee card has no phone / address / caste / Aadhaar fields');
  ok(await p.locator('[data-item="students.2"] [data-p$=".active"]').isChecked(), 'new trainee is active by default');
  t = await save(p); ok(/Saved|સાચવ્યું/.test(t), 'trainees saved: ' + t);
  let pv = await priv(prof); ok(pv.content.students.length === 3 && pv.content.students[1].name.gu === 'કેતન ઠક્કર' && pv.content.students[2].batch === '2024-26' && pv.content.students[0].sem === '1', 'server has 3 trainees with Gujarati names');
  await p.fill('#fq', 'ઠક્કર'); ok(await p.locator('#tlist .item').count() === 1, 'search by Gujarati name finds 1 trainee');
  await p.fill('#fq', 'sumra'); ok(await p.locator('#tlist .item').count() === 1, 'search by English name finds 1 trainee');
  await p.fill('#fq', ''); await p.selectOption('#fbatch', '2025-27'); ok(await p.locator('#tlist .item').count() === 2, 'batch filter shows 2');
  await p.selectOption('#fbatch', ''); await p.selectOption('#fsem', '3'); ok(await p.locator('#tlist .item').count() === 1, 'semester filter shows 1'); await p.selectOption('#fsem', '');
  ok(await p.locator('#tlist .item').count() === 3, 'filters cleared: 3 trainees');
  await p.click('[data-act=stAdd]'); await p.fill('[data-p="priv.students.3.name.en"]', 'Temp Person');
  await p.click('[data-act=stDel][data-i="3"]'); ok(await p.locator('#tlist .item').count() === 3 && await p.locator('.toast.undo').count() === 1, 'delete trainee: removed at once with an Undo toast (no confirm)');
  await p.click('[data-item="students.0"] .ih'); await p.waitForTimeout(150);
  await aud(p, 'trainees'); await p.click('[data-item="students.0"] .ih'); await clearToasts(p); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(150); await p.screenshot({ path: SHOTS + '/trainees.png' });

  /* ---------- attendance ---------- */
  await tab(p, 'attendance');
  ok(await p.inputValue('#attdate') === new Date().toISOString().slice(0, 10), 'attendance date defaults to today');
  ok(await p.locator('.arow').count() === 3, 'attendance lists the 3 active trainees');
  const geo = await p.evaluate(() => [...document.querySelectorAll('.pa')].map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  ok(geo.length === 9 && geo.every(x => x >= 44), 'P / A / L buttons are all >= 44px (' + Math.min(...geo) + ')');
  const D1 = '2026-12-14', D2 = '2026-12-15';
  await p.fill('#attdate', D1);
  const mark = async (i, v) => p.locator('.arow').nth(i).locator('.pa.' + v.toLowerCase()).click();
  await mark(0, 'P'); await mark(1, 'P'); await mark(2, 'L'); await mark(2, 'A');
  ok(await p.locator('.arow').nth(2).locator('.pa.a').getAttribute('aria-pressed') === 'true' && await p.locator('.arow').nth(2).locator('.pa.l').getAttribute('aria-pressed') === 'false', 'tapping A after L switches the mark');
  ok(await p.evaluate(() => getComputedStyle(document.querySelectorAll('.arow')[1].querySelector('.pa.p')).backgroundColor) === 'rgb(29, 122, 75)', 'pressed P is green');
  ok(await p.evaluate(() => getComputedStyle(document.querySelectorAll('.arow')[2].querySelector('.pa.a')).backgroundColor) === 'rgb(179, 55, 44)', 'pressed A is red');
  await mark(0, 'L'); ok(await p.evaluate(() => getComputedStyle(document.querySelectorAll('.arow')[0].querySelector('.pa.l')).backgroundColor) === 'rgb(217, 138, 0)', 'pressed L is amber'); await mark(0, 'P');
  ok(/Unsaved|સાચવ્યા નથી/.test(await state(p)) && await p.locator('[data-act=edTab][data-v=attendance]').getAttribute('data-dirty') === 'true' && await p.locator('[data-act=edTab][data-v=me]').getAttribute('data-dirty') === 'false', 'unsaved is tracked per area (attendance tab dotted, profile tab not)');
  /* all present / clear */
  await p.click('[data-act=attAll]'); ok(await p.locator('.arow .pa.p[aria-pressed=true]').count() === 3, '"All present" marks everyone P');
  await p.click('[data-act=attClear]'); await p.waitForSelector('#dlg[open]'); await p.click('[data-act=confirmOk]'); ok(await p.locator('.arow [aria-pressed=true]').count() === 0, '"Clear" removes the marks after confirm');
  await mark(0, 'P'); await mark(1, 'P'); await mark(2, 'A');
  /* date change with unsaved changes warns first */
  await p.fill('#attdate', D2); await p.waitForSelector('#dlg[open]'); ok(/Unsaved|સાચવ્યા નથી/.test(await p.textContent('#dlg')), 'changing the date with unsaved changes warns first');
  await p.click('[data-act=attDateNo]'); await p.waitForFunction(() => !document.querySelector('#dlg[open]'));
  await p.waitForTimeout(150);
  const kd = [await p.inputValue('#attdate'), await p.locator('.arow .pa.p[aria-pressed=true]').count()];
  ok(kd[0] === D1 && kd[1] === 2, 'Cancel keeps the old date and the marks ' + JSON.stringify(kd));
  await p.fill('#attdate', D2); await p.waitForSelector('#dlg[open]'); await p.click('[data-act=attDateSave]'); await p.waitForFunction(() => !document.querySelector('#dlg[open]'));
  await p.waitForFunction(d => document.querySelector('#attdate').value === d && !document.querySelector('.arow [aria-pressed=true]'), D2);
  ok(/All saved|બધું સાચવેલું/.test(await state(p)), '"Save and change" saved the first date and moved to the second');
  pv = await priv(prof); ok(pv.content.attendance[D1] && Object.values(pv.content.attendance[D1]).join('') === 'PPA', 'server has the marks for the first date');
  await mark(0, 'P'); await mark(1, 'A'); await mark(2, 'P');
  await clearToasts(p); await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: SHOTS + '/attendance.png' });
  t = await save(p); ok(/Saved|સાચવ્યું/.test(t), 'second date saved: ' + t);
  /* inactive trainees leave the list */
  await tab(p, 'trainees'); await p.click('[data-item="students.2"] .ih'); await p.uncheck('[data-p="priv.students.2.active"]'); await tab(p, 'attendance');
  ok(await p.locator('.arow').count() === 2, 'an inactive trainee is not listed for attendance');
  await tab(p, 'trainees'); await p.check('[data-p="priv.students.2.active"]'); await tab(p, 'attendance'); ok(await p.locator('.arow').count() === 3, '... and returns when set active again');
  ok(/All saved|બધું સાચવેલું/.test(await state(p)), 'toggling active on and off again leaves no unsaved change');
  /* summary */
  await p.click('[data-act=attSumT]');
  const sum = await p.evaluate(() => [...document.querySelectorAll('.srow')].map(r => ({ name: r.querySelector('b').textContent, pc: r.querySelector('.pc').textContent, low: r.classList.contains('low'), red: getComputedStyle(r.querySelector('.pc')).color })));
  ok(JSON.stringify(sum.map(x => [x.name, x.pc, x.low])) === JSON.stringify([['આરતી પટેલ', '100%', false], ['કેતન ઠક્કર', '50%', true], ['ફાતિમા સુમરા', '50%', true]]), 'summary %: 100 / 50 / 50 with red flag below 80: ' + JSON.stringify(sum));
  ok(sum[1].red === 'rgb(179, 55, 44)' && sum[0].red !== 'rgb(179, 55, 44)', 'below-80 percent is shown in red');
  const sn = await p.textContent('#main'); ok(/80%/.test(sn) && /90%/.test(sn) && /verify|ચકાસો/.test(sn), 'summary notes 80% (90% internship) and "verify"');
  ok(/Days recorded|નોંધાયેલા દિવસો/.test(sn) && /: 2\b/.test(sn.replace(/\s+/g, ' ')), 'summary shows 2 days recorded');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=attCsv]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8'); ok(/ટકા/.test(csv) && !/Percent/.test(csv) && /કેતન ઠક્કર/.test(csv) && /,50,હા/.test(csv) && /,100,/.test(csv) && csv.charCodeAt(0) === 0xFEFF, 'CSV export of the summary (' + dl.suggestedFilename() + ')');
  await aud(p, 'attendance summary'); await p.click('[data-act=attSumT]');

  /* ---------- marks ---------- */
  await tab(p, 'marks');
  ok(/પહેલાં/.test(await p.textContent('#main')) || /No exams|હજી કોઈ પરીક્ષા નથી/.test(await p.textContent('#main')), 'marks: no exams yet message');
  await p.click('[data-act=exNewT]'); await p.fill('#ex_gu', 'પ્રથમ કસોટી'); await p.fill('#ex_en', 'Unit test 1'); await p.fill('#ex_date', '2026-12-10'); await p.fill('#ex_max', '0'); await p.click('form[data-form=newExam] button[type=submit]');
  ok(/1/.test(await p.textContent('#exerr')) && await p.locator('#ex_gu').count() === 1, 'creating an exam with max 0 is refused with a message');
  await p.fill('#ex_max', '20'); await p.click('form[data-form=newExam] button[type=submit]'); await p.waitForSelector('#examsel');
  ok(await p.locator('.mrow').count() === 3 && /Unit test|પ્રથમ કસોટી/.test(await p.textContent('#examsel')), 'exam created, 3 trainee rows');
  const inp = i => p.locator('.mrow input').nth(i);
  const openEx = async () => { if (await p.getAttribute('[data-item^="exams."]', 'data-open') !== 'true') await p.click('[data-item^="exams."] .ih'); };
  ok(await inp(0).getAttribute('inputmode') === 'decimal', 'mark inputs use inputmode=decimal');
  await inp(0).fill('18'); await inp(1).fill('12.5'); await inp(2).fill('7');
  const stat = k => p.textContent(`[data-st=${k}] .v`);
  ok(await stat('avg') === '12.5' && await stat('max') === '18' && await stat('min') === '7' && await stat('n') === '3/3', 'stats: average 12.5, highest 18, lowest 7, 3/3 entered');
  await clearToasts(p); await p.evaluate(() => document.querySelector('#examsel').scrollIntoView({ block: 'start' })); await p.evaluate(() => window.scrollBy(0, -60)); await p.waitForTimeout(150); await p.screenshot({ path: SHOTS + '/marks.png' });
  t = await save(p); ok(/Saved|સાચવ્યું/.test(t), 'marks saved: ' + t);
  const at0 = (await priv(prof)).at;
  await inp(2).fill('25');
  ok(await inp(2).getAttribute('aria-invalid') === 'true' && /0.*20/.test(await p.locator('.merr').nth(2).textContent()), 'mark above max shows an inline error');
  ok(await stat('avg') === '15.25' && await stat('n') === '2/3', 'invalid mark is left out of the stats');
  t = await save(p); ok(/20/.test(t) && !/Saved ✓/.test(t), 'Save is blocked while a mark is above the max: ' + t);
  ok((await priv(prof)).at === at0, 'nothing was sent to the server');
  await inp(2).fill('abc'); ok(await inp(2).getAttribute('aria-invalid') === 'true', 'non-numeric mark is flagged');
  await inp(2).fill('૯'); ok(await inp(2).getAttribute('aria-invalid') === null && await inp(2).inputValue() === '૯' && await stat('min') === '9', 'Gujarati digits are accepted');
  await aud(p, 'marks');
  ok(await stat('avg') === '13.17' && await stat('max') === '18' && await stat('min') === '9', 'stats after the correction');
  t = await save(p); ok(/Saved|સાચવ્યું/.test(t), 'corrected marks saved: ' + t);
  pv = await priv(prof); ok(pv.content.exams.length === 1 && pv.content.exams[0].max === 20 && Object.values(pv.content.exams[0].marks).sort((x, y) => x - y).join() === '9,12.5,18', 'server has the exam with marks 9, 12.5, 18');
  const [dm] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=mkCsv]')]);
  const mc = fs.readFileSync(await dm.path(), 'utf8'); ok(/સરેરાશ,13\.17/.test(mc) && /સૌથી વધુ,18/.test(mc) && /સૌથી ઓછા,9/.test(mc) && /આરતી પટેલ/.test(mc), 'marks CSV export has trainees and stats (' + dm.suggestedFilename() + ')');
  await p.click('[data-act=exNewT]'); await p.fill('#ex_en', 'Temp exam'); await p.fill('#ex_max', '10'); await p.click('form[data-form=newExam] button[type=submit]'); await p.waitForSelector('#examsel');
  ok(await p.locator('#examsel option').count() === 2, 'second exam created');
  await openEx(); await p.click('[data-act=exDel]'); ok(await p.locator('#examsel option').count() === 1 && await p.locator('.toast.undo').count() === 1, 'delete exam without marks: removed at once with an Undo toast');
  await p.click('.toast.undo [data-act=undo]'); ok(await p.locator('#examsel option').count() === 2, 'Undo brings the exam back');
  await p.selectOption('#examsel', { index: 0 }); await openEx(); await p.click('[data-act=exDel]'); await p.waitForSelector('#dlg[open]'); await p.click('[data-act=confirmNo]');
  ok(await p.locator('#examsel option').count() === 2, 'delete exam with marks: asks first, Cancel keeps it');
  await p.selectOption('#examsel', { index: 1 }); await openEx(); await p.click('[data-act=exDel]'); ok(await p.locator('#examsel option').count() === 1, 'second exam deleted again');
  t = await save(p); ok(/Saved|સાચવ્યું/.test(t), 'saved after deleting an exam');

  /* ---------- privacy ---------- */
  await anon.reload(); await anon.waitForFunction(() => /પ્રિયા/.test(document.querySelector('#main').innerText)); const anonHtml = await bodyHtml();
  const pubText = JSON.stringify((await L.api('/api/content')).json) + anonHtml;
  ok(!/આરતી|કેતન|Aarti|Ketan|Fatima|Unit test|EN001|attendance/i.test(pubText), 'private data is not in the public page or /api/content');
  ok(!/students|attendance|exams/.test(JSON.stringify((await L.authed(admin, '/api/content?full=1')).json)), 'private data is not in the admin /api/content?full=1 either');
  ok((await L.api('/api/private')).status === 401, 'GET /api/private logged out -> 401 (again, with data present)');
  const histP = await L.authed(prof, '/api/private?history=1'); ok(histP.status === 200 && histP.json.versions.length >= 3, 'private history has versions');

  /* ---------- history sheet: per area ---------- */
  await p.click('[data-act=edMore]'); await p.click('[data-act=edHist]'); await p.waitForSelector('.hist li');
  ok(/Staff data|સ્ટાફ ડેટા/.test(await p.textContent('#dlg')) && await p.locator('[data-act=edRestore][data-area=priv]').count() >= 3, 'professor history is the private (staff data) history');
  await p.click('[data-act=closeDlg]');
  await tab(a, 'trainees'); await a.click('[data-act=edMore]'); await a.click('[data-act=edHist]'); await a.waitForSelector('.hist li');
  ok(/Staff data|સ્ટાફ ડેટા/.test(await a.textContent('#dlg')), 'admin on a staff tab sees the staff-data history'); await a.click('[data-act=closeDlg]');
  await tab(a, 'faculty'); await a.click('[data-act=edMore]'); await a.click('[data-act=edHist]'); await a.waitForSelector('.hist li');
  ok(/Site content|સાઇટની માહિતી/.test(await a.textContent('#dlg')) && await a.locator('[data-act=edRestore][data-area=pub]').count() >= 1, 'admin on a public tab sees the site-content history'); await a.click('[data-act=closeDlg]');

  /* ---------- conflict: two professors edit the same private data ---------- */
  const Q = P2; const q = Q.pg; await q.reload(); await q.waitForSelector('#edsave');
  await tab(q, 'trainees'); await q.waitForSelector('#tlist .item');
  ok(await q.locator('#tlist .item').count() === 3, 'professor 2 loaded the same 3 trainees');
  await p.click('[data-act=edTab][data-v=trainees]'); await p.click('[data-act=stAdd]'); await p.fill('[data-p="priv.students.3.name.gu"]', 'પ્રથમ સાચવનાર'); await p.fill('[data-p="priv.students.3.roll"]', '4');
  t = await save(p); ok(/Saved|સાચવ્યું/.test(t), 'first professor saves a new trainee: ' + t);
  await q.click('[data-act=stAdd]'); await q.fill('[data-p="priv.students.3.name.gu"]', 'બીજા પ્રાધ્યાપકનો ટેસ્ટ'); await q.fill('[data-p="priv.students.3.roll"]', '9');
  t = await save(q); await q.waitForSelector('#cfl');
  ok((await q.textContent('#cfl')).includes(CONFLICT), 'second save gets the 409 message: ' + CONFLICT);
  ok(await q.inputValue('[data-p="priv.students.3.name.gu"]') === 'બીજા પ્રાધ્યાપકનો ટેસ્ટ' && await q.inputValue('[data-p="priv.students.3.roll"]') === '9', "the second professor's typed data stays on screen");
  ok(/Unsaved|સાચવ્યા નથી/.test(await state(q)), 'and it is still marked unsaved');
  ok((await priv(prof)).content.students.length === 4 && !JSON.stringify((await priv(prof)).content).includes('બીજા પ્રાધ્યાપકનો'), 'server was not changed by the rejected save (no silent merge)');
  const t2 = await save(q).catch(() => ''); ok(await q.locator('#cfl').count() === 1, 'saving again keeps showing the conflict until the user decides');
  await aud(q, 'conflict banner');
  await q.click('[data-act=cflLoad]'); await q.waitForSelector('#dlg[open]'); await q.click('[data-act=confirmOk]'); await q.waitForFunction(() => !document.querySelector('#cfl'));
  ok(await q.locator('#tlist .item').count() === 4 && await q.locator('[data-p="priv.students.3.name.gu"]').inputValue() === 'પ્રથમ સાચવનાર', 'loading their version shows the first professor\'s trainee');
  await q.fill('#fq', ''); await q.click('[data-act=stAdd]'); await q.fill('[data-p="priv.students.4.name.gu"]', 'ફરી દાખલ કર્યું'); t = await save(q); ok(/Saved|સાચવ્યું/.test(t), 'after loading, re-entering and saving works: ' + t);

  /* ---------- logout ---------- */
  await p.click('[data-act=edMore]'); await p.click('[data-act=edLogout]'); await p.waitForSelector('#lid'); ok(true, 'professor logs out');
  ok((await p.evaluate(() => fetch('/api/private').then(r => r.status))) === 401, 'after logout /api/private is 401 from the browser');
  ok(errs.length === 0, 'no console / page errors on any page ' + JSON.stringify(errs));
  await browser.close(); await stack.stop();
  process.exit(done());
})().catch(e => { console.error(e); process.exit(1); });
