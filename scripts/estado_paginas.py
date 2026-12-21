#!/usr/bin/env python3
"""Sella cada página publicada con el día y la hora de su actualización.

Uso: python scripts/estado_paginas.py _site

- Lee la hora del corte en _site/sync-status.json (synced_at).
- Para cada módulo busca la fecha real de sus datos (si los tiene).
- Inserta en el index.html de cada módulo una etiqueta visible con
  "Actualizado dd/mm/aaaa hh:mm (Lima)" y la hora de publicación.
- Escribe _site/estado-paginas.json, que usan el portal y la verificación.
- Emite avisos (::warning::) si los datos de un módulo están atrasados.
"""
import html
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

LIMA = timezone(timedelta(hours=-5), "Lima")

# id, nombre, página, archivo de datos, clave de fecha, horas máximas de antigüedad
MODULOS = [
    ("portal", "Portal Willy Digital", "index.html", None, None, None),
    ("ia-radar", "IA Radar", "taller-estadistica-garrita/index.html",
     "taller-estadistica-garrita/data/current/status.json", "updated_at", 6),
    ("futbol", "Fútbol internacional", "taller-estadistica-garrita/futbol/index.html",
     "taller-estadistica-garrita/futbol/data/health.json", "checked_at", 6),
    ("liga1", "Liga 1", "taller-estadistica-garrita/liga1/index.html",
     "taller-estadistica-garrita/liga1/data/live.json", "updated_at", 6),
    ("etica-ia", "IA Responsable", "taller-estadistica-garrita/etica-ia/index.html",
     "taller-estadistica-garrita/etica-ia/data/news.json", "updated", 6),
    ("dengue", "Vigía Dengue", "taller-estadistica-garrita/dengue/index.html",
     "taller-estadistica-garrita/dengue/data/global.json", "actualizado", 36),
    ("ingles", "Inglés con input", "demo-taller-ia/ingles-input/index.html", None, None, None),
    ("peru-en-claro", "Perú en Claro", "demo-taller-ia/peru-en-claro/index.html",
     "demo-taller-ia/peru-en-claro/data/noticias.json", "generado", 6),
    ("grupo-niche", "Grupo Niche", "demo-taller-ia/grupo-niche/index.html",
     "demo-taller-ia/grupo-niche/catalogo-musicbrainz.json", "checked_at", 72),
    ("observatorio", "Observatorio El Niño", "observatorio-elnino-peru/index.html",
     "observatorio-elnino-peru/data/manifest.json", "generated_at", 6),
    ("salar-rojo", "Salar Rojo", "demo-taller-ia/salar-rojo/index.html", None, None, None),
    ("simulador", "Simulador Liga 1", "demo-taller-ia/index.html", None, None, None),
]

# Publicación: si el corte de código tiene más de 3 horas, la cadena se detuvo.
MAX_HORAS_PUBLICACION = 3


def leer_fecha(valor):
    if not isinstance(valor, str) or not valor:
        return None
    try:
        t = datetime.fromisoformat(valor.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=LIMA)


def fmt(t):
    return t.astimezone(LIMA).strftime("%d/%m/%Y %H:%M")


