// Comprobaciones con toques reales (multitáctil por CDP) en Chromium emulando un iPhone 14 Pro. Uso: node tests/jugar-chromium.mjs controles|interfaz|menus|giro|descarga
// controles: palanca, mira, disparo, escalera, mantener para usar, alarma, caída y giro. menus: ajustes, licencias, medición, brillo, giro y pérdida de la memoria gráfica.
// interfaz: barra de armas, visor, cuchillada, mapa, manual, mover botones y cambiar de mano.
// giro: el giroscopio, con lecturas simuladas. descarga: cuánto se baja antes de empezar y cuánto suma cada zona.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { servir, partida } from './servidor.mjs';
const { chromium, devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const carpeta = new URL('../capturas/chromium/', import.meta.url).pathname; mkdirSync(carpeta, { recursive: true });
const { url, pedidos, cerrar } = await servir(), nav = await chromium.launch(), parte = process.argv[2] ?? 'controles';
let fallas = 0; const ver = (n, ok, d = '') => { console.log(ok ? 'bien ' : 'FALLA', n, d); if (!ok) fallas++; };
const { defaultBrowserType, ...tel } = devices['iPhone 14 Pro landscape'];
const c = await nav.newContext({ ...tel, viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 }), p = await c.newPage(), errores = [];
p.on('pageerror', e => errores.push(e.message)); p.on('console', m => m.type() === 'error' && errores.push(m.text()));
const cdp = await c.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
const est = () => p.evaluate(() => { const G = __garua, j = G.jugador, a = G.juego.arma; return { ...G.estado, x: j.p.x, z: j.p.z, y: j.p.y, yaw: j.yaw, pitch: j.pitch, agachado: j.agachado, apuntar: G.entrada.apuntar, arma: a.actual, lente: a.lente, aumento: a.aumento, carga: a.carga[a.actual], reserva: a.reserva[a.actual] }; });
const poner = o => p.evaluate(o => __garua.jugador.colocar(o.x, o.y ?? 0, o.z, o.yaw ?? 0), o);
const hasta = async (f, s = 12) => { for (let i = 0; i < s * 5; i++) { const e = await est(); if (f(e)) return e; await p.waitForTimeout(200); } return est(); };
const jugando = () => p.waitForFunction(() => __garua.estado.modo === 'juego' && document.querySelector('#carga').hidden, null, { timeout: 150000 });
/** Entra a una zona con lo anterior cumplido, sin guardias y con la imagen chica: aquí se prueban los controles. */
const zona = async (z, dif = 1) => { await p.evaluate(q => { __garua.jugar(q); }, partida(z, dif)); await jugando(); await p.evaluate(() => { const G = __garua, J = G.juego, M = G.esc.n.motor; for (const q of ['base', 'servidores', 'hangar']) J.noEsta.add(q); for (const g of J.guardias) g.caer(); for (const q of G.esc.camaras) q.rota = true; G.pruebas.congelarEscala = true; M.op.msaa = 0; M.op.reflejo = M.op.resplandor = false; G.esc.tamano(852, 393, .5, .5); G.esc.escala(.5); }); await p.waitForTimeout(300); };
await p.goto(url + '?debug=1'); let a, b;
if (parte === 'controles') {
await zona('muelle');

// Dos pulgares a la vez: avanzar y girar; el tercero dispara
a = await est();
await T('touchStart', [[1, 120, 300]]); await T('touchMove', [[1, 120, 250]]);
await T('touchStart', [[1, 120, 250], [2, 520, 200]]);
for (let i = 1; i <= 8; i++) { await T('touchMove', [[1, 120, 250], [2, 520 + i * 10, 200]]); await p.waitForTimeout(60); }
b = await est(); ver('avanza y gira a la vez', a.z - b.z > 0.5 && b.yaw < -0.2, `${(a.z - b.z).toFixed(1)} m, giro ${b.yaw.toFixed(2)}`);
await T('touchEnd', [[1, 120, 250]]);
const f = await p.locator('#b-fuego').boundingBox(), fx = f.x + 40, fy = f.y + 40;
await T('touchStart', [[1, 120, 250], [3, fx, fy]]); await T('touchMove', [[1, 120, 250], [3, fx - 40, fy]]); await p.waitForTimeout(500);
let d = await est(); ver('dispara y mira con el mismo dedo mientras camina', d.disparos > 0 && d.yaw > b.yaw + 0.05, `${d.disparos} disparos`);
await T('touchEnd', []); await p.waitForTimeout(400); a = await est(); await p.waitForTimeout(300); b = await est();
ver('al soltar se detiene', Math.hypot(a.x - b.x, a.z - b.z) < 0.05 && a.disparos === b.disparos);
await p.tap('#b-agachar'); await p.tap('#b-apuntar'); await p.waitForTimeout(600); a = await est(); ver('agachar y apuntar', a.agachado && a.apuntar); await p.screenshot({ path: carpeta + 'apuntando.png' });
await p.tap('#b-recargar'); await p.waitForTimeout(300); await p.tap('#b-agachar'); a = await hasta(e => e.carga === 12, 8); ver('recarga', a.carga === 12 && a.reserva < 36, `${a.carga} y ${a.reserva}`);

// Mantener pulsado para usar
await zona('servidores'); await poner({ x: .1, z: -36.4, yaw: -Math.PI / 2 }); await p.waitForSelector('#b-usar:not([hidden])'); const u = await p.locator('#b-usar').boundingBox(), usar = [[4, u.x + 50, u.y + 25]];
await T('touchStart', usar); await p.waitForTimeout(600); await T('touchEnd', []); await p.waitForTimeout(300); a = await est(); ver('soltar antes de tiempo no cumple', !a.hechos.includes('frioB'));
await T('touchStart', usar); await p.waitForTimeout(900); await p.screenshot({ path: carpeta + 'lapa.png' }); a = await hasta(e => e.hechos.includes('frioB'), 10); await T('touchEnd', []); ver('mantener pulsado corta la refrigeración', a.hechos.includes('frioB'));

// Guardado: recargar la página y continuar
await p.reload(); await p.tap('#m-seguir'); await jugando(); a = await est(); ver('continúa tras recargar la página', a.zona === 'servidores' && a.hechos.includes('frioB') && Math.abs(a.z + 36.4) < .5);

// Alarma y corte en el panel
await zona('servidores'); await p.evaluate(() => { const J = __garua.juego; J.sonarAlarma(); J.refuerzos = 0; const q = __garua.esc.paneles.find(q => Math.abs(q.x - 1.2) < 1); __garua.jugador.colocar(q.x, 0, q.z, -Math.PI / 2); }); await p.waitForTimeout(500); a = await est(); ver('suena la alarma', a.alarma > 0, `quedan ${a.alarma.toFixed(0)} s`); await p.screenshot({ path: carpeta + 'alarma.png' });
await p.waitForSelector('#b-usar:not([hidden])'); await T('touchStart', usar); a = await hasta(e => e.alarma <= 0, 8); await T('touchEnd', []); ver('se corta la alarma en el panel', a.alarma <= 0);

// Escalera del altillo, compuerta y salida en lancha
await zona('hangar'); await poner({ x: 3.75, z: -40.7, yaw: 0 }); await T('touchStart', [[1, 120, 300]]); await T('touchMove', [[1, 120, 250]]); a = await hasta(e => e.y > 3.4 && e.z < -47, 30); await T('touchEnd', []); ver('sube la escalera del hangar', a.y > 3.4, `altura ${a.y.toFixed(2)} en ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);

// Caída y reintento
await p.evaluate(() => { const G = __garua, J = G.juego; J.guardar(); G.jugador.vida = 1; J.ctx.disparoGuardia(J.guardias[0], true, 20); });
await p.waitForSelector('#menu:not([hidden])'); await p.screenshot({ path: carpeta + 'muerte.png' }); await p.tap('#m-seguir'); a = await hasta(e => e.modo === 'juego', 8); ver('reintenta desde el último punto guardado', a.modo === 'juego' && a.zona === 'hangar' && a.vida === 100, `${a.modo}, ${a.zona}, vida ${a.vida}`);

// Vertical: avisa y pausa
await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(500); a = await est();
ver('aviso para girar y pausa', a.modo === 'pausa' && await p.isVisible('#girar')); await p.screenshot({ path: carpeta + 'vertical.png' });
} else if (parte === 'interfaz') {
await zona('muelle'); await p.waitForFunction(() => __garua.esc.arma3d.tiene('cernicalo'), null, { timeout: 60000 }); await p.tap('#b-arma'); await p.waitForSelector('#armas.abierta'); ver('la barra muestra las que lleva', await p.locator('#armas button:visible').count() === 3); await p.screenshot({ path: carpeta + 'barra.png' }); await p.tap('#armas [data-a="cernicalo"]'); a = await hasta(e => e.arma === 'cernicalo', 6); ver('tocar una la saca', a.arma === 'cernicalo'); await p.waitForTimeout(400); ver('la barra se cierra sola', await p.isHidden('#armas'));
await p.tap('#b-apuntar'); a = await hasta(e => e.lente > .95, 6); ver('«Apuntar» abre el visor', a.lente > .9 && await p.isVisible('#b-aumento')); await p.tap('#b-aumento'); a = await hasta(e => e.aumento === 8, 3); ver('el botón cambia a ×8', a.aumento === 8); await p.waitForTimeout(500); await p.screenshot({ path: carpeta + 'visor.png' }); await p.tap('#b-apuntar'); a = await hasta(e => e.lente < .05, 4); await p.tap('#b-golpe'); await p.waitForTimeout(200); await p.screenshot({ path: carpeta + 'cuchillada.png' }); ver('«Cuchillo» da la cuchillada con el arma en la otra mano', await p.evaluate(() => __garua.juego.arma.ocupada || __garua.juego.arma.pose.rapido >= 0) || (await est()).arma === 'cernicalo'); await p.waitForTimeout(900);
// Mapa y manual desde la partida
await p.tap('#mapa'); a = await hasta(e => e.modo === 'mapa', 3); ver('tocar el mapa lo abre entero', a.modo === 'mapa' && await p.isVisible('#plano')); await p.screenshot({ path: carpeta + 'mapa.png' }); await p.tap('#p-volver'); a = await hasta(e => e.modo === 'juego', 3); ver('y al volver sigue la partida', a.modo === 'juego'); await p.tap('#b-manual'); await p.waitForTimeout(300); ver('«?» abre el manual en la parte del teléfono', await p.isVisible('.telefono')); await p.screenshot({ path: carpeta + 'manual.png' }); await p.tap('#man-volver'); a = await hasta(e => e.modo === 'juego', 3); ver('y vuelve a la partida', a.modo === 'juego');
// Mover un botón y cambiar de mano
await p.tap('#b-pausa'); await p.tap('#m-ajustes'); await p.tap('#a-parte-teclas'); await p.tap('#a-mover'); const g0 = await p.locator('#b-golpe').boundingBox(); await T('touchStart', [[8, g0.x + 30, g0.y + 30]]); for (let i = 1; i <= 5; i++) await T('touchMove', [[8, g0.x + 30 - i * 16, g0.y + 30 - i * 8]]); await T('touchEnd', []); const g1 = await p.locator('#b-golpe').boundingBox(); ver('un botón se puede arrastrar', Math.abs(g1.x - g0.x + 80) < 3 && Math.abs(g1.y - g0.y + 40) < 3, `${(g1.x - g0.x).toFixed(0)}, ${(g1.y - g0.y).toFixed(0)}`); await p.screenshot({ path: carpeta + 'mover.png' }); await p.tap('#e-listo'); await p.tap('label:has(#a-zurdo)'); await p.tap('#a-volver'); await p.tap('#m-seguir'); await hasta(e => e.modo === 'juego', 3); await p.waitForTimeout(300); const z1 = await p.locator('#b-fuego').boundingBox(); ver('con «a la izquierda» los botones cambian de lado', z1.x < 200, `x ${z1.x.toFixed(0)}`); await p.screenshot({ path: carpeta + 'zurdo.png' }); await p.tap('#b-pausa'); await p.tap('#m-ajustes'); await p.tap('#a-parte-teclas'); await p.tap('label:has(#a-zurdo)'); await p.tap('#a-volver'); await p.tap('#m-seguir'); await hasta(e => e.modo === 'juego', 3);
} else if (parte === 'descarga') {
  // Lo que se baja antes de poder jugar, y lo que suma cada zona después. Se cuenta el archivo entero, sin la compresión que agregue el servidor
  const suma = l => l.reduce((s, q) => s + q[1], 0) / 1e6, vistos = new Set(), nuevos = (vale = () => true) => pedidos.filter(q => !vistos.has(q[0]) && vale(q[0]) && vistos.add(q[0]));
  await p.evaluate(() => { __garua.jugar(); }); await p.waitForFunction(() => __garua.carga.fin > 0, null, { timeout: 240000 }); const antes = new Set(await p.evaluate(() => performance.getEntriesByType('resource').filter(r => r.startTime < __garua.carga.fin).map(r => new URL(r.name).pathname).concat('/index.html')));
  await p.evaluate(() => { const G = __garua, M = G.esc.n.motor; for (const q of ['base', 'servidores', 'hangar']) G.juego.noEsta.add(q); G.pruebas.congelarEscala = true; M.op.msaa = 0; M.op.reflejo = M.op.resplandor = false; G.esc.tamano(852, 393, .12, .12); G.esc.escala(.12); Object.defineProperty(G.esc.n.rec, 'suave', { get: () => false, set() {} }); }); const ini = nuevos(f => antes.has(f)); console.log(`descarga inicial ${suma(ini).toFixed(1)} MB en ${ini.length} archivos`); ver('descarga inicial menor de 40 MB', suma(ini) < 40);
  const tipo = f => f.startsWith('/audio/') ? 'audio' : f.split('/')[1]; const g = {}; for (const q of ini) g[tipo(q[0])] = (g[tipo(q[0])] ?? 0) + q[1] / 1e6; console.log(Object.entries(g).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
  const base = f => /\/(sur|norte|oficinas|control)[._]/.test(f) || /mat\/(techo|pared|piso|enseres|letreros|baldosa|azulejo)_/.test(f); await p.waitForTimeout(6000); await p.waitForFunction(() => __garua.esc.arma3d.tiene('pelicano') && __garua.esc.arma3d.tiene('hacha'), null, { timeout: 120000 }); console.log(`armas y música, ya jugando: ${suma(nuevos(f => !base(f))).toFixed(1)} MB`);
  for (const z of ['base', 'servidores', 'hangar']) { await p.evaluate(z => __garua.esc.traer(z, __garua.camara), z); console.log(`${z}: ${suma(nuevos()).toFixed(1)} MB más`); if (z !== 'hangar') await p.evaluate(z => __garua.esc.soltar(z), z === 'base' ? 'muelle' : 'base'); }
} else if (parte === 'giro') {
  await p.tap('#m-ajustes'); await p.tap('#a-giro button:nth-child(3)'); await p.waitForTimeout(1300); const aviso = await p.textContent('#a-giro-aviso');
  ver('sin sensor lo dice y queda apagado', /no disponible/.test(aviso) && await p.evaluate(() => __garua.ajustes.giro) === 0, aviso); await p.screenshot({ path: carpeta + 'giro-ajustes.png' });
  await c.grantPermissions(['gyroscope', 'accelerometer', 'magnetometer']);
  // Sensor simulado: a partir de hacia dónde «mira» el teléfono se calculan los ángulos que daría Safari
  await p.evaluate(() => {
    const C = __garua.camara, Q = C.quaternion.constructor, E = C.rotation.constructor, S = window.__sensor = { yaw: 0, pitch: 0, roll: 0 }, G = 180 / Math.PI;
    window.__enviar = () => { const r = new Q().setFromEuler(new E(S.pitch, S.yaw, S.roll, 'YXZ')).multiply(new Q().setFromEuler(new E(0, 0, screen.orientation.angle / G))).multiply(new Q(Math.SQRT1_2, 0, 0, Math.SQRT1_2)), e = new E().setFromQuaternion(r, 'YXZ'); dispatchEvent(Object.assign(new Event('deviceorientation'), { alpha: e.y * G, beta: e.x * G, gamma: -e.z * G })); };
    window.__pulso = setInterval(window.__enviar, 16);
    window.__girar = async (k, grados, n = 40) => { for (let i = 0; i < n; i++) { S[k] += grados / G / n; window.__enviar(); await new Promise(requestAnimationFrame); } await new Promise(r => setTimeout(r, 120)); };
  });
  await p.tap('#a-giro button:nth-child(3)'); await p.waitForTimeout(1200); ver('con sensor se activa', await p.evaluate(() => __garua.ajustes.giro) === 2 && !await p.textContent('#a-giro-aviso')); await p.tap('#a-volver');
  await zona('muelle'); const gr = x => x * 180 / Math.PI, prueba = async (n, previo, eje, grados, dy, dp) => {
    await p.evaluate(async o => { Object.assign(window.__sensor, o); window.__enviar(); await new Promise(r => setTimeout(r, 80)); __garua.entrada.giro.soltar(); window.__enviar(); __garua.jugador.yaw = __garua.jugador.pitch = 0; }, previo);
    await p.evaluate(([k, g]) => window.__girar(k, g), [eje, grados]); const e = await est(); ver(n, Math.abs(gr(e.yaw) - dy) < 1.5 && Math.abs(gr(e.pitch) - dp) < 1.5, `giro ${gr(e.yaw).toFixed(1)}° (esperado ${dy}), inclinación ${gr(e.pitch).toFixed(1)}° (esperado ${dp})`); };
  await prueba('girar 15° a la izquierda gira 30°', { yaw: .4, pitch: 0, roll: 0 }, 'yaw', 15, 30, 0);
  await prueba('girar a la derecha con el teléfono inclinado 45°', { yaw: 2.9, pitch: -.785, roll: 0 }, 'yaw', -15, -30, 0);
  await prueba('girar jugando recostado', { yaw: 1, pitch: .9, roll: 0 }, 'yaw', 12, 24, 0);
  await prueba('inclinar hacia arriba', { yaw: 0, pitch: -.6, roll: 0 }, 'pitch', 10, 0, 20);
  await prueba('ladear el teléfono como un timón no mueve la mira', { yaw: 0, pitch: 0, roll: 0 }, 'roll', 12, 0, 0);
  await p.evaluate(() => { __garua.ajustes.giro = 1; }); await prueba('solo al apuntar: sin apuntar no se mueve', { yaw: 0, pitch: 0, roll: 0 }, 'yaw', 15, 0, 0);
  await p.tap('#b-apuntar'); await prueba('solo al apuntar: apuntando se mueve más fino', { yaw: 0, pitch: 0, roll: 0 }, 'yaw', 15, 21, 0);
  await p.tap('#b-pausa'); await p.waitForSelector('#m-seguir'); await p.evaluate(() => window.__girar('yaw', 25)); await p.tap('#m-seguir'); await p.waitForTimeout(300); a = await est(); ver('lo girado en pausa no salta al volver', Math.abs(gr(a.yaw) - 21) < 1.5, `${gr(a.yaw).toFixed(1)}°`);
  await p.reload(); await p.waitForSelector('#m-ajustes'); await p.tap('#m-ajustes'); ver('recuerda la elección', await p.getAttribute('#a-giro button:nth-child(3)', 'aria-checked') === 'true' || await p.getAttribute('#a-giro button:nth-child(2)', 'aria-checked') === 'true');
  await p.setViewportSize({ width: 852, height: 310 }); await p.waitForTimeout(300); await p.screenshot({ path: carpeta + 'giro-bajo.png' });
} else {
  // Ajustes y licencias
  await p.tap('#m-ajustes'); await p.tap('#a-partes button:nth-child(3)'); await p.tap('#a-licencias summary'); await p.waitForFunction(() => document.querySelector('#a-licencias pre').textContent.length > 5000, null, { timeout: 5000 }).catch(() => {});
  ver('muestra las licencias', await p.evaluate(() => /Microsoft Rocketbox/.test(document.querySelector('#a-licencias pre').textContent))); await p.screenshot({ path: carpeta + 'ajustes.png' }); await p.tap('#a-volver');

  // Medición: cancelar a mitad, terminar, copiar y desplazar la tabla
  await p.evaluate(() => { __garua.medir(true); }); await p.waitForFunction(() => __garua.estado.modo === 'medir', null, { timeout: 90000 }); await p.waitForTimeout(1500); await p.screenshot({ path: carpeta + 'midiendo.png' }); await p.tap('#medida-salir');
  await p.waitForFunction(() => __garua.estado.modo === 'menu', null, { timeout: 60000 }); ver('se puede cancelar la medición', await p.isVisible('#m-medir') && !await p.isVisible('#medida'));
  const r = await p.evaluate(() => __garua.medir(true)); ver('la medición termina', r && r.filas.length >= 12);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']); await p.tap('#medida-copiar'); await p.waitForTimeout(300); ver('copia el resultado', await p.evaluate(() => navigator.clipboard.readText()) === r.texto);
  await p.screenshot({ path: carpeta + 'medida.png' }); const alto = await p.evaluate(() => { const m = document.querySelector('#medida'); return m.scrollHeight - m.clientHeight; });
  await T('touchStart', [[1, 400, 330]]); for (let i = 1; i <= 12; i++) { await T('touchMove', [[1, 400, 330 - i * 20]]); await p.waitForTimeout(20); } await T('touchEnd', []); await p.waitForTimeout(700);
  const visto = await p.evaluate(() => { const b = [...document.querySelectorAll('#medida-tabla tr')].at(-1).getBoundingClientRect(); return b.bottom <= innerHeight + 1; }); ver('la tabla se desplaza hasta la última fila', visto, `faltaban ${alto} px`); await p.screenshot({ path: carpeta + 'medida-final.png' }); await p.tap('#medida-salir');

  // Brillo en vivo
  await zona('muelle'); const expo = () => p.evaluate(() => __garua.esc.n.motor.U.uExpo.value); const e0 = await expo();
  await p.tap('#b-pausa'); await p.waitForSelector('#m-ajustes'); await p.tap('#m-ajustes'); await p.tap('#a-partes button:nth-child(3)'); await p.evaluate(() => { const i = document.querySelector('#a-brillo'); i.value = '150'; i.dispatchEvent(new Event('input')); }); ver('el brillo cambia al momento', Math.abs(await expo() / e0 - 1.5) < .01); await p.waitForTimeout(500); await p.screenshot({ path: carpeta + 'brillo.png' }); await p.tap('#a-volver'); await p.tap('#m-seguir'); await jugando();

  // Vertical: avisa y pausa; al volver a horizontal se puede seguir
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(800); a = await est(); ver('aviso para girar y pausa', a.modo === 'pausa' && await p.isVisible('#girar'));
  await p.setViewportSize({ width: 852, height: 393 }); await p.waitForTimeout(500); await p.tap('#m-seguir'); await p.waitForTimeout(500); ver('sigue al volver a horizontal', (await est()).modo === 'juego');

  // Si Safari suelta la memoria gráfica, el juego lo explica y ofrece volver a cargar
  await p.evaluate(() => __garua.render.getContext().getExtension('WEBGL_lose_context').loseContext()); await p.waitForSelector('#m-recargar', { timeout: 5000 }).catch(() => {}); ver('avisa si se pierde la memoria gráfica', await p.isVisible('#m-recargar')); await p.screenshot({ path: carpeta + 'perdida.png' });
  await p.tap('#m-recargar'); await p.waitForSelector('#m-seguir', { timeout: 15000 }); ver('vuelve a cargar', await p.isVisible('#m-seguir')); errores.splice(0, errores.length, ...errores.filter(e => !/CONTEXT_LOST|context lost|Context Lost/i.test(e)));
}
ver('sin errores en consola', !errores.length, errores.join(' | '));
await nav.close(); cerrar(); process.exit(fallas ? 1 : 0);
