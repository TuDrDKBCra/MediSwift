import fs from 'fs';

const HTML_PATH = 'C:/Users/Jose/Desktop/Proyectos/MedicaCiudad/public/ui-design-studio.html';
const html = fs.readFileSync(HTML_PATH, 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
const jsCode = scriptMatch ? scriptMatch[1] : '';
const lines = jsCode.split('\n');

function printSection(title, startMatch, endMatch) {
  console.log(`\n======================================================`);
  console.log(`=== ${title} ===`);
  console.log(`======================================================`);
  let capturing = false;
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!capturing && (typeof startMatch === 'string' ? l.includes(startMatch) : startMatch.test(l))) {
      capturing = true;
    }
    if (capturing) {
      console.log(`${i+1}: ${l}`);
      count++;
      if (count > 50) {
        console.log(`... [truncated section of ${title}]`);
        break;
      }
      if (endMatch && (typeof endMatch === 'string' ? l.includes(endMatch) : endMatch.test(l)) && count > 2) {
        break;
      }
    }
  }
}

printSection('1. COLOR MATH & CONTRAST RATIO', 'function hexToRgb', 'function createInitialState');
printSection('2. DESIGN STUDIO STATE & THEMES', 'const THEMES = {', 'const DEVICE_PRESETS');
printSection('3. WCAG 2.2 CRAWLER & AUDIT', 'runA11yAuditScan', 'getA11yScorecard');
printSection('4. EXPORTERS (CSS, TAILWIND, JSON)', 'exportTheme', 'setActiveSandboxTab');
printSection('5. SANDBOX CLINICAL SUBSYSTEMS', 'setActiveSandboxTab', 'updateShiftRoster');
printSection('6. ECG WAVEFORM GENERATION', 'ECG Waveform Render Loop', 'startDrag');
printSection('7. WEB AUDIO CHIMES', 'AudioCtxClass', 'renderFrame');
