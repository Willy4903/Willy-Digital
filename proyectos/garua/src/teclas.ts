import { ajustes, guardarAjustes } from './ajustes';

/** Todo lo que se puede hacer con teclado y ratón. Cada acción admite dos teclas; los botones del ratón y la rueda cuentan como teclas. */
export type Accion = 'adelante' | 'atras' | 'izquierda' | 'derecha' | 'correr' | 'agachar' | 'fuego' | 'apuntar' | 'recargar' | 'golpe' | 'siguiente' | 'anterior' | 'ultima' | 'arma1' | 'arma2' | 'arma3' | 'arma4' | 'arma5' | 'usar' | 'mapa' | 'manual' | 'pausa';
export interface FichaAccion { id: Accion; grupo: string; nombre: string; /** Para qué sirve, en el manual. */ uso: string; teclas: [string, string]; /** No se puede cambiar la primera tecla. */ fija?: boolean }
export const GRUPOS = ['Moverse', 'Combate', 'Cambiar de arma', 'Misión y ayuda'];
export const ACCIONES: FichaAccion[] = [
  { id: 'adelante', grupo: 'Moverse', nombre: 'Avanzar', uso: 'Camina hacia donde miras.', teclas: ['KeyW', 'ArrowUp'] },
  { id: 'atras', grupo: 'Moverse', nombre: 'Retroceder', uso: 'Retrocede sin dejar de mirar al frente.', teclas: ['KeyS', 'ArrowDown'] },
  { id: 'izquierda', grupo: 'Moverse', nombre: 'Izquierda', uso: 'Paso lateral: sirve para asomarse en una esquina.', teclas: ['KeyA', 'ArrowLeft'] },
  { id: 'derecha', grupo: 'Moverse', nombre: 'Derecha', uso: 'Paso lateral hacia el otro lado.', teclas: ['KeyD', 'ArrowRight'] },
  { id: 'correr', grupo: 'Moverse', nombre: 'Correr', uso: 'Más rápido, pero los pasos se oyen a 13 metros. Con el visor puesto, contiene la respiración y la mira deja de moverse.', teclas: ['ShiftLeft', ''] },
  { id: 'agachar', grupo: 'Moverse', nombre: 'Agacharse', uso: 'Casi no haces ruido, tardan el doble en verte y apuntas mejor.', teclas: ['KeyC', ''] },
  { id: 'fuego', grupo: 'Combate', nombre: 'Disparar o atacar', uso: 'Dispara el arma que llevas. Con el cuchillo o la hachuela, da el tajo.', teclas: ['Mouse0', ''] },
  { id: 'apuntar', grupo: 'Combate', nombre: 'Apuntar', uso: 'Usa la mira, enciende la linterna y mejora la precisión. Con el Cernícalo 7 abre el visor de francotirador.', teclas: ['Mouse2', ''] },
  { id: 'recargar', grupo: 'Combate', nombre: 'Recargar', uso: 'Cambia el cargador. Hazlo a cubierto: tarda unos dos segundos.', teclas: ['KeyR', ''] },
  { id: 'golpe', grupo: 'Combate', nombre: 'Cuchillada rápida', uso: 'Un tajo con el Colibrí sin soltar el arma. Por la espalda derriba de un golpe y en silencio.', teclas: ['KeyV', 'Mouse1'] },
  { id: 'siguiente', grupo: 'Cambiar de arma', nombre: 'Arma siguiente', uso: 'Pasa a la siguiente arma que llevas. Con el visor puesto, acerca la imagen.', teclas: ['WheelDown', ''] },
  { id: 'anterior', grupo: 'Cambiar de arma', nombre: 'Arma anterior', uso: 'Vuelve a la anterior. Con el visor puesto, aleja la imagen.', teclas: ['WheelUp', ''] },
  { id: 'ultima', grupo: 'Cambiar de arma', nombre: 'Última arma', uso: 'Alterna entre las dos últimas que usaste.', teclas: ['KeyQ', ''] },
  { id: 'arma1', grupo: 'Cambiar de arma', nombre: 'Vencejo 9', uso: 'Pistola con silenciador.', teclas: ['Digit1', ''] },
  { id: 'arma2', grupo: 'Cambiar de arma', nombre: 'Tordo C', uso: 'Subfusil: se toma de un guardia caído.', teclas: ['Digit2', ''] },
  { id: 'arma3', grupo: 'Cambiar de arma', nombre: 'Pelícano 12', uso: 'Escopeta: está en el armero de la sala de guardia.', teclas: ['Digit3', ''] },
  { id: 'arma4', grupo: 'Cambiar de arma', nombre: 'Cernícalo 7', uso: 'Fusil con visor de francotirador.', teclas: ['Digit4', ''] },
  { id: 'arma5', grupo: 'Cambiar de arma', nombre: 'Arma blanca', uso: 'Cuchillo Colibrí. Si ya tienes la hachuela, púlsala otra vez para cambiar entre las dos.', teclas: ['Digit5', ''] },
  { id: 'usar', grupo: 'Misión y ayuda', nombre: 'Usar (mantener)', uso: 'Cumple objetivos, hackea cámaras con la Lapa, neutraliza por la espalda y recoge armas. Aparece en pantalla cuando se puede.', teclas: ['KeyE', 'KeyF'] },
  { id: 'mapa', grupo: 'Misión y ayuda', nombre: 'Mapa', uso: 'Abre el mapa completo y pausa la misión. Ahí eliges a qué objetivo te lleva la ruta.', teclas: ['KeyM', 'Tab'] },
  { id: 'manual', grupo: 'Misión y ayuda', nombre: 'Manual', uso: 'Abre esta ayuda y pausa la misión.', teclas: ['KeyH', 'F1'] },
  { id: 'pausa', grupo: 'Misión y ayuda', nombre: 'Pausa', uso: 'Detiene la misión y suelta el ratón. Ahí están los ajustes.', teclas: ['Escape', 'KeyP'], fija: true },
];
const DE: Record<string, string> = { ShiftLeft: 'Mayús izq.', ShiftRight: 'Mayús der.', Space: 'Espacio', Tab: 'Tab', Enter: 'Intro', Backspace: 'Retroceso', CapsLock: 'Bloq Mayús', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Insert: 'Insert', Delete: 'Supr', Home: 'Inicio', End: 'Fin', PageUp: 'Re Pág', PageDown: 'Av Pág', Mouse0: 'Clic izquierdo', Mouse1: 'Clic en la rueda', Mouse2: 'Clic derecho', Mouse3: 'Botón lateral 1', Mouse4: 'Botón lateral 2', WheelUp: 'Rueda ↑', WheelDown: 'Rueda ↓', Semicolon: 'Ñ', Comma: ',', Period: '.', Slash: '-', Minus: "'", Equal: '¿', Quote: '{', BracketLeft: '´', BracketRight: '+', Backslash: '}', Backquote: '|', IntlBackslash: '<', NumpadEnter: 'Intro num.', NumpadAdd: '+ num.', NumpadSubtract: '- num.', NumpadMultiply: '* num.', NumpadDivide: '/ num.', NumpadDecimal: '. num.', ContextMenu: 'Menú' };
let plano: Map<string, string> | null = null;
/** Chrome y Edge dicen qué letra hay en cada tecla según el teclado conectado; en los demás se usa la distribución latinoamericana. */
(navigator as any).keyboard?.getLayoutMap?.().then((m: Map<string, string>) => { plano = m; alCambiar.forEach(f => f()); }, () => {});
/** Se llama cuando cambia una tecla o su nombre. */
export const alCambiar = new Set<() => void>();
export function nombreTecla(c: string): string {
  if (!c) return ''; const p = plano?.get(c); if (p && !DE[c]?.includes(' ') && !/^(Space|Tab|Enter|Escape|Arrow|Shift)/.test(c) && p.trim()) return p.toUpperCase();
  return DE[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad(\d)/, '$1 num.');
}
/** Forma corta, para las teclas dibujadas sobre la partida. */
export const corta = (c: string) => ({ Mouse0: 'Clic', Mouse2: 'Clic der.', Mouse1: 'Rueda', ShiftLeft: 'Mayús', ShiftRight: 'Mayús der.' } as Record<string, string>)[c] ?? nombreTecla(c);

