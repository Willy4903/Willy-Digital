// Aspecto de cada jugador: las estrellas tienen rasgos definidos a mano; el resto se genera de forma estable a partir del nombre.
const h32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const gen = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const RASGOS = ['narizAncho', 'narizAlto', 'narizFondo', 'narizPunta', 'narizGiba', 'bocaAncho', 'labioInf', 'labioSup', 'mentonAncho', 'mentonAlto', 'mandibula', 'frenteAlto', 'cejaAng', 'cejaY', 'pomulo', 'mejilla', 'ojoTam', 'ojoSep', 'ojoAlto', 'orejaTam', 'orejaSep', 'grasa', 'altoCab', 'prognato']
const CARAS = ['cara_oval', 'cara_round', 'cara_rectangular', 'cara_square', 'cara_triangular', 'cara_diamond']
export const BOTINES = ['#f4f4f4', '#ff4d2e', '#25d0ff', '#ffe23d', '#1b1b1f', '#ff4fa3', '#8dff57', '#e9ebee', '#2b5bff']
export const FESTEJOS = ['rodillas', 'avion', 'cielo', 'puno', 'corazon', 'abiertos', 'brazosCruzados', 'calma', 'dormir', 'beso', 'saluda', 'mortal', 'mortalLado', 'rueda', 'salsa', 'macarena', 'rusa', 'moonwalk', 'lambada', 'salta180', 'tapaCara', 'saltos']
let datos = { estrellas: {} }, ed = {}
export const usaDatos = d => { datos = d }
export const usaEdicion = e => { ed = e || {} }
/** j: [nombre, puesto, dorsal, media, tono%, rasgo asiatico%, prob. claro%] */
export function aspecto(j) {
  const n = j[0], r = gen(h32(n)), e = datos.estrellas[n], x = ed[n]; let L
  if (e) L = { ...e, estrella: true }
  else {
    const t = j[4] / 100, asi = j[5] / 100 * (.6 + r() * .5), claro = r() < j[6] / 100, L0 = L = { t, asi: Math.min(1, asi), m: {} }
    if (t > .6) L.afr = Math.min(1, (t - .55) / .25); for (const k of RASGOS) if (r() < .7) L.m[k] = +(((r() + r() + r()) / 1.5 - 1) * .75).toFixed(2); L.m[CARAS[r() * CARAS.length | 0]] = .2 + r() * .4; if (t > .7) L.m.narizAncho = .2 + r() * .3
    L.pc = claro ? ['#a57c4c', '#c49a5e', '#8b6236', '#b5673a'][r() * 4 | 0] : t < .3 && r() < .5 ? ['#4a3222', '#5a3f2a', '#382519'][r() * 3 | 0] : '#17110e'
    const q = r(), el = o => { let s = 0; for (const [n, w] of o) if (q < (s += w)) return n; return o[0][0] }; L.t = t > .55 ? .55 + (t - .55) * .72 : t; L.fade = r() * .5 + (r() < .5 ? .3 : 0); L.cejaG = .85 + r() * .4; L.cej = [(r() - .5) * 2, -1.5 + r() * 2, r() * 2]
    L.corte = t > .62 ? el([['afroCorto', .30], ['ondas', .22], ['buzz', .14], ['afroMedio', .13], ['trenzas', .08], ['rastas', .06], ['afro', .03], ['rapado', .04]]) : asi > .5 ? el([['flequillo', .36], ['lado', .22], ['texturado', .20], ['corto', .14], ['tupe', .08]]) : el([['corto', .20], ['texturado', .14], ['flequillo', .13], ['tupe', .11], ['atras', .08], ['lado', .07], ['ondulado', .08], ['rizado', .07], ['buzz', .05], ['punta', .04], ['medio', .015], ['mono', .015], ['rapado', .01]])
    L.pelo = L.corte === 'rastas' ? { rl: 5 + r() * 8, rz: r() < .5 ? 0 : .35 } : { li: r() * .5 - .15, en: r() * .6 }
    const b = r(); if (b > .35 && asi < .5) { const d = .2 + r() * .75; L.barba = b > .85 ? [d, d, .1] : [d * .9, d, d * (.5 + r() * .5)] } if (claro) { L.bc = '#8a5a34'; L.cejaF = .75 }
    L.ojo = t < .25 && r() < (claro ? .7 : .25) ? 2 + (r() * 3 | 0) : t < .35 && r() < .3 ? 1 : 0; L.edad = r() < .3 ? r() * .35 : 0; if (r() < .22) L.tatI = .5 + r() * .5; if (r() < .18) L.tatD = .5 + r() * .5
    L.cm = Math.round({ PO: 190, DF: 186, LI: 179, LD: 179, MC: 180, EI: 176, ED: 176, DE: 180, DC: 185 }[j[1]] + (r() + r() - 1) * 7); L.fe = FESTEJOS[r() * FESTEJOS.length | 0]; void L0
  }
  if (L.fe === 'baile') L.fe = ['salsa', 'lambada', 'macarena'][h32(n) % 3]
  L.sem = (h32(n + 'p') % 997) / 997; L.bot = BOTINES[h32(n + 'b') % BOTINES.length]; if (x) { const { m, ...o } = x; Object.assign(L, o); if (m) L.m = { ...L.m, ...m } } return L
}
export const apellido = n => { const p = n.split(' '); if (p.length === 1) return n; const c = { 'Vinícius Júnior': 'Vini Jr.', 'Lionel Messi': 'Messi', 'Cristiano Ronaldo': 'Ronaldo', 'Lamine Yamal': 'Lamine Yamal', 'Son Heung-min': 'Son', 'Heung-min Son': 'Son', 'Kim Min-jae': 'Kim Min-jae', 'Lee Kang-in': 'Lee Kang-in', 'Alisson Becker': 'Alisson', 'Ederson Moraes': 'Ederson', 'Thiago Silva': 'Thiago Silva', 'Nico Williams': 'Williams Jr.' }[n]; if (c) return c; const k = p.findIndex(x => /^(de|van|von|da|di|del|dos|la|el|ter|den|der|Mac|De|Di|Van|Le|El|Al)$/.test(x)); return k > 0 ? p.slice(k).join(' ') : /^(Jr\.?|Júnior|Junior|Neto|Filho)$/.test(p.at(-1)) ? p.slice(-2).join(' ') : p.at(-1) }
