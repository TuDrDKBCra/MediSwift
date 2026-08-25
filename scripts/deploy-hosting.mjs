import { execSync } from 'child_process';

try {
  console.log('Desplegando hosting...');
  const out = execSync('npx firebase-tools deploy --only hosting --project mediswift-hospital', {
    stdio: 'inherit',
    encoding: 'utf8',
  });
  console.log('Deploy finalizado!');
} catch (e) {
  console.error('Error deploy:', e.message);
}
