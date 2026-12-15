// Whitelist of editable sections. Anything else is dropped; strings are length-capped.
// The page renders every value as text (escaped), never as HTML.
const S = (n = 2000) => v => typeof v === 'string' ? v.slice(0, n) : '';
const LS = (n) => v => ({ gu: S(n)(v && v.gu), en: S(n)(v && v.en) });
const ARR = (max, item) => v => Array.isArray(v) ? v.slice(0, max).map(item) : [];
const OBJ = shape => v => Object.fromEntries(Object.entries(shape).map(([k, f]) => [k, f(v && typeof v === 'object' ? v[k] : undefined)]));
const shape = OBJ({
  about: OBJ({ intro: LS(4000), principalMsg: LS(4000) }),
  contact: OBJ({ address: LS(400), phone: S(60), email: S(120), hours: LS(200), mapUrl: S(400) }),
  faculty: ARR(40, OBJ({ owner: v => typeof v === 'string' && /^[a-z0-9._-]{0,40}$/.test(v) ? v : '', name: LS(120), role: LS(120), qual: LS(300), subjects: LS(300), exp: LS(120), bio: LS(1500) })),
  notices: ARR(60, OBJ({ date: S(10), title: LS(300), body: LS(3000), link: S(400), pinned: v => v === true })),
  events: ARR(60, OBJ({ date: S(10), title: LS(300), body: LS(2000) })),
  programme: OBJ({ intake: S(20), fees: LS(1000), notes: LS(3000) }),
  results: ARR(20, OBJ({ year: S(20), text: LS(1000) })),
  links: ARR(20, OBJ({ label: LS(200), url: S(400) })),
});
const URLISH = /^(https?:\/\/|mailto:|tel:)/i;
function clean(input) {
  const c = shape(input);
  const fixUrl = o => { for (const k of ['url', 'link', 'mapUrl']) if (k in o && o[k] && !URLISH.test(o[k])) o[k] = ''; return o; };
  fixUrl(c.contact); c.notices.forEach(fixUrl); c.links.forEach(fixUrl);
  return c;
}

// ---- Private staff-only data: trainees, attendance, exam marks. Minimal personal data by design (no phone, address, caste or ID numbers).
const ID = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(v) ? v : null;
const DATE = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
const student = OBJ({ id: v => ID(v) || '', roll: S(20), enrol: S(40), name: LS(120), batch: S(20), sem: S(4), methods: S(200), active: v => v !== false });
const privShape = OBJ({ students: ARR(300, student) });
const MARK = /^(P|A|L)$/;
function cleanPrivate(input) {
  const c = privShape(input); c.students = c.students.filter(s => s.id);
  const ids = new Set(c.students.map(s => s.id));
  const att = {}; const a = input && typeof input.attendance === 'object' && input.attendance || {};
  for (const d of Object.keys(a).filter(DATE).sort().slice(-500)) {
    const day = {}; for (const [sid, m] of Object.entries(a[d] || {})) if (ids.has(sid) && MARK.test(m)) day[sid] = m;
    att[d] = day;
  }
  const exams = (Array.isArray(input && input.exams) ? input.exams : []).slice(0, 300).map(e => {
    const max = Math.max(0, Math.min(1000, Number(e && e.max) || 0)); const marks = {};
    for (const [sid, m] of Object.entries((e && e.marks) || {})) { if (!ids.has(sid) || m === null || m === '') continue; const n = Number(m); if (Number.isFinite(n) && n >= 0 && n <= max) marks[sid] = Math.round(n * 100) / 100; }
    return { id: ID(e && e.id) || '', name: LS(200)(e && e.name), subject: LS(200)(e && e.subject), batch: S(20)(e && e.batch), sem: S(4)(e && e.sem), date: DATE(e && e.date), max, marks };
  }).filter(e => e.id);
  return { students: c.students, attendance: att, exams };
}
module.exports = { clean, cleanPrivate, cleanFaculty: v => shape({ faculty: [v] }).faculty[0] };
