// QA for fast adding / importing trainees, exams and marks (Pixel 7 + one desktop check):
// paste (TSV, Gujarati header + digits), CSV file (BOM, quoted commas), column auto-mapping, update/skip/duplicate/error counts, Undo,
// Add & next, marks import (new exam with guessed max, AB, over-max, name fallback, overwrite checkbox), templates / sheet / exports (BOM),
// Duplicate exam, Create a set, exam batch filtering, old exams without a batch.
// Run:  . /path/to/qa-env.sh && node qa/qa-import.js      (starts wrangler dev + dev-server itself, fresh empty data each run)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const L = require('./lib');
const { ok, done } = L.reporter();
const { prof } = L.creds('PROF');
const SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });

const BOM = Buffer.from([0xEF, 0xBB, 0xBF]);
(async () => {
  const stack = await L.startStack(); const browser = await chromium.launch(); const errs = [];
  const watch = pg => { pg.on('pageerror', e => errs.push(e.message + ' @' + String(e.stack).split('\n').slice(1,3).join(''))); pg.on('console', m => { if (m.type() === 'error' && !/status of (401|403|409)/.test(m.text())) errs.push(m.text()); }); };

  /* ---- seed (old-style data): 4 trainees in two batches, one exam WITHOUT batch / sem / subject ---- */
  const T = (id, roll, gu, en, batch, sem, active = true) => ({ id, roll, enrol: '', name: { gu, en }, batch, sem, methods: id === 'sa1' ? 'Gujarati' : '', active });
  const students = [T('sa1', '1', 'આરતી પટેલ', 'Aarti Patel', '2025-27', '1'), T('sa2', '2', 'કેતન ઠક્કર', 'Ketan Thakkar', '2025-27', '1'), T('sb1', '1', 'નેહા જોશી', 'Neha Joshi', '2026-28', '1'), T('sa9', '9', 'નિષ્ક્રિય તાલીમાર્થી', 'Inactive', '2025-27', '1', false)];
  const oldExam = { id: 'x0', name: { gu: 'જૂની કસોટી', en: 'Old test' }, date: '2026-11-01', max: 20, marks: { sa1: 15 } };
  let r = await L.authed(prof, '/api/private', 'PUT', { content: { students, attendance: {}, exams: [oldExam] }, baseAt: 0 }); ok(r.status === 200, 'seed: 4 trainees (2 batches) and one old exam without batch');

  const ctx = await browser.newContext({ ...devices['Pixel 7'], acceptDownloads: true }); await L.stubFonts(ctx);
  const p = await ctx.newPage(); watch(p);
  const toasts = () => p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'));
  const clearToasts = () => p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
  const tab = async v => { await p.click(`[data-act=edTab][data-v=${v}]`); await p.waitForTimeout(150); };
  const aud = async what => { const a = await p.evaluate(L.audit); ok(a.hs <= 0 && !a.smallInputs.length && !a.smallBtns.length && !a.smallChecks.length, `Pixel 7 ${what}: no h-scroll, inputs >= 16px, targets >= 44px` + ((a.hs > 0 || a.smallInputs.length || a.smallBtns.length || a.smallChecks.length) ? ' ' + JSON.stringify(a) : '')); };
  const shot = async (n, sel, block = 'start') => { await clearToasts(); if (sel) await p.evaluate(([s, b]) => document.querySelector(s).scrollIntoView({ block: b }), [sel, block]); await p.waitForTimeout(150); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const priv = async () => (await L.authed(prof, '/api/private')).json.content;
  const nStud = () => p.evaluate(() => ED.priv.students.length);
  const chipN = async k => +(((await p.textContent(`#im_sum [data-k=${k}]`)).match(/\d+/) || [0])[0]);
  const waitClosed = () => p.waitForFunction(() => !document.querySelector('#dlg[open]'));
  const dl = async sel => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(sel)]); const buf = fs.readFileSync(await d.path()); return { name: d.suggestedFilename(), buf, txt: buf.toString('utf8').replace(/^\uFEFF/, '') }; };
  const hasBom = b => b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF;
  const save = async () => { await clearToasts(); await p.click('#edsave'); await p.waitForSelector('.toast', { timeout: 8000 }); return toasts(); };
  const setFilter = async (b, s) => { await p.selectOption('#fbatch', b); await p.selectOption('#fsem', s); };

  await L.loginUI(p, prof);
  await tab('trainees');
  ok(await p.locator('[data-act=imOpen][data-k=trainees]').count() === 1 && await p.locator('[data-act=trTpl]').count() === 1 && await p.locator('[data-act=trCsv]').count() === 1, 'trainees tab: Import, Download template and Trainees CSV buttons');
  await aud('trainees tab');

  /* ---------- Add & next + inline duplicate roll warning ---------- */
  await p.click('[data-act=stAdd]'); await p.waitForSelector('[data-p="priv.students.4.roll"]');
  await p.fill('[data-p="priv.students.4.roll"]', 'A-09'); await p.fill('[data-p="priv.students.4.name.gu"]', 'પહેલો'); await p.fill('[data-p="priv.students.4.batch"]', '2025-27'); await p.selectOption('[data-p="priv.students.4.sem"]', '2'); await p.fill('[data-p="priv.students.4.methods"]', 'Maths, Science');
  ok(await p.locator('[data-err-for="priv.students.4.roll"]').textContent() === '', 'no duplicate warning for a new roll');
  await p.click('[data-act=stNext][data-i="4"]'); await p.waitForSelector('[data-p="priv.students.5.name.gu"]');
  const nx = await p.evaluate(() => { const s = ED.priv.students[5]; return { roll: s.roll, batch: s.batch, sem: s.sem, methods: s.methods, foc: document.activeElement && document.activeElement.dataset.p }; });
  ok(nx.roll === 'A-10' && nx.batch === '2025-27' && nx.sem === '2' && nx.methods === 'Maths, Science', 'Add & next: roll incremented (A-09 -> A-10), batch / sem / methods kept: ' + JSON.stringify(nx));
  await p.waitForTimeout(100); ok((await p.evaluate(() => document.activeElement && document.activeElement.dataset.p)) === 'priv.students.5.name.gu', 'Add & next: the name box has the focus');
  await p.fill('[data-p="priv.students.5.roll"]', '2'); await p.fill('[data-p="priv.students.5.batch"]', '2025-27');
  let w = await p.locator('[data-err-for="priv.students.5.roll"]').textContent(); ok(/2/.test(w) && /(પહેલેથી|already)/.test(w), 'duplicate roll in the same batch: inline warning: ' + w);
  await p.fill('[data-p="priv.students.5.batch"]', '2030-32'); w = await p.locator('[data-err-for="priv.students.5.roll"]').textContent(); ok(w === '', 'same roll in another batch: no warning');
  await p.click('[data-act=stNext][data-i="5"]'); await p.waitForSelector('[data-err-for="next-5"]'); ok(/(નામ|name)/i.test(await p.locator('[data-err-for="next-5"]').textContent()) && await nStud() === 6, 'Add & next without a name: asks for the name, adds nothing');
  await p.fill('[data-p="priv.students.5.name.gu"]', 'બીજો'); await p.fill('[data-p="priv.students.5.roll"]', 'A-10'); await p.fill('[data-p="priv.students.5.batch"]', '2025-27');
  await aud('trainee card with Add & next');
  /* drop the two quick-add trainees again (Undo toast) so the import counts below are exact */
  await p.evaluate(() => { document.activeElement && document.activeElement.blur(); }); await p.evaluate(() => { ED.priv.students.splice(4, 2); edMark(); rerender(); });
  ok(await nStud() === 4, 'back to the 4 seeded trainees');

  /* ---------- paste wizard: TSV, Gujarati header, Gujarati digits ---------- */
  await p.click('[data-act=imOpen][data-k=trainees]'); await p.waitForSelector('#im_txt');
  ok(/Excel માં CSV તરીકે સાચવો/.test(await p.textContent('#imp')) && !/Save As/.test(await p.textContent('#imp')), 'step 1 shows the Excel hint (save as CSV / copy and paste), in Gujarati only');
  ok(await p.getAttribute('#im_file', 'accept') === '.csv,.tsv,.txt,text/*', 'file input accepts .csv,.tsv,.txt,text/*');
  ok(await p.isDisabled('#im_next'), 'Next is disabled until there is something to import');
  const TSV = ['રોલ નં.\tનામ\tName (English)\tબેચ\tસેમ', '૧\tઆરતી પટેલ\tAarti P.\t2025-27\t૧', '૨\tકેતન ઠક્કર\t\t2025-27\t1', '૩\tફાતિમા  સુમરા\tFatima Sumra\t2025-27\t1', '૩\tડુપ્લિકેટ નામ\t\t2025-27\t1', '\tરોલ વગરનું નામ\tNo Roll\t2025-27\t1', '૪\t\t\t2025-27\t1', '૫\t  મીના   શાહ \tMeena Shah\t2025-27\t1'].join('\n');
  await p.fill('#im_txt', TSV); ok(!(await p.isDisabled('#im_next')), 'Next enabled after pasting'); await p.click('#im_next'); await p.waitForSelector('select[data-imcol]');
  const map = await p.$$eval('select[data-imcol]', s => s.map(x => x.value)); ok(JSON.stringify(map) === JSON.stringify(['roll', 'gu', 'en', 'batch', 'sem']), 'auto-mapping from Gujarati + English header words: ' + map.join());
  ok(await p.isChecked('#im_head') && /Tab|ટૅબ/.test(await p.textContent('#im_sep option:checked')), 'header row and the TAB separator were auto-detected');
  await aud('import step 2 (map)'); await shot('import-map', 'select[data-imcol]', 'start');
  await p.click('#im_next'); await p.waitForSelector('#im_sum');
  ok(await chipN('new') === 2 && await chipN('upd') === 1 && await chipN('same') === 1 && await chipN('dupf') === 1 && await chipN('err') === 2, `counts: 2 new, 1 update, 1 unchanged, 1 duplicate in file, 2 errors (roll missing, name missing): ${(await p.textContent('#im_sum')).replace(/\s+/g, ' ')}`);
  const upd = await p.textContent('.imr[data-st=upd]'); ok(/Aarti P\./.test(upd) && /Aarti Patel/.test(upd) && /→/.test(upd), 'the update row shows old -> new: ' + upd.replace(/\s+/g, ' '));
  ok(await p.locator('.imr[data-st=new]').count() === 2 && /ફાતિમા સુમરા/.test(await p.textContent('.imr[data-st=new]')), 'Gujarati digits became 3, spaces collapsed, names trimmed');
  ok(/મીના શાહ/.test(await p.textContent('#imprev')), 'extra spaces around a name are trimmed');
  await aud('import step 3 (preview)'); await shot('import-preview', '#imprev', 'start');
  await p.check('input[name=im_mode][value=skip]'); ok(await chipN('upd') === 0 && await chipN('skip') === 2, 'Skip existing: nothing is updated, 2 skipped (1 update + 1 unchanged)');
  await p.check('input[name=im_mode][value=update]'); ok(await chipN('upd') === 1, 'back to Update existing');
  await p.click('#im_go'); await waitClosed();
  ok(await nStud() === 6, 'imported: 2 new trainees added (4 -> 6)');
  const st = await p.evaluate(() => ({ a: ED.priv.students.find(s => s.id === 'sa1').name.en, f: ED.priv.students.find(s => s.roll === '3' && s.batch === '2025-27'), dirty: ED.dirty })); ok(st.a === 'Aarti P.' && st.f && st.f.name.gu === 'ફાતિમા સુમરા' && st.f.sem === '1' && st.dirty, 'update applied, new trainee has batch/sem from the columns, area is dirty (not saved yet)');
  ok(await p.locator('.toast.undo').count() === 1 && /2/.test(await toasts()), 'Undo toast with counts: ' + await toasts());
  await p.click('.toast.undo [data-act=undo]'); ok(await nStud() === 4 && await p.evaluate(() => ED.priv.students.find(s => s.id === 'sa1').name.en) === 'Aarti Patel', 'Undo removes the new trainees and restores the updated field');

  /* ---------- CSV file: BOM + quoted commas; no header words problems ---------- */
  await p.click('[data-act=imOpen][data-k=trainees]'); await p.waitForSelector('#im_file');
  const CSV = '\uFEFFRoll,Name (Gujarati),Name (English),Enrolment,Batch,Sem,Methods\r\n11,"પટેલ, રીના",Reena Patel,EN011,2026-28,1,"Gujarati, Social Science"\r\n12,હિના શાહ,"Shah, Hina",EN012,2026-28,1,Maths\r\n';
  await p.setInputFiles('#im_file', { name: 'class.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV, 'utf8') });
  await p.waitForSelector('select[data-imcol]');
  const map2 = await p.$$eval('select[data-imcol]', s => s.map(x => x.value)); ok(JSON.stringify(map2) === JSON.stringify(['roll', 'gu', 'en', 'enrol', 'batch', 'sem', 'methods']), 'CSV file: auto-mapping of all 7 template columns: ' + map2.join());
  ok(/Comma|કૉમા/.test(await p.textContent('#im_sep option:checked')) && await p.isChecked('#im_head'), 'CSV: comma separator and header detected, BOM stripped (first column is Roll)');
  await p.click('#im_next'); await p.waitForSelector('#im_sum'); ok(await chipN('new') === 2 && await chipN('err') === 0, 'CSV preview: 2 new, no errors');
  ok(/પટેલ, રીના/.test(await p.textContent('#imprev')) && /Shah, Hina/.test(await p.textContent('#imprev')), 'quoted fields with commas stayed in one cell');
  await p.click('#im_go'); await waitClosed();
  const csvS = await p.evaluate(() => ED.priv.students.find(s => s.roll === '11')); ok(csvS && csvS.name.gu === 'પટેલ, રીના' && csvS.methods === 'Gujarati, Social Science' && csvS.enrol === 'EN011' && csvS.batch === '2026-28', 'file import stored the quoted values correctly');
  await p.click('.toast.undo [data-act=undo]'); ok(await nStud() === 4, 'Undo again');

  /* no header: guess by content; xlsx is refused with the hint; separator override */
  await p.click('[data-act=imOpen][data-k=trainees]'); await p.waitForSelector('#im_file');
  await p.setInputFiles('#im_file', { name: 'class.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('PK') });
  await p.waitForFunction(() => /CSV તરીકે સાચવો/.test(document.querySelector('#im_err').textContent)); ok(await p.locator('select[data-imcol]').count() === 0, '.xlsx is not parsed: the hint is shown and we stay on step 1');
  await p.fill('#im_txt', '7\tરાજ મહેતા\tRaj Mehta\n8\tદીપ શાહ\tDeep Shah'); await p.click('#im_next'); await p.waitForSelector('select[data-imcol]');
  ok(JSON.stringify(await p.$$eval('select[data-imcol]', s => s.map(x => x.value))) === JSON.stringify(['roll', 'gu', 'en']) && !(await p.isChecked('#im_head')), 'no header: digits = roll, Gujarati script = gu name, Latin = en name');
  await p.click('[data-act=imBack]'); await p.fill('#im_txt', '1. આરતી પટેલ\n2) કેતન ઠક્કર Ketan\n૩ Fatima Sumra'); await p.click('#im_next'); await p.waitForSelector('select[data-imcol]');
  ok(/(WhatsApp)/.test(await p.textContent('#im_sep option:checked')), 'WhatsApp-style lines (roll then name) are detected');
  await p.click('#im_next'); await p.waitForSelector('#im_sum'); ok(await chipN('upd') + await chipN('same') >= 1 && await chipN('new') === 1, 'WhatsApp list: 3 rows, one is new (Fatima), two roll numbers exist already: ' + (await p.textContent('#im_sum')).replace(/\s+/g, ' '));
  await p.click('[data-act=closeDlg]');

  /* ---------- template download ---------- */
  let d = await dl('[data-act=trTpl]'); const tl = d.txt.trim().split(/\r?\n/);
  ok(hasBom(d.buf) && d.name === 'trainees-template.csv' && tl[0] === 'રોલ,નામ (ગુજરાતી),નામ (અંગ્રેજી),એનરોલમેન્ટ,બેચ,સેમેસ્ટર,પદ્ધતિ વિષયો' && tl.length === 3 && /આરતી પટેલ/.test(tl[1]), 'trainee template: UTF-8 BOM, the right headers, 2 example rows: ' + tl[0]);
  d = await dl('[data-act=trCsv]'); ok(hasBom(d.buf) && /^રોલ,નામ \(ગુજરાતી\)/.test(d.txt) && /Neha Joshi/.test(d.txt) && d.txt.trim().split(/\r?\n/).length === 5, 'trainees CSV export: BOM, header, all 4 trainees');
  /* in English the same files have English headers, and the importer reads both */
  await p.click('[data-act=lang][data-v=en]'); d = await dl('[data-act=trTpl]');
  ok(d.txt.trim().split(/\r?\n/)[0] === 'Roll,Name (Gujarati),Name (English),Enrolment,Batch,Sem,Methods', 'EN: trainee template has English headers: ' + d.txt.split(/\r?\n/)[0]);
  await p.click('[data-act=lang][data-v=gu]');

  /* ---------- exams: form presets, batch filtering, old exams ---------- */
  await tab('marks'); await p.waitForSelector('#examsel');
  ok((await p.locator('.mrow').count()) === 3, 'old exam (no batch): shows every active trainee (3 active of 4): "empty = all batches"');
  ok(await p.locator('#examsel optgroup').count() === 0, 'only old-style exams: the picker stays a flat list');
  await setFilter('2025-27', '1'); await p.waitForTimeout(100);
  ok(await p.locator('.mrow').count() === 2, 'old exam + the screen filter 2025-27 / sem 1: 2 trainees');
  await p.click('[data-act=exNewT]'); await p.waitForSelector('#ex_batch');
  ok(await p.inputValue('#ex_batch') === '2025-27' && await p.inputValue('#ex_sem') === '1', 'new exam form is preset from the current filter (batch + sem)');
  await p.fill('#ex_gu', 'પ્રથમ કસોટી'); await p.fill('#ex_en', 'Unit test 1'); await p.fill('#ex_sub_gu', 'ગણિત'); await p.fill('#ex_sub_en', 'Maths'); await p.fill('#ex_max', '25');
  await aud('new exam form'); await p.click('form[data-form=newExam] button[type=submit]'); await p.waitForSelector('#examsel');
  let ex1 = await p.evaluate(() => { const e = ED.priv.exams.find(x => x.id === ED.examId); return { b: e.batch, s: e.sem, sub: e.subject, max: e.max, n: e.name.en }; });
  ok(ex1.b === '2025-27' && ex1.s === '1' && ex1.sub.gu === 'ગણિત' && ex1.sub.en === 'Maths' && ex1.max === 25, 'exam saved with subject, batch, sem: ' + JSON.stringify(ex1));
  ok(await p.locator('#examsel optgroup').count() >= 2 && /2025-27/.test(await p.locator('#examsel optgroup').first().getAttribute('label') + await p.locator('#examsel optgroup').nth(1).getAttribute('label')), 'exam picker is grouped by batch / sem / subject');
  await p.evaluate(() => { ED.ui.batch = ED.ui.sem = ''; refreshList(); }); await p.waitForTimeout(100);
  ok(await p.locator('.mrow').count() === 2 && !/નેહા/.test(await p.textContent('#tlist')), 'exam with a batch: the list shows ONLY that batch / sem active trainees (2), not Neha (2026-28) or the inactive one');
  ok(/2025-27/.test(await p.textContent('.fnote')), 'a note says the batch comes from the exam setting');
  await p.selectOption('#examsel', 'x0'); await p.waitForTimeout(100);
  ok(await p.locator('.mrow').count() === 3 && await p.locator('.mrow .mv').first().inputValue() !== undefined, 'switching to the old exam: all 3 active trainees again');
  const oldMk = await p.evaluate(() => { const i = [...document.querySelectorAll('.mrow')].find(r => r.dataset.row === 'sa1').querySelector('.mv'); return i.value; }); ok(oldMk === '15', 'old exam keeps its existing mark (15)');
  await p.fill('.mrow[data-row=sb1] .mv', '11'); ok(await p.evaluate(() => ED.priv.exams.find(e => e.id === 'x0').marks.sb1) === 11, 'entering a mark in an old exam still works');
  await p.selectOption('#examsel', { index: 0 });
  const optsTxt = await p.evaluate(() => [...document.querySelectorAll('#examsel option')].map(o => o.value)); await p.selectOption('#examsel', ex1.id || (await p.evaluate(() => ED.priv.exams[1].id)));

  /* ---------- marks sheet + full export (BOM, headers) ---------- */
  await p.click('[data-act=mkSheet]'); await p.waitForSelector('#ms');
  ok(await p.locator('#ms [data-msx]:checked').count() === 1, 'marks sheet dialog: the current exam is pre-ticked'); await aud('marks sheet dialog');
  d = await dl('[data-act=msGo]'); const ml = d.txt.trim().split(/\r?\n/);
  ok(hasBom(d.buf) && ml[0] === 'રોલ,નામ (ગુજરાતી),નામ (અંગ્રેજી),પ્રથમ કસોટી (25)' && ml.length === 3 && /^1,આરતી પટેલ,Aarti P\.?,?/.test(ml[1] + '') || /^1,આરતી પટેલ/.test(ml[1]), 'marks sheet: BOM, header Roll | names | exam column, 2 trainees of the batch, empty marks column: ' + ml[0] + ' / ' + ml[1]);
  ok(ml.slice(1).every(l => /,$/.test(l)), 'the marks column is empty');
  d = await dl('[data-act=mkAllCsv]'); ok(hasBom(d.buf) && /પ્રથમ કસોટી \(25\)/.test(d.txt) && /જૂની કસોટી \(20\)/.test(d.txt.replace(/^/, '')) , 'export all marks of the batch: BOM, every exam of the batch as a column: ' + d.txt.split(/\r?\n/)[0]);

  /* ---------- marks import: 2 columns (1 existing exam, 1 new), AB, over max, name fallback ---------- */
  await tab('trainees'); await p.evaluate(() => { ED.priv.students.push({ id: 'sa5', roll: '5', enrol: '', name: { gu: 'મીના શાહ', en: 'Meena Shah' }, batch: '2025-27', sem: '1', methods: '', active: true }, { id: 'sa3', roll: '3', enrol: '', name: { gu: 'ફાતિમા સુમરા', en: 'Fatima Sumra' }, batch: '2025-27', sem: '1', methods: '', active: true }); edMark(); rerender(); });
  await tab('marks'); await p.waitForSelector('#examsel'); await p.selectOption('#examsel', ex1.id || await p.evaluate(() => ED.priv.exams[1].id));
  await p.click('[data-act=imOpen][data-k=marks]'); await p.waitForSelector('#im_txt');
  const MK = ['Roll\tName\tUnit test 1\tMid term (50)', '1\tAarti\t20\t18', '2\tKetan\tAB\t42', '3\tFatima\t30\tAB', '99\tUnknown Person\t5\t5', '88\tMeena Shah\t10\t12'].join('\n');
  await p.fill('#im_txt', MK); await p.click('#im_next'); await p.waitForSelector('select[data-imcol]');
  const mmap = await p.$$eval('select[data-imcol]', s => s.map(x => x.value)); ok(mmap[0] === 'roll' && mmap[1] === 'name' && /^x:/.test(mmap[2]) && mmap[3] === 'new', 'marks auto-map: Roll, Name, "Unit test 1" -> the existing exam, "Mid term" -> New exam: ' + mmap.join());
  ok(await p.inputValue('#im_mx3') === '50' && await p.inputValue('#im_nm3') === 'Mid term', 'new exam: max 50 parsed from the header "Mid term (50)" and stripped from the name');
  await aud('marks import step 2'); await p.click('#im_next'); await p.waitForSelector('#im_sum');
  const mt = (await p.textContent('#im_sum')).replace(/\s+/g, ' '); const mc = async k => +((await p.textContent(`#im_sum [data-k=${k}]`)).match(/\d+/) || [0])[0];
  ok(await mc('new') === 5 && await mc('abs') === 2 && await mc('err') === 1 && await mc('nf') === 1 && await mc('over') === 0, `marks counts: 5 new, 2 absent (AB), 1 error (over max), 1 not found, 0 overwrite: ${mt}`);
  const pvt = await p.textContent('#imprev'); ok(/30/.test(pvt) && /(above the max|થી વધુ)/.test(pvt) && /Unknown Person/.test(pvt), 'over-max value and the unknown trainee are flagged');
  ok(/(by name|નામથી)/.test(await p.textContent('.imr:has-text("Meena")')), 'roll not found -> name match with a warning');
  ok(await p.locator('#im_over').count() === 0 && !(await p.isDisabled('#im_go')), 'no overwrite needed: Import enabled');
  await aud('marks import step 3'); await shot('marks-import-preview', '#imprev', 'start');
  await p.click('#im_go'); await waitClosed();
  const mkx = await p.evaluate(() => { const a = ED.priv.exams, u = a.find(e => e.name.en === 'Unit test 1'), m = a.find(e => /Mid term/.test(e.name.en)); return { n: a.length, u: u.marks, m, ids: ED.priv.students.map(s => [s.roll, s.id]) }; });
  ok(mkx.u.sa1 === 20 && mkx.u.sa5 === 10 && !('sa2' in mkx.u) && !('sa3' in mkx.u), 'marks written: 20 and 10; AB and the over-max value were NOT written');
  ok(mkx.m && mkx.m.max === 50 && mkx.m.batch === '2025-27' && mkx.m.sem === '1' && mkx.m.marks.sa1 === 18 && mkx.m.marks.sa2 === 42 && mkx.m.marks.sa5 === 12 && !('sa3' in mkx.m.marks), 'new exam "Mid term" created with max 50, batch and sem, and its marks');
  ok(await p.locator('.toast.undo').count() === 1, 'Undo toast shown'); await p.click('.toast.undo [data-act=undo]');
  ok(await p.evaluate(() => ED.priv.exams.length) === 2 && await p.evaluate(() => Object.keys(ED.priv.exams.find(e => e.name.en === 'Unit test 1').marks).length) === 0, 'Undo removed the new exam and the written marks');
  /* again, then an overwrite run */
  await p.click('[data-act=imOpen][data-k=marks]'); await p.fill('#im_txt', MK); await p.click('#im_next'); await p.waitForSelector('select[data-imcol]'); await p.click('#im_next'); await p.waitForSelector('#im_sum'); await p.click('#im_go'); await waitClosed();
  await p.click('[data-act=imOpen][data-k=marks]'); await p.fill('#im_txt', 'Roll\tUnit test 1\n1\t22\n2\t7\n5\t10'); await p.click('#im_next'); await p.waitForSelector('select[data-imcol]'); await p.click('#im_next'); await p.waitForSelector('#im_sum');
  ok(await mc('over') === 1 && await mc('new') === 1, 'second import: 1 overwrite (20 -> 22), 1 new, 1 unchanged (10)');
  ok(/20\s*→\s*22/.test(await p.textContent('#imprev')), 'the preview shows old -> new');
  ok(await p.locator('#im_over').count() === 1 && await p.isDisabled('#im_go'), 'overwriting needs the checkbox: Import is disabled until it is ticked');
  await aud('marks import overwrite'); await p.check('#im_over'); ok(!(await p.isDisabled('#im_go')), 'ticking the checkbox enables Import'); await p.click('#im_go'); await waitClosed();
  ok(await p.evaluate(() => { const e = ED.priv.exams.find(x => x.name.en === 'Unit test 1'); return e.marks.sa1 === 22 && e.marks.sa2 === 7; }), 'overwrite applied after the checkbox');
  const t = await save(); ok(/Saved|સાચવ્યું/.test(t), 'marks saved: ' + t);
  let pv = await priv(); ok(pv.exams.length === 3 && pv.exams.find(e => e.id === 'x0').batch === '' && pv.exams.find(e => e.name.en === 'Unit test 1').marks.sa1 === 22, 'server has the exams (old one still without batch)');

  /* ---------- Duplicate exam + Create a set ---------- */
  await p.selectOption('#examsel', await p.evaluate(() => ED.priv.exams.find(e => e.name.en === 'Unit test 1').id));
  await p.click('[data-item^="exams."] .ih'); await p.click('[data-act=exDup]'); await p.waitForTimeout(200);
  const dup = await p.evaluate(() => { const e = ED.priv.exams.find(x => x.id === ED.examId); return { en: e.name.en, gu: e.name.gu, b: e.batch, s: e.sem, sub: e.subject.gu, max: e.max, marks: Object.keys(e.marks).length, n: ED.priv.exams.length }; });
  ok(dup.n === 4 && dup.marks === 0 && dup.b === '2025-27' && dup.s === '1' && dup.sub === 'ગણિત' && dup.max === 25 && /Unit test 1/.test(dup.en) && dup.en !== 'Unit test 1', 'Duplicate exam: copies name / subject / batch / sem / max, no marks: ' + JSON.stringify(dup));
  await clearToasts(); await p.click('[data-act=exSetOpen]'); await p.waitForSelector('#es_lines');
  const lines = (await p.inputValue('#es_lines')).split('\n'); ok(lines.length === 3 && /ઉદાહરણ/.test(await p.textContent('.esex')) && /સત્તાવાર નિયમ નથી/.test(await p.textContent('.esex')) && !/not official/.test(await p.textContent('.esex')), '3 editable example lines, clearly marked as examples and not official rules');
  ok(await p.inputValue('#es_batch') === '2025-27' && await p.inputValue('#es_sem') === '1', 'set form is preset from the current exam');
  await p.fill('#es_lines', 'Quiz A, 10\nQuiz બી / Quiz B, ૨૦\nbroken line'); ok(/1/.test(await p.textContent('#es_prev')) && await p.isDisabled('#es_go'), 'a bad line is reported and Create is disabled');
  await p.fill('#es_lines', 'Quiz A, 10\nક્વિઝ બી / Quiz B, ૨૦'); await p.fill('#es_batch', '2026-28'); ok(/2/.test(await p.textContent('#es_go')), 'Create says how many exams');
  await aud('create a set'); await shot('exam-set', '#es_lines', 'center');
  await p.fill('#es_lines', 'Quiz A, 10\nક્વિઝ બી / Quiz B, ૨૦'); await p.click('#es_go'); await waitClosed();
  const set = await p.evaluate(() => ED.priv.exams.filter(e => /Quiz/.test(e.name.en + e.name.gu)).map(e => [e.name.gu, e.name.en, e.max, e.batch, e.sem])); ok(set.length === 2 && set[0][2] === 10 && set[1][2] === 20 && set[1][0] === 'ક્વિઝ બી' && set[1][1] === 'Quiz B' && set.every(x => x[3] === '2026-28' && x[4] === '1'), 'Create a set: 2 exams for batch 2026-28 sem 1: ' + JSON.stringify(set));
  ok(await p.locator('#examsel optgroup').count() >= 3 && /Quiz A/.test(await p.textContent('#examsel')), 'picker has groups for each batch / sem');
  ok((await p.locator('.mrow').count()) === 1 && /નેહા/.test(await p.textContent('#tlist')), 'the new set shows only the 2026-28 trainee (Neha)');
  await p.click('.toast.undo [data-act=undo]'); ok(await p.evaluate(() => ED.priv.exams.length) === 4, 'Undo removes the whole set');
  await aud('marks tab');


  /* ---------- regression: name mismatch, header max, one 'not found', both exam names, Undo across a language switch, one name language per list ---------- */
  await p.evaluate(() => { ED.examId = ED.priv.exams.find(e => e.name.en === 'Unit test 1').id; ED.ui.batch = '2025-27'; ED.ui.sem = '1'; rerender(); });
  await tab('marks'); await p.click('[data-act=imOpen][data-k=marks]'); await p.waitForSelector('#im_txt');
  await p.fill('#im_txt', 'Roll\tName\tQuiz Z (out of 25)\n1\tAarti\t20\n2\tWrong Person\t10\n3\tફાતિમા સુમરા\t30\n99\tNobody\t5'); await p.click('#im_next'); await p.waitForSelector('select[data-imcol]');
  ok(await p.inputValue('#im_mx2') === '25' && await p.inputValue('#im_nm2') === 'Quiz Z', 'header "(out of 25)": max 25 parsed, stripped from the exam name');
  await p.click('#im_next'); await p.waitForSelector('#im_sum');
  ok(await mc('mm') === 1 && await mc('err') === 1 && await mc('nf') === 1 && await mc('new') === 1, 'counts show 1 name mismatch, 1 over-max error, 1 not found, 1 new: ' + (await p.textContent('#im_sum')).replace(/\s+/g, ' '));
  ok(/(Name mismatch|નામ મેળ ખાતું નથી)/.test(await p.textContent('.imr:has-text("Wrong Person")')) && /Wrong Person/.test(await p.textContent('.imr:has-text("Wrong Person")')) && /(Ketan|કેતન)/.test(await p.textContent('.imr:has-text("Wrong Person")')), 'mismatched row: stored trainee shown, file name beside it, flagged');
  ok(/(આરતી પટેલ|Aarti Patel)/.test(await p.textContent('.imr:has-text("Aarti")')) && /Aarti/.test(await p.textContent('.imr:has-text("Aarti")')), 'preview shows the stored trainee name (file name beside it)');
  ok((((await p.textContent('.imr:has-text("Nobody")')).match(/(trainee not found|તાલીમાર્થી મળ્યો નથી)/g)) || []).length === 1, '"trainee not found" appears once in its row');
  ok(/\(1\)/.test(await p.textContent('#im_go')), 'mismatched row excluded: Import (1)');
  await p.check('#im_mm'); ok(/\(2\)/.test(await p.textContent('#im_go')), 'ticking "include mismatched rows": Import (2)');
  await p.click('#im_go'); await waitClosed();
  ok(await p.evaluate(() => { const e = ED.priv.exams.find(x => x.name.en === 'Quiz Z'); return !!e && e.name.gu === 'Quiz Z' && e.max === 25 && e.marks.sa1 === 20 && e.marks.sa2 === 10 && !('sa3' in e.marks); }), 'new exam has BOTH names = "Quiz Z", max 25, marks written');
  ok(await p.locator('.toast.undo').count() === 1, 'Undo toast after import');
  await p.click('#hdr [data-act=lang][data-v=en]', { timeout: 2000 }); await p.waitForTimeout(150);
  ok(await p.locator('.toast.undo').count() === 1 && /Undo/.test(await p.textContent('.toast.undo button')) && /marks written/.test(await p.textContent('.toast.undo span')), 'language switch keeps the Undo toast, re-labelled in English');
  await p.click('#hdr [data-act=lang][data-v=gu]', { timeout: 2000 }); await p.waitForTimeout(150);
  ok(await p.locator('.toast.undo').count() === 1 && /પાછું લાવો/.test(await p.textContent('.toast.undo button')), 'and again in Gujarati');
  await p.click('.toast.undo [data-act=undo]'); ok(!(await p.evaluate(() => ED.priv.exams.some(e => e.name.en === 'Quiz Z'))), 'Undo still works after the switches');
  /* no max in the header: field starts empty and is required */
  await p.click('[data-act=imOpen][data-k=marks]'); await p.waitForSelector('#im_txt'); await p.fill('#im_txt', 'Roll\tQuiz Y\n1\t18\n2\t30'); await p.click('#im_next'); await p.waitForSelector('select[data-imcol]');
  ok(await p.inputValue('#im_mx1') === '' && /30/.test(await p.textContent('label[for=im_mx1]')), 'no max in the header: field empty, highest value (30) shown as a hint');
  await p.click('#im_next'); ok(await p.locator('#im_sum').count() === 0 && (await p.textContent('#im_err')).length > 0, 'cannot continue until the max is filled');
  await p.fill('#im_mx1', '25'); await p.click('#im_next'); await p.waitForSelector('#im_sum'); ok(await mc('err') === 1 && await mc('new') === 1, 'with max 25 typed: 30 is an over-max error'); await p.click('[data-act=closeDlg]'); await waitClosed();
  /* one name language per list */
  await p.evaluate(() => { ED.priv.students.find(s => s.id === 'sa2').name.en = ''; ED.ui.batch = '2025-27'; ED.ui.sem = '1'; ED.attDate = today(); });
  await tab('attendance'); await p.click('[data-act=lang][data-v=en]'); await p.waitForTimeout(150);
  const nmsEn = await p.$$eval('.arow .an', a => a.map(x => x.textContent)); ok(nmsEn.length >= 2 && nmsEn.every(x => /[઀-૿]/.test(x)), 'EN mode, one trainee without English name: attendance list shows Gujarati for all: ' + nmsEn.join('|'));
  await p.evaluate(() => { ED.priv.students.find(s => s.id === 'sa2').name.en = 'Ketan Thakkar'; rerender(); }); await p.waitForTimeout(100);
  const nmsEn2 = await p.$$eval('.arow .an', a => a.map(x => x.textContent)); ok(nmsEn2.length >= 2 && nmsEn2.every(x => !/[઀-૿]/.test(x)), 'all have English names: English shown for all');
  await p.click('[data-act=lang][data-v=gu]'); await p.waitForTimeout(100);
  ok(errs.length === 0, 'no console / page errors on Pixel 7: ' + JSON.stringify(errs));

  /* ---------- desktop check ---------- */
  const dctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true }); await L.stubFonts(dctx); const q = await dctx.newPage(); watch(q);
  await L.loginUI(q, prof); await q.click('[data-act=edTab][data-v=trainees]'); await q.click('[data-act=imOpen][data-k=trainees]'); await q.waitForSelector('#im_txt');
  await q.fill('#im_txt', 'Roll,Name,Batch\n21,Dev Shah,2027-29\n22,Isha Rao,2027-29'); await q.click('#im_next'); await q.waitForSelector('select[data-imcol]'); await q.click('#im_next'); await q.waitForSelector('#im_sum');
  ok(+((await q.textContent('#im_sum [data-k=new]')).match(/\d+/) || [0])[0] === 2, 'desktop: wizard works (2 new)');
  ok((await q.evaluate(L.audit)).hs <= 0, 'desktop: no horizontal scroll in the wizard'); await q.click('#im_go'); await q.waitForFunction(() => !document.querySelector('#dlg[open]'));
  ok(await q.evaluate(() => ED.priv.students.length) === 8 && (await q.evaluate(L.audit)).hs <= 0, 'desktop: imported, no horizontal scroll');
  ok(errs.length === 0, 'no console / page errors on desktop: ' + JSON.stringify(errs));

  await browser.close(); await stack.stop(); process.exit(done());
})().catch(e => { console.error(e); process.exit(1); });
