// Credential-free staff-editor UX checks; all network calls use synthetic fixtures.
// Run against generated HTML: node qa/qa-editor-ux.js (SDS_QA_HTML / CHROMIUM_PATH optional)
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const origin = 'https://sds-editor-qa.test';
const html = fs.readFileSync(process.env.SDS_QA_HTML || path.join(__dirname, '..', 'index.html'), 'utf8');
const json = body => ({ contentType: 'application/json', body: JSON.stringify(body) });
const words = {
  en: { pub: 'Save site content', prof: 'Save profile', priv: 'Save staff data', all: 'All saved', dirty: 'Unsaved changes', both: 'Unsaved changes in both areas', elsewhere: 'Unsaved elsewhere' },
  gu: { pub: 'સાઇટની માહિતી સાચવો', prof: 'પ્રોફાઇલ સાચવો', priv: 'સ્ટાફ માહિતી સાચવો', all: 'બધું સાચવેલું છે', dirty: 'ફેરફારો સાચવ્યા નથી', both: 'બંને વિભાગમાં ફેરફારો સાચવ્યા નથી', elsewhere: 'બીજા વિભાગમાં ફેરફારો બાકી' }
};

// Also exercise the actual editor functions without a browser: a response can
// become stale while either apiFetch or response.json() is in flight.
async function unitChecks() {
  const source = fs.readFileSync(path.join(__dirname, '..', 'build/parts/06-editor.js'), 'utf8');
  const section = (start, end) => {
    const a = source.indexOf(start), b = source.indexOf(end, a);
    assert.ok(a >= 0 && b > a, 'Missing source section: ' + start);
    return source.slice(a, b);
  };
  const ctx = vm.createContext({ assert, words, console });
  vm.runInContext(`
    const ACT = {}, ED = { ui: {}, stage: 'edit', role: 'professor', tab: 'trainees', priv: null };
    let page = 'editor', lang = 'en', request, notices = [];
    const L = (g,e) => lang === 'gu' ? g : e, tabArea=()=> 'priv', route=()=>({path:page});
    const apiFetch=()=>new Promise(resolve=>{request=resolve}), esc=String, fmtDT=String;
    const openDlg=()=>notices.push('dialog'), closeDlg=()=>{}, expire=()=>notices.push('expire');
    const toast=()=>notices.push('toast'), normPriv=x=>x, normalize=x=>x, edMark=()=>{}, render=()=>{};
    const restoreEl={dataset:{area:'priv',at:'1'}};
  `, ctx);
  vm.runInContext(section('const saveScope =', 'const NEWITEM ='), ctx);
  vm.runInContext(section('const histArea =', 'ACT.edLogout ='), ctx);
  await vm.runInContext(`(async () => {
    for (lang of ['gu','en']) for (const a of ['pub','prof','priv']) {
      const t = words[lang];
      assert.equal(saveScope(a), t[a]);
      assert.equal(saveStatus({pub:false,prof:false,priv:false}, a), t.all);
      assert.equal(saveStatus({[a]:true}, a), t.dirty);
      const b = a === 'priv' ? 'prof' : 'priv';
      assert.equal(saveStatus({[a]:true,[b]:true}, a), t.both);
      assert.equal(saveStatus({[b]:true}, a), t.elsewhere);
    }
    // Neither a late success nor a late 401 is allowed to affect a new session.
    let work = ACT.edHist(); ED.ui = {}; request({ok:true,json:async()=>({versions:[{at:1}]})}); await work;
    work = ACT.edHist(); ED.ui = {}; request({ok:false,status:401}); await work;
    assert.deepEqual(notices, []);
    work = ACT.edRestore(restoreEl); ED.stage = 'login'; ED.ui = {}; request({ok:true,json:async()=>({content:{old:true}})}); await work;
    assert.equal(ED.priv,null);
    ED.stage = 'edit'; let jsonReply;
    work = ACT.edRestore(restoreEl); request({ok:true,json:()=>new Promise(resolve=>{jsonReply=resolve})});
    await Promise.resolve(); assert.equal(typeof jsonReply,'function'); ED.ui = {}; ED.priv = {new:true};
    jsonReply({content:{old:true}}); await work;
    assert.deepEqual(ED.priv,{new:true}); assert.deepEqual(notices, []);
    work = ACT.edHist(); page = ''; request({ok:true,json:async()=>({versions:[]})}); await work;
    assert.deepEqual(notices, []);
    page = 'editor'; work = ACT.edHist(); request({ok:true,json:async()=>({versions:[]})}); await work;
    assert.deepEqual(notices, ['dialog']);
    work = ACT.edRestore(restoreEl); request({ok:true,json:async()=>({content:{restored:true}})}); await work;
    assert.deepEqual(ED.priv,{restored:true}); assert.deepEqual(notices, ['dialog','toast']);
    console.log('PASS: bilingual scoped statuses and stale history/restore response guards (including normal responses)');
  })()`, ctx);
}

