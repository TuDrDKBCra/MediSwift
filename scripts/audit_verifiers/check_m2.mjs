import fs from 'fs';

const html = fs.readFileSync('public/ache-swift/index.html', 'utf8');

console.log("=== CHECK M2: CIE-10 In-Memory Index & Debounce ===");
console.log('Includes _cie10Index:', html.includes('_cie10Index'));
console.log('Includes _cie10Catalog:', html.includes('_cie10Catalog'));
console.log('Includes buildCie10Index:', html.includes('buildCie10Index'));
console.log('Includes searchCie10Fast / searchCie10:', html.includes('searchCie10'));
console.log('Includes debounce:', html.includes('debounce') || html.includes('debounceCie10'));
console.log('Includes _cachedHistorial:', html.includes('_cachedHistorial'));
console.log('Includes field-sizing or autoGrowTextarea:', html.includes('autoGrowTextarea') || html.includes('field-sizing'));

// Let's print out the CIE-10 search function and caching functions from index.html
const lines = html.split('\n');
let insideCie10 = false;
let cie10Snippet = [];
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.includes('buildCie10Index') || line.includes('_cie10Index') || line.includes('function searchCie10') || line.includes('const searchCie10')) {
    cie10Snippet.push(`Line ${i+1}: ${line}`);
    for (let j = Math.max(0, i-5); j < Math.min(lines.length, i+35); j++) {
      cie10Snippet.push(`  ${j+1}: ${lines[j]}`);
    }
    i += 35;
  }
}
console.log("\n--- CIE-10 Snippets Found (" + cie10Snippet.length + " lines) ---");
console.log(cie10Snippet.slice(0, 50).join('\n'));

