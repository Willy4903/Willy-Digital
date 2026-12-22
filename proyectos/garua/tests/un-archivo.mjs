// Une dist/ en un solo HTML para compartir una prueba sin servidor: node tests/un-archivo.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const d = new URL('../dist/', import.meta.url), leer = r => readFileSync(new URL(r, d), 'utf8');
let h = leer('index.html');
h = h.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/, (_, r) => `<style>${leer(r)}</style>`);
let js = ''; h = h.replace(/\s*<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, r) => { js = leer(r).replace(/<\/script/gi, '<\\/script'); return ''; });
h = h.replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
writeFileSync(new URL('garua.html', d), h); console.log((h.length / 1024).toFixed(0) + ' KB');
