// Starts the local Worker (login + data, port 8788) and the site server (port 8787) together.
// Local data is kept in worker/.wrangler/local-data between runs. Usage: npm start   (Ctrl+C stops both)
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..'), W = path.join(root, 'worker');
if (!fs.existsSync(path.join(W, 'node_modules')) || !fs.existsSync(path.join(W, '.dev.vars'))) { console.log('First run: npm run setup'); process.exit(1); }
const win = process.platform === 'win32';
const api = spawn(win ? 'npx.cmd' : 'npx', ['wrangler', 'dev', '--port', '8788', '--ip', '127.0.0.1', '--local', '--persist-to', path.join('.wrangler', 'local-data')], { cwd: W, stdio: ['ignore', 'ignore', 'inherit'], shell: win, env: Object.assign({}, process.env, { WRANGLER_SEND_METRICS: 'false' }) });
const site = spawn(process.execPath, ['dev-server.js'], { cwd: root, stdio: 'inherit' });
const stop = () => { api.kill(); site.kill(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
api.on('exit', c => { if (c) console.log('Worker stopped (code ' + c + ').'); });
