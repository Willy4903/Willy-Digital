import json, unicodedata, re, hashlib
R = json.load(open('planteles.json')); L = lambda f: [l.rstrip('\n') for l in open(f) if l.strip() and l[0] != '#']
sel = [l.split('|') for l in L('selecciones.txt')]; clubs = []; lig = []
for l in L('clubes.txt'):
    if l[0] == '@': lig.append(l[1:].split('|'))
    else: clubs.append([lig[-1][0]]+l.split('|'))
PAIS = {}
NC = dict(ARG='Argentina',BRA='Brazil',URU='Uruguay',COL='Colombia',ECU='Ecuador',PAR='Paraguay',PER='Peru',CHI='Chile',VEN='Venezuela',BOL='Bolivia',MEX='Mexico',USA='United States',CAN='Canada',PAN='Panama',CUW='Curaçao',CUR='Curaçao',HAI='Haiti',CRC='Costa Rica',JAM='Jamaica',ESP='Spain',FRA='France',ENG='England',POR='Portugal',GER='Germany',NED='Netherlands',BEL='Belgium',CRO='Croatia',SUI='Switzerland',AUT='Austria',NOR='Norway',SCO='Scotland',SWE='Sweden',TUR='Turkey',CZE='Czech Republic',BIH='Bosnia and Herzegovina',ITA='Italy',DEN='Denmark',POL='Poland',UKR='Ukraine',SRB='Serbia',HUN='Hungary',MAR='Morocco',SEN='Senegal',EGY='Egypt',ALG='Algeria',TUN='Tunisia',CIV='Ivory Coast',GHA='Ghana',RSA='South Africa',CPV='Cape Verde',COD='DR Congo',NGA='Nigeria',CMR='Cameroon',JPN='Japan',KOR='South Korea',IRN='Iran',AUS='Australia',KSA='Saudi Arabia',QAT='Qatar',UZB='Uzbekistan',JOR='Jordan',IRQ='Iraq',NZL='New Zealand')
NC['Czechia'] = 'Czech Republic'; NC['Türkiye'] = 'Turkey'; NC["Côte d'Ivoire"] = 'Ivory Coast'
CF = {c[1]: int(c[4]) for c in clubs}
sl = lambda s: re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
CS = {}
for c in clubs: 
    for v in {c[1], re.sub(r'\b(F\.?C\.?|CF|SC|AC|AS|SS|SSC|BC|RC|OGC|1909|1907|1899|04|Club|Atlético|S\.L\.|\(football\)|S\.K\.|C\.S\.D\.|CR|SE|EC|FR|FBPA|TSG|VfB|SFC)\b', '', c[1]).strip()}: CS[sl(v)] = int(c[4])
CS.update({sl(k): v for k, v in {'Atlético Madrid':85,'Bayern Munich':90,'Paris Saint-Germain':90,'PSV':80,'Al-Nassr':79,'Al-Hilal':80,'Brighton & Hove Albion':82,'Crystal Palace':82,'Brentford':80,'Everton':80,'Fulham':80,'Bournemouth':81,'Wolverhampton Wanderers':77,'Leeds United':78,'Sunderland':79,'Burnley':76,'Girona':78,'Osasuna':78,'Rayo Vallecano':79,'Fenerbahçe':80,'Beşiktaş':78,'Al-Ahli':80,'Al-Ittihad':79,'Feyenoord':79,'Club Brugge':78,'Udinese':78,'Torino':78,'Lausanne':72}.items()})
def base(eq, F, j, nat):
    n, pos, no, na, caps, club = j
    if nat: r = .55*F+.45*CS.get(sl(club), F-7)-2.6+min(caps, 60)/60*4
    else: r = F-3.2+(2.2 if 0 < no <= 11 else .8 if no <= 23 and no else -1.5)
    return r+(int(hashlib.md5(n.encode()).hexdigest()[:4], 16) % 7-3)*.45
