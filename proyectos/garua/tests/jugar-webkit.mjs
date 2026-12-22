// Pruebas en WebKit. Uso: node tests/jugar-webkit.mjs modo
// Misión con cajas: combate, sigilo, guardia, vistas, bajo. Pasillo final: p-sigilo, p-combate, p-alarma, p-memoria, p-medir, p-vistas (doble resolución; «p-vistas 1/2» y «p-vistas 2/2» se reparten las vistas)
import { readFile } from 'node:fs/promises';
import { abrir, dormir } from './webkit.mjs';
import { VISTAS, irA } from './servidor.mjs';
const MODOS = ['combate', 'sigilo', 'vistas', 'guardia', 'bajo', 'p-sigilo', 'p-combate', 'p-alarma', 'p-memoria', 'p-medir', 'p-vistas'], modo = process.argv[2] ?? 'combate', mitad = process.argv[3]?.split('/').map(Number), n = MODOS.indexOf(modo) + 1; if (!n) throw new Error('Modos: ' + MODOS.join(', '));
const leer = f => readFile(new URL(f, import.meta.url), 'utf8'), W = await abrir({ n: n + 20 * ((mitad?.[0] ?? 1) - 1), alto: modo === 'bajo' ? 310 : 393, escala: modo === 'p-vistas' ? 2 : 1, hilos: modo === 'p-vistas' || modo === 'p-medir' ? 4 : 2 }), { js, foto, hasta } = W; // bajo: Safari con sus barras visibles
const jugando = () => hasta('window.__garua.estado.modo==="juego"', 60); let codigo = 1;
try {
  if (modo === 'vistas') {
    await foto('00-menu'); await js('document.querySelector("#m-ajustes").click()'); await dormir(200); await foto('00-ajustes'); await js('document.querySelector("#a-volver").click()');
    await js('window.__garua.pruebas.congelarEscala=true;document.querySelector("#m-nueva").click()'); await jugando();
    for (const v of VISTAS) { await js(irA(v)); await dormir(900); await foto(v[0]); console.log(v[0], JSON.stringify(await js('const e=window.__garua.estado;return {llamadas:e.llamadas,tri:e.triangulos}'))); }
    codigo = 0;
  } else if (modo === 'bajo') {
    await foto('bajo-menu'); await js('document.querySelector("#m-ajustes").click()'); await dormir(200); await foto('bajo-ajustes');
    await js('document.querySelector("#a-volver").click();document.querySelector("#m-nueva").click()'); await jugando(); await dormir(800); await foto('bajo-juego'); codigo = 0;
  } else if (modo === 'guardia') {
    // Comportamiento del guardia: combate con cobertura, pierde al jugador y busca (la alarma se prueba en jugar-chromium y en p-alarma)
    await js(`window.__garua.pruebas.congelarEscala=true;document.querySelector('#m-nueva').click()`); await jugando();
    await js(`const G=window.__garua;Object.assign(G.jugador.p,{x:10.4,z:-26.5});G.jugador.yaw=-Math.PI/2;const L=window.__l=[];let u='',h=100;
      setInterval(()=>{const e=G.estado,j=G.jugador;if(e.guardia!==u||(e.alarma>0)!==window.__al){u=e.guardia;window.__al=e.alarma>0;L.push(e.tiempo.toFixed(1)+' '+u+' alarma='+window.__al)}
      window.__h=(window.__h||0)+(j.vida<h?1:0);j.vida=h=100;},30)`);
    for (let i = 0; i < 16; i++) { await dormir(1000); if ([2, 5, 8, 12].includes(i)) await foto('guardia-' + i); }
    await js('Object.assign(window.__garua.jugador.p,{x:0,z:45})');
    for (let i = 0; i < 20; i++) { await dormir(1000); if (i > 3 && (await js('return window.__garua.estado.guardia')) === 'busca') break; }
    const l = await js('return window.__l'); console.log(l.join('\n'), '\nimpactos recibidos:', await js('return window.__h'));
    codigo = ['combate', 'cubierto', 'busca'].every(e => l.some(x => x.includes(e))) && (await js('return window.__h')) > 0 ? 0 : 1;
  } else {
    // Un jugador automático usa la interfaz táctil; pide las fotos por window.__bot.foto
    const p = modo.startsWith('p-'); await js(await leer('./manos.js')); await js(`window.__mitad=${JSON.stringify(mitad ? [mitad[0] - 1, mitad[1]] : [0, 1])};window.__modo='${modo.replace('p-', '')}';` + await leer(p ? './pasillo.js' : './bot.js'));
    const lim = Date.now() + 360000; let r, accion = false;
    while (Date.now() < lim) {
      await dormir(p ? 250 : 700); r = await js('return window.__bot');
      if (r.foto) { await foto('pasillo-' + r.foto); await js('window.__bot.foto=""'); }
      if (!p && !accion && ['combate', 'cubierto', 'corre_alarma'].includes(r.estado?.guardia)) { accion = true; await foto('accion-' + modo); }
      if (r.fin) break;
    }
    if (p) { for (const [ok, t, d] of r.hechos) console.log(ok ? 'bien ' : 'FALLA', t, '|', d); if (r.texto) console.log(r.texto); if (r.errores.length) console.log('errores', r.errores); if (!r.fin) console.log('SIN TERMINAR', JSON.stringify(r.estado)); codigo = r.fin && !r.errores.length && r.hechos.every(h => h[0]) ? 0 : 1; }
    else { await foto('final-' + modo); console.log(JSON.stringify(r, null, 1)); codigo = r.fin && !r.errores.length ? 0 : 1; }
  }
} catch (e) { console.error(e); }
await W.cerrar(); process.exit(codigo);
