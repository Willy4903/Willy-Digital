// Comprueba el pasillo final jugándolo con gestos táctiles. Partes: sigilo, combate, alarma, memoria, medir, vistas. Necesita manos.js.
(async function (parte) {
  const G = window.__garua, { $, ang, mover, mirar, mantener, toque } = window.__manos, R = window.__bot = { modo: parte, errores: [], hechos: [], fin: false }, PI = Math.PI;
  addEventListener('error', e => R.errores.push(String(e.message))); addEventListener('unhandledrejection', e => R.errores.push(String(e.reason))); const ce = console.error; console.error = (...a) => { R.errores.push(a.join(' ')); ce(...a); };
  const dormir = ms => new Promise(r => setTimeout(r, ms)), ver = (n, ok, d = '') => R.hechos.push([!!ok, n, String(d)]);
  // Un paso por cuadro dibujado: así los gestos no se acumulan cuando el equipo dibuja lento. El límite se cuenta en segundos de juego
  const cuadro = () => new Promise(r => { const t = setTimeout(r, 1500); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
  const hasta = async (f, s, paso) => { let t = 0, a = performance.now(); while (t < s) { const e = R.estado = G.estado; if (f(e)) return true; paso?.(e); await cuadro(); const b = performance.now(); t += Math.min(0.1, (b - a) / 1000); a = b; R.cuadros = (R.cuadros ?? 0) + 1; } return false; };
  // Sin GPU cada cuadro tarda demasiado para jugar: se omite solo el dibujo final. La lógica, las poses y los efectos corren igual, y las fotos sí se dibujan
  const ligero = si => { const m = G.esc?.pasillo?.motor; if (!m) return; if (si) m.dibujar = () => {}; else { delete m.dibujar; G.esc.escala(Math.min(2, devicePixelRatio)); } };
  const j = G.jugador, clic = async s => { await hasta(() => $(s) && !$('#menu').hidden, 5); $(s).click(); }, foto = async n => {
    // Se dibuja un solo cuadro completo; el lienzo lo conserva mientras se guarda la imagen
    const m = G.esc?.pasillo?.motor; let hecho = !m; if (m) { G.esc.escala(Math.min(2, devicePixelRatio)); m.dibujar = (...a) => { if (hecho) return; hecho = true; delete m.dibujar; m.dibujar(...a); m.dibujar = () => {}; }; }
    for (let i = 0; i < 6 && !hecho; i++) await cuadro(); await cuadro(); R.foto = n; for (let i = 0; i < 200 && R.foto; i++) await dormir(50);
  };
  const entrar = async () => { await clic('#m-pasillo'); const l = Date.now() + 90000; while (Date.now() < l && G.estado.modo !== 'juego') await dormir(100); G.pruebas.congelarEscala = true; ligero(true); for (let i = 0; i < 30 && !$('#carga').hidden; i++) await dormir(100); return G.estado.modo === 'juego'; };
  const poner = (x, z, yaw) => { Object.assign(j.p, { x, y: 0, z }); j.yaw = yaw; j.pitch = 0; };
  const hacia = (x, y, z) => { const dx = x - j.p.x, dz = z - j.p.z; mirar(ang(Math.atan2(-dx, -dz) - j.yaw), Math.atan2(y - j.p.y - j.ojo, Math.hypot(dx, dz)) - j.pitch); return Math.abs(ang(Math.atan2(-dx, -dz) - j.yaw)); };
  const quieto = () => { mover(0, 0); mantener('#b-fuego', 3, false); mantener('#b-usar', 4, false); };
  try {
    const T0 = performance.now(); if (parte !== 'medir' && parte !== 'memoria') { ver('entra al pasillo', await entrar(), ((performance.now() - T0) / 1000).toFixed(1) + ' s'); ver('empieza sin destellos de la preparación', !G.esc.arma3d.fogon.visible && !G.esc.efectos.traza.visible && $('#carga').hidden); ver('sin marcador ni objetivos de misión', $('#marcador').hidden && $('#objetivo p').textContent.includes('pasillo')); }
    if (parte === 'sigilo') {
      // El botón solo aparece a la espalda, nunca de frente
      const h = G.guardia, prueba = async lado => { h.colocar(true); h.p.x = 5; h.p.z = -7.5; h.dir = PI / 2; poner(5 + lado * 1.2, -7.5, lado > 0 ? PI / 2 : -PI / 2); await cuadro(); await cuadro(); return !$('#b-usar').hidden && $('#b-usar span').textContent === 'Neutralizar'; };
      const atras = await prueba(1), frente = await prueba(-1); ver('neutralizar solo aparece a la espalda', atras && !frente, `espalda ${atras}, frente ${frente}`); G.esc.reiniciar(true); poner(16.4, -7.5, PI / 2);
      // Alcanza al guardia por la espalda: rápido de lejos, despacio al acercarse y agachado al final
      const g = G.guardia, ok = await hasta(e => e.guardia === 'caido' || e.modo !== 'juego', 60, () => {
        const d = Math.hypot(g.p.x - j.p.x, g.p.z - j.p.z); hacia(g.p.x, 1.2, g.p.z); if (j.agachado !== d < 3.4) toque('#b-agachar');
        const boton = !$('#b-usar').hidden && $('#b-usar span').textContent === 'Neutralizar'; mantener('#b-usar', 4, boton); // De pie, el ruido crece con la velocidad: se frena para que no alcance al guardia
        const v = boton ? 0 : d < 3.4 || d > 8 ? 1 : (7 + 43 * (d - 0.6) * 0.5 / 3.7) / 50; mover(0, v);
      }); quieto(); ver('neutraliza al guardia por la espalda', ok && !g.vivo, `detección ${G.estado.deteccion}, bajas ${G.estado.bajas}`); ver('sin disparar ni ser visto', G.estado.disparos === 0 && j.vida === 100); await dormir(1500); await foto('sigilo'); await dormir(300);
      const c = G.esc.cuerpos.find(c => c.e.estado === 'caido'); ver('el cuerpo queda en el piso', c && c.g.centro.y < 0.5, c && c.g.centro.y.toFixed(2));
    }
    if (parte === 'combate') {
      const g = G.guardia; await hasta(e => !g.vivo || e.modo !== 'juego', 40, () => { const a = hacia(g.p.x, 1.25, g.p.z); mover(Math.sin(performance.now() / 600) * 0.7, 0.25); mantener('#b-fuego', 3, a < 0.03 && Math.abs(j.pitch) < 0.2); }); quieto();
      let e = G.estado; ver('abate al guardia a tiros', !g.vivo && e.bajas === 1, `${e.disparos} disparos, vida ${e.vida.toFixed(0)}`); const falta = 12 - e.carga;
      toque('#b-recargar'); await dormir(700); await foto('recarga'); await hasta(x => x.carga === 12, 6); e = G.estado; ver('recarga', e.carga === 12 && e.reserva === 48 - falta, `faltaban ${falta}, reserva ${e.reserva}`);
      // Mirando al este, el relevo entra por el oeste, encuentra el cuerpo y lo revisa
      poner(16.4, -7.5, -PI / 2); const n = G.esc.caidos.length; ver('entra el relevo fuera de la vista', await hasta(x => x.guardia !== 'caido', 25) && G.guardia.p.x < -10, `x ${G.guardia.p.x.toFixed(1)}`);
      const v = await hasta(() => G.esc.caidos.some(c => c.visto), 25); ver('el relevo encuentra al caído y lo revisa', v && ['investiga', 'busca'].includes(G.estado.guardia), $('#radio').textContent); void n;
    }
    if (parte === 'alarma') {
      const inm = setInterval(() => { if (!R.mortal) j.vida = 100; }, 60); poner(-12.4, -6.9, -PI / 2);
      const corre = await hasta(e => e.guardia === 'corre_alarma', 14, () => { const g = G.guardia; hacia(g.p.x, 1.4, g.p.z); }); ver('el guardia corre a dar la alarma', corre, $('#radio').textContent);
      const da = await hasta(e => e.alarma > 0, 14, () => { const g = G.guardia; hacia(g.p.x, 1.4, g.p.z); }); ver('la alarma suena y cambia la luz', da && await hasta(() => G.esc.pasillo.alarma > 0.9, 5), `quedan ${G.estado.alarma.toFixed(0)} s`); await foto('alarma');
      const n = G.guardia.tiros; await hasta(() => G.guardia.tiros > n + 2, 14, () => { const g = G.guardia; hacia(g.p.x, 1.4, g.p.z); }); ver('el guardia dispara', G.guardia.tiros > n);
      // Corta la alarma en el panel del oeste
      G.guardia.caer(); poner(-7.85, -7.6, 0); await hasta(() => !$('#b-usar').hidden, 4, () => hacia(-7.85, 1.4, -8.8)); const nombre = $('#b-usar span').textContent; mantener('#b-usar', 4, true); const corta = await hasta(e => e.alarma <= 0, 6); quieto(); ver('corta la alarma en el panel', corta && nombre === 'Cortar alarma', nombre);
      // Muerte y reintento
      G.guardia.colocar(true); clearInterval(inm); R.mortal = true; j.vida = 8; G.ctx.disparoGuardia(G.guardia, true, 9); const m = await hasta(e => e.modo === 'muerte' && !$('#menu').hidden, 5); ver('al morir aparece el menú', m, $('#m-titulo').textContent); await foto('muerte');
      await clic('#m-nueva'); await hasta(e => e.modo === 'juego', 4); ver('reintenta con vida completa', G.estado.modo === 'juego' && j.vida === 100 && Math.abs(j.p.x - 16.4) < 0.3 && G.guardia.vivo);
    }
    if (parte === 'memoria') {
      const mem = () => ({ ...G.render.info.memory, MB: G.esc ? Math.round(G.esc.memoria() / 1048576) : 0 }), t = o => JSON.stringify(o); await entrar(); await dormir(600); const a = mem();
      toque('#b-pausa'); ver('el botón de pausa abre el menú', await hasta(e => e.modo === 'pausa', 3)); await foto('pausa'); await clic('#m-seguir'); ver('sigue tras la pausa', await hasta(e => e.modo === 'juego', 3)); toque('#b-pausa'); await hasta(e => e.modo === 'pausa', 3); await clic('#m-salir'); await dormir(400); const b = mem();
      ver('al volver al menú libera la memoria gráfica', !G.esc && b.textures <= 2 && b.geometries <= 1, `${t(a)} → ${t(b)}, programas ${G.render.info.programs.length}`); ver('muestra la portada', !$('#portada').hidden && !!$('#m-pasillo'));
      await clic('#m-nueva'); ver('entra a la misión con cajas', await hasta(e => e.modo === 'juego' && G.esc?.tipo === 'cajas', 20)); await dormir(700); await foto('cajas'); toque('#b-pausa'); await hasta(e => e.modo === 'pausa', 3); await clic('#m-salir'); await dormir(300);
      await entrar(); await dormir(600); const d = mem(); ver('volver a entrar no acumula memoria', d.textures <= a.textures + 1 && d.geometries <= a.geometries + 1, `${t(a)} → ${t(d)}`);
    }
    if (parte === 'vistas') {
      // Fotos fijas del pasillo: x, z, giro, inclinación; y el guardia, si aparece: x, z, giro, estado
      const V = [['inicio', 16.4, -7.5, PI / 2, 0], ['tablero', 11.7, -6.9, -.5, -.02], ['guardia', 6.2, -7.4, PI / 2, -.02, 3.4, -7.75, -PI / 2, 'combate'], ['charco', 2.4, -7.5, PI / 2, -.38], ['cortina', .9, -6.7, .67, -.05], ['lluvia', -4.6, -7.5, -PI / 2, .05], ['rotulo', -9.2, -8.1, 3.6, .05], ['oeste', -12.4, -7.5, PI / 2, -.05], ['mira', 8.5, -7.5, PI / 2, -.02, -1.2, -7.6, -PI / 2, 'patrulla'], ['espalda', 5.2, -7.55, PI / 2, -.06, 3.9, -7.55, PI / 2, 'patrulla'], ['alarma', -1.8, -7.5, PI / 2, .02]];
      const g = G.guardia; g.actualizar = () => {}; G.esc.guardia.colocar(true);
      const [q, de] = window.__mitad ?? [0, 1];   // para repartir las vistas entre dos procesos
      for (const [n, x, z, yaw, pitch, gx, gz, dir, estado] of V.filter((_, i) => i % de === q)) {
        poner(x, z, yaw); j.pitch = pitch; j.vida = 100; Object.assign(g.p, gx === undefined ? { x: 60, y: 0, z: -7.5 } : { x: gx, y: 0, z: gz }); g.dir = dir ?? 0; g.estado = estado ?? 'patrulla'; g.alerta = estado === 'combate'; if (n === 'mira') toque('#b-apuntar', 6); if (n === 'alarma') G.ctx.activarAlarma();
        for (let i = 0; i < 25; i++) await cuadro(); await foto('v-' + n); if (n === 'mira') toque('#b-apuntar', 6);
      }
      ver('toma las vistas', true, V.filter((_, i) => i % de === q).map(v => v[0]).join(', '));
    }
    if (parte === 'medir') {
      // Un cuadro real por configuración y por vista; los repetidos se omiten. Aquí se prueba el flujo: las cifras sin tarjeta gráfica no sirven
      await G.entrar('pasillo'); const m = G.esc.pasillo.motor, real = m.dibujar; let clave = '', reales = 0; m.dibujar = cam => { const k = JSON.stringify([m.op, cam.position.x.toFixed(0), G.esc.arma3d.cuerpo.visible]); if (k === clave) return; clave = k; reales++; real.call(m, cam); };
      const r = await G.medir(true); delete m.dibujar; ver('dibuja cada configuración', reales >= 11, reales + ' cuadros'); ver('la medición termina y arma el informe', r && r.filas.length >= 12); ver('guarda la escala elegida', G.ajustes.escala === r.escala, r.escala); await foto('medida'); $('#medida-salir').click(); await dormir(300); ver('al salir vuelve al menú con la portada', !$('#menu').hidden && !$('#portada').hidden && $('#medida').hidden); await foto('tras-medir');
      await clic('#m-pasillo'); ver('después se puede jugar', await hasta(e => e.modo === 'juego', 20)); G.ajustes.escala = 0;
    }
  } catch (e) { R.errores.push('prueba: ' + (e.stack ?? e)); }
  R.fin = true;
})(window.__modo);