def elegir(js, rat, cupo=dict(GK=2, DF=7, MF=6, FW=6)):
    out = []
    for p, k in cupo.items(): out += sorted([j for j in js if j[1] == p], key=lambda j: -rat(j)-(4 if j[0] in ST else 0))[:k]
    return out
NAT_T = {  # media, dispersion, rasgo asiatico, prob. de cabello claro
 'Senegal': (.9, .05, 0, 0), 'Ivory Coast': (.87, .06, 0, 0), 'Ghana': (.88, .05, 0, 0), 'Nigeria': (.88, .05, 0, 0), 'Cameroon': (.88, .05, 0, 0), 'DR Congo': (.87, .05, 0, 0), 'Haiti': (.86, .06, 0, 0), 'Jamaica': (.82, .08, 0, 0), 'Curaçao': (.76, .1, 0, 0), 'Cape Verde': (.7, .12, 0, 0), 'South Africa': (.84, .07, 0, 0), 'Panama': (.72, .12, 0, 0),
 'Ecuador': (.74, .14, .05, 0), 'Colombia': (.55, .18, .05, 0), 'Peru': (.47, .09, .25, 0), 'Bolivia': (.48, .07, .35, 0), 'Venezuela': (.45, .13, .05, 0), 'Brazil': (.42, .16, 0, .03), 'Paraguay': (.33, .08, .05, .02), 'Uruguay': (.25, .07, 0, .06), 'Argentina': (.25, .06, 0, .06), 'Chile': (.35, .07, .1, .02), 'Mexico': (.4, .08, .15, 0), 'Costa Rica': (.4, .12, .05, 0),
 'Morocco': (.42, .07, 0, 0), 'Algeria': (.38, .06, 0, 0), 'Tunisia': (.38, .06, 0, 0), 'Egypt': (.46, .07, 0, 0), 'Saudi Arabia': (.6, .13, 0, 0), 'Qatar': (.55, .13, 0, 0), 'Jordan': (.4, .05, 0, 0), 'Iraq': (.4, .05, 0, 0), 'Iran': (.34, .05, 0, 0), 'Uzbekistan': (.27, .05, .6, 0), 'Japan': (.24, .05, 1, .04), 'South Korea': (.22, .04, 1, .03),
 'Turkey': (.27, .05, 0, .05), 'Spain': (.2, .05, 0, .08), 'Portugal': (.25, .06, 0, .04), 'Italy': (.2, .05, 0, .08), 'France': (.24, .08, 0, .15), 'England': (.13, .05, 0, .35), 'Scotland': (.09, .04, 0, .45), 'Germany': (.13, .05, 0, .4), 'Netherlands': (.12, .05, 0, .5), 'Belgium': (.14, .05, 0, .4), 'Norway': (.08, .03, 0, .65), 'Sweden': (.09, .04, 0, .6), 'Denmark': (.09, .03, 0, .6), 'Australia': (.14, .06, 0, .4), 'New Zealand': (.14, .06, 0, .4), 'United States': (.2, .08, 0, .25), 'Canada': (.2, .09, 0, .25)}
def num(s): return float(s)
ST = {}; ROSTROS = json.load(open('rostros.json')); CORTE = set('al la px pz si nu li en co du ri me tr rn rl rz mo cr pu'.split())
for l in L('estrellas.txt'):
    p = l.split('|'); lk = dict(t=num(p[4])); 
    if p[5]: lk['corte'] = p[5]
    lk['pc'] = p[6]; b = [num(x) for x in p[7].split(',')]
    if any(b): lk['barba'] = b
    m = {}
    for kv in [x for x in p[8].split(';') if x]:
        k, v = kv.split('=')
        q = dict(ed='edad', f='fade', cG='cejaG', cF='cejaF', oj='ojo', tI='tatI', tD='tatD', v='vincha', an='ancho').get(k, k)
        if k in ('bc', 'cc', 'v', 'cp'): lk[q] = v
        elif k in ('afr', 'asi', 'ed', 'f', 'cG', 'cF', 'oj', 'tI', 'tD', 'an', 'craneo', 'labio'): lk[q] = num(v)
        elif k in CORTE: lk.setdefault('pelo', {})[k] = num(v)
        else: m['gradoEdad' if k == '_' else k] = num(v)
    if 'edad' in m: lk['edad'] = m.pop('edad')
    r = ROSTROS.get(p[0]); m = {**(r['m'] if r else {}), **m}   # proporciones medidas (rostros.json); lo escrito en extras manda
    if r and 'cej' in r: lk['cej'] = r['cej']
    if m: lk['m'] = m
    lk['fe'] = p[9]; ST[p[0]] = (int(p[1]), p[2], int(p[3]), lk)
