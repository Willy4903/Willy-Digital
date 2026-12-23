# Servicio del asistente de PERÚ INFORMADO

Cloudflare Worker entre la web (estática, en GitHub Pages) y la API de Anthropic. Existe para que la clave no quede expuesta en el navegador.

## Cómo funciona

1. El navegador busca en los datos ya cargados y envía la pregunta, los ids de hasta 10 documentos y los últimos turnos.
2. El servicio lee esos documentos de los datos publicados en la web (`noticias.json`, `chat-editorial.json`, `cines.json`; memoria de 5 minutos). No acepta textos del navegador como fuente.
3. El modelo redacta usando solo esos documentos y cita su número. La web convierte cada número en un enlace y descarta los que no existan.

`src/prompt.js` tiene las instrucciones del modelo, `src/datos.js` la lectura de datos y `src/index.js` la validación, los límites y la respuesta en partes.

## Puesta en marcha

1. En [Cloudflare](https://dash.cloudflare.com) crea una cuenta y abre Workers y Pages una vez para elegir tu subdominio `workers.dev`. Copia el Account ID.
2. En Cloudflare, My Profile > API Tokens, crea un token con la plantilla «Edit Cloudflare Workers».
3. En [Claude Console](https://platform.claude.com) crea una clave exclusiva para este servicio. Usa saldo prepago sin recarga automática, o un límite de gasto: ese es el tope real de costo.
4. En GitHub, Settings > Secrets and variables > Actions, crea `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` y `ANTHROPIC_API_KEY`.
5. En Actions ejecuta «Desplegar asistente de PERÚ INFORMADO» desde `main`. El resumen muestra la dirección del servicio.
6. Escribe esa dirección en `endpoint`, en `coyuntura-peru/data/chat-config.js`, y publica.

`ANTHROPIC_API_KEY` es el mismo nombre que usa la síntesis de prensa (`actualizar-medios.yml`): al crearlo, esa síntesis también se activa si están configurados los secretos de Telegram.

## Ajustes

En `wrangler.jsonc`: `MODELO`, `ORIGENES` (webs autorizadas), `SITIOS` (de dónde se leen los datos) y los límites de uso (8 preguntas por minuto por IP y 60 en total). Cloudflare aplica esos límites de forma aproximada y por centro de datos. La comprobación de origen frena a otras webs, no a un programa que falsifique la cabecera.

El registro del servicio guarda el motivo de fin y los tokens de cada respuesta, no las preguntas.

## Pruebas

```bash
npm ci
npm test
```

Usan una API simulada: no requieren clave ni generan gasto. La calidad de las respuestas del modelo se revisa con el servicio ya desplegado.
