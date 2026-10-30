import fs from 'fs';
import path from 'path';

const srcDir = 'c:/Users/Jose/OneDrive/Desktop/ache-swift';
const publicAcheDir = 'c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/public/ache-swift';
const publicAcheHisDir = 'c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/public/ache-swift-his';

const filesToSync = [
  'instituciones-manager.js',
  'farmacia-rx-engine.js',
  'consulta-flow.js',
  'clinical-print-suite.js',
  'resumen-engine.js',
  'mobile-portrait.css',
  'index.html',
  'sw.js',
  'manifest.webmanifest',
  'his-system.js',
  'expediente-hub.js'
];

for (const file of filesToSync) {
  const src = path.join(srcDir, file);
  if (fs.existsSync(src)) {
    // 1. Copy to public/ache-swift
    const dest1 = path.join(publicAcheDir, file);
    fs.copyFileSync(src, dest1);

    // 2. Copy to public/ache-swift-his (for files other than index.html which might have his-bridge.js)
    const dest2 = path.join(publicAcheHisDir, file);
    if (file === 'index.html') {
      let content = fs.readFileSync(src, 'utf8');
      if (!content.includes('his-bridge.js')) {
        content = content.replace('</head>', '  <script src="./his-bridge.js"></script>\n</head>');
      }
      if (!content.includes('Ache-Swift HIS')) {
        content = content.replace(/<title>.*?<\/title>/i, '<title>Ache-Swift HIS · clon MediSwift</title>');
      }
      fs.writeFileSync(dest2, content, 'utf8');
    } else {
      fs.copyFileSync(src, dest2);
    }
    console.log(`Synced ${file} -> public/ache-swift and public/ache-swift-his`);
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
