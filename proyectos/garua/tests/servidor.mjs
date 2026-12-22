import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname, normalize } from 'node:path';
const raiz = fileURLToPath(new URL('../dist/', import.meta.url));
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
/** Sirve dist/ y anota lo que se pide, para medir la descarga. */
export const servir = () => new Promise(ok => {
  const pedidos = [], s = createServer(async (q, r) => {
    const p = normalize(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html');
    try { const d = await readFile(join(raiz, p)); pedidos.push([p, d.length, Date.now()]); r.writeHead(200, { 'content-type': tipos[extname(p)] ?? 'application/octet-stream' }); r.end(d); }
    catch { r.writeHead(p === '/favicon.ico' ? 204 : 404); r.end(); }
  }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, pedidos, cerrar: () => s.close() }));
});
/** Vistas fijas para revisar cada sala: nombre, zona, x, y, z, giro, inclinación y, si hace falta, algo que preparar antes. */
const G = 'window.__garua', J = G + '.juego';
export const VISTAS = [
  ['muelle-inicio', 'muelle', 0, 0, 46.4, 0, 0], ['muelle-tablas', 'muelle', 2.2, 0, 33, .22, -.03], ['patio', 'muelle', 1.6, 0, 20.2, .35, -.02], ['patio-grua', 'muelle', 5.6, 0, 9.6, -2.2, .16], ['patio-contenedores', 'muelle', -8.6, 0, 14.6, 1.1, .02], ['fachada', 'muelle', -5.6, 0, 6.2, .04, .05], ['mar', 'muelle', 3.1, 0, 46, -1.2, -.05],
  ['vestibulo', 'base', -6.4, 0, -.9, .5, -.10], ['pasillo-sur', 'base', 10, 0, -7.5, 1.57, -.03], ['pasillo-oeste', 'base', -16.5, 0, -10.6, 0, -.03], ['vestuario', 'base', -8.4, 0, -9.9, -.35, -.06], ['archivo', 'base', -14.2, 0, -19.6, -.75, -.10], ['guardia', 'base', 5.6, 0, -9.9, -.8, -.08], ['laboratorio', 'base', 12, 0, -17.9, .75, -.12], ['pasillo-norte', 'base', -14, 0, -26.5, -1.57, -.03],
  ['servidores', 'servidores', -9, 0, -29.8, 0, .02], ['servidores-calle', 'servidores', -15.2, 0, -30.4, 0, -.02], ['nerea', 'servidores', -11.6, 0, -40.6, -.75, -.04],
  ['hangar', 'hangar', 3.8, 0, -40, -1.2, .06], ['hangar-lancha', 'hangar', 21.4, 0, -47.6, -.85, -.10], ['hangar-altillo', 'hangar', 4.9, 3.6, -53.5, -1.75, -.24], ['hangar-taller', 'hangar', 11.5, 0, -33.5, -.9, -.05],
];
/** Partida guardada al entrar a una zona, con lo anterior ya cumplido. */
const HECHOS = { muelle: [], base: ['entrar'], servidores: ['entrar', 'radio', 'camaras', 'baliza', 'expediente'], hangar: ['entrar', 'radio', 'camaras', 'baliza', 'expediente', 'frioA', 'frioB', 'nerea', 'rastreador'] };
const ENTRADA = { muelle: [0, 46.4, 0], base: [-6, -1.5, 0], servidores: [-9, -29.5, 0], hangar: [3.5, -40, -1.571] };
export const partida = (zona, dif = 1, mas = {}) => ({ v: 2, dif, zona, x: ENTRADA[zona][0], y: 0, z: ENTRADA[zona][1], yaw: ENTRADA[zona][2], hechos: HECHOS[zona], tiempo: 0, detecciones: 0, disparos: 0, aciertos: 0, bajas: 0, alarmas: 0, muertes: 0, caidos: [], tomadas: [], arma: { actual: 'vencejo', tiene: ['vencejo'], carga: { vencejo: 12, tordo: 0, pelicano: 0 }, reserva: { vencejo: 36, tordo: 0, pelicano: 0 } }, ...mas });
/** Lleva al jugador a una vista con los guardias en su puesto, sin que lo vean. */
export const irA = ([, , x, y, z, yaw, pitch]) => `{const j=${G}.jugador;j.colocar(${x},${y},${z},${yaw});j.pitch=${pitch};j.vida=100;for(const g of ${J}.guardias)if(g.vivo){g.colocar(true);g.deteccion=0}}`;
