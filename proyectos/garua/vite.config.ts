import { defineConfig, type Plugin } from 'vite';
// three trae su propia dirección para el decodificador de texturas y el compilador lo copia a assets/. El juego usa el de public/basis: la copia sobra.
const sinCopia: Plugin = { name: 'sin-copia', apply: 'build', generateBundle(_, b) { for (const k of Object.keys(b)) if (/basis_transcoder/.test(k)) delete b[k]; } };
// Rutas relativas: el mismo resultado sirve en cualquier subcarpeta.
export default defineConfig({ base: './', build: { target: 'safari16', assetsInlineLimit: 0 }, plugins: [sinCopia] });