OSC = {}
for l in L('oscuros.txt'):
    t, ns = l.split(':', 1)
    for n in ns.split(','): OSC.setdefault(n.strip(), float(t))
PU = {}
for l in L('puestos.txt'):
    t, ns = l.split(':', 1)
    for n in ns.split(','): PU.setdefault(n.strip(), t)
FIC = {'PER': ('Luis José Carlos Jorge Víctor Miguel Renzo Kevin Diego Brayan Aldo Jhon Edwin César Marcos Wilmer Franco Piero Ángel Junior Raúl Gerson Iván Percy'.split(), 'Quispe Flores Huamán Rojas Mamani Sánchez Vargas Ramos Chávez Ccori Paredes Salas Cárdenas Rivera Torres Medina Aguilar Ñahui Palomino Espinoza Cruz Zevallos Loayza Pinto'.split())}
PERU = [('Pedro Gallese','GK',1),('Diego Enríquez','GK',12),('Luis Advíncula','DF',17),('Miguel Araujo','DF',2),('Renzo Garcés','DF',6),('Marcos López','DF',20),('Oliver Sonne','DF',22),('Luis Abram','DF',4),('César Inga','DF',3),('Renato Tapia','MF',13),('Yoshimar Yotún','MF',19),('André Carrillo','MF',18),('Piero Quispe','MF',23),('Wilder Cartagena','MF',16),('Jairo Concha','MF',8),('Edison Flores','FW',10),('Gianluca Lapadula','FW',14),('Paolo Guerrero','FW',9),('Bryan Reyna','FW',11),('Alex Valera','FW',7),('Joao Grimaldo','FW',21),('Kenji Cabrera','FW',15)]
def kit(p, extra=''):
    d, c1, c2, sc, mc, nc, v = p.split(','); k = dict(d=d, c1=c1, c2=c2, sc=sc, mc=mc, nc=nc, v=v)
    for e in extra.split(';'):
        if e.startswith('mangas='): k['mg'] = e[7:]
        if e.startswith('n='): k['n'] = int(e[2:])
    if d in ('rayas', 'cuadros', 'aros', 'mitades', 'banda', 'franja'): k['nb'] = c1 if nc.lower() != c1.lower() else c2
    return k
lum = lambda h: (int(h[1:3], 16)*.3+int(h[3:5], 16)*.59+int(h[5:7], 16)*.11)/255
def visita(k):
    if lum(k['c1']) > .6: base = k['c2'] if lum(k['c2']) < .45 else ('#14213d' if lum(k['sc']) > .4 else k['sc']); return dict(d='liso', c1=base, c2='#ffffff', sc=base, mc=base, nc='#ffffff', v=k['c1'] if k['c1'] != '#ffffff' else '#e9e9e9')
    ac = k['c1'] if lum(k['c1']) < .6 else '#111111'; return dict(d='liso', c1='#f5f5f3', c2=ac, sc='#f5f5f3', mc='#f5f5f3', nc=ac, v=ac)
