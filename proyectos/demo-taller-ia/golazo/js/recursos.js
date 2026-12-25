// Carga y decodificacion de recursos compartidos por personajes y estadio.
import * as THREE from '../vendor/three.module.min.js'
export const img = {}, tex = {}
export const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
// las imagenes pasan por blob: asi el lienzo nunca queda bloqueado por origen cruzado
export const cargaImg = async ruta => { const b = await (await fetch(ruta)).blob(); return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo cargar ' + ruta)); i.src = URL.createObjectURL(b) }) }
/** Textura compartida hecha de una imagen ya cargada. */
export const textura = (n, o = {}) => { const k = n + (o.srgb ? 's' : ''); if (tex[k]) return tex[k]; const t = tex[k] = new THREE.Texture(img[n]); t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (o.rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.an || 4; t.flipY = o.flip ?? true; t.needsUpdate = true; return t }
export const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
export const U16 = s => new Uint16Array(bytes(s).buffer), I16 = s => new Int16Array(bytes(s).buffer), U8 = bytes
export const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255] }
