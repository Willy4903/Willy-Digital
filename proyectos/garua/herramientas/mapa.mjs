// Plano del mapa: lee los choques reales de cada bloque (public/nivel/*.bin) y escribe src/plano-mapa.json con pisos, muros y muebles.
// Así el mapa siempre coincide con lo que se puede caminar. Uso: node herramientas/mapa.mjs   (después de cambiar un bloque)
import { readFileSync, writeFileSync } from 'node:fs'; import * as z from 'node:zlib';
const R = new URL('../', import.meta.url).pathname, ZONA = { muelle: 'muelle', sur: 'base', norte: 'base', oficinas: 'base', control: 'base', servidores: 'servidores', hangar: 'hangar' }, sal = {}, r = v => Math.round(v * 20) / 20;
for (const [b, zona] of Object.entries(ZONA)) {
  const d = z.inflateSync(readFileSync(`${R}public/nivel/${b}.bin`)), n = d.readUInt32LE(0), j = JSON.parse(d.subarray(4, 4 + n).toString()), Z = sal[zona] ??= { piso: [], muro: [], mueble: [], alto: [] };
  for (const [x0, x1, y0, y1, z0, z1, opaca] of j.choques) {
    const q = [r(x0), r(z0), r(x1), r(z1)]; if (q[2] - q[0] < .05 || q[3] - q[1] < .05) continue; const w = q[2] - q[0], h = q[3] - q[1];
    if (y1 <= .36 && y1 > -.1) { if (w * h > 1.5) Z.piso.push(q); }                                            // se camina
    else if (y0 > 2.2 && y0 < 3.7 && y1 < 4.2 && w * h > 2 && zona === 'hangar') Z.alto.push(q);                 // altillo
    else if (y1 < .1 || y0 > 1.9 || Math.max(w, h) > 200) continue;
    else if (y1 > 2.05 && opaca !== false) Z.muro.push(q); else if (w * h > .06) Z.mueble.push([...q, opaca === false ? 1 : 0]);
  }
}
for (const [k, v] of Object.entries(sal)) console.log(k, Object.entries(v).map(([a, l]) => a + ' ' + l.length).join(', '));
const t = JSON.stringify(sal); writeFileSync(R + 'src/plano-mapa.json', t); console.log((t.length / 1024).toFixed(1), 'KB');