BAN = {l.split()[0]: l.split()[1:] for l in open('banderas.txt') if l.strip()}
eqs, usados = [], {}
def equipo(id, n, s, F, k, liga, js, nat, sp=None, conf=None):
    h = int(hashlib.md5(id.encode()).hexdigest()[:6], 16)
    def rat(j):
        r = base(id, F, j, nat)
        if j[0] in ST and (j[1] == ST[j[0]][1] or j[0] not in ('Danilo', 'Pedro', 'Hulk')): r = ST[j[0]][0]
        return r
    if id == 'N:Peru':
        js = [[a, p, d, 'PER', 40, ''] for a, p, d in PERU]
    if len(js) < 16:
        a, b = FIC['PER']; js = list(js); need = dict(GK=2, DF=7, MF=6, FW=5)
        for p, c in need.items():
            have = sum(j[1] == p for j in js)
            for i in range(c-have): x = h+i*37+ord(p[0])*11; js.append([a[x % len(a)]+' '+b[(x//7+i*5) % len(b)], p, 0, 'PER', 0, ''])
    el = elegir(js, rat); us = {j[2] for j in el if j[2]}; seen = set(); out = []
    libres = iter([x for x in list(range(2, 40))+[1] if x not in us])
    for j in el:
        d = j[2]
        if not d or d in seen: d = next(libres)
        seen.add(d); na = NC.get(j[3], j[3]) if not nat else id[2:]; q = NAT_T.get(na, (.2, .07, 0, .2)); hh = int(hashlib.md5(j[0].encode()).hexdigest()[:8], 16)
        t = OSC.get(j[0], min(.95, max(.03, q[0]+((hh % 1000)/500-1)*q[1]))); r = round(min(94, rat(j)))
        pu = PU.get(j[0]) or {'GK': 'PO', 'DF': 'DF', 'MF': 'MC', 'FW': 'DE'}[j[1]]
        out.append([j[0], pu, d, r, round(t*100), round(q[2]*100), round(q[3]*100)]); usados[j[0]] = 1
    if sp: k['sp'] = sp
    cols = [c for c in (k['c1'], k['c2'], k['sc']) if True]; k['es'] = dict(f=h % 4, p=1+h//7 % 5, a=k['c2'] if k['c2'] != k['c1'] else k['v'], b=k['c1'], c=k['nc'] if k['nc'] not in (k['c1'],) else '#ffffff', t=(s[0] if not nat else ''))
    if nat: k['es'] = dict(f=1, a=k['c1'], b=k['c2'], c='#ffffff', fl=BAN[s])
    v = visita(k); v['es'] = k['es']; v.update({'sp': sp} if sp else {})
    eqs.append(dict(id=s if nat else liga+'-'+s, n=n, s=s, f=F, k=k, v=v, l=liga, j=out, **({'c': conf} if conf else {})))
for s in sel: equipo('N:'+s[0], s[1], s[2], int(s[3]), kit(s[4]), 'SEL', R['N:'+s[0]], True, conf=s[5])
for c in clubs: equipo('C:'+c[1], c[2], c[3], int(c[4]), kit(c[5], c[7] if len(c) > 7 else ''), c[0], R['C:'+c[1]], False, sp=c[6])
wc = [s[2] for s in sel if s[0] in {k[2:] for k in list(R)[:48]}]
json.dump(dict(corte='25/12/2026', ligas=[dict(k=a, n=b, p=c) for a, b, c in lig], mundial=wc, equipos=eqs, estrellas={n: dict(cm=v[2], **v[3]) for n, v in ST.items() if n in usados}), open('../assets/equipos.json', 'w'), ensure_ascii=False, separators=(',', ':'))
if __name__ == '__main__':
    import os; print(len(eqs), 'equipos', len(usados), 'jugadores', len(wc), 'mundialistas', os.path.getsize('../assets/equipos.json')//1024, 'KB'); print('estrellas sin equipo:', [n for n in ST if n not in usados]); print(set(sum([[x['fe']] for x in [v[3] for v in ST.values()]], [])))
    for e in eqs:
        if e['s'] in ('ARG', 'PER', 'MBL', 'CRL', 'ILV'): print(e['id'], e['n'], '; '.join(f'{j[2]} {j[0]} {j[1]} {j[3]}' for j in e['j']))
