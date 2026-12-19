// Synthetic cold/warm-cache and low-data resource checks; no live network or credentials.
// After build and Playwright Chromium install: node qa/qa-performance-browser.js
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://sds-perf.test';
const prefix = '/sds-bed-college-portal/';
const url = origin + prefix;
const html = fs.readFileSync(process.env.SDS_QA_HTML || path.join(root, 'index.html'), 'utf8');
const staticAssets = new Map([['manifest.webmanifest', 'application/manifest+json'], ['icon-192.png', 'image/png'], ['icon-512.png', 'image/png'], ['apple-touch-icon.png', 'image/png']]);
const fixture = title => ({ notices: [{ date: '2026-12-01', title: { gu: title, en: title }, body: { gu: '', en: '' }, link: '', pinned: false }] });
const json = value => ({ contentType: 'application/json', body: JSON.stringify(value) });
const FONT_ORIGIN = 'https://fonts.googleapis.com';

async function mockedPage(browser, opts = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const requests = [], unexpected = [], errors = [];
  let release;
  const blocked = opts.cache ? new Promise(resolve => { release = resolve; }) : Promise.resolve();
  let signalContentRequest;
  const contentRequested = new Promise(resolve => { signalContentRequest = resolve; });
  await context.addInitScript(({ siteOrigin, saveData, effectiveType, preference, cache }) => {
    if (location.origin !== siteOrigin) return;
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData, effectiveType } });
    if (preference && !localStorage.getItem('sds.session')) localStorage.setItem('sds.session', JSON.stringify({ lang: 'gu', ts: 'm', dataSaver: preference }));
    if (cache && !localStorage.getItem('sds.pubc')) localStorage.setItem('sds.pubc', JSON.stringify(cache));
  }, { siteOrigin: origin, saveData: !!opts.saveData, effectiveType: opts.effectiveType || '4g', preference: opts.preference, cache: opts.cache });
  // Fulfil every known request from local data and block everything else.
  // Browser launch also disables background networking and hostname resolution.
  await context.route('**/*', async route => {
    const target = new URL(route.request().url());
    requests.push(target.href);
    if (target.origin === FONT_ORIGIN && target.pathname === '/css2') {
      // No real Google CSS/font response. Request presence, not timing, is the test.
      return route.fulfill({ contentType: 'text/css', body: '' });
    }
    if (target.origin === origin) {
      if (target.pathname === prefix) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
      if (target.pathname === '/api/content' && route.request().method() === 'GET') {
        signalContentRequest();
        await blocked;
        return route.fulfill(json({ at: 2, content: fixture('Synthetic fresh notice') }));
      }
      const asset = target.pathname.startsWith(prefix) ? target.pathname.slice(prefix.length) : '';
      if (staticAssets.has(asset)) return route.fulfill({ contentType: staticAssets.get(asset), body: fs.readFileSync(path.join(root, asset)) });
    }
    unexpected.push(target.href);
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7000);
  return { context, page, requests, unexpected, errors, release, contentRequested };
}
const fonts = requests => requests.filter(value => new URL(value).origin === FONT_ORIGIN).length;
const contentCalls = requests => requests.filter(value => new URL(value).pathname === '/api/content').length;

