import { execSync } from 'child_process';

try {
  console.log('Desplegando hosting mediswift-hospital...');
  execSync('npx firebase-tools deploy --only hosting --project mediswift-hospital', {
    stdio: 'inherit',
    encoding: 'utf8',
  });
  console.log('Deploy mediswift-hospital finalizado!');

  console.log('Desplegando hosting ache-swift (ache-swift.web.app)...');
  execSync('npx firebase-tools deploy --only hosting --project ache-swift', {
    cwd: './public/ache-swift',
    stdio: 'inherit',
    encoding: 'utf8',
  });
  console.log('Deploy ache-swift finalizado!');
} catch (e) {
  console.error('Error deploy:', e.message);
}
