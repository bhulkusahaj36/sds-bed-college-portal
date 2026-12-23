// Deterministic, credential-free payload budgets for the static portal artifact.
// Run after npm run build: node qa/qa-performance.js
// Compressed sizes are local estimates, not proof of deployed HTTP encoding or Core Web Vitals.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const root = path.resolve(__dirname, '..');
const KiB = 1024;

// Phase 2 baseline (merge b0a197a): document 288629 bytes raw, 84548 bytes gzip,
// 69397 bytes Brotli; PWA metadata/icons 63014 bytes. Allow modest growth for
// Phase 3 and require an explicit, reviewed budget update for larger increases.
const baseline = { raw: 288629, gzip: 84548, brotli: 69397, pwa: 63014 };
const budget = { raw: 320 * KiB, gzip: 96 * KiB, brotli: 80 * KiB, pwa: 72 * KiB };
const document = fs.readFileSync(path.join(root, 'index.html'));
const assets = ['manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
const measured = {
  raw: document.length,
  gzip: zlib.gzipSync(document, { level: 9 }).length,
  brotli: zlib.brotliCompressSync(document, { params: {
    [zlib.constants.BROTLI_PARAM_QUALITY]: 11
  }}).length,
  pwa: assets.reduce((sum, file) => sum + fs.statSync(path.join(root, file)).size, 0)
};
console.log('Static payload budgets (bytes; compression measured locally)');
console.table(Object.fromEntries(Object.keys(budget).map(key => [key, {
  'Phase 2': baseline[key], current: measured[key],
  delta: measured[key] - baseline[key], ceiling: budget[key]
}])));
for (const key of Object.keys(budget)) {
  assert.ok(measured[key] <= budget[key], `${key} payload exceeds its reviewed ceiling: ${measured[key]} > ${budget[key]} bytes`);
}
// Show largest contributors without assuming how well individually compressed
// chunks would compress when the entire document is served as one resource.
const parts = path.join(root, 'build/parts');
const rows = fs.readdirSync(parts)
  .filter(file => /^(?:\d\d.*\.js|01-head\.html|body\.html)$/.test(file))
  .map(file => ({ file, bytes: fs.statSync(path.join(parts, file)).size }))
  .sort((a, b) => b.bytes - a.bytes);
console.table(rows);
console.log('PASS: static payload budgets. Remote fonts, API data, deployed transfer encoding and real-user timings are not included.');