async function assertMode({ page, requests }, mode, count = 1) {
  await page.waitForFunction(() => CONTENT_STATE === 'ok');
  await page.locator('#main h1').waitFor({ state: 'visible' });
  assert.equal(await page.locator('html').getAttribute('data-saver'), mode);
  // All font connections are suppressed when data saver is enabled.
  if (mode === 'on') {
    assert.equal(await page.locator('link[href*="fonts.googleapis.com"],link[href*="fonts.gstatic.com"]').count(), 0);
    assert.equal(fonts(requests), 0);
    assert.equal(await page.locator('.home-art').isVisible(), false, 'Decorative homepage illustration should be hidden in low-data mode');
  } else {
    assert.equal(await page.locator('link[rel="stylesheet"][href*="fonts.googleapis.com"]').count(), 1);
    assert.equal(fonts(requests), count, 'Only one mock stylesheet request per cold navigation');
    assert.equal(await page.locator('.home-art').isVisible(), true);
  }
  assert.equal(contentCalls(requests), count, 'One public content fetch per navigation; no polling or redundant loads');
}

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    args: ['--host-resolver-rules=MAP * ~NOTFOUND', '--disable-background-networking'] });
  try {
    const scenarios = [
      { label: 'default fast connection', expected: 'off' },
      { label: 'browser Save-Data', saveData: true, expected: 'on' },
      { label: 'automatic 2G', effectiveType: '2g', expected: 'on' },
      { label: 'saved low-data preference', preference: 'on', expected: 'on' },
      { label: 'saved full-font preference overrides 2G', preference: 'off', effectiveType: '2g', expected: 'off' }
    ];
    for (const scenario of scenarios) {
      const state = await mockedPage(browser, scenario);
      const { context, page, unexpected, errors } = state;
      try {
        await page.goto(url + '#/');
        await assertMode(state, scenario.expected);
        if (scenario.preference) {
          await page.locator('#hdr [data-act="lang"][data-v="en"]').click();
          await page.waitForFunction(() => document.documentElement.lang === 'en');
          assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sds.session')).dataSaver), scenario.preference,
            'Language preference change must retain low-data override');
          await page.locator('#hdr [data-act="ts"][data-v="l"]').click();
          assert.equal(await page.locator('html').getAttribute('data-ts'), 'l');
          assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sds.session')).dataSaver), scenario.preference,
            'Text size preference change must retain low-data override');
          // Route interception disables HTTP cache; wait for the refresh before counting
          // requests after reload, because cached content makes CONTENT_STATE immediately ok.
          await Promise.all([page.waitForResponse(response => new URL(response.url()).pathname === '/api/content'), page.reload()]);
          await assertMode(state, scenario.expected, 2);
          assert.equal(await page.locator('html').getAttribute('lang'), 'en');
          assert.equal(await page.locator('html').getAttribute('data-ts'), 'l');
        }
        assert.deepEqual(unexpected, [], 'Unexpected resource requests');
        assert.deepEqual(errors, [], 'Unexpected runtime errors');
        console.log('PASS: cold home request policy — ' + scenario.label);
      } finally { await context.close(); }
    }
    // An existing public cache must render while a synthetic refresh is held open.
    // Verify event order instead of asserting machine-dependent load-time milliseconds.
    const warm = await mockedPage(browser, { saveData: true, cache: { at: 1, content: fixture('Synthetic cached notice') } });
    try {
      await warm.page.goto(url + '#/notices', { waitUntil: 'domcontentloaded' });
      await warm.page.getByText('Synthetic cached notice', { exact: true }).waitFor();
      assert.equal(await warm.page.getByText('Synthetic fresh notice', { exact: true }).count(), 0);
      await warm.page.waitForFunction(() => CONTENT_STATE === 'ok');
      // Avoid an unbounded wait for the mock request; this also catches a missing refresh.
      let timer;
      try { await Promise.race([warm.contentRequested, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Public content refresh did not start')), 7000); })]); }
      finally { clearTimeout(timer); }
      warm.release();
      await warm.page.getByText('Synthetic fresh notice', { exact: true }).waitFor();
      assert.equal(await warm.page.getByText('Synthetic cached notice', { exact: true }).count(), 0);
      assert.equal(contentCalls(warm.requests), 1);
      assert.equal(fonts(warm.requests), 0);
      assert.deepEqual(warm.unexpected, []);
      assert.deepEqual(warm.errors, []);
      console.log('PASS: cached public content appears before a stalled refresh, then updates');
    } finally { warm.release(); await warm.context.close(); }
    console.log('Mocked resource and cache checks passed. Real fonts, deployed timings and Core Web Vitals are not measured.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
