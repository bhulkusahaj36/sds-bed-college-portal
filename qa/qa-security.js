// Dependency-free security regression checks using synthetic credentials,
// an in-memory KV binding and a temporary local development-server fixture.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const net = require('node:net');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { webcrypto, randomBytes } = require('node:crypto');

const root = path.resolve(__dirname, '..');

async function checkLogout() {
  const source = fs.readFileSync(path.join(root, 'build/parts/03-content.js'), 'utf8').split('/* ===== CONTENT:')[0];
  const stored = new Map([['sds.tok', 'synthetic-token']]);
  let request;
  const localStorage = { getItem: k => stored.get(k), setItem: (k, v) => stored.set(k, v), removeItem: k => stored.delete(k) };
  const context = vm.createContext({
    location: { hostname: 'localhost' }, localStorage, AbortController, setTimeout, clearTimeout,
    fetch: async (...args) => { request = args; throw new Error('offline'); }
  });
  vm.runInContext(source, context);
  const pending = context.apiFetch('/api/logout');
  assert.equal(stored.has('sds.tok'), false, 'token must be cleared before the failed request completes');
  await assert.rejects(pending, /offline/);
  assert.equal(stored.has('sds.tok'), false);
  assert.equal(request[1].headers.Authorization, 'Bearer synthetic-token');
  stored.set('sds.tok', 'synthetic-token');
  context.fetch = async () => ({ ok: true });
  assert.equal((await context.apiFetch('/api/logout')).ok, true);
  assert.equal(stored.has('sds.tok'), false);
  console.log('PASS: offline and online logout remove local authentication');
}

