import fs from 'fs';

const html = fs.readFileSync('public/ache-swift/index.html', 'utf8');
const lines = html.split('\n');

console.log("=== Matches in index.html ===");
lines.forEach((l, idx) => {
  const lower = l.toLowerCase();
  if (lower.includes('_cachedhistorial') || lower.includes('autogrowtextarea') || lower.includes('debounce') || lower.includes('cie10') || lower.includes('cie-10')) {
    console.log(`L${idx+1}: ${l.trim().slice(0, 140)}`);
  }
});

