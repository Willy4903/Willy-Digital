import * as THREE from 'three';
import './estilo.css';
import { ajustes, debugPorUrl, guardarAjustes, guardarPartida, leerPartida, type Partida } from './ajustes';
import type { Escenario } from './escenario';
import type { Zona } from './nivel';
import { largo } from './nav';
import { Jugador } from './jugador';
import { angulo, type Contexto } from './guardia';
import { Entrada } from './entrada';
import { Sonido } from './sonido';
import { Arma } from './arma';
import { Rendimiento } from './rendimiento';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const texto = (s: string, t: string) => { const e = $(s); if (e.textContent !== t) e.textContent = t; };
type Modo = 'menu' | 'carga' | 'juego' | 'pausa' | 'muerte' | 'final' | 'zarpando' | 'medir';

// ---------- Base ----------
const lienzo = $<HTMLCanvasElement>('#lienzo');
// Sin suavizado ni profundidad en el lienzo: cada escenario dibuja en sus propios búferes
const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
render.autoClear = false; render.info.autoReset = false;
const camara = new THREE.PerspectiveCamera(52, 1, 0.06, 160); camara.rotation.order = 'YXZ';
const jugador = new Jugador(), arma = new Arma(), sonido = new Sonido(), rend = new Rendimiento(render);
let modo: Modo = 'menu', esc: Escenario | null = null, carga = { ms: 0, prep: 0, mb: 0 };
const entrada = new Entrada(() => modo === 'juego');

function ajustarTamano() {
  const w = innerWidth, h = innerHeight; camara.aspect = w / h; camara.updateProjectionMatrix(); if (!esc) return;
  const pasillo = esc.tipo === 'pasillo', max = Math.min(devicePixelRatio, pasillo ? 2 : 2.5), techo = pasillo && ajustes.escala ? Math.min(max, ajustes.escala) : max; esc.tamano(w, h, max, techo); rend.configurar(max, techo); esc.escala(rend.escala);
}
addEventListener('resize', ajustarTamano);

/** Deja cargado un solo escenario: el anterior libera su memoria antes de pedir la del nuevo. */
async function entrar(tipo: Escenario['tipo']): Promise<boolean> {
  if (esc?.tipo === tipo) return true;
  salir(); modo = 'carga'; $('#menu').hidden = true; $('#carga').hidden = false; const barra = (f: number) => { $('#carga i').style.transform = `scaleX(${f})`; }; barra(0); texto('#carga p', tipo === 'pasillo' ? 'Cargando el pasillo sur' : 'Cargando la misión de prueba');
  try {
    const ini = performance.now(), n = performance.getEntriesByType('resource').length;
    if (tipo === 'cajas') esc = new (await import('./cajas')).EscenarioCajas(render);
    else {
      const e = await (await import('./final/escena')).EscenaFinal.cargar(render, f => barra(f * 0.96)); e.pasillo.motor.U.uExpo.value = expo(); e.efectos.alCaer = p => sonido.casquillo(p); esc = e; ajustarTamano(); const prep = performance.now(); await e.pasillo.motor.compilar(camara); barra(.99); await new Promise(r => requestAnimationFrame(r)); e.calentar(camara, jugador, arma); barra(1);
      carga = { ms: performance.now() - ini, prep: performance.now() - prep, mb: (performance.getEntriesByType('resource').slice(n) as PerformanceResourceTiming[]).reduce((s, r) => s + r.encodedBodySize, 0) / 1e6 };
    }
    ajustarTamano(); arma.durRecarga = tipo === 'pasillo' ? 1.9 : 1.5; return true;
  } catch (e) {
    console.warn('No se pudo cargar', tipo, e); salir(); menu('menu'); texto('#m-datos', `No se pudo cargar esta parte (${e instanceof Error ? e.message : e}). Revisa la conexión y vuelve a intentarlo.`); return false;
  } finally { $('#portada').hidden = !!esc; if (!esc) $('#carga').hidden = true; }
}
function salir() {
  esc?.liberar(); esc = null; render.setRenderTarget(null); render.renderLists.dispose();
  // El arma de cajas sigue viva entre escenarios: suelta su copia en la GPU y se vuelve a subir sola si hace falta
  arma.escena.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
}
const expo = () => 1.65 * ajustes.brillo / 100;

