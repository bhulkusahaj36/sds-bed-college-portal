// Usage: printf '%s' 'the-password' | node worker/make-hash.mjs   -> prints a pbkdf2 hash for ADMIN_PASS_HASH
import { webcrypto as c } from 'node:crypto';
let pw = ''; for await (const d of process.stdin) pw += d;
const salt = c.getRandomValues(new Uint8Array(16)), iter = 100000;
const k = await c.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
const h = new Uint8Array(await c.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
const b = u => Buffer.from(u).toString('base64url');
console.log(`pbkdf2$${iter}$${b(salt)}$${b(h)}`);
