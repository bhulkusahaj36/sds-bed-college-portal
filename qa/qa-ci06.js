// QA for CI cycle 6 (docs/ci/cycle-06.md): shared roll numbers, "not marked" on save, new-exam max and focus, bio count, import button reason.
const { chromium, devices } = require('playwright');
const L = require('./lib');
const { ok, done } = L.reporter();
const { prof } = L.creds('PROF');
(async () => {
  const stack = await L.startStack(); const browser = await chromium.launch(); const errs = [];
  const st = (id, roll, batch) => ({ id, roll, enrol: '', name: { gu: 'નામ ' + id, en: 'Name ' + id }, batch, sem: '1', methods: '', active: true });
  const students = [st('s1', '1', '2025-27'), st('s2', '2', '2025-27'), st('s3', '1', '2026-28')];
  const exams = [{ id: 'x1', name: { gu: 'કસોટી', en: 'Test' }, date: '2026-01-05', max: 25, marks: { s1: 10 } }];
  await L.authed(prof, '/api/private', 'PUT', { content: { students, attendance: {}, exams }, baseAt: 0 });
  const ctx = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctx);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await L.loginUI(p, prof);
  const tab = async t => { await p.click(`[data-act=edTab][data-v=${t}]`); await p.waitForTimeout(300); };
  const pressed = id => p.evaluate(id => { const b = document.querySelector(`.arow[data-sid="${id}"] .pa[aria-pressed=true]`); return b ? b.dataset.v : ''; }, id);
  // shared roll number is not guessed
  await tab('attendance');
  await p.click('[data-act=attRollT]'); await p.fill('#rollabs', '1, 2'); await p.click('[data-act=attRollGo]'); await p.waitForTimeout(300);
  ok(await pressed('s1') === '' && await pressed('s3') === '' && await pressed('s2') === 'A', 'CI06 attendance: a shared roll number marks neither trainee');
  ok((await p.textContent('#rollmsg')).includes('1') && await p.inputValue('#rollabs') === '1', 'CI06 attendance: the shared roll stays in the box with a message');
  // save with names left
  await p.click('#edsave'); await p.waitForTimeout(800);
  ok(/2 (not marked|બાકી)/.test(await p.textContent('#toasts')), 'CI06 save: "Saved" says how many are not marked');
  // new exam: max prefilled, errors focus the field
  await tab('marks'); await p.click('[data-act=exNewT]'); await p.waitForTimeout(300);
  ok(await p.inputValue('#ex_max') === '25', 'CI06 new exam: max marks filled from the latest exam');
  const focused = () => p.evaluate(() => document.activeElement.id);
  await p.click('form[data-form=newExam] [type=submit]');
  ok(await focused() === 'ex_gu', 'CI06 new exam: missing name focuses the name box');
  await p.fill('#ex_gu', 'નવી'); await p.fill('#ex_max', '0'); await p.click('form[data-form=newExam] [type=submit]');
  ok(await focused() === 'ex_max', 'CI06 new exam: bad max focuses the max box');
  await p.click('form[data-form=newExam] [data-act=exNewT]');
  // import: reason under a disabled Import button
  await p.click('[data-act=imOpen][data-k=marks]'); await p.fill('#im_txt', 'Roll\tTest\n2\t12'); await p.click('[data-act=imNext]'); await p.waitForTimeout(200);
  await p.selectOption('#imp select[id^=im_c] >> nth=1', 'x:x1'); await p.click('[data-act=imNext]'); await p.waitForTimeout(200);
  ok(await p.locator('#im_go').isEnabled() && await p.textContent('#im_why') === '', 'CI06 import: no reason line when Import is on');
  await p.click('[data-act=imBack]'); await p.click('[data-act=imBack]'); await p.fill('#im_txt', 'Roll\tTest\n2\t'); await p.click('[data-act=imNext]'); await p.waitForTimeout(200);
  await p.selectOption('#imp select[id^=im_c] >> nth=1', 'x:x1'); await p.click('[data-act=imNext]'); await p.waitForTimeout(200);
  ok(await p.locator('#im_go').isDisabled() && (await p.textContent('#im_why')).length > 0, 'CI06 import: a disabled Import button says why');
  await p.click('[data-act=closeDlg] >> nth=0'); await p.waitForTimeout(200);
  // bio counter
  await p.click('[data-act=edTab][data-v=me]'); await p.waitForTimeout(400);
  await p.fill('[data-p="profile.bio.en"]', 'abcde');
  ok((await p.textContent('[data-count=en]')).trim() === '5 / 1500' && await p.locator('[data-count]').count() === 2, 'CI06 profile: bio boxes show a character count');
  ok(errs.length === 0, 'no page errors' + (errs.length ? JSON.stringify(errs) : ''));
  await browser.close(); await stack.stop(); process.exit(done());
})().catch(e => { console.error(e); process.exit(1); });