async function checkWorker() {
  const { default: worker } = await import('../worker/index.js');
  const password = randomBytes(24).toString('base64url');
  const salt = randomBytes(16);
  const k = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const h = await webcrypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, k, 256);
  const hash = 'pbkdf2$100000$' + salt.toString('base64url') + '$' + Buffer.from(h).toString('base64url');
  const data = new Map();
  const env = {
    SESSION_SECRET: randomBytes(32).toString('base64url'),
    USERS: JSON.stringify([{ id: 'qa-admin', role: 'admin', hash }, { id: 'qa-prof', role: 'professor', hash }]),
    ALLOWED_ORIGINS: 'https://test.invalid',
    CONTENT: {
      async get(key, format) { const val = data.get(key); return val && format === 'json' ? JSON.parse(val) : val || null; },
      async put(key, value) { data.set(key, value); },
      async list({ prefix }) { return { keys: [...data.keys()].filter(x => x.startsWith(prefix)).map(name => ({ name })), list_complete: true }; },
      async delete(key) { data.delete(key); }
    }
  };
  let token = '';
  const req = (endpoint, method = 'GET', body, origin) => worker.fetch(new Request('http://local' + endpoint, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...(origin ? { origin } : {}) },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) })
  }), env);
  const checkDeniedRead = async (endpoint, status = 401) => {
    const response = await req(endpoint);
    assert.equal(response.status, status, endpoint);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(await response.json(), { error: status === 401 ? 'login' : 'role' });
  };
  for (const endpoint of ['/api/private', '/api/private?history=1', '/api/private?restore=1', '/api/profile',
    '/api/content?full=1', '/api/content?history=1', '/api/content?restore=1']) {
    await checkDeniedRead(endpoint);
  }
  assert.equal((await req('/api/private', 'PUT', { content: {}, baseAt: 0 })).status, 401);
  assert.equal((await req('/api/profile', 'PUT', { profile: {} })).status, 401);
  assert.equal((await req('/api/content', 'PUT', { content: {}, baseAt: 0 })).status, 401);
  console.log('PASS: anonymous access cannot read or write private data, faculty profiles or protected history');
  assert.equal((await req('/api/login', 'POST', { id: 'qa-admin', password: 'x'.repeat(16385) })).status, 413);
  assert.equal((await req('/api/login', 'POST', 'null')).status, 400);
  let login = await req('/api/login', 'POST', { id: 'qa-admin', password });
  assert.equal(login.status, 200);
  token = (await login.json()).token;
  assert.equal((await req('/api/private')).status, 200);
  assert.equal((await req('/api/private', 'GET', undefined, 'https://untrusted.invalid')).status, 403);
  assert.equal((await req('/api/private', 'PUT', { content: {} })).status, 400);
  assert.equal((await req('/api/private', 'PUT', { baseAt: 0 })).status, 400);
  assert.equal((await req('/api/profile', 'PUT', { profile: null })).status, 400);
  const content = { students: [
    { id: 'sample', name: { gu: 'ગુજરાતી', en: 'Synthetic trainee' }, phone: 'synthetic forbidden field' },
    { id: 'invalid id', name: { en: 'Invalid record' } }
  ], attendance: { '2026-01-01': { sample: 'P', missing: 'A' } },
  exams: [{ id: 'sample-test', name: { en: 'Synthetic test' }, max: 10, marks: { sample: 0, missing: 5 } }],
  extra: 'synthetic forbidden field' };
  const save = await req('/api/private', 'PUT', { content, baseAt: 0 });
  assert.equal(save.status, 200);
  let at = (await save.json()).at;
  assert.ok(at > 0);
  assert.equal((await req('/api/private', 'PUT', { content: {}, baseAt: 0 })).status, 409);
  const publicSave = await req('/api/content', 'PUT', { content: {
    faculty: [{ owner: 'qa-admin', name: { en: 'Synthetic admin' } }, { owner: 'qa-prof', name: { en: 'Synthetic professor' } }],
    students: content.students, attendance: content.attendance, exams: content.exams
  }, baseAt: 0 });
  assert.equal(publicSave.status, 200);
  const pubAt = (await publicSave.json()).at;
  assert.equal((await req('/api/content', 'PUT', { content: {} })).status, 400);

  const privateRead = await req('/api/private');
  assert.equal(privateRead.headers.get('cache-control'), 'no-store');
  const storedPrivate = await privateRead.json();
  assert.equal(storedPrivate.at, at);
  assert.equal(storedPrivate.content.students.length, 1);
  assert.equal(storedPrivate.content.students[0].phone, undefined);
  assert.equal(storedPrivate.content.extra, undefined);
  assert.deepEqual(storedPrivate.content.attendance, { '2026-01-01': { sample: 'P' } });
  assert.deepEqual(storedPrivate.content.exams[0].marks, { sample: 0 }, 'a valid zero mark must not be dropped');
  const nextContent = { ...content, students: [{ id: 'sample', name: { en: 'Updated synthetic trainee' } }] };
  const secondSave = await req('/api/private', 'PUT', { content: nextContent, baseAt: at });
  assert.equal(secondSave.status, 200);
  const nextAt = (await secondSave.json()).at;
  assert.ok(nextAt > at);
  const history = await (await req('/api/private?history=1')).json();
  assert.deepEqual(history.versions.map(v => v.at), [nextAt, at]);
  const restore = await req('/api/private?restore=' + at);
  assert.equal(restore.status, 200);
  assert.equal(restore.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await restore.json(), storedPrivate);
  const latest = await (await req('/api/private')).json();
  assert.equal(latest.at, nextAt, 'read-only restore must not roll back latest');
  assert.equal(latest.content.students[0].name.en, 'Updated synthetic trainee');
  assert.equal((await req('/api/private', 'PUT', { content: {}, baseAt: at })).status, 409);
  assert.deepEqual(await (await req('/api/private')).json(), latest, 'rejected stale writes do not change stored records');
  console.log('PASS: whitelisted private records, zero marks, read-only version restoration and stale-write rejection');
  assert.equal((await req('/api/private', 'PUT', { content: { students: 'a'.repeat(1000001) }, baseAt: at })).status, 413);

  const adminToken = token;
  token = adminToken.slice(0, -1) + (adminToken.endsWith('A') ? 'B' : 'A');
  await checkDeniedRead('/api/private');
  assert.deepEqual(await (await req('/api/me')).json(), { loggedIn: false });
  token = '';
  await checkDeniedRead('/api/private?restore=' + at);
  await checkDeniedRead('/api/content?restore=' + pubAt);
  const publicResponse = await req('/api/content', 'GET', undefined, 'https://untrusted.invalid');
  assert.equal(publicResponse.status, 200);
  assert.equal(publicResponse.headers.has('access-control-allow-origin'), false);
  const publicContent = await publicResponse.json();
  for (const f of publicContent.content.faculty) assert.equal(f.owner, undefined, 'public responses must not reveal login owner IDs');
  for (const k of ['students', 'attendance', 'exams']) assert.equal(publicContent.content[k], undefined, 'public responses must not reveal private records');
  const storedPublic = JSON.parse(data.get('latest'));
  assert.equal(storedPublic.content.faculty[1].owner, 'qa-prof', 'anonymous response must not mutate saved ownership');
  for (const k of ['students', 'attendance', 'exams']) assert.equal(storedPublic.content[k], undefined);
  const preflight = await req('/api/private', 'OPTIONS', undefined, 'https://test.invalid');
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://test.invalid');
  assert.equal((await req('/api/private', 'OPTIONS', undefined, 'https://untrusted.invalid')).headers.has('access-control-allow-origin'), false);
  console.log('PASS: private records and owner IDs excluded from public payloads; CORS, caching and token tamper guards');
  login = await req('/api/login', 'POST', { id: 'qa-prof', password });
  assert.equal(login.status, 200);
  token = (await login.json()).token;
  for (const endpoint of ['/api/content?full=1', '/api/content?history=1', '/api/content?restore=' + pubAt]) {
    await checkDeniedRead(endpoint, 403);
  }
  assert.equal((await req('/api/content', 'PUT', { content: {}, baseAt: 0 })).status, 403);
  assert.equal((await req('/api/private')).status, 200);
  const ownProfile = await (await req('/api/profile')).json();
  assert.equal(ownProfile.profile.owner, 'qa-prof');
  assert.equal((await req('/api/profile', 'PUT', { profile: { owner: 'qa-admin', name: { en: 'Edited synthetic professor' } } })).status, 200);
  const editedProfile = await (await req('/api/profile')).json();
  assert.equal(editedProfile.profile.owner, 'qa-prof', 'client-supplied owner cannot impersonate another member');
  assert.equal(editedProfile.profile.name.en, 'Edited synthetic professor');
  token = adminToken;
  const full = await (await req('/api/content?full=1')).json();
  assert.equal(full.content.faculty.find(f => f.owner === 'qa-admin').name.en, 'Synthetic admin', 'professor cannot change another profile');
  const archived = await (await req('/api/content?restore=' + pubAt)).json();
  assert.equal(archived.content.faculty.find(f => f.owner === 'qa-prof').name.en, 'Synthetic professor', 'profile edit must preserve historical content');
  token = (await (await req('/api/login', 'POST', { id: 'qa-prof', password })).json()).token;
  const previousUsers = env.USERS;
  env.USERS = JSON.stringify(JSON.parse(previousUsers).filter(u => u.id !== 'qa-prof'));
  await checkDeniedRead('/api/private');
  assert.deepEqual(await (await req('/api/me')).json(), { loggedIn: false });
  env.USERS = previousUsers;
  console.log('PASS: professor ownership isolation, administrator-only history, and removed account rejection');
  console.log('PASS: API authorization, privacy, body size/shape and missing or stale write versions');
}

