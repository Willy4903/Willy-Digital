// Motor del partido: fisica, IA, reglas. Sin dependencias graficas (se prueba en Node).
export const LX = 52.5, LZ = 34, GZ = 3.66, GY = 2.44
const G = 9.81, RB = .11, { abs, hypot, min, max, atan2, cos, sin, PI, sign, sqrt, random } = Math
const lim = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a = 1, b) => b === undefined ? random() * a : a + random() * (b - a), gau = () => (random() + random() + random() - 1.5) / 1.5
export const angd = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d }
export const FORMAS = {   // [profundidad 0..1, ancho -1..1, puesto]
  '4-3-3': [[.02, -.88, 'LI'], [0, -.32, 'DF'], [0, .32, 'DF'], [.02, .88, 'LD'], [.36, 0, 'MC'], [.5, -.42, 'MC'], [.5, .42, 'MC'], [.9, -.82, 'EI'], [1, 0, 'DC'], [.9, .82, 'ED']],
  '4-4-2': [[.02, -.88, 'LI'], [0, -.32, 'DF'], [0, .32, 'DF'], [.02, .88, 'LD'], [.52, -.86, 'EI'], [.42, -.27, 'MC'], [.42, .27, 'MC'], [.52, .86, 'ED'], [.96, -.24, 'DC'], [1, .24, 'DC']],
  '4-2-3-1': [[.02, -.88, 'LI'], [0, -.32, 'DF'], [0, .32, 'DF'], [.02, .88, 'LD'], [.34, -.28, 'MC'], [.34, .28, 'MC'], [.74, -.84, 'EI'], [.68, 0, 'MC'], [.74, .84, 'ED'], [1, 0, 'DC']],
  '3-5-2': [[0, -.5, 'DF'], [-.02, 0, 'DF'], [0, .5, 'DF'], [.42, -.95, 'LI'], [.34, 0, 'MC'], [.5, -.38, 'MC'], [.5, .38, 'MC'], [.42, .95, 'LD'], [.96, -.22, 'DC'], [1, .22, 'DC']],
  '5-3-2': [[.08, -.95, 'LI'], [0, -.46, 'DF'], [-.02, 0, 'DF'], [0, .46, 'DF'], [.08, .95, 'LD'], [.4, 0, 'MC'], [.52, -.45, 'MC'], [.52, .45, 'MC'], [.95, -.22, 'DC'], [1, .22, 'DC']],
}
const AFIN = { DF: { DF: 0, LI: 3, LD: 3, MC: 7, DE: 12 }, LI: { LI: 0, LD: 3, DF: 4, EI: 5, DE: 7, MC: 6 }, LD: { LD: 0, LI: 3, DF: 4, ED: 5, DE: 7, MC: 6 }, MC: { MC: 0, ED: 5, EI: 5, DE: 6, LD: 6, LI: 6, DF: 7, DC: 8 }, EI: { EI: 0, DE: 1, ED: 1.5, DC: 4, MC: 5, LI: 6 }, ED: { ED: 0, DE: 1, EI: 1.5, DC: 4, MC: 5, LD: 6 }, DC: { DC: 0, DE: 1, ED: 2.5, EI: 2.5, MC: 7 } }
/** Elige el once ideal para una formacion. j: [nombre, puesto, dorsal, media, ...] */
export function once(j, forma) {
  const libres = j.map((x, i) => i), out = []; const gk = libres.filter(i => j[i][1] === 'PO').sort((a, b) => j[b][3] - j[a][3])[0] ?? 0; out.push(gk); libres.splice(libres.indexOf(gk), 1)
  const F = FORMAS[forma], par = [], r = [], usado = new Set(); F.forEach((q, k) => { for (const i of libres) if (j[i][1] !== 'PO') par.push([j[i][3] - (AFIN[q[2]][j[i][1]] ?? 13) * 1.5, k, i]) })
  par.sort((a, b) => b[0] - a[0]); for (const [, k, i] of par) if (r[k] === undefined && !usado.has(i)) { r[k] = i; usado.add(i) }
  return [...out, ...r]
}
const VELOZ = new Set('Kylian Mbappé,Vinícius Júnior,Rafael Leão,Nico Williams,Lamine Yamal,Achraf Hakimi,Alphonso Davies,Jérémy Doku,Ousmane Dembélé,Luis Advíncula,Mohamed Salah,Nuno Mendes,Karim Adeyemi,Erling Haaland,Luis Díaz,Bradley Barcola,Khvicha Kvaratskhelia,Victor Osimhen,Micky van de Ven,Federico Valverde,Theo Hernandez,Bryan Reyna,Joao Grimaldo,Anthony Gordon,Alexander Isak,Rodrygo,Antonio Nusa,Désiré Doué,Michael Olise'.split(','))
const FINO = new Set('Lionel Messi,Pedri,Vitinha,Kevin De Bruyne,Luka Modrić,Bruno Fernandes,Martin Ødegaard,Florian Wirtz,Rodri,Lamine Yamal,James Rodríguez,Cole Palmer,Joshua Kimmich,Bernardo Silva,Jamal Musiala,Neymar,Arda Güler,Hakan Çalhanoğlu,Enzo Fernández,Alexis Mac Allister,Piero Quispe,João Neves,Trent Alexander-Arnold,Frenkie de Jong,Declan Rice'.split(','))
const GOLEA = new Set('Lionel Messi,Erling Haaland,Harry Kane,Kylian Mbappé,Lautaro Martínez,Cristiano Ronaldo,Robert Lewandowski,Julián Alvarez,Mohamed Salah,Cole Palmer,Lamine Yamal,Neymar,Paolo Guerrero,Gianluca Lapadula,Victor Osimhen,Viktor Gyökeres,Son Heung-min,Luis Suárez,Raphinha,Ousmane Dembélé'.split(','))
export function atributos(n, pos, r) {
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; const q = k => ((h >> k) % 9) - 4
  const ata = ['DE', 'DC', 'EI', 'ED'].includes(pos), def = ['DF', 'LI', 'LD'].includes(pos), po = pos === 'PO', ban = ['EI', 'ED', 'LI', 'LD'].includes(pos)
  const a = { vel: r + (ban ? 5 : ata ? 3 : pos === 'DF' ? -5 : po ? -18 : -2) + q(0), pas: r + (pos === 'MC' ? 4 : ata ? -2 : po ? -15 : -4) + q(3), tir: r + (pos === 'DC' ? 4 : ata ? 2 : def ? -18 : po ? -40 : -4) + q(6), reg: r + (ban && !def ? 5 : ata ? 3 : def ? -10 : po ? -35 : 1) + q(9), def: r + (def ? 4 : pos === 'MC' ? -4 : po ? -40 : -26) + q(12), fis: r + (pos === 'DF' || pos === 'DC' ? 3 : -3) + q(15), por: po ? r : 20 }
  if (VELOZ.has(n)) a.vel += 7; if (FINO.has(n)) { a.pas += 6; a.reg += 4 } if (GOLEA.has(n)) a.tir += 5; if (n === 'Lionel Messi') { a.reg += 7; a.vel -= 6 }
  for (const k in a) a[k] = lim(Math.round(a[k]), 15, 99); return a
}
export const NIVELES = [
  { n: 'Principiante', vel: .84, rea: .62, qui: .5, por: .72, err: 1.9, pres: 1, porU: 1.18, ayu: 1 },
  { n: 'Amateur', vel: .92, rea: .44, qui: .75, por: .86, err: 1.45, pres: 1, porU: 1.08, ayu: .75 },
  { n: 'Profesional', vel: .98, rea: .3, qui: 1, por: .97, err: 1.1, pres: 1, porU: 1, ayu: .5 },
  { n: 'Estrella', vel: 1.01, rea: .2, qui: 1.15, por: 1.05, err: .85, pres: 2, porU: .97, ayu: .3 },
  { n: 'Leyenda', vel: 1.04, rea: .12, qui: 1.3, por: 1.13, err: .65, pres: 2, porU: .93, ayu: .15 },
]

export class Partido {
  /** cfg: equipos [{n, j:[...], once:[idx x11], forma}], usuario (0|1|-1), nivel, dur (s reales por tiempo), ko (prorroga y penales), ev(tipo, datos) */
  constructor(cfg) {
    Object.assign(this, { ko: false, nivel: 2, dur: 150, usuario: 0, ev() { } }, cfg); this.N = NIVELES[this.nivel]
    this.dir = [1, -1]; this.goles = [0, 0]; this.reloj = 0; this.tiempo = 1; this.t = 0; this.fin = false
    this.stat = [0, 1].map(() => ({ tiros: 0, arco: 0, pos: 0, pases: 0, bien: 0, faltas: 0, corners: 0, atajadas: 0, am: 0, ro: 0, off: 0 })); this.goleadores = []
    this.p = []; this.equipos.forEach((e, s) => { const o = e.once; o.forEach((k, i) => this.p.push(this.jugador(e.j[k], s, i, k))) })
    this.b = { x: 0, y: RB, z: 0, vx: 0, vy: 0, vz: 0, ef: 0, due: null, ult: null, antes: null }
    this.act = [9, 20].map((v, s) => this.p[s * 11 + 9]); this.sel = null; this.orden = null; this.pasePara = null; this.fuera = null
    this.cambios = [0, 0]; this.tray = []; this.tTray = 0; this.ap = { ang: 0, alt: 0 }; this.tanda = null
    const ev = this.ev; this.ev = () => { }; this.saque(random() < .5 ? 0 : 1, true); this.ev = ev
  }
  jugador(d, s, i, k) {
    const q = i ? FORMAS[this.equipos[s].forma][i - 1] : [0, 0, 'PO'], a = atributos(d[0], i ? d[1] : 'PO', d[3])
    return { id: s * 11 + i, k, d, n: d[0], dor: d[2], eq: s, i, gk: i === 0, sx: q[0], sz: q[1], a, vm: 6.5 + a.vel / 99 * 2.75, x: 0, z: 0, vx: 0, vz: 0, f: 0, ene: 1, acc: null, bl: 0, tx: 0, tz: 0, sp: 0, dec: rnd(.3), cor: 0, corT: 0, am: 0, exp: false, reg: 0, inm: 0, pie: random() < .77 ? 1 : -1, qt: 0, w: 0, fd: 0, dvx: 0, dvz: 0, toq: 0, ges: null, fin: null }
  }
  riv(s) { return this.p.slice((1 - s) * 11, (1 - s) * 11 + 11).filter(q => !q.exp) }
  mios(s) { return this.p.slice(s * 11, s * 11 + 11).filter(q => !q.exp) }
  arq(s) { return this.p[s * 11] }
  esU(q) { return q.eq === this.usuario && q === this.sel }
  fac(q) { return this.usuario < 0 || q.eq === this.usuario ? 1 : this.N.vel }

