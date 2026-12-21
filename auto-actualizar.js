/* Willy Digital: recarga automática de las páginas abiertas.
 * El sitio se vuelve a publicar cada dos horas (reloj.yml + sincronizar.yml) y cada
 * publicación deja una marca nueva en sync-status.json. Este script revisa esa marca
 * cada 15 minutos y al volver a la pestaña; si cambió, recarga la página y conserva
 * la posición de lectura. No recarga mientras se escribe en un campo, se reproduce
 * audio o video, o se usa un reproductor incrustado: lo intenta en la revisión siguiente.
 * Respaldo: si la marca no se puede leer, recarga cada 2 horas con las mismas reglas. */
(function () {
  'use strict';
  var BASE = '/Willy-Digital/';
  var REVISAR = 15 * 60 * 1000, RESPALDO = 2 * 60 * 60 * 1000;
  var CLAVE = 'wd-scroll:' + location.pathname + location.hash;
  var inicio = Date.now(), marca = null;

  try {
    var y = sessionStorage.getItem(CLAVE);
    if (y !== null) {
      sessionStorage.removeItem(CLAVE);
      addEventListener('load', function () { setTimeout(function () { scrollTo(0, +y); }, 300); });
    }
  } catch (e) {}

  function leer() {
    return fetch(BASE + 'sync-status.json?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { return d && d.synced_at ? d.synced_at : null; })
      .catch(function () { return null; });
  }

  function ocupado() {
    var a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.tagName === 'IFRAME' || a.isContentEditable)) return true;
    var medios = document.querySelectorAll('audio, video');
    for (var i = 0; i < medios.length; i++) if (!medios[i].paused && !medios[i].ended) return true;
    return false;
  }

  function recargar() {
    if (ocupado()) return;
    try { sessionStorage.setItem(CLAVE, String(scrollY)); } catch (e) {}
    location.reload();
  }

  function revisar() {
    leer().then(function (v) {
      if (v === null) { if (Date.now() - inicio >= RESPALDO) recargar(); return; }
      if (marca === null) { marca = v; return; }
      if (v !== marca) recargar();
    });
  }

  leer().then(function (v) { marca = v; });
  setInterval(revisar, REVISAR);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) revisar(); });
})();
