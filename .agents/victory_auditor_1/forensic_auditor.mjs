import fs from 'fs';
import path from 'path';

console.log('=== FORENSIC SOURCE CODE AUDIT ===');
const studioPath = 'public/ui-design-studio.html';
const html = fs.readFileSync(studioPath, 'utf8');

console.log(`[1] File Size: ${html.length} bytes`);

// 1. Check external dependencies
const externalScripts = (html.match(/<script[^>]+src=[^>]+>/gi) || []);
const externalStyles = (html.match(/<link[^>]+rel=["']stylesheet["'][^>]+>/gi) || []);
console.log(`[2] External Scripts: ${externalScripts.length} (${JSON.stringify(externalScripts)})`);
console.log(`[3] External Stylesheets: ${externalStyles.length} (${JSON.stringify(externalStyles)})`);

// 2. Extract and analyze the embedded <script> blocks
const scriptBlocks = html.match(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi) || [];
console.log(`[4] Inline Script Blocks: ${scriptBlocks.length}`);

let totalScriptLength = 0;
for (let i = 0; i < scriptBlocks.length; i++) {
  const content = scriptBlocks[i].replace(/<script[^>]*>|<\/script>/gi, '');
  totalScriptLength += content.length;
  console.log(`   - Script Block ${i + 1}: ${content.length} chars`);
}

// 3. Check for genuine logic in window.DesignStudio
const expectedMethods = [
  'setTheme', 'getTheme', 'setDevicePreset', 'setOrientation',
  'setCanvasScale', 'setDimensions', 'getDimensions', 'exportTheme',
  'getA11yScorecard', 'runA11yAudit', 'toggleA11yOverlay',
  'toggleA11yTouchEnforce', 'silenceAlarm', 'triggerArrhythmia',
  'dispenseMedication', 'recordSoapNote', 'reassignStaff',
  'triggerEmergencyAlert', 'resolveEmergencyAlert'
];

console.log('\n[5] Checking window.DesignStudio API Surface & Implementation:');
for (const method of expectedMethods) {
  const hasMethodDef = html.includes(method + '(') || html.includes(method + ' =') || html.includes(method + ':');
  console.log(`   - ${method}: ${hasMethodDef ? 'PRESENT' : 'MISSING'}`);
}

// 4. Check for facade patterns (e.g. constant returns or empty bodies)
console.log('\n[6] Facade & Hardcoded Pattern Scan:');
const facadePatterns = [
  /function\s+\w+\([^)]*\)\s*\{\s*return\s+true;\s*\}/g,
  /function\s+\w+\([^)]*\)\s*\{\s*return\s+502;\s*\}/g,
  /function\s+\w+\([^)]*\)\s*\{\s*return\s+["']PASS["'];\s*\}/g,
  /getA11yScorecard\s*:\s*function\(\)\s*\{\s*return\s*\{[^}]*passed:\s*502/g,
  /throw\s+new\s+Error\(["']Not implemented/g
];

let facadeCount = 0;
for (const pattern of facadePatterns) {
  const matches = html.match(pattern);
  if (matches) {
    console.log(`   - Potential facade detected (${pattern}): ${matches.length} occurrences`);
    facadeCount += matches.length;
  }
}
console.log(`   - Total suspicious facade patterns: ${facadeCount}`);

// 5. Check 5 themes definition
const themes = ['material3', 'shadcn', 'apple-health', 'clinical-dark', 'nordic'];
console.log('\n[7] Checking Theme Definitions:');
for (const theme of themes) {
  const present = html.includes(`data-theme="${theme}"`) || html.includes(`'${theme}'`) || html.includes(`"${theme}"`);
  console.log(`   - Theme '${theme}': ${present ? 'PRESENT' : 'MISSING'}`);
}

// 6. Check interactive DOM components
const requiredTestIds = [
  'design-studio-root', 'theme-switcher-bar', 'device-simulator-frame',
  'viewport-container', 'customizer-drawer', 'component-sandbox',
  'a11y-scorecard-hud', 'vitals-monitor-card', 'med-dispenser-card',
  'soap-editor-card', 'shift-roster-card', 'emergency-banner'
];

console.log('\n[8] Checking Required Component Elements:');
for (const testId of requiredTestIds) {
  const present = html.includes(`id="${testId}"`) || html.includes(`data-testid="${testId}"`) || html.includes(`id='${testId}'`);
  console.log(`   - ID/TestId '${testId}': ${present ? 'PRESENT' : 'MISSING'}`);
}
