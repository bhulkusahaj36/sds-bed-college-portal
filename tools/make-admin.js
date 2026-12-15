// Usage: node tools/make-admin.js <login-id>
// Prints a fresh random password (show once, to the account holder only) and the env values for Vercel.
const crypto = require('crypto'); const { hashPassword } = require('../lib/auth');
const id = (process.argv[2] || '').trim().toLowerCase();
if (!/^[a-z0-9._-]{4,40}$/.test(id)) { console.error('give a login id: 4-40 chars a-z 0-9 . _ -'); process.exit(1); }
const A = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const pw = Array.from(crypto.randomBytes(16), b => A[b % A.length]).join('').replace(/(.{4})(?!$)/g, '$1-');
console.log(JSON.stringify({ ADMIN_ID: id, password: pw, ADMIN_PASS_HASH: hashPassword(pw), SESSION_SECRET: crypto.randomBytes(32).toString('base64url') }, null, 1));
