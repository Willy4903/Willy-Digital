// Comprobaciones con toques reales (multitáctil por CDP) en Chromium emulando un iPhone 14 Pro: controles, alarma, muerte, guardado y giro.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { servir } from './servidor.mjs';
const { chromium, devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const carpeta = new URL('../capturas/chromium/', import.meta.url).pathname; mkdirSync(carpeta, { recursive: true });
const { url, cerrar } = await servir(), nav = await chromium.launch();
let fallas = 0; const ver = (n, ok, d = '') => { console.log(ok ? 'bien ' : 'FALLA', n, d); if (!ok) fallas++; };
const { defaultBrowserType, ...tel } = devices['iPhone 14 Pro landscape'];
const c = await nav.newContext({ ...tel, viewport: { width: 852, height: 393 }, deviceScaleFactor: 1 }), p = await c.newPage(), errores = [];
p.on('pageerror', e => errores.push(e.message)); p.on('console', m => m.type() === 'error' && errores.push(m.text()));
const cdp = await c.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
const est = () => p.evaluate(() => { const G = __garua, j = G.jugador; return { ...G.estado, x: j.p.x, z: j.p.z, y: j.p.y, yaw: j.yaw, pitch: j.pitch, agachado: j.agachado, apuntar: G.entrada.apuntar }; });
const poner = o => p.evaluate(o => { const j = __garua.jugador; Object.assign(j.p, { x: o.x, z: o.z, y: 0 }); j.yaw = o.yaw ?? 0; j.pitch = 0; }, o);
const hasta = async (f, s = 12) => { for (let i = 0; i < s * 5; i++) { const e = await est(); if (f(e)) return e; await p.waitForTimeout(200); } return est(); };
await p.goto(url + '?debug=1'); await p.tap('#m-nueva'); await p.waitForTimeout(500);
await p.evaluate(() => { __garua.pruebas.congelarEscala = true; });

// Dos pulgares a la vez: avanzar y girar; el tercero dispara
let a = await est();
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
await p.reload(); await p.tap('#m-seguir'); await p.waitForTimeout(400); a = await est(); ver('continúa tras recargar la página', a.etapa === 1 && Math.abs(a.x + 13.2) < 0.5);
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
ver('sin errores en consola', !errores.length, errores.join(' | '));
await nav.close(); cerrar(); process.exit(fallas ? 1 : 0);
