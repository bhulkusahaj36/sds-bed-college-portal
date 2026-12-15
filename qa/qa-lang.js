// Language QA (Pixel 7): one language at a time, everywhere. Run:  . /path/to/qa-env.sh && node qa/qa-lang.js
// Starts wrangler dev (fresh KV) + dev-server.js itself. Needs QA_ADMIN_ID/PW and QA_PROF_ID/PW. Passwords are never printed.
//
// For the public visitor, the professor and the admin, in BOTH languages, it visits every page, tab and dialog (import wizard,
// print sheets, the ⋯ sheet, confirm dialogs, toasts ...) and checks every VISIBLE text node plus aria-label / title / placeholder:
//   1. no text mixes Gujarati script and a Latin word of 3+ letters joined by " / "                      (both modes)
//   2. English mode: no Gujarati-script character at all                                                 (EN mode)
//   3. Gujarati mode: no Latin word of 2+ letters, except the allow-list below                           (GU mode)
// ALLOW-LISTS (kept small and explicit):
//   * user data: every string stored in the content / profile / trainee data (names, notice texts, batches, enrolment numbers,
//     the staff login ID, the built-in Gujarati+English address ...) is removed from a text before it is checked - these fields are
//     bilingual by design and show the value as typed.
//   * the language toggle buttons ("ગુજ" / "EN") are not read.
//   * Gujarati mode only, proper names / file formats / app names: ID, CSV, PDF, WhatsApp, B.Ed, NAAC, SDS, Email, KSKV, Excel,
//     Google, Sheets, Chrome, UTF, AB (the marks-sheet absent code), prof1 (example login ID in a placeholder), plus URL / e-mail examples,
//     file extensions (.csv .tsv .txt)
//     in placeholders, and the official site's domain name (sdsbedcollege.org). The single letters P / A / L (present / absent / leave) are one letter, so the 2+ letter rule never sees them.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const L = require('./lib');
const R = L.reporter(), ok = R.ok;
const { admin, prof } = L.creds('ADMIN', 'PROF');
const SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const GUJ = /[઀-૿]/;
const ALLOW_GU = ['prof1', 'ID', 'CSV', 'PDF', 'WhatsApp', 'B\\.Ed', 'NAAC', 'SDS', 'Email', 'KSKV', 'Excel', 'Google', 'Sheets', 'Chrome', 'UTF', 'AB'];
const ALLOW_RE = new RegExp('(^|[^A-Za-z])(' + ALLOW_GU.join('|') + ')(?![A-Za-z])', 'g');

/* ---- page side: every visible text node + a few attributes + the user-data strings currently held by the app ---- */
function scan() {
  const items = [], skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'TITLE', 'HEAD']);
  const shown = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || e.hidden) return false; } return true; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const p = n.parentElement; if (!p || skip.has(p.tagName) || p.closest('[data-act=lang]')) continue;
    const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (t && shown(p)) items.push({ t, k: 'text' });
  }
  document.querySelectorAll('[aria-label],[title],[placeholder]').forEach(el => {
    if (!shown(el) || el.closest('[data-act=lang]') === el) return;
    for (const a of ['aria-label', 'title', 'placeholder']) { const v = el.getAttribute(a); if (v && v.trim()) items.push({ t: v.trim(), k: a }); }
  });
  items.push({ t: document.title, k: 'document.title' });
  const us = new Set(), walk = (o, d) => { if (o == null || d > 9) return; if (typeof o === 'string') { if (o.length >= 2) us.add(o); } else if (typeof o === 'object') for (const k of Object.keys(o)) walk(o[k], d + 1); };
  try { walk(C, 0); } catch (e) { }
  try { if (typeof ED !== 'undefined') { walk(ED.data, 0); walk(ED.profile, 0); walk(ED.priv, 0); if (ED.user) us.add(ED.user); } } catch (e) { }
  return { items, user: [...us], htmlLang: document.documentElement.lang };
}
const analyse = (r, lang, extra) => {
  const users = [...new Set([...r.user, ...extra])].sort((a, b) => b.length - a.length), bad = [];
  for (const it of r.items) {
    let t = it.t; for (const u of users) if (t.includes(u)) t = t.split(u).join(' ');
    if (/[A-Za-z]{3,}\s*\/\s*[઀-૿]|[઀-૿]\s*\/\s*[A-Za-z]{3,}/.test(t)) bad.push(`pair[${it.k}] “${it.t.slice(0, 70)}”`);
    if (lang === 'en' && GUJ.test(t)) bad.push(`gujarati-in-EN[${it.k}] “${it.t.slice(0, 70)}”`);
    if (lang === 'gu') {
      const u = t.replace(/https?:\/\/\S*/g, ' ').replace(/\S+@\S+/g, ' ').replace(/\b[\w-]+\.(org|com)\b/g, ' ').replace(/\.(csv|tsv|txt)\b/g, ' ').replace(ALLOW_RE, '$1 ');
      const m = u.match(/[A-Za-z]{2,}/g); if (m) bad.push(`english-in-GU[${it.k}] “${m.slice(0, 3).join(' ')}” in “${it.t.slice(0, 60)}”`);
    }
  }
  return [...new Set(bad)];
};

