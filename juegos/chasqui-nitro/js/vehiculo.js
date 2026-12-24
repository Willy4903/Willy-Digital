/* =====================================================================
 * vehiculo.js · Física arcade, efectos de estado e inteligencia artificial
 * ===================================================================== */
'use strict';
(function (CN) {
  const RADIO = 0.5, GRAV = 21;

  class Vehiculo {
    constructor(ses, piloto, o) {
      this.ses = ses; this.p = piloto; this.humano = !!o.humano;
      this.niveles = o.niveles; this.st = CN.calcularStats(piloto, o.niveles);
      this.arma = CN.ARMAS[piloto.arma];
      this.x = this.px = o.x; this.y = this.py = o.y; this.a = this.pa = o.a;
      this.z = this.pz = 0; this.vz = 0; this.vx = 0; this.vy = 0;
      // En batalla no hay reapariciones: más vida y menos distancia entre pilotos.
      this.volante = 0; this.vida = ses.batalla ? 80 + this.st.vida * 0.6 : this.st.vida; this.vidaMax = this.vida;
      this.cargas = this.st.cargas; this.espera = 0; this.regen = 0;
      this.vuelta = 0; this.vueltaMax = 0; this.idx = o.idx; this.prog = 0; this.lat = 0;
      this.ef = { turbo: 0, escudo: 0, lento: 0, hielo: 0, cepo: 0, giro: 0, inmune: 0, golpe: 0 };
      this.fuera = 0; this.caido = false; this.muerto = false; this.fin = false; this.tiempo = 0; this.puesto = 1; this.orden = 0;
      this.bajas = 0; this.ganado = 0; this.pagos = { bajas: 0, impactos: 0, cajas: 0 }; this.vMult = 1; this.superficie = 'pista'; this.enTurbo = false; this.derrape = 0;
      this.mando = { giro: 0, gas: 0, freno: 0, disparo: false };
      this.ia = { carril: CN.rand(-1.1, 1.1), carrilObj: 0, reac: CN.rand(1, 3), quieto: 0, reversa: 0, obj: null, cambio: 0, bache: CN.rand(0, 9) };
      this._c = { i: 0, o: 0, f: 0 };
    }
    get vel() { return Math.hypot(this.vx, this.vy); }
    /** Suma dinero ganado en pista y lo separa por concepto para la pantalla de resultados. */
    cobrar(n, concepto) { this.ganado += n; this.pagos[concepto] += n; }
    get activo() { return !this.fuera && !this.muerto; }

    actualizar(dt) {
      const e = this.ef, st = this.st, ses = this.ses, P = ses.pista, m = this.mando;
      this.px = this.x; this.py = this.y; this.pz = this.z; this.pa = this.a;
      for (const k in e) if (e[k] > 0) e[k] = Math.max(0, e[k] - dt);
      if (this.muerto) return;
      if (this.fuera > 0) { this.fuera -= dt; if (this.fuera <= 0) this.reaparecer(); return; }
      if (this.espera > 0) this.espera -= dt;
      // Además de la recarga por vuelta, una carga vuelve sola cada cierto tiempo.
      if (this.cargas < st.cargas) { this.regen += dt; if (this.regen > (ses.batalla ? 4.5 : 11)) { this.regen = 0; this.cargas++; } } else this.regen = 0;

      const quieto = e.hielo > 0 || e.cepo > 0 || e.giro > 0 || ses.estado === 'conteo';
      const gas = quieto ? 0 : m.gas, freno = quieto ? 0 : m.freno;
      this.volante += CN.clamp((quieto ? 0 : m.giro) - this.volante, -9 * dt, 9 * dt);

      const c = Math.cos(this.a), s = Math.sin(this.a), aire = this.z > 0.02;
      let vf = this.vx * c + this.vy * s, vl = -this.vx * s + this.vy * c;
      let vmax = st.vmax * this.vMult, acel = st.acel;
      if (e.turbo > 0) { vmax *= 1.42; acel *= 3; }
      if (e.lento > 0) vmax *= 0.55;
      if (this.superficie === 'fuera' && !aire && e.turbo <= 0) vmax *= st.fuera;

      if (!aire) {
        if (gas > 0 && vf < vmax) vf += acel * gas * Math.max(0.12, 1 - Math.pow(Math.max(0, vf) / vmax, 2.2)) * dt * 1.35;
        if (freno > 0) vf = vf > 0.4 ? vf - 17 * freno * dt : Math.max(-3.6, vf - 8 * freno * dt);
        if (!gas && !freno) vf *= Math.exp(-0.75 * dt);
        if (vf > vmax) vf = Math.max(vmax, vf - (vf - vmax) * 2.6 * dt - 2.4 * dt);
        if (e.hielo > 0) vf *= Math.exp(-1.3 * dt);
        if (e.cepo > 0) vf *= Math.exp(-7 * dt);
        const agarre = st.agarre * (e.giro > 0 || e.hielo > 0 ? 0.12 : this.superficie === 'fuera' ? 0.75 : 1);
        this.derrape = Math.abs(vl);
        vl *= Math.exp(-agarre * dt);
      }
      const giro = st.giro * this.volante * CN.clamp(Math.abs(vf) / 2.6, 0, 1) * (vf < 0 ? -1 : 1) * (1 - 0.22 * CN.clamp(vf / 12, 0, 1)) * (aire ? 0.35 : 1);
      this.vx = c * vf - s * vl; this.vy = s * vf + c * vl;
      this.a += giro * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;

      if (this.z > 0 || this.vz > 0) {
        this.vz -= GRAV * dt; this.z += this.vz * dt;
        if (this.z <= 0) { this.z = 0; if (this.vz < -4) ses.polvo(this.x, this.y, 7, 1.3); this.vz = 0; }
      }
      if (P.arena) this.muroArena(); else this.seguirPista(dt);
      if (this.activo && !aire) this.pisar();
      if (e.lento > 0 && Math.random() < 0.2) ses.humo(this.x, this.y, 0.4, '#5b4f66');
      if (e.turbo > 0 && !aire) ses.llama(this);
      if (this.vida < this.vidaMax * 0.3 && Math.random() < 0.14) ses.humo(this.x, this.y, 0.5, '#4a4250');
    }

    /* ----- Recorrido, vueltas y límites ----- */
    seguirPista(dt) {
      const P = this.ses.pista, N = P.N, r = P.cercano(this.x, this.y, this.idx, this._c), d = r.i - this.idx;
      if (d < -N / 2) { this.vuelta++; if (this.vuelta > this.vueltaMax) { this.vueltaMax = this.vuelta; this.ses.nuevaVuelta(this); } }
      else if (d > N / 2) this.vuelta--;
      this.idx = r.i; this.lat = r.o; this.prog = this.vuelta * N + r.i + r.f;
      this.superficie = P.superficie(this.x, this.y, r.o);
      if (this.superficie === 'caida') { if (this.z < 0.05) this.caer(); return; }
      const lim = P.limite - 0.42;
      if (Math.abs(r.o) > lim && this.z < 1) {
        const p = P.pts[r.i], l = Math.sign(r.o), nx = -p.ty * l, ny = p.tx * l, exc = Math.abs(r.o) - lim;
        this.rebote(nx, ny, exc, dt);
      }
    }
    muroArena() {
      const P = this.ses.pista, r = 0.5;
      if (this.x < P.x0 + r) this.rebote(-1, 0, P.x0 + r - this.x);
      if (this.x > P.x1 - r) this.rebote(1, 0, this.x - P.x1 + r);
      if (this.y < P.y0 + r) this.rebote(0, -1, P.y0 + r - this.y);
      if (this.y > P.y1 - r) this.rebote(0, 1, this.y - P.y1 + r);
    }
    /** (nx, ny) apunta hacia el muro. */
    rebote(nx, ny, exc) {
      this.x -= nx * exc; this.y -= ny * exc;
      const vn = this.vx * nx + this.vy * ny;
      if (vn > 0) {
        this.vx -= nx * vn * 1.35; this.vy -= ny * vn * 1.35; this.vx *= 0.985; this.vy *= 0.985;
        if (vn > 3.2) { this.ses.chispas(this.x + nx * 0.4, this.y + ny * 0.4, 5); this.ses.sonar('choque', this, vn / 12); if (vn > 5) this.danar(vn * 0.45, null); }
      }
    }

    /** Efectos del suelo: placas de turbo, rampas y aceite. */
    pisar() {
      const P = this.ses.pista, x = this.x, y = this.y;
      let sobre = false;
      for (const t of P.turbos) if (Math.abs(t.x - x) < 1.1 && Math.abs(t.y - y) < 1.1) {
        sobre = true;
        if (!this.enTurbo) { this.ef.turbo = Math.max(this.ef.turbo, 0.95); const v = 6; this.vx += Math.cos(t.a) * v; this.vy += Math.sin(t.a) * v; this.ses.sonar('turbo', this); }
      }
      this.enTurbo = sobre;
      for (const r of P.rampas) {
        const dx = x - r.x, dy = y - r.y, u = dx * Math.cos(r.a) + dy * Math.sin(r.a), w = -dx * Math.sin(r.a) + dy * Math.cos(r.a);
        if (Math.abs(u) < 0.7 && Math.abs(w) < 1.9 && this.vel > 4) { this.vz = 3.4 + this.vel * 0.22; this.z = 0.03; this.ses.sonar('salto', this); }
      }
      if (this.ef.escudo <= 0 && this.ef.giro <= 0) for (const a of P.aceites) if ((a.x - x) ** 2 + (a.y - y) ** 2 < 0.75 && this.vel > 3 && this.ef.inmune <= 0) { this.ef.giro = 0.75; this.ef.inmune = 1.9; this.ses.sonar('derrape', this); }
    }

    /* ----- Daño y estados ----- */
    /** Devuelve true si el golpe entró. ef: { hielo, cepo, lento, giro } en segundos. */
    danar(d, autor, ef) {
      if (!this.activo || this.ef.escudo > 0 || (this.fin && !this.ses.batalla)) return false;
      if (this.humano && autor && autor !== this) d *= this.ses.dif.golpe;   // la dificultad regula el daño que recibes
      this.vida -= d; this.ef.golpe = 0.16;
      if (ef && this.ef.inmune <= 0) { // tras un estado hay inmunidad breve: evita bloqueos en cadena
        for (const k in ef) this.ef[k] = Math.max(this.ef[k], ef[k]);
        if (ef.hielo || ef.cepo || ef.giro) this.ef.inmune = (ef.hielo || ef.cepo || ef.giro) + 1.6;
      }
      if (d >= 4) this.ses.texto(this.x, this.y, 1.2, '-' + Math.round(d), this.humano ? '#ff8fa3' : '#fff1d6');
      if (autor && autor !== this) autor.cobrar(CN.PAGO_IMPACTO, 'impactos');
      if (this.humano && d > 6) this.ses.temblor = Math.max(this.ses.temblor, Math.min(1, d / 26));
      if (this.vida <= 0) this.explotar(autor);
      return true;
    }
    explotar(autor) {
      const s = this.ses;
      this.vida = 0; s.explosion(this.x, this.y); s.sonar('explosion', this);
      if (autor && autor !== this) { autor.bajas++; const n = Math.round(CN.PAGO_BAJA * s.dif.pago); autor.cobrar(n, 'bajas'); if (autor.humano) { s.texto(this.x, this.y, 1.8, '+' + CN.soles(n), '#7be04b'); s.sonar('dinero'); } }
      if (s.batalla) { this.muerto = true; this.orden = ++s.eliminados; s.aviso(this.p.nombre + (this.humano ? ' cayó. Quedas fuera' : ' queda fuera'), 1.6); }
      else { this.fuera = 2.1; this.caido = false; }
      this.vx = this.vy = 0;
    }
    caer() {
      const s = this.ses; this.fuera = 1.35; this.caido = true; this.vx = this.vy = 0;
      s.salpicar(this.x, this.y); s.sonar('caida', this); this.vida = Math.max(6, this.vida - 14);
      if (this.humano) s.aviso(s.pista.def.caida === 'agua' ? 'Al lago' : 'Al cobre fundido', 1);
    }
    reaparecer() {
      const P = this.ses.pista;
      if (!P.arena) { const q = P.enIndice(this.idx, CN.clamp(this.lat, -1, 1)); this.x = q.x; this.y = q.y; this.a = q.a; }
      if (this.vida <= 0) this.vida = this.vidaMax;
      this.px = this.x; this.py = this.y; this.pa = this.a; this.z = this.pz = 0; this.vz = 0; this.fuera = 0; this.volante = 0;
      const e = this.ef; e.turbo = e.lento = e.hielo = e.cepo = e.giro = 0; e.escudo = 1.6; this.ia.quieto = 0;
      this.vx = Math.cos(this.a) * 2; this.vy = Math.sin(this.a) * 2;
    }

    disparar() {
      if (this.espera > 0 || this.cargas <= 0 || !this.activo || this.ef.hielo > 0 || this.ses.estado !== 'carrera' || this.fin) return false;
      this.cargas--; this.espera = this.arma.espera; this.ses.lanzarArma(this); return true;
    }

    /* =================================================================
     * IA
     * ================================================================= */
    pensar(dt) {
      const m = this.mando, ia = this.ia;
      m.freno = 0; m.gas = 1; m.disparo = false; ia.bache += dt;
      if (!this.activo) return;
      if (this.ses.pista.arena) this.pensarArena(dt); else this.pensarCarrera(dt);
      // Si se queda trabado: retrocede girando; si insiste, reaparece en la pista.
      if (this.ses.estado === 'carrera' && this.vel < 1 && this.ef.hielo <= 0 && this.ef.cepo <= 0) ia.quieto += dt; else ia.quieto = Math.max(0, ia.quieto - dt * 2);
      if (ia.quieto > 0.9 && ia.reversa <= 0) { ia.reversa = 0.75; ia.quieto = this.ses.pista.arena ? 0 : ia.quieto; }
      if (ia.quieto > 3 && !this.ses.pista.arena) this.reaparecer();
      if (ia.reversa > 0) { ia.reversa -= dt; m.gas = 0; m.freno = 1; m.giro = -m.giro; }
    }
    timon(tx, ty) { return CN.angDiff(this.a, Math.atan2(ty - this.y, tx - this.x)); }

    pensarCarrera(dt) {
      const P = this.ses.pista, N = P.N, m = this.mando, ia = this.ia, v = this.vel;
      const adelante = (i) => (i - this.idx + N) % N;      // muestras por delante
      // Carril: valor propio, atraído por cajas y turbos, repelido por peligros.
      let carril = ia.carril + Math.sin(ia.bache * 0.5) * 0.35;
      let cerca = 26;
      for (const c of P.cajas) { const d = adelante(c.i); if (c.espera <= 0 && d > 3 && d < cerca && Math.abs(c.o - this.lat) < 1.6) { cerca = d; carril = c.o; } }
      for (const t of P.turbos) { const d = adelante(t.i); if (d > 3 && d < 22 && d < cerca) { cerca = d; carril = t.o; } }
      const evitar = (i, o, ancho) => { const d = adelante(i); if (d > 0 && d < 16 && Math.abs(o - carril) < ancho) carril = o + (carril >= o ? ancho : -ancho); };
      for (const s of P.solidos) if (s.espera <= 0) evitar(s.i, s.o, s.r + 0.85);
      for (const a of P.aceites) evitar(a.i, a.o, 1.25);
      for (const a of P.moviles) evitar(a.i, a.o + a.dir * 0.5, 1.5);
      for (const t of this.ses.trampas) if (t.autor !== this && t.i !== undefined) evitar(t.i, t.o, t.r + 0.7);
      for (const r of this.ses.autos) if (r !== this && r.activo) { const d = adelante(r.idx); if (d > 0 && d < 5 && r.vel < v && Math.abs(r.lat - carril) < 0.8) carril += r.lat > carril ? -0.8 : 0.8; }
      ia.carrilObj += CN.clamp(CN.clamp(carril, -P.medio + 0.7, P.medio - 0.7) - ia.carrilObj, -3.2 * dt, 3.2 * dt);

      const ade = Math.round(5 + v * 0.62), q = P.enIndice(this.idx + ade, ia.carrilObj * 0.9), dif = this.timon(q.x, q.y);
      m.giro = CN.clamp(dif * 3.4, -1, 1);
      // Frenado: compara el rumbo de la pista más adelante con el actual.
      const l = P.pts[(this.idx + Math.round(6 + v * 1.15)) % N], curva = Math.abs(CN.angDiff(this.a, Math.atan2(l.ty, l.tx)));
      const segura = this.st.vmax * CN.clamp(1.5 - curva * (1.05 - this.st.agarre * 0.05), 0.62, 1.5);
      if (v > segura) { m.gas = 0; if (v > segura * 1.12) m.freno = 0.8; }
      if (Math.abs(dif) > 1.1 && v > 4) { m.gas = 0.2; }

      // Goma elástica suave: la distancia con el jugador ajusta la velocidad.
      const j = this.ses.jugador, dfc = this.ses.dif;
      let g = dfc.vel;
      if (j && !this.fin) g += CN.clamp((j.prog - this.prog) / N * 0.35, -0.07, 0.07);
      this.vMult = g * (1 + Math.sin(ia.bache * 0.23 + this.p.vel) * 0.012);
      this.pensarDisparo(dt);
    }

    pensarArena(dt) {
      const ses = this.ses, P = ses.pista, m = this.mando, ia = this.ia;
      this.vMult = ses.dif.vel * 0.94;
      ia.cambio -= dt;
      if (ia.cambio <= 0 || !ia.obj || (ia.obj.activo === false) || ia.obj.espera > 0) {
        ia.cambio = CN.rand(1.4, 3);
        const riv = ses.autos.filter((a) => a !== this && a.activo), cajas = P.cajas.filter((c) => c.espera <= 0);
        const d = (o) => Math.hypot(o.x - this.x, o.y - this.y);
        const quiereCaja = cajas.length && Math.random() < (this.vida < this.vidaMax * 0.45 || this.cargas === 0 ? 0.8 : 0.35);
        const lista = quiereCaja ? cajas : riv;
        ia.obj = lista.slice().sort((a, b) => d(a) * CN.rand(0.7, 1.4) - d(b) * CN.rand(0.7, 1.4))[0] || { x: (P.x0 + P.x1) / 2, y: (P.y0 + P.y1) / 2 };
      }
      let tx = ia.obj.x, ty = ia.obj.y;
      // Rodeo de obstáculos: si hay uno en la línea de avance, se apunta a su costado.
      const c = Math.cos(this.a), s = Math.sin(this.a);
      for (const o of [...P.solidos, ...ses.trampas.filter((t) => t.autor !== this)]) {
        const dx = o.x - this.x, dy = o.y - this.y, u = dx * c + dy * s, w = -dx * s + dy * c;
        if (u > 0 && u < 5 && Math.abs(w) < o.r + 0.8) { const l = w > 0 ? -1 : 1; tx = o.x - s * l * (o.r + 1.7); ty = o.y + c * l * (o.r + 1.7); }
      }
      const dif = this.timon(tx, ty);
      m.giro = CN.clamp(dif * 3, -1, 1);
      if (Math.abs(dif) > 1.2 && this.vel > 5) { m.gas = 0.15; m.freno = 0.3; }
      this.pensarDisparo(dt);
    }

    /** Cada arma tiene su propia condición de uso. */
    pensarDisparo(dt) {
      const ia = this.ia, ses = this.ses;
      ia.reac -= dt;
      if (ia.reac > 0 || this.cargas <= 0) return;
      ia.reac = 0.18;
      let ok = false;
      const c = Math.cos(this.a), s = Math.sin(this.a);
      for (const r of ses.autos) {
        if (r === this || !r.activo || r.ef.escudo > 0 || r.fin) continue;
        const dx = r.x - this.x, dy = r.y - this.y, d = Math.hypot(dx, dy), u = dx * c + dy * s, w = Math.abs(-dx * s + dy * c);
        switch (this.p.arma) {
          case 'dardo': ok = u > 1.5 && d < 11 && w < u * 0.6; break;
          case 'sismo': ok = d < 2.7; break;
          case 'escarcha': ok = u > 1 && d < 7 && w < u * 0.32; break;
          case 'cepo': ok = u < -1 && d < 7 && w < 2; break;
          case 'hollin': ok = u < -0.8 && d < 6 && w < 2; break;
          case 'arco': ok = d < 6.5 && u > -1; break;
        }
        if (ok) break;
      }
      if (ok) { m_disparo(this, ses.dif.punteria); }
    }
  }
  function m_disparo(v, punt) { if (Math.random() < punt) v.mando.disparo = true; v.ia.reac = CN.rand(1.1, 3.2) / punt; }

  /** Choques entre vehículos (círculos con masa) y contra objetos sólidos. */
  CN.resolverChoques = (ses) => {
    const A = ses.autos, P = ses.pista;
    for (let i = 0; i < A.length; i++) {
      const a = A[i];
      if (!a.activo) continue;
      for (let j = i + 1; j < A.length; j++) {
        const b = A[j];
        if (!b.activo || Math.abs(a.z - b.z) > 0.7) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
        if (d >= RADIO * 2) continue;
        const nx = dx / d, ny = dy / d, ma = a.st.masa, mb = b.st.masa, t = ma + mb, pen = RADIO * 2 - d;
        a.x -= nx * pen * mb / t; a.y -= ny * pen * mb / t; b.x += nx * pen * ma / t; b.y += ny * pen * ma / t;
        const vr = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (vr <= 0) continue;
        const k = 1.45 * vr / t;
        a.vx -= nx * k * mb; a.vy -= ny * k * mb; b.vx += nx * k * ma; b.vy += ny * k * ma;
        if (vr > 2.5) { ses.chispas((a.x + b.x) / 2, (a.y + b.y) / 2, 6); ses.sonar('choque', a, vr / 10); }
        if (vr > 4) { a.danar(vr * 0.7 * mb / t, b); b.danar(vr * 0.7 * ma / t, a); }
      }
      for (const o of P.solidos) {
        if (o.espera > 0 || a.z > 0.6) continue;
        const dx = a.x - o.x, dy = a.y - o.y, R = o.r + 0.42, d2 = dx * dx + dy * dy;
        if (d2 >= R * R) continue;
        if (o.tipo === 'cono') { // se rompe: frena un poco y vuelve a aparecer
          o.espera = 7; a.vx *= 0.8; a.vy *= 0.8; a.danar(3, null); ses.escombros(o.x, o.y, '#ff7a2f'); ses.sonar('choque', a, 0.5); continue;
        }
        choqueFijo(a, dx, dy, Math.sqrt(d2) || 0.001, R, 0, 0);
      }
      for (const o of P.moviles) {
        const dx = a.x - o.cx, dy = a.y - o.cy, R = o.r + 0.42, d2 = dx * dx + dy * dy;
        if (d2 < R * R && a.z < 0.7) { choqueFijo(a, dx, dy, Math.sqrt(d2) || 0.001, R, 0, 0); a.danar(0.6, null); }
      }
    }
    function choqueFijo(a, dx, dy, d, R) {
      const nx = dx / d, ny = dy / d; a.x += nx * (R - d); a.y += ny * (R - d);
      const vn = a.vx * nx + a.vy * ny;
      if (vn < 0) { a.vx -= nx * vn * 1.5; a.vy -= ny * vn * 1.5; if (vn < -3) { a.danar(-vn * 0.9, null); ses.chispas(a.x - nx * 0.4, a.y - ny * 0.4, 8); ses.sonar('choque', a, -vn / 9); } }
    }
  };

  CN.Vehiculo = Vehiculo;
})(window.CN);
