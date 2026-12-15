// Local server for development and QA only (Vercel runs api/*.js itself in production).
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.PORT || 8787;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const api = p.match(/^\/api\/([a-z]+)$/);
  if (api) { const f = path.join(__dirname, 'api', api[1] + '.js'); if (fs.existsSync(f)) return require(f)(req, res); }
  const file = path.join(__dirname, p === '/' ? 'index.html' : p);
  if (!file.startsWith(__dirname) || !fs.existsSync(file) || fs.statSync(file).isDirectory() || /\/(\.data|lib|api|tools|node_modules)\//.test(file)) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream'); fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('dev server http://localhost:' + PORT));
