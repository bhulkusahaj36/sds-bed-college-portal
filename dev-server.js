// Local server for development and QA: serves the site on :8787 and forwards /api/* to `wrangler dev` on :8788
// (the same Worker code that runs on Cloudflare). Start the API first: npm run dev:api
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.PORT || 8787, API = +process.env.API_PORT || 8788;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch { res.statusCode = 400; return res.end('bad request'); }
  if (p.includes('\0')) { res.statusCode = 400; return res.end('bad request'); }
  if (p.startsWith('/api/')) {
    const up = http.request({ host: '127.0.0.1', port: API, path: req.url, method: req.method, headers: req.headers }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    up.on('error', () => { res.statusCode = 502; res.end('{"error":"api down"}'); });
    return req.pipe(up);
  }
  const root = fs.realpathSync(__dirname);
  let file;
  const safe = name => { const rel = path.relative(root, name); return rel && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel) && !/^(\.|lib|worker|legacy|tools|node_modules|qa|docs|build)/.test(rel); };
  try {
    const candidate = path.resolve(root, p === '/' ? 'index.html' : '.' + p);
    if (!safe(candidate)) throw new Error('outside public files');
    file = fs.realpathSync(candidate);
    if (!safe(file) || !fs.statSync(file).isFile()) throw new Error('outside public files');
  } catch { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('site http://localhost:' + PORT + '  (api -> :' + API + ')'));
