import * as THREE from 'three';
import './estilo.css';
import { ajustes, debugPorUrl, guardarAjustes, guardarPartida, leerPartida, type Partida } from './ajustes';
import { Nivel, type Zona } from './nivel';
import { Nav, largo } from './nav';
import { Jugador } from './jugador';
import { Guardia, angulo, type Contexto } from './guardia';
import { Entrada } from './entrada';
import { Sonido } from './sonido';
import { Arma } from './arma';
import { Rendimiento } from './rendimiento';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const texto = (s: string, t: string) => { const e = $(s); if (e.textContent !== t) e.textContent = t; };

// ---------- Escena ----------
const lienzo = $<HTMLCanvasElement>('#lienzo');
const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
render.autoClear = false; render.info.autoReset = false;
const escena = new THREE.Scene();
escena.background = new THREE.Color(0x1d2b34); escena.fog = new THREE.Fog(0x1d2b34, 14, 75);
escena.add(new THREE.HemisphereLight(0xd6e4ee, 0x8f8579, 2.5));
const luna = new THREE.DirectionalLight(0xffe9cc, 1.3); luna.position.set(0.45, 1, 0.7); escena.add(luna);
const camara = new THREE.PerspectiveCamera(52, 1, 0.06, 160); camara.rotation.order = 'YXZ';

const nivel = new Nivel(escena), nav = new Nav(nivel.mundo, nivel.puertas);
const jugador = new Jugador(), arma = new Arma(), sonido = new Sonido(), rend = new Rendimiento(render);
const guardia = new Guardia(nivel.ronda); escena.add(guardia.grupo);
let modo: 'menu' | 'juego' | 'pausa' | 'muerte' | 'final' | 'zarpando' = 'menu';
const entrada = new Entrada(() => modo === 'juego');

// Marcas de impacto en una sola llamada de dibujo
const marcas = new THREE.InstancedMesh(new THREE.CircleGeometry(0.035, 8), new THREE.MeshBasicMaterial({ color: 0x15181a, polygonOffset: true, polygonOffsetFactor: -2 }), 48);
marcas.count = 0; marcas.frustumCulled = false; escena.add(marcas);
let iMarca = 0;
// Trazadoras del guardia
const traza = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 1), new THREE.MeshBasicMaterial({ color: 0xffd79a })); traza.visible = false; escena.add(traza);
let tTraza = 0;

function ajustarTamano() {
  const w = innerWidth, h = innerHeight;
  render.setPixelRatio(rend.escala); render.setSize(w, h, false);
  for (const c of [camara, arma.camara]) { c.aspect = w / h; c.updateProjectionMatrix(); }
}
addEventListener('resize', ajustarTamano); ajustarTamano();

// ---------- Misión ----------
const OBJETIVOS = ['Roba el expediente Bajamar del archivo', 'Apaga el servidor NEREA', 'Escapa en la lancha del hangar'];
const cero = () => ({ etapa: 0, tiempo: 0, detecciones: 0, disparos: 0, bajas: 0 });
let mision = cero(), alarma = 0, avanceUso = 0, zona: Zona = 'muelle', tZarpar = 0;
let tRadio = 0, tAcierto = 0, tDano = 0, dirDano = 0, asistido = false, latido = 0;

const radio = (t: string, s = 4.5) => { texto('#radio', t); $('#radio').style.opacity = '1'; tRadio = s; };

