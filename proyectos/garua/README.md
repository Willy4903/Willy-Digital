# Garúa

Juego de espías en primera persona para Safari en iPhone 14 Pro, en horizontal. Three.js, Vite y TypeScript.

Estado: fase 2. El pasillo sur tiene acabado final y se juega con guardia, arma, alarma y medición de rendimiento. La misión completa sigue en cajas grises (fase 1).

```bash
npm install
npm run dev
npm run build
```

`?debug=1` (o `#debug`) muestra fps, memoria y llamadas de dibujo; también se activa en Ajustes. En computadora: WASD, Mayús para correr, ratón, clic derecho para apuntar, C agacharse, R recargar, E usar.

## Medir en el teléfono

Menú, "Medir rendimiento". Dura cerca de un minuto y termina en una tabla con el botón "Copiar resultado". Primero dibuja ráfagas sin esperar a la pantalla, para saber cuántos milisegundos cuesta cada parte aunque Safari limite a 60 cuadros por segundo; con eso elige la resolución y la comprueba en un recorrido de 20 segundos. La escala elegida queda guardada y es el techo de la resolución dinámica.

## Código

- `src/main.ts`: bucle, menús, misión, interfaz y guardado. Solo hay un escenario cargado; `salir()` libera el anterior antes de pedir memoria para el siguiente.
- `src/escenario.ts`: lo que el juego le pide a un nivel. Lo cumplen `src/cajas.ts` (fase 1) y `src/final/escena.ts` (pasillo final).
- `src/guardia.ts`: decisiones del guardia (visión, oído, patrulla, búsqueda, cobertura, alarma, compañeros caídos). No sabe cómo se dibuja.
- `src/nivel.ts`, `src/mundo.ts`, `src/nav.ts`: mapa de cajas, colisiones y rayos, rutas A*.
- `src/entrada.ts`, `src/giro.ts`, `src/arma.ts`, `src/rendimiento.ts`: controles táctiles, giroscopio opcional, lógica del arma, resolución dinámica y panel de depuración.
- `src/final/motor.ts` y `glsl.ts`: reflejo del piso, escena con suavizado 4×, resplandor y acabado de cine; todos los sombreadores.
- `src/final/pasillo.ts`: superficies, lluvia y luz para lo que se mueve. `guardia3d.ts` y `arma3d.ts`: personaje y arma. `efectos.ts`: marcas de bala, chispas, polvo, casquillos y trazadoras. `medicion.ts`: prueba de rendimiento.

## Luz

La luz del pasillo está precalculada con un trazador de rayos propio (Embree) y se guarda en cuatro grupos separados: lámparas, tubo que parpadea, cielo por la reja y alarma. El juego los mezcla en cada cuadro, así que la alarma o un parpadeo cambian la luz rebotada real sin costo de luces dinámicas. Hay además una malla de sondas para el guardia y el arma, y 12 sondas de reflejo. Las luces dinámicas son solo tres: dos linternas y el fogonazo.

## Recursos

`public/` se genera con los guiones de `arte/`; las fuentes originales (Poly Haven, ambientCG y Rocketbox) no se guardan en el repositorio. Orden: `pasillo.py` (geometría), `tex_*.py` (texturas), `hornear.py` (luz), `exportar.py`, `guardia_bl.py` y `guardia.py`, `arma.py` y `escultor/`, y al final `comprimir.mjs` con `texturas.json` (KTX2 y meshopt). Las letras de los carteles salen de `arte/node_modules` (`npm install` dentro de `arte/`). Licencias en `CREDITS.md`.

## Publicar

- GitHub Pages usa `dist/` tal cual.
- `node herramientas/privado.mjs` prepara `dist-privado/` para un enlace privado de Claude. Ese alojamiento no sirve `.ktx2`, `.glb` ni `.bin`, así que esos recursos viajan como texto base64 (un tercio más de peso). Ahí tampoco funcionan el giroscopio, la instalación en la pantalla de inicio ni `?debug=1` (usar `#debug` o Ajustes).

## Pruebas (después de `npm run build`)

- `node tests/jugar-webkit.mjs MODO`: WebKitGTK por WebDriver a 852 × 393. Requiere el paquete `webkit2gtk-driver`. Misión con cajas: `combate`, `sigilo`, `guardia`, `vistas`, `bajo` (alto de Safari con sus barras). Pasillo final: `p-sigilo`, `p-combate`, `p-alarma`, `p-memoria`, `p-medir`, `p-vistas` (once capturas a doble resolución; `p-vistas 1/2` y `p-vistas 2/2` se reparten las vistas para correr a la vez). Las imágenes quedan en `capturas/webkit/`.
- `node tests/jugar-chromium.mjs cajas`: toques simultáneos, alarma, guardado, muerte y giro.
- `node tests/jugar-chromium.mjs pasillo`: licencias, medición (cancelar, terminar, copiar), brillo en vivo, giro del teléfono, pérdida del contexto gráfico y recarga.
- `node tests/jugar-chromium.mjs giro`: giroscopio con lecturas simuladas (teléfono derecho, inclinado y recostado).

`combate` y `sigilo` completan la misión con la interfaz táctil. Los fps de estas pruebas no dicen nada del iPhone: dibujan sin tarjeta gráfica. WebKitGTK usa el mismo motor que Safari, pero no es Safari de iOS.
