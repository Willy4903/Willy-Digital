# Garúa

Juego de espías en primera persona para Safari en iPhone 14 Pro, en horizontal, y para computadora con teclado y ratón. Three.js, Vite y TypeScript.

Zarcillo entra de noche a la Estación Bajamar, donde el consorcio Talasa desvía barcos con balizas falsas. Una misión en cuatro zonas (muelle, estación, sala de servidores y hangar), tres dificultades, sigilo o combate.

```bash
npm install
npm run dev
npm run build
```

`?debug=1` (o `#debug`) muestra fps, memoria y llamadas de dibujo; también se activa en Ajustes.

## Controles

El juego detecta solo con qué se juega: al tocar la pantalla aparecen los botones táctiles; al mover el ratón o pulsar una tecla, la versión de computadora. El menú "Manual" explica cada botón de las dos (H o F1 en computadora, "?" en el teléfono).

| Acción | Computadora | Teléfono |
|---|---|---|
| Caminar, correr | WASD o flechas, Mayús | palanca izquierda, a fondo para correr |
| Mirar | ratón | pulgar derecho, giroscopio opcional |
| Disparar o atacar | clic izquierdo | botón de disparo |
| Apuntar o visor, con linterna | clic derecho (mantener o alternar) | "Apuntar" |
| Aumento del visor | rueda, con el visor puesto | "×4" y "×8" |
| Agacharse, recargar | C, R | botones |
| Cuchillada rápida | V o clic en la rueda | "Cuchillo" |
| Cambiar de arma | rueda, 1 a 5, Q la última | "Arma" y la barra |
| Usar y hackear | mantener E o F | botón del centro |
| Mapa, manual, pausa | M, H, Esc | tocar el mapa, "?", pausa |

Las teclas se cambian en Ajustes, pestaña Teclas (dos por acción; ratón y rueda cuentan). En el teléfono, esa pestaña es Botones: tamaño, lado y posición de cada uno.

## Armas

Zarcillo entra con la pistola Vencejo 9, el fusil Cernícalo 7 (visor ×4 y ×8) y el cuchillo Colibrí. En la estación se consiguen el subfusil Tordo C, la escopeta Pelícano 12 y la hachuela. Sin balas se pasa a otra arma cargada y, si no queda ninguna, a la hoja. Las cifras están en `src/arsenal.ts`; el manual las lee de ahí.

## Dificultades

| | Llovizna | Garúa | Temporal |
|---|---|---|---|
| Objetivos en la estación | expediente | expediente, cámaras, baliza | expediente, cámaras, baliza, radio |
| Objetivos en servidores | NEREA | refrigeración (dos unidades) y NEREA | refrigeración (dos unidades) y NEREA |
| Objetivos en el hangar | compuerta y lancha | compuerta y lancha | rastreador, compuerta y lancha |
| Guardias | rondas básicas | más rondas, alarma más larga | rondas completas, mejor puntería |

Las reglas están en `src/mision.ts` (objetivos y dificultad) y las rondas en `src/final/plano.ts`.

## Medir en el teléfono

Menú, "Medir rendimiento". Dura cerca de un minuto y termina en una tabla con el botón "Copiar resultado". Primero dibuja ráfagas sin esperar a la pantalla, para saber cuántos milisegundos cuesta cada parte aunque Safari limite a 60 cuadros por segundo; con eso elige la resolución y la comprueba en un recorrido de 20 segundos. La escala elegida queda guardada y es el techo de la resolución dinámica.

## Código

- `src/main.ts`: bucle, menús, interfaz y guardado. `src/juego.ts`: reglas de la partida, objetivos, alarma y paso de una zona a otra.
- `src/guardia.ts`: decisiones del guardia (visión, oído, patrulla, búsqueda, cobertura, alarma, compañeros caídos). No sabe cómo se dibuja. `src/camara.ts`: cámaras de vigilancia.
- `src/arsenal.ts`: las seis armas (munición, cadencia, dispersión, tajos, visor) y la Lapa. `src/siluetas.ts`: sus iconos, sacados de las mallas con `arte/siluetas.py`.
- `src/entrada.ts`: pantalla táctil, teclado y ratón, con la captura del puntero. El navegador solo la concede poco después de un clic: si la carga tardó más, el juego espera otro; si la página no la permite, se juega con el puntero suelto. `src/teclas.ts`: acciones, teclas de fábrica y las que cambió el jugador. `src/tactil.ts`: posición de los botones. `src/giro.ts`: giroscopio.
- `src/guia.ts`: objetivo que conviene seguir, ruta hasta él y dibujo del mapa. El plano (`src/plano-mapa.json`) sale de los choques reales del nivel con `node herramientas/mapa.mjs`: hay que volver a correrlo si cambia un bloque.
- `src/manual.ts`, `src/consejos.ts`, `src/panel-teclas.ts`: ayuda, consejos durante la misión y tabla de teclas.
- `src/mundo.ts`, `src/nav.ts`: colisiones, rayos y rutas A* sobre una malla que se rehace al cargar cada zona.
- `src/sonido.ts`: audio espacial, eco por lugar, oclusión por muros y música por capas.
- `src/final/plano.ts`: el mapa: zonas, puertas, rondas, refuerzos y munición.
- `src/final/nivel3d.ts` y `recursos.ts`: carga y descarga de zonas, salas visibles a través de las puertas abiertas, sondas de luz. `escena.ts` une nivel, puertas y personajes.
- `src/final/motor.ts` y `glsl.ts`: reflejo del piso, suavizado 4×, resplandor, acabado de cine y todos los sombreadores. `exterior.ts`: cielo, mar y lluvia. `ambiente.ts`: lluvia bajo la reja.
- `src/final/arma3d.ts`, `guardia3d.ts`, `vigias.ts`, `efectos.ts`: armas y manos, personaje, cámaras y cerraduras, marcas de bala, chispas y casquillos.

