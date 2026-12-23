// Playwright smoke tests with an entirely mocked API; no real passwords or private records.
// Run after "npm run build": node qa/qa-navigation.js
// Optional: CHROMIUM_PATH=/path/to/chromium, SDS_QA_HTML=/path/to/preview.html,
// SDS_QA_SCREENSHOTS=/path/to/output-directory (bilingual synthetic public screenshots).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://sds-qa.test';
const base = origin + '/sds-bed-college-portal/';
const official = 'https://sdsbedcollege.org/';
const html = fs.readFileSync(process.env.SDS_QA_HTML || path.join(root, 'index.html'), 'utf8');
const json = value => ({ contentType: 'application/json', body: JSON.stringify(value) });
const ls = (gu, en) => ({ gu, en });
const dateOffset = days => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const routes = ['', 'about', 'courses', 'admission', 'faculty', 'facilities', 'notices', 'events', 'results', 'links', 'contact'];
const viewports = [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1024, height: 900 }, { width: 1440, height: 900 }];
const fixture = {
  about: { intro: ls('આ માત્ર પરીક્ષણ માટેની માહિતી છે.', 'This is synthetic content for quality testing only.') },
  notices: [
    { date: dateOffset(-5), title: ls('પરીક્ષણ સૂચના: અભ્યાસક્રમ', 'QA fixture: programme information'), body: ls('આ એક નમૂનાની સૂચના છે.', 'This is a synthetic notice.'), pinned: true, link: 'https://example.invalid/qa' },
    { date: dateOffset(-1), title: ls('પરીક્ષણ સૂચના: માર્ગદર્શન', 'QA fixture: guidance'), body: ls('ચકાસણી માટેનું લખાણ.', 'Sample text for testing.'), pinned: false, link: '' },
    { date: dateOffset(-3), title: ls('પરીક્ષણ સૂચના: માહિતી', 'QA fixture: information'), body: ls('કોઈ સત્તાવાર જાહેરાત નથી.', 'Not an official announcement.'), pinned: false, link: '' },
    { date: dateOffset(-8), title: ls('જૂની પરીક્ષણ સૂચના', 'Older QA fixture'), body: ls('', ''), pinned: false, link: '' }
  ],
  events: [
    { date: dateOffset(15), title: ls('પરીક્ષણ કાર્યક્રમ: વર્કશોપ', 'QA fixture: workshop'), body: ls('', '') },
    { date: dateOffset(-7), title: ls('જૂનો પરીક્ષણ કાર્યક્રમ', 'Past QA fixture'), body: ls('', '') },
    { date: dateOffset(7), title: ls('પરીક્ષણ કાર્યક્રમ: ચર્ચા', 'QA fixture: discussion'), body: ls('', '') }
  ]
};
const marker = '<img data-qa-xss="yes" src=x onerror="window.qaXss=true">';
const unsafe = structuredClone(fixture);
unsafe.notices[0].title = ls('સૂચના ' + marker, 'Notice ' + marker);
unsafe.notices[0].body = ls(marker, marker);
unsafe.notices[0].link = 'javascript:window.qaXss=true';
unsafe.events[2].title = ls('કાર્યક્રમ ' + marker, 'Event ' + marker);
unsafe.events[2].body = ls(marker, marker);

