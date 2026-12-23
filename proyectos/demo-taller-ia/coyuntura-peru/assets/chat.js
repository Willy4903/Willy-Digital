/* PERÚ INFORMADO · asistente.
 * Busca en los datos ya cargados, envía al servicio solo la pregunta y los ids de los documentos
 * encontrados, y muestra la respuesta con enlaces a cada fuente. Si el servicio no está configurado
 * o falla, muestra los resultados de la búsqueda.
 */
(function () {
  "use strict";
  var B = window.PERU_CHAT_BASE; if (!B) return;
  var ENDPOINT = String((window.CP_CHAT || {}).endpoint || "").trim(), ESPERA = 25000;
  var SUGERENCIAS = ["¿Qué pasó hoy en el Perú?", "¿Cuál es el estado de El Niño?", "¿A cuánto está el dólar?", "¿Qué películas hay en cartelera?"];
  var historial = [], previas = [], indice = null, corte = null, cines = null, enCurso = null, abierto = false;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function enlace(u) { // rutas internas o https; cualquier otra cosa no se enlaza
    if (/^#\/[a-z0-9/-]*$/i.test(u || "")) return { href: u, interno: true };
    try { var x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? { href: x.href } : null; } catch (e) { return null; }
  }
  function attrs(u) { var e = enlace(u); return e ? 'href="' + esc(e.href) + '"' + (e.interno ? ' data-interno="1"' : ' target="_blank" rel="noopener noreferrer"') : ""; }

  /* ───── búsqueda ───── */
  function cargarCines() {
    if (cines) return Promise.resolve();
    return fetch("data/cines.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) { cines = B.docsCines(j); indice = null; } }).catch(function () {});
  }
  function obtenerIndice() {
    var N = window.NOTICIAS || {};
    if (indice && corte === N.generado) return indice;
    var notas = window.cpNoticias ? window.cpNoticias() : [];
    corte = N.generado;
    indice = new B.Indice(notas.map(B.docNoticia).concat(B.docsDatosVivos(N), B.docsEditorial(window.EDITORIAL || {}, window.TALLERES), cines || []));
    return indice;
  }
  function buscar(pregunta) {
    var docs = obtenerIndice().buscar(pregunta, { max: 10 }), vistos = {};
    // Repregunta breve («¿y en Lima?», «explícalo mejor»): se conservan fuentes de la respuesta anterior.
    if (ENDPOINT && previas.length && B.terminos(pregunta).length <= 2) docs = docs.slice(0, 6).concat(previas.slice(0, 5));
    return docs.filter(function (d) { return vistos[d.id] ? false : (vistos[d.id] = true); }).slice(0, 10);
  }

  /* ───── texto ───── */
  function formato(txt, docs, usadas) {
    function linea(t) {
      return esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\s*\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g, function (m, nums) {
        return nums.split(",").map(function (x) {
          var n = +x, d = docs[n - 1]; if (!d || usadas.indexOf(n) < 0) return "";
          var a = attrs(d.url); return a ? '<a class="ch-ref" ' + a + ' aria-label="Fuente ' + n + ": " + esc(d.titulo) + '">' + n + "</a>" : "";
        }).join("");
      });
    }
    var html = "", lista = false;
    String(txt).split(/\n+/).forEach(function (l) {
      l = l.trim(); if (!l) return;
      var item = /^(?:[-•*]|\d+[.)])\s+(.*)$/.exec(l);
      if (item && !lista) { html += "<ul>"; lista = true; } else if (!item && lista) { html += "</ul>"; lista = false; }
      html += item ? "<li>" + linea(item[1]) + "</li>" : "<p>" + linea(l.replace(/^#+\s*/, "")) + "</p>";
    });
    return html + (lista ? "</ul>" : "");
  }
  function citadas(txt, docs, usadas) {
    var out = [];
    (String(txt).match(/\[\d{1,2}(?:\s*,\s*\d{1,2})*\]/g) || []).forEach(function (m) { m.match(/\d+/g).forEach(function (x) { if (docs[x - 1] && usadas.indexOf(+x) >= 0 && out.indexOf(+x) < 0) out.push(+x); }); });
    return out.sort(function (a, b) { return a - b; });
  }
  function fuenteHTML(d, n) {
    return '<li><a class="ch-src" ' + attrs(d.url) + ">" + (n ? '<span class="ch-n">' + n + "</span>" : "") + "<span><b>" + esc(d.titulo) + "</b><small>" + esc(d.fuente) + (d.fecha ? " · " + B.fecha(d.fecha) : "") + "</small></span></a></li>";
  }
  function primeraFrase(t) { var m = /^.{40,260}?[.!?](?=\s|$)/.exec(t); return m ? m[0] : t.length > 220 ? t.slice(0, 220).replace(/\s+\S*$/, "") + "…" : t; }
  function resultadosHTML(docs) {
    return '<ul class="ch-res">' + docs.slice(0, 5).map(function (d) {
      return "<li><a " + attrs(d.url) + "><b>" + esc(d.titulo) + "</b></a><p>" + esc(primeraFrase(d.texto)) + "</p><small>" + esc(d.fuente) + (d.fecha ? " · " + B.fecha(d.fecha) : "") + "</small></li>";
    }).join("") + "</ul>";
  }

  /* ───── interfaz ───── */
  var boton = document.createElement("button"), panel = document.createElement("section");
  boton.type = "button"; boton.className = "ch-btn"; boton.id = "ch-btn"; boton.setAttribute("aria-expanded", "false"); boton.setAttribute("aria-controls", "ch-panel");
  boton.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12z"/><path d="M9 11h7M9 14.5h4"/></svg><span>Pregunta</span>';
  panel.id = "ch-panel"; panel.className = "ch"; panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-labelledby", "ch-t");
  panel.innerHTML = '<header><div><h2 id="ch-t">Pregunta a PERÚ INFORMADO</h2><small>' + (ENDPOINT ? "Con IA, según lo publicado aquí" : "Busca en lo publicado aquí") + "</small></div>" +
    '<button type="button" class="ch-ic" id="ch-nueva" hidden>Nueva</button><button type="button" class="ch-ic" id="ch-x" aria-label="Cerrar el asistente">✕</button></header>' +
    '<div class="ch-log" id="ch-log" role="log" aria-live="off" tabindex="0" aria-label="Conversación"></div><p class="ch-sr" id="ch-sr" role="status"></p>' +
    '<form id="ch-f"><label class="ch-sr" for="ch-q">Tu pregunta</label><textarea id="ch-q" rows="1" maxlength="400" placeholder="Escribe tu pregunta" enterkeyhint="send"></textarea><button type="submit" id="ch-ok">Enviar</button></form>' +
    '<p class="ch-nota">' + (ENDPOINT ? "La IA puede equivocarse: revisa las fuentes. Tu pregunta se envía a Cloudflare y Anthropic; no escribas datos personales." : "Los resultados enlazan a la fuente original.") + "</p>";
  document.body.appendChild(boton); document.body.appendChild(panel);
  function $(id) { return document.getElementById(id); }
  var log = $("ch-log"), q = $("ch-q");

  function inicio() {
    log.innerHTML = '<div class="ch-ini"><p>Pregunta por las noticias, los indicadores, El Niño, la cartelera o un término del glosario.</p><div class="ch-sug">' +
      SUGERENCIAS.map(function (s) { return '<button type="button">' + esc(s) + "</button>"; }).join("") + "</div></div>";
    $("ch-nueva").hidden = true;
  }
  function abrir() {
    abierto = true; panel.hidden = false; boton.setAttribute("aria-expanded", "true"); document.documentElement.classList.add("ch-on");
    if (!log.firstChild) inicio();
    cargarCines(); q.focus();
  }
  function cerrar(foco) {
    if (!abierto) return;
    abierto = false; panel.hidden = true; boton.setAttribute("aria-expanded", "false"); document.documentElement.classList.remove("ch-on"); if (foco) boton.focus();
  }
  function burbuja(clase, html) { var d = document.createElement("div"); d.className = "ch-m " + clase; d.innerHTML = html; log.appendChild(d); return d; }
  function alFinal(d) { log.scrollTop = d ? Math.min(d.offsetTop - 60, log.scrollHeight) : log.scrollHeight; }
  function ocupado(si) { $("ch-ok").textContent = si ? "Detener" : "Enviar"; $("ch-ok").classList.toggle("stop", si); panel.setAttribute("aria-busy", String(si)); }
  function altura() { q.style.height = "auto"; q.style.height = Math.min(q.scrollHeight, 120) + "px"; }

  var AVISOS = {
    limite: "Hiciste muchas preguntas seguidas. Espera un minuto para volver a usar la IA. Mientras tanto, esto es lo que encontré:",
    saturado: "La IA está muy solicitada en este momento. Esto es lo que encontré en la página:",
    otro: "La IA no está disponible en este momento. Esto es lo que encontré en la página:"
  };

  function preguntar(texto) {
    texto = texto.trim(); if (!texto || enCurso) return;
    var turno = enCurso = { ctrl: new AbortController(), detenido: false };
    var ini = log.querySelector(".ch-ini"); if (ini) ini.remove();
    $("ch-nueva").hidden = false; q.value = ""; altura(); ocupado(true);
    burbuja("yo", "<p>" + esc(texto) + "</p>");
    var r = burbuja("el", '<p class="ch-esp">Buscando en la página</p>'); alFinal();
    $("ch-sr").textContent = "Buscando la respuesta";
    cargarCines().then(function () {
      if (enCurso !== turno || turno.detenido) return;
      var docs = buscar(texto);
      if (!docs.length) {
        r.innerHTML = "<p>No encontré nada sobre eso en PERÚ INFORMADO. Prueba con otras palabras o pregunta por noticias recientes, economía, salud, El Niño, cines o términos del glosario.</p>"; return;
      }
      if (!ENDPOINT) { previas = docs; r.innerHTML = "<p>Esto es lo que encontré:</p>" + resultadosHTML(docs); return; }
      return consultar(texto, docs, r, turno);
    }).catch(function () { r.innerHTML = "<p>Ocurrió un error al buscar. Recarga la página e inténtalo otra vez.</p>"; })
      .then(function () {
        if (enCurso !== turno) return;
        enCurso = null; ocupado(false); $("ch-sr").textContent = r.innerText.slice(0, 600); alFinal(r);
      });
  }

  function consultar(texto, docs, r, turno) {
    var acumulado = "", usadas = [], fin = null, fallo = null, pendiente = false;
    var reloj = setTimeout(function () { fallo = "otro"; turno.ctrl.abort(); }, ESPERA);
    function pintar() {
      pendiente = false; if (enCurso !== turno) return;
      var pegado = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
      r.innerHTML = formato(acumulado, docs, usadas); if (pegado) alFinal();
    }
    function procesar(l) {
      if (!l.trim()) return; var o = JSON.parse(l);
      if (o.fuentes) usadas = o.fuentes;
      if (o.t) { clearTimeout(reloj); acumulado += o.t; if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); } }
      if (o.fin) fin = o.fin;
      if (o.error) fallo = o.error;
    }
    return fetch(ENDPOINT, {
      method: "POST", signal: turno.ctrl.signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pregunta: texto, ids: docs.map(function (d) { return d.id; }), historial: historial.slice(-6), sitio: location.origin + location.pathname.replace(/[^/]*$/, "") })
    }).then(function (res) {
      if (!res.ok || !res.body) return res.json().catch(function () { return {}; }).then(function (j) { fallo = j.error || "otro"; });
      var lector = res.body.getReader(), dec = new TextDecoder(), resto = "";
      return (function leer() {
        return lector.read().then(function (p) {
          resto += dec.decode(p.value || new Uint8Array(), { stream: !p.done });
          var ls = resto.split("\n"); resto = ls.pop(); ls.forEach(procesar);
          if (p.done) { procesar(resto); return; }
          return leer();
        });
      })();
    }).catch(function () { if (!turno.detenido) fallo = fallo || "otro"; }).then(function () {
      clearTimeout(reloj); if (enCurso !== turno) return; // se inició otra conversación
      if (fin === "refusal") { r.innerHTML = "<p>No puedo responder esa pregunta. Estas publicaciones de la página pueden servirte:</p>" + resultadosHTML(docs); return; }
      if (!acumulado.trim()) {
        if (turno.detenido) { r.innerHTML = '<p class="ch-av">Respuesta detenida.</p>'; return; }
        previas = docs; r.innerHTML = '<p class="ch-av">' + (AVISOS[fallo] || AVISOS.otro) + "</p>" + resultadosHTML(docs); return;
      }
      var ns = citadas(acumulado, docs, usadas), incompleta = turno.detenido || fallo || fin !== "end_turn";
      r.innerHTML = formato(acumulado, docs, usadas) + (incompleta ? '<p class="ch-av">' + (turno.detenido ? "Respuesta detenida." : "La respuesta quedó incompleta.") + "</p>" : "") +
        (ns.length ? '<div class="ch-fs"><b>Fuentes</b><ul>' + ns.map(function (n) { return fuenteHTML(docs[n - 1], n); }).join("") + "</ul></div>" : "");
      previas = ns.length ? ns.map(function (n) { return docs[n - 1]; }) : docs;
      // Los números de cita solo valen para su turno: no se reenvían.
      historial.push({ role: "user", content: texto }, { role: "assistant", content: acumulado.replace(/\s*\[[\d,\s]+\]/g, "").slice(0, 1500) });
    });
  }
  function detener() { if (enCurso) { enCurso.detenido = true; enCurso.ctrl.abort(); } }

  boton.onclick = function () { abierto ? cerrar(true) : abrir(); };
  $("ch-x").onclick = function () { cerrar(true); };
  $("ch-nueva").onclick = function () { detener(); enCurso = null; historial = []; previas = []; ocupado(false); $("ch-sr").textContent = ""; inicio(); q.focus(); };
  $("ch-f").onsubmit = function (e) { e.preventDefault(); if (enCurso) detener(); else preguntar(q.value); };
  q.oninput = altura;
  q.onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!enCurso) preguntar(q.value); } };
  panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); cerrar(true); } });
  log.addEventListener("click", function (e) {
    var s = e.target.closest(".ch-sug button"); if (s) { preguntar(s.textContent); return; }
    if (e.target.closest("[data-interno]") && matchMedia("(max-width:719px)").matches) cerrar(false);
  });
})();
