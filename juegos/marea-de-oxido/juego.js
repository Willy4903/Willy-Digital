'use strict';
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo'), c = lienzo.getContext('2d', { alpha: false });
const GRAV = 1400, limitar = (v, a, b) => Math.max(a, Math.min(b, v)), azar = (a, b) => a + Math.random() * (b - a);
const CALMA = matchMedia('(prefers-reduced-motion: reduce)').matches;

const MAQ = {
  yunque: { nombre: 'Yunque', w: 42, h: 58, hp: 16, vel: 155, salto: 545, cad: .6 },
  garza: { nombre: 'Garza', w: 34, h: 58, hp: 11, vel: 235, salto: 560, cad: .11 },
  topo: { nombre: 'Topo', w: 48, h: 42, hp: 14, vel: 195, salto: 530, cad: .3 },
};
const ENE = { cangrejo: { w: 30, h: 24, hp: 3 }, boya: { w: 32, h: 34, hp: 3 }, mortero: { w: 40, h: 28, hp: 7 }, poseida: { hp: 15 } };

// --- Progreso guardado en este navegador ---
const CLAVE = 'marea-de-oxido.v1';
let avance = { abierto: 0, tiempos: [0, 0, 0] };
try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g && Array.isArray(g.tiempos)) avance = { abierto: limitar(g.abierto | 0, 0, 2), tiempos: [0, 1, 2].map((i) => +g.tiempos[i] || 0), visto: !!g.visto }; } catch { /* sin almacenamiento: se juega igual */ }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(avance)); } catch { /* nada que hacer */ } };

// --- Entrada: teclado, toque y mando escriben en el mismo lugar ---
const tecla = {}, toque = { x: 0, y: 0 }, ctrl = { x: 0, y: 0 }, pulso = {};
const TECLAS = { KeyA: 'izq', ArrowLeft: 'izq', KeyD: 'der', ArrowRight: 'der', KeyW: 'arr', ArrowUp: 'arr', KeyS: 'aba', ArrowDown: 'aba', Space: 'salto', KeyJ: 'fuego', KeyX: 'fuego', KeyK: 'especial', KeyC: 'especial', KeyE: 'abordar' };
const ACCIONES = ['salto', 'fuego', 'especial', 'abordar'];
let previo = {}, mandoPausa = false;
addEventListener('keydown', (e) => {
  if (estado === 'juego' && TECLAS[e.code]) { tecla[TECLAS[e.code]] = true; e.preventDefault(); }
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) { if (estado === 'juego') pausar(); else if (estado === 'pausa') seguir(); }
  if (e.code === 'KeyM' && !e.repeat) { if (estado === 'juego') abrirMapa(); else if (estado === 'pausa') seguir(); }
});
addEventListener('keyup', (e) => { if (TECLAS[e.code]) tecla[TECLAS[e.code]] = false; });
function soltarTodo() { for (const k in tecla) tecla[k] = false; toque.x = toque.y = 0; for (const a of ACCIONES) toque[a] = false; document.querySelectorAll('#mandos .on').forEach((b) => b.classList.remove('on')); moverPalanca(0, 0); }

const palanca = $('palanca'), perilla = palanca.firstElementChild; let dedo = null, centro = [0, 0];
function moverPalanca(x, y) { perilla.style.setProperty('--x', x + 'px'); perilla.style.setProperty('--y', y + 'px'); }
function leerPalanca(e) {
  let x = e.clientX - centro[0], y = e.clientY - centro[1]; const l = Math.hypot(x, y), m = 46;
  if (l > m) { x *= m / l; y *= m / l; }
  toque.x = Math.abs(x) < 11 ? 0 : x / m; toque.y = Math.abs(y) < 17 ? 0 : y / m; moverPalanca(x, y);
}
palanca.addEventListener('pointerdown', (e) => { if (dedo !== null) return; dedo = e.pointerId; palanca.setPointerCapture(dedo); const r = perilla.getBoundingClientRect(); centro = [r.left + r.width / 2, r.top + r.height / 2]; if (Math.hypot(e.clientX - centro[0], e.clientY - centro[1]) > 80) centro = [e.clientX, e.clientY]; leerPalanca(e); });
palanca.addEventListener('pointermove', (e) => { if (e.pointerId === dedo) leerPalanca(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) palanca.addEventListener(t, (e) => { if (e.pointerId === dedo) { dedo = null; toque.x = toque.y = 0; moverPalanca(0, 0); } });
document.querySelectorAll('#mandos button').forEach((b) => {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); toque[b.dataset.b] = true; b.classList.add('on'); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { toque[b.dataset.b] = false; b.classList.remove('on'); });
});
for (const t of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.dataset.toque = 1; if (estado === 'juego') $('mandos').hidden = !document.body.dataset.toque; }, true);

function leerControles() {
  let gx = 0, gy = 0; const g = [...(navigator.getGamepads?.() ?? [])].find(Boolean), bt = (i) => !!g?.buttons[i]?.pressed;
  if (g) { gx = Math.abs(g.axes[0]) > .25 ? g.axes[0] : bt(15) - bt(14); gy = Math.abs(g.axes[1]) > .35 ? g.axes[1] : bt(13) - bt(12); if (bt(9) && !mandoPausa) pausar(); mandoPausa = bt(9); }
  ctrl.x = limitar((tecla.der ? 1 : 0) - (tecla.izq ? 1 : 0) + toque.x + gx, -1, 1); ctrl.y = limitar((tecla.aba ? 1 : 0) - (tecla.arr ? 1 : 0) + toque.y + gy, -1, 1);
  ACCIONES.forEach((a, i) => { const v = !!(tecla[a] || toque[a] || bt([0, 2, 1, 3][i])); if (v && !previo[a]) pulso[a] = true; previo[a] = ctrl[a] = v; });
}

// --- Estado ---
let estado = 'portada', J, vista = { w: 800, h: 400, k: 1 }, trozos = new Map(), fondo, temblor = 0, congelado = 0, tAviso = 0;

function cargar(i, desde) {
  const mapa = MUNDOS[i].armar(), tema = TEMAS[i];
  trozos.clear(); if (!fondo || fondo.i !== i) fondo = { i, tiras: [0, 1, 2].map((k) => IMG[`capa${i}${k}`]) };
  J = { i, mapa, tema, t: 0, tiempo: desde?.tiempo ?? 0, caidas: desde?.caidas ?? 0, balas: [], part: [], items: [], golpes: new Map(), enemigos: [], maquinas: [], jefe: null, faroK: 0, ganado: false, jefeHp: desde?.jefeHp, posta: desde?.posta ?? -1, cam: { x: 0, y: 200 }, ultima: null };
  J.piloto = { w: 15, h: 28, x: 3.2 * T, y: 0, vx: 0, vy: 0, cara: 1, hp: 3, max: 3, paso: 0, t: 0, mira: 0, inv: 0, cd: 0, jet: 1, suelo: false };
  for (const m of mapa.maquinas) J.maquinas.push(nuevaMaquina(m.tipo, m.x, m.y));
  for (const e of mapa.enemigos) J.enemigos.push(nuevoEnemigo(e));
  let x = 3.2 * T, y = 11 * T;
  if (J.posta >= 0) { const p = mapa.postas[J.posta]; x = p.x; y = p.y; mapa.postas.forEach((q, k) => (q.on = k <= J.posta)); J.enemigos = J.enemigos.filter((e) => e.x > x + 60); for (const l of mapa.palancas) if (l.x < x) abrir(l, true); }
  J.piloto.x = x; J.piloto.y = y; J.cam.x = x; J.cam.y = y - 200;
}
const nuevaMaquina = (tipo, x, y, hp) => ({ ...MAQ[tipo], tipo, x, y, vx: 0, vy: 0, cara: 1, max: MAQ[tipo].hp, hp: hp ?? MAQ[tipo].hp, paso: 0, t: 0, mira: 0, retro: 0, giro: 0, inv: 0, cd: 0, cde: 0, dash: 0, saltos: 0, suelo: false, alza: 0 });
const nuevoEnemigo = (e) => {
  const b = e.tipo === 'poseida' ? { ...nuevaMaquina(e.extra, e.x, e.y), clase: 'poseida' } : { ...ENE[e.tipo], clase: e.tipo, x: e.x, y: e.y, vx: 0, vy: 0, cara: -1, paso: 0, mira: 0, retro: 0, alza: 0 };
  return { ...b, hp: ENE[e.tipo].hp, y0: e.y, t: azar(0, 6), cd: azar(.8, 2), herido: 0, cara: -1, extra: e.extra };
};
const yo = () => J.maq || J.piloto;
const centroY = (o) => o.y - o.h / 2;

