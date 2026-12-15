// Builds the USERS secret for the Worker.
// Usage: node worker/make-users.mjs users.json | npx wrangler secret put USERS
//   users.json = [{"id":"...","role":"admin"|"professor","password":"..."}]  (keep this file OUT of git and delete it after)
// Passwords are hashed with PBKDF2-SHA256; plain text is never stored.
import { webcrypto as c } from 'node:crypto';
import fs from 'node:fs';
const b = u => Buffer.from(u).toString('base64url');
async function hash(pw) {
  const salt = c.getRandomValues(new Uint8Array(16)), iter = 100000;
  const k = await c.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const h = new Uint8Array(await c.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
  return `pbkdf2$${iter}$${b(salt)}$${b(h)}`;
}
const list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = [];
for (const u of list) {
  if (!/^[a-z0-9._-]{4,40}$/.test(u.id) || !['admin', 'professor'].includes(u.role) || !u.password) throw new Error('bad user ' + u.id);
  out.push({ id: u.id, role: u.role, hash: await hash(u.password) });
}
process.stdout.write(JSON.stringify(out));
