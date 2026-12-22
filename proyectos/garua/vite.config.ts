import { defineConfig } from 'vite';
// Rutas relativas: el mismo resultado sirve en cualquier subcarpeta.
export default defineConfig({ base: './', build: { target: 'safari16', assetsInlineLimit: 0 } });
