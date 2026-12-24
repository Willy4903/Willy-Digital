/* =====================================================================
 * interfaz.js · Menús (HTML) y HUD
 * ===================================================================== */
'use strict';
(function (CN) {
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const capa = $('#capa');
  const UI = CN.ui = {};
  let giro = null;                             // vista previa giratoria activa

  /** Muestra una pantalla. acc: { nombreDeAccion: fn(boton) } según data-a. */
  UI.mostrar = (html, acc, foco) => {
    giro = null; capa.innerHTML = html; capa.scrollTop = 0; UI.acc = acc || {};
    const f = $(foco || '[data-foco]', capa); if (f) f.focus({ preventScroll: true });
  };
  UI.ocultar = () => { giro = null; capa.innerHTML = ''; UI.acc = {}; if (document.activeElement) document.activeElement.blur(); };
  UI.visible = () => capa.firstElementChild !== null;
  capa.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    CN.audio.fx('elegir'); if (UI.acc[b.dataset.a]) UI.acc[b.dataset.a](b, e);
  });
  capa.addEventListener('focusin', (e) => { const b = e.target.closest('[data-alenfocar]'); if (b && UI.acc.enfocar) UI.acc.enfocar(b); });

  /** Flechas o cruceta: mueve el foco al control más cercano en esa dirección. */
  UI.navegar = (dir) => {
    const bs = $$('button:not([disabled])', capa).filter((b) => b.offsetParent), a = document.activeElement;
    if (!bs.length) return;
    if (!bs.includes(a)) { bs[0].focus(); return; }
    const c = (r) => [r.left + r.width / 2, r.top + r.height / 2], r0 = a.getBoundingClientRect(), [x, y] = c(r0);
    let m = 1e9, el = null; const [dx, dy] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[dir];
    for (const b of bs) {
      if (b === a) continue;
      const [bx, by] = c(b.getBoundingClientRect()), u = (bx - x) * dx + (by - y) * dy, w = Math.abs((bx - x) * dy) + Math.abs((by - y) * dx);
      if (u > 6 && u + w * 2.2 < m) { m = u + w * 2.2; el = b; }
    }
    if (el) { el.focus(); el.scrollIntoView({ block: 'nearest' }); CN.audio.fx('menu'); }
  };

  /* ---------- Vista previa del vehículo ---------- */
  UI.vistaPrevia = (canvas, id) => { giro = { c: canvas, id }; };
  UI.animar = (t) => {
    if (!giro) return;
    const c = giro.c, d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const g = c.getContext('2d'), p = CN.piloto(giro.id), e = Math.min(w / 130, h / 74);
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = p.color; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * 0.7); g.scale(e, e);
    g.save(); CN.iso.suelo(g); g.fillStyle = CN.tono(p.color, 0.8); for (const [a, b] of [[1, 3], [2, 2], [3, 1]]) g.fillRect(-a * 0.62, -b * 0.62, a * 1.24, b * 1.24);
    g.rotate(t * 0.8); g.fillStyle = 'rgba(20,8,30,.35)'; g.beginPath(); g.ellipse(0, 0, 0.9, 0.54, 0, 0, 7); g.fill(); g.restore();
    CN.dibujarSolidos(g, CN.piezas(p.id), 0, p.id === 'wayra' ? -4 + Math.sin(t * 5) : 0, t * 0.8); g.restore();
  };

  const barras = (p, m, m2) => {
    const s = CN.calcularStats(p, m), q = m2 ? CN.calcularStats(p, m2) : s;
    const f = [['Velocidad', 'vmax', 8.5, 13], ['Aceleración', 'acel', 5, 13.5], ['Manejo', 'agarre', 2, 10], ['Armadura', 'vida', 50, 245]];
    return '<div class="barras">' + f.map(([n, k, a, b]) => {
      const x = (v) => Math.round(CN.clamp((v - a) / (b - a), 0.04, 1) * 100);
      return `<span>${n}</span><span class="barra">${q[k] > s[k] ? `<i class="mas" style="width:${x(q[k])}%"></i>` : ''}<i style="width:${x(s[k])}%"></i></span><span class="n">${k === 'vida' ? Math.round(s[k]) : s[k].toFixed(1)}</span>`;
    }).join('') + '</div>';
  };
  const arma = (p, m) => { const a = CN.ARMAS[p.arma], s = CN.calcularStats(p, m); return `<p class="arma"><b>${a.nombre}</b> (${a.tipo.toLowerCase()}, daño ${Math.round(a.dano * s.dano)}, ${s.cargas} cargas). ${a.texto}</p>`; };
  UI.teclas = () => `<p class="tactos">Acelera solo. Usa los botones en pantalla para girar, frenar y disparar.</p><dl class="teclas">
    <dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>o flechas: acelerar, frenar y girar</dd>
    <dt><kbd>Espacio</kbd></dt><dd>o clic: disparar el arma especial</dd>
    <dt><kbd>P</kbd><kbd>M</kbd></dt><dd>pausa y sonido</dd>
    <dt><kbd>Mando</kbd></dt><dd>stick gira, A o RT acelera, B o LT frena, X o RB dispara</dd></dl>`;

  /* ---------- Pantallas ---------- */
  /** Fila de retratos: grande en la portada de escritorio, chica en celular. */
  const elenco = (t) => `<div class="elenco ${t}">${CN.PILOTOS.map((p) => `<img src="${CN.img(p.id)}" width="720" height="720" alt="${p.nombre}">`).join('')}</div>`;
  UI.portada = (acc) => {
    UI.mostrar(`<section class="portada"><div class="panel">
      <h1><canvas id="logo" role="img" aria-label="Chasqui Nitro" width="1040" height="370"></canvas></h1>
      <p class="lema">Año 2190. Tres mensajeros contra el Consorcio Herrumbre: gana quien llegue primero, o quien quede en pie.</p>
      ${elenco('chico')}
      <div class="modos">
        <button class="modo" style="--c:var(--mostaza)" data-a="campeonato" data-foco><b>Campeonato</b><span>Cuatro carreras, tabla acumulada y premio final</span></button>
        <button class="modo" style="--c:#ff6f94" data-a="batalla"><b>Batalla</b><span>Arena cerrada: elimina a los otros cinco</span></button>
        <button class="modo" style="--c:#35cfc3" data-a="practica"><b>Práctica</b><span>Elige pista, vueltas y si hay rivales</span></button>
      </div>
      <div class="opciones"><button class="b chico" data-a="taller">Taller</button><button class="b chico" data-a="sonido">${sonido()}</button><button class="b chico" data-a="borrar">Borrar progreso</button><span class="billetera">${CN.soles(CN.datos.dinero)}</span></div>
      ${UI.teclas()}</div>${elenco('grande')}</section>`, acc);
    const c = $('#logo'), g = c.getContext('2d');
    CN.bloques(g, 'CHASQUI', 14, 110, 22, { prof: 6, inc: -0.1 }); CN.bloques(g, 'NITRO', 120, 252, 22, { prof: 6, inc: -0.1, colores: ['#fff1d6', '#fff1d6', '#ffc12e', '#ffc12e', '#ff8a1f'] });
  };
  const sonido = () => (CN.audio.activo ? 'Sonido: sí' : 'Sonido: no');
  UI.textoSonido = () => { for (const b of $$('[data-a="sonido"]', capa)) b.textContent = sonido(); };

  UI.pilotos = (titulo, sel, dif, acc) => {
    const grupo = (b) => `<div><h3>${CN.BANDOS[b]}</h3><div class="caras">${CN.PILOTOS.filter((p) => p.bando === b).map((p) => `<button class="cara" data-a="elegir" data-alenfocar data-id="${p.id}" aria-pressed="${p.id === sel}"><img src="${CN.img(p.id)}" width="720" height="720" alt="">${p.nombre}</button>`).join('')}</div></div>`;
    const cambiar = (id) => {
      const p = CN.piloto(id), m = CN.mejorasDe(id);
      for (const b of $$('.cara', capa)) b.setAttribute('aria-pressed', b.dataset.id === id);
      $('#ficha-txt').innerHTML = `<div><h2>${p.nombre}</h2><b>${p.vehiculo}</b></div><p>${p.bio}</p>${barras(p, m)}${arma(p, m)}`;
      $('#ficha-img').src = CN.img(id);
      UI.vistaPrevia($('#giro'), id); acc.cambio(id);
    };
    UI.mostrar(`<section class="pantalla"><div class="cab"><div><h2>Elige piloto</h2><p>${titulo}</p></div><p id="dif-txt">${CN.DIFICULTAD[dif].texto}</p></div>
      <div class="piloto"><div class="bandos">${grupo('chasqui')}${grupo('herrumbre')}</div>
      <div class="ficha"><div class="giro doble"><img id="ficha-img" width="720" height="720" alt=""><canvas id="giro"></canvas></div><div class="txt" id="ficha-txt"></div></div></div>
      <div class="pie"><button class="b" data-a="volver">Volver</button>${UI.dificultad(dif)}<i class="sep"></i><button class="b fuerte" data-a="seguir">Continuar</button></div></section>`,
    Object.assign({}, acc, {
      enfocar: (b) => cambiar(b.dataset.id),
      // Con ratón el clic solo selecciona; con teclado o mando, Enter también avanza.
      elegir: (b, e) => { cambiar(b.dataset.id); if (e.detail === 0) acc.seguir(); },
    }), `.cara[data-id="${sel}"]`);
    cambiar(sel);
  };
  UI.dificultad = (dif) => `<div class="opciones" role="group" aria-label="Dificultad"><span>Dificultad</span>${Object.keys(CN.DIFICULTAD).map((k) => `<button class="b chico" data-a="dif" data-v="${k}" aria-pressed="${k === dif}">${CN.DIFICULTAD[k].nombre}</button>`).join('')}</div>`;
  UI.textoDif = (k) => { const e = $('#dif-txt'); if (e) e.textContent = CN.DIFICULTAD[k].texto; };
  UI.marcar = (a, v) => { for (const b of $$(`[data-a="${a}"]`, capa)) b.setAttribute('aria-pressed', b.dataset.v === String(v)); };

  UI.pistas = (defs, titulo, extra, acc) => {
    UI.mostrar(`<section class="pantalla"><div class="cab"><div><h2>${titulo}</h2><p>Elige una para empezar.</p></div></div>
      <div class="pistas">${defs.map((d, i) => { const r = CN.datos.marcas[d.id]; return `<button class="pista" data-a="ir" data-id="${d.id}" ${i ? '' : 'data-foco'}><canvas width="480" height="300" data-mini="${d.id}"></canvas><span><b>${d.nombre}</b>${d.texto}${r ? `<br>Mejor tiempo (3 vueltas): ${CN.tiempo(r)}` : ''}</span></button>`; }).join('')}</div>
      <div class="pie"><button class="b" data-a="volver">Volver</button>${extra || ''}</div></section>`, acc);
    for (const c of $$('[data-mini]', capa)) miniPista(c, defs.find((d) => d.id === c.dataset.mini));
  };
  /** Miniatura: planta isométrica de la pista con los colores de su tema. */
  function miniPista(c, d) {
    const g = c.getContext('2d'), W = c.width, H = c.height, col = { ciudad: ['#35234b', '#241a33', '#16bfb0'], islas: ['#128f9f', '#e2b455', '#8a5a24'], circuito: ['#e39d4f', '#4a4652', '#fff6e4'], socavon: ['#dd5422', '#6d6f7e', '#ffc12e'] }[d.tema];
    g.fillStyle = col[0]; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2);
    if (d.arena) {
      const [a, b, x, y] = d.arena, e = 7.2 / Math.max(x, y) * 1.05; g.scale(e * 26 / 32, e * 26 / 32); CN.iso.suelo(g); g.translate(-x / 2, -y / 2);
      g.fillStyle = col[2]; g.fillRect(a - 0.7, b - 0.7, x + 1.4, y + 1.4); g.fillStyle = d.tema === 'ciudad' ? '#4e3775' : col[1]; g.fillRect(a, b, x, y);
      g.fillStyle = '#ffc12e'; for (const [px, py, r] of d.bloques) { g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); }
    } else {
      g.scale(0.122, 0.122); CN.iso.suelo(g); g.translate(-33, -33); g.lineJoin = 'round'; const r = d.ruta, n = r.length;
      if (d.islas) { g.fillStyle = d.tema === 'islas' ? '#8fb64a' : '#463b4f'; for (const [x, y, q] of d.islas) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); } }
      g.beginPath(); g.moveTo((r[n - 1][0] + r[0][0]) / 2, (r[n - 1][1] + r[0][1]) / 2); for (let i = 0; i < n; i++) g.arcTo(r[i][0], r[i][1], r[(i + 1) % n][0], r[(i + 1) % n][1], r[i][2]); g.closePath();
      g.lineWidth = d.ancho * 2 + 1.2; g.strokeStyle = col[2]; g.stroke(); g.lineWidth = d.ancho * 2; g.strokeStyle = col[1]; g.stroke();
    }
    g.restore();
  }

  UI.taller = (id, o, acc) => {
    const p = CN.piloto(id), m = CN.mejorasDe(id);
    const pieza = (q) => {
      const n = m[q.id], max = n >= CN.NIVEL_MAX, pr = CN.PRECIOS[n], falta = !max && CN.datos.dinero < pr;
      return `<div class="pieza"><h3>${q.nombre}<span class="niv" role="img" aria-label="Nivel ${n} de ${CN.NIVEL_MAX}">${CN.PRECIOS.map((_, i) => `<i class="${i < n ? 'si' : ''}"></i>`).join('')}</span></h3><p>${q.texto}</p><button class="b" data-a="comprar" data-alenfocar data-v="${q.id}" ${max || falta ? 'disabled' : ''}>${max ? 'Al máximo' : CN.soles(pr)}</button></div>`;
    };
    const ficha = (sig) => { const m2 = sig ? Object.assign({}, m, { [sig]: Math.min(CN.NIVEL_MAX, m[sig] + 1) }) : null; $('#ficha-txt').innerHTML = `<div><h2>${p.nombre}</h2><b>${p.vehiculo}</b></div>${barras(p, m, m2)}${arma(p, m)}`; };
    UI.mostrar(`<section class="pantalla"><div class="cab"><div><h2>Taller</h2><p>Las piezas quedan instaladas en el vehículo de ${p.nombre} y valen desde la siguiente salida.</p></div><span class="billetera">${CN.soles(CN.datos.dinero)}</span></div>
      <div class="taller"><div class="ficha"><div class="giro"><canvas id="giro"></canvas></div><div class="txt" id="ficha-txt"></div></div>
      <div class="piezas">${CN.MEJORAS.map(pieza).join('')}</div></div>
      <div class="pie">${o.libre ? '<button class="b" data-a="volver">Volver</button><button class="b chico" data-a="otro">Cambiar de piloto</button>' : `<button class="b" data-a="salir">Dejar el campeonato</button><i class="sep"></i><button class="b fuerte" data-a="seguir">${o.siguiente}</button>`}</div></section>`,
    Object.assign({}, acc, { enfocar: (b) => ficha(b.dataset.v) }), o.foco ? `[data-v="${o.foco}"]:not([disabled])` : null);
    if (!capa.contains(document.activeElement)) { const f = $('.pieza .b:not([disabled])', capa) || $('.pie .fuerte', capa) || $('.pie .b', capa); if (f) f.focus({ preventScroll: true }); }
    if (!$('#ficha-txt').firstChild) ficha();
    UI.vistaPrevia($('#giro'), id);
  };

  const quien = (id) => `<img src="${CN.img(id)}" width="80" height="80" alt="">${CN.piloto(id).nombre}`;
  UI.resultados = (r, acc) => {
    const cab = r.batalla ? '<th>Piloto</th><th class="n">Bajas</th><th class="n">Estado</th>' : '<th>Piloto</th><th class="n">Tiempo</th><th class="n ocultar">Bajas</th>' + (r.puntos ? '<th class="n">Puntos</th>' : '');
    UI.mostrar(`<section class="pantalla"><div class="cab"><div><h2>${r.titulo}</h2><p>${r.sub}</p></div><span class="billetera">${CN.soles(CN.datos.dinero)}</span></div>
      <div class="res"><table><thead><tr><th>Lugar</th>${cab}</tr></thead><tbody>${r.filas.map((f, i) => `<tr class="${f.yo ? 'yo' : ''}"><td>${i + 1}º</td><td>${quien(f.id)}</td>${r.batalla ? `<td class="n">${f.bajas}</td><td class="n">${f.vivo ? 'En pie' : 'Eliminado'}</td>` : `<td class="n">${f.tiempo ? CN.tiempo(f.tiempo) : 'No llegó'}</td><td class="n ocultar">${f.bajas}</td>${r.puntos ? `<td class="n">+${CN.PUNTOS[i]}</td>` : ''}`}</tr>`).join('')}</tbody></table>
      <div class="cobro"><h3>Lo que ganaste</h3>${r.cobro.map(([t, n]) => `<div><span>${t}</span><b class="n">${CN.soles(n)}</b></div>`).join('')}<div class="tot"><span>Total</span><span class="n">${CN.soles(r.total)}</span></div>${r.marca ? `<p>${r.marca}</p>` : ''}</div></div>
      <div class="pie">${r.botones}</div></section>`, acc);
  };
  UI.tabla = (r, acc) => {
    UI.mostrar(`<section class="pantalla"><div class="cab"><div><h2>${r.titulo}</h2><p>${r.sub}</p></div><span class="billetera">${CN.soles(CN.datos.dinero)}</span></div>
      <table><thead><tr><th>Lugar</th><th>Piloto</th>${r.pistas.map((n) => `<th class="n ocultar">${n}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>
      ${r.filas.map((f, i) => `<tr class="${f.yo ? 'yo' : ''}"><td>${i + 1}º</td><td>${quien(f.id)}</td>${r.pistas.map((_, k) => `<td class="n ocultar">${f.det[k] === undefined ? '' : f.det[k]}</td>`).join('')}<td class="n">${f.total}</td></tr>`).join('')}</tbody></table>
      <div class="pie">${r.botones}</div></section>`, acc);
  };
  UI.pausa = (acc) => UI.mostrar(`<section class="velo"><div class="ventana"><h2>Pausa</h2>${UI.teclas()}<button class="b fuerte" data-a="seguir" data-foco>Seguir</button><button class="b" data-a="reiniciar">Reiniciar</button><button class="b" data-a="sonido">${sonido()}</button><button class="b" data-a="salir">Salir al menú</button></div></section>`, acc);
  /** Presentación previa a la partida: tu piloto contra los demás. */
  UI.cargando = (n, yo, solo) => UI.mostrar(`<section class="carga"><h2>${n}</h2><div class="duelo"><figure class="yo"><img src="${CN.img(yo)}" width="720" height="720" alt=""><figcaption>${CN.piloto(yo).nombre}</figcaption></figure>${solo ? '' : `<div class="rivales">${CN.PILOTOS.filter((p) => p.id !== yo).map((p) => `<figure><img src="${CN.img(p.id)}" width="720" height="720" alt=""><figcaption>${p.nombre}</figcaption></figure>`).join('')}</div>`}</div><i></i></section>`);

  /* ---------- HUD ---------- */
  const el = {}; for (const k of ['pos', 'vuelta', 'reloj', 'tabla', 'mapa', 'vida', 'vidatxt', 'arma', 'cargas', 'efectos', 'dinero', 'mejoras', 'aviso']) el[k] = $('#h-' + k);
  const prev = {};
  /** Solo toca el DOM cuando el valor cambia: evita recalcular estilos en cada cuadro. */
  const pon = (k, v, html) => { if (prev[k] === v) return; prev[k] = v; if (html) el[k].innerHTML = v; else el[k].textContent = v; };
  let fondoMapa = null;
  UI.hud = (si) => { $('#hud').hidden = !si; $('#tactiles').hidden = !si || !CN.entrada.tactil; };
  UI.prepararHud = (s) => {
    for (const k in prev) delete prev[k];
    const j = s.jugador, m = j.niveles; el.arma.textContent = j.arma.nombre; $('#h-cara').src = CN.img(j.p.id);
    el.mejoras.textContent = `Motor ${m.motor}, neumáticos ${m.llantas}, armadura ${m.blindaje}, arma ${m.arma}`;
    const c = fondoMapa = CN.lienzo(300, 200), g = c.getContext('2d'), P = s.pista;
    g.translate(150, 100);
    if (P.arena) { const e = 118 / ((P.x1 - P.x0 + P.y1 - P.y0) / 2 * 32); g.scale(e, e); CN.iso.suelo(g); g.translate(-(P.x0 + P.x1) / 2, -(P.y0 + P.y1) / 2); g.fillStyle = 'rgba(42,17,64,.85)'; g.fillRect(P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0); g.lineWidth = 0.6; g.strokeStyle = '#fff1d6'; g.strokeRect(P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0); g.fillStyle = '#fff1d6'; for (const o of P.solidos) { g.beginPath(); g.arc(o.x, o.y, o.r, 0, 7); g.fill(); } }
    else { g.scale(0.082, 0.082); CN.iso.suelo(g); g.translate(-33, -33); g.lineJoin = 'round'; g.lineWidth = 7.5; g.strokeStyle = '#2a1140'; g.stroke(P.eje); g.lineWidth = 4.2; g.strokeStyle = '#fff1d6'; g.stroke(P.eje); g.fillStyle = '#f0386b'; g.beginPath(); g.arc(P.pts[0].x, P.pts[0].y, 3.2, 0, 7); g.fill(); }
    fondoMapa.m = g.getTransform();
  };
  UI.actualizarHud = (s) => {
    const j = s.jugador;
    pon('pos', j.puesto + 'º');
    pon('vuelta', s.batalla ? 'Quedan ' + s.autos.filter((a) => !a.muerto).length : 'Vuelta ' + CN.clamp(j.vuelta, 1, s.vueltas) + ' de ' + s.vueltas);
    pon('reloj', s.batalla ? CN.tiempo(Math.max(0, 90 - s.reloj)).slice(0, -3) : CN.tiempo(j.fin && j.tiempo ? j.tiempo : s.reloj).slice(0, -1));
    pon('tabla', s.tabla.map((a) => `<li class="${a.humano ? 'yo' : ''} ${a.muerto ? 'no' : ''}" style="--c:${a.p.color}"><i></i>${a.puesto} ${a.p.nombre}</li>`).join(''), true);
    const f = CN.clamp(j.vida / j.vidaMax, 0, 1), w = Math.round(f * 100);
    if (prev.w !== w) { prev.w = w; el.vida.style.width = w + '%'; el.vida.style.background = f > 0.5 ? '#7be04b' : f > 0.25 ? '#ffc12e' : '#ff4f5e'; }
    pon('vidatxt', 'Armadura ' + Math.max(0, Math.ceil(j.vida)) + ' / ' + Math.round(j.vidaMax));
    pon('cargas', Array.from({ length: j.st.cargas }, (_, i) => `<i class="${i < j.cargas ? 'si' : ''}"></i>`).join(''), true);
    const E = [['turbo', 'Turbo', '#ffc12e'], ['escudo', 'Invulnerable', '#4de3ff'], ['lento', 'Lento', '#b9a6d6'], ['hielo', 'Congelado', '#c9fbff'], ['cepo', 'Atrapado', '#d8e0e8']];
    pon('efectos', E.filter(([k]) => j.ef[k] > 0.05).map(([k, n, c]) => `<span style="--c:${c}">${n} ${j.ef[k].toFixed(1)}</span>`).join(''), true);
    pon('dinero', CN.soles(CN.datos.dinero + j.ganado));
    pon('aviso', s.avisos.length ? s.avisos[0].t : '');
    // Minimapa
    const g = el.mapa.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 300, 200); g.drawImage(fondoMapa, 0, 0);
    for (const a of s.tabla.slice().reverse()) if (!a.muerto) {
      const p = fondoMapa.m.transformPoint(new DOMPoint(a.x, a.y)); g.beginPath(); g.arc(p.x, p.y, a.humano ? 10 : 6.5, 0, 7); g.fillStyle = a.p.color; g.fill(); g.lineWidth = a.humano ? 4 : 2.5; g.strokeStyle = a.humano ? '#fff' : '#1a0a29'; g.stroke();
    }
  };
})(window.CN);