  // ---------- pelota parada ----------
  colocar(q, x, z, f) { q.x = x; q.z = z; q.vx = q.vz = q.dvx = q.dvz = q.w = 0; q.acc = null; q.ges = null; q.fin = null; q.bl = 0; q.plan = null; if (f !== undefined) q.f = q.fd = f }
  limpia() { const b = this.b; b.due = null; b.dentro = false; b.vx = b.vy = b.vz = b.ef = 0; b.y = RB; this.pasePara = null; this.fuera = null; this.orden = null; this.tray = []; for (const q of this.p) { q.acc = null; q.ges = null; q.fin = null; q.bl = 0; q.plan = null; q.reg = q.inm = 0; q.cor = 0 } }
  saque(s, ini) {
    this.limpia(); this.b.x = this.b.z = 0
    for (const q of this.p) { if (q.exp) continue; const d = this.dir[q.eq]; if (q.gk) { this.colocar(q, -d * 50, 0, atan2(0, d)); continue } const x = min(-1.5, -38 + q.sx * 36), z = q.sz * 27; let X = x * d; if (hypot(X, z) < 9.6 && q.eq !== s) X = -d * 10; this.colocar(q, X, z, d > 0 ? PI / 2 : -PI / 2) }
    const m = this.mios(s).filter(q => !q.gk).sort((a, b) => b.sx - a.sx); this.colocar(m[0], -this.dir[s] * .5, 0, this.dir[s] > 0 ? PI / 2 : -PI / 2); this.colocar(m[1], -this.dir[s] * 1.5, 7, PI); this.fase = { tipo: 'saque', eq: s, lan: m[0], t: 0, rec: m[1] }; this.ev('corte', { tipo: 'saque' }); if (ini) this.ev('inicio', {})
  }
  parar(sig, t = 1.4) { if (this.fase.tipo === 'pausa' || this.fin) return; this.fase = { tipo: 'pausa', sig, t: 0, dur: t }; this.orden = null; for (const q of this.p) if (q.acc?.fn) q.acc.fn = null }
  preparar(s) {
    const { tipo, eq, x, z } = s, d = this.dir[eq], b = this.b; this.limpia(); b.x = x; b.z = z; const mio = this.mios(eq), riv = this.riv(eq), campo = mio.filter(q => !q.gk); let lan
    const cerca = (l, X, Z) => l.reduce((a, q) => hypot(q.x - X, q.z - Z) < hypot(a.x - X, a.z - Z) ? q : a)
    const bloque = (con) => { for (const q of [...mio, ...riv]) { const D = this.dir[q.eq]; if (q.gk) { this.colocar(q, -D * 51, 0, D > 0 ? PI / 2 : -PI / 2); continue } const t = this.base(q, q.eq === eq, x, z); this.colocar(q, t[0], t[1], atan2(x - t[0], 0)) } }
    if (tipo === 'lateral') { bloque(); lan = cerca(campo, x, z); this.colocar(lan, x, sign(z) * (LZ + .25), z > 0 ? PI : 0); const o = campo.filter(q => q !== lan).sort((a, c) => hypot(a.x - x, a.z - z) - hypot(c.x - x, c.z - z)); o.slice(0, 3).forEach((q, i) => this.colocar(q, x + [-7, 6, 13][i] * d * (i ? 1 : 1), z - sign(z) * [7, 6, 10][i])); riv.filter(q => !q.gk).sort((a, c) => hypot(a.x - x, a.z - z) - hypot(c.x - x, c.z - z)).slice(0, 3).forEach((q, i) => this.colocar(q, x + [-5, 8, 15][i] * d, z - sign(z) * [9, 7, 11][i])); lan.acc = { clip: 'sostiene', t: 0, dur: 99 } }
    else if (tipo === 'corner') {
      const gx = d * LX; for (const q of mio) if (q.gk) this.colocar(q, -d * 45, 0)
      lan = campo.filter(q => q.a.pas).sort((a, c) => c.a.pas - a.a.pas)[0]; const o = campo.filter(q => q !== lan).sort((a, c) => (c.a.fis + c.a.tir * .5) - (a.a.fis + a.a.tir * .5)); const pa = [[7, -3], [6, 2.5], [9.5, 0], [11, 5], [11, -6], [20, 3], [24, -12], [-4, 10], [-10, -8]]; o.forEach((q, i) => this.colocar(q, gx - d * (pa[i]?.[0] < 0 ? 52 + pa[i][0] : pa[i]?.[0] ?? 30), (pa[i]?.[1] ?? 0) * -sign(z)))
      const pr = [[4, -2], [3.5, 2], [6.5, 0], [8, 4.5], [8.5, -5], [2, 3.3], [12, 1], [17, 0], [27, 8], [34, -4]]; riv.filter(q => !q.gk).forEach((q, i) => this.colocar(q, gx - d * pr[i][0], pr[i][1] * -sign(z))); this.colocar(this.arq(1 - eq), gx - d * .8, 0); this.colocar(lan, x + d * .9, z + sign(z) * .8)
    } else if (tipo === 'meta') { bloque(); lan = this.arq(eq); this.colocar(lan, x - d * 1, z) }
    else if (tipo === 'libre') {
      bloque(); const D = hypot(d * LX - x, z), dirc = D < 30 && x * d > 15; lan = dirc ? campo.slice().sort((a, c) => (c.a.tir + c.a.pas) - (a.a.tir + a.a.pas))[0] : cerca(campo, x, z); s.directo = dirc
      const u = atan2(d * LX - x, -z), ux = sin(u), uz = cos(u); this.colocar(lan, x - ux * 1.6, z - uz * 1.6)
      for (const q of riv) if (!q.gk && hypot(q.x - x, q.z - z) < 9.3) { const a = atan2(q.x - x, q.z - z) || 0; this.colocar(q, lim(x + sin(a) * 9.8, -LX + 1, LX - 1), lim(z + cos(a) * 9.8, -LZ, LZ)) }
      if (dirc) { const w = riv.filter(q => !q.gk).sort((a, c) => hypot(a.x - x, a.z - z) - hypot(c.x - x, c.z - z)).slice(0, D < 25 ? 4 : 3); w.forEach((q, i) => { const o = (i - (w.length - 1) / 2) * .62 + (z > 0 ? -.5 : .5) * 0; this.colocar(q, x + ux * 9.2 + uz * o, z + uz * 9.2 - ux * o); q.barrera = 1 }); const g = this.arq(1 - eq); this.colocar(g, d * (LX - .7), lim(z * .06, -1, 1)) }
    } else if (tipo === 'penal') {
      lan = s.lan || campo.slice().sort((a, c) => c.a.tir - a.a.tir)[0]; let i = 0; for (const q of [...mio, ...riv]) if (!q.gk && q !== lan) { const k = i++; this.colocar(q, d * (LX - 17.5 - (k % 3) * 1.4), -18 + k * 2, 0) } this.colocar(this.arq(1 - eq), d * (LX - .15), 0); this.colocar(this.arq(eq), -d * 40, 0); this.colocar(lan, x - d * 2.6, 1.1)
    }
    for (const q of this.p) if (!q.exp) q.f = atan2(x - q.x, z - q.z); if (lan) lan.f = atan2(d * LX - lan.x, (tipo === 'corner' ? 0 : tipo === 'lateral' ? -sign(z) * 40 : 0) - lan.z); if (tipo === 'lateral') lan.f = z > 0 ? PI : 0
    this.fase = { ...s, tipo, eq, lan, t: 0 }; this.ap = { ang: tipo === 'lateral' ? lan.f + (d > 0 ? 1 : -1) * (z > 0 ? -.6 : .6) : tipo === 'corner' ? atan2(d * (LX - 8) - x, -z) : atan2(d * LX - x, tipo === 'penal' ? 0 : -z), z: 0 }
    if (eq === this.usuario) this.sel = lan; this.ev('corte', { tipo, eq, directo: s.directo })
  }
  // ---------- bucle ----------
  paso(dt, inp) {
    if (this.fin) return; this.t += dt; const F = this.fase; F.t += dt; this.inp = inp || NADA
    if (F.tipo === 'pausa') { this.mover(dt, true); this.fisica(dt); if (F.t > F.dur) { if (F.sig.fn) F.sig.fn(); else this.preparar(F.sig) } return }
    if (F.tipo === 'festejo') { this.festejo(dt); return }
    if (F.tipo !== 'juego') { this.parada(dt); if (this.fase.tipo !== 'juego' && !this.fase.pateo) { this.mover(dt, false, true); return } }
    if (this.fase.tipo === 'juego' || this.fase.pateo) this.juego(dt)
  }
  juego(dt) {
    const b = this.b
    if (!this.tanda) { this.reloj += dt / this.dur * 45 * 60; const lim_ = [0, 45, 90, 105, 120][this.tiempo] * 60 + (this.extra ??= Math.floor(rnd(1, 4))) * 60; if (this.reloj >= lim_ && this.fase.tipo === 'juego' && abs(b.x) < 34) { this.finTiempo(); return } }
    if (b.due) { this.stat[b.due.eq].pos += dt; this.ultPos = b.due.eq }
    this.tTray -= dt; if (this.tTray <= 0) { this.predice(); this.anticipa(); this.tTray = .1 }
    this.elige(); this.usuarioControla(dt); this.ia(dt); this.mover(dt); this.fisica(dt); this.contacto(dt); this.arqueros(dt); this.limites()
  }
  finTiempo() {
    const emp = this.goles[0] === this.goles[1], t = this.tiempo; this.extra = null; this.ev('silbato', { n: 3 })
    const sigue = (s, pr) => { this.parar({ fn: () => { this.ev(pr ? 'prorroga' : 'medio', { t }); this.dir = [-this.dir[0], -this.dir[1]]; this.tiempo++; this.reloj = [0, 45, 90, 105][this.tiempo - 1] * 60; for (const q of this.p) q.ene = min(1, q.ene + .25); this.saque(s) } }, 2) }
    if (t === 1) sigue(1); else if (t === 2 && this.ko && emp) sigue(0, 1); else if (t === 3) sigue(1, 1); else if (t === 4 && emp) this.parar({ fn: () => this.iniTanda() }, 2); else this.parar({ fn: () => this.termina() }, 2.2)
  }
  termina() { this.fin = true; this.fase = { tipo: 'fin', t: 0 }; this.ev('fin', {}) }
  iniTanda() {
    this.dir = [1, 1]; this.tanda = { g: [[], []], turno: 0 }; this.ev('tanda', {}); this.sigPenal()
  }
  sigPenal() {
    const T = this.tanda, [a, c] = T.g, na = a.length, nc = c.length, ga = a.filter(x => x).length, gc = c.filter(x => x).length
    if (na >= 5 && na === nc ? ga !== gc : (na <= 5 && nc <= 5 && (ga > gc + 5 - nc || gc > ga + 5 - na))) { this.ganaTanda = ga > gc ? 0 : 1; this.termina(); return }
    const s = na <= nc ? 0 : 1, l = this.mios(s).filter(q => !q.gk).sort((x, y) => y.a.tir - x.a.tir), lan = l[T.g[s].length % l.length]; this.dir = s ? [-1, 1] : [1, -1]; T.eq = s; T.lan = lan; T.listo = false; this.preparar({ tipo: 'penal', eq: s, x: this.dir[s] * (LX - 11), z: 0, lan })
    for (const q of this.p) if (!q.gk && q !== lan) this.colocar(q, -this.dir[s] * 0 + (q.id % 11) * .5 * (q.eq ? 1 : -1), -8 + q.id * .75, PI / 2 * this.dir[s])
  }
  resPenal(gol) { const T = this.tanda, s = T.eq; if (T.listo) return; T.listo = true; T.g[s].push(gol); this.ev('penalTanda', { gol, eq: s, q: T.lan }); this.fase = { tipo: 'juego', t: 0 }; this.parar({ fn: () => this.sigPenal() }, 2) }

