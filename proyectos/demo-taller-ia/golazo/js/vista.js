// Vista 3D del partido: figuras, mezcla de animaciones, camaras, repeticiones.
import * as THREE from '../vendor/three.module.min.js'
import { Figura, cuerpo, texturaKit } from './personaje.js'
import { clips, muestrea, mezcla, nueva, aplica, SUP } from './anim.js'
import { crearEstadio, uEmo, uRed } from './estadio.js'
import { aspecto, apellido } from './aspecto.js'
import { cam as camSim, LX, LZ } from './partido.js'
const { min, max, abs, hypot, sin, cos, PI, atan2 } = Math, lim = (v, a, b) => v < a ? a : v > b ? b : v, S = (a, b, t) => { t = lim((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const V3 = THREE.Vector3, T1 = new V3(), T2 = new V3(), KP = 91
export const CALIDAD = { alta: { dpr: 2.5, sombra: 2048, lod: 26 }, media: { dpr: 2, sombra: 2048, lod: 16 }, baja: { dpr: 1.25, sombra: 1024, lod: 6 } }
const PIERNAS = [0, 0, 0, 0, 0, 0, 0, .5, .3, 0, 0, .5, .3, 0, 1, 1, 0, 0, 1, 1, 0, 0]
const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255 }
const dist = (a, b) => { const p = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255] }, x = p(a), y = p(b); return hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) }
export function elegirKits(A, B) { const a = A.k; let b = B.k; if (dist(a.c1, b.c1) < 130 || (a.d !== 'liso' && b.d !== 'liso' && abs(lum(a.c1) - lum(b.c1)) < .2)) b = B.v; if (dist(a.c1, b.c1) < 110) b = { ...B.v, c1: lum(a.c1) > .5 ? '#1c2333' : '#f3f3f0', c2: '#888888', d: 'liso', sc: lum(a.c1) > .5 ? '#1c2333' : '#f3f3f0', mc: lum(a.c1) > .5 ? '#1c2333' : '#f3f3f0', nc: lum(a.c1) > .5 ? '#ffffff' : '#111111' }; return [a, b] }
function kitArquero(k1, k2, i) { const op = [['#c8f03c', '#1c1c1c'], ['#ff7a1a', '#1c1c1c'], ['#35c9c3', '#103036'], ['#8a4bd8', '#ffffff'], ['#f03c8a', '#ffffff']], o = op.slice(i * 2).concat(op).find(c => dist(c[0], k1.c1) > 150 && dist(c[0], k2.c1) > 150 && dist(c[0], k1.c2) > 90) || op[0]; return { d: 'hombros', c1: o[0], c2: o[1], mg: o[1], sc: o[1], mc: o[0], nc: o[1], v: o[1], es: (i ? k2 : k1).es } }
function texBalon() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#f7f7f5'; x.fillRect(0, 0, 512, 256)
  const col = ['#14213d', '#e63946', '#1d8f6a']; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { x.save(); x.translate(i * 85 + (j % 2) * 42 + 20, 45 + j * 82); x.rotate(i + j); x.fillStyle = col[(i + j) % 3]; x.beginPath(); for (let k = 0; k < 3; k++) { const a = k * 2.094; x.lineTo(cos(a) * 30, sin(a) * 30); x.quadraticCurveTo(cos(a + 1.05) * 6, sin(a + 1.05) * 6, cos(a + 2.094) * 30, sin(a + 2.094) * 30) } x.fill(); x.restore() }
  x.strokeStyle = 'rgba(0,0,0,.22)'; x.lineWidth = 1.5; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.bezierCurveTo(i * 64 + 50, 80, i * 64 - 50, 170, i * 64, 256); x.stroke() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
