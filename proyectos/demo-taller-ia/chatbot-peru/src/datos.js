// Lee los datos ya publicados en la web y devuelve los documentos pedidos por id.
// El navegador solo envía ids: así nadie puede hacer pasar un texto propio por contenido de la web.
import "../../coyuntura-peru/assets/chat-base.js";

export const base = globalThis.PERU_CHAT_BASE;
const VIGENCIA = 5 * 60_000;
const ESPERA_REINTENTO = 30_000;
const memoria = new Map(); // url → { t, docs: Map }

const ARCHIVOS = {
  noticias: ["data/noticias.json", (j) => base.docsNoticias(j)],
  editorial: ["data/chat-editorial.json", (j) => j.docs],
  cines: ["data/cines.json", (j) => base.docsCines(j)],
};
const archivoDe = (id) => (/^[nd]:/.test(id) ? "noticias" : id.startsWith("c:") ? "cines" : "editorial");

async function cargar(sitio, archivo, forzar) {
  const [ruta, convertir] = ARCHIVOS[archivo];
  const url = new URL(ruta, sitio).href;
  const previo = memoria.get(url);
  const edad = previo ? Date.now() - previo.t : Infinity;
  if (previo && edad < (forzar ? ESPERA_REINTENTO : VIGENCIA)) return previo.docs;
  try {
    const r = await fetch(forzar ? `${url}?v=${Math.floor(Date.now() / ESPERA_REINTENTO)}` : url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const docs = new Map(convertir(await r.json()).map((d) => [d.id, d]));
    memoria.set(url, { t: Date.now(), docs });
    return docs;
  } catch (e) {
    console.error(`No se pudo leer ${url}: ${e.message}`);
    return previo?.docs ?? new Map(); // un corte anterior es preferible a no responder
  }
}

export async function buscarFuentes(sitio, ids) {
  const nombres = [...new Set(ids.map(archivoDe))];
  const mapas = Object.fromEntries(await Promise.all(nombres.map(async (a) => [a, await cargar(sitio, a, false)])));
  // La web pudo actualizarse hace un momento: se relee una vez si falta algún documento.
  const faltan = [...new Set(ids.filter((id) => !mapas[archivoDe(id)].has(id)).map(archivoDe))];
  await Promise.all(faltan.map(async (a) => { mapas[a] = await cargar(sitio, a, true); }));
  return ids.map((id, i) => ({ n: i + 1, doc: mapas[archivoDe(id)].get(id) })).filter((x) => x.doc);
}