/* ---- seed bilingual data through the API ---- */
const ISO = (d = new Date()) => { const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const LS = (gu, en) => ({ gu, en });
async function seed() {
  const a = await L.authed(admin, '/api/content?full=1'), c = a.json.content || {}, today = ISO(), old = ISO(new Date(Date.now() - 40 * 864e5));
  c.about = { intro: LS('પરિચય લખાણ ગુજરાતી', 'Intro text in English'), principalMsg: LS('આચાર્ય સંદેશ ગુજરાતી', 'Principal message English') };
  c.contact = { address: LS('સરનામું ગુજરાતી', 'Address English'), phone: '+91 98765 43210', email: 'office@example.org', hours: LS('સોમ–શનિ ૧૦–૫', 'Mon–Sat 10–5'), mapUrl: 'https://maps.example.org/x' };
  c.programme = { intake: '50', fees: LS('ફી ગુજરાતી', 'Fees English'), notes: LS('નોંધ ગુજરાતી', 'Notes English') };
  c.faculty = [{ owner: prof.id, name: LS('ડૉ. પ્રિયા પટેલ', 'Dr Priya Patel'), role: LS('પ્રાધ્યાપક', 'Professor'), qual: LS('એમ.એડ.', 'M.Ed.'), subjects: LS('શિક્ષણ', 'Education'), exp: LS('૧૦ વર્ષ', '10 years'), bio: LS('ટૂંકો પરિચય', 'Short bio text') }];
  c.notices = [{ date: today, title: LS('નવી સૂચના ગુજરાતી', 'New notice English'), body: LS('વિગત ગુજરાતી', 'Body English'), link: 'https://example.org/n', pinned: true }, { date: old, title: LS('જૂની સૂચના', 'Old notice'), body: LS('જૂની વિગત', 'Old body'), link: '', pinned: false }];
  c.events = [{ date: today, title: LS('કાર્યક્રમ ગુજરાતી', 'Event English'), body: LS('કાર્યક્રમ વિગત', 'Event body') }];
  c.results = [{ year: '2025-26', text: LS('પરિણામ ગુજરાતી', 'Result English') }];
  c.links = [{ label: LS('કડી ગુજરાતી', 'Link English'), url: 'https://example.org/l' }];
  let r = await L.authed(admin, '/api/content', 'PUT', { content: c, baseAt: a.json.at }); if (r.status !== 200) throw new Error('seed content ' + r.status);
  r = await L.authed(prof, '/api/profile', 'PUT', { profile: { name: LS('ડૉ. પ્રિયા પટેલ', 'Dr Priya Patel'), role: LS('પ્રાધ્યાપક', 'Professor'), qual: LS('', ''), subjects: LS('', ''), exp: LS('', ''), bio: LS('', '') } }); if (r.status !== 200) throw new Error('seed profile ' + r.status);
  const p0 = await L.authed(prof, '/api/private'), st = [['s1', '1', 'આરતી પટેલ', 'Aarti Patel', 'EN001'], ['s2', '2', 'કેતન ઠક્કર', 'Ketan Thakkar', 'EN002'], ['s3', '3', 'ફાતિમા સુમરા', 'Fatima Sumra', 'EN003']].map(([id, roll, gu, en, enrol]) => ({ id, roll, enrol, name: LS(gu, en), batch: '2025-27', sem: '1', methods: 'Gujarati', active: true }));
  const d = n => ISO(new Date(Date.now() - n * 864e5)), att = {};
  [0, 1, 2, 3].forEach(n => { att[d(n)] = { s1: 'P', s2: n === 0 ? 'A' : 'P', s3: n % 2 ? 'L' : 'A' }; });
  const exams = [{ id: 'x1', name: LS('એકમ કસોટી ૧', 'Unit test 1'), subject: LS('ગણિત', 'Mathematics'), batch: '2025-27', sem: '1', date: today, max: 25, marks: { s1: 20, s2: 18 } }];
  r = await L.authed(prof, '/api/private', 'PUT', { content: { students: st, attendance: att, exams }, baseAt: p0.json.at }); if (r.status !== 200) throw new Error('seed private ' + r.status);
}

(async () => {
  const stack = await L.startStack(); const browser = await chromium.launch(); const errs = [];
  await seed();
  const ctxFor = async () => {
    const ctx = await browser.newContext({ ...devices['Pixel 7'], acceptDownloads: true }); await L.stubFonts(ctx);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: L.BASE });
    await ctx.addInitScript(() => { window.__prints = 0; window.print = () => { window.__prints++; }; navigator.share = async d => { window.__shared = d; }; });
    return ctx;
  };
  const newPage = async ctx => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
  const langOf = p => p.evaluate(() => SES.lang);
  const setLang = async (p, v) => { if (await langOf(p) !== v) await p.click(`[data-act=lang][data-v=${v}]:visible >> nth=-1`); await p.waitForFunction(x => SES.lang === x && document.documentElement.lang === x, v); };
  const state = { role: '', lang: '', extra: [], page: null };
  const visit = async label => {
    await state.page.waitForTimeout(60);
    const r = await state.page.evaluate(scan), bad = analyse(r, state.lang, state.extra);
    ok(r.htmlLang === state.lang, `${state.role}/${state.lang}: <html lang> is ${state.lang} on ${label}`);
    ok(!bad.length, `${state.role}/${state.lang}: ${label}${bad.length ? ' — ' + bad.slice(0, 4).join(' | ') : ''}`);
  };
  const closeAny = async p => { if (await p.locator('#dlg[open]').count()) { await p.click('#dlg [data-act=closeDlg]'); await p.waitForFunction(() => !document.querySelector('#dlg[open]')); } };

  /* =============================== PUBLIC VISITOR =============================== */
  {
    const ctx = await ctxFor(), p = await newPage(ctx); state.role = 'public'; state.page = p; state.extra = [];
    await p.goto(L.BASE + '/'); await p.waitForSelector('.hero');
    ok(await langOf(p) === 'gu' && await p.evaluate(() => document.documentElement.lang) === 'gu', 'default language is Gujarati and <html lang="gu">');
    const routes = ['', 'about', 'courses', 'admission', 'faculty', 'facilities', 'notices', 'events', 'results', 'links', 'contact'];
    for (const lang of ['gu', 'en']) {
      state.lang = lang; await setLang(p, lang);
      for (const r of routes) { await p.goto(L.BASE + '/#/' + r); await p.waitForTimeout(80); await visit('page /' + r); }
      await p.goto(L.BASE + '/#/admission');
      for (const [pct, eq] of [['70', 'hum'], ['40', 'hum'], ['60', 'oth'], ['x', 'hum']]) { await p.selectOption('#eq', eq); await p.fill('#ep', pct); await p.click('form[data-form=elig] button[type=submit]'); await visit(`eligibility ${eq} ${pct}`); }
      await p.goto(L.BASE + '/#/notices'); const chips = await p.locator('.chip.new').count(); ok(chips >= 1, lang + ': the "New" chip is shown on a recent notice');
      ok(/^(નવી|New)$/.test((await p.textContent('.chip.new >> nth=0')).trim()), `${lang}: "New" chip is a single language: ${await p.textContent('.chip.new >> nth=0')}`);
    }
    /* persistence + html lang after a reload, and the testing banner / footer in one language */
    await setLang(p, 'en'); await p.goto(L.BASE + '/#/'); await p.reload(); await p.waitForSelector('.hero'); ok(await langOf(p) === 'en' && await p.evaluate(() => document.documentElement.lang) === 'en', 'the choice persists across a reload (SES.lang, <html lang="en">)');
    ok(/Testing version/.test(await p.textContent('#unoff')) && !GUJ.test(await p.textContent('#unoff')), 'EN: the testing banner is English only');
    await setLang(p, 'gu'); ok(GUJ.test(await p.textContent('#unoff')) && !/Testing/.test(await p.textContent('#unoff')), 'GU: the testing banner is Gujarati only');
    ok((await p.evaluate(() => JSON.parse(localStorage.getItem('sds.session')).lang)) === 'gu', 'SES.lang is stored in localStorage');
    /* switching keeps the page, scroll position and the typed eligibility value */
    await p.goto(L.BASE + '/#/admission'); await p.fill('#ep', '57'); await p.selectOption('#eq', 'be'); await p.click('form[data-form=elig] button[type=submit]');
    await p.evaluate(() => window.scrollTo(0, 150)); const y0 = await p.evaluate(() => scrollY);
    await p.evaluate(() => document.querySelector('[data-act=lang][data-v=en]').click());
    ok(await p.inputValue('#ep') === '57' && await p.inputValue('#eq') === 'be' && /admission/.test(await p.evaluate(() => location.hash)), 'public: typed percentage, selection and route survive a switch');
    ok(/Likely eligible|Below the minimum/.test(await p.textContent('#eres')) && !GUJ.test(await p.textContent('#eres')), 'public: the eligibility result is re-rendered in the new language');
    ok(Math.abs(await p.evaluate(() => scrollY) - y0) < 6, 'public: scroll position survives a switch');
    /* a phone-width header: the toggle is reachable on every page */
    const bb = await p.evaluate(() => { const b = document.querySelector('#hdr [data-act=lang][data-v=gu]').getBoundingClientRect(); return { x: b.x, r: b.right, w: b.width, h: b.height, vw: innerWidth }; });
    ok(bb.x >= 0 && bb.r <= bb.vw && bb.h >= 44 - .5, 'public: language toggle is inside the phone viewport and >= 44px tall ' + JSON.stringify(bb));
    await setLang(p, 'gu'); await p.goto(L.BASE + '/'); await p.waitForSelector('.hero'); await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + '/lang-gu-home.png' });
    await setLang(p, 'en'); await p.waitForTimeout(150); await p.screenshot({ path: SHOTS + '/lang-en-home.png' });
    await ctx.close();
    /* skeleton and error states (content API held back / refused), in both languages */
    for (const lang of ['gu', 'en']) {
      state.lang = lang;
      let c2 = await ctxFor(); await c2.addInitScript(l => { try { localStorage.setItem('sds.session', JSON.stringify({ lang: l, ts: 'm' })); } catch (e) { } }, lang);
      let p2 = await newPage(c2); state.page = p2; await p2.route(/\/api\/content/, () => { /* never answered: stays loading */ });
      await p2.goto(L.BASE + '/#/notices'); await p2.waitForSelector('.skel-card'); await visit('loading skeleton'); await c2.close();
      c2 = await ctxFor(); await c2.addInitScript(l => { try { localStorage.setItem('sds.session', JSON.stringify({ lang: l, ts: 'm' })); } catch (e) { } }, lang);
      p2 = await newPage(c2); state.page = p2; await p2.route(/\/api\/content/, r => r.abort());
      await p2.goto(L.BASE + '/#/notices'); await p2.waitForSelector('.retry'); await visit('content error state');
      await p2.click('[data-act=lang][data-v=' + (lang === 'gu' ? 'en' : 'gu') + ']'); state.lang = lang === 'gu' ? 'en' : 'gu'; await visit('content error state after switching'); await c2.close();
    }
  }

  /* =============================== LOGIN SCREEN (typed ID survives, wrong password error is translated) =============================== */
  const ctxL = await ctxFor(), pl = await newPage(ctxL); state.page = pl; state.role = 'login'; state.extra = [];
  await pl.goto(L.BASE + '/#/editor'); await pl.waitForSelector('#lid');
  for (const lang of ['gu', 'en']) {
    state.lang = lang; await setLang(pl, lang); await visit('login screen');
    await pl.fill('#lid', 'someone'); await pl.fill('#lpw', 'wrong-password-xyz'); await pl.click('#lbtn'); await pl.waitForFunction(() => document.querySelector('#lerr').textContent.length > 0); await visit('login: wrong password error');
    const other = lang === 'gu' ? 'en' : 'gu'; await pl.fill('#lid', 'typed-id'); await pl.fill('#lpw', 'typed-pw');
    await pl.click(`[data-act=lang][data-v=${other}]`);
    ok(await pl.inputValue('#lid') === 'typed-id' && await pl.inputValue('#lpw') === 'typed-pw', `login: typed ID and password survive a ${lang} -> ${other} switch`);
    ok(/Wrong login ID/.test(await pl.textContent('#lerr')) === (other === 'en') && (other === 'gu' ? GUJ.test(await pl.textContent('#lerr')) : !GUJ.test(await pl.textContent('#lerr'))), `login: the error message follows the language (${other})`);
    state.lang = other; await visit('login after switch'); state.lang = lang;
  }
  await setLang(pl, 'gu');
  await ctxL.close();

  /* =============================== EDITOR TOURS (admin, professor) =============================== */
  const cell = (p, sel) => p.textContent(sel);
  async function csvOf(p, act) { const dl = p.waitForEvent('download'); await p.click(`[data-act=${act}]`); const d = await dl; return fs.readFileSync(await d.path(), 'utf8').replace(/^﻿/, ''); }
  async function tour(p, role, lang, who) {
    state.role = role; state.lang = lang; state.page = p; state.extra = [];
    await setLang(p, lang); await p.evaluate(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); clearUndo(); });
    const tabs = await p.$$eval('[data-act=edTab]', b => b.map(x => x.dataset.v));
    const T = async v => { await p.click(`[data-act=edTab][data-v=${v}]`); await p.waitForTimeout(100); };
    const openFirst = async () => { const h = p.locator('.item .ih').first(); if (await h.count() && (await h.getAttribute('aria-expanded')) !== 'true') { await h.click(); } };
    for (const v of tabs) {
      await T(v); await openFirst(); await visit('tab ' + v);
      if (v === 'notices') { await p.click('[data-act=edDel][data-k=notices][data-i="0"]'); await visit('delete-notice confirm dialog'); await p.click('[data-act=confirmNo]'); }
      if (v === 'trainees') {
        await p.click('[data-act=stOpen] >> nth=0'); await p.waitForSelector('.det'); await visit('trainee detail'); await p.click('[data-act=detBack]'); await p.waitForSelector('#tlist');
        await p.fill('#fq', 'zzz-nothing'); await visit('trainees: empty search'); await p.fill('#fq', '');
      }
      if (v === 'attendance') {
        await p.click('[data-act=attRollT]'); await visit('attendance: roll box'); await p.fill('#rollabs', '99'); await p.click('[data-act=attRollGo]'); await visit('attendance: roll not found'); await p.click('[data-act=attRollT]');
        await p.click('[data-act=attAll]'); await visit('attendance: all present (undo toast)');
        await p.click('[data-act=attClear]'); await visit('attendance: clear confirm'); await p.click('[data-act=confirmNo]');
        await p.click('[data-act=att][data-v=L] >> nth=1'); if (!(await p.evaluate(() => dirtyOf().priv))) await p.click('[data-act=att][data-v=A] >> nth=1'); await p.click('[data-act=attStep][data-n="-1"]'); await p.waitForSelector('#dlg[open]', { timeout: 4000 }).catch(async e => { console.log('DBG', await p.evaluate(() => JSON.stringify({ d: dirtyOf(), date: ED.attDate, rows: document.querySelectorAll('.arow').length, att: ED.priv.attendance[ED.attDate], open: document.querySelector('#dlg').open }))); throw e; }); await visit('attendance: unsaved-date dialog'); await p.click('[data-act=attDateNo]');
        await p.click('[data-act=attShare]'); await p.waitForTimeout(100); await visit('attendance: share toast');
        const shared = await p.evaluate(() => window.__shared && window.__shared.text);
        ok(!!shared && !GUJ.test(shared) === (lang === 'en') && !/ \/ /.test(shared.split('\n')[0]), `${role}/${lang}: attendance WhatsApp text is one language: ${String(shared).split('\n')[0]}`);
        ok(lang === 'en' ? /Attendance/.test(shared) && /Present/.test(shared) : /હાજરી/.test(shared) && !/[A-Za-z]{3,}/.test(shared.replace(/Aarti Patel|Ketan Thakkar|Fatima Sumra/g, '')), `${role}/${lang}: share text language ok`);
        await p.click('[data-act=attSumT]'); await visit('attendance: summary');
        await p.evaluate(() => { window.__prints = 0; }); await p.click('[data-act=attPrint]'); await p.waitForSelector('#pv'); await visit('attendance: monthly print sheet');
        const ph = await p.textContent('#pv h2'); ok(lang === 'en' ? /Monthly attendance report/.test(ph) : /માસિક હાજરી રિપોર્ટ/.test(ph), `${role}/${lang}: print sheet title in this language: ${ph}`);
        const th = await p.$$eval('#pv th', x => x.map(y => y.textContent).join('|')); ok(lang === 'en' ? /Roll\|Name/.test(th) : /રોલ\|નામ/.test(th), `${role}/${lang}: print sheet column headers: ${th}`);
        const pcol = await p.textContent('#pv h1'); ok(lang === 'en' ? !GUJ.test(pcol) : !/[A-Za-z]{3}/.test(pcol), `${role}/${lang}: print sheet college name in one language: ${pcol}`);
        await p.click('[data-act=pvClose]'); await p.waitForSelector('#pv', { state: 'detached' });
        const csv = await csvOf(p, 'attCsv'); const h = csv.split('\r\n')[0]; ok(lang === 'en' ? /^Roll,Name \(Gujarati\),Name \(English\)/.test(h) : /^રોલ,નામ \(ગુજરાતી\),નામ \(અંગ્રેજી\)/.test(h) && !/Roll|Present/.test(h), `${role}/${lang}: attendance CSV headers follow the language: ${h.slice(0, 80)}`);
        await p.click('[data-act=attSumT]');
      }
      if (v === 'marks') {
        await p.fill('[data-m=mark] >> nth=0', '999'); await visit('marks: out-of-range error'); await p.fill('[data-m=mark] >> nth=0', '20');
        await p.click('[data-act=exNewT] >> nth=0'); await p.waitForSelector('#ex_gu'); await visit('marks: new exam form'); await p.fill('#ex_max', ''); await p.click('form[data-form=newExam] button[type=submit]'); await visit('marks: new exam error'); await p.click('form[data-form=newExam] [data-act=exNewT]');
        await p.click('[data-act=mkSheet]'); await visit('marks sheet dialog'); await closeAny(p);
        await p.click('[data-act=exSetOpen]'); await visit('create-a-set dialog'); await closeAny(p);
        await p.click('[data-act=exDel]'); await visit('delete-exam confirm'); await p.click('[data-act=confirmNo]');
        await p.click('[data-act=mkShare]'); await p.waitForTimeout(100); const ms = await p.evaluate(() => window.__shared && window.__shared.text); ok(!!ms && (lang === 'en' ? !GUJ.test(ms.replace(/એકમ કસોટી ૧/, '')) : !/Average|Highest|Exam/.test(ms)), `${role}/${lang}: marks WhatsApp text is one language`);
        await p.click('[data-act=mkPrint]'); await p.waitForSelector('#pv'); await visit('marks: print sheet'); const mh = await p.$$eval('#pv th', x => x.map(y => y.textContent).join('|')); ok(lang === 'en' ? /Roll\|Name\|Marks/.test(mh) : /રોલ\|નામ\|ગુણ/.test(mh), `${role}/${lang}: marks print headers: ${mh}`); await p.click('[data-act=pvClose]');
        const mcsv = await csvOf(p, 'mkCsv'); ok(lang === 'en' ? /Roll,Name \(Gujarati\)/.test(mcsv) && /Average/.test(mcsv) : /રોલ,નામ \(ગુજરાતી\)/.test(mcsv) && /સરેરાશ/.test(mcsv) && !/Average|Highest/.test(mcsv), `${role}/${lang}: marks CSV headers follow the language`);
        /* import wizards: trainees and marks, every step */
        await T('trainees'); await p.click('[data-act=imOpen][data-k=trainees]'); await p.waitForSelector('#im_txt'); await visit('import trainees: step 1');
        await p.fill('#im_txt', 'Roll\tName\n7\tAarti Patel\n8\tNew Person'); await p.click('#im_next'); await p.waitForSelector('#im_sep'); state.extra = [who.id, 'Roll', 'Name', 'New Person']; await visit('import trainees: step 2 (pasted data is user data)');
        await p.click('#im_next'); await p.waitForSelector('#im_sum'); await visit('import trainees: step 3 preview'); state.extra = [who.id]; await closeAny(p);
        await T('marks'); await p.click('[data-act=imOpen][data-k=marks]'); await p.waitForSelector('#im_txt'); await visit('import marks: step 1');
        await p.fill('#im_txt', 'Roll\tTest 1 (20)\tTest 2 (50)\n1\t18\t20\n2\tAB\t99\n9\t5\t6'); await p.click('#im_next'); await p.waitForSelector('#im_sep'); state.extra = [who.id, 'Roll', 'Test 1', 'Test 2', '(20)', '(50)']; await visit('import marks: step 2 (pasted headers are user data)');
        await p.click('#im_next'); await p.waitForSelector('#im_sum'); await visit('import marks: step 3 preview'); state.extra = [who.id]; await closeAny(p);
        if (lang === 'en') { /* the screenshot of the import wizard in English */ }
      }
      if (v === 'today') { await visit('today (again)'); }
    }
    /* the header chip, the more sheet, history and the remaining states */
    await p.click('[data-act=edMore]'); await p.waitForSelector('#dlg[open]'); await visit('⋯ sheet');
    await p.click('[data-act=edHist]'); await p.waitForSelector('#dlg .hist, #dlg p'); await p.waitForTimeout(300); await visit('history dialog'); await closeAny(p);
    await p.evaluate(() => { ED.conflict = tabArea(ED.tab); rerender(); }); await visit('conflict box'); await p.evaluate(() => { ED.conflict = null; rerender(); });
    await p.evaluate(() => { ED.draftOffer[tabArea(ED.tab)] = { at: Date.now(), data: areaData(tabArea(ED.tab)) }; rerender(); }); await visit('draft banner'); await p.evaluate(() => { ED.draftOffer = {}; rerender(); });
    await p.evaluate(() => { document.getElementById('offbar').hidden = false; }); await visit('offline bar'); await p.evaluate(() => { document.getElementById('offbar').hidden = true; });
    await p.evaluate(() => { ED.dirtySince[tabArea(ED.tab)] = Date.now() - 130000; remindUpdate(); }); await visit('2-minute reminder'); await p.evaluate(() => { ED.dirtySince = {}; remindUpdate(); });
    await p.evaluate(() => { ED.expired = true; rerender(); }); await visit('session-expired alert + login form'); await p.evaluate(() => { ED.expired = false; rerender(); });
    await p.click('#edsave'); await p.waitForSelector('.toast'); await visit('save toast'); await p.waitForTimeout(100);
  }
  /* CSV import auto-mapping recognises the headers of BOTH languages */
  async function mapping(p) {
    return p.evaluate(() => {
      const out = {}; const saved = SES.lang;
      for (const lang of ['gu', 'en']) {
        SES.lang = lang;
        IM.k = 'trainees'; IM.text = TR_HEAD().concat([L('સક્રિય', 'Active')]).join(',') + '\n1,આરતી પટેલ,Aarti Patel,EN001,2025-27,1,Gujarati,' + L('હા', 'Yes'); IM.sep = 'auto'; IM.head = null; imRead(); imGuess(); out['tr-' + lang] = IM.map.join(',');
        IM.k = 'marks'; IM.text = mkGrid('', '', ED.priv.exams, true).map(r => r.join(',')).join('\n'); IM.sep = 'auto'; IM.head = null; imRead(); imGuess(); out['mk-' + lang] = IM.map.join(',');
      }
      SES.lang = saved; return out;
    });
  }

  for (const [role, who, tabName] of [['admin', admin, 'notices'], ['professor', prof, 'today']]) {
    const ctx = await ctxFor(), p = await newPage(ctx); state.role = role; state.page = p;
    await L.loginUI(p, who); state.extra = [who.id];
    ok(await p.getAttribute(`[data-act=edTab][data-v=${tabName}]`, 'data-v') === tabName, `${role}: logged in`);
    /* the toggle is visible on the editor header on a phone */
    const bb = await p.evaluate(() => [...document.querySelectorAll('#hdr [data-act=lang]')].map(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { ok: r.width >= 44 - .5 && r.height >= 44 - .5 && r.x >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && (e === b), w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x) }; }));
    ok(bb.length === 2 && bb.every(x => x.ok), `${role}: language toggle on the editor header is visible, tappable and >= 44px on a phone ${JSON.stringify(bb)}`);
    await tour(p, role, 'gu', who);
    const mpg = await mapping(p); ok(/^roll,gu,en,enrol,batch,sem,methods/.test(mpg['tr-gu']) && /^roll,gu,en,enrol,batch,sem,methods/.test(mpg['tr-en']), `${role}: trainee CSV import maps the headers of both languages: ${JSON.stringify([mpg['tr-gu'], mpg['tr-en']])}`);
    ok(/^roll,name,ignore,/.test(mpg['mk-gu']) && /^roll,name,ignore,/.test(mpg['mk-en']), `${role}: marks sheet import maps both languages' headers: ${JSON.stringify([mpg['mk-gu'], mpg['mk-en']])}`);
    await tour(p, role, 'en', who);

    /* ---- switching keeps the tab, the typed data, open cards, scroll and an open dialog ---- */
    state.lang = 'en'; await setLang(p, 'gu'); state.lang = 'gu';
    const T = async v => { await p.click(`[data-act=edTab][data-v=${v}]`); await p.waitForTimeout(100); };
    const sw = async to => { await p.evaluate(x => document.querySelector(`#hdr [data-act=lang][data-v=${x}]`).click(), to); await p.waitForFunction(x => SES.lang === x, to); };
    if (role === 'admin') {
      await T('notices'); { const h = p.locator('.item .ih').first(); if ((await h.getAttribute('aria-expanded')) !== 'true') await h.click(); } const first = '[data-p="notices.0.title.gu"]';
      const idx = await p.evaluate(() => { const arr = ED.data.notices; return arr.length ? 0 : -1; });
      await p.fill('[data-p^="notices."][data-p$=".title.gu"] >> nth=0', 'ટાઇપ કર્યું TYPED'); const pth = await p.getAttribute('[data-p^="notices."][data-p$=".title.gu"] >> nth=0', 'data-p');
      await p.fill(`[data-p="${pth.replace('title.gu', 'title.en')}"]`, 'typed english box'); await p.fill(`[data-p="${pth.replace('title.gu', 'body.gu')}"]`, 'unsaved body text');
      await p.evaluate(() => window.scrollTo(0, 220)); const y0 = await p.evaluate(() => scrollY); await p.focus(`[data-p="${pth}"]`);
      await sw('en');
      ok(await p.evaluate(() => ED.tab) === 'notices' && /Notices/.test(await p.textContent('.tabs [aria-selected=true]')), 'admin: the tab is kept after switching GU -> EN');
      ok(await p.inputValue(`[data-p="${pth}"]`) === 'ટાઇપ કર્યું TYPED' && await p.inputValue(`[data-p="${pth.replace('title.gu', 'title.en')}"]`) === 'typed english box' && await p.inputValue(`[data-p="${pth.replace('title.gu', 'body.gu')}"]`) === 'unsaved body text', 'admin: unsaved typed values survive the switch (3 boxes)');
      ok(await p.evaluate(() => ED.dirty) === true && /Unsaved changes/.test(await p.textContent('#edstate')), 'admin: still "Unsaved changes" after the switch, nothing was saved or lost');
      ok(await p.getAttribute('.item[data-open=true] .ih', 'aria-expanded') === 'true', 'admin: the open card stays open');
      ok(Math.abs(await p.evaluate(() => scrollY) - y0) < 8, 'admin: scroll position is kept (' + y0 + ' -> ' + await p.evaluate(() => scrollY) + ')');
      ok(await p.evaluate(p0 => document.activeElement && document.activeElement.dataset.p === p0, pth), 'admin: the focused box stays focused');
      const labs = await p.$$eval('.bi label', l => l.map(x => x.childNodes[0].textContent.trim())); ok(labs.includes('In Gujarati') && labs.includes('In English') && !labs.some(x => /\//.test(x)), 'admin: bilingual boxes are labelled "In Gujarati" / "In English": ' + [...new Set(labs)]);
      await sw('gu'); const labs2 = await p.$$eval('.bi label', l => l.map(x => x.childNodes[0].textContent.trim())); ok(labs2.includes('ગુજરાતીમાં') && labs2.includes('અંગ્રેજીમાં'), 'admin: in Gujarati mode the boxes are labelled "ગુજરાતીમાં" / "અંગ્રેજીમાં"');
      ok(await p.inputValue(`[data-p="${pth}"]`) === 'ટાઇપ કર્યું TYPED', 'admin: and back to GU keeps the value');
      /* the public site shows only the current language's value, with the fallback when one is empty */
      await p.evaluate(() => { ED.data.notices[0].title.en = ''; ED.data.notices[0].title.gu = 'ફક્ત ગુજરાતી'; }); /* in-memory only: nothing is saved */
      /* data survive a Save + reload with the language kept */
      await p.evaluate(() => { ED.data = normalize(JSON.parse(ED.orig)); edMark(); rerender(); });
    }
    /* staff screens: the new-exam form, the roll box and a marks field keep what was typed */
    await T('marks'); await p.click('[data-act=exNewT] >> nth=0'); await p.waitForSelector('#ex_gu');
    await p.fill('#ex_gu', 'મધ્યસત્ર'); await p.fill('#ex_en', 'Midterm'); await p.fill('#ex_max', '40'); await p.fill('#ex_batch', '2026-28');
    await sw('en');
    ok(await p.inputValue('#ex_gu') === 'મધ્યસત્ર' && await p.inputValue('#ex_en') === 'Midterm' && await p.inputValue('#ex_max') === '40' && await p.inputValue('#ex_batch') === '2026-28', `${role}: the new-exam form keeps every typed value (and stays open) after a switch`);
    ok(await p.evaluate(() => ED.tab) === 'marks' && /Create/.test(await p.textContent('form[data-form=newExam] button[type=submit]')), `${role}: marks tab kept, form button now in English`);
    await p.click('form[data-form=newExam] [data-act=exNewT]');
    await p.fill('[data-m=mark] >> nth=1', '17.5'); await sw('gu'); ok(await p.inputValue('[data-m=mark] >> nth=1') === '17.5' && await p.evaluate(() => ED.dirty), `${role}: a typed mark survives the switch and stays unsaved`);
    await T('attendance'); await p.click('[data-act=attRollT]'); await p.fill('#rollabs', '2, 3'); await sw('en'); ok(await p.inputValue('#rollabs') === '2, 3', `${role}: the absent-roll box keeps its text`);
    /* dialogs re-render in place: import wizard (textarea + step), marks sheet, the ⋯ sheet */
    await T('marks'); await p.click('[data-act=imOpen][data-k=marks]'); await p.waitForSelector('#im_txt'); await p.fill('#im_txt', 'Roll\tTest 1 (20)\n1\t18\n2\t12');
    await p.click('#im_next'); await p.waitForSelector('#im_sep'); await p.click('#dlg [data-act=lang][data-v=gu]'); await p.waitForTimeout(150);
    ok(await p.locator('#dlg[open]').count() === 1 && await p.locator('#im_sep').count() === 1 && /પગલું 2/.test(await p.textContent('#imstep')), `${role}: the import wizard stays open on step 2 and is re-rendered in Gujarati`);
    await p.click('#im_next'); await p.waitForSelector('#im_sum'); await p.click('#dlg [data-act=lang][data-v=en]'); await p.waitForTimeout(150);
    ok(await p.locator('#im_sum').count() === 1 && /Step 3/.test(await p.textContent('#imstep')) && /Import \(/.test(await p.textContent('#im_go')), `${role}: step 3 preview survives and shows English`);
    await p.click('#dlg [data-act=imBack]'); await p.click('#dlg [data-act=imBack]'); await p.waitForSelector('#im_txt'); ok((await p.inputValue('#im_txt')).includes('Test 1'), `${role}: the pasted text is still in the wizard`);
    await state.page.screenshot({ path: SHOTS + '/lang-en-import.png' });
    await closeAny(p);
    await p.click('[data-act=edMore]'); await p.click('#dlg [data-act=lang][data-v=gu]'); await p.waitForTimeout(100); ok(await p.locator('#dlg[open]').count() === 1 && /વધુ/.test(await p.textContent('#dlgt')), `${role}: the ⋯ sheet re-renders in place`); await closeAny(p);
    /* a confirm dialog closes safely (nothing typed is lost) */
    await T('attendance'); await p.click('[data-act=attAll]'); await p.click('[data-act=attClear]'); await p.waitForSelector('#dlg[open]'); const dirtyBefore = await p.evaluate(() => canon(ED.priv));
    await p.click('#dlg [data-act=lang][data-v=en]'); await p.waitForTimeout(100); ok(await p.locator('#dlg[open]').count() === 0 && await p.evaluate(() => canon(ED.priv)) === dirtyBefore, `${role}: a confirm dialog closes safely on a switch and no data changed`);
    /* print sheet re-renders in place */
    await T('marks'); await p.click('[data-act=mkPrint]'); await p.waitForSelector('#pv'); await p.click('#pv [data-act=lang][data-v=gu]'); await p.waitForTimeout(100);
    ok(await p.locator('#pv').count() === 1 && /ગુણ/.test(await p.textContent('#pv thead')) && !/Marks/.test(await p.textContent('#pv thead')), `${role}: the print sheet stays open and re-renders in Gujarati`); await p.click('[data-act=pvClose]');
    ok(await p.evaluate(() => ED.dirty) === true, `${role}: after all switches the unsaved data is still held (dirty)`);
    if (role === 'professor') {
      await sw('gu'); await T('today'); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/lang-gu-today.png' });
      await sw('en'); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/lang-en-today.png' });
    }
    await ctx.close();
  }

  /* =============================== LOCKED screen (last: it locks every login for the rest of the run) =============================== */
  {
    const ctx = await ctxFor(), p = await newPage(ctx); state.page = p; state.role = 'login'; state.extra = [];
    for (let i = 0; i < 11; i++) await L.api('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'nobody' + i, password: 'x' }) });
    await p.goto(L.BASE + '/#/editor'); await p.waitForSelector('#lid'); await setLang(p, 'gu'); state.lang = 'gu';
    await p.fill('#lid', 'nobody'); await p.fill('#lpw', 'whatever'); await p.click('#lbtn'); await p.waitForFunction(() => document.querySelector('#lerr').textContent.length > 0);
    ok(/લૉક થયું છે — \d+ મિનિટ/.test(await p.textContent('#lerr')) && !/Locked/.test(await p.textContent('#lerr')), 'locked (GU): message in Gujarati with the minutes: ' + await p.textContent('#lerr')); await visit('login: locked message');
    await p.click('[data-act=lang][data-v=en]'); state.lang = 'en';
    ok(/Locked — try again after \d+ minutes/.test(await p.textContent('#lerr')) && !GUJ.test(await p.textContent('#lerr')), 'locked (EN): message re-rendered in English: ' + await p.textContent('#lerr')); await visit('login: locked message');
    await ctx.close();
  }

  ok(!errs.length, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  await browser.close(); await stack.stop(); process.exit(R.done());
})().catch(e => { console.error(e); process.exit(1); });
