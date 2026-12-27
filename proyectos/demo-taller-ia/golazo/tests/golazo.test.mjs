// node --test golazo/tests/golazo.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Partido, once, FORMAS } from '../js/partido.js'
import * as To from '../js/torneo.js'
const D = JSON.parse(readFileSync(new URL('../assets/equipos.json', import.meta.url))), E = id => D.equipos.find(e => e.id === id)
const eq = (id, forma = '4-3-3') => { const e = E(id); return { n: e.n, j: e.j, forma, once: once(e.j, forma) } }

test('planteles: ids unicos, dorsales sin repetir y un once valido en cada formacion', () => {
  assert.equal(new Set(D.equipos.map(e => e.id)).size, D.equipos.length); assert.equal(D.mundial.length, 48)
  for (const e of D.equipos) { assert.ok(e.j.length >= 16, e.n); assert.equal(new Set(e.j.map(j => j[2])).size, e.j.length, 'dorsal repetido en ' + e.n); for (const f in FORMAS) { const o = once(e.j, f); assert.equal(new Set(o).size, 11, e.n + ' ' + f); assert.equal(e.j[o[0]][1], 'PO', e.n); assert.ok(o.slice(1).every(i => e.j[i] && e.j[i][1] !== 'PO'), e.n) } }
})
test('torneos: todos terminan con campeon para cualquier equipo elegible', () => {
  for (const d of To.definiciones(D)) for (const mio of [d.eleg[0], d.eleg.at(-1)]) { const T = To.crear(d, mio, D); assert.ok(T.ids.includes(mio)); assert.equal(new Set(T.ids).size, T.ids.length); let n = 0; while (!T.fin && n++ < 60) To.avanza(T, D, null); assert.ok(T.fin && T.campeon, d.k); JSON.parse(JSON.stringify(T)) }
})
test('torneos: el resultado del usuario se respeta y los penales definen al ganador', () => {
  const d = To.definiciones(D).find(x => x.k === 'america'), T = To.crear(d, 'PER', D); const m = To.proximo(T); To.avanza(T, D, { m: { ga: 7, gb: 6 }, goles: [{ n: 'X', eq: 0 }] }); assert.deepEqual([m.ga, m.gb], [7, 6]); assert.equal(To.gana({ a: 'A', b: 'B', ga: 1, gb: 1, pa: 4, pb: 3 }), 'A')
})
test('motor: un partido eliminatorio completo termina con ganador y sin valores invalidos', () => {
  let max = 0; for (let k = 0; k < 2; k++) { const P = new Partido({ equipos: [eq('PER'), eq('ARG', '4-4-2')], usuario: -1, nivel: 2, dur: 60, ko: true }); let i = 0; while (!P.fin && i++ < 60 * 900) { P.paso(1 / 60); if (i % 20 === 0) for (const q of P.p) assert.ok(Number.isFinite(q.x + q.z + q.f)); assert.ok(Number.isFinite(P.b.x + P.b.y + P.b.z)) } assert.ok(P.fin); assert.ok(P.goles[0] !== P.goles[1] || P.ganaTanda !== undefined); max = Math.max(max, i) }
})
test('motor: gol del usuario, saque del rival y cambios', () => {
  const ev = [], P = new Partido({ equipos: [eq('PER'), eq('CHI')], usuario: 0, nivel: 0, dur: 150, ev: (t, d) => ev.push([t, d]) }), I = { mx: 0, mz: 0, sprint: false, pres: false, ev: [] }, q = P.p[9]
  P.fase = { tipo: 'juego', t: 0 }; P.b.due = P.b.ult = P.sel = q; P.colocar(q, 47, 0, Math.PI / 2); P.b.x = 47.5; P.colocar(P.p[11], 40, 20); for (const o of P.p.slice(12)) P.colocar(o, -20, o.i * 2); I.ev.push({ b: 'tiro', q: .3 }); for (let i = 0; i < 90 && !P.goles[0]; i++) P.paso(1 / 60, I); assert.equal(P.goles[0], 1); assert.ok(ev.some(e => e[0] === 'gol'))
  P.saltaFestejo(); P.paso(1 / 60, I); assert.equal(P.fase.tipo, 'saque'); assert.equal(P.fase.eq, 1)
  const fuera = P.p[9].k, entra = P.equipos[0].j.findIndex((j, i) => j[1] !== 'PO' && !P.p.slice(0, 11).some(x => x.k === i)); assert.ok(P.cambio(0, fuera, entra)); assert.equal(P.p[9].n, P.equipos[0].j[entra][0]); assert.equal(P.cambios[0], 1)
})
test('motor: el adelantado se sanciona', () => {
  const ev = [], P = new Partido({ equipos: [eq('PER'), eq('CHI')], usuario: -1, nivel: 2, dur: 150, ev: t => ev.push(t) }), a = P.p[8], b = P.p[9]; P.fase = { tipo: 'juego', t: 0 }; for (const o of P.p.slice(12)) P.colocar(o, 5, o.i * 3 - 18); P.colocar(a, 10, 0); P.colocar(b, 30, 0); P.b.due = P.b.ult = a; P.b.x = 10; P.b.z = 0; P.pasa(a, b, .4); P.toma(b); assert.ok(ev.includes('offside')); assert.equal(P.fase.sig.eq, 1)
})
test('motor: la tanda de penales con usuario termina, con goles y atajadas de ambos lados', () => {
  let g = 0, n = 0; for (let k = 0; k < 12; k++) { const P = new Partido({ equipos: [eq('PER'), eq('CHI')], usuario: 0, nivel: 1, dur: 150 }), I = { mx: 0, mz: 0, sprint: false, pres: false, ev: [] }; P.iniTanda(); let i = 0; while (!P.fin && i++ < 60 * 200) { I.mz = k % 2 ? 1 : -1; if (P.fase.tipo === 'penal' && P.fase.eq === 0 && P.fase.t > .6 && !P.fase.pateo) I.ev.push({ b: 'tiro', q: .5 }); P.paso(1 / 60, I) } assert.ok(P.fin); assert.ok(P.ganaTanda === 0 || P.ganaTanda === 1); for (const t of P.tanda.g) for (const x of t) { n++; g += x } }
  assert.ok(g / n > .45 && g / n < .95, 'conversion ' + g / n)
})

