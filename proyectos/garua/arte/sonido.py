"""Todo el sonido del juego, sintetizado desde cero: pasos, armas, puertas, ambientes, voces de radio y música original. Uso: python3 sonido.py [efectos] [ambientes] [musica]
Deja public/audio/*.mp3 e indice.json. Cada tira de efectos empieza con un pulso a los 50 ms: el juego lo busca para saber cuánto retraso agregó el códec."""
import sys, os, json, subprocess; import numpy as np; from scipy import signal as sg
FS = 44100; SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/audio'); TMP = '/opt/arte/audio'; os.makedirs(SAL, exist_ok=True); os.makedirs(TMP, exist_ok=True)
R = np.random.default_rng(7); n_ = lambda s: int(round(s*FS)); t_ = lambda s: np.arange(n_(s))/FS
def rui(s): return R.standard_normal(n_(s))
def filt(x, tipo, f, orden=2): return sg.sosfilt(sg.butter(orden, f, tipo, fs=FS, output='sos'), x)
bp = lambda x, a, b, o=2: filt(x, 'bandpass', [a, b], o); lp = lambda x, f, o=2: filt(x, 'lowpass', f, o); hp = lambda x, f, o=2: filt(x, 'highpass', f, o)
def env(s, a, d, p=1.): t = t_(s); return np.minimum(1, t/max(a, 1e-4))**p*np.exp(-np.maximum(0, t-a)/d)
def pon(base, x, t0, g=1.):
    i = n_(t0); x = x[:max(0, len(base)-i)]; base[i:i+len(x)] += x*g; return base
def modos(s, F, T, A, fase=True): t = t_(s); return sum(a*np.exp(-t/d)*np.sin(2*np.pi*f*t+(R.random()*6 if fase else 0)) for f, d, a in zip(F, T, A))
def barre(s, f0, f1, d=None): t = t_(s); f = f1+(f0-f1)*np.exp(-t/(d or s/3)); return np.sin(2*np.pi*np.cumsum(f)/FS)
def nor(x, p=.9): return x/max(1e-9, np.abs(x).max())*p
def funde(x, a=.002, b=.01): i, j = n_(a), n_(b); x = x.copy(); x[:i] *= np.linspace(0, 1, i); x[-j:] *= np.linspace(1, 0, j); return x
sat = lambda x, k: np.tanh(x*k)/np.tanh(k)
def sala(x, s, d, hum=5000, mez=.3, cola=None):              # reverberación corta horneada en el sonido
    r = lp(rui(s)*np.exp(-t_(s)/d), hum); r /= np.sqrt((r**2).sum()); y = np.concatenate([x, np.zeros(n_(cola or s))]); return y+sg.fftconvolve(y, r)[:len(y)]*mez

# ---------- Pasos ----------
def paso(sup):
    s = .34; o = np.zeros(n_(s)); dt = R.uniform(.055, .085); k = R.uniform(.85, 1.15); g2 = R.uniform(.35, .6)
    for t0, g in ((.004, 1.), (.004+dt, g2)):
        a = np.zeros(n_(.25)); golpe = barre(.12, 150*k, 62, .02)*env(.12, .002, .028)
        if sup in ('concreto', 'mojado'): a = pon(a, golpe, 0, .55); a = pon(a, bp(rui(.09), 260*k, 1300*k)*env(.09, .001, .013), 0, 1.0); a = pon(a, bp(rui(.12), 2200, 7600)*env(.12, .004, .022)*(R.random(n_(.12)) > .93)*2.4, .004, .8)
        elif sup == 'baldosa': a = pon(a, golpe, 0, .35); a = pon(a, bp(rui(.06), 700*k, 3600)*env(.06, .0008, .008), 0, 1.); a = pon(a, modos(.1, [1650*k, 2540*k, 3900], [.012, .009, .006], [.5, .4, .3]), 0, .35)
        elif sup == 'madera': a = pon(a, modos(.24, [88*k, 168*k, 262*k, 431*k, 690*k], [.055, .050, .035, .022, .012], [1, .9, .6, .45, .25]), 0, .8); a = pon(a, bp(rui(.05), 350, 2400)*env(.05, .001, .009), 0, .7)
        elif sup == 'metal': a = pon(a, modos(.25, [205*k, 476*k, 758*k, 1163*k, 1741*k, 2630*k], [.10, .12, .09, .07, .05, .03], [.8, .7, .7, .5, .4, .3]), 0, .6); a = pon(a, bp(rui(.05), 900, 5200)*env(.05, .0006, .007), 0, .9); a = pon(a, modos(.12, [2210*k, 3370*k], [.02, .02], [.4, .4]), .022, .25)
        elif sup == 'tecnico': a = pon(a, modos(.22, [122*k, 236*k, 388*k, 610*k], [.045, .040, .025, .012], [1, .7, .5, .3]), 0, .7); a = pon(a, bp(rui(.05), 500, 3000)*env(.05, .001, .007), 0, .8)
        if sup == 'mojado': a = pon(a, bp(rui(.22), 900, 6500)*env(.22, .010, .045), .004, .85); [pon(a, barre(.03, R.uniform(500, 900), R.uniform(1300, 2300), .012)*env(.03, .003, .008), R.uniform(.01, .10), .22) for _ in range(6)]
        pon(o, a, t0, g)
    pon(o, bp(rui(.3), 1500, 5200)*env(.3, .06, .07), 0, .035); return funde(nor(o, .8))

