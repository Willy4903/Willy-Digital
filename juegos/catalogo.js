/* Catálogo de juegos. Para sumar uno: agrega un objeto y su imagen (800x500) en juegos/img/.
 * El orden de la lista es el orden en pantalla. */
window.JUEGOS = [
  {
    id: 'bastion', nombre: 'Bastión Blindado', genero: 'Arcade', url: '../bastion-blindado/',
    imagen: 'img/bastion.webp', equipos: ['PC', 'Celular'], jugadores: '1 o 2',
    texto: 'Tanques: defiende la baliza en 35 fases, con editor de mapas.',
  },
  {
    id: 'garua', nombre: 'Garúa', genero: 'Acción', url: '../garua/',
    imagen: 'img/garua.webp', equipos: ['PC', 'Celular'], jugadores: '1',
    texto: 'Espionaje en primera persona, con sigilo o combate. Pensado para iPhone en horizontal.',
  },
  {
    id: 'salar-rojo', nombre: 'Salar Rojo', genero: 'Acción', url: '../demo-taller-ia/salar-rojo/',
    imagen: '../img/salar-rojo.webp', equipos: ['PC', 'Celular'], jugadores: '1',
    texto: 'Disparos en tercera persona con coberturas, tres zonas y un jefe final.',
  },
  {
    id: 'curva-brava', nombre: 'Curva Brava', genero: 'Carreras', url: 'https://willy4903.github.io/curva-brava/',
    imagen: 'img/curva-brava.webp', equipos: ['PC', 'Celular'], jugadores: '1',
    texto: 'Carreras en 3D contra nueve rivales en Perú, Brasil, Italia, Islandia, Japón y Namibia. Tres autos, turbo, recarga de combustible y campeonato. Se instala en el celular y funciona sin internet.',
  },
  {
    id: 'marea-de-oxido', nombre: 'Marea de Óxido', genero: 'Acción', url: 'marea-de-oxido/',
    imagen: 'img/marea-de-oxido.webp', equipos: ['PC', 'Celular'], jugadores: '1',
    texto: 'Acción y plataformas con robots que abordas o abandonas a pie. Tres mundos, tres jefes y mini mapa.',
  },
  {
    id: 'chasqui-nitro', nombre: 'Chasqui Nitro', genero: 'Carreras', url: 'chasqui-nitro/',
    imagen: 'img/chasqui-nitro.webp', equipos: ['PC', 'Celular'], jugadores: '1',
    texto: 'Carreras y combate en vista isométrica: seis pilotos armados, cuatro pistas, batalla, taller de mejoras y tres dificultades.',
  },
  {
    id: 'golazo-27', nombre: 'Golazo 27', genero: 'Fútbol', url: 'https://willy4903.github.io/demo-taller-ia/golazo/',
    imagen: 'img/golazo-27.webp', equipos: ['PC', 'Celular'], jugadores: '1',
    texto: 'Fútbol en 3D con 62 selecciones y 114 clubes: Mundial, Copa América, Libertadores, liga peruana y más. Cinco dificultades, penales y editor de jugadores. Pensado para iPhone.',
  },
  {
    id: 'memoria', nombre: 'Juego de Memoria', genero: 'Memoria', url: 'memoria/',
    imagen: 'img/memoria.webp', equipos: ['PC', 'Celular'], jugadores: '1',
    texto: 'Encuentra las parejas de cartas.',
  },
];
