/**
 * Copia Ache-Swift original → clon HIS.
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
// HOTFIX: el respaldo clinico nunca se copia al clon (ni se publica).
const SKIP_FILES = new Set(['recovered-hc-backup.json']);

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

console.log('Snapshot Ache-Swift original → public/ache-swift-his (clon HIS)');
copyDir(srcDir, destDir);

const readme = `# Ache-Swift HIS (clon)

Esta carpeta es el **clon de integración** con MediSwift.

- El original intacto está en \`public/ache-swift/\` y en https://ache-swift.web.app
- Los cambios para el HIS y el iframe de MediSwift se hacen **aquí**
- \`npm run build\` **no** vuelve a copiar el original encima de este clon
- Para refrescar desde el original (borra mejoras locales del clon):

      node scripts/snapshot-ache-swift-his.mjs
`;
fs.writeFileSync(path.join(destDir, 'CLONE.md'), readme, 'utf8');

console.log('Listo:', destDir);