# ---------- Armas ----------
def clac(F, d=.012, s=.07): return modos(s, F, [d*R.uniform(.7, 1.3) for _ in F], [R.uniform(.5, 1) for _ in F])+bp(rui(s), 1500, 9000)*env(s, .0005, .004)*.8
def disparo(tipo):
    k = R.uniform(.96, 1.04)
    if tipo == 'vencejo':
        o = np.zeros(n_(.42)); pon(o, barre(.16, 175*k, 58, .03)*env(.16, .001, .036), 0, .9); pon(o, bp(rui(.2), 420, 2600)*env(.2, .0008, .026), 0, 1.0); pon(o, bp(rui(.22), 3500, 9000)*env(.22, .002, .040), .001, .22); pon(o, clac([1880*k, 3120, 4710]), .021, .26); pon(o, clac([1420*k, 2650, 3900, 5600], .016), .062, .34); return funde(sat(nor(o), 1.6)*.85)
    if tipo == 'tordo':
        o = np.zeros(n_(.55)); pon(o, rui(.006)*env(.006, .0002, .0015), 0, 1.6); pon(o, barre(.2, 210*k, 52, .025)*env(.2, .0006, .05), 0, 1.5); pon(o, bp(rui(.4), 180, 1500)*env(.4, .0006, .042), 0, 1.7); pon(o, bp(rui(.4), 1500, 9500)*env(.4, .0004, .020), 0, 1.4); pon(o, lp(rui(.55), 700)*env(.55, .01, .12), 0, .8); pon(o, clac([1150, 2300*k, 3700], .010), .034, .22); return funde(sat(nor(o), 2.6)*.95)
    if tipo == 'lejos':
        o = np.zeros(n_(.7)); pon(o, barre(.25, 190*k, 55, .03)*env(.25, .001, .06), 0, 1.2); pon(o, bp(rui(.5), 160, 1900)*env(.5, .001, .055), 0, 1.6); pon(o, bp(rui(.3), 1800, 6000)*env(.3, .0006, .018), 0, .8); pon(o, lp(rui(.7), 520)*env(.7, .02, .17), 0, .8); return funde(sat(nor(o), 2.0)*.9)
    if tipo == 'cernicalo':                                     # subsónico y silenciado: chasquido, golpe grave y el cierre
        o = np.zeros(n_(.9)); pon(o, rui(.006)*env(.006, .0002, .0014), 0, 1.0); pon(o, barre(.4, 165*k, 40, .04)*env(.4, .0008, .10), 0, 2.0); pon(o, bp(rui(.5), 140, 1200)*env(.5, .0008, .060), 0, 1.7); pon(o, bp(rui(.35), 1400, 7800)*env(.35, .0010, .028), 0, .75); pon(o, lp(rui(.9), 520)*env(.9, .02, .20), 0, .7); pon(o, clac([960*k, 1880, 3150, 4700], .018), .055, .30); pon(o, clac([720*k, 1540, 2760], .022), .125, .36); return funde(sat(nor(o), 2.3)*.95)
    o = np.zeros(n_(1.1)); pon(o, rui(.008)*env(.008, .0002, .002), 0, 1.6); pon(o, barre(.5, 150*k, 38, .05)*env(.5, .0008, .12), 0, 2.1); pon(o, bp(rui(.8), 110, 900)*env(.8, .0008, .10), 0, 2.2); pon(o, bp(rui(.5), 900, 8000)*env(.5, .0004, .034), 0, 1.6); pon(o, lp(rui(1.1), 420)*env(1.1, .02, .26), 0, 1.0); return funde(sat(nor(o), 3.0)*.98)
def foley(partes, s): o = np.zeros(n_(s)); [pon(o, x, t, g) for x, t, g in partes]; return funde(nor(o, .75))
roce = lambda s, a=900, b=5200, g=.4: bp(rui(s), a, b)*env(s, s*.3, s*.25)*g
def recarga(que):
    if que == 'vencejo': return foley([(clac([1700, 2900, 4300]), .02, .5), (roce(.22), .05, .5), (roce(.3), .48, .5), (clac([620, 1450, 2500], .02), .86, .8), (barre(.06, 160, 80, .02)*env(.06, .001, .02), .86, .8), (clac([1500, 2700, 4100, 6100], .018), 1.42, .9), (clac([2100, 3300]), 1.47, .5)], 1.9)
    if que == 'tordo': return foley([(clac([1300, 2300, 3600]), .02, .6), (roce(.26), .05, .5), (roce(.35), .7, .5), (clac([480, 1100, 2100], .024), 1.18, .9), (barre(.08, 140, 70, .02)*env(.08, .001, .025), 1.18, .9), (clac([980, 1900, 3100, 4600], .02), 1.86, .9), (roce(.09, 1200, 7000), 1.92, .6), (clac([820, 1750, 2900, 5200], .022), 2.05, 1.)], 2.4)
    if que == 'cernicalo': return foley([(clac([1200, 2150, 3400]), .02, .6), (roce(.26), .05, .5), (roce(.36), .78, .5), (clac([430, 1000, 1950], .026), 1.30, .95), (barre(.09, 135, 64, .02)*env(.09, .001, .026), 1.30, .9), (roce(.12, 900, 6500), 1.98, .6), (clac([820, 1700, 2900, 4400], .022), 2.06, .9), (clac([640, 1420, 2500, 4900], .026), 2.24, 1.)], 2.65)
    if que == 'cartucho': return foley([(roce(.12), 0, .5), (clac([900, 1900, 3300], .010), .12, .7), (roce(.07, 700, 3800), .13, .6), (clac([1500, 2600]), .21, .5)], .36)
    if que == 'bomba': return foley([(roce(.10, 700, 6000), .02, .7), (clac([560, 1240, 2350, 3900], .024), .10, 1.), (roce(.10, 700, 6000), .23, .7), (clac([480, 1080, 2050, 3400, 5200], .028), .33, 1.1)], .55)
