import { readFileSync } from 'fs';

const html = readFileSync('public/ache-swift/index.html', 'utf8');
const lines = html.split('\n');

lines.forEach((line, i) => {
  if (
    line.includes('guardarYSincronizarNube') ||
    line.includes('sincronizar') ||
    line.includes('collection(') ||
    line.includes('setDoc(') ||
    line.includes('addDoc(') ||
    line.includes('hc_pacientes') ||
    line.includes('patients')
  ) {
    console.log(`L${i+1}: ${line.trim().slice(0, 140)}`);
  }
});
