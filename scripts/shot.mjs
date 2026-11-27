import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
// usage: node scripts/shot.mjs <url> <out.png> [js to evaluate] [width] [height]
const [url, out, js, w, h] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +(w || 912), height: +(h || 496) } });
p.on('console', (m) => { const t = m.text(); if (!/GPU stall|vite\]/.test(t)) console.log('[console]', t); });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto(url);
await p.waitForFunction('window.__palax', null, { timeout: 60000 }).catch(() => console.log('no __palax'));
await p.waitForTimeout(400);
if (js) { const r = await p.evaluate(js); if (r !== undefined) console.log('[result]', JSON.stringify(r)); }
await p.waitForTimeout(500);
await p.screenshot({ path: out });
await b.close();