// --- Choques con la cuadrícula ---
const celda = (x, y) => x < 0 || x >= J.mapa.ancho || y >= FILAS ? 1 : y < 0 ? 0 : J.mapa.celdas[y * J.mapa.ancho + x];
const firme = (t) => t === 1 || t === 2 || t === 5;
function choca(x, y, w, h) {
  for (let ty = Math.floor((y - h) / T); ty <= Math.floor((y - .01) / T); ty++) for (let tx = Math.floor((x - w / 2) / T); tx <= Math.floor((x + w / 2 - .01) / T); tx++) if (firme(celda(tx, ty))) return true;
  return false;
}
function mover(o, dt) {
  o.pared = 0; const dx = o.vx * dt;
  if (dx) {
    if (!choca(o.x + dx, o.y, o.w, o.h)) o.x += dx;
    else if (o.suelo && !o.sinEscalon && !choca(o.x + dx, o.y - T, o.w, o.h) && !choca(o.x, o.y - T, o.w, o.h)) { o.x += dx; o.y -= T; o.alza = T; }
    else { o.x = dx > 0 ? Math.floor((o.x + dx + o.w / 2) / T) * T - o.w / 2 - .01 : (Math.floor((o.x + dx - o.w / 2) / T) + 1) * T + o.w / 2 + .01; o.pared = Math.sign(dx); o.vx = 0; }
  }
  const dy = o.vy * dt, ny = o.y + dy; o.suelo = false;
  if (choca(o.x, ny, o.w, o.h)) {
    if (dy >= 0) { o.y = Math.floor((ny - .01) / T) * T; o.suelo = true; } else o.y = (Math.floor((ny - o.h) / T) + 1) * T + o.h + .01;
    o.vy = 0;
  } else {
    const fila = Math.floor(ny / T);
    if (dy >= 0 && !(o.baja > 0) && o.y <= fila * T + .5) for (let tx = Math.floor((o.x - o.w / 2) / T); tx <= Math.floor((o.x + o.w / 2 - .01) / T); tx++) if (celda(tx, fila) === 4) { o.y = fila * T; o.vy = 0; o.suelo = true; return; }
    o.y = ny;
  }
}
function romper(tx, ty) {
  if (celda(tx, ty) !== 2) return; J.mapa.celdas[ty * J.mapa.ancho + tx] = 0; repintar(tx);
  chispas((tx + .5) * T, (ty + .5) * T, 9, J.tema.fragil[0], 190, 5, 500); Sonido.efecto('golpe');
}
/** Los disparos ligeros tumban la columna entera, para que ninguna máquina quede trabada. */
function derrumbar(tx, ty) { let y = ty; while (celda(tx, y - 1) === 2) y--; for (; celda(tx, y) === 2; y++) romper(tx, y); }
function repintar(tx) { Mapa.ensuciar(); const b = Math.floor(tx / 16); trozos.delete(b); if (tx % 16 === 0) trozos.delete(b - 1); if (tx % 16 === 15) trozos.delete(b + 1); }
function abrir(l, callado) {
  if (l.on) return; l.on = true; Mapa.ensuciar(); const g = J.mapa.compuertas[l.id]; for (let y = 0; y <= g.y1; y++) J.mapa.celdas[y * J.mapa.ancho + g.x] = 0;
  if (!callado) { avisar('Compuerta abierta. Vuelve a tu máquina.'); Sonido.efecto('posta'); temblar(5); }
}

// --- Efectos ---
function chispas(x, y, n, color, vel = 160, tam = 3, g = 300, luz = false) { for (let i = 0; i < n && J.part.length < 280; i++) { const a = azar(0, 6.3), v = azar(.2, 1) * vel; J.part.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: azar(.5, 1) * tam, vida: azar(.25, .7), max: .7, color, g, luz }); } }
function temblar(n) { if (!CALMA) temblor = Math.max(temblor, n); }
function explotar(x, y, r, d, mia) {
  Sonido.efecto('boom'); temblar(r / 8); J.part.push({ x, y, vx: 0, vy: 0, r, vida: .22, max: .22, color: '#fff0c0', onda: true });
  chispas(x, y, 14, '#ffb04a', r * 4.5, 5, 200, true); for (let i = 0; i < 7 && J.part.length < 280; i++) { const v = azar(.5, 1.15); J.part.push({ x: x + azar(-r, r) * .4, y: y + azar(-r, r) * .4, vx: azar(-30, 30), vy: azar(-50, -10), r: r * .62 * v, vida: v, max: 1.15, humo: true, giro: azar(0, 6), g: -40 }); }
  for (let ty = Math.floor((y - r) / T); ty <= Math.floor((y + r) / T); ty++) for (let tx = Math.floor((x - r) / T); tx <= Math.floor((x + r) / T); tx++) if (Math.hypot((tx + .5) * T - x, (ty + .5) * T - y) < r + 14) romper(tx, ty);
  if (mia) { for (const e of J.enemigos) if (Math.hypot(e.x - x, centroY(e) - y) < r + e.w / 2) herir(e, d * .6); }
  else { const p = yo(); if (Math.hypot(p.x - x, centroY(p) - y) < r + p.w / 2) danar(d, x); }
}
let relojAviso = 0;
function avisar(t, s = 3.2) { const a = $('aviso'); a.textContent = t; a.classList.add('ver'); tAviso = s; }

// --- Daño ---
function danar(d, desdeX) {
  const p = yo(); if (p.inv > 0 || J.ganado || p.dash > 0 && p.tipo === 'garza') return;
  if (p.escudo && Math.sign(desdeX - p.x) === p.cara) { d *= .2; Sonido.efecto('impacto'); chispas(p.x + p.cara * 30, centroY(p), 6, '#ffe9a8', 160, 3, 200, true); } else Sonido.efecto('golpe');
  p.hp -= d; p.inv = J.maq ? .45 : 1.1; p.vx += Math.sign(p.x - desdeX || 1) * 150; temblar(4); chispas(p.x, centroY(p), 7, '#ff8a6a', 180, 3, 300, true);
  if (p.hp > 0) return;
  if (J.maq) { explotar(p.x, centroY(p), 60, 0, true); J.maq = null; const q = J.piloto; Object.assign(q, { x: p.x, y: p.y - 6, vx: 0, vy: -500, inv: 1.8, jet: 1 }); avisar('Perdiste la máquina. Busca otra o sigue a pie.'); congelado = .06; }
  else caer();
}
function caer() { estado = 'caida'; J.caidas++; Sonido.efecto('boom'); chispas(J.piloto.x, J.piloto.y - 14, 26, '#ffc23d', 240, 4, 300, true); setTimeout(() => { if (estado === 'caida') reaparecer(); }, 1000); }
function reaparecer() {
  const { i, posta, tiempo, caidas, ultima } = J; cargar(i, { posta, tiempo, caidas, jefeHp: J.jefe?.hp ?? J.jefeHp }); const p = J.piloto;
  J.maq = nuevaMaquina(ultima || J.mapa.maquinas[0].tipo, p.x, p.y); J.maq.inv = 2; J.ultima = J.maq.tipo; J.maquinas = J.maquinas.filter((m) => Math.abs(m.x - p.x) > 20);
  Sonido.tension(false); estado = 'juego'; pintarHud(true);
}
function herir(e, d) {
  if (e.hp <= 0) return; e.hp -= d; e.herido = .09; Sonido.efecto('impacto');
  if (e.hp > 0) return;
  if (e.clase === 'jefe') return vencerJefe(e);
  explotar(e.x, centroY(e), 34, 0, true); congelado = Math.max(congelado, .025);
  if (e.clase === 'poseida') { const m = nuevaMaquina(e.tipo, e.x, e.y, Math.ceil(MAQ[e.tipo].hp * .7)); m.cara = e.cara; J.maquinas.push(m); avisar(`${m.nombre} liberada: ya puedes abordarla.`); chispas(e.x, centroY(e), 22, '#ff4a30', 260, 4, -60, true); }
  else if (Math.random() < .36) J.items.push({ x: e.x, y: centroY(e), vy: -240, t: 0 });
}