def etiqueta(mod, corte, datos, max_h):
    """HTML autónomo (estilos y script en línea) que no depende del módulo."""
    pub = corte.astimezone(LIMA)
    if datos:
        d = datos.astimezone(LIMA)
        principal = f"Actualizado {d:%d/%m/%Y %H:%M}"
        segunda = f"publicado {pub:%H:%M}" if d.date() == pub.date() else f"publicado {pub:%d/%m/%Y %H:%M}"
        texto = f"{principal} · {segunda} (Lima)"
        ref = datos
    else:
        texto = f"Actualizado {pub:%d/%m/%Y %H:%M} (Lima)"
        ref = corte
        max_h = MAX_HORAS_PUBLICACION
    titulo = f"Publicación: {fmt(corte)} (Lima)"
    if datos:
        titulo += f" · Datos de la fuente: {fmt(datos)} (Lima)"
    return (
        f'\n<!-- wd-actualizado -->'
        f'<div id="wd-actualizado" role="status" data-wd-modulo="{mod}" '
        f'data-wd-corte="{corte.isoformat()}" data-wd-ref="{ref.isoformat()}" data-wd-max="{max_h}" '
        f'title="{html.escape(titulo)}">'
        f'<span class="wd-punto"></span><span class="wd-texto">{html.escape(texto)}</span>'
        f'<button type="button" aria-label="Ocultar fecha de actualización">×</button></div>'
        '<style>#wd-actualizado{position:fixed;right:10px;bottom:10px;z-index:2147483000;display:flex;'
        'align-items:center;gap:7px;max-width:calc(100vw - 20px);padding:5px 6px 5px 11px;border-radius:999px;'
        'background:rgba(9,26,46,.92);color:#edf4fa;border:1px solid #ffffff2e;font:500 12px/1.3 system-ui,sans-serif;'
        'box-shadow:0 2px 10px #0006;pointer-events:auto}#wd-actualizado .wd-punto{width:8px;height:8px;'
        'border-radius:50%;background:#3ecf8e;flex:none}#wd-actualizado.wd-atrasado .wd-punto{background:#e8a537}'
        '#wd-actualizado button{all:unset;cursor:pointer;padding:0 6px;font-size:15px;line-height:1;opacity:.7}'
        '#wd-actualizado button:hover{opacity:1}@media print{#wd-actualizado{display:none}}</style>'
        '<script>(function(){var e=document.getElementById("wd-actualizado");if(!e)return;'
        'try{if(sessionStorage.getItem("wd-oculto"))e.style.display="none";}catch(_){}'
        'e.querySelector("button").onclick=function(){e.style.display="none";'
        'try{sessionStorage.setItem("wd-oculto","1");}catch(_){}};'
        'var h=(Date.now()-new Date(e.dataset.wdRef).getTime())/36e5;'
        'if(h>+e.dataset.wdMax){e.classList.add("wd-atrasado");'
        'e.querySelector(".wd-texto").textContent+=" · atrasado";}})();</script>'
        '<!-- /wd-actualizado -->\n'
    )


def insertar(pagina, bloque):
    s = pagina.read_text(encoding="utf-8")
    ini, fin = s.find("<!-- wd-actualizado -->"), s.find("<!-- /wd-actualizado -->")
    if ini != -1 and fin != -1:
        s = s[:ini] + s[fin + len("<!-- /wd-actualizado -->"):]
    i = s.lower().rfind("</body>")
    s = s[:i] + bloque + s[i:] if i != -1 else s + bloque
    pagina.write_text(s, encoding="utf-8")


def main(raiz):
    raiz = Path(raiz)
    corte = leer_fecha(json.loads((raiz / "sync-status.json").read_text())["synced_at"])
    ahora = datetime.now(timezone.utc)
    estado, avisos = [], 0
    for mod, nombre, ruta, archivo, clave, max_h in MODULOS:
        pagina = raiz / ruta
        fila = {"id": mod, "nombre": nombre, "ruta": ruta, "publicado": corte.isoformat(),
                "datos": None, "max_horas": max_h, "estado": "ok", "detalle": ""}
        datos = None
        if archivo:
            try:
                datos = leer_fecha(json.loads((raiz / archivo).read_text(encoding="utf-8")).get(clave))
            except (OSError, ValueError, AttributeError) as e:
                fila["detalle"] = f"No se pudo leer {archivo}: {e}"
            if datos:
                fila["datos"] = datos.isoformat()
                edad = (ahora - datos).total_seconds() / 3600
                if edad > max_h:
                    fila["estado"] = "atrasado"
                    fila["detalle"] = f"Datos con {edad:.1f} h de antigüedad (máximo {max_h} h)"
            else:
                fila["estado"] = "sin_fecha"
                fila["detalle"] = fila["detalle"] or f"{archivo} no trae la fecha '{clave}'"
        if not pagina.is_file():
            fila["estado"] = "sin_pagina"
            fila["detalle"] = f"No existe {ruta}"
        else:
            insertar(pagina, etiqueta(mod, corte, datos, max_h))
        if fila["estado"] != "ok":
            avisos += 1
            print(f"::warning title={nombre}::{fila['detalle']}")
        estado.append(fila)
        print(f"{nombre:24} {fila['estado']:10} datos={fmt(datos) if datos else '-':17} publicado={fmt(corte)}")
    (raiz / "estado-paginas.json").write_text(
        json.dumps({"corte": corte.isoformat(), "generado": ahora.isoformat(), "modulos": estado},
                   ensure_ascii=False, indent=2), encoding="utf-8")
    faltan = [f["nombre"] for f in estado if f["estado"] == "sin_pagina"]
    if faltan:
        sys.exit("Faltan páginas: " + ", ".join(faltan))
    print(f"Sellado completo: {len(estado)} páginas, {avisos} con aviso.")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "_site")