  // ejecuta tiros detenidos
  parada(dt) {
    const F = this.fase, b = this.b, q = F.lan, u = F.eq === this.usuario, I = this.inp, d = this.dir[F.eq]
    if (F.pateo) return
    if (F.tipo === 'lateral') { b.x = q.x + sin(q.f) * .1; b.z = q.z + cos(q.f) * .1; b.y = 2.15 }
    if (u) {
      if (hypot(I.mx, I.mz) > .25) { const a = atan2(I.mx, I.mz); if (F.tipo === 'penal' || F.directo) { this.ap.z = lim(this.ap.z + I.mz * dt * 5.5, F.tipo === 'penal' ? -3.25 : -4.3, F.tipo === 'penal' ? 3.25 : 4.3); this.ap.ang = atan2(d * LX - b.x, this.ap.z - b.z) } else this.ap.ang += angd(this.ap.ang, a) * min(1, dt * 9) }
      if (F.tipo !== 'lateral' && F.tipo !== 'penal') q.f = this.ap.ang; else if (F.tipo === 'lateral') q.f += angd(q.f, this.ap.ang) * min(1, dt * 6)
    } else if (this.usuario === 1 - F.eq && F.tipo === 'penal') { if (abs(I.mz) > .3) this.gkU = sign(I.mz) * min(1, abs(I.mz) * 1.2); }
    if (['penal', 'corner', 'meta', 'libre'].includes(F.tipo)) { if (!u && F.aA === undefined) { const cor = F.tipo === 'meta' && random() < .7 ? this.mios(F.eq).filter(o => o !== q && hypot(o.x - b.x, o.z - b.z) < 30 && this.libre(o) > 6 && this.linea(q, o) > .9).sort((x, y) => this.libre(y) - this.libre(x))[0] : null, o = cor || (F.tipo === 'libre' && !F.directo ? this.buscaPase(q, this.ap.ang, 1.6, 40) : null); F.corto = !!cor; F.aA = o ? atan2(o.x - b.x, o.z - b.z) : this.ap.ang; F.ob = o; this.ap.ang = F.aA } const [c, e] = this.carrera(F); this.ubica(q, c, e, this.ap.ang) }
    const ev = u ? I.ev.shift() : null, espera = { saque: 1.2, lateral: 1.1, corner: 1.6, meta: 1.4, libre: 1.8, penal: 2.2 }[F.tipo]; I.ev.length = 0
    if (u ? !ev && F.t < (F.tipo === 'saque' ? 2.6 : 14) : F.t < espera) return
    const cual = ev?.b || (F.directo || F.tipo === 'penal' ? 'tiro' : F.corto ? 'pase' : F.tipo === 'corner' || F.tipo === 'meta' ? 'centro' : 'pase'), pot = ev?.q ?? rnd(.45, .8), ang = this.ap.ang; this.gkU ??= 0
    F.pateo = true; const [CL, CD] = this.carrera(F), K = this.ubica(q, CL, CD, ang)
    const arranca = (clip, del, fn, des = 0) => this.accion(...(K ? [q, CL, K.t] : [q, clip, del]), () => { this.fase = { tipo: 'juego', t: 0 }; b.ult = q; b.antes = null; fn(); this.ev('pateo', { q, tipo: F.tipo, pot }) }, K ? CD : des, K ? { raiz: true } : {})
    if (F.tipo === 'saque') this.golpea(q, atan2(F.rec.x - b.x, F.rec.z - b.z), .22, () => { this.fase = { tipo: 'juego', t: 0 }; b.ult = q; b.antes = null; this.pasa(q, F.rec, .3); this.ev('pateo', { q, tipo: F.tipo, pot }) }, 11)
    else if (F.tipo === 'lateral') { q.acc = null; const t = this.buscaPase(q, ang, u ? 1 : .4, 26) || F.rec; arranca('lateral', .5, () => { b.due = null; const dx = (t ? t.x + t.vx * .5 : q.x + sin(ang) * 10) - q.x, dz = (t ? t.z + t.vz * .5 : q.z + cos(ang) * 10) - q.z, D = min(24, hypot(dx, dz)), a = atan2(dx, dz), T = .35 + D / 17; b.x = q.x + sin(q.f) * .3; b.z = sign(q.z) * (LZ - .05); b.y = 2.1; b.vx = sin(a) * D / T; b.vz = cos(a) * D / T; b.vy = (G * T * T / 2 - 1.5) / T; this.pasePara = t; q.inm = 0; q.bl = .3 }) }
    else if (F.tipo === 'penal') { const z = u ? this.ap.z : (random() < .5 ? -1 : 1) * rnd(1.6, 3.4), y = u ? lim(.25 + (pot - .25) * 3, .2, 3.2) : rnd(.2, 1.9), er = (105 - q.a.tir) / 100 * (u ? .55 : .9); arranca('remate', .42, () => { this.tiroA(q, lim(z, -4.6, 4.6) + gau() * er, max(.15, y + gau() * er * .6), 21 + pot * 8, 0); this.camPen = { s: d, h: this.t + 1.3 }; this.gkPenal(F.eq) }, .45) }
    else if (F.directo && cual === 'tiro') { const zt = u ? this.ap.z : (random() < .5 ? -1 : 1) * rnd(1.8, 3.3), er = (108 - q.a.tir) / 100 * (u ? 1 : 1.5); arranca('colocado', .42, () => this.tiroA(q, zt + gau() * er * 1.6, lim(.9 + pot * 2 + gau() * er, .2, 5), 20 + pot * 7, -sign(zt || 1) * rnd(3, 7), true), .3) }
    else if (F.tipo === 'corner' && cual !== 'pase') { const D = u ? 22 + pot * 22 : rnd(28, 39), tx = u ? b.x + sin(ang) * D : d * (LX - rnd(5, 11)), tz = u ? b.z + cos(ang) * D : rnd(-4, 4); arranca('colocado', .42, () => this.globo(tx, tz, 1.25, -sign(b.z) * d * 5), .3) }
    else if (cual === 'centro' || F.tipo === 'meta' && !F.corto) { const D = 24 + pot * 34, t = u ? null : this.mios(F.eq).filter(o => o !== q && !o.gk).sort(() => random() - .5)[0], a = u ? ang : atan2(t.x - b.x, t.z - b.z), DD = u ? D : hypot(t.x - b.x, t.z - b.z); arranca('canon', .45, () => this.globo(b.x + sin(a) * DD, b.z + cos(a) * DD, 1.0, 0), .3) }
    else { const t = F.ob || this.buscaPase(q, ang, 1, 45); arranca('pase', .3, () => t ? this.pasa(q, t, pot) : this.suelta(ang, 9 + pot * 14, 0)) }
  }
  /** Clip de carrera de cada pelota parada y desde que instante se usa. */
  carrera(F) { return { penal: ['penal', .12], corner: ['tiroLibre', .55], meta: ['saqueMeta', .55], libre: F.directo ? ['tiroLibre', .55] : ['pase', 0] }[F.tipo] || [] }
  /** Ubica al lanzador para que su pie llegue al balon en el instante del golpe. */
  ubica(q, clip, desde, ang) { const K = clip && this.pateo?.(clip, q.pie, desde); if (!K) return null; const b = this.b, f = ang - K.ang; q.f = q.fd = f; q.x = b.x - sin(ang) * .15 - (K.x * cos(f) + K.z * sin(f)); q.z = b.z - cos(ang) * .15 - (-K.x * sin(f) + K.z * cos(f)); return K }
  gkPenal(s) { const g = this.arq(1 - s), b = this.b, T = 11 / hypot(b.vx, b.vz), zc = b.z + b.vz * T, yc = this.altEn(T), u = this.usuario === 1 - s; let ad; if (u) { ad = abs(this.gkU) > .2 ? sign(this.gkU) === sign(zc) && abs(zc) > .8 : abs(zc) < 1.1 } else ad = random() < .3 + .13 * this.nivel * (this.usuario === s ? 1 : .6); const lado = ad ? sign(zc) : u ? sign(this.gkU || 0) : -sign(zc), par = ad && abs(zc) < 3.35 && random() < .72 - (yc > 1.7 ? .3 : 0) - (abs(zc) - 2) * .15; this.gkU = 0; this.vuela(g, lado * max(1.2, abs(zc)), par ? yc : rnd(.4, 1.2), T); g.plan = { t: this.t + T, z: zc, y: yc, par, agarra: random() < .3 } }

  // ---------- golpes ----------
  /** Inicia una accion corporal; fn se ejecuta en el instante del golpe. */
  accion(q, clip, hit, fn, desde = 0, extra = {}) { q.acc = { clip, t: 0, hit, fn, desde, ...extra }; q.bl = hit + .12 }
  /** Golpe en carrera: el balon llega al pie justo en el instante del contacto. */
  golpea(q, ang, hit, fn, v = 14, clip, desde = 0) {
    const b = this.b, e = angd(q.f, ang); if (this.rapido) { desde += max(0, hit - .1); hit = .1 } else hit += max(0, abs(e) - 1.15) * .11; const k = v > 20 ? 1.5 : .55; q.acc = { clip: clip || 'golpeo', t: 0, hit, fn, desde, ang, mar: clip ? .22 : .85, fr: k }; if (!clip) q.acc.corto = hit + .2; q.bl = hit + (clip ? .3 : .06); const K = clip && this.pateo?.(clip, q.pie, desde); if (K) { q.acc.ang = ang - K.ang; q.acc.mar = .08 } const f = q.f + (abs(e) > q.acc.mar ? e - sign(e) * q.acc.mar : 0), T = hit, m = 1 - k * T * .5, X = q.x + q.vx * T * m + sin(f) * .38 + cos(f) * -.14 * q.pie, Z = q.z + q.vz * T * m + cos(f) * .38 - sin(f) * -.14 * q.pie; let ux = (X - b.x) / T, uz = (Z - b.z) / T; if (b.due !== q) ux = uz = 0; const u = hypot(ux, uz), t = 3.2 + hypot(q.vx, q.vz); if (u > t) { ux *= t / u; uz *= t / u } if (b.due === q) { b.vx = ux + .5 * ux / (u || 1) * T; b.vz = uz + .5 * uz / (u || 1) * T; b.vr = 99 }
    q.ges = { tipo: v > 20 || clip ? 'tiro' : 'golpe', th: this.t + T, x: b.x + ux * T, y: b.y, z: b.z + uz * T, dx: sin(ang), dz: cos(ang), v }
  }
  suelta(ang, v, vy = 0, ef = 0) { const b = this.b, q = b.due || b.ult; b.due = null; b.vx = sin(ang) * v; b.vz = cos(ang) * v; b.vy = vy; b.ef = ef; b.vr = v * .72; if (q) { b.antes = b.ult !== q ? b.ult : b.antes; b.ult = q; q.inm = .35 } this.tTray = 0; this.pasePara = null; this.fijaFuera() }
  fijaFuera() { const q = this.b.ult; if (!q) return; const d = this.dir[q.eq], r = this.riv(q.eq).map(o => o.x * d).sort((a, c) => c - a), l = max(r[1] ?? 0, this.b.x * d, 0); this.fuera = { eq: q.eq, l: this.mios(q.eq).filter(o => o !== q && o.x * d > l + .35) } }
  /** Balon raso: primero desliza (roce fuerte) y al llegar a ~5/7 de la velocidad empieza a rodar (roce suave). */
  static rueda(v0, D) { let v = v0, x = 0, t = 0; const vr = v0 * .72; while (x < D && v > .6 && t < 6) { const a = v > vr ? 4.4 : .95 + .0095 * v * v; v -= a * .04; x += v * .04; t += .04 } return [t, x >= D ? v : 0] }
  static V(D, vf = 4.5) { let a = 3, c = 34; for (let i = 0; i < 9; i++) { const m = (a + c) / 2; if (Partido.rueda(m, D)[1] < vf) a = m; else c = m } return (a + c) / 2 }
  pasa(q, t, pot = .4, prof = 0) {
    const b = this.b, err = (100 - q.a.pas) / 100 * (q.eq === this.usuario ? .5 : .75 * this.N.err); let X = t.x, Z = t.z, v = 12, T = 0; const d = this.dir[q.eq]
    for (let i = 0; i < 3; i++) { const lead = prof ? 1 : .8; X = t.x + t.vx * T * lead + (prof ? d * prof * (4 + T * 5) : 0); Z = t.z + t.vz * T * lead; X = lim(X, -LX + 1, LX - 1); Z = lim(Z, -LZ + 1, LZ - 1); const D = hypot(X - b.x, Z - b.z); v = min(27, Partido.V(D, prof ? 5.2 : 8.4 + pot * 3.6)); T = Partido.rueda(v, D)[0] }
    const a = atan2(X - b.x, Z - b.z) + gau() * err * .16; this.stat[q.eq].pases++; this.suelta(a, v * (1 + gau() * err * .3), .6); this.pasePara = t; t.cor = 0; this.ev('pase', { q, t, v }); if (q.eq === this.usuario) this.sel = t
  }
  globo(X, Z, k = 1, ef = 0, para = null) { const b = this.b, D = hypot(X - b.x, Z - b.z), T = (.75 + D / 26) * k, a = atan2(X - b.x, Z - b.z), v = D / T * 1.1; this.suelta(a - ef * T * .5 / v * .9, v, G * T / 2 * 1.04 - .1, ef); this.pasePara = para; this.ev('centro', { q: b.ult }) }
  tiroA(q, z, y, v, ef = 0, falta) {
    const b = this.b, d = this.dir[q.eq], dx = d * LX - b.x, D = hypot(dx, z - b.z), k = .0105; let T = D / v; T *= 1 + k * D * .5; const a = atan2(dx, z - b.z) - ef * T * .5 / v; const vy = (y - b.y + G * T * T / 2) / T * (1 + k * D * .35)
    this.suelta(a, v, max(.2, vy), ef); this.stat[q.eq].tiros++; this.tiro = { q, t: this.t, arco: abs(z) < GZ && y < GY, falta }; if (this.tiro.arco) this.stat[q.eq].arco++; this.ev('tiro', { q, d: D, arco: this.tiro.arco }); if (hypot(q.x - d * LX, q.z) < 33) for (const g of [this.arq(1 - q.eq)]) g.vio = null
  }
  remata(q, pot = .6, mz = 0, cab = false) {
    const d = this.dir[q.eq], b = this.b, D = hypot(d * LX - b.x, b.z), u = q.eq === this.usuario, a = cab ? (q.a.fis + q.a.tir) / 2 : q.a.tir, pr = this.presion(q); const g = this.arq(1 - q.eq)
    let z = abs(mz) > .25 ? sign(mz) * (GZ - .45) * min(1, abs(mz) * 1.15) : u ? lim((g.z > 0 ? -1 : 1) * 2.4 * this.N.ayu + b.z * .05, -3, 3) : (g.z > b.z * .1 ? -1 : 1) * rnd(1.4, 3.2)
    const er = (.68 + (100 - a) / 100 * 2.8) * (.4 + D / 24) * (1 + pr * .5) * (u ? 1 - .35 * this.N.ayu : .9 * this.N.err) * (cab ? 1.25 : 1) * (pot > .9 ? 1.35 : 1)
    z += gau() * er * 2.7; let y = cab ? rnd(.3, 1.9) : .25 + pot * 1.75 + D * .012; y = max(.12, y + gau() * er * .85); const v = cab ? rnd(12, 17) : lim(17 + pot * 13 + (a - 75) * .12, 14, 34)
    this.tiroA(q, z, y, v, D > 14 && !cab ? -sign(z) * rnd(0, 5) : 0)
  }
  presion(q) { let m = 9; for (const o of this.riv(q.eq)) m = min(m, hypot(o.x - q.x, o.z - q.z)); return lim(1 - (m - .8) / 3, 0, 1) }
  buscaPase(q, ang, cono = 1, maxD = 48, pref = 0) {
    let mj = null, ms = 1e9; const b = this.b, d = this.dir[q.eq]; for (const o of this.mios(q.eq)) { if (o === q || (o.gk && cono)) continue; const dx = o.x + o.vx * .4 - q.x, dz = o.z + o.vz * .4 - q.z, D = hypot(dx, dz); if (D > maxD || D < 2.5) continue; const da = abs(angd(ang, atan2(dx, dz))); if (da > 1.15 * cono) continue; const s = da * 26 + abs(D - (pref || 13)) * .32 + (1 - this.linea(q, o)) * 7; if (s < ms) { ms = s; mj = o } } return mj
  }
  /** Claridad 0..1 de la linea de pase q->(x,z). */
  linea(q, o) { const b = this.b, dx = o.x - b.x, dz = o.z - b.z, D = hypot(dx, dz) || 1, ux = dx / D, uz = dz / D; let c = 1; for (const r of this.riv(q.eq)) { const px = r.x - b.x, pz = r.z - b.z, s = px * ux + pz * uz; if (s < .8 || s > D + 1) continue; const l = abs(px * uz - pz * ux), lib = .75 + s * .135; if (l < lib) c = min(c, l / lib) } return c }

