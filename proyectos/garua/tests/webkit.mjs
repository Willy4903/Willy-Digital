// Abre dist/ en WebKit (WebKitGTK por WebDriver) con el tamaño de un iPhone 14 Pro en horizontal. No es Safari de iOS: sirve para errores, aspecto y lógica, no para medir velocidad.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { servir } from './servidor.mjs';
export const dormir = t => new Promise(r => setTimeout(r, t));
export const carpeta = new URL('../capturas/webkit/', import.meta.url).pathname; mkdirSync(carpeta, { recursive: true });
/** `n` separa pantallas y puertos para correr varias pruebas a la vez; `escala` 2 da capturas de 1704 × 786. */
export async function abrir({ n = 1, ancho = 852, alto = 393, escala = 1, hilos = 2, ruta = '?debug=1' } = {}) {
  const { url, pedidos, cerrar: cerrarServidor } = await servir(), pant = `:${90 + n}`, puerto = 4500 + n;
  const env = { ...process.env, DISPLAY: pant, GDK_SCALE: String(escala), LIBGL_ALWAYS_SOFTWARE: '1', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', no_proxy: '127.0.0.1', LP_NUM_THREADS: String(hilos) };
  const xv = spawn('Xvfb', [pant, '-screen', '0', `${1000 * escala}x${700 * escala}x24`], { stdio: 'ignore' }); await dormir(700);
  const wd = spawn('dbus-run-session', ['--', 'WebKitWebDriver', `--port=${puerto}`], { env, stdio: 'ignore', detached: true }); await dormir(900);
  const pedir = async (m, r, c) => { const q = await fetch(`http://127.0.0.1:${puerto}${r}`, { method: m, body: c && JSON.stringify(c), headers: { 'content-type': 'application/json' } }), j = await q.json(); if (j.value?.error) throw new Error(r + ' ' + j.value.message); return j.value; };
  let S = ''; const cerrar = async () => { if (S) await pedir('DELETE', S).catch(() => {}); try { process.kill(-wd.pid); } catch { /* ya cerró */ } xv.kill(); cerrarServidor(); };
  try {
    const s = await pedir('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }); S = '/session/' + s.sessionId;
    const js = c => pedir('POST', S + '/execute/sync', { script: c, args: [] }), foto = async f => writeFileSync(`${carpeta}${f}.png`, Buffer.from(await pedir('GET', S + '/screenshot'), 'base64'));
    await pedir('POST', S + '/window/rect', { width: ancho, height: alto }); await dormir(300); const d = await js('return [innerWidth,innerHeight]'); await pedir('POST', S + '/window/rect', { width: 2 * ancho - d[0], height: 2 * alto - d[1] });
    await pedir('POST', S + '/url', { url: url + ruta }); for (let i = 0; i < 60 && !await js('return !!window.__garua'); i++) await dormir(200); await js('window.__garua.entrada.cambiar("tactil")');   // esta ventana tiene ratón: se le dice que es un teléfono
    console.log(await js('return navigator.userAgent'), await js('return [innerWidth,innerHeight].join("x")+" a "+devicePixelRatio'));
    /** Espera a que una expresión sea verdadera; devuelve si lo fue. */
    const hasta = async (c, seg = 60) => { const l = Date.now() + seg * 1000; while (Date.now() < l) { if (await js('return !!(' + c + ')')) return true; await dormir(200); } return false; };
    return { js, foto, hasta, cerrar, url, pedidos };
  } catch (e) { await cerrar(); throw e; }
}
