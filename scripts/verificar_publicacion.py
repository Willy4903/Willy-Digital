#!/usr/bin/env python3
"""Comprueba en el sitio publicado que todas las páginas llevan el corte esperado.

Uso: python scripts/verificar_publicacion.py URL_BASE CORTE_ISO

Reintenta durante unos minutos (GitHub Pages tarda en propagar), escribe una
tabla en GITHUB_STEP_SUMMARY y en verificacion.md, y termina con código 1 si
alguna página no se actualizó o si los datos de algún módulo están atrasados.
"""
import json
import os
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone

LIMA = timezone(timedelta(hours=-5))
INTENTOS, PAUSA = 12, 30


def bajar(url):
    sep = "&" if "?" in url else "?"
    req = urllib.request.Request(f"{url}{sep}v={int(time.time())}",
                                 headers={"Cache-Control": "no-cache", "User-Agent": "willy-digital-verificador"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def fmt(iso):
    if not iso:
        return "-"
    return datetime.fromisoformat(iso).astimezone(LIMA).strftime("%d/%m/%Y %H:%M")


def main(base, corte):
    base = base.rstrip("/") + "/"
    estado = None
    for _ in range(INTENTOS):
        try:
            estado = json.loads(bajar(base + "estado-paginas.json"))
            if estado.get("corte") == corte:
                break
        except Exception as e:  # noqa: BLE001
            print("Esperando estado-paginas.json:", e)
        time.sleep(PAUSA)
    if not estado or estado.get("corte") != corte:
        print(f"::error::El sitio no publicó el corte {corte}")
        sys.exit(1)

    pendientes = {m["id"]: m for m in estado["modulos"]}
    resultado = {}
    for _ in range(INTENTOS):
        for mid, m in list(pendientes.items()):
            try:
                pagina = bajar(base + m["ruta"].removesuffix("index.html"))
            except Exception as e:  # noqa: BLE001
                resultado[mid] = f"error HTTP: {e}"
                continue
            if f'data-wd-corte="{corte}"' in pagina:
                resultado[mid] = "ok"
                del pendientes[mid]
            else:
                resultado[mid] = "sin el corte nuevo"
        if not pendientes:
            break
        time.sleep(PAUSA)

    ahora = datetime.now(timezone.utc)
    filas, fallas = [], []
    for m in estado["modulos"]:
        publicada = resultado.get(m["id"]) == "ok"
        datos_ok = True
        nota = m.get("detalle") or ""
        if m.get("datos") and m.get("max_horas"):
            edad = (ahora - datetime.fromisoformat(m["datos"])).total_seconds() / 3600
            datos_ok = edad <= m["max_horas"]
            if not datos_ok:
                nota = f"datos con {edad:.1f} h (máx. {m['max_horas']} h)"
        elif m["estado"] == "sin_fecha":
            datos_ok = False
        if not publicada:
            nota = resultado.get(m["id"], "no verificada")
        ok = publicada and datos_ok
        if not ok:
            fallas.append(f"{m['nombre']}: {nota}")
        filas.append(f"| {m['nombre']} | {'Sí' if publicada else 'No'} | {fmt(m.get('datos'))} | "
                     f"{'OK' if ok else 'REVISAR'} | {nota} |")

    texto = "\n".join([
        f"## Verificación de páginas · corte {fmt(corte)} (Lima)", "",
        "| Página | Publicada con el corte | Datos de la fuente (Lima) | Estado | Nota |",
        "|---|---|---|---|---|", *filas, ""])
    print(texto)
    with open("verificacion.md", "w", encoding="utf-8") as f:
        f.write(texto)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(texto)
    if fallas:
        for x in fallas:
            print(f"::error::{x}")
        sys.exit(1)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
