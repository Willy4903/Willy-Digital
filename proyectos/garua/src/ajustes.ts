const CLAVE = 'garua.ajustes', PARTIDA = 'garua.partida';
/** `escala` es la resolución que dejó la última medición (0: sin medir). `giro`: 0 apagado, 1 solo al apuntar, 2 siempre; al 100 % la mira gira lo mismo que el teléfono. */
export const ajustes = { sens: 100, sensmira: 70, asist: 60, brillo: 100, giro: 0, sensgiro: 200, invertir: false, debug: false, escala: 0 };
export interface Partida { v: 1; etapa: number; x: number; z: number; yaw: number; vida: number; carga: number; reserva: number; tiempo: number; detecciones: number; disparos: number; bajas: number; guardiaVivo: boolean }

const leer = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const escribir = (k: string, v: unknown) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* almacenamiento bloqueado: se juega sin guardar */ } };

Object.assign(ajustes, leer(CLAVE) ?? {});
/** Dentro de claude.ai la dirección no pasa parámetros a la página: por eso también vale #debug. */
export const debugPorUrl = new URLSearchParams(location.search).get('debug') === '1' || location.hash === '#debug';
export const guardarAjustes = () => escribir(CLAVE, ajustes);
export const leerPartida = (): Partida | null => { const p = leer(PARTIDA); return p?.v === 1 ? p : null; };
export const guardarPartida = (p: Partida | null) => escribir(PARTIDA, p);
