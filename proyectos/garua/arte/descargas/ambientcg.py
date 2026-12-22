import urllib.request, zipfile, io, os, concurrent.futures as cf
L=['Leaking001','Leaking003','Leaking004','Leaking006','Leaking016C','Leaking012C','SurfaceImperfections003','SurfaceImperfections013','Fingerprints002','Fabric063','Fabric030','Metal046B','Metal009','Metal041A','Rubber004']
def b(a):
    if os.path.isdir(a): return a,'ya'
    for s in ('2K-JPG','2K-PNG'):
        try:
            d=urllib.request.urlopen(urllib.request.Request(f'https://ambientcg.com/get?file={a}_{s}.zip',headers={'User-Agent':'asset-fetch/1.0'}),timeout=90).read()
            z=zipfile.ZipFile(io.BytesIO(d)); os.makedirs(a,exist_ok=True)
            for n in z.namelist():
                if n.lower().endswith(('.jpg','.png')): open(os.path.join(a,os.path.basename(n)),'wb').write(z.read(n))
            return a,sorted(os.listdir(a))
        except Exception as e: r=str(e)
    return a,'ERROR '+r
with cf.ThreadPoolExecutor(6) as ex:
    for r in ex.map(b,L): print(*r)