const ctx: Contexto = {
  mundo: nivel.mundo, nav, jugador, paneles: nivel.panelesAlarma,
  get alarmaActiva() { return alarma > 0; },
  activarAlarma() { alarma = 45; sonido.alarma(true); nivel.luzAlarma.color.setHex(0xff3a24); guardia.avisar(ctx); },
  detectado() { mision.detecciones++; sonido.aviso(); },
  decir: t => { if (Math.hypot(guardia.p.x - jugador.p.x, guardia.p.z - jugador.p.z) < 26) radio(t, 2.6); },
  paso: p => { if (Math.hypot(p.x - jugador.p.x, p.z - jugador.p.z) < 18) sonido.paso(0.55, false, p); },
  disparoGuardia(g, acierta, dano) {
    sonido.disparoGuardia(g.p);
    const a = new THREE.Vector3(g.p.x - Math.sin(g.dir) * 0.8, g.ojoY - 0.35, g.p.z - Math.cos(g.dir) * 0.8);
    const e = acierta ? 0.1 : 0.7;
    const b = new THREE.Vector3(jugador.p.x + (Math.random() - 0.5) * e, jugador.p.y + jugador.ojo - 0.15 + (acierta ? 0 : Math.random() * 0.4), jugador.p.z + (Math.random() - 0.5) * e);
    traza.position.copy(a).lerp(b, 0.45); traza.lookAt(b); traza.scale.z = a.distanceTo(b) * 0.6; traza.visible = true; tTraza = 0.05;
    if (acierta) {
      jugador.herir(dano); sonido.herido(); tDano = 0.8;
      dirDano = angulo(Math.atan2(jugador.p.x - g.p.x, jugador.p.z - g.p.z) - jugador.yaw);
      if (jugador.vida <= 0) terminar('muerte');
    }
  },
};
function desactivarAlarma() { alarma = 0; sonido.alarma(false); nivel.luzAlarma.color.setHex(0x5a1a14); }
const ruido = (r: number, fuerte = false) => guardia.oir(jugador.p.x, jugador.p.z, r, fuerte, ctx);

interface Accion { nombre: string; dura: number; hacer(): void }
function accionCercana(): Accion | null {
  const j = jugador.p, e = mision.etapa;
  const cerca = (p: { x: number; z: number }, r: number) => {
    const dx = p.x - j.x, dz = p.z - j.z, d = Math.hypot(dx, dz);
    return d < r && (d < 0.7 || Math.abs(angulo(Math.atan2(-dx, -dz) - jugador.yaw)) < 0.95);
  };
  if (guardia.vivo && !guardia.alerta && cerca(guardia.p, 1.7)) {
    const detras = Math.abs(angulo(Math.atan2(guardia.p.x - j.x, guardia.p.z - j.z) - guardia.dir)) < 1.25;
    if (detras) return { nombre: 'Neutralizar', dura: 0.35, hacer() { guardia.caer(); mision.bajas++; sonido.herido(); radio('Faro: Limpio. Sin ruido.', 2.5); } };
  }
  if (e === 0 && cerca(nivel.documento, 1.9)) return { nombre: 'Robar expediente', dura: 1.8, hacer: avanzarEtapa };
  if (e === 1 && cerca(nivel.consola, 2)) return { nombre: 'Apagar servidor', dura: 4, hacer: avanzarEtapa };
  if (e === 2 && cerca(nivel.lancha, 2.4)) return { nombre: 'Abordar lancha', dura: 0.8, hacer: () => terminar('zarpando') };
  if (alarma > 0) for (const p of nivel.panelesAlarma) if (cerca(p, 1.6)) return { nombre: 'Cortar alarma', dura: 2, hacer: desactivarAlarma };
  return null;
}
const RADIO_ETAPA = [
  'Faro: Zarcillo, la lluvia te cubre. El expediente está en el archivo, ala oeste.',
  'Faro: Lo tienes. La tarjeta del expediente abre la sala de servidores, al norte.',
  'Faro: NEREA está fuera de línea. La compuerta del hangar se está abriendo. Sal de ahí.'];

function avanzarEtapa() { mision.etapa++; prepararEtapa(); sonido.exito(); guardar(); }
function prepararEtapa() {
  nivel.aplicarEtapa(mision.etapa); nav.recalcular();
  texto('#objetivo p', OBJETIVOS[mision.etapa]); radio(RADIO_ETAPA[mision.etapa], 6);
}
function guardar() {
  guardarPartida({ v: 1, ...mision, x: jugador.p.x, z: jugador.p.z, yaw: jugador.yaw, vida: Math.max(50, jugador.vida), carga: arma.carga, reserva: arma.reserva, guardiaVivo: guardia.vivo });
}

