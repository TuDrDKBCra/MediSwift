import fs from 'fs';
import path from 'path';

const HTML_PATH = 'C:/Users/Jose/Desktop/Proyectos/MedicaCiudad/public/ui-design-studio.html';
const html = fs.readFileSync(HTML_PATH, 'utf8');

const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
const jsCode = scriptMatch ? scriptMatch[1] : '';

console.log('Script total length:', jsCode.length, 'characters');
console.log('Script total lines:', jsCode.split('\n').length);

// Find functions, classes, and main sections
const lines = jsCode.split('\n');
lines.forEach((line, idx) => {
  const trimmed = line.trim();
  if (trimmed.startsWith('// ===') || trimmed.startsWith('function ') || trimmed.startsWith('const ') && (trimmed.includes(' = {') || trimmed.includes(' = function') || trimmed.includes(' = (')) || trimmed.startsWith('class ')) {
    if (trimmed.length < 100) {
      console.log(`Line ${idx + 1}: ${trimmed}`);
    }
  }
});
