// Cloudflare Worker: login + content API for the GitHub Pages site.
// Secrets (set with `wrangler secret put`, never in git): ADMIN_PASS_HASH, SESSION_SECRET. Var: ADMIN_ID, ALLOWED_ORIGINS.
// Storage: KV namespace CONTENT. Keys: v:<ms> = content version, f:<ms>:<rand> = failed-login marker (auto-expires).
import { clean } from '../lib/schema.js';

const MAX_AGE = 30 * 86400, FAIL_WINDOW = 1800, FAIL_LIMIT = 10, KEEP = 30;
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

function eq(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }
async function pbkdf2(pw, salt, iter) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
}
async function verifyPassword(pw, stored) {
  const [alg, iter, s, h] = String(stored || '').split('$');
  if (alg !== 'pbkdf2' || !s || !h) return false;
  return eq(await pbkdf2(String(pw), unb64u(s), +iter), unb64u(h));
}
async function hmac(env, v) {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) throw new Error('SESSION_SECRET');
  const k = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(v)));
}
async function issue(env) {
  const v = b64u(enc.encode(JSON.stringify({ id: env.ADMIN_ID, exp: Math.floor(Date.now() / 1000) + MAX_AGE })));
  return `${v}.${await hmac(env, v)}`;
}
async function session(req, env) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer ([\w-]+)\.([\w-]+)$/);
  if (!m) return null;
  if (!eq(enc.encode(m[2]), enc.encode(await hmac(env, m[1])))) return null;
  try { const p = JSON.parse(new TextDecoder().decode(unb64u(m[1]))); return p.exp > Date.now() / 1000 && p.id === env.ADMIN_ID ? p : null; } catch { return null; }
}

async function versions(env) {
  const out = []; let cursor;
  do { const r = await env.CONTENT.list({ prefix: 'v:', cursor }); out.push(...r.keys.map(k => +k.name.slice(2))); cursor = r.list_complete ? null : r.cursor; } while (cursor);
  return out.sort((a, b) => b - a);
}
async function failStatus(env) {
  const r = await env.CONTENT.list({ prefix: 'f:' }); const now = Date.now();
  const recent = r.keys.map(k => +k.name.split(':')[1]).filter(t => now - t < FAIL_WINDOW * 1000);
  if (recent.length < FAIL_LIMIT) return null;
  return Math.ceil((Math.min(...recent) + FAIL_WINDOW * 1000 - now) / 1000);
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'content-type, authorization, x-sds', 'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS', 'Access-Control-Max-Age': '86400' } : { 'Vary': 'Origin' };
    const send = (code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url), path = url.pathname;
    // Browsers from other sites may only read public content; everything else needs an allowed origin.
    if (origin && !allowed.includes(origin) && !(path === '/api/content' && req.method === 'GET' && !url.search)) return send(403, { error: 'origin' });
    try {
      if (path === '/api/login' && req.method === 'POST') {
        const wait = await failStatus(env);
        if (wait) return send(429, { error: 'locked', retryInSec: wait });
        const body = await req.json().catch(() => ({}));
        const okId = typeof body.id === 'string' && body.id.trim().toLowerCase() === String(env.ADMIN_ID).toLowerCase();
        const okPw = await verifyPassword(String(body.password || ''), env.ADMIN_PASS_HASH);
        if (okId && okPw) {
          const r = await env.CONTENT.list({ prefix: 'f:' }); await Promise.all(r.keys.map(k => env.CONTENT.delete(k.name)));
          return send(200, { ok: true, id: env.ADMIN_ID, token: await issue(env) });
        }
        await env.CONTENT.put(`f:${Date.now()}:${crypto.randomUUID().slice(0, 8)}`, '1', { expirationTtl: FAIL_WINDOW + 60 });
        return send(401, { error: 'invalid' });
      }
      if (path === '/api/logout') return send(200, { ok: true });
      if (path === '/api/me') { const s = await session(req, env); return send(200, s ? { loggedIn: true, id: s.id } : { loggedIn: false }); }
      if (path === '/api/content') {
        if (req.method === 'GET') {
          if (url.searchParams.get('history') === '1') {
            if (!await session(req, env)) return send(401, { error: 'login' });
            return send(200, { versions: (await versions(env)).map(at => ({ at })) });
          }
          const rs = url.searchParams.get('restore');
          if (rs) {
            if (!await session(req, env)) return send(401, { error: 'login' });
            const c = await env.CONTENT.get('v:' + rs, 'json');
            return c ? send(200, { content: c, at: +rs }) : send(404, { error: 'none' });
          }
          const cur = await env.CONTENT.get('latest', 'json');
          return send(200, cur || { content: null, at: 0 });
        }
        if (req.method === 'PUT') {
          if (!await session(req, env)) return send(401, { error: 'login' });
          const text = await req.text();
          if (text.length > 300000) return send(413, { error: 'too large' });
          const body = JSON.parse(text || '{}');
          const at = Date.now();
          const c = clean(body.content);
          await env.CONTENT.put('v:' + at, JSON.stringify(c));
          await env.CONTENT.put('latest', JSON.stringify({ content: c, at }));
          const old = (await versions(env)).filter(v => v !== at).slice(KEEP - 1);
          await Promise.all(old.map(v => env.CONTENT.delete('v:' + v)));
          return send(200, { ok: true, at });
        }
      }
      return send(404, { error: 'not found' });
    } catch (e) { return send(500, { error: 'server' }); }
  },
};
