const fs = require('fs');
const path = require('path');

const masterDir = 'C:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift';
const replicaDir = 'C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad\\public\\ache-swift';
const mediClinicalDir = 'C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad\\src\\components\\clinical';

const indexPath = path.join(masterDir, 'index.html');
const indexHtml = fs.readFileSync(indexPath, 'utf8');

console.log('=== 1. DOC PANELS IN MASTER INDEX.HTML ===');
const docMatches = indexHtml.match(/id=["'](doc_[a-zA-Z0-9_-]+)["']/g) || [];
const uniqueDocIds = [...new Set(docMatches)];
console.log('Unique doc IDs:', uniqueDocIds);

// Search for all classes with doc-panel or similar
const panelMatches = indexHtml.match(/<div[^>]*class=["'][^"']*doc-panel[^"']*["'][^>]*>/g) || [];
console.log('doc-panel tags count:', panelMatches.length);
panelMatches.forEach(p => console.log('  ', p));

console.log('\n=== 2. SCRIPTS LOADED IN MASTER INDEX.HTML ===');
const scriptMatches = indexHtml.match(/<script[^>]*src=["']([^"']+)["'][^>]*>/g) || [];
scriptMatches.forEach(s => console.log('  ', s));

console.log('\n=== 3. SEARCHING FOR FORMATS / DOCUMENTS IN JS FILES ===');
const jsFiles = [
  'swifts-clinical-core.js',
  'hc-ped-rn.js',
  'clinical-print-suite.js',
  'expediente-hub.js',
  'farmacia-rx-engine.js',
  'his-system.js',
  'instituciones-manager.js',
  'consulta-flow.js',
  'resumen-engine.js',
  'quality-suite.js'
];

jsFiles.forEach(f => {
  const p = path.join(masterDir, f);
  if (fs.existsSync(p)) {
    const code = fs.readFileSync(p, 'utf8');
    console.log(`File: ${f} (${code.length} chars, ${code.split('\n').length} lines)`);
  }
});