function empezar(p: Partida | null) {
  mision = p ? { etapa: p.etapa, tiempo: p.tiempo, detecciones: p.detecciones, disparos: p.disparos, bajas: p.bajas } : cero();
  jugador.p.x = p?.x ?? nivel.inicio.x; jugador.p.z = p?.z ?? nivel.inicio.z; jugador.p.y = 0;
  jugador.yaw = p?.yaw ?? 0; jugador.pitch = 0; jugador.vida = p?.vida ?? 100; jugador.agachado = false;
  arma.carga = p?.carga ?? 12; arma.reserva = Math.max(p?.reserva ?? 48, 12); arma.recargando = 0;
  guardia.colocar(p?.guardiaVivo ?? true); desactivarAlarma(); marcas.count = 0; tZarpar = 0; tDano = 0;
  for (const q of nivel.puertas) q.abierta = 0;
  if (!p) guardarPartida(null);
  prepararEtapa(); reanudar();
}
function reanudar() {
  modo = 'juego'; entrada.limpiar(); $('#menu').hidden = true; $('#hud').hidden = false; rend.reiniciar();
  if (matchMedia('(pointer:fine)').matches && !navigator.maxTouchPoints) { try { (lienzo.requestPointerLock() as any)?.catch?.(() => {}); } catch { /* solo computadora */ } }
}
function terminar(m: 'muerte' | 'zarpando') {
  if (modo !== 'juego') return;
  modo = m; entrada.limpiar(); $('#hud').hidden = true; sonido.alarma(false);
  if (m === 'muerte') setTimeout(() => menu('muerte'), 900); else { guardarPartida(null); sonido.exito(); }
}

// ---------- Menús ----------
const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let alSeguir = () => {}, alNueva = () => {};
function menu(m: 'menu' | 'pausa' | 'muerte' | 'final') {
  modo = m; entrada.limpiar(); document.exitPointerLock?.();
  $('#hud').hidden = true; $('#menu').hidden = false; $('#m-panel').hidden = true; $('#m-contenido').hidden = false;
  const p = leerPartida(), seguir = $('#m-seguir'); let datos = '';
  seguir.hidden = false; alNueva = () => empezar(null); texto('#m-nueva', 'Reiniciar misión');
  if (m === 'menu') {
    texto('#m-titulo', 'Garúa');
    texto('#m-texto', 'El consorcio Talasa desvía barcos con una red de balizas falsas. Esta noche, bajo la garúa, Zarcillo entra a la Estación Bajamar para probarlo.');
    datos = 'Prueba de fase 1: nivel con cajas grises, un guardia y tres objetivos.';
    seguir.hidden = !p; texto('#m-seguir', 'Continuar'); alSeguir = () => empezar(p); texto('#m-nueva', p ? 'Misión nueva' : 'Iniciar misión');
  } else if (m === 'pausa') {
    texto('#m-titulo', 'Pausa'); texto('#m-texto', OBJETIVOS[mision.etapa] + '.');
    datos = 'Empuja la palanca a fondo hacia adelante para correr. Agachado haces menos ruido y tardan más en verte.';
    texto('#m-seguir', 'Seguir'); alSeguir = reanudar;
  } else if (m === 'muerte') {
    texto('#m-titulo', 'Zarcillo cayó'); texto('#m-texto', p ? 'Vuelves al último objetivo cumplido.' : 'Aún no hay avance guardado: empiezas desde el muelle.');
    seguir.hidden = !p; texto('#m-seguir', 'Reintentar'); alSeguir = () => empezar(p);
  } else {
    texto('#m-titulo', 'Misión cumplida'); texto('#m-texto', 'El expediente Bajamar va camino a Faro y NEREA no volverá a encenderse.');
    datos = `Tiempo ${reloj(mision.tiempo)}. Veces detectado: ${mision.detecciones}. Disparos: ${mision.disparos}. Guardias neutralizados: ${mision.bajas}. Fecha: ${new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })}.`;
    seguir.hidden = true; texto('#m-nueva', 'Jugar de nuevo');
  }
  texto('#m-datos', datos);
}
const clic = (s: string, f: () => void) => $(s).addEventListener('click', () => { sonido.activar(); f(); });
clic('#m-seguir', () => alSeguir()); clic('#m-nueva', () => alNueva());
clic('#m-ajustes', () => { $('#m-panel').hidden = false; $('#m-contenido').hidden = true; });
clic('#a-volver', () => { $('#m-panel').hidden = true; $('#m-contenido').hidden = false; });
for (const k of ['sens', 'sensmira', 'asist'] as const) {
  const i = $<HTMLInputElement>('#a-' + k), o = document.querySelector(`label[for=a-${k}] output`)!;
  const ver = () => { o.textContent = ajustes[k] + ' %'; }; i.value = String(ajustes[k]); ver();
  i.addEventListener('input', () => { ajustes[k] = +i.value; ver(); guardarAjustes(); });
}
for (const k of ['invertir', 'debug'] as const) {
  const i = $<HTMLInputElement>('#a-' + k); i.checked = ajustes[k];
  i.addEventListener('change', () => { ajustes[k] = i.checked; guardarAjustes(); });
}
// El primer toque activa el audio; Safari lo suspende al salir y hay que reanudarlo con otro toque
addEventListener('pointerup', () => sonido.activar());
const pausar = () => { if (modo === 'juego') menu('pausa'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(); sonido.pausar(); } });
matchMedia('(orientation:portrait) and (max-width:700px)').addEventListener('change', e => { if (e.matches) pausar(); });
lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); pausar(); texto('#m-datos', 'Safari liberó la memoria gráfica. Si la imagen no vuelve, recarga: tu avance está guardado.'); });

