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
