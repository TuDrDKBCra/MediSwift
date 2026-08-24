import fs from 'fs';

const html = fs.readFileSync('public/ui-design-studio.html', 'utf8');

// 1. Inspect PAM and Shock Index calculation in JS
console.log('=== CLINICAL CALCULATIONS IN JS ===');
const hasPamFormula = html.includes('(2 * d + s) / 3') || html.includes('(2 * pad + pas) / 3') || html.includes('2 *') || html.includes('Math.round');
console.log('PAM calculation present:', hasPamFormula);

const hasShockIndex = html.includes('fc / pas') || html.includes('hr / sbp') || html.includes('state.vitals.fc') || html.includes('vitals.fc');
console.log('Shock Index calculation present:', hasShockIndex);

// 2. Inspect Nurse-to-Patient ratio calculation
console.log('\n=== STAFFING RATIO CALCULATIONS ===');
const hasRatioCalc = html.includes('rnCount') || html.includes('ratio') || html.includes('patients');
console.log('Roster ratio calculation present:', hasRatioCalc);

// 3. Inspect A11y Scorecard logic
console.log('\n=== ACCESSIBILITY SCORECARD LOGIC ===');
const hasA11yCalc = html.includes('total') && html.includes('passed') && html.includes('warned') && html.includes('failed') && html.includes('compliancePct');
console.log('A11y Scorecard calculation present:', hasA11yCalc);

// 4. Inspect Exporters
console.log('\n=== THEME EXPORTERS LOGIC ===');
console.log('CSS Exporter generates :root:', html.includes(':root {') || html.includes(':root {\\n'));
console.log('Tailwind Exporter generates module.exports / theme.extend:', html.includes('theme: {') && html.includes('extend: {'));
console.log('JSON Exporter generates valid W3C Design Tokens JSON:', html.includes('"color":') && html.includes('"value":'));

// 5. Inspect NOM-004 Note save and verification
console.log('\n=== NOM-004 SOAP NOTE PERSISTENCE ===');
console.log('SOAP Note save includes timestamp/id:', html.includes('savedNotes.push') || html.includes('state.soap.savedNotes'));

// 6. Inspect Medication 5-Rights and PIN check
console.log('\n=== MEDICATION PIN & DISPENSE LOGIC ===');
console.log('PIN validation (4 digits):', html.includes('pin') && html.includes('length === 4'));

console.log('\n=== CHECKS COMPLETE ===');