// Separate expanded fixture keeps the original home screenshots unchanged.
const deepFixture = structuredClone(fixture);
deepFixture.events.push({ date: '', title: ls('તારીખ વગરનો પરીક્ષણ કાર્યક્રમ', 'Undated QA fixture'), body: ls('', '') });
deepFixture.events.push({ date: '2099-02-30', title: ls('અમાન્ય તારીખ પરીક્ષણ', 'Invalid calendar date fixture'), body: ls('', '') });
deepFixture.faculty = [{ name: ls('પરીક્ષણ પ્રોફાઇલ', 'Synthetic profile'), role: ls('પરીક્ષણ', 'Test fixture'), qual: ls('', '') }];
deepFixture.results = [{ year: '2099', text: ls('પરીક્ષણ માહિતી', 'Synthetic result fixture') }];
deepFixture.links = [
  { label: ls('પરીક્ષણ લિંક', 'Synthetic external link'), url: 'https://example.invalid/qa-info' },
  { label: ls('પરીક્ષણ ઇમેઇલ', 'Synthetic email link'), url: 'mailto:qa@example.invalid' }
];
unsafe.about.intro = ls(marker, marker);
unsafe.faculty = [{ name: ls(marker, marker) }];
unsafe.results = [{ year: marker, text: ls(marker, marker) }];
unsafe.links = [{ label: ls(marker, marker), url: 'javascript:window.qaXss=true' }];
unsafe.contact = { address: ls(marker, marker), mapUrl: 'javascript:window.qaXss=true' };