// --- Jugador ---
const angulo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function apuntar(p) {
  let a = p.cara > 0 ? 0 : Math.PI;
  if (ctrl.y < -.5) a = Math.abs(ctrl.x) > .35 ? (p.cara > 0 ? -.785 : -2.356) : -Math.PI / 2; else if (ctrl.y > .5 && !p.suelo) a = Math.abs(ctrl.x) > .35 ? (p.cara > 0 ? .785 : 2.356) : Math.PI / 2;
  // Ayuda suave: corrige hacia el enemigo más alineado, clave con controles táctiles.
  let mejor = .5, final = a; for (const e of J.enemigos) { const dx = e.x - p.x, dy = centroY(e) - centroY(p); if (Math.hypot(dx, dy) > 430) continue; const b = Math.atan2(dy, dx), d = Math.abs(angulo(b, a)); if (d < mejor) { mejor = d; final = b; } }
  p.angulo = final; const local = p.cara > 0 ? final : Math.PI - final; p.mira = limitar(p.mira + angulo(local, p.mira) * .35, -1.7, 1.7);
}
function disparar(p, a, v, d, tipo, extra = {}) {
  const x = p.x + Math.cos(a) * (p.w / 2 + 6), y = centroY(p) - (p.tipo ? 8 : 0) + Math.sin(a) * 20;
  J.balas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d, tipo, r: 4, vida: 1.1, mia: true, g: 0, ...extra }); chispas(x, y, 2, '#ffe9a8', 90, 3, 0, true);
}
function taladrar(p, d) {
  const x = p.x + Math.cos(p.angulo) * 40, y = centroY(p) + Math.sin(p.angulo) * 34; Sonido.efecto('taladro');
  for (const e of J.enemigos) if (Math.abs(e.x - x) < e.w / 2 + 24 && Math.abs(centroY(e) - y) < e.h / 2 + 24) { herir(e, d); chispas(x, y, 3, '#ffd27a', 200, 3, 300, true); }
  for (let ty = Math.floor((y - 24) / T); ty <= Math.floor((y + 20) / T); ty++) for (let tx = Math.floor((x - 14) / T); tx <= Math.floor((x + 14) / T); tx++) romper(tx, ty);
}
function corrienteEn(o) { return J.mapa.corrientes.some((u) => o.x > u.x0 && o.x < u.x1 && o.y > u.y0 && o.y - o.h < u.y1); }

function actualizarJugador(dt) {
  const p = yo(), m = J.maq, vel = m ? p.vel : 175; p.t += dt; p.inv -= dt; p.cd -= dt; p.baja = (p.baja || 0) - dt; if (m) p.cde -= dt;
  if (Math.abs(ctrl.x) > .15 && !(p.dash > 0)) p.cara = Math.sign(ctrl.x);
  p.escudo = p.tipo === 'yunque' && ctrl.especial; const meta = ctrl.x * vel * (p.escudo ? .4 : 1);
  p.vx += limitar(meta - p.vx, -1, 1) * Math.min(Math.abs(meta - p.vx), (p.suelo ? 1700 : 1050) * dt);
  if (p.suelo) { p.coyote = .1; p.saltos = p.tipo === 'garza' ? 1 : 0; if (!m) p.jet = Math.min(1, p.jet + dt * 3); } else p.coyote -= dt;
  p.previo = pulso.salto ? .12 : (p.previo || 0) - dt;
  if (p.previo > 0) {
    if (ctrl.y > .7 && p.suelo && celda(Math.floor(p.x / T), Math.floor((p.y + 2) / T)) === 4) { p.baja = .2; p.previo = 0; }
    else if (p.coyote > 0 || p.saltos > 0) { if (!(p.coyote > 0)) p.saltos--; p.vy = -(m ? p.salto : 470); p.coyote = p.previo = 0; Sonido.efecto('salto'); chispas(p.x, p.y, 5, J.tema.polvo, 90, 4, 100); }
  }
  if (!ctrl.salto && p.vy < -220) p.vy += 2200 * dt;
  p.planea = false; let g = GRAV;
  if (corrienteEn(p)) { if (ctrl.salto) p.vy = Math.max(-340, p.vy - 3300 * dt); else if (p.vy > 110) p.vy -= 2600 * dt; }
  else if (!m && ctrl.salto && p.jet > 0 && p.vy > -150 && !p.suelo) { p.vy = Math.max(-215, p.vy - 3100 * dt); p.jet -= dt * 1.05; chispas(p.x - p.cara * 6, p.y - 8, 1, '#ffb04a', 60, 4, 500, true); }
  else if (p.tipo === 'garza' && ctrl.salto && p.vy > 90) { p.vy = 90; g = 0; p.planea = true; }
  p.vy = Math.min(820, p.vy + g * dt);
  if (m && pulso.especial && p.cde <= 0 && p.tipo !== 'yunque') { p.dash = p.tipo === 'garza' ? .2 : .42; p.cde = p.tipo === 'garza' ? .75 : 1.2; Sonido.efecto('salto'); }
  if (p.dash > 0) { p.dash -= dt; p.vx = p.cara * (p.tipo === 'garza' ? 640 : 460); if (p.tipo === 'garza') p.vy = 0; else { p.angulo = p.cara > 0 ? 0 : Math.PI; taladrar(p, 20 * dt); } chispas(p.x - p.cara * 18, centroY(p), 1, '#9dfcff', 40, 6, 0, true); if (p.dash <= 0) p.vx = p.cara * vel; }
  apuntar(p); p.retro = Math.max(0, (p.retro || 0) - dt * 7);
  if (ctrl.fuego && !p.escudo) {
    if (p.tipo === 'topo') { p.giro = (p.giro + dt * 5) % 1; p.tal = (p.tal || 0) - dt; if (p.tal <= 0) { p.tal = .1; p.retro = .5; taladrar(p, 1.5); } }
    if (p.cd <= 0) {
      p.cd = m ? p.cad : .24; p.retro = 1;
      if (p.tipo === 'yunque') { disparar(p, p.angulo, 620, 5, 'canon', { r: 7 }); p.vx -= Math.cos(p.angulo) * 70; Sonido.efecto('canon'); }
      else if (p.tipo === 'garza') { disparar(p, p.angulo + azar(-.05, .05), 820, 1, 'rafaga'); Sonido.efecto('rafaga'); }
      else if (p.tipo === 'topo') { disparar(p, p.angulo, 540, 1, 'remache', { g: 500 }); Sonido.efecto('remache'); }
      else { disparar(p, p.angulo, 640, 1, 'pistola', { r: 3 }); Sonido.efecto('pistola'); }
    }
  }
  const antes = p.vy; mover(p, dt); p.paso += Math.abs(p.vx) * dt * (m ? .085 : .16); p.alza = Math.max(0, (p.alza || 0) - 260 * dt);
  if (p.suelo && antes > 520) { chispas(p.x, p.y, 8, J.tema.polvo, 130, 5, 150); if (p.tipo === 'yunque') temblar(4); }
  if (celda(Math.floor(p.x / T), Math.floor((p.y - 4) / T)) === 3 || p.y > 18.3 * T) { p.inv = 0; danar(m ? 3 : 1, p.x); const q = yo(); q.vy = -760; q.y = Math.min(q.y, 18 * T); q.jet = 1; q.saltos = q.tipo === 'garza' ? 1 : 0; chispas(q.x, 18 * T, 16, J.tema.liquido[0], 260, 5, 600, true); }
  if (estado !== 'juego') return;
  if (pulso.abordar) abordar();
  if (J.jefe && !J.ganado && J.jefe.hp > 0) p.x = limitar(p.x, J.mapa.jefe.x0 + 24, J.mapa.jefe.x1 - 24);
}
const cercana = () => J.maquinas.find((m) => Math.abs(m.x - J.piloto.x) < 42 && Math.abs(m.y - J.piloto.y) < 60);
function abordar() {
  if (J.maq) { const m = J.maq; m.escudo = false; m.dash = 0; m.vx = 0; J.maquinas.push(m); J.maq = null; Object.assign(J.piloto, { x: m.x, y: m.y - m.h * .4, vx: 0, vy: -330, cara: m.cara, inv: .4, jet: 1, suelo: false }); if (choca(J.piloto.x, J.piloto.y, 15, 28)) J.piloto.y = m.y; Sonido.efecto('salto'); return; }
  const m = cercana(); if (!m) return; J.maquinas.splice(J.maquinas.indexOf(m), 1); m.cara = J.piloto.cara; m.inv = .6; J.maq = m; J.ultima = m.tipo; Sonido.efecto('abordar'); chispas(m.x, centroY(m), 12, '#9dfcff', 200, 3, 0, true);
}

