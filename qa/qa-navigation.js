// Optional Playwright smoke test with a fully mocked API: no real passwords or student data.
// Run after "npm run build": node qa/qa-navigation.js
// Optional CHROMIUM_PATH=/path/to/chromium for a system-installed browser.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://sds-qa.test';
const html = fs.readFileSync(process.env.SDS_QA_HTML || path.join(root, 'index.html'), 'utf8');
const json = value => ({ contentType: 'application/json', body: JSON.stringify(value) });

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
      const context = await browser.newContext({ viewport });
      const errors = [];
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(e.message));
      // Never forward requests to the network. All fixtures are synthetic and ephemeral.
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
        switch (url.pathname) {
          case '/': return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
          case '/api/content': return route.fulfill(json({ at: 0, content: null }));
          case '/api/me': return route.fulfill(json({ loggedIn: false }));
          case '/api/login': return route.fulfill(json({ ok: true, id: 'fixture', role: 'professor', token: 'testing-only' }));
          case '/api/profile': return route.fulfill(json({ profile: null, at: 0 }));
          case '/api/private': return route.fulfill(json({ content: null, at: 0 }));
          default: return route.fulfill({ status: 204, body: '' });
        }
      });
      const active = () => page.evaluate(() => document.activeElement.id);
      await page.goto(origin + '/#/');
      await page.waitForFunction(() => CONTENT_STATE === 'ok');
      const routes = ['', 'about', 'courses', 'admission', 'faculty', 'facilities',
        'notices', 'events', 'results', 'links', 'contact'];
      const english = ['Shree S. D. Shethia College of Education', 'About the college',
        'B.Ed programme', 'Admission information', 'Faculty', 'Facilities', 'Notices',
        'Events', 'Results', 'Useful links', 'Contact'];
      for (const lang of ['gu', 'en']) {
        if (lang === 'en') await page.locator('#hdr [data-act="lang"][data-v="en"]').click();
        for (const [i, route] of routes.entries()) {
          const href = '#/' + route;
          await page.locator('#side a[href="' + href + '"]').click();
          await page.waitForFunction(value => location.hash === value &&
            document.querySelector('#side [aria-current="page"]')?.getAttribute('href') === value, href);
          assert.equal(await page.locator('html').getAttribute('lang'), lang);
          const main = page.locator('#main');
          assert.equal(await main.locator('h1').count(), 1, 'Route must have one main heading: ' + route);
          const heading = await main.locator('h1').innerText();
          if (lang === 'gu') assert.match(heading, /[\u0a80-\u0aff]/, 'Gujarati heading missing: ' + route);
          else assert.equal(heading.trim(), english[i], 'English heading mismatch: ' + route);
          assert.equal(await page.locator('#unoff').isVisible(), true, 'Testing banner missing: ' + route);
          assert.equal(await page.locator('#foot a[href="https://sdsbedcollege.org/"]').count(), 1);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
            'Horizontal overflow on ' + route + ' in ' + lang + ' at ' + viewport.width + 'px');
        }
      }
      console.log('PASS: all 11 public routes in Gujarati and English at ' + viewport.width + 'px');
      await page.locator('#side a[href="#/admission"]').click();
      await page.waitForSelector('#ep');
      await page.locator('.skip').focus();
      await page.keyboard.press('Enter');
      assert.equal(new URL(page.url()).hash, '#/admission');
      assert.equal(await active(), 'main', 'Skip link must focus the content of the current page');
      await page.fill('#ep', '58');
      await page.locator('[data-act="ts"][data-v="l"]').click();
      assert.equal(await page.locator('#ep').inputValue(), '58', 'Text size must preserve typed input');
      assert.equal(await page.evaluate(() => document.activeElement.dataset.v), 'l');
      await page.locator('#side a[href="#/contact"]').click();
      await page.waitForURL('**/#/contact');
      await page.waitForFunction(() => document.activeElement.id === 'main');
      await page.evaluate(() => { location.hash = '#/%E0%A4%A'; });
      await page.waitForSelector('.hero');
      assert.equal(new URL(page.url()).hash, '#/');
      await page.locator('#foot a[href="#/editor"]').click();
      await page.waitForSelector('#lid');
      await page.fill('#lid', 'fixture');
      await page.fill('#lpw', 'testing-only');
      await page.click('#lbtn');
      await page.waitForSelector('#edsave');
      const tabs = page.locator('[role="tab"]');
      await tabs.nth(0).focus();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      assert.equal(await tabs.nth(1).getAttribute('aria-selected'), 'true');
      assert.equal(await page.evaluate(() => document.activeElement.dataset.v), await tabs.nth(1).getAttribute('data-v'));
      assert.deepEqual(errors, [], 'No runtime errors during navigation and staff tab switching');
      console.log('PASS: mocked navigation and keyboard controls at ' + viewport.width + 'px');
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
