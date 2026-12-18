// Credential-free checks of the generated portal and the persistence schemas.
// Does not access the live site or the private data API.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { clean, cleanPrivate } = require('../lib/schema.js');

const root = path.resolve(__dirname, '..');
const parts = path.join(root, 'build/parts');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sds-quality-'));
const publish = path.join(tmp, 'index.html');

function build(source, target) {
  const result = spawnSync('sh', [path.join(source, 'build.sh')], {
    env: { ...process.env, OUT: target },
    encoding: 'utf8'
  });
  if (result.error) throw result.error;
  return result;
}

function check(result, msg) {
  assert.equal(result.status, 0, msg + '\n' + result.stderr);
}

try {
  check(build(parts, publish), 'Source parts must build and parse');
  const html = fs.readFileSync(publish, 'utf8');
  assert.equal(html, fs.readFileSync(path.join(root, 'index.html'), 'utf8'),
    'index.html is stale. Run npm run build and commit the generated output.');
  console.log('PASS: fresh build matches index.html');

  // Simulate syntax errors using an isolated copy, not the actual source or site.
  const testParts = path.join(tmp, 'parts');
  fs.cpSync(parts, testParts, { recursive: true });
  const bad = path.join(testParts, '99-invalid.js');
  fs.writeFileSync(bad, '\nfunction broken( {\n');
  let result = build(testParts, publish);
  assert.notEqual(result.status, 0, 'Invalid JavaScript must fail the build');
  assert.equal(fs.readFileSync(publish, 'utf8'), html, 'Failed build must preserve the previous artifact');
  assert.equal(fs.readdirSync(tmp).filter(n => n.startsWith('index.html.tmp.')).length, 0,
    'Failed build must clean up temporary artifacts');
  fs.unlinkSync(bad);
  const head = path.join(testParts, '01-head.html');
  fs.writeFileSync(head, fs.readFileSync(head, 'utf8').replace('<script>', '<script>function broken( {'));
  result = build(testParts, publish);
  assert.notEqual(result.status, 0, 'Invalid head JavaScript must also fail the build');
  assert.equal(fs.readFileSync(publish, 'utf8'), html, 'Invalid head must preserve the previous artifact');
  console.log('PASS: fail-closed build preserves previous artifact');

  // Site is intentionally an unofficial testing version, not for search indexing.
  assert.match(html, /<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*\bnoindex\b/i,
    'Keep noindex while the site is a testing version');
  assert.match(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8'), /^Disallow:\s*\/\s*$/m);
  assert.match(html, /https:\/\/sdsbedcollege\.org\//, 'Keep the official website link');

  // Relative URLs work under a GitHub Pages project subpath as well as a standalone domain.
  const base = new URL('https://example.github.io/sds-bed-college-portal/');
  function assertLocalRelative(url, label) {
    assert.equal(typeof url, 'string', label + ' URL missing');
    assert.ok(url && !/^(?:\/|[a-z][a-z\d+.-]*:)/i.test(url), label + ' must be relative');
    const resolved = new URL(url, base);
    assert.equal(resolved.origin, base.origin, label + ' must stay on the site origin');
    assert.ok(resolved.pathname.startsWith(base.pathname), label + ' must stay inside the project subpath');
  }
  for (const rel of ['manifest', 'icon', 'apple-touch-icon']) {
    const tag = [...html.matchAll(/<link\b[^>]+>/gi)].find(m => m[0].includes('rel="' + rel + '"'));
    assert.ok(tag, rel + ' link missing');
    assertLocalRelative(tag[0].match(/\bhref="([^"]+)"/)?.[1], rel);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assertLocalRelative(manifest.start_url, 'Manifest start_url');
  assertLocalRelative(manifest.scope, 'Manifest scope');
  assert.ok(manifest.icons.length > 0, 'Manifest icon list missing');
  for (const icon of manifest.icons) assertLocalRelative(icon.src, 'Manifest icon');
  console.log('PASS: testing status and subpath-compatible app assets');

  const publicData = clean({ private: { students: ['private'] },
    faculty: [{ owner: 'prof', name: { gu: '<b>test</b>' }, secret: 'not public' }],
    notices: [{ link: 'javascript:alert(1)' }], links: [{ url: 'https://example.com/' }]
  });
  assert.ok(!('private' in publicData));
  assert.ok(!('secret' in publicData.faculty[0]));
  assert.equal(publicData.notices[0].link, '');
  assert.equal(publicData.links[0].url, 'https://example.com/');

  const privateData = cleanPrivate({
    students: [{ id: 's1', roll: '1', name: { gu: 'નામ' }, phone: 'not needed' }],
    attendance: { '2026-12-01': { s1: 'P', missing: 'A' }, badDate: { s1: 'A' } },
    exams: [{ id: 'e1', max: 10, marks: { s1: 7.123, missing: 5 } },
      { id: 'e2', max: 5, marks: { s1: 9 } }]
  });
  assert.ok(!('phone' in privateData.students[0]));
  assert.deepEqual(privateData.attendance, { '2026-12-01': { s1: 'P' } });
  assert.equal(privateData.exams[0].marks.s1, 7.12);
  assert.ok(!('missing' in privateData.exams[0].marks));
  assert.ok(!('s1' in privateData.exams[1].marks));
  console.log('PASS: public and private schema boundaries');
  console.log('Quality checks passed (no credentials or network used).');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
