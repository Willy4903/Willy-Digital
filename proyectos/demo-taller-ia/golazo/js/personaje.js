// Futbolistas: mallas, rasgos, esqueleto y ensamblado de cada figura.
import * as THREE from '../vendor/three.module.min.js'
import { img, cargaImg, textura, U16, I16, U8 } from './recursos.js'
import { matPiel, matKit, matPelo, matDetalle, componeRostro, texDef, usaRenderer } from './materiales.js'
import { texturaKit, texturaDorsal } from './uniforme.js'
export { texturaKit, texturaDorsal, escudo } from './uniforme.js'
export { tonoPiel, uBorde, uTiempo, usaRenderer } from './materiales.js'
export { hex } from './recursos.js'
export const cuerpo = {}
export const PELOS = ['corto1', 'corto2', 'corto3', 'corto4', 'afro', 'medio', 'largo', 'cola', 'mono', 'clasico', 'revuelto']
const IMGS = ['piel_clara', 'piel_oscura', 'piel_asia', 'piel_mayor', 'piel_cuerpo', 'm_barba', 'm_craneo', 'm_cejas1', 'm_cejas2', 'n_rostro', 'n_mayor', 'tatuaje', 'tesela', 'tejido', 'n_ropa', 'm_ropa1', 'm_ropa2', 'boca', 'cesped', 'publico', ...PELOS.map(n => 'pelo_' + n)]
export const EXPR = ['boca', 'sonrisa', 'parpado', 'ceno', 'esfuerzo', 'grito']
export async function cargarCuerpo(avance = () => {}) {
  let hechos = 0; const total = IMGS.length + 1, paso = () => avance(++hechos / total)
  await Promise.all([fetch('./assets/cuerpo.json').then(r => r.json()).then(j => { decodifica(j); paso() }), ...IMGS.map(n => cargaImg('./assets/' + n + '.webp').then(i => { img[n] = i; paso() }))])
}
const aMetros = a => { const f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = a[i] / 16000; return f }
const uvF = (a, e = 1) => { const f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = a[i] / 65535 * e; return f }
function malla(m) { return { n: m.n, pos: aMetros(I16(m.pos)), uv: uvF(U16(m.uv)), uvE: m.uvE || 1, si: m.si && U8(m.si), sw: m.sw && U8(m.sw), weld: U16(m.weld), aux: m.aux && U8(m.aux), raiz: m.raiz && U8(m.raiz), idx: U16(m.idx), lod: m.lod && U16(m.lod), bi: m.bi && U16(m.bi), bw: m.bw && U8(m.bw) } }
const defo = m => ({ i: U16(m.i), d: I16(m.d), s: m.s })
function decodifica(j) {
  Object.assign(cuerpo, { bones: j.bones, parent: j.parent, joints: j.joints, tails: j.tails, ojos: j.ojos, alto: j.alto, piel: malla(j.piel), kit: malla(j.kit), detalle: malla(j.detalle), pelo: {}, morphs: {} })
  for (const k in j.pelo) cuerpo.pelo[k] = malla(j.pelo[k]); for (const k in j.morphs) cuerpo.morphs[k] = defo(j.morphs[k])
  const E = EXPR.map(n => j.expr[n]); cuerpo.defPiel = texDef(cuerpo.piel.n, [...E.map(e => defo(e.piel)), defo(j.manos.puno), defo(j.manos.abierta), cuerpo.morphs.fuerte, cuerpo.morphs.delgado]); cuerpo.defDet = texDef(cuerpo.detalle.n, E.map(e => defo(e.detalle))); cuerpo.defKit = texDef(cuerpo.kit.n, [defo(j.kitMorf.fuerte), defo(j.kitMorf.delgado)])
  const k = cuerpo.kit; cuerpo.gKit = conLod(geom(k, k.pos), k); let s = 0; for (let i = 1; i < k.pos.length; i += 3) s = Math.min(s, k.pos[i]); cuerpo.suelo = s
}
function geom(m, pos) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normales(m, pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2))
  if (m.si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(m.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(m.sw, 4, true)) } if (m.aux) g.setAttribute('aux', new THREE.BufferAttribute(m.aux, 4, true)); if (m.raiz) g.setAttribute('raiz', new THREE.BufferAttribute(m.raiz, 1, true)); return g
}
function conLod(a, m) { const b = new THREE.BufferGeometry(); for (const n in a.attributes) b.setAttribute(n, a.attributes[n]); a.setIndex(new THREE.BufferAttribute(m.idx, 1)); b.setIndex(new THREE.BufferAttribute(m.lod, 1)); return [a, b] }
function normales(m, pos) {
  const nw = m.weld.reduce((a, b) => Math.max(a, b), 0) + 1, w = new Float32Array(nw * 3), { idx, weld } = m
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (let k = 0; k < 3; k++) { const q = weld[idx[i + k]] * 3; w[q] += x; w[q + 1] += y; w[q + 2] += z }
  }
  const n = new Float32Array(m.n * 3); for (let i = 0; i < m.n; i++) { const q = weld[i] * 3, l = Math.hypot(w[q], w[q + 1], w[q + 2]) || 1; n[i * 3] = w[q] / l; n[i * 3 + 1] = w[q + 1] / l; n[i * 3 + 2] = w[q + 2] / l } return n
}
const sigue = (h, p, pos, base) => { for (let i = 0; i < h.n; i++) for (let j = i * 3, k = 0; k < 3; k++) { const v = h.bi[j + k] * 3, w = h.bw[j + k] / 255; p[j] += (pos[v] - base[v]) * w; p[j + 1] += (pos[v + 1] - base[v + 1]) * w; p[j + 2] += (pos[v + 2] - base[v + 2]) * w } }
/** Aplica los rasgos del jugador a la malla y arrastra boca, pestanas y cabello. */
export function geomRostro(L) {
  const m = cuerpo.piel, pos = new Float32Array(m.pos), base = m.pos
  const ap = (n, w) => { const q = cuerpo.morphs[n]; if (!q || !w) return; const s = q.s * w; for (let i = 0, j = 0; i < q.i.length; i++, j += 3) { const v = q.i[i] * 3; pos[v] += q.d[j] * s; pos[v + 1] += q.d[j + 1] * s; pos[v + 2] += q.d[j + 2] * s } }
  ap('africano', L.afr || 0); ap('asiatico', L.asi || 0); ap('mayor', (L.edad || 0) * .5); ap('comisuraP', .3); ap('cejaYP', .15)
  for (const k in L.m || {}) { const w = L.m[k] * 1.55 / (1 + .45 * Math.abs(L.m[k])); if (cuerpo.morphs[k]) ap(k, w); else ap(k + (w > 0 ? 'P' : 'N'), Math.abs(w)) }
  const piel = conLod(geom(m, pos), m), d = cuerpo.detalle, pd = new Float32Array(d.pos); sigue(d, pd, pos, base); const detalle = geom(d, pd); detalle.setIndex(new THREE.BufferAttribute(d.idx, 1)); let pelo = null
  if (L.pelo && cuerpo.pelo[L.pelo]) {
    const h = cuerpo.pelo[L.pelo], p = new Float32Array(h.pos), g = L.peloE ? L.peloE[1] : 1   // grosor: acerca el cabello al craneo
    if (g !== 1) for (let i = 0; i < h.n; i++) { const j = i * 3; let sx = 0, sy = 0, sz = 0; for (let k = 0; k < 3; k++) { const v = h.bi[j + k] * 3, w = h.bw[j + k] / 255; sx += base[v] * w; sy += base[v + 1] * w; sz += base[v + 2] * w } p[j] = sx + (p[j] - sx) * g; p[j + 1] = sy + (p[j + 1] - sy) * g; p[j + 2] = sz + (p[j + 2] - sz) * g }
    sigue(h, p, pos, base); pelo = geom(h, p); const J = cuerpo.joints[cuerpo.bones.indexOf('head')]; pelo.translate(-J[0], -J[1], -J[2]); pelo = conLod(pelo, h)   // rigido: se cuelga del hueso
  }
  return { piel, pelo, detalle }
}
export function esqueleto() {
  const bs = cuerpo.bones.map(n => { const b = new THREE.Bone(); b.name = n; return b })
  cuerpo.parent.forEach((p, i) => { const j = cuerpo.joints[i]; if (p < 0) bs[i].position.set(...j); else { const q = cuerpo.joints[p]; bs[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); bs[p].add(bs[i]) } })
  return bs
}
/** Crea un futbolista. L: aspecto, kitTex: textura compartida del equipo. */
export class Figura {
  constructor(L, kitTex, k, num, nombre, extra = {}) {
    this.grupo = new THREE.Group(); this.L = L; const h = extra.altura || 1, an = L.ancho || 1; this.esc = h
    this.huesos = esqueleto(); this.raiz = new THREE.Group(); this.raiz.add(this.huesos[0]); this.grupo.add(this.raiz); this.raiz.scale.set(h * an, h, h * an); this.raiz.position.y = -cuerpo.suelo * h; this.raiz.updateMatrixWorld(true)
    const sk = this.esqueleto = new THREE.Skeleton(this.huesos, cuerpo.joints.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])))
    const g = geomRostro(L); this.gPiel = g.piel; this.gKit = cuerpo.gKit; this.rt = componeRostro(L); this.dorsal = texturaDorsal(num, nombre, k); const cx = { fuerte: L.fuerte || 0, delgado: L.delgado || 0 }
    const mk = (geo, mat, som = true) => { const m = new THREE.SkinnedMesh(geo, mat); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = som; m.receiveShadow = true; this.grupo.add(m); return m }
    this.mPiel = mk(g.piel[0], matPiel(L, this.rt.texture, cuerpo.defPiel, { guantes: extra.guantes, manga: extra.guantes && k.c1 })); this.mKit = mk(this.gKit[0], matKit(kitTex, this.dorsal, cuerpo.defKit, { bot: L.bot, bot2: L.bot2, pecho: extra.pecho, ...cx })); this.uP = this.mPiel.material.userData.u; this.uK = this.mKit.material.userData.u
    this.mDet = mk(g.detalle, matDetalle(cuerpo.defDet, this.uP), false)
    const cab = this.huesos[cuerpo.bones.indexOf('head')]; cab.scale.setScalar(1.05)
    if (g.pelo) { this.gPelo = g.pelo; const m = this.pelo = new THREE.Mesh(g.pelo[0], matPelo(L.pelo, L.pc || '#1d1512', cuerpo.pelo[L.pelo].uvE, /corto|clasico|revuelto/.test(L.pelo) ? Math.min(.95, Math.max(.5, L.fade ?? .5)) : 0)); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; cab.add(m) }
    if (L.vincha) { const v = new THREE.Mesh(new THREE.TorusGeometry(.083, .009, 6, 28), new THREE.MeshStandardMaterial({ color: L.vincha, roughness: .8 })); v.rotation.x = Math.PI / 2 - .2; v.scale.set(.97, 1.24, 1.7); v.position.set(0, .099, .024); cab.add(v) }
  }
  capitan(c) { const q = new THREE.Color(c || '#f4d03f'); this.uK.uCap.value.set(q.r, q.g, q.b, c === null ? 0 : 1) }
  /** Nivel de detalle: 0 primer plano, 1 lejano. cerca: activa boca y pestanas. */
  lod(n, cerca = n === 0) { if (this._c !== cerca) { this._c = cerca; this.mDet.visible = cerca } if (this._l === n) return; this._l = n; this.mPiel.geometry = this.gPiel[n]; this.mKit.geometry = this.gKit[n]; if (this.pelo) { this.pelo.geometry = this.gPelo[n]; this.pelo.castShadow = !n } }
  /** Recompone la textura del rostro (tras perder el contexto grafico). */
  repinta() { this.rt.dispose(); this.rt = componeRostro(this.L); this.mPiel.material.map = this.rt.texture }
  libera() { this.gPiel.forEach(g => g.dispose()); this.mDet.geometry.dispose(); this.mDet.material.dispose(); this.rt.dispose(); this.dorsal.dispose(); this.mPiel.material.dispose(); this.mKit.material.dispose(); if (this.pelo) { this.gPelo.forEach(g => g.dispose()); this.pelo.material.dispose() } this.esqueleto.dispose(); this.grupo.removeFromParent() }
}
void textura; void usaRenderer
