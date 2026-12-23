import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Genera sw.js con la lista exacta de archivos compilados, para jugar sin conexión. */
function serviceWorker(): Plugin {
  const listar = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? listar(p) : [p];
    });
  return {
    name: 'service-worker',
    apply: 'build',
    closeBundle() {
      const dist = join(process.cwd(), 'dist');
      const archivos = listar(dist).filter((p) => !p.endsWith('sw.js')).sort();
      const hash = createHash('sha256');
      for (const a of archivos) hash.update(readFileSync(a));
      const rutas = ['./', ...archivos.map((a) => './' + relative(dist, a).replaceAll('\\', '/'))];
      writeFileSync(
        join(dist, 'sw.js'),
        `const CACHE='bastion-${hash.digest('hex').slice(0, 12)}';
const FILES=${JSON.stringify(rutas)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('bastion-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true,ignoreVary:true}).then(r=>r||fetch(e.request)))});
`,
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [serviceWorker()],
  build: { chunkSizeWarningLimit: 900 },
});
