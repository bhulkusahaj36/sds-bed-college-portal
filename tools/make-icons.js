// Renders the SDS monogram into icon-192.png, icon-512.png and apple-touch-icon.png (run: node tools/make-icons.js).
const { chromium } = require('playwright'); const path = require('path');
const svg = s => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 96 96"><rect width="96" height="96" fill="#0e5a62"/><circle cx="48" cy="48" r="34" fill="#fff" stroke="#e58e26" stroke-width="3.5"/><circle cx="48" cy="48" r="28" fill="none" stroke="#0e5a62" stroke-width="1.4" stroke-dasharray="2.5 4"/><text x="48" y="57" text-anchor="middle" font-family="Georgia,'DejaVu Serif',serif" font-weight="700" font-size="26" fill="#0e5a62">SDS</text></svg>`;
(async () => {
  const b = await chromium.launch(); const root = path.resolve(__dirname, '..');
  for (const [name, s] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    await p.setContent(`<body style="margin:0">${svg(s)}</body>`); await p.screenshot({ path: path.join(root, name) }); await p.close();
  }
  await b.close();
})();
