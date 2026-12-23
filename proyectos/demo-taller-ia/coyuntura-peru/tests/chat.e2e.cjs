/* Asistente en el navegador, con el servicio de IA simulado. node coyuntura-peru/tests/chat.e2e.cjs */
const assert = require("node:assert/strict"), http = require("node:http"), fs = require("node:fs"), path = require("node:path");
let pw; try { pw = require("playwright"); } catch { pw = require("@playwright/test"); }
const RAIZ = path.resolve(__dirname, ".."), CHAT = "https://chat.test/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json" };
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, decodeURIComponent(req.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
const ND = o => o.map(x => JSON.stringify(x)).join("\n") + "\n";
(async () => {
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const b = await pw.chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
  async function abrir(endpoint, w = 1280, h = 800) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block" }), pedidos = [], estado = { responder: null };
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    await ctx.route("**/data/chat-config.js*", r => r.fulfill({ contentType: "text/javascript", body: `window.CP_CHAT={endpoint:${JSON.stringify(endpoint)}}` }));
    await ctx.route(CHAT, r => {
      const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" };
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
      const c = r.request().postDataJSON(); pedidos.push(c); return r.fulfill({ headers: cors, contentType: "application/x-ndjson", ...estado.responder(c) });
    });
    const p = await ctx.newPage(), errores = []; p.on("pageerror", e => errores.push(e.message));
    await p.goto(base + "#/noticias"); await p.locator("#ch-btn").click();
    const preguntar = async t => { await p.fill("#ch-q", t); await p.keyboard.press("Enter"); await p.locator('#ch-panel[aria-busy="false"]').waitFor(); return p.locator(".ch-m.el").last(); };
    return { ctx, p, pedidos, estado, errores, preguntar };
  }

  // Con IA: citas enlazadas, sin HTML del modelo, historial sin números de cita.
  let t = await abrir(CHAT);
  t.estado.responder = c => ({ body: ND([{ fuentes: c.ids.map((_, i) => i + 1) }, { t: "El dólar está en **S/ 3,47** [1].\n- Punto <img src=x onerror=alert(1)> [2, 99]\n" }, { t: "- Otro [1]" }, { fin: "end_turn" }]) });
  let r = await t.preguntar("¿A cuánto está el dólar?");
  assert.equal(await r.locator(".ch-ref").count(), 3); assert.equal(await r.locator("img").count(), 0); assert.equal(await r.locator("li").count(), 2 + 2);
  assert.equal(await r.locator(".ch-fs .ch-src").count(), 2); assert.doesNotMatch(await r.innerText(), /99|\*\*/);
  assert.deepEqual(Object.keys(t.pedidos[0]).sort(), ["historial", "ids", "pregunta", "sitio"]); assert.ok(t.pedidos[0].ids.includes("d:tc")); assert.equal(t.pedidos[0].sitio, base);
  await t.preguntar("explícalo más simple");
  assert.equal(t.pedidos[1].historial.length, 2); assert.doesNotMatch(t.pedidos[1].historial[1].content, /\[/); assert.ok(t.pedidos[1].ids.includes(t.pedidos[0].ids[0]), "la repregunta conserva las fuentes");
  // Sin coincidencias no se llama a la IA.
  await t.p.click("#ch-nueva"); r = await t.preguntar("xyzzy"); assert.match(await r.innerText(), /No encontré nada/); assert.equal(t.pedidos.length, 2);
  // Límite, corte a media respuesta, rechazo y caída del servicio.
  t.estado.responder = () => ({ status: 429, body: '{"error":"limite"}' }); r = await t.preguntar("inflación"); assert.match(await r.innerText(), /Espera un minuto/); assert.ok(await r.locator(".ch-res li").count() > 0);
  t.estado.responder = () => ({ body: ND([{ fuentes: [1] }, { t: "Parte [1]" }, { error: "servicio" }]) }); r = await t.preguntar("dengue"); assert.match(await r.innerText(), /quedó incompleta/);
  t.estado.responder = () => ({ body: ND([{ fuentes: [1] }, { fin: "refusal" }]) }); r = await t.preguntar("congreso"); assert.match(await r.innerText(), /No puedo responder/);
  t.estado.responder = () => ({ status: 500, body: "x" }); r = await t.preguntar("salud"); assert.match(await r.innerText(), /no está disponible/);
  await t.p.keyboard.press("Escape"); assert.equal(await t.p.locator("#ch-panel").isVisible(), false); assert.equal(await t.p.evaluate(() => document.activeElement.id), "ch-btn");
  assert.deepEqual(t.errores, []); await t.ctx.close();

  // Sin servicio configurado: buscador, también en móvil y sin desborde horizontal.
  t = await abrir("", 390, 844);
  await t.p.locator(".ch-sug button").first().click(); await t.p.locator(".ch-res li").first().waitFor();
  assert.equal(await t.p.locator(".ch-res a").count(), 5); assert.equal(t.pedidos.length, 0);
  const m = await t.p.evaluate(() => { const p = document.querySelector("#ch-panel"), l = document.querySelector("#ch-log"); return [p.getBoundingClientRect().width, l.scrollWidth - l.clientWidth]; }); assert.deepEqual(m, [390, 0]);
  await t.preguntar("bicameralidad"); await t.p.locator('.ch-res a[href="#/glosario"]').last().click();
  await t.p.waitForFunction(() => location.hash === "#/glosario"); assert.equal(await t.p.locator("#ch-panel").isVisible(), false);
  assert.deepEqual(t.errores, []); await t.ctx.close();
  await b.close(); srv.close(); console.log("Asistente: pruebas de navegador correctas");
})().catch(e => { console.error(e); process.exit(1); });
