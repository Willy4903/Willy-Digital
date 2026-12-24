// Dibujo del juego a partir de imágenes producidas en taller/ (modelos 3D propios).
const TEMAS = [
  { liquido: ['#3f7a70', '#0b2423'], brillo: '#7fc7b4', polvo: '#c9b090', bruma: '#7d5647', fragil: ['#8a8378'], capas: ['#a8745a', '#84594a', '#4b3833'], sol: .68 },
  { liquido: ['#2f7f62', '#06170f'], brillo: '#58c99a', polvo: '#8fb0b4', bruma: '#1c2f36', fragil: ['#7d8280'], capas: ['#20353c', '#17292f', '#0e191e'], sol: .24 },
  { liquido: ['#ffb43c', '#8a1d06'], brillo: '#ff7a20', polvo: '#c07a50', bruma: '#5c2618', fragil: ['#7a6a62'], capas: ['#712f1e', '#46201a', '#241310'], sol: .5 },
];
const IMG = {};
function cargarImagenes(alAvanzar) {
  const n = ['piloto', 'fusil', 'placa', 'cangrejo', 'boya', 'mortero', 'tubo', 'jefe0', 'jefe1', 'jefe2', 'anillo', 'faro', 'baliza', 'palanca', 'tabla', 'compuerta', 'fragil'];
  for (const m of ['yunque', 'garza', 'topo']) for (const p of ['propia', 'libre', 'oxido']) n.push(`${m}-${p}`, `${m}-${p}-arma`);
  for (let i = 0; i < 3; i++) n.push(`suelo${i}`, `cielo${i}`, `capa${i}0`, `capa${i}1`, `capa${i}2`);
  let k = 0; return Promise.all(n.map(async (x) => { const im = new Image(); im.src = `recursos/${x}.webp`; await im.decode(); IMG[x] = im; alAvanzar(++k / n.length); }));
}

function pol(c, pts, color) { c.fillStyle = color; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); }
function caja(c, x, y, w, h, r, color) { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
function circ(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function linea(c, pts, ancho, color) { c.strokeStyle = color; c.lineWidth = ancho; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); }
const brillos = {};
function mancha(color) { let b = brillos[color]; if (!b) { b = brillos[color] = document.createElement('canvas'); b.width = b.height = 64; const g = b.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, color); d.addColorStop(.3, color + '70'); d.addColorStop(.65, color + '1c'); d.addColorStop(1, color + '00'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); } return b; }
function halo(c, x, y, r, color, fuerza = 1) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= fuerza; c.drawImage(mancha(color), x - r, y - r, r * 2, r * 2); c.restore(); }
/** Humo irregular: tres manchas giradas, sin bordes de caricatura. */
let bocanada; function humo(c, x, y, r, giro, a) { if (!bocanada) { bocanada = document.createElement('canvas'); bocanada.width = bocanada.height = 96; const g = bocanada.getContext('2d'); for (let i = 0; i < 26; i++) { const q = i * 2.4, d = 5 + (i * 7) % 24, s = 20 + (i * 5) % 18, v = 34 + (i * 11) % 34; g.globalAlpha = .2; g.drawImage(mancha(`#${[v, v - 2, v - 4].map((z) => z.toString(16).padStart(2, '0')).join('')}`), 48 + Math.cos(q) * d - s, 48 + Math.sin(q) * d - s, s * 2, s * 2); } } c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(giro); c.drawImage(bocanada, -r, -r, r * 2, r * 2); c.restore(); }

