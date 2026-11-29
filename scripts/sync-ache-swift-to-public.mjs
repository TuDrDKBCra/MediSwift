import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const srcDir = 'c:/Users/Jose/OneDrive/Desktop/ache-swift';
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
  }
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

console.log('All ache-swift files synchronized successfully.');