// --- Enemigos ---
function bala(x, y, vx, vy, d, tipo = 'orbe', extra = {}) { J.balas.push({ x, y, vx, vy, d, tipo, r: 6, vida: 4, mia: false, g: 0, ...extra }); }
function parabola(x, y, tx, ty, t, d) { bala(x, y, (tx - x) / t, (ty - y) / t - 900 * t / 2, d, 'obus', { g: 900, r: 7 }); }
function actualizarEnemigo(e, dt) {
  const p = yo(), dx = p.x - e.x, dy = centroY(p) - centroY(e), lejos = Math.abs(dx);
  e.herido -= dt; if (lejos > 700) return; e.t += dt; e.cd -= dt; e.retro = Math.max(0, (e.retro || 0) - dt * 4); e.alza = Math.max(0, (e.alza || 0) - 260 * dt);
  if (e.clase === 'cangrejo') {
    if (e.suelo) {
      if (lejos < 190 && Math.abs(dy) < 70 && e.cd <= 0) { e.cara = Math.sign(dx); e.vx = e.cara * 250; e.vy = -330; e.cd = 1.5; }
      else { e.vx = e.cara * 62; const tx = Math.floor((e.x + e.cara * 22) / T); if (e.pared || !firme(celda(tx, Math.floor((e.y + 4) / T))) && celda(tx, Math.floor((e.y + 4) / T)) !== 4) e.cara *= -1, e.vx = e.cara * 62; }
    }
    e.sinEscalon = true; e.vy = Math.min(700, e.vy + GRAV * dt); mover(e, dt); if (e.y > 18 * T) e.hp = 0, e.fuera = true;
  } else if (e.clase === 'boya') {
    e.y = e.y0 + Math.sin(e.t * 1.6) * 16; e.x += limitar(dx, -1, 1) * (lejos > 230 && lejos < 480 ? 46 : 0) * dt; e.mira = Math.atan2(dy, dx);
    if (e.cd <= 0 && lejos < 410) { e.cd = 2.3; const l = Math.hypot(dx, dy) || 1; bala(e.x, centroY(e) + 6, dx / l * 195, dy / l * 195, 1); Sonido.efecto('pistola'); }
  } else if (e.clase === 'mortero') {
    e.cara = Math.sign(dx) || 1; e.mira = -.95; if (e.cd <= 0 && lejos < 460) { e.cd = 2.7; e.retro = 1; parabola(e.x, e.y - 24, p.x + p.vx * .5, p.y, 1.15, 2); Sonido.efecto('canon'); }
  } else if (e.clase === 'poseida') {
    const f = MAQ[e.tipo], ideal = e.tipo === 'topo' ? 40 : 210; if (lejos < 460) {
      e.cara = Math.sign(dx) || 1; const q = lejos > ideal + 30 ? 1 : lejos < ideal - 50 ? -1 : 0; if (!(e.dash > 0)) e.vx += (e.cara * q * f.vel * .5 - e.vx) * Math.min(1, dt * 5);
      if ((e.pared || dy < -70 && Math.random() < dt) && e.suelo) e.vy = -f.salto; e.mira = limitar(Math.atan2(dy, Math.abs(dx)), -1.2, .8);
      if (e.cd <= 0) {
        const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l; e.retro = 1;
        if (e.tipo === 'topo') { e.dash = .5; e.cd = 2.2; Sonido.efecto('taladro'); }
        else if (e.tipo === 'yunque') { e.cd = 2; bala(e.x + ux * 28, centroY(e) - 8, ux * 300, uy * 300, 3, 'obus', { r: 7 }); Sonido.efecto('canon'); }
        else { e.rafaga = (e.rafaga || 0) + 1; e.cd = e.rafaga % 4 ? .15 : 1.7; bala(e.x + ux * 24, centroY(e) - 8, ux * 330, uy * 330, 1, 'orbe', { r: 4 }); Sonido.efecto('rafaga'); }
      }
      if (e.dash > 0) { e.dash -= dt; e.vx = e.cara * 330; e.giro = (e.giro + dt * 5) % 1; }
    } else e.vx = 0;
    e.vy = Math.min(800, e.vy + GRAV * dt); mover(e, dt); e.paso += Math.abs(e.vx) * dt * .085;
    if (e.y > 18 * T) e.vy = -760;
  }
  if (e.hp > 0 && Math.abs(dx) < (e.w + p.w) / 2 - 4 && Math.abs(dy) < (e.h + p.h) / 2 - 4) danar(e.dash > 0 ? 3 : 1, e.x);
}

// --- Jefes ---
const ATAQUES = [['golpe', 'abanico', 'lluvia'], ['abanico', 'rayo', 'cria'], ['lluvia', 'golpe', 'rayo', 'cria']];
function iniciarJefe() {
  const z = J.mapa.jefe, hp = [115, 135, 160][z.tipo];
  J.jefe = { clase: 'jefe', tipo: z.tipo, x: (z.x0 + z.x1) / 2 + 120, y: z.y - 420, w: 140, h: 96, hp: J.jefeHp ?? hp, max: hp, fase: 'espera', t: 0, k: 0, n: 0, aviso: 0, abre: 0, herido: 0, bat: 7, onda: 0 };
  J.enemigos = J.enemigos.filter((e) => e.x < z.x0 - 200); J.enemigos.push(J.jefe); Sonido.tension(true); temblar(8);
}
function actualizarJefe(e, dt) {
  const z = J.mapa.jefe, p = yo(), alto = z.y - 178, piso = z.y - 62; e.furia = e.hp < e.max * .45; const v = e.furia ? 1.35 : 1;
  e.t += dt; e.k += dt * v; e.herido -= dt; e.aviso -= dt; e.bat -= dt; const hacia = (x, vel) => { e.x += limitar(x - e.x, -vel * dt, vel * dt); }; e.x = limitar(e.x, z.x0 + 90, z.x1 - 90);
  const flotar = () => { e.y += (alto + Math.sin(e.t * 2) * 12 - e.y) * Math.min(1, dt * 3); }, pasar = (f) => { e.fase = f; e.k = 0; e.n = 0; };
  if (e.bat <= 0) { e.bat = 11; J.items.push({ x: azar(z.x0 + 120, z.x1 - 120), y: z.y - 330, vy: 0, t: 0 }); }
  e.abre += ((e.aviso > 0 || e.fase === 'rayo' || e.fase === 'lluvia' ? 1 : 0) - e.abre) * Math.min(1, dt * 9);
  if (e.fase === 'espera') { flotar(); hacia(p.x + (p.x < e.x ? 190 : -190), 120 * v); if (e.k > 1.25) { const l = ATAQUES[e.tipo]; e.i = ((e.i ?? -1) + 1) % l.length; pasar(l[e.i]); e.aviso = .55 / v; } }
  else if (e.fase === 'abanico') { flotar(); if (e.k > .55 + e.n * .45) { const a = Math.atan2(centroY(p) - e.y, p.x - e.x); for (let i = -2; i <= 2; i++) bala(e.x, e.y + 14, Math.cos(a + i * .24) * 215, Math.sin(a + i * .24) * 215, 1); Sonido.efecto('canon'); if (++e.n > 2) pasar('espera'); } }
  else if (e.fase === 'lluvia') { flotar(); if (e.k > .5 + e.n * .15) { parabola(e.x + azar(-40, 40), e.y - 60, p.x + azar(-170, 170), z.y, azar(1.25, 1.7), 2); Sonido.efecto('remache'); if (++e.n > 8) pasar('espera'); } }
  else if (e.fase === 'cria') { flotar(); if (e.k > .6) { if (J.enemigos.length < 4) for (const s of [-1, 1]) { const n = nuevoEnemigo({ tipo: e.tipo === 1 ? 'boya' : 'cangrejo', x: e.x + s * 70, y: e.y + 40 }); n.y0 = z.y - 190; J.enemigos.push(n); } chispas(e.x, e.y, 16, '#ff4a30', 240, 4, 0, true); pasar('espera'); } }
  else if (e.fase === 'rayo') { flotar(); if (e.k < .9) e.aviso = .1; else { hacia(p.x, 88 * v); e.rayo = true; if (Math.abs(p.x - e.x) < p.w / 2 + 13 && p.y > e.y) danar(2, e.x); chispas(e.x + azar(-10, 10), z.y, 2, '#ffb080', 200, 3, 200, true); Sonido.efecto('taladro'); if (e.k > 3) { e.rayo = false; pasar('espera'); } } }
  else if (e.fase === 'golpe') {
    if (e.n === 0) { e.y += (alto - 20 - e.y) * dt * 5; hacia(p.x, 330 * v); if (e.k > .95) { e.n = 1; e.k = 0; e.aviso = .4; } }
    else if (e.n === 1) { if (e.k > .42) { e.n = 2; e.caida = 0; } }
    else if (e.n === 2) { e.caida += 3400 * dt; e.y += e.caida * dt; if (e.y >= piso) { e.y = piso; e.n = 3; e.k = 0; temblar(13); Sonido.efecto('boom'); chispas(e.x, z.y, 24, J.tema.polvo, 330, 7, 400); for (const s of [-1, 1]) bala(e.x + s * 60, z.y - 14, s * 270, 0, 2, 'onda', { r: 13, vida: 1.5 }); } }
    else if (e.k > 1.15) pasar('espera');
  }
  const dx = Math.abs(p.x - e.x), dy = Math.abs(centroY(p) - e.y); if (dx < 74 + p.w / 2 && dy < 44 + p.h / 2) danar(2, e.x);
}
function vencerJefe(e) {
  J.enemigos.length = 0; J.balas = J.balas.filter((b) => b.mia); Sonido.tension(false); congelado = .18; J.muerteJefe = { ...e, k: 0 }; avisar('Camino libre. Llega al faro y enciéndelo.', 5);
}

