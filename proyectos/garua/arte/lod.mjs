// node lod.mjs entrada.bin salida.bin triángulos... : niveles de detalle que comparten los mismos vértices (posición, normal, uv, región)
import fs from 'node:fs'; import { MeshoptSimplifier as M, MeshoptEncoder as E } from 'meshoptimizer'; await M.ready; await E.ready;
const [, , a, b, ...n] = process.argv, d = fs.readFileSync(a), u = d.buffer.slice(d.byteOffset, d.byteOffset + d.length), [nv, ni] = new Uint32Array(u, 0, 2), P = new Float32Array(u, 8, nv * 3), A = new Float32Array(u, 8 + nv * 12, nv * 5), I = new Uint32Array(u, 8 + nv * 32, ni); const S = [];
for (const t of n) { let r = I, e = 0; if (+t * 3 < ni) [r, e] = M.simplifyWithAttributes(I, P, 3, A, 5, [.25, .25, .25, .12, .12], null, +t * 3, 1, []); S.push(Uint32Array.from(r)); console.log('nivel', t, '→', r.length / 3, 'error', (e * 100).toFixed(2), '%'); }
fs.writeFileSync(b, Buffer.concat([Buffer.from(new Uint32Array([S.length, ...S.map(s => s.length)]).buffer), ...S.map(s => Buffer.from(s.buffer))]));