def impacto(m):
    if m == 'concreto': o = np.zeros(n_(.34)); pon(o, bp(rui(.12), 600, 5200)*env(.12, .0004, .012), 0, 1.); pon(o, barre(.08, 320, 110, .015)*env(.08, .0005, .018), 0, .6); [pon(o, bp(rui(.02), 2000, 8000)*env(.02, .0005, .004), R.uniform(.03, .28), R.uniform(.05, .22)) for _ in range(14)]; return funde(nor(o, .8))
    if m == 'metal': k = R.uniform(.8, 1.25); o = np.zeros(n_(.55)); pon(o, modos(.55, [412*k, 1130*k, 1876*k, 2740*k, 4120*k, 6300], [.10, .14, .12, .09, .06, .03], [.6, .8, .8, .6, .5, .3]), 0, .5); pon(o, bp(rui(.05), 1500, 9000)*env(.05, .0003, .006), 0, 1.); return funde(nor(o, .8))
    if m == 'silba': o = np.zeros(n_(.6)); t = t_(.5); f = 2600*np.exp(-t*2.1)+900+60*np.sin(t*70); pon(o, np.sin(2*np.pi*np.cumsum(f)/FS)*env(.5, .01, .13), .02, .5); pon(o, bp(rui(.5), 1500, 4500)*env(.5, .01, .10), .02, .4); pon(o, bp(rui(.05), 1500, 9000)*env(.05, .0003, .006), 0, 1.); return funde(nor(o, .7))
    o = np.zeros(n_(.22)); pon(o, barre(.12, 210, 70, .02)*env(.12, .001, .03), 0, 1.); pon(o, bp(rui(.12), 250, 1800)*env(.12, .001, .022), 0, .9); pon(o, roce(.1, 1200, 4000), .02, .5); return funde(nor(o, .75))
def casquillo(): o = np.zeros(n_(.5)); t = 0; g = 1.; k = R.uniform(.92, 1.1); [(pon(o, modos(.16, [4630*k, 6120*k, 7480*k, 9100*k], [.035, .03, .022, .014], [1, .8, .6, .4])*env(.16, .0003, .05), t, g), t := t+R.uniform(.05, .11), g := g*.5) for _ in range(4)]; return funde(nor(o, .5))

# ---------- Armas blancas ----------
def tajo(grave=False):                                      # el aire que corta la hoja: ruido con un barrido de tono
    s = .34 if grave else .24; t = t_(s); c = s*(.52 if grave else .45); e = np.exp(-((t-c)/(s*.20))**2); f0 = 420 if grave else 900; r = rui(s); o = np.zeros(len(t)); k = R.uniform(.9, 1.12)
    for q in range(6): f = f0*k*(1+1.7*e)*(1+q*.42); fa = 2*np.pi*np.cumsum(f)/FS; b = lp(r*np.cos(fa), 260 if grave else 420)*np.cos(fa)+lp(r*np.sin(fa), 260 if grave else 420)*np.sin(fa); o += b/(1+q*.7)
    return funde(nor(o*e**1.4, .7), .004, .03)
def filo(m):
    if m == 'cuerpo': o = np.zeros(n_(.3)); pon(o, barre(.14, 190, 62, .02)*env(.14, .001, .034), 0, 1.); pon(o, bp(rui(.10), 1800, 7200)*env(.10, .002, .016), 0, .7); pon(o, bp(rui(.2), 260, 1500)*env(.2, .003, .032), .012, .9); pon(o, roce(.16, 900, 3800), .04, .5); return funde(nor(o, .8))
    if m == 'hacha': o = np.zeros(n_(.42)); pon(o, barre(.22, 150, 44, .03)*env(.22, .001, .055), 0, 1.4); pon(o, bp(rui(.2), 200, 1400)*env(.2, .001, .036), 0, 1.2); pon(o, bp(rui(.09), 1500, 6000)*env(.09, .001, .012), 0, .6); pon(o, roce(.2, 500, 3000), .05, .5); return funde(nor(o, .85))
    k = R.uniform(.92, 1.1); o = np.zeros(n_(.6)); pon(o, modos(.55, [1870*k, 2960*k, 4380*k, 6150*k, 7900], [.12, .10, .07, .045, .02], [.9, .8, .6, .4, .3]), 0, .55); pon(o, bp(rui(.06), 1200, 8500)*env(.06, .0004, .008), 0, 1.); pon(o, barre(.08, 260, 100, .015)*env(.08, .0008, .02), 0, .6); return funde(nor(o, .75))
def desenfunda(): o = foley([(roce(.12, 1800, 8200), 0, .7), (clac([1500, 2700], .008), .10, .35)], .5); t = t_(.36); pon(o, sum(np.sin(2*np.pi*f*t)*a for f, a in ((3150, .5), (4720, .4), (6480, .25)))*env(.36, .03, .09), .09, .07); return funde(nor(o, .5))

def nuevas():                                               # con su propio azar, para que los sonidos anteriores salgan idénticos
    global R; g, R = R, np.random.default_rng(91); d = {'cernicalo': [disparo('cernicalo') for _ in range(2)], 'recarga_cernicalo': [recarga('cernicalo')], 'tajo': [tajo() for _ in range(4)], 'tajo_hacha': [tajo(True) for _ in range(3)], 'filo': [filo('cuerpo') for _ in range(3)], 'filo_hacha': [filo('hacha') for _ in range(2)], 'filo_muro': [filo('muro') for _ in range(3)], 'saca': [desenfunda() for _ in range(2)], 'visor': [foley([(roce(.10, 700, 3600), 0, .5), (clac([2100, 3600], .006), .06, .35)], .2) for _ in range(2)], 'aumento': [foley([(clac([2600, 4100], .005), 0, .5), (clac([2300, 3700], .005), .05, .5)], .12)]}; R = g; return d

# ---------- Puertas, máquinas y avisos ----------
def puerta(abre):
    s = .85; o = np.zeros(n_(s)); t = t_(s); f = 78+26*np.minimum(1, t/.15)-(22*np.maximum(0, t-.6)/.25); m = sg.sawtooth(2*np.pi*np.cumsum(f)/FS)+.5*sg.sawtooth(2*np.pi*np.cumsum(f*2.01)/FS); e = np.minimum(1, t/.06)*np.clip((.74-t)/.08, 0, 1); pon(o, lp(m, 900)*e, 0, .22); pon(o, bp(rui(s), 300, 2600)*e*(.7+.3*np.sin(t*60)), 0, .30)
    pon(o, modos(.3, [118, 305, 542, 893, 1410], [.06, .05, .04, .03, .02], [1, .8, .6, .5, .3]), .0 if abre else .72, .5); pon(o, modos(.3, [96, 262, 480, 760], [.07, .06, .04, .03], [1, .9, .6, .4]), .72 if abre else .01, .8 if abre else .3); pon(o, bp(rui(.12), 2500, 8000)*env(.12, .003, .035), .02, .25); return funde(nor(o, .8))
