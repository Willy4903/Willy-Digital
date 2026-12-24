/* =====================================================================
 * carrera.js · Sesión de juego (carrera o batalla): reglas, armas, ítems,
 *              efectos y dibujo de la escena
 * ===================================================================== */
'use strict';
(function (CN) {
  const S = CN.S, X = CN.iso.x, Y = CN.iso.y;
  const LIMITE_BATALLA = 90;                 // segundos hasta la sobrecarga

  class Sesion {
    /** o: { modo, pista, vueltas, piloto, niveles, dif, nivelIA, solo, demo } */
    constructor(o) {
      this.o = o; this.pista = o.pista; this.batalla = !!o.pista.arena; this.vueltas = o.vueltas || 3;
      this.dif = CN.DIFICULTAD[o.dif || 'normal']; this.demo = !!o.demo;
      this.estado = o.demo ? 'carrera' : 'conteo'; this.conteo = 3.6; this.t = 0; this.reloj = 0; this.mudo = !!o.demo;
      this.proy = []; this.trampas = []; this.part = []; this.ondas = []; this.rayos = []; this.textos = []; this.huellas = []; this.avisos = [];
      this.eliminados = 0; this.temblor = 0; this.gracia = -1; this.tras = 0; this.terminada = false; this.simple = false;
      this.cam = { x: 0, y: 0, ok: false };
      this.crearAutos();
      this.ordenar();
      if (o.demo) for (const a of this.autos) a.cargas = 3;
    }

    crearAutos() {
      const P = this.pista, ids = CN.PILOTOS.map((p) => p.id), yo = this.o.piloto;
      let orden = ids.filter((i) => i !== yo);
      for (let i = orden.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [orden[i], orden[j]] = [orden[j], orden[i]]; }
      if (this.o.solo) orden = [];
      if (yo) orden.splice(this.o.solo ? 0 : 3, 0, yo);           // el jugador parte cuarto
      const n = this.o.nivelIA || 0;
      this.autos = orden.map((id, i) => {
        let q;
        if (P.arena) {
          const a = i / orden.length * CN.TAU + 0.5, cx = (P.x0 + P.x1) / 2, cy = (P.y0 + P.y1) / 2;
          q = { x: cx + Math.cos(a) * (P.x1 - P.x0) * 0.4, y: cy + Math.sin(a) * (P.y1 - P.y0) * 0.38, i: 0 }; q.a = Math.atan2(cy - q.y, cx - q.x);
        } else q = P.parrilla(i);
        const hum = id === yo;
        const v = new CN.Vehiculo(this, CN.piloto(id), { x: q.x, y: q.y, a: q.a, idx: q.i, humano: hum, niveles: hum ? this.o.niveles : { motor: n, llantas: n, blindaje: n, arma: n } });
        if (!P.arena) { v.prog = q.i; v.lat = q.o; }
        return v;
      });
      this.jugador = this.autos.find((a) => a.humano) || null;
      this.foco = this.jugador || this.autos[0];
    }

    /* ================= Bucle de simulación (paso fijo de 1/60 s) ================= */
    actualizar(dt) {
      this.t += dt; const P = this.pista;
      if (this.estado === 'conteo') {
        const a = Math.ceil(this.conteo - 0.6); this.conteo -= dt; const b = Math.ceil(this.conteo - 0.6);
        if (b !== a && b > 0 || (this.t <= dt * 1.5)) this.sonar('conteo');
        if (this.conteo <= 0.6) { this.estado = 'carrera'; this.sonar('ya'); }
      } else { this.reloj += dt; this.conteo -= dt; }
      if (!P.arena) P.moverMoviles(this.t);
      for (const c of P.cajas) if (c.espera > 0) c.espera -= dt;
      for (const s of P.solidos) if (s.espera > 0) s.espera -= dt;

      for (const a of this.autos) {
        if (a.humano && !a.fin) CN.entrada.leer(a.mando); else a.pensar(dt);
        if (a.humano && CN.autopiloto) a.pensar(dt);          // solo para pruebas automáticas
        a.actualizar(dt);
        if (a.mando.disparo) a.disparar();
        if (a.activo) { this.recoger(a); this.dejarHuella(a); }
      }
      CN.resolverChoques(this);
      this.moverProyectiles(dt); this.moverTrampas(dt); this.moverEfectos(dt);
      this.ordenar();
      if (this.batalla) this.reglasBatalla(dt); else this.reglasCarrera(dt);
      this.temblor = Math.max(0, this.temblor - dt * 2.4);
      if (this.demo) { this.camDemo = (this.camDemo || 0) - dt; if (this.camDemo <= 0) { this.camDemo = 9; const v = this.autos.filter((a) => a.activo); if (v.length) this.foco = CN.pick(v); } }
    }

    reglasCarrera(dt) {
      if (this.demo) return;
      const vivos = this.autos.filter((a) => !a.fin), j = this.jugador;
      if (!j.fin && vivos.length === 1 && this.autos.length > 1 && this.gracia < 0) { this.gracia = 25; this.aviso('Todos llegaron. Tienes 25 s para cruzar la meta', 3); }
      if (this.gracia > 0 && !j.fin) { this.gracia -= dt; if (this.gracia <= 0) { j.fin = true; j.tiempo = null; j.orden = this.autos.length; this.estado = 'fin'; } }
      if (j.fin) { this.estado = 'fin'; this.tras += dt; if (this.tras > 2.6) this.terminada = true; }
    }
    reglasBatalla(dt) {
      if (this.demo) return;
      if (this.estado === 'carrera' && this.reloj > LIMITE_BATALLA) {
        if (!this.sobre) { this.sobre = true; this.aviso('Sobrecarga: todos pierden vida', 2.4); }
        for (const a of this.autos) if (a.activo) { a.vida -= 5 * dt; if (a.vida <= 0) a.explotar(null); }
      }
      const vivos = this.autos.filter((a) => !a.muerto);
      if (this.estado === 'carrera' && (vivos.length <= 1 || this.jugador.muerto)) { this.estado = 'fin'; if (vivos.length === 1 && vivos[0].humano) this.aviso('Último en pie', 2.6); }
      if (this.estado === 'fin') { this.tras += dt; if (this.tras > 2.4) this.terminada = true; }
    }

    nuevaVuelta(a) {
      if (a.vuelta > 1) { a.cargas = a.st.cargas; a.regen = 0; }      // el arma se recarga al cruzar la meta
      if (this.demo || a.fin) return;
      if (a.vuelta > this.vueltas) {
        a.fin = true; a.tiempo = this.reloj; a.orden = this.autos.filter((b) => b.fin).length;
        if (a.humano) { this.aviso('Meta', 2.4); this.sonar('vuelta'); }
      } else if (a.humano && a.vuelta > 1) { this.sonar('vuelta'); this.aviso(a.vuelta === this.vueltas ? 'Última vuelta. Arma recargada' : 'Vuelta ' + a.vuelta + '. Arma recargada', 1.7); }
    }

    ordenar() {
      const v = (a) => (this.batalla ? (a.muerto ? -1000 + a.orden : a.vida / a.vidaMax) : a.fin ? 1e7 - a.orden : a.prog);
      this.tabla = this.autos.slice().sort((a, b) => v(b) - v(a));
      this.tabla.forEach((a, i) => { a.puesto = i + 1; });
    }

    /** Termina la simulación sin dibujar para conocer los tiempos reales de todos. */
    cerrar() {
      if (this.batalla || this.demo) return;
      this.mudo = this.simple = true; let n = 0;
      while (this.autos.some((a) => !a.fin) && n++ < 60 * 45) { this.actualizar(1 / 60); }
      for (const a of this.tabla) if (!a.fin) { a.fin = true; a.tiempo = null; a.orden = a.puesto; }
      this.ordenar();
    }

    /* ================= Armas ================= */
    lanzarArma(a) {
      const w = a.arma, d = w.dano * a.st.dano, c = Math.cos(a.a), s = Math.sin(a.a), id = a.p.arma;
      this.sonar(id, a);
      const proy = (ang, v, o) => this.proy.push(Object.assign({ x: a.x + c * 0.8, y: a.y + s * 0.8, z: 0.4 + a.z, a: ang, v: v + Math.max(0, a.vx * c + a.vy * s) * 0.6, autor: a, dano: d, vida: 1.7 }, o));
      const otros = this.autos.filter((r) => r !== a && r.activo && !r.fin);
      switch (id) {
        case 'dardo': {
          let obj = null, m = 15;
          for (const r of otros) { const dx = r.x - a.x, dy = r.y - a.y, u = dx * c + dy * s, l = Math.hypot(dx, dy); if (u > 0 && Math.abs(-dx * s + dy * c) < u * 1.1 + 0.6 && l < m) { m = l; obj = r; } }
          proy(a.a, 11, { tipo: 'dardo', obj, vida: 2 }); break;
        }
        case 'escarcha': for (const k of [-0.2, 0, 0.2]) proy(a.a + k, 10, { tipo: 'pluma', vida: 0.95 }); break;
        case 'sismo':
          this.ondas.push({ x: a.x, y: a.y, r: 0.4, max: 3.6, t: 0, dur: 0.5, color: '#ffc12e' });
          for (let i = 0; i < 14; i++) { const k = i / 14 * CN.TAU; this.particula(a.x + Math.cos(k) * 1.4, a.y + Math.sin(k) * 1.4, 0, Math.cos(k) * 4, Math.sin(k) * 4, CN.rand(3, 6), 0.7, 0.12, '#a89d8c', { g: 14 }); }
          this.temblorEn(a, 0.7);
          for (const r of otros) { const dx = r.x - a.x, dy = r.y - a.y, l = Math.hypot(dx, dy); if (l < 3.5 && r.danar(d * (1.1 - l * 0.1), a, { giro: 0.45 })) { const k = 9 / r.st.masa / (l + 0.6); r.vx += dx / (l || 1) * k; r.vy += dy / (l || 1) * k; r.vz = 2.6; r.z = 0.02; } }
          break;
        case 'cepo': this.trampa(a, 'cepo', 0.42, 16, d); break;
        case 'hollin': for (const k of [1.1, 2.3, 3.4]) this.trampa(a, 'hollin', 1.05, 6.5, d, k); break;
        case 'arco': {
          let de = a, pts = [[a.x, a.y, 0.8]]; const ya = new Set([a]);
          for (let salto = 0; salto < 3; salto++) {
            let m = salto ? 5.5 : 7.5, sig = null;
            for (const r of otros) if (!ya.has(r)) { const l = Math.hypot(r.x - de.x, r.y - de.y); if (l < m) { m = l; sig = r; } }
            if (!sig) break;
            ya.add(sig); pts.push([sig.x, sig.y, 0.5]); sig.danar(d * (1 - salto * 0.2), a, { lento: 0.9 }); this.chispas(sig.x, sig.y, 8, '#bdf3ff'); de = sig;
          }
          if (pts.length === 1) pts.push([a.x + c * 5, a.y + s * 5, 0.2]);
          this.rayos.push({ pts, t: 0.34 }); break;
        }
      }
    }
    trampa(a, tipo, r, vida, dano, atras) {
      const k = atras || 1.1, x = a.x - Math.cos(a.a) * k, y = a.y - Math.sin(a.a) * k, t = { tipo, x, y, r, vida, max: vida, dano, autor: a, arma: 0.35, golpeados: new Map() };
      if (!this.pista.arena) { const q = this.pista.cercano(x, y, a.idx, { i: 0, o: 0, f: 0 }); t.i = q.i; t.o = q.o; }
      this.trampas.push(t);
    }
    moverTrampas(dt) {
      for (const t of this.trampas) {
        t.vida -= dt; t.arma -= dt;
        if (t.tipo === 'hollin' && Math.random() < 0.12) this.humo(t.x + CN.rand(-0.7, 0.7), t.y + CN.rand(-0.7, 0.7), 0.3, '#3e3549');
        for (const a of this.autos) {
          if (!a.activo || a.fin || a.z > 0.5 || (a === t.autor && (t.tipo === 'hollin' || t.vida > t.max - 2))) continue;
          if (Math.hypot(a.x - t.x, a.y - t.y) > t.r + 0.38) continue;
          if (t.tipo === 'cepo') { if (a.danar(t.dano, t.autor, { cepo: 0.95 })) { this.sonar('impacto', a); this.chispas(t.x, t.y, 9); } t.vida = 0; break; }
          a.ef.escudo > 0 || (a.ef.lento = Math.max(a.ef.lento, 0.7));
          if ((t.golpeados.get(a) || 0) < this.t) { t.golpeados.set(a, this.t + 0.8); a.danar(t.dano * 0.5, t.autor); }
        }
      }
      filtrar(this.trampas, (t) => t.vida > 0);
    }
    moverProyectiles(dt) {
      const P = this.pista;
      for (const p of this.proy) {
        p.vida -= dt;
        if (p.obj && p.obj.activo) p.a += CN.clamp(CN.angDiff(p.a, Math.atan2(p.obj.y - p.y, p.obj.x - p.x)), -5.2 * dt, 5.2 * dt);
        p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt;
        p.z += ((p.obj ? p.obj.z + 0.4 : 0.4) - p.z) * 5 * dt;
        if (Math.random() < 0.7) this.particula(p.x, p.y, p.z, 0, 0, 0.3, 0.35, 0.1, p.tipo === 'dardo' ? '#ffb35a' : '#c9fbff', { crece: -0.2 });
        for (const a of this.autos) if (a !== p.autor && a.activo && !a.fin && Math.abs(a.z + 0.4 - p.z) < 0.8 && (a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.42) {
          const ok = a.danar(p.dano, p.autor, p.tipo === 'pluma' ? { hielo: 1.4 } : { giro: 0.4 });
          this.chispas(p.x, p.y, ok ? 12 : 6, p.tipo === 'pluma' ? '#c9fbff' : ok ? '#ffc12e' : '#4de3ff'); this.sonar('impacto', a); p.vida = 0; break;
        }
        for (const s of P.solidos) if (p.vida > 0 && s.tipo !== 'cono' && Math.hypot(s.x - p.x, s.y - p.y) < s.r) { p.vida = 0; this.chispas(p.x, p.y, 7); }
        if (P.arena && (p.x < P.x0 || p.x > P.x1 || p.y < P.y0 || p.y > P.y1)) p.vida = 0;
      }
      filtrar(this.proy, (p) => p.vida > 0);
    }

    /* ================= Ítems ================= */
    recoger(a) {
      if (a.z > 0.9 || this.estado === 'conteo') return;
      for (const c of this.pista.cajas) {
        if (c.espera > 0 || (c.x - a.x) ** 2 + (c.y - a.y) ** 2 > 0.72) continue;
        c.espera = 5.5; this.escombros(c.x, c.y, '#ffc12e'); this.darItem(a, sortear(a, this)); break;
      }
    }
    darItem(a, tipo) {
      const it = CN.ITEMS[tipo]; let txt = it.nombre;
      if (tipo === 'turbo') a.ef.turbo = Math.max(a.ef.turbo, 2);
      else if (tipo === 'escudo') a.ef.escudo = 5;
      else if (tipo === 'vida') a.vida = Math.min(a.vidaMax, a.vida + a.vidaMax * 0.4);
      else if (tipo === 'dinero') { const n = 50 + ((Math.random() * 6) | 0) * 20; a.cobrar(n, 'cajas'); txt = '+' + CN.soles(n); }
      else if (tipo === 'rayo') for (const r of this.autos) if (r !== a && r.activo && !r.fin) {
        if (r.danar(12, a, { giro: 0.4 })) for (let i = 0; i < 7; i++) this.particula(r.x + CN.rand(-0.6, 0.6), r.y + CN.rand(-0.6, 0.6), 3 + Math.random() * 1.5, 0, 0, -9, 0.45, 0.1, '#d9f6ff', {});
      }
      if (a.humano) this.texto(a.x, a.y, 1.6, txt, it.color);
      if (a.humano) this.sonar(tipo === 'dinero' ? 'dinero' : 'item'); else if (tipo === 'rayo' && this.jugador) this.aviso(a.p.nombre + ' lanzó granizada', 1.4);
    }

    /* ================= Efectos ================= */
    sonar(n, a, g) {
      if (this.mudo) return;
      let v = g === undefined ? 1 : CN.clamp(g, 0.15, 1);
      if (a && !a.humano && this.jugador) { const d = Math.hypot(a.x - this.jugador.x, a.y - this.jugador.y); if (d > 15) return; v *= 0.75 * (1 - d / 16); }
      CN.audio.fx(n, v);
    }
    aviso(t, dur) { if (!this.demo && !this.simple) this.avisos = [{ t, dur }]; }
    texto(x, y, z, t, color) { if (!this.simple && !this.demo && this.textos.length < 24) this.textos.push({ x, y, z, t, color, vida: 1 }); }
    temblorEn(a, f) { if (this.jugador && Math.hypot(a.x - this.jugador.x, a.y - this.jugador.y) < 9) this.temblor = Math.max(this.temblor, f); }
    particula(x, y, z, vx, vy, vz, vida, r, color, o) { if (!this.simple && this.part.length < 420) this.part.push({ x, y, z, vx, vy, vz, vida, max: vida, r, color, g: (o && o.g) || 0, crece: (o && o.crece) || 0, suave: o && o.suave, k: 0, tp: 'p' }); }
    chispas(x, y, n, c) { for (let i = 0; i < n; i++) this.particula(x, y, 0.35, CN.rand(-4, 4), CN.rand(-4, 4), CN.rand(1, 5), CN.rand(0.2, 0.45), 0.055, c || CN.pick(['#ffc12e', '#fff1d6', '#ff8a1f']), { g: 13 }); }
    humo(x, y, z, c) { this.particula(x + CN.rand(-0.2, 0.2), y + CN.rand(-0.2, 0.2), z, CN.rand(-0.3, 0.3), CN.rand(-0.3, 0.3), CN.rand(0.6, 1.3), CN.rand(0.6, 1), 0.16, c, { crece: 0.3, suave: true }); }
    polvo(x, y, n, f) { for (let i = 0; i < n; i++) this.particula(x + CN.rand(-0.4, 0.4), y + CN.rand(-0.4, 0.4), 0.05, CN.rand(-1, 1) * f, CN.rand(-1, 1) * f, CN.rand(0.3, 1), CN.rand(0.3, 0.6), 0.12, this.pista.tema.polvo, { crece: 0.3, suave: true }); }
    escombros(x, y, c) { for (let i = 0; i < 9; i++) this.particula(x, y, 0.3, CN.rand(-3, 3), CN.rand(-3, 3), CN.rand(2, 6), 0.7, CN.rand(0.05, 0.11), i % 3 ? c : '#fff6e4', { g: 15 }); }
    explosion(x, y) {
      this.ondas.push({ x, y, r: 0.3, max: 2.4, t: 0, dur: 0.35, color: '#ff8a1f' });
      for (let i = 0; i < 20; i++) this.particula(x, y, 0.4, CN.rand(-3, 3), CN.rand(-3, 3), CN.rand(0.5, 4), CN.rand(0.35, 0.8), CN.rand(0.2, 0.36), CN.pick(['#ffd23f', '#ff8a1f', '#e03a1e', '#4a4250']), { crece: 0.35, suave: true });
      this.escombros(x, y, '#5b4652');
    }
    salpicar(x, y) {
      const c = this.pista.def.caida === 'agua' ? ['#d6fbff', '#7fdbe4'] : ['#ffd23f', '#ff8a1f'];
      this.ondas.push({ x, y, r: 0.3, max: 2, t: 0, dur: 0.6, color: c[0] });
      for (let i = 0; i < 18; i++) this.particula(x, y, 0, CN.rand(-2, 2), CN.rand(-2, 2), CN.rand(3, 7), 0.8, CN.rand(0.06, 0.13), CN.pick(c), { g: 13 });
    }
    llama(a) { const c = Math.cos(a.a), s = Math.sin(a.a); this.particula(a.x - c * 0.8, a.y - s * 0.8, 0.3, a.vx * 0.2 - c * 2, a.vy * 0.2 - s * 2, 0.4, 0.26, 0.17, CN.pick(['#ffd23f', '#ff8a1f', '#ff5a3c']), { crece: -0.4 }); }
    dejarHuella(a) {
      if (this.simple || a.z > 0.05) return;
      if (a.superficie === 'fuera' && a.vel > 3 && Math.random() < 0.3) this.polvo(a.x, a.y, 1, 0.6);
      if (a.derrape > 2.2 && a.p.id !== 'wayra') {
        const c = Math.cos(a.a), s = Math.sin(a.a);
        for (const l of [-0.33, 0.33]) this.huellas.push({ x: a.x - c * 0.4 - s * l, y: a.y - s * 0.4 + c * l, a: Math.atan2(a.vy, a.vx), l: a.vel / 60 + 0.06, t: 3 });
        if (this.huellas.length > 420) this.huellas.splice(0, 40);
      }
    }
    moverEfectos(dt) {
      for (const p of this.part) { p.vida -= dt; p.vz -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.z < 0 && p.g) { p.z = 0; p.vz *= -0.4; p.vx *= 0.6; p.vy *= 0.6; } p.r = Math.max(0.01, p.r + p.crece * dt); }
      filtrar(this.part, (p) => p.vida > 0);
      for (const o of this.ondas) o.t += dt; filtrar(this.ondas, (o) => o.t < o.dur);
      for (const o of this.rayos) o.t -= dt; filtrar(this.rayos, (o) => o.t > 0);
      for (const o of this.textos) { o.vida -= dt * 0.85; o.z += dt * 0.9; } filtrar(this.textos, (o) => o.vida > 0);
      for (const o of this.huellas) o.t -= dt; filtrar(this.huellas, (o) => o.t > 0);
      for (const o of this.avisos) o.dur -= dt; filtrar(this.avisos, (o) => o.dur > 0);
    }

    /* ================= Dibujo ================= */
    /** al = fracción entre el paso anterior y el actual (interpolación). */
    dibujar(ctx, W, H, al, dtReal) {
      const P = this.pista, f = this.foco;
      const zoom = CN.clamp(Math.min(W / 1080, H / 620), 0.55, 2.4), vw = W / zoom, vh = H / zoom;
      // Cámara: sigue al foco adelantándose según la velocidad, con suavizado.
      const fx = CN.lerp(f.px, f.x, al), fy = CN.lerp(f.py, f.y, al);
      const ox = X(fx + f.vx * 0.42, fy + f.vy * 0.42) + (this.demo ? -vw * 0.12 : 0), oy = Y(fx + f.vx * 0.42, fy + f.vy * 0.42) + (CN.entrada.tactil && !this.demo ? vh * 0.05 : 0);
      if (!this.cam.ok) { this.cam.x = ox; this.cam.y = oy; this.cam.ok = true; }
      const k = 1 - Math.exp(-(this.demo ? 2.4 : 5) * dtReal);
      this.cam.x += (ox - this.cam.x) * k; this.cam.y += (oy - this.cam.y) * k;
      const tb = CN.sinMovimiento ? 0 : this.temblor * this.temblor * 9;
      const cx = this.cam.x + Math.sin(this.t * 71) * tb, cy = this.cam.y + Math.cos(this.t * 57) * tb;
      const v = { x: cx - vw / 2, y: cy - vh / 2, w: vw, h: vh };
      ctx.save(); ctx.scale(zoom, zoom); ctx.translate(-v.x, -v.y);

      P.dibujarSuelo(ctx, v);
      this.dibujarPiso(ctx, v, al);

      /* Orden de profundidad: con cámara isométrica, la clave de un objeto de
       * base cuadrada es x + y del centro de su base. Todo lo que sobresale del
       * suelo entra en una sola lista y se pinta de menor a mayor. */
      const L = [], ve = (x, y, m, alto) => { const sx = X(x, y), sy = Y(x, y); return sx > v.x - m && sx < v.x + v.w + m && sy > v.y - m * 0.6 && sy < v.y + v.h + (alto || m); };
      for (const p of P.props) if (ve(p.x, p.y, 120, 250)) L.push({ k: p.k, t: 0, o: p });
      for (const b of P.baranda) if (ve(b.x, b.y, 50)) L.push({ k: b.k, t: 1, o: b });
      for (const s of P.solidos) if (s.espera <= 0 && ve(s.x, s.y, 80)) L.push({ k: s.x + s.y, t: 2, o: s });
      for (const m of P.moviles) if (ve(m.cx, m.cy, 80)) L.push({ k: m.cx + m.cy, t: 3, o: m });
      for (const c of P.cajas) if (c.espera <= 0 && ve(c.x, c.y, 60)) L.push({ k: c.x + c.y, t: 4, o: c });
      for (const t of this.trampas) if (t.tipo === 'cepo' && ve(t.x, t.y, 60)) L.push({ k: t.x + t.y - 0.3, t: 5, o: t });
      for (const p of this.proy) L.push({ k: p.x + p.y, t: 6, o: p });
      for (const p of this.part) if (ve(p.x, p.y, 40, 160)) L.push({ k: p.x + p.y + 0.2, t: 7, o: p });
      for (const a of this.autos) if (a.activo) { const x = CN.lerp(a.px, a.x, al), y = CN.lerp(a.py, a.y, al); if (ve(x, y, 100)) L.push({ k: x + y, t: 8, o: a, x, y }); }
      L.sort((a, b) => a.k - b.k);
      for (const d of L) this.pintar(ctx, d, al);

      this.dibujarEncima(ctx, al);
      ctx.restore();
      if (this.jugador && this.jugador.ef.golpe > 0 && !this.demo) { ctx.fillStyle = 'rgba(255,60,80,' + this.jugador.ef.golpe * 1.1 + ')'; ctx.fillRect(0, 0, W, H); }
      this.dibujarConteo(ctx, W, H);
    }

    /** Elementos planos: siempre debajo de todo lo que tiene altura. */
    dibujarPiso(ctx, v, al) {
      const P = this.pista, t = this.t;
      ctx.save(); CN.iso.suelo(ctx);
      ctx.fillStyle = 'rgba(16,8,24,.42)';
      for (const h of this.huellas) { ctx.globalAlpha = Math.min(1, h.t / 1.5); ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a); ctx.fillRect(-h.l, -0.07, h.l * 2, 0.14); ctx.restore(); }
      ctx.globalAlpha = 1;
      for (const a of P.aceites) {
        ctx.fillStyle = '#17101f'; ctx.beginPath(); ctx.ellipse(a.x, a.y, 0.95, 0.7, a.a, 0, 7); ctx.arc(a.x + 0.75, a.y - 0.45, 0.24, 0, 7); ctx.fill();
        ctx.lineWidth = 0.09; ctx.strokeStyle = '#7a5be0'; ctx.beginPath(); ctx.ellipse(a.x, a.y, 0.55, 0.36, a.a, 0.4, 3.4); ctx.stroke(); ctx.strokeStyle = '#16bfb0'; ctx.beginPath(); ctx.ellipse(a.x, a.y, 0.36, 0.2, a.a, 3.6, 6); ctx.stroke();
      }
      for (const b of P.turbos) {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
        ctx.fillStyle = '#2a1140'; ctx.fillRect(-1.05, -1, 2.1, 2); ctx.lineWidth = 0.1; ctx.strokeStyle = '#ff5a9a'; ctx.strokeRect(-1.05, -1, 2.1, 2);
        for (let i = 0; i < 3; i++) { const q = (t * 2.2 + i / 3) % 1, x = -1 + q * 1.5; ctx.globalAlpha = Math.sin(q * Math.PI); ctx.fillStyle = i % 2 ? '#ffc12e' : '#ff8a1f'; ctx.beginPath(); ctx.moveTo(x, -0.75); ctx.lineTo(x + 0.45, 0); ctx.lineTo(x, 0.75); ctx.lineTo(x + 0.35, 0.75); ctx.lineTo(x + 0.8, 0); ctx.lineTo(x + 0.35, -0.75); ctx.fill(); }
        ctx.globalAlpha = 1; ctx.restore();
      }
      for (const q of this.trampas) if (q.tipo === 'hollin') {
        const a = Math.min(1, q.vida, (q.max - q.vida) * 3);
        for (let i = 0; i < 5; i++) { ctx.globalAlpha = a * 0.36; ctx.fillStyle = i % 2 ? '#2a2233' : '#453a52'; ctx.beginPath(); ctx.arc(q.x + Math.cos(i * 1.3 + t * 0.7) * 0.4, q.y + Math.sin(i * 1.3 + t * 0.7) * 0.4, q.r * 0.8, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      // Sombras: la de un vehículo en el aire se queda en el suelo y se achica.
      ctx.fillStyle = 'rgba(16,6,24,.36)';
      for (const c of P.cajas) if (c.espera <= 0) { ctx.beginPath(); ctx.arc(c.x, c.y, 0.34, 0, 7); ctx.fill(); }
      for (const s of P.solidos) if (s.espera <= 0) { ctx.beginPath(); ctx.arc(s.x + 0.08, s.y + 0.08, s.r * 1.2, 0, 7); ctx.fill(); }
      for (const m of P.moviles) { ctx.beginPath(); ctx.arc(m.cx, m.cy, 0.6, 0, 7); ctx.fill(); }
      for (const p of this.proy) { ctx.beginPath(); ctx.arc(p.x, p.y, 0.16, 0, 7); ctx.fill(); }
      for (const a of this.autos) if (a.activo) {
        const x = CN.lerp(a.px, a.x, al), y = CN.lerp(a.py, a.y, al), e = 1 / (1 + a.z * 0.35);
        if (a.humano) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.arc(x, y, 0.92, t * 2, t * 2 + 4.8); ctx.stroke(); }
        ctx.save(); ctx.translate(x, y); ctx.rotate(a.a); ctx.scale(e, e); ctx.beginPath(); ctx.ellipse(0, 0, 0.88, 0.52, 0, 0, 7); ctx.fill(); ctx.restore();
      }
      for (const o of this.ondas) { const q = o.t / o.dur; ctx.globalAlpha = 1 - q; ctx.strokeStyle = o.color; ctx.lineWidth = 0.5 * (1 - q) + 0.05; ctx.beginPath(); ctx.arc(o.x, o.y, CN.lerp(o.r, o.max, 1 - (1 - q) ** 2), 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.restore();
    }

    pintar(ctx, d, al) {
      const o = d.o;
      switch (d.t) {
        case 0: ctx.drawImage(o.spr.c, X(o.x, o.y) - o.spr.ax, Y(o.x, o.y) - o.spr.ay, o.spr.w, o.spr.h); break;
        case 1: this.pintarBaranda(ctx, o); break;
        case 2: CN.dibujarSolidos(ctx, CN.obstaculo(o), X(o.x, o.y), Y(o.x, o.y), 0, SECO); break;
        case 3: { const p = this.pista.pts[o.i], a = Math.atan2(p.tx, -p.ty) + (o.dir < 0 ? Math.PI : 0); CN.dibujarSolidos(ctx, CN.MOVILES[this.pista.tema.movil], X(o.cx, o.cy), Y(o.cx, o.cy, Math.abs(Math.sin(this.t * 7)) * 0.08), a, SECO); break; }
        case 4: {
          const x = X(o.x, o.y), y = Y(o.x, o.y, 0.22 + Math.sin(this.t * 3 + o.x) * 0.08);
          CN.dibujarSolidos(ctx, CN.CAJA_ITEM, x, y, this.t * 1.6 + o.y);
          ctx.fillStyle = '#4a1d5e'; ctx.font = '900 22px "Arial Black", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = '#fff6e4'; ctx.strokeText('?', x, y - 13); ctx.fillText('?', x, y - 13); break;
        }
        case 5: CN.dibujarSolidos(ctx, CN.CEPO, X(o.x, o.y), Y(o.x, o.y), 0); break;
        case 6: {
          const x = X(o.x, o.y), y = Y(o.x, o.y, o.z);
          ctx.save(); ctx.translate(x, y); const c = Math.cos(o.a), s = Math.sin(o.a); ctx.rotate(Math.atan2((c + s) * 16, (c - s) * 32));
          ctx.strokeStyle = '#2a1140'; ctx.lineWidth = 1.5;
          if (o.tipo === 'dardo') { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, 10, 0.9, 5.4); ctx.quadraticCurveTo(-3, 0, 6.2, 7.8); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(18, 0); ctx.lineTo(4, 4); ctx.fill(); ctx.stroke(); }
          else { ctx.fillStyle = '#c9fbff'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.quadraticCurveTo(0, -9, -14, 0); ctx.quadraticCurveTo(0, 9, 14, 0); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(8, 0); ctx.stroke(); }
          ctx.restore(); break;
        }
        case 7: { ctx.globalAlpha = o.suave ? 0.75 * o.vida / o.max : Math.min(1, o.vida * 4); ctx.fillStyle = o.color; ctx.beginPath(); ctx.arc(X(o.x, o.y), Y(o.x, o.y, o.z), o.r * 45, 0, 7); ctx.fill(); ctx.globalAlpha = 1; break; }
        case 8: this.pintarAuto(ctx, o, d.x, d.y, al); break;
      }
    }

    pintarBaranda(ctx, b) {
      const [c1, c2, c3] = this.pista.tema.baranda, h = 0.34 * 39, ax = X(b.ax, b.ay), ay = Y(b.ax, b.ay), bx = X(b.bx, b.by), by = Y(b.bx, b.by);
      ctx.fillStyle = b.i % 2 ? CN.tono(c1, 0.72) : CN.tono(c2, 0.72); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(bx, by - h); ctx.lineTo(ax, ay - h); ctx.fill();
      ctx.strokeStyle = CN.tono(c3, 0.8); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ax, ay - h); ctx.lineTo(bx, by - h); ctx.stroke();
    }

    pintarAuto(ctx, a, x, y, al) {
      const z = CN.lerp(a.pz, a.z, al) + (a.p.id === 'wayra' ? 0.1 + Math.sin(this.t * 6) * 0.03 : 0), sx = X(x, y), sy = Y(x, y, z), e = a.ef;
      let r = a.pa + CN.angDiff(a.pa, a.a) * al; if (e.giro > 0) r += Math.sin(e.giro * 14) * 0.9;
      const vib = a.vel > 1 ? Math.sin(this.t * 60 + a.p.vel) * 0.35 : 0;
      const hoja = CN.HOJAS[a.p.id];
      if (hoja) pintarHoja(ctx, hoja, sx, sy + vib, r, a.z > 0.05 ? CN.clamp(a.vz * 0.02, -0.1, 0.1) : 0, e.golpe > 0);
      else CN.dibujarSolidos(ctx, CN.piezas(a.p.id), sx, sy + vib, r, { cabeceo: a.z > 0.05 ? CN.clamp(a.vz * 0.05, -0.25, 0.25) : 0, blanco: e.golpe > 0 ? 0.7 : 0 });
      if (a.p.id === 'fumarola' && Math.random() < 0.22) this.humo(x - Math.cos(a.a) * 0.46, y - Math.sin(a.a) * 0.46, z + 1, '#6b6377');
      if (e.escudo > 0) {
        const vis = e.escudo > 1.2 || Math.sin(this.t * 26) > 0;
        if (vis) { ctx.fillStyle = 'rgba(77,227,255,.2)'; ctx.strokeStyle = '#a8f4ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(sx, sy - 18, 47, 38, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(sx, sy - 18, 39, 30, 0, 3.5 + this.t, 4.3 + this.t); ctx.stroke(); }
      }
      if (e.hielo > 0) { ctx.globalAlpha = 0.62; CN.dibujarSolidos(ctx, HIELO, sx, sy, r, { tinta: '#fff' }); ctx.globalAlpha = 1; }
      if (e.cepo > 0) { ctx.strokeStyle = '#d8e0e8'; ctx.lineWidth = 4; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(sx, sy - 6 - i * 12, 36, 15, 0, 0, 7); ctx.stroke(); } }
    }

    /** Rayos, textos flotantes y barras de vida: por encima de la escena. */
    dibujarEncima(ctx, al) {
      for (const r of this.rayos) for (const [w, c] of [[7, 'rgba(140,79,214,.6)'], [2.5, '#e6fbff']]) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
        r.pts.forEach(([x, y, z], i) => {
          const b = [X(x, y), Y(x, y, z)];
          if (!i) return ctx.moveTo(b[0], b[1]);
          const p = r.pts[i - 1], a = [X(p[0], p[1]), Y(p[0], p[1], p[2])];
          for (let k = 1; k < 7; k++) ctx.lineTo(CN.lerp(a[0], b[0], k / 7) + Math.sin(k * 9.7 + r.t * 190) * 9, CN.lerp(a[1], b[1], k / 7) + Math.cos(k * 7.3 + r.t * 170) * 9);
          ctx.lineTo(b[0], b[1]);
        });
        ctx.stroke();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      if (!this.demo) for (const a of this.autos) if (a.activo && !a.humano) {
        const x = X(CN.lerp(a.px, a.x, al), CN.lerp(a.py, a.y, al)), y = Y(CN.lerp(a.px, a.x, al), CN.lerp(a.py, a.y, al), a.z) - 74, f = CN.clamp(a.vida / a.vidaMax, 0, 1);
        const cara = CN.CARAS[a.p.id]; if (cara) ctx.drawImage(cara, x - 23, y - 48, 46, 46);
        ctx.fillStyle = 'rgba(24,12,30,.8)'; ctx.fillRect(x - 24, y, 48, 7); ctx.fillStyle = f > 0.5 ? '#7be04b' : f > 0.25 ? '#ffc12e' : '#ff4f5e'; ctx.fillRect(x - 22.5, y + 1.5, 45 * f, 4);
      }
      ctx.font = '800 19px "Arial Black", Arial, sans-serif'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(24,12,30,.9)';
      for (const t of this.textos) { ctx.globalAlpha = Math.min(1, t.vida * 2); const x = X(t.x, t.y), y = Y(t.x, t.y, t.z); ctx.strokeText(t.t, x, y); ctx.fillStyle = t.color; ctx.fillText(t.t, x, y); }
      ctx.globalAlpha = 1;
    }

    dibujarConteo(ctx, W, H) {
      if (this.demo || this.conteo < -0.3) return;
      const n = Math.ceil(this.conteo - 0.6), txt = n > 0 ? String(Math.min(3, n)) : 'YA!', t = Math.min(W, H) * 0.036, w = CN.anchoBloques(txt, t);
      CN.bloques(ctx, txt, W / 2 - w / 2, H * (CN.entrada.tactil ? 0.28 : 0.07) + w * 0.07, t, {});
    }
  }
  /** Dibuja el cuadro de la hoja más cercano al rumbo; el resto del giro se completa rotando apenas la imagen. */
  function pintarHoja(ctx, im, x, y, rumbo, cab, golpe) {
    const H = CN.HOJA, u = ((rumbo / CN.TAU) % 1 + 1) % 1 * H.ang, k = Math.round(u) % H.ang, L = H.lado, t = H.px;
    ctx.save(); ctx.translate(x, y); if (cab) ctx.rotate(Math.cos(rumbo) - Math.sin(rumbo) > 0 ? -cab : cab);
    const dx = -t / 2, dy = -t / 2 - H.base * CN.iso.ZH;
    ctx.drawImage(im, (k % H.cols) * L, ((k / H.cols) | 0) * L, L, L, dx, dy, t, t);
    if (golpe) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4; ctx.drawImage(im, (k % H.cols) * L, ((k / H.cols) | 0) * L, L, L, dx, dy, t, t); }
    ctx.restore();
  }
  const SECO = { tinta: 'rgba(12,8,16,.3)' };
  const HIELO = [S.caja(0, 0, 0, 1.5, 1.05, 1.05, '#a8efff', { tx: 0.88, ty: 0.86 })];

  function filtrar(a, fn) { let j = 0; for (let i = 0; i < a.length; i++) if (fn(a[i])) a[j++] = a[i]; a.length = j; }
  /** Sorteo ponderado: quien va atrás recibe más ayuda; quien lidera, menos ataques. */
  function sortear(a, ses) {
    const atras = ses.autos.length > 1 ? (a.puesto - 1) / (ses.autos.length - 1) : 0.5; let tot = 0; const w = {};
    for (const k in CN.ITEMS) {
      let p = CN.ITEMS[k].peso;
      if (k === 'turbo') p *= 0.6 + atras; if (k === 'rayo') p *= ses.autos.length > 1 ? 0.3 + atras * 1.4 : 0; if (k === 'dinero') p *= 1.4 - atras * 0.7; if (k === 'vida') p *= a.vida > a.vidaMax * 0.9 ? 0.1 : 1.6;
      tot += w[k] = p;
    }
    let r = Math.random() * tot; for (const k in w) if ((r -= w[k]) <= 0) return k;
    return 'turbo';
  }
  CN.Sesion = Sesion;
})(window.CN);
