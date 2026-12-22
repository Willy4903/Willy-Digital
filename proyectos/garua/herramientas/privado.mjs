// Prepara dist-privado/ a partir de dist/ para publicarlo como enlace privado de Claude. Uso: npm run build && node herramientas/privado.mjs
// Ese alojamiento solo sirve tipos de archivo conocidos: rechaza .ktx2, .glb y .bin. Esos recursos viajan como texto base64 y la página
// los vuelve a su forma original al pedirlos. Pesa un tercio más; la versión de GitHub Pages usa dist/ sin cambios.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const raiz = new URL('../', import.meta.url).pathname, de = join(raiz, 'dist'), a = join(raiz, 'dist-privado'), CRUDO = /\.(ktx2|glb|bin)$/;
rmSync(a, { recursive: true, force: true }); let n = 0, mb = 0;
for (const f of readdirSync(de, { recursive: true }).filter(f => statSync(join(de, f)).isFile())) {
  const o = join(a, CRUDO.test(f) ? f + '.txt' : f); mkdirSync(dirname(o), { recursive: true });
  if (CRUDO.test(f)) writeFileSync(o, readFileSync(join(de, f)).toString('base64')); else cpSync(join(de, f), o); n++; mb += statSync(o).size / 1e6;
}
const GUION = `<script>
// Las texturas y mallas llegan como texto base64 (este alojamiento no sirve sus tipos de archivo): se devuelven como el archivo original
{ const red = window.fetch.bind(window), aBytes = t => Uint8Array.fromBase64 ? Uint8Array.fromBase64(t) : Uint8Array.from(atob(t), c => c.charCodeAt(0));
  window.fetch = async (r, o) => { const u = typeof r === 'string' ? r : r.url ?? String(r); if (!/\\.(ktx2|glb|bin)$/.test(u)) return red(r, o); const x = await red(u + '.txt', { signal: o?.signal ?? r.signal }); return x.ok ? new Response(aBytes(await x.text())) : x; }; }
</script>
`;
const i = join(a, 'index.html'), h = readFileSync(i, 'utf8'), k = h.indexOf('<script'); if (k < 0) throw new Error('index.html sin guion'); writeFileSync(i, h.slice(0, k) + GUION + h.slice(k));
console.log(`${n} archivos, ${mb.toFixed(1)} MB en dist-privado/`);
