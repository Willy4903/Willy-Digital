import * as THREE from 'three';
import './estilo.css';
import { ajustes, debugPorUrl, guardarAjustes, guardarPartida, leerPartida, type Partida } from './ajustes';
import type { Escena } from './final/escena';
import { largo } from './nav';
import { Entrada } from './entrada';
import { Sonido } from './sonido';
import { Rendimiento } from './rendimiento';
import type { Juego } from './juego';
import { DIFICULTADES, PASOS } from './mision';
import { FICHAS } from './arsenal';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const texto = (s: string, t: string) => { const e = $(s); if (e.textContent !== t) e.textContent = t; };
type Modo = 'menu' | 'carga' | 'juego' | 'pausa' | 'muerte' | 'final' | 'zarpando' | 'medir';

// ---------- Base ----------
const lienzo = $<HTMLCanvasElement>('#lienzo');
// Sin suavizado ni profundidad en el lienzo: el motor dibuja en sus propios búferes
const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
render.autoClear = false; render.info.autoReset = false;
const camara = new THREE.PerspectiveCamera(52, 1, 0.06, 420); camara.rotation.order = 'YXZ';
const sonido = new Sonido(), rend = new Rendimiento(render); let modo: Modo = 'menu', esc: Escena | null = null, juego: Juego | null = null, carga = { ms: 0, prep: 0, mb: 0, fin: 0 };
const entrada = new Entrada(() => modo === 'juego'), expo = () => 1.65 * ajustes.brillo / 100;

function ajustarTamano() {
  const w = innerWidth, h = innerHeight; camara.aspect = w / h; camara.updateProjectionMatrix(); if (!esc) return;
  const max = Math.min(devicePixelRatio, 2), techo = ajustes.escala ? Math.min(max, ajustes.escala) : max; esc.tamano(w, h, max, techo); rend.configurar(max, techo); esc.escala(rend.escala);
}
addEventListener('resize', ajustarTamano);

/** Carga lo común y la zona donde empieza la partida; si ya están en memoria, solo la zona que falte. */
async function entrar(p: Partida | null): Promise<boolean> {
  const zona = p?.zona ?? 'muelle'; if (esc?.tiene(zona)) return true;
  modo = 'carga'; $('#menu').hidden = true; $('#carga').hidden = false; $('#portada').hidden = false; const barra = (f: number) => { $('#carga i').style.transform = `scaleX(${f})`; }; barra(0); texto('#carga p', zona === 'muelle' ? 'Cargando el muelle' : 'Cargando tu avance');
  try {
    const ini = performance.now(), n = performance.getEntriesByType('resource').length; const [{ Escena }, { Juego }] = await Promise.all([import('./final/escena'), import('./juego')]);
    if (esc) { for (const z of [...esc.n.zonas]) esc.soltar(z); esc.n.rec.suave = false; await esc.traer(zona, camara, f => barra(f * .97)); }
    else {
      const e = new Escena(render); let a = 0, b = 0; const ver = () => barra((a * .32 + b * .66)); ajustarTamano(); e.tamano(innerWidth, innerHeight, 1, 1); esc = e; e.n.motor.U.uExpo.value = expo();
      await Promise.all([e.preparar(f => { a = f; ver(); }), e.traer(zona, camara, f => { b = f; ver(); })]); e.efectos.alCaer = q => sonido.casquillo(q); juego = new Juego(e, entrada, sonido, camara); sonido.visible = (a, b, c, d, f, g) => e.mundo.visible(a, b, c, d, f, g);
    }
    const prep = performance.now(); ajustarTamano(); juego!.empezar(p?.dif ?? ajustes.dif, p); ubicar(); await esc.n.motor.compilar(camara); esc.calentar(camara, juego!.jugador, juego!.arma); barra(1); carga = { fin: performance.now(), ms: performance.now() - ini, prep: performance.now() - prep, mb: (performance.getEntriesByType('resource').slice(n) as PerformanceResourceTiming[]).reduce((s, r) => s + r.encodedBodySize, 0) / 1e6 }; return true;
  } catch (e) {
    console.warn('No se pudo cargar', zona, e); salir(); menu('menu'); texto('#m-datos', `No se pudo cargar (${e instanceof Error ? e.message : e}). Revisa la conexión y vuelve a intentarlo.`); return false;
  } finally { $('#portada').hidden = !!esc; if (!esc) $('#carga').hidden = true; }
}
const volumen = () => sonido.volumen(ajustes.efectos / 100, ajustes.musica / 100); volumen();
function salir() { sonido.alarma(false); esc?.liberar(); esc = null; juego = null; render.setRenderTarget(null); render.renderLists.dispose(); }
/** Pone la cámara en los ojos del jugador. */
function ubicar() { const j = juego!.jugador, m = modo === 'muerte'; camara.position.set(j.p.x, j.p.y + (m ? .3 : j.ojo), j.p.z); camara.rotation.set(j.pitch, j.yaw, m ? .5 : 0); camara.updateMatrixWorld(); }