// ---------- Disparo y asistencia ----------
const frente = new THREE.Vector3(), blanco = new THREE.Vector3();
function objetivoAsistido(): { dYaw: number; dPitch: number; ang: number; d: number } | null {
  if (!guardia.vivo || ajustes.asist === 0) return null;
  const ox = jugador.p.x, oy = jugador.p.y + jugador.ojo, oz = jugador.p.z;
  const gx = guardia.p.x - ox, gz = guardia.p.z - oz, d = Math.hypot(gx, gz);
  if (d > 40 || d < 0.8) return null;
  // Torso, salvo que la mira ya esté más cerca de la cabeza
  const pit = (y: number) => Math.atan2(y - oy, d), base = -guardia.agachado * 0.62;
  const pt = pit(1.28 + base), pc = pit(1.64 + base), p = Math.abs(jugador.pitch - pc) < Math.abs(jugador.pitch - pt) ? pc : pt;
  const dYaw = angulo(Math.atan2(-gx, -gz) - jugador.yaw), dPitch = p - jugador.pitch;
  if (Math.hypot(dYaw, dPitch) > 0.2) return null;
  if (!nivel.mundo.visible(ox, oy, oz, guardia.p.x, Math.tan(p) * d + oy, guardia.p.z)) return null;
  return { dYaw, dPitch, ang: Math.hypot(dYaw, dPitch), d };
}
function disparar(blancoAsist: ReturnType<typeof objetivoAsistido>) {
  const r = arma.intentar();
  if (r === 'vacio') { if (arma.recargar()) sonido.recarga(); else sonido.vacio(); }
  if (r !== 'disparo') return;
  mision.disparos++; sonido.disparo();
  const e = arma.dispersion(jugador.vel, jugador.agachado), a = Math.random() * 6.28, m = Math.sqrt(Math.random()) * e;
  let yaw = jugador.yaw + Math.cos(a) * m, pitch = jugador.pitch + Math.sin(a) * m;
  // Imantación de la bala: corrige errores menores a ~1,5° según el ajuste
  if (blancoAsist && blancoAsist.ang < 0.027 * ajustes.asist / 60 + 0.12 / blancoAsist.d) { yaw += blancoAsist.dYaw * 0.8; pitch += blancoAsist.dPitch * 0.8; }
  frente.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const o = jugador.p, oy = o.y + jugador.ojo, w = nivel.mundo.rayo(o.x, oy, o.z, frente.x, frente.y, frente.z, 90);
  const g = guardia.impacto(o.x, oy, o.z, frente.x, frente.y, frente.z);
  if (g && (!w || g.t < w.t)) {
    guardia.herir({ cabeza: 100, torso: 34, pierna: 20 }[g.parte], ctx); sonido.carne(); tAcierto = 0.18;
    if (!guardia.vivo) mision.bajas++;
  } else if (w) {
    const p = new THREE.Vector3(o.x, oy, o.z).addScaledVector(frente, w.t), n = new THREE.Vector3(w.nx, w.ny, w.nz);
    marcas.setMatrixAt(iMarca, new THREE.Matrix4().compose(p.clone().addScaledVector(n, 0.006), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), new THREE.Vector3(1, 1, 1)));
    iMarca = (iMarca + 1) % 48; marcas.count = Math.max(marcas.count, iMarca || 48); marcas.instanceMatrix.needsUpdate = true;
    sonido.impacto(p);
  }
  jugador.pitch += 0.011; jugador.yaw += (Math.random() - 0.5) * 0.006;
  ruido(13, true);
}

