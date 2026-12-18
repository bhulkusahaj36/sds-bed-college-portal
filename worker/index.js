// Cloudflare Worker: login + content API for the GitHub Pages site.
// Secrets (set with `wrangler secret put`, never in git):
//   USERS = JSON [{"id","role":"admin"|"professor","hash":"pbkdf2$..."}], SESSION_SECRET. Var: ALLOWED_ORIGINS.
// Roles: admin = whole public site + staff data. professor = own faculty profile + staff data (trainees, attendance, marks).
// KV CONTENT keys: latest / v:<ms> = public content; plat / p:<ms> = private staff data (never served without login);
//   f:<ms>:<rand> = failed-login marker (auto-expires).
import { clean, cleanPrivate, cleanFaculty } from '../lib/schema.js';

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
function users(env) { try { return JSON.parse(env.USERS || '[]'); } catch { return []; } }
async function issue(env, u) {
  const v = b64u(enc.encode(JSON.stringify({ id: u.id, role: u.role, exp: Math.floor(Date.now() / 1000) + MAX_AGE })));
  return `${v}.${await hmac(env, v)}`;
}
async function session(req, env) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer ([\w-]+)\.([\w-]+)$/);
  if (!m) return null;
  if (!eq(enc.encode(m[2]), enc.encode(await hmac(env, m[1])))) return null;
  try { const p = JSON.parse(new TextDecoder().decode(unb64u(m[1]))); return p.exp > Date.now() / 1000 && users(env).some(u => u.id === p.id && u.role === p.role) ? p : null; } catch { return null; }
}

