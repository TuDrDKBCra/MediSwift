import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const partsDir = path.join(__dirname, 'parts');
const targetFile = path.join(PROJECT_ROOT, 'public', 'ui-design-studio.html');

const partFiles = [
  'part1_head_css.txt',
  'part2_css_cont_header.txt',
  'part3_canvas_css_and_layout.txt',
  'part4_html_body.txt',
  'part5_sandboxes.txt',
  'part6_modals_and_js_engine.txt',
  'part7_js_methods.txt',
  'part8_sandboxes_js.txt',
  'part9_emergency_and_init.txt'
];

let fullContent = '';
for (const f of partFiles) {
  const p = path.join(partsDir, f);
  if (!fs.existsSync(p)) {
    console.error(`Missing part file: ${p}`);
    process.exit(1);
  }
  const txt = fs.readFileSync(p, 'utf8');
  // Strip UTF-8 BOM if present
  const cleanTxt = txt.replace(/^\uFEFF/, '');
  fullContent += cleanTxt + '\n';
}

// Ensure clean line endings and clean string
fs.writeFileSync(targetFile, fullContent.trim(), 'utf8');
console.log(`Successfully assembled ${targetFile} (${fullContent.length} bytes)`);