def pitidos(F, d=.07, paso=.09, tipo='sine', cola=.1):
    o = np.zeros(n_(len(F)*paso+d+cola)); [pon(o, (np.sin(2*np.pi*f*t_(d)) if tipo == 'sine' else lp(sg.square(2*np.pi*f*t_(d)), 5200))*np.minimum(1, t_(d)/.004)*np.clip((d-t_(d))/.012, 0, 1), i*paso) for i, f in enumerate(F) if f]; return o
def campanas(notas, d=.9, paso=.13):
    o = np.zeros(n_(len(notas)*paso+d*1.6)); [pon(o, modos(d*1.5, [f, f*2.0, f*2.99, f*4.1], [d*.5, d*.3, d*.16, d*.08], [1, .35, .18, .08], False)*np.minimum(1, t_(d*1.5)/.004), i*paso) for i, f in enumerate(notas)]; return funde(nor(sala(o, 1.2, .35, 4200, .35, .5), .6), .002, .2)
def apagon():
    s = 4.2; t = t_(s); o = np.zeros(n_(s)); f = 420*np.exp(-t*1.25)+20
    for k, g in ((1, 1.), (1.503, .5), (2.01, .4), (3.98, .16)): o += g*lp(sg.sawtooth(2*np.pi*np.cumsum(f*k)/FS), 1800)*np.exp(-t*.75)
    o += lp(rui(s), 900)*np.exp(-t*1.1)*1.4; [pon(o, modos(.4, [92, 240, 455, 770], [.08, .06, .05, .03], [1, .8, .5, .4]), q, g) for q, g in ((.05, 2.2), (.55, 1.5), (.98, 1.6), (1.5, 1.2), (2.3, 1.7))]; return funde(nor(sat(o, .5), .9), .002, .5)
def compuerta():
    s = 14.4; t = t_(s); o = np.zeros(n_(s)); e = np.minimum(1, t/.8)*np.clip((13.6-t)/.5, 0, 1); f = 46+16*np.minimum(1, t/1.4); o += lp(sg.sawtooth(2*np.pi*np.cumsum(f)/FS)+.6*sg.sawtooth(2*np.pi*np.cumsum(f*1.98)/FS), 620)*e*.5+bp(rui(s), 90, 700)*e*.6
    for q in np.arange(.7, 13.4, .185): pon(o, modos(.2, [R.uniform(500, 620), R.uniform(1200, 1500), R.uniform(2300, 2900)], [.03, .025, .015], [1, .7, .5]), q+R.uniform(-.02, .02), R.uniform(.12, .32))
    [pon(o, modos(1.6, [62, 143, 251, 420, 690], [.5, .4, .3, .2, .1], [1, .9, .7, .5, .3]), q, g) for q, g in ((.02, 1.6), (13.55, 2.4))]; [pon(o, bp(rui(.7), 700, 1900)*env(.7, .25, .2)*np.sin(2*np.pi*np.cumsum(R.uniform(500, 900)+200*np.sin(t_(.7)*9))/FS), q, .5) for q in (3.1, 6.8, 10.2)]; return funde(nor(o, .85), .01, .4)
def lancha():
    s = 7.; t = t_(s); o = np.zeros(n_(s)); g = np.clip((t-1.1)/.4, 0, 1); f = 26+10*np.clip((t-1.1)/.6, 0, 1)+62*np.clip((t-2.2)/3.2, 0, 1)**1.4; fa = np.cumsum(f)/FS; m = np.tanh(3*np.sin(2*np.pi*fa)**3)+.6*np.sin(2*np.pi*fa*2+.7)+.4*np.sin(2*np.pi*fa*3.02)
    o += lp(m, 1100)*g*.8+bp(rui(s), 120, 900)*g*(.4+.6*(np.sin(2*np.pi*fa) > .2))*.7; o += bp(rui(s), 700, 5000)*np.clip((t-3)/3, 0, 1)*.35; q = (t < 1.1); o += lp(sg.sawtooth(2*np.pi*np.cumsum(118+30*np.sin(t*38))/FS), 1500)*q*np.minimum(1, t/.03)*.5; return funde(nor(o, .85), .01, .8)
def tela(s=.26): return funde(nor(bp(rui(s), 700, 4200)*env(s, .05, .06)*(1+.6*np.sin(t_(s)*90)), .4))
def voz(semilla, grave=1., largo=1.2):
    """Murmullo de radio: vocales por formantes con entonación al azar, banda estrecha y saturación. No dice nada: el texto va en los subtítulos."""
    g = np.random.default_rng(semilla); FO = {'a': (760, 1250, 2500), 'e': (480, 1850, 2550), 'i': (310, 2150, 2900), 'o': (500, 900, 2450), 'u': (340, 780, 2300)}; o = np.zeros(n_(largo+.5)); t0 = .09; f0 = (112 if grave >= 1 else 165)*g.uniform(.94, 1.06)
    while t0 < largo:
        d = g.uniform(.08, .17); v = FO['aeiou'[g.integers(5)]]; t = t_(d); p = f0*(1+.18*np.sin(t0*3.1)+g.uniform(-.08, .1)-t0*.08); src = sg.sawtooth(2*np.pi*np.cumsum(np.full(len(t), p)*(1+.02*np.sin(t*40)))/FS)+R.standard_normal(len(t))*.12; x = sum(bp(src, f*.88, f*1.12)*q for f, q in zip(v, (1, .8, .5)))*np.minimum(1, t/.02)*np.clip((d-t)/.03, 0, 1); pon(o, x, t0, g.uniform(.6, 1.))
        if g.random() < .5: pon(o, bp(rui(.05), 2200, 6500)*env(.05, .01, .014), t0-.02, .35)
        t0 += d+g.choice([.005, .02, .06, .14], p=[.4, .3, .2, .1])
    x = sat(nor(bp(o, 380, 2900, 3)), 3.2)*.8; e = np.clip((largo+.12-np.arange(len(x))/FS)/.02, 0, 1); x = x*e+bp(rui(len(x)/FS), 700, 3800)*.045*e; clic = bp(rui(.03), 900, 4500)*env(.03, .001, .008); pon(x, clic, .01, .5); pon(x, bp(rui(.09), 800, 4200)*env(.09, .002, .03), largo+.12, .5); return funde(nor(x, .7), .002, .03)

