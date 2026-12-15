// QA for the professor's daily phone workflow (Pixel 7): Today home, fast attendance, trainee detail, bulk add, marks, print/share, drafts, undo, offline.
// Run:  . /path/to/qa-env.sh && node qa/qa-prof.js      (starts wrangler dev + dev-server itself, fresh empty data each run)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const L = require('./lib');
const { ok, done } = L.reporter();
const { prof } = L.creds('PROF');
const SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });

(async () => {
  const stack = await L.startStack(); const browser = await chromium.launch(); const errs = [];
  const ctx = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctx);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: L.BASE });
  /* share and print are stubbed so the test can read what would be sent / printed */
  await ctx.addInitScript(() => { window.__prints = 0; window.print = () => { window.__prints++; }; navigator.share = async d => { window.__shared = d; }; });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/status of (401|403|409)|Failed to load resource.*(ERR_INTERNET_DISCONNECTED|net::)/.test(m.text())) errs.push(m.text()); });
  const toasts = () => p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'));
  const clearToasts = () => p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  const save = async () => { await clearToasts(); await p.click('#edsave'); await p.waitForSelector('.toast', { timeout: 8000 }); return toasts(); };
  const tab = async v => { await p.click(`[data-act=edTab][data-v=${v}]`); await p.waitForTimeout(120); };
  const aud = async what => { const a = await p.evaluate(L.audit); ok(a.hs <= 0 && !a.smallInputs.length && !a.smallBtns.length && !a.smallChecks.length, `Pixel 7 ${what}: no h-scroll, inputs >= 16px, buttons >= 44px ${JSON.stringify(a)}`); };
  const state = () => p.textContent('#edstate');
  const TODAY = () => p.evaluate(() => today());
  const priv = async () => (await L.authed(prof, '/api/private')).json.content;
  const draftKey = () => p.evaluate(() => Object.keys(localStorage).find(k => /^sds\.draft\..*\.priv$/.test(k)) || '');
  const waitDraft = () => p.waitForFunction(() => Object.keys(localStorage).some(k => /^sds\.draft\..*\.priv$/.test(k)), null, { timeout: 9000 });
  const shot = async (n, scrollSel, block = 'start', dy = 0) => { await clearToasts(); if (scrollSel) await p.evaluate(([s, b, d]) => { document.querySelector(s).scrollIntoView({ block: b, behavior: 'instant' }); if (d) window.scrollBy({ top: d, behavior: 'instant' }); }, [scrollSel, block, dy]); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); };

  await L.loginUI(p, prof);

  /* ---------- Today: default tab, empty state ---------- */
  ok(await p.getAttribute('[data-act=edTab][data-v=today]', 'aria-selected') === 'true', 'Today is the first tab and the default after login');
  ok((await p.locator('[data-act=edTab]').first().getAttribute('data-v')) === 'today', 'Today is the FIRST chip');
  ok(/No active trainees|સક્રિય તાલીમાર્થી નથી/.test(await p.textContent('#main')), 'Today with no trainees says so');
  await aud('today (empty)');

  /* professor name: profile -> header chip and greeting */
  await tab('me'); await p.fill('[data-p="profile.name.gu"]', 'ડૉ. પ્રિયા પટેલ'); await p.fill('[data-p="profile.name.en"]', 'Dr Priya Patel');
  ok(/^ડૉ\. પ્રિયા પટેલ · પ્રાધ્યાપક$/.test(await p.textContent('#rolechip')), 'header shows the professor name from the profile as they type');
  let t = await save(); ok(/Saved|સાચવ્યું/.test(t), 'profile saved: ' + t);
  ok(/^છેલ્લે સાચવ્યું: \d\d:\d\d$/.test(await p.textContent('#edlast')), 'bar shows "છેલ્લે સાચવ્યું: HH:MM" (one language): ' + await p.textContent('#edlast'));

  /* ---------- bulk add (after one hand-made trainee, so a duplicate roll exists) ---------- */
  await tab('trainees'); await p.click('[data-act=stAdd]'); await p.waitForSelector('[data-p="priv.students.0.roll"]');
  await p.fill('[data-p="priv.students.0.roll"]', '2'); await p.fill('[data-p="priv.students.0.name.gu"]', 'કેતન ઠક્કર'); await p.fill('[data-p="priv.students.0.name.en"]', 'Ketan Thakkar');
  await p.fill('[data-p="priv.students.0.enrol"]', 'EN002'); await p.fill('[data-p="priv.students.0.batch"]', '2025-27'); await p.selectOption('[data-p="priv.students.0.sem"]', '1'); await p.fill('[data-p="priv.students.0.methods"]', 'SECRETMETHOD');
  await p.click('[data-act=imOpen][data-k=trainees]'); await p.waitForSelector('#im_txt');
  await p.fill('#im_txt', ['1, આરતી પટેલ, Aarti Patel', '2, કેતન ઠક્કર, Ketan Thakkar', '૩, ફાતિમા સુમરા, Fatima Sumra', 'this line has no comma', '4, Ravi Joshi'].join('\n'));
  await p.click('#im_next'); await p.waitForSelector('#im_batch');
  ok(await p.inputValue('#im_batch') === '2025-27' && await p.inputValue('#im_sem') === '1', 'import: batch and semester prefilled from the last trainee');
  await p.click('#im_next'); await p.waitForSelector('#im_sum');
  const imCnt = async k => +(((await p.textContent(`#im_sum [data-k=${k}]`)).match(/\d+/) || [0])[0]);
  ok(await imCnt('new') === 3 && await imCnt('same') === 1 && await imCnt('err') === 1, 'preview reports 3 new, 1 unchanged (roll 2 exists), 1 error');
  ok(await p.locator('.imr[data-st=new]').count() === 3 && await p.locator('.imr[data-st=same]').count() === 1 && await p.locator('.imr[data-st=err]').count() === 1, 'preview lists 3 new, 1 unchanged, 1 bad line');
  ok(/Line 4|લીટી 4/.test(await p.textContent('.imr[data-st=err]')), 'the bad line is identified by its line number');
  ok(/3/.test(await p.textContent('#im_go')), 'the Import button says how many will be imported');
  await aud('import wizard'); await shot('prof-bulk-add', '#imprev', 'start');
  await p.click('#im_go'); await p.waitForFunction(() => !document.querySelector('#dlg[open]'));
  t = await toasts(); ok(/3/.test(t) && /1/.test(t), 'result toast reports the counts: ' + t);
  ok(await p.locator('#tlist .item').count() === 4, 'exactly 4 trainees now (1 typed + 3 pasted)');
  t = await save(); ok(/Saved|સાચવ્યું/.test(t), 'trainees saved: ' + t);
  let pv = await priv(); ok(pv.students.length === 4 && pv.students.find(s => s.roll === '3' && s.name.gu === 'ફાતિમા સુમરા' && s.batch === '2025-27' && s.sem === '1') && pv.students.find(s => s.roll === '4' && s.name.en === 'Ravi Joshi'), 'server has the pasted trainees (Gujarati digit roll became 3; Latin-only name went to English)');

  /* ---------- Today: not taken -> take attendance ---------- */
  await tab('today');
  const td0 = await p.textContent('#tdatt'); ok(/હાજરી લો/.test(td0) && !/Take attendance/.test(td0) && !/હાજરી લીધી/.test(td0), 'Today: attendance NOT taken yet shows the "Take attendance" button');
  ok(await p.locator('[data-act=todayTake]').count() === 1, 'one batch/semester group on Today');
  await aud('today (not taken)'); await shot('prof-today');
  await p.click('[data-act=todayTake]'); await p.waitForSelector('#attdate');
  ok(await p.getAttribute('[data-act=edTab][data-v=attendance]', 'aria-selected') === 'true' && await p.inputValue('#fbatch') === '2025-27' && await p.inputValue('#fsem') === '1' && await p.inputValue('#attdate') === await TODAY(), 'jumped to Attendance with today and the batch/semester preselected');
  ok(await p.locator('.arow').count() === 4, 'attendance lists the 4 trainees');

  /* ---------- fast attendance ---------- */
  ok(await p.textContent('#attc .ac.n b') === '4' && await p.textContent('#attc .ac.p b') === '0', 'live counts at the top: Not marked 4, Present 0');
  const cnt = async () => ['p', 'a', 'l', 'n'].map(k => p.textContent(`#attc .ac.${k} b`)); const cnts = async () => (await Promise.all(await cnt())).join();
  await p.click('[data-act=attAll]'); ok(await cnts() === '4,0,0,0', '"બધા હાજર" marks everyone P: ' + await cnts());
  const row = i => p.locator('.arow').nth(i); const prs = async i => (await row(i).locator('.pa').evaluateAll(bs => bs.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.v))).join('');
  await row(0).locator('.an').click(); ok(await prs(0) === 'A', 'tapping the name cycles P -> A');
  await row(0).locator('.an').click(); ok(await prs(0) === 'L', '... A -> L'); await row(0).locator('.an').click(); ok(await prs(0) === 'P', '... L -> P');
  await row(0).locator('.an').click(); ok(await prs(0) === 'A', 'and again to A (roll 1 is absent)');
  await row(2).locator('.an').click(); await row(2).locator('.an').click(); ok(await prs(2) === 'L', 'roll 3 is on leave (P -> A -> L)');
  await row(1).locator('.pa.a').click(); await row(1).locator('.pa.a').click(); ok(await prs(1) === '', 'the separate P/A/L buttons still work (tap A twice clears)'); await row(1).locator('.pa.p').click(); ok(await prs(1) === 'P', '... and set P');
  ok(await cnts() === '2,1,1,0', 'live counts follow the taps (P2 A1 L1 Not marked 0): ' + await cnts());
  ok(await p.locator('#strip .dy[aria-pressed=true] .dt[data-rec]').count() === 1, 'the month strip shows a dot on the day just marked');
  const geo = await p.evaluate(() => [...document.querySelectorAll('.pa,.an,.dy,.datebar .btn')].map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  ok(geo.every(x => x >= 44), 'row names, P/A/L, day chips and date arrows are all >= 44px (' + Math.min(...geo) + ')');
  await aud('attendance (fast)'); await shot('prof-attendance-fast', '#attTop', 'start', -60);

  /* ---------- share text ---------- */
  await p.click('[data-act=attShare]'); await p.waitForFunction(() => window.__shared);
  const sh = await p.evaluate(() => window.__shared), td = await TODAY();
  const en = await p.evaluate(d => enDate(d), td);
  ok(Object.keys(sh).join() === 'text', 'navigator.share receives only {text}');
  ok(sh.text.includes(en) && sh.text.includes('2025-27') && /હાજર: 2\/4/.test(sh.text) && !/Present/.test(sh.text), 'share text has the date, batch and present 2/4 (one language): ' + JSON.stringify(sh.text));
  ok(/ગેરહાજર \(1\)/.test(sh.text) && sh.text.includes('1 Aarti Patel') && !/Ketan|Fatima|Ravi/.test(sh.text), 'share text lists only the absentee with roll number and name');
  ok(!/EN002|SECRETMETHOD|enrol|methods/i.test(sh.text), 'share text has no enrolment, methods or other fields');
  await p.evaluate(() => { navigator.share = undefined; }); await p.click('[data-act=attShare]'); await p.waitForTimeout(400);
  const clip = await p.evaluate(() => navigator.clipboard.readText()); ok(clip === sh.text && /કૉપી|Copied/.test(await toasts()), 'without navigator.share the same text is copied to the clipboard');

  /* ---------- save, then Today shows the taken state ---------- */
  t = await save(); ok(/Saved|સાચવ્યું/.test(t), 'attendance saved: ' + t);
  await tab('today');
  const td1 = await p.textContent('#tdatt'); ok(/હાજરી લીધી ✓ 2\/4/.test(td1) && !/Take attendance|હાજરી લો/.test(td1), 'Today after saving: "હાજરી લીધી ✓ 2/4" replaces the button: ' + td1.replace(/\s+/g, ' '));
  ok(/ડૉ\. પ્રિયા પટેલ/.test(await p.textContent('.tdhello')) && /20\d\d/.test(await p.textContent('#tdate')) && /[઀-૿]/.test(await p.textContent('#tdate')), 'Today greets the professor by name and shows the date in Gujarati and English');

  /* ---------- prev/next day, Sunday and future warnings, strip ---------- */
  await tab('attendance');
  await p.click('[data-act=attStep][data-n="-1"]'); const yest = await p.evaluate(() => addDays(today(), -1));
  ok(await p.inputValue('#attdate') === yest && await cnts() === '0,0,0,4', 'previous-day arrow moves to yesterday (nothing marked there yet)');
  await p.click('[data-act=attAll]'); await row(0).locator('.an').click(); ok(await prs(0) === 'A', 'yesterday: all present, roll 1 absent'); t = await save(); ok(/Saved|સાચવ્યું/.test(t), 'yesterday saved');
  ok(await p.locator('#strip .dt[data-rec]').count() === 2, 'strip shows dots on both recorded days');
  await p.click('[data-act=attStep][data-n="1"]'); ok(await p.inputValue('#attdate') === td && await prs(0) === 'A' && await prs(2) === 'L', 'next-day arrow returns to today with the saved marks');
  const sun = await p.evaluate(() => { let d = today(); while (dayDate(d).getDay() !== 0) d = addDays(d, -1); return d; });
  const goDay = async d => { const b = p.locator(`#strip .dy[data-d="${d}"]`); if (await b.count()) await b.click(); else await p.fill('#attdate', d); };
  await goDay(sun);
  ok(/રવિવાર|Sunday/.test(await p.textContent('.attwarn')), 'a Sunday shows a warning');
  const fut = await p.evaluate(() => addDays(today(), 5)); await p.fill('#attdate', fut); ok(/ભવિષ્ય|future/.test(await p.textContent('.attwarn')), 'a future date shows a warning');
  await p.click('[data-act=attMon][data-n="1"]'); await p.click('[data-act=attMon][data-n="-1"]');
  await goDay(yest); ok(await p.inputValue('#attdate') === yest && await prs(1) === 'P' && await prs(0) === 'A', 'tapping a day on the strip opens that day (yesterday)');
  await p.fill('#attdate', td);

  /* ---------- marks ---------- */
  await tab('marks'); await p.click('[data-act=exNewT]'); await p.fill('#ex_gu', 'પ્રથમ કસોટી'); await p.fill('#ex_en', 'Unit test 1'); await p.fill('#ex_date', td); await p.fill('#ex_max', '20'); await p.click('form[data-form=newExam] button[type=submit]'); await p.waitForSelector('#examsel');
  const mv = i => p.locator('.mrow input.mv').nth(i);
  await mv(0).click(); await p.keyboard.type('10'); await p.keyboard.press('Enter');
  ok(await p.evaluate(() => document.activeElement.dataset.m === 'mark' && document.activeElement.dataset.s === document.querySelectorAll('.mrow')[1].dataset.row), 'the Enter / next key moves to the next trainee\'s mark box');
  await p.keyboard.type('12.5'); await p.keyboard.press('Enter'); await p.keyboard.type('19');
  ok(await p.getAttribute('.mrow input.mv', 'enterkeyhint') === 'next', 'mark boxes show the "next" key on the phone keyboard');
  ok(await p.textContent('.mrow[data-row] [data-pc]') === '50%' && (await p.locator('.mrow [data-pc]').nth(2).textContent()) === '95%', 'each trainee shows their % (10/20 = 50%, 19/20 = 95%)');
  await p.selectOption('#mksort', 'marks'); const order = await p.locator('.mrow .an').evaluateAll(els => els.map(e => e.firstChild.textContent));
  ok(order.join('|') === 'Fatima Sumra|Ketan Thakkar|Aarti Patel|Ravi Joshi', 'sort by marks (one name language per list: Ravi has no Gujarati name, so English for all): highest first, not-entered last: ' + order.join('|'));
  await p.selectOption('#mksort', 'roll'); ok((await p.locator('.mrow .an').first().textContent()).includes('Aarti'), 'sort by roll restores the order');
  await aud('marks');
  await p.evaluate(() => { window.__shared = null; navigator.share = async d => { window.__shared = d; }; }); await p.click('[data-act=mkShare]'); await p.waitForFunction(() => window.__shared);
  const ms = (await p.evaluate(() => window.__shared)).text; ok(/સરેરાશ: 13\.83/.test(ms) && /સૌથી વધુ: 19/.test(ms) && /સૌથી ઓછા: 10/.test(ms) && /ગુણ લખાયા: 3\/4/.test(ms) && !/Average/.test(ms), 'marks share text has avg, high, low and count entered: ' + JSON.stringify(ms));
  ok(!/આરતી|કેતન|ફાતિમા|Aarti|Ketan|Fatima|Ravi/.test(ms), 'marks share text has no trainee names');
  await p.evaluate(() => { window.__prints = 0; }); await p.click('[data-act=mkPrint]'); await p.waitForSelector('#pv table.pt');
  const pt = await p.evaluate(() => ({ rows: document.querySelectorAll('#pv tbody tr').length, head: [...document.querySelectorAll('#pv thead th')].map(x => x.textContent).join('|'), txt: document.querySelector('#pv').innerText }));
  ok(pt.rows === 4 && /રોલ/.test(pt.head) && /નામ/.test(pt.head) && /ગુણ/.test(pt.head) && /%/.test(pt.head) && !/Roll/.test(pt.head), 'print view renders a roll / name / marks / % table with 4 rows: ' + pt.head);
  ok(/શ્રી એસ\. ડી\. શેઠિયા/.test(pt.txt) && !/Shethia/.test(pt.txt) && /પ્રથમ કસોટી/.test(pt.txt) && /19/.test(pt.txt) && /95%/.test(pt.txt) && /Average|સરેરાશ/.test(pt.txt), 'print view has the college name, exam, marks and the stats line');
  await p.waitForFunction(() => window.__prints >= 1); ok(true, 'window.print() was called (stubbed)');
  await aud('print view'); await shot('prof-marks-print');
  await p.goBack(); await p.waitForFunction(() => !document.querySelector('#pv')); ok(true, 'the Android back button closes the print view');
  await p.click('[data-act=mkPrint]'); await p.waitForSelector('#pv'); await p.click('[data-act=pvClose]'); await p.waitForFunction(() => !document.querySelector('#pv')); ok(true, 'the Close button closes the print view');
  t = await save(); ok(/Saved|સાચવ્યું/.test(t), 'marks saved');

  /* Today: marks pending */
  await tab('today'); const mk0 = await p.textContent('#tdmk'); ok(/1 ગુણ બાકી/.test(mk0) && !/marks pending/.test(mk0), 'Today lists the exam with "1 ગુણ બાકી" (one language)');
  await p.click('[data-act=todayExam]'); await p.waitForSelector('#examsel'); ok(await p.getAttribute('[data-act=edTab][data-v=marks]', 'aria-selected') === 'true' && /પ્રથમ|Unit test/.test(await p.textContent('#examsel option:checked')), 'tapping it opens that exam in Marks');

  /* ---------- alerts + trainee detail ---------- */
  await tab('today');
  const lows = await p.locator('#tdlow .srow').evaluateAll(els => els.map(e => e.querySelector('b').textContent + '=' + e.querySelector('.pc').textContent));
  ok(lows.join('|') === 'આરતી પટેલ=0%|ફાતિમા સુમરા=50%', 'Today alerts list trainees below 80%: ' + lows.join('|'));
  await aud('today (alerts)');
  await p.click('#tdlow .srow >> nth=1'); await p.waitForSelector('.det');
  ok(await p.textContent('#detpc') === '50%' && /P 1 · A 0 · L 1/.test(await p.textContent('#detcnt')), 'detail: attendance % and counts are right (50%, P1 A0 L1)');
  const cell = d => p.getAttribute(`#calg .cd[data-d="${d}"]`, 'data-m');
  ok(await cell(td) === 'L', 'detail calendar colours today as L');
  if (yest.slice(0, 7) === td.slice(0, 7)) ok(await cell(yest) === 'P', 'detail calendar colours yesterday as P');
  const mk = await p.textContent('.det .kv.mk'); ok(/19/.test(mk) && /20/.test(mk) && /95%/.test(mk), 'detail: exam marks with %: ' + mk.replace(/\s+/g, ' '));
  ok(/ફાતિમા સુમરા/.test(await p.textContent('.det h1')) && /Fatima Sumra/.test(await p.textContent('.det')) && /2025-27/.test(await p.textContent('.det')), 'detail shows the trainee details');
  ok(await p.locator('[data-act=detEdit]').count() === 1 && await p.locator('[data-act=detDel]').count() === 1 && await p.locator('.tabs').count() === 0, 'detail has Edit and Delete, and is its own screen (no tab chips)');
  await aud('trainee detail'); await shot('prof-trainee-detail');
  await p.click('[data-act=detBack]'); await p.waitForSelector('#tdlow'); ok(await p.locator('.det').count() === 0 && await p.getAttribute('[data-act=edTab][data-v=today]', 'aria-selected') === 'true', 'the Back button returns to Today');
  await p.click('#tdlow .srow >> nth=0'); await p.waitForSelector('.det'); await p.goBack(); await p.waitForSelector('#tdlow'); ok(await p.locator('.det').count() === 0, 'the Android back button (history) closes the detail and stays in the app');
  ok(await p.evaluate(() => /#\/editor/.test(location.hash)), '... still on the staff page');
  /* detail from the attendance summary and from the marks list */
  await tab('attendance'); await p.click('[data-act=attSumT]'); await p.click('.srow[data-srow] >> nth=1'); await p.waitForSelector('.det'); ok(/કેતન/.test(await p.textContent('.det h1')) && await p.textContent('#detpc') === '100%', 'summary row opens that trainee (Ketan 100%)'); await p.click('[data-act=detBack]');
  ok(await p.locator('.srow[data-srow]').count() === 4, 'back from the detail returns to the summary list');
  /* edit and delete + undo */
  await p.click('.srow[data-srow] >> nth=0'); await p.waitForSelector('.det'); await p.click('[data-act=detEdit]'); await p.waitForSelector('[data-p="priv.students.1.roll"]'); // Aarti is index 1 (Ketan was typed first)
  ok(await p.getAttribute('[data-act=edTab][data-v=trainees]', 'aria-selected') === 'true' && await p.evaluate(() => document.activeElement.dataset.p) === 'priv.students.1.roll', 'Edit opens that trainee\'s card with the roll box focused');
  await p.click('[data-item="students.1"] [data-act=stOpen]'); await p.waitForSelector('.det'); await p.click('[data-act=detDel]');
  await p.waitForSelector('.toast.undo'); ok(await p.locator('.det').count() === 0 && (await priv()).students.length === 4, 'Delete from the detail removes the trainee locally and shows an Undo toast (nothing sent to the server yet)');
  ok(await p.locator('#tlist .item').count() === 3 && await p.locator('.toast.undo [data-act=undo]').evaluate(b => b.getBoundingClientRect().height >= 44), 'trainee is gone from the list; Undo button is >= 44px');
  await p.click('.toast.undo [data-act=undo]'); await p.waitForFunction(() => document.querySelectorAll('#tlist .item').length === 4);
  ok(await p.evaluate(() => { const s = ED.priv.students.find(x => x.roll === '1'); return !!s && Object.values(ED.priv.attendance).filter(d => d[s.id]).length === 2 && ED.priv.exams[0].marks[s.id] === 10; }), 'Undo restores the trainee AND their attendance and marks');
  ok(/All saved|બધું સાચવેલું/.test(await state()), 'after Undo there is nothing to save again');
  await p.selectOption('#fbatch', '2025-27'); await p.selectOption('#fsem', '1');
  await p.click('[data-item="students.1"] [data-act=stDel]'); await p.waitForSelector('.toast.undo'); await p.waitForFunction(() => !document.querySelector('.toast.undo'), null, { timeout: 11000 }); ok(await p.locator('#tlist .item').count() === 3, 'the Undo toast disappears after ~8 seconds and the delete stays');
  await p.reload(); await p.waitForSelector('#edsave');
  ok(await p.evaluate(() => ED.priv.students.length) === 4, 'reload without saving: the server still has all 4 trainees (the delete was never saved)');

  /* ---------- remembered tab + filter ---------- */
  ok(await p.getAttribute('[data-act=edTab][data-v=trainees]', 'aria-selected') === 'true', 'after a reload the last open tab (Trainees) is remembered');
  ok(await p.inputValue('#fbatch') === '2025-27' && await p.inputValue('#fsem') === '1', 'the last batch / semester filter is remembered on this device');
  /* drafts: the delete above was unsaved, so a draft was written; it should be offered now */
  ok(await p.locator('#drf').count() === 1 && /સાચવ્યા વગરના ફેરફારો મળ્યા — પાછા લાવો\?/.test(await p.textContent('#drf')), 'a local draft of the unsaved delete is offered after the reload');
  await p.click('[data-act=drRestore]'); ok(await p.locator('#tlist .item').count() === 3 && /Unsaved|સાચવ્યા નથી/.test(await state()) && await p.locator('#drf').count() === 0, 'Restore brings the unsaved state back and it is marked unsaved');
  /* discard path */
  await p.waitForFunction(() => { const k = Object.keys(localStorage).find(k => /^sds\.draft\..*\.priv$/.test(k)); return k && localStorage.getItem(k).length > 10; }, null, { timeout: 9000 });
  await p.reload(); await p.waitForSelector('#drf'); await p.click('[data-act=drDiscard]'); ok(await p.locator('#drf').count() === 0 && await p.locator('#tlist .item').count() === 4 && !(await draftKey()), 'Discard drops the draft and keeps the server version');
  /* draft written on a typed change; cleared after a successful save */
  await p.click('[data-item="students.0"] .ih'); await p.fill('[data-p="priv.students.0.methods"]', 'ગણિત'); await waitDraft();
  const dk = await p.evaluate(() => { const k = Object.keys(localStorage).find(k => /^sds\.draft\..*\.priv$/.test(k)); const d = JSON.parse(localStorage.getItem(k)); return { n: d.data.students.length, m: d.data.students[0].methods, at: d.at }; });
  ok(dk.m === 'ગણિત' && dk.n === 4 && Date.now() - dk.at < 15000, 'a local draft of the unsaved edit is written within a few seconds');
  await p.reload(); await p.waitForSelector('#drf'); await p.click('[data-act=drRestore]'); await p.waitForSelector('[data-item="students.0"]');
  ok(await p.evaluate(() => ED.priv.students[0].methods) === 'ગણિત', 'Restore after a reload brings back the typed text');
  t = await save(); ok(/Saved|સાચવ્યું/.test(t) && !(await draftKey()), 'a successful save clears the draft');
  ok((await priv()).students[0].methods === 'ગણિત', 'and the server has the restored edit');

  /* ---------- 2-minute reminder ---------- */
  await p.click('[data-item="students.0"] .ih'); await p.fill('[data-p="priv.students.0.methods"]', 'ગણિત 2'); ok(await p.locator('#remind:not([hidden])').count() === 0, 'no reminder right after an edit');
  await p.evaluate(() => { ED.dirtySince.priv = Date.now() - 130000; remindUpdate(); });
  ok(await p.locator('#remind:not([hidden]) .rbtn').count() === 1 && /2 મિનિટ/.test(await p.textContent('#remind')) && !/2 minutes/.test(await p.textContent('#remind')), 'after 2 minutes of unsaved changes a gentle reminder appears above the Save bar');
  ok(await p.locator('#remind .rbtn').evaluate(b => b.getBoundingClientRect().height >= 44), 'the reminder button is >= 44px'); await shot('_tmp-remind'); fs.unlinkSync(SHOTS + '/_tmp-remind.png');
  t = await save(); ok(/Saved|સાચવ્યું/.test(t) && await p.locator('#remind:not([hidden])').count() === 0, 'saving hides the reminder');

  /* ---------- offline ---------- */
  await p.fill('[data-p="priv.students.0.methods"]', 'ગણિત 3');
  await ctx.setOffline(true); await p.waitForFunction(() => !document.querySelector('#offbar').hidden);
  ok(/^ઇન્ટરનેટ નથી — ડ્રાફ્ટ ફોનમાં સાચવ્યો$/.test((await p.textContent('#offbar')).trim()), 'an offline banner appears');
  await clearToasts(); await p.click('#edsave'); await p.waitForSelector('.toast'); t = await toasts();
  ok(/ઇન્ટરનેટ નથી — ડ્રાફ્ટ ફોનમાં સાચવ્યો/.test(t) && !/No internet/.test(t), 'saving offline says: ' + t);
  ok(!!(await draftKey()) && /Unsaved|સાચવ્યા નથી/.test(await state()), 'offline save keeps the draft on the phone and the changes stay unsaved');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /^sds\.draft\..*\.priv$/.test(k)))).data.students[0].methods) === 'ગણિત 3', 'the draft holds the offline edit');
  await aud('offline'); await ctx.setOffline(false); await p.waitForFunction(() => document.querySelector('#offbar').hidden); ok(true, 'banner disappears when the connection returns');
  t = await save(); ok(/Saved|સાચવ્યું/.test(t) && !(await draftKey()), 'saving again online works and clears the draft: ' + t);
  ok((await priv()).students[0].methods === 'ગણિત 3', 'server has the edit made while offline');

  /* ---------- attendance monthly print ---------- */
  await tab('attendance'); await p.click('[data-act=attSumT]'); await p.evaluate(() => { window.__prints = 0; }); await p.click('[data-act=attPrint]'); await p.waitForSelector('#pv table.pt');
  const ap = await p.evaluate(() => ({ rows: document.querySelectorAll('#pv tbody tr').length, head: [...document.querySelectorAll('#pv thead th')].map(x => x.textContent).join('|'), txt: document.querySelector('#pv').innerText }));
  ok(ap.rows === 4 && /P\|/.test(ap.head) && /શ્રી એસ\. ડી\. શેઠિયા/.test(ap.txt) && /0%/.test(ap.txt) && /100%/.test(ap.txt), 'monthly attendance print renders a table of 4 trainees with % and the college name: ' + ap.head);
  await p.waitForFunction(() => window.__prints >= 1); ok(true, 'monthly attendance print calls window.print()'); await aud('attendance print'); await p.click('[data-act=pvClose]'); await p.waitForFunction(() => !document.querySelector('#pv'));
  await aud('attendance summary');

  /* ---------- everything at 360px ---------- */
  await p.setViewportSize({ width: 360, height: 760 });
  for (const v of ['today', 'attendance', 'marks', 'trainees', 'me']) { await tab(v); await p.waitForTimeout(150); await aud('360px ' + v); }
  ok(errs.length === 0, 'no console / page errors ' + JSON.stringify(errs));
  await browser.close(); await stack.stop();
  process.exit(done());
})().catch(e => { console.error(e); process.exit(1); });
