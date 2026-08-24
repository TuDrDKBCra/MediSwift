import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read all parts directly via dynamic import or cjs require
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// Rename parts to .cjs
const parts = [
  'part0',
  'section1_exec_methodology',
  'section2_codebase_r1',
  'section3_security_r2',
  'section4_uiux_r3',
  'section5_enterprise_r3',
  'section6_compliance_r4',
  'section7_plans_conclusion'
];

for (const p of parts) {
  const oldP = path.resolve(__dirname, `${p}.js`);
  const newP = path.resolve(__dirname, `${p}.cjs`);
  if (fs.existsSync(oldP)) {
    fs.renameSync(oldP, newP);
  }
}

const part0 = require('./part0.cjs');
const s1 = require('./section1_exec_methodology.cjs');
const s2 = require('./section2_codebase_r1.cjs');
const s3 = require('./section3_security_r2.cjs');
const s4 = require('./section4_uiux_r3.cjs');
const s5 = require('./section5_enterprise_r3.cjs');
const s6 = require('./section6_compliance_r4.cjs');
const s7 = require('./section7_plans_conclusion.cjs');

const targetPath = path.resolve(__dirname, '..', 'project_analysis_report.md');

const fullReport = [
  part0.title,
  s1,
  s2,
  s3,
  s4,
  s5,
  s6,
  s7
].join('\n');

fs.writeFileSync(targetPath, fullReport, 'utf8');

const stats = fs.statSync(targetPath);
const lines = fullReport.split('\n').length;
console.log(`Report successfully written to ${targetPath}`);
console.log(`Total Size: ${stats.size} bytes`);
console.log(`Total Lines: ${lines} lines`);