# ---------- Señales periódicas ----------
def rper(L, forma):                                         # ruido periódico de L segundos con el espectro dado
    N = n_(L); f = np.fft.rfftfreq(N, 1/FS); m = forma(np.maximum(f, 1)); m[0] = 0; x = np.fft.irfft(m*np.exp(1j*R.random(len(f))*2*np.pi), N); return x/x.std()
def per(L, *l): t = np.arange(n_(L))/FS; return sum(a*np.sin(2*np.pi*round(f*L)/L*t+p) for f, a, p in l)          # senos ajustados al período
def sueltos(L, n, hace):
    N = n_(L); o = np.zeros(N)
    for _ in range(n): x = hace(); i = R.integers(N); j = np.arange(i, i+len(x)) % N; np.add.at(o, j, x)
    return o
band = lambda a, b, p=2.: lambda f: 1/np.sqrt(1+(a/f)**(2*p))/np.sqrt(1+(f/b)**(2*p))
def gota(f0, f1, d): f = R.uniform(f0, f1); return modos(d*6, [f, f*1.7], [d, d*.6], [1, .4])*R.uniform(.1, 1)**2
def ambientes():
    L = 12.; O = {}; lento = lambda k, a, p=0.: 1+a*per(L, (k/L, 1, p))
    O['lluvia'] = (rper(L, lambda f: band(700, 7000, 1.5)(f)*(f/2000)**-.35)*.20*lento(1, .15)+rper(L, band(90, 420))*.05+sueltos(L, 5200, lambda: gota(1200, 6500, .0035))*.20+sueltos(L, 260, lambda: gota(500, 1500, .010))*.30, .62)
    O['techo'] = (rper(L, lambda f: band(140, 900, 1.6)(f))*.16*lento(1, .2, 1)+sueltos(L, 900, lambda: gota(280, 1100, .009))*.16+rper(L, band(40, 110))*.05, .5)
    ola = .55+.45*np.sin(2*np.pi*np.arange(n_(L))/FS*2/L)**3; O['mar'] = (rper(L, band(70, 480, 1.3))*.24*(.5+.5*ola)+rper(L, band(700, 3800, 1.2))*.11*np.clip(ola, 0, 1)**3+rper(L, band(28, 80))*.10, .6)
    O['viento'] = (rper(L, band(160, 520, 3))*.16*lento(1, .5, .4)*lento(3, .25, 2)+rper(L, band(620, 900, 5))*.05*lento(2, .8, 1), .5)
    O['pasillo'] = (per(L, (60, .10, 0), (120, .16, 1), (180, .05, 2), (240, .07, .5), (360, .035, 3), (480, .02, 1), (121.1, .05, 2))+rper(L, band(60, 340, 1.4))*.11*lento(2, .15)+rper(L, band(1800, 5200))*.008, .42)
    O['servidores'] = (rper(L, lambda f: band(130, 3400, 1.2)(f)*(f/500)**-.45)*.17+per(L, (118, .07, 0), (289, .07, 1), (291.4, .05, 2), (578, .035, 1), (869, .022, 2), (1158, .012, 0), (2316, .006, 1))*lento(1, .2)+sueltos(L, 60, lambda: bp(rui(.02), 1500, 6000)*env(.02, .0006, .003)*R.uniform(.1, .5))*.25, .55)
    O['hangar'] = (rper(L, band(32, 170, 1.2))*.17*lento(1, .3)+rper(L, band(200, 900))*.035*lento(2, .5, 2)+sueltos(L, 34, lambda: bp(rui(.5), 260, 1300)*env(.5, .16, .10)*R.uniform(.2, .8))*.16+sueltos(L, 3, lambda: modos(1.8, [R.uniform(180, 260), R.uniform(390, 560), R.uniform(800, 1000)], [.5, .4, .2], [1, .6, .3])*np.minimum(1, t_(1.8)/.2)*.5)*.12, .5)
    t = np.arange(n_(2.))/FS; f = np.where(t % 1 < .56, 612., 458.)*(1+.012*np.sin(2*np.pi*7*t)); O['alarma'] = (sat(lp(sg.square(2*np.pi*np.cumsum(f)/FS, .38), 3000)*np.clip(np.minimum(t % 1/.02, (.56-t % 1)/.02)+(t % 1 > .56)*np.minimum((t % 1-.56)/.02, (1-t % 1)/.02), 0, 1), 1.4), .55)
    t = np.arange(n_(1.6))/FS; O['hackeo'] = (sum((np.abs(t-i*.1-.03) < .024)*np.sin(2*np.pi*q*t) for i, q in enumerate([1244, 1865, 1480, 2217, 1244, 2489, 1661, 1865, 1244, 2093, 1480, 2217, 1396, 2489, 1865, 2794])), .30)
    t = np.arange(n_(1.))/FS; O['motor'] = (lp(np.tanh(3*np.sin(2*np.pi*31*t)**3)+.5*np.sin(2*np.pi*62*t+.6), 900)+0*t, .5)
    return O

