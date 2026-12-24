/* =====================================================================
 * pista.js · Geometría de la pista, superficies, decorado y suelo
 * ===================================================================== */
'use strict';
(function (CN) {
  const S = CN.S;
  const PASO = 0.5;                       // separación entre muestras del eje (casillas)

  /** Poligonal cerrada con esquinas en arco, remuestreada a paso constante. */
  function trazar(ruta) {
    const n = ruta.length, crudo = [];
    for (let i = 0; i < n; i++) {
      const [ax, ay] = ruta[(i + n - 1) % n], [x, y, r] = ruta[i], [bx, by] = ruta[(i + 1) % n];
      const la = Math.hypot(x - ax, y - ay), lb = Math.hypot(bx - x, by - y);
      const ux = (x - ax) / la, uy = (y - ay) / la, vx = (bx - x) / lb, vy = (by - y) / lb;
      const giro = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy), tg = Math.tan(Math.abs(giro) / 2);
      if (tg < 0.01) { crudo.push([x, y]); continue; }
      const t = Math.min(r * tg, la * 0.49, lb * 0.49), rr = t / tg, lado = Math.sign(giro);
      const px = x - ux * t, py = y - uy * t, cx = px - uy * rr * lado, cy = py + ux * rr * lado;
      const a0 = Math.atan2(py - cy, px - cx), m = Math.max(3, Math.ceil(Math.abs(giro) * rr / 0.25));
      for (let k = 0; k <= m; k++) { const a = a0 + giro * k / m; crudo.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    }
    let total = 0;
    const lon = crudo.map((p, i) => { const q = crudo[(i + 1) % crudo.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); total += d; return d; });
    const N = Math.round(total / PASO), paso = total / N, pts = [];
    let i = 0, ac = 0;
    for (let k = 0; k < N; k++) {
      const s = k * paso;
      while (ac + lon[i] < s && i < crudo.length - 1) ac += lon[i++];
      const p = crudo[i], q = crudo[(i + 1) % crudo.length], f = lon[i] ? (s - ac) / lon[i] : 0;
      pts.push({ x: CN.lerp(p[0], q[0], f), y: CN.lerp(p[1], q[1], f) });
    }
    return { pts, total };
  }

  class Pista {
    constructor(def) {
      this.def = def;
      this.tema = CN.TEMAS[def.tema];
      this.arena = def.arena || null;
      this.moviles = []; this.solidos = []; this.turbos = []; this.rampas = []; this.cajas = []; this.aceites = [];
      this.anim = 0;
      if (this.arena) this.armarArena(); else this.armarCircuito();
      this.decorar();
      this.pintarSuelo();
    }

    /* ----- Construcción ----- */
    armarCircuito() {
      const d = this.def, { pts, total } = trazar(d.ruta);
      const N = pts.length, corr = Math.round(d.salida * N);
      this.pts = pts.slice(corr).concat(pts.slice(0, corr));     // la muestra 0 es la meta
      this.N = N; this.largo = total; this.medio = d.ancho; this.limite = d.ancho + d.margen;
      for (let i = 0; i < N; i++) {
        const a = this.pts[(i + N - 1) % N], b = this.pts[(i + 1) % N], l = Math.hypot(b.x - a.x, b.y - a.y);
        this.pts[i].tx = (b.x - a.x) / l; this.pts[i].ty = (b.y - a.y) / l;
      }
      this.islas = (d.islas || []).map(([x, y, r], i) => ({ x, y, r, f: i * 1.7 }));
      for (const [s, o] of d.turbos) this.turbos.push(this.en(s, o));
      for (const [s, o] of d.rampas) this.rampas.push(this.en(s, o));
      for (const [s, os] of d.items) for (const o of os) this.cajas.push(Object.assign(this.en(s, o), { espera: 0 }));
      for (const [t, s, o] of d.obstaculos) {
        const p = this.en(s, o);
        if (t === 'aceite') this.aceites.push(p);
        else this.solidos.push(Object.assign(p, { tipo: t, r: t === 'bloque' ? 0.55 : 0.26, espera: 0, z: 0 }));
      }
      for (const [s, amp] of d.moviles || []) this.moviles.push(Object.assign(this.en(s, 0), { amp, fase: s * 20, cx: 0, cy: 0, r: 0.6, tipo: 'movil' }));
      this.moverMoviles(0);
    }

    armarArena() {
      const d = this.def, [x0, y0, x1, y1] = d.arena;
      this.islas = []; this.N = 0; this.medio = 99; this.limite = 99;
      this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1;
      const mk = (x, y, a) => ({ x, y, a: a || 0, i: 0, o: 0 });
      for (const [x, y, a] of d.turbos) this.turbos.push(mk(x, y, a));
      for (const [x, y] of d.items) this.cajas.push(Object.assign(mk(x, y), { espera: 0 }));
      for (const [x, y] of d.aceites) this.aceites.push(mk(x, y));
      for (const [x, y, r] of d.bloques) this.solidos.push(Object.assign(mk(x, y), { tipo: 'pilar', r, espera: 0, z: 0 }));
    }

    /** Punto a una fracción s de la vuelta, desplazado o casillas a la derecha. */
    en(s, o) { return this.enIndice(Math.round(s * this.N), o); }
    enIndice(i, o) {
      i = ((i % this.N) + this.N) % this.N;
      const p = this.pts[i];
      return { x: p.x - p.ty * o, y: p.y + p.tx * o, a: Math.atan2(p.ty, p.tx), i, o };
    }

    moverMoviles(t) {
      for (const m of this.moviles) {
        const o = Math.sin(t * 0.9 + m.fase) * m.amp, p = this.pts[m.i];
        m.o = o; m.cx = p.x - p.ty * o; m.cy = p.y + p.tx * o; m.dir = Math.cos(t * 0.9 + m.fase) >= 0 ? 1 : -1;
      }
    }

    /** Muestra más cercana. Con pista (hint) solo busca en una ventana local:
     *  impide que un vehículo "salte" a otro tramo y gane vueltas falsas. */
    cercano(x, y, hint, out) {
      const N = this.N, P = this.pts;
      let mejor = 1e9, bi = 0;
      if (hint === undefined || hint < 0) {
        for (let i = 0; i < N; i++) { const d = (P[i].x - x) ** 2 + (P[i].y - y) ** 2; if (d < mejor) { mejor = d; bi = i; } }
      } else {
        for (let k = -14; k <= 14; k++) { const i = (hint + k + N) % N, d = (P[i].x - x) ** 2 + (P[i].y - y) ** 2; if (d < mejor) { mejor = d; bi = i; } }
      }
      const p = P[bi], dx = x - p.x, dy = y - p.y;
      out.i = bi; out.o = -dx * p.ty + dy * p.tx; out.f = (dx * p.tx + dy * p.ty) / PASO;
      return out;
    }

    enIsla(x, y) {
      for (const s of this.islas) {
        const dx = x - s.x, dy = y - s.y;
        if (Math.hypot(dx, dy) < radioIsla(s, Math.atan2(dy, dx)) - 0.15) return true;
      }
      return false;
    }

    /** 'pista' | 'fuera' | 'caida' */
    superficie(x, y, o) {
      const a = Math.abs(o);
      if (this.arena || a <= this.medio) return 'pista';
      if (this.def.caida && a > this.medio + 0.3 && !this.enIsla(x, y)) return 'caida';
      return 'fuera';
    }

    /** Distancia al eje más cercano de TODA la pista (solo para decorar). */
    distancia(x, y) {
      if (this.arena) {
        const dx = Math.max(this.x0 - x, 0, x - this.x1), dy = Math.max(this.y0 - y, 0, y - this.y1);
        return Math.hypot(dx, dy) + this.limite * (dx || dy ? 1 : 0);
      }
      let m = 1e9;
      for (let i = 0; i < this.N; i += 2) { const p = this.pts[i], d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < m) m = d; }
      return Math.sqrt(m);
    }

    /** Altura máxima de un objeto sin tapar la pista que queda detrás de él.
     *  Subir h casillas cubre en pantalla lo que está h/0.82 casillas atrás. */
    alturaLibre(x, y, m) {
      const lim = this.arena ? 0.1 : this.medio + 0.2;
      let libre = 9;
      for (const [ox, oy, ini] of [[0, 0, m], [m, -m, 0], [-m, m, 0]]) {
        for (let k = ini; k < 11; k += 0.5) if (this.distancia(x + ox - k, y + oy - k) - (this.arena ? this.limite : 0) < lim) { libre = Math.min(libre, (k - ini) * 0.82 + 0.35); break; }
      }
      return libre;
    }

    /* ----- Decorado ----- */
    decorar() {
      const R = CN.rng(this.def.semilla), props = this.props = [];
      const poner = (x, y, clave, arg) => props.push({ x, y, k: x + y, spr: CN.sprite(clave, arg) });
      this.tema.decorar(this, R, poner);

      // Baranda: segmentos cortos en el límite exterior (solo donde hay tierra firme).
      const B = this.baranda = [];
      if (this.arena) {
        const { x0, y0, x1, y1 } = this;
        const lado = (ax, ay, bx, by) => {
          const n = Math.round(Math.hypot(bx - ax, by - ay));
          for (let i = 0; i < n; i++) B.push(seg(CN.lerp(ax, bx, i / n), CN.lerp(ay, by, i / n), CN.lerp(ax, bx, (i + 1) / n), CN.lerp(ay, by, (i + 1) / n), i));
        };
        lado(x0, y0, x1, y0); lado(x1, y0, x1, y1); lado(x1, y1, x0, y1); lado(x0, y1, x0, y0);
      } else {
        const L = this.limite + 0.1;
        for (const l of [-1, 1]) for (let i = 0; i < this.N; i += 2) {
          const a = this.enIndice(i, L * l), b = this.enIndice(i + 2, L * l), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          if (this.def.caida && !(this.enIsla(a.x, a.y) && this.enIsla(b.x, b.y))) continue;
          if (this.distancia(mx, my) < this.limite - 0.3) continue;       // no invadir otro tramo
          B.push(seg(a.x, a.y, b.x, b.y, i >> 1));
        }
      }
      function seg(ax, ay, bx, by, i) { return { ax, ay, bx, by, x: (ax + bx) / 2, y: (ay + by) / 2, k: (ax + bx + ay + by) / 2, i }; }
      props.sort((a, b) => a.k - b.k);
    }

    /* ----- Suelo prerenderizado en mosaicos ----- */
    pintarSuelo() {
      let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9;
      const ext = this.arena
        ? [[this.x0, this.y0], [this.x1, this.y0], [this.x0, this.y1], [this.x1, this.y1]].map(([x, y]) => ({ x, y })) : this.pts;
      for (const p of ext) { const X = CN.iso.x(p.x, p.y), Y = CN.iso.y(p.x, p.y); ax = Math.min(ax, X); bx = Math.max(bx, X); ay = Math.min(ay, Y); by = Math.max(by, Y); }
      ax -= 820; bx += 820; ay -= 560; by += 520;
      this.limites = { ax, ay, bx, by };
      const eje = this.eje = new Path2D();
      if (!this.arena) { this.pts.forEach((p, i) => (i ? eje.lineTo(p.x, p.y) : eje.moveTo(p.x, p.y))); eje.closePath(); }
      const E = this.escSuelo = Math.min(screen.width, screen.height) < 600 ? 1 : 1.25, L = 1024, M = this.mosaicos = [];
      for (let Y = 0; Y < (by - ay) * E; Y += L) for (let X = 0; X < (bx - ax) * E; X += L) {
        const c = CN.lienzo(L, L), g = c.getContext('2d', { alpha: false });
        g.setTransform(E, 0, 0, E, -X - ax * E, -Y - ay * E);
        const v = { x: ax + X / E, y: ay + Y / E, w: L / E, h: L / E };
        g.lineCap = 'butt'; g.lineJoin = 'round';
        this.tema.suelo(this, g, v);
        this.marcas(g);
        // Acabado: baja la saturación y ensucia todo, para que el suelo no parezca de juguete.
        g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,.42)'; g.fillRect(v.x, v.y, v.w, v.h);
        g.globalCompositeOperation = 'multiply'; g.fillStyle = this.tema.sombra; g.fillRect(v.x, v.y, v.w, v.h);
        g.save(); CN.iso.suelo(g);
        for (const [esc, modo, a] of [[1 / 21, 'overlay', 0.34], [1 / 68, 'overlay', 0.34]]) {
          const pat = g.createPattern(CN.mugre(), 'repeat'); g.save(); g.scale(esc, esc); g.globalCompositeOperation = modo; g.globalAlpha = a; g.fillStyle = pat;
          g.fillRect(-90 / esc, -90 / esc, 260 / esc, 260 / esc); g.restore();
        }
        g.restore(); g.globalCompositeOperation = 'source-over';
        M.push({ c, x: v.x, y: v.y, w: v.w, h: v.h });
      }
    }

    /** Meta, casilleros de salida y rampas: comunes a todos los temas. */
    marcas(g) {
      g.save(); CN.iso.suelo(g);
      if (!this.arena) {
        const m = this.pts[0], a = Math.atan2(m.ty, m.tx);
        g.save(); g.translate(m.x, m.y); g.rotate(a);
        const n = 10, t = (this.medio * 2) / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) % 2 ? '#fff6e4' : '#1d1424'; g.fillRect((j - 1.5) * t, -this.medio + i * t, t, t); }
        g.restore();
        for (let i = 0; i < 6; i++) {
          const p = this.parrilla(i);
          g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.strokeStyle = 'rgba(255,246,228,.7)'; g.lineWidth = 0.08;
          g.beginPath(); g.moveTo(0.4, -0.55); g.lineTo(0.85, -0.55); g.lineTo(0.85, 0.55); g.lineTo(0.4, 0.55); g.stroke(); g.restore();
        }
      }
      for (const r of this.rampas) {
        g.save(); g.translate(r.x, r.y); g.rotate(r.a);
        g.fillStyle = '#ffc12e'; g.fillRect(-0.9, -1.9, 1.8, 3.8);
        g.save(); g.beginPath(); g.rect(-0.9, -1.9, 1.8, 3.8); g.clip(); g.fillStyle = '#1d1424';
        for (let y = -3; y < 3; y += 0.9) { g.beginPath(); g.moveTo(-0.9, y); g.lineTo(0.9, y + 0.9); g.lineTo(0.9, y + 1.35); g.lineTo(-0.9, y + 0.45); g.fill(); }
        g.restore();
        g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0.72, -1.9, 0.18, 3.8); g.restore();
      }
      g.restore();
    }

    /** Lugar de salida del puesto i (dos columnas, antes de la meta). */
    parrilla(i) { return this.enIndice(-(4 + i * 3), i % 2 ? 1.1 : -1.1); }

    dibujarSuelo(ctx, v) {
      ctx.fillStyle = this.tema.fondo; ctx.fillRect(v.x, v.y, v.w, v.h);
      for (const m of this.mosaicos) if (m.x < v.x + v.w && m.x + m.w > v.x && m.y < v.y + v.h && m.y + m.h > v.y) ctx.drawImage(m.c, m.x, m.y, m.w + 0.4, m.h + 0.4);
    }
  }

  function radioIsla(s, a) { return s.r * (1 + 0.05 * Math.sin(3 * a + s.f) + 0.035 * Math.sin(5 * a + s.f * 2)); }

  /* =====================================================================
   * TEMAS: cada uno define su suelo, su baranda y su decorado
   * ===================================================================== */
  /** Recorre las casillas visibles del mosaico v (coordenadas de pantalla). */
  function casillas(v, paso, fn) {
    const inv = (X, Y) => [X / 64 + Y / 32, Y / 32 - X / 64];
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [X, Y] of [[v.x, v.y], [v.x + v.w, v.y], [v.x, v.y + v.h], [v.x + v.w, v.y + v.h]]) {
      const [x, y] = inv(X, Y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    for (let x = Math.floor(x0 / paso) * paso; x <= x1; x += paso) for (let y = Math.floor(y0 / paso) * paso; y <= y1; y += paso) {
      const X = (x - y) * 32, Y = (x + y) * 16;
      if (X < v.x - 64 * paso || X > v.x + v.w + 64 * paso || Y < v.y - 64 * paso || Y > v.y + v.h + 32 * paso) continue;
      fn(x, y);
    }
  }
  const azar = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + (s || 0) * 74.7) * 43758.5453; return n - Math.floor(n); };
  const banda = (g, P, ancho, color, guion) => { g.setLineDash(guion || []); g.strokeStyle = color; g.lineWidth = ancho; g.stroke(P.eje); g.setLineDash([]); };
  function islas(g, P, extra, color, dx) {
    g.fillStyle = color;
    for (const s of P.islas) {
      g.beginPath();
      for (let i = 0; i <= 60; i++) { const a = i / 60 * CN.TAU, r = radioIsla(s, a) + extra; g.lineTo(s.x + (dx || 0) + Math.cos(a) * r, s.y + (dx || 0) + Math.sin(a) * r); }
      g.fill();
    }
  }
  /** Reparte objetos en una rejilla con azar, lejos de la pista. */
  function sembrar(P, R, paso, minimo, fn) {
    const l = P.limites0 || (P.arena ? [P.x0 - 14, P.y0 - 14, P.x1 + 12, P.y1 + 12] : [-9, -9, 74, 74]);
    for (let x = l[0]; x < l[2]; x += paso) for (let y = l[1]; y < l[3]; y += paso) {
      const px = x + R() * paso * 0.5, py = y + R() * paso * 0.5;
      if (P.distancia(px, py) > (P.arena ? P.limite : P.limite) + minimo) fn(px, py, R);
    }
  }

  CN.TEMAS = {
    /* ---------- Ciudad nocturna ---------- */
    ciudad: {
      fondo: '#211a2a', sombra: '#b4a9b8', polvo: '#b9a6d6', baranda: ['#e9447e', '#3a2752', '#16bfb0'],
      suelo(P, g, v) {
        g.fillStyle = '#2a1b3d'; g.fillRect(v.x, v.y, v.w, v.h);
        g.save(); CN.iso.suelo(g);
        casillas(v, 1, (x, y) => { const a = azar(x, y); g.fillStyle = a < 0.5 ? '#35234b' : a < 0.9 ? '#3a2752' : '#442e60'; g.fillRect(x + 0.03, y + 0.03, 0.94, 0.94); });
        if (P.arena) {
          g.fillStyle = '#463169'; g.fillRect(P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0);
          for (let x = P.x0; x < P.x1; x += 2) for (let y = P.y0; y < P.y1; y += 2) if (((x + y) / 2) % 2) { g.fillStyle = '#4e3775'; g.fillRect(x, y, 2, 2); }
          chacana(g, (P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2, 1.05, '#16bfb0', '#e9447e');
        } else {
          banda(g, P, P.limite * 2 + 0.3, '#57427a');
          banda(g, P, P.medio * 2 + 0.34, '#16bfb0');
          banda(g, P, P.medio * 2, '#241a33');
          banda(g, P, P.medio * 2 - 0.5, '#2b203c');
          banda(g, P, 0.12, '#ffc12e', [1.1, 1.1]);
        }
        g.restore();
      },
      decorar(P, R, poner) {
        sembrar(P, R, 3.4, 2.1, (x, y) => {
          const h = Math.min(P.alturaLibre(x, y, 1.3), 1.4 + R() * R() * 5.2);
          if (h > 0.9) poner(x, y, 'edificio', { h: Math.round(h * 2) / 2, v: (R() * 5) | 0 });
          else poner(x, y, R() < 0.5 ? 'kiosko' : 'arbolneon', { v: (R() * 3) | 0 });
        });
        if (!P.arena) for (let i = 0; i < P.N; i += 22) {
          const l = i % 44 ? 1 : -1, p = P.enIndice(i, (P.limite + 0.55) * l);
          if (P.distancia(p.x, p.y) > P.limite + 0.3) poner(p.x, p.y, 'farol', {});
        }
      },
      movil: 'barredora',
    },

    /* ---------- Lago con islas ---------- */
    islas: {
      fondo: '#2b5a62', sombra: '#b3b3a8', polvo: '#f3d58a', baranda: ['#e8c25a', '#b98a34', '#d94f3a'],
      suelo(P, g, v) {
        g.fillStyle = '#0f7f94'; g.fillRect(v.x, v.y, v.w, v.h);
        g.save(); CN.iso.suelo(g);
        casillas(v, 2, (x, y) => {
          const n = Math.sin(x * 0.17) + Math.cos(y * 0.21 + x * 0.06);
          g.fillStyle = n > 0.9 ? '#17a0ac' : n > 0 ? '#128f9f' : n > -0.9 ? '#0f8296' : '#0d7189';
          g.fillRect(x, y, 2.02, 2.02);
          if (azar(x, y) > 0.72) { g.fillStyle = 'rgba(225,255,250,.32)'; g.fillRect(x + azar(y, x), y + 0.6, 0.9, 0.07); g.fillRect(x + azar(y, x) + 0.3, y + 0.85, 0.5, 0.06); }
        });
        // Sombra de los puentes sobre el agua, desplazada hacia la cámara.
        g.save(); g.translate(0.55, 0.55); banda(g, P, P.medio * 2 + 0.5, 'rgba(4,50,66,.45)'); g.restore();
        islas(g, P, 0.9, 'rgba(150,235,225,.35)'); islas(g, P, 0.35, 'rgba(210,250,240,.5)');
        islas(g, P, 0.05, '#a5773a', 0.35); islas(g, P, 0, '#f0d28a');
        g.save(); // césped de totora recortado dentro de cada isla
        islas(g, P, -1.5, '#8fb64a'); islas(g, P, -2.6, '#7ba63f'); g.restore();
        // Puente de totora: bordes oscuros y tablones transversales.
        banda(g, P, P.medio * 2 + 0.5, '#8a5a24'); banda(g, P, P.medio * 2 + 0.1, '#e2b455');
        banda(g, P, P.medio * 2 - 0.1, '#cf9c3f', [0.09, 0.42]); banda(g, P, P.medio * 2 - 0.5, 'rgba(250,215,130,.35)');
        // Sobre tierra la vía es de barro apisonado.
        g.save(); g.beginPath();
        for (const s of P.islas) { for (let i = 0; i <= 60; i++) { const a = i / 60 * CN.TAU, r = radioIsla(s, a) - 0.4; g[i ? 'lineTo' : 'moveTo'](s.x + Math.cos(a) * r, s.y + Math.sin(a) * r); } g.closePath(); }
        g.clip();
        banda(g, P, P.medio * 2 + 0.7, '#f0d28a'); banda(g, P, P.medio * 2, '#c98a4b'); banda(g, P, P.medio * 2 - 1.4, '#d39a5b');
        g.restore();
        banda(g, P, 0.1, 'rgba(255,250,225,.7)', [0.7, 1.6]);
        g.restore();
      },
      decorar(P, R, poner) {
        sembrar(P, R, 2.3, 0.7, (x, y) => {
          if (P.enIsla(x, y)) {
            const h = P.alturaLibre(x, y, 0.4), t = R();
            if (h > 1.9 && t < 0.4) poner(x, y, 'palmera', { v: (R() * 3) | 0 });
            else if (h > 1 && t < 0.62) poner(x, y, 'choza', { v: (R() * 2) | 0 });
            else if (t < 0.85) poner(x, y, 'mata', { v: (R() * 3) | 0 });
          } else if (R() < 0.13 && P.distancia(x, y) > P.limite + 1.6) poner(x, y, 'balsa', { v: (R() * 2) | 0 });
          else if (R() < 0.12) poner(x, y, 'juncos', { v: 0 });
        });
      },
      movil: 'llama',
    },

    /* ---------- Circuito en el desierto ---------- */
    circuito: {
      fondo: '#a0764b', sombra: '#c9b8a4', polvo: '#f1bd78', baranda: ['#e03a4e', '#fff6e4', '#2c6fd1'],
      suelo(P, g, v) {
        g.fillStyle = '#e0984a'; g.fillRect(v.x, v.y, v.w, v.h);
        g.save(); CN.iso.suelo(g);
        casillas(v, 2, (x, y) => {
          const n = Math.sin(x * 0.13 + y * 0.09) + Math.cos(y * 0.16);
          g.fillStyle = n > 0.8 ? '#eaa859' : n > -0.2 ? '#e39d4f' : '#d98d42'; g.fillRect(x, y, 2.02, 2.02);
          if (azar(x, y) > 0.8) { g.fillStyle = 'rgba(140,72,30,.35)'; g.beginPath(); g.arc(x + 1, y + azar(y, x), 0.09, 0, 7); g.fill(); }
        });
        geoglifos(g);
        banda(g, P, P.limite * 2 + 0.2, '#d4853a'); banda(g, P, P.medio * 2 + 1.6, '#c97a34');
        banda(g, P, P.medio * 2 + 0.9, '#fff6e4'); banda(g, P, P.medio * 2 + 0.9, '#e03a4e', [1, 1]);
        banda(g, P, P.medio * 2, '#4a4652'); banda(g, P, P.medio * 2 - 1.2, '#53505c');
        banda(g, P, 1.1, 'rgba(30,24,36,.22)');
        g.restore();
      },
      decorar(P, R, poner) {
        sembrar(P, R, 3.1, 1.1, (x, y) => {
          const h = P.alturaLibre(x, y, 0.8), t = R();
          if (h > 2.2 && t < 0.17) poner(x, y, 'tribuna', { v: (R() * 3) | 0 });
          else if (h > 1.4 && t < 0.4) poner(x, y, 'cactus', { v: (R() * 3) | 0 });
          else if (t < 0.55) poner(x, y, 'roca', { v: (R() * 3) | 0, c: '#b8693a' });
          else if (h > 2.4 && t < 0.62) poner(x, y, 'torre', {});
        });
        for (let i = 6; i < P.N; i += 18) {
          const l = (i / 18) % 2 < 1 ? 1 : -1, p = P.enIndice(i, (P.limite + 0.6) * l);
          if (P.distancia(p.x, p.y) > P.limite + 0.3) poner(p.x, p.y, 'bandera', { v: ((i / 18) | 0) % 5 });
        }
      },
      movil: 'rodadora',
    },

    /* ---------- Mina y fundición ---------- */
    socavon: {
      fondo: '#8c3d22', sombra: '#c4b0a6', polvo: '#ff9a4a', baranda: ['#ffc12e', '#3a3140', '#ff7a2f'],
      suelo(P, g, v) {
        g.fillStyle = P.arena ? '#2f2833' : '#c8431d'; g.fillRect(v.x, v.y, v.w, v.h);
        g.save(); CN.iso.suelo(g);
        if (P.arena) {
          casillas(v, 2, (x, y) => { g.fillStyle = azar(x, y) < 0.5 ? '#2f2833' : '#352d3a'; g.fillRect(x, y, 2.02, 2.02); if (azar(y, x) > 0.86) { g.fillStyle = '#ff7a2f'; g.fillRect(x + 0.4, y + 0.9, 1.1, 0.12); } });
          placas(g, P.x0, P.y0, P.x1, P.y1);
          chacana(g, (P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2, 0.85, '#ff7a2f', '#ffc12e');
        } else {
          casillas(v, 2, (x, y) => {
            const n = Math.sin(x * 0.23) + Math.cos(y * 0.19 + x * 0.11);
            g.fillStyle = n > 0.8 ? '#ff9a2e' : n > 0 ? '#f0702a' : n > -0.8 ? '#dd5422' : '#c8431d'; g.fillRect(x, y, 2.02, 2.02);
            if (azar(x, y) > 0.75) { g.fillStyle = 'rgba(90,24,20,.5)'; g.beginPath(); g.ellipse(x + 1, y + 1, 0.8, 0.4, azar(y, x) * 3, 0, 7); g.fill(); }
          });
          islas(g, P, 0.7, 'rgba(255,214,110,.55)'); islas(g, P, 0.1, '#221b27', 0.4); islas(g, P, 0, '#51455a'); islas(g, P, -0.8, '#463b4f'); islas(g, P, -2.4, '#3e3447');
          g.save(); g.translate(0.5, 0.5); banda(g, P, P.medio * 2 + 0.4, 'rgba(70,14,12,.55)'); g.restore();
          banda(g, P, P.medio * 2 + 0.44, '#ffc12e'); banda(g, P, P.medio * 2 + 0.44, '#221b27', [0.7, 0.7]);
          banda(g, P, P.medio * 2, '#6d6f7e'); banda(g, P, P.medio * 2 - 0.1, '#5e6070', [1.94, 0.06]);
          banda(g, P, P.medio * 2 - 1.6, 'rgba(255,255,255,.06)'); banda(g, P, 0.14, 'rgba(255,193,46,.8)', [0.5, 1.5]);
        }
        g.restore();
      },
      decorar(P, R, poner) {
        sembrar(P, R, 2.5, 0.9, (x, y) => {
          if (!P.arena && !P.enIsla(x, y)) { if (R() < 0.08 && P.distancia(x, y) > P.limite + 1.2) poner(x, y, 'roca', { v: (R() * 3) | 0, c: '#40303f' }); return; }
          const h = P.alturaLibre(x, y, 0.7), t = R();
          if (h > 2.6 && t < 0.3) poner(x, y, 'chimenea', { v: (R() * 2) | 0 });
          else if (h > 1.2 && t < 0.55) poner(x, y, 'cristal', { v: (R() * 3) | 0 });
          else if (h > 1.2 && t < 0.7) poner(x, y, 'tanque', { v: (R() * 2) | 0 });
          else if (t < 0.9) poner(x, y, 'roca', { v: (R() * 3) | 0, c: '#5b4b63' });
        });
      },
      movil: 'vagon',
    },
  };

  function placas(g, x0, y0, x1, y1) {
    g.fillStyle = '#5e6070'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let x = x0; x < x1; x += 2) for (let y = y0; y < y1; y += 2) {
      g.fillStyle = azar(x, y, 3) < 0.5 ? '#686a7b' : '#626474'; g.fillRect(x + 0.04, y + 0.04, 1.92, 1.92);
      g.fillStyle = '#4c4d5b'; for (const [a, b] of [[0.2, 0.2], [1.8, 0.2], [0.2, 1.8], [1.8, 1.8]]) g.fillRect(x + a - 0.04, y + b - 0.04, 0.08, 0.08);
    }
  }
  /** Cruz escalonada, motivo gráfico propio de las arenas. */
  function chacana(g, cx, cy, u, c1, c2) {
    const f = (k, c) => { g.fillStyle = c; for (const [w, h] of [[1, 3], [2, 2], [3, 1]]) g.fillRect(cx - w * u * k, cy - h * u * k, 2 * w * u * k, 2 * h * u * k); };
    g.globalAlpha = 0.55; f(1.25, c1); f(1.02, '#241a33'); f(0.8, c2); f(0.5, '#241a33'); g.globalAlpha = 1;
  }
  /** Geoglifos inventados: espiral, abanico y pájaro geométrico. */
  function geoglifos(g) {
    g.strokeStyle = 'rgba(255,232,190,.75)'; g.lineWidth = 0.17;
    g.beginPath(); for (let a = 0; a < 22; a += 0.15) g.lineTo(16 + Math.cos(a) * a * 0.19, 22 + Math.sin(a) * a * 0.19); g.stroke();
    g.beginPath(); for (let i = 0; i < 7; i++) { g.moveTo(35, 48); g.lineTo(35 + Math.cos(-1.9 + i * 0.42) * 5, 48 + Math.sin(-1.9 + i * 0.42) * 6.5); } g.stroke();
    g.beginPath(); g.moveTo(47, 30); g.lineTo(52, 30); g.lineTo(52, 27); g.lineTo(53, 27); g.lineTo(53, 30); g.lineTo(56, 30.5); g.lineTo(53, 31); g.lineTo(53, 34); g.lineTo(52, 34); g.lineTo(52, 31); g.lineTo(49, 31); g.lineTo(47, 32.5); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(-6, 48); g.lineTo(14, 72); g.moveTo(-6, 50); g.lineTo(12, 72); g.moveTo(64, 48); g.lineTo(52, 72); g.stroke();
  }

  CN.Pista = Pista;
})(window.CN);
