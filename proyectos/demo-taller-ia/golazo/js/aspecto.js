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
    const q = r(); if (t > .62) { L.pelo = q < .55 ? 'corto4' : q < .66 ? 'afro' : q < .7 ? 'mono' : null; if (L.pelo === 'corto4') L.peloE = [.95, .7, .95]; if (L.pelo === 'afro') L.peloE = [.9, .82, .9]; if (!L.pelo && r() < .35) L.trenzas = 6 + (r() * 4 | 0); L.fade = .5 + r() * .4 } else { L.pelo = q < .36 ? 'corto1' : q < .62 ? 'corto2' : q < .84 ? 'corto4' : q < .9 ? 'clasico' : q < .94 ? 'medio' : q < .96 ? 'mono' : q < .985 ? null : 'largo'; if (L.pelo === 'corto2') L.peloE = [.95, .84 + r() * .1, .95]; if (L.pelo === 'medio') L.peloE = [.92, .86, .92]; if (L.pelo === 'largo') L.peloE = [.92, .85, .9]; L.fade = r() * .8; if (L.pelo === 'mono') L.craneo = .9 }
    const b = r(); if (b > .35 && asi < .5) { const d = .2 + r() * .75; L.barba = b > .85 ? [d, d, .1] : [d * .9, d, d * (.5 + r() * .5)] } if (claro) { L.bc = '#8a5a34'; L.cejaF = .7 }
    L.ceja = [0, 1, 2, 3, 5][r() * 5 | 0]; L.ojo = t < .25 && r() < (claro ? .7 : .25) ? 2 + (r() * 3 | 0) : t < .35 && r() < .3 ? 1 : 0; L.edad = r() < .3 ? r() * .35 : 0; if (r() < .22) L.tatI = .5 + r() * .5; if (r() < .18) L.tatD = .5 + r() * .5
    L.cm = Math.round({ PO: 190, DF: 186, LI: 179, LD: 179, MC: 180, EI: 176, ED: 176, DE: 180, DC: 185 }[j[1]] + (r() + r() - 1) * 7); L.fe = FESTEJOS[r() * FESTEJOS.length | 0]; void L0
  }
  if (L.fe === 'baile') L.fe = ['salsa', 'lambada', 'macarena'][h32(n) % 3]
  L.bot = BOTINES[h32(n + 'b') % BOTINES.length]; if (x) { const { m, ...o } = x; Object.assign(L, o); if (m) L.m = { ...L.m, ...m } } return L
}
export const apellido = n => { const p = n.split(' '); if (p.length === 1) return n; const c = { 'Vinícius Júnior': 'Vini Jr.', 'Lionel Messi': 'Messi', 'Cristiano Ronaldo': 'Ronaldo', 'Lamine Yamal': 'Lamine Yamal', 'Son Heung-min': 'Son', 'Heung-min Son': 'Son', 'Kim Min-jae': 'Kim Min-jae', 'Lee Kang-in': 'Lee Kang-in', 'Alisson Becker': 'Alisson', 'Ederson Moraes': 'Ederson', 'Thiago Silva': 'Thiago Silva', 'Nico Williams': 'Williams Jr.' }[n]; if (c) return c; const k = p.findIndex(x => /^(de|van|von|da|di|del|dos|la|el|ter|den|der|Mac|De|Di|Van|Le|El|Al)$/.test(x)); return k > 0 ? p.slice(k).join(' ') : /^(Jr\.?|Júnior|Junior|Neto|Filho)$/.test(p.at(-1)) ? p.slice(-2).join(' ') : p.at(-1) }
