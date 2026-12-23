// Servicio del asistente de PERÚ INFORMADO.
// POST { pregunta, ids, historial, sitio } → NDJSON: {"fuentes":[1,2]} {"t":"texto"}… {"fin":"end_turn"} o {"error":"…"}
import Anthropic from "@anthropic-ai/sdk";
import { base, buscarFuentes } from "./datos.js";
import { SISTEMA, mensajeUsuario } from "./prompt.js";

const MAX = { cuerpo: 20_000, pregunta: 400, ids: 12, historial: 6, turno: 1500 };

function validar(cuerpo) {
  if (!cuerpo || typeof cuerpo !== "object") return null;
  const pregunta = typeof cuerpo.pregunta === "string" ? cuerpo.pregunta.trim() : "";
  if (!pregunta || pregunta.length > MAX.pregunta) return null;
  const ids = Array.isArray(cuerpo.ids) ? [...new Set(cuerpo.ids)] : [];
  if (!ids.length || ids.length > MAX.ids || !ids.every((x) => typeof x === "string" && /^[a-z]:.{1,160}$/.test(x))) return null;
  const historial = (Array.isArray(cuerpo.historial) ? cuerpo.historial : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX.historial)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX.turno) }));
  while (historial.length && historial[0].role !== "user") historial.shift();
  return { pregunta, ids, historial };
}

function motivo(e) {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return "configuracion";
  if (e instanceof Anthropic.RateLimitError) return "saturado";
  if (e instanceof Anthropic.APIConnectionError) return "conexion";
  return "servicio"; // incluye saldo agotado (400) y errores 5xx
}

export default {
  async fetch(request, env) {
    const origen = request.headers.get("Origin");
    const cors = { "Access-Control-Allow-Origin": origen ?? "", Vary: "Origin" };
    const error = (estado, codigo) => Response.json({ error: codigo }, { status: estado, headers: cors });

    if (!origen || !env.ORIGENES.includes(origen)) return new Response("Origen no permitido", { status: 403 });
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
    }
    if (request.method !== "POST") return error(405, "metodo");
    if (!env.ANTHROPIC_API_KEY) return error(503, "configuracion");

    const ip = request.headers.get("CF-Connecting-IP") ?? "sin-ip";
    if (!(await env.LIMITE_IP.limit({ key: ip })).success) return error(429, "limite");
    if (!(await env.LIMITE_TOTAL.limit({ key: "total" })).success) return error(429, "saturado");

    if (Number(request.headers.get("Content-Length") ?? 0) > MAX.cuerpo) return error(413, "tamano");
    let crudo;
    try {
      const texto = await request.text();
      if (texto.length > MAX.cuerpo) return error(413, "tamano");
      crudo = JSON.parse(texto);
    } catch { return error(400, "formato"); }
    const datos = validar(crudo);
    if (!datos) return error(400, "formato");

    const sitio = env.SITIOS.includes(crudo.sitio) ? crudo.sitio : env.SITIOS[0];
    const fuentes = await buscarFuentes(sitio, datos.ids);
    if (!fuentes.length) return error(409, "sin_fuentes");

    const cliente = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, maxRetries: 1, timeout: 45_000 });
    const stream = cliente.messages.stream({
      model: env.MODELO,
      max_tokens: 3000, // respuesta corta más el razonamiento, que también cuenta
      output_config: { effort: "low" },
      system: SISTEMA,
      messages: [...datos.historial, { role: "user", content: mensajeUsuario({ pregunta: datos.pregunta, fuentes, ahora: Date.now(), fecha: base.fecha }) }],
    });

    const enc = new TextEncoder();
    const cuerpo = new ReadableStream({
      async start(c) {
        const enviar = (o) => c.enqueue(enc.encode(JSON.stringify(o) + "\n"));
        try {
          enviar({ fuentes: fuentes.map((f) => f.n) });
          for await (const ev of stream) {
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") enviar({ t: ev.delta.text });
          }
          const final = await stream.finalMessage();
          console.log(JSON.stringify({ fin: final.stop_reason, entrada: final.usage.input_tokens, salida: final.usage.output_tokens }));
          enviar({ fin: final.stop_reason });
          c.close();
        } catch (e) {
          if (e instanceof Anthropic.APIUserAbortError) return; // el lector cerró o detuvo la respuesta
          console.error(`Error de la API: ${e?.status ?? ""} ${e?.message ?? e}`);
          try { enviar({ error: motivo(e) }); c.close(); } catch { /* conexión ya cerrada */ }
        }
      },
      cancel() { stream.abort(); },
    });
    return new Response(cuerpo, { headers: { ...cors, "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
  },
};