  // ---------- usuario ----------
  elige() {
    const s = this.usuario; if (s < 0) return; const b = this.b; if (b.due && b.due.eq === s) { this.sel = b.due; return } if (this.pasePara && this.pasePara.eq === s) { this.sel = this.pasePara; return }
    if (!this.sel || this.sel.exp || this.sel.gk && !(b.due === this.sel)) this.sel = this.masCerca(s); this.autoT = (this.autoT || 0) - 1 / 60; if (this.autoT <= 0) { const m = this.masCerca(s), D = o => hypot(o.x - b.x, o.z - b.z); if (m !== this.sel && D(this.sel) > D(m) + (b.due ? 5 : 2) && !this.sel.acc) { this.sel = m; this.autoT = .5 } }
  }
  masCerca(s, no) { const b = this.b, d = this.dir[s]; let m = null, v = 1e9; for (const q of this.mios(s)) { if (q.gk || q === no) continue; const e = hypot(q.x - b.x - b.vx * .35, q.z - b.z - b.vz * .35) + (q.x * d > b.x * d + 1 && b.due ? 4 : 0); if (e < v) { v = e; m = q } } return m }
  usuarioControla(dt) {
    const s = this.usuario, I = this.inp, q = this.sel, b = this.b; if (s < 0 || !q) { I.ev.length = 0; return } const mag = min(1, hypot(I.mx, I.mz)), tiene = b.due === q, d = this.dir[s]
    if (this.orden && (this.orden.t -= dt) <= 0) this.orden = null
    while (I.ev.length) {
      const e = I.ev.shift(), miBalon = b.due ? b.due.eq === s : (this.pasePara?.eq === s || hypot(q.x - b.x, q.z - b.z) < 7 && b.ult?.eq === s)
      if (tiene && !(q.acc?.fn)) this.ejecuta(q, e, mag > .2 ? atan2(I.mx, I.mz) : q.f, I)
      else if (miBalon && !tiene && e.b !== 'cambio') this.orden = { ...e, t: 1.1, mx: I.mx, mz: I.mz }
      else if (!miBalon || e.b === 'cambio') { if (e.b === 'cambio' || e.b === 'centro' && !b.due) { const n = this.masCerca(s, q); if (n) { this.sel = n; this.autoT = 1.4 } } else if (e.b === 'pase' || e.b === 'tiro') this.entrada(q); else if (e.b === 'barrida' || e.b === 'centro') this.barrida(q, mag > .2 ? atan2(I.mx, I.mz) : null) }
    }
    if (q.bl <= 0 && !(q.gk && tiene)) {
      let mx = I.mx, mz = I.mz; if (!tiene && this.pasePara === q && mag < .2 || (!tiene && !b.due && this.pasePara === q && this.N.ayu > .4)) { const c = this.corte(q); const a = atan2(c.x - q.x, c.z - q.z), D = hypot(c.x - q.x, c.z - q.z); q.tx = c.x; q.tz = c.z; q.sp = D > .4 ? 1 : 0; q.ma = 0; return }
      if (I.pres && b.due && b.due.eq !== s) { q.tx = b.x + b.due.vx * .22; q.tz = b.z + b.due.vz * .22; q.sp = 1; q.ma = 0; return }
      if (mag > .12) { q.tx = q.x + mx / mag * 6; q.tz = q.z + mz / mag * 6; q.sp = I.sprint ? 1 : .35 + mag * .37; q.ma = 1 } else { q.tx = q.x; q.tz = q.z; q.sp = 0; q.ma = 1 }
    } else { q.sp = 0; q.ma = 1 }
  }
  ejecuta(q, e, ang, I = NADA) {
    const b = this.b, d = this.dir[q.eq], pot = e.q ?? .4
    if (q.gk) { q.tiene = 0; this.saqueArquero(q, ang, e.b, pot); return }
    if (e.b === 'pase') { const t = this.buscaPase(q, ang, 1, 50, 7 + pot * 22) || this.buscaPase(q, ang, 1.8, 50, 7 + pot * 22); this.golpea(q, t ? atan2(t.x + t.vx * .7 - q.x, t.z + t.vz * .7 - q.z) : ang, .16, () => t ? this.pasa(q, t, pot) : this.suelta(ang, 8 + pot * 15), 11 + pot * 6) }
    else if (e.b === 'prof') { const t = this.buscaPase(q, ang, 1.2, 55, 12 + pot * 22); this.golpea(q, t ? atan2(t.x + t.vx + d * 5 - q.x, t.z + t.vz - q.z) : ang, .18, () => t ? (pot > .62 ? this.globo(t.x + t.vx * 1.3 + d * 7, t.z + t.vz * 1.2, .95, 0, t) : this.pasa(q, t, .3, 1), this.sel = t) : this.suelta(ang, 10 + pot * 15), 13 + pot * 6) }
    else if (e.b === 'centro') { const enBanda = b.x * d > 26 && abs(b.z) > 11; let X, Z, t = null; if (enBanda) { const c = this.mios(q.eq).filter(o => o !== q && !o.gk && o.x * d > 34 && abs(o.z) < 14); t = c.sort((x, y) => (abs(angd(ang, atan2(x.x - q.x, x.z - q.z))) - abs(angd(ang, atan2(y.x - q.x, y.z - q.z)))) + rnd(-.1, .1))[0]; X = t ? t.x + t.vx * 1 : d * (LX - 9); Z = t ? t.z + t.vz * 1 : -sign(b.z) * 2 } else { const D = 14 + pot * 36; t = this.buscaPase(q, ang, .8, 60, D); X = t ? t.x + t.vx * 1.2 : q.x + sin(ang) * D; Z = t ? t.z + t.vz * 1.2 : q.z + cos(ang) * D } this.golpea(q, atan2(X - q.x, Z - q.z), .24, () => { this.globo(lim(X, -LX + 1, LX - 1) + gau() * 1.5, lim(Z, -LZ + 1, LZ - 1) + gau() * 1.5, 1, enBanda ? -sign(b.z) * d * 2 : 0, t); if (t && q.eq === this.usuario) this.sel = t }, 19, hypot(q.vx, q.vz) < 5.5 ? 'colocado' : undefined, .21) }
    else if (e.b === 'tiro') { const mz = I.mz || 0; const c = pot > .7 ? ['canon', .28] : hypot(d * LX - q.x, q.z) > 15 && random() < .5 ? ['colocado', .21] : ['remate', .21]; this.golpea(q, atan2(d * LX - q.x, -q.z * .6), .24, () => this.remata(q, pot, mz), 22 + pot * 6, c[0], c[1]) }
    else if (e.b === 'regate') { if (q.qt <= 0 && q.ene > .12) this.gambeta(q, ang) }
  }
  /** Gambeta: amaga hacia un lado, sale por el otro y puede dejar pagando al rival mas cercano. */
  gambeta(q, ang) {
    const b = this.b, l = mejorLado(this, q, ang), v = hypot(q.vx, q.vz), tipo = v < 2.4 ? 'croqueta' : random() < .5 ? 'bicicleta' : 'recorte', t = tipo === 'croqueta' ? .1 : .24; q.reg = .75; q.regL = l; q.qt = 1.15; q.ene -= .05; q.fin = { t0: this.t, tc: this.t + t, t1: this.t + t + .5, ang: ang - l * (tipo === 'recorte' ? .5 : .22), l, base: ang, tipo, v: max(v, 3.2) }; q.ges = { tipo: 'finta', th: this.t + t * .55, x: b.x + b.vx * t * .55, y: RB, z: b.z + b.vz * t * .55, dx: sin(ang - l * 1.2), dz: cos(ang - l * 1.2) }
    for (const o of this.riv(q.eq)) { const D = hypot(o.x - q.x, o.z - q.z), fr = abs(angd(ang, atan2(o.x - q.x, o.z - q.z))) < 1.5; if (D < 2.7 && fr && !o.gk && random() < .42 + (q.a.reg - o.a.def) * .012) { o.bl = max(o.bl, .34); o.eng = .5; o.vx += sin(ang - l * 1.5) * 1.9; o.vz += cos(ang - l * 1.5) * 1.9; break } } this.ev('regate', { q, tipo })
  }
  saqueArquero(q, ang, bt, pot) { q.f = ang; if (bt === 'centro' || bt === 'tiro') this.accion(q, 'canon', .3, () => { const D = 28 + pot * 30; this.b.y = .8; this.globo(q.x + sin(ang) * D, q.z + cos(ang) * D, 1) }, .25); else { const t = this.buscaPase(q, ang, 1.6, 42); this.accion(q, 'pase', .15, () => t ? this.pasa(q, t, .4) : this.suelta(ang, 16), .28) } }
  entrada(q) { if (q.qt > 0 || q.acc) return; const b = this.b; q.qt = .55; q.ent = .34; const a = atan2(b.x - q.x, b.z - q.z); if (hypot(b.x - q.x, b.z - q.z) < 3) { q.vx += sin(a) * 1.9; q.vz += cos(a) * 1.9; q.fd = a } this.quita(q); q.bl = .16 }
  /** Gesto de meter el pie hacia el balon. */
  quita(q, t = .09) { const b = this.b, a = atan2(b.x - q.x, b.z - q.z), D = hypot(b.x - q.x, b.z - q.z), k = min(1, 1.15 / (D || 1)); q.ges = { tipo: 'quite', th: this.t + t, x: q.x + (b.x + b.vx * t - q.x) * k, y: b.y, z: q.z + (b.z + b.vz * t - q.z) * k, dx: sin(a), dz: cos(a) } }
  barrida(q, ang) { if (q.acc || q.gk) return; const b = this.b, D = hypot(b.x - q.x, b.z - q.z), a = ang === null || D < 5 ? atan2(b.x + (b.due ? b.due.vx * .25 : 0) - q.x, b.z + (b.due ? b.due.vz * .25 : 0) - q.z) : ang; q.f = a; q.acc = { clip: 'barrida', t: 0, hit: 9, raiz: true, barre: true, tocado: new Set() }; q.bl = 1.35; q.vx = sin(a) * 1.5; q.vz = cos(a) * 1.5; this.ev('barrida', { q }) }

