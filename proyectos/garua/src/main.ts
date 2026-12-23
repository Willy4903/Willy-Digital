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
import { FICHAS, ORDEN_ARMAS, type IdArma } from './arsenal';
import { silueta } from './siluetas';
import { alCambiar, accionesDe, tecla, teclas, type Accion } from './teclas';
import { Consejos, conTeclas } from './consejos';
import { LEYENDA, PARTES, contenido, type Parte } from './manual';
import { cancelar as cancelarTecla } from './panel-teclas';
import { acomodar, mover } from './tactil';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const texto = (s: string, t: string) => { const e = $(s); if (e.textContent !== t) e.textContent = t; };
type Modo = 'menu' | 'carga' | 'juego' | 'pausa' | 'mapa' | 'muerte' | 'final' | 'zarpando' | 'medir';

// ---------- Base ----------
const lienzo = $<HTMLCanvasElement>('#lienzo');
// Sin suavizado ni profundidad en el lienzo: el motor dibuja en sus propios búferes
const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
render.autoClear = false; render.info.autoReset = false;
const camara = new THREE.PerspectiveCamera(52, 1, 0.06, 420); camara.rotation.order = 'YXZ';
const sonido = new Sonido(), rend = new Rendimiento(render); let modo: Modo = 'menu', esc: Escena | null = null, juego: Juego | null = null, carga = { ms: 0, prep: 0, mb: 0, fin: 0 };
const entrada = new Entrada(() => modo === 'juego'), expo = () => 1.65 * ajustes.brillo / 100;

/** Se activa sola si el equipo no llega ni con la resolución más baja: sin suavizado de bordes ni reflejos en el piso. */
let ligera = false;
function ajustarTamano() {
  const w = innerWidth, h = innerHeight; camara.aspect = w / h; camara.updateProjectionMatrix(); medirMapa(); if (!esc) return; const lig = ajustes.calidad === 2 || ajustes.calidad === 0 && ligera, op = esc.n.motor.op; op.msaa = lig ? 0 : 4; op.reflejo = !lig;
  // En una pantalla de computadora hay hasta diez veces más píxeles que en el teléfono: se limita el máximo, se parte más abajo y se permite bajar de 1
  const n = w * h, max = Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(3.7e6 / n))), techo = ajustes.escala ? Math.min(max, ajustes.escala) : max; esc.tamano(w, h, max, techo); rend.configurar(techo, Math.min(techo, Math.sqrt(2.1e6 / n)), Math.min(1, Math.sqrt((lig ? 3.3e5 : 6.5e5) / n))); esc.escala(rend.escala);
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
    if (p?.arma.actual && p.arma.actual !== 'vencejo') await esc.arma3d.traer(p.arma.actual, esc.personajes);   // sigue con el arma que tenía en la mano
    const prep = performance.now(); ajustarTamano(); juego!.empezar(p?.dif ?? ajustes.dif, p); ubicar(); await esc.n.motor.compilar(camara); esc.calentar(camara, juego!.jugador, juego!.arma); barra(1); carga = { fin: performance.now(), ms: performance.now() - ini, prep: performance.now() - prep, mb: (performance.getEntriesByType('resource').slice(n) as PerformanceResourceTiming[]).reduce((s, r) => s + r.encodedBodySize, 0) / 1e6 }; return true;
  } catch (e) {
    console.warn('No se pudo cargar', zona, e); salir(); menu('menu'); texto('#m-datos', `No se pudo cargar (${e instanceof Error ? e.message : e}). Revisa la conexión y vuelve a intentarlo.`); return false;
  } finally { $('#portada').hidden = !!esc; if (!esc) $('#carga').hidden = true; }
}
const volumen = () => sonido.volumen(ajustes.efectos / 100, ajustes.musica / 100); volumen();
function salir() { entrada.soltar(); sonido.alarma(false); esc?.liberar(); esc = null; juego = null; render.setRenderTarget(null); render.renderLists.dispose(); }
/** Pone la cámara en los ojos del jugador. */
function ubicar() { const j = juego!.jugador, m = modo === 'muerte'; camara.position.set(j.p.x, j.p.y + (m ? .3 : j.ojo), j.p.z); camara.rotation.set(j.pitch, j.yaw, m ? .5 : 0); camara.updateMatrixWorld(); }

