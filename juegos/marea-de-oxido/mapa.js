// Mini mapa: el terreno se pinta una vez a su tamaño final y encima van los símbolos.
const Mapa = (() => {
  // Lienzos pequeños por CPU: por GPU, WebKit se cerraba en las pruebas.
  const CPU = { willReadFrequently: true };
  const base = document.createElement('canvas'); let sucio = true, de = null;
  // Se omiten las filas superiores, siempre vacías o de techo.
  const Y0 = 2;
  function pintarBase(m, tema, w, h) {
    base.width = w; base.height = h; const g = base.getContext('2d', CPU), kx = w / m.ancho, ky = h / (FILAS - Y0);
    const color = { 1: '#b9bcb6', 2: '#d08a4a', 3: tema.liquido[0], 4: '#8c9496', 5: '#e0a030' };
    for (let y = Y0; y < FILAS; y++) for (let x = 0; x < m.ancho; x++) { const t = m.celdas[y * m.ancho + x]; if (!t) continue; const borde = t !== 1 || m.celdas[(y - 1) * m.ancho + x] !== 1; g.globalAlpha = borde ? 1 : .34; g.fillStyle = color[t]; const a = Math.round(x * kx), b = Math.round((y - Y0) * ky); g.fillRect(a, b, Math.round((x + 1) * kx) - a, Math.round((y + 1 - Y0) * ky) - b); }
    sucio = false; de = m;
  }
  const SIMBOLO = {
    faro: (g, r) => { g.fillStyle = '#ff5b4a'; g.fillRect(-r * .45, -r * 1.9, r * .9, r * 1.9); g.fillStyle = '#fff3a8'; g.beginPath(); g.arc(0, -r * 2.1, r * .75, 0, 7); g.fill(); },
    libre: (g, r) => { g.fillStyle = '#1c1430'; g.fillRect(-r - 1, -r * 2 - 1, r * 2 + 2, r * 2 + 2); g.fillStyle = '#ffffff'; g.fillRect(-r, -r * 2, r * 2, r * 2); },
    palanca: (g, r) => { g.fillStyle = '#ffc23d'; g.beginPath(); g.moveTo(0, -r * 2.4); g.lineTo(r * 1.2, -r * 1.2); g.lineTo(0, 0); g.lineTo(-r * 1.2, -r * 1.2); g.fill(); },
    baliza: (g, r, on) => { g.strokeStyle = '#ffc23d'; g.lineWidth = r * .5; g.beginPath(); g.arc(0, -r, r * .7, 0, 7); g.stroke(); if (on) { g.fillStyle = '#ffc23d'; g.fill(); } },
    enemigo: (g, r) => { g.fillStyle = '#ff4038'; g.beginPath(); g.arc(0, -r, r * .8, 0, 7); g.fill(); },
    tu: (g, r) => { g.fillStyle = '#0c1a2a'; g.beginPath(); g.moveTo(-r * 1.6, -r * 3.4); g.lineTo(r * 1.6, -r * 3.4); g.lineTo(0, r * .4); g.fill(); g.fillStyle = '#ffc24a'; g.beginPath(); g.moveTo(-r * 1.1, -r * 3); g.lineTo(r * 1.1, -r * 3); g.lineTo(0, -r * .4); g.fill(); },
  };
  function dibujar(lienzo, J, p, r) {
    const d = Math.min(2, devicePixelRatio || 1), w = Math.round(lienzo.clientWidth * d), h = Math.round(lienzo.clientHeight * d); if (!w || !h) return;
    if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
    const m = J.mapa, g = lienzo.getContext('2d', CPU); if (sucio || de !== m || base.width !== w || base.height !== h) pintarBase(m, J.tema, w, h);
    const y0 = Y0, filas = FILAS - y0, kx = w / m.ancho, ky = h / filas, q = r * d; g.clearRect(0, 0, w, h); g.drawImage(base, 0, 0);
    const poner = (tipo, x, y, on) => { g.save(); g.translate(limitar(x / T * kx, q, w - q), Math.max(q * 3, (y / T - y0) * ky)); SIMBOLO[tipo](g, q, on); g.restore(); };
    for (const b of m.postas) poner('baliza', b.x, b.y, b.on); poner('faro', m.faro, m.jefe.y);
    for (const l of m.palancas) if (!l.on) poner('palanca', l.x, l.y);
    for (const v of J.maquinas) poner('libre', v.x, v.y);
    for (const e of J.enemigos) if (e.clase !== 'jefe' && Math.abs(e.x - p.x) < 900) poner('enemigo', e.x, e.y);
    g.save(); g.translate(limitar(p.x / T * kx, q * 2, w - q * 2), Math.max(q * 5, (p.y / T - y0) * ky)); SIMBOLO.tu(g, q * 1.6); g.restore();
  }
  function icono(tipo) { const l = document.createElement('canvas'); l.width = l.height = 36; const g = l.getContext('2d', CPU); g.translate(18, tipo === 'tu' ? 29 : tipo === 'faro' ? 32 : 28); SIMBOLO[tipo](g, tipo === 'faro' || tipo === 'tu' ? 8 : 9, true); return l; }
  return { dibujar, icono, ensuciar() { sucio = true; } };
})();
