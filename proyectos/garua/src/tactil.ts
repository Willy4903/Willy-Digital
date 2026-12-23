import { ajustes, guardarAjustes } from './ajustes';
const $ = (s: string) => document.querySelector(s) as HTMLElement;
/** Botones táctiles: distancia al borde, distancia al piso y tamaño. Son los mismos números de la hoja de estilo; aquí sirven para dibujar el manual. */
export const BOTONES: Record<string, [borde: number, piso: number, lado: number]> = { 'b-fuego': [30, 74, 88], 'b-apuntar': [128, 118, 68], 'b-agachar': [116, 14, 68], 'b-recargar': [22, 174, 66], 'b-golpe': [196, 64, 62], 'b-arma': [100, 196, 66], 'b-aumento': [204, 138, 54] };
/** Tamaño, mano y corrimientos que eligió el jugador. */
export function acomodar() {
  const B = ajustes.botones, h = $('#hud'); h.classList.toggle('zurdo', B.zurdo);
  for (const id in BOTONES) { const e = $('#' + id), p = B.pos[id]; e.style.translate = p ? `${p[0]}px ${p[1]}px` : ''; e.style.scale = B.tam === 100 ? '' : String(B.tam / 100); }
}
/** Deja arrastrar los botones sobre la pantalla. `fin` se llama al tocar «Listo». */
export function mover(fin: () => void) {
  const h = $('#hud'), l = Object.keys(BOTONES).map(id => $('#' + id)), P = ajustes.botones.pos; h.hidden = false; h.classList.add('editar'); $('#editor').hidden = false; for (const e of l) e.classList.add('mueve'); let q: { e: HTMLElement; x: number; y: number; a: number; b: number } | null = null; const c = new AbortController(), o = { signal: c.signal, capture: true };
  h.addEventListener('pointerdown', v => { const e = (v.target as HTMLElement).closest<HTMLElement>('.mueve'); if (!e) return; v.preventDefault(); v.stopPropagation(); const p = P[e.id] ?? [0, 0]; q = { e, x: v.clientX, y: v.clientY, a: p[0], b: p[1] }; }, o);
  addEventListener('pointermove', v => {
    if (!q) return; let a = q.a + v.clientX - q.x, b = q.b + v.clientY - q.y; q.e.style.translate = `${a}px ${b}px`; const r = q.e.getBoundingClientRect(); a += Math.max(0, 4 - r.left) - Math.max(0, r.right - innerWidth + 4); b += Math.max(0, 4 - r.top) - Math.max(0, r.bottom - innerHeight + 4); q.e.style.translate = `${a}px ${b}px`; P[q.e.id] = [Math.round(a), Math.round(b)];
  }, o); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (q) guardarAjustes(); q = null; }, o);
  $('#e-origen').addEventListener('click', () => { ajustes.botones.pos = {}; for (const k in P) delete P[k]; ajustes.botones.pos = P; guardarAjustes(); acomodar(); }, o); $('#e-listo').addEventListener('click', () => { c.abort(); h.classList.remove('editar'); h.hidden = true; $('#editor').hidden = true; for (const e of l) e.classList.remove('mueve'); fin(); }, o);
}