const deFabrica = () => Object.fromEntries(ACCIONES.map(a => [a.id, [...a.teclas]])) as Record<Accion, [string, string]>;
/** Teclas vigentes: las de fábrica más lo que el jugador haya cambiado. */
export const teclas: Record<Accion, [string, string]> = deFabrica();
for (const a of ACCIONES) { const v = (ajustes.teclas as Record<string, unknown>)?.[a.id]; if (Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'string')) teclas[a.id] = [a.fija ? a.teclas[0] : v[0], v[1]]; }
let indice = new Map<string, Accion[]>();
const indexar = () => { indice = new Map(); for (const a of ACCIONES) for (const t of teclas[a.id]) if (t) indice.set(t, [...(indice.get(t) ?? []), a.id]); }; indexar();
export const accionesDe = (codigo: string): Accion[] => indice.get(codigo) ?? [];
/** Primera tecla asignada, para mostrarla en avisos y consejos. */
export const tecla = (a: Accion) => corta(teclas[a][0] || teclas[a][1]) || 'sin tecla';

/** Teclas que el navegador o el sistema no dejan usar en paz, con el motivo que se le muestra al jugador. */
const NO: [RegExp, string][] = [[/^Control/, 'Ctrl no se puede usar: Ctrl + W cierra la pestaña.'], [/^Alt/, 'Alt no se puede usar: abre el menú del navegador.'], [/^(Meta|OS)/, 'Esa tecla es del sistema.'], [/^Escape$/, 'Esc siempre pausa la misión.'], [/^F(5|11|12)$/, 'El navegador usa esa tecla.'], [/^(Unidentified|)$/, 'Esa tecla no se reconoce.']];
export const prohibida = (c: string) => NO.find(([r]) => r.test(c))?.[1] ?? '';
const guardar = () => { indexar(); const f = deFabrica(); ajustes.teclas = Object.fromEntries(ACCIONES.filter(a => teclas[a.id].join() !== f[a.id].join()).map(a => [a.id, [...teclas[a.id]]])); guardarAjustes(); alCambiar.forEach(f => f()); };
/** Pone una tecla en una acción. Si otra la usaba, se la quita y devuelve su nombre para avisar. */
export function asignar(a: Accion, i: 0 | 1, codigo: string): string[] {
  const quitadas: string[] = []; if (codigo) for (const b of ACCIONES) for (const k of [0, 1] as const) if (teclas[b.id][k] === codigo && !(b.id === a && k === i)) { teclas[b.id][k] = ''; if (b.id !== a) quitadas.push(b.nombre); }
  teclas[a][i] = codigo; if (!teclas[a][0] && teclas[a][1]) teclas[a] = [teclas[a][1], '']; for (const b of ACCIONES) if (!teclas[b.id][0] && teclas[b.id][1]) teclas[b.id] = [teclas[b.id][1], '']; guardar(); return quitadas;
}
export function restablecer() { Object.assign(teclas, deFabrica()); guardar(); }
/** Acciones indispensables que se quedaron sin tecla. */
export const huerfanas = () => ACCIONES.filter(a => !teclas[a.id][0] && !teclas[a.id][1]).map(a => a.nombre);
