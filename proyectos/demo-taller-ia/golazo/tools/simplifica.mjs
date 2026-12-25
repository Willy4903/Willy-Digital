import { readFileSync, writeFileSync } from 'fs'
import { createRequire } from 'module'
const { MeshoptSimplifier: M } = createRequire(process.env.NODE_PATH + '/')('meshoptimizer/simplifier'); await M.ready
const d = JSON.parse(readFileSync(process.argv[2])), P = new Float32Array(d.p.flat())
const uv = new Float32Array(d.uv.flat())
const by = {}; for (const t of d.t) (by[d.tag[t[0]]] ??= []).push(...t)
const run = (i, r, err) => { if (r >= 1) return [...i]; const x = new Uint32Array(i); const [q, e] = M.simplifyWithAttributes(x, P, 3, uv, 2, [.5, .5], null, Math.floor(i.length * r / 3) * 3, err, []); return [...q] }
let t = [], lod = []
for (const k in by) { const a = run(by[k], d.keep.keep[k] ?? 1, .05); t.push(...a); lod.push(...run(a, d.keep.lod, .2)) }
writeFileSync(process.argv[3], JSON.stringify({ t, lod }))
