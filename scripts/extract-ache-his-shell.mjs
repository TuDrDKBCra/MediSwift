/**
 * Parte el CSS del clon HIS (no toca public/ache-swift).
 *   node scripts/extract-ache-his-shell.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const clone = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'ache-swift-his');
const htmlPath = path.join(clone, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const match = html.match(/<style>\s*:root\s*\{/);
if (!match || match.index == null) {
  console.log('Ya extraído o no hay bloque :root.');
  process.exit(0);
}
const start = match.index;
const end = html.indexOf('</style>', start);
if (end < 0) {
  console.error('No se encontró el cierre del CSS principal.');
  process.exit(1);
}
const css = html.slice(start + '<style>'.length, end).trim() + '\n';
fs.writeFileSync(path.join(clone, 'shell.css'), css, 'utf8');
html = html.slice(0, start) + '<link rel="stylesheet" href="./shell.css">\n' + html.slice(end + '</style>'.length);
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('CSS del clon HIS → public/ache-swift-his/shell.css (' + css.length + ' chars)');
