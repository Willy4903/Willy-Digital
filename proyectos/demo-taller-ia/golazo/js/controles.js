// Entradas: tactil (joystick flotante y botones), teclado y mando.
const $ = i => document.getElementById(i)
export const ent = { mx: 0, mz: 0, sprint: false, pres: false, ev: [], jx: 0, jy: 0, pot: 0, cual: null }
export const app = { vert: false, w: 1, h: 1 }
export const pto = e => app.vert ? [e.clientY, app.h - e.clientX] : [e.clientX, e.clientY]
const teclas = new Set(), carga = {}, CARGA = .85
let auto = true, atq = true, alPausar = () => { }, alTocar = () => { }, activo = false, tact = false
const DEF = [['p', 'pase'], ['t', 'tiro'], ['c', 'centro'], ['h', 'prof'], ['s', 'sprint'], ['r', 'regate']], TXT = { atq: { pase: 'Pase', tiro: 'Tiro', centro: 'Centro', prof: 'Hueco', sprint: 'Correr', regate: 'Finta' }, def: { pase: 'Quitar', tiro: 'Barrida', centro: 'Cambio', prof: 'Presión', sprint: 'Correr', regate: '' } }
const btn = {}
export function iniciar(o) {
  alPausar = o.pausa; alTocar = o.toque; const B = $('botones'); for (const [c, k] of DEF) { const b = document.createElement('button'); b.className = c; b.dataset.k = k; B.append(b); btn[k] = b
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); tactil(); try { b.setPointerCapture(e.pointerId) } catch { } b.classList.add('on'); baja(k) }); const f = e => { e.preventDefault(); if (b.classList.contains('on')) { b.classList.remove('on'); sube(k) } }; b.addEventListener('pointerup', f); b.addEventListener('pointercancel', f); b.addEventListener('lostpointercapture', f) }
  const z = $('zonaJoy'), j = $('joy'), p = j.firstElementChild; let id = null, cx = 0, cy = 0; const R = 50
  z.addEventListener('pointerdown', e => { e.preventDefault(); tactil(); if (id !== null) return; id = e.pointerId; try { z.setPointerCapture(id) } catch { } const [x, y] = pto(e), W = app.vert ? app.h2 : 0; cx = x; cy = y; void W; const lado = document.getElementById('app').classList.contains('zurdo'); j.style.left = x - 62 + 'px'; j.style.right = 'auto'; j.style.bottom = 'auto'; j.style.top = y - 62 - z.offsetTop + 'px'; if (lado) j.style.left = x - 62 - z.offsetLeft + 'px'; mueve(x, y) })
  const mueve = (x, y) => { let dx = x - cx, dy = y - cy; const D = Math.hypot(dx, dy); if (D > R) { cx += dx * (1 - R / D) * .5; cy += dy * (1 - R / D) * .5; dx *= R / D; dy *= R / D } p.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.min(1, D / R), k = m < .14 ? 0 : m; ent.jx = D ? dx / (Math.hypot(dx, dy) || 1) * k : 0; ent.jy = D ? dy / (Math.hypot(dx, dy) || 1) * k : 0; ent.lleno = D > R * .93; j.classList.toggle('correr', auto && ent.lleno) }
  z.addEventListener('pointermove', e => { if (e.pointerId === id) mueve(...pto(e)) }); const fin = e => { if (e.pointerId !== id) return; id = null; ent.jx = ent.jy = 0; ent.lleno = false; p.style.transform = ''; j.style.cssText = ''; j.classList.remove('correr') }; z.addEventListener('pointerup', fin); z.addEventListener('pointercancel', fin); z.addEventListener('lostpointercapture', fin)
  addEventListener('keydown', e => { if (!activo || e.target.tagName === 'INPUT') return; const k = KEY[e.code]; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (!tact) document.getElementById('app').classList.add('nt'); if (e.code === 'Escape' || e.code === 'KeyP') { alPausar(); return } if (e.code === 'Enter') { alTocar(); return } teclas.add(e.code); if (k) baja(k) })
  addEventListener('keyup', e => { if (teclas.delete(e.code)) { const k = KEY[e.code]; if (k) sube(k) } }); addEventListener('blur', () => { teclas.clear(); limpia() })
}
const tactil = () => { tact = true; document.getElementById('app').classList.remove('nt') }
const KEY = { KeyJ: 'pase', KeyK: 'tiro', KeyL: 'centro', KeyI: 'prof', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'regate', KeyQ: 'cambio' }
function baja(k) {
  if (k === 'sprint') { ent.sp = true; return } if (k === 'cambio') { ent.ev.push({ b: 'cambio', q: 0 }); return } if (k === 'regate') { if (atq) ent.ev.push({ b: 'regate', q: 0 }); return }
  if (!atq) { if (k === 'centro') ent.ev.push({ b: 'cambio', q: 0 }); else if (k === 'tiro') ent.ev.push({ b: 'barrida', q: 0 }); else { ent.pr = true; if (k === 'pase') carga[k] = performance.now() } return } carga[k] = performance.now(); ent.cual = k
}
function sube(k) { if (k === 'sprint') { ent.sp = false; return } if (k === 'prof' || k === 'pase') ent.pr = false; const t = carga[k]; if (t === undefined) return; delete carga[k]; if (ent.cual === k) ent.cual = null; const s = (performance.now() - t) / 1000; if (!atq) { if (k === 'pase' && s < .28) ent.ev.push({ b: 'pase', q: 0 }); return } ent.ev.push({ b: k, q: Math.min(1, .16 + s / CARGA * .84) }) }
export function limpia() { ent.ev.length = 0; ent.sp = ent.pr = false; ent.cual = null; for (const k in carga) delete carga[k]; for (const k in btn) btn[k].classList.remove('on') }
export const activa = v => { activo = v; if (!v) { limpia(); teclas.clear() } }
export const opciones = o => { auto = o.auto !== false; document.getElementById('app').classList.toggle('zurdo', !!o.zurdo) }
export function modo(a) { if (a === atq && btn.pase.textContent) return; atq = a; for (const k in btn) { btn[k].textContent = TXT[a ? 'atq' : 'def'][k]; btn[k].style.visibility = btn[k].textContent ? '' : 'hidden' } if (!a) { ent.cual = null; for (const k in carga) if (k !== 'pase') delete carga[k] } else ent.pr = false }
let gpA = []
function mando() { const g = navigator.getGamepads?.().find?.(x => x && x.connected); if (!g) return null; if (activo && !tact) document.getElementById('app').classList.add('nt'); const M = { 0: 'pase', 1: 'centro', 2: 'tiro', 3: 'prof', 4: 'cambio', 5: 'sprint', 7: 'sprint', 6: 'regate', 11: 'regate' }; g.buttons.forEach((b, i) => { const a = gpA[i]; if (b.pressed !== !!a) { gpA[i] = b.pressed; if (!activo) return; if (i === 9 && b.pressed) { alPausar(); return } if (i === 0 && b.pressed) alTocar(true); const k = M[i]; if (k) b.pressed ? baja(k) : sube(k) } }); const x = g.axes[0] || 0, y = g.axes[1] || 0; return Math.hypot(x, y) > .2 ? [x, y] : null }
/** f: direccion horizontal de la camara [x,z] */
export function lee(f) {
  let x = ent.jx, y = ent.jy; const g = mando(); if (g) [x, y] = g; const t = c => teclas.has(c); const kx = (t('ArrowRight') || t('KeyD') ? 1 : 0) - (t('ArrowLeft') || t('KeyA') ? 1 : 0), ky = (t('ArrowDown') || t('KeyS') ? 1 : 0) - (t('ArrowUp') || t('KeyW') ? 1 : 0); if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l }
  ent.mx = -f[1] * x - f[0] * y; ent.mz = f[0] * x - f[1] * y; ent.sprint = !!ent.sp || (auto && !!ent.lleno); ent.pres = !!ent.pr && !atq; ent.pot = ent.cual && carga[ent.cual] !== undefined ? Math.min(1, .16 + (performance.now() - carga[ent.cual]) / 1000 / CARGA * .84) : 0; return ent
}
