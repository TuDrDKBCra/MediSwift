import assert from 'node:assert/strict';
import { parseNotaFromPatient } from '../src/types/nom004.ts';
import { hasNotaData } from '../src/utils/sectionData.ts';

const messy = parseNotaFromPatient({
  motivoConsulta: 'Dolor',
  alergias: ['Penicilina', 'AINEs'],
  pediatrico: { pesoNacer: 3200, apgar: '8/9' },
  somatometria: { peso: 70 },
});

assert.equal(messy.alergias, 'Penicilina; AINEs');
assert.equal(messy.pediatrico?.pesoNacer, '3200');
assert.equal(messy.pediatrico?.apgar, '8/9');
assert.equal(messy.somatometria?.peso, '70');
assert.doesNotThrow(() => String(messy.alergias).trim());
assert.equal(
  hasNotaData({
    motivoConsulta: 'Dolor',
    somatometria: { peso: 70 },
    pediatrico: { pesoNacer: 3200 },
  }),
  true,
);

console.log('hc-parse-guard: ok');
