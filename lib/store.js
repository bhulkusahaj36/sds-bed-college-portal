// Content storage. On Vercel: Vercel Blob (versioned files, last 30 kept = undo history).
// Locally (no BLOB_READ_WRITE_TOKEN): a JSON file under .data/ for development and QA.
const fs = require('fs'), path = require('path');
const PREFIX = 'site-content/';
const useBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL = path.join(__dirname, '..', '.data');

async function versions() {
  if (useBlob()) {
    const { list } = require('@vercel/blob');
    const out = []; let cursor;
    do { const r = await list({ prefix: PREFIX, cursor, limit: 1000 }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
    return out.map(b => ({ name: b.pathname, url: b.url, at: new Date(b.uploadedAt).getTime() })).sort((a, b) => b.at - a.at);
  }
  if (!fs.existsSync(LOCAL)) return [];
  return fs.readdirSync(LOCAL).filter(f => f.endsWith('.json')).map(f => ({ name: f, file: path.join(LOCAL, f), at: Number(f.split('-')[1]) || 0 })).sort((a, b) => b.at - a.at);
}
async function readVersion(v) {
  if (v.url) { const r = await fetch(v.url, { cache: 'no-store' }); if (!r.ok) throw new Error('blob read ' + r.status); return r.json(); }
  return JSON.parse(fs.readFileSync(v.file, 'utf8'));
}
async function load() {
  const v = (await versions())[0];
  return v ? { content: await readVersion(v), at: v.at } : { content: null, at: 0 };
}
async function save(content) {
  const at = Date.now(), name = `v-${at}-${Math.random().toString(36).slice(2, 8)}.json`, body = JSON.stringify(content);
  if (useBlob()) {
    const { put, del } = require('@vercel/blob');
    await put(PREFIX + name, body, { access: 'public', contentType: 'application/json', addRandomSuffix: true });
    const old = (await versions()).slice(30); if (old.length) await del(old.map(o => o.url));
  } else {
    fs.mkdirSync(LOCAL, { recursive: true }); fs.writeFileSync(path.join(LOCAL, name), body);
    for (const o of (await versions()).slice(30)) fs.unlinkSync(o.file);
  }
  return at;
}
module.exports = { load, save, versions, readVersion };