// ---------- Partida ----------
function reanudar() {
  sonido.menu(false); modo = 'juego'; entrada.limpiar(); $('#menu').hidden = $('#portada').hidden = true; $('#hud').hidden = false; rend.reiniciar(); if (vertical.matches) return menu('pausa');
  if (matchMedia('(pointer:fine)').matches && !navigator.maxTouchPoints) { try { (lienzo.requestPointerLock() as any)?.catch?.(() => {}); } catch { /* solo computadora */ } }
}
/** La pantalla de carga se quita cuando ya se dibujó la partida: antes se alcanzaría a ver el último cuadro de la preparación. */
const destapar = async () => { for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r)); $('#carga').hidden = true; };
async function jugar(p: Partida | null = null) { if (!await entrar(p)) return; juego!.empezar(p?.dif ?? ajustes.dif, p); reanudar(); await destapar(); }
function terminar(m: 'muerte' | 'zarpando') { modo = m; entrada.limpiar(); $('#hud').hidden = true; sonido.alarma(false); if (m === 'muerte') { const n = juego; setTimeout(() => { if (modo === 'muerte' && juego === n) menu('muerte'); }, 1100); } else { guardarPartida(null); sonido.exito(); } }

// ---------- Medición ----------
async function medir(breve = false) {
  salir(); if (!await entrar(null)) return null; const { Medicion } = await import('./final/medicion');
  modo = 'medir'; $('#menu').hidden = $('#portada').hidden = true; $('#medida').hidden = false; $('#carga').hidden = true; $('#medida').classList.remove('lista'); $('#medida-tabla').replaceChildren(); let bloqueo: { release(): Promise<void> } | null = null; try { bloqueo = await (navigator as any).wakeLock?.request('screen'); } catch { /* sin permiso: la pantalla puede apagarse */ }
  const m = medicion = new Medicion(esc!, camara, juego!, carga, breve), r = await m.correr(innerWidth, innerHeight, (t, f) => { texto('#medida p', t); $('#medida i').style.transform = `scaleX(${f})`; }); bloqueo?.release().catch(() => {}); medicion = null;
  if (!r) { $('#medida').hidden = true; salir(); menu('menu'); return null; }
  ajustes.escala = r.escala; guardarAjustes(); ajustarTamano(); $('#medida').classList.add('lista'); texto('#medida p', 'Medición terminada. Copia el resultado y pégalo en el chat.'); ultima = r.texto;
  for (const [a, b] of r.filas) { const t = document.createElement('tr'), x = document.createElement('th'), y = document.createElement('td'); x.textContent = a; y.textContent = b; t.append(x, y); $('#medida-tabla').append(t); } return r;
}
let medicion: { cancelada: boolean } | null = null, ultima = '';