// --- Paso de simulación ---
function paso(dt) {
  J.t += dt; if (!J.ganado) J.tiempo += dt; const mapa = J.mapa; actualizarJugador(dt); for (const a of ACCIONES) pulso[a] = false; if (estado !== 'juego') return; const p = yo();
  for (const m of J.maquinas) { m.vy = Math.min(800, m.vy + GRAV * dt); m.vx = 0; mover(m, dt); m.mira *= .9; m.alza = 0; if (m.y > 18 * T) { m.y = 18 * T; m.vy = -200; } }
  for (const e of [...J.enemigos]) { if (e.clase === 'jefe') actualizarJefe(e, dt); else actualizarEnemigo(e, dt); if (estado !== 'juego') return; }
  J.enemigos = J.enemigos.filter((e) => e.hp > 0);
  for (const b of J.balas) {
    b.vida -= dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; const tx = Math.floor(b.x / T), ty = Math.floor(b.y / T), k = celda(tx, ty);
    if (firme(k)) {
      b.vida = 0; if (b.tipo === 'canon') explotar(b.x, b.y, 46, 5, true); else if (b.tipo === 'obus') explotar(b.x, b.y, 40, b.d, false);
      else { chispas(b.x, b.y, 3, b.mia ? '#ffe9a8' : '#ff6a48', 110, 2.5, 200, true); if (k === 2 && b.mia) { const id = ty * mapa.ancho + tx, n = (J.golpes.get(id) || 0) + 1; J.golpes.set(id, n); if (n > 4) derrumbar(tx, ty); } }
      continue;
    }
    if (b.mia) { for (const e of J.enemigos) if (Math.abs(b.x - e.x) < e.w / 2 + b.r && Math.abs(b.y - (e.clase === 'jefe' ? e.y : centroY(e))) < e.h / 2 + b.r) { b.vida = 0; herir(e, b.d); if (b.tipo === 'canon') explotar(b.x, b.y, 46, 2, true); else chispas(b.x, b.y, 3, '#ffd27a', 130, 3, 200, true); break; } }
    else if (Math.abs(b.x - p.x) < p.w / 2 + b.r - 2 && Math.abs(b.y - centroY(p)) < p.h / 2 + b.r - 2) { b.vida = 0; if (b.tipo === 'obus') explotar(b.x, b.y, 40, b.d, false); else danar(b.d, b.x); if (estado !== 'juego') return; }
  }
  J.balas = J.balas.filter((b) => b.vida > 0);
  for (const q of J.items) { q.t += dt; q.vy = Math.min(260, q.vy + 700 * dt); const ny = q.y + q.vy * dt; if (!firme(celda(Math.floor(q.x / T), Math.floor((ny + 10) / T)))) q.y = ny; else q.vy = 0; if (Math.hypot(q.x - p.x, q.y - centroY(p)) < p.h / 2 + 18) { q.t = 99; p.hp = Math.min(p.max, p.hp + (J.maq ? 4 : 1)); Sonido.efecto('bateria'); chispas(q.x, q.y, 10, '#9dfcff', 170, 3, 0, true); } }
  J.items = J.items.filter((q) => q.t < 16);
  mapa.postas.forEach((q, i) => { if (!q.on && Math.abs(q.x - p.x) < 34 && Math.abs(q.y - p.y) < 100) { q.on = true; J.posta = i; J.piloto.hp = 3; if (J.maq) J.maq.hp = Math.min(J.maq.max, J.maq.hp + 6); avisar('Baliza encendida', 1.6); Sonido.efecto('posta'); chispas(q.x, q.y - 50, 14, '#ffe08a', 200, 4, 0, true); } });
  for (const l of mapa.palancas) if (!l.on && !J.maq && Math.abs(l.x - p.x) < 24 && Math.abs(l.y - p.y) < 34) abrir(l);
  if (!J.pista) for (const l of mapa.palancas) { const g = mapa.compuertas[l.id]; if (!l.on && Math.abs(p.x - g.x * T) < 90) { avisar('Compuerta cerrada. Baja de la máquina y entra al pozo angosto.', 5); J.pista = true; } }
  for (const q of mapa.chorros) { const f = (J.t + q.fase) % 3.4; q.k = f > 2.2 ? 1 : f > 1.5 ? .15 : 0; if (q.k === 1) { if (Math.abs(p.x - q.x) < p.w / 2 + 10 && p.y > q.y - 130 && p.y <= q.y + 6) danar(2, q.x); if (estado !== 'juego') return; } }
  if (mapa.jefe && !J.jefe && p.x > mapa.jefe.x0 + 70) iniciarJefe();
  if (J.muerteJefe) { const m = J.muerteJefe; m.k += dt; m.y += 26 * dt; if (m.k < 1.6 && Math.random() < dt * 9) explotar(m.x + azar(-80, 80), m.y + azar(-50, 50), 44, 0, true); if (m.k > 1.7) { explotar(m.x, m.y, 120, 0, true); J.muerteJefe = null; J.vencido = true; } }
  if (J.vencido && !J.ganado && Math.abs(p.x - mapa.faro) < 44) { J.ganado = true; Sonido.efecto('faro'); setTimeout(terminar, 2600); }
  if (J.ganado) J.faroK = Math.min(1, J.faroK + dt);
}
function pasoEfectos(dt) { for (const q of J.part) { q.vida -= dt; q.vy += (q.g || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt; } J.part = J.part.filter((q) => q.vida > 0); temblor = Math.max(0, temblor - dt * 28); if (tAviso > 0 && (tAviso -= dt) <= 0) $('aviso').classList.remove('ver'); }
function pasoCamara(dt) {
  const p = yo(), z = J.mapa.jefe, a = J.cam, W = vista.w, H = vista.h, f = 1 - Math.exp(-dt * 5); let x = p.x + p.cara * W * .1 - W / 2, y = p.y - H * .62; if (J.jefe) y = z.y - H * .74;
  const encerrado = J.jefe && J.jefe.hp > 0; const i = encerrado ? z.x0 : 0, d = encerrado ? z.x1 : J.mapa.ancho * T; x = d - i < W ? (i + d - W) / 2 : limitar(x, i, d - W); const margen = H > 560 ? 170 : 0;
  a.x += (x - a.x) * f; a.y += (limitar(y, Math.min(0, FILAS * T - H + margen), FILAS * T - H + margen) - a.y) * f;
}

// --- Dibujo del cuadro ---
function dibujarFondo(cx, cy, t) {
  const { w, h } = vista, tema = TEMAS[fondo.i], base = h * .39 + (432 - cy) * .42, H0 = Math.max(base + 60, h * .7), e = Math.max(w / 1100, H0 / 520);
  c.fillStyle = tema.capas[0]; c.fillRect(0, 0, w, h); c.drawImage(IMG['cielo' + fondo.i], -(1100 * e - w) * tema.sol, H0 - 520 * e, 1100 * e, 520 * e);
  fondo.tiras.forEach((tira, k) => { const v = [.1, .22, .4][k], y = base - 430 + k * 14; let x = -(((cx * v) % ANCHO_TIRA) + ANCHO_TIRA) % ANCHO_TIRA; for (; x < w; x += ANCHO_TIRA) c.drawImage(tira, x, y, ANCHO_TIRA + .5, ALTO_TIRA); if (y + ALTO_TIRA < h) { c.fillStyle = tema.capas[k]; c.fillRect(0, y + ALTO_TIRA - 1, w, h); } });
  const g = c.createLinearGradient(0, h * .3, 0, h); g.addColorStop(0, tema.bruma + '00'); g.addColorStop(1, tema.bruma + '88'); c.fillStyle = g; c.fillRect(0, 0, w, h);
}
function dibujarLiquido(cx, t) {
  const [a, b] = J.tema.liquido, y = 18 * T; const g = c.createLinearGradient(0, y - 8, 0, y + 60); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g;
  for (let tx = Math.max(0, Math.floor(cx / T)); tx <= (cx + vista.w) / T; tx++) { if (celda(tx, 18) !== 3) continue; const x = tx * T; c.beginPath(); c.moveTo(x, y + 64); for (let i = 0; i <= 4; i++) { const q = x + i * 8; c.lineTo(q, y - 3 + Math.sin(q * .06 + t * 1.5) * 2.2 + Math.sin(q * .17 - t * 2.1) * .9); } c.lineTo(x + T + .5, y + 64); c.fill(); c.strokeStyle = J.tema.brillo; c.lineWidth = 1.2; c.globalAlpha = .6; c.beginPath(); for (let i = 0; i <= 4; i++) { const q = x + i * 8; c.lineTo(q, y - 2.6 + Math.sin(q * .06 + t * 1.5) * 2.2 + Math.sin(q * .17 - t * 2.1) * .9); } c.stroke(); c.globalAlpha = 1; if (tx % 2 === 0) halo(c, x + 16, y + 2, J.i === 2 ? 80 : 40, J.tema.brillo, J.i === 2 ? .5 : .14); }
}
function dibujar() {
  const { w, h, k } = vista, t = J.t; c.setTransform(k, 0, 0, k, 0, 0); let cx = J.cam.x, cy = J.cam.y; if (temblor > 0) { cx += azar(-1, 1) * temblor; cy += azar(-1, 1) * temblor; }
  dibujarFondo(cx, cy, t); c.save(); c.translate(-cx, -cy); const mapa = J.mapa, visible = (x, m = 90) => x > cx - m && x < cx + w + m;
  for (const u of mapa.corrientes) if (u.x1 > cx && u.x0 < cx + w) { { const g = c.createLinearGradient(0, u.y0, 0, u.y1); g.addColorStop(0, '#a8c8cc00'); g.addColorStop(1, '#a8c8cc26'); c.fillStyle = g; c.fillRect(u.x0, u.y0, u.x1 - u.x0, u.y1 - u.y0); } for (let i = 0; i < 12; i++) { const x = u.x0 + 8 + (i * 37) % (u.x1 - u.x0 - 16), alto = u.y1 - u.y0, y = u.y1 - ((t * 170 + i * 71) % alto); c.globalAlpha = .32 * Math.min(1, (y - u.y0) / 60); linea(c, [x, y, x, Math.min(u.y1, y + 34)], 1.2, '#dcecec'); } c.globalAlpha = 1; }
  if (visible(mapa.faro, 800)) dibujarFaro(c, mapa.faro, mapa.jefe.y, J.faroK, t);
  dibujarLiquido(cx, t);
  const e0 = Math.min(2, Math.max(1, k)); for (let b = Math.floor(cx / T / 16); b <= Math.floor((cx + w) / T / 16); b++) { if (b < 0 || b * 16 >= mapa.ancho) continue; let q = trozos.get(b); if (!q) { q = dibujarTrozo(mapa, J.i, b * 16, e0); trozos.set(b, q); if (trozos.size > 6) trozos.delete(trozos.keys().next().value); } c.drawImage(q, b * 16 * T, 0, 16 * T + .8, FILAS * T); }
  if (cy + h > FILAS * T) { c.fillStyle = '#060708'; c.fillRect(cx - 5, FILAS * T - 1, w + 10, cy + h - FILAS * T + 6); }
  for (const l of mapa.palancas) { const g = mapa.compuertas[l.id]; if (!l.on && visible(g.x * T)) { for (let y = 0; y <= g.y1; y++) c.drawImage(IMG.compuerta, g.x * T, y * T, T, T + .5); } if (visible(l.x)) { c.drawImage(IMG.palanca, l.x - 14, l.y - 28, 28, 30); linea(c, [l.x, l.y - 9, l.x + (l.on ? 9 : -9), l.y - 21], 2.6, '#9a9c9a'); circ(c, l.x + (l.on ? 9 : -9), l.y - 21, 3, l.on ? '#5fae78' : '#c23a24'); halo(c, l.x, l.y - 16, 32, l.on ? '#6fd08c' : '#ff5b4a', .7); } if (visible(l.x - 4 * T, 200) && !l.on) { const px = (Math.floor(l.x / T) - (J.i === 2 ? 5 : 4) + .5) * T, py = l.y - 3 * T - 24 + Math.sin(t * 5) * 4; pol(c, [px - 9, py, px + 9, py, px, py + 12], '#ffc23d'); } }
  for (const q of mapa.postas) if (visible(q.x)) { c.drawImage(IMG.baliza, q.x - 16, q.y - 69, 32, 72); if (q.on) { halo(c, q.x - 1, q.y - 53, 46 + Math.sin(t * 4) * 5, '#ffb040'); halo(c, q.x - 1, q.y - 53, 11, '#fff2d0'); } }
  for (const q of mapa.chorros) if (visible(q.x)) { caja(c, q.x - 14, q.y - 5, 28, 6, 2, '#1c0c16'); if (q.k > 0) { const a = q.k === 1 ? 130 : 20; c.globalAlpha = q.k === 1 ? .8 : .5; for (let i = 0; i < 7; i++) { const u = ((t * 2.6 + i / 7) % 1), R = 7 + u * 17; c.globalAlpha = (q.k === 1 ? .8 : .4) * (1 - u * .75); c.drawImage(mancha('#d8d2c8'), q.x - R + Math.sin(t * 9 + i * 2) * u * 5, q.y - 4 - u * a - R, R * 2, R * 2); } c.globalAlpha = 1; } }
  for (const m of J.maquinas) if (visible(m.x)) { dibujarMaquina(c, m, 'libre'); if (!J.maq) { const y = m.y - m.h - 22 + Math.sin(t * 5) * 3; pol(c, [m.x - 8, y, m.x + 8, y, m.x, y + 11], '#fff0d2'); } }
  for (const q of J.items) if (q.t < 12 || Math.sin(t * 24) > 0) { halo(c, q.x, q.y, 24, '#58d8a0', .8); caja(c, q.x - 6, q.y - 9, 12, 18, 1.5, '#24292b'); caja(c, q.x - 6, q.y - 9, 3, 18, 1, '#4d5557'); caja(c, q.x - 2.5, q.y - 11, 5, 3, 1, '#8d9290'); for (let i = 0; i < 3; i++) caja(c, q.x - 2, q.y + 3 - i * 5, 6, 3, .5, '#7dffc4'); }
  for (const e of J.enemigos) { if (!visible(e.x, 140)) continue; if (e.clase === 'jefe') { if (e.fase === 'rayo') { const y = J.mapa.jefe.y; c.globalAlpha = e.rayo ? 1 : .4 + .3 * Math.sin(t * 40); if (e.rayo) { for (const [a, q, z] of [[26, '#ff3a18', .55], [12, '#ff8a4a', .9], [5, '#fff4e4', 1]]) { const g = c.createLinearGradient(e.x - a, 0, e.x + a, 0); g.addColorStop(0, q + '00'); g.addColorStop(.5, q); g.addColorStop(1, q + '00'); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = z; c.fillStyle = g; c.fillRect(e.x - a, e.y + 20, a * 2, y - e.y - 20); c.restore(); } halo(c, e.x, y, 80, '#ff5a30'); halo(c, e.x, y, 26, '#fff0d8'); } else c.fillStyle = '#ff4a30', c.fillRect(e.x - 1.5, e.y + 30, 3, y - e.y - 30); c.globalAlpha = 1; } dibujarJefe(c, e); }
    else if (e.clase === 'poseida') { dibujarMaquina(c, e, 'oxido'); halo(c, e.x + e.cara * 14, e.y - e.h * .78, 17, '#ff3020', .9); }
    else { c.save(); c.translate(e.x, (e.clase === 'boya' ? centroY(e) : e.y) + (e.alza || 0)); if (e.clase !== 'boya') c.scale(e.cara, 1); DIBUJO_ENEMIGO[e.clase](c, e); c.restore(); }
    if (e.herido > 0) halo(c, e.x, e.clase === 'jefe' ? e.y : centroY(e), e.w * .7, '#ffe2c0', .6); }
  if (J.muerteJefe) dibujarJefe(c, { ...J.muerteJefe, aviso: 1, t });
  const p = yo(); if (estado !== 'caida' && (p.inv <= 0 || Math.sin(t * 42) > -.3)) { if (J.maq) { dibujarMaquina(c, p, 'propia'); if (p.dash > 0) halo(c, p.x, centroY(p), 60, '#9dfcff', .8); } else dibujarPiloto(c, p); }
  for (const b of J.balas) { if (!visible(b.x)) continue; const a = Math.atan2(b.vy, b.vx), col = b.mia ? (b.tipo === 'canon' ? '#ff9a3c' : '#ffc870') : b.tipo === 'obus' ? '#ff8a3c' : '#ff6a48'; halo(c, b.x, b.y, b.r * 3.4, col, .85); if (b.tipo === 'onda') { c.globalAlpha = Math.min(1, b.vida * 2); for (let i = 0; i < 3; i++) humo(c, b.x - Math.sign(b.vx) * i * 9, b.y - 2 - i * 4, 22 - i * 4, b.vida * 7 + i, .85); halo(c, b.x + Math.sign(b.vx) * 8, b.y + 8, 20, '#ffb060', .8); c.globalAlpha = 1; } else if (b.tipo === 'orbe' || b.tipo === 'obus') { circ(c, b.x, b.y, b.r, col); circ(c, b.x, b.y, b.r * .5, '#fff'); } else linea(c, [b.x - Math.cos(a) * b.r * 3, b.y - Math.sin(a) * b.r * 3, b.x, b.y], b.r, '#fff7df'); }
  for (const q of J.part) { const a = Math.max(0, q.vida / q.max); if (q.onda) { c.globalAlpha = 1; halo(c, q.x, q.y, q.r * 2.6, '#ff9a3c', a); halo(c, q.x, q.y, q.r * (1.5 - a * .4), '#fff2d8', a); } else if (q.humo) humo(c, q.x, q.y, q.r * (1.7 - a), q.giro + q.vida, Math.min(.85, a * 1.3)); else if (q.luz) { c.globalAlpha = Math.min(1, a * 1.6); const v = Math.min(.05, 9 / (Math.hypot(q.vx, q.vy) + 1)); c.globalCompositeOperation = 'lighter'; linea(c, [q.x, q.y, q.x - q.vx * v, q.y - q.vy * v], Math.max(.7, q.r * .42 * a), q.color); c.globalCompositeOperation = 'source-over'; } else if (q.color === J.tema.polvo) { c.globalAlpha = Math.min(.5, a * .8); const R = q.r * (3.4 - a * 1.6); c.drawImage(mancha(q.color), q.x - R, q.y - R, R * 2, R * 2); } else { c.globalAlpha = Math.min(.8, a * 1.4); const R = q.r * (.5 + a * .5); c.save(); c.translate(q.x, q.y); c.rotate(q.vida * 9 + q.r); c.fillStyle = q.color; c.fillRect(-R * .6, -R * .45, R * 1.2, R * .9); c.restore(); } } c.globalAlpha = 1;
  c.restore(); for (let i = 0; i < 16; i++) { const x = ((i * 131 + t * (12 + i) - cx * .7) % (w + 40) + w + 40) % (w + 40) - 20, y = (i * 67 + Math.sin(t * .7 + i) * 26) % h; c.globalAlpha = .28; circ(c, x, y, .5 + i % 3 * .4, J.tema.polvo); } c.globalAlpha = 1; vineta();
}
let sombra; function vineta() { const { w, h } = vista; if (!sombra || sombra.w !== w || sombra.h !== h) { const g = c.createRadialGradient(w / 2, h * .48, Math.min(w, h) * .45, w / 2, h / 2, Math.hypot(w, h) * .56); g.addColorStop(0, '#00000000'); g.addColorStop(1, '#000000b0'); sombra = { w, h, g }; } c.fillStyle = sombra.g; c.fillRect(0, 0, w, h); }

let tPortada = 0;
function dibujarPortada(dt) {
  tPortada += dt; const { w, h, k } = vista, t = tPortada; c.setTransform(k, 0, 0, k, 0, 0); const cx = CALMA ? 200 : 200 + t * 34; dibujarFondo(cx, 150, t); const alta = h > w, y = alta ? h * .9 : h * .86, e = alta ? 1.5 : Math.min(2.1, w / 480);
  const pat = c.createPattern(IMG['suelo' + fondo.i], 'repeat'); pat.setTransform(new DOMMatrix([.5, 0, 0, .5, -cx % 256, y])); c.fillStyle = pat; c.fillRect(0, y, w, h); const so = c.createLinearGradient(0, y, 0, h); so.addColorStop(0, '#ffd9a022'); so.addColorStop(.08, '#00000055'); so.addColorStop(1, '#000000cc'); c.fillStyle = so; c.fillRect(0, y, w, h);
  const base = { suelo: true, cara: 1, mira: -.1 + Math.sin(t) * .12, retro: 0, giro: 0, paso: CALMA ? .8 : t * 4.4, t, vx: CALMA ? 0 : 90 };
  c.save(); c.translate(w * (alta ? .5 : .82), y); c.scale(e, e); dibujarMaquina(c, { ...base, tipo: 'topo', x: 66, y: 0, paso: base.paso * 1.3 }, 'propia'); dibujarMaquina(c, { ...base, tipo: 'garza', x: -58, y: 0, paso: base.paso * 1.1 }, 'propia'); dibujarMaquina(c, { ...base, tipo: 'yunque', x: 5, y: 2 }, 'propia'); dibujarPiloto(c, { ...base, x: alta ? 100 : -92, y: 0, paso: base.paso * 1.6 }); c.restore(); vineta();
}

// --- Interfaz ---
let hudPrevio = '';
function pintarHud(forzar) {
  const p = yo(), clave = [p.nombre, Math.ceil(p.hp * 4), J.piloto.hp, J.jefe?.hp | 0, !!J.maq, !J.maq && !!cercana()].join(); if (clave === hudPrevio && !forzar) return; hudPrevio = clave;
  $('nombre').textContent = J.maq ? p.nombre : 'A pie'; $('barra').hidden = !J.maq; $('barra').firstElementChild.style.transform = `scaleX(${limitar(p.hp / p.max, 0, 1)})`;
  $('corazones').innerHTML = [1, 2, 3].map((i) => `<i class="${J.piloto.hp >= i ? '' : 'no'}"></i>`).join(''); const j = J.jefe; $('jefe').hidden = !(j && j.hp > 0); if (j) { $('jefe').firstElementChild.textContent = MUNDOS[J.i].jefe; $('jefe').querySelector('i').style.transform = `scaleX(${limitar(j.hp / j.max, 0, 1)})`; }
  $('b-abordar').textContent = J.maq ? 'Bajar' : 'Subir'; $('b-abordar').style.opacity = J.maq || cercana() ? 1 : .35;
}
const reloj = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function dialogo(titulo, texto, botones, cuerpo) { const s = $('dialogo').querySelector('section'); s.replaceChildren(...(cuerpo ? [cuerpo].flat() : [])); s.scrollTop = 0; $('dialogo').firstElementChild.className = cuerpo ? 'ancho' : ''; $('dialogo').querySelector('p').hidden = !texto; $('dialogo').querySelector('h2').textContent = titulo; $('dialogo').querySelector('p').textContent = texto; $('dialogo').querySelector('footer').replaceChildren(...botones.map(([t, f]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { $('dialogo').hidden = true; f(); }; return b; })); $('dialogo').hidden = false; $('dialogo').querySelector('footer button').focus({ preventScroll: true }); }
function mostrarPortada() {
  estado = 'portada'; Sonido.callar(); $('dialogo').hidden = $('hud').hidden = $('mandos').hidden = true; $('portada').hidden = false; $('aviso').classList.remove('ver'); cargar(avance.abierto);
  $('mundos').replaceChildren(...MUNDOS.map((m, i) => { const b = document.createElement('button'), cerrado = i > avance.abierto; b.className = 'mundo'; b.style.backgroundImage = `linear-gradient(rgb(12 14 16/.35),rgb(12 14 16/.86)),url(recursos/capa${i}2.webp),url(recursos/cielo${i}.webp)`; b.disabled = cerrado; const n = document.createElement('b'), s = document.createElement('span'); n.textContent = m.nombre; s.textContent = cerrado ? 'Enciende el faro anterior' : avance.tiempos[i] ? `Mejor tiempo ${reloj(avance.tiempos[i])}` : m.nota; b.append(n, s); b.onclick = () => (avance.visto ? jugar(i) : verControles(() => jugar(i), 'Jugar')); return b; }));
}
function jugar(i, desde) { Sonido.iniciar(); Sonido.musica(i); cargar(i, desde); if (desde) { J.maq = nuevaMaquina(J.mapa.maquinas[0].tipo, J.piloto.x, J.piloto.y); J.ultima = J.maq.tipo; } estado = 'juego'; soltarTodo(); for (const a of ACCIONES) { pulso[a] = false; previo[a] = true; } $('portada').hidden = $('dialogo').hidden = true; $('hud').hidden = false; $('mandos').hidden = !(document.body.dataset.toque || matchMedia('(pointer: coarse)').matches); avisar(MUNDOS[i].inicio, 5); pintarHud(true); }
// --- Apartado de controles, consejos y mapa ampliado ---
const CONTROLES = [['Moverse', 'A D o ← →', 'Palanca', 'Palanca izquierda'], ['Disparar', 'J o X', 'Fuego', 'X / cuadrado'], ['Apuntar arriba', 'W o ↑', 'Palanca arriba', 'Palanca arriba'], ['Saltar', 'Espacio', 'Salto', 'A / cruz'], ['Especial', 'K o C', 'Especial', 'B / círculo'], ['Subir o bajar del robot', 'E', 'Subir / Bajar', 'Y / triángulo'], ['Mapa', 'M', 'Tocar el mapa', ''], ['Pausa', 'P', 'II', 'Start']];
const nodo = (html) => { const d = document.createElement('div'); d.innerHTML = html; return [...d.childNodes]; };
function verControles(volver, texto = 'Volver') {
  avance.visto = true; guardar(); const teclas = (t) => t.split(' ').map((k) => (k === 'o' ? 'o' : `<kbd>${k}</kbd>`)).join(' ');
  dialogo('Controles', '', [[texto, volver]], nodo(`<table><thead><tr><th>Acción</th><th>Teclado</th><th>Toque</th><th>Mando</th></tr></thead><tbody>${CONTROLES.map(([a, t, q, m]) => `<tr><td>${a}</td><td>${teclas(t)}</td><td>${q}</td><td>${m}</td></tr>`).join('')}</tbody></table>`));
}
function verRobots() {
  dialogo('Robots y consejos', '', [['Volver', mostrarPortada]], nodo(`<ul><li>Yunque: cañón explosivo que rompe roca. Su especial es un escudo que frena los golpes de frente.</li><li>Garza: disparo rápido y doble salto. Planea si mantienes el salto; su especial es un impulso.</li><li>Topo: broca que destroza lo que toca. Su especial es una embestida.</li><li>A pie cabes en los pozos angostos y vuelas un momento si mantienes el salto.</li><li>¿Compuerta cerrada? Baja del robot, entra al pozo marcado con una flecha y toca la palanca.</li><li>Los robots oscuros con óptica roja están poseídos. Al vencerlos quedan libres para ti.</li></ul>`));
}
function verMapa() {
  const l = document.createElement('canvas'), ley = document.createElement('div'); l.className = 'plano'; ley.className = 'leyenda';
  for (const [t, n] of [['tu', 'Tú'], ['libre', 'Robot libre'], ['enemigo', 'Enemigo cercano'], ['palanca', 'Palanca'], ['baliza', 'Baliza'], ['faro', 'Faro, tu meta']]) { const s = document.createElement('span'); s.append(Mapa.icono(t), n); ley.append(s); }
  dialogo(MUNDOS[J.i].nombre, '', [['Continuar', seguir], ['Menú de pausa', menuPausa]], [l, ley]); Mapa.dibujar(l, J, yo(), 4.5);
}
function detener() { if (estado !== 'juego') return false; estado = 'pausa'; soltarTodo(); Sonido.pausar(true); return true; }
function pausar() { if (detener()) menuPausa(); }
function abrirMapa() { if (detener()) verMapa(); }
function menuPausa() { dialogo('En pausa', `${MUNDOS[J.i].nombre}, tiempo ${reloj(J.tiempo)}`, [['Continuar', seguir], ['Controles', () => verControles(menuPausa)], ['Mapa', verMapa], ['Salir al inicio', () => { Sonido.pausar(false); mostrarPortada(); }]]); }
function seguir() { $('dialogo').hidden = true; Sonido.pausar(false); estado = 'juego'; }
function terminar() {
  if (estado !== 'juego') return; estado = 'fin'; const i = J.i, t = J.tiempo, mejor = !avance.tiempos[i] || t < avance.tiempos[i]; if (mejor) avance.tiempos[i] = t; avance.abierto = Math.max(avance.abierto, Math.min(2, i + 1)); guardar(); $('mandos').hidden = true;
  const datos = `Tiempo ${reloj(t)}${mejor ? ', tu mejor marca' : ''}. Caídas: ${J.caidas}.`;
  if (i < 2) dialogo('Faro encendido', datos, [[`Ir a ${MUNDOS[i + 1].nombre}`, () => jugar(i + 1)], ['Volver al inicio', mostrarPortada]]); else dialogo('La marea se detuvo', `${datos} Los tres faros alumbran y las máquinas vuelven a dormir.`, [['Volver al inicio', mostrarPortada], ['Repetir', () => jugar(2)]]);
}
$('pausa').onclick = pausar; $('mini').onclick = abrirMapa; $('b-controles').onclick = () => verControles(mostrarPortada); $('b-robots').onclick = verRobots; document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); }); addEventListener('blur', soltarTodo);

