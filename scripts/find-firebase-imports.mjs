import { readFileSync } from 'fs';

const html = readFileSync('public/ache-swift/index.html', 'utf8');
const lines = html.split('\n');

console.log('Total lines in index.html:', lines.length);

lines.forEach((line, i) => {
  if (line.includes('gstatic') || line.includes('firebase') || line.includes('import(')) {
    console.log(`Line ${i + 1}: ${line.trim().slice(0, 140)}`);
  }
});
