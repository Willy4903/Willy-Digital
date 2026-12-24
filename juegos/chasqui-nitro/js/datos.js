/* =====================================================================
 * datos.js · Pilotos, mejoras, premios y pistas (todo lo que se balancea)
 * ===================================================================== */
'use strict';
(function (CN) {
  /* ---------- Pilotos ----------
   * Estadísticas de 1 a 10; CN.calcularStats las traduce a unidades físicas. */
  CN.PILOTOS = [
    { id: 'killa', nombre: 'Killa', bando: 'chasqui', color: '#ff7a2f', vehiculo: 'Triciclo Media Luna',
      vel: 8, ace: 6, man: 8, arm: 4, masa: 1.0, arma: 'dardo',
      bio: 'Zorra andina y mercenaria. La emboscaron una vez; de esa banda no queda nadie que lo cuente.' },
    { id: 'rumi', nombre: 'Rumi', bando: 'chasqui', color: '#5fae4b', vehiculo: 'Seis Ruedas Apacheta',
      vel: 7, ace: 6, man: 6, arm: 9, masa: 1.7, arma: 'sismo',
      bio: 'Oso de anteojos y arriero de guerra. Nadie le ha cerrado el paso dos veces.' },
    { id: 'wayra', nombre: 'Wayra', bando: 'chasqui', color: '#17b8c9', vehiculo: 'Deslizador Q’enti',
      vel: 10, ace: 8, man: 4, arm: 4, masa: 0.75, arma: 'escarcha',
      bio: 'Colibrí cazador. Ataca antes de que lo oigas y congela lo que toca.' },
    { id: 'grillete', nombre: 'Grillete', bando: 'herrumbre', color: '#8d9aa8', vehiculo: 'Furgón Celda 9',
      vel: 8, ace: 5, man: 6, arm: 9, masa: 1.6, arma: 'cepo',
      bio: 'Carcelero de hierro del Consorcio. Las llaves que lleva al cuello ya no abren ninguna celda.' },
    { id: 'fumarola', nombre: 'Fumarola', bando: 'herrumbre', color: '#c8643a', vehiculo: 'Caldera Rodante',
      vel: 7, ace: 8, man: 6, arm: 6, masa: 1.2, arma: 'hollin',
      bio: 'Una caldera que aprendió a odiar. Trabaja para el Consorcio porque le dejan quemar cosas.' },
    { id: 'ohm', nombre: 'Baronesa Ohm', bando: 'herrumbre', color: '#8c4fd6', vehiculo: 'Limusina Tesla-3000V',
      vel: 9, ace: 6, man: 6, arm: 5, masa: 1.25, arma: 'arco',
      bio: 'Autómata de porcelana, dueña del Consorcio Herrumbre y de casi todos los enchufes de la costa.' },
  ];
  /* Retratos: `cara` es el centro del rostro y el radio del recorte, en fracciones de la imagen. */
  CN.VERSION = 6;
  CN.img = (id) => 'img/' + id + '.webp?v=' + CN.VERSION;
  const CARA = { killa: [0.62, 0.36, 0.3], rumi: [0.41, 0.36, 0.31], wayra: [0.42, 0.31, 0.32], grillete: [0.57, 0.24, 0.24], fumarola: [0.44, 0.37, 0.32], ohm: [0.58, 0.54, 0.28] };
  CN.CARAS = {};                                // recortes redondos listos para dibujar en pista
  for (const p of CN.PILOTOS) {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d'), [x, y, r] = CARA[p.id], n = im.naturalWidth; c.width = c.height = 128;
      g.beginPath(); g.arc(64, 64, 58, 0, 7); g.save(); g.clip(); g.drawImage(im, (x - r) * n, (y - r) * n, 2 * r * n, 2 * r * n, 4, 4, 120, 120); g.restore();
      g.lineWidth = 9; g.strokeStyle = '#1a0a29'; g.stroke(); g.lineWidth = 5; g.strokeStyle = p.color; g.stroke(); CN.CARAS[p.id] = c;
    };
    im.src = CN.img(p.id);
  }
  /* Vehículos: hojas de 48 ángulos renderizadas en 3D (8 x 6 cuadros de 192 px, 3 casillas por cuadro).
   * Mientras una hoja no ha cargado, la pista usa el modelo simple de sprites.js. */
  CN.HOJAS = {};
  CN.HOJA = { ang: 48, cols: 8, lado: 192, px: 3 * 64 / Math.SQRT2 * 1.2, base: 0.6 };
  for (const p of CN.PILOTOS) { const im = new Image(); im.onload = () => { CN.HOJAS[p.id] = im; }; im.src = 'img/v-' + p.id + '.webp?v=' + CN.VERSION; }
  CN.imgAuto = (id) => 'img/g-' + id + '.webp?v=' + CN.VERSION;
  CN.piloto = (id) => CN.PILOTOS.find((p) => p.id === id);
  CN.BANDOS = { chasqui: 'Los Chasquis', herrumbre: 'Consorcio Herrumbre' };

  /* ---------- Armas especiales: una por piloto, cada una con lógica propia ---------- */
  CN.ARMAS = {
    dardo:    { nombre: 'Dardo de eclipse', tipo: 'Proyectil teledirigido', dano: 22, espera: 0.8, texto: 'Persigue al rival que tengas delante.' },
    sismo:    { nombre: 'Sismo', tipo: 'Área', dano: 19, espera: 1.4, texto: 'Onda que daña y empuja a todos los que estén cerca.' },
    escarcha: { nombre: 'Plumas de escarcha', tipo: 'Congelación', dano: 11, espera: 0.9, texto: 'Abanico de tres plumas que congela 1.4 s.' },
    cepo:     { nombre: 'Cepo', tipo: 'Trampa', dano: 27, espera: 0.8, texto: 'Queda en la pista e inmoviliza a quien lo pise.' },
    hollin:   { nombre: 'Nube de hollín', tipo: 'Ralentización', dano: 13, espera: 1.0, texto: 'Humo que frena y quema a quien lo atraviese.' },
    arco:     { nombre: 'Arco voltaico', tipo: 'Cadena', dano: 17, espera: 1.3, texto: 'Rayo que salta hasta entre tres rivales.' },
  };
  CN.CARGAS_BASE = 3;

  /* ---------- Mejoras (taller) ---------- */
  CN.MEJORAS = [
    { id: 'motor', nombre: 'Motor', texto: '+4% velocidad y +9% aceleración por nivel' },
    { id: 'llantas', nombre: 'Neumáticos', texto: '+13% agarre y +5% giro por nivel; pierde menos fuera de pista' },
    { id: 'blindaje', nombre: 'Armadura', texto: '+20% de vida por nivel' },
    { id: 'arma', nombre: 'Arma', texto: '+18% de daño y +1 carga por nivel' },
  ];
  CN.PRECIOS = [400, 900, 1600];           // costo de los niveles 1, 2 y 3
  CN.NIVEL_MAX = CN.PRECIOS.length;

  /** Convierte estadísticas 1..10 + mejoras en parámetros físicos (casillas y segundos). */
  CN.calcularStats = (p, m) => {
    m = m || {};
    const mo = m.motor || 0, ll = m.llantas || 0, bl = m.blindaje || 0, ar = m.arma || 0;
    return {
      vmax: (9.3 + p.vel * 0.2) * (1 + 0.04 * mo),
      acel: (5.2 + p.ace * 0.55) * (1 + 0.09 * mo),
      agarre: (2.6 + p.man * 0.55) * (1 + 0.13 * ll),
      giro: (2.55 + p.man * 0.085) * (1 + 0.05 * ll),
      fuera: 0.5 + 0.06 * ll,              // fracción de vmax fuera de pista
      vida: (70 + p.arm * 8) * (1 + 0.2 * bl),
      dano: 1 + 0.18 * ar,
      cargas: CN.CARGAS_BASE + Math.floor(ar + 0.001),
      masa: p.masa,
    };
  };

  /* ---------- Economía y puntaje ---------- */
  CN.PREMIO = [1200, 800, 550, 350, 200, 100];
  CN.PUNTOS = [10, 7, 5, 3, 2, 1];
  CN.PAGO_BAJA = 100;                       // por eliminar a un rival
  CN.PAGO_IMPACTO = 5;                      // por cada impacto que entra
  CN.PREMIO_FINAL = [3000, 1800, 1000, 0, 0, 0];
  CN.FACTOR_MODO = { campeonato: 1, batalla: 0.8, practica: 0.4 };
  CN.DIFICULTAD = {
    // vel y punteria: ritmo y frecuencia de disparo de los rivales. nivel: cuánto siguen tus mejoras.
    // extra: mejoras con las que ya empiezan. golpe: daño que te hacen. pago: multiplica premios por puesto y por eliminación.
    facil: { nombre: 'Básico', vel: 0.88, nivel: 0, extra: 0, punteria: 0.5, golpe: 0.6, pago: 0.8, texto: 'Rivales lentos y sin mejoras. Premios al 80%.' },
    normal: { nombre: 'Medio', vel: 0.965, nivel: 1, extra: 0, punteria: 0.8, golpe: 1, pago: 1, texto: 'Rivales parejos que mejoran contigo. Premios completos.' },
    dificil: { nombre: 'Difícil', vel: 1.03, nivel: 1.4, extra: 0.6, punteria: 1, golpe: 1.25, pago: 1.4, texto: 'Rivales rápidos, con mejoras y buena puntería. Premios al 140%.' },
  };

  /* ---------- Ítems de las cajas "?" ---------- */
  CN.ITEMS = {
    turbo:  { nombre: '¡Turbo!', color: '#ffc12e', peso: 30 },
    escudo: { nombre: 'Invulnerable', color: '#4de3ff', peso: 22 },
    dinero: { nombre: 'Dinero', color: '#7be04b', peso: 24 },
    rayo:   { nombre: 'Granizada a los rivales', color: '#ff4f7b', peso: 14 },
    vida:   { nombre: 'Reparación', color: '#ff9ad0', peso: 16 },
  };

  /* ---------- Pistas ----------
   * ruta: vértices [x, y, radio] de una poligonal cerrada; las esquinas se
   *       redondean con arcos, así el radio mínimo de curva queda garantizado.
   * Elementos: [posición 0..1 a lo largo de la vuelta, desvío lateral].
   * caida: lo que hay fuera de las islas (agua, metal fundido); null = muro. */
  CN.PISTAS = [
    {
      id: 'ciudad', nombre: 'Avenida Neón', tema: 'ciudad', tipo: 'Ciudad', vueltas: 3, ancho: 2.5, margen: 0.9, semilla: 11, salida: 0.055,
      texto: 'Esquinas cerradas entre edificios. Ideal para lanzar trampas.',
      ruta: [[8, 8, 5], [36, 8, 5], [36, 23, 5], [57, 23, 6], [57, 57, 6], [35, 57, 5], [35, 39, 5], [21, 39, 5], [21, 57, 5], [8, 57, 5]],
      turbos: [[0.1, 1], [0.3, -1], [0.41, 0], [0.62, 1], [0.92, 0]],
      rampas: [[0.36, 0]],
      items: [[0.15, [-1.3, 0, 1.3]], [0.34, [-1, 1]], [0.52, [-1.3, 0, 1.3]], [0.74, [-1, 1]], [0.88, [-1.3, 0, 1.3]]],
      obstaculos: [['cono', 0.2, 0.9], ['cono', 0.205, 1.6], ['cono', 0.44, -1.2], ['cono', 0.57, 0.4], ['cono', 0.575, 1.1], ['aceite', 0.27, 0.6], ['aceite', 0.68, -0.8], ['bloque', 0.8, 0.2], ['cono', 0.95, -1.5]],
      moviles: [[0.47, 3.2]],
    },
    {
      id: 'islas', nombre: 'Islas de Totora', tema: 'islas', tipo: 'Islas', vueltas: 3, ancho: 2.7, margen: 1.8, semilla: 23, salida: 0.03,
      texto: 'Puentes flotantes sin barandas. Si caes al lago, pierdes tiempo y vida.', caida: 'agua',
      ruta: [[9, 15, 7], [23, 7, 7], [38, 13, 8], [55, 8, 7], [59, 27, 8], [43, 34, 8], [53, 52, 8], [36, 60, 8], [24, 44, 8], [8, 50, 8]],
      islas: [[14, 13, 9.5], [55, 16, 9.5], [46, 35, 8.5], [45, 56, 10], [13, 46, 10], [34, 11, 5]],
      turbos: [[0.12, 0], [0.31, 0], [0.5, 0], [0.72, 0], [0.93, 0]],
      rampas: [[0.2, 0], [0.79, 0]],
      items: [[0.09, [-1.4, 0, 1.4]], [0.28, [-1.2, 1.2]], [0.46, [-1.4, 0, 1.4]], [0.64, [-1.2, 1.2]], [0.88, [-1.4, 0, 1.4]]],
      obstaculos: [['cono', 0.16, 1.2], ['cono', 0.37, -1], ['aceite', 0.42, 0.8], ['cono', 0.55, 0.3], ['cono', 0.67, 1.3], ['aceite', 0.7, -1.2], ['cono', 0.85, -0.6], ['bloque', 0.96, 1.7]],
      moviles: [[0.6, 2.4]],
    },
    {
      id: 'circuito', nombre: 'Circuito de los Geoglifos', tema: 'circuito', tipo: 'Circuito', vueltas: 3, ancho: 2.9, margen: 2.2, semilla: 37, salida: 0.07,
      texto: 'Asfalto ancho en pleno desierto. Aquí manda la velocidad punta.',
      ruta: [[7, 34, 7], [7, 9, 6], [26, 7, 6], [28, 23, 5.5], [43, 23, 5.5], [44, 7, 6], [60, 9, 6], [59, 38, 7], [43, 40, 5.5], [44, 57, 6], [27, 59, 7], [22, 38, 6]],
      turbos: [[0.03, -1], [0.17, 1], [0.38, 0], [0.5, -1], [0.56, 1], [0.84, 0]],
      rampas: [[0.53, 0]],
      items: [[0.12, [-1.6, 0, 1.6]], [0.27, [-1.3, 1.3]], [0.47, [-1.6, 0, 1.6]], [0.66, [-1.3, 1.3]], [0.8, [-1.6, 0, 1.6]]],
      obstaculos: [['cono', 0.22, 1.5], ['cono', 0.225, 0.8], ['aceite', 0.33, -0.7], ['cono', 0.44, 1.4], ['aceite', 0.6, 0.9], ['bloque', 0.7, -1.5], ['cono', 0.76, 0.2], ['cono', 0.9, -1.6]],
      moviles: [[0.42, 3.4]],
    },
    {
      id: 'socavon', nombre: 'Socavón 9', tema: 'socavon', tipo: 'Fortaleza', vueltas: 3, ancho: 2.5, margen: 1.5, semilla: 51, salida: 0.05,
      texto: 'La planta del Consorcio. Pasarelas sobre cobre fundido y vagones cruzando.', caida: 'cobre',
      ruta: [[8, 9, 5], [27, 9, 5], [30, 22, 5.5], [44, 20, 5.5], [45, 8, 5], [59, 9, 5], [58, 33, 6], [40, 35, 5.5], [41, 48, 5.5], [58, 49, 5], [57, 60, 4.5], [24, 59, 6], [25, 38, 5.5], [9, 36, 6]],
      islas: [[14, 12, 9.5], [37, 20, 8.5], [55, 14, 9], [48, 35, 9], [52, 55, 9.5], [27, 54, 9.5], [14, 34, 8.5]],
      turbos: [[0.09, 0], [0.31, 0], [0.42, 0], [0.66, 0], [0.9, 0]],
      rampas: [[0.145, 0], [0.72, 0]],
      items: [[0.12, [-1.2, 0, 1.2]], [0.27, [-1, 1]], [0.45, [-1.2, 0, 1.2]], [0.62, [-1, 1]], [0.84, [-1.2, 0, 1.2]]],
      obstaculos: [['cono', 0.2, -0.9], ['aceite', 0.24, 0.8], ['cono', 0.37, 0.5], ['bloque', 0.5, 1.4], ['aceite', 0.57, -0.7], ['cono', 0.69, 1], ['cono', 0.8, -1.2], ['cono', 0.96, 0.8]],
      moviles: [[0.52, 2.8], [0.93, 2.8]],
    },
  ];

  /* ---------- Arenas del modo Batalla: rectángulo cerrado por muros ---------- */
  CN.ARENAS = [
    {
      id: 'plaza', nombre: 'Plaza Neón', tema: 'ciudad', tipo: 'Arena', arena: [0, 0, 26, 26], semilla: 5,
      texto: 'Abierta, con cinco pilares para cubrirse.',
      bloques: [[7, 7, 1.1], [19, 7, 1.1], [7, 19, 1.1], [19, 19, 1.1], [13, 13, 1.5]],
      turbos: [[13, 5, 0], [13, 21, Math.PI], [5, 13, -Math.PI / 2], [21, 13, Math.PI / 2]],
      items: [[4, 4], [22, 4], [4, 22], [22, 22], [13, 9], [13, 17], [9, 13], [17, 13]],
      aceites: [[10, 4], [16, 22]],
    },
    {
      id: 'patio', nombre: 'Patio de Fundición', tema: 'socavon', tipo: 'Arena', arena: [0, 0, 30, 20], semilla: 9,
      texto: 'Alargada y con columnas al centro. Las trampas rinden más.',
      bloques: [[8, 10, 1.2], [15, 5, 0.9], [15, 15, 0.9], [22, 10, 1.2]],
      turbos: [[8, 4, 0], [22, 16, Math.PI], [3, 10, -Math.PI / 2], [27, 10, Math.PI / 2]],
      items: [[4, 4], [26, 4], [4, 16], [26, 16], [15, 10], [11, 7], [19, 13]],
      aceites: [[11, 14], [19, 6]],
    },
  ];
})(window.CN);
