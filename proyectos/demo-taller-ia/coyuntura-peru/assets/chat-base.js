/* PERÚ INFORMADO · base de conocimiento del asistente.
 * Convierte los datos publicados en documentos citables y busca los más pertinentes.
 * Lo usan la web (búsqueda) y el servicio chatbot-peru (texto de cada documento), para que ambos
 * partan del mismo contenido. No accede a la red ni al DOM.
 */
(function (global) {
  "use strict";
  var DIA = 864e5;

  function norm(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function limpio(s) { return String(s == null ? "" : s).replace(/\{\{[a-z0-9-]+\|([^}]+)\}\}/g, "$1").replace(/\s+/g, " ").trim(); }
  function unir(partes) {
    return partes.map(limpio).filter(Boolean).map(function (t) { return /[.!?…:]$/.test(t) ? t : t + "."; }).join(" ");
  }
  function fecha(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (m) return m[3] + "/" + m[2] + "/" + m[1];
    var t = Date.parse(iso || ""); if (!t) return "";
    var l = new Date(t - 5 * 36e5).toISOString(); // hora de Lima (UTC−5, sin horario de verano)
    return l.slice(8, 10) + "/" + l.slice(5, 7) + "/" + l.slice(0, 4);
  }
  function numero(v, dec) { // 34576665 → «34 576 665»; 3.4767 → «3,4767»
    var p = Number(v).toFixed(dec).split(".");
    return p[0].replace(/\B(?=(\d{3})+$)/g, " ") + (p[1] ? "," + p[1] : "");
  }

  /* ───── documentos ───── */
  function docNoticia(it) {
    var cuerpo = limpio(it.sintesis || it.resumen), partes = [cuerpo], base = norm(cuerpo);
    [it.resumen].concat(it.puntos || []).forEach(function (p) {
      p = limpio(p); if (!p || base.indexOf(norm(p).slice(0, 60)) >= 0) return;
      partes.push(p); base += " " + norm(p);
    });
    (it.datos || []).forEach(function (d) { if (d && d.c && base.indexOf(norm(d.v)) < 0) partes.push(d.v + ": " + d.c); });
    return { id: "n:" + it.id, tipo: it.genero === "opinion" ? "opinión" : it.genero === "analisis" ? "análisis" : "noticia",
      titulo: limpio(it.titulo), texto: unir(partes).slice(0, 1800), fuente: limpio(it.fuente), fecha: it.fecha || "",
      sector: it.sector || "", ambito: it.ambito || "", url: it.url_medio || it.url };
  }
  function docsDatosVivos(not) {
    var out = [], tc = not.indicadores && not.indicadores.tipo_cambio, s = (tc && tc.serie) || [];
    if (s.length) {
      var u = s[s.length - 1], a = s[0];
      out.push({ id: "d:tc", tipo: "dato", titulo: "Tipo de cambio: dólar en soles (USD/PEN)", fuente: tc.fuente || "BCRP", fecha: u.f, sector: "economia", url: "#/datos",
        texto: "El dólar está en S/ " + numero(u.v, 4) + " al " + fecha(u.f) + ". " + (a.f !== u.f ? "El " + fecha(a.f) + " estaba en S/ " + numero(a.v, 4) + "." : "") });
    }
    Object.keys(not.datos_bm || {}).forEach(function (k) {
      var b = not.datos_bm[k], v = (b.serie || []).slice(-3); if (!v.length) return;
      var dec = b.unidad === "personas" ? 0 : 1;
      out.push({ id: "d:" + k, tipo: "dato", titulo: b.nombre + " del Perú (serie anual)", fuente: b.fuente || "Banco Mundial", fecha: "", sector: "economia", url: "#/datos",
        texto: b.nombre + " (" + b.unidad + "): " + v.map(function (x) { return x.a + ": " + numero(x.v, dec); }).join("; ") + "." });
    });
    if (not.enfen && not.enfen.numero) out.push({ id: "d:enfen", tipo: "dato", titulo: "Último comunicado oficial del ENFEN sobre El Niño costero", fuente: "ENFEN", fecha: not.enfen.comprobado || "", sector: "nino", url: not.enfen.url,
      texto: "El comunicado más reciente detectado es el N.° " + not.enfen.numero + (not.enfen.fecha ? ", del " + fecha(not.enfen.fecha) : "") + ". Su contenido se consulta en la web oficial. Los análisis de esta página pueden corresponder a un comunicado anterior." });
    return out;
  }
  function docsNoticias(not) { return ((not && not.items) || []).map(docNoticia).concat(docsDatosVivos(not || {})); }

  function docsEditorial(ed, tal) {
    var out = [];
    function add(d) { d.texto = limpio(d.texto); out.push(d); }
    function indicador(d, id, sector) {
      add({ id: id, tipo: "dato", titulo: limpio(d.k), fuente: d.fp || d.f, fecha: "", sector: sector, url: d.u || "#/datos",
        texto: unir([d.k + ": " + d.v + (d.un ? " (" + d.un + ")" : ""), d.corte ? "Corte: " + d.corte : "", d.n, d.c, d.e]) });
    }
    (ed.indicadores || []).forEach(function (d, i) { indicador(d, "i:" + i, ""); });
    ((ed.datos && ed.datos.grupos) || []).forEach(function (g) { g.items.forEach(function (d, i) { indicador(d, "i:" + g.id + "-" + (d.id || i), g.id); }); });
    if (ed.nino) {
      add({ id: "e:nino", tipo: "análisis", titulo: "El Niño costero: estado, pronóstico y riesgos", fuente: "PERÚ INFORMADO, con datos del ENFEN", fecha: ed.nino.corte || "", sector: "nino", url: "#/s/nino",
        texto: unir((ed.nino.tres || []).map(function (x) { return x.k + ": " + x.v + ". " + x.d + " Fuente: " + x.f; }).concat("Corte del texto: comunicado N.° " + ed.nino.comunicadoRef)) });
      add({ id: "e:nino-linea", tipo: "análisis", titulo: "Cronología de los comunicados del ENFEN sobre El Niño", fuente: "PERÚ INFORMADO, con datos del ENFEN", fecha: ed.nino.corte || "", sector: "nino", url: "#/s/nino",
        texto: unir((ed.nino.linea || []).map(function (x) { return x.c + (x.f ? " (" + x.f + ")" : "") + ": " + x.x; })) });
    }
    if (ed.hilo) add({ id: "e:hilo", tipo: "análisis", titulo: ed.hilo.titulo, fuente: "PERÚ INFORMADO", fecha: ed.corte || "", sector: "coyuntura", url: "#/a/hilo",
      texto: unir(ed.hilo.puntos.map(function (p) { return p.k + ": " + p.t; })) });
    (ed.insights || []).forEach(function (x) {
      var id = x.id || x.sector, art = (ed.articulos || {})[id] || {};
      add({ id: "e:" + id, tipo: "análisis", titulo: x.titulo, fuente: "PERÚ INFORMADO, con " + (x.fuentes || []).map(function (f) { return f.n; }).join(", "), fecha: x.corte || ed.corte || "", sector: x.sector, url: "#/a/" + id,
        texto: unir([x.resumen, x.paraTi, art.contexto]) });
    });
    (ed.sectores || []).concat(ed.brujula || []).forEach(function (s) {
      add({ id: "s:" + s.id, tipo: "guía", titulo: s.nombre + ": lo esencial", fuente: "PERÚ INFORMADO", fecha: "", sector: s.id, url: s.id === "brujula" ? "#/ruta" : "#/s/" + s.id, texto: unir([s.lema].concat(s.esencial || [])) });
    });
    (ed.glosario || []).forEach(function (g) {
      add({ id: "g:" + g.id, tipo: "definición", titulo: g.t, fuente: "Glosario de PERÚ INFORMADO", fecha: "", sector: g.s, url: "#/glosario", texto: g.d });
    });
    add({ id: "p:sitio", tipo: "página", titulo: "Acerca de PERÚ INFORMADO: qué es, cómo se actualiza y qué fuentes o medios usa", fuente: "PERÚ INFORMADO", fecha: "", sector: "", url: "#/fuentes",
      texto: "Proyecto educativo para entender la coyuntura peruana. No sustituye a las fuentes oficiales ni está afiliado a los medios citados. Las noticias se actualizan de forma automática varias veces al día. Medios e instituciones del directorio: " + (ed.fuentes || []).map(function (f) { return f.n; }).join(", ") + "." });
    if (tal) {
      var a = tal.autor || {};
      add({ id: "p:talleres", tipo: "página", titulo: "Talleres de inteligencia artificial y autor de la página", fuente: "PERÚ INFORMADO", fecha: "", sector: "", url: "#/talleres",
        texto: unir(["Autor: " + a.nombre + ", " + a.titulo, a.resumen].concat((tal.talleres || []).map(function (t) { return "Taller «" + t.nombre + "» (" + t.para + "): " + t.desc + (t.detalle ? " " + t.detalle : ""); }), "Los precios y fechas se consultan por WhatsApp desde la página de talleres")) });
    }
    return out;
  }

  function docsCines(cin) {
    var pel = (cin && cin.peliculas) || [];
    if (!pel.length) return [];
    var out = pel.map(function (p) {
      var dias = {}, cad = (p.cines || []).map(function (c) {
        var ciu = {}; Object.keys(c.dias || {}).forEach(function (d) { dias[d] = 1; c.dias[d].forEach(function (x) { ciu[x] = 1; }); });
        return c.cadena + " (" + Object.keys(ciu).slice(0, 12).join(", ") + ")";
      }), ds = Object.keys(dias).sort();
      return { id: "c:" + p.id, tipo: "película", titulo: p.titulo, fuente: "Cartelera de cines", fecha: cin.corte || "", sector: "cines", url: "#/cines",
        texto: unir([p.sinopsis, (p.generos || []).length ? "Géneros: " + p.generos.join(", ") : "", (p.reparto || []).length ? "Reparto: " + p.reparto.join(", ") : "", p.origen ? "Origen: " + p.origen : "",
          cad.length ? "Funciones registradas en " + cad.join("; ") : "", ds.length ? "Días con funciones: " + fecha(ds[0]) + (ds.length > 1 ? " a " + fecha(ds[ds.length - 1]) : "") : ""]) };
    });
    out.push({ id: "c:*", tipo: "cartelera", titulo: "Películas en cartelera en los cines del Perú", fuente: "Cartelera de cines", fecha: cin.corte || "", sector: "cines", url: "#/cines",
      texto: "Películas con funciones registradas al " + fecha(cin.corte) + ": " + pel.map(function (p) { return p.titulo; }).join("; ") + "." });
    return out;
  }

  /* ───── búsqueda ───── */
  var VACIAS = {};
  ("a al algo algun alguna algunas algunos ante aqui asi aun aunque bajo bien cada casi como con contra cual cuales cualquier cuando cuanta cuantas cuanto cuantos cuentame da dame dar de decir del desde dice dicen dime donde dos e el ella ellas ellos en entre era es esa esas ese eso esos esta estan estar estas este esto estos explica explicame fue fueron ha habla hablame hace hacer han hasta hay hoy informacion la las le les lo los mas me mi mucho muestrame muy nada ni no nos o otra otro para pasa pasando paso pero podria por porque puede pueden puedo que quien quienes quiero saber se segun ser si sin sobre son su sus tambien tan te tiene tienen todo todos tu un una uno unos va van ver y ya yo " +
    "noticia noticias novedad novedades ultima ultimas ultimo ultimos reciente recientes actual actualmente actualidad ahora resumen resume resumeme resumir titular titulares importante importantes principal principales dia semana peru peruano peruana pais gracias hola favor " +
    "of the and").split(" ").forEach(function (w) { VACIAS[w] = 1; });
  function raiz(w) {
    if (/^\d/.test(w) || w.length < 4) return w;
    w = w.replace(/([^aeiou])es$/, "$1").replace(/s$/, "");
    return w.length > 4 ? w.replace(/[aeo]$/, "") : w;
  }
  function palabras(t) { return norm(t).replace(/(\d)[.,](\d)/g, "$1_$2").split(/[^a-z0-9_ñ]+/).filter(Boolean); }
  function terminos(t) { return palabras(t).filter(function (w) { return !VACIAS[w] && (w.length > 1); }).map(raiz); }

  var SINONIMOS = [
    [/\bdolar(es)?\b/, "tipo cambio usd"], [/\btipo de cambio\b/, "dolar"], [/\bprecios?\b|\bcosto de vida\b/, "inflacion"],
    [/\bia\b/, "inteligencia artificial"], [/\binteligencia artificial\b/, "ia"], [/\bsueldos?\b/, "salario remuneracion ingreso"], [/\btrabajo\b/, "empleo desempleo"],
    [/\bpeliculas?\b|\bcartelera\b|\bcines?\b/, "cine cartelera pelicula"], [/\bpbi\b/, "crecimiento producto"], [/\bcrecimiento\b|\bcrece\b/, "pbi"],
    [/\bcursos?\b|\bcapacitacion\b/, "taller"], [/\bautor(a)?\b|\bcreador\b/, "autor"], [/\bfenomeno\b|\bel nino\b/, "enfen costero"], [/\bfutbol\b/, "liga clausura"],
    [/\bpoblacion\b|\bhabitantes\b/, "poblacion personas"], [/\bpresident[ea]\b/, "presidenta juro ejecutivo gobierno"]
  ];
  var SECTORES = [["politica", /\bpolitic\w*|\bcongreso\b|\bgobierno\b/], ["economia", /\beconomi\w*|\bfinanzas\b/], ["salud", /\bsalud\b/], ["deporte", /\bdeportes?\b|\bdeportiv\w*|\bfutbol\b/],
    ["tecnologia", /\btecnologi\w*/], ["ia", /\bia\b|\binteligencia artificial\b/], ["nino", /\bel nino\b|\bclima\b|\blluvias?\b/], ["investigacion", /\bcorrupcion\b|\binvestigacion(es)?\b/], ["mundo", /\bmundo\b|\bmundial(es)?\b|\binternacional(es)?\b/], ["cines", /\bpeliculas?\b|\bcartelera\b|\bcines?\b/]];
  var PIDE_ULTIMO = /\bhoy\b|\bultim[oa]s?\b|\bnovedad(es)?\b|\bnoticias?\b|\btitulares\b|\bresum\w+|\breciente(s)?\b|\bque (esta )?pas(o|a|ando)\b|\bimportante(s)?\b|\bactualidad\b/;

  function Indice(docs, ahora) {
    var df = {}, total = 0;
    this.ahora = ahora || Date.now();
    this.docs = docs.map(function (d) {
      var tf = {}, n = 0;
      terminos(d.titulo).forEach(function (w) { tf[w] = (tf[w] || 0) + 3; n += 2; });
      terminos(d.texto + " " + d.fuente).forEach(function (w) { tf[w] = (tf[w] || 0) + 1; n++; });
      Object.keys(tf).forEach(function (w) { df[w] = (df[w] || 0) + 1; });
      total += n; return { d: d, tf: tf, n: n };
    });
    this.df = df; this.media = total / Math.max(1, docs.length);
  }
  function esPrensa(d) { return d.id.slice(0, 2) === "n:"; }
  Indice.prototype.vigencia = function (d) { // solo las noticias pierden peso con el tiempo
    if (!esPrensa(d)) return 1;
    var dias = Math.max(0, (this.ahora - (Date.parse(d.fecha) || 0)) / DIA);
    return 0.6 + 0.8 * Math.exp(-dias / 3);
  };
  Indice.prototype.buscar = function (pregunta, opciones) {
    var o = opciones || {}, max = o.max || 10, q = norm(pregunta), pesos = {}, yo = this, N = this.docs.length;
    function sumar(lista, peso) { lista.forEach(function (w) { pesos[w] = Math.max(pesos[w] || 0, peso); }); }
    var propios = terminos(pregunta); sumar(propios, 1);
    SINONIMOS.forEach(function (s) { if (s[0].test(q)) sumar(terminos(s[1]), 0.5); });
    var sectores = SECTORES.filter(function (s) { return s[1].test(q); }).map(function (s) { return s[0]; }), ultimo = PIDE_ULTIMO.test(q);
    if (!propios.length && !sectores.length) return ultimo ? this.ultimas(max) : [];
    var define = /\bque (es|son|significa)\b|\bdefin\w+|\bsignifica\b/.test(q), claves = Object.keys(pesos);
    var res = this.docs.map(function (x) {
      var p = 0, propia = false;
      claves.forEach(function (w) {
        var f = x.tf[w]; if (!f) return;
        var idf = Math.log(1 + (N - yo.df[w] + 0.5) / (yo.df[w] + 0.5));
        p += pesos[w] * idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * x.n / yo.media));
        if (pesos[w] === 1) propia = true;
      });
      var delSector = sectores.indexOf(x.d.sector) >= 0;
      if (delSector) p += ultimo && esPrensa(x.d) ? 4 : 1;
      if (delSector && x.d.id === "c:*") p += 12; // la lista completa va antes que cada película
      if (/^[esg]:/.test(x.d.id)) p *= 1.15;
      if (define && x.d.tipo === "definición" && propia) p *= 1.6;
      return { d: x.d, p: p * yo.vigencia(x.d) };
    }).filter(function (r) { return r.p > 0; }).sort(function (a, b) { return b.p - a.p; });
    if (!res.length) return [];
    var corte = Math.max(res[0].p * 0.3, 1.2);
    return res.filter(function (r) { return r.p >= corte; }).slice(0, max).map(function (r) { return r.d; });
  };
  // Últimas noticias del Perú repartidas por sector, para «¿qué pasó hoy?».
  Indice.prototype.ultimas = function (max) {
    var grupos = {}, orden = [], out = [];
    var notas = this.docs.map(function (x) { return x.d; }).filter(function (d) { return esPrensa(d) && d.tipo === "noticia" && d.ambito === "peru"; })
      .sort(function (a, b) { return (Date.parse(b.fecha) || 0) - (Date.parse(a.fecha) || 0); });
    notas.forEach(function (d) { if (!grupos[d.sector]) { grupos[d.sector] = []; orden.push(d.sector); } grupos[d.sector].push(d); });
    ["mundo", "deporte", "coyuntura"].forEach(function (s) { var i = orden.indexOf(s); if (i >= 0) orden.push(orden.splice(i, 1)[0]); });
    for (var i = 0; out.length < max && orden.some(function (s) { return grupos[s][i]; }); i++) orden.forEach(function (s) { if (grupos[s][i] && out.length < max) out.push(grupos[s][i]); });
    return out;
  };

  global.PERU_CHAT_BASE = { docNoticia: docNoticia, docsNoticias: docsNoticias, docsDatosVivos: docsDatosVivos, docsEditorial: docsEditorial, docsCines: docsCines,
    Indice: Indice, terminos: terminos, fecha: fecha, norm: norm };
})(typeof window !== "undefined" ? window : globalThis);
