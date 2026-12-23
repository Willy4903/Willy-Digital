/* Genera data/chat-editorial.json a partir de data/editorial.js y data/talleres.js.
   El servicio chatbot-peru lee ese archivo porque no puede ejecutar los .js de la web.
   Uso, después de editar esos archivos: node coyuntura-peru/scripts/generar_base_chat.cjs
   Con --comprobar no escribe: sale con error si el archivo quedó desactualizado (lo usa la CI). */
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const RAIZ = path.resolve(__dirname, ".."), DESTINO = path.join(RAIZ, "data/chat-editorial.json");
const w = {}; w.window = w; vm.createContext(w);
for (const f of ["data/editorial.js", "data/talleres.js", "assets/chat-base.js"]) vm.runInContext(fs.readFileSync(path.join(RAIZ, f), "utf8"), w);
const docs = w.PERU_CHAT_BASE.docsEditorial(w.EDITORIAL, w.TALLERES);
const txt = JSON.stringify({ docs }, null, 1) + "\n";
if (process.argv.includes("--comprobar")) {
  if (!fs.existsSync(DESTINO) || fs.readFileSync(DESTINO, "utf8") !== txt) {
    console.error("data/chat-editorial.json está desactualizado. Ejecuta: node coyuntura-peru/scripts/generar_base_chat.cjs"); process.exit(1);
  }
  console.log("chat-editorial.json al día");
} else { fs.writeFileSync(DESTINO, txt); console.log(`${docs.length} documentos, ${Math.round(txt.length / 1024)} KB`); }