// ---------- Menús ----------
const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
type Boton = [id: string, nombre: string, f: () => void];
function botones(...l: Boton[]) {
  $('#m-botones').replaceChildren(...l.map(([id, n, f], i) => { const b = document.createElement('button'); b.id = id; b.textContent = n; if (!i) b.className = 'principal'; b.addEventListener('click', () => { sonido.activar(); sonido.toca(); if (ajustes.giro) entrada.giro.encender(); f(); }); return b; }));
}
$('#m-dif').replaceChildren(...DIFICULTADES.map((d, i) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.textContent = d.nombre; b.addEventListener('click', () => { sonido.activar(); ajustes.dif = i; guardarAjustes(); verDif(); }); return b; }));
const verDif = () => { document.querySelectorAll('#m-dif button').forEach((b, i) => b.setAttribute('aria-checked', String(i === ajustes.dif))); if (modo === 'menu') texto('#m-datos', DIFICULTADES[ajustes.dif].lema); };
const RANGOS: Record<string, string> = { Fantasma: 'Nadie supo que estuviste ahí.', Sombra: 'Te vieron pasar, pero no llegaron a la alarma.', Agente: 'Hubo ruido, y aun así saliste.', Marejada: 'La estación tardará en olvidarte.' };
/** Objetivos en la pausa y resultados al final: dos columnas, dato corto y texto. */
function ponerLista(l: [string, string][]) {
  $('#m-lista').hidden = !l.length; $('#m-lista').replaceChildren(...l.map(([a, b]) => { const f = document.createElement('li'), x = document.createElement('b'), y = document.createElement('span'); x.textContent = a; y.textContent = b; f.append(x, y); f.classList.toggle('hecho', a === '✓'); return f; }));
}
const AJUSTES: Boton = ['m-ajustes', 'Ajustes', () => { $('#m-panel').hidden = false; $('#m-contenido').hidden = true; }], SALIR: Boton = ['m-salir', 'Menú principal', () => { salir(); menu('menu'); }];
let perdida = false; const vertical = matchMedia('(orientation:portrait) and (max-width:700px)');
function menu(m: 'menu' | 'pausa' | 'muerte' | 'final') {
  modo = m; entrada.limpiar(); document.exitPointerLock?.(); $('#hud').hidden = true; $('#menu').hidden = false; $('#m-panel').hidden = true; $('#m-contenido').hidden = false; $('#portada').hidden = !!esc && m !== 'menu' && !perdida; $('#m-dif').hidden = m !== 'menu' || perdida; $('#menu').className = m;
  if (perdida) {
    texto('#m-titulo', 'Se perdió la imagen'); texto('#m-texto', 'Safari liberó la memoria gráfica del juego. Vuelve a cargarlo para seguir: tu avance está guardado.'); texto('#m-datos', ''); ponerLista([]); botones(['m-recargar', 'Volver a cargar', () => location.reload()]); return;
  }
  const p = leerPartida(), M = juego?.mision; let datos = '', lista: [string, string][] = [];
  if (m === 'menu') {
    texto('#m-titulo', 'Garúa'); texto('#m-texto', 'El consorcio Talasa desvía barcos con una red de balizas falsas. Esta noche, bajo la garúa, Zarcillo entra a la Estación Bajamar para probarlo.');
    botones(...(p ? [['m-seguir', 'Continuar', () => jugar(p)] as Boton] : []), ['m-nueva', p ? 'Misión nueva' : 'Empezar misión', () => jugar()], AJUSTES, ['m-medir', 'Medir rendimiento', () => { medir(); }]); datos = DIFICULTADES[ajustes.dif].lema;
  } else if (m === 'pausa') {
    texto('#m-titulo', 'Pausa'); texto('#m-texto', `Dificultad ${M!.reglas.nombre}, ${reloj(M!.tiempo)} de misión.`); lista = M!.lista().filter(o => !PASOS.includes(o.id)).map(o => [M!.hechos.has(o.id) ? '✓' : '', o.texto]);
    datos = 'Empuja la palanca a fondo hacia adelante para correr. Agachado y en la penumbra tardan más en verte. Apunta a una cámara y mantén el botón para hackearla.'; botones(['m-seguir', 'Seguir', reanudar], ['m-nueva', 'Reiniciar misión', () => jugar()], AJUSTES, SALIR);
  } else if (m === 'muerte') {
    texto('#m-titulo', 'Zarcillo cayó'); texto('#m-texto', 'Vuelves al último punto guardado.'); botones(['m-seguir', 'Reintentar', () => { const q = leerPartida(); if (q) q.muertes++; jugar(q); }], ['m-nueva', 'Reiniciar misión', () => jugar()], AJUSTES, SALIR);
  } else {
    const g = M!; texto('#m-titulo', 'Misión cumplida'); texto('#m-texto', 'El expediente Bajamar va camino a Faro y NEREA quedó muda. A las 02:40 el Aurora pasó de largo.');
    datos = `Rango ${g.rango()}. ${RANGOS[g.rango()]}`; lista = [['Dificultad', g.reglas.nombre], ['Tiempo', reloj(g.tiempo)], ['Veces detectado', String(g.detecciones)], ['Alarmas', String(g.alarmas)], ['Guardias neutralizados', String(g.bajas)], ['Puntería', (g.disparos ? Math.round(100 * g.aciertos / g.disparos) : 0) + ' %'], ['Caídas', String(g.muertes)], ['Fecha', new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })]];
    botones(['m-nueva', 'Jugar de nuevo', () => jugar()], AJUSTES, SALIR);
  }
  texto('#m-datos', datos); ponerLista(lista); verDif(); sonido.menu(m === 'menu' || m === 'final'); if (m === 'pausa' || m === 'muerte') sonido.musica(0, 0);
}
const clic = (s: string, f: () => void) => $(s).addEventListener('click', () => { sonido.activar(); f(); });
clic('#a-volver', () => { $('#m-panel').hidden = true; $('#m-contenido').hidden = false; });
$('#a-licencias').addEventListener('toggle', async () => {
  const p = $('#a-licencias pre'); if (p.textContent) return; p.textContent = 'Cargando…';
  try { const r = await fetch(import.meta.env.BASE_URL + 'licencias.txt'); if (!r.ok) throw r.status; p.textContent = await r.text(); } catch { p.textContent = ''; ($('#a-licencias') as HTMLDetailsElement).open = false; }
});
clic('#medida-copiar', async () => {
  try { await navigator.clipboard.writeText(ultima); texto('#medida-copiar', 'Copiado'); } catch { const t = document.createElement('textarea'); t.value = ultima; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); texto('#medida-copiar', ok ? 'Copiado' : 'No se pudo copiar'); }
  setTimeout(() => texto('#medida-copiar', 'Copiar resultado'), 2500);
});
clic('#medida-salir', () => { if (medicion) medicion.cancelada = true; else { $('#medida').hidden = true; menu('menu'); } });
let tBrillo = 0;
for (const k of ['sens', 'sensmira', 'asist', 'brillo', 'sensgiro', 'efectos', 'musica'] as const) {
  const i = $<HTMLInputElement>('#a-' + k), o = document.querySelector(`label[for=a-${k}] output`)!;
  const ver = () => { o.textContent = ajustes[k] + ' %'; }; i.value = String(ajustes[k]); ver();
  i.addEventListener('input', () => {
    ajustes[k] = +i.value; ver(); guardarAjustes(); if (k === 'efectos' || k === 'musica') { volumen(); if (k === 'efectos') sonido.toca(); } if (k !== 'brillo' || !esc) return;
    // Mientras se mueve el brillo, el fondo del menú se aclara para ver el resultado
    esc.n.motor.U.uExpo.value = expo(); $('#menu').classList.add('viendo'); clearTimeout(tBrillo); tBrillo = window.setTimeout(() => $('#menu').classList.remove('viendo'), 1200);
  });
}
sonido.silencio(ajustes.silencio); $('#a-silencio').parentElement!.hidden = !('audioSession' in navigator);
for (const k of ['invertir', 'debug', 'silencio'] as const) {
  const i = $<HTMLInputElement>('#a-' + k); i.checked = ajustes[k];
  i.addEventListener('change', () => { ajustes[k] = i.checked; guardarAjustes(); if (k === 'silencio') sonido.silencio(i.checked); });
}
// Giroscopio: el permiso de Safari solo aparece dentro de un toque, por eso son botones
const giros = [...document.querySelectorAll<HTMLButtonElement>('#a-giro button')], verGiro = (t = '') => { giros.forEach((b, i) => b.setAttribute('aria-checked', String(i === ajustes.giro))); texto('#a-giro-aviso', t); };
giros.forEach((b, i) => b.addEventListener('click', async () => { ajustes.giro = i; guardarAjustes(); verGiro(); if (!i) entrada.giro.apagar(); else if (!await entrada.giro.encender() && ajustes.giro) { ajustes.giro = 0; guardarAjustes(); verGiro('sin permiso o no disponible aquí'); } })); verGiro();
// El primer toque activa el audio; Safari lo suspende al salir y hay que reanudarlo con otro toque
addEventListener('pointerup', () => sonido.activar());
const pausar = () => { if (modo === 'juego') menu('pausa'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(); if (medicion) medicion.cancelada = true; sonido.pausar(); } });
vertical.addEventListener('change', () => { if (vertical.matches) pausar(); });
// Las texturas no se guardan en memoria después de subirlas: si Safari las suelta, hay que volver a cargar
lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); perdida = true; if (medicion) medicion.cancelada = true; else if (modo !== 'carga') menu('pausa'); });


