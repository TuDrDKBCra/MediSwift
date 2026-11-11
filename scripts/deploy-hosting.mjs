import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const acheSwiftDir = 'c:/Users/Jose/OneDrive/Desktop/ache-swift';

const env = {
  ...process.env,
  NODE_OPTIONS: [process.env.NODE_OPTIONS, '--dns-result-order=ipv4first'].filter(Boolean).join(' '),
};

try {
  console.log('Desplegando hosting mediswift-hospital...');
  execSync('npx firebase-tools deploy --only hosting --project mediswift-hospital --non-interactive', {
    cwd: repoRoot,
    env,
    stdio: 'inherit',
    encoding: 'utf8',
  });
  console.log('Deploy mediswift-hospital finalizado!');

  console.log('Desplegando hosting ache-swift (ache-swift.web.app)...');
  execSync('npx firebase-tools deploy --only hosting --project ache-swift --non-interactive', {
    cwd: acheSwiftDir,
    env,
    stdio: 'inherit',
    encoding: 'utf8',
  });
  console.log('Deploy ache-swift finalizado!');
} catch (e) {
  console.error('Error deploy:', e.message);
  process.exit(1);
}
