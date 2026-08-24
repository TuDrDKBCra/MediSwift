import fs from 'fs';

const html = fs.readFileSync('public/ui-design-studio.html', 'utf8');

const registeredIds = [
  'studio-canvas-container', 'sim-viewport-frame', 'zoom-scaler', 'preview-sandbox',
  'hud-dimensions', 'hud-label', 'sim-dimension-hud', 'export-code-output',
  'a11y-overlay-layer', 'a11y-compliance-pct', 'a11y-grade-badge', 'a11y-total-count',
  'a11y-pass-count', 'a11y-warn-count', 'a11y-fail-count', 'a11y-violations-drawer',
  'sandbox-vital-monitor', 'sandbox-medication-dispenser', 'sandbox-soap-editor',
  'sandbox-shift-roster', 'sandbox-emergency-alert',
  'customizer-primary-picker', 'customizer-primary-hex',
  'customizer-accent-picker', 'customizer-radius-slider', 'customizer-density-select',
  'customizer-font-select', 'customizer-mono-toggle',
  'vital-rhythm-select', 'vital-alarm-silence', 'vital-nibp-measure', 'ecg-canvas',
  'vital-fc-card', 'fc-value', 'vital-spo2-card', 'spo2-value', 'vital-ta-card', 'ta-value',
  'pam-value', 'shock-value', 'vital-fr-card', 'fr-value', 'vital-temp-card', 'temp-value',
  'med-row-paracetamol', 'med-row-ceftriaxona', 'med-row-ketorolaco',
  'med-status-paracetamol', 'med-status-ceftriaxona', 'med-status-ketorolaco',
  'med-dispense-modal', 'dispense-med-desc', 'dispense-nurse-pin', 'dispense-error', 'dispense-confirm-btn',
  'soap-chip-febril', 'soap-chip-disnea', 'soap-chip-dolor-toracico', 'soap-chip-normotenso',
  'soap-chip-abdomen-blando', 'soap-chip-glasgow-15',
  'soap-tab-s', 'soap-tab-o', 'soap-tab-a', 'soap-tab-p',
  'soap-input-s', 'soap-input-o', 'soap-input-a', 'soap-input-p',
  'soap-eva-slider', 'eva-value-lbl', 'soap-cie10-input', 'soap-save-btn',
  'roster-area-select', 'roster-ratio-indicator',
  'staff-card-s1', 'staff-card-s2', 'staff-card-s3', 'staff-card-s4',
  'staff-role-badge-s1', 'staff-role-badge-s2', 'staff-role-badge-s3', 'staff-role-badge-s4',
  'staff-reassign-btn-s1', 'staff-reassign-btn-s2', 'staff-reassign-btn-s3', 'staff-reassign-btn-s4',
  'emergency-banner-card', 'emergency-title', 'emergency-location', 'emergency-timer',
  'emergency-audio-toggle', 'emergency-code-select', 'emergency-ack-btn', 'emergency-resolve-btn',
  'emergency-resolve-modal', 'emergency-resolution-outcome',
  'emergency-resolution-notes',
  'export-btn-css', 'export-btn-tailwind', 'export-btn-json',
  'export-copy-btn', 'export-download-btn', 'studio-toast-container',
  'resize-handle-e', 'resize-handle-s', 'resize-handle-se',
  'sim-preset-select', 'sim-orientation-toggle', 'sim-scale-select'
];

console.log('=== ID EXISTENCE CHECK IN HTML ===');
let missingIds = [];
for (const id of registeredIds) {
  if (!html.includes(`id="${id}"`) && !html.includes(`id='${id}'`)) {
    missingIds.push(id);
  }
}
console.log(`Total IDs checked: ${registeredIds.length}`);
console.log(`Found in HTML: ${registeredIds.length - missingIds.length}`);
console.log(`Missing IDs in HTML: ${missingIds.length}`);
if (missingIds.length > 0) {
  console.log('Missing IDs:', missingIds);
}

// Check script in HTML
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
if (scriptMatch) {
  console.log('\n=== JAVASCRIPT IN HTML ANALYSIS ===');
  const code = scriptMatch[1];
  console.log(`JS Code length: ${code.length} characters`);
  
  const methods = [
    'applyTheme', 'getTheme', 'setPreset', 'toggleOrientation',
    'setScale', 'setDimensions', 'runA11yAudit', 'toggleA11yOverlay',
    'toggleTouchEnforce', 'silenceAlarm', 'triggerArrhythmia',
    'dispenseMedication', 'recordSoapNote', 'reassignStaff',
    'triggerEmergencyAlert', 'resolveEmergencyAlert', 'exportTheme'
  ];
  
  for (const m of methods) {
    console.log(`  - Function/method '${m}': ${code.includes(m) ? 'FOUND' : 'NOT FOUND'}`);
  }
}
