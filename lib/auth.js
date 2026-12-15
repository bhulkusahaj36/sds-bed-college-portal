// Server-side auth for the single editor account. Password is never stored in the repo:
// only an scrypt hash lives in the ADMIN_PASS_HASH environment variable.
const crypto = require('crypto');
const COOKIE = 'sds_s';
const MAX_AGE = 30 * 24 * 3600; // seconds: 30 days, so the professor stays logged in on his own phone

function hashPassword(pw, salt = crypto.randomBytes(16)) {
  const key = crypto.scryptSync(pw, salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}
function verifyPassword(pw, stored) {
  const [alg, s, k] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !s || !k) return false;
  const want = Buffer.from(k, 'base64');
  const got = crypto.scryptSync(String(pw), Buffer.from(s, 'base64'), want.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(got, want);
}
const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET missing or too short');
  return s;
};
const mac = v => crypto.createHmac('sha256', secret()).update(v).digest('base64url');
function issue(res, id) {
  const v = Buffer.from(JSON.stringify({ id, exp: Math.floor(Date.now() / 1000) + MAX_AGE })).toString('base64url');
  const secure = process.env.INSECURE_COOKIE === '1' ? '' : '; Secure';
  res.setHeader('Set-Cookie', `${COOKIE}=${v}.${mac(v)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE}${secure}`);
}
function clear(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
}
function token(id) {
  const v = Buffer.from(JSON.stringify({ id, exp: Math.floor(Date.now() / 1000) + MAX_AGE })).toString('base64url');
  return `${v}.${mac(v)}`;
}
function session(req) {
  const bearer = String(req.headers.authorization || '').match(/^Bearer ([\w-]+\.[\w-]+)$/);
  const m = bearer || String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [v, sig] = m[1].split('.');
  if (!v || !sig) return null;
  const a = Buffer.from(sig), b = Buffer.from(mac(v));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(v, 'base64url').toString());
    return p.exp > Date.now() / 1000 && p.id === process.env.ADMIN_ID ? p : null;
  } catch { return null; }
}
// Writes need the session cookie (SameSite=Strict) plus a custom header a cross-site form can't send.
const csrfOk = req => req.headers['x-sds'] === '1';

async function readJson(req, limit = 300_000) {
  if (req.body !== undefined && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > limit) throw Object.assign(new Error('too large'), { code: 413 }); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
module.exports = { token, hashPassword, verifyPassword, issue, clear, session, csrfOk, readJson, send };
