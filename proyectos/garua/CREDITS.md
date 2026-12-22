# Créditos y licencias

Licencias leídas en su fuente el 22/12/2026. Los textos completos que exigen MIT, BSD, Apache y OFL viajan con el juego en `public/licencias.txt`.

## Fuentes de recursos

| Fuente | Licencia | Dónde se verificó | Qué permite |
|---|---|---|---|
| Poly Haven | CC0 1.0 | <https://polyhaven.com/license>: "Our assets are all licensed as CC0" | Uso y redistribución, sin obligación de citar |
| ambientCG | CC0 1.0 | <https://docs.ambientcg.com/license/>: "All ambientCG assets are provided under the Creative Commons CC0 1.0 Universal License" | Igual; menciona los videojuegos de forma expresa |
| Microsoft Rocketbox | MIT, Copyright (c) 2020 Microsoft | `LICENSE.md` del repositorio <https://github.com/microsoft/Microsoft-Rocketbox>, commit `0943055` | Uso y modificación con aviso de copyright |

## Personaje

| Recurso | Uso | Cambios |
|---|---|---|
| Rocketbox `Police_Female_01` | Guardia de Talasa | Marcas policiales reemplazadas por las del consorcio ficticio, casco y visor con materiales propios, esqueleto reducido a 22 huesos, tres niveles de detalle |
| Rocketbox, animaciones `m_idle_breathe_01`, `m_idle_look_around_01`, `m_walk_neutral`, `m_walk_slow_01`, `m_run_slow_01`, `m_run_neutral` | Movimiento del guardia | Brazos rehechos para sostener el arma; caídas, disparo y cobertura son propias |

## Modelos de Poly Haven (CC0)

| Modelo | Uso | Autor |
|---|---|---|
| [old_military_crate](https://polyhaven.com/a/old_military_crate) | Cajas de munición | Jack Mavar |
| [barrel_03](https://polyhaven.com/a/barrel_03) | Barriles | Serhii Khromov |
| [plastic_crate_02](https://polyhaven.com/a/plastic_crate_02) | Cajón de plástico | Fabi_G |
| [korean_fire_extinguisher_01](https://polyhaven.com/a/korean_fire_extinguisher_01) | Extintor | UM JOORIN |
| [lifebuoy](https://polyhaven.com/a/lifebuoy) | Salvavidas | Hank Kaamura |
| [WetFloorSign_01](https://polyhaven.com/a/WetFloorSign_01) | Cartel de piso mojado | Fran Calvente |
| [security_camera_02](https://polyhaven.com/a/security_camera_02) | Cámara | Garrison Gager, Yann Kervran |
| [industrial_wall_lamp](https://polyhaven.com/a/industrial_wall_lamp) | Aplique enrejado | Kuutti Siitonen |
| [power_box_01](https://polyhaven.com/a/power_box_01) | Tablero eléctrico | Rico Cilliers, Yann Kervran |
| [utility_box_01](https://polyhaven.com/a/utility_box_01) | Caja de servicio | James Ray Cock |
| [modular_electric_cables](https://polyhaven.com/a/modular_electric_cables) | Cables y cajas de paso | Kuutti Siitonen |
| [modular_industrial_pipes_01](https://polyhaven.com/a/modular_industrial_pipes_01) | Tuberías | Jorge Camacho |

Se simplificaron, se reunieron en un solo atlas y se les precalculó la luz.

## Texturas de Poly Haven (CC0)

| Textura | Uso | Autor |
|---|---|---|
| [peeling_painted_wall](https://polyhaven.com/a/peeling_painted_wall) | Muros | Dimitrios Savva |
| [concrete_layers_02](https://polyhaven.com/a/concrete_layers_02) | Muros y techo | Rob Tuytel |
| [garage_floor](https://polyhaven.com/a/garage_floor) | Piso | Jenelle van Heerden |
| [concrete_floor_worn_001](https://polyhaven.com/a/concrete_floor_worn_001) | Piso | Dimitrios Savva, Rico Cilliers |
| [green_metal_rust](https://polyhaven.com/a/green_metal_rust) | Puertas y metales pintados | Rob Tuytel |
| [blue_metal_plate](https://polyhaven.com/a/blue_metal_plate) | Desgaste de metales | Rob Tuytel |
| [concrete_wall_006](https://polyhaven.com/a/concrete_wall_006) | Grano fino de cerca | Dario Barresi, Charlotte Baglioni |

## Texturas de ambientCG (CC0)

| Textura | Uso |
|---|---|
| [Leaking001](https://ambientcg.com/a/Leaking001) | Chorreras en muros |
| [Leaking003](https://ambientcg.com/a/Leaking003) | Chorreras en muros |
| [Leaking004](https://ambientcg.com/a/Leaking004) | Chorreras en muros |
| [Leaking006](https://ambientcg.com/a/Leaking006) | Chorreras en muros |
| [Metal041A](https://ambientcg.com/a/Metal041A) | Acero galvanizado |
| [Fingerprints002](https://ambientcg.com/a/Fingerprints002) | Huellas en el arma |
| [SurfaceImperfections003](https://ambientcg.com/a/SurfaceImperfections003) | Roces en el arma |
| [Fabric030](https://ambientcg.com/a/Fabric030) | Trama de guantes y mangas |

## Letra de los carteles

Las tres son SIL Open Font License 1.1 y se obtuvieron de los paquetes `@fontsource` de npm. Solo se dibujaron dentro de las texturas; los archivos de fuente no se distribuyen.

| Fuente | Uso | Titular |
|---|---|---|
| Barlow Condensed | Carteles, pecho y espalda del guardia | 2017 The Barlow Project Authors |
| Saira Stencil One | Rótulos pintados en muros y puertas | 2019 The Saira Stencil Project Authors |
| Share Tech Mono | Placas y etiquetas técnicas | 2012 Carrois Type Design (nombre reservado "Share") |

## Bibliotecas que se distribuyen con el juego

| Biblioteca | Uso | Licencia |
|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) 0.188.0 | Motor de dibujo | MIT |
| meshoptimizer 1.3 (lector, incluido en three.js) | Descompresión de modelos | MIT |
| fflate 0.8.4 (incluido en three.js) | Descompresión de datos | MIT |
| ktx-parse y zstddec (incluidos en three.js) | Lectura de texturas KTX2 | MIT; Zstandard, BSD de 3 cláusulas |
| Basis Universal (lector, incluido en three.js) | Conversión de texturas a ASTC o ETC2 en el teléfono | Apache 2.0 |

## Herramientas (no se distribuyen)

Blender 4.5 con Open Image Denoise, Embree, ktx2-encoder, glTF Transform, meshoptimizer y sharp.

## Obra propia

Historia, nombres, mapa, carteles, la pistola ficticia Vencejo 9, las manos con guantes, la iluminación precalculada, los sombreadores y los efectos de sonido (sintetizados por código) son originales de este proyecto. No se usa ningún elemento de 007 ni de GoldenEye.

Todavía no se usa ningún HDRI: el cielo nocturno que entra por la reja del pasillo se definió como luz de color en el precálculo.
