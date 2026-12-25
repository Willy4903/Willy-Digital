import urllib.request, urllib.parse, json, re, os, sys, concurrent.futures as cf, time
from mh import W
D = f'{W}/wiki'; os.makedirs(D, exist_ok=True)
pages = ['2026 FIFA World Cup squads']+[l.split('|')[0] for l in open('clubes.txt') if l.strip() and l[0] not in '#@']
sel = [l.split('|')[0] for l in open('selecciones.txt') if l.strip() and l[0] != '#']
extra = "Peru Chile Venezuela Bolivia Costa_Rica Jamaica Italy Denmark Poland Ukraine Serbia Hungary Nigeria Cameroon".split()
pages += [e.replace('_', ' ')+' national football team' for e in extra]
def g(p):
    f = f'{D}/{re.sub("[^A-Za-z0-9]", "_", p)}.txt'
    if os.path.exists(f) and os.path.getsize(f) > 2000: return p, 'ok'
    for i in range(5):
        try:
            u = 'https://en.wikipedia.org/w/index.php?action=raw&title='+urllib.parse.quote(p.replace(' ', '_')); t = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (squad reader)'}), timeout=15).read().decode()
            m = re.match(r'\s*#REDIRECT\s*\[\[([^\]#|]+)', t, re.I)
            if m: p = m.group(1); continue
            open(f, 'w').write(t); return p, len(t)
        except Exception as e: err = str(e); time.sleep(1.5+i*1.5)
    return p, 'ERR '+err
with cf.ThreadPoolExecutor(6) as ex:
    for p, r in ex.map(g, pages):
        if r != 'ok': print(p, r, end='; ') if isinstance(r, str) else None
# Colo-Colo guarda su plantel en una plantilla aparte
f = f'{D}/Colo_Colo.txt'; t = open(f).read()
if 'Fs2 player' not in t:
    p = urllib.request.urlopen(urllib.request.Request('https://en.wikipedia.org/w/index.php?action=raw&title=Template:Colo-Colo_squad', headers={'User-Agent': 'Mozilla/5.0 (squad reader)'}), timeout=15).read().decode(); open(f, 'w').write(t.replace('{{Colo-Colo squad|format=table}}', p))
print(len(os.listdir(D)), 'de', len(pages))
