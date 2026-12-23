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
    id: 'memoria', nombre: 'Juego de Memoria', genero: 'Memoria', url: 'memoria/',
    imagen: 'img/memoria.webp', equipos: ['PC', 'Celular'], jugadores: '1',
    texto: 'Encuentra las parejas de cartas.',
  },
];
