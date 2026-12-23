// Prueba de humo en navegador real: escritorio, móvil táctil, cooperativo, editor y sin conexión.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4179;
const URL_ = `http://localhost:${PORT}/?prueba`;
const OUT = process.env.CAPTURAS ?? 'dist-capturas';
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 50; i++) {
  try { if ((await fetch(URL_)).ok) break; } catch {}
  await wait(200);
}

const errors = [];
const checks = [];
const check = (name, ok) => {
  checks.push([name, ok]);
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}`);
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const info = (page) => page.evaluate(() => {
  const { state, game, session } = window.__juego();
  const players = game.tanks.filter((t) => t.player >= 0).map((t) => ({ p: t.player, x: t.x, y: t.y }));
  return { state, players, bullets: game.bullets.filter((b) => b.player >= 0).length, stage: session?.stage, base: game.baseAlive };
});
async function open(options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL_);
  await page.getByRole('button', { name: 'Nueva campaña' }).waitFor();
  return { context, page };
}
const waitPlay = (page) => page.waitForFunction(() => window.__juego().state === 'play', null, { timeout: 30000 });

try {
  // Escritorio
  const { context, page } = await open({ viewport: { width: 1280, height: 720 } });
  await wait(1500);
  await page.screenshot({ path: `${OUT}/menu.png` });
  await page.getByRole('button', { name: 'Nueva campaña' }).click();
  await waitPlay(page);
  await wait(1200); // aparición del vehículo
  const a = (await info(page)).players[0];
  await page.keyboard.down('KeyA');
  await wait(600);
  await page.keyboard.up('KeyA');
  const b = (await info(page)).players[0];
  check('PC: el vehículo se mueve con el teclado', !!a && !!b && b.x < a.x);
  await page.keyboard.down('Space');
  let shot = false;
  for (let i = 0; i < 40 && !shot; i++) { shot = (await info(page)).bullets > 0; await wait(25); }
  await page.keyboard.up('Space');
  check('PC: dispara con Espacio', shot);
  await wait(5000);
  await page.screenshot({ path: `${OUT}/partida.png` });
  await page.keyboard.press('Escape');
  check('PC: Esc pausa', (await info(page)).state === 'pause');
  await page.getByRole('button', { name: 'Menú principal' }).click();
  await page.reload();
  check('Guardado: ofrece continuar tras recargar', await page.getByRole('button', { name: /Continuar · fase 1/ }).isEnabled());

  // Sin conexión (service worker)
  await page.evaluate(() => navigator.serviceWorker.ready);
  await wait(1000);
  await context.setOffline(true);
  await page.reload();
  const offline = await page.getByRole('button', { name: 'Nueva campaña' }).waitFor({ timeout: 8000 }).then(() => true, () => false);
  check('PWA: carga sin conexión', offline);
  await context.setOffline(false);

  // Cooperativo
  await page.getByRole('button', { name: /Cooperativo/ }).click();
  await page.getByRole('button', { name: '1', exact: true }).click();
  await waitPlay(page);
  await wait(1200);
  const c0 = (await info(page)).players;
  await page.keyboard.down('KeyA');
  await page.keyboard.down('ArrowRight');
  await wait(600);
  await page.keyboard.up('KeyA');
  await page.keyboard.up('ArrowRight');
  const c1 = (await info(page)).players;
  const at = (l, p) => l.find((t) => t.p === p);
  check('Cooperativo: dos vehículos independientes', c1.length === 2 && at(c1, 0).x < at(c0, 0).x && at(c1, 1).x > at(c0, 1).x);

  // Editor: pintar, guardar y probar
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Menú principal' }).click();
  await page.getByRole('button', { name: 'Editor de mapas' }).click();
  await page.getByRole('button', { name: 'Acero' }).click();
  const box = await page.locator('#board').boundingBox();
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.5, { steps: 20 });
  await page.mouse.up();
  await wait(500);
  await page.screenshot({ path: `${OUT}/editor.png` });
  await page.getByRole('button', { name: 'Guardar' }).click();
  const painted = await page.evaluate(() => JSON.parse(localStorage.getItem('bastion.save.v1')).maps[0]?.rows.join('').split('S').length - 1);
  check(`Editor: pinta y guarda (${painted} casillas de acero)`, painted >= 3);
  await page.getByRole('button', { name: 'Probar', exact: true }).click();
  await waitPlay(page);
  check('Editor: el mapa se puede probar', (await info(page)).state === 'play');
  await context.close();

  // Móvil táctil horizontal
  const movil = await open({ ...devices['iPhone 14 Pro landscape'], defaultBrowserType: undefined });
  await movil.page.getByRole('button', { name: 'Seleccionar fase' }).tap();
  await movil.page.getByRole('button', { name: '1', exact: true }).tap();
  await waitPlay(movil.page);
  const stick = await movil.page.locator('.stick').boundingBox();
  const fire = await movil.page.locator('.fire').boundingBox();
  const cdp = await movil.context.newCDPSession(movil.page);
  await wait(1200);
  const m0 = (await info(movil.page)).players[0];
  const p1 = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2, id: 1 };
  const p2 = { x: fire.x + fire.width / 2, y: fire.y + fire.height / 2, id: 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p1] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...p1, x: p1.x - 45 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p1, x: p1.x - 45 }, p2] });
  let both = false;
  for (let i = 0; i < 40 && !both; i++) {
    const s = await info(movil.page);
    both = s.bullets > 0 && s.players[0]?.x < m0.x;
    await wait(30);
  }
  check('Móvil: joystick y disparo simultáneos', both);
  await wait(3000);
  await movil.page.screenshot({ path: `${OUT}/movil.png` });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(100);
  const lejos = { x: 250, y: 60, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [lejos] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...lejos, x: 280 }] });
  await wait(60);
  const mira = () => movil.page.evaluate(() => window.__juego().game.tanks.find((t) => t.player === 0)?.dir);
  const derecha = await mira();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...lejos, x: 320 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...lejos, x: 280 }] });
  await wait(100);
  check('Móvil: el joystick sigue al pulgar e invierte la marcha', derecha === 1 && (await mira()) === 3);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await movil.page.setViewportSize({ width: 393, height: 660 });
  await wait(500);
  const cabe = await movil.page.evaluate(() => {
    const hud = document.querySelector('#hud').getBoundingClientRect();
    return hud.bottom < 110 && document.documentElement.scrollWidth <= innerWidth;
  });
  await movil.page.screenshot({ path: `${OUT}/vertical.png` });
  await movil.page.getByRole('button', { name: 'Pausa' }).tap();
  check('Móvil: al girar se reacomoda y la pausa responde', cabe && (await info(movil.page)).state === 'pause');
  await movil.context.close();
} finally {
  await browser.close();
  process.kill(-server.pid);
}
check(`Sin errores en consola (${errors.length})`, errors.length === 0);
if (errors.length) console.log(errors.slice(0, 10).join('\n'));
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
