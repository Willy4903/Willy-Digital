import plano from './plano-mapa.json';
import { MUNICION, PASO, PUERTAS, type Zona } from './final/plano';
import type { Juego } from './juego';
import type { IdObjetivo } from './mision';
import type { Punto } from './nav';

/** Subida al altillo del hangar: la malla de navegación solo cubre la planta baja. */
const ESCALERA: Punto[] = [{ x: 3.75, z: -40.9 }, { x: 3.75, z: -46.7 }, { x: 3.9, z: -55 }, { x: 3.85, z: -57.6 }, { x: 4.2, z: -59.9 }];
/** Un paso más allá de la puerta que cierra cada zona. */
const TRAS: Record<string, Punto> = { base: { x: -6, z: -1.6 }, servidores: { x: -9, z: -29.9 }, hangar: { x: 3.8, z: -40 } };
export interface Meta extends Punto { id: string; texto: string; y: number }
const dist = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.z - b.z);

/** Decide a dónde conviene ir ahora y por dónde. La ruta se rehace cuando el jugador avanza, cambia el destino o se abre una puerta. */
export class Guia {
  meta: Meta | null = null; ruta: Punto[] = []; /** Objetivo que el jugador eligió en el mapa. */ elegido: IdObjetivo | null = null; metros = 0; private t = 0; private desde: Punto = { x: 1e3, z: 0 }; private clave = '';
  constructor(private J: Juego) {}
  reiniciar() { this.meta = null; this.ruta = []; this.elegido = null; this.clave = ''; this.t = 0; this.desde.x = 1e3; }
  /** Vuelve a calcular ahora mismo, por ejemplo al elegir otro objetivo en el mapa. */
  rehacer() { this.t = 0; this.clave = ''; this.actualizar(0); }
  /** El destino: lo elegido en el mapa, lo que ya se estaba siguiendo o lo pendiente que quede más cerca caminando. */
  private destino(): Meta | null {
    const J = this.J, l = J.marcas(), j = J.jugador.p; if (this.elegido && !l.some(o => o.id === this.elegido)) this.elegido = null;
    if (!l.length) { const s = J.salida(); if (!s) return null; const k = J.siguiente!; return { id: 'salida', texto: J.esperando ? 'Preparando la siguiente zona…' : 'Pasa a la siguiente zona', x: s.x, z: s.z, y: s.y, ...(J.esperando ? {} : TRAS[k]) }; }
    let o: typeof l[number] | undefined = l.find(o => o.id === this.elegido) ?? l.find(o => o.id === this.meta?.id); if (!o) { o = l[0]; if (l.length > 1 && J.esc.nav.inunda(j.x, j.z, 400)) { let m = Infinity; for (const q of l) { const c = (q.piso ? 20 + J.esc.nav.costo(ESCALERA[0].x, ESCALERA[0].z) : J.esc.nav.costo(q.x, q.z)); if (c < m) { m = c; o = q; } } } }
    return { id: o!.id, texto: o!.texto, x: o!.x, z: o!.z, y: o!.y };
  }
  private calcular(m: Meta): Punto[] {
    const j = this.J.jugador.p, nav = this.J.esc.nav, arriba = j.y > .9, sube = m.y > 3, E = ESCALERA;
    if (arriba) { let k = 0; for (let i = 0; i < E.length; i++) if (dist(E[i], j) < dist(E[k], j)) k = i; if (sube) { const r = E.slice(k); if (r.length > 1 && dist(r[1], j) < dist(r[1], r[0])) r.shift(); return [...r, m]; } const r = E.slice(0, k + 1).reverse(); if (r.length > 1 && dist(r[1], j) < dist(r[1], r[0])) r.shift(); return [...r, ...(nav.ruta(E[0].x, E[0].z, m.x, m.z) ?? [m])]; }
    if (sube) return [...(nav.ruta(j.x, j.z, E[0].x, E[0].z) ?? [E[0]]), ...E.slice(1), m]; return nav.ruta(j.x, j.z, m.x, m.z) ?? [];
  }
  actualizar(dt: number) {
    const J = this.J, j = J.jugador.p; this.t -= dt; const r = this.ruta; while (r.length > 1 && dist(r[0], j) < .8) r.shift(); this.medir(); if (this.t > 0) return; this.t = .3;
    const m = this.destino(), k = m ? m.id + J.zona + J.esperando + J.cerrojos : ''; this.meta = m; if (!m) { this.ruta = []; this.clave = ''; return; } if (k === this.clave && dist(j, this.desde) < .9) return; this.clave = k; this.desde = { x: j.x, z: j.z }; this.ruta = this.calcular(m); const f = this.ruta.at(-1); if (f && f !== m && dist(f, m) > .3) this.ruta.push(m); this.medir();   // la malla termina en la celda libre más cercana: el último tramo llega al punto exacto
  }
  private medir() { let d = 0, a: Punto = this.J.jugador.p; for (const q of this.ruta) { d += dist(a, q); a = q; } this.metros = d; }
}