// ---------- Misión ----------
const OBJETIVOS = ['Roba el expediente Bajamar del archivo', 'Apaga el servidor NEREA', 'Escapa en la lancha del hangar'], PRACTICA = 'Recorre el pasillo sur';
const objetivo = () => esc!.metas.length ? OBJETIVOS[mision.etapa] : PRACTICA;
const cero = () => ({ etapa: 0, tiempo: 0, detecciones: 0, disparos: 0, bajas: 0 });
let mision = cero(), alarma = 0, avanceUso = 0, zona: Zona = 'muelle', tZarpar = 0, tRelevo = 0;
let tRadio = 0, tAcierto = 0, tDano = 0, dirDano = 0, asistido = false, latido = 0;

const radio = (t: string, s = 4.5) => { texto('#radio', t); $('#radio').style.opacity = '1'; tRadio = s; };

const ctx: Contexto = {
  jugador, get mundo() { return esc!.mundo; }, get nav() { return esc!.nav; }, get paneles() { return esc!.paneles; },
  get alarmaActiva() { return alarma > 0; },
  activarAlarma() { alarma = 45; sonido.alarma(true); esc!.alarma(true); esc!.guardia.avisar(ctx); },
  detectado() { mision.detecciones++; sonido.aviso(); },
  decir: t => { const g = esc!.guardia; if (Math.hypot(g.p.x - jugador.p.x, g.p.z - jugador.p.z) < 26) radio(t, 2.6); },
  paso: p => { if (Math.hypot(p.x - jugador.p.x, p.z - jugador.p.z) < 18) sonido.paso(0.55, false, p); },
  disparoGuardia(g, acierta, dano) {
    sonido.disparoGuardia(g.p);
    const e = acierta ? 0.1 : 0.7;
    esc!.disparoGuardia(new THREE.Vector3(jugador.p.x + (Math.random() - 0.5) * e, jugador.p.y + jugador.ojo - 0.15 + (acierta ? 0 : Math.random() * 0.4), jugador.p.z + (Math.random() - 0.5) * e));
    if (acierta) {
      jugador.herir(dano); sonido.herido(); tDano = 0.8;
      dirDano = angulo(Math.atan2(jugador.p.x - g.p.x, jugador.p.z - g.p.z) - jugador.yaw);
      if (jugador.vida <= 0) terminar('muerte');
    }
  },
};
function desactivarAlarma() { alarma = 0; sonido.alarma(false); esc?.alarma(false); }
const ruido = (r: number, fuerte = false) => esc!.guardia.oir(jugador.p.x, jugador.p.z, r, fuerte, ctx);

interface Accion { nombre: string; dura: number; hacer(): void }
function accionCercana(): Accion | null {
  const j = jugador.p, e = mision.etapa, guardia = esc!.guardia, metas = esc!.metas;
  const cerca = (p: { x: number; z: number }, r: number) => {
    const dx = p.x - j.x, dz = p.z - j.z, d = Math.hypot(dx, dz);
    return d < r && (d < 0.7 || Math.abs(angulo(Math.atan2(-dx, -dz) - jugador.yaw)) < 0.95);
  };
  if (guardia.vivo && !guardia.alerta && cerca(guardia.p, 1.7)) {
    // A la espalda: el jugador mira hacia el guardia en el mismo sentido en que mira él
    const detras = Math.abs(angulo(Math.atan2(j.x - guardia.p.x, j.z - guardia.p.z) - guardia.dir)) < 1.25;
    if (detras) return { nombre: 'Neutralizar', dura: 0.35, hacer() { guardia.golpeDir = jugador.yaw; guardia.caer(); mision.bajas++; sonido.herido(); radio('Faro: Limpio. Sin ruido.', 2.5); } };
  }
  if (metas.length) {
    if (e === 0 && cerca(metas[0], 1.9)) return { nombre: 'Robar expediente', dura: 1.8, hacer: avanzarEtapa };
    if (e === 1 && cerca(metas[1], 2)) return { nombre: 'Apagar servidor', dura: 4, hacer: avanzarEtapa };
    if (e === 2 && cerca(metas[2], 2.4)) return { nombre: 'Abordar lancha', dura: 0.8, hacer: () => terminar('zarpando') };
  }
  if (alarma > 0) for (const p of esc!.paneles) if (cerca(p, 1.6)) return { nombre: 'Cortar alarma', dura: 2, hacer: desactivarAlarma };
  return null;
}
const RADIO_ETAPA = [
  'Faro: Zarcillo, la lluvia te cubre. El expediente está en el archivo, ala oeste.',
  'Faro: Lo tienes. La tarjeta del expediente abre la sala de servidores, al norte.',
  'Faro: NEREA está fuera de línea. La compuerta del hangar se está abriendo. Sal de ahí.'];
