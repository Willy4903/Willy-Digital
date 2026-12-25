// Uniformes: diseno de camiseta, short, medias, escudos y dorsales sobre el patron de costura (ver tools/gen_kit.py).
import * as THREE from '../vendor/three.module.min.js'
import { img, lienzo } from './recursos.js'
const letra = '"Oswald","Arial Narrow",Impact,sans-serif'
export const ATL = { frente: [4, 4, 872, 1076], espalda: [884, 4, 872, 1076], mangaI: [4, 1088, 736, 400], mangaD: [748, 1088, 736, 400], shortF: [4, 1496, 796, 548], shortE: [808, 1496, 796, 548], media: [1768, 4, 276, 540], chimpun: [1492, 1088, 552, 400], cuello: [1612, 1496, 432, 100] }
const PX = 135, YT = 7.66   // pixeles por decimetro y altura del borde superior en los paneles del torso
const hash = s => { let h = 7; for (const c of s || '') h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
export const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255 }
const tono = (h, k) => { const n = parseInt(h.slice(1), 16), f = v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})` }
// mascaras de corte y costura como lienzos con alfa
let M = null
const mascaras = () => M ??= ['m_ropa1', 'm_ropa2'].flatMap(n => { const c = lienzo(1024, 1024), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img[n], 0, 0); const d = x.getImageData(0, 0, 1024, 1024).data; return [0, 1, 2].map(k => { const m = lienzo(1024, 1024), y = m.getContext('2d'), o = y.createImageData(1024, 1024); for (let i = 0; i < d.length; i += 4) { o.data[i] = o.data[i + 1] = o.data[i + 2] = 255; o.data[i + 3] = d[i + k] } y.putImageData(o, 0, 0); return m }) })
const MANGA = 0, CUELLO = 1, PUNO = 2, COSTADO = 3, HOMBRO = 4, COSTURA = 5
let tmp = null
/** Pinta una zona del patron con un color, en los paneles indicados. */
function tinte(x, m, color, alfa, zonas) {
  tmp ??= lienzo(1024, 1024); const y = tmp.getContext('2d'); y.globalCompositeOperation = 'copy'; y.drawImage(mascaras()[m], 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = color; y.fillRect(0, 0, 1024, 1024); y.globalCompositeOperation = 'source-over'
  x.save(); x.globalAlpha = alfa; for (const z of zonas) { const [a, b, w, h] = ATL[z]; x.drawImage(tmp, a / 2, b / 2, w / 2, h / 2, a, b, w, h) } x.restore()
}
const TORSO = ['frente', 'espalda'], MANGAS = ['mangaI', 'mangaD'], SHORT = ['shortF', 'shortE']
/** Trama sublimada del tejido, propia de cada equipo. */
function trama(x, k, w, h) {
  const t = hash(k.sp + k.c1 + k.d) % 6, claro = lum(k.c1) > .55, a = claro ? 'rgba(0,0,0,.03)' : 'rgba(255,255,255,.032)'; x.fillStyle = x.strokeStyle = a; x.lineWidth = 5
  if (t === 0) for (let i = -h; i < w; i += 34) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke() }
  else if (t === 1) for (let j = 0; j < h; j += 46) { x.beginPath(); for (let i = 0; i <= w; i += 23) x.lineTo(i, j + (i / 23 % 2 ? 14 : 0)); x.stroke() }
  else if (t === 2) for (let j = 0; j < h; j += 62) for (let i = 0; i < w; i += 72) { x.beginPath(); for (let q = 0; q < 6; q++) x.lineTo(i + (j / 62 % 2) * 36 + Math.cos(q * 1.047) * 27, j + Math.sin(q * 1.047) * 27); x.closePath(); x.stroke() }
  else if (t === 3) for (let j = 0; j < h; j += 13) x.fillRect(0, j, w, 4)
  else if (t === 4) for (let j = 0; j < h; j += 40) for (let i = 0; i < w; i += 40) { x.beginPath(); x.moveTo(i + 20, j); x.lineTo(i + 40, j + 20); x.lineTo(i + 20, j + 40); x.lineTo(i, j + 20); if ((i / 40 + j / 40) % 2) x.fill() }
}
function diseno(x, k, zona) {
  const [X, Y, W, H] = ATL[zona], fr = zona === 'frente', mg = zona.startsWith('manga'), cx = W / 2, b = k.c2; x.save(); x.beginPath(); x.rect(X - 3, Y - 3, W + 6, H + 6); x.clip(); x.translate(X, Y)
  const sx = v => cx + v * PX, sy = v => (YT - v) * PX; x.fillStyle = k.c1; x.fillRect(-4, -4, W + 8, H + 8); x.fillStyle = b
  switch (k.d) {
    case 'rayas': { const w = 4.4 * PX / (k.n || 9); for (let i = -12; i <= 12; i++) if (i % 2) x.fillRect(cx + (i - .5) * w, -4, w, H + 8); break }
    case 'finas': for (let i = -22; i <= 22; i++) x.fillRect(cx + i * 40 - 3, -4, 6, H + 8); break
    case 'aros': for (let i = 0; i < 14; i += 2) x.fillRect(-4, (mg ? 40 : 70) + i * 74, W + 8, 74); break
    case 'banda': if (!mg) { const s = fr ? 1 : -1; x.beginPath(); x.moveTo(sx(s * .55), sy(7.2)); x.lineTo(sx(s * 2.05), sy(7.2)); x.lineTo(sx(-s * 1.55), sy(.4)); x.lineTo(sx(-s * 3.0), sy(.4)); x.fill() } break
    case 'franja': if (!mg) x.fillRect(sx(-.8), -4, 1.6 * PX, H + 8); break
    case 'pecho': if (!mg) x.fillRect(-4, sy(4.95), W + 8, 1.15 * PX); break
    case 'mitades': if (mg) { if (zona === 'mangaI') x.fillRect(-4, -4, W + 8, H + 8) } else fr ? x.fillRect(cx, -4, W, H + 8) : x.fillRect(-4, -4, cx + 4, H + 8); break
    case 'cuadros': for (let i = -8; i < 8; i++) for (let j = 0; j < 14; j++) if ((i + j) & 1) x.fillRect(cx + i * 84, j * 84 - 20, 84, 84); break
    case 'degradado': if (!mg) { const g = x.createLinearGradient(0, sy(5), 0, H); g.addColorStop(0, k.c1); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(-4, -4, W + 8, H + 8) } break
    case 'uve': if (!mg) { x.beginPath(); x.moveTo(sx(-2.8), sy(6.3)); x.lineTo(cx, sy(4.1)); x.lineTo(sx(2.8), sy(6.3)); x.lineTo(sx(2.8), sy(5.45)); x.lineTo(cx, sy(3.25)); x.lineTo(sx(-2.8), sy(5.45)); x.fill() } break
    case 'hombros': if (mg) x.fillRect(-4, -4, W + 8, H * .34); else { x.beginPath(); x.moveTo(-9, -9); x.lineTo(W + 9, -9); x.lineTo(W + 9, sy(5.5)); x.lineTo(sx(1.9), sy(5.5)); x.quadraticCurveTo(cx, sy(6.1), sx(-1.9), sy(5.5)); x.lineTo(-9, sy(5.5)); x.fill() } break
  }
  trama(x, k, W, H); x.restore()
}
export function texturaKit(k, grande = true) {
  const c = lienzo(2048, 2048), x = c.getContext('2d'), v = k.v || k.c3 || k.c2, hs = hash(k.sp + k.c1), sc = k.sc || k.c2, sv = k.sv || k.v || k.c1; x.fillStyle = k.c1; x.fillRect(0, 0, 2048, 2048)
  for (const z of [...TORSO, ...MANGAS]) diseno(x, k, z)
  if (k.mg) tinte(x, MANGA, k.mg, 1, [...TORSO, ...MANGAS]); if (hs % 3 === 0 && !['rayas', 'cuadros', 'aros'].includes(k.d)) tinte(x, COSTADO, v, .92, TORSO); if (hs % 4 === 1) tinte(x, HOMBRO, v, .95, [...TORSO, ...MANGAS])
  tinte(x, PUNO, v, 1, MANGAS); tinte(x, CUELLO, v, 1, ['cuello', ...TORSO])
  { const [X, Y, W, H] = ATL.cuello; x.fillStyle = v; x.fillRect(X - 4, Y - 4, W + 8, H + 8) }
  // short, medias, chimpunes
  for (const z of SHORT) { const [X, Y, W, H] = ATL[z]; x.fillStyle = sc; x.fillRect(X - 4, Y - 4, W + 8, H + 8) } if (sv !== sc) tinte(x, COSTADO, sv, 1, SHORT); if (hs % 2) tinte(x, PUNO, sv, 1, SHORT)
  { const [X, Y, W, H] = ATL.media; x.fillStyle = k.mc || k.c1; x.fillRect(X - 4, Y - 4, W + 8, H + 8); x.fillStyle = k.mv || v; if (hs % 3) { x.fillRect(X, Y + 10, W, 15); x.fillRect(X, Y + 33, W, 7) } else x.fillRect(X, Y - 4, W, 44) }
  { const [X, Y, W, H] = ATL.chimpun, g = x.createLinearGradient(X, 0, X + W, 0); x.fillStyle = '#000'; x.fillRect(X - 4, Y - 4, W + 8, H + 8); x.fillStyle = '#f00'; x.fillRect(X, Y + H * .19, W, H * .62); g.addColorStop(0, 'rgba(0,255,0,1)'); g.addColorStop(.32, 'rgba(0,255,0,.0)'); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(X, Y + H * .19, W, H * .62); x.strokeStyle = '#0f0'; x.lineWidth = 11; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(X + W * (.38 + i * .07), Y + H * (.5 - s * .27)); x.quadraticCurveTo(X + W * (.5 + i * .05), Y + H * (.5 - s * .2), X + W * (.62 + i * .05), Y + H * (.5 - s * .06)); x.stroke() } x.globalCompositeOperation = 'source-over'; x.fillStyle = '#00f'; for (const y of [.18, .81]) x.fillRect(X, Y + H * y, W, 5) }
  tinte(x, COSTURA, 'rgba(0,0,0,1)', lum(k.c1) > .5 ? .2 : .34, [...TORSO, ...MANGAS, ...SHORT])
  // escudo, marca ficticia, auspiciador, parche
  const f = (z, a, b) => { const [X, Y, W] = ATL[z]; return [X + W / 2 + a * PX, Y + (YT - b) * PX] }, [ex, ey] = f('frente', .98, 5.32); escudo(x, ex, ey, 47, k)
  { const [mx, my] = f('frente', -.98, 5.34), q = k.nc || '#fff'; x.fillStyle = q; x.beginPath(); x.moveTo(mx - 34, my + 13); x.lineTo(mx - 8, my - 17); x.lineTo(mx + 2, my - 4); x.lineTo(mx + 12, my - 17); x.lineTo(mx + 36, my + 13); x.lineTo(mx + 12, my + 1); x.lineTo(mx + 2, my + 13); x.lineTo(mx - 8, my + 1); x.fill() }
  if (k.sp) { const [tx, ty] = f('frente', 0, 4.38); x.fillStyle = k.nc || '#fff'; x.font = `600 100px ${letra}`; x.textAlign = 'center'; x.save(); x.translate(tx, ty); x.scale(Math.min(1, 370 / x.measureText(k.sp).width), 1); if (['rayas', 'cuadros', 'aros', 'finas'].includes(k.d)) { x.lineWidth = 21; x.strokeStyle = k.c1; x.lineJoin = 'round'; x.strokeText(k.sp, 0, 0) } x.fillText(k.sp, 0, 0); x.restore() }
  { const [X, Y, W] = ATL.shortF; escudo(x, X + W * .5 - 118 * 1.35, Y + 118 * 3.55, 30, k) }
  { const [X, Y, W] = ATL.mangaD; x.fillStyle = 'rgba(245,245,240,.95)'; x.beginPath(); x.arc(X + W / 2, Y + 205, 44, 0, 7); x.fill(); x.fillStyle = '#12355b'; x.beginPath(); x.arc(X + W / 2, Y + 205, 36, 0, 7); x.fill(); x.fillStyle = '#ffd23f'; x.font = `700 46px ${letra}`; x.textAlign = 'center'; x.fillText('27', X + W / 2, Y + 222) }
  let s = c; if (!grande) { s = lienzo(1024, 1024); const y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, 1024, 1024); c.width = 1 }
  const t = new THREE.CanvasTexture(s); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
export function escudo(x, cx, cy, r, k) {
  const e = k.es || {}, f = e.f || 0; x.save(); x.translate(cx, cy); x.beginPath(); if (e.fl) { bandera(x, r * 1.08, e.fl); x.restore(); return }
  if (f === 1) x.arc(0, 0, r, 0, 7); else if (f === 2) { x.moveTo(0, -r * 1.1); x.lineTo(r, -r * .4); x.lineTo(r * .75, r * .8); x.lineTo(0, r * 1.2); x.lineTo(-r * .75, r * .8); x.lineTo(-r, -r * .4) } else if (f === 3) { x.moveTo(0, -r * 1.15); x.lineTo(r * 1.05, 0); x.lineTo(0, r * 1.15); x.lineTo(-r * 1.05, 0) } else { x.moveTo(-r * .85, -r); x.lineTo(r * .85, -r); x.lineTo(r * .85, r * .15); x.quadraticCurveTo(r * .8, r * .85, 0, r * 1.2); x.quadraticCurveTo(-r * .8, r * .85, -r * .85, r * .15) }
  x.closePath(); x.fillStyle = e.a || k.c2; x.fill(); x.save(); x.clip(); x.fillStyle = e.b || k.c1
  switch (e.p) { case 1: x.fillRect(0, -2 * r, 2 * r, 4 * r); break; case 2: for (let i = -2; i < 3; i++) x.fillRect(i * r * .5 - r * .12, -2 * r, r * .25, 4 * r); break; case 3: x.fillRect(-2 * r, -r * .25, 4 * r, r * .5); break; case 4: x.save(); x.rotate(.7); x.fillRect(-2 * r, -r * .25, 4 * r, r * .5); x.restore(); break; default: x.fillRect(-2 * r, -2 * r, 4 * r, r * 1.5) }
  x.restore(); x.lineWidth = Math.max(1, r * .12); x.strokeStyle = e.c || '#fff'; x.stroke()
  if (e.t) { x.fillStyle = e.c || '#fff'; x.font = `700 ${r * .95}px ${letra}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e.t, 0, r * .15) } x.restore()
}
function bandera(x, r, [d, cs, ...ex]) { // insignia circular con los colores de la bandera
  x.arc(0, 0, r, 0, 7); x.save(); x.clip(); const c = cs.split(','), n = c.length; c.forEach((q, i) => { x.fillStyle = q; d === 'h' ? x.fillRect(-r, -r + i * 2 * r / n, 2 * r, 2 * r / n + .6) : x.fillRect(-r + i * 2 * r / n, -r, 2 * r / n + .6, 2 * r) })
  const est = (X, Y, R) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? R * .42 : R; x.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q) } x.fill() }, disco = (X, Y, R) => { x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill() }
  for (const o of ex) { const m = o.match(/^([a-z])(\d?)(#.*)$/), t = m[1] + m[2], q = m[3].split(','); x.fillStyle = x.strokeStyle = q[0]
    if (t === 'o') disco(0, 0, r * .3); else if (t === 'o2') disco(0, 0, r * .52); else if (t === 'p') disco(-r * .45, -r * .4, r * .2); else if (t === 'q') x.fillRect(-r, -r, r, r); else if (t === 's') est(-r * .42, -r * .42, r * .3); else if (t === 's2') est(0, 0, r * .42); else if (t === 's3') { est(r * .4, -r * .35, r * .2); est(r * .4, r * .4, r * .22); est(r * .7, 0, r * .16) } else if (t === 't') { x.beginPath(); x.moveTo(-r, -r); x.lineTo(r * .1, 0); x.lineTo(-r, r); x.fill() } else if (t === 'r') { x.beginPath(); x.moveTo(-r * .85, 0); x.lineTo(0, -r * .7); x.lineTo(r * .85, 0); x.lineTo(0, r * .7); x.fill() } else if (t === 'l') { x.lineWidth = r * .16; x.beginPath(); x.arc(-r * .08, 0, r * .38, .75, 5.5); x.stroke(); est(r * .32, 0, r * .2) } else if (t === 'x') { x.fillRect(-r * .2, -r * (q[0] === '#ffffff' ? .65 : 1), r * .4, r * (q[0] === '#ffffff' ? 1.3 : 2)); x.fillRect(-r * (q[0] === '#ffffff' ? .65 : 1), -r * .2, r * (q[0] === '#ffffff' ? 1.3 : 2), r * .4) } else if (t === 'x2' || t === 'x3') { x.lineWidth = r * .28; x.beginPath(); if (t === 'x2') { x.moveTo(-r, -r); x.lineTo(r, r) } x.moveTo(r, -r); x.lineTo(-r, r); x.stroke() } else if (t === 'n') { for (const [w, u] of [[.5, q[0]], [.26, q[1]]]) { x.fillStyle = u; x.fillRect(-r * .3 - w * r / 2, -r, w * r, 2 * r); x.fillRect(-r, -w * r / 2, 2 * r, w * r) } } }
  x.restore(); x.lineWidth = Math.max(1, r * .09); x.strokeStyle = 'rgba(20,16,14,.55)'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke()
}
/** Dorsal de cada jugador: espalda (nombre y numero) y numero chico para short y pecho. Alfa premultiplicado. */
export function texturaDorsal(num, nombre, k) {
  const c = lienzo(384, 480), x = c.getContext('2d'), nc = k.nc || '#fff', bo = k.nb; x.textAlign = 'center'; x.scale(.75, .75)
  const t = (s, cx, y, px, max, w, col) => { x.font = `${w} ${px}px ${letra}`; x.save(); x.translate(cx, y); x.scale(Math.min(1, max / x.measureText(s).width), 1); if (bo) { x.lineWidth = px * .085; x.lineJoin = 'round'; x.strokeStyle = bo; x.strokeText(s, 0, 0) } x.fillStyle = col; x.fillText(s, 0, 0); x.restore() }
  if (nombre) t(nombre.toUpperCase(), 256, 84, 82, 470, 600, nc); t(String(num), 256, 496, 440, 360, 700, nc)
  const sn = k.sn || (k.sc && Math.abs(lum(k.sc) - lum(nc)) < .28 ? (lum(k.sc) > .5 ? '#16181d' : '#f4f4f2') : nc); t(String(num), 128, 628, 110, 200, 700, sn); t(String(num), 384, 628, 110, 200, 700, nc)
  const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 8; q.premultiplyAlpha = true; return q
}
