import { readFileSync } from 'fs';

function scanFile(filename) {
  const code = readFileSync(filename, 'utf8');
  console.log(`\n=== Scanning ${filename} ===`);
  const lines = code.split('\n');
  lines.forEach((line, i) => {
    if (
      line.includes('collection(') ||
      line.includes('doc(') ||
      line.includes('setDoc(') ||
      line.includes('set(') ||
      line.includes('BroadcastChannel') ||
      line.includes('postMessage') ||
      line.includes('guardar') ||
      line.includes('sincroniz')
    ) {
      if (line.trim().length < 200) {
        console.log(`L${i+1}: ${line.trim()}`);
      }
    }
  });
}

scanFile('public/ache-swift/expediente-hub.js');
scanFile('public/ache-swift/his-system.js');
