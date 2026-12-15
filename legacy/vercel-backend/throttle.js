// Account-wide login lockout that survives across serverless instances:
// each failed attempt is stored as a tiny marker; 10 failures in 30 minutes locks the login for everyone.
const fs = require('fs'), path = require('path');
const PREFIX = 'login-fail/', WINDOW = 30 * 60_000, LIMIT = 10;
const useBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL = path.join(__dirname, '..', '.data', 'fails');
async function marks() {
  if (useBlob()) {
    const { list } = require('@vercel/blob'); const r = await list({ prefix: PREFIX, limit: 1000 });
    return r.blobs.map(b => ({ at: new Date(b.uploadedAt).getTime(), url: b.url }));
  }
  if (!fs.existsSync(LOCAL)) return [];
  return fs.readdirSync(LOCAL).map(f => ({ at: Number(f.slice(0, 13)), file: path.join(LOCAL, f) }));
}
async function remove(ms) {
  if (!ms.length) return;
  if (useBlob()) { const { del } = require('@vercel/blob'); await del(ms.map(m => m.url)); }
  else ms.forEach(m => fs.rmSync(m.file, { force: true }));
}
async function status() {
  const now = Date.now(), all = await marks(), recent = all.filter(m => now - m.at < WINDOW);
  await remove(all.filter(m => now - m.at >= WINDOW)).catch(() => {});
  if (recent.length < LIMIT) return { locked: false };
  const oldest = Math.min(...recent.map(m => m.at));
  return { locked: true, retryInSec: Math.ceil((oldest + WINDOW - now) / 1000) };
}
async function fail() {
  const at = Date.now();
  if (useBlob()) { const { put } = require('@vercel/blob'); await put(`${PREFIX}${at}`, '1', { access: 'public', addRandomSuffix: true }); }
  else { fs.mkdirSync(LOCAL, { recursive: true }); fs.writeFileSync(path.join(LOCAL, String(at) + Math.random().toString().slice(2, 6)), '1'); }
}
async function success() { await remove(await marks()).catch(() => {}); }
module.exports = { status, fail, success };
