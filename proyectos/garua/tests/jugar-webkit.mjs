// Pruebas en WebKit. Uso: node tests/jugar-webkit.mjs modo [opciones]
//   mision 0|1|2 [combate|sigilo|filo]   juega la misión entera con los controles táctiles y el reloj adelantado; exige terminar sin errores y nunca más de dos zonas en memoria
//   vistas zona [a,b]               capturas a doble resolución de cada sala de esa zona, o solo de las nombradas
//   menus | bajo                    portada, ajustes, pausa, alarma, caída y final | lo mismo con las barras de Safari a la vista
//   guardar                         recarga la página a mitad de la misión y continúa
//   memoria                         entra y sale dos veces: las mallas y texturas en la GPU deben volver al mismo número
//   medir                           medición de rendimiento completa
import { readFile } from 'node:fs/promises';
import { abrir, dormir } from './webkit.mjs';
import { VISTAS, irA, partida } from './servidor.mjs';
const [, , modo = 'mision', op1, op2] = process.argv, MODOS = ['mision', 'vistas', 'menus', 'bajo', 'guardar', 'memoria', 'medir'], ZONAS = ['muelle', 'base', 'servidores', 'hangar']; if (!MODOS.includes(modo)) throw new Error('Modos: ' + MODOS.join(', '));
const leer = f => readFile(new URL(f, import.meta.url), 'utf8'), n = MODOS.indexOf(modo) * 6 + (modo === 'vistas' ? ZONAS.indexOf(op1) : +(op1 ?? 0)) + 1;
const W = await abrir({ n, alto: modo === 'bajo' ? 310 : 393, escala: modo === 'vistas' ? 2 : 1, hilos: +(process.env.HILOS ?? 2) }), { js, foto, hasta } = W; let codigo = 1, mal = 0; const ver = (t, ok, d = '') => { console.log(ok ? 'bien ' : 'FALLA', t, d); if (!ok) mal++; };
const jugando = () => hasta('window.__garua.estado.modo==="juego"&&document.querySelector("#carga").hidden', 170), jugar = p => js(`window.__garua.jugar(${JSON.stringify(p)})`), errores = () => js('return window.__errores');
/** Imagen chica y sin efectos: para probar la lógica alcanza, y así el procesador dibuja rápido. */
const liviano = () => js('const G=window.__garua,M=G.esc.n.motor;G.pruebas.congelarEscala=true;M.op.msaa=0;M.op.resplandor=M.op.reflejo=false;G.esc.tamano(852,393,.12,.12);G.esc.escala(.12)');
/** Deja quieta la carga de la zona siguiente. */
const sola = () => js('const J=window.__garua.juego;for(const z of ["base","servidores","hangar"])J.noEsta.add(z)');
try {
  await js(`window.__errores=[];addEventListener('error',e=>window.__errores.push(String(e.message)));addEventListener('unhandledrejection',e=>window.__errores.push('promesa: '+e.reason));for(const k of ['error','warn']){const v=console[k];console[k]=(...a)=>{window.__errores.push(k+': '+a.map(String).join(' ').slice(0,300));v(...a)}}`);
  if (modo === 'mision') {
    const dif = +(op1 ?? 1), estilo = op2 ?? 'combate'; await js(await leer('./manos.js')); await js(`window.__opciones={dif:${dif},modo:'${estilo}',pasos:${+(process.env.PASOS ?? 10)}};` + await leer('./mision.js')); if (!await jugando()) throw new Error('no empezó'); await liviano();
    const lim = Date.now() + (+(process.env.LIMITE ?? 400)) * 1000; let r, z = 0; while (Date.now() < lim) { await dormir(600); r = await js('return {...window.__bot,vivas:[...window.__garua.esc?.n.zonas??[]].length}'); z = Math.max(z, r.vivas); if (r.fin) break; }
    console.log(r.eventos.join('\n')); console.log(r.resumen ?? 'SIN TERMINAR en ' + r.pos + ', acción ' + r.accion + ' ' + JSON.stringify(r.estado).slice(0, 700)); ver(`misión completa, dificultad ${dif}, ${estilo}`, r.fin, `${Math.round(r.t)} s de juego, ${r.muertes} caídas, memoria gráfica máxima ~${Math.round(r.maxMB)} MB`); ver('nunca más de dos zonas en memoria', z <= 2, String(z)); ver('recorre las cuatro zonas', ZONAS.every(q => r.zonas.includes(q)), r.zonas.join(' → ')); await foto(`final-${dif}-${estilo}`);
  } else if (modo === 'vistas') {
    await jugar(partida(op1, 2)); if (!await jugando()) throw new Error('no empezó'); await sola(); await js('window.__garua.pruebas.congelarEscala=true;window.__garua.ajustes.debug=false;document.querySelector("#depuracion").style.display="none";setInterval(()=>{const j=window.__garua.jugador;if(j)j.vida=100},30)');
    for (const v of VISTAS.filter(v => v[1] === op1 && (!op2 || op2.split(',').includes(v[0])))) { await js(irA(v)); await js('document.querySelector("#hud").style.opacity=0'); await dormir(1600); await foto(v[0]); const e = await js('const e=window.__garua.estado;return [e.llamadas,e.triangulos,Math.round(e.memoria/1048576),e.sala]'); console.log(v[0].padEnd(20), `draw calls ${e[0]}`, `triángulos ${e[1]}`, `memoria ~${e[2]} MB`, e[3]); }
    await js('document.querySelector("#hud").style.opacity=1'); await dormir(900); await foto(op1 + '-hud');
  } else if (modo === 'menus' || modo === 'bajo') {
    const f = t => foto(`${modo}-${t}`); await dormir(500); await f('portada'); await js('document.querySelector("#m-ajustes").click()'); await dormir(300); await f('ajustes'); await js('document.querySelector("#a-volver").click();document.querySelectorAll("#m-dif button")[2].click();document.querySelector("#m-nueva").click()'); await dormir(700); await f('carga'); if (!await jugando()) throw new Error('no empezó'); await sola(); await js('window.__garua.pruebas.congelarEscala=true'); await dormir(1500); await f('juego');
    await js('window.__garua.menu("pausa")'); await dormir(500); await f('pausa'); await js('document.querySelector("#m-seguir").click()'); await js('const G=window.__garua,J=G.juego;G.jugador.colocar(1.6,0,20.2,.35);J.sonarAlarma();J.arma.toma("tordo",30);J.arma.toma("pelicano",6)'); await dormir(2600); await f('alarma');
    await js('const G=window.__garua,J=G.juego;G.jugador.vida=1;J.ctx.disparoGuardia(J.guardias[0],true,20)'); await hasta('window.__garua.estado.modo==="muerte"&&!document.querySelector("#menu").hidden', 20); await dormir(400); await f('caida');
    await js('const G=window.__garua;Object.assign(G.juego.mision,{tiempo:534,detecciones:1,disparos:38,aciertos:27,bajas:9,alarmas:1,muertes:1});G.menu("final")'); await dormir(600); await f('final');
  } else if (modo === 'guardar') {
    await jugar(partida('servidores', 1)); if (!await jugando()) throw new Error('no empezó'); await liviano(); await hasta('window.__garua.esc.arma3d.tiene("tordo")', 90); await js('const J=window.__garua.juego;J.arma.toma("tordo",17);window.__garua.jugador.colocar(-3,0,-36,1.2);J.cumplir(J.mision.pendientes("servidores")[0])'); const antes = await js('return JSON.stringify(window.__garua.leerPartida())'); await js('location.reload()'); await dormir(1500); await hasta('!!window.__garua&&!!document.querySelector("#m-seguir")', 30); ver('ofrece continuar', await js('return !!document.querySelector("#m-seguir")')); await js('document.querySelector("#m-seguir").click()'); ver('vuelve a la partida', await jugando());
    const a = JSON.parse(antes), b = await js('const G=window.__garua,J=G.juego,j=G.jugador;return {z:J.zona,h:[...J.mision.hechos],a:J.arma.actual,c:J.arma.carga.tordo,x:j.p.x,zz:j.p.z,d:J.mision.dif}'); ver('conserva zona, objetivos, arma, balas y lugar', b.z === a.zona && a.hechos.every(h => b.h.includes(h)) && b.a === 'tordo' && b.c === 17 && Math.hypot(b.x + 3, b.zz + 36) < .6 && b.d === 1, JSON.stringify(b));
  } else if (modo === 'memoria') {
    const cuenta = () => js('const m=window.__garua.render.info.memory;return [m.geometries,m.textures]'), v = []; for (let i = 0; i < 2; i++) { for (const z of ['muelle', 'hangar']) { await jugar(partida(z)); if (!await jugando()) throw new Error('no empezó'); await liviano(); await sola(); await dormir(1500); const q = await cuenta(); console.log(z, 'mallas y texturas', q.join(', '), Math.round(await js('return window.__garua.estado.memoria/1048576')) + ' MB'); } await js('window.__garua.salir();window.__garua.menu("menu")'); await dormir(2500); v.push(await cuenta()); console.log('al salir', v[i].join(', ')); }
    ver('la segunda vuelta no deja nada de más', v[1][0] <= v[0][0] && v[1][1] <= v[0][1], v.join(' → '));
  } else {
    await js('window.__garua.medir(true).then(r=>{window.__r=r})'); ver('la medición termina', await hasta('window.__r', 1500)); console.log(await js('return window.__r&&window.__r.texto')); await foto('medida');
  }
  const e = modo === 'guardar' ? [] : await errores(); ver('sin errores ni avisos en consola', !e.length, [...new Set(e)].slice(0, 6).join(' | ')); codigo = mal ? 1 : 0;
} catch (e) { console.error(e); try { console.log((await errores()).slice(0, 5)); await foto('fallo-' + modo); } catch { /* la página ya no responde */ } }
await W.cerrar(); process.exit(codigo);