/** Tira de animación: 0 quieto, 1 en el aire, 2 a 13 caminata. */
const cuadroDe = (e) => (!e.suelo ? 1 : Math.abs(e.vx) < 14 ? 0 : 2 + (Math.floor((((e.paso / 6.2832) % 1) + 1) % 1 * 12) % 12));
const PIVOTE = { yunque: [-5, 43], garza: [6, 36], topo: [17, 24] };
function dibujarMaquina(c, e, paleta) {
  const f = paleta === 'libre' ? 0 : cuadroDe(e), s = Math.abs(Math.sin((f - 2) / 12 * 6.2832)), bote = f === 0 ? 0 : f === 1 ? 3 : { yunque: s * 1.6 - .4, garza: s * 2 - .5, topo: s * 1.1 }[e.tipo], [px, py] = PIVOTE[e.tipo], fuerza = paleta === 'libre' ? 0 : 1;
  c.save(); c.translate(e.x, e.y + (e.alza || 0)); if (e.suelo) { c.save(); c.scale(1, .16); c.globalAlpha *= .75; c.drawImage(mancha('#000000'), -36, -36, 72, 72); c.restore(); } c.scale(e.cara, 1);
  if (e.planea || e.dash > 0 && e.tipo === 'garza') for (const y of [0, 3]) { const l = 26 + Math.random() * 12; halo(c, -24, -46 - y, 20, '#ff9a3c'); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .75; c.translate(-22, -45 - y); c.rotate(e.planea ? 1.9 : 3.14); c.drawImage(mancha('#ffb060'), -4, -5, l * 1.5, 10); c.drawImage(mancha('#bfe4ff'), -2, -2.5, l * .8, 5); c.restore(); }
  c.drawImage(IMG[`${e.tipo}-${paleta}`], f * 288, 0, 288, 230, -60, -84, 120, 96);
  c.save(); c.translate(px, -py - bote); c.rotate(e.tipo === 'topo' ? e.mira * .6 : e.mira); c.translate((e.tipo === 'topo' ? 3 : -6) * e.retro, 0); const g = e.tipo === 'topo' ? Math.floor((((e.giro || 0) % 1) + 1) % 1 * 6) % 6 : 0; c.drawImage(IMG[`${e.tipo}-${paleta}-arma`], g * 173, 0, 173, 77, -20, -16, 72, 32);
  if (e.retro > .55 && fuerza && e.tipo !== 'topo') { const x = e.tipo === 'yunque' ? 46 : 32, q = e.tipo === 'yunque' ? 1 : .55; halo(c, x, 0, 34 * q, '#ffb45a', e.retro); c.globalCompositeOperation = 'lighter'; c.drawImage(mancha('#fff0c8'), x - 6, -5 * q, 40 * q, 10 * q); } c.restore();
  if (e.escudo) c.drawImage(IMG.placa, 14, -66, 32, 60);
  c.restore();
}
function dibujarPiloto(c, e) {
  const f = cuadroDe(e), s = Math.abs(Math.sin((f - 2) / 12 * 6.2832)), b = f === 1 ? 1 : f ? s * .5 : 0; c.save(); c.translate(e.x, e.y + (e.alza || 0)); if (e.suelo) { c.save(); c.scale(1, .18); c.globalAlpha *= .7; c.drawImage(mancha('#000000'), -14, -14, 28, 28); c.restore(); } c.scale(e.cara * 1.12, 1.12);
  c.drawImage(IMG.piloto, f * 96, 0, 96, 144, -12, -33, 24, 36); c.translate(-.5, -21 - b); c.rotate(e.mira); c.translate(-(e.retro || 0) * 1.5, 0); c.drawImage(IMG.fusil, -4, -5, 22, 10); if (e.retro > .6) halo(c, 17, 0, 11, '#ffc070', e.retro); c.restore();
}
const DIBUJO_ENEMIGO = {
  cangrejo(c, e) { const f = e.vx ? Math.floor(e.t * 13) % 6 : 0; c.save(); c.scale(1.3, .16); c.globalAlpha *= .7; c.drawImage(mancha('#000000'), -20, -20, 40, 40); c.restore(); c.scale(.86, .86); c.drawImage(IMG.cangrejo, f * 163, 0, 163, 106, -34, -40, 68, 44); halo(c, 14, -13, 13, '#ff3a30', .9); },
  boya(c, e) { c.save(); c.rotate(Math.sin(e.t * 1.6) * .08); c.scale(.92, .92); c.drawImage(IMG.boya, Math.floor(e.t * 40) % 3 * 163, 0, 163, 106, -34, -24, 68, 44); c.restore(); halo(c, 4, 2, 20 + Math.sin(e.t * 6) * 3, '#ff3a30', .9); },
  mortero(c, e) { c.scale(.98, .98); c.save(); c.translate(2, -19); c.rotate(e.mira); c.translate(-e.retro * 6, 0); c.drawImage(IMG.tubo, -10, -10, 40, 20); if (e.retro > .6) halo(c, 28, 0, 26, '#ffb45a'); c.restore(); c.drawImage(IMG.mortero, -34, -40, 68, 44); halo(c, 12, -15, 11, '#ff3a30', .9); },
};
function dibujarJefe(c, e) {
  const k = [.8, .82, .95][e.tipo], r = e.furia ? '#ff2a1a' : '#ff5a3a'; c.save(); c.translate(e.x + (e.aviso > 0 ? Math.sin(e.t * 70) * 1.6 : 0), e.y); c.scale(k, k);
  if (e.tipo === 1) { c.save(); c.rotate(e.t * .3); c.drawImage(IMG.anillo, -100, -100, 200, 200); c.restore(); }
  if (e.tipo === 0) for (const x of [-88, 84]) { halo(c, x, -30, 34 + Math.sin(e.t * 22 + x) * 4, '#ffa04a', .9); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .5; c.drawImage(mancha('#ffb060'), x - 13, -40, 26, 78 + Math.random() * 12); c.restore(); }
  c.drawImage(IMG['jefe' + e.tipo], limitar(Math.round(e.abre * 3), 0, 3) * 480, 0, 480, 408, -120, -116, 240, 204);
  if (e.tipo === 2) { halo(c, 0, 4, 74 + e.abre * 40, '#ff7a20', .75); for (const [x, y] of [[-46, -84], [0, -98], [46, -84]]) { halo(c, x, y, 26 + Math.sin(e.t * 9 + x) * 4, '#ff8a30', .9); humo(c, x + Math.sin(e.t + x) * 5, y - 22, 22, e.t * .5 + x, .5); } }
  const y = [0, 0, -40][e.tipo], R = [10, 17, 9][e.tipo]; circ(c, 0, y, R + 4, '#0b0c0d'); c.save(); const g = c.createRadialGradient(-R * .3, y - R * .3, 1, 0, y, R); g.addColorStop(0, '#fff2e0'); g.addColorStop(.35, r); g.addColorStop(1, '#3a0503'); c.fillStyle = g; c.beginPath(); c.arc(0, y, R, 0, 7); c.fill(); c.restore(); halo(c, 0, y, R * (e.furia ? 5.4 : 4) + Math.sin(e.t * 5) * 4, r, .85); c.restore();
}
function dibujarFaro(c, x, y, k, t) {
  c.drawImage(IMG.faro, x - 34, y - 192, 68, 196); if (!k) return; halo(c, x, y - 148, 150 * k, '#ffd890'); halo(c, x, y - 148, 40 * k, '#fff6e0');
  c.save(); c.globalCompositeOperation = 'lighter'; for (const s of [0, Math.PI]) { const a = Math.sin(t * .8) * .22 + s; c.save(); c.translate(x, y - 148); c.rotate(a); const g = c.createLinearGradient(0, 0, 640, 0); g.addColorStop(0, `rgba(255,226,170,${.4 * k})`); g.addColorStop(1, 'rgba(255,226,170,0)'); pol(c, [0, -3, 640, -56, 640, 56, 0, 3], g); c.restore(); } c.restore();
}
const ANCHO_TIRA = 1400, ALTO_TIRA = 520;
function semilla(n) { return () => ((n = Math.imul(n ^ (n >>> 15), 2246822519) + 0x6d2b79f5 | 0), ((n ^ (n >>> 13)) >>> 0) / 4294967296); }

