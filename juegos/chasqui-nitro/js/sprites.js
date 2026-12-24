/* =====================================================================
 * sprites.js · Arte procedural: vehículos, decorado, retratos e íconos
 * No hay ningún archivo de imagen: todo sale de estas funciones.
 * ===================================================================== */
'use strict';
(function (CN) {
  const S = CN.S;

  /* ---------- Vehículos ----------
   * Eje X = adelante, Y = derecha, Z = arriba. `capa` fuerza el orden cuando
   * el centro de la pieza no basta (p. ej. la cabeza va sobre el chasis). */
  const V = {
    // Triciclo con quilla en punta y aleta de media luna.
    killa: () => [
      S.rueda(0.58, 0, 0.17, 0.13), S.rueda(-0.42, -0.36, 0.23, 0.2), S.rueda(-0.42, 0.36, 0.23, 0.2),
      S.caja(-0.42, 0, 0.17, 0.14, 0.62, 0.1, '#5b4a66'),
      S.caja(0.08, 0, 0.13, 1.1, 0.36, 0.2, '#ff7a2f', { tx: 0.62, ty: 0.7, dx: -0.12, capa: 1 }),
      S.caja(0.42, 0, 0.32, 0.3, 0.2, 0.06, '#fff1d6', { tx: 0.4, capa: 1 }),
      S.caja(-0.42, 0, 0.32, 0.28, 0.3, 0.12, '#c94f16', { capa: 1 }),
      S.caja(-0.6, 0, 0.34, 0.2, 0.06, 0.42, '#fff1d6', { tx: 0.4, dx: -0.16, capa: 2 }),
      S.caja(-0.74, 0, 0.72, 0.16, 0.62, 0.06, '#ff7a2f', { capa: 3 }),
      S.caja(-0.12, 0, 0.3, 0.24, 0.28, 0.24, '#3c2f6b', { ty: 0.8, capa: 2 }),
      S.bola(-0.1, 0, 0.68, 0.19, '#f08a3c', { capa: 3 }),
      S.caja(0.08, 0, 0.58, 0.2, 0.15, 0.13, '#fff1d6', { tx: 0.5, ty: 0.5, dx: 0.05, capa: 3 }),
      S.caja(-0.14, -0.12, 0.8, 0.09, 0.12, 0.22, '#d9641c', { tx: 0, ty: 0, dy: -0.03, capa: 3 }),
      S.caja(-0.14, 0.12, 0.8, 0.09, 0.12, 0.22, '#d9641c', { tx: 0, ty: 0, dy: 0.03, capa: 3 }),
    ],
    // Camión de seis ruedas con bloques de piedra apilados.
    rumi: () => [
      ...[-0.5, 0, 0.5].flatMap((x) => [S.rueda(x, -0.4, 0.22, 0.18), S.rueda(x, 0.4, 0.22, 0.18)]),
      S.caja(0, 0, 0.18, 1.42, 0.62, 0.2, '#4c8a3b', { capa: 1 }),
      S.caja(0.76, 0, 0.14, 0.12, 0.78, 0.22, '#d8dde0', { capa: 1 }),
      S.caja(-0.44, 0, 0.38, 0.5, 0.6, 0.26, '#8f8678', { tx: 0.9, ty: 0.9, capa: 2 }),
      S.caja(-0.46, 0.02, 0.64, 0.36, 0.42, 0.18, '#a89d8c', { tx: 0.85, ty: 0.85, capa: 3 }),
      S.caja(-0.44, -0.02, 0.82, 0.2, 0.24, 0.14, '#c2b7a3', { tx: 0.8, ty: 0.8, capa: 4 }),
      S.caja(0.46, 0, 0.38, 0.4, 0.56, 0.12, '#63b04e', { tx: 0.8, ty: 0.9, dx: -0.03, capa: 2 }),
      S.caja(0.04, 0, 0.38, 0.32, 0.42, 0.26, '#d0393f', { ty: 0.85, capa: 2 }),
      S.bola(0.06, 0, 0.82, 0.25, '#4a3730', { capa: 3 }),
      S.bola(0.0, -0.2, 1.0, 0.085, '#4a3730', { capa: 3 }), S.bola(0.0, 0.2, 1.0, 0.085, '#4a3730', { capa: 3 }),
      S.bola(0.25, 0, 0.77, 0.115, '#ecd8ae', { capa: 3 }),
    ],
    // Deslizador flotante: sin ruedas, alas y cola en abanico.
    wayra: () => [
      S.caja(0.05, 0, 0.24, 1.3, 0.3, 0.14, '#17b8c9', { tx: 0.55, ty: 0.7, dx: -0.1 }),
      S.caja(0.02, 0, 0.17, 0.9, 0.24, 0.07, '#9ff6ff', { brillo: 0.6 }),
      S.caja(-0.12, -0.42, 0.28, 0.46, 0.56, 0.05, '#0f8fa8', { tx: 0.6, dx: -0.12 }),
      S.caja(-0.12, 0.42, 0.28, 0.46, 0.56, 0.05, '#0f8fa8', { tx: 0.6, dx: -0.12 }),
      S.caja(-0.22, -0.72, 0.3, 0.3, 0.07, 0.2, '#ff4f9a', { tx: 0.4, dx: -0.1, capa: 1 }),
      S.caja(-0.22, 0.72, 0.3, 0.3, 0.07, 0.2, '#ff4f9a', { tx: 0.4, dx: -0.1, capa: 1 }),
      S.caja(-0.66, 0, 0.32, 0.34, 0.12, 0.06, '#7a3fd0', { capa: 1 }),
      S.caja(-0.78, -0.13, 0.34, 0.3, 0.1, 0.05, '#ff4f9a', { capa: 1 }), S.caja(-0.78, 0.13, 0.34, 0.3, 0.1, 0.05, '#ff4f9a', { capa: 1 }),
      S.caja(-0.06, 0, 0.36, 0.2, 0.22, 0.18, '#ffffff', { ty: 0.8, capa: 2 }),
      S.bola(-0.04, 0, 0.66, 0.165, '#1fae7a', { capa: 3 }),
      S.bola(0.03, 0, 0.6, 0.1, '#ff4f9a', { capa: 3 }),
      S.caja(0.3, 0, 0.62, 0.42, 0.045, 0.045, '#2a2233', { tx: 0.7, capa: 3 }),
    ],
    // Furgón blindado con orugas, jaula y sirena.
    grillete: () => [
      S.caja(0, -0.38, 0.02, 1.3, 0.22, 0.3, '#2b2a33', { tx: 0.82 }), S.caja(0, 0.38, 0.02, 1.3, 0.22, 0.3, '#2b2a33', { tx: 0.82 }),
      S.caja(0, 0, 0.16, 1.3, 0.6, 0.18, '#6d7986', { capa: 1 }),
      S.caja(0.72, 0, 0.1, 0.14, 0.84, 0.28, '#ffc12e', { tx: 0.6, capa: 1 }),
      S.caja(-0.3, 0, 0.34, 0.62, 0.62, 0.06, '#8d9aa8', { capa: 2 }),
      S.caja(-0.3, 0, 0.4, 0.5, 0.5, 0.38, '#251d2e', { capa: 2 }),
      ...[-0.52, -0.3, -0.08].flatMap((x) => [S.caja(x, -0.29, 0.4, 0.05, 0.05, 0.38, '#b9c4cf', { capa: 3 }), S.caja(x, 0.29, 0.4, 0.05, 0.05, 0.38, '#b9c4cf', { capa: 3 })]),
      S.caja(-0.3, 0, 0.78, 0.64, 0.66, 0.07, '#8d9aa8', { capa: 4 }),
      S.bola(-0.3, 0, 0.92, 0.09, '#ff3b4e', { capa: 5, brillo: 0.6 }),
      S.caja(0.3, 0, 0.34, 0.3, 0.44, 0.2, '#4b5663', { capa: 3 }),
      S.caja(0.3, 0, 0.54, 0.3, 0.36, 0.3, '#a6b3c0', { tx: 0.9, ty: 0.9, capa: 5 }),
      S.caja(0.45, 0, 0.67, 0.04, 0.26, 0.08, '#ff3b4e', { brillo: 0.6, capa: 5 }),
      S.cil(0.3, 0, 0.84, 0.03, 0.16, '#4b5663', { n: 5, capa: 6 }),
    ],
    // Caldera sobre ruedas dentadas; la cabeza es el propio humo.
    fumarola: () => [
      S.rueda(0.4, -0.38, 0.24, 0.12, '#7d3b1e'), S.rueda(0.4, 0.38, 0.24, 0.12, '#7d3b1e'), S.rueda(-0.42, -0.4, 0.29, 0.14, '#7d3b1e'), S.rueda(-0.42, 0.4, 0.29, 0.14, '#7d3b1e'),
      S.caja(0, 0, 0.18, 1.14, 0.52, 0.12, '#4b3440', { capa: 1 }),
      S.cil(0.08, 0, 0.3, 0.36, 0.34, '#c8643a', { n: 10, t: 1.08, capa: 2 }),
      S.cil(0.08, 0, 0.64, 0.4, 0.06, '#f0a05a', { n: 10, capa: 2 }),
      S.caja(0.56, 0, 0.26, 0.22, 0.34, 0.2, '#ffb02e', { brillo: 0.4, tx: 0.7, capa: 2 }),
      S.cil(-0.46, -0.16, 0.3, 0.08, 0.66, '#5b4652', { n: 7, capa: 2 }), S.cil(-0.46, 0.16, 0.3, 0.08, 0.5, '#5b4652', { n: 7, capa: 2 }),
      S.bola(0.0, -0.17, 0.84, 0.17, '#6b6377', { capa: 3, borde: false }), S.bola(0.0, 0.17, 0.84, 0.17, '#6b6377', { capa: 3, borde: false }),
      S.bola(0.06, 0, 0.98, 0.23, '#857c93', { capa: 4 }),
      S.bola(-0.06, 0.05, 1.2, 0.12, '#a49bb2', { capa: 5, borde: false }),
      S.bola(0.25, -0.08, 1.0, 0.045, '#ffd23f', { brillo: 0.6, capa: 5 }), S.bola(0.25, 0.08, 1.0, 0.045, '#ffd23f', { brillo: 0.6, capa: 5 }),
    ],
    // Limusina larga con dos bobinas eléctricas.
    ohm: () => [
      S.rueda(0.54, -0.33, 0.19, 0.13), S.rueda(0.54, 0.33, 0.19, 0.13), S.rueda(-0.54, -0.33, 0.19, 0.13), S.rueda(-0.54, 0.33, 0.19, 0.13),
      S.caja(0, 0, 0.14, 1.62, 0.56, 0.2, '#6a35ad', { ty: 0.92, tx: 0.97, capa: 1 }),
      S.caja(0.79, 0, 0.16, 0.06, 0.4, 0.16, '#ffd76a', { capa: 1 }),
      S.caja(-0.12, 0, 0.34, 0.72, 0.46, 0.16, '#a7e8ff', { tx: 0.8, ty: 0.84, capa: 2 }),
      S.caja(-0.12, 0, 0.5, 0.56, 0.38, 0.04, '#8c4fd6', { capa: 2 }),
      ...[-0.17, 0.17].flatMap((y) => [S.cil(-0.62, y, 0.34, 0.09, 0.1, '#ffd76a', { n: 8, capa: 2 }), S.cil(-0.62, y, 0.44, 0.05, 0.22, '#c98a3a', { n: 6, capa: 3 }), S.bola(-0.62, y, 0.74, 0.1, '#bdf3ff', { brillo: 0.5, capa: 4 })]),
      S.caja(0.1, 0, 0.5, 0.2, 0.28, 0.16, '#2b1840', { ty: 0.7, capa: 3 }),
      S.bola(0.1, 0, 0.8, 0.165, '#f2d3c4', { capa: 4 }),
      S.cil(0.05, 0, 0.88, 0.15, 0.34, '#f7f2ff', { n: 8, t: 0.72, capa: 5 }),
      S.cil(0.05, 0, 1.0, 0.155, 0.05, '#ffd76a', { n: 8, capa: 6 }),
    ],
  };
  const armados = {};
  CN.piezas = (id) => armados[id] || (armados[id] = V[id]());

  /* ---------- Decorado: se dibuja una vez y se guarda como sprite ---------- */
  const E = 1.5;                               // resolución de los sprites
  const guardados = new Map();
  /** Devuelve { c, ax, ay } con el ancla en el punto de apoyo. */
  CN.sprite = (clave, a) => {
    const k = clave + JSON.stringify(a);
    let s = guardados.get(k);
    if (s) return s;
    const [w, h, base, fn] = DECO[clave], H = typeof h === 'function' ? h(a) : h, c = CN.lienzo(w * E, H * E), g = c.getContext('2d');
    g.scale(E, E); g.translate(w / 2, H - base);
    fn(g, a);
    s = { c, w, h: H, ax: w / 2, ay: H - base };
    guardados.set(k, s);
    return s;
  };
  const sol = (g, piezas, rumbo) => CN.dibujarSolidos(g, piezas, 0, 0, rumbo || 0);
  const sombra = (g, r, dx) => { g.fillStyle = 'rgba(20,8,30,.3)'; g.beginPath(); g.ellipse(dx || 0, 0, r * 45, r * 22, 0, 0, 7); g.fill(); };

  /** Pinta sobre una de las dos caras visibles de una caja de semilado m. */
  function cara(g, lado, m, fn) {
    g.save();
    if (lado === 'y') g.transform(32, 16, 0, -39, -m * 64, 0);   // cara izquierda en pantalla: x crece
    else g.transform(-32, 16, 0, -39, m * 64, 0);              // cara derecha: y crece
    fn(); g.restore();
  }
  const EDIF = [['#5a3a86', '#ffcf5a'], ['#8a2f6b', '#7df0ff'], ['#2f5a8f', '#ffe08a'], ['#b0453f', '#ffe9b0'], ['#2b7a78', '#ffb3d1']];

  const DECO = {
    edificio: [210, (a) => 130 + a.h * 39, 62, (g, a) => {
      const [col, luz] = EDIF[a.v], m = 1.3, R = CN.rng(a.v * 31 + a.h * 7);
      g.fillStyle = 'rgba(18,8,28,.4)'; g.beginPath(); g.moveTo(0, -46); g.lineTo(98, 3); g.lineTo(0, 52); g.lineTo(-98, 3); g.fill();
      sol(g, [S.caja(0, 0, 0, m * 2, m * 2, a.h, col), S.caja(0, 0, a.h, m * 2.12, m * 2.12, 0.14, col, { capa: 1 }),
        S.caja(-0.5, -0.3, a.h + 0.14, 0.8, 0.8, 0.4, '#6b5a86', { capa: 2 }), S.cil(0.6, 0.5, a.h + 0.14, 0.24, 0.42, '#c9b7e6', { capa: 2 })]);
      for (const lado of ['y', 'x']) cara(g, lado, m, () => {
        for (let z = 0.95; z < a.h - 0.35; z += 0.62) for (let u = 0.24; u < 2.3; u += 0.46) {
          g.fillStyle = R() < 0.55 ? luz : 'rgba(20,10,34,.55)'; g.globalAlpha = lado === 'y' ? 0.95 : 0.75; g.fillRect(u, z, 0.28, 0.36);
        }
        g.globalAlpha = 1; g.fillStyle = lado === 'y' ? '#fff1d6' : '#e2cfe8'; g.fillRect(0.12, 0.06, 2.36, 0.5);
        g.fillStyle = '#2a1b3d'; g.fillRect(0.25, 0.1, 0.9, 0.4); g.fillRect(1.45, 0.1, 0.9, 0.4);
        for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? luz : '#e9447e'; g.fillRect(0.12 + i * 0.394, 0.58, 0.394, 0.18); }
      });
    }],
    kiosko: [110, 100, 34, (g, a) => {
      const c = ['#e9447e', '#16bfb0', '#ffc12e'][a.v]; sombra(g, 0.75);
      sol(g, [S.caja(0, 0, 0, 0.9, 0.9, 0.62, '#f3e3d2'), S.caja(0, 0, 0.62, 1.25, 1.25, 0.3, c, { tx: 0.3, ty: 0.3, capa: 1 })]);
      cara(g, 'y', 0.45, () => { g.fillStyle = '#3a2752'; g.fillRect(0.14, 0.26, 0.62, 0.28); }); cara(g, 'x', 0.45, () => { g.fillStyle = '#3a2752'; g.fillRect(0.14, 0.26, 0.62, 0.28); });
    }],
    arbolneon: [100, 110, 28, (g, a) => {
      const c = ['#1fae8a', '#e0559b', '#7a5be0'][a.v]; sombra(g, 0.6);
      sol(g, [S.caja(0, 0, 0, 0.7, 0.7, 0.2, '#8f7bb0'), S.cil(0, 0, 0.2, 0.08, 0.5, '#5b3f4a', { capa: 1 }), S.bola(0, 0, 0.98, 0.42, c, { capa: 2 }), S.bola(-0.2, 0.25, 0.8, 0.26, c, { capa: 3 }), S.bola(0.25, -0.1, 1.2, 0.26, c, { capa: 3 })]);
    }],
    farol: [90, 160, 24, (g) => {
      const h = g.createRadialGradient(0, -84, 2, 0, -84, 40); h.addColorStop(0, 'rgba(255,225,140,.75)'); h.addColorStop(1, 'rgba(255,225,140,0)');
      sol(g, [S.cil(0, 0, 0, 0.1, 0.14, '#3a2752'), S.cil(0, 0, 0.14, 0.04, 1.9, '#8f7bb0', { capa: 1 }), S.bola(0, 0, 2.15, 0.13, '#ffe9a8', { capa: 2, brillo: 0.6 })]);
      g.fillStyle = h; g.fillRect(-45, -125, 90, 90);
    }],
    palmera: [130, 150, 30, (g, a) => {
      sombra(g, 0.6);
      const d = [-10, 8, 14][a.v]; g.lineCap = 'round';
      for (const [w, c] of [[11, '#5e3a1e'], [8, '#a8713a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(d * 1.5, -40, d, -86); g.stroke(); }
      for (let i = 0; i < 9; i++) {
        const t = i / 9 * CN.TAU + a.v, X = Math.cos(t) * 48, Y = Math.sin(t) * 22;
        g.fillStyle = i % 2 ? '#3f9a45' : '#57b84d'; g.strokeStyle = 'rgba(20,50,30,.6)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(d, -88); g.quadraticCurveTo(d + X * 0.5, -112 + Y * 0.4, d + X, -78 + Y); g.quadraticCurveTo(d + X * 0.5, -92 + Y * 0.5, d, -84); g.fill(); g.stroke();
      }
      sol(g, []); g.fillStyle = '#8a4b22'; for (const x of [-5, 4]) { g.beginPath(); g.arc(d + x, -80, 5, 0, 7); g.fill(); }
    }],
    choza: [130, 110, 38, (g, a) => {
      sombra(g, 0.95);
      sol(g, [S.caja(0, 0, 0, 1.15, 1.15, 0.6, '#d9a94c'), S.caja(0, 0, 0.55, 1.6, 1.6, 0.85, a.v ? '#b98a34' : '#c9963c', { tx: 0.12, ty: 0.12, capa: 1 })]);
      cara(g, 'y', 0.575, () => { g.fillStyle = '#5e3a1e'; g.fillRect(0.4, 0, 0.36, 0.46); g.fillStyle = '#d94f3a'; g.fillRect(0, 0.46, 1.15, 0.07); });
      cara(g, 'x', 0.575, () => { g.fillStyle = '#5e3a1e'; g.fillRect(0.42, 0.18, 0.3, 0.24); g.fillStyle = '#c2422f'; g.fillRect(0, 0.46, 1.15, 0.07); });
    }],
    mata: [70, 60, 18, (g, a) => {
      sombra(g, 0.35); g.strokeStyle = 'rgba(20,50,30,.6)';
      for (let i = -3; i <= 3; i++) { g.fillStyle = i % 2 ? '#4f9a3f' : '#74b84a'; g.beginPath(); g.moveTo(-4 + i * 2, 0); g.quadraticCurveTo(i * 6, -18, i * 9, -30 + Math.abs(i) * 6); g.quadraticCurveTo(i * 3 + 4, -14, 4 + i * 2, 0); g.fill(); g.stroke(); }
      if (a.v) { g.fillStyle = a.v === 1 ? '#ff5a8a' : '#ffd23f'; for (const [x, y] of [[-14, -20], [2, -29], [15, -18]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } }
    }],
    juncos: [60, 60, 14, (g) => {
      g.fillStyle = 'rgba(190,245,235,.35)'; g.beginPath(); g.ellipse(0, 0, 22, 9, 0, 0, 7); g.fill(); g.lineCap = 'round';
      for (let i = 0; i < 9; i++) { g.strokeStyle = i % 2 ? '#9bbf4a' : '#6f9a35'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(i * 3 - 12, 0); g.lineTo(i * 4 - 17, -24 - (i * 7) % 15); g.stroke(); }
    }],
    balsa: [140, 90, 36, (g, a) => {
      g.fillStyle = 'rgba(190,245,235,.35)'; g.beginPath(); g.ellipse(0, 4, 56, 24, 0, 0, 7); g.fill();
      sol(g, [S.caja(0, 0, 0, 1.3, 0.5, 0.2, '#d9a94c', { tx: 1.25 }), S.caja(0.85, 0, 0.1, 0.4, 0.3, 0.42, '#e8c25a', { tx: 0.3, dx: 0.2, capa: 1 }), S.caja(-0.85, 0, 0.1, 0.4, 0.3, 0.42, '#e8c25a', { tx: 0.3, dx: -0.2, capa: 1 }), S.caja(0, 0, 0.2, 0.06, 0.06, 0.8, '#7a4b22', { capa: 2 }), S.caja(0.02, 0.02, 0.45, 0.05, 0.7, 0.5, a.v ? '#d94f3a' : '#fff1d6', { ty: 0.4, capa: 3 })], 0.5);
    }],
    tribuna: [220, 170, 58, (g, a) => {
      sombra(g, 1.5);
      const p = [S.caja(0, 0, 0, 2.2, 2.2, 0.3, '#7a5a48')], c = ['#e03a4e', '#2c6fd1', '#ffc12e'][a.v];
      for (let i = 0; i < 4; i++) p.push(S.caja(0, -0.27 * i - 0.05, 0.3 + i * 0.3, 2.2, 2.0 - i * 0.54, 0.3, i % 2 ? '#fff1d6' : c, { capa: i + 1 }));
      p.push(S.caja(0, -0.75, 2.1, 2.4, 0.8, 0.1, c, { capa: 8 }), S.caja(1.05, -0.95, 1.4, 0.08, 0.08, 0.75, '#5b4652', { capa: 7 }), S.caja(-1.05, -0.95, 1.4, 0.08, 0.08, 0.75, '#5b4652', { capa: 7 }));
      const R = CN.rng(a.v + 3);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) if (R() < 0.8) p.push(S.bola(-0.95 + k * 0.31, 0.78 - i * 0.54 + 0.05, 0.74 + i * 0.3, 0.1, CN.pick(['#f2c9a0', '#8a5a3c', '#d99a6a', '#5b3a2a']), { capa: i + 1.5 }));
      sol(g, p);
    }],
    cactus: [80, 110, 22, (g, a) => {
      sombra(g, 0.4); const h = [1.2, 1.5, 1][a.v];
      sol(g, [S.cil(0, 0, 0, 0.17, h, '#4f9152', { t: 0.85 }), S.cil(0.3, -0.3, 0.45, 0.1, 0.55, '#5ba35c', { capa: 1 }), S.cil(-0.28, 0.28, 0.6, 0.1, 0.5, '#5ba35c', { capa: 1 }), S.caja(0.15, -0.15, 0.45, 0.3, 0.3, 0.13, '#4f9152', { capa: 1, borde: false }), S.caja(-0.14, 0.14, 0.6, 0.3, 0.3, 0.13, '#4f9152', { capa: 1, borde: false }), S.bola(0, 0, h + 0.05, 0.1, '#ff5a8a', { capa: 2 })]);
    }],
    roca: [100, 80, 28, (g, a) => {
      sombra(g, 0.65); const h = [0.5, 0.8, 0.35][a.v];
      sol(g, [S.cil(0, 0, 0, 0.55, h, a.c, { n: 6, t: 0.6 }), S.cil(0.45, 0.2, 0, 0.28, h * 0.55, a.c, { n: 5, t: 0.5, capa: 1 })], a.v);
    }],
    torre: [110, 190, 32, (g) => {
      sombra(g, 0.6);
      sol(g, [S.caja(0, 0, 0, 0.7, 0.7, 2.4, '#fff1d6', { tx: 0.6, ty: 0.6 }), S.caja(0, 0, 0.8, 0.62, 0.62, 0.4, '#e03a4e', { tx: 0.9, ty: 0.9, capa: 1 }), S.caja(0, 0, 2.4, 0.9, 0.9, 0.5, '#2c6fd1', { tx: 1.1, ty: 1.1, capa: 2 }), S.caja(0, 0, 2.9, 1.1, 1.1, 0.3, '#e03a4e', { tx: 0.1, ty: 0.1, capa: 3 })]);
    }],
    bandera: [70, 110, 16, (g, a) => {
      sombra(g, 0.2); g.fillStyle = '#6b4a52'; g.fillRect(-1.5, -84, 3, 84); const c = CN.FAJA[a.v];
      g.fillStyle = c; g.strokeStyle = 'rgba(24,12,30,.6)'; g.beginPath(); g.moveTo(1.5, -84); g.quadraticCurveTo(14, -90, 27, -80); g.lineTo(27, -58); g.quadraticCurveTo(14, -68, 1.5, -62); g.fill(); g.stroke();
      g.fillStyle = '#fff1d6'; for (const [x, y] of [[8, -78], [14, -80], [14, -74], [20, -73], [14, -69]]) g.fillRect(x, y, 4, 4);
    }],
    chimenea: [130, 210, 40, (g, a) => {
      sombra(g, 0.8); const h = a.v ? 2.6 : 3.2;
      sol(g, [S.cil(0, 0, 0, 0.7, 0.5, '#51455a', { n: 10 }), S.cil(0, 0, 0.5, 0.5, h - 0.5, '#8a4b3a', { n: 10, t: 0.75, capa: 1 }), S.cil(0, 0, h * 0.6, 0.47, 0.2, '#ffc12e', { n: 10, t: 0.95, capa: 2 }), S.cil(0, 0, h, 0.44, 0.16, '#3a3140', { n: 10, capa: 3 }), S.cil(0, 0, h + 0.16, 0.3, 0.02, '#ff9a2e', { n: 10, capa: 4, brillo: 0.4 })]);
    }],
    cristal: [90, 110, 28, (g, a) => {
      const c = ['#4de3ff', '#ff7ad0', '#ffd23f'][a.v]; sombra(g, 0.5);
      sol(g, [S.cil(0, 0, 0, 0.26, 1.15, c, { n: 5, t: 0.1 }), S.cil(0.32, 0.12, 0, 0.17, 0.65, c, { n: 5, t: 0.1, capa: 1 }), S.cil(-0.28, 0.24, 0, 0.18, 0.5, c, { n: 5, t: 0.1, capa: 1 })], 0.4);
    }],
    tanque: [120, 100, 34, (g, a) => {
      sombra(g, 0.8);
      sol(g, [S.cil(0, 0, 0, 0.62, 0.85, a.v ? '#4b7a86' : '#8a6a4a', { n: 12 }), S.cil(0, 0, 0.85, 0.62, 0.14, '#c9b7a6', { n: 12, t: 0.6, capa: 1 }), S.cil(0, 0, 0.38, 0.635, 0.12, '#ffc12e', { n: 12, capa: 1 })]);
    }],
  };

  /* ---------- Obstáculos de pista (se dibujan en vivo, pueden saltar) ---------- */
  const OBS = {
    cono: [S.caja(0, 0, 0, 0.46, 0.46, 0.06, '#3a2752'), S.cil(0, 0, 0.06, 0.18, 0.5, '#ff7a2f', { t: 0.2, capa: 1 }), S.cil(0, 0, 0.24, 0.145, 0.1, '#fff6e4', { t: 0.8, capa: 2 })],
    bloque: [S.caja(0, 0, 0, 0.9, 0.9, 0.55, '#d8cdbf', { tx: 0.85, ty: 0.85 }), S.caja(0, 0, 0.2, 0.9, 0.9, 0.14, '#e9447e', { tx: 0.96, ty: 0.96, capa: 1 })],
  };
  const pilares = {};
  CN.obstaculo = (o) => (o.tipo === 'pilar'
    ? pilares[o.r] || (pilares[o.r] = [S.cil(0, 0, 0, o.r, 0.25, '#7a6a96', { n: 12 }), S.cil(0, 0, 0.25, o.r * 0.82, 0.75, '#a394bf', { n: 12, t: 0.9, capa: 1 }), S.cil(0, 0, 1, o.r * 0.9, 0.16, '#ffc12e', { n: 12, capa: 2 })])
    : OBS[o.tipo]);
  /** Obstáculos móviles, uno por tema. */
  CN.MOVILES = {
    barredora: [S.caja(0, 0, 0.1, 1, 0.7, 0.4, '#16bfb0', { tx: 0.9, ty: 0.85 }), S.cil(0.5, 0, 0, 0.36, 0.14, '#fff1d6', { n: 10 }), S.caja(-0.1, 0, 0.5, 0.45, 0.5, 0.28, '#fff1d6', { tx: 0.8, ty: 0.8, capa: 1 }), S.bola(-0.1, 0, 0.88, 0.1, '#ffc12e', { capa: 2, brillo: 0.5 })],
    llama: [...[[0.26, 0.13], [0.26, -0.13], [-0.26, 0.13], [-0.26, -0.13]].map(([x, y]) => S.caja(x, y, 0, 0.1, 0.1, 0.35, '#c9a27a')), S.caja(0, 0, 0.33, 0.8, 0.42, 0.36, '#f6ead6', { ty: 0.75, tx: 0.92, capa: 1 }), S.caja(0, 0, 0.5, 0.34, 0.46, 0.22, '#e9447e', { ty: 0.8, capa: 2 }), S.caja(0.38, 0, 0.6, 0.18, 0.2, 0.55, '#f6ead6', { capa: 2 }), S.caja(0.48, 0, 1.08, 0.34, 0.22, 0.17, '#f6ead6', { tx: 0.8, capa: 3 }), S.caja(0.36, 0.07, 1.25, 0.06, 0.06, 0.16, '#c9a27a', { capa: 4 }), S.caja(0.36, -0.07, 1.25, 0.06, 0.06, 0.16, '#c9a27a', { capa: 4 })],
    rodadora: [S.bola(0, 0, 0.45, 0.45, '#b07a3a'), S.bola(0.1, -0.1, 0.55, 0.28, '#d8a55a', { capa: 1, borde: false }), S.bola(-0.12, 0.1, 0.35, 0.18, '#8a5a28', { capa: 1, borde: false })],
    vagon: [S.rueda(0.3, 0.32, 0.14, 0.08), S.rueda(-0.3, 0.32, 0.14, 0.08), S.rueda(0.3, -0.32, 0.14, 0.08), S.rueda(-0.3, -0.32, 0.14, 0.08), S.caja(0, 0, 0.16, 0.8, 0.56, 0.46, '#7d5a48', { tx: 1.2, ty: 1.2, capa: 1 }), S.bola(-0.18, 0.1, 0.68, 0.2, '#ffb02e', { capa: 2 }), S.bola(0.18, -0.06, 0.7, 0.22, '#ff8a1f', { capa: 2 })],
  };
  CN.CAJA_ITEM = [S.caja(0, 0, 0, 0.62, 0.62, 0.62, '#ffc12e')];
  CN.CEPO = [S.cil(0, 0, 0, 0.36, 0.07, '#5b6673', { n: 10 }), ...[0, 1, 2, 3, 4, 5].map((i) => S.cil(Math.cos(i * 1.047) * 0.28, Math.sin(i * 1.047) * 0.28, 0.07, 0.07, 0.24, '#d8e0e8', { n: 4, t: 0, capa: 1 })), S.bola(0, 0, 0.12, 0.09, '#ff3b4e', { brillo: 0.5, capa: 2 })];

  /* ---------- Retratos (240 x 240) ---------- */
  const T = '#1d0f26';
  const f = (g, c, fn, w) => { g.beginPath(); fn(); g.closePath(); g.fillStyle = c; g.fill(); if (w !== 0) { g.strokeStyle = T; g.lineWidth = w || 4; g.lineJoin = 'round'; g.stroke(); } };
  const el = (g, c, x, y, a, b, r, w) => f(g, c, () => g.ellipse(x, y, a, b, r || 0, 0, CN.TAU), w);
  const pol = (g, c, p, w) => f(g, c, () => p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))), w);
  const ojo = (g, x, y, r, iris, mx) => { el(g, '#fffaf0', x, y, r, r * 1.1, 0, 3); el(g, iris, x + (mx || 0), y + 1, r * 0.6, r * 0.68, 0, 0); el(g, T, x + (mx || 0) * 1.2, y + 1, r * 0.32, r * 0.4, 0, 0); el(g, '#fff', x - r * 0.2, y - r * 0.3, r * 0.2, r * 0.2, 0, 0); };
  /** Bufanda o faja de colores que une a los chasquis. */
  const faja = (g, y, c) => c.forEach((k, i) => f(g, k, () => { g.moveTo(52, y + i * 11); g.quadraticCurveTo(120, y + 30 + i * 11, 188, y + i * 11); g.lineTo(188, y + 11 + i * 11); g.quadraticCurveTo(120, y + 41 + i * 11, 52, y + 11 + i * 11); }, 2));

  const RET = {
    killa(g) {
      pol(g, '#3c2f6b', [[34, 240], [58, 184], [182, 184], [206, 240]]);
      pol(g, '#d9641c', [[60, 104], [50, 18], [112, 66]]); pol(g, '#d9641c', [[180, 104], [190, 18], [128, 66]]);
      pol(g, '#3a1a22', [[68, 88], [62, 42], [96, 70]], 0); pol(g, '#3a1a22', [[172, 88], [178, 42], [144, 70]], 0);
      f(g, '#ff8a3c', () => { g.moveTo(120, 54); g.bezierCurveTo(190, 54, 206, 104, 190, 134); g.quadraticCurveTo(160, 184, 120, 196); g.quadraticCurveTo(80, 184, 50, 134); g.bezierCurveTo(34, 104, 50, 54, 120, 54); });
      f(g, '#fff1d6', () => { g.moveTo(120, 126); g.quadraticCurveTo(152, 116, 188, 136); g.quadraticCurveTo(160, 184, 120, 196); g.quadraticCurveTo(80, 184, 52, 136); g.quadraticCurveTo(88, 116, 120, 126); }, 0);
      ojo(g, 88, 116, 17, '#e0a020', 2); ojo(g, 152, 116, 17, '#e0a020', -2);
      g.strokeStyle = T; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(66, 100); g.lineTo(104, 106); g.moveTo(174, 100); g.lineTo(136, 106); g.stroke();
      el(g, T, 120, 160, 13, 9, 0, 0); g.lineWidth = 4; g.beginPath(); g.moveTo(120, 168); g.quadraticCurveTo(136, 184, 150, 170); g.stroke();
      f(g, '#ffe08a', () => { g.arc(120, 80, 13, 0.6, 4.6); g.quadraticCurveTo(108, 84, 130.7, 87); }, 2);
      faja(g, 192, ['#e9447e', '#ffc12e', '#16bfb0']);
    },
    rumi(g) {
      pol(g, '#4c8a3b', [[8, 240], [42, 182], [198, 182], [232, 240]]);
      el(g, '#3a2a26', 56, 58, 27, 27); el(g, '#3a2a26', 184, 58, 27, 27); el(g, '#7a5a4c', 56, 60, 13, 13, 0, 0); el(g, '#7a5a4c', 184, 60, 13, 13, 0, 0);
      el(g, '#4a3730', 120, 118, 86, 80);
      el(g, '#ecd8ae', 84, 106, 31, 34, 0.35, 0); el(g, '#ecd8ae', 156, 106, 31, 34, -0.35, 0); el(g, '#4a3730', 87, 110, 21, 22, 0, 0); el(g, '#4a3730', 153, 110, 21, 22, 0, 0);
      ojo(g, 88, 110, 13, '#7a4a20', 1); ojo(g, 152, 110, 13, '#7a4a20', -1);
      el(g, '#f4e6c6', 120, 154, 42, 32); el(g, T, 120, 140, 17, 11, 0, 0);
      g.strokeStyle = T; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(120, 150); g.lineTo(120, 162); g.moveTo(100, 164); g.quadraticCurveTo(120, 178, 140, 164); g.stroke();
      pol(g, '#d0393f', [[46, 66], [68, 16], [172, 16], [194, 66]]); f(g, '#ffc12e', () => { g.moveTo(42, 60); g.quadraticCurveTo(120, 42, 198, 60); g.lineTo(198, 74); g.quadraticCurveTo(120, 56, 42, 74); }); el(g, '#fff1d6', 120, 16, 14, 14);
      faja(g, 200, ['#d0393f', '#fff1d6', '#ffc12e']);
    },
    wayra(g) {
      f(g, '#0f8fa8', () => { g.moveTo(40, 240); g.quadraticCurveTo(50, 176, 104, 172); g.quadraticCurveTo(168, 176, 182, 240); });
      for (const [a, c] of [[-0.5, '#7a3fd0'], [-0.2, '#ff4f9a'], [0.1, '#17b8c9']]) { g.save(); g.translate(76, 66); g.rotate(a - 0.5); el(g, c, 0, -34, 10, 34); g.restore(); }
      el(g, '#1fae7a', 104, 110, 68, 66);
      f(g, '#ff4f9a', () => { g.moveTo(56, 150); g.quadraticCurveTo(110, 124, 164, 142); g.quadraticCurveTo(156, 200, 108, 204); g.quadraticCurveTo(64, 200, 56, 150); });
      for (let i = 0; i < 9; i++) el(g, '#ff86ba', 76 + (i % 3) * 30, 158 + ((i / 3) | 0) * 14, 8, 5, 0, 0);
      pol(g, '#2a2233', [[162, 98], [236, 118], [164, 122]]);
      f(g, '#ffc12e', () => { g.moveTo(40, 92); g.quadraticCurveTo(100, 62, 170, 88); g.lineTo(170, 100); g.quadraticCurveTo(100, 76, 40, 106); });
      el(g, '#9ff6ff', 124, 100, 32, 28); ojo(g, 128, 102, 17, '#0f6f8a', 4);
      g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(124, 100, 23, 3.5, 4.5); g.stroke();
    },
    grillete(g) {
      pol(g, '#4b5663', [[20, 240], [46, 190], [194, 190], [220, 240]]); g.fillStyle = '#ffc12e'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40 + i * 36, 240); g.lineTo(58 + i * 36, 214); g.lineTo(76 + i * 36, 214); g.lineTo(58 + i * 36, 240); g.fill(); }
      g.strokeStyle = T; g.lineWidth = 9; g.beginPath(); g.moveTo(120, 44); g.lineTo(120, 16); g.stroke(); el(g, '#ff3b4e', 120, 16, 11, 11);
      pol(g, '#a6b3c0', [[54, 46], [186, 46], [200, 66], [196, 178], [176, 196], [64, 196], [44, 178], [40, 66]]);
      pol(g, '#c8d3dd', [[62, 54], [178, 54], [188, 68], [52, 68]], 0);
      pol(g, '#251d2e', [[50, 84], [190, 84], [184, 122], [56, 122]]);
      el(g, '#ff3b4e', 144, 103, 15, 15, 0, 0); el(g, '#ffc4c9', 140, 99, 5, 5, 0, 0); g.fillStyle = 'rgba(255,59,78,.35)'; g.fillRect(60, 99, 118, 8);
      pol(g, '#6d7986', [[66, 138], [174, 138], [168, 182], [72, 182]]); for (let i = 0; i < 5; i++) pol(g, '#251d2e', [[78 + i * 18, 144], [88 + i * 18, 144], [88 + i * 18, 176], [78 + i * 18, 176]], 2);
      for (const [x, y] of [[56, 76], [184, 76], [56, 184], [184, 184]]) el(g, '#6d7986', x, y, 5, 5, 0, 2);
      el(g, '#8d9aa8', 34, 116, 13, 24); el(g, '#8d9aa8', 206, 116, 13, 24);
    },
    fumarola(g) {
      const h = g.createLinearGradient(0, 30, 0, 190); h.addColorStop(0, '#b9b0c6'); h.addColorStop(1, '#5e5670');
      const nube = () => { g.moveTo(58, 190); g.bezierCurveTo(10, 180, 14, 122, 48, 118); g.bezierCurveTo(24, 74, 74, 44, 98, 60); g.bezierCurveTo(100, 14, 164, 8, 160, 54); g.bezierCurveTo(204, 48, 218, 98, 192, 116); g.bezierCurveTo(230, 126, 226, 184, 182, 190); };
      g.beginPath(); nube(); g.fillStyle = h; g.fill(); g.strokeStyle = T; g.lineWidth = 4; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(84, 86, 20, 3.2, 4.8); g.moveTo(118, 46); g.arc(134, 46, 16, 3.3, 4.8); g.stroke();
      pol(g, '#ffd23f', [[66, 112], [106, 128], [100, 144], [74, 138]]); pol(g, '#ffd23f', [[174, 112], [134, 128], [140, 144], [166, 138]]); el(g, '#e03a1e', 90, 133, 5, 7, 0, 0); el(g, '#e03a1e', 150, 133, 5, 7, 0, 0);
      f(g, '#3a1a22', () => { g.moveTo(80, 164); g.quadraticCurveTo(120, 146, 160, 164); g.quadraticCurveTo(120, 184, 80, 164); }); pol(g, '#ff8a1f', [[92, 163], [104, 158], [102, 170]], 0); pol(g, '#ff8a1f', [[146, 163], [134, 158], [136, 170]], 0); pol(g, '#ff8a1f', [[114, 156], [126, 156], [120, 168]], 0);
      pol(g, '#c8643a', [[30, 240], [40, 200], [200, 200], [210, 240]]); pol(g, '#f0a05a', [[26, 186], [214, 186], [210, 206], [30, 206]]); for (let i = 0; i < 6; i++) el(g, '#7d3b1e', 48 + i * 29, 196, 4, 4, 0, 0);
    },
    ohm(g) {
      pol(g, '#4a2480', [[22, 240], [70, 190], [170, 190], [218, 240]]);
      f(g, '#f7f2ff', () => { g.moveTo(66, 112); g.bezierCurveTo(40, 60, 62, 8, 120, 6); g.bezierCurveTo(178, 8, 200, 60, 174, 112); });
      for (const y of [30, 54, 78]) f(g, '#ffd76a', () => { g.moveTo(62 - (y > 60 ? 4 : 0), y); g.quadraticCurveTo(120, y + 16, 178 + (y > 60 ? 4 : 0), y); g.lineTo(180, y + 9); g.quadraticCurveTo(120, y + 25, 60, y + 9); }, 2);
      f(g, '#f2d3c4', () => { g.moveTo(70, 100); g.quadraticCurveTo(120, 74, 170, 100); g.quadraticCurveTo(172, 156, 120, 190); g.quadraticCurveTo(68, 156, 70, 100); });
      el(g, '#fffaf0', 96, 124, 14, 9, 0.12, 3); el(g, '#7a3fd0', 98, 124, 6, 7, 0, 0);
      g.strokeStyle = '#ffd76a'; g.lineWidth = 6; g.beginPath(); g.arc(146, 124, 19, 0, 7); g.stroke(); el(g, '#7df0ff', 146, 124, 16, 16, 0, 2); el(g, '#7a3fd0', 145, 124, 7, 8, 0, 0); g.strokeStyle = '#ffd76a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(164, 128); g.quadraticCurveTo(184, 160, 176, 196); g.stroke();
      g.strokeStyle = T; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(80, 108); g.quadraticCurveTo(94, 98, 110, 108); g.moveTo(130, 100); g.quadraticCurveTo(148, 90, 164, 100); g.stroke();
      f(g, '#c2185b', () => { g.moveTo(102, 160); g.quadraticCurveTo(114, 152, 120, 157); g.quadraticCurveTo(128, 151, 142, 156); g.quadraticCurveTo(124, 174, 102, 160); }, 2);
      for (const x of [68, 172]) { el(g, '#bdf3ff', x, 158, 8, 8, 0, 3); }
      pol(g, '#8c4fd6', [[70, 240], [92, 184], [120, 206], [148, 184], [170, 240]]); el(g, '#ffd76a', 120, 208, 9, 9, 0, 3);
      g.strokeStyle = '#7df0ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(34, 30); g.lineTo(46, 46); g.lineTo(36, 54); g.lineTo(52, 74); g.moveTo(206, 26); g.lineTo(194, 44); g.lineTo(206, 52); g.lineTo(190, 72); g.stroke();
    },
  };
  /** Dibuja el retrato en un canvas cuadrado, con fondo del color del piloto. */
  CN.retrato = (canvas, id) => {
    const g = canvas.getContext('2d'), p = CN.piloto(id), e = canvas.width / 240;
    g.setTransform(e, 0, 0, e, 0, 0);
    g.fillStyle = CN.tono(p.color, 0.5); g.fillRect(0, 0, 240, 240);
    g.fillStyle = CN.tono(p.color, 0.72);
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.beginPath(); g.moveTo(120, 130); g.arc(120, 130, 240, a, a + 0.26); g.fill(); }
    RET[id](g);
  };
})(window.CN);
