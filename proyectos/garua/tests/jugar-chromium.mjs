// Comprobaciones con toques reales (multitáctil por CDP) en Chromium emulando un iPhone 14 Pro. Uso: node tests/jugar-chromium.mjs cajas|pasillo|giro
// cajas: controles, alarma, muerte, guardado y giro. pasillo: menús, medición (copiar, desplazar, cancelar), brillo, giro y pérdida de la memoria gráfica. giro: el giroscopio, con lecturas simuladas.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { servir } from './servidor.mjs';
const { chromium, devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const carpeta = new URL('../capturas/chromium/', import.meta.url).pathname; mkdirSync(carpeta, { recursive: true });
const { url, cerrar } = await servir(), nav = await chromium.launch(), parte = process.argv[2] ?? 'cajas';
let fallas = 0; const ver = (n, ok, d = '') => { console.log(ok ? 'bien ' : 'FALLA', n, d); if (!ok) fallas++; };
const { defaultBrowserType, ...tel } = devices['iPhone 14 Pro landscape'];
const c = await nav.newContext({ ...tel, viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 }), p = await c.newPage(), errores = [];
p.on('pageerror', e => errores.push(e.message)); p.on('console', m => m.type() === 'error' && errores.push(m.text()));
const cdp = await c.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
const est = () => p.evaluate(() => { const G = __garua, j = G.jugador; return { ...G.estado, x: j.p.x, z: j.p.z, y: j.p.y, yaw: j.yaw, pitch: j.pitch, agachado: j.agachado, apuntar: G.entrada.apuntar }; });
const poner = o => p.evaluate(o => { const j = __garua.jugador; Object.assign(j.p, { x: o.x, z: o.z, y: 0 }); j.yaw = o.yaw ?? 0; j.pitch = 0; }, o);
const hasta = async (f, s = 12) => { for (let i = 0; i < s * 5; i++) { const e = await est(); if (f(e)) return e; await p.waitForTimeout(200); } return est(); };
const jugando = () => p.waitForFunction(() => __garua.estado.modo === 'juego', null, { timeout: 90000 });
await p.goto(url + '?debug=1'); let a;
if (parte === 'cajas') {
await p.tap('#m-nueva'); await jugando(); await p.waitForTimeout(300);
await p.evaluate(() => { __garua.pruebas.congelarEscala = true; });

// Dos pulgares a la vez: avanzar y girar; el tercero dispara
a = await est();
await T('touchStart', [[1, 120, 300]]); await T('touchMove', [[1, 120, 250]]);
await T('touchStart', [[1, 120, 250], [2, 520, 200]]);
for (let i = 1; i <= 8; i++) { await T('touchMove', [[1, 120, 250], [2, 520 + i * 10, 200]]); await p.waitForTimeout(60); }
let b = await est(); ver('avanza y gira a la vez', a.z - b.z > 0.5 && b.yaw < -0.2, `${(a.z - b.z).toFixed(1)} m, giro ${b.yaw.toFixed(2)}`);
await T('touchEnd', [[1, 120, 250]]); 
const f = await p.locator('#b-fuego').boundingBox(), fx = f.x + 40, fy = f.y + 40;
await T('touchStart', [[1, 120, 250], [3, fx, fy]]); await T('touchMove', [[1, 120, 250], [3, fx - 40, fy]]); await p.waitForTimeout(500);
let d = await est(); ver('dispara y mira con el mismo dedo mientras camina', d.disparos > 0 && d.yaw > b.yaw + 0.05, `${d.disparos} disparos`);
await T('touchEnd', []); await p.waitForTimeout(400); a = await est(); await p.waitForTimeout(300); b = await est();
ver('al soltar se detiene', Math.hypot(a.x - b.x, a.z - b.z) < 0.05 && a.disparos === b.disparos);
await p.tap('#b-agachar'); await p.tap('#b-apuntar'); await p.waitForTimeout(400); a = await est(); ver('agachar y apuntar', a.agachado && a.apuntar); await p.screenshot({ path: carpeta + 'apuntando.png' });
await p.tap('#b-recargar'); await p.waitForTimeout(300); await p.tap('#b-agachar'); a = await hasta(e => e.carga === 12, 5); ver('recarga', a.carga === 12 && a.reserva < 48);

// Escalera del hangar
await poner({ x: 20, z: -29.2, yaw: Math.PI / 2 }); await T('touchStart', [[1, 120, 300]]); await T('touchMove', [[1, 120, 250]]);
a = await hasta(e => e.y > 2.9, 8); await T('touchEnd', []); ver('sube la escalera del hangar', a.y > 2.9, `altura ${a.y.toFixed(2)}`);

// Guardado: robar, recargar la página y continuar
await poner({ x: -13.2, z: -22.9, yaw: 0 }); await p.waitForSelector('#b-usar:not([hidden])');
const u = await p.locator('#b-usar').boundingBox(); await T('touchStart', [[4, u.x + 50, u.y + 25]]); await p.waitForTimeout(500); await p.screenshot({ path: carpeta + 'robando.png' });
a = await hasta(e => e.etapa === 1, 8); await T('touchEnd', []); ver('mantener pulsado roba el expediente', a.etapa === 1);
await p.reload(); await p.tap('#m-seguir'); await jugando(); await p.waitForTimeout(400); a = await est(); ver('continúa tras recargar la página', a.etapa === 1 && Math.abs(a.x + 13.2) < 0.5);
await p.evaluate(() => { __garua.pruebas.congelarEscala = true; });

// Alarma a distancia y corte en el panel
await poner({ x: 3.6, z: -26.7, yaw: -Math.PI / 2 }); const inm = setInterval(() => p.evaluate(() => { __garua.jugador.vida = 100; }).catch(() => {}), 150);
a = await hasta(e => e.alarma > 0, 16); ver('el guardia da la alarma', a.alarma > 0, `quedan ${a.alarma.toFixed(0)} s`); await p.screenshot({ path: carpeta + 'alarma.png' });
await p.evaluate(() => { __garua.guardia.caer(); }); await poner({ x: -15.9, z: -13, yaw: -Math.PI / 2 }); await p.waitForSelector('#b-usar:not([hidden])');
await T('touchStart', [[4, u.x + 50, u.y + 25]]); a = await hasta(e => e.alarma <= 0, 5); await T('touchEnd', []); ver('se corta la alarma en el panel', a.alarma <= 0);
clearInterval(inm);

// Muerte y reintento
await p.evaluate(() => { const G = __garua; G.jugador.vida = 5; G.ctx.disparoGuardia(G.guardia, true, 9); });
await p.waitForSelector('#menu:not([hidden])'); await p.screenshot({ path: carpeta + 'muerte.png' }); await p.tap('#m-seguir'); a = await hasta(e => e.modo === 'juego', 3); ver('reintenta desde el objetivo cumplido', a.modo === 'juego' && a.etapa === 1);

// Vertical: avisa y pausa
await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(400); a = await est();
ver('aviso para girar y pausa', a.modo === 'pausa' && await p.isVisible('#girar')); await p.screenshot({ path: carpeta + 'vertical.png' });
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
  await p.tap('#m-nueva'); await jugando(); await p.waitForTimeout(400); const gr = x => x * 180 / Math.PI, prueba = async (n, previo, eje, grados, dy, dp) => {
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
  await p.tap('#m-ajustes'); await p.tap('#a-licencias summary'); await p.waitForFunction(() => document.querySelector('#a-licencias pre').textContent.length > 5000, null, { timeout: 5000 }).catch(() => {});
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
  await p.tap('#m-pasillo'); await jugando(); await p.evaluate(() => { __garua.pruebas.congelarEscala = true; __garua.rend.escala = .5; __garua.esc.escala(.5); }); const expo = () => p.evaluate(() => __garua.esc.pasillo.motor.U.uExpo.value); const e0 = await expo();
  await p.tap('#b-pausa'); await p.waitForSelector('#m-ajustes'); await p.tap('#m-ajustes'); await p.evaluate(() => { const i = document.querySelector('#a-brillo'); i.value = '150'; i.dispatchEvent(new Event('input')); }); ver('el brillo cambia al momento', Math.abs(await expo() / e0 - 1.5) < .01); await p.waitForTimeout(500); await p.screenshot({ path: carpeta + 'brillo.png' }); await p.tap('#a-volver'); await p.tap('#m-seguir'); await jugando();

  // Vertical: avisa y pausa también en el pasillo; al volver a horizontal se puede seguir
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(800); a = await est(); ver('aviso para girar y pausa', a.modo === 'pausa' && await p.isVisible('#girar'));
  await p.setViewportSize({ width: 852, height: 393 }); await p.waitForTimeout(500); await p.tap('#m-seguir'); await p.waitForTimeout(500); ver('sigue al volver a horizontal', (await est()).modo === 'juego');

  // Si Safari suelta la memoria gráfica, el juego lo explica y ofrece volver a cargar
  await p.evaluate(() => __garua.render.getContext().getExtension('WEBGL_lose_context').loseContext()); await p.waitForSelector('#m-recargar', { timeout: 5000 }).catch(() => {}); ver('avisa si se pierde la memoria gráfica', await p.isVisible('#m-recargar')); await p.screenshot({ path: carpeta + 'perdida.png' });
  await p.tap('#m-recargar'); await p.waitForSelector('#m-pasillo', { timeout: 15000 }); ver('vuelve a cargar', await p.isVisible('#m-pasillo')); errores.splice(0, errores.length, ...errores.filter(e => !/CONTEXT_LOST|context lost|Context Lost/i.test(e)));
}
ver('sin errores en consola', !errores.length, errores.join(' | '));
await nav.close(); cerrar(); process.exit(fallas ? 1 : 0);