# ---------- Música ----------
BPM = 90; NEG = 60/BPM; COM = 4*NEG
hz = lambda m: 440*2**((m-69)/12)
def ks(f, s, bri=.5, dec=.996, mudo=1.):                       # cuerda pulsada
    N = FS/f; k = int(N-.5); fr = N-.5-k; x = np.zeros(n_(s)); e = R.uniform(-1, 1, k+1); e = lp(e, 1200+bri*7000, 1); x[:k+1] = e; a = np.zeros(k+3); a[0] = 1; q = dec*mudo; a[k] = -q*.5*(1-fr); a[k+1] = -q*.5; a[k+2] = -q*.5*fr; y = sg.lfilter([1], a, x); return y*np.clip((s-t_(s))/.05, 0, 1)
def cuerdas(ms, s, corte=1100, a=.8, r=1.2):
    t = t_(s); o = np.zeros(len(t))
    for m in ms:
        for d in (-.07, 0, .06): f = hz(m+d); o += sum(np.sin(2*np.pi*f*k*t+R.random()*6)/k**1.15/(1+(f*k/corte)**2) for k in range(1, 15) if f*k < 9000)
    return o*np.minimum(1, t/a)**1.5*np.clip((s-t)/r, 0, 1)**1.2/len(ms)
def quena(m, s, vib=.35, gli=0):
    t = t_(s); mm = m+gli*np.exp(-t/.05)+vib*np.clip((t-.25)/.4, 0, 1)*np.sin(2*np.pi*5.1*t)*.5; f = 2*np.pi*np.cumsum(hz(mm))/FS; e = np.minimum(1, t/.07)*np.clip((s-t)/.14, 0, 1); aire = bp(rui(s), hz(m)*.9, min(hz(m)*2.4, 9000))*.30*(.35+np.exp(-t/.06)); return (np.sin(f)+.22*np.sin(2*f)+.10*np.sin(3*f)+aire*.5)*e*(.88+.12*np.sin(2*np.pi*5.1*t))
def bombo(k=1.): return barre(.7, 112*k, 46*k, .05)*env(.7, .002, .20)+lp(rui(.7), 420)*env(.7, .001, .03)*.35
def cajon(): return bp(rui(.2), 210, 900)*env(.2, .0008, .03)*1.2+bp(rui(.2), 1400, 5200)*env(.2, .0005, .018)*.7+barre(.2, 210, 120, .02)*env(.2, .001, .03)*.5
def chaj(d=.035): return bp(rui(.12), 4800, 11000)*env(.12, .006, d)
def grave(m, s, corte=420): t = t_(s); f = hz(m); return lp(sg.sawtooth(2*np.pi*f*t)+.7*sg.square(2*np.pi*f*.5*t), corte)*np.minimum(1, t/.006)*np.exp(-t/(s*.55))*np.clip((s-t)/.02, 0, 1)
ACORDES = [(38, [50, 57, 62, 65])]*2+[(34, [50, 58, 62, 65])]*2+[(31, [50, 55, 58, 62])]*2+[(33, [50, 57, 62, 64]), (33, [49, 57, 61, 64])]+[(38, [53, 57, 62, 65]), (41, [53, 57, 60, 65]), (36, [52, 55, 60, 64]), (31, [50, 55, 58, 62]), (34, [53, 58, 62, 65]), (33, [50, 57, 62, 65]), (39, [51, 58, 63, 67]), (33, [49, 55, 57, 64])]+[(38, [50, 57, 62, 65])]*2+[(31, [50, 55, 58, 62])]*2+[(34, [50, 53, 58, 62]), (36, [52, 55, 60, 64]), (38, [50, 57, 62, 65]), (38, [50, 57, 62, 64])]
def mete(b, x, t0, g=1., pan=0.):                             # escribe en un lienzo estéreo circular
    N = b.shape[1]; i = np.arange(n_(t0), n_(t0)+len(x)) % N; l, r = np.sqrt(.5-pan*.5), np.sqrt(.5+pan*.5); np.add.at(b[0], i, x*g*l*1.41); np.add.at(b[1], i, x*g*r*1.41)
def rever(b, s=2.8, d=.75, mez=.35, corte=3800):
    N = b.shape[1]; o = b.copy()
    for c in range(2): r = lp(rui(s)*np.exp(-t_(s)/d), corte); r /= np.sqrt((r**2).sum()); o[c] += np.fft.irfft(np.fft.rfft(b[c])*np.fft.rfft(r, N), N)*mez
    return o