// ---------- Partida ----------
/** De dónde se abrió el mapa o el manual: al cerrarlos se vuelve ahí. */
let desdeJuego = false; const consejos = new Consejos();
function reanudar() {
  desdeJuego = false; sonido.menu(false); modo = 'juego'; entrada.limpiar(); cerrarHojas(); $('#menu').hidden = $('#portada').hidden = $('#plano').hidden = true; $('#hud').hidden = false; rend.reiniciar(); medirMapa(); if (vertical.matches) return menu('pausa'); entrada.tomar(true);
}
/** La pantalla de carga se quita cuando ya se dibujó la partida: antes se alcanzaría a ver el último cuadro de la preparación. */
const destapar = async () => { for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r)); $('#carga').hidden = true; };
async function jugar(p: Partida | null = null) { if (!await entrar(p)) return; juego!.empezar(p?.dif ?? ajustes.dif, p); consejos.reiniciar(); reanudar(); await destapar(); }
function terminar(m: 'muerte' | 'zarpando') { modo = m; entrada.limpiar(); entrada.soltar(); $('#hud').hidden = true; sonido.alarma(false); if (m === 'muerte') { const n = juego; setTimeout(() => { if (modo === 'muerte' && juego === n) menu('muerte'); }, 1100); } else { guardarPartida(null); sonido.exito(); } }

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
  $('#m-botones').replaceChildren(...l.map(([id, n, f], i) => { const b = document.createElement('button'); b.id = id; b.textContent = n; if (!i) b.className = 'principal'; b.addEventListener('click', () => { sonido.activar(); sonido.toca(); if (ajustes.giro && entrada.modo === 'tactil') entrada.giro.encender(); f(); }); return b; })); if (entrada.modo === 'raton' && document.hasFocus()) $('#m-botones button').focus({ preventScroll: true });
}
$('#m-dif').replaceChildren(...DIFICULTADES.map((d, i) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.textContent = d.nombre; b.addEventListener('click', () => { sonido.activar(); ajustes.dif = i; guardarAjustes(); verDif(); }); return b; }));
const verDif = () => { document.querySelectorAll('#m-dif button').forEach((b, i) => b.setAttribute('aria-checked', String(i === ajustes.dif))); if (modo === 'menu') texto('#m-datos', DIFICULTADES[ajustes.dif].lema); };
const RANGOS: Record<string, string> = { Fantasma: 'Nadie supo que estuviste ahí.', Sombra: 'Te vieron pasar, pero no llegaron a la alarma.', Agente: 'Hubo ruido, y aun así saliste.', Marejada: 'La estación tardará en olvidarte.' };
/** Objetivos en la pausa y resultados al final: dos columnas, dato corto y texto. */
function ponerLista(l: [string, string][]) {
  $('#m-lista').hidden = !l.length; $('#m-lista').replaceChildren(...l.map(([a, b]) => { const f = document.createElement('li'), x = document.createElement('b'), y = document.createElement('span'); x.textContent = a; y.textContent = b; f.append(x, y); f.classList.toggle('hecho', a === '✓'); return f; }));
}
// ---------- Hojas: ajustes y manual ----------
let parteManual: Parte | null = null; const ahora = () => performance.now();
function cerrarHojas() { cancelarTecla(); $('#m-panel').hidden = $('#m-manual').hidden = true; $('#m-contenido').hidden = false; }
function hoja(id: '#m-panel' | '#m-manual') { $('#m-panel').hidden = id !== '#m-panel'; $('#m-manual').hidden = id !== '#m-manual'; $('#m-contenido').hidden = true; $('#menu').scrollTop = 0; }
/** Pestañas de los ajustes. La segunda es de teclas o de botones, según con qué se juegue. */
const partes = [...document.querySelectorAll<HTMLElement>('#a-partes button')], secciones = [...document.querySelectorAll<HTMLElement>('#m-panel section')].filter(x => x.parentElement!.id === 'm-panel');
function verParte(n: number) { cancelarTecla(); partes.forEach((b, i) => b.setAttribute('aria-selected', String(i === n))); secciones.forEach((x, i) => { x.hidden = i !== n; }); }
partes.forEach((b, i) => b.addEventListener('click', () => { sonido.toca(); verParte(i); $('#menu').scrollTop = 0; })); verParte(0);
$('#man-partes').replaceChildren(...PARTES.map(([id, n]) => { const b = document.createElement('button'); b.setAttribute('role', 'tab'); b.textContent = n; b.dataset.p = id; b.addEventListener('click', () => { sonido.toca(); verManual(id); }); return b; }));
function verManual(p: Parte = parteManual ?? entrada.modo) { parteManual = p; document.querySelectorAll<HTMLElement>('#man-partes button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.p === p))); $('#man-cuerpo').innerHTML = contenido(p, entrada.modo); $('#menu').scrollTop = 0; }
/** Abre el manual en la pestaña de lo que se está usando. */
function manual(p?: Parte) { hoja('#m-manual'); parteManual = null; verManual(p ?? entrada.modo); }
const cerrarHoja = () => { if (desdeJuego) reanudar(); else cerrarHojas(); };
const AJUSTES: Boton = ['m-ajustes', 'Ajustes', () => hoja('#m-panel')], MANUAL: Boton = ['m-manual-abrir', 'Manual', () => manual()], MAPA: Boton = ['m-mapa', 'Mapa', () => abrirMapa()], SALIR: Boton = ['m-salir', 'Menú principal', () => { salir(); menu('menu'); }];
let perdida = false; const vertical = matchMedia('(orientation:portrait) and (max-width:700px)');
function menu(m: 'menu' | 'pausa' | 'muerte' | 'final') {
  modo = m; desdeJuego = false; entrada.limpiar(); entrada.soltar(); $('#hud').hidden = $('#plano').hidden = $('#empieza').hidden = true; $('#menu').hidden = false; cerrarHojas(); $('#portada').hidden = !!esc && m !== 'menu' && !perdida; $('#m-dif').hidden = m !== 'menu' || perdida; $('#menu').className = m;
  if (perdida) {
    texto('#m-titulo', 'Se perdió la imagen'); texto('#m-texto', 'Safari liberó la memoria gráfica del juego. Vuelve a cargarlo para seguir: tu avance está guardado.'); texto('#m-datos', ''); ponerLista([]); botones(['m-recargar', 'Volver a cargar', () => location.reload()]); return;
  }
  const p = leerPartida(), M = juego?.mision; let datos = '', lista: [string, string][] = [];
  if (m === 'menu') {
    texto('#m-titulo', 'Garúa'); texto('#m-texto', 'El consorcio Talasa desvía barcos con una red de balizas falsas. Esta noche, bajo la garúa, Zarcillo entra a la Estación Bajamar para probarlo.');
    botones(...(p ? [['m-seguir', 'Continuar', () => jugar(p)] as Boton] : []), ['m-nueva', p ? 'Misión nueva' : 'Empezar misión', () => jugar()], MANUAL, AJUSTES, ['m-medir', 'Medir rendimiento', () => { medir(); }]); datos = DIFICULTADES[ajustes.dif].lema;
  } else if (m === 'pausa') {
    texto('#m-titulo', 'Pausa'); texto('#m-texto', `Dificultad ${M!.reglas.nombre}, ${reloj(M!.tiempo)} de misión.`); lista = M!.lista().filter(o => !PASOS.includes(o.id)).map(o => [M!.hechos.has(o.id) ? '✓' : '', o.texto]);
    botones(['m-seguir', 'Seguir', reanudar], MAPA, MANUAL, AJUSTES, ['m-nueva', 'Reiniciar misión', () => jugar()], SALIR);
  } else if (m === 'muerte') {
    texto('#m-titulo', 'Zarcillo cayó'); texto('#m-texto', 'Vuelves al último punto guardado.'); botones(['m-seguir', 'Reintentar', () => { const q = leerPartida(); if (q) q.muertes++; jugar(q); }], ['m-nueva', 'Reiniciar misión', () => jugar()], MANUAL, AJUSTES, SALIR);
  } else {
    const g = M!; texto('#m-titulo', 'Misión cumplida'); texto('#m-texto', 'El expediente Bajamar va camino a Faro y NEREA quedó muda. A las 02:40 el Aurora pasó de largo.');
    datos = `Rango ${g.rango()}. ${RANGOS[g.rango()]}`; lista = [['Dificultad', g.reglas.nombre], ['Tiempo', reloj(g.tiempo)], ['Veces detectado', String(g.detecciones)], ['Alarmas', String(g.alarmas)], ['Guardias neutralizados', String(g.bajas)], ['Puntería', (g.disparos ? Math.round(100 * g.aciertos / g.disparos) : 0) + ' %'], ['Caídas', String(g.muertes)], ['Fecha', new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })]];
    botones(['m-nueva', 'Jugar de nuevo', () => jugar()], AJUSTES, SALIR);
  }
  texto('#m-datos', datos); ponerLista(lista); verDif(); sonido.menu(m === 'menu' || m === 'final'); if (m === 'pausa' || m === 'muerte') sonido.musica(0, 0);
}
const clic = (s: string, f: () => void) => $(s).addEventListener('click', () => { sonido.activar(); f(); });
clic('#a-volver', cerrarHoja); clic('#man-volver', cerrarHoja);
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
for (const k of ['sens', 'sensraton', 'sensmira', 'sensvisor', 'asist', 'brillo', 'sensgiro', 'efectos', 'musica', 'vision'] as const) {
  const i = $<HTMLInputElement>('#a-' + k), o = document.querySelector(`label[for=a-${k}] output`)!;
  const ver = () => { o.textContent = ajustes[k] + (k === 'vision' ? '°' : ' %'); }; i.value = String(ajustes[k]); ver();
  i.addEventListener('input', () => {
    ajustes[k] = +i.value; ver(); guardarAjustes(); if (k === 'efectos' || k === 'musica') { volumen(); if (k === 'efectos') sonido.toca(); } if (k !== 'brillo' || !esc) return;
    // Mientras se mueve el brillo, el fondo del menú se aclara para ver el resultado
    esc.n.motor.U.uExpo.value = expo(); $('#menu').classList.add('viendo'); clearTimeout(tBrillo); tBrillo = window.setTimeout(() => $('#menu').classList.remove('viendo'), 1200);
  });
}
sonido.silencio(ajustes.silencio); $('#a-silencio').parentElement!.hidden = !('audioSession' in navigator);
for (const k of ['invertir', 'debug', 'silencio', 'consejos', 'mapa', 'ruta'] as const) {
  const i = $<HTMLInputElement>('#a-' + k); i.checked = ajustes[k];
  i.addEventListener('change', () => { ajustes[k] = i.checked; if (k === 'consejos' && i.checked) ajustes.vistos = []; guardarAjustes(); if (k === 'silencio') sonido.silencio(i.checked); if (k === 'mapa') medirMapa(); });
}
// Grupos de dos o tres opciones
const elige = (id: string, valor: () => number, pon: (n: number) => void) => { const l = [...document.querySelectorAll<HTMLButtonElement>(id + ' button')], ver = () => l.forEach((b, i) => b.setAttribute('aria-checked', String(i === valor()))); l.forEach((b, i) => b.addEventListener('click', () => { pon(i); guardarAjustes(); ver(); })); ver(); };
elige('#a-mantener', () => +!ajustes.mantener, n => { ajustes.mantener = !n; }); elige('#a-manteneragachado', () => +!ajustes.manteneragachado, n => { ajustes.manteneragachado = !n; }); elige('#a-calidad', () => ajustes.calidad, n => { ajustes.calidad = n; ligera = false; ajustarTamano(); });
{ const c = $('#a-completa'), d = document; $('#a-completa-caja').hidden = !d.fullscreenEnabled; const ver = () => { c.textContent = d.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'; }; ver(); d.addEventListener('fullscreenchange', ver); c.addEventListener('click', () => { (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); }); }
// Botones táctiles
{ const t = $<HTMLInputElement>('#a-tam'), o = document.querySelector('label[for=a-tam] output')!, z = $<HTMLInputElement>('#a-zurdo'), B = ajustes.botones, ver = () => { o.textContent = B.tam + ' %'; acomodar(); }; t.value = String(B.tam); z.checked = B.zurdo; ver(); t.addEventListener('input', () => { B.tam = +t.value; guardarAjustes(); ver(); }); z.addEventListener('change', () => { B.zurdo = z.checked; B.pos = {}; guardarAjustes(); ver(); }); clic('#a-mover', () => { $('#menu').hidden = true; mover(() => { $('#menu').hidden = false; }); }); }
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


// ---------- Mapa ----------
const mapa = $<HTMLCanvasElement>('#mapa'), dibujo = $<HTMLCanvasElement>('#p-dibujo canvas'), DPR = () => Math.min(2, devicePixelRatio || 1); let ladoMapa = 0, tMapa = 0, todaEstacion = false, pintar: typeof import('./guia').pintarMapa | null = null, proporcion: typeof import('./guia').proporcion | null = null;
import('./guia').then(g => { pintar = g.pintarMapa; proporcion = g.proporcion; });
function medirMapa() { mapa.hidden = !ajustes.mapa; ladoMapa = mapa.clientWidth; const n = Math.round(ladoMapa * DPR()); if (n && mapa.width !== n) mapa.width = mapa.height = n; tMapa = 0; if (modo === 'mapa') medirPlano(); }
function medirPlano() { const c = $('#p-dibujo'), G = juego; if (!G || !proporcion) return; const r = proporcion(G.zona, todaEstacion), w = Math.min(c.clientWidth, c.clientHeight * r), h = w / r; dibujo.style.width = w + 'px'; dibujo.style.height = h + 'px'; dibujo.width = Math.round(w * DPR()); dibujo.height = Math.round(h * DPR()); }
const vistasPlano = [...document.querySelectorAll<HTMLButtonElement>('#p-vista button')], verPlano = (t: boolean) => { todaEstacion = t; vistasPlano.forEach((b, i) => b.setAttribute('aria-checked', String(!!i === t))); medirPlano(); }; vistasPlano.forEach((b, i) => b.addEventListener('click', () => { sonido.toca(); verPlano(!!i); }));
$('#p-leyenda').innerHTML = LEYENDA.map(([d, t, c]) => `<li>${d}<span>${c ?? t}</span></li>`).join('');
/** Objetivos de la zona: los pendientes se pueden tocar para que la ruta lleve ahí. */
function listaPlano() {
  const G = juego!, M = G.mision, vivos = new Set(G.marcas().map(o => o.id)); $('#p-lista').replaceChildren(...M.lista().filter(o => o.zona === G.zona).map(o => {
    const f = document.createElement('li'), b = document.createElement('b'), hecho = M.hechos.has(o.id), libre = vivos.has(o.id); f.className = hecho ? 'hecho' : G.guia.meta?.id === o.id ? 'sigue' : ''; if (hecho) b.textContent = '✓'; f.append(b);
    if (libre && !hecho) { const q = document.createElement('button'); q.textContent = o.texto; q.addEventListener('click', () => { G.guia.elegido = o.id; G.guia.rehacer(); sonido.toca(); listaPlano(); }); f.append(q); } else { const t = document.createElement('span'); t.textContent = o.texto; f.append(t); } return f;
  }), ...(G.guia.meta?.id === 'salida' ? [(() => { const f = document.createElement('li'); f.className = 'sigue'; f.append(document.createElement('b'), Object.assign(document.createElement('span'), { textContent: G.guia.meta!.texto })); return f; })()] : []));
}
/** Mapa completo: la misión queda en pausa mientras se mira. */
function abrirMapa() { if (!juego) return; desdeJuego ||= modo === 'juego'; modo = 'mapa'; entrada.limpiar(); entrada.soltar(); sonido.musica(0, 0); $('#hud').hidden = $('#menu').hidden = $('#empieza').hidden = true; $('#plano').hidden = false; juego.guia.rehacer(); verPlano(todaEstacion); listaPlano(); tMapa = 0; }
const cerrarMapa = () => { $('#plano').hidden = true; if (desdeJuego) reanudar(); else menu('pausa'); }; clic('#p-volver', cerrarMapa);

// ---------- Teclas fuera de la partida ----------
let tPausa = 0;
entrada.alPerder = () => { tPausa = ahora(); pausar(); };
entrada.alTeclear = c => {
  const esc = c === 'Escape', a = accionesDe(c), es = (x: Accion) => a.includes(x); if (esc && ahora() - tPausa < 350) return true; if (modo === 'mapa') { if (esc || es('mapa') || es('pausa')) { cerrarMapa(); return true; } return false; }
  if ($('#menu').hidden || modo === 'carga') return false; const enManual = !$('#m-manual').hidden, enPanel = !$('#m-panel').hidden;
  if (enManual || enPanel) { if (esc || enManual && es('manual')) { cerrarHoja(); return true; } return false; } if (es('manual')) { manual(); return true; } if (modo !== 'pausa' || perdida) return false; if (esc || es('pausa')) { reanudar(); return true; } if (es('mapa')) { abrirMapa(); return true; } return false;
};
/** Textos que dependen de con qué se juega o de las teclas elegidas. */
function rotular() {
  $('#atajos').innerHTML = conTeclas('{mapa}|{manual}|{pausa}').split('|').map((t, i) => `<span>${t}${['Mapa', 'Manual', 'Pausa'][i]}</span>`).join(''); texto('#b-usar kbd', tecla('usar')); $('#a-parte-teclas').textContent = entrada.modo === 'raton' ? 'Teclas' : 'Botones'; texto('#girar p', entrada.modo === 'raton' ? 'Ensancha la ventana para jugar' : 'Gira el teléfono a horizontal');
  $('#empieza ul').innerHTML = ([['{adelante}{izquierda}{atras}{derecha}', 'Caminar'], ['<kbd>Ratón</kbd>', 'Mirar'], ['{fuego}', 'Disparar o atacar'], ['{apuntar}', 'Apuntar, o visor'], ['{correr}', 'Correr'], ['{agachar}', 'Agacharse'], ['{recargar}', 'Recargar'], ['{golpe}', 'Cuchillada rápida'], ['<kbd>1</kbd> a <kbd>5</kbd>', 'Cambiar de arma, o la rueda'], ['{usar}', 'Usar y hackear (mantener)']] as const).map(([t, d]) => `<li><span>${t.startsWith('<') ? t : conTeclas(t)}</span><span>${d}</span></li>`).join(''); $('#empieza p').innerHTML = conTeclas('{mapa} abre el mapa y {manual} el manual completo. Las teclas se cambian en Ajustes.');
  if (!$('#m-manual').hidden && parteManual) verManual(parteManual); medirMapa();
}
entrada.alCambiarModo = rotular; alCambiar.add(rotular);

// ---------- Pantalla ----------
const blanco = new THREE.Vector3(), marcas = [...document.querySelectorAll<HTMLElement>('.marca')];
/** Marcador sujeto a los bordes de la pantalla; con botones táctiles, a la derecha se queda por encima de ellos para que se lea. */
function marca(e: HTMLElement, o: { x: number; y: number; z: number } | null, salida: boolean, principal: boolean) {
  e.hidden = !o; if (!o) return; const j = juego!.jugador; blanco.set(o.x, o.y + .3, o.z).applyMatrix4(camara.matrixWorldInverse); const atras = blanco.z > 0; blanco.applyMatrix4(camara.projectionMatrix); let x = blanco.x, y = blanco.y; if (atras) { x = x > 0 ? -2 : 2; y = -.2; if (blanco.x === 0) x = 2; }
  x = Math.max(-.8, Math.min(.8, x)); y = Math.max(Math.abs(x) > .79 ? -.05 : -.45, Math.min(.62, y)); if (entrada.modo === 'tactil' && (ajustes.botones.zurdo ? x < -.5 : x > .5)) y = Math.max(y, .36); e.style.transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - y) / 2 * innerHeight).toFixed(1)}px)`; e.classList.toggle('salida', salida); e.classList.toggle('principal', principal); const t = Math.round(Math.hypot(o.x - j.p.x, o.z - j.p.z)) + ' m', s = e.lastElementChild!; if (s.textContent !== t) s.textContent = t; e.style.opacity = Math.hypot(x, y) < .12 ? '.35' : principal ? '1' : '.7';
}
// Barra de armas: con ratón está siempre a la vista; con el dedo se abre desde «Arma» y se cierra sola
const barra = $('#armas'); let tBarra = 0, claveArmas = '';
for (const a of ORDEN_ARMAS) { const b = document.createElement('button'); b.dataset.a = a; b.setAttribute('aria-label', FICHAS[a].nombre); b.innerHTML = `<small>${FICHAS[a].ranura}</small>${silueta(a)}<span></span>`; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); entrada.pedida = a; tBarra = .25; }); barra.append(b); }
$('#b-arma').addEventListener('pointerdown', e => { e.preventDefault(); if (modo !== 'juego') return; tBarra = barra.classList.contains('abierta') ? 0 : 4; });
function armas(dt: number) {
  tBarra -= dt; barra.classList.toggle('abierta', tBarra > 0); const A = juego!.arma, k = ORDEN_ARMAS.map(a => A.puede(a) ? (a === A.elegida ? '*' : '') + (FICHAS[a].blanca ? '' : A.carga[a] + A.reserva[a]) : '-').join() + '|' + ORDEN_ARMAS.map(a => +A.tiene.has(a)).join(''); if (k === claveArmas) return; claveArmas = k;
  for (const b of barra.children as Iterable<HTMLElement> & HTMLCollection) { const e = b as HTMLElement, a = e.dataset.a as IdArma, n = A.carga[a] + A.reserva[a], f = FICHAS[a]; e.hidden = !A.tiene.has(a) || !!f.blanca && entrada.modo === 'raton' && a === 'colibri' && A.tiene.has('hacha') && A.elegida === 'hacha' || a === 'hacha' && entrada.modo === 'raton' && A.elegida !== 'hacha' && A.tiene.has('hacha') && A.elegida === 'colibri'; e.classList.toggle('puesta', a === A.elegida); e.classList.toggle('sin', !A.puede(a) || !f.blanca && !n); e.lastElementChild!.textContent = f.blanca ? '' : String(n); }
  $('#b-arma span').innerHTML = silueta(A.elegida);
}
// Retícula del visor: cruz fina con divisiones
$('#v-fina').innerHTML = '<path d="' + ['M-24 0H-2.4M2.4 0H24M0-24V-2.4M0 2.4V24', ...[6, 12, 18].flatMap(n => [`M${n}-1.6V1.6M-${n}-1.6V1.6M-1.6 ${n}H1.6M-1.6-${n}H1.6`]), ...[3, 9, 15, 21].map(n => `M${n}-.8V.8M-${n}-.8V.8M-.8 ${n}H.8`)].join('') + '"/>'; let tTele = 0;
function visor(dt: number) {
  const G = juego!, A = G.arma, l = A.lente, v = $('#visor'), on = l > .55; v.style.opacity = on ? Math.min(1, (l - .55) * 4).toFixed(2) : '0'; $('#b-aumento').hidden = !on; if (!on) return; v.classList.toggle('enemigo', G.asistido); texto('#v-datos b', '×' + A.aumento); texto('#b-aumento', '×' + (A.ficha.visor![1 - A.nivel])); if ((tTele -= dt) <= 0) { tTele = .2; const d = G.telemetro(); texto('#v-datos span', isFinite(d) ? Math.round(d) + ' m' : '—'); } const a = G.aliento; $('#v-aire').style.opacity = a < .97 ? '1' : '0'; $('#v-aire i').style.transform = `scaleX(${a.toFixed(3)})`;
}
function hud(dt: number) {
  const est = (s: string) => $(s).style, G = juego!, j = G.jugador, a = G.arma, blanca = !!a.ficha.blanca, raton = entrada.modo === 'raton'; G.tRadio -= dt; texto('#radio', G.radioTexto); est('#radio').opacity = G.tRadio > 0 ? '1' : '0'; texto('#aviso', G.aviso); { const [a, b = ''] = G.rotulo.split('|'); texto('#rotulo b', a); texto('#rotulo span', b); est('#rotulo').opacity = G.tRotulo > 0 ? '1' : '0'; } est('#aviso').opacity = G.tAviso > 0 ? '1' : '0';
  est('#acierto').opacity = G.tAcierto > 0 ? '1' : '0'; est('#amenaza').opacity = String(G.tDano); est('#amenaza').transform = `rotate(${-G.dirDano}rad)`; est('#vida i').transform = `scaleX(${j.vida / 100})`; $('#vida').classList.toggle('baja', j.vida < 35);
  texto('#balas small', FICHAS[a.actual].nombre); texto('#balas b', blanca ? '' : a.recargando > 0 && !a.ficha.sueltos ? '··' : String(a.carga[a.actual])); texto('#balas span', blanca ? '' : String(a.reserva[a.actual])); armas(dt); visor(dt);
  est('#mira').opacity = String(a.lente > .3 || a.ficha.visor && a.mira > .2 ? 0 : (1 - a.mira) * (1 - a.lapa)); $('#mira').classList.toggle('enemigo', G.asistido); est('#mira').setProperty('--a', (4 + a.dispersion(j.vel, j.agachado) * Math.max(700, innerHeight)).toFixed(1) + 'px'); $('#b-apuntar').classList.toggle('activo', entrada.apuntar); $('#b-agachar').classList.toggle('activo', j.agachado);
  const d = G.deteccion, visto = G.visto, busca = G.buscado; est('#deteccion').opacity = d > .02 ? '1' : '0'; est('#deteccion i').transform = `scaleX(${d})`; $('#deteccion').classList.toggle('visto', visto); texto('#deteccion span', visto ? 'Te vieron' : busca ? 'Te buscan' : d > .4 ? 'Sospecha' : '');
  $('#alarma').hidden = G.alarma <= 0; if (G.alarma > 0) texto('#alarma span', Math.ceil(G.alarma) + ' s');
  // Objetivo que se sigue: el mismo en el texto, en el mapa y en el marcador lleno
  const U = G.guia, meta = U.meta, s = G.salida(), m = G.marcas(); if (meta) m.sort((a, b) => +(b.id === meta.id) - +(a.id === meta.id)); texto('#objetivo b', meta?.texto ?? ''); texto('#objetivo>span', meta ? (U.metros > 1.5 ? Math.round(U.metros) + ' m de camino' : 'Es aquí') + (m.length > 1 ? `, y ${m.length - 1} más` : '') : '');
  marcas.forEach((e, i) => marca(e, i < m.length ? m[i] : i === 0 && s ? s : null, !m.length, !i));
  if (ajustes.mapa && pintar && ladoMapa && (tMapa -= dt) <= 0) { tMapa = .045; pintar(mapa, G, U, { chico: true, escala: ladoMapa / (raton ? 36 : 31), dpr: mapa.width / ladoMapa, t: ahora() / 1000, ruta: ajustes.ruta }); }
  consejos.actualizar(dt, G, entrada); const c = $('#consejo'); if (consejos.t > 0 && c.dataset.t !== consejos.html) c.innerHTML = c.dataset.t = consejos.html; c.style.opacity = consejos.t > 0 ? '1' : '0';
  const ac = G.accion, b = $('#b-usar'); b.hidden = !ac || a.lente > .5 && !ac.lapa; if (ac) { texto('#b-usar span', ac.nombre); $('#b-usar i').style.transform = `scaleX(${G.avanceUso})`; }
}
/** Borde rojo: golpe reciente o vida baja. */
const heridas = () => { const G = juego!; return Math.max(G.tDano * .8, G.jugador.vida < 35 && G.jugador.vida > 0 ? .3 + .12 * Math.sin(G.latido * 6) : 0); };

// ---------- Bucle ----------
/** Cuánto se frena la mirada al apuntar: con el visor, en proporción a lo que acerca. */
const frenoMira = () => { const A = juego!.arma; return A.lente > .5 ? ajustes.sensvisor / 100 * Math.tan(camara.fov * Math.PI / 360) / Math.tan(ajustes.vision * Math.PI / 360) * 1.25 : entrada.apuntar && !A.ficha.blanca ? ajustes.sensmira / 100 : 1; };
let previo = performance.now();
function cuadro(ahora: number) {
  requestAnimationFrame(cuadro); const ini = performance.now(), dt = Math.min(.1, (ahora - previo) / 1000 || .016); previo = ahora; if (modo === 'juego') { if (entrada.pulso('pausa')) pausar(); else if (entrada.pulso('mapa')) abrirMapa(); else if (entrada.pulso('manual')) { pausar(); desdeJuego = true; manual(); } } if (modo === 'mapa' && pintar && juego && (tMapa -= dt) <= 0) { tMapa = .06; pintar(dibujo, juego, juego.guia, { chico: false, escala: 1, dpr: DPR(), todo: todaEstacion, t: ahora / 1000, ruta: true }); }
  const ver = (debugPorUrl || ajustes.debug) && !!juego && modo !== 'medir' && modo !== 'carga'; $('#depuracion').hidden = !ver || !$('#menu').hidden || modo === 'mapa'; if (!esc || !juego || modo === 'carga' || modo === 'medir' || modo === 'menu' || modo === 'mapa') return; const G = juego, j = G.jugador, espera = modo === 'juego' && entrada.esperaClic && !pruebas.pasos; $('#empieza').hidden = !espera;
  if (modo === 'juego' && pruebas.pasos) { for (let i = 0; i < pruebas.pasos && !G.fin; i++) { pruebas.alPaso?.(); if ((modo as Modo) !== 'juego') break; G.simular(.033, entrada.mirada(entrada.apuntar, frenoMira())); G.puertas(.033); ubicar(); } if (G.fin) terminar(G.fin); }
  else if (modo === 'juego' && !espera) { const mira = entrada.mirada(entrada.apuntar, frenoMira()), n = Math.ceil(dt / .034); for (let i = 0; i < n && !G.fin; i++) G.simular(dt / n, i ? { x: 0, y: 0 } : mira); if (G.fin) terminar(G.fin); }
  if (modo === 'zarpando') { if (G.zarpar(dt, camara)) menu('final'); } else if (modo !== 'final') ubicar(); if (modo !== 'pausa' && modo !== 'final') G.puertas(dt);
  const fov = modo === 'juego' || modo === 'pausa' ? G.arma.fov(ajustes.vision) : ajustes.vision; if (Math.abs(camara.fov - fov) > .05) { camara.fov = fov; camara.updateProjectionMatrix(); } sonido.oyente(j.p.x, j.p.y + 1.6, j.p.z, j.yaw); sonido.enLugar(esc.n.actual.d.id); camara.updateMatrixWorld(); if (modo !== 'pausa') G.tDano = Math.max(0, G.tDano - dt); if (modo === 'juego') hud(espera ? 0 : dt);
  render.info.reset(); esc.dibujar({ dt, t: ahora / 1000, cam: camara, jugador: j, arma: G.arma, conArma: modo === 'juego' || modo === 'pausa', mover: modo !== 'pausa' && !espera, dano: heridas() }); rend.llamadas = render.info.render.calls; rend.triangulos = render.info.render.triangles; rend.cpu += (performance.now() - ini - rend.cpu) * .05;
  if (rend.cuadro(ahora) && !pruebas.congelarEscala) esc.escala(rend.escala); if (rend.agotado && !ligera && !ajustes.calidad && !pruebas.congelarEscala && modo === 'juego') { ligera = true; ajustarTamano(); G.avisar('Calidad ligera: el equipo iba justo', 3); }
  if (ver) rend.mostrar(ahora, `zona ${G.zona}${esc.n.cargando ? ' (cargando otra)' : ''}  sala ${esc.n.actual.d.id}\nx ${j.p.x.toFixed(1)}  y ${j.p.y.toFixed(1)}  z ${j.p.z.toFixed(1)}  guardias ${G.guardias.filter(g => g.vivo).length}  penumbra ${j.sombra.toFixed(2)}`, esc.memoria());
}

// ---------- Acceso para las pruebas automáticas, solo en modo de depuración ----------
/** `pasos` adelanta varios pasos de simulación por cuadro y `alPaso` corre antes de cada uno: así un jugador automático recorre la misión entera en poco tiempo. */
const pruebas = { congelarEscala: false, pasos: 0, alPaso: null as (() => void) | null };
if (debugPorUrl) (window as any).__garua = {
  pruebas, largo, entrada, teclas, abrirMapa, manual, consejos, ajustes, camara, rend, render, medir, entrar, jugar, salir, menu, leerPartida, get esc() { return esc; }, get carga() { return carga; }, sonido, get juego() { return juego; }, get jugador() { return juego?.jugador; }, get nav() { return esc?.nav; },
  get estado() { const G = juego; return { modo, zona: G?.zona, zonas: esc ? [...esc.n.zonas].filter(z => esc!.tiene(z)) : [], sala: esc?.n.actual.d.id, hechos: G ? [...G.mision.hechos] : [], vida: G?.jugador.vida, alarma: G?.alarma, deteccion: G?.deteccion, visto: G?.visto, llamadas: rend.llamadas, triangulos: rend.triangulos, fps: rend.fps(), cpu: rend.cpu, tiempo: G?.mision.tiempo, disparos: G?.mision.disparos, bajas: G?.mision.bajas, alarmas: G?.mision.alarmas, guardias: G?.guardias.map(g => ({ id: g.id, e: g.estado, x: g.p.x, z: g.p.z })), memoria: esc?.memoria() }; },
};

rotular(); ajustarTamano(); menu('menu'); requestAnimationFrame(cuadro);
