/* Vuelve a producir img/<piloto>.webp. Requiere Node y Playwright (solo para esto; el juego no los usa).
 * Uso: node herramientas/generar-retratos.js [piloto] [lado] [muestras] [carpeta] */
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [id, n = '640', m = '4', sal = path.join(__dirname, '../img')] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  p.on('pageerror', (e) => console.error(e.message));
  await p.goto('file://' + path.join(__dirname, 'retratos.html'));
  for (const k of id && id !== 'todos' ? [id] : await p.evaluate(() => Object.keys(ESCULTURAS))) {
    const t = Date.now(), u = await p.evaluate(([k, n, m]) => trazar(k, n, m).toDataURL('image/webp', 0.9), [k, +n, +m]);
    fs.writeFileSync(path.join(sal, k + '.webp'), Buffer.from(u.split(',')[1], 'base64')); console.log(k, ((Date.now() - t) / 1000).toFixed(1) + ' s');
  }
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
