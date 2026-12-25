// Reproductor de animaciones: mezcla clips capturados (CMU) con poses propias.
export const clips = {}
const NB = 22, ESP = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 6, 7, 8, 9, 18, 19, 20, 21, 14, 15, 16, 17]   // indice del hueso opuesto
export async function cargarAnim() {
  const j = await (await fetch('./assets/anim.json')).json()
  for (const k in j) { const c = j[k], d = s => new Int16Array(Uint8Array.from(atob(s), x => x.charCodeAt(0)).buffer); clips[k] = { ...c, q: d(c.q), r: d(c.r), dur: (c.n - 1) / c.fps } }
}
/** Muestrea un clip en t (s). out: Float32Array(NB*4+3). */
export function muestrea(c, t, out, espejo = false, desde = 0) {
  let f = t * c.fps, n = c.n; if (c.loop) { f %= n - 1; if (f < 0) f += n - 1 } else f = Math.min(n - 1, Math.max(0, f))
  const i = Math.min(n - 1, f | 0), j = Math.min(n - 1, i + 1), u = f - i, q = c.q
  for (let b = 0; b < NB; b++) {
    const o = b * 4, s = (espejo ? ESP[b] : b) * 4, a = i * NB * 4 + s, d = j * NB * 4 + s
    let x = q[a] + (q[d] - q[a]) * u, y = q[a + 1] + (q[d + 1] - q[a + 1]) * u, z = q[a + 2] + (q[d + 2] - q[a + 2]) * u, w = q[a + 3] + (q[d + 3] - q[a + 3]) * u
    const l = 1 / (Math.hypot(x, y, z, w) || 1); if (espejo) { y = -y; z = -z } out[o] = x * l; out[o + 1] = y * l; out[o + 2] = z * l; out[o + 3] = w * l
  }
  const a = i * 3, d = j * 3, r = c.r, k = NB * 4; for (let e = 0; e < 3; e++) out[k + e] = (r[a + e] + (r[d + e] - r[a + e]) * u) / 1000
  if (espejo) out[k] = -out[k]
  return out
}
export const nueva = () => { const p = new Float32Array(NB * 4 + 3); for (let i = 0; i < NB; i++) p[i * 4 + 3] = 1; return p }
/** a = mezcla(a, b, w); masc: peso por hueso opcional. */
export function mezcla(a, b, w, masc) {
  for (let i = 0; i < NB; i++) {
    const v = masc ? w * masc[i] : w; if (v <= 0) continue
    const o = i * 4, s = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3] < 0 ? -v : v, m = 1 - v
    const x = a[o] * m + b[o] * s, y = a[o + 1] * m + b[o + 1] * s, z = a[o + 2] * m + b[o + 2] * s, q = a[o + 3] * m + b[o + 3] * s, l = 1 / (Math.hypot(x, y, z, q) || 1)
    a[o] = x * l; a[o + 1] = y * l; a[o + 2] = z * l; a[o + 3] = q * l
  }
  const v = masc ? w * masc[0] : w, k = NB * 4; for (let e = 0; e < 3; e++) a[k + e] += (b[k + e] - a[k + e]) * v
  return a
}
export function aplica(fig, p, cadY, conRaiz = true) {
  const h = fig.huesos; for (let i = 0; i < NB; i++) h[i].quaternion.set(p[i * 4], p[i * 4 + 1], p[i * 4 + 2], p[i * 4 + 3])
  const k = NB * 4; h[0].position.set(conRaiz ? p[k] : 0, cadY + p[k + 1], conRaiz ? p[k + 2] : 0)
}
export const SUP = [0, .3, .6, .9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]
