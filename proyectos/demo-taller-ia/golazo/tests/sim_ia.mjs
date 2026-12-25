import { Partido, once } from '../js/partido.js'
import { readFileSync } from 'fs'
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads'
import { fileURLToPath } from 'url'
const D = JSON.parse(readFileSync(new URL('../assets/equipos.json', import.meta.url))), E = id => { const e = D.equipos.find(x => x.id === id), forma = '4-3-3'; return { n: e.n, j: e.j, forma, once: once(e.j, forma) } }
const pares = [['ESP', 'ARG'], ['PER', 'CHI'], ['BRA', 'FRA'], ['PER', 'ARG'], ['ENG-NLO', 'PER-CRL'], ['GER', 'POR']]
if (isMainThread) {
  const n = +process.argv[2] || 12, R = []; const ws = [0, 1, 2, 3].map(w => new Promise(ok => { const q = new Worker(fileURLToPath(import.meta.url), { workerData: { w, n } }); q.on('message', m => R.push(m)); q.on('error', e => { console.log('ERR', e.stack); ok() }); q.on('exit', ok) })); await Promise.all(ws)
  const m = f => (R.reduce((a, r) => a + f(r), 0) / R.length).toFixed(1); console.log('partidos', R.length, 'goles', m(r => r.g[0] + r.g[1]), 'tiros', m(r => r.s[0].tiros + r.s[1].tiros), 'arco', m(r => r.s[0].arco + r.s[1].arco), 'ataj', m(r => r.s[0].atajadas + r.s[1].atajadas), 'pases', m(r => r.s[0].pases + r.s[1].pases), '%', m(r => 100 * (r.s[0].bien + r.s[1].bien) / (r.s[0].pases + r.s[1].pases)), 'corners', m(r => r.s[0].corners + r.s[1].corners), 'faltas', m(r => r.s[0].faltas + r.s[1].faltas), 'am', m(r => r.s[0].am + r.s[1].am), 'ro', m(r => r.s[0].ro + r.s[1].ro), 'off', m(r => r.s[0].off + r.s[1].off), 'lat', m(r => r.ev.lateral || 0), 'pen', m(r => r.pen))
  console.log(R.map(r => r.r).join(' | ')); if (process.argv[3]) console.log(R.flatMap(r => r.log).slice(0, 30).join('\n'))
} else for (let k = workerData.w; k < workerData.n; k += 4) {
  const [a, b] = pares[k % pares.length], ev = {}, log = []; let ult = [], pen = 0; const P = new Partido({ equipos: [E(a), E(b)], usuario: -1, nivel: 2, dur: 150, ko: k % 2 === 0, ev: (t, d) => { ev[t] = (ev[t] || 0) + 1; if (t === 'falta' && d.pen) pen++; if (t !== 'bote') ult.push(t + (t === 'tiro' ? Math.round(d.d) : '')); ult = ult.slice(-8); if (t === 'gol') log.push(d.q.n + ' ' + d.enc + ' < ' + ult.join(',') + ` v=${Math.hypot(P.b.vx, P.b.vz).toFixed(0)} y=${P.b.y.toFixed(1)}`) } })
  let i = 0; while (!P.fin && i++ < 60 * 1500) { P.paso(1 / 60); if (!isFinite(P.b.x + P.p[3].x)) throw new Error('NaN ' + JSON.stringify(P.fase.tipo)) } parentPort.postMessage({ g: P.goles, s: P.stat, ev, log, pen, r: `${a} ${P.goles.join('-')} ${b}${P.ganaTanda !== undefined ? ' p' + P.ganaTanda : ''}` })
}
