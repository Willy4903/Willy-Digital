/* =====================================================================
 * audio.js · Sonido sintetizado con WebAudio (sin archivos)
 * ===================================================================== */
'use strict';
(function (CN) {
  let ac = null, maestro, musica, ruido, motor, motorG, sig = 0, paso = 0, reloj = 0;
  const A = CN.audio = { activo: true, enCarrera: false };

  /** Los navegadores exigen un gesto del usuario antes de emitir sonido. */
  A.iniciar = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try {
      ac = new C();
      maestro = ac.createGain(); maestro.gain.value = A.activo ? 0.5 : 0; maestro.connect(ac.destination);
      musica = ac.createGain(); musica.gain.value = 0.26; musica.connect(maestro);
      ruido = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      motor = ac.createOscillator(); motor.type = 'sawtooth'; motor.frequency.value = 50;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      motorG = ac.createGain(); motorG.gain.value = 0; motor.connect(f); f.connect(motorG); motorG.connect(maestro); motor.start();
      sig = ac.currentTime + 0.1; reloj = setInterval(secuencia, 60);
    } catch (e) { ac = null; }
  };
  A.alternar = (v) => { A.activo = v === undefined ? !A.activo : v; if (ac) maestro.gain.setTargetAtTime(A.activo ? 0.5 : 0, ac.currentTime, 0.02); return A.activo; };
  A.motor = (v, en) => { if (!ac) return; motorG.gain.setTargetAtTime(en ? 0.05 + v * 0.045 : 0, ac.currentTime, 0.08); motor.frequency.setTargetAtTime(46 + v * 105, ac.currentTime, 0.07); };

  function tono(f0, f1, t, tipo, g, cuando, dest) {
    const o = ac.createOscillator(), a = ac.createGain(), c = cuando || ac.currentTime;
    o.type = tipo; o.frequency.setValueAtTime(f0, c); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), c + t);
    a.gain.setValueAtTime(g, c); a.gain.exponentialRampToValueAtTime(0.001, c + t);
    o.connect(a); a.connect(dest || maestro); o.start(c); o.stop(c + t + 0.02);
  }
  function soplo(f0, f1, t, g, cuando, dest, tipo) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(), c = cuando || ac.currentTime;
    s.buffer = ruido; f.type = tipo || 'bandpass'; f.frequency.setValueAtTime(f0, c); f.frequency.exponentialRampToValueAtTime(f1, c + t);
    a.gain.setValueAtTime(g, c); a.gain.exponentialRampToValueAtTime(0.001, c + t);
    s.connect(f); f.connect(a); a.connect(dest || maestro); s.start(c, Math.random() * 0.5, t + 0.05);
  }
  const FX = {
    dardo: (g) => { tono(900, 240, 0.22, 'square', 0.16 * g); soplo(3000, 800, 0.2, 0.2 * g); },
    sismo: (g) => { tono(120, 34, 0.55, 'sine', 0.7 * g); soplo(500, 80, 0.5, 0.5 * g); },
    escarcha: (g) => { for (let i = 0; i < 3; i++) tono(1500 + i * 420, 2400, 0.16, 'triangle', 0.13 * g, ac.currentTime + i * 0.04); },
    cepo: (g) => { tono(300, 140, 0.1, 'square', 0.18 * g); tono(700, 500, 0.07, 'square', 0.12 * g, ac.currentTime + 0.09); },
    hollin: (g) => soplo(700, 160, 0.6, 0.5 * g),
    arco: (g) => { for (let i = 0; i < 4; i++) tono(CN.rand(500, 1900), CN.rand(80, 300), 0.08, 'sawtooth', 0.15 * g, ac.currentTime + i * 0.05); },
    choque: (g) => { soplo(900, 200, 0.14, 0.45 * g); tono(150, 60, 0.12, 'square', 0.15 * g); },
    explosion: (g) => { soplo(1200, 60, 0.7, 0.9 * g, 0, 0, 'lowpass'); tono(110, 28, 0.6, 'sine', 0.6 * g); },
    impacto: (g) => { soplo(1500, 300, 0.2, 0.5 * g); tono(220, 70, 0.18, 'square', 0.18 * g); },
    turbo: (g) => { soplo(400, 3000, 0.45, 0.35 * g); tono(180, 620, 0.4, 'sawtooth', 0.1 * g); },
    salto: (g) => tono(220, 560, 0.24, 'triangle', 0.25 * g),
    derrape: (g) => soplo(2400, 1500, 0.4, 0.22 * g),
    caida: (g) => { soplo(1600, 200, 0.55, 0.55 * g); tono(400, 70, 0.4, 'sine', 0.3 * g); },
    item: (g) => [660, 880, 1320].forEach((f, i) => tono(f, f, 0.12, 'square', 0.1 * g, ac.currentTime + i * 0.06)),
    dinero: (g) => [990, 1480].forEach((f, i) => tono(f, f, 0.14, 'square', 0.1 * g, ac.currentTime + i * 0.07)),
    vuelta: (g) => [523, 659, 784, 1046].forEach((f, i) => tono(f, f, 0.16, 'square', 0.11 * g, ac.currentTime + i * 0.08)),
    conteo: () => tono(440, 440, 0.18, 'square', 0.16), ya: () => tono(880, 880, 0.5, 'square', 0.17),
    menu: () => tono(620, 760, 0.05, 'square', 0.07), elegir: () => { tono(520, 780, 0.09, 'square', 0.1); }, no: () => tono(180, 120, 0.16, 'square', 0.12),
  };
  A.fx = (n, g) => { if (ac && A.activo && ac.state === 'running') FX[n](g === undefined ? 1 : g); };

  /* Música original: secuencia pentatónica menor en La con bombo y chajchas.
   * La melodía se genera por reglas sencillas y va cambiando cada 4 compases. */
  const ESC = [0, 3, 5, 7, 10, 12, 15], BAJO = [0, 0, -4, -2];
  let mel = [];
  function secuencia() {
    if (!ac || ac.state !== 'running') return;
    if (sig < ac.currentTime) sig = ac.currentTime + 0.05;     // la pestaña estuvo dormida
    while (sig < ac.currentTime + 0.16) {
      const k = paso % 16, comp = (paso >> 4) % 4, d = A.enCarrera ? 0.112 : 0.142;
      if (paso % 64 === 0) { let n = 3; mel = Array.from({ length: 32 }, (_, i) => { n = CN.clamp(n + ((Math.random() * 5) | 0) - 2, 0, 6); return i % 4 === 0 || Math.random() < 0.42 ? n : -1; }); }
      const raiz = 110 * Math.pow(2, BAJO[comp] / 12);
      if (k % 8 === 0 || (A.enCarrera && k === 6)) tono(130, 42, 0.16, 'sine', 0.7, sig, musica);
      if (k % 4 === 2) soplo(6500, 5000, 0.05, 0.22, sig, musica);
      if (A.enCarrera && k % 8 === 4) soplo(1900, 900, 0.1, 0.4, sig, musica);
      if (k % 2 === 0) tono(raiz * (k % 8 === 6 ? 1.5 : 1), raiz, 0.13, 'sawtooth', 0.2, sig, musica);
      const m = mel[paso % 32];
      if (m >= 0) tono(440 * Math.pow(2, ESC[m] / 12), 440 * Math.pow(2, ESC[m] / 12), 0.17, 'triangle', 0.34, sig, musica);
      sig += d; paso++;
    }
  }
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); });
})(window.CN);
