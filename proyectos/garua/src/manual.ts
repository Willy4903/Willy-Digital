import { ajustes } from './ajustes';
import { FICHAS, ORDEN_ARMAS, type IdArma } from './arsenal';
import { silueta } from './siluetas';
import { BOTONES } from './tactil';
import { ACCIONES, GRUPOS, accionesDe, nombreTecla, tecla, teclas, type Accion } from './teclas';

const seguro = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!), kbd = (c: string) => `<kbd>${seguro(nombreTecla(c))}</kbd>`;
export type Parte = 'raton' | 'tactil' | 'armas' | 'mision';
export const PARTES: [Parte, string][] = [['raton', 'Teclado y ratón'], ['tactil', 'Teléfono'], ['armas', 'Armas'], ['mision', 'Misión y mapa']];

// ---------- Teclado y ratón ----------
const CORTO: Record<Accion, string> = { adelante: 'Avanzar', atras: 'Atrás', izquierda: 'Izquierda', derecha: 'Derecha', correr: 'Correr', agachar: 'Agacharse', fuego: 'Disparar', apuntar: 'Apuntar', recargar: 'Recargar', golpe: 'Cuchillada', siguiente: 'Siguiente', anterior: 'Anterior', ultima: 'Última', arma1: 'Vencejo', arma2: 'Tordo', arma3: 'Pelícano', arma4: 'Cernícalo', arma5: 'Cuchillo', usar: 'Usar', mapa: 'Mapa', manual: 'Manual', pausa: 'Pausa' };
const L = (s: string) => s.split('').map(c => 'Key' + c), FILAS: (string | [string, number])[][] = [
  ['Escape', 'F1', ['', 11.4]], ['Backquote', ...'1234567890'.split('').map(n => 'Digit' + n), 'Minus', 'Equal', ['Backspace', 1.7]], [['Tab', 1.5], ...L('QWERTYUIOP'), 'BracketLeft', 'BracketRight', ['', 1.2]],
  [['CapsLock', 1.75], ...L('ASDFGHJKL'), 'Semicolon', 'Quote', 'Backslash', ['Enter', 1]], [['ShiftLeft', 1.35], 'IntlBackslash', ...L('ZXCVBNM'), 'Comma', 'Period', 'Slash', ['ShiftRight', 2.4]], [['', 3.4], ['Space', 6], ['', 1], 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'],
];
const usada = (c: string) => accionesDe(c)[0];
function teclado() {
  const f = FILAS.map(l => '<div>' + l.map(q => { const [c, w] = typeof q === 'string' ? [q, 1] : q; if (!c) return `<i style="flex-grow:${w};visibility:hidden"></i>`; const a = usada(c); return `<i style="flex-grow:${w}"${a ? ' class="si"' : ''}><b>${seguro(nombreTecla(c))}</b>${a ? `<em>${CORTO[a]}</em>` : ''}</i>`; }).join('') + '</div>').join('');
  const on = (c: string) => usada(c) ? ' class="on"' : '', t = (c: string, d: string) => { const a = usada(c); return a ? CORTO[a] : d; }, largo = (c: string) => ACCIONES.find(a => a.id === usada(c))?.nombre.toLowerCase(), rueda = 'Rueda: ' + (usada('WheelDown') === 'siguiente' ? 'cambia de arma' : largo('WheelDown') ?? largo('WheelUp') ?? 'libre');
  return `<div class="teclado"><div class="filas" aria-hidden="true">${f}</div><div class="dibujo-raton" aria-hidden="true"><svg viewBox="0 6 150 202"><path d="M75 34H62Q27 36 27 74V86H73V60Z"${on('Mouse0')}/><path d="M75 34H88Q123 36 123 74V86H77V60Z"${on('Mouse2')}/><path d="M27 88V120Q29 168 75 168T123 120V88Z"/><rect x="68" y="44" width="14" height="28" rx="7"${on('WheelDown') || on('Mouse1')}/><text x="36" y="24">${t('Mouse0', '')}</text><text x="114" y="24">${t('Mouse2', '')}</text><text x="75" y="186">${rueda}</text>${usada('Mouse1') ? `<text x="75" y="200">Clic en la rueda: ${t('Mouse1', '').toLowerCase()}</text>` : ''}</svg></div></div>`;
}
const raton = () => teclado() + '<div class="usos">' + GRUPOS.map(g => `<section><h3>${g}</h3><dl>${ACCIONES.filter(a => a.grupo === g).map(a => `<div><dt>${teclas[a.id].filter(Boolean).map(kbd).join('') || '<kbd>Sin tecla</kbd>'}</dt><dd><b>${a.nombre}</b><span>${a.uso}</span></dd></div>`).join('')}</dl></section>`).join('') + '</div>';

// ---------- Teléfono ----------
/** Las posiciones salen de los mismos números que usa la pantalla, con lo que el jugador haya movido. */
function telefono() {
  const B = ajustes.botones, W = 852, H = 393, k = B.tam / 100, pie = (x: number, y: number, w: number, h: number, n: number, c = '') => `<i class="${c}" style="left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%;width:${(w / W * 100).toFixed(2)}%;height:${(h / H * 100).toFixed(2)}%">${n}</i>`;
  const en = (id: string, n: number) => { const [b, p, l] = BOTONES[id], d = B.pos[id] ?? [0, 0], x = W - 59 - b - l / 2; return pie((B.zurdo ? W - x : x) + d[0], H - 21 - p - l / 2 + d[1], l * k, l * k, n); }, lado = (x: number) => B.zurdo ? W - x : x;
  const l: [string, string][] = [
    ['Palanca', 'Aparece donde pones el pulgar. Empújala para caminar y, a fondo hacia adelante, para correr: es más rápido, pero te oyen a 13 metros.'], ['Zona de mirar', 'Desliza el otro pulgar por cualquier parte libre para girar la vista.'], ['Disparar o atacar', 'Dispara o da el tajo. Sin levantar el dedo, arrástralo para seguir mirando.'], ['Apuntar', 'Tócalo una vez para usar la mira, con la linterna encendida, y otra para soltarla. Con el Cernícalo 7 abre el visor de francotirador; con el cuchillo da una estocada fuerte.'],
    ['Agachar', 'Casi no haces ruido, tardan el doble en verte y apuntas mejor.'], ['Recargar', 'Cambia el cargador. Tarda unos dos segundos: hazlo a cubierto.'], ['Cuchillo', 'Una cuchillada rápida sin soltar el arma. Por la espalda derriba en silencio.'], ['Arma', 'Abre la barra con todas las que llevas. Toca la que quieras.'], ['×4 y ×8', 'Aparece con el visor puesto: cambia cuánto acerca.'],
    ['Botón de acción', 'Sale en el centro cuando hay algo que hacer. Mantenlo pulsado para cumplir un objetivo, hackear, neutralizar o recoger.'], ['Mapa', 'La línea naranja lleva al objetivo. Tócalo para verlo entero y elegir a cuál ir.'], ['Manual', 'Abre esta ayuda y pausa la misión.'], ['Pausa', 'Seguir, ajustes, mapa y menú principal.'],
  ];
  return `<div class="fono"><div class="telefono" aria-hidden="true">${pie(lado(151), 280, 112, 112, 1)}${pie(lado(470), 130, 150, 90, 2, 'zona barra')}${en('b-fuego', 3)}${en('b-apuntar', 4)}${en('b-agachar', 5)}${en('b-recargar', 6)}${en('b-golpe', 7)}${en('b-arma', 8)}${en('b-aumento', 9)}${pie(426, 270, 150, 54, 10, 'barra')}${pie(127, 64, 108, 108, 11)}${pie(756, 82, 40, 40, 12)}${pie(756, 31, 46, 46, 13)}</div><dl>${l.map(([a, b], i) => `<div><dt><span class="num">${i + 1}</span></dt><dd><b>${a}</b><span>${b}</span></dd></div>`).join('')}</dl></div><p>En Ajustes, pestaña Botones, puedes agrandarlos, pasarlos al otro lado o moverlos uno por uno. En Control están la sensibilidad, la asistencia de puntería y el giroscopio.</p>`;
}

// ---------- Armas ----------
const DONDE: Record<IdArma, string> = { vencejo: 'La llevas desde el inicio.', tordo: 'Se toma de un guardia caído.', pelicano: 'En el armero de la sala de guardia.', cernicalo: 'Lo llevas desde el inicio.', colibri: 'Lo llevas desde el inicio.', hacha: 'En la pared del vestíbulo, junto al extintor.' };
const armas = (m: Parte) => `<p>${m === 'raton' ? `Cambia con la rueda del ratón, con los números o con ${kbd(teclas.ultima[0])} para volver a la anterior.` : 'Toca «Arma» y elige en la barra.'} Si se te acaban las balas, el juego saca otra arma cargada y, si ninguna tiene, el cuchillo. Los guardias caídos y las cajas (cruz blanca en el mapa) dan munición.</p><div class="fichas">${ORDEN_ARMAS.map(a => { const f = FICHAS[a]; return `<article>${silueta(a)}<h3>${f.nombre}</h3><p>${f.uso} ${DONDE[a]}</p><small>${m === 'raton' ? `Tecla ${seguro(tecla(('arma' + f.ranura) as Accion))}. ` : ''}${f.blanca ? 'Sin munición' : `Cargador de ${f.capacidad}`}. Se oye a ${String(f.ruido).replace('.', ',')} m.</small></article>`; }).join('')}</div>`;

// ---------- Misión y mapa ----------
const v = (d: string) => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
export const LEYENDA: [string, string, string?][] = [
  [v('<path d="M10 2l5 15-5-4-5 4z" fill="#fff"/>'), 'Tú'], [v('<path d="M2 16L9 9h9" fill="none" stroke="#ffb45c" stroke-width="3"/>'), 'Ruta'], [v('<path d="M10 3l7 7-7 7-7-7z" fill="#ffb45c"/>'), 'Objetivo que sigues', 'Objetivo'], [v('<path d="M10 4l6 6-6 6-6-6z" fill="none" stroke="#ffb45c" stroke-width="2"/>'), 'Otro objetivo pendiente', 'Pendiente'], [v('<path d="M10 3l7 7-7 7-7-7z" fill="#8fe0b4"/>'), 'Paso a la siguiente zona', 'Salida'],
  [v('<path d="M10 10L3 2h14z" fill="#ffd9a055"/><circle cx="10" cy="11" r="4.5" fill="#ffd9a0"/>'), 'Guardia y hacia dónde mira', 'Guardia'], [v('<circle cx="10" cy="10" r="5" fill="#ff5a48"/>'), 'Guardia que te vio', 'Te vio'], [v('<path d="M10 10L3 2h14z" fill="#7cc4ff55"/><rect x="6.5" y="7.5" width="7" height="7" fill="#7cc4ff"/>'), 'Cámara encendida', 'Cámara'], [v('<path d="M2 10h16" stroke="#8fe0b4" stroke-width="3.5"/>'), 'Puerta sin llave', 'Puerta'], [v('<path d="M2 10h16" stroke="#ff5a48" stroke-width="3.5"/>'), 'Puerta con llave', 'Con llave'], [v('<path d="M10 4v12M4 10h12" stroke="#eef3f1" stroke-width="3.2"/>'), 'Munición o arma', 'Munición'], [v('<rect x="5" y="5" width="10" height="10" fill="#ff5a48" stroke="#fff"/>'), 'Panel para cortar la alarma', 'Panel'],
];
const mision = (m: Parte) => { const r = m === 'raton', usar = r ? `Mantén ${kbd(teclas.usar[0])}` : 'Mantén el botón del centro'; return `<div class="usos">
<section><h3>Qué hay que hacer</h3><p>Entra a la estación, roba el expediente Bajamar, apaga el servidor NEREA y escapa en la lancha. Las dificultades suman objetivos: Llovizna tiene tres, Garúa cinco y Temporal siete. El avance se guarda solo al cumplir cada uno y al cambiar de zona.</p></section>
<section><h3>Mapa</h3><p>La línea naranja va de donde estás al objetivo por el camino caminable, y se rehace si te desvías. ${r ? `${kbd(teclas.mapa[0])} abre` : 'Al tocarlo se abre'} el mapa completo, y ahí puedes elegir otro objetivo. En Llovizna ves a todos los guardias cercanos. En Garúa, a los que has visto o tienes cerca y oyes caminar. En Temporal, solo a los que acabas de ver.</p></section>
<section><h3>Sigilo</h3><p>Caminando te oyen a unos 6 metros, corriendo a 13 y agachado a menos de 2. Agachado tardan el doble en verte, y en la penumbra todavía más. La barra de arriba se llena mientras te descubren: sal de su vista antes de que llegue al final. Si encuentran un cuerpo, salen a buscarte.</p></section>
<section><h3>Lapa</h3><p>Es el equipo que fuerza cerraduras y hackea. Mira de frente a una cámara a menos de 18 metros. ${usar} y queda en bucle entre 18 y 28 segundos, según la dificultad. También corta la alarma en los paneles.</p></section>
<section><h3>Alarma y vida</h3><p>Con la alarma llegan refuerzos. Termina sola si nadie te ve. La vida vuelve tras seis segundos sin recibir daño. Si caes, sigues desde el último punto guardado.</p></section>
</div><h3>Signos del mapa</h3><ul class="signos">${LEYENDA.map(([s, t]) => `<li>${s}<span>${t}</span></li>`).join('')}</ul>`; };

/** Texto de cada pestaña. `modo` decide si las armas y la misión se explican con teclas o con botones. */
export const contenido = (p: Parte, modo: 'raton' | 'tactil') => p === 'raton' ? raton() : p === 'tactil' ? telefono() : p === 'armas' ? armas(modo) : mision(modo);