// ---------- Bucle ----------
function simular(dt: number, mira: { x: number; y: number }) {
  mision.tiempo += dt; latido += dt;
  const m = entrada.movimiento(), apunta = entrada.apuntar && arma.recargando <= 0;
  if (entrada.pulso('agachar')) jugador.alternarAgachado(nivel.mundo);
  if (m.correr && jugador.agachado && m.y > 0.7) jugador.alternarAgachado(nivel.mundo);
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

  if (jugador.mover(dt, m, nivel.mundo, apunta)) {
    const metal = zona === 'muelle' || jugador.p.y > 0.3, v = jugador.agachado ? 0.12 : m.correr ? 0.6 : 0.3;
    sonido.paso(v, metal);
    // El sigilo depende de la velocidad: 0 agachado lento, 6,5 m caminando, 13 m corriendo
    ruido(jugador.agachado ? 1.5 : m.correr ? 13 : 6.5 * Math.min(1, jugador.vel / 3.7));
  }
  if (entrada.fuego) disparar(asi);
  guardia.actualizar(dt, ctx);
  if (alarma > 0) { alarma -= dt; if (guardia.alerta) alarma = Math.max(alarma, 12); if (alarma <= 0) desactivarAlarma(); }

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
  const est = (s: string) => $(s).style;
  tRadio -= dt; if (tRadio <= 0) est('#radio').opacity = '0';
  tAcierto -= dt; est('#acierto').opacity = tAcierto > 0 ? '1' : '0';
  tDano = Math.max(0, tDano - dt);
  est('#dano').opacity = String(Math.max(tDano * 0.8, jugador.vida < 35 ? 0.3 + 0.12 * Math.sin(latido * 6) : 0));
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
  const o = [nivel.documento, nivel.consola, nivel.lancha][mision.etapa];
  blanco.set(o.x, o.y + 0.35, o.z).applyMatrix4(camara.matrixWorldInverse);
  const atras = blanco.z > 0; blanco.applyMatrix4(camara.projectionMatrix);
  let x = blanco.x, y = blanco.y; if (atras) { x = x > 0 ? -2 : 2; y = -0.2; if (blanco.x === 0) x = 2; }
  x = Math.max(-0.8, Math.min(0.8, x)); y = Math.max(Math.abs(x) > 0.79 ? -0.05 : -0.45, Math.min(0.62, y));
  est('#marcador').transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - y) / 2 * innerHeight).toFixed(1)}px)`;
  texto('#marcador span', Math.round(Math.hypot(o.x - jugador.p.x, o.z - jugador.p.z)) + ' m');
}

let previo = performance.now(), tMenu = 0;
function cuadro(ahora: number) {
  requestAnimationFrame(cuadro);
  const ini = performance.now(), dt = Math.min(0.1, (ahora - previo) / 1000 || 0.016); previo = ahora;
  if (entrada.pulso('pausa')) pausar();
  if (modo === 'juego') {
    const mira = entrada.mirada(entrada.apuntar), n = Math.ceil(dt / 0.034);
    for (let i = 0; i < n && (modo as string) === 'juego'; i++) simular(dt / n, i ? { x: 0, y: 0 } : mira);
  }
  const p = jugador.p;
  if (modo === 'zarpando') {
    tZarpar += dt; const s = tZarpar * tZarpar * 1.6;
    nivel.mecer(ahora / 1000, s); camara.position.set(26, 1.7, -49 - s); camara.rotation.set(-0.06, 0, Math.sin(ahora / 700) * 0.015);
    zona = s > 12 ? 'muelle' : 'hangar';
    if (tZarpar > 5) menu('final');
  } else if (modo === 'menu') {
    tMenu += dt; camara.position.set(9, 3.4, 27); camara.rotation.set(-0.02, 0.42 + Math.sin(tMenu * 0.15) * 0.12, 0); zona = 'muelle';
  } else if (modo !== 'final') {
    camara.position.set(p.x, p.y + (modo === 'muerte' ? 0.3 : jugador.ojo), p.z);
    camara.rotation.set(jugador.pitch, jugador.yaw, modo === 'muerte' ? 0.5 : 0); zona = nivel.zonaDe(p.x, p.z);
    nivel.mecer(ahora / 1000, 0);
  }
  if (modo !== 'pausa') { const a = nivel.actualizarPuertas(dt, [modo === 'menu' ? { x: 99, z: 99 } : p, ...(guardia.vivo ? [guardia.p] : [])]); if (a && modo === 'juego') sonido.puerta(a); }
  const fov = 52 - arma.mira * 16; if (Math.abs(camara.fov - fov) > 0.05) { camara.fov = fov; camara.updateProjectionMatrix(); }
  tTraza -= dt; if (tTraza <= 0) traza.visible = false;
  sonido.oyente(p.x, p.y + 1.6, p.z, jugador.yaw);
  camara.updateMatrixWorld();
  if (modo === 'juego') hud(dt);
  nivel.ocluir(zona);
  const zg = nivel.zonaDe(guardia.p.x, guardia.p.z); guardia.grupo.visible = nivel.grupos[zg].visible && (guardia.vivo || modo !== 'menu') && mostrarGuardia();

  render.info.reset(); render.clear(); render.render(escena, camara);
  if (modo === 'juego' || modo === 'pausa') { render.clearDepth(); render.render(arma.escena, arma.camara); }
  rend.llamadas = render.info.render.calls; rend.triangulos = render.info.render.triangles;
  rend.cpu += (performance.now() - ini - rend.cpu) * 0.05;
  if (rend.cuadro(ahora) && !pruebas.congelarEscala) ajustarTamano();
  const ver = debugPorUrl || ajustes.debug; $('#depuracion').hidden = !ver || !$('#m-panel').hidden; $('#depuracion').classList.toggle('menu', !$('#menu').hidden);
  if (ver) rend.mostrar(ahora, `zona ${zona}  x ${p.x.toFixed(1)}  z ${p.z.toFixed(1)}\nguardia: ${guardia.estado}`);
}
/** Al cargar una partida donde el guardia ya cayó, no queda cuerpo. */
let sinCuerpo = false; const mostrarGuardia = () => !sinCuerpo;
const colocar0 = guardia.colocar.bind(guardia); guardia.colocar = v => { sinCuerpo = !v; colocar0(v); };

// ---------- Acceso para las pruebas automáticas, solo en modo de depuración ----------
const pruebas = { congelarEscala: false };
if (debugPorUrl) (window as any).__garua = {
  pruebas, jugador, guardia, nivel, nav, largo, entrada, ajustes, ctx,
  get estado() { return { modo, etapa: mision.etapa, zona, vida: jugador.vida, alarma, guardia: guardia.estado, deteccion: guardia.deteccion, llamadas: rend.llamadas, triangulos: rend.triangulos, fps: rend.fps(), cpu: rend.cpu, tiempo: mision.tiempo, carga: arma.carga, reserva: arma.reserva, disparos: mision.disparos }; },
};

guardia.colocar(true); nivel.aplicarEtapa(0); menu('menu'); requestAnimationFrame(cuadro);