// ---------- movimiento y contacto con el balon ----------
const quieto = { mx: 0, mz: 0, sprint: false, pres: false, ev: [] }
test('movimiento: giros, aceleraciones y velocidad dentro de lo humano', () => {
  const P = new Partido({ equipos: [eq('BRA'), eq('ARG')], usuario: -1, nivel: 2, dur: 60, ev() { } }), ac = [], gi = []; let ant = null, vmax = 0
  for (let i = 0; i < 60 * 55 && !P.fin; i++) { P.paso(1 / 60, { ...quieto, ev: [] }); const juego = P.fase.tipo === 'juego'; const s = P.p.map(q => [q.vx, q.vz, q.f, q.acc?.raiz || q.exp ? 1 : 0]); if (juego && ant) s.forEach((a, k) => { const b = ant[k]; if (a[3] || b[3]) return; vmax = Math.max(vmax, Math.hypot(a[0], a[1])); ac.push(Math.hypot(a[0] - b[0], a[1] - b[1]) * 60); let d = Math.abs(a[2] - b[2]) % (2 * Math.PI); gi.push(Math.min(d, 2 * Math.PI - d) * 60) }); ant = juego ? s : null }
  const per = (a, p) => a.sort((x, y) => x - y)[a.length * p | 0]; assert.ok(ac.length > 20000); assert.ok(vmax < 11, 'velocidad ' + vmax); assert.ok(per(ac, .995) < 16, 'aceleracion ' + per(ac, .995)); assert.ok(per(gi, .999) < 12, 'giro ' + per(gi, .999))
})
test('conduccion: el balon rueda libre entre toques, no salta y no se pierde al recortar', () => {
  const toques = [], P = new Partido({ equipos: [eq('PER'), eq('BRA')], usuario: 0, nivel: 0, dur: 300, ev: (t, d) => t === 'toque' && toques.push(d) }), q = P.p[9], b = P.b; P.fase = { tipo: 'juego', t: 0 }; for (const o of P.p) if (o !== q) P.colocar(o, o.eq ? 45 : -45, o.i * 5 - 28); P.colocar(q, -20, 0, Math.PI / 2); b.x = -19.6; b.z = 0; P.toma(q); P.sel = q; let n = 0
  for (let i = 0; i < 60 * 5; i++) { const t = i / 60, I = { ...quieto, ev: [], mx: t < 2 || t > 3.4 ? 1 : 0, mz: t >= 2 && t <= 3.4 ? 1 : 0, sprint: t > 3.6 }, x = b.x, z = b.z; P.paso(1 / 60, I); assert.ok(Math.hypot(b.x - x, b.z - z) * 60 < 16, 'el balon salto'); if (b.due === q) { n++; assert.ok(Math.hypot(b.x - q.x, b.z - q.z) < 2.4, 'balon lejos') } }
  assert.ok(n > 60 * 4.6, 'conservo el balon ' + n); assert.ok(toques.length >= 6 && toques.length <= 22, 'toques ' + toques.length); assert.ok(q.z > 4, 'recorto hacia la banda')
})
test('pases: la velocidad elegida llega con la fuerza pedida', () => { for (const D of [8, 15, 25, 34]) for (const vf of [6, 9]) { const [t, v] = Partido.rueda(Partido.V(D, vf), D); assert.ok(Math.abs(v - vf) < .6, `${D} m: ${v}`); assert.ok(t > .4 && t < 4.2) } })
test('animacion: pies de apoyo fijos y pie en la pelota al tocarla', async () => {
  const lee = f => readFileSync(new URL('../assets/' + f, import.meta.url)), b64 = s => { const b = Buffer.from(s, 'base64'); return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }, { clips } = await import('../js/anim.js'), M = await import('../js/mov.js'), J = JSON.parse(lee('anim.json')), C = JSON.parse(lee('cuerpo.json')), mv = Buffer.from(JSON.parse(lee('mov.json')), 'base64')
  for (const k in J) { const c = J[k]; clips[k] = { ...c, q: b64(c.q), r: b64(c.r), dur: (c.n - 1) / c.fps } } const kp = b64(C.kit.pos); let suelo = 0; for (let i = 1; i < kp.length; i += 3) suelo = Math.min(suelo, kp[i] / 16000); M.cargarMov({ joints: C.joints, parent: C.parent, tails: C.tails, suelo }, mv.buffer.slice(mv.byteOffset, mv.byteOffset + mv.length), JSON.parse(lee('ciclos.json'))); assert.ok(M.base.N > 6000)
  const pend = [], P = new Partido({ equipos: [eq('ESP'), eq('GER')], usuario: -1, nivel: 2, dur: 60, ev: (t, d) => t === 'toque' && pend.push(d.q) }), nada = { set() { } }, figs = P.p.map(q => ({ q, est: M.nuevoEstado(), esc: 1, huesos: C.bones.map(() => ({ quaternion: nada, position: nada })), grupo: { position: nada, rotation: nada } })); P.duracion = n => clips[n]?.dur; P.zancada = q => M.zancada(figs[q.id]); P.pateo = M.pateo; P.raizFin = a => { const c = clips[a.clip], i = (c.n - 1) * 3; return [c.r[i] / 1000, c.r[i + 2] / 1000] }
  const m = { get t() { return P.t }, bal: P.b }, des = [], con = [], punta = (E, h) => { const c = Math.cos(E.f), s = Math.sin(E.f), x = E.P[h * 3], z = E.P[h * 3 + 2]; return [E.X + x * c + z * s, E.P[h * 3 + 1] - suelo, E.Z - x * s + z * c] }; let ant = null
  for (let i = 0; i < 60 * 90 && (i < 60 * 22 || des.length <= 6000 || con.length < 6) && !P.fin; i++) {   // un partido puede cortarse temprano: sigue hasta juntar muestras
 P.paso(1 / 60, { ...quieto, ev: [] }); for (const f of figs) if (!f.q.exp) M.anima(f, f.q, 1 / 60, m); for (const q of pend.splice(0)) { const E = figs[q.id].est; con.push(Math.min(...[17, 21].map(h => { const p = punta(E, h); return Math.hypot(p[0] - P.b.x, p[1] - P.b.y, p[2] - P.b.z) }))) }
    const s = figs.map(f => [17, 21].map((h, k) => [...punta(f.est, h), f.est.L[k].on])); if (ant && P.fase.tipo === 'juego') s.forEach((a, k) => a.forEach((x, j) => { const o = ant[k][j]; assert.ok(Number.isFinite(x[0] + x[1] + x[2])); if (x[3] && o[3]) des.push(Math.hypot(x[0] - o[0], x[2] - o[2]) * 60) })); ant = P.fase.tipo === 'juego' ? s : null }
  const med = a => a.sort((x, y) => x - y)[a.length >> 1]; assert.ok(des.length > 5000); assert.ok(med(des) < .12, 'deslizamiento ' + med(des)); assert.ok(con.length > 3 && med(con) < .4, 'contacto ' + med(con) + ' en ' + con.length)
})
test('carrera: cadencia y zancada humanas, y pie de apoyo quieto a toda velocidad', async () => {
  const M = await import('../js/mov.js'), nada = { set() { } }   // la base ya la cargo la prueba anterior
  for (const [v, a, b] of [[1.4, 1.5, 2.1], [3, 2.3, 3], [5.5, 2.8, 3.5], [7.5, 3.4, 4.2], [9.2, 4, 4.8]]) {
    const f = { est: M.nuevoEstado(), esc: 1, huesos: Array.from({ length: 22 }, () => ({ quaternion: nada, position: nada })), grupo: { position: nada, rotation: nada } }, q = { x: 0, z: 0, vx: 0, vz: v, f: 0, ene: 1 }, des = []; let pasos = 0, ant = null, sube = [0, 0]
    for (let i = 0; i < 600; i++) { q.z += v / 60; M.anima(f, q, 1 / 60, { t: i / 60, bal: null, animo: () => 0 }); const E = f.est, s = [17, 21].map((h, k) => [E.Z + E.P[h * 3 + 2], E.P[h * 3 + 2], E.L[k].on]); if (ant && i > 60) s.forEach((x, k) => { const d = x[1] - ant[k][1]; if (d <= 0 && sube[k]) pasos++; sube[k] = d > 0; if (x[2] && ant[k][2]) des.push(Math.abs(x[0] - ant[k][0]) * 60) }); ant = s }
    const c = pasos / 9; assert.ok(c > a && c < b, `${v} m/s: ${c.toFixed(2)} pasos por segundo`); des.sort((x, y) => x - y); assert.ok(des[des.length * .8 | 0] < .15, `${v} m/s: desliza ${des[des.length * .8 | 0]}`)
  }
})
test('captura: ningun clip corre acelerado (nadie cae mas rapido que la gravedad)', async () => {
  const { base: B } = await import('../js/mov.js'); for (let c = 0; c < B.noms.length; c++) { const y = [], a = []; let v = 0; for (let i = 0; i < B.N; i++) if (B.CL[i] === c) { y.push(B.PO[i * 3 + 1]); v += Math.hypot(B.LV[i * 2], B.LV[i * 2 + 1]) } if (v / y.length < 2.5) continue; for (let i = 1; i < y.length - 1; i++) a.push((y[i + 1] - 2 * y[i] + y[i - 1]) * B.fps ** 2); a.sort((x, z) => x - z); assert.ok(a[a.length * .1 | 0] > -25, B.noms[c] + ' cae a ' + a[a.length * .1 | 0]) }
})
test('rostros: cada estrella tiene corte valido y rasgos dentro de rango', async () => {
  const { CORTES, BASE } = await import('../js/pelo.js'); for (const n in D.estrellas) { const e = D.estrellas[n]; assert.ok(CORTES[e.corte], n + ': ' + e.corte); for (const k in e.pelo) assert.ok(k in BASE, n + ': ' + k); for (const k in e.m) assert.ok(Math.abs(e.m[k]) <= 1.2, `${n} ${k} ${e.m[k]}`) }
})
