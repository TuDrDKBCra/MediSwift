import fs from 'fs';
import path from 'path';

const HTML_PATH = 'C:/Users/Jose/Desktop/Proyectos/MedicaCiudad/public/ui-design-studio.html';
const html = fs.readFileSync(HTML_PATH, 'utf8');

const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
const jsCode = scriptMatch ? scriptMatch[1] : '';

// Print keys of DesignStudio and surrounding code
const dsMatch = jsCode.match(/const DesignStudio = \{([\s\S]*?)\n\s*\};/);
if (dsMatch) {
  console.log('=== DesignStudio Methods & Keys ===');
  const dsLines = dsMatch[1].split('\n');
  dsLines.forEach(l => {
    const trimmed = l.trim();
    if (trimmed.match(/^[a-zA-Z0-9_]+\s*[:(]/)) {
      console.log(' ', trimmed.split(/[:({]/)[0]);
    }
  });
}

console.log('\n=== Canvas ECG implementation ===');
jsCode.split('\n').forEach((l, idx) => {
  if (l.includes('canvas') || l.includes('ecg') || l.includes('ECG') || l.includes('rhythm') || l.includes('qrs') || l.includes('sinus')) {
    if (idx < 500 || (idx > 700 && idx < 950)) {
      console.log(`Line ${idx+1}: ${l.trim()}`);
    }
  }
});

console.log('\n=== Audio & Chimes implementation ===');
jsCode.split('\n').forEach((l, idx) => {
  if (l.includes('AudioContext') || l.includes('createOscillator') || l.includes('playChime') || l.includes('sound') || l.includes('beep') || l.includes('chime')) {
    console.log(`Line ${idx+1}: ${l.trim()}`);
  }
});
