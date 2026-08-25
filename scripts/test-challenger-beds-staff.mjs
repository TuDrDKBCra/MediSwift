/**
 * Challenger 1 Master Test Suite Runner: Bed & Staff Lifecycle Stress Tests
 */
import { spawn } from 'child_process';

function runScript(scriptPath) {
  return new Promise((resolve, reject) => {
    const proc = spawn('node', [scriptPath], { stdio: 'inherit' });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Script ${scriptPath} exited with code ${code}`));
    });
  });
}

async function main() {
  console.log('\n======================================================================');
  console.log('   CHALLENGER 1: BED & STAFF ADVERSARIAL MASTER VERIFICATION HARNESS  ');
  console.log('======================================================================\n');

  await runScript('scripts/test-challenger-beds.mjs');
  await runScript('scripts/test-challenger-staff.mjs');

  console.log('\n======================================================================');
  console.log('   ✔ ALL 15 CHALLENGER 1 STRESS TESTS PASSED WITH 100% SUCCESS RATE   ');
  console.log('======================================================================\n');
}

main().catch((err) => {
  console.error('\n✖ Challenger harness failure:', err.message);
  process.exit(1);
});