async function versions(env, pre = 'v:') {
  const out = []; let cursor;
  do { const r = await env.CONTENT.list({ prefix: pre, cursor }); out.push(...r.keys.map(k => +k.name.slice(2))); cursor = r.list_complete ? null : r.cursor; } while (cursor);
  return out.sort((a, b) => b - a);
}
async function failStatus(env) {
  const r = await env.CONTENT.list({ prefix: 'f:' }); const now = Date.now();
  const recent = r.keys.map(k => +k.name.split(':')[1]).filter(t => now - t < FAIL_WINDOW * 1000);
  if (recent.length < FAIL_LIMIT) return null;
  return Math.ceil((Math.min(...recent) + FAIL_WINDOW * 1000 - now) / 1000);
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const validVersion = v => Number.isSafeInteger(v) && v >= 0;
// Bound memory use while reading JSON, including requests without Content-Length.
// Keep the existing character limit for Gujarati and other non-ASCII content.
async function readBody(req, limit = 1_000_000) {
  const tooBig = () => Object.assign(new Error('big'), { big: 1 });
  if (Number(req.headers.get('content-length')) > limit * 4) throw tooBig();
  if (!req.body) return {};
  const reader = req.body.getReader(), decoder = new TextDecoder();
  let bytes = 0, text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      bytes += value.byteLength;
      if (bytes > limit * 4) throw tooBig();
      text += decoder.decode(value, { stream: true });
      if (text.length > limit) throw tooBig();
    }
    text += decoder.decode();
    if (text.length > limit) throw tooBig();
    const body = JSON.parse(text || '{}');
    if (!isObject(body)) throw new SyntaxError('expected object');
    return body;
  } catch (e) { if (e.big) await reader.cancel().catch(() => {}); throw e; }
  finally { reader.releaseLock(); }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'content-type, authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS', 'Access-Control-Max-Age': '86400' } : { 'Vary': 'Origin' };
    const send = (code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url), path = url.pathname;
    // Browsers from other sites may only read public content; everything else needs an allowed origin.
    if (origin && !allowed.includes(origin) && !(path === '/api/content' && req.method === 'GET' && !url.search)) return send(403, { error: 'origin' });
    try {
      if (path === '/api/login' && req.method === 'POST') {
        const wait = await failStatus(env);
        if (wait) return send(429, { error: 'locked', retryInSec: wait });
        const body = await readBody(req, 16_384);
        const u = users(env).find(x => typeof body.id === 'string' && x.id === body.id.trim().toLowerCase());
        const okPw = await verifyPassword(String(body.password || ''), u ? u.hash : 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
        if (u && okPw) {
          const r = await env.CONTENT.list({ prefix: 'f:' }); await Promise.all(r.keys.map(k => env.CONTENT.delete(k.name)));
          return send(200, { ok: true, id: u.id, role: u.role, token: await issue(env, u) });
        }
        await env.CONTENT.put(`f:${Date.now()}:${crypto.randomUUID().slice(0, 8)}`, '1', { expirationTtl: FAIL_WINDOW + 60 });
        return send(401, { error: 'invalid' });
      }
      if (path === '/api/logout') return send(200, { ok: true });
      if (path === '/api/me') { const s = await session(req, env); return send(200, s ? { loggedIn: true, id: s.id, role: s.role } : { loggedIn: false }); }
      // Save helper with conflict check: the client sends the version it started from (baseAt).
      const saveVersioned = async (latestKey, pre, value, baseAt) => {
        const cur = await env.CONTENT.get(latestKey, 'json'); const curAt = cur ? cur.at : 0;
        if (baseAt !== undefined && baseAt !== null && Number(baseAt) !== curAt) return send(409, { error: 'conflict', at: curAt });
        const at = Math.max(Date.now(), curAt + 1);
        await env.CONTENT.put(pre + at, JSON.stringify(value));
        await env.CONTENT.put(latestKey, JSON.stringify({ content: value, at }));
        const old = (await versions(env, pre)).filter(v => v !== at).slice(KEEP - 1);
        await Promise.all(old.map(v => env.CONTENT.delete(pre + v)));
        return send(200, { ok: true, at });
      };
      if (path === '/api/profile' && req.method === 'GET') {
        const ss = await session(req, env); if (!ss) return send(401, { error: 'login' });
        const cur = await env.CONTENT.get('latest', 'json');
        return send(200, { profile: ((cur && cur.content && cur.content.faculty) || []).find(f => f.owner === ss.id) || null });
      }
      if (path === '/api/profile' && req.method === 'PUT') {
        const ss = await session(req, env); if (!ss) return send(401, { error: 'login' });
        const body = await readBody(req); if (!isObject(body.profile)) return send(400, { error: 'profile' }); const cur = await env.CONTENT.get('latest', 'json');
        const content = clean(cur ? cur.content : {}); const mine = Object.assign(cleanFaculty(body.profile), { owner: ss.id });
        const i = content.faculty.findIndex(f => f.owner === ss.id);
        if (i >= 0) content.faculty[i] = mine; else content.faculty.push(mine);
        return saveVersioned('latest', 'v:', content, undefined);
      }
      if (path === '/api/private') {
        const ss = await session(req, env); if (!ss) return send(401, { error: 'login' });
        if (req.method === 'GET') {
          if (url.searchParams.get('history') === '1') return send(200, { versions: (await versions(env, 'p:')).map(at => ({ at })) });
          const rs = url.searchParams.get('restore');
          if (rs) { const c = await env.CONTENT.get('p:' + rs, 'json'); return c ? send(200, { content: c, at: +rs }) : send(404, { error: 'none' }); }
          return send(200, (await env.CONTENT.get('plat', 'json')) || { content: null, at: 0 });
        }
        if (req.method === 'PUT') { const body = await readBody(req); if (!isObject(body.content) || !validVersion(body.baseAt)) return send(400, { error: 'content or baseAt' }); return saveVersioned('plat', 'p:', cleanPrivate(body.content), body.baseAt); }
      }
      if (path === '/api/content') {
        if (req.method === 'GET') {
          if (url.searchParams.get('history') === '1') {
            const ss = await session(req, env); if (!ss) return send(401, { error: 'login' }); if (ss.role !== 'admin') return send(403, { error: 'role' });
            return send(200, { versions: (await versions(env)).map(at => ({ at })) });
          }
          const rs = url.searchParams.get('restore');
          if (rs) {
            const ss = await session(req, env); if (!ss) return send(401, { error: 'login' }); if (ss.role !== 'admin') return send(403, { error: 'role' });
            const c = await env.CONTENT.get('v:' + rs, 'json');
            return c ? send(200, { content: c, at: +rs }) : send(404, { error: 'none' });
          }
          const cur = await env.CONTENT.get('latest', 'json');
          if (url.searchParams.get('full') === '1') {
            const ss = await session(req, env); if (!ss) return send(401, { error: 'login' }); if (ss.role !== 'admin') return send(403, { error: 'role' });
            return send(200, cur || { content: null, at: 0 });
          }
          // Public view: hide which login owns which faculty entry.
          if (cur && cur.content && Array.isArray(cur.content.faculty)) cur.content.faculty = cur.content.faculty.map(({ owner, ...f }) => f);
          return send(200, cur || { content: null, at: 0 });
        }
        if (req.method === 'PUT') {
          const ss = await session(req, env); if (!ss) return send(401, { error: 'login' }); if (ss.role !== 'admin') return send(403, { error: 'role' });
          const body = await readBody(req);
          if (!isObject(body.content) || !validVersion(body.baseAt)) return send(400, { error: 'content or baseAt' });
          return saveVersioned('latest', 'v:', clean(body.content), body.baseAt);
        }
      }
      return send(404, { error: 'not found' });
    } catch (e) { return send(e.big ? 413 : e instanceof SyntaxError ? 400 : 500, { error: e.big ? 'too large' : 'server' }); }
  },
};
