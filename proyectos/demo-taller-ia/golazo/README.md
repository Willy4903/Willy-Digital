# Golazo 27

Juego de fútbol 3D para jugar en el celular (pensado para iPhone 14 Pro) y en el navegador. Partidos 11 contra 11, 62 selecciones y 114 clubes, copas, ligas, tanda de penales y editor de jugadores.

## Cómo jugar

- En línea: `https://willy4903.github.io/demo-taller-ia/golazo/`, después de que `.github/workflows/publicar-golazo.yml` se ejecute en `main`.
- En el iPhone: abrir la dirección en Safari, Compartir, "Añadir a pantalla de inicio". Así se abre a pantalla completa.
- En la computadora: `cd golazo && python3 -m http.server 8000` y abrir `http://localhost:8000`.

| Botón | Con la pelota | Sin la pelota | Teclado | Mando |
| --- | --- | --- | --- | --- |
| Verde | Pase | Quitar (toque: entrada; mantener: perseguir) | J | A / X |
| Rojo | Tiro | Barrida | K | X / cuadrado |
| Azul | Centro o pase largo | Cambiar de jugador | L | B / círculo |
| Amarillo | Pase al hueco | Presión | I | Y / triángulo |
| Finta | Regate con medio segundo de ventaja | | Espacio | LT |
| Joystick a fondo | Correr | Correr | Mayús | RB / RT |

Mantener un botón carga la fuerza. Tiro mientras viene un centro remata de cabeza. En el penal en contra, el joystick elige el lado del arquero.

## Contenido

- Copa del Mundo (48), Copa América, Eurocopa, Copa Libertadores, Copa Sudamericana, Liga de Campeones, Mundial de Clubes y ligas de Perú (18 clubes), Inglaterra, España, Italia, Alemania, Francia, Brasil y Argentina. El avance se guarda en el navegador.
- Cinco dificultades. Cambian velocidad, reacción, precisión, arquero rival y nivel de ayuda.
- Reglas: fuera de juego, faltas, tarjetas, penales, tiros libres, córners, prórroga y tanda. No hay ley de la ventaja ni manos.
- Repetición de goles con dos cámaras, 22 festejos, ceremonia de premiación, relato con la voz del sistema.

## Estructura

```
index.html, estilo.css   Página, HUD y menús
js/partido.js            Motor: física, inercia, toques, IA, reglas (sin dependencias gráficas)
js/torneo.js             Copas y ligas (JSON serializable)
js/mov.js                Animador: ciclos de zancada (correr de frente), motion matching (giros, frenadas, pasos laterales), pies fijos al piso, contacto con el balón, mirada y gestos
js/pelo.js               Cabello por capas de hebras: cortes, línea de nacimiento, trenzas, rastas, moño y vincha
js/anim.js               Lector de los clips de acción (remates, atajadas, festejos)
js/personaje.js          Malla, rasgos, esqueleto y ensamblado de cada figura
js/materiales.js         Piel, ojos, tela y botines; compone cada rostro (barba, cejas, rapado) en la GPU
js/uniforme.js           Dibujo de camisetas, escudos y dorsales sobre el patrón de costura
js/aspecto.js            Rasgos de cada jugador: estrellas a mano, el resto generado por nombre
js/vista.js              Cámaras, repeticiones, vitrina, ceremonia
js/estadio.js            Césped, arcos, tribunas, público, luces y sombras
js/partida.js, main.js   Flujo del partido, menús, editor
js/controles.js, sonido.js
assets/                  Modelos, animaciones, texturas y planteles generados por tools/
tools/                   Scripts de Python que generan assets/
tests/                   golazo.test.mjs (motor y torneos), humo.cjs (navegador), sim_*.mjs (balance)
```

### Cómo se generan los modelos y el movimiento

Los scripts de `tools/` se corren en este orden (necesitan numpy, scipy, opencv, trimesh, embreex, numba y los paquetes descargados en `tools/_trabajo`):