async function mockedPage(browser, viewport, content = fixture, { firstFailure = false } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const errors = [];
  let contentRequests = 0;
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(6000);
  // Never forward requests to the network. All fixtures are synthetic and ephemeral.
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    switch (url.pathname) {
      case '/sds-bed-college-portal/': return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
      case '/api/content':
        if (++contentRequests === 1 && firstFailure) return route.fulfill({ status: 503, ...json({ error: 'synthetic unavailable response' }) });
        return route.fulfill(json({ at: 1, content }));
      case '/api/me': return route.fulfill(json({ loggedIn: false }));
      case '/api/login': return route.fulfill(json({ ok: true, id: 'fixture', role: 'professor', token: 'testing-only' }));
      case '/api/profile': return route.fulfill(json({ profile: null, at: 0 }));
      case '/api/private': return route.fulfill(json({ content: null, at: 0 }));
      default: return route.fulfill({ status: 204 });
    }
  });
  await page.goto(base + '#/');
  await page.waitForFunction(expected => CONTENT_STATE === expected, firstFailure ? 'fail' : 'ok');
  return { context, page, errors, contentRequests: () => contentRequests };
}
const active = page => page.evaluate(() => document.activeElement.id);
async function setLanguage(page, lang) {
  const control = page.locator('#hdr [data-act="lang"][data-v="' + lang + '"]');
  if (await page.locator('html').getAttribute('lang') !== lang) {
    await control.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(v => document.documentElement.lang === v, lang);
    assert.ok(await control.evaluate(el => document.activeElement === el), 'Language toggle must retain focus');
  }
  assert.equal(await control.getAttribute('aria-pressed'), 'true');
}
async function nav(page, route, keyboard = false) {
  const href = '#/' + route;
  if (new URL(page.url()).hash !== href) {
    const link = page.locator('#side a[href="' + href + '"]');
    if (keyboard) { await link.focus(); await page.keyboard.press('Enter'); }
    else await link.click();
    await page.waitForFunction(value => location.hash === value &&
      document.querySelector('#side [aria-current="page"]')?.getAttribute('href') === value &&
      document.activeElement.id === 'main', href);
  }
  assert.equal(await page.locator('#side [aria-current="page"]').getAttribute('href'), href);
  assert.equal(await page.locator('#side [aria-current="page"]').count(), 1);
  // The automatic active-route positioning must not leave the link clipped offscreen.
  await page.waitForFunction(() => {
    const nav = document.getElementById('nav-list'), a = nav.querySelector('[aria-current=page]');
    const r = nav.getBoundingClientRect(), q = a.getBoundingClientRect();
    return q.left >= r.left - 2 && q.right <= r.right + 2;
  });
}
async function assertLayout(page, label) {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement, width = root.clientWidth, tol = 2, failures = [];
    if (root.scrollWidth > width + tol || document.body.scrollWidth > width + tol) failures.push('document/body');
    // body overflow-x:hidden can mask a real layout bug; inspect the key containers themselves.
    for (const id of ['hdr','unoff','shell','side','main']) {
      const el = document.getElementById(id), r = el.getBoundingClientRect();
      if (r.left < -tol || r.right > width + tol || el.scrollWidth > el.clientWidth + tol)
        failures.push(id + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + '] scroll ' + el.scrollWidth + '/' + el.clientWidth);
    }
    const list = document.getElementById('nav-list'), lr = list.getBoundingClientRect();
    if (lr.left < -tol || lr.right > width + tol || (list.scrollWidth > list.clientWidth + tol &&
        !['auto', 'scroll'].includes(getComputedStyle(list).overflowX))) failures.push('nav-list clipping');
    for (const selector of ['#main h1', '#main .home-hero', '#main .home-updates', '#main .home-links', '#main .home-stats', '#hdr .brand', '#hdr .hctl']) {
      const el = document.querySelector(selector); if (!el || !el.getClientRects().length) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -tol || r.right > width + tol || el.scrollWidth > el.clientWidth + tol) failures.push(selector);
    }
    return failures;
  });
  assert.deepEqual(overflow, [], 'Horizontal layout overflow: ' + label);
}
async function assertPublicState(page, lang, route) {
  const h = page.locator('#main h1');
  assert.equal(await page.locator('html').getAttribute('lang'), lang);
  assert.equal(await h.count(), 1, 'One main heading: ' + route);
  const heading = await h.innerText();
  assert.match(heading, lang === 'gu' ? /[\u0a80-\u0aff]/ : /[a-z]/i);
  if (lang === 'en') assert.doesNotMatch(heading, /[\u0a80-\u0aff]/);
  assert.equal(await page.locator('#unoff').isVisible(), true, 'Testing banner missing');
  const banner = await page.locator('#unoff').innerText();
  assert.match(banner, lang === 'gu' ? /પરીક્ષણ/ : /testing/i);
  assert.match(banner, lang === 'gu' ? /સત્તાવાર/ : /official/i);
  assert.equal(await page.locator('#unoff a[href="' + official + '"]').isVisible(), true);
  assert.equal(await page.locator('#foot a[href="' + official + '"]').count(), 1);
  assert.equal(await page.locator('#foot a[href="#/editor"]').count(), 1);
  assert.equal(await page.locator('#hdr a[href="#/editor"],#side a[href="#/editor"]').count(), 0);
  assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /noindex/i);
}
async function assertHome(page, lang) {
  for (const label of ['home-title','home-explore-title','home-notices-title','home-events-title','home-contact-title']) {
    assert.equal(await page.locator('section[aria-labelledby="' + label + '"]').count(), 1, 'Named home region ' + label);
    assert.equal(await page.locator('#' + label).isVisible(), true);
  }
  for (const dest of ['admission','contact']) assert.equal(await page.locator('.home-actions a[href="#/' + dest + '"]').isVisible(), true);
  assert.equal(await page.locator('.home-stats .kpi').count(), 4);
  for (const dest of ['courses','faculty','facilities','results']) assert.equal(await page.locator('.home-links a[href="#/' + dest + '"]').isVisible(), true);
  for (const dest of ['notices','events']) assert.equal(await page.locator('.home-' + dest + ' a[href="#/' + dest + '"]').isVisible(), true);
  const notices = page.locator('.home-notice');
  const events = page.locator('.home-event');
  assert.equal(await notices.count(), 3, 'Home notices capped at three');
  assert.equal(await notices.nth(0).locator('h3').innerText(), fixture.notices[0].title[lang], 'Pinned notice first');
  assert.equal(await notices.nth(1).locator('h3').innerText(), fixture.notices[1].title[lang], 'Then newest notice');
  assert.equal(await events.count(), 3);
  assert.equal(await events.nth(0).locator('h3').innerText(), fixture.events[2].title[lang], 'Next upcoming event first');
  assert.equal(await events.nth(1).locator('h3').innerText(), fixture.events[0].title[lang]);
  assert.equal(await events.nth(0).locator('time').getAttribute('datetime'), fixture.events[2].date);
  assert.equal(await notices.nth(0).locator('a[href="https://example.invalid/qa"]').count(), 1);
}
// Exercise in-content actions by keyboard, not only the global navigation.
async function followAction(page, selector, dest, lang) {
  const a = page.locator(selector + '[href="#/' + dest + '"]');
  assert.equal(await a.count(), 1, 'Single contextual action to ' + dest);
  assert.equal(await a.isVisible(), true);
  assert.ok((await a.innerText()).trim(), 'Contextual action has a meaningful label');
  await a.focus(); await page.keyboard.press('Enter');
  await page.waitForFunction(hash => location.hash === hash && document.activeElement.id === 'main', '#/' + dest);
  await assertPublicState(page, lang, dest);
}
async function assertHeadingOrder(page) {
  const levels = await page.locator('#main :is(h1,h2,h3,h4,h5,h6)').evaluateAll(nodes =>
    nodes.filter(node => node.getClientRects().length > 0).map(node => Number(node.tagName.slice(1))));
  assert.equal(levels[0], 1);
  assert.ok(levels.every((value, i) => i === 0 || value <= levels[i - 1] + 1), 'Heading hierarchy: ' + levels.join(', '));
}
async function assertEligibility(page) {
  const field = page.locator('#ep'), result = page.locator('#eres');
  const submit = page.locator('form[data-form="elig"] button[type="submit"]');
  for (const fieldId of ['ep', 'eq', 'ec']) assert.equal(await page.locator('label[for="' + fieldId + '"]').count(), 1);
  assert.equal(await result.getAttribute('aria-live'), 'polite');
  const describedBy = (await field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  assert.ok(describedBy.includes('eres'), 'Validation feedback must be associated with the percentage field');
  for (const id of describedBy) assert.equal(await page.locator('#' + id).count(), 1);
  for (const invalid of ['', '55xyz', '1e2', '50.2.3', '-1', '101']) {
    await field.fill(invalid); await submit.click();
    assert.equal(await field.getAttribute('aria-invalid'), 'true', 'Reject invalid percentage: ' + JSON.stringify(invalid));
    assert.equal(await result.locator('.ferr').count(), 1);
    assert.ok((await result.innerText()).trim(), 'Invalid input receives readable advice');
  }
  // Documented qualification thresholds, SC/ST relaxation and Gujarati decimal input.
  const cases = [
    ['hum', 'gen', '49.99', 'bad', 50], ['hum', 'gen', '50', 'ok', 50],
    ['hum', 'gen', '૫૦,૫', 'ok', 50], ['hum', 'scst', '45', 'ok', 45],
    ['be', 'gen', '54.99', 'bad', 55], ['be', 'gen', '55', 'ok', 55],
    ['be', 'scst', '49.99', 'bad', 50], ['be', 'scst', '50', 'ok', 50],
    ['oth', 'gen', '60', 'warn', null]
  ];
  for (const [qualification, category, percentage, status, minimum] of cases) {
    await page.selectOption('#eq', qualification); await page.selectOption('#ec', category);
    await field.fill(percentage); await submit.click();
    assert.notEqual(await field.getAttribute('aria-invalid'), 'true');
    assert.equal(await result.locator('.' + status).count(), 1, 'Eligibility status for ' + [qualification, category, percentage].join('/'));
    if (minimum !== null) assert.ok((await result.innerText()).includes(minimum + '%'), 'Correct minimum threshold');
  }
}
async function assertPublicJourney(page, lang, viewport) {
  await nav(page, ''); await setLanguage(page, lang);
  await followAction(page, '.home-links a', 'courses', lang);
  await assertHeadingOrder(page);
  await followAction(page, '.public-page-heading .public-page-actions a', 'admission', lang);
  await screenshot(page, viewport, lang, 'admission');
  await assertHeadingOrder(page); await assertEligibility(page);
  await followAction(page, '.public-page-heading .public-page-actions a', 'notices', lang);
  await screenshot(page, viewport, lang, 'notices');
  const notices = page.locator('article.public-notice');
  assert.deepEqual(await notices.locator('h2').allInnerTexts(), [0, 1, 2, 3].map(i => fixture.notices[i].title[lang]), 'Pinned notice first, then newest');
  assert.equal(await notices.first().locator('.notice-pin').count(), 1);
  assert.equal(await notices.first().locator('.chip.new').count(), 1);
  assert.equal(await notices.first().locator('time').getAttribute('datetime'), fixture.notices[0].date);
  assert.equal(await notices.first().locator('a[href="https://example.invalid/qa"]').getAttribute('target'), '_blank');
  await assertHeadingOrder(page);
  await nav(page, ''); await followAction(page, '.home-events a', 'events', lang);
  const groups = page.locator('.public-event-group');
  assert.deepEqual(await groups.evaluateAll(nodes => nodes.map(node => node.dataset.period)), ['upcoming', 'past', 'undated']);
  for (const [period, expected] of [['upcoming', [deepFixture.events[2], deepFixture.events[0]]], ['past', [deepFixture.events[1]]], ['undated', [deepFixture.events[4], deepFixture.events[3]]]]) {
    const group = page.locator('.public-event-group[data-period="' + period + '"]');
    const label = await group.getAttribute('aria-labelledby');
    assert.ok(label && await group.locator('h2#' + label).isVisible(), 'Event group has a visible heading');
    const entries = group.locator('article.public-event');
    assert.deepEqual(await entries.locator('h3').allInnerTexts(), expected.map(value => value.title[lang]));
    assert.deepEqual(await entries.locator('time').evaluateAll(nodes => nodes.map(node => node.getAttribute('datetime'))), period === 'undated' ? [] : expected.map(value => value.date));
  }
  await assertHeadingOrder(page);
  for (const route of ['about', 'faculty', 'facilities', 'results', 'links']) {
    await nav(page, route); await assertHeadingOrder(page); await assertLayout(page, 'deep journey ' + viewport.width + 'px ' + lang + ' #' + route);
  }
  const external = page.locator('#main a[href="https://example.invalid/qa-info"]');
  assert.equal(await external.getAttribute('target'), '_blank');
  assert.ok((await external.getAttribute('rel')).split(/\s+/).includes('noopener'));
  assert.equal(await page.locator('#main a[href="mailto:qa@example.invalid"]').count(), 1);
  await nav(page, 'admission'); await followAction(page, '.public-page-heading .public-page-actions a', 'contact', lang);
  // Built-in fallback retains the official source without inventing contact channels.
  assert.ok(await page.locator('#main a[href="' + official + '"]').count() > 0);
  assert.equal(await page.locator('#main a[href^="tel:"],#main a[href^="mailto:"],#main a[href^="https://wa.me/"]').count(), 0);
}
async function assertEmptyContent(page, lang) {
  await nav(page, ''); await setLanguage(page, lang);
  assert.equal(await page.locator('.home-notice,.home-event').count(), 0);
  assert.ok(await page.locator('.home-notices .empty').isVisible());
  assert.ok(await page.locator('.home-events .empty').isVisible());
  for (const route of ['faculty', 'notices', 'events', 'results', 'links']) {
    await nav(page, route);
    assert.equal(await page.locator('#main .empty').first().isVisible(), true, 'Readable empty state: ' + route);
    assert.equal(await page.locator('#main [data-act="retryContent"]').count(), 0, 'Successful empty content is not a failed load');
  }
}
// Wide desktops use one row; medium desktop and expanded text have balanced 6 + 5 rows.
async function assertDesktopRows(page, viewport, size) {
  if (viewport.width < 900) return;
  const rows = await page.locator('#nav-list a').evaluateAll(links => {
    const groups = new Map();
    for (const link of links) {
      const top = Math.round(link.getBoundingClientRect().top);
      groups.set(top, (groups.get(top) || 0) + 1);
    }
    return [...groups].sort((a, b) => a[0] - b[0]).map(([, count]) => count);
  });
  assert.deepEqual(rows, viewport.width >= 1320 && size !== 'l' ? [11] : [6, 5],
    'Balanced desktop navigation at ' + viewport.width + 'px, text size ' + size);
}
async function assertMobileArrows(page) {
  await nav(page, '');
  const prev = page.locator('#side [data-act="navScroll"][data-v="-1"]');
  const next = page.locator('#side [data-act="navScroll"][data-v="1"]');
  assert.equal(await prev.isVisible(), true);
  assert.equal(await next.isVisible(), true);
  assert.equal(await next.getAttribute('aria-controls'), 'nav-list');
  await page.waitForFunction(() => document.querySelector('#side [data-v="-1"]').getAttribute('aria-disabled') === 'true');
  assert.equal(await next.getAttribute('aria-disabled'), 'false');
  await next.focus(); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#nav-list').scrollLeft > 2);
  await page.waitForFunction(() => document.querySelector('#side [data-v="-1"]').getAttribute('aria-disabled') === 'false');
  assert.ok(await next.evaluate(el => document.activeElement === el), 'Arrow keyboard focus remains stable');
  await prev.focus(); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#nav-list').scrollLeft <= 2);
  await page.waitForFunction(() => document.querySelector('#side [data-v="-1"]').getAttribute('aria-disabled') === 'true');
}
async function screenshot(page, viewport, lang, route = 'home') {
  if (!process.env.SDS_QA_SCREENSHOTS || ![390, 1440].includes(viewport.width)) return;
  fs.mkdirSync(process.env.SDS_QA_SCREENSHOTS, { recursive: true });
  await page.evaluate(() => { document.activeElement.blur(); window.scrollTo({ top: 0, behavior: 'instant' }); });
  await page.screenshot({ path: path.join(process.env.SDS_QA_SCREENSHOTS, 'synthetic-' + route + '-' + viewport.width + '-' + lang + '.png'), fullPage: true, animations: 'disabled' });
}
(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    for (const viewport of viewports) {
      const { context, page, errors } = await mockedPage(browser, viewport);
      try {
        assert.equal(await page.locator('#side a').count(), routes.length);
        assert.equal(await page.locator('link[rel=manifest]').evaluate(el => el.href), base + 'manifest.webmanifest');
        const mobile = viewport.width < 900;
        for (const lang of ['gu', 'en']) {
          await nav(page, '');
          await setLanguage(page, lang);
          if (mobile) await assertMobileArrows(page);
          else assert.equal(await page.locator('#side .nav-toolbar').isVisible(), false);
          for (const size of ['m', 'l']) {
            await nav(page, '');
            const control = page.locator('#hdr [data-act=ts][data-v="' + size + '"]');
            await control.focus(); await page.keyboard.press('Enter');
            assert.equal(await page.locator('html').getAttribute('data-ts'), size);
            assert.ok(await control.evaluate(el => document.activeElement === el), 'Text size control retains focus');
            await assertDesktopRows(page, viewport, size);
            await assertHome(page, lang);
            if (size === 'm') await screenshot(page, viewport, lang);
            const titles = new Set();
            for (const route of routes) {
              await nav(page, route, true);
              await assertPublicState(page, lang, route);
              await assertLayout(page, viewport.width + 'px ' + lang + ' ' + size + ' #' + route);
              titles.add(await page.title());
            }
            assert.equal(titles.size, routes.length, 'Each route has a distinct page title');
          }
        }
        console.log('PASS: all 11 routes in both languages and text sizes at ' + viewport.width + 'px');
        await nav(page, 'admission');
        await page.locator('.skip').focus();
        await page.keyboard.press('Enter');
        assert.equal(new URL(page.url()).hash, '#/admission');
        assert.equal(await active(page), 'main');
        await page.fill('#ep', '58');
        await page.locator('[data-act="ts"][data-v="m"]').click();
        assert.equal(await page.locator('#ep').inputValue(), '58', 'Text size preserves typed input');
        await setLanguage(page, 'gu');
        assert.equal(await page.locator('#ep').inputValue(), '58', 'Language switch preserves typed input');
        await nav(page, 'contact');
        await page.evaluate(() => { location.hash = '#/%E0%A4%A'; });
        await page.waitForSelector('.home-hero');
        assert.equal(new URL(page.url()).hash, '#/');
        // Test actual home action navigation (rather than merely checking its href).
        await page.locator('.home-actions a[href="#/admission"]').focus();
        await page.keyboard.press('Enter');
        await page.waitForURL('**/#/admission');
        await page.waitForFunction(() => document.activeElement.id === 'main');
        await page.locator('#foot a[href="#/editor"]').click();
        await page.waitForSelector('#lid');
        assert.equal(await page.locator('#side').isVisible(), false);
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
        console.log('PASS: keyboard, malformed route, mock staff navigation at ' + viewport.width + 'px');
      } finally { await context.close(); }
    }
    for (const viewport of [viewports[1], viewports[4]]) {
      const { context, page, errors } = await mockedPage(browser, viewport, deepFixture);
      try {
        for (const lang of ['gu', 'en']) await assertPublicJourney(page, lang, viewport);
        assert.deepEqual(errors, [], 'No runtime errors during public journeys');
        console.log('PASS: bilingual programme/admission/contact journeys, eligibility validation, semantic updates and safe links at ' + viewport.width + 'px');
      } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await mockedPage(browser, viewports[0], {});
      try {
        for (const lang of ['gu', 'en']) await assertEmptyContent(page, lang);
        assert.deepEqual(errors, []);
        console.log('PASS: successful empty public content in both languages');
      } finally { await context.close(); }
    }
    for (const lang of ['gu', 'en']) {
      const { context, page, errors, contentRequests } = await mockedPage(browser, viewports[1], fixture, { firstFailure: true });
      try {
        await setLanguage(page, lang); await nav(page, 'notices');
        const retry = page.locator('#main [role="alert"] [data-act="retryContent"]');
        assert.equal(await retry.count(), 1, 'Failed content load exposes a retry action');
        assert.equal(contentRequests(), 1);
        await retry.focus(); await page.keyboard.press('Enter');
        await page.waitForFunction(() => CONTENT_STATE === 'ok' && document.querySelector('#main article.public-notice'));
        assert.equal(contentRequests(), 2);
        assert.equal(await page.locator('#main [data-act="retryContent"]').count(), 0);
        assert.equal(await page.locator('#main article.public-notice').count(), fixture.notices.length);
        assert.deepEqual(errors, []);
        console.log('PASS: public content retry and recovery in ' + lang);
      } finally { await context.close(); }
    }
    const { context, page, errors } = await mockedPage(browser, viewports[1], unsafe);
    try {
      for (const lang of ['gu', 'en']) {
        await nav(page, '');
        await setLanguage(page, lang);
        assert.ok((await page.locator('.home-notice').first().innerText()).includes(marker), 'Notice should display escaped text');
        assert.ok((await page.locator('.home-event').first().innerText()).includes(marker), 'Event should display escaped text');
        for (const route of ['','about','faculty','notices','events','results','links','contact']) {
          await nav(page, route);
          assert.equal(await page.locator('[data-qa-xss],a[href^="javascript:"]').count(), 0, 'No injected elements or unsafe links');
          assert.equal(await page.evaluate(() => window.qaXss), undefined, 'No injected script execution');
          if (route !== '') assert.ok((await page.locator('#main').innerText()).includes(marker), 'Escaped synthetic content on ' + route);
        }
      }
      assert.deepEqual(errors, []);
      console.log('PASS: bilingual synthetic public content is escaped and unsafe links are rejected');
    } finally { await context.close(); }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
