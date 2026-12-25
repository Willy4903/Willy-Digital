"""Convierte el wikitexto de planteles (Wikipedia, CC BY-SA) en planteles.json: {equipo: [[nombre, pos, dorsal, nac, partidos, club], ...]}"""
import re, os, json, unicodedata
from mh import W
D = f'{W}/wiki'; rd = lambda p: open(f'{D}/{re.sub("[^A-Za-z0-9]", "_", p)}.txt').read()
limpia = lambda s: re.sub(r'\{\{.*?\}\}|<ref.*?(</ref>|/>)|<[^>]+>|\'\'+', '', s).strip()
def campos(t):
    d = {}; depth = 0; cur = ''; out = []
    for i, c in enumerate(t):
        if t[i:i+2] in ('[[', '{{'): depth += 1
        if t[i:i+2] in (']]', '}}'): depth -= 1
        if c == '|' and depth <= 1: out.append(cur); cur = ''
        else: cur += c
    out.append(cur)
    for x in out[1:]:
        if '=' in x: k, v = x.split('=', 1); d[k.strip().lower()] = v.strip()
    return d
def plantillas(t):
    for m in re.finditer(r'\{\{ ?(?:nat )?(?:fs|football squad)[ _a-z0-9]*player', t, re.I):
        i = m.start(); d = 0; j = i
        while j < len(t):
            if t[j:j+2] == '{{': d += 1; j += 2; continue
            if t[j:j+2] == '}}': d -= 1; j += 2
            else: j += 1; continue
            if d == 0: break
        yield i, campos(t[i:j-2])
def nombre(s):
    m = re.search(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]', s); n = (m.group(2) or m.group(1)) if m else s
    return re.sub(r'\s*\(.*?\)', '', limpia(n)).strip()
def jug(d):
    n = nombre(d.get('name', '') or (d.get('first', '')+' '+d.get('last', '')).strip()); c = d.get('club', ''); no = re.sub(r'\D', '', limpia(d.get('no', '')))
    m = re.search(r'\d+', limpia(d.get('caps', ''))); return [n, (d.get('pos', 'MF') or 'MF')[:2].upper(), int(no) if no else 0, d.get('nat', '')[:20], int(m.group()) if m else 0, nombre(c) if c else '']
R = {}
wc = rd('2026 FIFA World Cup squads'); sec = re.split(r'\n===\s*([^=]+?)\s*===', wc)
for t, b in zip(sec[1::2], sec[2::2]):
    q = [jug(d) for _, d in plantillas(b)]
    if len(q) > 10: R['N:'+limpia(t)] = q
for e in "Peru Chile Venezuela Bolivia Costa_Rica Jamaica Italy Denmark Poland Ukraine Serbia Hungary Nigeria Cameroon".split():
    e = e.replace('_', ' '); t = rd(e+' national football team'); i = t.lower().find('current squad'); t = t[i:]; c = re.search(r'\n===?=?\s*(Recent call|Previous|Notable|Records|Individual)', t); t = t[:c.start()] if c else t
    R['N:'+e] = [jug(d) for _, d in plantillas(t)][:26]
for l in open('clubes.txt'):
    if l.strip() and l[0] not in '#@':
        p = l.split('|')[0]
        try: t = rd(p)
        except FileNotFoundError: R['C:'+p] = []; continue
        q = []; 
        for i, d in plantillas(t):
            h = [m for m in re.finditer(r'\n(==+)\s*(.*?)\s*\1', t[:i])]; hs = h[-1].group(2).lower() if h else ''
            if q and re.search(r'loan|reserve|academy|youth|under|retired|women|other players|b team|u-?\d\d|out', hs): continue
            pre = t[max(0, i-700):i].lower()
            j = jug(d); q.append(j) if j[0] and j[0] not in [x[0] for x in q] else None
        R['C:'+p] = q
json.dump(R, open('planteles.json', 'w'), ensure_ascii=False)
if __name__ == '__main__':
    print({k: len(v) for k, v in R.items() if len(v) < 20 or len(v) > 34})
    miss = [l.split('|')[0] for l in open('selecciones.txt') if l[0] != '#' and l.strip() and 'N:'+l.split('|')[0] not in R]; print('faltan', miss)
    for k in ['N:Peru', 'C:Real Madrid CF', 'C:FC Barcelona', 'C:Universitario de Deportes', 'C:Club Alianza Lima', 'C:Sporting Cristal']: print(k, '; '.join(f'{x[2]} {x[0]} {x[1]}' for x in R[k]))