// ---------- Dibujo ----------
type Rect = number[]; type Capa = { piso: Path2D; muro: Path2D; mueble: Path2D; reja: Path2D; alto: Path2D };
const DATOS = plano as unknown as Record<Zona, Record<'piso' | 'muro' | 'mueble' | 'alto', Rect[]>>, ZONAS = Object.keys(DATOS) as Zona[], CAJA: Record<Zona, [number, number, number, number]> = { muelle: [-23, -.6, 23, 50.4], base: [-18.6, -28.6, 18.6, .6], servidores: [-18.6, -46.6, 2.6, -27.4], hangar: [1.4, -62.6, 34.6, -27.4] }, TODO: [number, number, number, number] = [-24, -63.4, 35.6, 51];
let capas: Record<Zona, Capa> | null = null;
/** Los trazos se preparan una vez: después cada cuadro solo los pinta. */
const trazos = () => capas ??= Object.fromEntries(ZONAS.map(z => { const p = (l: Rect[], g = 0) => { const t = new Path2D(); for (const q of l) t.rect(q[0] - g, q[1] - g, q[2] - q[0] + 2 * g, q[3] - q[1] + 2 * g); return t; }, D = DATOS[z]; return [z, { piso: p(D.piso), muro: p(D.muro, .04), mueble: p(D.mueble.filter(q => !q[4])), reja: p(D.mueble.filter(q => q[4])), alto: p(D.alto) }]; })) as Record<Zona, Capa>;
const SITIOS: [string, number, number, Zona, boolean?][] = [['Muelle', 0, 38.5, 'muelle'], ['Patio', -1.5, 12.6, 'muelle'], ['Vestíbulo', -6, -3, 'base'], ['Pasillo sur', 1, -7.5, 'base', true], ['Vestuario', -9, -12.4, 'base'], ['Archivo', -9.4, -20.4, 'base'], ['Guardia', 7.6, -13, 'base'], ['Laboratorio', 7.6, -21, 'base'], ['Pasillo oeste', -16.5, -18.4, 'base'], ['Pasillo norte', -3.4, -26.5, 'base', true], ['Servidores', -4.4, -44.2, 'servidores'], ['Hangar', 14, -46.4, 'hangar'], ['Altillo', 3.9, -53.4, 'hangar'], ['Estación', -1.5, -17, 'base'], ['Dique', 27.8, -57, 'hangar']];
const C = { fondo: '#0a1013', piso: '#22313a', piso2: '#172229', muro: '#a9bcc3', muro2: '#53646b', mueble: '#4a5c65', ruta: '#ffb45c', rojo: '#ff5a48', verde: '#8fe0b4', azul: '#7cc4ff', tinta: '#eef3f1' };

