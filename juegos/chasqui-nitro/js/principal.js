/* =====================================================================
 * principal.js · Guardado, flujo entre pantallas y bucle principal
 * ===================================================================== */
'use strict';
(function (CN) {
  const UI = CN.ui, lienzo = document.getElementById('lienzo'), ctx = lienzo.getContext('2d', { alpha: false });
  const PASO = 1 / 60;
  CN.sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Guardado local ----------
   * El dinero y las mejoras (por piloto) se conservan entre visitas. Si el
   * navegador bloquea localStorage, se juega igual sin guardar. */
  const CLAVE = 'chasqui-nitro-v1';
  const nuevo = () => ({ dinero: 300, mejoras: {}, marcas: {}, piloto: 'killa', dif: 'normal', vueltas: 3, rivales: true, sonido: true });
  CN.datos = nuevo();
  try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g && typeof g === 'object') Object.assign(CN.datos, g); } catch (e) { /* sin guardado */ }
  if (!CN.piloto(CN.datos.piloto)) CN.datos.piloto = 'killa';
  if (!CN.DIFICULTAD[CN.datos.dif]) CN.datos.dif = 'normal';
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(CN.datos)); } catch (e) { /* sin guardado */ } };
  CN.mejorasDe = (id) => CN.datos.mejoras[id] || (CN.datos.mejoras[id] = { motor: 0, llantas: 0, blindaje: 0, arma: 0 });
  CN.audio.activo = CN.datos.sonido !== false;

  /* ---------- Estado global ---------- */
  let ses = null, fase = 'menu', camp = null, pend = null, repetir = null;   // fase: menu | juego | pausa
  CN.enJuego = () => fase === 'juego';
  CN.sesion = () => ses;                                                     // útil para depurar

  /* Construir una pista cuesta unas décimas de segundo: se guardan las dos últimas. */
  const cache = [];
  function pista(def) {
    let p = cache.find((c) => c.def === def);
    if (!p) { p = new CN.Pista(def); cache.unshift(p); if (cache.length > 2) cache.pop(); }
    for (const c of p.cajas) c.espera = 0; for (const s of p.solidos) s.espera = 0;
    return p;
  }

  function fondoDemo() {
    if (ses && ses.demo) return;
    ses = new CN.Sesion({ demo: true, pista: pista(cache[0] && !cache[0].arena ? cache[0].def : CN.PISTAS[0]), dif: 'normal' });
  }

  /* ---------- Menús ---------- */
  function menu() {
    fase = 'menu'; camp = null; CN.audio.enCarrera = false; UI.hud(false); fondoDemo();
    let seguro = false;
    UI.portada({
      campeonato: () => elegirPiloto('campeonato'), batalla: () => elegirPiloto('batalla'), practica: () => elegirPiloto('practica'),
      taller: () => tallerLibre(CN.datos.piloto), sonido: alternarSonido,
      borrar: (b) => { if (!seguro) { seguro = true; b.textContent = 'Toca de nuevo para borrar'; return; } const s = CN.datos.sonido; CN.datos = nuevo(); CN.datos.sonido = s; guardar(); menu(); },
    });
  }
  function alternarSonido() { CN.datos.sonido = CN.audio.alternar(); guardar(); UI.textoSonido(); }
  const cambiarDif = (b) => { CN.datos.dif = b.dataset.v; UI.textoDif(b.dataset.v); UI.marcar('dif', b.dataset.v); guardar(); };

  function elegirPiloto(modo) {
    const t = { campeonato: 'Campeonato: cuatro carreras con el mismo vehículo.', batalla: 'Batalla: un solo intento, sin reapariciones.', practica: 'Práctica: pista libre.' }[modo];
    UI.pilotos(t, CN.datos.piloto, CN.datos.dif, {
      cambio: (id) => { CN.datos.piloto = id; }, dif: cambiarDif, volver: menu,
      seguir: () => { guardar(); if (modo === 'campeonato') iniciarCampeonato(); else if (modo === 'batalla') elegirArena(); else elegirPista(); },
    });
  }
  function elegirArena() {
    UI.pistas(CN.ARENAS, 'Arena', '', { volver: () => elegirPiloto('batalla'), ir: (b) => jugar({ modo: 'batalla', def: CN.ARENAS.find((d) => d.id === b.dataset.id) }) });
  }
  function elegirPista() {
    const D = CN.datos, op = (a, v, t, si) => `<button class="b chico" data-a="${a}" data-v="${v}" aria-pressed="${si}">${t}</button>`;
    UI.pistas(CN.PISTAS, 'Pista', `<div class="opciones"><span>Vueltas</span>${[1, 3, 5].map((n) => op('vueltas', n, n, n === D.vueltas)).join('')}</div><div class="opciones"><span>Rivales</span>${op('rivales', 'true', 'Con rivales', D.rivales)}${op('rivales', 'false', 'Pista vacía', !D.rivales)}</div>`, {
      volver: () => elegirPiloto('practica'),
      vueltas: (b) => { D.vueltas = +b.dataset.v; UI.marcar('vueltas', D.vueltas); guardar(); },
      rivales: (b) => { D.rivales = b.dataset.v === 'true'; UI.marcar('rivales', D.rivales); guardar(); },
      ir: (b) => jugar({ modo: 'practica', def: CN.PISTAS.find((d) => d.id === b.dataset.id), vueltas: D.vueltas, solo: !D.rivales }),
    });
  }
  function comprar(id, pieza) {
    const m = CN.mejorasDe(id), p = CN.PRECIOS[m[pieza]];
    if (p === undefined || CN.datos.dinero < p) { CN.audio.fx('no'); return; }
    CN.datos.dinero -= p; m[pieza]++; guardar(); CN.audio.fx('dinero');
  }
  function tallerLibre(id, foco) {
    UI.taller(id, { libre: true, foco }, {
      volver: menu, comprar: (b) => { comprar(id, b.dataset.v); tallerLibre(id, b.dataset.v); },
      otro: () => { const i = CN.PILOTOS.findIndex((p) => p.id === id), s = CN.PILOTOS[(i + 1) % CN.PILOTOS.length].id; CN.datos.piloto = s; guardar(); tallerLibre(s); document.querySelector('[data-a="otro"]').focus(); },
    });
  }

  /* ---------- Campeonato ---------- */
  function iniciarCampeonato() { camp = { i: 0, det: {}, dif: CN.datos.dif }; for (const p of CN.PILOTOS) camp.det[p.id] = []; carreraCampeonato(); }
  function carreraCampeonato() {
    // Los rivales también mejoran sus vehículos a medida que avanza el torneo.
    jugar({ modo: 'campeonato', def: CN.PISTAS[camp.i], vueltas: CN.PISTAS[camp.i].vueltas, nivelIA: camp.i * 0.4 });
  }
  const suma = (a) => a.reduce((x, y) => x + y, 0);
  function tablaCampeonato() {
    const filas = CN.PILOTOS.map((p) => ({ id: p.id, det: camp.det[p.id], total: suma(camp.det[p.id]), yo: p.id === CN.datos.piloto })).sort((a, b) => b.total - a.total || Math.max(...b.det) - Math.max(...a.det));
    const n = CN.PISTAS.length, fin = camp.i >= n, pos = filas.findIndex((f) => f.yo);
    let sub = `Después de ${camp.i} de ${n} carreras. Sigue ${fin ? '' : CN.PISTAS[camp.i].nombre}.`;
    if (fin) {
      const pr = Math.round(CN.PREMIO_FINAL[pos] * CN.DIFICULTAD[camp.dif].pago); if (!camp.pagado) { camp.pagado = true; CN.datos.dinero += pr; guardar(); }
      sub = pr ? `Terminas ${pos + 1}º y cobras ${CN.soles(pr)} de premio final.` : `Terminas ${pos + 1}º. El premio final es para los tres primeros.`;
    }
    UI.tabla({ titulo: fin ? (pos === 0 ? 'Campeonato ganado' : 'Fin del campeonato') : 'Tabla del campeonato', sub, pistas: CN.PISTAS.map((p) => p.tipo), filas,
      botones: fin ? '<button class="b" data-a="menu">Menú</button><i class="sep"></i><button class="b fuerte" data-a="otra" data-foco>Jugar otro campeonato</button>' : '<button class="b" data-a="menu">Dejar el campeonato</button><i class="sep"></i><button class="b fuerte" data-a="taller" data-foco>Ir al taller</button>' },
    { menu, otra: () => elegirPiloto('campeonato'), taller: () => tallerCampeonato() });
  }
  function tallerCampeonato(foco) {
    const id = CN.datos.piloto;
    UI.taller(id, { siguiente: 'Correr en ' + CN.PISTAS[camp.i].nombre, foco }, { salir: menu, seguir: carreraCampeonato, comprar: (b) => { comprar(id, b.dataset.v); tallerCampeonato(b.dataset.v); } });
  }

  /* ---------- Partida ---------- */
  function jugar(o) {
    repetir = o; fase = 'menu'; UI.hud(false); UI.cargando(o.def.nombre, CN.datos.piloto, o.solo);
    // La presentación de pilotos se ve un momento; mientras tanto hay tiempo de armar la pista.
    const n = pend = {}; setTimeout(() => { if (pend === n) empezar(o); }, 1900);
  }
  function empezar(o) {
    pend = null;
    const D = CN.datos, dif = CN.DIFICULTAD[D.dif], niv = Object.assign({}, CN.mejorasDe(D.piloto));
    // Fuera del campeonato, los rivales se ajustan a la mitad de tu nivel medio.
    const base = o.nivelIA !== undefined ? o.nivelIA : suma(Object.values(niv)) / 4 * 0.7;
    ses = new CN.Sesion({ modo: o.modo, pista: pista(o.def), vueltas: o.vueltas, piloto: D.piloto, niveles: niv, dif: D.dif, nivelIA: Math.min(3, base * dif.nivel + dif.extra), solo: o.solo });
    UI.ocultar(); UI.prepararHud(ses); UI.hud(true); fase = 'juego'; CN.audio.enCarrera = true; acum = 0;
  }
  function pausar() {
    if (fase !== 'juego') return;
    fase = 'pausa'; CN.audio.motor(0, false);
    UI.pausa({ seguir: reanudar, sonido: alternarSonido, salir: () => { ses = null; menu(); }, reiniciar: () => jugar(repetir) });
  }
  function reanudar() { UI.ocultar(); fase = 'juego'; UI.hud(true); }
  CN.perderFoco = () => { if (fase === 'juego' && !CN.autopiloto) pausar(); };

  function terminar() {
    const s = ses, j = s.jugador, D = CN.datos, modo = s.o.modo; fase = 'menu'; CN.audio.enCarrera = false; CN.audio.motor(0, false); UI.hud(false);
    s.cerrar();
    const factor = CN.FACTOR_MODO[modo] * s.dif.pago, premio = s.o.solo ? 0 : Math.round(CN.PREMIO[j.puesto - 1] * factor / 10) * 10, total = premio + j.ganado;
    D.dinero += total;
    let marca = '';
    if (!s.batalla && j.tiempo && s.vueltas === 3) { const id = s.pista.def.id; if (!D.marcas[id] || j.tiempo < D.marcas[id]) { marca = 'Mejor tiempo personal en esta pista.'; D.marcas[id] = j.tiempo; } }
    if (camp && modo === 'campeonato') { s.tabla.forEach((a, i) => camp.det[a.p.id].push(CN.PUNTOS[i])); camp.i++; }
    guardar();
    const lugar = s.o.solo ? 'Vuelta completada' : j.puesto === 1 ? 'Primer lugar' : `Llegaste ${j.puesto}º`;
    UI.resultados({
      titulo: s.batalla ? (j.muerto ? `Eliminado en el puesto ${j.puesto}` : 'Último en pie') : lugar, sub: s.pista.def.nombre + ', dificultad ' + s.dif.nombre.toLowerCase(), batalla: s.batalla, puntos: modo === 'campeonato', marca, total,
      filas: s.tabla.map((a) => ({ id: a.p.id, yo: a.humano, tiempo: a.tiempo, bajas: a.bajas, vivo: !a.muerto })),
      cobro: [[s.o.solo ? 'Premio (pista vacía no paga)' : `Premio por llegar ${j.puesto}º`, premio], [`Rivales eliminados (${j.bajas})`, j.pagos.bajas], ['Impactos', j.pagos.impactos], ['Cajas de dinero', j.pagos.cajas]],
      botones: modo === 'campeonato' ? '<i class="sep"></i><button class="b fuerte" data-a="tabla" data-foco>Ver tabla del campeonato</button>'
        : '<button class="b" data-a="menu">Menú</button><button class="b" data-a="taller">Taller</button><i class="sep"></i><button class="b fuerte" data-a="repetir" data-foco>Jugar de nuevo</button>',
    }, { menu, tabla: tablaCampeonato, taller: () => tallerLibre(D.piloto), repetir: () => jugar(repetir) });
    ses = null;
  }

  /* ---------- Teclado y mando fuera de la conducción ---------- */
  CN.tecla = (e) => {
    const k = e.code;
    if (k === 'KeyM') { alternarSonido(); return; }
    if (fase === 'juego') { if (k === 'Escape' || k === 'KeyP') pausar(); return; }
    if (fase === 'pausa' && (k === 'Escape' || k === 'KeyP' || k === 'Atras')) { reanudar(); return; }
    if (k.startsWith('Arrow')) { e.preventDefault(); UI.navegar(k); }
    else if ((k === 'Escape' || k === 'Atras') && UI.acc.volver) UI.acc.volver();
    else if (k === 'Enter' && e.deMando && document.activeElement) document.activeElement.click();
  };
  document.getElementById('h-pausa').addEventListener('click', pausar);
  CN.entrada.conectarTactiles();

  /* ---------- Bucle principal ----------
   * Simulación a paso fijo (60 Hz) y dibujo interpolado: el juego avanza a la
   * misma velocidad en pantallas de 60, 120 o 144 Hz. */
  let acum = 0, ant = 0, W = 0, H = 0, escala = 1, lento = 0, cuadros = 0, remedir = false;
  function medir() {
    W = innerWidth; H = innerHeight;
    const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H))) * escala;   // tope de ~3.2 Mpx
    lienzo.width = Math.max(1, Math.round(W * d)); lienzo.height = Math.max(1, Math.round(H * d)); lienzo.d = d;
  }
  addEventListener('resize', () => { remedir = true; }); medir();

  function cuadro(ms) {
    requestAnimationFrame(cuadro);
    const dt = Math.min(0.1, (ms - ant) / 1000 || 0); ant = ms;
    CN.entrada.menus();
    if (ses && (fase === 'juego' || (ses.demo && fase === 'menu'))) {
      acum = Math.min(acum + dt, PASO * 6);
      while (acum >= PASO) { ses.actualizar(PASO); acum -= PASO; }
      if (remedir) { remedir = false; medir(); }     // cambiar el tamaño borra el lienzo: se hace justo antes de dibujar
      ctx.setTransform(lienzo.d, 0, 0, lienzo.d, 0, 0);
      ses.dibujar(ctx, W, H, acum / PASO, dt);
      if (fase === 'juego') {
        if (cuadros % 3 === 0) UI.actualizarHud(ses);
        document.getElementById('tactiles').hidden = !CN.entrada.tactil;
        const j = ses.jugador; CN.audio.motor(j.vel / 14, j.activo && !j.fin);
        if (ses.terminada) terminar();
      }
      // Si el equipo no llega a ~45 cuadros por segundo, baja la resolución por pasos.
      lento += dt > 0.024 ? 1 : -0.5; lento = Math.max(0, lento);
      if (lento > 80 && escala > 0.5) { escala -= 0.17; lento = 0; remedir = true; }
    }
    cuadros++;
  }
  menu();
  requestAnimationFrame(cuadro);
})(window.CN);
