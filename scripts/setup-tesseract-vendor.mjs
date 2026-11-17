import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const vendorDir = path.join(rootDir, 'public', 'vendor', 'tesseract');
const tessdataDir = path.join(vendorDir, 'tessdata');
fs.mkdirSync(tessdataDir, { recursive: true });

const copies = [
  [
    path.join(rootDir, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js'),
    path.join(vendorDir, 'worker.min.js'),
  ],
  [
    path.join(rootDir, 'node_modules', 'tesseract.js-core', 'tesseract-core-lstm.wasm.js'),
    path.join(vendorDir, 'tesseract-core-lstm.wasm.js'),
  ],
  [
    path.join(rootDir, 'node_modules', 'tesseract.js-core', 'tesseract-core-simd-lstm.wasm.js'),
    path.join(vendorDir, 'tesseract-core-simd-lstm.wasm.js'),
  ],
  [
    path.join(rootDir, 'node_modules', 'tesseract.js-core', 'tesseract-core-relaxedsimd-lstm.wasm.js'),
    path.join(vendorDir, 'tesseract-core-relaxedsimd-lstm.wasm.js'),
  ],
];

for (const [src, dest] of copies) {
  if (!fs.existsSync(src)) {
    console.warn(`[tesseract-vendor] Archivo fuente no encontrado: ${src}`);
    continue;
  }
  const srcStat = fs.statSync(src);
  if (!fs.existsSync(dest) || fs.statSync(dest).size !== srcStat.size) {
    fs.copyFileSync(src, dest);
    console.log(`[tesseract-vendor] Copiado: ${path.basename(dest)} (${(srcStat.size / 1024).toFixed(1)} KB)`);
  }
}

const spaDest = path.join(tessdataDir, 'spa.traineddata.gz');
if (!fs.existsSync(spaDest) || fs.statSync(spaDest).size < 100_000) {
  const spaUrl = 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz';
  console.log('[tesseract-vendor] Descargando spa.traineddata.gz...');
  const resp = await fetch(spaUrl);
  if (!resp.ok) {
    throw new Error(`No se pudo descargar ${spaUrl} (${resp.status})`);
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(spaDest, buf);
  console.log(`[tesseract-vendor] Guardado spa.traineddata.gz (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
}

console.log('[tesseract-vendor] Activos locales listos en public/vendor/tesseract');
