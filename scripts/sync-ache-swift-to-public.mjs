import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

function resolveAcheSwiftDir() {
  const candidates = [
    process.env.ACHE_SWIFT_DIR,
    path.resolve(repoRoot, '..', 'ache-swift'),
    path.join(os.homedir(), 'OneDrive', 'Desktop', 'ache-swift'),
    path.join(os.homedir(), 'Desktop', 'ache-swift'),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[1] || candidates[0];
}

const srcDir = resolveAcheSwiftDir();
const publicAcheDir = path.join(repoRoot, 'public', 'ache-swift');
const publicAcheHisDir = path.join(repoRoot, 'public', 'ache-swift-his');

const filesToSync = [
  'ache-clinical-format.js',
  'ache-agent-bridge.js',
  'instituciones-manager.js',
  'farmacia-rx-engine.js',
  'consulta-flow.js',
  'clinical-print-suite.js',
  'resumen-engine.js',
  'medicos-catalog.js',
  'session-profile.js',
  'hc-ped-rn.js',
  'ache-custom-dialogs.js',
  'mobile-portrait.css',
  'index.html',
  'sw.js',
  'manifest.webmanifest',
  'his-system.js',
  'expediente-hub.js',
  'ipas-engine.js',
  'swifts-clinical-core.js',
  'quality-suite.js',
  'boot-idle.js',
  'cie10-catalog-es.json',
  'favicon.png',
  'logo-mediswift.png',
  'assets/chubb_informe.pdf',
];

const staleRelativePaths = ['public/pdfs/chubb_informe.pdf', 'icons/icon-48.png'];
for (const destBase of [publicAcheDir, publicAcheHisDir]) {
  for (const rel of staleRelativePaths) {
    const p = path.join(destBase, rel);
    if (fs.existsSync(p)) {
      fs.rmSync(p, { force: true });
      console.log(`Removed stale ${rel} from ${path.basename(destBase)}`);
    }
  }
}

fs.mkdirSync(publicAcheDir, { recursive: true });
fs.mkdirSync(publicAcheHisDir, { recursive: true });

const missingFiles = [];
for (const file of filesToSync) {
  const src = path.join(srcDir, file);
  if (fs.existsSync(src)) {
    // 1. Copy to public/ache-swift
    const dest1 = path.join(publicAcheDir, file);
    fs.mkdirSync(path.dirname(dest1), { recursive: true });
    fs.copyFileSync(src, dest1);

    // 2. Copy to public/ache-swift-his (for files other than index.html which injects his-bridge.js)
    const dest2 = path.join(publicAcheHisDir, file);
    fs.mkdirSync(path.dirname(dest2), { recursive: true });
    if (file === 'index.html') {
      let content = fs.readFileSync(src, 'utf8');
      if (!content.includes('his-bridge.js')) {
        content = content.replace('</head>', '  <script src="./his-bridge.js"></script>\n</head>');
      }
      if (!content.includes('Ache-Swift HIS')) {
        content = content.replace(/<title>.*?<\/title>/i, '<title>Ache-Swift HIS · Expediente Clínico</title>');
      }
      fs.writeFileSync(dest2, content, 'utf8');
    } else {
      fs.copyFileSync(src, dest2);
    }
    console.log(`Synced ${file} -> public/ache-swift and public/ache-swift-his`);
  } else {
    missingFiles.push(file);
  }
}

if (missingFiles.length > 0) {
  console.error(`ERROR: Missing required source files in ${srcDir}: ${missingFiles.join(', ')}`);
  process.exit(1);
}

// Sincronizar iconos PWA activos
const srcIconsDir = path.join(srcDir, 'icons');
if (fs.existsSync(srcIconsDir)) {
  for (const destBase of [publicAcheDir, publicAcheHisDir]) {
    const destIcons = path.join(destBase, 'icons');
    fs.mkdirSync(destIcons, { recursive: true });
    for (const entry of fs.readdirSync(srcIconsDir, { withFileTypes: true })) {
      if (entry.isFile() && /\.(png|svg|ico|webp|json)$/i.test(entry.name)) {
        fs.copyFileSync(path.join(srcIconsDir, entry.name), path.join(destIcons, entry.name));
      }
    }
  }
}

// Asegurar data/pharmacy-inventory.json
const srcData = path.join(srcDir, 'data', 'pharmacy-inventory.json');
if (fs.existsSync(srcData)) {
  fs.mkdirSync(path.join(publicAcheDir, 'data'), { recursive: true });
  fs.mkdirSync(path.join(publicAcheHisDir, 'data'), { recursive: true });
  fs.copyFileSync(srcData, path.join(publicAcheDir, 'data', 'pharmacy-inventory.json'));
  fs.copyFileSync(srcData, path.join(publicAcheHisDir, 'data', 'pharmacy-inventory.json'));
  console.log('Synced data/pharmacy-inventory.json');
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

const parityChecks = ['sw.js', 'quality-suite.js', 'swifts-clinical-core.js'];
let parityFailed = false;
console.log('\nVerificando paridad SHA-256 post-sync:');
for (const file of parityChecks) {
  const srcPath = path.join(srcDir, file);
  const mirror1Path = path.join(publicAcheDir, file);
  const mirror2Path = path.join(publicAcheHisDir, file);
  if (!fs.existsSync(srcPath) || !fs.existsSync(mirror1Path) || !fs.existsSync(mirror2Path)) {
    console.error(`  FAIL ${file}: archivo faltante en origen o espejos.`);
    parityFailed = true;
    continue;
  }
  const hSrc = sha256File(srcPath);
  const hM1 = sha256File(mirror1Path);
  const hM2 = sha256File(mirror2Path);
  if (hSrc !== hM1 || hSrc !== hM2) {
    console.error(`  FAIL ${file}: SHA-256 mismatch (src=${hSrc.slice(0, 12)}, ache=${hM1.slice(0, 12)}, his=${hM2.slice(0, 12)})`);
    parityFailed = true;
  } else {
    console.log(`  PASS ${file} (${hSrc.slice(0, 12)})`);
  }
}

if (parityFailed) {
  process.exit(1);
}

console.log('All ache-swift files synchronized successfully.');
