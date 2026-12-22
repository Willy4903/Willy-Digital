// Compresión final. node comprimir.mjs glb entrada.glb salida.glb | node comprimir.mjs ktx texturas.json [filtro] | node comprimir.mjs bloque nombre… (malla, luces y sondas de un bloque → public/nivel)
// Las rutas de texturas.json parten de /opt/arte (entrada) y de ../public (salida); una ruta absoluta se usa tal cual.
import fs from 'node:fs';
const [, , modo, a, b] = process.argv;
if (modo === 'bloque') {
  const { spawnSync } = await import('node:child_process'), P = new URL('../public/nivel/', import.meta.url).pathname, yo = process.argv[1], corre = (...x) => { const r = spawnSync(process.execPath, [yo, ...x], { stdio: ['ignore', 'inherit', 'inherit'] }); if (r.status) process.exit(r.status); }; fs.mkdirSync(P, { recursive: true });
  for (const n of process.argv.slice(3)) {
    const S = `/opt/arte/salida/${n}/`, t = S + 'luces.json'; fs.writeFileSync(t, JSON.stringify(['A', 'B', 'C'].map(k => ({ e: `${S}luz${k}.png`, s: `${P}${n}_luz${k}.ktx2`, uastc: 1, mips: false, nivel: process.env.BORRADOR ? 0 : 2 }))));
    corre('glb', S + 'malla.glb', `${P}${n}.glb`); corre('ktx', t); fs.copyFileSync(S + 'luz.bin', `${P}${n}.bin`);
  }
} else if (modo === 'glb') {
  const { NodeIO } = await import('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = await import('@gltf-transform/extensions'), { reorder } = await import('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = await import('meshoptimizer');
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), doc = await io.read(a);
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size', cleanup: true }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(b, doc); console.log(b, (fs.statSync(a).size / 1e6).toFixed(2), '→', (fs.statSync(b).size / 1e6).toFixed(2), 'MB');
} else {
  // Cada trabajo: {e, s, uastc, q, normal, srgb, mips}. Los relieves guardan x en RGB e y en alfa: dos planos monocromos que ETC1S comprime mucho mejor.
  const { encodeToKTX2 } = await import('ktx2-encoder'), sharp = (await import('sharp')).default, log = console.log; console.log = () => {};
  for (const t of JSON.parse(fs.readFileSync(a)).filter(t => !b || t.s.includes(b))) {
    if (!t.e.startsWith('/')) t.e = '/opt/arte/' + t.e; if (!t.s.startsWith('/')) t.s = new URL('../public/' + t.s, import.meta.url).pathname;
    const t0 = Date.now(), imageDecoder = async m => {
      let s = sharp(m, { limitInputPixels: false }); if (t.ancho) s = s.resize(t.ancho); const { data, info } = await s.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      if (t.normal) for (let i = 0; i < data.length; i += 4) { data[i + 3] = data[i + 1]; data[i + 1] = data[i + 2] = data[i]; }
      return { width: info.width, height: info.height, data: new Uint8Array(data) }; };
    const r = await encodeToKTX2(new Uint8Array(fs.readFileSync(t.e)), { isUASTC: !!t.uastc, uastcLDRQualityLevel: t.nivel ?? 2, generateMipmap: t.mips !== false, isPerceptual: !!t.srgb, isSetKTX2SRGBTransferFunc: !!t.srgb, imageDecoder, needSupercompression: !!t.uastc, qualityLevel: t.q ?? 220, compressionLevel: t.c ?? 1 });
    fs.writeFileSync(t.s, r); log(t.s, (r.length / 1e6).toFixed(2), 'MB', ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
}
