// Mapas originales. Cada mundo se arma con funciones cortas sobre una cuadrícula de 32 px.
// Tipos: 0 aire, 1 roca, 2 rompible, 3 peligro líquido, 4 plataforma de una vía, 5 compuerta.
const T = 32, FILAS = 20;

function crearMapa(ancho, armar) {
  const m = { ancho, celdas: new Uint8Array(ancho * FILAS), enemigos: [], maquinas: [], postas: [], palancas: [], compuertas: {}, corrientes: [], chorros: [], jefe: null, faro: 0 };
  const rect = (x0, x1, y0, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m.celdas[y * ancho + x] = t; };
  const piso = (x) => { for (let y = 1; y < FILAS; y++) if ([1, 2].includes(m.celdas[y * ancho + x]) && !m.celdas[(y - 1) * ancho + x]) return y; return 15; };
  armar({
    suelo: (x0, x1, y) => rect(x0, x1, y, FILAS - 1, 1),
    foso: (x0, x1) => { rect(x0, x1, 0, 17, 0); rect(x0, x1, 18, 18, 3); rect(x0, x1, 19, 19, 1); },
    roca: (x0, x1, y0, y1) => rect(x0, x1, y0, y1, 1),
    fragil: (x0, x1, y0, y1) => rect(x0, x1, y0, y1, 2),
    tabla: (x0, x1, y) => rect(x0, x1, y, y, 4),
    // Pozo de una celda de ancho: solo cabe el piloto. Al fondo está la palanca de la compuerta.
    pozo: (x, y, largo, id) => { rect(x, x, y, y + 2, 0); rect(x, x + largo, y + 2, y + 2, 0); m.palancas.push({ x: (x + largo + .5) * T, y: (y + 3) * T, id, on: false }); },
    compuerta: (x, y1, id) => { rect(x, x, 0, y1, 5); m.compuertas[id] = { x, y1 }; },
    enemigo: (tipo, x, y, extra) => m.enemigos.push({ tipo, x: (x + .5) * T, y: (y ?? piso(x)) * T, extra }),
    maquina: (tipo, x) => m.maquinas.push({ tipo, x: (x + .5) * T, y: piso(x) * T }),
    posta: (x) => m.postas.push({ x: (x + .5) * T, y: piso(x) * T, on: false }),
    corriente: (x0, x1, y0, y1) => m.corrientes.push({ x0: x0 * T, x1: (x1 + 1) * T, y0: y0 * T, y1: (y1 + 1) * T }),
    chorro: (x, fase) => m.chorros.push({ x: (x + .5) * T, y: piso(x) * T, fase }),
    jefe: (x0, x1, tipo) => { m.jefe = { x0: x0 * T, x1: x1 * T, tipo, y: piso(x0 + 6) * T }; m.faro = (x1 - 2) * T; },
  });
  rect(0, 0, 0, FILAS - 1, 1); rect(ancho - 1, ancho - 1, 0, FILAS - 1, 1);
  return m;
}

