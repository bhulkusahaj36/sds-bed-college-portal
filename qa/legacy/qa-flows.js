const { chromium } = require('playwright');
const URL = require('url').pathToFileURL(require('path').resolve(__dirname, '..', 'index.html')).href;
const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.addInitScript(() => { window.print = () => {}; });
  await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload();
  const as = async (role, path) => { await page.evaluate(([r, p]) => { SES.role = r; saveSession(); location.hash = '#/' + p; }, [role, path]); await page.waitForTimeout(120); };
  const txt = () => page.evaluate(() => document.querySelector('#main').innerText);
  /* 1 lesson plan: trainee -> faculty -> trainee */
  await as('student', 'student/plans'); await page.click('[data-act=planDlg]'); await page.fill('#pt', 'QA plan: fractions'); await page.click('[data-act=planGo]');
  await as('faculty', 'faculty/plans'); await page.click('[data-act=reviewDlg] >> nth=0'); await page.fill('#rc', 'QA comment: add a worked example'); await page.click('[data-act=planDecide][data-v=approved]');
  await as('student', 'student/plans'); let t = await txt(); ok(t.includes('QA plan: fractions') && t.includes('QA comment: add a worked example'), 'WF1 plan submitted, approved, feedback visible to trainee');
  /* 2 internship observation */
  await as('student', 'student/intern'); await page.click('[data-act=lessonDlg]'); await page.fill('#lt', 'QA lesson'); await page.click('[data-act=lessonGo]');
  await as('mentor', 'mentor/trainees'); await page.click('[data-act=obsDlg] >> nth=0'); await page.fill('#ofb', 'QA feedback: lovely pacing'); await page.click('[data-act=obsGo]');
  await as('mentor', 'mentor/lessons'); await page.click('[data-act=confirmLs] >> nth=0');
  await as('student', 'student/intern'); t = await txt(); ok(t.includes('QA feedback: lovely pacing'), 'WF2 observation visible to trainee');
  await as('faculty', 'faculty/intern'); t = await txt(); ok(t.includes('QA feedback') || /\d\/5/.test(t), 'WF2 observation visible to faculty');
  await as('principal', 'principal/dash'); t = await txt(); ok(await page.evaluate(() => S.notifs.some(n => n.to === 'principal' && /observation|અવલોકન/.test(n.en + n.gu))) && /QA lesson|\//.test(t), 'WF2 observation reaches principal');
  /* 3 attendance */
  await as('faculty', 'faculty/att'); await page.uncheck('.pchk[data-sid=ST01]'); await page.click('[data-act=attSave]');
  await as('principal', 'principal/dash'); t = await txt(); ok(/Solanki|સોલંકી/.test(t), 'WF3 shortfall listed for principal');
  ok(await page.evaluate(() => S.notifs.some(n => n.to === 'principal') && S.notifs.some(n => n.to === 'ST01')), 'WF3 alert notifications to principal and trainee');
  await as('student', 'student/dash'); ok(await page.locator('#main [role=alert]').count() > 0, 'WF3 trainee sees the shortfall banner');
  /* 4 enquiry -> office -> principal -> enrolled */
  await as('visitor', 'enquiry'); await page.fill('input[name=name]', 'QA Applicant'); await page.fill('input[name=mobile]', '9000000999'); await page.click('form[data-form=enq] button[type=submit]');
  const id = await page.evaluate(() => S.enq[0].id); ok(/^ENQ-\d+$/.test(id), 'WF4 tracking ID ' + id);
  await as('office', 'office/admissions'); await page.click(`[data-act=docDlg][data-id="${id}"]`); await page.check('#dcf input[name=grad]'); await page.check('#dcf input[name=id]'); await page.check('#dcf input[name=photo]'); await page.click('[data-act=docGo]');
  await as('principal', 'principal/inbox'); await page.click(`[data-act=enqDecide][data-id="${id}"][data-v=approved]`);
  await as('office', 'office/admissions'); await page.click(`[data-act=enrolDlg][data-id="${id}"]`); await page.fill('#enn', 'KU-QA-0001/26'); await page.click('[data-act=enrolGo]');
  ok(await page.evaluate(i => S.enq.find(e => e.id === i).status === 'enrolled' && S.students.some(s => s.enrol === 'KU-QA-0001/26'), id), 'WF4 enquiry reached enrolled with university enrolment number');
  await as('visitor', 'enquiry'); await page.fill('input[name=id]', id); await page.click('form[data-form=track] button'); ok((await page.locator('#trk').innerText()).length > 20, 'WF4 tracking shows status');
  /* 5 fee -> trustee */
  await as('trustee', 'trustee/dash'); const before = await page.evaluate(() => feeTotals().coll);
  await as('office', 'office/fees'); await page.selectOption('#ps2', 'ST02'); await page.fill('#pa', '2000'); await page.click('form[data-form=pay] button[type=submit]');
  await as('trustee', 'trustee/dash'); const after = await page.evaluate(() => feeTotals().coll); t = await txt();
  ok(after === before + 2000 && t.includes(after.toLocaleString('en-IN')), 'WF5 trustee total updated ' + before + ' -> ' + after);
  /* privacy */
  await as('faculty', 'faculty/plans'); ok(await page.evaluate(() => !can('trustee', 'marks', { id: 'x' }) && can('trustee', 'marks', null) && level('faculty', 'phone') === 'M'), 'privacy can() matrix');
  await as('principal', 'principal/dash'); ok(await page.locator('[data-act=reveal]').count() > 0, 'principal phone is masked with audited reveal');
  await page.click('[data-act=reveal] >> nth=0'); ok(await page.evaluate(() => S.audit.some(a => a.action === 'reveal')), 'reveal is audited');
  /* print with watermark */
  await as('office', 'office/certs'); await page.click('[data-act=certPrint]'); ok(await page.evaluate(() => !!document.querySelector('#print .wm')), 'certificate print carries watermark');
  /* lock */
  await page.evaluate(() => { ACT.lockNow(); }); ok(await page.locator('.lockov').count() === 1, 'screen lock shows'); await page.fill('#lk-pin', '1234'); await page.click('.lockcard button[type=submit]'); ok(await page.locator('.lockov').count() === 0, 'PIN unlocks');
  ok(errs.length === 0, 'no console errors ' + errs.join(' | '));
  await browser.close(); console.log(fail.length ? 'FAILED ' + fail.length : 'ALL FLOWS PASS'); process.exit(fail.length ? 1 : 0);
})();