async function check(browser, role, lang, viewport, size) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const writes = [], errors = [];
  let releaseSave;
  const publicContent = { about: { intro: { gu: '', en: 'Synthetic college text' } } };
  const profile = { name: { gu: '', en: 'Synthetic faculty' } };
  const privateContent = { students: [{ id: 'synthetic', name: { gu: '', en: 'Synthetic trainee' }, roll: '1', batch: 'QA', sem: '1', active: true }] };
  await context.addInitScript(({ lang, size }) => localStorage.setItem('sds.session', JSON.stringify({ lang, ts: size })), { lang, size });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.fulfill({ status: 204 });
    if (route.request().method() === 'PUT') {
      writes.push({ path: url.pathname, body: route.request().postDataJSON() });
      if (writes.length === 1) await new Promise(resolve => { releaseSave = resolve; });
      return route.fulfill(json({ at: Date.now() }));
    }
    switch (url.pathname) {
      case '/': return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
      case '/api/me': return route.fulfill(json({ loggedIn: true, id: 'synthetic', role }));
      case '/api/content': return route.fulfill(json({ content: publicContent, at: Date.now() }));
      case '/api/profile': return route.fulfill(json({ profile }));
      case '/api/private': return route.fulfill(json({ content: privateContent, at: Date.now() }));
      default: return route.fulfill({ status: 204 });
    }
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(6000);
  const t = words[lang], area = role === 'admin' ? 'pub' : 'prof';
  const scopeTab = role === 'admin' ? 'about' : 'me';
  const scopeInput = role === 'admin' ? 'about.intro.en' : 'profile.name.en';
  const tab = key => page.locator('#edtab-' + key);
  const field = key => page.locator('[data-p="' + key + '"]');
  const save = page.locator('#edsave');
  async function select(key) {
    await tab(key).focus(); await page.keyboard.press('Enter');
    assert.equal(await tab(key).getAttribute('aria-selected'), 'true');
    assert.ok(await tab(key).evaluate(el => document.activeElement === el), 'Retain selected tab focus');
  }
  async function assertSave(scope, expected) {
    assert.equal(await save.getAttribute('aria-label'), t[scope]);
    assert.equal(await page.locator('#edstate').innerText(), expected);
    assert.equal(await page.locator('#edannounce[role=status]').textContent(), t[scope] + ': ' + expected);
    assert.equal(await save.getAttribute('aria-describedby'), 'edstate edlast');
    assert.equal(await save.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.scrollWidth <= el.clientWidth + 2 && ['.sl', '#edstate', '#edlast'].every(sel => {
        const node = el.querySelector(sel), b = node.getBoundingClientRect();
        return !node.getClientRects().length || (b.left >= r.left - 2 && b.right <= r.right + 2 && node.scrollWidth <= node.clientWidth + 2);
      });
    }), true, role + ' ' + lang + ' ' + viewport.width + 'px ' + size + ': Save bar overflow');
  }
  try {
    await page.goto(origin + '/#/editor'); await save.waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    await select(scopeTab);
    await assertSave(area, t.all);
    await field(scopeInput).fill('Synthetic public or profile revision');
    await assertSave(area, t.dirty);
    assert.equal(await tab(scopeTab).getAttribute('data-dirty'), 'true');
    assert.ok((await tab(scopeTab).getAttribute('aria-label')).endsWith(t.dirty));
    await select('trainees'); await assertSave('priv', t.elsewhere);
    await field('priv.students.0.name.en').fill('Synthetic private revision');
    await assertSave('priv', t.both);
    await save.click();
    const deadline = Date.now() + 5000;
    while (!releaseSave && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(typeof releaseSave, 'function');
    await select(scopeTab); assert.equal(await save.isDisabled(), true);
    releaseSave(); releaseSave = null;
    await page.waitForFunction(() => !document.querySelector('#edsave').disabled);
    await assertSave(area, t.dirty);
    assert.equal(writes[0].path, '/api/private');
    assert.equal(writes[0].body.content.students[0].name.en, 'Synthetic private revision');
    assert.equal(await field(scopeInput).inputValue(), 'Synthetic public or profile revision');
    await select('trainees'); await assertSave('priv', t.elsewhere);
    await select(scopeTab); await save.click();
    await page.waitForFunction(expected => document.querySelector('#edstate').textContent === expected, t.all);
    await assertSave(area, t.all);
    assert.deepEqual(writes.map(x => x.path), ['/api/private', role === 'admin' ? '/api/content' : '/api/profile']);
    assert.equal(await tab(scopeTab).getAttribute('data-dirty'), 'false');
    assert.equal(await tab('trainees').getAttribute('data-dirty'), 'false');
    assert.deepEqual(errors, []);
    console.log('PASS: ' + role + ', ' + lang + ', ' + viewport.width + 'px, ' + size + ' text: scoped saves, pending status, keyboard tabs, in-flight guard');
  } finally {
    if (releaseSave) releaseSave();
    await context.close();
  }
}

(async () => {
  await unitChecks();
  if (process.argv.includes('--unit')) return;
  const { chromium } = require('playwright');
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    for (const role of ['admin', 'professor']) for (const lang of ['gu', 'en']) {
      await check(browser, role, lang, { width: 360, height: 800 }, 'l');
      await check(browser, role, lang, { width: 1440, height: 900 }, 'm');
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