/** Pinta el plano y todo lo que se mueve. `chico` es el mapa que gira con el jugador; el otro tiene el muelle a la izquierda y el hangar a la derecha. */
export function pintarMapa(l: HTMLCanvasElement, J: Juego, g: Guia, o: { chico: boolean; escala: number; dpr: number; todo?: boolean; t: number; ruta?: boolean }) {
  const k = l.getContext('2d')!, W = l.width, H = l.height, j = J.jugador, T = trazos(), q = o.escala * o.dpr, sen = Math.sin(j.yaw), cos = Math.cos(j.yaw); let u = 1 / o.escala, m: [number, number, number, number, number, number];
  if (o.chico) { const cx = W / 2, cy = H * .60, x = j.p.x, z = j.p.z; m = [q * cos, q * sen, -q * sen, q * cos, cx - q * (x * cos - z * sen), cy - q * (x * sen + z * cos)]; }
  else { const B = encuadre(J.zona, !!o.todo), e = Math.min(W / (B[3] - B[1]), H / (B[2] - B[0])), ox = (W - e * (B[3] - B[1])) / 2, oy = (H - e * (B[2] - B[0])) / 2; m = [0, e, -e, 0, ox + e * B[3], oy - e * B[0]]; u = o.dpr / e; }
  const pon = () => k.setTransform(...m), plano = () => k.setTransform(1, 0, 0, 1, 0, 0), en = (x: number, z: number): [number, number] => [m[0] * x + m[2] * z + m[4], m[1] * x + m[3] * z + m[5]], px = o.dpr; plano(); k.fillStyle = C.fondo; k.fillRect(0, 0, W, H); pon(); k.lineJoin = k.lineCap = 'round';
  for (const z of ZONAS) { if (o.chico && z !== J.zona && z !== J.siguiente) continue; const c = T[z], a = z === J.zona; k.fillStyle = a ? C.piso : C.piso2; k.fill(c.piso); }
  for (const z of ZONAS) { if (o.chico && z !== J.zona && z !== J.siguiente) continue; const c = T[z], a = z === J.zona; k.globalAlpha = a ? 1 : .55; k.fillStyle = C.mueble; k.fill(c.mueble); k.globalAlpha *= .6; k.fillStyle = C.verde; k.fill(c.reja); k.globalAlpha = 1; k.fillStyle = a ? C.muro : C.muro2; k.fill(c.muro); if (a) { k.fillStyle = '#ffb45c22'; k.fill(c.alto); } }
  if (J.zona === 'hangar' || o.todo) { k.strokeStyle = '#a9bcc3aa'; k.lineWidth = u * .9; for (let z = -41.2; z > -46.5; z -= .62) { k.beginPath(); k.moveTo(2.9, z); k.lineTo(4.6, z); k.stroke(); } }
  // Puertas: verde sin llave, rojo con llave
  for (const p of PUERTAS) { if (!J.esc.n.salas.has(p.a) && !J.esc.n.salas.has(p.b)) continue; const d = J.esc.puerta(p.id), w = p.w / 2; k.strokeStyle = d.bloqueada ? C.rojo : C.verde; k.lineWidth = Math.max(.22, u * 2.4); k.beginPath(); if (p.eje === 'x') { k.moveTo(p.x - w, p.z); k.lineTo(p.x + w, p.z); } else { k.moveTo(p.x, p.z - w); k.lineTo(p.x, p.z + w); } k.stroke(); }
  // Ruta: borde oscuro, trazo claro y flechas que corren hacia el destino
  if (o.ruta !== false && g.ruta.length && g.meta) {
    const traza = () => { k.beginPath(); k.moveTo(j.p.x, j.p.z); for (const p of g.ruta) k.lineTo(p.x, p.z); }; traza(); k.strokeStyle = '#0a1013cc'; k.lineWidth = u * 6; k.stroke(); traza(); k.strokeStyle = C.ruta; k.lineWidth = u * 3; k.stroke();
    let resto = 2.6 + (o.t * 2.4 % 3.4), a: Punto = j.p; k.fillStyle = '#fff3e0'; for (const p of g.ruta) { const d = dist(a, p); while (resto < d) { const x = a.x + (p.x - a.x) * resto / d, z = a.z + (p.z - a.z) * resto / d, dx = (p.x - a.x) / d, dz = (p.z - a.z) / d, s = u * 4.2; k.beginPath(); k.moveTo(x + dx * s, z + dz * s); k.lineTo(x - dx * s * .5 + dz * s * .8, z - dz * s * .5 - dx * s * .8); k.lineTo(x - dx * s * .5 - dz * s * .8, z - dz * s * .5 + dx * s * .8); k.fill(); resto += 3.4; } resto -= d; a = p; }
  }
  plano(); k.lineWidth = px * 1.2;
  for (const c of MUNICION) if (c.zona === J.zona && !J.tomada(c.id)) { const [x, y] = en(c.x, c.z), s = px * 3.4; k.fillStyle = C.tinta; k.fillRect(x - s, y - s * .32, 2 * s, s * .64); k.fillRect(x - s * .32, y - s, s * .64, 2 * s); }
  if (J.alarma > 0 && o.t % .8 < .5) for (const c of J.esc.paneles) if (J.enZona(c)) { const [x, y] = en(c.x, c.z), s = px * 4; k.fillStyle = C.rojo; k.fillRect(x - s, y - s, 2 * s, 2 * s); k.strokeStyle = '#fff'; k.strokeRect(x - s, y - s, 2 * s, 2 * s); }
  // Cámaras y guardias con su campo de visión
  const cono = (x: number, z: number, rumbo: number, medio: number, largo: number, color: string) => { const [a, b] = en(x, z), [c, d] = en(x - Math.sin(rumbo), z - Math.cos(rumbo)), r = Math.atan2(d - b, c - a), R = Math.hypot(m[0], m[1]) * largo, G = k.createRadialGradient(a, b, 0, a, b, R); G.addColorStop(0, color + '88'); G.addColorStop(1, color + '00'); k.fillStyle = G; k.beginPath(); k.moveTo(a, b); k.arc(a, b, R, r - medio, r + medio); k.fill(); return [a, b]; };
  for (const c of J.esc.camaras) if (c.zona === J.zona && !c.rota) { const v = c.activa, [x, y] = v ? cono(c.p.x, c.p.z, c.yaw, .46, 5, c.deteccion > .03 ? C.rojo : C.azul) : en(c.p.x, c.p.z); k.fillStyle = v ? C.azul : '#5b6d75'; k.fillRect(x - px * 2.6, y - px * 2.6, px * 5.2, px * 5.2); }
  for (const h of J.guardias) { if (h.zona !== J.zona) continue; const f = J.marcado(h); if (f <= 0) continue; k.globalAlpha = Math.min(1, f); const [x, y] = cono(h.p.x, h.p.z, h.dir, h.alerta ? 1.2 : .85, 5.5, h.alerta ? C.rojo : '#ffd9a0'); k.fillStyle = h.alerta ? C.rojo : h.estado === 'patrulla' ? '#ffd9a0' : '#ff9a3d'; k.beginPath(); k.arc(x, y, px * 3.6, 0, 7); k.fill(); k.strokeStyle = '#0a1013'; k.stroke(); k.globalAlpha = 1; }
  // Objetivos: el que se sigue va lleno; en el mapa chico, si queda fuera, se pega al borde
  const rombo = (x: number, y: number, s: number, lleno: boolean, color: string) => { k.beginPath(); k.moveTo(x, y - s); k.lineTo(x + s, y); k.lineTo(x, y + s); k.lineTo(x - s, y); k.closePath(); k.fillStyle = lleno ? color : '#0a1013cc'; k.fill(); k.strokeStyle = lleno ? '#0a1013' : color; k.lineWidth = px * (lleno ? 1.4 : 1.8); k.stroke(); };
  const borde = (x: number, y: number): [number, number] => { if (!o.chico) return [x, y]; const cx = W / 2, cy = H / 2, R = W / 2 - px * 9, d = Math.hypot(x - cx, y - cy); return d > R ? [cx + (x - cx) / d * R, cy + (y - cy) / d * R] : [x, y]; };
  for (const p of J.marcas()) if (p.id !== g.meta?.id) { const [x, y] = en(p.x, p.z), [a, b] = borde(x, y); if (o.chico && (a !== x || b !== y)) continue; rombo(a, b, px * 4.6, false, C.ruta); } if (g.meta) { const s = g.meta.id === 'salida', [x, y] = borde(...en(g.meta.x, g.meta.z)); rombo(x, y, px * (o.chico ? 6 : 7), true, s ? C.verde : C.ruta); }
  // El jugador
  { const [x, y] = en(j.p.x, j.p.z), r = o.chico ? -Math.PI / 2 : Math.atan2(m[1] * -sen + m[3] * -cos, m[0] * -sen + m[2] * -cos), s = px * (o.chico ? 7 : 8); k.save(); k.translate(x, y); k.rotate(r + Math.PI / 2); k.beginPath(); k.moveTo(0, -s); k.lineTo(s * .72, s * .78); k.lineTo(0, s * .42); k.lineTo(-s * .72, s * .78); k.closePath(); k.fillStyle = '#fff'; k.fill(); k.strokeStyle = '#0a1013'; k.lineWidth = px * 1.5; k.stroke(); k.restore(); }
  if (!o.chico) for (const [t, x, z, zona, gira] of SITIOS) {
    const lejos = o.todo && Math.abs(m[2]) / px < 7.6; if (!o.todo && zona !== J.zona || (t === 'Estación') !== (lejos && t === 'Estación') || lejos && !['Muelle', 'Patio', 'Estación', 'Servidores', 'Hangar'].includes(t)) continue; const [a, b] = en(x, z), e = Math.abs(m[2]), f = Math.max(10.5, Math.min(16, e / px * (o.todo ? 1.75 : 1.35))) * px; if (o.todo && e / px < 9 && !['Muelle', 'Patio', 'Servidores', 'Hangar', 'Archivo', 'Guardia', 'Laboratorio', 'Vestuario'].includes(t)) continue; k.save(); k.translate(a, b); if (gira) k.rotate(Math.PI / 2); k.font = `600 ${f}px -apple-system,system-ui,"Segoe UI",sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineWidth = px * 3.5; k.strokeStyle = '#0a1013d0'; k.strokeText(t, 0, 0); k.fillStyle = zona === J.zona ? C.tinta : '#93a5ac'; k.fillText(t, 0, 0); k.restore();
  }
}
const encuadre = (z: Zona, todo: boolean) => todo ? TODO : CAJA[z];
/** Proporción (ancho entre alto) del mapa completo, para reservarle el sitio justo. */
export const proporcion = (z: Zona, todo: boolean) => { const B = encuadre(z, todo); return (B[3] - B[1]) / (B[2] - B[0]); };
export { PASO };