async function checkDevServer() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sds-security-'));
  let cp;
  try {
    const site = path.join(tmp, 'site'), sibling = path.join(tmp, 'site-private');
    fs.mkdirSync(site); fs.mkdirSync(sibling);
    fs.copyFileSync(path.join(root, 'dev-server.js'), path.join(site, 'dev-server.js'));
    fs.writeFileSync(path.join(site, 'index.html'), '<h1>Local test</h1>');
    fs.writeFileSync(path.join(site, 'manifest.webmanifest'), '{}');
    fs.mkdirSync(path.join(site, 'worker'));
    fs.writeFileSync(path.join(site, 'worker/index.js'), '// local test');
    fs.writeFileSync(path.join(sibling, 'secret.txt'), 'synthetic private fixture');
    let symlink = false;
    try { fs.symlinkSync(path.join(sibling, 'secret.txt'), path.join(site, 'linked.txt')); symlink = true; } catch (e) { if (!['EPERM', 'EACCES', 'ENOSYS'].includes(e.code)) throw e; }

    const reserved = net.createServer();
    await new Promise((resolve, reject) => { reserved.once('error', reject); reserved.listen(0, '127.0.0.1', resolve); });
    const port = reserved.address().port;
    await new Promise(resolve => reserved.close(resolve));
    cp = spawn(process.execPath, [path.join(site, 'dev-server.js')], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('dev server startup timed out')), 5000);
      const fail = error => { clearTimeout(timeout); reject(error); };
      cp.once('error', fail);
      cp.once('exit', code => fail(new Error('dev server exited: ' + code)));
      cp.stdout.once('data', () => { clearTimeout(timeout); resolve(); });
    });
    const req = endpoint => new Promise((resolve, reject) => {
      const r = http.get({ hostname: '127.0.0.1', port, path: endpoint }, res => { res.resume(); res.once('end', () => resolve(res.statusCode)); });
      r.once('error', reject); r.setTimeout(3000, () => r.destroy(new Error('request timed out')));
    });
    assert.equal(await req('/'), 200);
    assert.equal(await req('/manifest.webmanifest'), 200);
    assert.equal(await req('/%'), 400);
    assert.equal(await req('/%00'), 400);
    assert.equal(await req('/worker/index.js'), 404);
    assert.equal(await req('/..%2fsite-private%2fsecret.txt'), 404, 'a sibling path with the same root prefix is not public');
    if (symlink) assert.equal(await req('/linked.txt'), 404, 'a public-looking symlink cannot reveal private files');
    assert.equal(await req('/manifest.webmanifest'), 200, 'malformed requests must not crash the server');
    console.log('PASS: development server path containment and malformed URL handling');
  } finally {
    if (cp && cp.exitCode === null && cp.signalCode === null) {
      cp.kill();
      await new Promise(resolve => cp.once('exit', resolve));
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

(async () => {
  await checkLogout();
  await checkWorker();
  await checkDevServer();
})().catch(error => { console.error(error); process.exitCode = 1; });
