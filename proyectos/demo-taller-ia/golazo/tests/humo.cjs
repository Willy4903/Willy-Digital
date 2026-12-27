// Prueba de humo en navegador: recorre menus, partido, gol, repeticion, medio tiempo y resultado con un iPhone 14 Pro emulado.
// Uso: node golazo/tests/humo.cjs
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path')
const raiz = path.join(__dirname, '..'), tipo = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const srv = http.createServer((q, r) => { const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(raiz) || !fs.existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': tipo[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) })
const ok = (c, m) => { if (!c) throw new Error('Falla: ' + m); console.log('ok  ' + m) }
;(async () => {
  await new Promise(o => srv.listen(0, o)); const url = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const vert = process.argv.includes('--vertical'), ctx = await b.newContext({ ...devices['iPhone 14 Pro' + (vert ? '' : ' landscape')], deviceScaleFactor: 1, defaultBrowserType: undefined }), p = await ctx.newPage(), err = []
  p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource|net::/.test(m.text()) && err.push(m.text())); await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort())
  try {
    await p.goto(url); await p.waitForFunction(() => window.G, null, { timeout: 45000 }); ok(await p.isVisible('.portada'), 'portada con el menu')
    ok(await p.evaluate(() => { const a = document.getElementById('app').getBoundingClientRect(); return Math.abs(a.left) < 1 && Math.abs(a.top) < 1 && Math.abs(a.right - innerWidth) < 1 && Math.abs(a.bottom - innerHeight) < 1 }), 'la escena ocupa toda la pantalla' + (vert ? ' (girada)' : ''))
    await p.evaluate(() => { window.adv = s => { window.__manual = 1; const V = G.V, r = V.r.render; V.r.render = () => { }; for (let i = 0; i < s * 30; i++) G.cuadro(1 / 30); V.r.render = r; G.cuadro(.001) }; G.cfg.sonido = false })
    await p.tap('[data-a=rap]'); await p.tap('[data-a=ok]'); await p.tap('[data-a=ok]'); await p.tap('header [data-a=ok]'); await p.waitForFunction(() => G.J.on, null, { timeout: 90000 /* sin tarjeta grafica (CI) los cuadros del menu y los 22 rostros se encolan: hasta 57 s medidos */ }); ok(await p.evaluate(() => G.J.P.p.length === 22), 'partido montado desde el menu')
    ok(await p.evaluate(() => { adv(10); return !G.J.intro && ['saque', 'juego'].includes(G.J.P.fase.tipo) }), 'presentacion y saque inicial')
    ok(await p.evaluate(() => { const P = G.J.P, q = P.p[9], d = P.dir[0]; P.fase = { tipo: 'juego', t: 0 }; P.b.due = P.b.ult = P.sel = q; P.colocar(q, d * 46, 1, 0); P.b.x = d * 46.5; P.b.z = 1; P.b.y = .11; P.colocar(P.p[11], d * 38, 20); for (const o of P.p.slice(12)) P.colocar(o, 0, o.i * 2); P.ejecuta(q, { b: 'tiro', q: .3 }, 0, { mz: .1 }); adv(1.5); return P.goles[0] === 1 && P.fase.tipo === 'festejo' }), 'gol y festejo')
    ok(await p.evaluate(() => { adv(5.6); return !!G.V.rep }), 'repeticion'); ok(await p.evaluate(() => { adv(16); return !G.V.rep && G.J.P.fase.tipo !== 'festejo' }), 'el juego sigue tras la repeticion')
    ok(await p.evaluate(() => { const P = G.J.P; P.fase = { tipo: 'juego', t: 0 }; P.reloj = 45.5 * 60; P.extra = 0; P.b.x = 0; adv(3); return G.J.pausa }) && await p.isVisible('.resumen'), 'medio tiempo con estadisticas'); await p.tap('[data-a=ok]')
    await p.evaluate(() => { const P = G.J.P; adv(4); P.fase = { tipo: 'juego', t: 0 }; P.reloj = 91 * 60; P.extra = 0; P.b.x = 0; adv(3) }); await p.waitForSelector('.resumen', { timeout: 9000 }); ok((await p.textContent('.res strong')).startsWith('1 - '), 'resultado final'); if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO })
    ok(!err.length, 'sin errores en consola ' + err.join(' | '))
  } catch (e) { console.error(e.message, err); process.exitCode = 1 } finally { await b.close(); srv.close() }
})()
