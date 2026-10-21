import fs from 'fs';

// 1. AcheSwift sw.js
const acheSwPath = 'c:/Users/Jose/OneDrive/Desktop/ache-swift/sw.js';
let acheSw = fs.readFileSync(acheSwPath, 'utf8');
acheSw = acheSw.replace(
  "const CACHE = 'ache-swift-v20261020-font-variety-nav-fix';",
  "const CACHE = 'ache-swift-v20261021-farmacia-stock-receta';"
);
if (!acheSw.includes('./farmacia-rx-engine.js')) {
  acheSw = acheSw.replace(
    "'./instituciones-manager.js',",
    "'./instituciones-manager.js',\n  './farmacia-rx-engine.js',"
  );
}
fs.writeFileSync(acheSwPath, acheSw, 'utf8');
console.log('✓ ache-swift sw.js actualizado a ache-swift-v20261021-farmacia-stock-receta');

// 2. MediSwift public/sw.js
const mediswiftSwPath = 'c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/public/sw.js';
let mediSw = fs.readFileSync(mediswiftSwPath, 'utf8');
mediSw = mediSw.replace(
  "const CACHE = 'mediswift-shell-v101';",
  "const CACHE = 'mediswift-shell-v102';"
);
fs.writeFileSync(mediswiftSwPath, mediSw, 'utf8');
console.log('✓ public/sw.js actualizado a mediswift-shell-v102');
