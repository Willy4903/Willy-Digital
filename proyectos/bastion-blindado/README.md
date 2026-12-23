# Bastión Blindado

Arcade de tanques en 2D, original: nombre, mapas, dibujos, sonidos y música son de este proyecto. Defiende la baliza en 35 fases, solo o entre dos.

## Uso

```bash
npm ci
```

```bash
npm run dev
```

| Comando | Para qué sirve |
|---|---|
| `npm run build` | Revisa tipos y genera `dist/` con el service worker |
| `npm test` | Mapas, mecánicas y recorrido de las 35 fases en simulación |
| `npm run auditoria` | Regenera `AUDITORIA.md` |
| `npm run e2e` | Prueba en Chromium: teclado, táctil, cooperativo, editor y modo sin conexión (requiere `build` previo y Playwright instalado en el equipo) |

## Controles

| | Mover | Disparar | Pausa |
|---|---|---|---|
| 1 jugador | WASD o flechas | Espacio | Esc |
| 2 jugadores, J1 | WASD | Espacio | Esc |
| 2 jugadores, J2 | Flechas | Enter | Esc |
| Mando | Cruceta o palanca | A, X o RT | Start |
| Táctil | Mitad izquierda: el joystick aparece donde apoyas el pulgar | Mitad derecha | Botón Pausa |

En táctil, el cooperativo divide la pantalla en dos juegos de controles; se recomienda tablet.

## Reglas

- Se pierde si la baliza recibe un disparo o si no quedan vehículos.
- Enemigos: Explorador, Veloz, Artillero (2 impactos, proyectil rápido) y Coloso (4 impactos).
- Los enemigos que parpadean sueltan un potenciador al ser alcanzados: mejora de cañón, vida, onda de choque, pausa táctica, fortín y escudo.
- Mejoras de cañón: proyectil rápido, doble disparo y perforación de acero.
- En cooperativo, el disparo al compañero lo aturde sin destruirlo. Al pasar de fase, quien se quedó sin vidas vuelve con una.
- Vida extra cada 20 000 puntos.

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/levels` | Las 35 fases como texto (13 filas de casillas) y su carga |
| `src/sim` | Reglas, colisiones, IA con A* y modos. No depende de la parte gráfica, por eso se prueba sin navegador |
| `src/render` | Dibujo vectorial propio (`art.ts`) y tablero 2D en canvas a resolución real (`view.ts`), sin librerías |
| `src/ui`, `src/input`, `src/audio`, `src/save` | Menús y editor, controles, sonido sintetizado y progreso local |

Para cambiar o añadir una fase se edita `src/levels/campaign.ts`; la leyenda está en el encabezado. Para un multijugador en línea, el punto de entrada es `Game.update(dt, commands)`: recibe los comandos de cada jugador y no lee el teclado.

## Publicación

- GitHub Pages: el flujo `sincronizar.yml` lo compila y publica en `/Willy-Digital/bastion-blindado/` cuando el cambio llega a `main`.
- Vercel o Netlify: importar el repositorio con directorio raíz `proyectos/bastion-blindado`, comando `npm run build` y salida `dist`.

## Limitaciones conocidas

- No probado en iPhone, Android ni Safari o Firefox reales; las pruebas táctiles usan Chromium con las medidas de un iPhone 14 Pro. En iPhone, la pantalla completa requiere agregar el juego a la pantalla de inicio.
- Los 60 fps no están medidos en hardware real.
- El equilibrio de dificultad de las 35 fases necesita partidas humanas.
- Sin mandos físicos en el entorno de pruebas: el soporte de Gamepad API está sin verificar.
- En iOS, la pantalla completa y el silencio dependen del sistema: el interruptor de silencio del iPhone también calla el juego.
