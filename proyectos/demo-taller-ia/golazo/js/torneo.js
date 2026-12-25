// Torneos: ligas, copas con grupos y eliminatorias. Todo es JSON serializable para guardarse.
const rnd = Math.random, mezc = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]] } return a }
export const RONDAS = { 32: 'Dieciseisavos', 16: 'Octavos de final', 8: 'Cuartos de final', 4: 'Semifinal', 2: 'Final' }
export function definiciones(D) {
  const E = D.equipos, por = l => E.filter(e => e.l === l).sort((a, b) => b.f - a.f).map(e => e.id), sel = c => E.filter(e => e.l === 'SEL' && c.includes(e.c)).sort((a, b) => b.f - a.f).map(e => e.id)
  const N = sel('N').filter(i => ['USA', 'MEX', 'CAN', 'PAN', 'CRC', 'JAM'].includes(i)), B = por('BRA'), A = por('ARG'), P = por('PER'), S = por('SUD'), I = por('ENG'), H = por('ESP'), T = por('ITA'), G = por('GER'), F = por('FRA'), U = por('EUR').filter(i => !/MIA|RIA|RIZ/.test(i))
  const ot = por('EUR').filter(i => /MIA|RIA|RIZ/.test(i))
  return [
    { k: 'mundial', n: 'Copa del Mundo', d: '48 selecciones, 12 grupos', tipo: 'copa', pool: D.mundial, eleg: sel('SNEAO'), col: ['#0f5fa8', '#e8c65a'] },
    { k: 'america', n: 'Copa América', d: '16 selecciones, 4 grupos', tipo: 'copa', pool: [...sel('S'), ...N], eleg: [...sel('S'), ...N], col: ['#c8102e', '#ffffff'] },
    { k: 'euro', n: 'Eurocopa', d: '16 selecciones, 4 grupos', tipo: 'copa', pool: sel('E').slice(0, 16), eleg: sel('E'), col: ['#233f8f', '#ffcf3a'] },
    { k: 'libertadores', n: 'Copa Libertadores', d: '32 clubes de Sudamérica', tipo: 'copa', pool: [...B.slice(0, 6), ...A.slice(0, 6), ...P.slice(0, 4), ...S], eleg: [...P, ...B, ...A, ...S], col: ['#14284b', '#e8b93a'] },
    { k: 'sudamericana', n: 'Copa Sudamericana', d: '16 clubes de Sudamérica', tipo: 'copa', pool: [...B.slice(6), ...A.slice(6), ...P.slice(4, 12)], eleg: [...P, ...B, ...A, ...S], col: ['#0b6b4f', '#f2f2f2'] },
    { k: 'campeones', n: 'Liga de Campeones', d: '32 clubes de Europa', tipo: 'copa', pool: [...I.slice(0, 6), ...H.slice(0, 6), ...T.slice(0, 5), ...G.slice(0, 4), ...F.slice(0, 4), ...U], eleg: [...I, ...H, ...T, ...G, ...F, ...U], col: ['#1b1464', '#8fd3ff'] },
    { k: 'clubes', n: 'Mundial de Clubes', d: '32 clubes del mundo', tipo: 'copa', pool: [...I.slice(0, 3), ...H.slice(0, 3), ...T.slice(0, 3), ...G.slice(0, 3), ...F.slice(0, 2), ...U.slice(0, 3), ...B.slice(0, 4), ...A.slice(0, 3), ...P.slice(0, 2), ...S.slice(0, 3), ...ot], eleg: E.filter(e => e.l !== 'SEL').map(e => e.id), col: ['#111827', '#f0c24b'] },
    ...D.ligas.filter(l => !['SUD', 'EUR'].includes(l.k)).map(l => ({ k: 'liga-' + l.k, n: l.n, d: l.k === 'PER' ? '18 clubes, 17 fechas' : '10 clubes, 18 fechas', tipo: 'liga', pool: por(l.k), eleg: por(l.k), vuelta: l.k !== 'PER', col: { PER: ['#c8102e', '#fff'], ENG: ['#3d195b', '#00e08a'], ESP: ['#d3222a', '#ffc72c'], ITA: ['#0a4f9e', '#7fd4ff'], GER: ['#1a1a1a', '#d20515'], FRA: ['#0a2140', '#d8e04a'], BRA: ['#0a7a3b', '#ffdf00'], ARG: ['#5fa9dd', '#fff'] }[l.k] })),
  ]
}
function rueda(ids, vuelta) { const t = [...ids], n = t.length, f = []; for (let r = 0; r < n - 1; r++) { const j = []; for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; j.push(r % 2 ? { a: b, b: a } : { a, b }) } f.push(j); t.splice(1, 0, t.pop()) } return vuelta ? [...f, ...f.map(j => j.map(p => ({ a: p.b, b: p.a })))] : f }
export function crear(def, mio, D) {
  let ids = [...def.pool]; const E = i => D.equipos.find(e => e.id === i); if (!ids.includes(mio)) { const yo = E(mio), c = ids.filter(i => def.k === 'mundial' ? E(i).c === yo.c : E(i).l === yo.l), out = (c.length ? c : ids).reduce((a, i) => E(i).f < E(a).f ? i : a); ids[ids.indexOf(out)] = mio }
  const T = { v: 1, k: def.k, n: def.n, tipo: def.tipo, col: def.col, mio, ids, fechas: [], act: 0, gol: {}, fin: false }
  if (def.tipo === 'liga') { T.fechas = rueda(mezc(ids), def.vuelta).map((j, i) => ({ n: 'Fecha ' + (i + 1), j })); return T }
  const ng = ids.length / 4, orden = ids.sort((a, b) => E(b).f - E(a).f + (rnd() - .5) * 2), bom = [0, 1, 2, 3].map(k => mezc(orden.slice(k * ng, (k + 1) * ng))); T.grupos = Array.from({ length: ng }, (_, g) => bom.map(b => b[g]))
  const R = T.grupos.map(g => rueda(g, false)); for (let f = 0; f < 3; f++) T.fechas.push({ n: 'Grupos · fecha ' + (f + 1), j: R.flatMap((r, g) => r[f].map(p => ({ ...p, g }))) }); return T
}
export function tabla(T, ids) {
  const t = Object.fromEntries(ids.map(i => [i, { id: i, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 }])); for (const f of T.fechas) for (const m of f.j) { if (m.ga === undefined || m.ko || !t[m.a] || !t[m.b]) continue; const A = t[m.a], B = t[m.b]; A.pj++; B.pj++; A.gf += m.ga; A.gc += m.gb; B.gf += m.gb; B.gc += m.ga; if (m.ga > m.gb) { A.g++; B.p++; A.pts += 3 } else if (m.ga < m.gb) { B.g++; A.p++; B.pts += 3 } else { A.e++; B.e++; A.pts++; B.pts++ } }
  return Object.values(t).sort((a, b) => b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf)
}
const poi = l => { let k = 0, p = Math.exp(-l), s = p, u = rnd(); while (u > s && k < 9) { k++; p *= l / k; s += p } return k }
function simula(m, D, T) {
  const E = i => D.equipos.find(e => e.id === i), A = E(m.a), B = E(m.b), d = (A.f - B.f) / 9; m.ga = poi(Math.max(.25, 1.35 + d * .75)); m.gb = poi(Math.max(.2, 1.15 - d * .7)); if (m.ko && m.ga === m.gb) { m.pa = 3 + (rnd() * 3 | 0); m.pb = m.pa + (rnd() < .5 + d * .1 ? -1 : 1) }
  for (const [e, g] of [[A, m.ga], [B, m.gb]]) for (let i = 0; i < g; i++) { const c = e.j.filter(j => j[1] !== 'PO').map(j => [j[0], { DC: 9, DE: 6, EI: 5, ED: 5, MC: 2 }[j[1]] ?? .6]), s = c.reduce((a, x) => a + x[1], 0); let u = rnd() * s; const q = c.find(x => (u -= x[1]) <= 0) || c[0]; anota(T, q[0], e.id) }
}
const anota = (T, n, id) => { const k = n + '|' + id; T.gol[k] = (T.gol[k] || 0) + 1 }
export const gana = m => m.ga > m.gb || (m.ga === m.gb && (m.pa ?? 0) > (m.pb ?? 0)) ? m.a : m.b
export const proximo = T => { if (T.fin) return null; const f = T.fechas[T.act]; return f?.j.find(m => (m.a === T.mio || m.b === T.mio) && m.ga === undefined) || null }
export const jugadas = T => T.fechas.slice(0, T.act)
/** Registra el resultado del usuario (o null si solo se simula), simula el resto y avanza. */
export function avanza(T, D, res) {
  const f = T.fechas[T.act], mio = f.j.find(m => m.a === T.mio || m.b === T.mio); if (mio && res) { Object.assign(mio, res.m); for (const g of res.goles || []) if (!g.enc) anota(T, g.n, g.eq ? mio.b : mio.a) } for (const m of f.j) if (m.ga === undefined) simula(m, D, T); T.act++
  if (T.act < T.fechas.length) return
  if (T.tipo === 'liga') { T.fin = true; T.campeon = tabla(T, T.ids)[0].id; return }
  let v; if (T.act === 3) { const pos = T.grupos.map(g => tabla(T, g)), pri = pos.map(t => t[0].id), seg = pos.map(t => t[1].id); let cl; if (T.ids.length === 48) { const ter = pos.map(t => t[2]).sort((a, b) => b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf).slice(0, 8).map(x => x.id); const otros = mezc([...ter, ...seg.slice(0, 8)]), r = []; pri.forEach((p, i) => r.push([p, otros[i]])); const q = [...otros.slice(12), ...seg.slice(8)]; for (let i = 0; i < 4; i++) r.push([q[i], q[7 - i]]); cl = mezc(r) } else { cl = []; for (let i = 0; i < pri.length; i += 2) cl.push([pri[i], seg[i + 1]]); for (let i = 0; i < pri.length; i += 2) cl.push([pri[i + 1], seg[i]]) } v = cl } else { const w = f.j.map(gana); if (w.length === 1) { T.fin = true; T.campeon = w[0]; T.sub = f.j[0].a === w[0] ? f.j[0].b : f.j[0].a; return } v = []; for (let i = 0; i < w.length; i += 2) v.push([w[i], w[i + 1]]) }
  T.fechas.push({ n: RONDAS[v.length * 2], ko: true, j: v.map(([a, b]) => ({ a, b, ko: true })) })
}
export const vivo = T => !T.fin && (T.act < 3 && T.tipo === 'copa' || T.tipo === 'liga' || T.fechas[T.act]?.j.some(m => m.a === T.mio || m.b === T.mio))
export const goleadores = T => Object.entries(T.gol).map(([k, g]) => ({ n: k.split('|')[0], id: k.split('|')[1], g })).sort((a, b) => b.g - a.g)
