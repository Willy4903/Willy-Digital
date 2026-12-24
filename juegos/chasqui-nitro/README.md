# Chasqui Nitro

Carreras y combate en vista isométrica para el navegador. HTML, CSS y JavaScript puros, sin dependencias, y sin compilación. Pistas y sonido se generan por código en el navegador. Los vehículos son modelos 3D propios renderizados con Blender, y los retratos son imágenes de personajes originales creadas con IA en Canva; ambos están en `img/`.

Es un juego original del género de carreras isométricas con armas de los años 90. Nombre, personajes, arte, pistas y música son propios.

## Cómo ejecutarlo

Abre `index.html` con doble clic. También funciona con un servidor local:

```bash
python3 -m http.server 8000
```

y luego `http://localhost:8000`.

## Controles

| Acción | Teclado y ratón | Mando | Táctil |
|---|---|---|---|
| Acelerar | W o flecha arriba | A o RT | Automático |
| Frenar y retroceder | S o flecha abajo | B o LT | Freno |
| Girar | A y D, o flechas | Stick o cruceta | ◀ ▶ |
| Disparar | Espacio o clic | X o RB | Arma |
| Pausa | P o Esc | Start | Botón II |
| Sonido | M | | Menú de pausa |

Los menús también se recorren con flechas y Enter, o con el mando.

## Modos

- Campeonato: cuatro carreras, puntos 10-7-5-3-2-1, taller entre carreras y premio final para los tres primeros.
- Batalla: arena cerrada, sin reapariciones. A los 90 s todos empiezan a perder vida.
- Práctica: pista, vueltas (1, 3 o 5) y rivales a elección. Paga el 40% del premio.

## Dinero y dificultad

Se gana dinero por puesto (S/ 1,200 al primero y S/ 100 al sexto), por eliminar rivales (S/ 100 cada uno), por impactos (S/ 5) y en las cajas. Con eso se compra motor, neumáticos, armadura y arma en el taller.

| Dificultad | Rivales | Premios |
|---|---|---|
| Básico | Lentos, sin mejoras, con poca puntería y 60% de daño | 80% |
| Medio | Parejos, mejoran contigo | 100% |
| Difícil | Más rápidos, empiezan con mejoras, disparan más y hacen 125% de daño | 140% |

La batalla paga el 80% del premio por puesto y la práctica el 40%.

El dinero, las mejoras (por piloto) y los mejores tiempos se guardan en `localStorage`.

## Archivos

| Archivo | Contenido |
|---|---|
| `js/datos.js` | Pilotos, armas, precios, premios y pistas. Es el archivo para balancear o agregar contenido |
| `js/nucleo.js` | Proyección 2:1, sólidos con caras ocultas y sombreado, letras de bloques |
| `js/sprites.js` | Decorado, obstáculos y vehículos simples de reserva mientras cargan las hojas |
| `img/<piloto>.webp` | Retratos (720 x 720) |
| `img/v-<piloto>.webp` | Vehículo en pista: 48 ángulos en una hoja de 8 x 6 cuadros de 192 px |
| `img/g-<piloto>.webp` | Vehículo en grande, para la selección y el taller |
| `herramientas/` | Modelos 3D en Python. El juego no los usa; sirven para modificar un vehículo y volver a renderizarlo (`pip install bpy pillow`, luego `python herramientas/vehiculos3d.py killa pista` o `vitrina`) |
| `js/pista.js` | Trazado, superficies, suelo prerenderizado y temas |
| `js/vehiculo.js` | Física, choques e IA |
| `js/carrera.js` | Reglas, armas, ítems, efectos y dibujo de la escena |
| `js/interfaz.js` y `css/estilo.css` | Menús y HUD |
| `js/entrada.js`, `js/audio.js` | Controles y sonido sintetizado |
| `js/principal.js` | Guardado, flujo de pantallas y bucle principal |

## Agregar una pista

Suma un objeto a `CN.PISTAS` en `js/datos.js`. `ruta` es una lista de vértices `[x, y, radio]` que se cierra sola y cuyas esquinas se redondean con ese radio. Turbos, rampas, cajas y obstáculos se ubican con la fracción de vuelta (0 a 1) y el desvío lateral en casillas. El campeonato toma todas las pistas de la lista.