  // ---------- IA ----------
  predice() { const b = this.b, t = []; let { x, y, z, vx, vy, vz, ef } = b; const vr = b.vr || 0; for (let i = 0; i < 34; i++) { t.push([x, y, z]); for (let k = 0; k < 2; k++) { const h = .05, v = hypot(vx, vz); if (y > RB + .02 || vy > .5) { vy -= G * h; const dr = 1 - .0105 * hypot(v, vy) * h; vx = vx * dr + ef * vz / (v || 1) * h; vz = vz * dr - ef * vx / (v || 1) * h; vy *= dr } else { const nv = max(0, v - (v > vr ? 4.4 : .95 + .0095 * v * v) * h); vx *= nv / (v || 1); vz *= nv / (v || 1) } x += vx * h; y += vy * h; z += vz * h; if (y < RB) { y = RB; if (abs(vy) > 1.2) { vy *= -.55; vx *= .88; vz *= .88 } else vy = 0 } } } this.tray = t }
  anticipa() { const b = this.b; if (b.due) return; for (const q of new Set([this.pasePara, this.act[0], this.act[1]])) { if (!q || q.gk || q.acc || q.inm > 0) continue; for (let i = 1; i < 5; i++) { const p = this.tray[i]; if (!p) break; const t = i * .1, X = q.x + q.vx * t, Z = q.z + q.vz * t; if (p[1] < 1.1 && hypot(p[0] - X, p[2] - Z) < .85) { const a = hypot(q.dvx, q.dvz) > .8 ? atan2(q.dvx, q.dvz) : q.f; q.ges = { tipo: 'control', th: this.t + t, x: p[0], y: max(RB, p[1]), z: p[2], dx: sin(a), dz: cos(a), s: q.ges?.tipo === 'control' ? q.ges.s : undefined }; break } } } }
  altEn(T) { return this.b.y + this.b.vy * T - G * T * T / 2 }
  corte(q) { const v = q.vm * .92; for (let i = 0; i < this.tray.length; i++) { const [x, y, z] = this.tray[i]; if (y > 2.2) continue; if (hypot(x - q.x, z - q.z) <= v * (i * .1) + .6) return { x, z, t: i * .1, y } } const u = this.tray[this.tray.length - 1] || [this.b.x, 0, this.b.z]; return { x: u[0], z: u[2], t: 3.4 + hypot(u[0] - q.x, u[2] - q.z) / v, y: 0 } }
  base(q, pos, bx = this.b.x, bz = this.b.z) {
    const d = this.dir[q.eq], B = bx * d; let dl = lim(B * .62 - (pos ? 11 : 19), -43, pos ? 10 : 0), al = lim(dl + (pos ? 41 : 32), B * .4 + (pos ? 11 : -4), pos ? 46 : 26); if (!pos && B < -30) dl = max(-46, B - 5)
    let x = dl + (al - dl) * lim(q.sx, 0, 1), z = q.sz * (pos ? 28 : 22) + bz * (pos ? .12 : .36); if (pos && q.sx < .1 && abs(q.sz) > .7) x += lim(B * .28 + 6, 0, 17); if (!pos) z = lim(z, -30, 30); return [x * d, lim(z, -32.5, 32.5)]
  }
  ia(dt) {
    const b = this.b, due = b.due, pos = due ? due.eq : this.pasePara ? this.pasePara.eq : b.ult ? b.ult.eq : 0
    // perseguidores del balon libre
    if (!due) for (const s of [0, 1]) { let m = null, v = 1e9; for (const q of this.mios(s)) { if (q.bl > .25 || q.inm > 0 || q.acc?.barre) continue; if (q.gk && !(abs(b.x + this.dir[s] * LX) < 17 && abs(b.z) < 20)) continue; const c = this.corte(q); q.cT = c; const t = c.t + (q === this.pasePara ? -.45 : this.pasePara && this.pasePara.eq !== s ? .4 + (1 - q.a.def / 100) * .5 : 0); if (t < v) { v = t; m = q } } this.act[s] = m }
    for (const s of [0, 1]) {
      const eqp = this.mios(s), d = this.dir[s], tiene = pos === s, lineaOff = this.riv(s).map(q => q.x * d).sort((a, c) => c - a)[1] ?? 40
      let pres = []; if (due && due.eq !== s && !(due.gk && this.enArea(due))) { const k = (s === this.usuario ? 1 : this.usuario < 0 ? 2 : this.N.pres) + (due.x * d < -25 ? 1 : 0); pres = eqp.filter(q => !q.gk && q !== this.sel && q.bl <= 0).sort((a, c) => this.dPres(a) - this.dPres(c)).slice(0, k) }
      const marc = new Set()
      for (const q of eqp) {
        q.dec -= dt; if (q.gk && due !== q) continue; if (q === this.sel && s === this.usuario && !q.gk) continue; if (q.bl > 0) { q.sp = 0; continue }
        if (due === q) { this.conBalon(q, dt); continue }
        q.ma = 0
        if (!due && this.act[s] === q && !(s === this.usuario && this.pasePara === this.sel && this.sel?.eq === s && this.sel !== q)) { const c = q.cT; q.tx = c.x; q.tz = c.z; q.sp = 1; continue }
        let [x, z] = this.base(q, tiene)
        if (tiene) {
          if (q.corT > 0) { q.corT -= dt; x = q.x + d * 9; z += (q.corZ - z) * .5; q.sp = 1 } else if (q.sx > .45 && q.dec <= 0 && due && due !== q) { q.dec = rnd(.8, 2.4); const lej = hypot(q.x - due.x, q.z - due.z); if (random() < (q.sx > .8 ? .68 : .34) && lej < 36 && q.x * d < 40 && q.x * d > due.x * d - 6) { q.corT = rnd(.9, 1.7); q.corZ = lim(q.z * .55 + rnd(-6, 6), -26, 26) } q.oz = rnd(-4, 4); q.ox = rnd(-3, 4) } x += (q.ox || 0) * d; z += q.oz || 0
          if (x * d > lineaOff - .6 && x * d > b.x * d) x = d * max(lineaOff - (q.corT > 0 ? -.1 : .8), b.x * d - 1, 0); if (due && b.x * d > 30 && q.sx > .6) { x = d * lim(x * d, 36, 48); if (abs(q.sz) < .5) z = lim(z, -7, 7); else if (sign(q.sz) !== sign(b.z)) z = lim(z, -10, 10) } if (due) { const D = hypot(q.x - due.x, q.z - due.z); if (D < 7) { z += sign(q.z - due.z || 1) * 5 } }
          q.tx = x; q.tz = z; const D = hypot(x - q.x, z - q.z); q.sp = q.corT > 0 ? 1 : lim(D / 9, 0, .82)
        } else {
          if (pres.includes(q)) { const k = pres.indexOf(q), gx = -d * LX - due.x, gz = -due.z * .75, g = hypot(gx, gz) || 1, j = k ? 3.2 : hypot(q.x - b.x, q.z - b.z) > 4 ? 1.6 : .2; q.tx = b.x + due.vx * .3 + gx / g * j; q.tz = b.z + due.vz * .3 + gz / g * j; q.sp = 1; continue }
          let r = null, rd = 11 + (q.sx < .2 ? 5 : 0); for (const o of this.riv(s)) { if (o.gk || marc.has(o) || o === due) continue; const D = hypot(o.x - x, o.z - z) - (o.x * d < -20 ? 3 : 0); if (D < rd) { rd = D; r = o } } if (r) { marc.add(r); const gx = -d * LX - r.x, gz = -r.z, g = hypot(gx, gz) || 1, db = hypot(r.x - b.x, r.z - b.z), j = 1.7 + min(5.5, db * .16), w = r.x * d < -26 ? .72 : db < 16 ? .55 : .30; x += (r.x + gx / g * j - x) * w; z += (r.z + gz / g * j - z) * w }
          if (q.sx < .12) x = d * max(x * d, -48.5); q.tx = x; q.tz = z; const D = hypot(x - q.x, z - q.z); q.sp = lim(D / 6, 0, D > 7 || b.x * d < -22 ? 1 : .8)
        }
      }
    }
  }
  dPres(q) { const b = this.b, d = this.dir[q.eq]; return hypot(q.x - b.x, q.z - b.z) + (q.x * d > b.x * d ? 3.5 : 0) }
  conBalon(q, dt) {
    const d = this.dir[q.eq], u = q.eq === this.usuario, N = this.N, b = this.b, ia = u ? NIVELES[2] : N
    if (q.gk) { q.tiene = (q.tiene || 0) + dt; q.sp = 0; q.ma = 0; if (q.eq === this.usuario && q.tiene < 4) return; if (q.tiene > 1.6 && !q.acc?.fn) { q.tiene = 0; const c = this.mios(q.eq).filter(o => o !== q && hypot(o.x - q.x, o.z - q.z) < 34 && this.linea(q, o) > .8 && this.libre(o) > 5).sort(() => random() - .5)[0]; if (c && random() < .82) { this.accion(q, 'pase', .22, () => this.pasa(q, c, .4), .2, { ang: atan2(c.x - q.x, c.z - q.z), mar: .15 }) } else this.saqueArquero(q, atan2(d, rnd(-.6, .6)), 'centro', rnd(.3, .9)) } return }
    if (q.acc?.fn) return; const X = q.x * d, D = hypot(LX - X, q.z), lib = this.libre(q), ad = (a, l) => { const vx = sin(a), vz = cos(a); let m = l + 1; for (const o of this.riv(q.eq)) { const px = o.x + o.vx * .3 - q.x, pz = o.z + o.vz * .3 - q.z, s = px * vx + pz * vz; if (s < -.3 || s > l) continue; const la = abs(px * vz - pz * vx); if (la < 2.3) m = min(m, max(0, s) + la * .8) } const nx = q.x + vx * 4, nz = q.z + vz * 4; if (abs(nz) > LZ - 1.2 || abs(nx) > LX - .8) m = min(m, .8); return m }
    q.tb = (q.tb0 === b.ult && this.t - (q.tbt || 0) < .1 ? q.tb || 0 : 0) + dt; q.tb0 = q; q.tbt = this.t
    if (q.dec <= 0) {
      q.dec = rnd(.75, 1.25) * (.16 + ia.rea * .7); const V = Partido.valor, ru = () => 1 + gau() * .16 * (.6 + ia.rea), nec = lim((this.goles[1 - q.eq] - this.goles[q.eq]) * .1 + (this.reloj > 75 * 60 && this.goles[q.eq] <= this.goles[1 - q.eq] ? .12 : 0), -.05, .3), cen = this.linea(q, { x: d * LX, z: 0 })
      // conducir: la mejor direccion segun lo que se gana y lo despejado que esta
      const go = atan2(d * LX - q.x, -q.z * (X > 25 ? 1 : .15)); let ma = go, mv = -1e9; for (let i = -6; i <= 6; i++) { const a = go + i * .32, e = ad(a, 9), nx = (q.x + sin(a) * 6) * d, nz = q.z + cos(a) * 6, w = V(nx, nz) * (.42 + .58 * min(e, 6) / 6) - abs(angd(q.f, a)) * .0035; if (w > mv) { mv = w; ma = a } } q.ra = ma
      let mejor = null, ms = mv * (lib < 1.6 ? .72 : lib < 2.6 ? .9 : 1) + .007 * min(lib, 6) / 6 - .0045 * max(0, q.tb - 1.6)
      if (D < 30) { const ang2 = abs(atan2(GZ, LX - X)) * 0 + abs(angd(atan2(LX - X, -GZ - q.z), atan2(LX - X, GZ - q.z))), xg = lim(.62 * Math.exp(-D / 9.5) * (.35 + ang2 * 1.6) + .012, .01, .7) * (.42 + .58 * cen) * (lib < 1.2 ? .72 : 1), s = xg * (1.75 + nec + (q.a.tir - 78) * .014) * ru() + (D < 12 ? .05 : 0) + (D < 21 && cen > .6 && lib > 1.4 ? .045 : 0); if (s > ms) { ms = s; mejor = { b: 'tiro', q: lim(rnd(.25, .7) + D * .008, .2, .95) } } }
      if (X > 29 && abs(q.z) > 12) { const n = this.mios(q.eq).filter(o => o !== q && !o.gk && o.x * d > 36 && abs(o.z) < 11).length, s = (.034 + n * .026) * (.7 + min(lib, 3) * .13) * (X > 42 ? 1.5 : 1) * ru(); if (n && s > ms) { ms = s; mejor = { b: 'centro', q: .5 } } }
      for (const o of this.mios(q.eq)) {
        if (o === q) continue; const L = hypot(o.x - q.x, o.z - q.z); if (L < 4 || L > 42 || this.enFuera(o, d)) continue; const li = this.linea(q, { x: o.x + o.vx * .8, z: o.z + o.vz * .8 }), lo = this.libre(o), op = min(lo, 6) / 6, u = lim((X + LX) / 105, 0, 1), des = this.devuelve === o ? .006 : 0
        let p = L > 27 ? .2 + .55 * op : (.26 + .72 * li) * (.66 + .34 * min(1, lo / 3.4)) - max(0, L - 16) * .008; p = lim(p - (1 - min(lib, 2) / 2) * .10 + (q.a.pas - 78) * .003, .05, .97); const s = (p * V(o.x * d + 1.5, o.z) * (1 + .16 * op) - (1 - p) * (.022 + .03 * u * (1 - u))) * ru() - .007 - des - (o.gk ? .02 : 0) - (lib > 2 ? .012 * max(0, 1.5 - q.tb) : 0); if (s > ms) { ms = s; mejor = { b: 'P', o } }
        if (o.corT > .25 && !o.gk) { const X2 = o.x * d + 7, p2 = lim(.24 + .42 * this.linea(q, { x: X2 * d, z: o.z + o.vz * .6 }) + (o.a.vel - 78) * .005 + (q.a.pas - 78) * .004, .1, .8), s2 = (p2 * V(X2, o.z) * 1.45 - (1 - p2) * .024) * ru(); if (s2 > ms) { ms = s2; mejor = { b: 'H', o } } }
      }
      if (mejor) { if (mejor.b === 'P') { this.devuelve = q; const lar = hypot(mejor.o.x - q.x, mejor.o.z - q.z); this.golpea(q, atan2(mejor.o.x + mejor.o.vx * .5 - q.x, mejor.o.z + mejor.o.vz * .5 - q.z), lar > 24 ? .24 : .18, () => hypot(mejor.o.x - q.x, mejor.o.z - q.z) > 27 ? this.globo(mejor.o.x + mejor.o.vx, mejor.o.z + mejor.o.vz, 1, 0, mejor.o) : this.pasa(q, mejor.o, .35), lar > 24 ? 19 : 13) } else if (mejor.b === 'H') { this.golpea(q, atan2(mejor.o.x - q.x + d * 6, mejor.o.z - q.z), .2, () => this.pasa(q, mejor.o, .3, 1), 14) } else this.ejecuta(q, mejor, atan2(d, 0)); return }
      if (lib < 2.4 && q.qt <= 0 && random() < (q.a.reg - 58) / 80 * ia.qui * (X > 15 ? 1 : .5)) this.ejecuta(q, { b: 'regate' }, ma)
    } const a = q.ra ?? atan2(d, 0), des = ad(a, 9); q.tx = q.x + sin(a) * 6; q.tz = q.z + cos(a) * 6; q.sp = lib > 4 && des > 6 ? .96 : lib > 2.4 ? .74 : .62; q.ma = 0
  }
  /** Valor esperado de tener el balon en (x, z), con x hacia el arco rival. */
  static valor(x, z) { const u = lim((x + LX) / 105, 0, 1), D = hypot(LX - x, z), c = Math.exp(-z * z / 330); return .012 + .026 * u + .05 * u * u * u + .13 * Math.exp(-D * D / 190) * (.35 + .65 * c) + .042 * Math.exp(-((D - 19) ** 2) / 90) * c }
  enFuera(o, d) { if (o.x * d < 0 || o.x * d < this.b.x * d) return false; const r = this.riv(o.eq).map(q => q.x * d).sort((a, c) => c - a); return o.x * d > (r[1] ?? 0) + .3 }
  libre(q) { let m = 20; for (const o of this.riv(q.eq)) m = min(m, hypot(o.x - q.x, o.z - q.z)); return m }

