// Todo el sonido se genera en el momento: no hay archivos de audio.
const Sonido = (() => {
  let ac, salida, ruido, reloj, compas = 0, proximo = 0, mundo = 0, tenso = false;
  const ESCALAS = [[0, 3, 5, 7, 10], [0, 2, 3, 7, 9], [0, 1, 5, 7, 8]], RAIZ = [110, 98, 82.4], PASO = [.17, .19, .15];
  const FRASES = [[0, 2, 4, 2, 3, 1, 4, 3], [4, 0, 2, 0, 3, 0, 1, 2], [0, 0, 3, 1, 0, 4, 1, 0]];

  function iniciar() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      salida = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .55; salida.connect(g).connect(ac.destination);
      ruido = ac.createBuffer(1, ac.sampleRate * .6, ac.sampleRate);
      const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    ac.resume().catch(() => {});
  }
  function tono(t, f0, f1, dur, vol, tipo = 'square') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g).connect(salida); o.start(t); o.stop(t + dur + .02);
  }
  function soplo(t, dur, vol, f0, f1 = f0, tipo = 'lowpass') {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = ruido; f.type = tipo; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f).connect(g).connect(salida); s.start(t); s.stop(t + dur + .02);
  }
  const EFECTOS = {
    canon: (t) => { tono(t, 190, 45, .22, .3, 'triangle'); soplo(t, .16, .22, 1800, 300); },
    rafaga: (t) => tono(t, 880, 330, .07, .07),
    remache: (t) => { tono(t, 420, 180, .08, .09); },
    pistola: (t) => tono(t, 1200, 500, .08, .07, 'triangle'),
    taladro: (t) => soplo(t, .09, .1, 900, 1500, 'bandpass'),
    salto: (t) => tono(t, 180, 380, .13, .1, 'triangle'),
    golpe: (t) => { tono(t, 240, 70, .15, .2, 'sawtooth'); soplo(t, .1, .15, 1200, 300); },
    impacto: (t) => soplo(t, .05, .1, 3000, 1200, 'highpass'),
    boom: (t) => { soplo(t, .5, .4, 1400, 70); tono(t, 110, 28, .4, .3, 'sine'); },
    abordar: (t) => [0, .07, .14].forEach((d, i) => tono(t + d, 260 * 1.25 ** i, 270 * 1.25 ** i, .1, .1)),
    bateria: (t) => [0, .06].forEach((d, i) => tono(t + d, 620 + i * 310, 640 + i * 310, .1, .09, 'triangle')),
    posta: (t) => [0, .1, .2, .3].forEach((d, i) => tono(t + d, [392, 494, 587, 784][i], [392, 494, 587, 784][i], .25, .1, 'triangle')),
    faro: (t) => [0, .15, .3, .45, .7].forEach((d, i) => tono(t + d, [262, 330, 392, 523, 784][i], [262, 330, 392, 523, 784][i], .6, .13, 'triangle')),
  };
  const ultimo = {};
  function efecto(nombre) {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime; if (t - (ultimo[nombre] ?? -1) < .04) return; ultimo[nombre] = t; EFECTOS[nombre](t);
  }
  function programar() {
    if (!ac || ac.state !== 'running') return;
    if (proximo < ac.currentTime) proximo = ac.currentTime + .05;
    while (proximo < ac.currentTime + .35) {
      const e = ESCALAS[mundo], r = RAIZ[mundo], k = compas % 8, vuelta = Math.floor(compas / 16) % 4, sube = [0, 0, 3, 1][vuelta];
      const nota = (g, oct) => r * 2 ** (oct + e[((g % 5) + 5) % 5] / 12);
      if (k % 4 === 0) { tono(proximo, 120, 38, .14, .22, 'sine'); }
      if (k % 2 === 0) tono(proximo, nota(sube, 0), nota(sube, 0) * .99, .2, .1, 'sawtooth');
      if (k % 4 === 2) soplo(proximo, .08, .06, 5000, 2500, 'highpass');
      if (tenso || k % 2 === 0 || vuelta > 1) tono(proximo, nota(FRASES[mundo][k] + sube, tenso ? 3 : 2), nota(FRASES[mundo][k] + sube, tenso ? 3 : 2), .16, .035, 'square');
      proximo += PASO[mundo] * (tenso ? .85 : 1); compas++;
    }
  }
  return {
    iniciar, efecto,
    musica(i) { mundo = i; tenso = false; compas = 0; clearInterval(reloj); reloj = setInterval(programar, 100); },
    tension(v) { tenso = v; },
    callar() { clearInterval(reloj); reloj = 0; },
    pausar(v) { if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {}); },
  };
})();
