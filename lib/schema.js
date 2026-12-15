// Whitelist of editable sections. Anything else is dropped; strings are length-capped.
// The page renders every value as text (escaped), never as HTML.
const S = (n = 2000) => v => typeof v === 'string' ? v.slice(0, n) : '';
const LS = (n) => v => ({ gu: S(n)(v && v.gu), en: S(n)(v && v.en) });
const ARR = (max, item) => v => Array.isArray(v) ? v.slice(0, max).map(item) : [];
const OBJ = shape => v => Object.fromEntries(Object.entries(shape).map(([k, f]) => [k, f(v && typeof v === 'object' ? v[k] : undefined)]));
const shape = OBJ({
  about: OBJ({ intro: LS(4000), principalMsg: LS(4000) }),
  contact: OBJ({ address: LS(400), phone: S(60), email: S(120), hours: LS(200), mapUrl: S(400) }),
  faculty: ARR(40, OBJ({ name: LS(120), role: LS(120), qual: LS(300), subjects: LS(300), exp: LS(120), bio: LS(1500) })),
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
module.exports = { clean };
