import {
  elapsedMs,
  formatElapsed,
  resolveProcedureStatus,
} from '../src/utils/surgeryTimer.ts';

let failed = 0;
let passed = 0;
function assert(cond, msg) {
  if (cond) {
    passed++;
    console.log(`  ok  ${msg}`);
  } else {
    failed++;
    console.error(`  FAIL ${msg}`);
  }
}

console.log('surgeryTimer');
assert(formatElapsed(0) === '00:00:00', 'cero');
assert(formatElapsed(3661000) === '01:01:01', '1h 1m 1s');
assert(elapsedMs('2026-08-27T10:00:00.000Z', '2026-08-27T11:30:00.000Z') === 90 * 60_000, 'duración fija 90 min');
assert(resolveProcedureStatus({ interventionStart: 'x' }) === 'en_curso', 'inicio sin fin → en curso');
assert(resolveProcedureStatus({ interventionStart: 'a', interventionEnd: 'b' }) === 'finalizada', 'inicio y fin → finalizada');
assert(resolveProcedureStatus({ procedureStatus: 'suspendida' }) === 'suspendida', 'explícito gana');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
