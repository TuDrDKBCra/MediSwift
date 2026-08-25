import { readFileSync } from 'fs';

const html = readFileSync('public/ache-swift/index.html', 'utf8');
const lines = html.split('\n');

lines.forEach((line, i) => {
  if (line.includes('emitirSincronizacionMediSwift') || line.includes('ache_swift_mediswift_bridge')) {
    console.log(`L${i+1}: ${line.trim().slice(0, 140)}`);
  }
});
