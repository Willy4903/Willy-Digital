// Animador de futbolistas. Locomocion por motion matching sobre captura real, transiciones por inercia, pies fijos al piso,
// gestos del pie llevados a la pelota (toque, control, pase, remate, quite), mirada y expresiones.
import { clips, muestrea } from './anim.js'
const { min, max, abs, hypot, sin, cos, acos, atan2, asin, exp, sqrt, PI } = Math, NB = 22, NF = 27
const lim = (v, a, b) => v < a ? a : v > b ? b : v, S = (a, b, t) => { t = lim((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const angd = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d }
const OPU = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 6, 7, 8, 9, 18, 19, 20, 21, 14, 15, 16, 17]   // hueso opuesto (espejo)
const [MUL, PAL, PIL, DEL, MUR, PAR_, PIR, DER] = [14, 15, 16, 17, 18, 19, 20, 21], CAB = 5, CUE = 4, TOR = 3
let J = null, PA = null, SUE = 0, HIP = 0, YDE = 0, YTO = 0
export const base = {}   // base de movimiento
// ---------- cuaterniones sobre arreglos planos ----------
const qm = (o, i, a, j, b, k) => { const x = a[j], y = a[j + 1], z = a[j + 2], w = a[j + 3], X = b[k], Y = b[k + 1], Z = b[k + 2], W = b[k + 3]; o[i] = w * X + x * W + y * Z - z * Y; o[i + 1] = w * Y - x * Z + y * W + z * X; o[i + 2] = w * Z + x * Y - y * X + z * W; o[i + 3] = w * W - x * X - y * Y - z * Z }
const qim = (o, i, a, j, b, k) => { const x = -a[j], y = -a[j + 1], z = -a[j + 2], w = a[j + 3], X = b[k], Y = b[k + 1], Z = b[k + 2], W = b[k + 3]; o[i] = w * X + x * W + y * Z - z * Y; o[i + 1] = w * Y - x * Z + y * W + z * X; o[i + 2] = w * Z + x * Y - y * X + z * W; o[i + 3] = w * W - x * X - y * Y - z * Z }   // inv(a) * b
const qv = (o, i, q, j, x, y, z) => { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx }
const qn = (o, i) => { const l = 1 / (hypot(o[i], o[i + 1], o[i + 2], o[i + 3]) || 1); o[i] *= l; o[i + 1] *= l; o[i + 2] *= l; o[i + 3] *= l }
const eje = (o, i, x, y, z, a) => { const s = sin(a / 2); o[i] = x * s; o[i + 1] = y * s; o[i + 2] = z * s; o[i + 3] = cos(a / 2) }
const ql = new Float32Array(16), t3 = new Float32Array(12)
/** Diferencia a * inv(b) como vector de giro. */
const dif = (o, i, a, j, b, k) => { const x = -b[k], y = -b[k + 1], z = -b[k + 2], w = b[k + 3], X = a[j], Y = a[j + 1], Z = a[j + 2], W = a[j + 3]; let rx = W * x + X * w + Y * z - Z * y, ry = W * y - X * z + Y * w + Z * x, rz = W * z + X * y - Y * x + Z * w, rw = W * w - X * x - Y * y - Z * z; if (rw < 0) { rx = -rx; ry = -ry; rz = -rz; rw = -rw } const s = hypot(rx, ry, rz), k2 = s > 1e-6 ? 2 * atan2(s, rw) / s : 2; o[i] = rx * k2; o[i + 1] = ry * k2; o[i + 2] = rz * k2 }

// ---------- carga y rasgos de la base ----------
export function cargarMov(cuerpo, buf, cic) {
  J = cuerpo.joints; PA = cuerpo.parent; SUE = cuerpo.suelo; HIP = J[0][1]; YDE = min(cuerpo.tails[DEL][1], J[DEL][1]); YTO = J[PIL][1]
  armaBase(buf); if (cic) armaCiclos(cic); for (const k in clips) apoyosClip(clips[k])
}
export function armaBase(buf, cu) {
  if (cu) { J = cu.joints; PA = cu.parent; SUE = cu.suelo; HIP = J[0][1]; YDE = min(cu.tails[DEL][1], J[DEL][1]) }
  const n0 = new DataView(buf).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), D = new Int16Array(buf, 4 + n0), W = NB * 3 + 7, N = D.length / W, Q = new Float32Array(N * NB * 4), PO = new Float32Array(N * 3), LV = new Float32Array(N * 2), WR = new Float32Array(N), AP = new Uint8Array(N), FIN = new Int32Array(N), INI = new Int32Array(N), CL = new Uint8Array(N)
  for (let i = 0; i < N; i++) { const o = i * W; for (let b = 0; b < NB; b++) { const x = D[o + b * 3] / 32767, y = D[o + b * 3 + 1] / 32767, z = D[o + b * 3 + 2] / 32767, k = (i * NB + b) * 4; Q[k] = x; Q[k + 1] = y; Q[k + 2] = z; Q[k + 3] = sqrt(max(0, 1 - x * x - y * y - z * z)) } const p = o + NB * 3; for (let e = 0; e < 3; e++) PO[i * 3 + e] = D[p + e] / 10000; LV[i * 2] = D[p + 3] / 3000; LV[i * 2 + 1] = D[p + 4] / 3000; WR[i] = D[p + 5] / 5000; AP[i] = D[p + 6] }
  let a = 0; cab.clips.forEach(([, n], c) => { for (let i = a; i < a + n; i++) { INI[i] = a; FIN[i] = a + n - 1; CL[i] = c } a += n })
  Object.assign(base, { N, Q, PO, LV, WR, AP, FIN, INI, CL, noms: cab.clips.map(c => c[0]), fps: cab.fps })
  // trayectoria de la raiz integrada y pies
  const X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), T = new Float32Array(N * 6), h = 1 / cab.fps, G = new Float32Array(NB * 4), P = new Float32Array(NB * 3)
  for (let i = 0; i < N; i++) { if (i > INI[i]) { const y = Y[i - 1], vx = (LV[i * 2] + LV[i * 2 - 2]) / 2, vz = (LV[i * 2 + 1] + LV[i * 2 - 1]) / 2; X[i] = X[i - 1] + (vx * cos(y) + vz * sin(y)) * h; Z[i] = Z[i - 1] + (-vx * sin(y) + vz * cos(y)) * h; Y[i] = y + (WR[i] + WR[i - 1]) / 2 * h } fk(Q, i * NB * 4, PO, i * 3, G, P); for (let e = 0; e < 3; e++) { T[i * 6 + e] = P[DEL * 3 + e]; T[i * 6 + 3 + e] = P[DER * 3 + e] } }
  base.PIE = T; const F = new Float32Array(N * 2 * NF)
  for (let i = 0; i < N; i++) {
    const o = i * NF, i0 = max(INI[i], i - 1), i1 = min(FIN[i], i + 1), dt = max(1, i1 - i0) * h; for (let e = 0; e < 6; e++) { F[o + e] = T[i * 6 + e]; F[o + 6 + e] = (T[i1 * 6 + e] - T[i0 * 6 + e]) / dt } for (const e of [0, 3]) { F[o + 6 + e] += LV[i * 2]; F[o + 8 + e] += LV[i * 2 + 1] } F[o + 12] = LV[i * 2]; F[o + 13] = (PO[i1 * 3 + 1] - PO[i0 * 3 + 1]) / dt; F[o + 14] = LV[i * 2 + 1]
    TR.forEach((k, t) => { const j = min(FIN[i], i + k), r = (i + k - j) * h, vx = LV[j * 2], vz = LV[j * 2 + 1], y = Y[j]; let dx = X[j] - X[i] + (vx * cos(y) + vz * sin(y)) * r, dz = Z[j] - Z[i] + (-vx * sin(y) + vz * cos(y)) * r; const c = cos(Y[i]), s = sin(Y[i]), dy = y - Y[i] + WR[j] * min(r, .15); F[o + 15 + t * 2] = dx * c - dz * s; F[o + 16 + t * 2] = dx * s + dz * c; F[o + 21 + t * 2] = sin(dy); F[o + 22 + t * 2] = cos(dy) })
    const m = (N + i) * NF; for (let e = 0; e < 3; e++) { const g = e === 0 ? -1 : 1; F[m + e] = g * F[o + 3 + e]; F[m + 3 + e] = g * F[o + e]; F[m + 6 + e] = g * F[o + 9 + e]; F[m + 9 + e] = g * F[o + 6 + e]; F[m + 12 + e] = g * F[o + 12 + e] } for (let e = 15; e < 27; e += 2) { F[m + e] = -F[o + e]; F[m + e + 1] = F[o + e + 1] }
  }
  // normaliza por grupo
  const gr = [[0, 6, .8], [6, 12, 1], [12, 15, 1.1], [15, 17, 1], [17, 19, 1.1], [19, 21, 1.2], [21, 27, 1.35]], E = base.esc = new Float32Array(NF), M = base.med = new Float32Array(NF), n2 = N * 2
  for (let e = 0; e < NF; e++) { let s = 0; for (let i = 0; i < n2; i++) s += F[i * NF + e]; M[e] = s / n2 } for (const [a, b, w] of gr) { let v = 0; for (let e = a; e < b; e++) for (let i = 0; i < n2; i++) v += (F[i * NF + e] - M[e]) ** 2; const sd = sqrt(v / n2 / (b - a)) || 1; for (let e = a; e < b; e++) E[e] = w / sd }
  for (let i = 0; i < n2; i++) for (let e = 0; e < NF; e++) F[i * NF + e] = (F[i * NF + e] - M[e]) * E[e]; base.F = F; return base
}
const TR = [7, 14, 24], TT = TR.map(k => k / 30)
function fk(q, a, po, b, G, P) { for (let i = 0; i < NB; i++) { const p = PA[i], k = a + i * 4; if (p < 0) { G[0] = q[k]; G[1] = q[k + 1]; G[2] = q[k + 2]; G[3] = q[k + 3]; P[0] = J[0][0] + po[b]; P[1] = HIP + po[b + 1]; P[2] = J[0][2] + po[b + 2] } else { qm(G, i * 4, G, p * 4, q, k); qv(P, i * 3, G, p * 4, J[i][0] - J[p][0], J[i][1] - J[p][1], J[i][2] - J[p][2]); P[i * 3] += P[p * 3]; P[i * 3 + 1] += P[p * 3 + 1]; P[i * 3 + 2] += P[p * 3 + 2] } } }
/** Apoyos de cada pie y posicion del pie al golpear, para los clips de accion. */
function apoyosClip(c) {
  const n = c.n, p = new Float32Array(NB * 4 + 3), G = new Float32Array(NB * 4), P = new Float32Array(NB * 3), T = new Float32Array(n * 6); for (let i = 0; i < n; i++) { muestrea(c, i / c.fps, p); fk(p, 0, p, NB * 4, G, P); for (let e = 0; e < 3; e++) { T[i * 6 + e] = P[DEL * 3 + e]; T[i * 6 + 3 + e] = P[DER * 3 + e] } }
  c.ap = new Uint8Array(n); for (let i = 0; i < n; i++) for (const s of [0, 1]) { const a = max(0, i - 1), b = min(n - 1, i + 1), o = s * 3, v = hypot(T[b * 6 + o] - T[a * 6 + o], T[b * 6 + o + 2] - T[a * 6 + o + 2]) / max(1, b - a) * c.fps; if (T[i * 6 + o + 1] - YDE < .06 && v < .75) c.ap[i] |= 1 << s } c.T = T
  if (c.golpe) { const g = min(n - 2, Math.round(c.golpe * c.fps)), v = o => hypot(T[(g + 1) * 6 + o] - T[(g - 1) * 6 + o], T[(g + 1) * 6 + o + 2] - T[(g - 1) * 6 + o + 2]), o = v(3) > v(0) ? 3 : 0; c.K = { x: T[g * 6 + o], z: T[g * 6 + o + 2], ang: atan2(T[(g + 1) * 6 + o] - T[(g - 1) * 6 + o], T[(g + 1) * 6 + o + 2] - T[(g - 1) * 6 + o + 2]) }; c.K.lx = T[g * 6 + o] - c.r[g * 3] / 1000; c.K.ly = T[g * 6 + o + 1]; c.K.lz = T[g * 6 + o + 2] - c.r[g * 3 + 2] / 1000 }
}
/** Donde queda el pie en el instante del golpe respecto de la raiz en 'desde' (para ubicar al lanzador). */
export function pateo(clip, pie = 1, desde = 0) { const c = clips[clip]; if (!c?.K) return null; const i = Math.round(desde * c.fps) * 3, x = c.K.x - c.r[i] / 1000, z = c.K.z - c.r[i + 2] / 1000; return { x: pie < 0 ? -x : x, z, ang: pie < 0 ? -c.K.ang : c.K.ang, t: c.golpe - desde } }
// ---------- ciclos de zancada ----------
// Correr y caminar de frente no sale de tramos sueltos sino de ciclos periodicos (caminata a sprint) mezclados por fase segun la velocidad.
// Fase 0: el pie izquierdo pasa bajo la cadera; el derecho va medio ciclo detras.
let CIC = null
const b16 = s => { const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new Int16Array(b.buffer) }, fr1 = x => x - Math.floor(x), env5 = x => fr1(x + .5) - .5
export function armaCiclos(j) {
  const m = j.m, G = new Float32Array(NB * 4), P = new Float32Array(NB * 3); CIC = { m, c: j.c.map(c => {
    const q = Float32Array.from(b16(c.q), v => v / 32767), po = Float32Array.from(b16(c.p), v => v / 10000), T = new Float32Array(m * 6); let ad = 0
    for (let i = 0; i < m; i++) { fk(q, i * NB * 4, po, i * 3, G, P); for (let e = 0; e < 3; e++) { T[i * 6 + e] = P[DEL * 3 + e]; T[i * 6 + 3 + e] = P[DER * 3 + e] } if (T[i * 6 + 2] > T[ad * 6 + 2]) ad = i }
    return { v: c.v, f: c.f, a0: c.ap[0], a1: c.ap[1], q, po, T, ad: ad / m }   // ad: fase en que el pie izquierdo llega mas adelante
  }) }
}
/** Elige los dos ciclos vecinos y la cadencia para la velocidad vm. corta > 1: pasos mas cortos y rapidos (conduccion). */
function ritmo(E, vm, corta) {
  const c = CIC.c, w = lim(vm / corta, c[0].v, c.at(-1).v); let i = 0; while (i < c.length - 2 && c[i + 1].v < w) i++; let u = (w - c[i].v) / (c[i + 1].v - c[i].v); if (c[i].f < 1.1 && c[i + 1].f > 1.2) u = S(.25, .75, u)   // de caminar a trotar se pasa rapido
  const a = c[i], b = c[i + 1], ve = a.v + (b.v - a.v) * u; E.ca = a; E.cb = b; E.cu = u; E.cf = (a.f + (b.f - a.f) * u) * vm / ve
}
function muestraCiclo(E, o) {
  const m = CIC.m, x = E.fas * m, i = (x | 0) % m, j = (i + 1) % m, u = x - (x | 0); for (let b = 0; b < NB; b++) {
    const k = b * 4, A = E.ca.q, D = E.cb.q, i4 = (i * NB + b) * 4, j4 = (j * NB + b) * 4; let l = 0, s = 0; for (let e = 0; e < 4; e++) { t3[e] = A[i4 + e] * (1 - u) + A[j4 + e] * u; t3[4 + e] = D[i4 + e] * (1 - u) + D[j4 + e] * u; s += t3[e] * t3[4 + e] } s = s < 0 ? -1 : 1; for (let e = 0; e < 4; e++) { const v = o[k + e] = t3[e] * (1 - E.cu) + s * t3[4 + e] * E.cu; l += v * v } l = 1 / sqrt(l); for (let e = 0; e < 4; e++) o[k + e] *= l }
  for (let e = 0; e < 3; e++) { const f = c => c.po[i * 3 + e] * (1 - u) + c.po[j * 3 + e] * u; o[NB * 4 + e] = f(E.ca) * (1 - E.cu) + f(E.cb) * E.cu }
}
/** Fase del ciclo cuyos pies mejor continuan la pose actual. */
function entraFase(E, v) {
  const m = CIC.m, T = new Float32Array(6), V0 = new Float32Array(6), h = 1 / max(E.dtA || .016, .008); fk(E.ant, 0, E.ant, NB * 4, E.G, E.P); for (let e = 0; e < 3; e++) { V0[e] = E.P[DEL * 3 + e]; V0[3 + e] = E.P[DER * 3 + e] } fk(E.p, 0, E.p, NB * 4, E.G, E.P); for (let e = 0; e < 3; e++) { T[e] = E.P[DEL * 3 + e]; T[3 + e] = E.P[DER * 3 + e] } for (let e = 0; e < 6; e++) V0[e] = lim((T[e] - V0[e]) * h, -9, 9)
  const f = (i, e) => E.ca.T[i * 6 + e] * (1 - E.cu) + E.cb.T[i * 6 + e] * E.cu; let mi = 0, mc = 1e9; for (let i = 0; i < m; i++) { let c = 0; for (const e of [1, 2, 4, 5]) { const d = f(i, e) - T[e], w = (f((i + 1) % m, e) - f((i + m - 1) % m, e)) * m * E.cf / 2 - V0[e]; c += d * d * 9 + w * w * .12 } if (c < mc) { mc = c; mi = i } } void v; return mi / m
}
// ---------- estado por figura ----------
const rs = () => ({ p: new Float32Array(NB * 4 + 3), d: new Float32Array(NB * 4 + 3), ant: new Float32Array(NB * 4 + 3), ox: new Float32Array(NB * 3), ov: new Float32Array(NB * 3), px: new Float32Array(3), pv: new Float32Array(3), G: new Float32Array(NB * 4), P: new Float32Array(NB * 3) })
export const nuevoEstado = () => ({ ...rs(), i: -1, u: 0, esp: 0, x: 0, z: 0, f: 0, tb: Math.random() * .1, ini: 0, A: null, tA: 0, sem: Math.random() * 20, t: 0, L: [pieN(), pieN()], hy: 0, hp: 0, ax: 0, az: 0, vx: 0, vz: 0, m: 0, sup: 0, g: null, par: 1 + Math.random() * 3, ex: new Float32Array(6), dx: 0, dz: 0, sj: 0, cic: 0, fas: 0, cf: 0, cu: 0, ca: null, cb: null, tc: 0, vs: 0 })
const pieN = () => ({ on: 0, x: 0, z: 0, w: 0, ox: 0, oy: 0, oz: 0 })
const F0 = new Float32Array(NF), cl = {}
const muestraBase = (E, o) => { const B = base, i = E.i, j = min(B.FIN[i], i + 1), u = E.u, Q = B.Q; for (let b = 0; b < NB; b++) { const s = E.esp ? OPU[b] : b, a = (i * NB + s) * 4, d = (j * NB + s) * 4, k = b * 4, sg = Q[a] * Q[d] + Q[a + 1] * Q[d + 1] + Q[a + 2] * Q[d + 2] + Q[a + 3] * Q[d + 3] < 0 ? -1 : 1; let x = Q[a] + (sg * Q[d] - Q[a]) * u, y = Q[a + 1] + (sg * Q[d + 1] - Q[a + 1]) * u, z = Q[a + 2] + (sg * Q[d + 2] - Q[a + 2]) * u; const w = Q[a + 3] + (sg * Q[d + 3] - Q[a + 3]) * u; if (E.esp) { y = -y; z = -z } const l = 1 / hypot(x, y, z, w); o[k] = x * l; o[k + 1] = y * l; o[k + 2] = z * l; o[k + 3] = w * l } for (let e = 0; e < 3; e++) o[NB * 4 + e] = B.PO[i * 3 + e] + (B.PO[j * 3 + e] - B.PO[i * 3 + e]) * u; if (E.esp) o[NB * 4] *= -1 }
/** Guarda la diferencia entre la pose mostrada y la nueva fuente; se disuelve con un resorte critico. */
function transita(E, nueva, dt) {
  const o = E.ox, v = E.ov, w = t3; for (let b = 0; b < NB; b++) { const k = b * 4, r = b * 3; dif(o, r, E.p, k, nueva, k); dif(w, 0, E.p, k, E.ant, k); const g = lim(.5 / max(dt, .008), 0, 60); for (let e = 0; e < 3; e++) v[r + e] = lim(w[e] * g, -9, 9) }
  for (let e = 0; e < 3; e++) { E.px[e] = E.p[NB * 4 + e] - nueva[NB * 4 + e]; E.pv[e] = lim((E.p[NB * 4 + e] - E.ant[NB * 4 + e]) * .5 / max(dt, .008), -2, 2) }
}
function inercia(E, o, hl, dt) {
  const y = 1.386 / hl, ed = exp(-y * dt), X = E.ox, V = E.ov; for (let r = 0; r < NB * 3; r++) { const j = V[r] + X[r] * y; X[r] = ed * (X[r] + j * dt); V[r] = ed * (V[r] - j * y * dt) } for (let e = 0; e < 3; e++) { const j = E.pv[e] + E.px[e] * y; E.px[e] = ed * (E.px[e] + j * dt); E.pv[e] = ed * (E.pv[e] - j * y * dt); o[NB * 4 + e] += E.px[e] }
  for (let b = 0; b < NB; b++) { const r = b * 3, a = hypot(X[r], X[r + 1], X[r + 2]); if (a < 1e-4) continue; eje(ql, 0, X[r] / a, X[r + 1] / a, X[r + 2] / a, a); ql[4] = o[b * 4]; ql[5] = o[b * 4 + 1]; ql[6] = o[b * 4 + 2]; ql[7] = o[b * 4 + 3]; qm(o, b * 4, ql, 0, ql, 4) }
}
function busca(E, q, v) {
  const B = base, F = B.F, M = B.med, C = B.esc, N2 = B.N * 2, c = cos(E.f), s = sin(E.f), loc = (x, z, o) => { F0[o] = x * c - z * s; F0[o + 1] = x * s + z * c }
  if (E.i >= 0 && !E.sj) { const k = (E.esp ? B.N + E.i : E.i) * NF; for (let e = 0; e < 15; e++) F0[e] = F[k + e] } else { fk(E.p, 0, E.p, NB * 4, E.G, E.P); const G = E.G.slice(), P = E.P.slice(); fk(E.ant, 0, E.ant, NB * 4, E.G, E.P); const h = 1 / max(E.dtA || .016, .008); loc(E.vx, E.vz, 12); const lx = F0[12], lz = F0[13]; [DEL, DER].forEach((b, k) => { for (let e = 0; e < 3; e++) { F0[k * 3 + e] = P[b * 3 + e]; F0[6 + k * 3 + e] = lim((P[b * 3 + e] - E.P[b * 3 + e]) * h, -9, 9) } F0[6 + k * 3] += lx; F0[8 + k * 3] += lz }); F0[14] = lz; F0[13] = 0; F0[12] = lx; for (let e = 0; e < 15; e++) F0[e] = (F0[e] - M[e]) * C[e]; void G }
  // trayectoria deseada: misma dinamica que el motor
  let vx = q.vx, vz = q.vz, x = q.x - E.x, z = q.z - E.z, t = 0; const dx = q.dvx ?? q.vx, dz = q.dvz ?? q.vz, h = .0777; let k = 0
  for (let i = 1; i <= 11 && k < 3; i++) { const a = dx - vx, b = dz - vz, l = hypot(a, b), m = 8.5 * h; if (l > m) { vx += a / l * m; vz += b / l * m } else { vx = dx; vz = dz } x += vx * h; z += vz * h; t += h; if (t >= TT[k] - .04) { loc(x, z, 15 + k * 2); const f = angd(E.f, q.f + angd(q.f, q.fd ?? q.f) * (1 - exp(-t / .16))); F0[21 + k * 2] = sin(f); F0[22 + k * 2] = cos(f); k++ } }
  for (let e = 15; e < NF; e++) F0[e] = (F0[e] - M[e]) * C[e]
  const cost = (k, tope) => { let s = 0, a; for (let e = 12; e < NF; e++) { a = F[k + e] - F0[e]; s += a * a } if (s >= tope) return s; for (let e = 0; e < 12; e++) { a = F[k + e] - F0[e]; s += a * a } return s }
  let mi = -1, mc = 1e9; const act = E.i >= 0 ? (E.esp ? B.N : 0) + E.i : -1, FIN = B.FIN; if (act >= 0 && FIN[E.i] - E.i > 3 && !E.sj) { mc = cost(act * NF, 1e9) * .86 - .25; mi = act }
  for (let k = 0; k < N2; k++) { const i = k < B.N ? k : k - B.N; if (FIN[i] - i < 6) continue; const c0 = cost(k * NF, mc); if (c0 < mc) { mc = c0; mi = k } } void v
  E.cos = mc; return mi
}
// ---------- cinematica inversa de pierna ----------
const V = (P, b, e) => P[b * 3 + e]
function ik(E, lado, tx, ty, tz) {   // destino del tobillo en el espacio de la figura
  const G = E.G, P = E.P, p = E.p, a = lado ? MUR : MUL, b = a + 1, c = a + 2, ax = V(P, a, 0), ay = V(P, a, 1), az = V(P, a, 2); let bx = V(P, b, 0) - ax, by = V(P, b, 1) - ay, bz = V(P, b, 2) - az, cx = V(P, c, 0) - ax, cy = V(P, c, 1) - ay, cz = V(P, c, 2) - az, dx = tx - ax, dy = ty - ay, dz = tz - az
  const l1 = hypot(bx, by, bz), l2 = hypot(cx - bx, cy - by, cz - bz), lc = hypot(cx, cy, cz); let ld = hypot(dx, dy, dz); const L = (l1 + l2) * .997; if (ld > L) { dx *= L / ld; dy *= L / ld; dz *= L / ld; ld = L } if (ld < .12) return
  const ac = v => acos(lim(v, -1, 1)), A0 = ac((cx * bx + cy * by + cz * bz) / (lc * l1)), B0 = ac((-bx * (cx - bx) - by * (cy - by) - bz * (cz - bz)) / (l1 * l2)), A1 = ac((l1 * l1 + ld * ld - l2 * l2) / (2 * l1 * ld)), B1 = ac((l1 * l1 + l2 * l2 - ld * ld) / (2 * l1 * l2)), C0 = ac((cx * dx + cy * dy + cz * dz) / (lc * ld))
  qv(t3, 0, G, a * 4, 0, 0, 1); let nx = cy * t3[2] - cz * t3[1], ny = cz * t3[0] - cx * t3[2], nz = cx * t3[1] - cy * t3[0]; let l = hypot(nx, ny, nz); if (l < 1e-5) return; nx /= l; ny /= l; nz /= l
  let mx = cy * dz - cz * dy, my = cz * dx - cx * dz, mz = cx * dy - cy * dx; l = hypot(mx, my, mz); ql[12] = G[c * 4]; ql[13] = G[c * 4 + 1]; ql[14] = G[c * 4 + 2]; ql[15] = G[c * 4 + 3]
  eje(ql, 0, nx, ny, nz, A1 - A0); qm(G, a * 4, ql, 0, G.slice(a * 4, a * 4 + 4), 0); if (l > 1e-6) { eje(ql, 0, mx / l, my / l, mz / l, C0); qm(G, a * 4, ql, 0, G.slice(a * 4, a * 4 + 4), 0) }
  // pantorrilla: hereda la rotacion del muslo y corrige la rodilla
  qm(G, b * 4, G, a * 4, p, b * 4); qv(t3, 0, G, a * 4, J[b][0] - J[a][0], J[b][1] - J[a][1], J[b][2] - J[a][2]); const kx = ax + t3[0], ky = ay + t3[1], kz = az + t3[2]; P[b * 3] = kx; P[b * 3 + 1] = ky; P[b * 3 + 2] = kz; qv(t3, 0, G, b * 4, J[c][0] - J[b][0], J[c][1] - J[b][1], J[c][2] - J[b][2]); const ex = t3[0], ey = t3[1], ez = t3[2], fx = ax + dx - kx, fy = ay + dy - ky, fz = az + dz - kz; let gx = ey * fz - ez * fy, gy = ez * fx - ex * fz, gz = ex * fy - ey * fx; l = hypot(gx, gy, gz); if (l > 1e-7) { eje(ql, 0, gx / l, gy / l, gz / l, atan2(l, ex * fx + ey * fy + ez * fz)); qm(G, b * 4, ql, 0, G.slice(b * 4, b * 4 + 4), 0) } void B0; void B1
  P[c * 3] = ax + dx; P[c * 3 + 1] = ay + dy; P[c * 3 + 2] = az + dz; for (let e = 0; e < 4; e++) G[c * 4 + e] = ql[12 + e]
  qim(p, a * 4, G, 0, G, a * 4); qim(p, b * 4, G, a * 4, G, b * 4); qim(p, c * 4, G, b * 4, G, c * 4); qv(t3, 0, G, c * 4, J[c + 1][0] - J[c][0], J[c + 1][1] - J[c][1], J[c + 1][2] - J[c][2]); for (let e = 0; e < 3; e++) P[(c + 1) * 3 + e] = P[c * 3 + e] + t3[e]
}
const SUPM = [0, .3, .6, .9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]
function mezclaP(a, b, w, m) { for (let i = 0; i < NB; i++) { const v = m ? w * m[i] : w; if (v <= 0) continue; const o = i * 4, s = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3] < 0 ? -v : v; for (let e = 0; e < 4; e++) a[o + e] = a[o + e] * (1 - v) + b[o + e] * s; qn(a, o) } const v = m ? 0 : w; for (let e = 0; e < 3; e++) a[NB * 4 + e] += (b[NB * 4 + e] - a[NB * 4 + e]) * v }
const tmp = new Float32Array(NB * 4 + 3), PATEA = /pase|remate|canon|colocado|penal|tiroLibre|saqueMeta/
/** Decide entre el ciclo de zancada y la captura libre (arranques, frenadas, giros cerrados, pasos laterales y de espaldas). */
function recto(E, q, v, F, dt) {
  E.tc -= dt; const rumbo = v > .3 ? abs(angd(F, atan2(q.vx, q.vz))) : 9, dv = hypot((q.dvx ?? q.vx) - q.vx, (q.dvz ?? q.vz) - q.vz), si = E.cic ? v > .8 && rumbo < .75 && (dv < 4.2 || v > 5.2) : v > 1.1 && rumbo < .5 && (dv < 2.6 || v > 4.6)
  if (!si === !E.cic) return si; if (E.tc > 0 && v > .8 && rumbo < 1.2) return !!E.cic; E.tc = .22; return si
}
/** Avanza y dibuja la pose de una figura. q: jugador del motor; m: { t: reloj del motor, bal: balon, mira: punto o null, modo } */
export function anima(f, q, dt, m) {
  const E = f.est, B = base; dt = min(dt, .05); E.t += dt; const h = f.esc, F = q.f ?? q.fr ?? 0, v = hypot(q.vx, q.vz)
  // colocaciones instantaneas (cortes de camara, reinicios)
  if (!E.ini || hypot(q.x - E.x, q.z - E.z) > 1.6 && !(E.A?.raiz)) { E.x = q.x; E.z = q.z; E.f = F; E.vx = q.vx; E.vz = q.vz; E.L[0] = pieN(); E.L[1] = pieN(); E.ox.fill(0); E.ov.fill(0); E.px.fill(0); E.pv.fill(0); E.ini || E.p.set(new Float32Array(NB * 4 + 3).map((_, i) => i % 4 === 3 && i < NB * 4 ? 1 : 0)); E.i = -1; E.sj = 1; E.cic = 0; E.tc = 0; E.hy = E.hp = 0; E.A = null; E.ini = 2 }
  const ax = (q.vx - E.vx) / max(dt, .008), az = (q.vz - E.vz) / max(dt, .008), ka = min(1, dt * 9); E.ax += (lim(ax, -14, 14) - E.ax) * ka; E.az += (lim(az, -14, 14) - E.az) * ka; E.vx = q.vx; E.vz = q.vz; E.dtA = dt
  const a = q.acc && clips[q.acc.clip] ? q.acc : null, D = E.d; let hl = .10, gx = 0, gz = 0, cont = 0, dir = 0
  if (a && !a.sup) {   // ---- accion de cuerpo entero
    E.cic = 0; const c = clips[a.clip], esp = a.esp ?? (PATEA.test(a.clip) && q.pie < 0), tt = (a.desde || 0) + a.t * (a.vel || 1); muestrea(c, tt, D, esp); if (E.A !== a) { if (E.A?.raiz) { E.x = E.X; E.z = E.Z } E.A = a; E.gx = a.raiz ? D[88] : 0; E.gz = a.raiz ? D[90] : 0; const k = a.esc || 1; const n = D.slice(); n[88] = a.raiz ? 0 : D[88]; n[90] = a.raiz ? 0 : D[90]; n[89] = D[89]; if (E.ini > 1) { E.p.set(n); E.ant.set(n) } transita(E, n, dt); void k } const k = a.esc || 1; if (a.raiz) { gx = (D[88] - E.gx) * k; gz = (D[90] - E.gz) * k; D[88] = D[90] = 0 } else { D[88] *= .0; D[90] *= .0 } E.sj = 1; hl = a.raiz ? .09 : .085; const fi = min(c.n - 1, tt * c.fps | 0); cont = c.ap ? c.ap[c.loop ? fi % c.n : fi] : 0; if (esp) cont = (cont & 1) << 1 | cont >> 1; if (a.raiz && /ataja|barrida|derribo|mortal|rueda|cae|levanta/.test(a.clip)) cont = 0; dir = 1; E.i = -1
  } else if (CIC && recto(E, q, v, F, dt)) {   // ---- carrera de frente: ciclo de zancada
    if (E.A?.raiz) { E.x = E.X; E.z = E.Z } E.A = null; const vm = v / h; E.vs = E.cic ? E.vs + (vm - E.vs) * min(1, dt * 7) : vm; ritmo(E, max(E.vs, .9), (.96 + E.sem * .004) * (m.bal?.due === q ? 1.14 : 1)); E.cf *= vm / max(E.vs, .9)
    if (!E.cic) { E.cic = 1; const nueva = E.ini > 1; E.fas = nueva ? E.sem % 1 : entraFase(E, v); muestraCiclo(E, D); if (nueva) { E.p.set(D); E.ant.set(D) } else transita(E, D, dt) } else E.fas = fr1(E.fas + E.cf * dt)
    muestraCiclo(E, D); E.i = -1; E.sj = 0; E.x += q.vx * dt; E.z += q.vz * dt; hl = .11; const a0 = E.ca.a0 + (E.cb.a0 - E.ca.a0) * E.cu, a1 = E.ca.a1 + (E.cb.a1 - E.ca.a1) * E.cu; for (const k of [0, 1]) { const u = env5(E.fas - k * .5); if (u > a0 && u < a1) cont |= 1 << k }
  } else {   // ---- locomocion por motion matching
    if (E.cic) { E.cic = 0; E.sj = 1 } if (E.A?.raiz) { E.x = E.X; E.z = E.Z } E.A = null; E.tb -= dt; const dd = hypot((q.dvx ?? q.vx) - E.dx, (q.dvz ?? q.vz) - E.dz), fin = E.i >= 0 && B.FIN[E.i] - E.i <= 1
    if (E.sj || E.i < 0 || E.tb <= 0 || fin || dd > 2.2 && E.tb < .1) { E.tb = .14 + Math.random() * .05; E.dx = q.dvx ?? q.vx; E.dz = q.dvz ?? q.vz; const n = busca(E, q, v), i = n % B.N, esp = n >= B.N ? 1 : 0, sig = E.i >= 0 && !E.sj && esp === E.esp && B.CL[i] === B.CL[E.i] && abs(i - E.i) < 5; if (!sig) { E.i = i; E.esp = esp; E.u = 0; muestraBase(E, D); if (E.ini > 1) { E.p.set(D); E.ant.set(D) } else transita(E, D, dt) } E.sj = 0 }
    const i = E.i, sg = E.esp ? -1 : 1, lx = B.LV[i * 2] * sg, lz = B.LV[i * 2 + 1], vc = hypot(lx, lz), lat = vc > .3 ? 1 - max(0, lz / vc) : 0, rt = vc > .5 && v > .5 ? lim(v / vc, .82, 1.24 + lat * .75) : v < .3 && vc > .5 ? 1.15 : 1
    E.u += dt * B.fps * rt; while (E.u >= 1 && E.i < B.FIN[E.i]) { E.u -= 1; E.i++ } if (E.u > 1) E.u = 1; muestraBase(E, D); const y = E.f; E.x += (lx * cos(y) + lz * sin(y)) * rt * dt; E.z += (-lx * sin(y) + lz * cos(y)) * rt * dt; E.f += B.WR[i] * sg * rt * dt; cont = B.AP[E.i]; if (E.esp) cont = (cont & 1) << 1 | cont >> 1; hl = .13
  }
  E.ini = 1; E.ant.set(E.p); E.p.set(D); inercia(E, E.p, hl, dt); const p = E.p, G = E.G, P = E.P
  // la figura sigue al motor sin arrastrar los pies: correccion amortiguada y acotada
  { const k = 1 - exp(-dt * (dir ? 11 : 4.2 + v * .55)), ex = q.x - E.x, ez = q.z - E.z; E.x += ex * k; E.z += ez * k; const l = hypot(q.x - E.x, q.z - E.z), T = dir ? .1 : .20 + min(.1, v * .012); if (l > T) { E.x = q.x - (q.x - E.x) * T / l; E.z = q.z - (q.z - E.z) * T / l } E.f += angd(E.f, F) * (1 - exp(-dt * (dir ? 13 : 6.5))); const da = angd(E.f, F); if (abs(da) > .55) E.f = F - (da > 0 ? .55 : -.55) }
  let X = E.x, Z = E.z; if (dir && (gx || gz)) { X += gx * cos(E.f) + gz * sin(E.f); Z += -gx * sin(E.f) + gz * cos(E.f) } E.X = X; E.Z = Z; const cf = cos(E.f), sf = sin(E.f)
  // manos con el balon y gestos de medio cuerpo
  const mano = m.bal && m.bal.due === q && m.bal.mano; E.m += ((mano && !a ? 1 : 0) - E.m) * min(1, dt * 8); if (E.m > .02) mezclaP(p, muestrea(clips.conBalon, 0, tmp), E.m, SUPM); if (a?.sup) { E.sup = min(1, E.sup + dt * 7); mezclaP(p, muestrea(clips[a.clip], (a.desde || 0) + a.t, tmp), E.sup, SUPM) } else E.sup = 0
  if (q.guardia) { E.gu = min(1, (E.gu || 0) + dt * 4); mezclaP(p, muestrea(clips.guardia, E.t, tmp), E.gu * .9 * (1 - S(.6, 1.6, v)), null) } else E.gu = 0
  // respiracion y balanceo de peso en reposo
  { const w = 1 - S(.2, 1.2, v); if (w > .01 && !a) { const r = sin(E.t * 1.9 + E.sem) * .012 * w, s2 = sin(E.t * .37 + E.sem) * .02 * w; for (const [b, x, z] of [[1, r, s2], [3, r * 1.4, -s2 * .6], [6, -r, r], [10, -r, -r]]) { eje(ql, 0, x, 0, z, 1); const l = hypot(x, z); if (l < 1e-5) continue; eje(ql, 0, x / l, 0, z / l, l); ql.set(p.subarray(b * 4, b * 4 + 4), 4); qm(p, b * 4, ql, 0, ql, 4) } } }
  fk(p, 0, p, NB * 4, G, P)
  // inclinacion por aceleracion: rota todo el cuerpo alrededor del punto de apoyo
  { const lx = (E.ax * cf - E.az * sf), lz = (E.ax * sf + E.az * cf), k = dir ? .1 : E.cic ? .34 : .22, ro = -Math.atan(lx / 9.8) * (E.cic ? .6 : k), pi = Math.atan(lz / 9.8) * k * (lz < 0 ? .75 : 1), l = hypot(ro, pi); if (l > .004) { eje(ql, 0, pi / l, 0, ro / l, l); ql.set(p.subarray(0, 4), 4); qm(p, 0, ql, 0, ql, 4); const y = P[1] - SUE; qv(t3, 0, ql, 0, P[0], y, P[2]); p[88] = t3[0] - J[0][0]; p[89] = t3[1] + SUE - HIP; p[90] = t3[2] - J[0][2]; fk(p, 0, p, NB * 4, G, P) } }
  // ---- pies: apoyo fijo en el mundo
  const loc = (x, z) => { const dx = (x - X) / h, dz = (z - Z) / h; return [dx * cf - dz * sf, dx * sf + dz * cf] }, mun = (x, z) => [X + (x * cf + z * sf) * h, Z + (-x * sf + z * cf) * h], g = E.g = gesto(E, q, m, loc)
  for (const s of [0, 1]) {   // cada pie lleva un desplazamiento en el mundo: fijo mientras apoya, guiado al tocar el balon, disuelto en el aire
    const L = E.L[s], de = s ? DER : DEL, pi = s ? PIR : PIL, [wx, wz] = mun(V(P, de, 0), V(P, de, 2)), toca = cont >> s & 1, enG = g && g.s === s && g.w > 0, fy = V(P, de, 1)
    const k = exp(-dt * 10); if (toca && !enG) { if (!L.on) { L.on = 1; L.x = wx + L.ox; L.z = wz + L.oz } const dx = L.x - wx, dz = L.z - wz, d = hypot(dx, dz); if (d > .34 + v * .012) { L.on = 0; L.ox *= k; L.oz *= k; if (hypot(L.ox, L.oz) < .05) { L.on = 1; L.x = wx + L.ox; L.z = wz + L.oz } } else { L.ox = dx; L.oz = dz } } else { L.on = 0; L.w = 0; L.ox *= k; L.oz *= k }
    L.oy += ((toca && !enG ? YDE - fy : max(0, YDE - fy)) - L.oy) * min(1, dt * 22); let cx = (L.ox * cf - L.oz * sf) / h, cz = (L.ox * sf + L.oz * cf) / h, cy = L.oy
    if (enG && g.add) { cx = g.x * g.w; cy += (g.y - cy) * g.w; cz = g.z * g.w; L.ox = (cx * cf + cz * sf) * h; L.oz = (-cx * sf + cz * cf) * h; L.oy = cy } else if (enG) { const w = g.w; cx += (g.x - V(P, de, 0) - cx) * w; cy += (g.y - fy - cy) * w; cz += (g.z - V(P, de, 2) - cz) * w; L.ox = (cx * cf + cz * sf) * h; L.oz = (-cx * sf + cz * cf) * h; L.oy = cy }
    const tx = V(P, pi, 0) + cx, ty = V(P, pi, 1) + cy, tz = V(P, pi, 2) + cz; if (enG) giraPie(E, pi, g, g.w); else if (toca) apoya(E, pi, L, dt)
    if (enG && !g.add) { qv(t3, 0, G, pi * 4, J[de][0] - J[pi][0], J[de][1] - J[pi][1], J[de][2] - J[pi][2]); const w = g.w; ik(E, s, tx + (V(P, de, 0) - V(P, pi, 0) - t3[0]) * w, ty + (fy - V(P, pi, 1) - t3[1]) * w, tz + (V(P, de, 2) - V(P, pi, 2) - t3[2]) * w) } else if (hypot(cx, cy, cz) > .002) ik(E, s, tx, ty, tz)
  }
  if (g && g.tronco) torsion(E, g)
  mirada(E, f, q, m, X, Z, cf, sf, h, dt, v)
  // ---- salida
  const H = f.huesos; for (let i = 0; i < NB; i++) H[i].quaternion.set(p[i * 4], p[i * 4 + 1], p[i * 4 + 2], p[i * 4 + 3]); H[0].position.set(J[0][0] + p[88], HIP + p[89], J[0][2] + p[90]); f.grupo.position.set(X, 0, Z); f.grupo.rotation.set(0, E.f, 0); rostro(E, f, q, m, dt, v, cf, sf)
}
/** Apoya la planta: el pie que toca el piso tiende a quedar plano. */
function apoya(E, pi, L, dt) { L.w = min(1, L.w + dt * 9); const G = E.G, de = pi + 1, dy = E.P[de * 3 + 1] - E.P[pi * 3 + 1], pl = J[de][1] - J[pi][1]; void L; void dt; if (dy > pl + .02) { qv(t3, 0, G, pi * 4, 1, 0, 0); const a = lim((dy - pl) / .16, 0, .8) * L.w; eje(ql, 0, t3[0], t3[1], t3[2], a); qm(G, pi * 4, ql, 0, G.slice(pi * 4, pi * 4 + 4), 0); qim(E.p, pi * 4, G, (pi - 1) * 4, G, pi * 4) } }
function giraPie(E, pi, g, w) { const G = E.G; if (!g.giro && !g.punta) return; const s = pi === PIR ? -1 : 1; eje(ql, 0, 0, 1, 0, s * g.giro * w); ql.set(G.subarray(pi * 4, pi * 4 + 4), 4); qm(G, pi * 4, ql, 0, ql, 4); if (g.punta) { qv(t3, 0, G, pi * 4, 1, 0, 0); eje(ql, 0, t3[0], t3[1], t3[2], g.punta * w); ql.set(G.subarray(pi * 4, pi * 4 + 4), 4); qm(G, pi * 4, ql, 0, ql, 4) } qim(E.p, pi * 4, G, (pi - 1) * 4, G, pi * 4) }
/** Contacto con la pelota: calcula adonde va la punta del pie. q.ges = { tipo, th (instante), x, y, z, dx, dz (direccion), v } */
const VENT = { toque: [.15, .10], control: [.24, .16], golpe: [.20, .20], tiro: [.26, .26], quite: [.14, .18], finta: [.16, .18] }
function gesto(E, q, m, loc) {
  if (m.t === undefined) return null; const n = q.ges && VENT[q.ges.tipo] ? q.ges : null; let s = E.gs; if (s) { const u = m.t - s.th; if (u > VENT[s.tipo][1] || s !== n && (u < -.03 || n && m.t > n.th - VENT[n.tipo][0] && u > .05)) s = E.gs = null } if (!s && n && m.t >= n.th - VENT[n.tipo][0] && m.t < n.th + VENT[n.tipo][1]) { s = E.gs = n; E.gd = min(1, max(0, (m.t - n.th + VENT[n.tipo][0]) / VENT[n.tipo][0])) } if (!s) return null
  const [pre, pos] = VENT[s.tipo], u = m.t - s.th
  const P = E.P, [bx, bz] = loc(s.x, s.z); if (s.s === undefined) { const d = i => hypot(P[i * 3] - bx, P[i * 3 + 2] - bz) - (P[i * 3 + 1] - YDE) * .9; const pf = q.pie > 0 ? 1 : 0; s.s = s.pie !== undefined ? s.pie : d(DER) - (pf ? .12 : 0) < d(DEL) - (pf ? 0 : .12) ? 1 : 0; if ((s.tipo === 'golpe' || s.tipo === 'tiro') && abs(bx) < .3) s.s = pf }
  const l = hypot(s.dx, s.dz) || 1, a = s.dx / l, b = s.dz / l, c = cos(E.f), sn = sin(E.f), dx = a * c - b * sn, dz = a * sn + b * c, k = s.s ? -1 : 1, R = .11, yb = (s.y ?? .11), w = u < 0 ? S(-pre, -.045, u) : 1 - S(.045, pos, u); let r = R + .055, y = YDE + max(0, yb - .11) + .02, tr = 0, giro = 0, punta = 0
  const kc = q.acc && clips[q.acc.clip]?.K; if (kc && !q.acc.raiz) {   // golpe capturado: se respeta su trayectoria y solo se corrige el punto de contacto
    const zu = q.pie < 0; s.s = zu ? 0 : 1; const w2 = u < 0 ? S(-.24, -.03, u) : 1 - S(.04, .24, u); return { s: s.s, w: w2, add: 1, x: lim(bx - dx * .165 - (zu ? -kc.lx : kc.lx), -.5, .5), y: lim(YDE + max(0, yb - .11) - kc.ly + .03, -.3, .6), z: lim(bz - dz * .165 - kc.lz, -.5, .5), giro: 0, punta: 0, tronco: 0 } }
  if (s.tipo === 'toque') { r += .02 - u * 1.1; y += .03 + max(0, u) * .5; punta = .25 } else if (s.tipo === 'control') { r = R + .05 + max(0, u) * -.4; giro = .75; y += .05 + max(0, -u) * .35 } else if (s.tipo === 'quite') { r = R + .03 - u * .8; giro = .5; y += .03 } else if (s.tipo === 'finta') { r = R + .12; y += .16 } else {
    const fz = lim((s.v || 12) / 26, .3, 1), at = u < 0 ? S(-pre, -.075, u) * (1 - S(-.075, 0, u)) : 0; r = R + .05 + at * (.24 + .28 * fz) - max(0, u) * (2.2 + 2.6 * fz) * (1 - max(0, u) * 1.6); y += .02 + at * (.10 + .26 * fz) + max(0, u) * max(0, u) * (9 + 14 * fz); tr = fz; const lat = dx * -k; giro = s.tipo === 'golpe' ? lim(.95 + lat * .5, .2, 1.35) : .25; punta = s.tipo === 'tiro' ? .75 : .1 }
  return { s: s.s, w, x: bx - dx * r, y, z: bz - dz * r, giro, punta, tronco: tr ? (u < 0 ? S(-pre, -.06, u) * (1 - S(-.06, .02, u)) * -1 : S(0, .08, u) * (1 - S(.08, pos, u))) * tr : 0 }
}
/** El tronco y los brazos acompanan el golpe con giro contrario a la pierna. */
function torsion(E, g) { const p = E.p, k = g.s ? 1 : -1, a = g.tronco * .34 * k; for (const [b, y, x] of [[2, a * .5, g.tronco * .06], [3, a * .6, g.tronco * .08]]) { const l = hypot(x, y); if (l < 1e-4) continue; eje(ql, 0, x / l, y / l, 0, l); ql.set(p.subarray(b * 4, b * 4 + 4), 4); qm(p, b * 4, ql, 4, ql, 0); qn(p, b * 4) } const op = g.s ? 7 : 11, co = g.s ? 11 : 7, w = abs(g.tronco); for (const [b, z, x] of [[op, g.s ? .5 : -.5, -g.tronco * .5], [co, g.s ? -.25 : .25, g.tronco * .45]]) { const l = hypot(x, z * w); if (l < 1e-4) continue; eje(ql, 0, x / l, 0, z * w / l, l); ql.set(p.subarray(b * 4, b * 4 + 4), 4); qm(p, b * 4, ql, 0, ql, 4) } }
const mir = { x: 0, y: 0, z: 0 }
function mirada(E, f, q, m, X, Z, c, s, h, dt, v) {
  const p = E.p, G = E.G, P = E.P; let yaw = 0, pit = 0, k = 1; if (m.mira || q.miraA) { const o = q.miraA || m.mira; mir.x = o.x; mir.y = o.y ?? 1.6; mir.z = o.z } else if (m.bal) { const b = m.bal; mir.x = b.x; mir.y = b.y; mir.z = b.z; if (b.due === q) { const t = E.t * .55 + E.sem, al = S(.15, .6, sin(t * 2.3)); mir.x = b.x + sin(q.f) * al * 9; mir.z = b.z + cos(q.f) * al * 9; mir.y = al * 1.5 } } else k = 0
  if (q.acc && !q.acc.sup && !(PATEA.test(q.acc.clip) || /guardia|sostiene/.test(q.acc.clip))) k = 0
  fk(p, 0, p, NB * 4, G, P); qv(t3, 0, G, CAB * 4, 0, 0, 1); const fy = atan2(t3[0], t3[2]), fp = asin(lim(t3[1], -1, 1)); if (k) { const dx = (mir.x - X) / h, dz = (mir.z - Z) / h, lx = dx * c - dz * s - P[CAB * 3], lz = dx * s + dz * c - P[CAB * 3 + 2], ly = mir.y / h + SUE - P[CAB * 3 + 1] - .1; const D = hypot(lx, lz); qv(t3, 3, G, TOR * 4, 0, 0, 1); const ty = atan2(t3[3], t3[5]); let a = angd(ty, atan2(lx, lz)); if (abs(a) > 2.3) a = 0; a = lim(a, -1.25, 1.25) * (1 - S(6, 8.5, v) * .35); yaw = angd(fy, ty + a); pit = lim(atan2(ly, D), -.62, .5) * (D < .8 ? D / .8 : 1) - fp }
  const u = min(1, dt * 7.5); E.hy += lim(lim(yaw, -1.5, 1.5) - E.hy, -4 * dt * 3, 4 * dt * 3) * min(1, u * 1.6); E.hp += (lim(pit, -.8, .8) - E.hp) * u; E.ry = yaw - E.hy; E.rp = pit - E.hp
  if (abs(E.hy) + abs(E.hp) > .004) for (const [b, w] of [[TOR, .16], [CUE, .36], [CAB, .48]]) { fk1(E, b); eje(ql, 0, 0, 1, 0, E.hy * w); qm(ql, 8, ql, 0, G, b * 4); qv(t3, 0, ql, 8, 1, 0, 0); eje(ql, 0, t3[0], t3[1], t3[2], -E.hp * w); qm(G, b * 4, ql, 0, ql, 8); qim(p, b * 4, G, PA[b] * 4, G, b * 4) }
}
const fk1 = (E, b) => qm(E.G, b * 4, E.G, PA[b] * 4, E.p, b * 4)
/** Parpadeo, mirada fina, esfuerzo, grito y manos. */
function rostro(E, f, q, m, dt, v) {
  const u = f.uP; if (!u) return; const e = u.uE.value, x = E.ex; E.par -= dt; if (E.par < -.16) E.par = 1.6 + Math.random() * 3.6; const pa = E.par < 0 ? sin(min(1, -E.par / .15) * PI) : 0, fa = 1 - (q.ene ?? 1), an = m.animo?.(q) || 0, g = E.g, esf = g && g.w > .1 && g.tronco !== undefined && (q.ges?.tipo === 'tiro' || q.ges?.tipo === 'quite') ? .75 : 0, vu = q.acc?.raiz && /ataja|derribo|barrida/.test(q.acc.clip) ? .8 : 0
  const met = [S(5.5, 8.5, v) * .22 + fa * .25 * (.6 + .4 * sin(E.t * 3.4 + E.sem)), max(0, an) * .55, 0, S(5, 8, v) * .3 + (an < 0 ? .5 : 0), max(esf, vu, S(7, 9, v) * .22), an > .8 ? .6 + .4 * sin(E.t * 2.1 + E.sem) : 0], k = min(1, dt * 7); for (let i = 0; i < 6; i++) { x[i] += (met[i] - x[i]) * k; e[i] = i === 2 ? max(pa, x[i]) : x[i] }
  u.uMira.value.set(lim((E.ry || 0) * 1.1, -.55, .55), lim((E.rp || 0) * 1.1 - .05, -.35, .3)); const pu = S(5.2, 8, v) * (E.sem > 9 ? .75 : .15), ab = S(5.2, 8, v) * (E.sem > 9 ? 0 : .5); u.uDed.value.set(max(pu, vu * .0), max(ab, vu), max(pu, 0), max(ab, vu)); u.uSudor.value = .22 + fa * .7
  const kq = f.uK; if (kq) { const c = cos(E.f), s = sin(E.f); kq.uVel.value.set(q.vx * c - q.vz * s, 0, q.vx * s + q.vz * c) }
}
/** Instantes (s) en que cada pie pasara por delante del cuerpo: el motor los usa para acompasar los toques. */
export function zancada(f) { const E = f.est, B = base; if (E.cic && E.cf > 0) { const ad = E.ca.ad + env5(E.cb.ad - E.ca.ad) * E.cu; return [0, 1].map(s => [fr1(ad + s * .5 - E.fas) / E.cf, s]) } if (E.i < 0) return null; const r = [], T = B.PIE, z = (i, s) => T[i * 6 + (E.esp ? 1 - s : s) * 3 + 2]; for (const s of [0, 1]) for (let i = E.i + 1; i < min(B.FIN[E.i], E.i + 26); i++) if (z(i, s) > .22 && z(i, s) >= z(i - 1, s) && z(i, s) > z(i + 1, s)) { r.push([(i - E.i - E.u) / B.fps, s]); break } return r }