/** Terreno: textura con relieve, costra irregular en la superficie y sombra que crece con la profundidad. */
function dibujarTrozo(mapa, i, tx0, escala) {
  const n = 16, M = 3, t = document.createElement('canvas'); t.width = n * T * escala; t.height = FILAS * T * escala; const c = t.getContext('2d'); c.scale(escala, escala);
  const v = (x, y) => (x < 0 || x >= mapa.ancho || y >= FILAS ? 1 : y < 0 ? 1 : mapa.celdas[y * mapa.ancho + x]), roca = (x, y) => v(x, y) === 1, pat = c.createPattern(IMG['suelo' + i], 'repeat'); pat.setTransform(new DOMMatrix([.5, 0, 0, .5, -tx0 * T % 256, 0]));
  const luces = document.createElement('canvas'); luces.width = n + M * 2; luces.height = FILAS + M * 2; const l = luces.getContext('2d');
  for (let x = -M; x < n + M; x++) for (let y = -M; y < FILAS + M; y++) { let d = 6; for (let q = 1; q < 6 && d === 6; q++) for (let a = -q; a <= q && d === 6; a++) for (const [p, s] of [[a, -q], [a, q], [-q, a], [q, a]]) if (!roca(tx0 + x + p, y + s)) { d = q; break; } l.fillStyle = `rgba(4,5,7,${[0, 0, .3, .52, .68, .78, .85][d]})`; l.fillRect(x + M, y + M, 1, 1); }
  c.save(); c.beginPath(); for (let x = -1; x <= n; x++) for (let y = 0; y < FILAS; y++) if (roca(tx0 + x, y)) c.rect(x * T - .4, y * T - .4, T + .8, T + .8); c.clip(); c.fillStyle = pat; c.fillRect(0, 0, n * T, FILAS * T); c.imageSmoothingEnabled = true; c.drawImage(luces, -M * T, -M * T, luces.width * T, luces.height * T); c.restore();
  const claro = ['#d8c8ac', '#7f8f90', '#8a6a58'][i], medio = ['#8f7a62', '#3d4a4c', '#3a2a26'][i];
  for (let x = -1; x <= n; x++) for (let y = 0; y < FILAS; y++) {
    const X = tx0 + x, k = v(X, y), px = x * T, py = y * T; if (k === 2) { c.drawImage(IMG.fragil, px, py, T, T); continue; } if (k === 4) { c.drawImage(IMG.tabla, px, py - 2, T + .5, 22); continue; } if (k !== 1) continue; const az = semilla(X * 7919 + y * 104729 + 5);
    if (!roca(X, y - 1) && y > 0) { // borde superior continuo entre celdas: la altura depende de la posición absoluta
      const alto = (u) => Math.sin(u * .19) * 1.1 + Math.sin(u * .53 + 1) * .8 + Math.sin(u * 1.31) * .45, hondo = (u) => 7 + Math.sin(u * .23 + 2) * 2.4 + Math.sin(u * .71) * 1.7, U = X * T; c.fillStyle = medio; c.beginPath(); for (let q = 0; q <= T; q += 2) c.lineTo(px + q, py - 1.6 + alto(U + q)); for (let q = T; q >= 0; q -= 2) c.lineTo(px + q, py + hondo(U + q)); c.fill(); c.strokeStyle = claro; c.lineWidth = 1.7; c.beginPath(); for (let q = 0; q <= T; q += 2) c.lineTo(px + q, py - 1.2 + alto(U + q)); c.stroke(); c.globalAlpha = .5; c.strokeStyle = '#000'; c.lineWidth = 2.4; c.beginPath(); for (let q = 0; q <= T; q += 2) c.lineTo(px + q, py + 1.2 + hondo(U + q)); c.stroke(); c.globalAlpha = 1;
      for (let q = 0; q < 5; q++) { const a = px + az() * T, r = .7 + az() * 1.9; c.fillStyle = az() < .5 ? medio : claro; c.globalAlpha = .75; c.beginPath(); c.ellipse(a, py - 1.5, r * 1.3, r, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
      if (i === 2 && az() < .28) { const a = px + 6 + az() * 18; linea(c, [a, py + 9, a + az() * 9 - 4, py + 17, a + az() * 12 - 6, py + 27], 1.3, '#ff6a1c'); halo(c, a, py + 17, 15, '#ff5a14', .6); }
      if (i === 1 && az() < .22) { const a = px + az() * 24; linea(c, [a, py + 6, a + 3, py + 15, a + 8, py + 12, a + 13, py + 24], 1.6, '#12181a'); }
    }
    for (const s of [-1, 1]) if (!roca(X + s, y)) { const g = c.createLinearGradient(s < 0 ? px : px + T, 0, s < 0 ? px + 8 : px + T - 8, 0); g.addColorStop(0, s > 0 ? claro + '88' : '#000000aa'); g.addColorStop(1, '#00000000'); c.fillStyle = g; c.fillRect(px, py, T, T); }
    if (!roca(X, y + 1) && y < FILAS - 1) { const g = c.createLinearGradient(0, py + T, 0, py + T - 12); g.addColorStop(0, '#000000cc'); g.addColorStop(1, '#00000000'); c.fillStyle = g; c.fillRect(px, py + T - 12, T, 12); }
  }
  return t;
}
