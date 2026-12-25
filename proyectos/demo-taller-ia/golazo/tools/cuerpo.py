import sys; sys.path.insert(0, '.')
from mh import *
V, VT, F, G = load_obj(f'{MPFB}/3dobjs/base.obj')
m = lambda n, w=1: w * target('macrodetails/' + n)
cau, afr, asi = m('caucasian-male-young'), m('african-male-young'), m('asian-male-young')
uni = .55 * m('universal-male-young-averagemuscle-averageweight') + .45 * m('universal-male-young-maxmuscle-averageweight')
prop = .6 * m('proportions/male-young-averagemuscle-averageweight-idealproportions')
B = V + cau + uni + prop
if __name__ == '__main__':
    body = [i for i, g in enumerate(G) if g == 'body']
    vs = sorted({a for i in body for a, _ in F[i]})
    print(len(body), len(vs), B[vs].min(0), B[vs].max(0))
    for n in ['joint-head', 'joint-neck', 'joint-l-shoulder', 'joint-l-elbow', 'joint-l-hand', 'joint-pelvis', 'joint-l-upper-leg', 'joint-l-knee', 'joint-l-ankle', 'joint-ground','joint-head-2']:
        q = {a for i, g in enumerate(G) if g == n for a, _ in F[i]}
        if q: print(n, B[sorted(q)].mean(0).round(2))
    print(sorted(set(G))[:40], len(set(G)))