function ajustar() { const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1), k = Math.min(h / 400, w / 440); lienzo.width = Math.round(w * d); lienzo.height = Math.round(h * d); if (Math.abs(vista.k - k * d) > .3) trozos.clear(); vista = { w: w / k, h: h / k, k: k * d }; }
addEventListener('resize', ajustar);

// --- Bucle: simulación fija a 60 Hz ---
let anterior = 0, resto = 0, tMini = 0; const DT = 1 / 60;
function cuadro(ms) {
  requestAnimationFrame(cuadro); const dt = Math.min(.1, (ms - anterior) / 1000 || 0); anterior = ms;
  if (estado === 'portada') return dibujarPortada(dt); if (estado === 'pausa' || estado === 'fin') return;
  resto += dt; if (resto >= DT) leerControles();
  while (resto >= DT) { resto -= DT; if (congelado > 0) { congelado -= DT; continue; } if (estado === 'juego') paso(DT); pasoEfectos(DT); pasoCamara(DT); }
  if (estado === 'juego') pintarHud(); dibujar();
  // El mini mapa se refresca unas 8 veces por segundo; en la arena del jefe no hace falta.
  const oculto = !!(J.jefe && J.jefe.hp > 0); if ($('mini').hidden !== oculto) $('mini').hidden = oculto; if (!oculto && (tMini -= dt) <= 0) { tMini = .12; Mapa.dibujar($('mini').firstElementChild, J, yo(), 2.1); }
}
ajustar(); estado = 'carga';
cargarImagenes((k) => ($('carga').querySelector('i i').style.transform = `scaleX(${k})`)).then(() => { $('carga').remove(); mostrarPortada(); requestAnimationFrame(cuadro); arrancar(); }, () => { $('carga').querySelector('b').textContent = 'No se pudieron cargar las imágenes. Recarga la página.'; });

// Si la página se actualiza a mitad de partida, se retoma desde la última baliza.
const caliente = window.claude?.hot;
caliente?.snapshot?.(() => (['juego', 'pausa', 'caida'].includes(estado) ? { i: J.i, posta: J.posta, tiempo: J.tiempo, caidas: J.caidas } : {}));
const arrancar = () => caliente?.ready?.((d) => { if (Number.isInteger(d?.i) && MUNDOS[d.i]) { jugar(d.i, d.posta >= 0 ? d : undefined); pausar(); } });
window.juego = { get estado() { return estado; }, get J() { return J; }, jugar, tecla, paso, yo, leerControles, MUNDOS };