1. `prendas.py short` y `prendas.py camiseta`: simulan la caída de la tela sobre el cuerpo.
2. `gen_kit.py`: aplana los paneles como patrones de costura y hornea pliegues, oclusión y costuras.
3. `gen_cuerpo.py`: exporta cuerpo, manos, expresiones y uniforme (`cuerpo.json`). `gen_casco.py`: rejilla del cabello y mapa del cuero cabelludo (`casco.json`, `m_cab.webp`).
4. `gen_texturas.py`: piel, barba, cejas, tatuajes, tejido. `gen_entorno.py`: césped y público.
5. `gen_anim.py`: clips de acción (`anim.json`). `gen_mm.py`: base de motion matching (`mov.json`). `gen_ciclos.py`: ciclos de caminata a sprint sacados de esa base (`ciclos.json`); solo necesita numpy y scipy.

Los sujetos 139, 141 y 143 de CMU se grabaron a 60 cuadros por segundo aunque el archivo declara 120. `gen_mm.py` los devuelve a tiempo real; una prueba vigila que ningún clip caiga más rápido que la gravedad.

Los rasgos de las estrellas están en `tools/rostros.json` (proporciones del rostro y cejas) y `tools/estrellas.txt` (corte, colores, barba, tono).

Para corregir un plantel, el rostro o la media de alguien: `tools/estrellas.txt`, `tools/selecciones.txt`, `tools/clubes.txt` y `python3 construir.py` dentro de `tools/`. También se puede desde el juego, en Editar jugadores (solo afecta a ese navegador).

## Pruebas

```bash
node --test golazo/tests/golazo.test.mjs
node golazo/tests/humo.cjs            # añade --vertical para probar con el teléfono en vertical
node golazo/tests/sim_usuario.mjs     # usuario automático contra cada dificultad
```

## Fuentes y licencias

- Cuerpo, piel y ropa base: MakeHuman, CC0. El cabello es propio.
- Proporciones de los rostros: medidas una vez (25/12/2026) con MediaPipe Face Landmarker sobre la foto principal del artículo de cada jugador en Wikipedia. El repositorio guarda solo coeficientes de forma; no incluye fotos ni texturas derivadas de ellas.
- Movimiento: base de captura de la Universidad Carnegie Mellon (mocap.cs.cmu.edu), creada con financiamiento NSF EIA-0196217, y 100STYLE de Ian Mason (Zenodo 8127870, CC BY 4.0; se recortó y se reorientó al esqueleto del juego). Arqueros, barridas y varios festejos son poses propias.
- Césped: Grass005 de ambientCG, CC0.
- Planteles: Wikipedia en inglés (CC BY-SA), consultada el 25/12/2026.
- Three.js r187, MIT.

## Limitaciones

- Los rostros son aproximaciones paramétricas, no escaneos. Las proporciones de unas 130 estrellas se midieron en una sola foto, por lo que las tomadas de perfil o sonriendo son menos fieles; en el resto de las estrellas los rasgos se pusieron a mano. En los demás jugadores tono, peinado y barba son estimaciones y pueden no coincidir con la persona.
- El sprint (sobre 5.4 m/s) no proviene de una captura: extiende la carrera capturada más rápida con ángulos típicos de un sprint.
- Las medias son una estimación propia. Los jugadores de FC Cajamarca y Juan Pablo II (en el juego, Cajamarca Gavilán y Chongoyape Blanco) son inventados porque la fuente no tenía sus planteles. El plantel de Perú combina convocatorias recientes con referentes.
- Clubes con nombre, escudo y patrocinador ficticios. Los nombres de jugadores y torneos son reales: una publicación comercial exigiría licencias de imagen y de marca, y conviene consultarlo antes de difundirlo ampliamente.
- Probado con Chromium emulando un iPhone 14 Pro; falta probarlo en un teléfono real y en Safari.
