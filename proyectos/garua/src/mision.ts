import type { Zona } from './final/plano';
import type { Temple } from './guardia';

export type IdObjetivo = 'entrar' | 'radio' | 'camaras' | 'baliza' | 'expediente' | 'frioA' | 'frioB' | 'nerea' | 'rastreador' | 'compuerta' | 'lancha';
/** `x, y, z` es el punto que marca la pantalla; `r`, a qué distancia se puede usar; `lapa`, si se hace con el dispositivo. */
export interface Objetivo { id: IdObjetivo; zona: Zona; texto: string; accion: string; dura: number; x: number; y: number; z: number; r: number; dif: number; lapa?: boolean; pide?: IdObjetivo[]; piso?: number; radio: string }
export const OBJETIVOS: Objetivo[] = [
  { id: 'entrar', zona: 'muelle', texto: 'Fuerza la entrada de la estación', accion: 'Forzar cerradura', dura: 2.8, x: -5.0, y: 1.3, z: .3, r: 1.7, dif: 0, lapa: true, radio: 'Faro: Cerradura abierta. Entra y no hagas ruido.' },
  { id: 'radio', zona: 'base', texto: 'Copia el registro de radio del vestíbulo', accion: 'Copiar registro', dura: 2.6, x: -8.5, y: .95, z: -2.55, r: 1.8, dif: 2, lapa: true, radio: 'Faro: Registro copiado. Ahí están las horas en que mueven las balizas.' },
  { id: 'camaras', zona: 'base', texto: 'Apaga las cámaras en la sala de guardia', accion: 'Apagar cámaras', dura: 3, x: .75, y: 1.2, z: -12.6, r: 1.9, dif: 1, lapa: true, radio: 'Faro: Ya no te graban. Tienes el edificio a ciegas.' },
  { id: 'baliza', zona: 'base', texto: 'Escanea la baliza B-3 en el laboratorio', accion: 'Escanear baliza', dura: 3, x: 4.6, y: 1.4, z: -21.2, r: 1.8, dif: 1, lapa: true, radio: 'Faro: Es una baliza ciega: emite como faro y miente la posición. Buen trabajo.' },
  { id: 'expediente', zona: 'base', texto: 'Roba el expediente Bajamar del archivo', accion: 'Robar expediente', dura: 1.6, x: -3.92, y: .85, z: -20.72, r: 1.7, dif: 0, radio: 'Faro: Lo tienes. La clave de la sala de servidores viene en la primera hoja.' },
  { id: 'frioA', zona: 'servidores', texto: 'Corta la refrigeración oeste de NEREA', accion: 'Cortar refrigeración', dura: 2.2, x: -15.6, y: 1.5, z: -45.0, r: 1.9, dif: 1, lapa: true, radio: 'Faro: Unidad oeste apagada. Sin frío, NEREA no puede rearmarse sola.' },
  { id: 'frioB', zona: 'servidores', texto: 'Corta la refrigeración este de NEREA', accion: 'Cortar refrigeración', dura: 2.2, x: 1.1, y: 1.5, z: -36.4, r: 1.9, dif: 1, lapa: true, radio: 'Faro: Unidad este apagada. La sala ya empieza a calentarse.' },
  { id: 'nerea', zona: 'servidores', texto: 'Desactiva el servidor NEREA', accion: 'Cortar NEREA', dura: 4, x: -9, y: 1.05, z: -42.85, r: 1.7, dif: 0, pide: ['frioA', 'frioB'], radio: 'Faro: NEREA está fuera de línea. La puerta del hangar perdió corriente: sal por ahí.' },
  { id: 'rastreador', zona: 'hangar', texto: 'Deja un rastreador en el contenedor abierto', accion: 'Dejar rastreador', dura: 2.4, x: 21.6, y: 1.0, z: -36.6, r: 1.8, dif: 2, lapa: true, radio: 'Faro: Señal limpia. Sabremos adónde llevan las demás balizas.' },
  { id: 'compuerta', zona: 'hangar', texto: 'Abre la compuerta desde la cabina del altillo', accion: 'Abrir compuerta', dura: 1.8, x: 4.2, y: 4.7, z: -60.8, r: 1.9, dif: 0, piso: 3.6, radio: 'Faro: ¡La compuerta está subiendo! Todos la van a oír. Corre a la lancha.' },
  { id: 'lancha', zona: 'hangar', texto: 'Escapa en la lancha', accion: 'Abordar', dura: .7, x: 24.3, y: .7, z: -52.5, r: 1.8, dif: 0, pide: ['compuerta', 'rastreador'], radio: '' },
];
export interface Dificultad { nombre: string; lema: string; temple: Temple; refuerzos: number; alarma: number }
export const DIFICULTADES: Dificultad[] = [
  { nombre: 'Llovizna', lema: 'Tres objetivos. Guardias distraídos y mucha munición.', temple: { vista: .7, punteria: .72, dano: .75, tiradores: 1, vida: .85 }, refuerzos: 1, alarma: 35 },
  { nombre: 'Garúa', lema: 'Cinco objetivos: también las cámaras y la baliza B-3.', temple: { vista: 1, punteria: 1, dano: 1, tiradores: 2, vida: 1 }, refuerzos: 2, alarma: 45 },
  { nombre: 'Temporal', lema: 'Siete objetivos: además el registro de radio y el rastreador. Más guardias y mejor vista.', temple: { vista: 1.3, punteria: 1.2, dano: 1.35, tiradores: 3, vida: 1.1 }, refuerzos: 3, alarma: 60 },
];
/** Pasos intermedios: no cuentan como objetivos en el menú. */
export const PASOS: IdObjetivo[] = ['entrar', 'frioA', 'frioB', 'compuerta'];

/** Avance de la misión. No sabe de pantallas ni de modelos. */
export class Mision {
  dif = 1; readonly hechos = new Set<IdObjetivo>(); tiempo = 0; detecciones = 0; disparos = 0; aciertos = 0; bajas = 0; alarmas = 0; muertes = 0;
  empezar(dif: number) { this.dif = dif; this.hechos.clear(); this.tiempo = this.detecciones = this.disparos = this.aciertos = this.bajas = this.alarmas = this.muertes = 0; }
  get reglas() { return DIFICULTADES[this.dif]; }
  lista() { return OBJETIVOS.filter(o => o.dif <= this.dif); }
  /** Lo que falta en una zona y ya se puede hacer. */
  pendientes(z: Zona) { return this.lista().filter(o => o.zona === z && !this.hechos.has(o.id) && !(o.pide ?? []).some(p => this.lista().some(q => q.id === p) && !this.hechos.has(p))); }
  completa(z: Zona) { return this.lista().every(o => o.zona !== z || this.hechos.has(o.id)); }
  /** Rango final: sigilo, precisión y tiempo. */
  rango() { return this.detecciones === 0 && this.alarmas === 0 ? 'Fantasma' : this.alarmas === 0 && this.bajas <= 3 ? 'Sombra' : this.bajas > 14 ? 'Marejada' : 'Agente'; }
}
