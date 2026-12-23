/* Base de conocimiento y búsqueda del asistente. node --test coyuntura-peru/tests/chat.test.cjs */
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const { execFileSync } = require("node:child_process");
const RAIZ = path.resolve(__dirname, ".."), leer = f => fs.readFileSync(path.join(RAIZ, f), "utf8");
const w = {}; w.window = w; vm.createContext(w);
for (const f of ["data/editorial.js", "data/talleres.js", "assets/chat-base.js"]) vm.runInContext(leer(f), w);
const B = w.PERU_CHAT_BASE, AHORA = Date.parse("2026-12-23T15:00:00Z");
const nota = (id, titulo, x) => ({ id, titulo, resumen: titulo + " en detalle.", fuente: "Diario", fecha: "2026-12-23T12:00:00Z", sector: "politica", ambito: "peru", genero: "noticia", url: "https://diario.example/" + id, ...x });
const NOT = { generado: "2026-12-23T15:00:00Z", items: [
  nota("a", "Congreso debate el presupuesto regional"), nota("b", "Hospital de Piura recibe vacunas", { sector: "salud" }),
  nota("c", "Congreso debate el presupuesto regional anterior", { fecha: "2026-12-01T12:00:00Z" }), nota("d", "Elecciones en Chile", { sector: "mundo", ambito: "latam" }),
  nota("e", "Columna sobre el Congreso", { genero: "opinion" })],
  indicadores: { tipo_cambio: { fuente: "BCRP", serie: [{ f: "2026-12-18", v: 3.4756 }, { f: "2026-12-21", v: 3.4767 }] } }, enfen: { numero: "22-2026", fecha: null, url: "https://www.gob.pe/x", comprobado: "2026-12-23T12:00:00Z" },
  datos_bm: { "SP.POP.TOTL": { nombre: "Población total", unidad: "personas", fuente: "Banco Mundial", serie: [{ a: 2025, v: 34576665 }] } } };
const docs = [...B.docsNoticias(NOT), ...B.docsEditorial(w.EDITORIAL, w.TALLERES), ...B.docsCines(JSON.parse(leer("data/cines.json")))];
const I = new B.Indice(docs, AHORA), ids = q => Array.from(I.buscar(q), d => d.id);

test("data/chat-editorial.json está al día con editorial.js y talleres.js", () => { execFileSync(process.execPath, [path.join(RAIZ, "scripts/generar_base_chat.cjs"), "--comprobar"], { stdio: "pipe" }); });
test("los documentos tienen id único, texto y un destino", () => {
  assert.equal(new Set(docs.map(d => d.id)).size, docs.length);
  for (const d of docs) { assert.ok(d.titulo && d.texto && d.fuente, d.id); assert.match(d.url, /^(#\/|https?:\/\/)/, d.id); assert.doesNotMatch(d.texto, /\{\{|undefined/, d.id); }
});
test("cifras y fechas con formato peruano", () => {
  const tc = docs.find(d => d.id === "d:tc"); assert.match(tc.texto, /S\/ 3,4767 al 21\/12\/2026/);
  assert.match(docs.find(d => d.id === "d:SP.POP.TOTL").texto, /34 576 665/);
  assert.equal(B.fecha("2026-12-23T03:00:00Z"), "22/12/2026"); // hora de Lima
});
test("encuentra datos, definiciones, cartelera y talleres", () => {
  assert.ok(ids("¿A cuánto está el dólar?").slice(0, 2).includes("d:tc"));
  assert.equal(ids("¿Qué es la bicameralidad?")[0], "g:bicameralidad");
  assert.equal(ids("¿Qué películas hay en cartelera?")[0], "c:*");
  assert.equal(ids("cursos de IA")[0], "p:talleres");
  assert.ok(ids("¿Cuál es el estado de El Niño?").includes("d:enfen"));
  assert.ok(ids("¿Quién es la presidenta del Perú?").slice(0, 5).includes("e:politica"));
});
test("prefiere lo reciente y separa opinión de noticia", () => {
  const r = ids("presupuesto regional del Congreso"); assert.ok(r.indexOf("n:a") < r.indexOf("n:c"));
  assert.equal(docs.find(d => d.id === "n:e").tipo, "opinión");
});
test("«¿qué pasó hoy?» trae noticias del Perú; un saludo no trae nada", () => {
  assert.deepEqual(ids("¿Qué pasó hoy en el Perú?").sort(), ["n:a", "n:b", "n:c"]); assert.deepEqual(ids("hola"), []);
});
