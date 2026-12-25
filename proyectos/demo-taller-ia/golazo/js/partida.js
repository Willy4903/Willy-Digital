// Flujo de un partido: carga, presentacion, HUD, eventos, pausa y resultado.
import { Partido, once } from './partido.js'
import { ent, lee, modo, activa, limpia } from './controles.js'
import { clips } from './anim.js'
import { uRed } from './estadio.js'
import { apellido, aspecto } from './aspecto.js'
import { escudo } from './personaje.js'
import * as So from './sonido.js'
const $ = i => document.getElementById(i), { min, max, abs, hypot } = Math
export const J = { P: null, on: false, pausa: false }
let V, ac = 0, omitir = null, avT = 0, cam0 = [0, -1], radar, cartT
export const pintaEscudo = (c, k) => { const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); escudo(x, c.width / 2, c.height * .47, c.width * .37, k) }
const aviso = (t, s = 1.8) => { const a = $('aviso'); a.textContent = t; a.classList.add('si'); avT = s }
function cartel(h, p, cls = '', s = 3.4) { const c = $('cartel'); c.className = ''; void c.offsetWidth; c.innerHTML = '<div><h2></h2><p></p></div>'; c.querySelector('h2').textContent = h; c.querySelector('p').textContent = p; c.className = 'si ' + cls; clearTimeout(cartT); cartT = setTimeout(() => { c.className = '' }, s * 1000) }
export function toque() { if (omitir) { const f = omitir; omitir = null; $('omitir').hidden = true; f() } }
const permiteOmitir = f => { omitir = f; $('omitir').hidden = !f }
/** Juega un partido. Devuelve {goles, stat, goleadores, tanda, abandono}. */
export function jugar(vista, o, carga) {
  V = vista; return new Promise(async res => {
    const E = [o.local, o.visita], eqs = E.map((e, i) => ({ n: e.n, j: e.j, forma: o.tac[i].forma, once: o.tac[i].once.slice() })); let P
    const ev = (t, d) => evento(P, t, d); P = new Partido({ equipos: eqs, usuario: o.usuario, nivel: o.nivel, dur: o.dur, ko: o.ko, ev }); J.P = P; J.o = o; J.res = res; J.on = false; J.pausa = false; J.E = E; ac = 0
    await V.montar(P, E, { hora: o.hora, lluvia: o.lluvia, corte: o.corte, grande: o.grande }, carga); V.modo = o.camara || 'tele'; if (o.penales) { P.goles = [0, 0]; P.iniTanda() }
    for (const i of [0, 1]) { $('s' + i).textContent = E[i].s; pintaEscudo($('es' + i), V.kits[i]) } $('hud').hidden = false; $('tandaCaja').hidden = !o.penales; marcador(); $('ayuda').textContent = ''; $('cartel').className = ''; radar = $('radar').getContext('2d'); So.ambiente(.55); So.bombos(true); J.on = true; modo(true)
    if (o.penales) { empieza(); return } intro()
  })
}
function intro() {
  const P = J.P, est = s => P.mios(s).filter(q => !q.gk).sort((a, b) => b.d[3] - a.d[3])[0], a = est(0), b = est(1); J.intro = true; const pasos = [() => { V.escenaCam('panorama', 3.4); cartel(J.E[0].n + ' - ' + J.E[1].n, J.o.titulo || 'Partido amistoso', '', 3) }, () => { V.escenaCam('equipo', 2.3, { q: a }); cartel(apellido(a.n), J.E[0].n + ' · ' + a.d[3], '', 2) }, () => { V.escenaCam('equipo', 2.3, { q: b }); cartel(apellido(b.n), J.E[1].n + ' · ' + b.d[3], 'of', 2) }]
  let i = -1; const sig = () => { if (++i < pasos.length && J.intro) { pasos[i](); J.tInt = V.esp.dur } else fin() }, fin = () => { J.intro = false; J.sigInt = null; permiteOmitir(null); V.esp = null; V.cortar(); $('cartel').className = ''; So.silbato(1); So.di(So.F.inicio(J.E[0].n, J.E[1].n), 1); empieza() }; J.sigInt = sig; sig(); permiteOmitir(fin)
}
function empieza() { activa(true); limpia(); if (J.o.usuario >= 0 && J.o.ayudas !== false) { const a = $('ayuda'); a.textContent = J.o.penales ? 'Apunta con el joystick y mantén Tiro para dar fuerza. Al atajar, elige el lado.' : 'Mantén presionado un botón para dar más fuerza. Joystick a fondo: correr.'; setTimeout(() => { a.textContent = '' }, 6500) } }
function marcador() { const P = J.P; $('g0').textContent = P.goles[0]; $('g1').textContent = P.goles[1] }
const N = q => apellido(q.n)
function evento(P, t, d) {
  if (!P || P !== J.P) return; const mia = d?.q && d.q.eq === P.usuario
  switch (t) {
    case 'corte': V.cortar(); if (d.tipo !== 'saque' && d.eq === P.usuario) aviso({ lateral: 'Saque de banda: apunta y pasa', corner: 'Córner: apunta y mantén Centro', libre: d.directo ? 'Tiro libre: apunta y mantén Tiro' : 'Tiro libre', meta: 'Saque de meta', penal: 'Penal: apunta y mantén Tiro' }[d.tipo] || '', 3); break
    case 'pase': So.golpe(.35); if (Math.random() < .42) So.di(So.F.pase(N(d.t))); break
    case 'centro': So.golpe(.7); if (abs(P.b.x) > 28) So.di(So.F.centro()); break
    case 'pateo': So.silbato(1); break
    case 'tiro': So.golpe(1); V.emocion(.55); setTimeout(() => V.emocion(0), 1300); So.ambiente(.95, .2); setTimeout(() => So.ambiente(.55, 1.2), 1500); if (d.d > 9) So.di(So.F.tiro(N(d.q)), 1); break
    case 'bote': So.bote(d.v); break
    case 'palo': So.palo(); V.sacude = 1; So.di(So.F.palo(), 2); aviso('¡Al palo!'); break
    case 'ataja': So.golpe(.4); if (!d.agarra || d.v > 14) { So.ooh(); So.di(So.F.ataja(N(d.g)), 2) } break
    case 'desvio': if (d.cerca) So.ooh(); So.di(So.F.desvio(N(d.q)), 1); break
    case 'quite': So.golpe(.25); if (Math.random() < .3) So.di(So.F.quite(N(d.q))); break
    case 'regate': if (Math.random() < .4) So.di(So.F.regate(N(d.q))); break
    case 'silbato': So.silbato(d.n); break
    case 'offside': aviso('Fuera de juego: ' + N(d.q)); V.senal('tarjeta'); So.di(So.F.offside(), 1); break
    case 'corner': aviso('Córner para ' + J.E[d.eq].n); So.di(So.F.corner(), 1); break
    case 'falta': if (d.pen) { cartel('Penal', 'Falta de ' + N(d.q) + ' sobre ' + N(d.o), 'of', 2.6); So.di(So.F.penal(), 2); V.senal('senala'); So.rugido(2) } else { aviso('Falta de ' + N(d.q)); V.senal('senala'); if (!d.tar) So.di(So.F.falta(N(d.q)), 1) } if (d.tar) setTimeout(() => { if (P !== J.P) return; cartel(d.tar === 'roja' ? 'Tarjeta roja' : 'Tarjeta amarilla', N(d.q) + ' · ' + J.E[d.q.eq].n, d.tar === 'roja' ? '' : 'am', 2.3); V.senal('tarjeta'); if (V.arb) V.arb.fr = Math.atan2(d.q.x - V.arb.x, d.q.z - V.arb.z); V.escenaCam('arbitro', 2); So.di(d.tar === 'roja' ? So.F.ro(N(d.q)) : So.F.am(N(d.q)), 2) }, 700); break
    case 'gol': {
      marcador(); uRed.value.set(P.b.x, P.b.y, P.b.z, 0); So.red(); const local = d.eq === 0 || P.usuario < 0; So.rugido(local ? 6 : 2.4); So.ambiente(1.1, .1); V.emocion(d.eq === 0 ? 1 : -1); So.di(d.enc ? So.F.enc(N(d.q)) : So.F.gol(N(d.q), J.E[d.eq].n), 3); cartel('¡Gol!', `${N(d.q)}${d.enc ? ' (en contra)' : ''} · ${d.min}'` + (d.as ? ` · Asistencia: ${N(d.as)}` : ''), d.eq === 0 ? '' : 'of', 4.2); J.golQ = d.q; J.golS = Math.sign(P.b.x); J.copiado = false; activa(false)
      const L = V.figs[P.fase.q.id].L; if (L.fe === 'avion') P.fase.q.acc = { clip: 'avion', t: 0, hit: 9, dur: 9, corto: 2, sup: true }; setTimeout(() => { if (P === J.P && P.fase.tipo === 'festejo') permiteOmitir(() => repetir()) }, 900); break
    }
    case 'festeja': { const q = d.q, L = V.figs[q.id].L, c = clips[L.fe] ? L.fe : 'puno'; q.acc = { clip: c, t: 0, hit: 9, dur: min(clips[c].loop ? 9 : clips[c].dur, 4.4), desliza: c === 'rodillas' }; if (c === 'rodillas') { q.vx = Math.sin(q.f) * 5; q.vz = Math.cos(q.f) * 5 } break }
    case 'medio': J.pausa = true; activa(false); So.di(So.F.medio(J.E[0].n, J.E[1].n, ...P.goles), 2); J.alMedio(P); break
    case 'prorroga': cartel('Prórroga', 'Quince minutos más por lado', 'of', 2.6); break
    case 'tanda': $('tandaCaja').hidden = false; tanda(); cartel('Penales', 'Cinco por lado', 'of', 2.4); So.di(So.F.tanda(), 2); break
    case 'penalTanda': tanda(); d.gol ? (So.red(), So.rugido(1.6), uRed.value.set(P.b.x, P.b.y, P.b.z, 0)) : So.ooh(); aviso(N(d.q) + (d.gol ? ': gol' : ': falló'), 1.8); break
    case 'cambio': V.recambia(d.q); break
    case 'fin': termina(P); break
  } void mia
}
function tanda() { const T = J.P.tanda; $('tandaCaja').innerHTML = [0, 1].map(s => `<div><b>${J.E[s].s}</b>${Array.from({ length: max(5, T.g[s].length) }, (_, i) => `<u class="${T.g[s][i] === undefined ? '' : T.g[s][i] ? 's' : 'n'}"></u>`).join('')}</div>`).join('') }
function repetir() { permiteOmitir(null); const P = J.P; if (V.rep || P.fase.tipo !== 'festejo') return; $('cartel').className = ''; aviso('Repetición', 60); J.enRep = true; V.repite(P.p.find(q => q.n === J.golQ.n) || P.fase.q, J.golS, () => { J.enRep = false; permiteOmitir(null); $('aviso').classList.remove('si'); P.saltaFestejo(); So.ambiente(.55, 1); V.emocion(0); activa(true) }); if (V.rep) permiteOmitir(() => V.saltaRep()) }
function termina(P) { activa(false); permiteOmitir(null); So.bombos(false); So.rugido(3); So.di(So.F.fin(J.E[0].n, J.E[1].n, ...P.goles), 3); cartel('Final', `${J.E[0].n} ${P.goles[0]} - ${P.goles[1]} ${J.E[1].n}`, 'of', 2.4); setTimeout(() => cierra(false), 2600) }
export function cierra(abandono) { const P = J.P; if (!P || !J.res) return; activa(false); permiteOmitir(null); J.on = false; J.pausa = false; $('hud').hidden = true; So.bombos(false); So.ambiente(.25); const r = J.res; J.res = null; r({ goles: P.goles, stat: P.stat, goleadores: P.goleadores, gana: P.ganaTanda, tanda: P.tanda && [0, 1].map(s => P.tanda.g[s].filter(x => x).length), abandono, P }) }
export function pausar(p) { if (!J.on || J.P.fin) return; J.pausa = p; activa(!p && !J.intro && J.P.fase.tipo !== 'festejo'); So.pausa(p); if (!p) V.cortar() }
let tR = 0, tN = null, cine = null
function ponCine(v) { if (v !== cine) { cine = v; $('hud').classList.toggle('cine', v) } }
export function cuadro(dt) {
  if (!J.on || !V.P) return; const P = J.P; if (J.pausa) { V.dibuja(0, 0); return }
  if (avT > 0 && (avT -= dt) <= 0) $('aviso').classList.remove('si')
  if (J.intro) { ponCine(true); J.tInt -= dt; V.dibuja(dt, 1); if (J.tInt <= 0 && J.sigInt) J.sigInt(); hud(dt); return }
  const atras = V.modo === 'fondo' || ['penal', 'corner'].includes(P.fase.tipo) || P.fase.directo; if (atras) { const x = V.mira.x - V.pos.x, z = V.mira.z - V.pos.z, l = hypot(x, z) || 1; cam0[0] = x / l; cam0[1] = z / l; if (P.fase.tipo === 'penal' || P.fase.directo) { cam0[0] = Math.sign(cam0[0]); cam0[1] = 0 } } else { cam0[0] = 0; cam0[1] = -1 }
  const inp = lee(cam0); if (!V.rep && !V.esp) { ac += min(dt, .1); let n = 0; while (ac >= 1 / 60 && n++ < 5) { P.paso(1 / 60, inp); ac -= 1 / 60 } if (n >= 5) ac = 0 } else inp.ev.length = 0
  if (P.fase.tipo === 'festejo') { if (P.fase.t > .75 && !J.copiado) { J.copiado = true; V.guardaGol() } if (P.fase.t > 6.3 && !J.enRep) repetir() }
  $('hud').classList.toggle('parado', ['penal', 'corner', 'libre', 'lateral'].includes(P.fase.tipo) && !V.rep); ponCine(!!V.rep || !!V.esp || P.fase.tipo === 'festejo' || P.fin); V.pasoEmo(dt); V.dibuja(dt, 1); hud(dt)
}
function hud(dt) {
  const P = J.P, b = P.b, s = max(0, P.usuario), m = P.reloj / 60, lim = [0, 45, 90, 105, 120][P.tiempo]; const t = m > lim ? `${lim}+${Math.ceil(m - lim)}` : `${String(m | 0).padStart(2, '0')}:${String(P.reloj % 60 | 0).padStart(2, '0')}`; if (t !== tN) { $('reloj').textContent = P.tanda ? 'PEN' : t; tN = t }
  const F = P.fase, mi = F.tipo !== 'juego' && F.eq !== undefined ? F.eq === s : b.due ? b.due.eq === s : P.pasePara ? P.pasePara.eq === s : b.ult ? b.ult.eq === s : true; modo(mi)
  const q = P.sel; $('ficha').hidden = !q || P.usuario < 0; if (q) { if ($('fNom').dataset.n !== q.n) { $('fNom').dataset.n = q.n; $('fNom').textContent = q.dor + ' ' + N(q) } $('fEne').style.width = q.ene * 100 + '%' } const po = $('potencia'); po.style.opacity = ent.pot ? 1 : 0; po.firstElementChild.style.width = ent.pot * 100 + '%'
  if ((tR += dt) < .066) return; tR = 0; const x = radar, W = 360, H = 232; x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(16,40,20,.55)'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.strokeRect(6, 6, W - 12, H - 12); x.beginPath(); x.moveTo(W / 2, 6); x.lineTo(W / 2, H - 6); x.arc(W / 2, H / 2, 30, -Math.PI / 2, Math.PI * 1.5); x.stroke(); x.strokeRect(6, H / 2 - 64, 52, 128); x.strokeRect(W - 58, H / 2 - 64, 52, 128)
  const px = v => W / 2 + v / 52.5 * (W / 2 - 6), pz = v => H / 2 + v / 34 * (H / 2 - 6); for (const o of P.p) { if (o.exp) continue; const k = o.gk ? V.kp[o.eq] : V.kits[o.eq]; x.beginPath(); x.arc(px(o.x), pz(o.z), o === P.sel ? 10 : 7, 0, 7); x.fillStyle = k.c1; x.fill(); x.lineWidth = o === P.sel ? 4 : 2; x.strokeStyle = o === P.sel ? '#ffc72c' : 'rgba(0,0,0,.65)'; x.stroke() } x.beginPath(); x.arc(px(b.x), pz(b.z), 5.5, 0, 7); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = '#000'; x.lineWidth = 1.5; x.stroke()
}
void once; void aspecto
