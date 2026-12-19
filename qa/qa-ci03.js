// QA for CI cycle 3 (docs/ci/cycle-03.md): date text under date inputs, "First steps" card, keyboard Done on last field.
const { chromium, devices } = require('playwright');
const L = require('./lib');
const { ok, done } = L.reporter();
const { prof } = L.creds('PROF');
(async () => {
  const stack = await L.startStack(); const browser = await chromium.launch(); const errs = [];
  let r = await L.authed(prof, '/api/private', 'PUT', { content: { students: [], attendance: {}, exams: [] }, baseAt: 0 });
  const ctx = await browser.newContext({ ...devices['Pixel 7'] }); await L.stubFonts(ctx);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await L.loginUI(p, prof);
  ok(await p.locator('#tdfirst').count() === 1 && await p.locator('#tdlow').count() === 0, 'CI03 Today: first-steps card for new user, no empty alert cards');
  await p.click('#tdfirst [data-act=todayAdd]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /trainees|તાલીમાર્થી/i.test(document.body.innerText)) && await p.locator('[data-p$=".methods"]').first().getAttribute('enterkeyhint') === 'done', 'CI03 trainee form: last field shows Done key');
  await p.fill('[data-p$=".name.gu"]', 'પ્રિયા'); await p.fill('[data-p$=".roll"]', '1');
  await p.click('[data-act=edTab][data-v=attendance]'); await p.waitForTimeout(300);
  const t1 = await p.textContent('#attdate + button + .dtxt, .datebar + .dtxt').catch(() => '');
  ok(/\d{4}/.test(t1 || ''), 'CI03 attendance: readable date text under the date bar (' + (t1 || '').trim() + ')');
  await p.click('[data-act=attStep][data-n="-1"]'); await p.waitForTimeout(300); if (await p.locator('[data-act=attDateGo]').count()) { await p.click('[data-act=attDateGo]'); await p.waitForTimeout(300); }
  const t2 = await p.textContent('.datebar + .dtxt').catch(() => '');
  ok(t2 && t2 !== t1, 'CI03 attendance: date text follows the previous-day button');
  ok(errs.length === 0, 'no page errors' + (errs.length ? JSON.stringify(errs) : ''));
  await browser.close(); await stack.stop(); process.exit(done());
})().catch(e => { console.error(e); process.exit(1); });
