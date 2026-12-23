// QA for CI cycle 5 (docs/ci/cycle-05.md): "All marks entered", Today marks jump, "nobody below 80%", trainee-detail exam link, attendance "All marked".
const { chromium, devices } = require('playwright');
const L = require('./lib');
const { ok, done } = L.reporter();
const { prof } = L.creds('PROF');
const iso = n => { const d = new Date(); d.setDate(d.getDate() - n); const p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
(async () => {
  const stack = await L.startStack(); const browser = await chromium.launch(); const errs = [];
  const students = [1, 2, 3].map(i => ({ id: 's' + i, roll: String(i), enrol: '', name: { gu: 'નામ ' + i, en: 'Name ' + i }, batch: '2025-27', sem: '1', methods: '', active: true }));
  const attendance = { [iso(2)]: { s1: 'P', s2: 'P', s3: 'P' }, [iso(1)]: { s1: 'P', s2: 'P', s3: 'P' } };
  const exams = [{ id: 'x1', name: { gu: 'પૂર્ણ', en: 'Done' }, date: iso(5), max: 20, marks: { s1: 10, s2: 12, s3: 5 } },
    { id: 'x2', name: { gu: 'બાકી', en: 'Pending' }, date: iso(3), max: 20, marks: { s1: 10, s2: 12 } }];
  await L.authed(prof, '/api/private', 'PUT', { content: { students, attendance, exams }, baseAt: 0 });
  const ctx = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctx);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await L.loginUI(p, prof);
  // Today pending card -> marks tab with the first empty mark focused
  await p.click('#tdmk [data-act=todayExam]'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.activeElement && document.activeElement.dataset.s) === 's3', 'CI05 Today: pending exam opens Marks with the first empty mark focused');
  // empty-only with everything filled -> friendly message
  await p.click('[data-act=mkEmptyT]'); await p.waitForTimeout(200);
  await p.fill('.mrow[data-row=s3] .mv', '7'); await p.waitForTimeout(400);
  await p.selectOption('#examsel', 'x1'); await p.waitForTimeout(300);
  ok(await p.locator('#mkdone').count() === 1 && await p.locator('#tlist .empty').count() === 1, 'CI05 marks: empty-only + all filled shows the "All marks entered" message');
  await p.click('[data-act=mkEmptyT]'); await p.waitForTimeout(200);
  ok(await p.locator('.mrow').count() === 3, 'CI05 marks: Show all returns the rows');
  // trainee detail marks row opens that exam
  await p.click('[data-act=edTab][data-v=trainees]'); await p.waitForTimeout(300);
  await p.click('[data-act=trLowT]'); await p.waitForTimeout(200);
  ok(await p.locator('#trnone').count() === 1, 'CI05 trainees: below-80 filter with nobody low says so');
  await p.click('[data-act=trLowT]'); await p.waitForTimeout(200);
  await p.click('#tlist [data-item] .ih'); await p.click('#tlist [data-item][data-open=true] [data-act=stOpen]'); await p.waitForTimeout(300);
  await p.click('.det [data-act=detExam][data-ex=x2]'); await p.waitForTimeout(400);
  ok(await p.locator('.det').count() === 0 && await p.inputValue('#examsel') === 'x2' && await p.locator('.mrow').count() === 3, 'CI05 detail: tapping an exam opens it in Marks');
  // attendance all marked
  await p.click('[data-act=edTab][data-v=attendance]'); await p.waitForTimeout(300);
  ok(await p.locator('#attc .ac.done').count() === 0, 'CI05 attendance: no "All marked" while names are unmarked');
  await p.click('[data-act=attAll]'); await p.waitForTimeout(300);
  ok(await p.locator('#attc .ac.done').count() === 1, 'CI05 attendance: counts show "All marked" when nobody is left');
  ok(errs.length === 0, 'no page errors' + (errs.length ? JSON.stringify(errs) : ''));
  await browser.close(); await stack.stop(); process.exit(done());
})().catch(e => { console.error(e); process.exit(1); });
