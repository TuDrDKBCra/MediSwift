const fs = require('fs');
const path = require('path');

const rawLines = fs.readFileSync('.agents/explorer_survey5_3/raw_nom_matches.txt', 'utf8').split('\n').filter(Boolean);

const results = [];
for (const line of rawLines) {
  const firstColon = line.indexOf(':');
  const secondColon = line.indexOf(':', firstColon + 1);
  const file = line.substring(0, firstColon);
  const lineNum = parseInt(line.substring(firstColon + 1, secondColon));
  const content = line.substring(secondColon + 1);
  results.push({ file, lineNum, content });
}

// Group by file
const grouped = {};
for (const r of results) {
  if (!grouped[r.file]) grouped[r.file] = [];
  grouped[r.file].push(r);
}

let report = `# NOM 004 / 024 Full Audit Across src/\n\nTotal Occurrences: ${results.length}\nTotal Files: ${Object.keys(grouped).length}\n\n`;

for (const [file, items] of Object.entries(grouped)) {
  report += `### File: \`${file}\` (${items.length} occurrences)\n`;
  for (const item of items) {
    report += `- Line ${item.lineNum}: \`${item.content.trim()}\`\n`;
  }
  report += `\n`;
}

fs.writeFileSync('.agents/explorer_survey5_3/nom_audit_raw_report.md', report);
console.log('Report written to nom_audit_raw_report.md');