export class Vista {
  constructor(canvas, calidad = 'alta') {
    this.cv = canvas; this.q = CALIDAD[calidad]; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(min(devicePixelRatio || 1, this.q.dpr))
    this.escala = 1; this.camara = new THREE.PerspectiveCamera(30, 2, .3, 900); this.modo = 'tele'; this.pos = new V3(0, 16, 48); this.mira = new V3(); this.fov = 30; this.figs = []; this.est = null; this.escena = new THREE.Scene(); this.tCam = 0; this.sacude = 0
  }
  calidad(c) { this.q = CALIDAD[c]; this.escala = 1 }
  tam(w, h) { this.w = w; this.h = h; this.r.setPixelRatio(min(devicePixelRatio || 1, this.q.dpr) * this.escala); this.r.setSize(w, h, false); this.camara.aspect = w / h; this.camara.updateProjectionMatrix() }
  /** Monta estadio, equipos y arbitro. avance(0..1) para la barra de carga. */
  async montar(P, eqs, op, avance = () => { }) {
    this.desmonta(); this.P = P; P.duracion = n => clips[n]?.dur; P.raizFin = a => { const c = clips[a.clip], i = (c.n - 1) * 3, k = (a.esc || 1) / 1000; return [(c.r[i]) * k * (a.esp ? -1 : 1), c.r[i + 2] * k] }
    const pausa = () => new Promise(o => setTimeout(o, 0)), kits = this.kits = elegirKits(eqs[0], eqs[1]); this.eqs = eqs
    this.est = crearEstadio(this.escena, this.r, { ...op, sombra: this.q.sombra, colL: [kits[0].c1, kits[0].c1, kits[0].c2], colV: [kits[1].c1, kits[1].c2], nomL: eqs[0].n }); avance(.15); await pausa()
    const kp = [kitArquero(kits[0], kits[1], 0), kitArquero(kits[1], kits[0], 1)]; this.kp = kp; this.tk = [...kits, ...kp].map(texturaKit); avance(.22); await pausa()
    for (const [i, q] of P.p.entries()) { this.figs.push(this.figura(q)); if (i % 2) { avance(.22 + .7 * i / 22); await pausa() } }
    const ka = { d: 'liso', c1: '#f7e017', c2: '#111111', sc: '#111111', mc: '#111111', nc: '#111111', v: '#111111', es: { f: 1, p: 3, a: '#111', b: '#fff', c: '#fff' } }; if (kits.some(k => dist(k.c1, ka.c1) < 120)) { ka.c1 = '#111111'; ka.v = '#ffffff'; ka.nc = '#ffffff' } const ta = texturaKit(ka); this.tk.push(ta)
    const f = new Figura(aspecto(['Árbitro Central', 'DF', 0, 60, 30, 0, 10]), ta, ka, '', '', { altura: 1.02 }); this.arb = { f, x: 6, z: -8, vx: 0, vz: 0, fr: 0, est: est0(), acc: null }; this.escena.add(f.grupo)
    const g = new THREE.SphereGeometry(.115, 24, 16); this.bal = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: this.tb ??= texBalon(), roughness: .38 })); this.bal.castShadow = true; this.escena.add(this.bal)
    const mk = (c, e = 1) => { const m = new THREE.Mesh(new THREE.ConeGeometry(.2 * e, .3 * e, 4), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .95, depthTest: false, toneMapped: false })); m.rotation.x = PI; m.renderOrder = 9; this.escena.add(m); return m }; this.cur = mk('#ffd23f'); this.cur2 = mk('#ffffff', .62)
    const an = this.anillo = new THREE.Mesh(new THREE.RingGeometry(.52, .64, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .8, depthWrite: false, toneMapped: false })); an.rotation.x = -PI / 2; an.position.y = .02; this.escena.add(an)
    const fl = this.flecha = new THREE.Mesh(new THREE.PlaneGeometry(.5, 7), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .75, depthWrite: false, toneMapped: false })); fl.geometry.translate(0, 4.2, 0); fl.rotation.order = 'YXZ'; fl.rotation.x = -PI / 2; fl.visible = false; this.escena.add(fl); const pu = this.punto = new THREE.Mesh(new THREE.RingGeometry(.16, .26, 24), new THREE.MeshBasicMaterial({ color: '#ffd23f', depthTest: false, transparent: true, side: THREE.DoubleSide, toneMapped: false })); pu.rotation.y = PI / 2; pu.visible = false; this.escena.add(pu)
    this.grab = []; this.gt = 0; this.rep = null; this.tCam = 0; this.t = 0; this.corte = true; avance(.95); await pausa(); this.dibuja(0, 1); this.r.compile(this.escena, this.camara); avance(1)
  }
  figura(q) { const e = this.eqs[q.eq], L = aspecto(q.d), kit = q.gk ? this.kp[q.eq] : this.kits[q.eq], f = new Figura(L, this.tk[q.gk ? 2 + q.eq : q.eq], kit, q.dor, apellido(q.n), { altura: (L.cm || 180) / 175.5, guantes: q.gk ? ['#f2f2f2', '#22262e'][q.eq] : null }); f.est = est0(); f.q = q; f.L = L; this.escena.add(f.grupo); return f }
  recambia(q) { const i = q.id; this.figs[i].libera(); this.figs[i] = this.figura(q) }
  desmonta() { this.camara.clearViewOffset(); this.cer = false; this.conf?.dispose(); this.conf = null; this.vf = []; for (const f of this.figs) f.libera(); this.figs = []; this.arb?.f.libera(); this.arb = null; this.tk?.forEach(t => t.dispose()); this.est?.libera(); this.est = null; this.escena.clear(); this.escena.environment = null; this.rep = null }

  // ---------- animacion ----------
  posa(f, q, dt) {
    const E = f.est, p = E.p, v = hypot(q.vx, q.vz), a = q.acc, F = q.f ?? q.fr
    E.v += (v - E.v) * min(1, dt * 10); const s = E.v, lz = q.vx * sin(F) + q.vz * cos(F), lx = q.vx * cos(F) - q.vz * sin(F); E.lz += (lz - E.lz) * min(1, dt * 10); E.lx += (lx - E.lx) * min(1, dt * 10); E.t += dt
    // locomocion
    const frec = s < 1.3 ? .72 + s * .2 : s < 3.2 ? .98 + (s - 1.3) * .17 : s < 5 ? 1.3 + (s - 3.2) * .07 : 1.43 + (s - 5) * .085; E.fase = (E.fase + dt * frec) % 1; const at = lim(-E.lz / (s + .3) * 1.4, 0, 1) * (s > .4 ? 1 : 0), la = lim(abs(E.lx) / (s + .3) * 1.5 - .5, 0, 1) * (1 - at) * (s < 4.6 ? 1 : 0)
    const quieto = q.gk && !q.acc && this.P?.fase.tipo === 'juego' ? 'guardia' : 'quieto'; muestrea(clips[quieto], E.t * .8 + E.sem, p); if (quieto === 'quieto') for (const o of [16, 20]) { p[o] *= .25; p[o + 1] *= .4; p[o + 2] *= .15; const l = 1 / hypot(p[o], p[o + 1], p[o + 2], p[o + 3]); p[o] *= l; p[o + 1] *= l; p[o + 2] *= l; p[o + 3] *= l }
    const cy = (n, w) => { if (w > .003) mezcla(p, muestrea(clips[n], E.fase * clips[n].dur, E.b), w) }
    cy('camina', S(.15, 1.1, s)); cy('trota', S(1.7, 3.2, s)); cy('corre', S(3.8, 6.2, s))
    if (at > .01) mezcla(p, muestrea(clips.atras, E.fase * clips.atras.dur, E.b), at); if (la > .01) { const c = clips.lado; mezcla(p, muestrea(c, E.fase * c.dur, E.b, E.lx * c.dirx < 0), la) }
    const am = 1 + S(4.5, 8.5, s) * .42 * (1 - at); if (am > 1.01) for (const i of [7, 8, 11, 12, 14, 15, 18, 19]) { const o = i * 4, k = i === 15 || i === 19 ? 1 + (am - 1) * .5 : am; p[o] *= k; p[o + 1] *= k; p[o + 2] *= k; const l = 1 / hypot(p[o], p[o + 1], p[o + 2], p[o + 3]); p[o] *= l; p[o + 1] *= l; p[o + 2] *= l; p[o + 3] *= l }
    const mano = this.P?.b.due === q && this.P.b.mano; E.m += ((mano && !a ? 1 : 0) - E.m) * min(1, dt * 9); if (E.m > .02) mezcla(p, muestrea(clips.conBalon, 0, E.b), E.m, SUP)
    // accion
    let raiz = 0, w = 0, gx = 0, gz = 0; const A = a || E.a0
    if (A && clips[A.clip]) {
      if (a && E.a0 !== a) { E.a0 = a; E.w0 = a.raiz ? .5 : 0 } const c = clips[A.clip], tt = (A.desde || 0) + (a ? a.t : (E.ta += dt)) * (A.vel || 1); if (a) E.ta = a.t; E.w0 = a ? min(1, E.w0 + dt * (A.raiz ? 14 : 11)) : max(0, E.w0 - dt * 6); w = E.w0
      const fin = c.loop ? 1 : 1 - S(c.dur - .22, c.dur, tt) * (A.raiz ? 0 : .8); const u = w * fin; muestrea(c, tt, E.b, A.espejo ?? A.esp ?? (/pase|remate|canon|colocado/.test(A.clip) && q.pie < 0)); const l = E.b; gx = l[88]; gz = l[90]; if (a && A.raiz) raiz = 1; const sup = A.sup; mezcla(p, l, u, sup ? SUP : null); if (!a && w <= 0) E.a0 = null
    }
    // inclinacion en curva y al acelerar
    const g = f.grupo, rol = lim(-(angd2(E.fa ?? F, F) / max(dt, .008)) * s * .012, -.24, .24); E.rol += (rol - E.rol) * min(1, dt * 6); E.fa = F; const inc = S(4.5, 8, s) * .13
    const k = a?.esc || 1, rx = raiz ? gx * k : 0, rz = raiz ? gz * k : 0; aplica(f, p, cuerpo.joints[0][1], false); const x = q.x + (rx * cos(F) + rz * sin(F)), z = q.z + (-rx * sin(F) + rz * cos(F)); g.position.set(x, 0, z); g.rotation.set(0, F, 0); f.raiz.rotation.set(inc, 0, E.rol)
  }
  arbitro(dt) {
    const r = this.arb, b = this.P.b; if (!r) return; const tx = lim(b.x * .82 + (b.x > 0 ? -7 : 7), -40, 40), tz = lim(b.z * .5 + (b.z > 0 ? -9 : 9), -24, 24), dx = tx - r.x, dz = tz - r.z, D = hypot(dx, dz), v = r.acc ? 0 : lim(D * .7 - .8, 0, 6.2); const ax = D ? dx / D * v : 0, az = D ? dz / D * v : 0, k = min(1, dt * 3); r.vx += (ax - r.vx) * k; r.vz += (az - r.vz) * k; r.x += r.vx * dt; r.z += r.vz * dt
    const f = hypot(r.vx, r.vz) > 1 ? atan2(r.vx, r.vz) : atan2(b.x - r.x, b.z - r.z); r.fr += angd2(r.fr, f) * min(1, dt * 7); if (r.acc) { r.acc.t += dt; if (r.acc.t > r.acc.dur) r.acc = null } r.f.est = r.est; this.posa(r.f, r, dt)
  }
  senal(clip) { if (this.arb) this.arb.acc = { clip, t: 0, dur: clips[clip].dur - .1 } }
  // ---------- camaras ----------
  cortar() { this.corte = true }
  escenaCam(n, dur, o = {}) { this.esp = { n, t: 0, dur, ...o }; this.corte = true }
  camaraJuego(dt) {
    const P = this.P, b = P.b, F = P.fase, C = this.camara, pos = T1, mi = T2; let fov = 30, sua = 3.2; const asp = this.w / this.h
    if (this.esp) { this.esp.t += dt; if (this.esp.t > this.esp.dur) { this.esp = null; this.corte = true } }
    if (this.esp) { const e = this.esp, t = e.t, u = t / e.dur; sua = 60
      if (e.n === 'panorama') { const a = -.9 + u * 1.1; pos.set(sin(a) * 86, 34 - u * 12, cos(a) * 62); mi.set(0, 2, 0); fov = 46 }
      else if (e.n === 'equipo') { const q = e.q; pos.set(q.x + sin(q.f) * (3.4 - u * .5) + cos(q.f) * (u - .5) * 1.4, 1.62, q.z + cos(q.f) * (3.4 - u * .5) - sin(q.f) * (u - .5) * 1.4); mi.set(q.x, 1.42, q.z); fov = 26 }
      else if (e.n === 'primer') { const q = e.q, a = q.f + .5 - u * .5; pos.set(q.x + sin(a) * 2.7, 1.72, q.z + cos(a) * 2.7); mi.set(q.x, 1.5, q.z); fov = 24 }
      else if (e.n === 'arbitro') { const q = this.arb; pos.set(q.x + sin(q.fr + .3) * 4.2, 1.7, q.z + cos(q.fr + .3) * 4.2); mi.set(q.x, 1.5, q.z); fov = 28 }
    } else if (F.tipo === 'festejo') { const q = F.q; if (F.t < 2.1) { const s = q.z >= 0 ? 1 : -1; pos.set(q.x + F.s * 7.5, 1.9, q.z + s * 5.5); mi.set(q.x, 1.15, q.z); fov = 34; sua = 5; if (!F.c1) { F.c1 = 1; this.corte = true } } else { const a = q.f + sin((F.t - 2.1) * .35) * .55; pos.set(q.x + sin(a) * 5.2, 1.5, q.z + cos(a) * 5.2); mi.set(q.x, .98, q.z); fov = 34; sua = 60; if (!F.c2) { F.c2 = 1; this.corte = true } } }
    else if (F.tipo === 'penal' || P.camPen && (P.tanda || P.t < P.camPen.h)) { const s = F.tipo === 'penal' ? P.dir[F.eq] : P.camPen.s; pos.set(s * (LX - 20.5), 2.9, .9); mi.set(s * LX, 1.15, 0); fov = 34; sua = 60 }
    else if (F.tipo === 'libre' && F.directo) { const s = P.dir[F.eq], a = atan2(s * LX - b.x, -b.z); pos.set(b.x - sin(a) * 8.5 + cos(a) * .8, 2.8, b.z - cos(a) * 8.5 - sin(a) * .8); mi.set(b.x + sin(a) * 10, 1.4, b.z + cos(a) * 10); fov = 38; sua = 60 }
    else if (F.tipo === 'corner') { const s = Math.sign(b.x), k = Math.sign(b.z); pos.set(b.x + s * 5, 7.5, b.z + k * 9); mi.set(s * 42, 0, k * 8); fov = 42; sua = 60 }
    else {
      const M = { tele: [11.5, 31, 22.5, .9, .5], cerca: [7.5, 22, 27, .95, .66], amplia: [19, 42, 27, .78, .42], fondo: [11, 0, 40, 1, 1] }[this.modo], ade = b.due ? b.due.vx * .55 : b.vx * .3; const fx = lim(b.x + lim(ade, -5, 5), -47, 47), fz = b.z
      if (this.modo === 'fondo') { const s = P.dir[max(0, P.usuario)]; pos.set(b.x - s * 21, 11.5, fz * .82); mi.set(b.x + s * 7, 0, fz * .92); fov = 42 } else { pos.set(fx * M[3], M[0], M[1] + fz * M[4]); mi.set(fx, .6 + b.y * .12, fz * .78 - 1.2); fov = M[2] * (asp < 1.9 ? 1.12 : 1) }
    }
    const k = this.corte ? 1 : min(1, dt * sua); this.corte = false; this.pos.lerp(pos, k); this.mira.lerp(mi, k); this.fov += (fov - this.fov) * (k > .9 ? 1 : k); this.fijaCam()
  }
  fijaCam() { const C = this.camara; C.position.copy(this.pos); if (this.sacude > 0) { C.position.y += sin(this.t * 60) * this.sacude * .05; this.sacude *= .92 } C.lookAt(this.mira); if (abs(C.fov - this.fov) > .02) { C.fov = this.fov; C.updateProjectionMatrix() } camSim.x = C.position.x; camSim.z = C.position.z }
  proyecta(x, y, z) { T1.set(x, y, z).project(this.camara); return [(T1.x * .5 + .5) * this.w, (-T1.y * .5 + .5) * this.h, T1.z < 1] }
  // ---------- cuadro ----------
  /** dt: tiempo real; vivo: avanzar animaciones y grabar */
  dibuja(dt, vivo) {
    this.t += dt; const P = this.P; if (!P) return
    if (this.rep) this.cuadroRep(dt); else {
      if (vivo) { for (const f of this.figs) { f.grupo.visible = !f.q.exp; if (f.q.exp) continue; this.posa(f, f.q, dt || .016) } this.arbitro(dt); const b = P.b, B = this.bal; let x = b.x, y = b.y, z = b.z
        if ((b.mano || P.fase.tipo === 'lateral') && (b.due || P.fase.lan)) { const f = this.figs[(b.due || P.fase.lan).id]; f.grupo.updateMatrixWorld(true); const hl = f.huesos[9], hr = f.huesos[13]; hl.localToWorld(T1.set(.06, -.06, .02)); hr.localToWorld(T2.set(-.06, -.06, .02)); T1.add(T2).multiplyScalar(.5); x = T1.x; y = T1.y; z = T1.z; if (b.due?.acc?.fn && b.due.acc.t > .1) { y = max(.2, y - (b.due.acc.t) * 2.4) } }
        const dx = x - B.position.x, dz = z - B.position.z, d = hypot(dx, dz); if (d > .001 && d < 3) { T2.set(dz / d, 0, -dx / d); B.rotateOnWorldAxis(T2, d / .115) } B.position.set(x, y, z); if (P.b.dentro && uRed.value.w > 3) uRed.value.set(b.x, b.y, b.z, 0); this.graba(dt) }
      this.camaraJuego(dt)
    }
    // marcadores
    const s = P.sel, F = P.fase, ver = !this.rep && !this.esp && F.tipo !== 'festejo' && F.tipo !== 'fin' && P.usuario >= 0, yo = ver && s && !s.exp; this.cur.visible = this.anillo.visible = !!yo; if (yo) { const h = 2.12 * this.figs[s.id].esc; this.cur.position.set(s.x, h + sin(this.t * 5) * .05, s.z); this.cur.rotation.y = this.t * 2; this.anillo.position.set(s.x, .02, s.z) }
    const pp = ver && P.pasePara && P.pasePara !== s ? P.pasePara : null; this.cur2.visible = !!pp; if (pp) this.cur2.position.set(pp.x, 2.1, pp.z); const ap = ver && F.eq === P.usuario && ['corner', 'libre', 'lateral', 'meta'].includes(F.tipo) && !F.pateo; this.flecha.visible = ap && !F.directo; if (ap) { this.flecha.position.set(P.b.x, .03, P.b.z); this.flecha.rotation.y = P.ap.ang + PI } const pt = ver && F.eq === P.usuario && !F.pateo && (F.tipo === 'penal' || F.directo && F.tipo === 'libre'); this.punto.visible = pt; if (pt) this.punto.position.set(P.dir[F.eq] * (LX - .2), 1.1, P.ap.z)
    const cp = this.camara.position, L2 = this.q.lod; for (const f of this.figs) f.lod(f.grupo.position.distanceTo(cp) * (this.fov / 30) > L2 ? 1 : 0); this.arb?.f.lod(1)
    const fo = this.rep ? this.bal.position : this.esp || F.tipo === 'festejo' ? this.mira : this.bal.position; this.est.paso(dt, fo); this.r.render(this.escena, this.camara)
  }
  // ---------- repeticion ----------
  graba(dt) {
    this.gt += dt; if (this.gt < 1 / 32) return; this.gt = 0; const n = this.figs.length + 1, G = this.grab.length > 250 ? this.grab.shift() : { d: new Float32Array(n * 99 + 7) }, d = G.d; let o = 0
    for (const f of [...this.figs, this.arb.f]) { const g = f.grupo, h = f.huesos; for (let i = 0; i < 22; i++) { const q = h[i].quaternion; d[o++] = q.x; d[o++] = q.y; d[o++] = q.z; d[o++] = q.w } d[o++] = h[0].position.y; d[o++] = g.position.x; d[o++] = g.position.z; d[o++] = g.rotation.y; d[o++] = f.raiz.rotation.x; d[o++] = f.raiz.rotation.z; d[o++] = g.visible ? 1 : 0; o += 4 } const b = this.bal; d[o++] = b.position.x; d[o++] = b.position.y; d[o++] = b.position.z; d[o++] = b.quaternion.x; d[o++] = b.quaternion.y; d[o++] = b.quaternion.z; d[o++] = b.quaternion.w; this.grab.push(G)
  }
  marcaGol() { this.iGol = this.grab.length; this.copiaGol = null; setTimeout(() => 0) }
  guardaGol() { this.copiaGol = this.grab.slice(max(0, this.grab.length - 175)).map(g => g.d.slice()) }
  repite(autor, s, fin) { const c = this.copiaGol; if (!c || c.length < 40) { fin(); return } this.rep = { c, i: 0, t: 0, autor, s, fin, toma: 0, ini: [max(0, c.length - 150), max(0, c.length - 105)], vel: [.8, .42] }; this.rep.i = this.rep.ini[0]; this.corte = true }
  saltaRep() { if (this.rep) { const f = this.rep.fin; this.rep = null; this.corte = true; f() } }
  cuadroRep(dt) {
    const R = this.rep, c = R.c; R.i += dt * 30 * R.vel[R.toma]; if (R.i >= c.length - 2) { if (++R.toma >= 2) { this.saltaRep(); return } R.i = R.ini[R.toma]; this.corte = true } const i = R.i | 0, u = R.i - i, a = c[i], b = c[i + 1]; let o = 0; const Q = new THREE.Quaternion(), m = (k, w = u) => a[k] + (b[k] - a[k]) * w
    for (const f of [...this.figs, this.arb.f]) { const g = f.grupo, h = f.huesos, salto = hypot(a[o + 89] - b[o + 89], a[o + 90] - b[o + 90]) > 1.4 ? 0 : u; for (let k = 0; k < 22; k++, o += 4) { h[k].quaternion.set(a[o], a[o + 1], a[o + 2], a[o + 3]); Q.set(b[o], b[o + 1], b[o + 2], b[o + 3]); h[k].quaternion.slerp(Q, u) } h[0].position.set(0, m(o), 0); g.position.set(m(o + 1, salto), 0, m(o + 2, salto)); g.rotation.y = a[o + 3] + angd2(a[o + 3], b[o + 3]) * u; f.raiz.rotation.set(m(o + 4), 0, m(o + 5)); g.visible = a[o + 6] > .5; o += 11 }
    const B = this.bal; B.position.set(m(o), m(o + 1), m(o + 2)); B.quaternion.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]); Q.set(b[o + 3], b[o + 4], b[o + 5], b[o + 6]); B.quaternion.slerp(Q, u); uRed.value.w = max(0, (R.i - c.length + 14) / 30) || 9; if (R.i > c.length - 14) uRed.value.set(B.position.x, B.position.y, B.position.z, uRed.value.w)
    const s = R.s, p = B.position, mi = T2.set(p.x, max(.6, p.y), p.z), pos = T1; let fov = 30, sua = 4; if (R.toma === 0) { pos.set(s * (LX + 5.5), 5.4, p.z * .3 + 9); mi.x = p.x * .9; fov = lim(900 / (hypot(pos.x - p.x, pos.z - p.z) + 8), 20, 46) } else { const f = this.figs[R.autor?.id ?? 9].grupo.position; pos.set(f.x - s * 6.5, 1.9, f.z + (f.z > 0 ? -1 : 1) * 4.6); fov = 36; sua = 2.4 } const k = this.corte ? 1 : min(1, dt * sua); this.corte = false; this.pos.lerp(pos, k); this.mira.lerp(mi, k > .9 ? 1 : min(1, dt * 9)); this.fov += (fov - this.fov) * k; this.fijaCam()
  }
  // ---------- vitrina del menu y del editor ----------
  /** lista: [{j, e}] jugador y equipo. modo 'menu' (tres estrellas) o 'editor' (primer plano). */
  async vitrina(lista, modo, op = {}) {
    this.desmonta(); this.P = null; this.vm = modo; this.est = crearEstadio(this.escena, this.r, { hora: 'noche', sombra: 1024, lleno: .55, colL: ['#c8102e', '#ffffff'], colV: ['#ffc72c'], ...op }); this.est.sol.target.position.set(0, 0, 0); this.tk = []; this.vf = []
    lista.forEach(({ j, e, sinReloj }, i) => { const k = j[1] === 'PO' ? kitArquero(e.k, e.v, 0) : e.k, t = texturaKit(k); this.tk.push(t); const L = aspecto(j), f = new Figura(L, t, k, j[2], apellido(j[0]), { altura: (L.cm || 180) / 175.5, guantes: j[1] === 'PO' ? '#f2f2f2' : null }); f.est = est0(); f.L = L; const q = modo === 'menu' ? { x: [2.05, 3.35, .95][i], z: [0, -1.1, -1.5][i], f: [-.2, -.32, .02][i] } : { x: 0, z: 0, f: 0 }; f.vq = { ...q, vx: 0, vz: 0, acc: null, pie: 1 }; f.sig = 2.5 + i * 4; this.escena.add(f.grupo); this.vf.push(f) }); this.figs = this.vf; this.t = 0
  }
  menu(dt) {
    if (!this.est || this.P) return; this.t += dt; for (const f of this.vf) { const q = f.vq; if (q.acc) { q.acc.t += dt; if (q.acc.t > q.acc.dur) q.acc = null } else if (this.vm === 'menu' && (f.sig -= dt) < 0) { f.sig = 9 + Math.random() * 6; const c = clips[f.L.fe] && !/mortal|rueda|avion|rodillas|moonwalk|salta180|saltos/.test(f.L.fe) ? f.L.fe : 'brazosCruzados'; q.acc = { clip: c, t: 0, dur: min(4, clips[c].dur) - .1, raiz: false } } f.lod(0); this.posa(f, q, dt) }
    const s = sin(this.t * .22), a = this.w / this.h; if (this.vm === 'menu') { this.pos.set(.9 + s * .3, 1.42, 5.1); this.mira.set(.72, 1.02, -.6); this.fov = a > 1.9 ? 27 : 31 } else { const g = this.giro ?? s * .7; const c = this.cuerpoEntero, k = this.vf[0].esc; this.pos.set(sin(g) * (c ? 4.4 : 1.75), c ? 1.1 : 1.66 * k, cos(g) * (c ? 4.4 : 1.75)); this.mira.set(0, c ? .95 : 1.62 * k, 0); this.fov = c ? 28 : 17; this.camara.setViewOffset(this.w, this.h, this.w * .29, 0, this.w, this.h) }
    this.camara.position.copy(this.pos); this.camara.lookAt(this.mira); if (this.camara.fov !== this.fov) { this.camara.fov = this.fov; this.camara.updateProjectionMatrix() } this.est.paso(dt, { x: 0, z: 0 }); uEmo.value *= .97; this.r.render(this.escena, this.camara)
  }
  recambiaVitrina(j, e) { const f = this.vf[0], k = j[1] === 'PO' ? kitArquero(e.k, e.v, 0) : e.k, L = aspecto(j), n = new Figura(L, this.tk[0], k, j[2], apellido(j[0]), { altura: (L.cm || 180) / 175.5, guantes: j[1] === 'PO' ? '#f2f2f2' : null }); n.est = f.est; n.L = L; n.vq = f.vq; f.libera(); this.escena.add(n.grupo); this.vf[0] = n; this.figs = this.vf }
  /** Ceremonia: el once campeon rodea al capitan con la copa. */
  ceremonia(eq, cop = '#e8c65a') { const P = this.P, T = this.figs.filter(f => f.q.eq === eq && !f.q.exp); this.cer = true; const cap = T[10] || T[0]; for (const f of this.figs) f.grupo.visible = T.includes(f); T.filter(f => f !== cap).forEach((f, i) => { const a = -1.25 + i * .278; f.q.x = sin(a) * (2.1 + i % 2 * .7); f.q.z = -cos(a) * (1.4 + i % 2 * .7) - .15; f.q.f = -a * .35; f.q.vx = f.q.vz = 0; f.q.acc = { clip: 'saltos', t: Math.random(), hit: 9, dur: 99 } }); Object.assign(cap.q, { x: 0, z: 0, f: 0, vx: 0, vz: 0, acc: { clip: 'levantaCopa', t: 0, hit: 9, dur: 99 } })
    const m = new THREE.MeshStandardMaterial({ color: cop, metalness: .55, roughness: .25, emissive: cop, emissiveIntensity: .18 }), g = new THREE.LatheGeometry([[0, 0], [.09, 0], [.085, .05], [.03, .09], [.025, .16], [.06, .22], [.12, .3], [.135, .4], [.12, .41], [.1, .33], [0, .26]].map(p => new THREE.Vector2(...p)), 28); this.copa = new THREE.Mesh(g, m); this.copa.castShadow = true; for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 8, 18), m); h.position.set(s * .13, .33, 0); this.copa.add(h) } this.escena.add(this.copa); this.cap = cap
    const n = 900, cg = new THREE.PlaneGeometry(.05, .035), cm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), im = this.conf = new THREE.InstancedMesh(cg, cm, n), c = new THREE.Color(); this.cp = []; const cs = [this.kits[eq].c1, this.kits[eq].c2, '#ffc72c', '#ffffff']; for (let i = 0; i < n; i++) { this.cp.push([(Math.random() - .5) * 13, Math.random() * 8, (Math.random() - .5) * 9, .5 + Math.random() * .8, Math.random() * 6]); im.setColorAt(i, c.set(cs[i % 4])) } im.frustumCulled = false; this.escena.add(im); this.corte = true; this.bal.visible = false; if (this.arb) this.arb.f.grupo.visible = false }
  cuadroCer(dt) { this.t += dt; const O = this.ob ??= new THREE.Object3D(); for (const f of this.figs) if (f.grupo.visible) { f.q.acc.t += dt; if (f === this.cap) f.q.acc.t = min(f.q.acc.t, 3.6); this.posa(f, f.q, dt); f.lod(0) } this.cap.grupo.updateMatrixWorld(true); this.cap.huesos[9].localToWorld(T1.set(.05, -.05, 0)); this.cap.huesos[13].localToWorld(T2.set(-.05, -.05, 0)); this.copa.position.copy(T1.add(T2).multiplyScalar(.5)); this.copa.position.y -= .06; this.cp.forEach((p, i) => { p[1] -= dt * p[3]; if (p[1] < 0) p[1] += 8; O.position.set(p[0] + sin(this.t + p[4]) * .3, p[1], p[2]); O.rotation.set(this.t * 3 + p[4], p[4], this.t * 2); O.updateMatrix(); this.conf.setMatrixAt(i, O.matrix) }); this.conf.instanceMatrix.needsUpdate = true; const a = sin(this.t * .25) * .45; this.pos.set(sin(a) * 6.4, 1.35, cos(a) * 6.4); this.mira.set(0, 1.28, 0); this.fov = 30; this.fijaCam(); this.cur.visible = this.cur2.visible = this.anillo.visible = this.flecha.visible = this.punto.visible = false; this.est.paso(dt, { x: 0, z: 0 }); this.r.render(this.escena, this.camara) }
  emocion(v) { this.emoV = v }
  pasoEmo(dt) { uEmo.value += ((this.emoV || 0) - uEmo.value) * min(1, dt * 1.6) }
}
const est0 = () => ({ p: nueva(), b: nueva(), v: 0, lx: 0, lz: 0, t: 0, sem: Math.random() * 20, fase: Math.random(), rol: 0, m: 0, a0: null, w0: 0, ta: 0 })
const angd2 = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d }
