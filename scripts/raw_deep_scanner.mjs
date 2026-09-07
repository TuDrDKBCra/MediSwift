import fs from 'fs';
import path from 'path';

const SRC_DIR = path.resolve('src');

const ADVERSARIAL_REGEXES = [
  { name: 'NOM_004', re: /nom[\s\-_.:/]*0*4\b/i },
  { name: 'NOM_024', re: /nom[\s\-_.:/]*0*24\b/i },
  { name: 'NORMA_OFICIAL', re: /norma[\s\-_]+oficial/i },
  { name: 'APEGO_A_NOM', re: /apego\s+a(?:\s+la)?\s+nom/i },
  { name: 'CUMPLIMIENTO_NOM', re: /cumplimiento\s+(?:con\s+|de\s+)?(?:la\s+)?nom/i },
  { name: 'NOM_ACCENT', re: /n[óò]m/i },
  { name: 'NOM_DOT', re: /n\.o\.m\./i },
];

function getAllFiles(dir) {
  let res = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) res = res.concat(getAllFiles(p));
    else res.push(p);
  }
  return res;
}

const allFiles = getAllFiles(SRC_DIR);
console.log(`Checking ${allFiles.length} files in src/...`);

const matches = [];

for (const f of allFiles) {
  const rel = path.relative(process.cwd(), f).replace(/\\/g, '/');
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    for (const pat of ADVERSARIAL_REGEXES) {
      if (pat.re.test(line)) {
        matches.push({
          file: rel,
          line: idx + 1,
          pattern: pat.name,
          raw: line.trim()
        });
        break;
      }
    }
  }
}

console.log(`Total raw matches in src/: ${matches.length}`);

// Let's filter matches by path
const jsxMatches = matches.filter(m => m.file.startsWith('src/components/') || m.file.startsWith('src/views/'));
console.log(`Matches in src/components/ and src/views/: ${jsxMatches.length}`);

for (const m of jsxMatches) {
  console.log(`[${m.pattern}] ${m.file}:${m.line}`);
  console.log(`   ${m.raw}`);
}
