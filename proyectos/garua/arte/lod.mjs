// node lod.mjs entrada.bin salida.bin triángulos[:errorMáximo]... : niveles de detalle que comparten los mismos vértices (posición, normal, uv)
import fs from 'node:fs'; import { MeshoptSimplifier as M } from 'meshoptimizer'; await M.ready;
const [, , a, b, ...n] = process.argv, d = fs.readFileSync(a), u = d.buffer.slice(d.byteOffset, d.byteOffset + d.length), [nv, ni] = new Uint32Array(u, 0, 2), P = new Float32Array(u, 8, nv * 3), A = new Float32Array(u, 8 + nv * 12, nv * 5), I = new Uint32Array(u, 8 + nv * 32, ni); const S = [];
for (const q of n) {
  const [t, e = 1] = q.split(':').map(Number); let r = I, er = 0;
  // Los niveles lejanos pueden cruzar costuras de textura: a esa distancia no se notan y sin eso la malla se rompe
  if (t * 3 < ni) [r, er] = M.simplifyWithAttributes(I, P, 3, A, 5, e < 1 ? [.12, .12, .12, .5, .5] : [.25, .25, .25, .12, .12], null, t * 3, e, e < 1 ? ['Permissive', 'Prune'] : []);
  S.push(Uint32Array.from(r)); console.log('nivel', q, '→', r.length / 3, 'error', (er * 100).toFixed(2), '%');
}
fs.writeFileSync(b, Buffer.concat([Buffer.from(new Uint32Array([S.length, ...S.map(s => s.length)]).buffer), ...S.map(s => Buffer.from(s.buffer))]));