// ---------- Pantalla ----------
const blanco = new THREE.Vector3(), marcas = [...document.querySelectorAll<HTMLElement>('.marca')]; let listaHud = '';
/** Marcador sujeto a los bordes de la pantalla; a la derecha se queda por encima de los botones para que se lea. */
function marca(e: HTMLElement, o: { x: number; y: number; z: number } | null, salida: boolean) {
  e.hidden = !o; if (!o) return; const j = juego!.jugador; blanco.set(o.x, o.y + .3, o.z).applyMatrix4(camara.matrixWorldInverse); const atras = blanco.z > 0; blanco.applyMatrix4(camara.projectionMatrix); let x = blanco.x, y = blanco.y; if (atras) { x = x > 0 ? -2 : 2; y = -.2; if (blanco.x === 0) x = 2; }
  x = Math.max(-.8, Math.min(.8, x)); y = Math.max(Math.abs(x) > .79 ? -.05 : -.45, Math.min(.62, y)); if (x > .5) y = Math.max(y, .36); e.style.transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - y) / 2 * innerHeight).toFixed(1)}px)`; e.classList.toggle('salida', salida); const t = Math.round(Math.hypot(o.x - j.p.x, o.z - j.p.z)) + ' m', s = e.lastElementChild!; if (s.textContent !== t) s.textContent = t; e.style.opacity = Math.hypot(x, y) < .12 ? '.35' : '1';
}
function hud(dt: number) {
  const est = (s: string) => $(s).style, G = juego!, j = G.jugador, a = G.arma; G.tRadio -= dt; texto('#radio', G.radioTexto); est('#radio').opacity = G.tRadio > 0 ? '1' : '0'; texto('#aviso', G.aviso); { const [a, b = ''] = G.rotulo.split('|'); texto('#rotulo b', a); texto('#rotulo span', b); est('#rotulo').opacity = G.tRotulo > 0 ? '1' : '0'; } est('#aviso').opacity = G.tAviso > 0 ? '1' : '0';
  est('#acierto').opacity = G.tAcierto > 0 ? '1' : '0'; est('#amenaza').opacity = String(G.tDano); est('#amenaza').transform = `rotate(${-G.dirDano}rad)`; est('#vida i').transform = `scaleX(${j.vida / 100})`; $('#vida').classList.toggle('baja', j.vida < 35);
  texto('#balas small', FICHAS[a.actual].nombre); texto('#balas b', a.recargando > 0 && !a.ficha.sueltos ? '··' : String(a.carga[a.actual])); texto('#balas span', String(a.reserva[a.actual])); $('#b-arma').hidden = a.tiene.size < 2;
  est('#mira').opacity = String((1 - a.mira) * (1 - a.lapa)); $('#mira').classList.toggle('enemigo', G.asistido); est('#mira').setProperty('--a', (4 + a.dispersion(j.vel, j.agachado) * 700).toFixed(1) + 'px'); $('#b-apuntar').classList.toggle('activo', entrada.apuntar); $('#b-agachar').classList.toggle('activo', j.agachado);
  const d = G.deteccion, visto = G.visto, busca = G.buscado; est('#deteccion').opacity = d > .02 ? '1' : '0'; est('#deteccion i').transform = `scaleX(${d})`; $('#deteccion').classList.toggle('visto', visto); texto('#deteccion span', visto ? 'Te vieron' : busca ? 'Te buscan' : d > .4 ? 'Sospecha' : '');
  $('#alarma').hidden = G.alarma <= 0; if (G.alarma > 0) texto('#alarma span', Math.ceil(G.alarma) + ' s');
  const m = G.marcas(), s = G.salida(), t = s && !m.length ? (G.esperando ? 'Preparando la siguiente zona…' : 'Pasa a la siguiente zona') : m.slice(0, 3).map(o => o.texto).join('|'); if (t !== listaHud) { listaHud = t; $('#objetivo ul').replaceChildren(...t.split('|').map(x => { const l = document.createElement('li'); l.textContent = x; return l; })); }
  marcas.forEach((e, i) => marca(e, i < m.length ? m[i] : i === 0 && s ? s : null, !m.length));
  const ac = G.accion, b = $('#b-usar'); b.hidden = !ac; if (ac) { texto('#b-usar span', ac.nombre); $('#b-usar i').style.transform = `scaleX(${G.avanceUso})`; }
}
/** Borde rojo: golpe reciente o vida baja. */
const heridas = () => { const G = juego!; return Math.max(G.tDano * .8, G.jugador.vida < 35 && G.jugador.vida > 0 ? .3 + .12 * Math.sin(G.latido * 6) : 0); };

// ---------- Bucle ----------
let previo = performance.now();
function cuadro(ahora: number) {
  requestAnimationFrame(cuadro); const ini = performance.now(), dt = Math.min(.1, (ahora - previo) / 1000 || .016); previo = ahora; if (entrada.pulso('pausa')) pausar();
  const ver = (debugPorUrl || ajustes.debug) && !!juego && modo !== 'medir' && modo !== 'carga'; $('#depuracion').hidden = !ver || !$('#menu').hidden; if (!esc || !juego || modo === 'carga' || modo === 'medir' || modo === 'menu') return; const G = juego, j = G.jugador;
  if (modo === 'juego' && pruebas.pasos) { for (let i = 0; i < pruebas.pasos && !G.fin; i++) { pruebas.alPaso?.(); if ((modo as Modo) !== 'juego') break; G.simular(.033, entrada.mirada(entrada.apuntar)); G.puertas(.033); ubicar(); } if (G.fin) terminar(G.fin); }
  else if (modo === 'juego') { const mira = entrada.mirada(entrada.apuntar), n = Math.ceil(dt / .034); for (let i = 0; i < n && !G.fin; i++) G.simular(dt / n, i ? { x: 0, y: 0 } : mira); if (G.fin) terminar(G.fin); }
  if (modo === 'zarpando') { if (G.zarpar(dt, camara)) menu('final'); } else if (modo !== 'final') ubicar(); if (modo !== 'pausa' && modo !== 'final') G.puertas(dt);
  const fov = 52 - G.arma.mira * G.arma.ficha.zoom; if (Math.abs(camara.fov - fov) > .05) { camara.fov = fov; camara.updateProjectionMatrix(); } sonido.oyente(j.p.x, j.p.y + 1.6, j.p.z, j.yaw); sonido.enLugar(esc.n.actual.d.id); camara.updateMatrixWorld(); if (modo !== 'pausa') G.tDano = Math.max(0, G.tDano - dt); if (modo === 'juego') hud(dt);
  render.info.reset(); esc.dibujar({ dt, t: ahora / 1000, cam: camara, jugador: j, arma: G.arma, conArma: modo === 'juego' || modo === 'pausa', mover: modo !== 'pausa', dano: heridas() }); rend.llamadas = render.info.render.calls; rend.triangulos = render.info.render.triangles; rend.cpu += (performance.now() - ini - rend.cpu) * .05;
  if (rend.cuadro(ahora) && !pruebas.congelarEscala) esc.escala(rend.escala);
  if (ver) rend.mostrar(ahora, `zona ${G.zona}${esc.n.cargando ? ' (cargando otra)' : ''}  sala ${esc.n.actual.d.id}\nx ${j.p.x.toFixed(1)}  y ${j.p.y.toFixed(1)}  z ${j.p.z.toFixed(1)}  guardias ${G.guardias.filter(g => g.vivo).length}  penumbra ${j.sombra.toFixed(2)}`, esc.memoria());
}

// ---------- Acceso para las pruebas automáticas, solo en modo de depuración ----------
/** `pasos` adelanta varios pasos de simulación por cuadro y `alPaso` corre antes de cada uno: así un jugador automático recorre la misión entera en poco tiempo. */
const pruebas = { congelarEscala: false, pasos: 0, alPaso: null as (() => void) | null };
if (debugPorUrl) (window as any).__garua = {
  pruebas, largo, entrada, ajustes, camara, rend, render, medir, entrar, jugar, salir, menu, leerPartida, get esc() { return esc; }, get carga() { return carga; }, sonido, get juego() { return juego; }, get jugador() { return juego?.jugador; }, get nav() { return esc?.nav; },
  get estado() { const G = juego; return { modo, zona: G?.zona, zonas: esc ? [...esc.n.zonas].filter(z => esc!.tiene(z)) : [], sala: esc?.n.actual.d.id, hechos: G ? [...G.mision.hechos] : [], vida: G?.jugador.vida, alarma: G?.alarma, deteccion: G?.deteccion, visto: G?.visto, llamadas: rend.llamadas, triangulos: rend.triangulos, fps: rend.fps(), cpu: rend.cpu, tiempo: G?.mision.tiempo, disparos: G?.mision.disparos, bajas: G?.mision.bajas, alarmas: G?.mision.alarmas, guardias: G?.guardias.map(g => ({ id: g.id, e: g.estado, x: g.p.x, z: g.p.z })), memoria: esc?.memoria() }; },
};

ajustarTamano(); menu('menu'); requestAnimationFrame(cuadro);