  // ---------- movimiento ----------
  mover(dt, pausa, fijo) {
    const b = this.b
    for (const q of this.p) {
      if (q.exp) continue; q.bl = max(0, q.bl - dt); q.qt = max(0, q.qt - dt); q.inm = max(0, q.inm - dt); q.reg = max(0, q.reg - dt); q.ent = max(0, (q.ent || 0) - dt)
      if (q.acc) { const a = q.acc; a.t += dt; if (a.fn && a.t >= a.hit) { const f = a.fn; a.fn = null; if (!b.due || b.due === q) f() } a.dur ??= (this.duracion?.(a.clip) ?? 1.1) / (a.vel || 1); const fin = a.corto ?? (a.raiz ? a.dur - (a.desde || 0) : a.dur - (a.desde || 0) - .12); if (a.t >= fin && !a.fn) { if (a.raiz) { const r = this.raizFin?.(a, q) || [0, 0]; q.x += r[0] * cos(q.f) + r[1] * sin(q.f); q.z += -r[0] * sin(q.f) + r[1] * cos(q.f) } q.acc = a.sig ? { clip: a.sig, t: 0, hit: 9, raiz: true } : null; q.w = 0 } }
      if (fijo && this.fase.lan === q || q.barrera && fijo) { q.vx = q.vz = 0; continue } if (!fijo && q.barrera && this.fase.tipo === 'juego') q.barrera = 0
      let tx = 0, tz = 0; const en = .86 + .14 * q.ene, con = b.due === q && !b.mano
      if (pausa) { if (!q.acc) { tx = q.vx * (1 - dt * 1.6); tz = q.vz * (1 - dt * 1.6) } } else if (fijo) { tx = tz = 0 } else if (q.sp > 0 && q.bl <= 0) { const dx = q.tx - q.x, dz = q.tz - q.z, D = hypot(dx, dz); if (D > .15) { let v = q.vm * q.sp * en * this.fac(q) * (con ? .9 + q.a.reg * .0005 : 1) * (q.reg > 0 ? 1.08 : 1); if (!q.ma) v = min(v, sqrt(2 * 5.2 * max(0, D - .1)) + .15); tx = dx / D * v; tz = dz / D * v } }
      if (q.fin) { const F = q.fin; if (this.t >= F.t1 || !con) q.fin = null; else if (this.t < F.tc) { const a = F.base - F.l * .5; tx = sin(a) * F.v * .8; tz = cos(a) * F.v * .8 } else { if (!F.ya) { F.ya = 1; F.ang = F.base + F.l * (F.tipo === 'recorte' ? 1.0 : .62); q.dvx = sin(F.ang) * q.vm * .92; q.dvz = cos(F.ang) * q.vm * .92; this.toque(q, .4) } const v = q.vm * .94; tx = sin(F.ang) * v; tz = cos(F.ang) * v } }
      if (con && !pausa && !fijo) [tx, tz] = this.sigueBalon(q, tx, tz)
      if (q.acc && !q.acc.raiz && q.bl > 0) { const k = 1 - dt * (q.acc.fr ?? 1.3); tx = q.vx * k; tz = q.vz * k } if (q.acc?.raiz) { tx = q.vx * .9; tz = q.vz * .9 } if (q.acc?.desliza) { tx = q.vx * .978; tz = q.vz * .978 }
      if (!q.gk && !pausa && !q.acc) for (const o of this.p) if (o !== q && o.eq === q.eq && !o.exp) { const dx = q.x - o.x, dz = q.z - o.z, D = dx * dx + dz * dz; if (D < 6 && D > .001 && b.due !== q && this.act[q.eq] !== q) { tx += dx / D * 1.8; tz += dz / D * 1.8 } }
      q.dvx = tx; q.dvz = tz; const w = this.acelera(q, q.vx, q.vz, tx, tz, dt); q.vx = w[0]; q.vz = w[1]
      q.x += q.vx * dt; q.z += q.vz * dt; q.x = lim(q.x, -LX - 4, LX + 4); q.z = lim(q.z, -LZ - 3, LZ + 3); const v = hypot(q.vx, q.vz)
      q.ene = lim(q.ene + (v > 6.4 ? -.011 : v < 3 ? .012 : .002) * dt * (150 / this.dur), .05, 1)
      // orientacion: gira con velocidad y aceleracion angular limitadas
      let f = q.f; const db = hypot(b.x - q.x, b.z - q.z), ab = atan2(b.x - q.x, b.z - q.z), vd = hypot(tx, tz); if (q.acc?.ang !== undefined) { const e = angd(q.f, q.acc.ang), m = q.acc.mar ?? .55; f = abs(e) > m ? q.f + e - sign(e) * m : q.f } else if (!q.acc || q.acc.corto) {
        if (v > .9 || vd > 1) f = v > .9 && (vd < 1 || hypot(tx - q.vx, tz - q.vz) < v) ? atan2(q.vx + tx * .35, q.vz + tz * .35) : atan2(tx, tz)
        if (!con && (v < 2.2 && vd < 2.2 && !(v > 1.1 && q.ma) || (q.gk && db < 40) || (v < 4.4 && vd < 4.6 && abs(angd(ab, f)) > .5 && db < 20 && !q.ma && (b.due ? b.due.eq !== q.eq : false)) || (v < 5 && abs(angd(ab, f)) > 1.9 && db < 24 && !q.ma))) f = ab
        if (q.fin && this.t < q.fin.t1) f = q.fin.ang }
      else if (q.acc.raiz) { q.w = 0; continue } else f = q.f
      q.fd = f; const er = angd(q.f, f), wm = 11 - min(5, v * .6), k = con || this.esU(q) ? 15 : 11; q.w += lim(er * k * k - 2 * k * q.w, -150, 150) * dt; q.w = lim(q.w, -wm, wm); q.f += q.w * dt
    }
    // choque entre cuerpos
    for (let i = 0; i < 22; i++) { const q = this.p[i]; if (q.exp || q.acc?.raiz) continue; for (let j = i + 1; j < 22; j++) { const o = this.p[j]; if (o.exp || o.acc?.raiz) continue; const dx = o.x - q.x, dz = o.z - q.z, D = hypot(dx, dz); if (D < .62 && D > .001) { const e = (.62 - D) / 2 / D; q.x -= dx * e; q.z -= dz * e; o.x += dx * e; o.z += dz * e } } }
  }
  /** Aceleracion humana: arranque que decae con la velocidad, frenada y cambio de direccion acotados. */
  acelera(q, vx, vz, tx, tz, dt) {
    const v = hypot(vx, vz), u = this.esU(q) ? 1.18 : 1, c = this.b.due === q ? .95 : 1, ag = (.86 + q.a.vel * .0018) * u * c * (q.reg > 0 ? 1.35 : 1), dx = tx - vx, dz = tz - vz; if (v < .5) { const l = hypot(dx, dz), m = 7.6 * ag * dt; return l > m ? [vx + dx / l * m, vz + dz / l * m] : [tx, tz] }
    const ux = vx / v, uz = vz / v, A = 8.6 * (1 - .66 * min(1, v / q.vm)) * ag, F = 10.2 * u, L = (9.4 - v * .16) * ag, al = lim(dx * ux + dz * uz, -F * dt, A * dt), la = lim(dx * uz - dz * ux, -L * dt, L * dt); return [vx + ux * al + uz * la, vz + uz * al - ux * la]
  }
  futuro(q, T) { let x = q.x, z = q.z, vx = q.vx, vz = q.vz; const n = max(1, Math.round(T / .06)), h = T / n; for (let i = 0; i < n; i++) { [vx, vz] = this.acelera(q, vx, vz, q.dvx, q.dvz, h); x += vx * h; z += vz * h } return [x, z, vx, vz] }
  /** Quien conduce corre detras de su balon: corrige la linea y lo alcanza si se le adelanta. */
  sigueBalon(q, tx, tz) {
    const b = this.b, v = hypot(tx, tz), ex = b.x - q.x, ez = b.z - q.z, D = hypot(ex, ez) || 1e-6; if (v < .3) { if (D > .75) { const k = min(3.2, (D - .5) * 4); return [ex / D * k, ez / D * k] } return [tx, tz] }
    if (D > 1.15) { const X = ex + b.vx * .22, Z = ez + b.vz * .22, l = hypot(X, Z) || 1, k = min(1, (D - 1.15) * 1.6), w = min(q.vm, max(v, hypot(b.vx, b.vz) + 1.2)); return [tx * (1 - k) + X / l * w * k, tz * (1 - k) + Z / l * w * k] } const ux = tx / v, uz = tz / v, pe = ex * uz - ez * ux, ad = ex * ux + ez * uz, k = lim(pe * 2.6, -v * .5 - .8, v * .5 + .8); let vv = v; if (ad > 1.5) vv = min(q.vm, v * 1.12); if (ad < .2) vv = v * .82; return [ux * vv + uz * k, uz * vv - ux * k]
  }
  /** Toque de conduccion: empuja el balon a donde el jugador lo alcanzara en el siguiente apoyo. */
  toque(q, T0) {
    const b = this.b, vd = hypot(q.dvx, q.dvz), v = hypot(q.vx, q.vz), lib = this.libre(q); let T = T0 ?? (vd < .6 ? .55 : vd < 3 ? .5 : vd < 5.6 ? .56 : lib > 6 ? .86 : lib > 3 ? .7 : .56), pie; const zs = this.zancada?.(q); if (zs && vd > 1) { let e = .24; for (const [t, s] of zs) if (t > .24 && abs(t - T) < e) { e = abs(t - T); T = t; pie = s } }
    const [px, pz, vx, vz] = this.futuro(q, T), vf = hypot(vx, vz), a = vd > .6 ? atan2(q.dvx, q.dvz) : q.f, l = vd < .6 ? .38 : .35 + .02 * vf, er = (100 - q.a.reg) * .0016 * (1 + v * .16), lt = (pie === undefined ? q.pie : pie ? 1 : -1) * -.1, X = px + sin(a) * l + cos(a) * lt + gau() * er, Z = pz + cos(a) * l - sin(a) * lt + gau() * er
    const D = hypot(X - b.x, Z - b.z), u = min(D / T + .75 * T, 13), k = D > .02 ? u / D : 0; b.vx = (X - b.x) * k; b.vz = (Z - b.z) * k; b.vr = 99; b.ef = 0; q.toq = T; q.ut = this.t; q.ges = vd > .6 ? { tipo: 'toque', th: this.t + T, x: X, y: RB, z: Z, dx: sin(a), dz: cos(a), pie } : null; if (u > 1.2) this.ev('toque', { q, v: u })
  }
  conduce(q, dt) {
    const b = this.b, v = hypot(b.vx, b.vz), D = hypot(b.x - q.x, b.z - q.z), vd = hypot(q.dvx, q.dvz)
    if (b.y > RB + .02 || abs(b.vy) > .3) { b.vy -= G * dt; b.y += b.vy * dt; if (b.y < RB) { b.y = RB; b.vy = b.vy < -1.6 ? -b.vy * .35 : 0 } } if (v > 0) { const nv = max(0, v - 1.5 * dt); b.vx *= nv / v; b.vz *= nv / v } b.x += b.vx * dt; b.z += b.vz * dt
    if (q.sig && this.t - q.ut > .17) { q.ges = q.sig; q.sig = null } q.toq -= dt; if (q.acc?.fn) return; const des = this.t - (q.ut || 0), gi = v > .5 && vd > .8 ? abs(angd(atan2(b.vx, b.vz), atan2(q.dvx, q.dvz))) : vd > .8 && v < .8 ? 9 : vd < .5 && v > 1.1 ? 9 : 0
    if (gi > .42 && des > .12 && q.toq > .085 && D < .8 && !(q.fin && this.t < q.fin.t1)) { q.toq = .08; const X = b.x + b.vx * .08, Z = b.z + b.vz * .08, a = vd > .5 ? atan2(q.dvx, q.dvz) : q.f; q.ges = { tipo: vd > .5 ? 'toque' : 'control', th: this.t + .08, x: X, y: RB, z: Z, dx: sin(a), dz: cos(a) } }
    if (q.toq <= 0) { if (D < .95) { if (vd > .5 || v > .5) this.toque(q); else q.toq = .1 } else if (D > 2.3) { b.due = null; b.vr = 0; q.ges = null; this.tTray = 0 } }
  }
  fisica(dt) {
    const b = this.b
    if (b.due) { const q = b.due; if (q.gk && this.enArea(q)) { b.x = q.x + sin(q.f) * .34; b.z = q.z + cos(q.f) * .34; b.y = 1.12; b.vx = q.vx; b.vz = q.vz; b.vy = 0; b.mano = true; return } b.mano = false; this.conduce(q, dt); return }
    b.mano = false; const n = 2, h = dt / n
    for (let i = 0; i < n; i++) {
      const v = hypot(b.vx, b.vz), px = b.x
      if (b.y > RB + .02 || abs(b.vy) > .5) { b.vy -= G * h; const dr = 1 - .0105 * hypot(v, b.vy) * h; if (v > .1) { const ex = b.vz / v * b.ef * h, ez = -b.vx / v * b.ef * h; b.vx += ex; b.vz += ez } b.vx *= dr; b.vz *= dr; b.vy *= dr } else if (v > 0) { const nv = max(0, v - (v > (b.vr || 0) ? 4.4 : .95 + .0095 * v * v) * h); b.vx *= nv / v; b.vz *= nv / v }
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h
      if (b.y < RB) { b.y = RB; if (abs(b.vy) > 1.2) { this.ev('bote', { v: abs(b.vy) }); b.vy *= -.55; b.vx *= .88; b.vz *= .88; b.ef *= .5 } else b.vy = 0 }
      const s = sign(b.x)
      if (b.dentro) { const f = LX + 1.9; if (abs(b.x) > f) { b.x = s * f; b.vx *= -.12; b.vz *= .4; b.vy *= .5 } if (abs(b.z) > GZ - .15) { b.z = sign(b.z) * (GZ - .15); b.vz *= -.15; b.vx *= .5 } if (b.y > GY - .1 && b.vy > 0) b.vy *= -.1; b.vx *= 1 - 1.5 * h; continue }
      // palos y travesano
      const poste = (cx, cy, cz, hor) => { const dx = b.x - cx, dy = hor ? b.y - cy : 0, dz = hor ? 0 : b.z - cz, D = hypot(dx, dy, dz), R = RB + .06; if (D < R && D > 1e-4) { const nx = dx / D, ny = dy / D, nz = dz / D, vn = b.vx * nx + b.vy * ny + b.vz * nz; if (vn < 0) { b.vx -= 1.62 * vn * nx; b.vy -= 1.62 * vn * ny; b.vz -= 1.62 * vn * nz; b.x = cx + nx * R; if (hor) b.y = cy + ny * R; else b.z = cz + nz * R; b.ef = 0; this.tTray = 0; this.ev('palo', {}); this.tiro = null } } }
      if (abs(abs(b.x) - LX) < .4) { if (b.y < GY + .1) for (const k of [-1, 1]) poste(s * LX, 0, k * (GZ + .06), false); if (abs(b.z) < GZ + .1) poste(s * LX, GY + .06, 0, true) }
    }
  }
  enArea(q) { return q.x * this.dir[q.eq] < -LX + 16.5 && abs(q.z) < 20.16 }
  toma(q) {
    const b = this.b; if (this.fuera && this.fuera.eq === q.eq && this.fuera.l.includes(q) && this.fase.tipo === 'juego') { this.stat[q.eq].off++; this.ev('offside', { q }); this.ev('silbato', { n: 1 }); this.fuera = null; this.parar({ tipo: 'libre', eq: 1 - q.eq, x: q.x, z: q.z }); return }
    if (b.ult && b.ult !== q) { if (b.ult.eq === q.eq) { this.stat[q.eq].bien++; b.asis = b.ult } else { b.asis = null; if (this.pasePara) this.ev('intercepta', { q }) } } b.due = q; b.ult = q; b.dentro = false; this.pasePara = null; this.fuera = null; { const l = this.libre(q), D = hypot(this.dir[q.eq] * LX - q.x, q.z), k = l < 1.7 || D < 15 ? rnd(.10, .26) : rnd(.4, 1.0) * (l > 4 ? 1.25 : 1); q.dec = k + (q.eq === this.usuario ? .15 : this.N.rea * .5) } this.tiro = null; q.fin = null; if (!q.gk || !this.enArea(q)) this.control(q)
    if (this.usuario === q.eq) { this.sel = q; const o = this.orden; if (o && !q.gk) { this.orden = null; this.rapido = true; this.ejecuta(q, o, hypot(o.mx, o.mz) > .2 ? atan2(o.mx, o.mz) : q.f, o); this.rapido = false } }
  }
  /** Primer control: amortigua y orienta hacia donde quiere salir. */
  control(q) {
    const b = this.b, I = this.inp, v = hypot(b.vx, b.vz), m = I ? hypot(I.mx, I.mz) : 0; if (this.esU(q) && m > .2) { const u = max(2.4, hypot(q.vx, q.vz)); q.dvx = I.mx / m * u; q.dvz = I.mz / m * u } if (b.y > .5) b.vy = min(b.vy * .2, -.4); const a = hypot(q.dvx, q.dvz) > .6 ? atan2(q.dvx, q.dvz) : q.f
    const g = { tipo: 'control', th: this.t + .01, x: b.x, y: min(b.y, .75), z: b.z, dx: sin(a), dz: cos(a), s: q.ges?.tipo === 'control' ? q.ges.s : undefined }; this.toque(q, .42 + min(.12, v * .006)); q.sig = q.ges; q.ges = g; q.ut = this.t
  }
  contacto(dt) {
    const b = this.b; if (this.fase.tipo !== 'juego') return
    if (b.due) { // disputa
      const o = b.due; if (o.gk && this.enArea(o)) return
      for (const q of this.riv(o.eq)) {
        const D = hypot(q.x - b.x, q.z - b.z)
        if (q.acc?.barre && q.acc.t > .08 && q.acc.t < .75) { const l = .5 + q.acc.t * 1.6, cx = q.x + sin(q.f) * l, cz = q.z + cos(q.f) * l, db = hypot(cx - b.x, cz - b.z), dq = hypot(cx - o.x, cz - o.z); if (db < .95 || dq < .75) { if (q.acc.tocado.has(o)) continue; q.acc.tocado.add(o); const atras = abs(angd(q.f, o.f)) < 1.0, limpio = db < .95 && random() < (atras ? .35 : .8) * (q.a.def / 80) && !(o.reg > 0 && random() < .6); if (limpio) { const a = q.f + rnd(-.6, .6); b.ult = q; b.due = null; b.asis = null; b.vx = sin(a) * 7; b.vz = cos(a) * 7; b.vy = 1; o.inm = .5; q.inm = .6; this.tTray = 0; this.ev('quite', { q, o }); if (random() < .4) this.derriba(o) } else if (dq < .95) { this.falta(q, o, atras); return } } continue }
        if (q.bl > 0 && !q.ent || q.qt > 0 && !(q.ent > 0)) continue
        if (D < (q.ent > 0 ? 1.4 : 1.12)) {
          const u = q === this.sel && q.eq === this.usuario, ia = q.eq === this.usuario || this.usuario < 0 ? 1 : this.N.qui, frente = abs(angd(o.f, atan2(q.x - o.x, q.z - o.z))) < 1.9; let p = (.29 + (q.a.def - o.a.reg) * .009) * (frente ? 1 : .42) * (q.ent > 0 ? 2.1 : u ? .75 : 1) * ia * (o.reg > 0 ? .12 : 1); if (o.eq === this.usuario && this.usuario >= 0) p *= 1 - .3 * this.N.ayu; const enF = q.ent > 0; q.qt = enF ? .5 : rnd(.45, .75); q.ent = 0; if (!enF) this.quita(q, .05)
          if (random() < p) { b.asis = null; b.ult = q; b.due = null; o.inm = .55; o.bl = max(o.bl, .28); o.eng = .4; if (o.acc?.fn) o.acc = null; this.ev('quite', { q, o }); if (random() < .62) this.toma(q); else { const a = q.f + rnd(-1, 1), w = abs(b.z) > 24 ? 4 : 0; b.vx = sin(a) * 6; b.vz = cos(a) * 6 + sign(b.z) * w; this.tTray = 0 } return } q.vx *= .45; q.vz *= .45; q.bl = max(q.bl, enF ? .4 : .2); if (random() < .04 + (enF ? .05 : 0) + (enF && !frente ? .14 : 0)) { this.falta(q, o, !frente); return }
        }
      } return
    }
    // balon suelto
    const v = hypot(b.vx, b.vz, b.vy); let m = null, md = 1e9
    for (const q of this.p) { if (q.exp || q.inm > 0 || q.bl > 0 && !q.ent || q.acc?.raiz && !q.acc.barre) continue; if (q.gk && (q.plan || this.enArea(q) && abs(b.vx) > 9)) continue; const D = hypot(q.x - b.x, q.z - b.z), R = b.y > 1.15 ? .8 : .72 + (q === this.pasePara ? .3 : this.pasePara && v > 9 ? -.24 + q.a.def * .0014 : 0) + (q.acc?.barre ? .9 : 0); if (D < R && b.y < 2.55 && D < md) { md = D; m = q } }
    if (!m) return; const q = m, d = this.dir[q.eq], miP = this.pasePara === q, dg = hypot(d * LX - q.x, q.z)
    if (q.gk) { if (this.enArea(q)) { this.accion(q, b.y > 1.2 ? 'atrapa' : 'recoge', 9, null); q.acc.hit = 9; q.bl = .5; this.toma(q); return } }
    if (b.y > 1.15) { // de cabeza o de pecho
      if (v > 26) { q.inm = .3; return } const rem = this.orden && q === this.sel && this.orden.b === 'tiro', ia = q !== this.sel || q.eq !== this.usuario
      if (b.y < 1.55 && !rem && (miP || dg > 20) && this.libre(q) > 2.4) { if (random() < .75) { b.y = .9; this.toma(q); return } }
      q.x += (b.x - q.x) * .5; q.z += (b.z - q.z) * .5; this.orden = null; const off = this.fuera?.eq === q.eq && this.fuera.l.includes(q); if (off) { this.toma(q); return } if (b.ult && b.ult.eq === q.eq) { b.asis = b.ult; if (b.ult !== q) this.stat[q.eq].bien++ } b.ult = q; q.f = rem || dg < 14 ? atan2(d * LX - q.x, -q.z) : q.f
      q.acc = { clip: 'cabezazo', t: 0, desde: .3, hit: 9, dur: 1 }; q.bl = .45; q.inm = .5
      if (rem || ia && dg < 13.5 && abs(q.z) < 11) this.remata(q, .4, this.orden?.mz || (this.usuario === q.eq ? this.inp.mz : 0), true); else { const t = this.buscaPase(q, atan2(d, -q.z * .02), 1.5, 24, 12), a = t ? atan2(t.x - q.x, t.z - q.z) : atan2(d, rnd(-.8, .8)), def = q.x * d < -28; this.suelta(a + gau() * .3, def ? 14 : 9, def ? 5 : 2.5); this.pasePara = t && !def ? t : null; this.ev('cabeza', { q }) } return
    }
    if (q.acc?.barre) { const a = q.f + rnd(-.5, .5); b.ult = q; b.vx = sin(a) * 9; b.vz = cos(a) * 9; q.inm = .7; this.tTray = 0; return }
    const ctl = 10 + q.a.reg * .13 + (miP ? 7 : 0); if ((v < ctl || miP && v < 28) && !(this.tiro && this.tiro.q.eq !== q.eq && v > 13)) { this.toma(q) } else { b.ult = q; q.inm = .45; const k = rnd(.2, .45); b.vx = -b.vx * k + gau() * 3; b.vz = b.vz * k + gau() * 4; b.vy = rnd(.5, 3); this.tTray = 0; this.pasePara = null; this.ev('rebote', { q }) ; if (this.tiro) this.tiro = null }
  }
  derriba(o) { const v = hypot(o.vx, o.vz); if (v > 1.2) o.f = atan2(o.vx, o.vz); o.acc = this.duracion ? { clip: v > 2.4 || random() < .5 ? 'caeFrente' : 'caeAtras', t: 0, hit: 9, raiz: true, sig: 'levanta', esc: lim(.7 + v * .12, .8, 1.5) } : { clip: 'derribo', t: 0, hit: 9, raiz: true }; o.ges = null; o.bl = 2.7 }
  falta(q, o, atras) {
    const d = this.dir[o.eq], s = o.eq; this.stat[q.eq].faltas++; this.derriba(o); let tar = null; const pen = o.x * d > LX - 16.5 && abs(o.z) < 20.16, barr = !!q.acc?.barre
    if (random() < (barr ? .42 : .1) + (atras ? .25 : 0) + (pen ? .2 : 0)) { const roja = barr && atras && random() < .14; if (roja || q.am) { tar = 'roja'; this.stat[q.eq].ro++; q.exp = true } else { tar = 'amarilla'; q.am = 1; this.stat[q.eq].am++ } }
    this.b.due = null; this.b.vx *= .3; this.b.vz *= .3; this.ev('silbato', { n: 1 }); this.ev('falta', { q, o, tar, pen }); if (q.exp && q === this.sel) this.sel = null
    this.parar(pen ? { tipo: 'penal', eq: s, x: d * (LX - 11), z: 0 } : { tipo: 'libre', eq: s, x: lim(o.x, -LX + 1, LX - 1), z: lim(o.z, -LZ + 1, LZ - 1) }, tar ? 3.2 : 2.1)
    if (q.exp) this.fueraJugador = q
  }
  // ---------- arqueros ----------
  vuela(g, dz, y, T) { const a = this.dir[g.eq] > 0 ? PI / 2 : -PI / 2, L = abs(dz); g.f = a; const esp = dz * (this.dir[g.eq] > 0 ? 1 : -1) > 0; /* +x local = izquierda del arquero */ g.acc = { clip: L < .75 ? y > 1.7 ? 'atajaAlto' : y < .6 ? 'recoge' : 'atrapa' : y < .75 ? 'atajaBajo' : 'ataja', t: 0, hit: 9, raiz: L >= .75, esp, esc: L < .75 ? 1 : lim(L / 2.2, .55, 1.35), vel: 1 }; const gol = { atajaAlto: .42, recoge: .22, atrapa: .16, atajaBajo: .38, ataja: .46 }[g.acc.clip]; g.acc.vel = lim(gol / max(.12, T), .8, 2.2); g.bl = L < .75 ? 1 : 1.9; g.vx = g.vz = 0; this.ev('vuelo', { g }) }
  arqueros(dt) {
    const b = this.b
    for (const s of [0, 1]) {
      const g = this.arq(s); if (g.exp) continue; const d = this.dir[s], gx = -d * LX, u = s === this.usuario
      if (g.plan) { const P = g.plan; if (b.due && b.due !== g) { g.plan = null } else if (this.t >= P.t - .02 || (b.x - g.x) * d < -.1 && !P.pen) { g.plan = null; if (P.par) { this.stat[s].atajadas++; const v = hypot(b.vx, b.vz); if (P.agarra && this.enArea(g)) { b.dentro = false; this.toma(g); g.bl = max(g.bl, .6); this.ev('ataja', { g, agarra: true, v }) } else { const l = sign(P.z - g.z || rnd(-1, 1)); const fu = abs(P.z) > 1.9 && random() < .55; b.x = fu ? b.x : g.x + d * .4; b.vx = fu ? -d * rnd(4, 9) : d * rnd(2, 7); b.vz = l * (fu ? rnd(9, 14) : rnd(4, 9)); if (fu) b.z = l * max(abs(b.z), 2.6); b.vy = rnd(1, 4) + (fu && P.y > 1.5 ? 4 : 0); b.ult = g; b.ef = 0; g.inm = .4; this.tTray = 0; this.ev('ataja', { g, v }); if (this.tanda) { this.resPenal(false); return } } this.tiro = null; if (this.tanda && b.due === g) { this.resPenal(false); return } } } continue }
      if (g === b.due || g.bl > 0) { if (g !== b.due) g.sp = 0; continue }
      // tiro hacia el arco
      const acerca = -b.vx * d; if (!b.due && acerca > 6 && !b.dentro) { const T = (b.x - gx) / b.vx * -1, Tg = (b.x - g.x) / -b.vx; if (T > 0 && T < 1.7) { const zc = b.z + b.vz * T + (b.ef * -(b.vx / (hypot(b.vx, b.vz) || 1))) * T * T / 2, yc = this.altBote(T); if (abs(zc) < GZ + .5 && yc < GY + .35) { const R = (u ? 1 : 1) * .2 * (this.usuario >= 0 && !u ? 1.6 - this.N.por * .6 : 1); g.vio ??= this.t; if (this.t - g.vio > R || Tg < .3) { const sk = (g.a.por / 84) * (this.usuario < 0 ? 1 : u ? this.N.porU : this.N.por), zg = b.z + b.vz * Tg + (b.ef * -(b.vx / (hypot(b.vx, b.vz) || 1))) * Tg * Tg / 2, dz = zg - g.z, al = (.95 + lim(Tg - .04, 0, .5) / .5 * 2.05) * sk, y = max(.1, this.altBote(Tg)); if (Tg < .55 || abs(dz) > 1.6) { const v = hypot(b.vx, b.vz), dif = abs(dz) + (y > 1.9 ? .35 : 0) + rnd(-.25, .4) + max(0, v - 24) * .05; this.vuela(g, lim(dz, -3.2, 3.2), y, Tg); g.plan = { t: this.t + Tg, z: zg, y, par: dif < al, agarra: dif < al * .5 && v < 23 && random() < .75 }; g.vio = null; continue } g.tx = g.x; g.tz = lim(zg, -3.3, 3.3); g.sp = .8; continue } continue } } } else if (acerca < 3) g.vio = null
      if (!b.due && this.act[s] === g) { const c = g.cT || this.corte(g); g.tx = c.x; g.tz = c.z; g.sp = 1; continue }
      const o = b.due; if (o && o.eq !== s && (o.x - gx) * d < 17 && abs(o.z) < 13) { let tapan = 0; for (const q of this.mios(s)) if (!q.gk && (q.x - gx) * d < (o.x - gx) * d && hypot(q.x - o.x, q.z - o.z) < 7) tapan++; const D = hypot(g.x - b.x, g.z - b.z); if (D < 1.25 && random() < 6 * dt * (g.a.por / 80) && !(o.reg > 0)) { this.accion(g, 'recoge', 9, null); g.bl = .7; o.inm = .8; if (o.acc?.fn) o.acc = null; this.toma(g); this.stat[s].atajadas++; this.ev('ataja', { g, agarra: true, v: 5 }); continue } if (!tapan || D < 7) { g.tx = b.x * .72 + gx * .28; g.tz = b.z * .72; g.sp = .95; continue } }
      const dx = b.x - gx, D = hypot(dx, b.z) || 1, sal = lim(D * .11, .7, b.x * d > 5 ? 11 : 4.6); g.tx = gx + dx / D * sal; g.tz = lim(b.z / D * sal * 1.05, -3.1, 3.1); const L = hypot(g.tx - g.x, g.tz - g.z); g.sp = lim(L / 4, 0, .75); g.ma = 0
    }
  }
  altBote(T) { let y = this.b.y, vy = this.b.vy, h = .03; for (let t = 0; t < T; t += h) { vy -= G * h; y += vy * h; if (y < RB) { y = RB; vy = abs(vy) > 1.2 ? -vy * .55 : 0 } } return y }
  // ---------- limites ----------
  limites() {
    const b = this.b; if (this.fase.tipo !== 'juego' || b.dentro) return; const s = sign(b.x)
    if (abs(b.x) > LX + RB) {
      const gol = abs(b.z) < GZ && b.y < GY + .05 && !(b.due && b.due.gk); if (gol) { b.dentro = true; b.due = null; this.gol(s); return }
      if (b.due?.gk) { b.due.x = lim(b.due.x, -LX + .5, LX - .5); b.x = b.due.x; return } if (this.tanda) { this.resPenal(false); return } const def = this.dir[0] === -s ? 0 : 1, ul = b.ult?.eq ?? 1 - def; if (this.tiro) this.ev('desvio', { q: this.tiro.q, cerca: abs(b.z) < GZ + 2 && b.y < 4 }); this.tiro = null; b.due = null
      if (ul === def) { this.stat[1 - def].corners++; this.ev('corner', { eq: 1 - def }); this.parar({ tipo: 'corner', eq: 1 - def, x: s * (LX - .2), z: sign(b.z || 1) * (LZ - .2) }) } else this.parar({ tipo: 'meta', eq: def, x: s * (LX - 5.5), z: sign(b.z || 1) * 5 })
    } else if (abs(b.z) > LZ + RB) { if (this.tanda) { this.resPenal(false); return } const ul = b.ult?.eq ?? 0; b.due = null; this.ev('lateral', { eq: 1 - ul }); this.parar({ tipo: 'lateral', eq: 1 - ul, x: lim(b.x, -LX + 1, LX - 1), z: sign(b.z) * LZ }, 1.1) }
    else if (this.tanda && this.fase.t > 4) this.resPenal(false)
  }
  gol(s) {
    if (this.tanda) { this.resPenal(true); return } const eq = this.dir[0] === s ? 0 : 1, q = this.b.ult, pro = q && q.eq !== eq, a = q ?? this.p[eq * 11 + 9]; let autor = a; if (pro && this.tiro) { autor = this.tiro.q } const enc = autor.eq !== eq
    this.goles[eq]++; const mi = Math.min(Math.ceil(this.reloj / 60), [0, 45, 90, 105, 120][this.tiempo]); this.goleadores.push({ eq, n: autor.n, m: mi, enc }); this.stat[eq].arco = max(this.stat[eq].arco, this.goles[eq])
    const as = this.b.asis && this.b.asis.eq === eq && this.b.asis !== autor && !enc ? this.b.asis : null; this.fase = { tipo: 'festejo', t: 0, eq, q: enc ? this.mios(eq)[9] ?? autor : autor, s, enc }; this.pasePara = null; for (const o of this.p) if (!o.gk) { o.acc = null; o.bl = 0 } this.ev('gol', { eq, q: autor, enc, as, min: mi })
  }
  festejo(dt) {
    const F = this.fase, q = F.q, cx = F.s * 46, cz = (q.z >= 0 ? 1 : -1) * 28.5
    if (F.t < 2.1) { q.tx = cx; q.tz = cz; q.sp = .86; q.ma = 0 } else { if (!F.hecho) { F.hecho = true; q.f = atan2(cam.x - q.x, cam.z - q.z); this.ev('festeja', { q }) } q.sp = 0 }
    let i = 0; for (const o of this.p) { if (o === q || o.exp) continue; if (o.eq === F.eq && !o.gk && i < 6) { const a = PI + (i - 2.5) * .5 + q.f, R = 2.6 + (i % 2) * .9; o.tx = q.x + sin(a) * R; o.tz = q.z + cos(a) * R; o.sp = F.t < .5 ? .2 : .9; o.ma = 0; i++; if (F.t > 3 && hypot(o.tx - o.x, o.tz - o.z) < 1.2 && !o.acc) { o.f = atan2(q.x - o.x, q.z - o.z); o.acc = { clip: 'saltos', t: rnd(.4), hit: 9, dur: 9 } } } else { o.sp = o.eq === F.eq ? 0 : .15; const t = this.base(o, false, 0, 0); o.tx = t[0]; o.tz = t[1]; if (o.eq !== F.eq && F.t > .4 && !o.lam) { o.lam = 1; if (o.id % 3 === 0) o.acc = { clip: 'lamento', t: 0, hit: 9 } } } }
    this.mover(dt); this.fisica(dt); if (F.t > 6.6) { for (const o of this.p) o.lam = 0; this.b.dentro = false; this.saque(1 - F.eq) }
  }
  saltaFestejo() { if (this.fase.tipo === 'festejo') this.fase.t = 99 }
  cambio(s, sale, entraK) { const q = this.p.find(o => o.eq === s && o.k === sale); if (!q || q.exp || this.cambios[s] >= 5) return null; const d = this.equipos[s].j[entraK], n = this.jugador(d, s, q.i, entraK); for (const c of ['k', 'd', 'n', 'dor', 'a', 'vm', 'pie']) q[c] = n[c]; q.ene = 1; q.am = 0; this.cambios[s]++; this.ev('cambio', { q }); return q }
  forma(s, f) { this.equipos[s].forma = f; for (const q of this.mios(s)) if (q.i) { [q.sx, q.sz] = FORMAS[f][q.i - 1] } }
}
export const cam = { x: 0, z: 60 }
const NADA = { mx: 0, mz: 0, sprint: false, pres: false, ev: [] }
function mejorLado(P, q, a) { let m = null, d = 9; for (const o of P.riv(q.eq)) { const D = hypot(o.x - q.x, o.z - q.z); if (D < d) { d = D; m = o } } if (!m) return 1; const px = m.x - q.x, pz = m.z - q.z; return (px * cos(a) - pz * sin(a)) > 0 ? -1 : 1 }
