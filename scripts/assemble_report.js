const fs = require('fs');
const path = require('path');

const part0 = require('./part0.js');
const s1 = require('./section1_exec_methodology.js');
const s2 = require('./section2_codebase_r1.js');
const s3 = require('./section3_security_r2.js');
const s4 = require('./section4_uiux_r3.js');
const s5 = require('./section5_enterprise_r3.js');
const s6 = require('./section6_compliance_r4.js');
const s7 = require('./section7_plans_conclusion.js');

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