const MUNDOS = [
  { nombre: 'Salinas rotas', nota: 'Cascos varados al atardecer', color: '#ffb36b', jefe: 'La Draga',
    inicio: 'Acércate a la máquina y súbete. El faro está al este.',
    armar: () => crearMapa(172, (n) => {
      n.suelo(0, 17, 15); n.maquina('yunque', 9);
      n.suelo(18, 25, 14); n.enemigo('cangrejo', 21); n.enemigo('cangrejo', 24);
      n.suelo(26, 33, 12); n.enemigo('boya', 32, 8);
      n.foso(34, 38); n.tabla(35, 37, 13);
      n.suelo(39, 69, 13); n.tabla(43, 48, 10); n.enemigo('cangrejo', 44); n.enemigo('boya', 47, 6);
      n.roca(55, 58, 0, 8); n.fragil(56, 57, 9, 12);
      n.posta(60); n.maquina('garza', 63); n.enemigo('mortero', 68);
      n.foso(70, 84); n.tabla(72, 74, 12); n.tabla(77, 79, 10); n.tabla(81, 83, 12); n.enemigo('boya', 78, 6);
      n.suelo(85, 104, 13); n.enemigo('cangrejo', 89); n.compuerta(101, 12, 'a'); n.pozo(94, 13, 4, 'a');
      n.suelo(105, 127, 14); n.enemigo('poseida', 112, null, 'topo'); n.enemigo('boya', 118, 8); n.tabla(116, 120, 11); n.enemigo('cangrejo', 123); n.enemigo('cangrejo', 126);
      n.suelo(128, 133, 12); n.enemigo('mortero', 131);
      n.suelo(134, 140, 10); n.enemigo('boya', 137, 5);
      n.suelo(141, 171, 14); n.posta(142); n.maquina('yunque', 144); n.tabla(153, 156, 11); n.tabla(161, 164, 11);
      n.jefe(148, 170, 0);
    }) },
  { nombre: 'Bosque de antenas', nota: 'Señales vivas en la noche', color: '#6fe3e0', jefe: 'La Repetidora',
    inicio: 'Las corrientes de aire te elevan. Mantén el salto para aprovecharlas.',
    armar: () => crearMapa(182, (n) => {
      n.suelo(0, 16, 14); n.maquina('garza', 7); n.enemigo('cangrejo', 14);
      n.foso(17, 25); n.corriente(18, 24, 5, 17); n.tabla(20, 22, 9);
      n.suelo(26, 40, 10); n.enemigo('boya', 30, 5); n.enemigo('mortero', 36); n.enemigo('cangrejo', 39);
      n.suelo(41, 52, 14); n.tabla(43, 45, 11); n.enemigo('boya', 46, 8); n.enemigo('boya', 50, 5);
      n.posta(52);
      n.foso(53, 66); n.corriente(54, 58, 4, 17); n.corriente(62, 65, 3, 17); n.tabla(59, 61, 9);
      n.suelo(67, 88, 9); n.enemigo('poseida', 74, null, 'garza'); n.compuerta(86, 8, 'a'); n.pozo(80, 9, 4, 'a');
      n.suelo(89, 100, 13); n.maquina('topo', 91); n.enemigo('cangrejo', 97); n.enemigo('cangrejo', 99);
      n.roca(101, 108, 0, 9); n.suelo(101, 108, 13); n.fragil(102, 107, 10, 12);
      n.suelo(109, 122, 13); n.posta(110); n.enemigo('mortero', 116); n.enemigo('boya', 119, 7); n.tabla(113, 115, 10); n.tabla(117, 120, 8);
      n.foso(123, 136); n.tabla(124, 126, 12); n.corriente(127, 132, 4, 17); n.tabla(133, 135, 9); n.enemigo('boya', 129, 6);
      n.suelo(137, 148, 11); n.enemigo('poseida', 143, null, 'yunque'); n.enemigo('boya', 147, 5);
      n.suelo(149, 181, 14); n.posta(151); n.maquina('garza', 153); n.tabla(162, 165, 11); n.tabla(171, 174, 11); n.corriente(167, 169, 4, 13);
      n.jefe(157, 180, 1);
    }) },
  { nombre: 'Caldera del puerto', nota: 'Escoria, vapor y acero', color: '#ff7d4d', jefe: 'La Fragua',
    inicio: 'Cuidado con los respiraderos: silban antes de soltar vapor.',
    armar: () => crearMapa(192, (n) => {
      n.suelo(0, 20, 14); n.maquina('topo', 6); n.chorro(15, 0); n.enemigo('cangrejo', 18);
      n.suelo(21, 30, 12); n.fragil(25, 26, 8, 11); n.roca(24, 27, 0, 7); n.enemigo('mortero', 30);
      n.foso(31, 40); n.tabla(32, 34, 12); n.tabla(37, 39, 11); n.enemigo('boya', 36, 6);
      n.suelo(41, 62, 12); n.chorro(45, 0); n.chorro(49, 1.2); n.chorro(53, 2.4); n.enemigo('cangrejo', 47); n.enemigo('poseida', 58, null, 'yunque');
      n.posta(61);
      n.suelo(63, 70, 14); n.suelo(71, 76, 12); n.enemigo('mortero', 74); n.suelo(77, 82, 10); n.enemigo('boya', 80, 5); n.enemigo('cangrejo', 81);
      n.foso(83, 95); n.tabla(84, 86, 11); n.tabla(88, 90, 13); n.tabla(92, 94, 11); n.enemigo('boya', 87, 7); n.enemigo('boya', 93, 6);
      n.suelo(96, 116, 13); n.posta(97); n.maquina('garza', 99); n.compuerta(114, 12, 'a'); n.pozo(105, 13, 5, 'a'); n.chorro(103, .8); n.enemigo('cangrejo', 111);
      n.suelo(117, 136, 13); n.roca(121, 132, 0, 8); n.fragil(122, 123, 9, 12); n.fragil(126, 127, 9, 12); n.fragil(130, 131, 9, 12); n.enemigo('cangrejo', 125); n.enemigo('cangrejo', 129);
      n.suelo(137, 158, 14); n.chorro(140, 0); n.enemigo('poseida', 145, null, 'topo'); n.chorro(149, 1.5); n.enemigo('mortero', 153); n.enemigo('boya', 156, 7);
      n.suelo(159, 191, 14); n.posta(160); n.maquina('yunque', 163); n.tabla(171, 174, 11); n.tabla(181, 184, 11);
      n.jefe(167, 190, 2);
    }) },
];
