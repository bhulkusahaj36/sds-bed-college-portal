// One-time local setup (Windows, macOS, Linux): installs the Worker tools and creates YOUR local test logins
// in worker/.dev.vars (git-ignored). Passwords are typed by you, hashed, and never written in plain text.
// Usage: npm run setup
const { execSync } = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto'), readline = require('readline');
const W = path.join(__dirname, '..', 'worker');
// One shared readline, so typed or piped answers are never lost between questions.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
let mute = false;
const out = rl._writeToOutput ? rl._writeToOutput.bind(rl) : null;
if (out) rl._writeToOutput = s => out(mute && !/\r|\n/.test(s) ? '*'.repeat(s.length) : s);
const lines = []; let waiting = null;
rl.on('line', l => { if (waiting) { const w = waiting; waiting = null; w(l); } else lines.push(l); });
rl.on('close', () => { if (waiting) { const w = waiting; waiting = null; w(''); } });
function ask(q, hidden) {
  return new Promise(res => {
    process.stdout.write(q); mute = !!hidden && !!process.stdin.isTTY;
    const done = a => { mute = false; res(String(a).trim()); };
    if (lines.length) done(lines.shift()); else waiting = done;
  });
}
function hash(pw) {
  const salt = crypto.randomBytes(16), iter = 100000;
  const h = crypto.pbkdf2Sync(pw, salt, iter, 32, 'sha256');
  return `pbkdf2$${iter}$${salt.toString('base64url')}$${h.toString('base64url')}`;
}
(async () => {
  if (!fs.existsSync(path.join(W, 'node_modules'))) { console.log('Installing Worker tools (one time)...'); execSync('npm install', { cwd: W, stdio: 'inherit' }); }
  const file = path.join(W, '.dev.vars');
  if (fs.existsSync(file) && !/^y/i.test(await ask('worker/.dev.vars already exists. Replace your local logins? (y/N) '))) { console.log('Kept existing logins. Start with: npm start'); rl.close(); return; }
  const users = [];
  console.log('Create LOCAL test logins (only for this computer; not the live site). Leave the ID empty to finish.');
  for (;;) {
    const id = (await ask('Login ID (e.g. admin1, prof1): ')).toLowerCase();
    if (!id) break;
    if (!/^[a-z0-9._-]{4,40}$/.test(id)) { console.log('  4-40 characters: a-z 0-9 . _ -'); continue; }
    const role = (await ask('Role - admin or professor: ')).toLowerCase();
    if (!['admin', 'professor'].includes(role)) { console.log('  type admin or professor'); continue; }
    const pw = await ask('Password (at least 8 characters): ', true);
    if (pw.length < 8) { console.log('  too short'); continue; }
    users.push({ id, role, hash: hash(pw) });
    console.log('  added ' + id + ' (' + role + ')');
  }
  rl.close();
  if (!users.length) { console.log('No logins created.'); return; }
  fs.writeFileSync(file, `USERS=${JSON.stringify(users)}\nSESSION_SECRET=${crypto.randomBytes(36).toString('base64url')}\n`, { mode: 0o600 });
  console.log('Saved worker/.dev.vars (git-ignored). Now run: npm start');
})();
