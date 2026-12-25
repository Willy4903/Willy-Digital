"""Cuerpo base del futbolista a partir de los objetivos de MakeHuman (CC0)."""
import sys; sys.path.insert(0, '.')
from mh import *
V, VT, F, G = load_obj(f'{MPFB}/3dobjs/base.obj')
m = lambda n, w=1: w * target('macrodetails/' + n)
lr = lambda n, w: w * (target(n.replace('*', 'l')) + target(n.replace('*', 'r')))
cau, afr, asi = m('caucasian-male-young'), m('african-male-young'), m('asian-male-young')
uni = .4 * m('universal-male-young-averagemuscle-averageweight') + .4 * m('universal-male-young-maxmuscle-averageweight') + .2 * m('universal-male-young-maxmuscle-minweight')
prop = .75 * m('proportions/male-young-averagemuscle-averageweight-idealproportions')
atleta = .2 * target('torso/torso-vshape-incr') + .9 * target('torso/measure-shoulder-dist-decr') + .5 * target('torso/measure-hips-circ-decr') + .25 * target('torso/torso-muscle-pectoral-incr') + .3 * target('torso/torso-muscle-dorsi-incr') + lr('legs/*-upperleg-muscle-incr', .55) + lr('legs/*-lowerleg-muscle-incr', .6) + lr('arms/*-upperarm-shoulder-muscle-incr', .22) + lr('arms/*-lowerarm-muscle-incr', .3) + .25 * target('legs/upperlegs-height-incr') + .3 * target('legs/lowerlegs-height-incr')
B = V + cau + uni + prop + atleta
# hombros a la medida de un futbolista (distancia biacromial de ~38 cm): se desplaza el brazo completo hacia adentro
_s = lambda t, a, c: (lambda u: u*u*(3-2*u))(np.clip((t-a)/(c-a), 0, 1)); _x, _y = np.abs(B[:, 0]), B[:, 1]
B[:, 0] -= np.sign(B[:, 0]) * .22 * _s(_x, .4, 2.1) * np.maximum(_s(_y, 3.2, 4.8), _s(_x, 2.4, 2.9))
