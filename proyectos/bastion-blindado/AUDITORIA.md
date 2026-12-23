# Auditoría automática de las 35 fases

Generada con `npm run auditoria`. Los mapas son diseños originales de este proyecto.

Qué comprueba cada columna (en simulación, sin gráficos):

- Celdas: adobe / acero / agua / vegetación / hielo.
- Enemigos: explorador / veloz / artillero / coloso.
- Rutas: desde las 3 apariciones enemigas y las 2 de jugador hay camino a la baliza.
- IA llega: tiempo en que la IA destruye la baliza si el jugador no hace nada.
- Victoria: al eliminar todos los enemigos la fase se da por superada.

No sustituye una prueba de juego humana: el equilibrio de dificultad de cada fase está pendiente de validar.

| Fase | Nombre | Región | Celdas | Enemigos | Rutas | IA llega | Victoria |
|---|---|---|---|---|---|---|---|
| 1 | Muelle Norte | Costa | 252/0/0/0/0 | 16/2/0/0 | sí | 31 s | sí |
| 2 | Dunas Gemelas | Costa | 212/16/0/40/0 | 14/4/0/0 | sí | 28 s | sí |
| 3 | Salinas | Costa | 172/8/0/0/112 | 13/4/2/0 | sí | 14 s | sí |
| 4 | Acantilado | Costa | 156/16/80/0/0 | 12/5/2/0 | sí | 19 s | sí |
| 5 | Caleta | Costa | 172/8/48/48/0 | 12/4/4/0 | sí | 20 s | sí |
| 6 | Faro Viejo | Costa | 188/32/0/32/0 | 12/4/2/2 | sí | 22 s | sí |
| 7 | Oasis | Costa | 116/16/80/104/0 | 10/6/2/2 | sí | 23 s | sí |
| 8 | Andenes | Sierra | 268/16/0/0/0 | 12/4/4/0 | sí | 25 s | sí |
| 9 | Quebrada | Sierra | 196/40/32/0/0 | 10/6/4/0 | sí | 17 s | sí |
| 10 | Puente de Piedra | Sierra | 172/32/56/0/0 | 10/6/2/2 | sí | 28 s | sí |
| 11 | Mirador | Sierra | 196/40/0/48/0 | 10/4/4/2 | sí | 21 s | sí |
| 12 | Cantera | Sierra | 348/40/0/0/0 | 8/6/4/2 | sí | 18 s | sí |
| 13 | Laguna Alta | Sierra | 188/16/88/0/32 | 8/6/4/2 | sí | 20 s | sí |
| 14 | Apacheta | Sierra | 244/40/0/0/0 | 8/4/6/2 | sí | 17 s | sí |
| 15 | Manglar | Selva | 116/0/32/200/0 | 10/6/4/0 | sí | 24 s | sí |
| 16 | Cocha | Selva | 124/8/120/136/0 | 8/8/2/2 | sí | 22 s | sí |
| 17 | Trocha | Selva | 140/24/0/224/0 | 8/6/4/2 | sí | 19 s | sí |
| 18 | Copa Verde | Selva | 124/24/0/356/0 | 8/6/4/2 | sí | 27 s | sí |
| 19 | Rápidos | Selva | 132/16/136/48/0 | 8/6/4/2 | sí | 30 s | sí |
| 20 | Claro Oculto | Selva | 164/16/0/240/0 | 6/8/4/2 | sí | 19 s | sí |
| 21 | Aguajal | Selva | 84/8/116/96/0 | 6/8/4/4 | sí | 10 s | sí |
| 22 | Glaciar | Nevados | 172/16/0/0/380 | 10/4/4/4 | sí | 29 s | sí |
| 23 | Grieta | Nevados | 152/20/72/0/56 | 8/6/4/4 | sí | 23 s | sí |
| 24 | Escarcha | Nevados | 140/24/0/0/264 | 8/6/4/4 | sí | 27 s | sí |
| 25 | Paso Blanco | Nevados | 156/56/0/0/152 | 8/6/6/2 | sí | 21 s | sí |
| 26 | Espejo Helado | Nevados | 108/16/32/0/312 | 6/8/6/2 | sí | 19 s | sí |
| 27 | Ventisca | Nevados | 132/32/0/92/160 | 6/8/4/4 | sí | 16 s | sí |
| 28 | Cumbre | Nevados | 228/32/56/0/96 | 6/6/6/4 | sí | 14 s | sí |
| 29 | Portón | Ciudadela | 212/108/0/0/0 | 8/6/4/4 | sí | 24 s | sí |
| 30 | Patio de Armas | Ciudadela | 220/72/0/48/0 | 6/8/6/2 | sí | 13 s | sí |
| 31 | Murallas | Ciudadela | 240/84/16/0/0 | 6/6/6/4 | sí | 14 s | sí |
| 32 | Laberinto | Ciudadela | 292/44/0/0/0 | 6/8/4/4 | sí | 19 s | sí |
| 33 | Bóveda | Ciudadela | 156/72/72/0/32 | 4/8/6/4 | sí | 17 s | sí |
| 34 | Torreón | Ciudadela | 172/96/32/96/0 | 4/6/8/4 | sí | 17 s | sí |
| 35 | Bastión Final | Ciudadela | 184/84/28/56/0 | 2/6/6/8 | sí | 14 s | sí |
