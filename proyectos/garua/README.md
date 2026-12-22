# Garúa

Juego de espías en primera persona para Safari en iPhone 14 Pro, en horizontal. Three.js, Vite y TypeScript. Estado: fase 1 (cajas grises).

```bash
npm install
npm run dev
npm run build
```

`?debug=1` (o `#debug`) muestra fps, memoria y llamadas de dibujo; también se activa en Ajustes. En computadora: WASD, Mayús para correr, ratón, clic derecho para apuntar, C agacharse, R recargar, E usar.

## Código

- `src/nivel.ts`: mapa, puertas y oclusión por zonas. `src/mundo.ts`: colisiones y rayos. `src/nav.ts`: rutas A*.
- `src/guardia.ts`: visión, oído, patrulla, búsqueda, cobertura y alarma.
- `src/entrada.ts`: controles táctiles. `src/arma.ts`: pistola y manos. `src/rendimiento.ts`: resolución dinámica y panel.
- `src/main.ts`: bucle, misión, interfaz y guardado.

## Pruebas (después de `npm run build`)

- `node tests/jugar-webkit.mjs combate|sigilo|guardia|vistas|bajo`: WebKitGTK por WebDriver a 852×393. Requiere el paquete `webkit2gtk-driver`. `combate` y `sigilo` completan la misión con la interfaz táctil.
- `node tests/jugar-chromium.mjs`: toques simultáneos, alarma, guardado, muerte y giro.
