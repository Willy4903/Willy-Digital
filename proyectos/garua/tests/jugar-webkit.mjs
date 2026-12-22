// Juega la misión en WebKit (WebKitGTK por WebDriver) a 852×393. Uso: node tests/jugar-webkit.mjs [combate|sigilo|vistas|guardia|bajo]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { servir, VISTAS, irA } from './servidor.mjs';
const modo = process.argv[2] ?? 'combate', carpeta = new URL('../capturas/webkit/', import.meta.url).pathname;
mkdirSync(carpeta, { recursive: true });
const n = { combate: 1, sigilo: 2, vistas: 3, guardia: 4, bajo: 5 }[modo], pant = `:${90 + n}`, puerto = 4500 + n, dormir = t => new Promise(r => setTimeout(r, t));
const { url, cerrar } = await servir();
const env = { ...process.env, DISPLAY: pant, LIBGL_ALWAYS_SOFTWARE: '1', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', no_proxy: '127.0.0.1', LP_NUM_THREADS: '2' };
const xv = spawn('Xvfb', [pant, '-screen', '0', '1000x700x24'], { stdio: 'ignore' }); await dormir(700);
const wd = spawn('dbus-run-session', ['--', 'WebKitWebDriver', `--port=${puerto}`], { env, stdio: 'ignore', detached: true }); await dormir(900);
const B = `http://127.0.0.1:${puerto}`;
const pedir = async (m, r, c) => { const q = await fetch(B + r, { method: m, body: c && JSON.stringify(c), headers: { 'content-type': 'application/json' } }); const j = await q.json(); if (j.value?.error) throw new Error(r + ' ' + j.value.message); return j.value; };
const ALTO = modo === 'bajo' ? 310 : 393; // bajo: Safari con sus barras visibles
let codigo = 1, S;
try {
  const s = await pedir('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } });
  S = '/session/' + s.sessionId;
  const js = c => pedir('POST', S + '/execute/sync', { script: c, args: [] });
  const foto = async f => writeFileSync(`${carpeta}${f}.png`, Buffer.from(await pedir('GET', S + '/screenshot'), 'base64'));
  await pedir('POST', S + '/window/rect', { width: 852, height: ALTO }); await dormir(300);
  const dif = await js('return [innerWidth,innerHeight]');
  await pedir('POST', S + '/window/rect', { width: 852 + 852 - dif[0], height: ALTO + ALTO - dif[1] });
  await pedir('POST', S + '/url', { url: url + '?debug=1' }); await dormir(1500);
  console.log(await js('return navigator.userAgent'), await js('return [innerWidth,innerHeight].join("x")'));
  if (modo === 'vistas') {
    await foto('00-menu'); await js('document.querySelector("#m-ajustes").click()'); await dormir(200); await foto('00-ajustes'); await js('document.querySelector("#a-volver").click()');
    await js('window.__garua.pruebas.congelarEscala=true;document.querySelector("#m-nueva").click()');
    for (const v of VISTAS) { await js(irA(v)); await dormir(900); await foto(v[0]); console.log(v[0], JSON.stringify(await js('const e=window.__garua.estado;return {llamadas:e.llamadas,tri:e.triangulos}'))); }
    codigo = 0;
  } else if (modo === 'bajo') {
    await foto('bajo-menu'); await js('document.querySelector("#m-ajustes").click()'); await dormir(200); await foto('bajo-ajustes');
    await js('document.querySelector("#a-volver").click();document.querySelector("#m-nueva").click()'); await dormir(800); await foto('bajo-juego'); codigo = 0;
  } else if (modo === 'guardia') {
    // Comportamiento del guardia: combate con cobertura, pierde al jugador y busca (la alarma se prueba en jugar-chromium)
    await js(`const G=window.__garua;G.pruebas.congelarEscala=true;document.querySelector('#m-nueva').click();
      Object.assign(G.jugador.p,{x:10.4,z:-26.5});G.jugador.yaw=-Math.PI/2;const L=window.__l=[];let u='',h=100;
      setInterval(()=>{const e=G.estado,j=G.jugador;if(e.guardia!==u||(e.alarma>0)!==window.__al){u=e.guardia;window.__al=e.alarma>0;L.push(e.tiempo.toFixed(1)+' '+u+' alarma='+window.__al)}
      window.__h=(window.__h||0)+(j.vida<h?1:0);j.vida=h=100;},30)`);
    for (let i = 0; i < 16; i++) { await dormir(1000); if ([2, 5, 8, 12].includes(i)) await foto('guardia-' + i); }
    await js('Object.assign(window.__garua.jugador.p,{x:0,z:45})');
    for (let i = 0; i < 20; i++) { await dormir(1000); if (i > 3 && (await js('return window.__garua.estado.guardia')) === 'busca') break; }
    const l = await js('return window.__l'); console.log(l.join('\n'), '\nimpactos recibidos:', await js('return window.__h'));
    codigo = ['combate', 'cubierto', 'busca'].every(e => l.some(x => x.includes(e))) && (await js('return window.__h')) > 0 ? 0 : 1;
  } else {
    const bot = await (await import('node:fs/promises')).readFile(new URL('./bot.js', import.meta.url), 'utf8');
    await js(`window.__modo='${modo}';` + bot);
    const lim = Date.now() + 240000; let r, combateFoto = false;
    while (Date.now() < lim) {
      await dormir(700); r = await js('return window.__bot');
      if (!combateFoto && ['combate', 'cubierto', 'corre_alarma'].includes(r.estado?.guardia)) { combateFoto = true; await foto('accion-' + modo); }
      if (r.fin) break;
    }
    await foto('final-' + modo); console.log(JSON.stringify(r, null, 1)); codigo = r.fin && !r.errores.length ? 0 : 1;
  }
} catch (e) { console.error(e); }
if (S) await pedir('DELETE', S).catch(() => {});
try { process.kill(-wd.pid); } catch {} xv.kill(); cerrar(); process.exit(codigo);
