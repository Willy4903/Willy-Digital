// Un usuario automatico de habilidad media juega contra la IA en cada dificultad.
import { Partido, once } from '../js/partido.js'
import { readFileSync } from 'fs'
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads'
import { fileURLToPath } from 'url'
const D = JSON.parse(readFileSync(new URL('../assets/equipos.json', import.meta.url))), E = id => { const e = D.equipos.find(x => x.id === id), forma = '4-3-3'; return { n: e.n, j: e.j, forma, once: once(e.j, forma) } }
if (isMainThread) {
  const niv = (process.argv[2] || '0,1,2,3,4').split(',').map(Number), n = +process.argv[3] || 4, T = []; for (const v of niv) for (let i = 0; i < n; i++) T.push(v); const R = []
  await Promise.all([0, 1, 2, 3].map(() => new Promise(ok => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: {} }); const sig = () => T.length ? w.postMessage(T.shift()) : w.terminate().then(ok); w.on('message', m => { R.push(m); sig() }); w.on('error', e => { console.log(e); ok() }); sig() })))
  for (const v of niv) { const r = R.filter(x => x.v === v), m = f => (r.reduce((a, x) => a + f(x), 0) / r.length).toFixed(1); console.log('nivel', v, 'GF', m(x => x.g[0]), 'GC', m(x => x.g[1]), 'tiros', m(x => x.s[0].tiros), m(x => x.s[1].tiros), 'arco', m(x => x.s[0].arco), m(x => x.s[1].arco), 'pos%', m(x => 100 * x.s[0].pos / (x.s[0].pos + x.s[1].pos)), 'pase%', m(x => 100 * x.s[0].bien / x.s[0].pases), 'corner', m(x => x.s[0].corners + x.s[1].corners), 'lat', m(x => x.ev.lateral || 0), 'faltas', m(x => x.s[0].faltas), m(x => x.s[1].faltas), r.map(x => x.g.join('-')).join(' ')) }
} else parentPort.on('message', v => {
  const ev = {}, P = new Partido({ equipos: [E('PER'), E('CHI')], usuario: 0, nivel: v, dur: 150, ev: t => { ev[t] = (ev[t] || 0) + 1 } }), I = { mx: 0, mz: 0, sprint: false, pres: false, ev: [] }; let tD = 0, i = 0
  while (!P.fin && i++ < 60 * 900) {
    const q = P.sel, b = P.b, d = P.dir[0]; tD -= 1 / 60
    if (q && b.due === q && P.fase.tipo === 'juego') { I.pres = false; if (tD <= 0) { tD = .28; const X = 52.5 * d - q.x, D2 = Math.hypot(X, q.z), l = P.libre(q); let a = Math.atan2(X, -q.z * (Math.abs(X) < 25 ? 1 : .2)); if (D2 < 19 && Math.random() < .55) I.ev.push({ b: 'tiro', q: .3 + Math.random() * .4 }), I.mz = Math.random() < .5 ? -.9 : .9; else if (l < 2.6 && Math.random() < .6) { I.ev.push({ b: Math.random() < .25 ? 'prof' : 'pase', q: .3 }); a += (Math.random() - .5) * 1.8; I.mx = Math.sin(a); I.mz = Math.cos(a) } else { a += (Math.random() - .5) * .8; I.mx = Math.sin(a); I.mz = Math.cos(a) } I.sprint = l > 3 } }
    else if (q) { const a = Math.atan2(b.x - q.x, b.z - q.z); I.mx = Math.sin(a); I.mz = Math.cos(a); I.sprint = true; I.pres = true; if (tD <= 0) { tD = .7; if (Math.hypot(b.x - q.x, b.z - q.z) < 1.8 && Math.random() < .5) I.ev.push({ b: 'pase', q: 0 }) } }
    if (!['juego', 'pausa', 'festejo'].includes(P.fase.tipo) && P.fase.eq === 0 && P.fase.t > .8 && !P.fase.pateo) I.ev.push({ b: P.fase.tipo === 'corner' ? 'centro' : P.fase.tipo === 'penal' || P.fase.directo ? 'tiro' : 'pase', q: .5 }); P.paso(1 / 60, I)
  } parentPort.postMessage({ v, g: P.goles, s: P.stat, ev })
})
