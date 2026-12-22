// Jugador automático: usa la interfaz táctil real (eventos de puntero), no atajos internos del juego.
(function (modo) {
  const G = window.__garua, R = window.__bot = { modo, errores: [], eventos: [], fin: false, minVida: 100, zonas: {}, estados: {} };
  addEventListener('error', e => R.errores.push(String(e.message)));
  const ce = console.error; console.error = (...a) => { R.errores.push(a.join(' ')); ce(...a); };
  G.pruebas.congelarEscala = true;
  const $ = s => document.querySelector(s);
  const ev = (el, tipo, id, x, y) => el.dispatchEvent(new PointerEvent(tipo, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const presos = new Set();
  const mantener = (sel, id, si) => {
    const b = $(sel);
    if (si && !presos.has(id) && !b.hidden) { presos.add(id); ev(b, 'pointerdown', id, 700, 300); }
    if (!si && presos.has(id)) { presos.delete(id); ev(b, 'pointerup', id, 700, 300); }
  };
  const toque = (sel, id) => { ev($(sel), 'pointerdown', id, 700, 300); ev($(sel), 'pointerup', id, 700, 300); };
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  let palanca = false, mx = 500;
  const PX = 160, PY = 280;
  const mover = (x, y, correr) => {
    const m = Math.hypot(x, y);
    if (m < 0.05) { if (palanca) { ev(window, 'pointerup', 1, PX, PY); palanca = false; } return; }
    if (!palanca) { ev($('#zona-izq'), 'pointerdown', 1, PX, PY); palanca = true; }
    ev(window, 'pointermove', 1, PX + x * (correr ? 85 : 50), PY - y * (correr ? 85 : 50));
  };
  const mirar = (dy, dp) => {
    const k = 0.0046 * G.ajustes.sens / 100;
    const px = Math.max(-60, Math.min(60, -dy / k * 0.45)), py = Math.max(-40, Math.min(40, -dp / (k * 0.8) * 0.45));
    if (Math.abs(px) + Math.abs(py) < 0.4) return;
    ev($('#zona-der'), 'pointerdown', 2, 500, 200); ev(window, 'pointermove', 2, 500 + px, 200 + py); ev(window, 'pointerup', 2, 500 + px, 200 + py);
  };
  let ruta = null, tRuta = 0, etapaPrev = -1, espera = modo === 'sigilo' ? 'esclusa' : null, tFuego = 0, muertes = 0;
  $('#m-nueva').click(); R.t0 = performance.now();
  const id = setInterval(() => {
    const e = G.estado, j = G.jugador, g = G.guardia;
    R.zonas[e.zona] = 1; R.estados[e.guardia] = 1; R.minVida = Math.min(R.minVida, e.vida); R.estado = e;
    R.pos = [+j.p.x.toFixed(1), +j.p.z.toFixed(1)]; R.g = [+g.p.x.toFixed(1), +g.p.z.toFixed(1)];
    if (e.modo === 'final') { R.fin = true; R.muertes = muertes; R.resumen = $('#m-datos').textContent; clearInterval(id); return; }
    if (e.modo === 'muerte' && !$('#menu').hidden) { muertes++; ($('#m-seguir').hidden ? $('#m-nueva') : $('#m-seguir')).click(); return; }
    if (e.modo !== 'juego' || R.congelar) { mover(0, 0); return; }
    if (e.etapa !== etapaPrev) { etapaPrev = e.etapa; ruta = null; R.eventos.push(`etapa ${e.etapa} a los ${e.tiempo.toFixed(0)} s, vida ${e.vida.toFixed(0)}`); }
    const oy = j.p.y + j.ojo, dx = g.p.x - j.p.x, dz = g.p.z - j.p.z, dg = Math.hypot(dx, dz);
    const veo = g.vivo && dg < 26 && G.nivel.mundo.visible(j.p.x, oy, j.p.z, g.p.x, g.ojoY - 0.1, g.p.z);
    if (veo && (modo === 'combate' || g.alerta)) {
      const a = ang(Math.atan2(-dx, -dz) - j.yaw), p = Math.atan2(g.ojoY - 0.3 - oy, dg) - j.pitch;
      mirar(a, p); mover(Math.sin(performance.now() / 500) * 0.8, 0);
      mantener('#b-fuego', 3, Math.abs(a) < 0.05 && Math.abs(p) < 0.07); mantener('#b-usar', 4, false); return;
    }
    mantener('#b-fuego', 3, false);
    if (e.carga < 5 && e.reserva > 0) toque('#b-recargar', 5);
    let meta = [G.nivel.documento, G.nivel.consola, G.nivel.lancha][e.etapa];
    if (espera) {
      meta = { x: -6, z: -3 };
      if (g.p.z > -9 && g.p.x > -3 && Math.abs(ang(g.dir + Math.PI / 2)) < 0.4) { espera = null; R.eventos.push('el guardia pasó de largo'); ruta = null; }
    }
    const boton = !$('#b-usar').hidden;
    const d = Math.hypot(meta.x - j.p.x, meta.z - j.p.z);
    if (boton && !espera) {
      mover(0, 0); mirar(ang(Math.atan2(j.p.x - meta.x, j.p.z - meta.z) - j.yaw), -0.3 - j.pitch); mantener('#b-usar', 4, true); return;
    }
    mantener('#b-usar', 4, false);
    if (espera && d < 0.6) { mover(0, 0); return; }
    if (!ruta || performance.now() - tRuta > 1500) { ruta = G.nav.ruta(j.p.x, j.p.z, meta.x, meta.z); tRuta = performance.now(); }
    if (!ruta) { R.eventos.push('sin ruta'); return; }
    while (ruta.length > 1 && Math.hypot(ruta[0].x - j.p.x, ruta[0].z - j.p.z) < 0.45) ruta.shift();
    const w = ruta[0], dir = Math.atan2(j.p.x - w.x, j.p.z - w.z), a = ang((d < 1.6 ? Math.atan2(j.p.x - meta.x, j.p.z - meta.z) : dir) - j.yaw), b = ang(dir - j.yaw);
    mirar(a, -j.pitch);
    const cerca = Math.hypot(w.x - j.p.x, w.z - j.p.z) < 1 ? 0.45 : 1;
    mover(-Math.sin(b) * cerca, Math.cos(b) * cerca, modo === 'combate' && cerca === 1 && Math.abs(b) < 0.2);
  }, 30);
})(window.__modo);
