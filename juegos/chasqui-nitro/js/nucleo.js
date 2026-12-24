/* =====================================================================
 * nucleo.js · Utilidades, proyección isométrica y mini motor de sólidos
 * ---------------------------------------------------------------------
 * Todo el juego cuelga del objeto global CN. Se usan scripts clásicos (no
 * módulos ES) para que index.html funcione al abrirlo con doble clic: los
 * navegadores bloquean los módulos bajo file://.
 * ===================================================================== */
'use strict';
window.CN = {};

(function (CN) {
  /* ---------- Matemática ---------- */
  CN.TAU = Math.PI * 2;
  CN.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  CN.lerp = (a, b, t) => a + (b - a) * t;
  CN.rand = (a, b) => a + Math.random() * (b - a);
  CN.pick = (a) => a[(Math.random() * a.length) | 0];
  /** Diferencia angular con signo, en (-PI, PI]. */
  CN.angDiff = (a, b) => {
    let d = (b - a) % CN.TAU;
    if (d > Math.PI) d -= CN.TAU;
    if (d < -Math.PI) d += CN.TAU;
    return d;
  };
  /** Generador con semilla (mulberry32): el decorado sale igual en cada carga. */
  CN.rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Dinero del juego: S/ 1,250 (separador de miles usual en Perú). */
  CN.soles = (n) => 'S/ ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  CN.tiempo = (s) => {
    const m = Math.floor(s / 60), r = s - m * 60;
    return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2);
  };

  /* ---------- Proyección isométrica 2:1 ----------
   * Mundo: x, y en casillas; z es la altura.
   * Una casilla ocupa un rombo de 64 x 32 px. Un ángulo creciente en el
   * mundo gira en sentido horario en pantalla, o sea "a la derecha". */
  const TW = 64, TH = 32, ZH = 39;
  CN.iso = {
    TW, TH, ZH,
    x: (x, y) => (x - y) * (TW / 2),
    y: (x, y, z) => (x + y) * (TH / 2) - (z || 0) * ZH,
    /** Aplica la matriz del plano del suelo: tras esto se dibuja en casillas. */
    suelo: (ctx) => ctx.transform(TW / 2, TH / 2, -TW / 2, TH / 2, 0, 0),
  };

  /* ---------- Color con sombreado cacheado ---------- */
  const cache = new Map();
  /** b = 1 deja el color igual; menos oscurece; más lo aclara hacia blanco. */
  CN.tono = (hex, b) => {
    const q = Math.round(b * 24), k = hex + q;
    let c = cache.get(k);
    if (c) return c;
    const n = parseInt(hex.slice(1), 16), v = q / 24;
    const f = (s) => {
      const p = (n >> s) & 255;
      return Math.round(v <= 1 ? p * v : p + (255 - p) * Math.min(1, v - 1));
    };
    c = 'rgb(' + f(16) + ',' + f(8) + ',' + f(0) + ')';
    cache.set(k, c);
    return c;
  };

  /* ---------- Sólidos convexos ----------
   * Vehículos y decorado se arman con prismas convexos. Cada pieza guarda sus
   * vértices y la normal de cada cara; al dibujar se rota, se descartan las
   * caras ocultas y se pinta de atrás hacia adelante. Así no hacen falta
   * sprites externos y el giro es continuo. */
  function solido(verts, caras, color, o) {
    o = o || {};
    let cx = 0, cy = 0, cz = 0;
    for (const v of verts) { cx += v[0]; cy += v[1]; cz += v[2]; }
    cx /= verts.length; cy /= verts.length; cz /= verts.length;
    const fs = [];
    for (const idx of caras) {
      // Normal por el método de Newell: tolera caras con vértices repetidos.
      let nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < idx.length; i++) {
        const a = verts[idx[i]], b = verts[idx[(i + 1) % idx.length]];
        nx += (a[1] - b[1]) * (a[2] + b[2]);
        ny += (a[2] - b[2]) * (a[0] + b[0]);
        nz += (a[0] - b[0]) * (a[1] + b[1]);
      }
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-6) continue;
      nx /= l; ny /= l; nz /= l;
      const p = verts[idx[0]];
      if (nx * (p[0] - cx) + ny * (p[1] - cy) + nz * (p[2] - cz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      fs.push({ idx, n: [nx, ny, nz] });
    }
    return { verts, caras: fs, color, c: [cx, cy, cz], capa: o.capa || 0, brillo: o.brillo || 0, borde: o.borde !== false };
  }

  const S = CN.S = {
    /** Caja centrada en (cx, cy) desde z0. o.tx/o.ty escalan la tapa, o.dx la desplaza. */
    caja(cx, cy, z0, l, w, h, color, o) {
      o = o || {};
      const tx = o.tx === undefined ? 1 : o.tx, ty = o.ty === undefined ? 1 : o.ty, dx = o.dx || 0, dy = o.dy || 0;
      const a = l / 2, b = w / 2, v = [];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push([cx + i * a, cy + j * b, z0]);
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push([cx + dx + i * a * tx, cy + dy + j * b * ty, z0 + h]);
      return solido(v, [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], color, o);
    },
    /** Cilindro o cono vertical de n lados. */
    cil(cx, cy, z0, r, h, color, o) {
      o = o || {};
      const n = o.n || 8, t = o.t === undefined ? 1 : o.t, v = [], f = [[], []];
      for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * CN.TAU; v.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z0]); f[0].push(i); }
      for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * CN.TAU; v.push([cx + Math.cos(a) * r * t, cy + Math.sin(a) * r * t, z0 + h]); f[1].push(n + i); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push([i, j, n + j, n + i]); }
      return solido(v, f, color, o);
    },
    /** Rueda: prisma con eje en Y. */
    rueda(cx, cy, r, w, color, o) {
      o = o || {};
      const n = 10, v = [], f = [[], []], cz = o.z === undefined ? r : o.z;
      for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) {
        const a = i / n * CN.TAU;
        v.push([cx + Math.cos(a) * r, cy + (k ? w / 2 : -w / 2), cz + Math.sin(a) * r]);
        f[k].push(k * n + i);
      }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push([i, j, n + j, n + i]); }
      return solido(v, f, color || '#2b2630', o);
    },
    /** Esfera: se dibuja como círculo con luz. */
    bola(cx, cy, cz, r, color, o) {
      o = o || {};
      return { bola: r, color, c: [cx, cy, cz], capa: o.capa || 0, brillo: o.brillo || 0, borde: o.borde !== false };
    },
  };

  const VISTA = [0.612, 0.612, 0.5];           // hacia la cámara (elevación de 30°)
  const LUZ = (() => { const v = [-0.25, 0.55, 0.85], l = Math.hypot(...v); return v.map((c) => c / l); })();
  const PX = TW / Math.SQRT2;                  // píxeles por unidad para esferas
  const bx = new Float32Array(64), by = new Float32Array(64);

  /**
   * Dibuja una lista de piezas en la posición de pantalla (sx, sy).
   * o: { esc, cabeceo, blanco (0..1 destello), tinta }
   */
  CN.dibujarSolidos = (ctx, piezas, sx, sy, rumbo, o) => {
    o = o || {};
    const c = Math.cos(rumbo), s = Math.sin(rumbo), e = o.esc || 1, cab = o.cabeceo || 0, extra = o.blanco || 0;
    for (const p of piezas) {
      const [x, y, z] = p.c;
      p.k = p.capa * 40 + (x * c - y * s) + (x * s + y * c) + z * 0.8;
    }
    piezas.sort((a, b) => a.k - b.k);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.1 * e;
    ctx.strokeStyle = o.tinta || 'rgba(24,12,30,.75)';
    for (const p of piezas) {
      if (p.bola) {
        const [x, y, z] = p.c, wx = x * c - y * s, wy = x * s + y * c;
        const X = sx + (wx - wy) * (TW / 2) * e, Y = sy + ((wx + wy) * (TH / 2) - (z + x * cab) * ZH) * e, r = p.bola * PX * e;
        ctx.beginPath(); ctx.arc(X, Y, r, 0, CN.TAU);
        ctx.fillStyle = CN.tono(p.color, 0.74 + extra + p.brillo * 0.3); ctx.fill();
        if (p.borde) ctx.stroke();
        if (!p.brillo) {
          ctx.beginPath(); ctx.arc(X - r * 0.2, Y - r * 0.24, r * 0.68, 0, CN.TAU);
          ctx.fillStyle = CN.tono(p.color, 1 + extra); ctx.fill();
        }
        continue;
      }
      const V = p.verts;
      for (let i = 0; i < V.length; i++) {
        const v = V[i], wx = v[0] * c - v[1] * s, wy = v[0] * s + v[1] * c;
        bx[i] = sx + (wx - wy) * (TW / 2) * e;
        by[i] = sy + ((wx + wy) * (TH / 2) - (v[2] + v[0] * cab) * ZH) * e;
      }
      for (const f of p.caras) {
        const n = f.n, nx = n[0] * c - n[1] * s, ny = n[0] * s + n[1] * c;
        if (nx * VISTA[0] + ny * VISTA[1] + n[2] * VISTA[2] <= 0.001) continue;
        const l = p.brillo ? 1 + p.brillo * 0.3 : 0.5 + 0.58 * Math.max(0, nx * LUZ[0] + ny * LUZ[1] + n[2] * LUZ[2]);
        ctx.beginPath();
        ctx.moveTo(bx[f.idx[0]], by[f.idx[0]]);
        for (let i = 1; i < f.idx.length; i++) ctx.lineTo(bx[f.idx[i]], by[f.idx[i]]);
        ctx.closePath();
        ctx.fillStyle = CN.tono(p.color, l + extra);
        ctx.fill();
        if (p.borde) ctx.stroke();
      }
    }
  };

  CN.lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  /* ---------- Desgaste ----------
   * Textura de ruido que se repite sin costuras: manchas, grano y grietas. */
  let mugre = null;
  CN.mugre = () => {
    if (mugre) return mugre;
    const N = 512, R = CN.rng(77), c = CN.lienzo(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), acc = new Float32Array(N * N);
    for (const [n, w] of [[4, 0.3], [9, 0.24], [21, 0.2], [64, 0.16], [170, 0.16]]) {
      const v = Float32Array.from({ length: n * n }, R);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * n, t = y / N * n, i = u | 0, j = t | 0; let a = u - i, b = t - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const i2 = (i + 1) % n, j2 = (j + 1) % n;
        acc[y * N + x] += w * CN.lerp(CN.lerp(v[j * n + i], v[j * n + i2], a), CN.lerp(v[j2 * n + i], v[j2 * n + i2], a), b);
      }
    }
    for (let i = 0; i < N * N; i++) { const q = CN.clamp((acc[i] / 1.06 - 0.5) * 2.7 + 0.5, 0, 1) * 255; im.data.set([q, q, q, 255], i * 4); }
    g.putImageData(im, 0, 0);
    for (let k = 0; k < 26; k++) { // grietas
      let x = R() * N, y = R() * N, a = R() * 7; g.strokeStyle = 'rgba(0,0,0,' + (0.25 + R() * 0.4) + ')'; g.lineWidth = 0.8 + R();
      g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 9; i++) { a += (R() - 0.5) * 1.5; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke();
    }
    return (mugre = c);
  };

  /* ---------- Letras de bloques 5x5 ----------
   * Tipografía propia para el logo, el conteo y los puestos; no depende de
   * fuentes instaladas. Cada fila se pinta con un color, como una faja tejida. */
  const G = {
    A: '01110100011111110001 10001', C: '0111110000100001000001111', H: '1000110001111111000110001', S: '0111110000011100000111110',
    Q: '0111010001101011001001101', U: '1000110001100011000101110', I: '1111100100001000010011111', N: '1000111001101011001110001',
    T: '1111100100001000010000100', R: '1111010001111101001010001', O: '0111010001100011000101110', Y: '1000101010001000010000100',
    F: '1111110000111101000010000', '!': '0010000100001000000000100', '1': '0010001100001000010001110', '2': '1111000001011101000011111',
    '3': '1111000001001100000111110', '4': '1001010010111110001000010', '5': '1111110000111100000111110', '6': '0111010000111101000101110',
    'º': '0110010010011000000011110', ' ': '0000000000000000000000000',
  };
  CN.FAJA = ['#ffc12e', '#ff8a1f', '#f0386b', '#a92d8e', '#12b0a4'];
  /** Dibuja texto de bloques; t = tamaño de celda. Devuelve el ancho. */
  CN.bloques = (ctx, txt, x, y, t, o) => {
    o = o || {};
    const col = o.colores || CN.FAJA, prof = o.prof === undefined ? 5 : o.prof, inc = o.inc === undefined ? -0.14 : o.inc;
    ctx.save();
    ctx.transform(1, inc, 0, 1, x, y);
    for (let paso = prof; paso >= 0; paso--) {
      let ox = 0;
      const d = paso * t * 0.16;
      for (const ch of txt) {
        const g = (G[ch] || G[' ']).replace(/ /g, '');
        for (let i = 0; i < 25; i++) if (g[i] === '1') {
          const f = (i / 5) | 0;
          ctx.fillStyle = paso ? (paso === prof ? '#170b1f' : CN.tono(col[f % col.length], 0.42)) : col[f % col.length];
          ctx.fillRect(ox + (i % 5) * t + d, f * t + d, t + 0.6, t + 0.6);
          if (!paso) { ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(ox + (i % 5) * t, f * t, t + 0.6, t * 0.16); }
        }
        ox += (ch === ' ' ? 3 : 6) * t;
      }
    }
    ctx.restore();
    return CN.anchoBloques(txt, t);
  };
  CN.anchoBloques = (txt, t) => { let w = 0; for (const ch of txt) w += (ch === ' ' ? 3 : 6) * t; return w - t; };
})(window.CN);
