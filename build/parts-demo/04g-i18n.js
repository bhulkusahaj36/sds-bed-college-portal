/* ===== EN translation layer: Gujarati -> English over the rendered DOM (source data and templates untouched) ===== */
const I18N = (() => {
  const GU = /[઀-૿]/, GDIG = /[૦-૯]/, GD = /[૦-૯]/g, ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  const cache = new Map(); const orig = new WeakMap(); const oa = new WeakMap(); let obs = null, keyRe = null;
  const digits = s => s.replace(GD, c => String.fromCharCode(c.charCodeAt(0) - 0xAE6 + 48));
  const esc = k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); let rules = [];
  function build() {
    const d = window.I18N_D || {}; const all = Object.keys(d).filter(k => k.length > 1).sort((a, b) => b.length - a.length);
    const ks = all.filter(k => k.indexOf('#') < 0), sh = ks.filter(k => k.length <= 4);
    /* short keys only as whole Gujarati words, so e.g. 'માર' never rewrites part of 'પરમાર' */
    keyRe = ks.length ? new RegExp(ks.map(k => k.length <= 4 ? '(?<![\\u0A80-\\u0AFF])' + esc(k) + '(?![\\u0A80-\\u0AFF])' : esc(k)).join('|'), 'g') : /$^/g;
    rules = all.filter(k => k.indexOf('#') >= 0).map(k => { const p = k.split('#'), v = d[k].split('#'); return { lit: p.slice().sort((a, b) => b.length - a.length)[0], re: new RegExp(p.map(esc).join('(\\d+(?:[.,]\\d+)*)'), 'g'), fn: (...a) => v.map((x, i) => x + (i < v.length - 1 ? (a[i + 1] == null ? '' : a[i + 1]) : '')).join('') }; });
  }
  function tr(s) {
    if (cache.has(s)) return cache.get(s);
    const D = window.I18N_D || {}; if (!keyRe) build();
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s); const core = digits(m[2]); let out;
    if (D[m[2]] != null) out = D[m[2]]; else if (D[core] != null) out = D[core];
    else {
      out = core;
      for (const r of rules) if (out.indexOf(r.lit) >= 0) out = out.replace(r.re, r.fn);
      out = out.replace(keyRe, k => { const v = D[k]; return v == null ? k : v; });
    }
    const r = m[1] + out + m[3]; cache.set(s, r); return r;
  }
  const skip = n => { const e = n.nodeType === 1 ? n : n.parentElement; return !e || !!e.closest('[lang=gu],[data-i18n=skip],script,style,textarea,.noi18n,.av,.kakko,.qbig'); };
  const need = v => GU.test(v);
  function text(n) { const v = n.nodeValue; if (!need(v) || skip(n)) return; const t = tr(v); if (t !== v) { if (!orig.has(n)) orig.set(n, v); n.nodeValue = t; } }
  function setA(e, a, v, t) { let o = oa.get(e); if (!o) oa.set(e, o = {}); if (!(a in o)) o[a] = v; if (a === 'value') e.value = t; else e.setAttribute(a, t); }
  function attrs(e) {
    for (const a of ATTRS) { const v = e.getAttribute(a); if (v && need(v) && !skip(e)) { const t = tr(v); if (t !== v) setA(e, a, v, t); } }
    if (e.tagName === 'INPUT' && /^(button|submit)$/.test(e.type) && need(e.value) && !skip(e)) { const t = tr(e.value); if (t !== e.value) setA(e, 'value', e.value, t); }
  }
  function walk(root) {
    if (root.nodeType === 3) { text(root); return; }
    if (root.nodeType === 1) { if (skip(root)) return; attrs(root); }
    else if (root.nodeType !== 11) return;
    const w = document.createTreeWalker(root, 5); let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) text(n); else attrs(n); }
  }
  function restore() {
    const w = document.createTreeWalker(document.body, 5); let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) { const o = orig.get(n); if (o != null) { n.nodeValue = o; orig.delete(n); } } else { const o = oa.get(n); if (o) { for (const k in o) { if (k === 'value') n.value = o[k]; else n.setAttribute(k, o[k]); } oa.delete(n); } } }
  }
  function onMut(recs) {
    if (SES.lang !== 'en') return; const t0 = performance.now();
    for (const r of recs) {
      if (r.type === 'childList') r.addedNodes.forEach(walk);
      else if (r.type === 'characterData') { orig.delete(r.target); text(r.target); }
      else if (r.type === 'attributes') { const o = oa.get(r.target); if (o) delete o[r.attributeName]; attrs(r.target); }
    }
    obs.takeRecords(); const dt = performance.now() - t0; I18N.mutMax = Math.max(I18N.mutMax, dt);
  }
  let loading = false;
  function load() { if (loading || window.I18N_D) return; loading = true; const sc = document.createElement('script'); sc.src = 'i18n-en.js'; sc.onload = () => { loading = false; keyRe = null; cache.clear(); sync(); }; sc.onerror = () => { loading = false; window.I18N_D = {}; }; document.head.appendChild(sc); }
  function sync() {
    if (SES.lang === 'en' && !window.I18N_D) load();
    if (!obs) { obs = new MutationObserver(onMut); obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat('value') }); }
    if (SES.lang === 'en') { if (!keyRe && window.I18N_D) build(); const t0 = performance.now(); walk(document.body); obs.takeRecords(); I18N.last = performance.now() - t0; if (need(document.title)) document.title = tr(document.title); }
    else restore();
  }
  return { sync, tr, walk, last: 0, mutMax: 0 };
})();
I18N.sync();