const RADIO_PRACTICA = 'Faro: Pasillo sur. Un guardia lo recorre. Acércate agachado y por la espalda.';

function avanzarEtapa() { mision.etapa++; prepararEtapa(); sonido.exito(); guardar(); }
function prepararEtapa() {
  esc!.aplicarEtapa(mision.etapa); $('#marcador').hidden = !esc!.metas.length;
  texto('#objetivo p', objetivo()); radio(esc!.metas.length ? RADIO_ETAPA[mision.etapa] : RADIO_PRACTICA, 6);
}
function guardar() {
  guardarPartida({ v: 1, ...mision, x: jugador.p.x, z: jugador.p.z, yaw: jugador.yaw, vida: Math.max(50, jugador.vida), carga: arma.carga, reserva: arma.reserva, guardiaVivo: esc!.guardia.vivo });
}

function empezar(p: Partida | null) {
  const e = esc!; mision = p ? { etapa: p.etapa, tiempo: p.tiempo, detecciones: p.detecciones, disparos: p.disparos, bajas: p.bajas } : cero();
  jugador.p.x = p?.x ?? e.inicio.x; jugador.p.z = p?.z ?? e.inicio.z; jugador.p.y = 0;
  jugador.yaw = p?.yaw ?? e.inicio.yaw; jugador.pitch = 0; jugador.vida = p?.vida ?? 100; jugador.agachado = false;
  arma.carga = p?.carga ?? 12; arma.reserva = Math.max(p?.reserva ?? 48, 12); arma.recargando = 0;
  e.reiniciar(p?.guardiaVivo ?? true); desactivarAlarma(); tZarpar = tDano = tRelevo = 0;
  if (!p && e.metas.length) guardarPartida(null);
  prepararEtapa(); reanudar();
}
function reanudar() {
  modo = 'juego'; entrada.limpiar(); $('#menu').hidden = $('#portada').hidden = true; $('#hud').hidden = false; rend.reiniciar();
  if (vertical.matches) return menu('pausa');
  if (matchMedia('(pointer:fine)').matches && !navigator.maxTouchPoints) { try { (lienzo.requestPointerLock() as any)?.catch?.(() => {}); } catch { /* solo computadora */ } }
}
function terminar(m: 'muerte' | 'zarpando') {
  if (modo !== 'juego') return;
  modo = m; entrada.limpiar(); $('#hud').hidden = true; sonido.alarma(false);
  if (m === 'muerte') setTimeout(() => menu('muerte'), 900); else { guardarPartida(null); sonido.exito(); }
}
/** La pantalla de carga se quita cuando ya se dibujó la partida: antes se alcanzaría a ver el último cuadro de la preparación. */
const destapar = async () => { for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r)); $('#carga').hidden = true; };
const jugar = async (tipo: Escenario['tipo'], p: Partida | null = null) => { if (await entrar(tipo)) { empezar(p); await destapar(); } };

