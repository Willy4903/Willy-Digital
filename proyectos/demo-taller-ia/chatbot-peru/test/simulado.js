// API de Anthropic y web simuladas, para probar sin clave ni gasto.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../coyuntura-peru");
export const estado = { peticiones: [], lecturas: [], modo: "ok", texto: "El dólar está en S/ 3,4767 al 21/12/2026 [1]. Dato **oficial** [99].", abortos: 0 };

export function iniciar(puerto = 0) {
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith("/v1/messages")) {
      let c = ""; req.on("data", (d) => (c += d)); req.on("end", async () => {
        estado.peticiones.push({ cuerpo: JSON.parse(c), clave: req.headers["x-api-key"] ?? req.headers.authorization?.replace("Bearer ", "") });
        if (estado.modo !== "ok" && estado.modo !== "lento" && estado.modo !== "refusal") {
          const cod = { clave: 401, saturado: 429, saldo: 400 }[estado.modo];
          res.writeHead(cod, { "content-type": "application/json", "x-should-retry": "false" });
          return res.end(JSON.stringify({ type: "error", error: { type: "error", message: estado.modo } }));
        }
        res.writeHead(200, { "content-type": "text/event-stream" });
        res.on("close", () => { if (!res.writableEnded) estado.abortos++; });
        const ev = (type, o) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`);
        ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "m", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } });
        ev("content_block_start", { index: 0, content_block: { type: "thinking", thinking: "", signature: "" } });
        ev("content_block_delta", { index: 0, delta: { type: "signature_delta", signature: "x" } });
        ev("content_block_stop", { index: 0 });
        if (estado.modo !== "refusal") {
          ev("content_block_start", { index: 1, content_block: { type: "text", text: "" } });
          for (const t of estado.texto.match(/[\s\S]{1,12}/g)) { ev("content_block_delta", { index: 1, delta: { type: "text_delta", text: t } }); await new Promise((r) => setTimeout(r, estado.modo === "lento" ? 400 : 5)); }
          ev("content_block_stop", { index: 1 });
        }
        ev("message_delta", { delta: { stop_reason: estado.modo === "refusal" ? "refusal" : "end_turn", stop_sequence: null }, usage: { output_tokens: 20 } });
        ev("message_stop", {}); res.end();
      });
      return;
    }
    const ruta = req.url.split("?")[0]; estado.lecturas.push(req.url);
    const f = path.join(RAIZ, ruta === "/" ? "index.html" : ruta);
    if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    const tipo = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json" }[path.extname(f)];
    res.writeHead(200, tipo ? { "content-type": tipo } : {}); fs.createReadStream(f).pipe(res);
  });
  return new Promise((ok) => srv.listen(puerto, "127.0.0.1", () => ok({ srv, url: `http://127.0.0.1:${srv.address().port}/` })));
}
