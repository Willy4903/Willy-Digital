#!/usr/bin/env python3
"""Catálogo bibliográfico complementario. No descarga audio ni letras."""
import datetime as dt
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "catalogo-musicbrainz.json"
ARTIST = "5436ce22-af50-4714-addc-afd5d2efc77f"
BASE = "https://musicbrainz.org/ws/2/"
UA = "WillyDigitalNicheArchive/1.0 (https://github.com/Willy4903/demo-taller-ia)"
def get(resource, params):
    url = BASE + resource + "?" + urllib.parse.urlencode({**params, "fmt":"json"})
    for attempt in range(3):
        time.sleep(1.2 + attempt*3)
        try:
            req = urllib.request.Request(url, headers={"User-Agent":UA,"Accept":"application/json"})
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.load(r)
        except (OSError, ValueError):
            if attempt == 2:
                raise
def main():
    now = dt.datetime.now(dt.timezone.utc)
    if OUT.exists():
        prior = json.loads(OUT.read_text())
        if now-dt.datetime.fromisoformat(prior["checked_at"]) < dt.timedelta(hours=24):
            print("Catálogo consultado hace menos de 24 horas")
            return
    releases = []
    offset = 0
    while True:
        result=get("release", {"artist":ARTIST,"status":"official","inc":"recordings+release-groups","limit":25,"offset":offset})
        batch=result["releases"]
        releases.extend(batch)
        offset+=len(batch)
        if offset>=result["release-count"]:
            break
        if not batch or offset>5000:
            raise ValueError("Paginación incompleta")
    # Elegir una edición fechada con pistas por grupo discográfico.
    chosen={}
    for release in releases:
        group=release.get("release-group") or {}
        date=release.get("date") or ""
        if not group.get("id") or not date[:4].isdigit():
            continue
        tracks=[t for m in release.get("media",[]) for t in m.get("tracks",[])]
        if not tracks:
            continue
        key=group["id"]
        rank=(date, -len(tracks), release["id"])
        if key not in chosen or rank<chosen[key][0]:
            chosen[key]=(rank, release, tracks)
    rows=[]
    for _, release, tracks in chosen.values():
        group=release["release-group"]
        for track in tracks:
            recording=track.get("recording") or {}
            if not recording.get("id") or not track.get("title"):
                continue
            rows.append({"title":track["title"],"album":release["title"],"year":int(release["date"][:4]),"edition_date":release["date"],"kind":group.get("primary-type") or "Por confirmar","duration_ms":track.get("length"),"recording_id":recording["id"],"release_id":release["id"]})
    rows.sort(key=lambda r:(r["year"],r["album"].casefold(),r["title"].casefold()))
    if len(rows)<40:
        raise ValueError("Catálogo insuficiente; se conserva el anterior")
    if OUT.exists() and len(rows)<len(prior["rows"])*0.8:
        raise ValueError("Caída anómala de cobertura; se conserva el anterior")
    data={"checked_at":now.isoformat(),"artist_id":ARTIST,"releases":len(chosen),"rows":rows}
    tmp=OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    tmp.replace(OUT)
    print(f"{len(rows)} pistas de {len(chosen)} ediciones")
if __name__=="__main__":
    main()
