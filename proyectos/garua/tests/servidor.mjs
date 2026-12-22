import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname, normalize } from 'node:path';
const raiz = fileURLToPath(new URL('../dist/', import.meta.url));
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
export const servir = () => new Promise(ok => {
  const s = createServer(async (q, r) => {
    const p = normalize(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html');
    try { const d = await readFile(join(raiz, p)); r.writeHead(200, { 'content-type': tipos[extname(p)] ?? 'application/octet-stream' }); r.end(d); }
    catch { r.writeHead(p === '/favicon.ico' ? 204 : 404); r.end(); }
  }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, cerrar: () => s.close() }));
});
/** Vistas fijas para revisar cada zona: x, z, giro, inclinación. */
export const VISTAS = [
  ['muelle-inicio', 0, 46, 0, 0], ['muelle-patio', 2, 21, 0.35, 0.03], ['muelle-puerta', -6, 6, 0, 0.02],
  ['pasillo-sur', -13, -7.5, -1.57, 0], ['pasillo-oeste', -16.5, -10, 0, 0], ['archivo', -13.6, -19, 0, -0.18], ['guardia', 3, -10.2, -0.9, -0.1],
  ['pasillo-norte', 1, -26.4, 1.57, 0], ['servidores', -8.5, -29.5, 0, 0], ['consola', -8, -42.8, 0, -0.1],
  ['hangar-entrada', 4, -40, -1.2, 0.05], ['hangar-lancha', 20.5, -47, -0.7, -0.1], ['hangar-altillo', 12.5, -33, -0.8, -0.15, 3]];
export const irA = ([n, x, z, yaw, pitch, y = 0]) => `(()=>{const G=window.__garua,j=G.jugador;Object.assign(j.p,{x:${x},y:${y},z:${z}});j.yaw=${yaw};j.pitch=${pitch};j.vida=100;G.guardia.colocar(true);G.guardia.deteccion=0;})()`;
