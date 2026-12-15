const { verifyPassword, issue, token, readJson, send } = require('../lib/auth');
const throttle = require('../lib/throttle');
const tries = new Map(); // per-instance throttle; the long random password is the real defence
module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const t = tries.get(ip) || { n: 0, until: 0 };
  if (t.until > Date.now()) return send(res, 429, { error: 'locked', retryInSec: Math.ceil((t.until - Date.now()) / 1000) });
  const g = await throttle.status();
  if (g.locked) return send(res, 429, { error: 'locked', retryInSec: g.retryInSec });
  let body; try { body = await readJson(req, 4000); } catch { return send(res, 400, { error: 'bad' }); }
  await new Promise(r => setTimeout(r, 400));
  const okId = typeof body.id === 'string' && body.id.trim().toLowerCase() === String(process.env.ADMIN_ID || '').toLowerCase() && !!process.env.ADMIN_ID;
  const okPw = verifyPassword(String(body.password || ''), process.env.ADMIN_PASS_HASH);
  if (okId && okPw) { tries.delete(ip); await throttle.success(); issue(res, process.env.ADMIN_ID); return send(res, 200, { ok: true, id: process.env.ADMIN_ID, token: token(process.env.ADMIN_ID) }); }
  await throttle.fail();
  t.n++; if (t.n >= 5) { t.until = Date.now() + 15 * 60_000; t.n = 0; } tries.set(ip, t);
  return send(res, 401, { error: 'invalid' });
};
