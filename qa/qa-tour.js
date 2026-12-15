const { chromium } = require('playwright'); const path = require('path');
const URL = require('url').pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href; const SHOTS = path.resolve(__dirname, 'shots') + '/';
(async () => {
  const browser = await chromium.launch(); const issues = []; let count = 0;
  for (const lang of ['gu', 'en']) for (const w of [360, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const page = await ctx.newPage(); let cur = '';
    page.on('pageerror', e => issues.push(`[${lang}${w}] PAGEERROR ${cur}: ${e.message}`)); page.on('console', m => { if (m.type() === 'error') issues.push(`[${lang}${w}] CONSOLE ${cur}: ${m.text()}`); });
    await page.addInitScript(() => { window.print = () => {}; });
    await page.goto(URL); await page.evaluate(l => { localStorage.clear(); }, lang); await page.reload();
    await page.evaluate(l => { SES.lang = l; saveSession(); }, lang);
    const nav = await page.evaluate(() => NAV); const pages = [['visitor', 'tour']];
    for (const role of Object.keys(nav)) for (const [p] of nav[role]) pages.push([role, p]);
    for (const [role, p] of pages) {
      cur = role + ':#/' + p;
      await page.evaluate(([r, pp]) => { SES.role = r; saveSession(); location.hash = '#/' + pp; }, [role, p]); await page.waitForTimeout(150);
      const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, n: document.querySelector('#main').innerText.length, h1: !!document.querySelector('#main h1'), gu: (() => { const c = document.body.cloneNode(true); c.querySelectorAll('#unoff,.seg,script,style,dialog').forEach(e => e.remove()); const m = c.innerText.match(/[઀-૿]+/g); return m ? m.slice(0, 4).join(' ') : ''; })() }));
      if (r.sw > w) issues.push(`[${lang}${w}] OVERFLOW ${cur}: ${r.sw}`); if (r.n < 60 || !r.h1) issues.push(`[${lang}${w}] EMPTY ${cur}`);
      if (lang === 'en' && r.gu) issues.push(`[${lang}${w}] GUJARATI-LEFT ${cur}: ${r.gu}`); count++;
    }
    /* tour walk */
    await page.evaluate(() => { localStorage.clear(); S = seed(); save(); }); await page.evaluate(() => { tourGo(0); });
    for (let i = 0; i < 8; i++) { cur = 'tour step ' + (i + 1); await page.waitForTimeout(150); const o = await page.evaluate(() => document.documentElement.scrollWidth); if (o > w) issues.push(`[${lang}${w}] OVERFLOW ${cur}`); if (i < 7) await page.click('[data-act=tourNext]'); }
    const tourOk = await page.evaluate(() => S.enq.some(e => e.status === 'enrolled') && S.notifs.some(n => n.to === 'principal')); if (!tourOk) issues.push(`[${lang}${w}] tour did not complete its workflows`);
    if (lang === 'gu') {
      await page.evaluate(() => { SES.tour = { active: false, step: 0 }; SES.role = 'visitor'; saveSession(); location.hash = '#/'; render(); }); await page.waitForTimeout(250);
      if (w === 1440) { await page.evaluate(() => { S = seed(); save(); render(); document.querySelector('#toasts').innerHTML = ''; }); await page.screenshot({ path: SHOTS + 'home-1440.png' }); await page.evaluate(() => { SES.role = 'student'; saveSession(); location.hash = '#/student/dash'; }); await page.waitForTimeout(250); await page.screenshot({ path: SHOTS + 'trainee-dashboard-1440.png' }); await page.evaluate(() => { SES.role = 'principal'; saveSession(); location.hash = '#/principal/dash'; }); await page.waitForTimeout(250); await page.screenshot({ path: SHOTS + 'principal-dashboard-1440.png' }); }
      else { const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }); await c2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' })); const p2 = await c2.newPage(); await p2.goto(URL); await p2.waitForTimeout(300); await p2.screenshot({ path: SHOTS + 'home-390.png' }); await c2.close(); }
    }
    await ctx.close();
  }
  await browser.close(); console.log('views visited:', count); console.log(issues.length ? issues.join('\n') : 'NO ISSUES'); process.exit(issues.length ? 1 : 0);
})();
