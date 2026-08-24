import fs from 'fs';
import path from 'path';

console.log('=====================================================');
console.log('=== VICTORY AUDITOR — DEEP FORENSIC INTEGRITY SCAN ===');
console.log('=====================================================\n');

let issuesFound = 0;

// 1. Inspect public/ui-design-studio.html
const htmlPath = 'public/ui-design-studio.html';
if (!fs.existsSync(htmlPath)) {
  console.error(`[CRITICAL] File not found: ${htmlPath}`);
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, 'utf8');

console.log(`[CHECK 1] public/ui-design-studio.html existence and size`);
console.log(`  - File exists: true`);
console.log(`  - File size: ${html.length} bytes`);
if (html.length < 50000) {
  console.error(`  - ❌ FAIL: File size too small (${html.length} bytes), expected complete standalone app.`);
  issuesFound++;
} else {
  console.log(`  - ✔ PASS: Comprehensive single-file application.`);
}

// 2. Check for offline CSP compliance (no CDN scripts/styles)
console.log(`\n[CHECK 2] Offline Self-Containment & CSP Compliance`);
const cdnScripts = html.match(/<script[^>]+src=["']https?:\/\/[^"']+["']/gi) || [];
const cdnStyles = html.match(/<link[^>]+href=["']https?:\/\/[^"']+["']/gi) || [];
console.log(`  - External script CDNs: ${cdnScripts.length}`);
console.log(`  - External stylesheet CDNs: ${cdnStyles.length}`);
if (cdnScripts.length > 0 || cdnStyles.length > 0) {
  console.error(`  - ❌ FAIL: Found external CDN dependencies.`);
  issuesFound++;
} else {
  console.log(`  - ✔ PASS: Zero external CDN dependencies, fully offline self-contained.`);
}

// 3. Check for Hardcoded/Facade Test Patterns
console.log(`\n[CHECK 3] Hardcoded/Facade Pattern Detection`);
const suspiciousPatterns = [
  { name: 'Hardcoded test count return', regex: /return\s+502\b/g },
  { name: 'Hardcoded test pass string', regex: /return\s+["'](100%|502\/502|ALL_PASS)["']/gi },
  { name: 'Dummy unimplemented methods', regex: /throw\s+new\s+Error\(["'](Not implemented|TODO|stub)["']\)/gi },
  { name: 'Hardcoded score return', regex: /compliancePercentage\s*:\s*100\s*,/g }
];

for (const { name, regex } of suspiciousPatterns) {
  const matches = html.match(regex);
  if (matches) {
    console.error(`  - ❌ FAIL: Found suspicious pattern '${name}': ${matches.length} matches`);
    issuesFound++;
  } else {
    console.log(`  - ✔ PASS: No '${name}' detected.`);
  }
}

// 4. Verify 5 Design System Themes and exact token structures
console.log(`\n[CHECK 4] Design System Themes Verification (5 Curated Open-Source Styles)`);
const expectedThemes = ['material3', 'shadcn', 'apple-health', 'clinical-dark', 'nordic'];
for (const t of expectedThemes) {
  const hasThemeKey = html.includes(`'${t}'`) || html.includes(`"${t}"`);
  console.log(`  - Theme '${t}': ${hasThemeKey ? '✔ PRESENT' : '❌ MISSING'}`);
  if (!hasThemeKey) issuesFound++;
}

// 5. Verify Hospital Sandbox Components
console.log(`\n[CHECK 5] Hospital Sandbox Components`);
const components = [
  { name: 'Patient Vitals Monitor & ECG Canvas', id: 'sandbox-vital-monitor' },
  { name: 'Medication Dispenser & 5-Rights PIN', id: 'sandbox-medication-dispenser' },
  { name: 'Bedside SOAP Note Editor & NOM-004', id: 'sandbox-soap-editor' },
  { name: 'Shift Roster & Staffing Ratio', id: 'sandbox-shift-roster' },
  { name: 'Emergency Alert & Code Blue Banner', id: 'sandbox-emergency-alert' }
];

for (const c of components) {
  const hasComp = html.includes(`id="${c.id}"`) || html.includes(`id='${c.id}'`);
  console.log(`  - ${c.name} (id="${c.id}"): ${hasComp ? '✔ PRESENT' : '❌ MISSING'}`);
  if (!hasComp) issuesFound++;
}

// 6. Check Multi-Device Simulator & Resizer Controls
console.log(`\n[CHECK 6] Multi-Device Simulator & Resizer Controls`);
const simControls = [
  'sim-viewport-frame', 'resize-handle-e', 'resize-handle-s', 'resize-handle-se',
  'sim-preset-select', 'sim-orientation-toggle', 'sim-scale-select'
];
for (const id of simControls) {
  const hasId = html.includes(`id="${id}"`) || html.includes(`id='${id}'`);
  console.log(`  - Control id="${id}": ${hasId ? '✔ PRESENT' : '❌ MISSING'}`);
  if (!hasId) issuesFound++;
}

// 7. Check Theme Exporter Formats
console.log(`\n[CHECK 7] Theme Exporter Formats (CSS, Tailwind, W3C JSON)`);
const exportFormats = ['export-btn-css', 'export-btn-tailwind', 'export-btn-json', 'export-code-output', 'export-copy-btn'];
for (const id of exportFormats) {
  const hasId = html.includes(`id="${id}"`) || html.includes(`id='${id}'`);
  console.log(`  - Exporter Element id="${id}": ${hasId ? '✔ PRESENT' : '❌ MISSING'}`);
  if (!hasId) issuesFound++;
}

// 8. Check Pre-populated artifacts in scripts/ or public/
console.log(`\n[CHECK 8] Pre-populated Result Artifacts Scan`);
const filesToCheck = [
  'public/test-results.json',
  'test-results.json',
  'public/audit-report.json'
];
for (const f of filesToCheck) {
  if (fs.existsSync(f)) {
    console.warn(`  - ⚠️ WARNING: Found pre-populated artifact ${f}`);
  } else {
    console.log(`  - ✔ PASS: Clean workspace, no pre-populated ${f}`);
  }
}

console.log(`\n=== FORENSIC SUMMARY ===`);
console.log(`Issues / Violations Found: ${issuesFound}`);
if (issuesFound === 0) {
  console.log(`VERDICT: CLEAN`);
} else {
  console.log(`VERDICT: INTEGRITY VIOLATION DETECTED`);
}
