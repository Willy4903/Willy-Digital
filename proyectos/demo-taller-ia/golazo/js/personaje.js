// Futbolistas: malla, rostro, cabello, uniforme y esqueleto.
import * as THREE from '../vendor/three.module.min.js'

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const F32 = s => new Float32Array(bytes(s).buffer), U16 = s => new Uint16Array(bytes(s).buffer), I16 = s => new Int16Array(bytes(s).buffer), U8 = s => bytes(s)
export const cuerpo = {}
export const img = {}
const PIELES = ['clara', 'oscura', 'asia', 'mayor']
export const PELOS = ['corto1', 'corto2', 'corto3', 'corto4', 'afro', 'medio', 'melena', 'largo', 'cola', 'mono', 'clasico', 'revuelto']

// las imagenes pasan por blob: asi el lienzo nunca queda bloqueado por origen cruzado
const cargaImg = async ruta => { const b = await (await fetch(ruta)).blob(); return decodImg(URL.createObjectURL(b), ruta) }
const decodImg = (src, ruta) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo cargar ' + ruta)); i.src = src })
export async function cargarCuerpo(avance = () => {}) {
  let hechos = 0
  const lista = [...PIELES.map(n => 'piel_' + n + '.webp'), ...PELOS.map(n => 'pelo_' + n + '.webp'), 'm_barba.png', 'm_craneo.png', 'm_cejas1.png', 'm_cejas2.png', 'ojos.webp', 'chimpun.webp']
  const total = lista.length + 1, paso = () => avance(++hechos / total)
  await Promise.all([
    fetch('./assets/cuerpo.json').then(r => r.json()).then(j => { decodifica(j); paso() }),
    ...lista.map(n => cargaImg('./assets/' + n).then(i => { img[n.split('.')[0]] = i; paso() })),
  ])
  preparaMascaras()
}
function malla(m) {
  return { n: m.n, pos: F32(m.pos), uv: F32(m.uv), si: m.si && U8(m.si), sw: m.sw && U8(m.sw), weld: U16(m.weld), tag: m.tag && U8(m.tag), idx: U16(m.idx), lod: m.lod && U16(m.lod), bi: m.bi && U16(m.bi), bw: m.bw && U8(m.bw) }
}
function decodifica(j) {
  cuerpo.bones = j.bones; cuerpo.parent = j.parent; cuerpo.joints = j.joints
  cuerpo.piel = malla(j.piel); cuerpo.kit = malla(j.kit); cuerpo.pelo = {}
  for (const k in j.pelo) cuerpo.pelo[k] = malla(j.pelo[k])
  cuerpo.morphs = {}
  for (const k in j.morphs) { const m = j.morphs[k]; cuerpo.morphs[k] = { i: U16(m.i), d: I16(m.d), s: m.s } }
  // geometria fija del uniforme
  const g = new THREE.BufferGeometry(), k = cuerpo.kit
  g.setAttribute('position', new THREE.BufferAttribute(k.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normales(k, k.pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(k.uv, 2))
  g.setAttribute('skinIndex', new THREE.BufferAttribute(k.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(k.sw, 4, true))
  cuerpo.gKit = conLod(g, k)
}
function conLod(g, m) {
  const a = g, b = new THREE.BufferGeometry(); for (const n in g.attributes) b.setAttribute(n, g.attributes[n])
  a.setIndex(new THREE.BufferAttribute(m.idx, 1)); b.setIndex(new THREE.BufferAttribute(m.lod, 1)); return [a, b]
}
function normales(m, pos) {
  const nw = m.weld.reduce((a, b) => Math.max(a, b), 0) + 1, w = new Float32Array(nw * 3), { idx, weld } = m
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const v of [idx[i], idx[i + 1], idx[i + 2]]) { const q = weld[v] * 3; w[q] += x; w[q + 1] += y; w[q + 2] += z }
  }
  const n = new Float32Array(m.n * 3)
  for (let i = 0; i < m.n; i++) { const q = weld[i] * 3, l = Math.hypot(w[q], w[q + 1], w[q + 2]) || 1; n[i * 3] = w[q] / l; n[i * 3 + 1] = w[q + 1] / l; n[i * 3 + 2] = w[q + 2] / l }
  return n
}

// ---------- rostro ----------
const TW = 512, TH = 1024, FY = 204
let mask = null
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const datos = (i, w, h) => { const c = lienzo(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, w, h); return x.getImageData(0, 0, w, h).data }
function preparaMascaras() {
  const h = TH - FY; mask = { barba: datos(img.m_barba, TW, h), craneo: datos(img.m_craneo, TW, h), cejas: [datos(img.m_cejas1, TW, h), datos(img.m_cejas2, TW, h)], piel: PIELES.map(n => datos(img['piel_' + n], TW, h)) }
  mask.media = mask.piel.map(d => { let r = 0, g = 0, b = 0, n = 0; for (let y = 330; y < 500; y += 4) for (let x = 200; x < 270; x += 4) { const i = (y * TW + x) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ } return [r / n, g / n, b / n] })
  const ruido = new Float32Array(TW * TH); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < ruido.length; i++) ruido[i] = rnd(); mask.ruido = ruido
}
const RAMPA = [[0, 238, 196, 172], [.18, 228, 180, 150], [.35, 211, 160, 126], [.5, 184, 132, 98], [.65, 148, 100, 70], [.8, 110, 72, 50], [.92, 82, 54, 39], [1, 62, 42, 33]]
export function tonoPiel(t) {
  let i = 1; while (i < RAMPA.length - 1 && RAMPA[i][0] < t) i++
  const a = RAMPA[i - 1], b = RAMPA[i], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * u)
}
export const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255] }
const CEJAS = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]]
export function texturaRostro(L, escala = 1) {
  const c = lienzo(TW, TH), x = c.getContext('2d'), h = TH - FY, out = x.createImageData(TW, h), o = out.data
  const T = tonoPiel(L.t), osc = Math.min(1, Math.max(0, (L.t - .5) / .25)), asi = Math.min(1, L.asi || 0), edad = Math.min(1, L.edad || 0)
  const W = [(1 - osc) * (1 - asi) * (1 - edad), osc, (1 - osc) * asi, (1 - osc) * (1 - asi) * edad], P = mask.piel, M = mask.media
  const pc = hex(L.pc || '#1d1512'), bc = hex(L.bc || L.pc || '#1d1512'), cj = CEJAS[(L.ceja ?? 2) % 6], cd = mask.cejas[cj[0]], cf = L.cejaF ?? 1
  const [bm, bch, bj] = L.barba || [0, 0, 0], corto = L.craneo ?? 1, fade = L.fade || 0, R = mask.ruido, labio = L.labio ?? .35, trenza = L.trenzas || 0
  const Lr = T[0] * .82 + 12, Lg = T[1] * .62, Lb = T[2] * .62
  for (let i = 0, p = 0; p < o.length; i++, p += 4) {
    let r = 0, g = 0, b = 0
    for (let k = 0; k < 4; k++) if (W[k] > .01) { const d = P[k], m = M[k]; r += W[k] * d[p] / m[0]; g += W[k] * d[p + 1] / m[1]; b += W[k] * d[p + 2] / m[2] }
    r *= T[0]; g *= T[1]; b *= T[2]
    const li = mask.craneo[p + 2] / 255 * labio; if (li > 0) { const lum = (r + g + b) / (T[0] + T[1] + T[2]); r += (Lr * lum - r) * li; g += (Lg * lum - g) * li; b += (Lb * lum - b) * li }
    const n = R[i], n2 = R[(i * 7 + 13) % R.length]
    // cuero cabelludo y degradado lateral
    let s = mask.craneo[p] / 255 * corto; if (s > 0) {
      const alt = mask.craneo[p + 1] / 255; if (fade) s *= Math.min(1, Math.max(.1 * (1 - fade) + .04, (alt - .3 - fade * .12) / .3))
      s *= .78 + .4 * n; let kk = .75 + .5 * n2
      if (trenza) { const y = (p >> 2) / TW | 0, u = Math.abs(((y * trenza / 60) % 1) - .5) * 2; if (u > .8) s *= .35; else kk *= .8 + .5 * (1 - u) * (.6 + .4 * Math.sin(((p >> 2) % TW) * .9)) }
      s = Math.min(1, s); r += (pc[0] * kk - r) * s; g += (pc[1] * kk - g) * s; b += (pc[2] * kk - b) * s
    }
    const B = Math.min(1, (mask.barba[p] * bm + mask.barba[p + 1] * bch + mask.barba[p + 2] * bj) / 255); if (B > 0) {
      const a = Math.min(.97, B * (B > .75 ? .86 + .25 * n : .35 + 1.1 * n * n2 + .3 * n)), kk = .7 + .6 * n2; r += (bc[0] * kk - r) * a; g += (bc[1] * kk - g) * a; b += (bc[2] * kk - b) * a
    }
    const e = Math.min(1, cd[p + cj[1]] / 255 * 1.35 * cf); if (e > .02) { const q = L.cc ? hexc(L.cc) : pc; r += (q[0] * .8 - r) * e; g += (q[1] * .8 - g) * e; b += (q[2] * .8 - b) * e }
    o[p] = r; o[p + 1] = g; o[p + 2] = b; o[p + 3] = 255
  }
  x.fillStyle = `rgb(${T.map(Math.round)})`; x.fillRect(0, 0, TW, FY + 2); x.putImageData(out, 0, FY)
  // banda: brazos (0-.2 izq, .2-.4 der), piernas (.4-.6), ojos (.6-1)
  const rnd = i => R[i % R.length]
  for (let i = 0; i < 1500; i++) { x.fillStyle = rnd(i) > .5 ? 'rgba(255,220,200,.035)' : 'rgba(40,10,0,.04)'; x.fillRect(rnd(i * 3) * 307, rnd(i * 5) * 200, 2 + rnd(i * 7) * 7, 2 + rnd(i * 11) * 9) }
  const g = x.createLinearGradient(0, 0, 102, 0); g.addColorStop(0, 'rgba(0,0,0,.10)'); g.addColorStop(.5, 'rgba(255,255,255,.04)'); g.addColorStop(1, 'rgba(0,0,0,.10)')
  for (let k = 0; k < 3; k++) { x.save(); x.translate(k * 102, 0); x.fillStyle = g; x.fillRect(0, 0, 102, FY - 4); x.restore() }
  const tat = (x0, d) => { x.save(); x.beginPath(); x.rect(x0, 20, 102, 118); x.clip(); x.strokeStyle = 'rgba(22,30,42,.62)'; x.fillStyle = 'rgba(22,30,42,.42)'; for (let i = 0; i < 26 * d; i++) { x.lineWidth = 1 + rnd(i * 17 + x0) * 3; x.beginPath(); x.arc(x0 + rnd(i * 19 + x0) * 102, 20 + rnd(i * 23) * 118, 4 + rnd(i * 29) * 16, rnd(i) * 6, rnd(i) * 6 + 2 + rnd(i * 31) * 4); rnd(i * 37) > .7 ? x.fill() : x.stroke() } x.restore() }
  if (L.tatI) tat(0, L.tatI); if (L.tatD) tat(102, L.tatD)
  x.drawImage(img.ojos, (L.ojo || 0) * 256, 0, 256, 256, 307, 0, 205, 195)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
const hexc = h => hex(h)

export function geomRostro(L) {
  const m = cuerpo.piel, pos = new Float32Array(m.pos), base = m.pos
  const ap = (n, w) => { const q = cuerpo.morphs[n]; if (!q || !w) return; const s = q.s * w; for (let i = 0, j = 0; i < q.i.length; i++, j += 3) { const v = q.i[i] * 3; pos[v] += q.d[j] * s; pos[v + 1] += q.d[j + 1] * s; pos[v + 2] += q.d[j + 2] * s } }
  ap('africano', L.afr || 0); ap('asiatico', L.asi || 0); ap('mayor', (L.edad || 0) * .5)
  ap('comisuraP', .3); ap('cejaYP', .15)
  for (const k in L.m || {}) { const w = L.m[k] * 1.55; if (cuerpo.morphs[k]) ap(k, w); else ap(k + (w > 0 ? 'P' : 'N'), Math.abs(w)) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normales(m, pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2))
  g.setAttribute('skinIndex', new THREE.BufferAttribute(m.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(m.sw, 4, true))
  const piel = conLod(g, m); let pelo = null
  if (L.pelo && cuerpo.pelo[L.pelo]) {
    const h = cuerpo.pelo[L.pelo], p = new Float32Array(h.pos), g = L.peloE ? L.peloE[1] : 1   // grosor: acerca el cabello al craneo
    for (let i = 0; i < h.n; i++) {
      const j = i * 3
      let sx = 0, sy = 0, sz = 0; for (let k = 0; k < 3; k++) { const v = h.bi[j + k] * 3, w = h.bw[j + k] / 255; sx += base[v] * w; sy += base[v + 1] * w; sz += base[v + 2] * w }
      p[j] = sx + (p[j] - sx) * g; p[j + 1] = sy + (p[j + 1] - sy) * g; p[j + 2] = sz + (p[j + 2] - sz) * g
      for (let k = 0; k < 3; k++) { const v = h.bi[j + k] * 3, w = h.bw[j + k] / 255; p[j] += (pos[v] - base[v]) * w; p[j + 1] += (pos[v + 1] - base[v + 1]) * w; p[j + 2] += (pos[v + 2] - base[v + 2]) * w }
    }
    pelo = new THREE.BufferGeometry(); pelo.setAttribute('position', new THREE.BufferAttribute(p, 3)); pelo.setAttribute('normal', new THREE.BufferAttribute(normales(h, p), 3)); pelo.setAttribute('uv', new THREE.BufferAttribute(h.uv, 2)); pelo.setIndex(new THREE.BufferAttribute(h.idx, 1))
    // el cabello es rigido respecto de la cabeza: se cuelga del hueso
    const J = cuerpo.joints[cuerpo.bones.indexOf('head')]; pelo.translate(-J[0], -J[1], -J[2])
  }
  return { piel, pelo }
}

// ---------- uniforme ----------
const SX = x => 2 + (x + 3.75) / 7.5 * 508, SY = y => 2 + (7.1 - y) / 5.9 * 561
const letra = '"Oswald","Arial Narrow",Impact,sans-serif'
export function dibujaCamiseta(x, k, dx, frente) {
  const X0 = SX(-2.15), X1 = SX(2.15), Y0 = SY(7.1), Y1 = SY(1.2), wT = X1 - X0
  x.save(); x.translate(dx, 0); x.beginPath(); x.rect(0, 0, 512, 566); x.clip()
  const [a, b, d] = [k.c1, k.c2, k.c3 || k.c2]
  x.fillStyle = a; x.fillRect(0, 0, 512, 566)
  const franja = (n, col) => { x.fillStyle = col; const w = wT / n; for (let i = 0; i < n; i++) if (i % 2) x.fillRect(X0 + i * w, 0, w, 566) }
  switch (k.d) {
    case 'rayas': franja(k.n || 9, b); break
    case 'finas': x.fillStyle = b; for (let i = 0; i < 22; i++) x.fillRect(i * 24, 0, 3, 566); break
    case 'aros': x.fillStyle = b; for (let i = 0; i < 12; i += 2) x.fillRect(0, SY(6.6) + i * 45, 512, 45); break
    case 'banda': x.fillStyle = b; x.beginPath(); { const s = frente ? 1 : -1, w = 62; x.moveTo(256 + s * 150 - w * .2, SY(6.9)); x.lineTo(256 + s * 150 + w * 1.4 * s, SY(6.6)); x.lineTo(256 - s * 130 + w * s * .5, SY(1.2)); x.lineTo(256 - s * 130 - w * s * 1.1, SY(1.2)) } x.closePath(); x.fill(); break
    case 'franja': x.fillStyle = b; x.fillRect(256 - 46, 0, 92, 566); break
    case 'pecho': x.fillStyle = b; x.fillRect(0, SY(4.9), 512, 74); break
    case 'mitades': x.fillStyle = b; x.fillRect(256, 0, 256, 566); break
    case 'cuadros': x.fillStyle = b; for (let i = 0; i < 14; i++) for (let j = 0; j < 16; j++) if ((i + j) % 2) x.fillRect(i * 38 - 10, j * 38, 38, 38); break
    case 'degradado': { const g = x.createLinearGradient(0, 0, 0, 566); g.addColorStop(.25, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 512, 566); break }
    case 'uve': x.fillStyle = b; x.beginPath(); x.moveTo(X0 - 40, SY(6.2)); x.lineTo(256, SY(3.9)); x.lineTo(X1 + 40, SY(6.2)); x.lineTo(X1 + 40, SY(5.4)); x.lineTo(256, SY(3.1)); x.lineTo(X0 - 40, SY(5.4)); x.fill(); break
    case 'hombros': x.fillStyle = b; x.beginPath(); x.moveTo(0, 0); x.lineTo(512, 0); x.lineTo(512, 260); x.lineTo(SX(2.2), SY(5.6)); x.lineTo(SX(.8), SY(6.4)); x.lineTo(SX(-.8), SY(6.4)); x.lineTo(SX(-2.2), SY(5.6)); x.lineTo(0, 260); x.fill(); break
  }
  // mangas y vivos
  for (const s of [-1, 1]) {
    x.save(); x.translate(SX(s * 2.12), SY(6.1)); x.scale(s, 1)
    if (k.mg) { x.fillStyle = k.mg; x.beginPath(); x.moveTo(-8, -60); x.lineTo(160, 40); x.lineTo(160, 260); x.lineTo(-6, 74); x.fill() }
    x.restore()
  }
  x.strokeStyle = k.v || d; x.lineWidth = 9; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(SX(s * 3.02), SY(3.7)); x.lineTo(SX(s * 3.75), SY(4.45)); x.stroke() }
  // cuello
  x.beginPath(); x.ellipse(256, SY(6.72), 66, frente ? 42 : 20, 0, 0, 7); x.fillStyle = k.v || d; x.fill()
  // costuras y pliegues suaves
  const plieg = (m, al) => { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const y = SY(4.6 - i * .5), g = x.createLinearGradient(0, y - 14, 0, y + 14); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, `rgba(0,0,0,${al})`); g.addColorStop(.7, `rgba(255,255,255,${al * .7})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.translate(256 + s * 100, y); x.rotate(s * (-.45 + i * .1)); x.translate(-256 - s * 100, -y); x.fillStyle = g; x.beginPath(); x.ellipse(256 + s * 105, y, 78, 13, 0, 0, 7); x.fill(); x.restore() } }
  plieg(0, .1); x.strokeStyle = 'rgba(0,0,0,.13)'; x.lineWidth = 1.5; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(SX(s * 1.9), SY(6.7)); x.quadraticCurveTo(SX(s * 2.05), SY(5.5), SX(s * 1.85), SY(4.5)); x.stroke() }
  x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(0, SY(1.42), 512, 3)
  if (frente) {
    escudo(x, SX(.95), SY(5.35), 25, k)
    if (k.sp) { x.fillStyle = k.nc || '#fff'; x.font = `600 40px ${letra}`; x.textAlign = 'center'; x.save(); x.translate(256, SY(4.35)); x.scale(Math.min(1, 170 / x.measureText(k.sp).width), 1); if (['rayas', 'cuadros', 'aros'].includes(k.d)) { x.lineWidth = 9; x.strokeStyle = k.c1; x.lineJoin = 'round'; x.strokeText(k.sp, 0, 0) } x.fillText(k.sp, 0, 0); x.restore() }
  }
  x.restore()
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
export function texturaKit(k) {
  const c = lienzo(1024, 1024), x = c.getContext('2d')
  dibujaCamiseta(x, k, 0, true); dibujaCamiseta(x, k, 512, false)
  // short
  const sy = y => 567 + (2.3 - y) / 4.7 * 252, sc = k.sc || k.c2, sv = k.sv || k.v || k.c1
  x.fillStyle = sc; x.fillRect(0, 566, 1024, 256)
  for (const d of [0, 512]) { x.fillStyle = sv; x.fillRect(d, 566, 26, 256); x.fillRect(d + 486, 566, 26, 256); x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(d, sy(1.95), 512, 3); x.fillRect(d, sy(-2.05), 512, 2); const g = x.createLinearGradient(d + 206, 0, d + 306, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, 'rgba(0,0,0,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(d + 206, sy(1.1), 100, 256); for (const q of [120, 390]) { const h = x.createLinearGradient(d + q - 40, 0, d + q + 40, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.4, 'rgba(0,0,0,.09)'); h.addColorStop(.6, 'rgba(255,255,255,.09)'); h.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = h; x.fillRect(d + q - 40, sy(1), 80, 256) } }
  // medias y chimpunes
  const m = k.mc || k.c1; x.fillStyle = m; x.fillRect(0, 822, 260, 202); x.fillStyle = k.mv || k.v || k.c2; x.fillRect(0, 832, 260, 10); x.fillRect(0, 848, 260, 6)
  x.drawImage(img.chimpun, 262, 822, 250, 202)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
export function texturaDorsal(num, nombre, k) {
  const c = lienzo(256, 384), x = c.getContext('2d'); x.textAlign = 'center'; const nc = k.nc || '#fff', bo = k.nb
  const t = (s, px, y, max, w = 700) => { x.font = `${w} ${px}px ${letra}`; x.save(); x.translate(128, y); const an = x.measureText(s).width; x.scale(Math.min(1, max / an), 1); if (bo) { x.lineWidth = px * .09; x.lineJoin = 'round'; x.strokeStyle = bo; x.strokeText(s, 0, 0) } x.fillStyle = nc; x.fillText(s, 0, 0); x.restore() }
  if (nombre) t(nombre.toUpperCase(), 44, 52, 236, 600); t(String(num), 236, 270, 200)
  x.font = `700 74px ${letra}`; x.fillStyle = nc; if (bo) { x.lineWidth = 7; x.strokeStyle = bo; x.strokeText(num, 40, 374) } x.fillText(num, 40, 374)
  x.fillStyle = k.sn || (k.sc && k.sc !== k.c1 ? nc : nc); x.fillText(num, 128, 374)
  const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 4; q.premultiplyAlpha = true; return q
}

// ---------- materiales ----------
const contraluz = `
  float fr = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.); outgoingLight += diffuseColor.rgb * fr * uBorde;`
export const uBorde = { value: .35 }
export const matKit = (mapa, dorsal, botin, guante) => {
  const m = new THREE.MeshStandardMaterial({ map: mapa, roughness: .82, side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uDor: { value: dorsal }, uBot: { value: new THREE.Color(botin) }, uBorde })
    s.fragmentShader = 'uniform sampler2D uDor; uniform vec3 uBot; uniform float uBorde;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 u = vMapUv; vec2 a, e; bool z = false; vec2 o = vec2(0.), k = vec2(1.);
        a = vec2(.6508, .5615); e = vec2(.1984, .3344); vec2 q = (u - a) / e; if (!gl_FrontFacing) q = vec2(9.); if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { z = true; o = vec2(0., .2); k = vec2(1., .8); }
        if (!z) { a = vec2(.2137, .56); e = vec2(.0727, .092); q = (u - a) / e; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { z = true; o = vec2(.02, .0); k = vec2(.28, .2); } }
        if (!z) { a = vec2(.33, .235); e = vec2(.085, .055); q = (u - a) / e; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { z = true; o = vec2(.36, .0); k = vec2(.28, .2); } }
        if (z && gl_FrontFacing) { vec4 d = textureGrad(uDor, o + q * k, dFdx(u) / e * k, dFdy(u) / e * k); diffuseColor.rgb = diffuseColor.rgb * (1. - d.a) + d.rgb; }
        if (u.x > .256 && u.x < .5 && u.y < .195) diffuseColor.rgb *= uBot; }`).replace('#include <opaque_fragment>', contraluz + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'kit'; return m
}
export const matPiel = (mapa, guantes) => {
  const m = new THREE.MeshStandardMaterial({ map: mapa, roughness: .56 })
  m.onBeforeCompile = s => {
    s.uniforms.uBorde = uBorde; s.uniforms.uGua = { value: new THREE.Color(guantes || '#000') }; s.uniforms.uMan = { value: guantes ? 1 : 0 }
    s.fragmentShader = 'uniform float uBorde; uniform vec3 uGua; uniform float uMan;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      if (uMan > .5 && vMapUv.x < .4 && vMapUv.y > .81 && vMapUv.y < .885) diffuseColor.rgb = uGua * (.8 + .4 * diffuseColor.g);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (vMapUv.x > .6 && vMapUv.y > .805) roughnessFactor = .12;')
      .replace('#include <opaque_fragment>', contraluz + '\n outgoingLight.r *= 1.03;\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'piel'; return m
}
const texPelo = {}
export const matPelo = (n, color) => {
  if (!texPelo[n]) { const t = texPelo[n] = new THREE.Texture(img['pelo_' + n]); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.anisotropy = 4 }
  const c = new THREE.Color(color); c.multiplyScalar(1.5)
  return new THREE.MeshStandardMaterial({ map: texPelo[n], color: c, roughness: .6, alphaTest: .3, alphaToCoverage: true, side: THREE.DoubleSide })
}

export function esqueleto() {
  const bs = cuerpo.bones.map(n => { const b = new THREE.Bone(); b.name = n; return b })
  cuerpo.parent.forEach((p, i) => { const j = cuerpo.joints[i]; if (p < 0) bs[i].position.set(...j); else { const q = cuerpo.joints[p]; bs[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); bs[p].add(bs[i]) } })
  return bs
}
/** Crea un futbolista. L: aspecto, kitTex: textura compartida del equipo. */
export class Figura {
  constructor(L, kitTex, k, num, nombre, extra = {}) {
    this.grupo = new THREE.Group(); this.L = L
    const h = extra.altura || 1; this.esc = h; const an = L.ancho || 1
    this.huesos = esqueleto(); this.raiz = new THREE.Group(); this.raiz.add(this.huesos[0]); this.grupo.add(this.raiz); this.raiz.scale.set(h * an, h, h * an)
    this.raiz.position.y = .1 * 8.35 * h   // el origen de la malla esta en la pelvis
    this.raiz.updateMatrixWorld(true)
    const sk = this.esqueleto = new THREE.Skeleton(this.huesos, cuerpo.joints.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])))
    const g = geomRostro(L); this.gPiel = g.piel; this.gKit = cuerpo.gKit
    this.tex = texturaRostro(L); this.dorsal = texturaDorsal(num, nombre, k)
    const mk = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.grupo.add(m); return m }
    this.mPiel = mk(g.piel[0], matPiel(this.tex, extra.guantes)); this.mKit = mk(this.gKit[0], matKit(kitTex, this.dorsal, L.bot || '#e8e8e8'))
    if (g.pelo) { const m = this.pelo = new THREE.Mesh(g.pelo, matPelo(L.pelo, L.pc || '#1d1512')); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.huesos[cuerpo.bones.indexOf('head')].add(m) }
    if (L.vincha) { const v = new THREE.Mesh(new THREE.TorusGeometry(.083, .009, 6, 28), new THREE.MeshStandardMaterial({ color: L.vincha, roughness: .8 })); v.rotation.x = Math.PI / 2 - .2; v.scale.set(.97, 1.24, 1.7); v.position.set(0, .099, .024); this.huesos[cuerpo.bones.indexOf('head')].add(v) }
  }
  lod(n) { if (this._l === n) return; this._l = n; this.mPiel.geometry = this.gPiel[n]; this.mKit.geometry = this.gKit[n] }
  libera() { this.gPiel.forEach(g => g.dispose()); this.tex.dispose(); this.dorsal.dispose(); this.mPiel.material.dispose(); this.mKit.material.dispose(); if (this.pelo) { this.pelo.geometry.dispose(); this.pelo.material.dispose() } this.esqueleto.dispose(); this.grupo.removeFromParent() }
}
