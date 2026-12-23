// Redraws the PNG icons from docs/icons/icon.svg. Needs Playwright: node tools/icons.cjs, then npm run build
const { chromium } = require('playwright'), { readFileSync } = require('node:fs');
(async () => {
  const svg = readFileSync('docs/icons/icon.svg', 'utf8'), b = await chromium.launch();
  for (const n of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${n}px}</style>${svg}`); await p.screenshot({ path: `docs/icons/icon-${n}.png` }); }
  await b.close();
})();