def musica():
    L = 24*COM; O = {}; nuevo = lambda: np.zeros((2, n_(L)))
    # Calma: bordón, cuerdas lejanas, charango en arpegio y una quena que aparece a ratos
    b = nuevo()
    for i, (ba, ac) in enumerate(ACORDES): mete(b, cuerdas(ac[:3], COM*1.35, 620, 1.1, 1.3), i*COM, .20, (-1)**i*.25); mete(b, cuerdas([ba-0, ba+12], COM*1.3, 240, .8, 1.2), i*COM, .34)
    for i, (_, ac) in enumerate(ACORDES):
        if i % 8 in (0, 1, 3, 4, 6): pat = [0, 2, 1, 3, 2, 1] if i % 2 == 0 else [3, 2, 0, 1]; [mete(b, ks(hz(ac[q]+12), 2.2, .45, .9945), i*COM+j*NEG*(.5 if i % 2 == 0 else 1)+R.uniform(0, .012), .30*R.uniform(.75, 1), R.uniform(-.5, .5)) for j, q in enumerate(pat)]
    for m, c, d, g in ((74, 8, 1.5, -1.2), (72, 8.42, .5, 0), (69, 8.6, 1.6, 0), (65, 9.25, .7, 0), (67, 9.5, 2.1, -.8), (69, 11, .8, 0), (70, 11.3, .5, 0), (69, 11.5, .6, 0), (65, 11.75, 1.8, 0), (62, 13, 2.6, -.5), (74, 16.5, 1.2, -1.2), (77, 17, 1.6, 0), (74, 17.6, .8, 0), (72, 18, 1.0, 0), (69, 18.4, 2.2, 0)): mete(b, quena(m, d*NEG*1.5, .35, g), c*COM, .10, .18)
    O['calma'] = (rever(b, 3.4, 1.0, .75, 3000), .62)
    # Tensión: pulso grave, chajchas, bombo suelto y cuerda apagada
    b = nuevo()
    for i, (ba, ac) in enumerate(ACORDES):
        for j in range(8): mete(b, grave(ba, NEG*.46, 330 if j % 4 else 520), i*COM+j*NEG*.5, .50 if j % 4 else .66)
        for j in range(16): mete(b, chaj(.018 if j % 4 else .034), i*COM+j*NEG*.25+(.012 if j % 2 else 0), .10 if j % 4 else .17, .35)
        for j, q in ((0, 1.), (2.5, .55), (3.25, .4) if i % 2 else (3, .45)): mete(b, bombo(.95), i*COM+j*NEG, .62*q)
        for j in range(16):
            if j % 4 != 3: mete(b, ks(hz([ac[0], ac[1], ac[0], ac[2]][(j//2) % 4]+(12 if j % 8 == 6 else 0)), .3, .25, .97, .985), i*COM+j*NEG*.25, .22*R.uniform(.7, 1), -.35)
    O['tension'] = (rever(b, 1.6, .4, .28, 3200), .62)
    # Acción: bombos en contratiempo, cajón, bajo sucio, metales cortos y ostinato con segunda menor
    b = nuevo(); OST = [0, 0, 1, 0, 3, 0, 1, 0, 0, 0, 1, 0, 7, 5, 3, 1]
    for i, (ba, ac) in enumerate(ACORDES):
        for j in (0, .75, 1.5, 2.25, 3, 3.5) if i % 4 != 3 else (0, .5, 1, 1.5, 2, 2.5, 2.75, 3, 3.25, 3.5, 3.75): mete(b, bombo(1.12), i*COM+j*NEG, .70 if j % 1 == 0 else .52, .1)
        for j in (1, 3): mete(b, cajon(), i*COM+j*NEG, .85, -.12)
        for j in range(16): mete(b, sat(grave(ba+12*(j % 4 == 2), NEG*.24, 900), 2.2), i*COM+j*NEG*.25, .30); mete(b, chaj(.02), i*COM+j*NEG*.25, .16 if j % 2 else .24, .45); f = hz(50+OST[j]+(ba-38 if ba in (36, 34, 33) else 0)); t = t_(NEG*.22); mete(b, lp(sg.sawtooth(2*np.pi*f*t)+sg.sawtooth(2*np.pi*f*1.006*t), 1500+900*(j % 4 == 0))*env(NEG*.22, .004, .07), i*COM+j*NEG*.25, .20, -.4)
        if i % 2 == 0: t = t_(.9); x = sum(sg.sawtooth(2*np.pi*hz(m+d)*t) for m in ac[:3] for d in (-.05, .05)); mete(b, lp(x, 1700)*env(.9, .03, .22), i*COM, .13, .2); mete(b, lp(x, 1500)*env(.9, .02, .10), i*COM+1.5*NEG, .11, .2)
    O['accion'] = (rever(b, 1.4, .35, .24, 4200), .66)
    # Tema del menú: yaraví en re menor, charango solo y quena
    M = 18*COM; b = np.zeros((2, n_(M))); L2 = [(38, [50, 57, 62, 65]), (31, [50, 55, 58, 62]), (34, [50, 53, 58, 65]), (33, [49, 57, 61, 64])]*2+[(41, [53, 57, 60, 65]), (36, [52, 55, 60, 64]), (31, [50, 55, 58, 62]), (38, [50, 57, 62, 65])]*2+[(33, [49, 55, 57, 64]), (38, [50, 57, 62, 65])]
    for i, (ba, ac) in enumerate(L2):
        mete(b, cuerdas([ba, ba+12]+ac[:2], COM*1.3, 420, .9, 1.2), i*COM, .30); mete(b, ks(hz(ba+12), 2.6, .3, .997), i*COM, .55, -.1)
        for j, q in enumerate((0, 1, 2, 3, 2, 1)): mete(b, ks(hz(ac[q]+12), 2.0, .5, .9945), i*COM+(j+1)*NEG*.5*1.1428, .32*R.uniform(.7, 1), R.uniform(-.35, .35))
    for m, c, d, g in ((69, 2, 1, -1), (74, 2.25, 2.4, 0), (77, 3, 1.2, 0), (76, 3.35, .8, 0), (74, 3.6, .8, 0), (73, 3.85, .6, 0), (74, 4, 2.6, 0), (72, 4.7, .7, 0), (70, 5, 1.6, 0), (69, 5.5, .8, 0), (67, 5.75, .7, 0), (69, 6, 2.4, 0), (65, 6.7, .8, 0), (64, 7, 2.6, 0), (72, 8, 1.4, -1), (77, 8.4, 1.8, 0), (76, 9, 1.2, 0), (72, 9.4, 1.6, 0), (74, 10, 1.6, 0), (70, 10.5, 1.2, 0), (69, 11, 3.2, 0), (77, 12, 1.4, -1), (81, 12.4, 1.8, 0), (79, 13, 1.2, 0), (76, 13.4, 1.6, 0), (74, 14, 1.4, 0), (72, 14.4, .8, 0), (70, 14.7, .8, 0), (69, 15, 2.2, 0), (73, 16, 2.4, -.6), (74, 17, 3, 0)): mete(b, quena(m, d*NEG*1.35, .4, g), c*COM, .20, .12)
    O['menu'] = (rever(b, 3.2, .9, .55, 3400), .72); return O

# ---------- Salida ----------
def mp3(n, x, k): x = np.atleast_2d(x); r = f'{TMP}/{n}.wav'; from scipy.io import wavfile; wavfile.write(r, FS, (np.clip(x.T, -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', r, '-c:a', 'libmp3lame', '-b:a', f'{k}k', '-ar', str(FS), '-map_metadata', '-1', f'{SAL}/{n}.mp3'], check=True); print(n, round(x.shape[1]/FS, 1), 's', round(os.path.getsize(f'{SAL}/{n}.mp3')/1024), 'KB')
def tira(n, clips, k=96):
    """Junta clips en un archivo. Cada nombre puede tener varias versiones."""
    o = [np.zeros(n_(.05)), np.ones(4)*.95, np.zeros(n_(.05))]; p = sum(map(len, o)); ind = {}
    for nombre, l in clips.items():
        for x in l: ind.setdefault(nombre, []).append([round(p/FS-.05, 4), round(len(x)/FS, 4)]); o += [x, np.zeros(n_(.04))]; p += len(x)+n_(.04)
    mp3(n, np.concatenate(o), k); return ind
if __name__ == '__main__':
    que = sys.argv[1:] or ['efectos', 'ambientes', 'musica']; F = f'{SAL}/indice.json'; I = json.load(open(F)) if os.path.exists(F) else {}
    if 'efectos' in que:
        I['pasos'] = tira('pasos', {s: [paso(s) for _ in range(6)] for s in ('concreto', 'mojado', 'baldosa', 'madera', 'metal', 'tecnico')}, 80)
        I['armas'] = tira('armas', {'vencejo': [disparo('vencejo') for _ in range(3)], 'tordo': [disparo('tordo') for _ in range(4)], 'pelicano': [disparo('pelicano') for _ in range(2)], 'lejos': [disparo('lejos') for _ in range(4)], 'recarga_vencejo': [recarga('vencejo')], 'recarga_tordo': [recarga('tordo')], 'cartucho': [recarga('cartucho') for _ in range(2)], 'bomba': [recarga('bomba')], 'vacio': [foley([(clac([2400, 3900]), 0, .6)], .1)],
            'concreto': [impacto('concreto') for _ in range(4)], 'metal': [impacto('metal') for _ in range(4)], 'silba': [impacto('silba') for _ in range(2)], 'carne': [impacto('carne') for _ in range(3)], 'casquillo': [casquillo() for _ in range(4)], **nuevas()}, 112)
        I['avisos'] = tira('avisos', {'abre': [puerta(True)], 'cierra': [puerta(False)], 'exito': [campanas([587.3, 698.5, 880, 1174.7])], 'aviso': [funde(nor(sala(lp(sg.sawtooth(2*np.pi*73.4*t_(.7))+sg.sawtooth(2*np.pi*77.8*t_(.7)), 1400)*env(.7, .01, .22)+barre(.7, 90, 40, .1)*env(.7, .004, .2)*1.5, 1., .3, 3000, .4, .4), .8), .002, .1)], 'sospecha': [funde(nor(cuerdas([57, 58], 1.1, 1600, .35, .5), .5))], 'listo': [nor(pitidos([1244, 1661, 2489], .06, .075), .4)], 'niega': [nor(pitidos([330, 262], .11, .13, 'square'), .4)], 'toca': [nor(pitidos([1480], .025, .03), .3)],
            'camara': [nor(pitidos([1975, 0, 1975], .05, .07, 'square'), .35)], 'recoger': [foley([(roce(.12), 0, .6), (clac([1900, 3100, 4800]), .05, .7), (clac([1500, 2600]), .11, .5)], .3) for _ in range(2)], 'cambio': [foley([(roce(.2), 0, .8), (clac([1100, 2400, 3900], .01), .13, .7), (roce(.15), .18, .6)], .42) for _ in range(2)], 'tela': [tela() for _ in range(3)], 'herido': [funde(nor(barre(.35, 130, 45, .05)*env(.35, .002, .09)+bp(rui(.35), 300, 1500)*env(.35, .002, .04)*.8, .85)) for _ in range(2)],
            'golpe': [impacto('carne')+0], 'apagon': [apagon()], 'compuerta': [compuerta()], 'lancha': [lancha()], 'gotera': [funde(nor(sala(modos(.12, [R.uniform(900, 1500), R.uniform(2100, 3000)], [.018, .01], [1, .4]), .6, .2, 5000, .5, .3), .4)) for _ in range(4)], 'cruje': [funde(nor(bp(rui(1.2), 180, 900)*env(1.2, .4, .3)*(1+np.sin(2*np.pi*np.cumsum(28+14*np.sin(t_(1.2)*4))/FS)), .5), .01, .2) for _ in range(2)], 'caida': [foley([(barre(.2, 120, 45, .03)*env(.2, .002, .05), .0, 1.2), (roce(.25, 400, 2600), .02, .8), (clac([700, 1500, 2700, 4100], .02), .16, .5), (barre(.2, 100, 40, .03)*env(.2, .002, .05), .22, .8), (roce(.2, 400, 2600), .24, .5)], .6) for _ in range(2)]}, 88)
        I['radio'] = tira('radio', {'guardia': [voz(100+i, 1., R.uniform(.7, 1.3)) for i in range(7)], 'faro': [voz(200+i, .7, R.uniform(1.5, 2.6)) for i in range(5)]}, 64)
    if 'ambientes' in que:
        A = ambientes(); I['bucles'] = {}
        for n, (x, g) in A.items(): L = len(x)/FS; x = nor(x, g if n in ('alarma', 'hackeo', 'motor') else 1.)*(1 if n in ('alarma', 'hackeo', 'motor') else g); mp3(n, np.concatenate([np.tile(x, 2)[:len(x)+n_(.4)]]), 64 if n not in ('lluvia', 'mar') else 80); I['bucles'][n] = round(L, 5)
    if 'musica' in que:
        for n, (b, g) in musica().items(): b = b-b.mean(1, keepdims=True); b = np.stack([hp(np.tile(c, 2), 28)[len(c):] for c in b]); b = sat(b/np.percentile(np.abs(b), 99.7)*.72, 1.1)*g; L = b.shape[1]/FS; mp3(n, np.concatenate([b, b[:, :n_(.4)]], 1), 104); I.setdefault('musica', {})[n] = round(L, 5)
    json.dump(I, open(F, 'w'), separators=(',', ':'))