// ---------- Medición ----------
async function medir(breve = false) {
  if (!await entrar('pasillo')) return null; const { Medicion } = await import('./final/medicion');
  modo = 'medir'; $('#menu').hidden = $('#portada').hidden = true; $('#medida').hidden = false; $('#carga').hidden = true; $('#medida').classList.remove('lista'); $('#medida-tabla').replaceChildren(); let bloqueo: { release(): Promise<void> } | null = null; try { bloqueo = await (navigator as any).wakeLock?.request('screen'); } catch { /* sin permiso: la pantalla puede apagarse */ }
  const m = medicion = new Medicion(esc as any, camara, jugador, arma, carga, breve), r = await m.correr(innerWidth, innerHeight, (t, f) => { texto('#medida p', t); $('#medida i').style.transform = `scaleX(${f})`; }); bloqueo?.release().catch(() => {}); medicion = null;
  if (!r) { $('#medida').hidden = true; ajustarTamano(); menu('menu'); return null; }
  ajustes.escala = r.escala; guardarAjustes(); ajustarTamano(); $('#medida').classList.add('lista'); texto('#medida p', 'Medición terminada. Copia el resultado y pégalo en el chat.'); ultima = r.texto;
  for (const [a, b] of r.filas) { const t = document.createElement('tr'), x = document.createElement('th'), y = document.createElement('td'); x.textContent = a; y.textContent = b; t.append(x, y); $('#medida-tabla').append(t); } return r;
}
let medicion: { cancelada: boolean } | null = null, ultima = '';

