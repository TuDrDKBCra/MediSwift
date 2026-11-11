/**
 * Copia Ache-Swift original al módulo HIS integrado.
 * No corre en `npm run build`. Solo cuando se pida un snapshot nuevo.
 *
 *   node scripts/snapshot-ache-swift-his.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(rootDir, 'public', 'ache-swift');
const destDir = path.join(rootDir, 'public', 'ache-swift-his');

const SKIP_DIRS = new Set(['node_modules', 'test-results']);
// El respaldo clínico y la configuración de deploy nunca se copian al directorio público integrado.
const SKIP_FILES = new Set(['recovered-hc-backup.json', '.firebaserc', 'firebase.json']);

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    if (!entry.isDirectory() && SKIP_FILES.has(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

if (!fs.existsSync(srcDir)) {
  console.error('No existe public/ache-swift');
  process.exit(1);
}

console.log('Snapshot Ache-Swift -> public/ache-swift-his (módulo HIS)');
copyDir(srcDir, destDir);

console.log('Listo:', destDir);
