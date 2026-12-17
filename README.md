# Willy Digital

Portal central de estadística, IA, deporte, cultura y clima.

Migración gradual: los repositorios públicos originales siguen siendo la fuente de trabajo mientras se valida la copia central. No se importan repositorios privados ni secretos. El objetivo es trasladar los procesos de adquisición y publicación después de verificar rutas, dependencias y permisos. El repositorio CAENE se mantiene privado y TEST está vacío.

La sincronización programada comprueba las fuentes cada dos horas. Los datos oficiales conservan sus fechas de publicación reales. Los proyectos Streamlit requieren su propio servicio de ejecución.

## Fecha de actualización y supervisión

Cada publicación sella todas las páginas con una etiqueta "Actualizado dd/mm/aaaa hh:mm (Lima)" (`scripts/estado_paginas.py`): usa la fecha real de los datos de cada módulo y, si no tiene datos propios, la hora de publicación. La etiqueta y las tarjetas del portal se ponen en ámbar si la fecha supera el máximo permitido (6 horas para datos que cambian a diario, 72 horas para Grupo Niche, 3 horas para la publicación). El resumen queda en `estado-paginas.json`.

Después de cada despliegue, el job `verificar` (`scripts/verificar_publicacion.py`) descarga el sitio publicado y comprueba que todas las páginas llevan el corte nuevo y datos al día. Si algo falla, abre o actualiza el issue "Alerta: páginas de Willy Digital sin actualizar"; cuando una ejecución posterior lo verifica todo, lo cierra.