// ---------- Menús ----------
const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
type Boton = [id: string, nombre: string, f: () => void];
function botones(...l: Boton[]) {
  $('#m-botones').replaceChildren(...l.map(([id, n, f], i) => { const b = document.createElement('button'); b.id = id; b.textContent = n; if (!i) b.className = 'principal'; b.addEventListener('click', () => { sonido.activar(); if (ajustes.giro) entrada.giro.encender(); f(); }); return b; }));
}
const AJUSTES: Boton = ['m-ajustes', 'Ajustes', () => { $('#m-panel').hidden = false; $('#m-contenido').hidden = true; }], SALIR: Boton = ['m-salir', 'Menú principal', () => { salir(); menu('menu'); }];
let perdida = false; const vertical = matchMedia('(orientation:portrait) and (max-width:700px)');
function menu(m: 'menu' | 'pausa' | 'muerte' | 'final') {
  modo = m; entrada.limpiar(); document.exitPointerLock?.();
  $('#hud').hidden = true; $('#menu').hidden = false; $('#m-panel').hidden = true; $('#m-contenido').hidden = false; $('#portada').hidden = !!esc && m !== 'menu' && !perdida;
  if (perdida) {
    texto('#m-titulo', 'Se perdió la imagen'); texto('#m-texto', 'Safari liberó la memoria gráfica del juego. Vuelve a cargarlo para seguir: tu avance está guardado.'); texto('#m-datos', '');
    botones(['m-recargar', 'Volver a cargar', () => location.reload()]); return;
  }
  const p = leerPartida(), practica = esc?.tipo === 'pasillo'; let datos = '';
  if (m === 'menu') {
    texto('#m-titulo', 'Garúa');
    texto('#m-texto', 'El consorcio Talasa desvía barcos con una red de balizas falsas. Esta noche, bajo la garúa, Zarcillo entra a la Estación Bajamar para probarlo.');
    datos = 'Fase 2: el pasillo sur con acabado final. La misión completa sigue en su versión de cajas grises.';
    botones(['m-pasillo', 'Pasillo final', () => jugar('pasillo')], ['m-medir', 'Medir rendimiento', () => { medir(); }], ...(p ? [['m-seguir', 'Continuar misión', () => jugar('cajas', p)] as Boton] : []), ['m-nueva', 'Misión con cajas', () => jugar('cajas')], AJUSTES);
  } else if (m === 'pausa') {
    texto('#m-titulo', 'Pausa'); texto('#m-texto', objetivo() + '.');
    datos = 'Empuja la palanca a fondo hacia adelante para correr. Agachado haces menos ruido y tardan más en verte.';
    botones(['m-seguir', 'Seguir', reanudar], ['m-nueva', practica ? 'Reiniciar' : 'Reiniciar misión', () => empezar(null)], AJUSTES, SALIR);
  } else if (m === 'muerte') {
    texto('#m-titulo', 'Zarcillo cayó'); texto('#m-texto', practica ? 'Vuelves al extremo este del pasillo.' : p ? 'Vuelves al último objetivo cumplido.' : 'Aún no hay avance guardado: empiezas desde el muelle.');
    botones(...(p && !practica ? [['m-seguir', 'Reintentar', () => empezar(p)] as Boton] : []), ['m-nueva', practica || !p ? 'Reintentar' : 'Reiniciar misión', () => empezar(null)], AJUSTES, SALIR);
  } else {
    texto('#m-titulo', 'Misión cumplida'); texto('#m-texto', 'El expediente Bajamar va camino a Faro y NEREA no volverá a encenderse.');
    datos = `Tiempo ${reloj(mision.tiempo)}. Veces detectado: ${mision.detecciones}. Disparos: ${mision.disparos}. Guardias neutralizados: ${mision.bajas}. Fecha: ${new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })}.`;
    botones(['m-nueva', 'Jugar de nuevo', () => empezar(null)], AJUSTES, SALIR);
  }
  texto('#m-datos', datos);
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
for (const k of ['sens', 'sensmira', 'asist', 'brillo', 'sensgiro'] as const) {
  const i = $<HTMLInputElement>('#a-' + k), o = document.querySelector(`label[for=a-${k}] output`)!;
  const ver = () => { o.textContent = ajustes[k] + ' %'; }; i.value = String(ajustes[k]); ver();
  i.addEventListener('input', () => {
    ajustes[k] = +i.value; ver(); guardarAjustes(); if (k !== 'brillo' || esc?.tipo !== 'pasillo') return;
    // Mientras se mueve el brillo, el fondo del menú se aclara para ver el resultado
    (esc as any).pasillo.motor.U.uExpo.value = expo(); $('#menu').classList.add('viendo'); clearTimeout(tBrillo); tBrillo = window.setTimeout(() => $('#menu').classList.remove('viendo'), 1200);
  });
}
for (const k of ['invertir', 'debug'] as const) {
  const i = $<HTMLInputElement>('#a-' + k); i.checked = ajustes[k];
  i.addEventListener('change', () => { ajustes[k] = i.checked; guardarAjustes(); });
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

// ---------- Disparo y asistencia ----------
const frente = new THREE.Vector3(), blanco = new THREE.Vector3();
function objetivoAsistido(): { dYaw: number; dPitch: number; ang: number; d: number } | null {
  const guardia = esc!.guardia; if (!guardia.vivo || ajustes.asist === 0) return null;
  const ox = jugador.p.x, oy = jugador.p.y + jugador.ojo, oz = jugador.p.z, { cabeza, pecho } = guardia.puntos();
  const mirar = (q: { x: number; y: number; z: number }) => { const x = q.x - ox, z = q.z - oz, d = Math.hypot(x, z); return { q, d, dYaw: angulo(Math.atan2(-x, -z) - jugador.yaw), dPitch: Math.atan2(q.y - oy, d) - jugador.pitch }; };
  // Torso, salvo que la mira ya esté más cerca de la cabeza
  const t = mirar(pecho), c = mirar(cabeza), m = Math.abs(c.dPitch) < Math.abs(t.dPitch) ? c : t, ang = Math.hypot(m.dYaw, m.dPitch);
  if (m.d > 40 || m.d < 0.8 || ang > 0.2 || !esc!.mundo.visible(ox, oy, oz, m.q.x, m.q.y, m.q.z)) return null;
  return { dYaw: m.dYaw, dPitch: m.dPitch, ang, d: m.d };
}
function disparar(blancoAsist: ReturnType<typeof objetivoAsistido>) {
  const r = arma.intentar(), guardia = esc!.guardia;
  if (r === 'vacio') { if (arma.recargar()) sonido.recarga(); else sonido.vacio(); }
  if (r !== 'disparo') return;
  mision.disparos++; sonido.disparo(); esc!.disparoJugador(camara);
  const e = arma.dispersion(jugador.vel, jugador.agachado), a = Math.random() * 6.28, m = Math.sqrt(Math.random()) * e;
  let yaw = jugador.yaw + Math.cos(a) * m, pitch = jugador.pitch + Math.sin(a) * m;
  // Imantación de la bala: corrige errores menores a ~1,5° según el ajuste
  if (blancoAsist && blancoAsist.ang < 0.027 * ajustes.asist / 60 + 0.12 / blancoAsist.d) { yaw += blancoAsist.dYaw * 0.8; pitch += blancoAsist.dPitch * 0.8; }
  frente.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const o = jugador.p, oy = o.y + jugador.ojo, w = esc!.mundo.rayo(o.x, oy, o.z, frente.x, frente.y, frente.z, 90);
  const g = guardia.impacto(o.x, oy, o.z, frente.x, frente.y, frente.z);
  if (g && (!w || g.t < w.t)) {
    esc!.golpe(new THREE.Vector3(o.x, oy, o.z).addScaledVector(frente, g.t), frente);
    guardia.herir({ cabeza: 100, torso: 34, pierna: 20 }[g.parte], ctx); sonido.carne(); tAcierto = 0.18;
    if (!guardia.vivo) mision.bajas++;
  } else if (w) {
    const p = new THREE.Vector3(o.x, oy, o.z).addScaledVector(frente, w.t); esc!.impacto(p, new THREE.Vector3(w.nx, w.ny, w.nz)); sonido.impacto(p);
  }
  jugador.pitch += 0.011; jugador.yaw += (Math.random() - 0.5) * 0.006;
  ruido(13, true);
}

// ---------- Bucle ----------
function simular(dt: number, mira: { x: number; y: number }) {
  const e = esc!, guardia = e.guardia; mision.tiempo += dt; latido += dt;
  const m = entrada.movimiento(), apunta = entrada.apuntar && arma.recargando <= 0;
  if (entrada.pulso('agachar')) jugador.alternarAgachado(e.mundo);
  if (m.correr && jugador.agachado && m.y > 0.7) jugador.alternarAgachado(e.mundo);
  if (entrada.pulso('recargar') && arma.recargar()) sonido.recarga();
  if (m.correr) entrada.apuntar = false;

  // Asistencia: la mira frena sobre el blanco y lo sigue apenas mientras el jugador se mueve o mira
  const asi = objetivoAsistido(), f = ajustes.asist / 100; asistido = !!asi && asi.ang < 0.05 + 0.25 / asi.d;
  let gx = mira.x, gy = mira.y;
  if (asi && f > 0) {
    const dentro = asi.ang < 0.07 + 0.3 / asi.d;
    if (dentro) { gx *= 1 - 0.5 * f; gy *= 1 - 0.5 * f; }
    const activo = Math.abs(mira.x) + Math.abs(mira.y) > 0.0005 || Math.hypot(m.x, m.y) > 0.1 || entrada.fuego;
    if (dentro && activo) { const k = (apunta ? 5 : 3) * f * dt; jugador.yaw += asi.dYaw * k; jugador.pitch += asi.dPitch * k; }
  }
  jugador.yaw = angulo(jugador.yaw - gx); jugador.pitch = Math.max(-1.45, Math.min(1.45, jugador.pitch - gy));

  if (jugador.mover(dt, m, e.mundo, apunta)) {
    const metal = zona === 'muelle' || jugador.p.y > 0.3, v = jugador.agachado ? 0.12 : m.correr ? 0.6 : 0.3;
    sonido.paso(v, metal);
    // El sigilo depende de la velocidad: 0 agachado lento, 6,5 m caminando, 13 m corriendo
    ruido(jugador.agachado ? 1.5 : m.correr ? 13 : 6.5 * Math.min(1, jugador.vel / 3.7));
  }
  if (entrada.fuego) disparar(asi);
  guardia.actualizar(dt, ctx);
  for (const c of e.caidos) if (!c.visto && guardia.hallar(c.x, c.z, ctx)) c.visto = true;
  if (alarma > 0) { alarma -= dt; if (guardia.alerta) alarma = Math.max(alarma, 12); if (alarma <= 0) desactivarAlarma(); }
  // En el pasillo de práctica entra otro guardia un rato después de caer el anterior
  if (!e.metas.length && !guardia.vivo && (tRelevo += dt) > 12) { const l = e.relevar(camara); if (l) { tRelevo = 0; radio(`Faro: Entra otro guardia por el lado ${l}.`, 4); } }

  const ac = accionCercana(), b = $('#b-usar');
  b.hidden = !ac;
  if (ac) {
    texto('#b-usar span', ac.nombre);
    avanceUso = entrada.usar ? avanceUso + dt / ac.dura : 0;
    if (avanceUso >= 1) { avanceUso = 0; entrada.usar = false; ac.hacer(); }
    $('#b-usar i').style.transform = `scaleX(${avanceUso})`;
  } else { avanceUso = 0; entrada.usar = false; }
  arma.actualizar(dt, apunta, jugador.vel, gx, gy, m.correr || (avanceUso > 0 && ac?.nombre !== 'Neutralizar'));
}

function hud(dt: number) {
  const est = (s: string) => $(s).style, guardia = esc!.guardia;
  tRadio -= dt; if (tRadio <= 0) est('#radio').opacity = '0';
  tAcierto -= dt; est('#acierto').opacity = tAcierto > 0 ? '1' : '0';
  est('#dano').opacity = esc!.tipo === 'cajas' ? String(heridas()) : '0';
  est('#amenaza').opacity = String(tDano); est('#amenaza').transform = `rotate(${-dirDano}rad)`;
  est('#vida i').transform = `scaleX(${jugador.vida / 100})`; $('#vida').classList.toggle('baja', jugador.vida < 35);
  texto('#balas b', arma.recargando > 0 ? '··' : String(arma.carga)); texto('#balas span', String(arma.reserva));
  est('#mira').opacity = String(1 - arma.mira); $('#mira').classList.toggle('enemigo', asistido);
  est('#mira').setProperty('--a', (4 + arma.dispersion(jugador.vel, jugador.agachado) * 700).toFixed(1) + 'px');
  $('#b-apuntar').classList.toggle('activo', entrada.apuntar); $('#b-agachar').classList.toggle('activo', jugador.agachado);
  const d = guardia.deteccion; est('#deteccion').opacity = d > 0.02 ? '1' : '0'; est('#deteccion i').transform = `scaleX(${d})`;
  $('#deteccion').classList.toggle('visto', guardia.alerta);
  texto('#deteccion span', guardia.alerta ? 'Te vieron' : guardia.estado === 'patrulla' ? '' : guardia.estado === 'busca' ? 'Te buscan' : 'Sospecha');
  $('#alarma').hidden = alarma <= 0; if (alarma > 0) texto('#alarma span', Math.ceil(alarma) + ' s');
  // Marcador del objetivo, sujeto a los bordes de la pantalla
  const o = esc!.metas[mision.etapa]; if (!o) return;
  blanco.set(o.x, o.y + 0.35, o.z).applyMatrix4(camara.matrixWorldInverse);
  const atras = blanco.z > 0; blanco.applyMatrix4(camara.projectionMatrix);
  let x = blanco.x, y = blanco.y; if (atras) { x = x > 0 ? -2 : 2; y = -0.2; if (blanco.x === 0) x = 2; }
  x = Math.max(-0.8, Math.min(0.8, x)); y = Math.max(Math.abs(x) > 0.79 ? -0.05 : -0.45, Math.min(0.62, y));
  est('#marcador').transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - y) / 2 * innerHeight).toFixed(1)}px)`;
  texto('#marcador span', Math.round(Math.hypot(o.x - jugador.p.x, o.z - jugador.p.z)) + ' m');
}
/** Borde rojo: golpe reciente o vida baja. */
const heridas = () => Math.max(tDano * 0.8, jugador.vida < 35 && jugador.vida > 0 ? 0.3 + 0.12 * Math.sin(latido * 6) : 0);

let previo = performance.now();
function cuadro(ahora: number) {
  requestAnimationFrame(cuadro);
  const ini = performance.now(), dt = Math.min(0.1, (ahora - previo) / 1000 || 0.016); previo = ahora;
  if (entrada.pulso('pausa')) pausar();
  const ver = (debugPorUrl || ajustes.debug) && !!esc && modo !== 'medir' && modo !== 'carga'; $('#depuracion').hidden = !ver || !$('#m-panel').hidden; if (!esc || modo === 'carga' || modo === 'medir' || modo === 'menu') return;
  if (modo === 'juego') {
    const mira = entrada.mirada(entrada.apuntar), n = Math.ceil(dt / 0.034);
    for (let i = 0; i < n && (modo as string) === 'juego'; i++) simular(dt / n, i ? { x: 0, y: 0 } : mira);
  }
  const p = jugador.p, guardia = esc.guardia;
  if (modo === 'zarpando') {
    tZarpar += dt; const s = tZarpar * tZarpar * 1.6;
    camara.position.set(26, 1.7, -49 - s); camara.rotation.set(-0.06, 0, Math.sin(ahora / 700) * 0.015);
    if (tZarpar > 5) menu('final');
  } else if (modo !== 'final') {
    camara.position.set(p.x, p.y + (modo === 'muerte' ? 0.3 : jugador.ojo), p.z);
    camara.rotation.set(jugador.pitch, jugador.yaw, modo === 'muerte' ? 0.5 : 0); zona = esc.zonaDe(p.x, p.z);
  }
  if (modo !== 'pausa') { const a = esc.puertas(dt, [p, ...(guardia.vivo ? [guardia.p] : [])]); if (a && modo === 'juego') sonido.puerta(a); }
  const fov = 52 - arma.mira * 16; if (Math.abs(camara.fov - fov) > 0.05) { camara.fov = fov; camara.updateProjectionMatrix(); }
  sonido.oyente(p.x, p.y + 1.6, p.z, jugador.yaw);
  camara.updateMatrixWorld(); if (modo !== 'pausa') tDano = Math.max(0, tDano - dt);
  if (modo === 'juego') hud(dt);

  render.info.reset(); esc.dibujar({ dt, t: ahora / 1000, cam: camara, jugador, arma, modo, conArma: modo === 'juego' || modo === 'pausa', mover: modo !== 'pausa', dano: heridas() });
  rend.llamadas = render.info.render.calls; rend.triangulos = render.info.render.triangles;
  rend.cpu += (performance.now() - ini - rend.cpu) * 0.05;
  if (rend.cuadro(ahora) && !pruebas.congelarEscala) esc.escala(rend.escala);
  $('#depuracion').classList.toggle('menu', !$('#menu').hidden);
  if (ver) rend.mostrar(ahora, `zona ${zona}  x ${p.x.toFixed(1)}  z ${p.z.toFixed(1)}\nguardia: ${guardia.estado}`, esc.memoria());
}

// ---------- Acceso para las pruebas automáticas, solo en modo de depuración ----------
const pruebas = { congelarEscala: false };
if (debugPorUrl) (window as any).__garua = {
  pruebas, jugador, largo, entrada, ajustes, ctx, camara, arma, rend, render, medir, entrar, jugar, salir,
  get esc() { return esc; }, get nivel() { return (esc as any)?.nivel; }, get guardia() { return esc?.guardia; }, get nav() { return esc?.nav; },
  get estado() { const g = esc?.guardia; return { modo, etapa: mision.etapa, zona, vida: jugador.vida, alarma, guardia: g?.estado, deteccion: g?.deteccion, llamadas: rend.llamadas, triangulos: rend.triangulos, fps: rend.fps(), cpu: rend.cpu, tiempo: mision.tiempo, carga: arma.carga, reserva: arma.reserva, disparos: mision.disparos, bajas: mision.bajas }; },
};

ajustarTamano(); menu('menu'); requestAnimationFrame(cuadro);