## Zonas y memoria

Al empezar se baja lo común y el muelle. La zona siguiente llega en segundo plano mientras se juega, con un tope de 3 ms por cuadro para subirla a la GPU. La puerta entre dos zonas se traba al cruzarla y la anterior sale de la memoria: nunca hay más de dos a la vez. Las texturas que comparten dos zonas no se vuelven a pedir.

Peso medido con `jugar-chromium.mjs descarga`: 36,8 MB antes de poder jugar; ya jugando, 14,9 MB de armas y música, 50,6 MB de la estación, 8,8 MB de servidores y 10,1 MB del hangar.

## Luz

La luz está precalculada con un trazador de rayos propio (Embree) y se guarda en cuatro grupos: lámparas, luz secundaria que parpadea, cielo y alarma. El juego los mezcla en cada cuadro, así que la alarma, un parpadeo o cortar la corriente de los servidores cambian la luz rebotada real sin el costo de luces dinámicas. Cada sala tiene además una malla de sondas para lo que se mueve y una línea de sondas de reflejo. Las luces dinámicas son solo cuatro: dos linternas de guardias, la del jugador (se enciende al apuntar un arma de fuego; `LINTERNA` en `src/final/escena.ts`) y el fogonazo.

## Recursos

`public/` se genera con los guiones de `arte/`; las fuentes originales (Poly Haven, ambientCG y Rocketbox) no se guardan en el repositorio.

- Nivel: `kit.py` es el juego de piezas común. Cada bloque tiene su guion (`pasillo.py` para el pasillo sur, `norte.py`, `oficinas.py`, `control.py`, `servidores.py`, `hangar.py`, `muelle.py`) y sigue el mismo camino: `<bloque>.py`, `hornear.py <bloque> 24 192 5`, `exportar.py <bloque>` y `node comprimir.mjs bloque <bloque>`.
- Texturas: `tex_*.py` y `node comprimir.mjs ktx texturas.json <filtro>` (KTX2). Las pantallas de vigilancia usan capturas reales del juego (`arte/camaras/`).
- Personaje: `guardia_bl.py` y `guardia.py`. Armas, manos y Lapa: `escultor/`, `armas.sh` y `arma.py`. El Cernícalo usa las manos ya hechas del Tordo y la Pelícano, y las dos armas blancas comparten mano y mango.
- Sonido y música: `sonido.py efectos|ambientes|musica`. Todo es síntesis; no hay grabaciones.

Las letras de los carteles salen de `arte/node_modules` (`npm install` dentro de `arte/`). Licencias en `CREDITS.md`.

## Publicar

- GitHub Pages usa `dist/` tal cual.
- `node herramientas/privado.mjs` prepara `dist-privado/` para un enlace privado de Claude. Ese alojamiento no sirve `.ktx2`, `.glb` ni `.bin`, así que esos recursos viajan como texto base64 (un tercio más de peso). Ahí tampoco funcionan el giroscopio, la instalación en la pantalla de inicio ni `?debug=1` (usar `#debug` o Ajustes).

## Pruebas (después de `npm run build`)

- `node tests/jugar-pc.mjs raton|armas|filos|teclas|ayuda|rutas|piso|linterna|carga`: ratón y teclado reales en Chromium: captura del puntero (también tras una carga lenta), visor, cambio de armas, cuchilladas, reasignar teclas, manual, mapa, rutas a todos los objetivos, bordes del dique sin caídas, linterna al apuntar y cambio de partida con una carga a medias.
- `node tests/jugar-webkit.mjs mision 0|1|2 [combate|sigilo|filo]`: WebKitGTK por WebDriver a 852 × 393. Un jugador automático termina la misión con la interfaz táctil y el reloj adelantado; exige cero errores en consola y nunca más de dos zonas en memoria. Requiere el paquete `webkit2gtk-driver`.
- `node tests/jugar-webkit.mjs vistas muelle|base|servidores|hangar`: capturas a doble resolución de cada sala. Otros modos: `menus`, `bajo` (alto de Safari con sus barras), `guardar`, `memoria`, `medir`. Las imágenes quedan en `capturas/webkit/`.
- `node tests/jugar-chromium.mjs controles|interfaz|menus|giro|descarga`: toques simultáneos, mantener para usar, alarma, escalera, caída y giro; barra de armas, visor, mapa, manual y mover botones; ajustes, licencias, medición y pérdida del contexto gráfico; giroscopio con lecturas simuladas; peso de la descarga inicial y de cada zona.

Los fps de estas pruebas no dicen nada del iPhone: dibujan sin tarjeta gráfica. WebKitGTK usa el mismo motor que Safari, pero no es Safari de iOS.
