import { ACCIONES, GRUPOS, alCambiar, asignar, huerfanas, nombreTecla, prohibida, restablecer, teclas, type Accion } from './teclas';
const $ = (s: string) => document.querySelector(s) as HTMLElement;
let espera: { a: Accion; i: 0 | 1; b: HTMLElement } | null = null;
const avisar = (t: string) => { $('#t-aviso').textContent = t; };
/** Tabla de teclas de los ajustes: cada casilla escucha la próxima tecla, botón del ratón o paso de rueda. */
export function pintarTeclas() {
  $('#t-tabla').replaceChildren(...GRUPOS.map(g => {
    const s = document.createElement('section'), h = document.createElement('h3'); h.textContent = g; s.append(h);
    for (const a of ACCIONES.filter(a => a.grupo === g)) { const f = document.createElement('div'), n = document.createElement('span'); n.textContent = a.nombre; f.append(n); for (const i of [0, 1] as const) { const b = document.createElement('button'), t = teclas[a.id][i]; b.textContent = nombreTecla(t) || 'Libre'; b.classList.toggle('vacia', !t); b.disabled = !!a.fija && !i; b.setAttribute('aria-label', `${a.nombre}, tecla ${i ? 'alternativa' : 'principal'}: ${nombreTecla(t) || 'libre'}`); b.dataset.a = a.id + i; b.addEventListener('click', () => escuchar(a.id, i)); f.append(b); } s.append(f); } return s;
  }));
}
function escuchar(a: Accion, i: 0 | 1) { cancelar(); const b = document.querySelector<HTMLElement>(`#t-tabla [data-a="${a}${i}"]`)!; b.textContent = 'Pulsa…'; b.classList.add('espera'); avisar('Supr deja la casilla libre. Esc cancela.'); espera = { a, i, b }; }
export function cancelar() { if (!espera) return; espera = null; pintarTeclas(); }
function poner(c: string) {
  if (!espera) return; const { a, i } = espera; if (c === 'Escape') { avisar(''); cancelar(); return; } if (c === 'Delete' || c === 'Backspace' && !i) c = c === 'Delete' ? '' : c; const no = c && prohibida(c); if (no) { avisar(no); return; }
  espera = null; const q = asignar(a, i, c), h = huerfanas(), n = ACCIONES.find(x => x.id === a)!.nombre; avisar(h.length ? `Quedó sin tecla: ${h.join(', ')}.` : q.length ? `${nombreTecla(c)} ahora es «${n}». Se la quité a «${q.join('», «')}».` : c ? `${nombreTecla(c)} ahora es «${n}».` : 'Casilla libre.');
}
const corta = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); };
addEventListener('keydown', e => { if (!espera) return; corta(e); if (!e.repeat) poner(e.code || 'Unidentified'); }, { capture: true });
addEventListener('mousedown', e => { if (!espera) return; corta(e); const c = 'Mouse' + e.button; const a = new AbortController(), o = { capture: true, signal: a.signal }; for (const t of ['click', 'auxclick']) addEventListener(t, corta, o); addEventListener('mouseup', v => { corta(v); setTimeout(() => a.abort(), 30); }, o); poner(c); }, { capture: true });
addEventListener('wheel', e => { if (!espera) return; corta(e); if (Math.abs(e.deltaY) > 3) poner(e.deltaY > 0 ? 'WheelDown' : 'WheelUp'); }, { capture: true, passive: false });
$('#t-origen').addEventListener('click', () => { cancelar(); restablecer(); avisar('Teclas originales.'); });
alCambiar.add(pintarTeclas); pintarTeclas();
