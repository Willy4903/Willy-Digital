/* =====================================================================
 * entrada.js · Teclado, ratón, pantalla táctil y mando (Gamepad API)
 * ===================================================================== */
'use strict';
(function (CN) {
  const T = {}, tac = { izq: false, der: false, freno: false, fuego: false };
  let clic = false;
  const E = CN.entrada = { tactil: false, mando: false };
  const JUEGO = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  addEventListener('keydown', (e) => {
    CN.audio.iniciar();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (CN.enJuego() && JUEGO.includes(e.code)) e.preventDefault();   // evita el scroll
    if (!e.repeat) CN.tecla(e);
    T[e.code] = true;
  });
  addEventListener('keyup', (e) => { T[e.code] = false; });
  const soltar = () => { for (const k in T) T[k] = false; for (const k in tac) tac[k] = false; clic = false; };
  addEventListener('blur', () => { soltar(); CN.perderFoco(); });
  addEventListener('pointerdown', (e) => {
    CN.audio.iniciar();
    if (e.pointerType === 'touch') { E.tactil = true; document.body.classList.add('tactil'); }
    else if (e.button === 0 && e.target.id === 'lienzo') clic = true;
  });
  addEventListener('pointerup', () => { clic = false; });
  addEventListener('contextmenu', (e) => { if (e.target.closest('#tactiles, #lienzo')) e.preventDefault(); });

  E.conectarTactiles = () => {
    for (const b of document.querySelectorAll('#tactiles [data-t]')) {
      const k = b.dataset.t, on = (e) => { e.preventDefault(); tac[k] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (_) {} };
      const off = () => { tac[k] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    }
  };

  function pad() {
    let ps = [];
    try { ps = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { /* bloqueado por políticas del marco */ }
    for (const p of ps) if (p && p.connected && p.buttons.length >= 10) return p;
    return null;
  }
  const b = (p, i) => (p.buttons[i] ? p.buttons[i].value > 0.3 || p.buttons[i].pressed : false);

  /** Combina todas las fuentes en un solo mando lógico. */
  E.leer = (m) => {
    let g = (T.ArrowRight || T.KeyD || tac.der ? 1 : 0) - (T.ArrowLeft || T.KeyA || tac.izq ? 1 : 0);
    let gas = T.ArrowUp || T.KeyW ? 1 : 0, fr = T.ArrowDown || T.KeyS || tac.freno ? 1 : 0, fu = T.Space || clic || tac.fuego;
    if (E.tactil && !fr) gas = 1;                                   // en táctil acelera solo
    const p = pad();
    if (p) {
      const x = p.axes[0] || 0;
      if (Math.abs(x) > 0.16) g += (x - Math.sign(x) * 0.16) / 0.84;
      g += (b(p, 15) ? 1 : 0) - (b(p, 14) ? 1 : 0);
      if (b(p, 7) || b(p, 0)) gas = 1;
      if (b(p, 6) || b(p, 1)) fr = 1;
      if (b(p, 2) || b(p, 5)) fu = true;
    }
    m.giro = CN.clamp(g, -1, 1); m.gas = gas; m.freno = fr; m.disparo = !!fu;
  };

  /* Navegación de menús con mando: se traduce a las mismas teclas. */
  const prev = {};
  E.menus = () => {
    const p = pad(); E.mando = !!p;
    if (!p) return;
    const ev = { ArrowUp: b(p, 12) || p.axes[1] < -0.6, ArrowDown: b(p, 13) || p.axes[1] > 0.6, ArrowLeft: b(p, 14) || p.axes[0] < -0.6, ArrowRight: b(p, 15) || p.axes[0] > 0.6, Enter: b(p, 0), Escape: b(p, 9), Atras: b(p, 1) };
    for (const k in ev) {
      if (ev[k] && !prev[k]) { if (k === 'Escape' || !CN.enJuego()) CN.tecla({ code: k, key: k, preventDefault() {}, deMando: true }); }
      prev[k] = ev[k];
    }
  };
})(window.CN);
