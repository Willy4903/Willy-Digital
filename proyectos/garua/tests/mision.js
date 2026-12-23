// Juega la misión completa con los controles táctiles, de la dificultad pedida. Necesita manos.js. Opciones en window.__opciones: { dif, modo: 'combate' | 'sigilo' | 'filo', pasos }. Con «filo» solo usa el cuchillo y la hachuela
(function ({ dif = 1, modo = 'combate', pasos = 0, desde = null }) {
  const G = window.__garua, { $, ang, mover, mirar, mantener, toque } = window.__manos, elige = a => window.__manos.arma(a), R = window.__bot = { dif, modo, errores: [], eventos: [], fin: false, muertes: 0, zonas: [], minVida: 100, t: 0, maxMB: 0 };
  addEventListener('error', e => R.errores.push(String(e.message))); const ce = console.error; console.error = (...a) => { R.errores.push(a.map(String).join(' ').slice(0, 300)); ce(...a); };
  G.pruebas.congelarEscala = true; let ruta = null, tR = 0, n = 0, clave = '', refugio = null, quieto = 0, px = 0, pz = 0, atasco = 0, subida = 0, tFuego = 0, espera = 0, terco = null; const deja = new Map();
  const ALTILLO = [[3.75, -40.9], [3.75, -46.7], [3.9, -55], [3.85, -57.6], [4.2, -59.9]], dist = (x, z) => Math.hypot(x - G.jugador.p.x, z - G.jugador.p.z), veo = (x, y, z) => { const j = G.jugador; return G.esc.mundo.visible(j.p.x, j.p.y + j.ojo, j.p.z, x, y, z); };
  const nota = t => { R.eventos.push(`${(G.juego.mision.tiempo).toFixed(0)} s: ${t}`); };
  document.querySelectorAll('#m-dif button')[dif].click(); if (!desde) $('#m-nueva').click();
  const andar = (x, z, correr = false) => { const j = G.jugador, dir = Math.atan2(j.p.x - x, j.p.z - z), b = ang(dir - j.yaw); mover(-Math.sin(b), Math.cos(b), correr && Math.abs(b) < .2); return b; };
  function seguir(meta, correr) {
    const j = G.jugador; if (!ruta || --tR <= 0) { ruta = G.nav.ruta(j.p.x, j.p.z, meta.x, meta.z); tR = 45; } if (!ruta) { if (n % 200 === 0) { const k = 'sin ruta a ' + (meta.id ?? '') + ' ' + meta.x.toFixed(1) + ',' + meta.z.toFixed(1) + ' desde ' + j.p.x.toFixed(1) + ',' + j.p.z.toFixed(1); if (!R.eventos.some(e => e.includes(k))) nota(k); } return; }
    while (ruta.length > 1 && dist(ruta[0].x, ruta[0].z) < .45) ruta.shift(); const w = ruta[0], dir = Math.atan2(j.p.x - w.x, j.p.z - w.z); mirar(ang(dir - j.yaw), -j.pitch); andar(w.x, w.z, correr);
    // Atasco: un paso al costado y ruta nueva
    if (Math.hypot(j.p.x - px, j.p.z - pz) < .01) { if (++quieto > 40) { quieto = 0; atasco = 14; ruta = null; } } else quieto = 0; px = j.p.x; pz = j.p.z; if (atasco > 0) { atasco--; mover(atasco % 2 ? 1 : -1, -.4); }
  }
  function paso() {
    const J = G.juego, j = G.jugador, e = G.estado; if (!J) return; n++; R.t = J.mision.tiempo; R.estado = e; R.pos = [j.p.x, j.p.y, j.p.z].map(v => +v.toFixed(1)); R.minVida = Math.min(R.minVida, j.vida); if (n % 60 === 0) R.maxMB = Math.max(R.maxMB, e.memoria / 1048576); R.accion = J.accion?.nombre;
    if (R.zonas[R.zonas.length - 1] !== J.zona) { R.zonas.push(J.zona); nota('zona ' + J.zona + ', vida ' + j.vida.toFixed(0)); ruta = null; subida = 0; } const h = [...J.mision.hechos].join(' '); if (h !== clave) { clave = h; nota('hechos: ' + h); ruta = null; } if (R.pausa) { mover(0, 0); return; }
    // Combate: apunta al pecho del guardia visible más cercano
    let g = null, dg = 30; for (const q of J.guardias) { if (!q.vivo || q.zona !== J.zona || (deja.get(q) ?? 0) > n) continue; const d = dist(q.p.x, q.p.z); if (d < dg && veo(q.p.x, q.p.y + q.ojoY - .15, q.p.z) && (modo !== 'sigilo' || q.alerta)) { g = q; dg = d; } }
    const a = J.arma, con = modo === 'filo' ? ['hacha', 'colibri'].find(k => a.puede(k)) : ['tordo', 'vencejo', 'pelicano', 'cernicalo'].find(k => a.puede(k) && a.carga[k] + a.reserva[k] > 0) ?? 'colibri'; if (con && a.elegida !== con && n % 20 === 0) elige(con);
    if (j.vida < 45 && J.guardias.some(q => q.vivo && q.alerta) && !refugio) { let m = 1e9; for (let i = 0; i < 24; i++) for (const r of [2, 4, 6, 9]) { const x = j.p.x + Math.cos(i * Math.PI / 12) * r, z = j.p.z + Math.sin(i * Math.PI / 12) * r; if (!G.nav.esLibre(x, z)) continue; if (J.guardias.some(q => q.vivo && q.alerta && G.esc.mundo.visible(q.p.x, 1.6, q.p.z, x, 1.2, z))) continue; const l = r; if (l < m) { m = l; refugio = { x, z, t: 260 }; } } if (refugio) { ruta = null; nota('se cubre'); } }
    if (refugio && (j.vida > 85 || --refugio.t <= 0)) { refugio = null; ruta = null; }
    if (g && (!refugio || dg < 7)) {
      // Con una hoja en la mano hay que llegar hasta él
      if (a.ficha.blanca) { const P = g.puntos().pecho, da = ang(Math.atan2(j.p.x - P.x, j.p.z - P.z) - j.yaw), dp = Math.atan2(P.y - j.p.y - j.ojo, dg) - j.pitch; mantener('#b-usar', 4, false); if (dg > 1.5) seguir({ x: g.p.x, z: g.p.z, id: 'guardia' }, true); else { mirar(da, dp); mover(0, dg > 1 ? .4 : 0); ruta = null; } mantener('#b-fuego', 3, dg < 2.1 && Math.abs(da) < .5); return; }
      // Si no logra tocar a alguien bien cubierto, lo deja un rato y sigue con lo suyo
      if (terco?.g !== g || g.vida < terco.v) terco = { g, v: g.vida, n }; else if (n - terco.n > 260) { deja.set(g, n + 400); terco = null; return; }
      const P = g.puntos(), p = veo(P.pecho.x, P.pecho.y, P.pecho.z) ? P.pecho : P.cabeza, dx = p.x - j.p.x, dz = p.z - j.p.z, da = ang(Math.atan2(-dx, -dz) - j.yaw), dp = Math.atan2(p.y - j.p.y - j.ojo, Math.hypot(dx, dz)) - j.pitch; mirar(da, dp); mover(Math.sin(n / 14) * .9, 0); mantener('#b-usar', 4, false);
      const ok = Math.abs(da) < .06 && Math.abs(dp) < .08; tFuego = ok ? tFuego + 1 : 0; mantener('#b-fuego', 3, ok && (a.ficha.auto || tFuego % 5 < 2)); ruta = null; return;
    }
    // En combate, las cámaras también son blanco, mientras queden balas y sin insistir de más
    const balas = a.carga[a.actual] + a.reserva[a.actual] > 0; if (modo === 'combate' && balas && !a.ficha.blanca) { const v = G.esc.camaras.find(q => q.zona === J.zona && q.activa && (deja.get(q) ?? 0) < n && dist(q.p.x, q.p.z) < 13 && veo(q.p.x + (j.p.x - q.p.x) * .03, q.p.y, q.p.z + (j.p.z - q.p.z) * .03)); if (v) { if (terco?.g !== v) terco = { g: v, n }; else if (n - terco.n > 220) { deja.set(v, n + 3000); terco = null; } const dx = v.p.x - j.p.x, dz = v.p.z - j.p.z, da = ang(Math.atan2(-dx, -dz) - j.yaw), dp = Math.atan2(v.p.y - j.p.y - j.ojo, Math.hypot(dx, dz)) - j.pitch, ok = Math.abs(da) < .02 && Math.abs(dp) < .02; mirar(da, dp); mover(0, 0); tFuego = ok ? tFuego + 1 : 0; mantener('#b-usar', 4, false); mantener('#b-fuego', 3, ok && tFuego % 6 < 2); ruta = null; return; } }
    mantener('#b-fuego', 3, false); if (!a.ficha.blanca && a.carga[a.actual] < a.ficha.capacidad * .5 && a.reserva[a.actual] > 0 && n % 15 === 0) toque('#b-recargar', 5);
    if (refugio) { if (dist(refugio.x, refugio.z) > .5) seguir(refugio, true); else mover(0, 0); return; }
    // Lo siguiente: tomar un Tordo, cumplir lo pendiente o pasar de zona
    const ac = J.accion; if (ac && ac.dura < 100 && (modo === 'sigilo' || !['Hackear cámara', 'Cortar alarma', ...modo === 'filo' ? [] : ['Tomar hachuela']].includes(ac.nombre))) { mover(0, 0); if (ac.nombre !== 'Hackear cámara') { const o = J.marcas().find(o => o.accion === ac.nombre); if (o) mirar(ang(Math.atan2(j.p.x - o.x, j.p.z - o.z) - j.yaw), -.2 - j.pitch); } mantener('#b-usar', 4, true); return; } mantener('#b-usar', 4, false);
    const caido = modo !== 'filo' && !a.tiene.has('tordo') && J.guardias.find(q => !q.vivo && q.zona === J.zona); let meta = J.marcas()[0]; if (caido) { const c = G.esc.centro(caido); meta = { x: c.x, z: c.z, id: 'arma' }; }
    if (!meta) { const s = J.salida(); if (!s) { mover(0, 0); return; } const e = { base: { x: -6, z: -1.6 }, servidores: { x: -9, z: -29.9 }, hangar: { x: 3.8, z: -40 } }[{ muelle: 'base', base: 'servidores', servidores: 'hangar' }[J.zona]]; if (J.esperando) { seguir({ x: s.x, z: s.z }, false); return; } seguir(e, false); return; }
    if (meta.id === 'compuerta') { const w = ALTILLO[subida]; if (subida === 0 && dist(w[0], w[1]) > .6) { seguir({ x: w[0], z: w[1] }, false); return; } if (dist(w[0], w[1]) < .4 && subida < ALTILLO.length - 1) subida++; const q = ALTILLO[subida], k = subida === ALTILLO.length - 1 && dist(q[0], q[1]) < .5; if (k) { mirar(ang(Math.atan2(j.p.x - meta.x, j.p.z - meta.z) - j.yaw), -j.pitch); mover(0, 0); } else { mirar(ang(Math.atan2(j.p.x - q[0], j.p.z - q[1]) - j.yaw), -j.pitch); andar(q[0], q[1]); } return; }
    if (j.p.y > 1) { while (subida > 0 && dist(...ALTILLO[subida]) < .5) subida--; const q = ALTILLO[subida]; mirar(ang(Math.atan2(j.p.x - q[0], j.p.z - q[1]) - j.yaw), -j.pitch); andar(q[0], q[1]); return; }
    if (meta.id === 'lancha' && J.compuerta < 1 && dist(meta.x - .6, meta.z) < 1) { mover(0, 0); return; } const d = dist(meta.x, meta.z); if (d < (meta.r ?? 1.5) * .75) { mirar(ang(Math.atan2(j.p.x - meta.x, j.p.z - meta.z) - j.yaw), -.2 - j.pitch); mover(0, 0); if (d > .9) andar(meta.x, meta.z); return; }
    seguir(meta, modo !== 'sigilo' && d > 6 && espera <= 0);
  }
  if (pasos) { G.pruebas.pasos = pasos; G.pruebas.alPaso = paso; }
  const id = setInterval(() => {
    const e = G.estado; if (e.modo === 'final') { R.fin = true; R.resumen = $('#m-datos').textContent; clearInterval(id); return; } if (e.modo === 'muerte' && !$('#menu').hidden) { R.muertes++; nota('cae'); refugio = null; ruta = null; subida = 0; $('#m-seguir').click(); return; }
    if (e.modo === 'juego' && !pasos) paso(); if (pasos && G.esc && !G.esc.__r) { G.esc.__r = 1; Object.defineProperty(G.esc.n.rec, 'suave', { get: () => false, set() {} }); }
  }, 30);
})(window.__opciones ?? {});
