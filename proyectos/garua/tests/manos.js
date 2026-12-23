// Gestos sobre la interfaz táctil real (eventos de puntero), sin atajos internos. Lo comparten los jugadores automáticos.
window.__manos ??= (() => {
  const $ = s => document.querySelector(s), G = window.__garua, presos = new Set(), PX = 160, PY = 280; let palanca = false;
  // El navegador usa el identificador 1 para el ratón y a veces lo mueve solo: los dedos simulados empiezan en 21
  const ev = (el, tipo, id, x, y) => el.dispatchEvent(new PointerEvent(tipo, { pointerId: 20 + id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  return {
    $, ang,
    mantener(sel, id, si) { const b = $(sel); if (si && !presos.has(id) && !b.hidden) { presos.add(id); ev(b, 'pointerdown', id, 700, 300); } if (!si && presos.has(id)) { presos.delete(id); ev(b, 'pointerup', id, 700, 300); } },
    toque(sel, id = 5) { ev($(sel), 'pointerdown', id, 700, 300); ev($(sel), 'pointerup', id, 700, 300); },
    /** Abre la barra de armas y toca una. */
    arma(a) { this.toque('#b-arma', 6); this.toque(`#armas [data-a="${a}"]`, 7); },
    /** Palanca izquierda: x derecha, y adelante, de 0 a 1. */
    mover(x, y, correr) {
      if (Math.hypot(x, y) < 0.05) { if (palanca) { ev(window, 'pointerup', 1, PX, PY); palanca = false; } return; }
      if (!palanca) { ev($('#zona-izq'), 'pointerdown', 1, PX, PY); palanca = true; }
      ev(window, 'pointermove', 1, PX + x * (correr ? 85 : 50), PY - y * (correr ? 85 : 50));
    },
    /** Arrastre del pulgar derecho para corregir un giro y una inclinación. */
    mirar(dy, dp) {
      const k = 0.0046 * G.ajustes.sens / 100, px = Math.max(-60, Math.min(60, -dy / k * 0.45)), py = Math.max(-40, Math.min(40, -dp / (k * 0.8) * 0.45));
      if (Math.abs(px) + Math.abs(py) < 0.4) return;
      ev($('#zona-der'), 'pointerdown', 2, 500, 200); ev(window, 'pointermove', 2, 500 + px, 200 + py); ev(window, 'pointerup', 2, 500 + px, 200 + py);
    },
  };
})();
