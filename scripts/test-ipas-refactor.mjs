import assert from 'node:assert';
import {
  SYSTEMS,
  formatSingleSymptom,
  buildSystemNarrative,
  getSortedSystemIds,
} from '../src/components/clinical/historia-clinica/Section08AparatosSistemas.tsx';

console.log('======================================================================');
console.log('  TEST SUITE: SECCIÓN 08 APARATOS Y SISTEMAS (IPAS)                   ');
console.log('======================================================================\n');

// 1. Semantic symptom text generation
console.log('Test 1: Generación semántica individual de síntoma...');
{
  // Sin evolución ni detalle
  const s1 = formatSingleSymptom('Cefalea');
  assert.strictEqual(s1, 'refiere cefalea', 'Debe generar solo "refiere cefalea"');

  // Con evolución y sin detalle
  const s2 = formatSingleSymptom('Cefalea', '3 días');
  assert.strictEqual(s2, 'refiere cefalea de 3 días de evolución', 'Debe formatear tiempo de evolución');

  // Con evolución que ya incluye "de"
  const s2b = formatSingleSymptom('Cefalea', 'de 2 semanas');
  assert.strictEqual(s2b, 'refiere cefalea de 2 semanas de evolución', 'No debe duplicar preposición');

  // Sin evolución y con detalle
  const s3 = formatSingleSymptom('Cefalea', '', 'pulsátil frontal');
  assert.strictEqual(s3, 'refiere cefalea, pulsátil frontal', 'Debe anexar detalle con coma');

  // Con evolución y detalle
  const s4 = formatSingleSymptom('Cefalea', '3 días', 'pulsátil frontal con fotofobia');
  assert.strictEqual(
    s4,
    'refiere cefalea de 3 días de evolución, pulsátil frontal con fotofobia',
    'Debe ordenar tiempo primero y luego detalle con semántica adecuada'
  );

  console.log('  ✔ PASS: Generación semántica individual correcta');
}

// 2. Bloque de síntomas negativos y combinación con positivos
console.log('Test 2: Narrativa completa del sistema (positivos + bloque de negativos)...');
{
  const respSys = SYSTEMS.find((s) => s.id === 'resp');
  assert(respSys, 'Sistema Respiratorio debe existir');

  // Caso A: Solo tos marcada positiva, sin detalle
  const dataA = {
    resp_tos: true,
  };
  const narrativeA = buildSystemNarrative(respSys, dataA);
  assert(
    narrativeA.startsWith('Refiere tos.'),
    `Debe iniciar con "Refiere tos.", obtenido: "${narrativeA}"`
  );
  assert(
    narrativeA.includes('Niega disnea, niega dolor torácico, niega expectoración, niega hemoptisis, niega sibilancias.'),
    `Debe incluir bloque de negativos en minúsculas con "niega": "${narrativeA}"`
  );

  // Caso B: Tos con evolución "3 días" y detalle "productiva"
  const dataB = {
    resp_tos: true,
    resp_tos_evol: '3 días',
    resp_tos_det: 'productiva',
  };
  const narrativeB = buildSystemNarrative(respSys, dataB);
  assert(
    narrativeB.startsWith('Refiere tos de 3 días de evolución, productiva.'),
    `Debe incluir evolución y detalle ordenados: "${narrativeB}"`
  );
  assert(
    narrativeB.includes('Niega disnea, niega dolor torácico, niega expectoración, niega hemoptisis, niega sibilancias.'),
    `Debe mantener los negativos en bloque: "${narrativeB}"`
  );

  // Caso C: Todo negativo (ninguna casilla marcada)
  const dataC = {};
  const narrativeC = buildSystemNarrative(respSys, dataC);
  assert.strictEqual(
    narrativeC,
    'Niega tos, niega disnea, niega dolor torácico, niega expectoración, niega hemoptisis, niega sibilancias.',
    'Al no marcar casillas, se genera el bloque negativo completo'
  );

  console.log('  ✔ PASS: Narrativa de positivos y bloque de negativos correcta');
}

// 3. Reordenamiento automático por frecuencia de positivos
console.log('Test 3: Reordenamiento por frecuencia de casillas marcadas...');
{
  const initialOrder = SYSTEMS.map((s) => s.id);

  // Digestivo: 1 positivo (dig_dolor)
  // Respiratorio: 3 positivos (resp_tos, resp_disn, resp_dolor)
  // Sistema Nervioso: 2 positivos (sn_cef, sn_mar)
  // Los demás: 0 positivos
  const testData = {
    dig_dolor: true,
    resp_tos: true,
    resp_disn: true,
    resp_dolor: true,
    sn_cef: true,
    sn_mar: true,
  };

  const sortedOrder = getSortedSystemIds(initialOrder, testData);

  assert.strictEqual(sortedOrder[0], 'resp', 'Respiratorio (3 positivos) debe ser el #1');
  assert.strictEqual(sortedOrder[1], 'sn', 'Sistema Nervioso (2 positivos) debe ser el #2');
  assert.strictEqual(sortedOrder[2], 'dig', 'Digestivo (1 positivo) debe ser el #3');

  // Los de 0 positivos deben mantener su orden relativo estable
  const zeroSystems = sortedOrder.slice(3);
  const expectedZeros = initialOrder.filter((id) => !['resp', 'sn', 'dig'].includes(id));
  assert.deepStrictEqual(
    zeroSystems,
    expectedZeros,
    'Sistemas sin positivos deben conservar orden relativo estable'
  );

  console.log('  ✔ PASS: Reordenamiento por frecuencia de positivos verificado con éxito');
}

console.log('\n======================================================================');
console.log('  TODAS LAS PRUEBAS DE IPAS PASARON SATISFACTORIAMENTE (100%)         ');
console.log('======================================================================\n');
