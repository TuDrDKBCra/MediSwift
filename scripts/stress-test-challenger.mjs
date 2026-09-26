#!/usr/bin/env node
/**
 * MEDISWIFT HIS — EMPIRICAL CHALLENGER ADVERSARIAL STRESS HARNESS
 * 
 * Conducts exhaustive adversarial fuzzing, boundary probing, and security stress tests:
 * 1. Kiosk Sanitizer: Fuzzing arbitrary sensitive attributes, nested structures, prototype pollution, unusual string formats.
 * 2. Analytics Engine: Fuzzing corrupted records, non-string properties, NaN, negative wait times, 10,000-element sparse arrays, malformed prescriptions.
 * 3. Pharmacy Dispatch Guard: Exact boundary tests (0, 15, 16, 89, 90, 91 days), leap years, timezone drift, negative quantities, stock overruns, role spoofing.
 */

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Import live modules directly using experimental strip types or transpiled modules
let kioskModule;
let analyticsModule;
let pharmacyModule;

try {
  kioskModule = await import(`file://${path.join(ROOT_DIR, 'src', 'utils', 'kioskSanitizer.ts')}`);
} catch (e) {
  console.error('Failed to load kioskSanitizer.ts:', e);
}

try {
  analyticsModule = await import(`file://${path.join(ROOT_DIR, 'src', 'services', 'analytics', 'executiveAnalyticsEngine.ts')}`);
} catch (e) {
  console.error('Failed to load executiveAnalyticsEngine.ts:', e);
}

try {
  pharmacyModule = await import(`file://${path.join(ROOT_DIR, 'src', 'services', 'pharmacy', 'inventoryAlertEngine.ts')}`);
} catch (e) {
  console.error('Failed to load inventoryAlertEngine.ts:', e);
}

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

const results = [];

function assertTest(suite, testId, description, condition, details = '') {
  const passed = Boolean(condition);
  results.push({ suite, testId, description, passed, details: passed ? '' : details });
  const mark = passed ? `${colors.green}✓ PASS${colors.reset}` : `${colors.red}✗ FAIL${colors.reset}`;
  console.log(`  ${mark} [${testId}] ${description}`);
  if (!passed && details) {
    console.log(`         ${colors.yellow}Issue: ${details}${colors.reset}`);
  }
}

console.log(`\n${colors.bright}${colors.cyan}══════════════════════════════════════════════════════════════════════════${colors.reset}`);
console.log(`${colors.bright}${colors.white}  MEDISWIFT EMPIRICAL CHALLENGER — ADVERSARIAL STRESS SUITE              ${colors.reset}`);
console.log(`${colors.bright}${colors.cyan}══════════════════════════════════════════════════════════════════════════${colors.reset}\n`);

// ============================================================================
// SUITE 1: KIOSK SANITIZER ADVERSARIAL FUZZING & DATA LEAKAGE
// ============================================================================
console.log(`${colors.bright}${colors.blue}--- SUITE 1: Kiosk Sanitizer Fuzzing & Zero Leakage ---${colors.reset}`);

const { sanitizeForPublicKiosk, maskPatientName, isKioskRoute, evaluateAuthBoundary } = kioskModule;

// Test 1.1: Fuzzing patient records with arbitrary sensitive attributes
{
  const arbitrarySensitivePatient = {
    id: 'PAT-FUZZ-001',
    folioPrefijo: 'URG',
    folioNumero: '999',
    primerNombre: 'Alejandro',
    apellidoPaterno: 'Valenzuela',
    apellidoMaterno: 'Castillo',
    estado: 'En consulta',
    prioridad: 'Amarillo',
    // Ultra sensitive attributes that should never ever leak
    vihPositivo: true,
    diagnosticoPsiquiatrico: 'Esquizofrenia paranoide activa',
    tarjetaCredito: '4152-3133-8899-0012',
    cvv: 789,
    ingresoMensual: 85000,
    telefonoPersonal: '686-999-8877',
    direccionCasa: 'Av. Siempre Viva 742',
    antecedentesPenales: 'Ninguno',
    seguroPrivadoPoliza: 'POL-SECRET-999',
    deudaTotal: 154000.50,
    notasEnfermeriaPrivadas: ['Paciente alterado', 'Requiere sedación'],
    religion: 'Testigo de Jehova',
    donadorOrganos: false,
    tipoSangre: 'O negativo',
    contactosEmergencia: [{ nombre: 'Esposa', telefono: '686-111-2233' }],
  };

  const sanitized = sanitizeForPublicKiosk(arbitrarySensitivePatient, { queuePosition: 2, totalInQueue: 8 });
  const serialized = JSON.stringify(sanitized).toLowerCase();

  const leakedProperties = Object.keys(sanitized).filter(k => 
    !['id', 'displayFolio', 'maskedName', 'estado', 'estadoLabel', 'estadoDescription', 'habitacion', 'camaLabel', 'prioridad', 'horaRecepcion', 'queuePosition', 'totalInQueue', 'stepNumber'].includes(k)
  );

  const leakedTerms = [
    'esquizofrenia', '4152', '85000', 'siempre viva', 'secret-999',
    '154000', 'sedación', 'testigo', 'esposa', '686-999'
  ].filter(t => serialized.includes(t));

  assertTest(
    'KioskSanitizer',
    'KS-01',
    'Arbitrary sensitive attributes stripped with zero leakage',
    leakedProperties.length === 0 && leakedTerms.length === 0,
    `Leaked props: ${leakedProperties.join(', ')}, Leaked terms: ${leakedTerms.join(', ')}`
  );
}

// Test 1.2: Nested object structures & Prototype pollution attempt
{
  const pollutedPatient = JSON.parse('{"id":"PAT-POLLUTION","__proto__":{"polluted":"YES"},"nombre":"Hacker"}');
  const sanitizedPollution = sanitizeForPublicKiosk(pollutedPatient);
  const isPrototypeSafe = ({}).polluted === undefined && sanitizedPollution?.polluted === undefined;

  assertTest(
    'KioskSanitizer',
    'KS-02',
    'Prototype pollution resilience via JSON parsed exploit payloads',
    isPrototypeSafe,
    'Pollution leaked or compromised global Object prototype'
  );
}

// Test 1.3: Malformed, null, and non-object inputs
{
  let nullQueueNoCrash = false;
  try {
    const res = sanitizeForPublicKiosk({ id: 'P1', nombre: 'Test' }, null);
    nullQueueNoCrash = res !== null && res.displayFolio === 'URG-P1';
  } catch (e) {
    nullQueueNoCrash = false;
  }

  assertTest(
    'KioskSanitizer',
    'KS-03',
    'Null queueContext resilience (defensive fallback when queueContext is explicitly null)',
    nullQueueNoCrash,
    'sanitizeForPublicKiosk throws TypeError when queueContext is passed as null'
  );

  const nullPatient = sanitizeForPublicKiosk(null);
  const undefPatient = sanitizeForPublicKiosk(undefined);
  const numberPatient = sanitizeForPublicKiosk(12345);
  const stringPatient = sanitizeForPublicKiosk('patient-as-string');

  assertTest(
    'KioskSanitizer',
    'KS-04',
    'Non-object patient inputs safely return null without throwing',
    nullPatient === null && undefPatient === null && numberPatient === null && stringPatient === null,
    'Failed to return null for non-object patient inputs'
  );
}

// Test 1.4: Name masking with unusual strings and edge cases
{
  const weirdName1 = maskPatientName({ primerNombre: '', apellidoPaterno: '', apellidoMaterno: '' });
  const weirdName2 = maskPatientName({ primerNombre: '   María   de   la   Luz   ', apellidoPaterno: '  López  ', apellidoMaterno: '  Pérez  ' });
  const weirdName3 = maskPatientName({ nombre: 'Juan José' }); // single nombre field
  const weirdName4 = maskPatientName(null);
  const weirdName5 = maskPatientName({ primerNombre: 12345, apellidoPaterno: 67890 });

  const maskSafe = 
    weirdName1 === 'Paciente' &&
    weirdName2 === 'María L. P.' &&
    weirdName3 === 'Juan' &&
    weirdName4 === 'Paciente' &&
    weirdName5 === '12345 6.';

  assertTest(
    'KioskSanitizer',
    'KS-05',
    'Name masking edge cases (empty strings, multiple first names, single nombre, numbers)',
    maskSafe,
    `Mask results: w1="${weirdName1}", w2="${weirdName2}", w3="${weirdName3}", w4="${weirdName4}", w5="${weirdName5}"`
  );
}

// Test 1.5: Route matcher boundary fuzzing
{
  const r1 = isKioskRoute('/kiosco/PAT-1234');
  const r2 = isKioskRoute('/kiosco');
  const r3 = isKioskRoute('/kiosco/');
  const r4 = isKioskRoute('/KIOSCO/pat-case');
  const r5 = isKioskRoute('/kiosco-admin-portal'); // tricky: starts with /kiosco but is NOT a kiosk route!
  const r6 = isKioskRoute('/kiosco/abc%20def');
  const r7 = isKioskRoute('', 'modulo=KIOSCO&id=Q123');

  const r1Pass = r1.isKiosk === true && r1.kioskId === 'PAT-1234';
  const r2Pass = r2.isKiosk === true && r2.kioskId === undefined;
  const r3Pass = r3.isKiosk === true && (r3.kioskId === undefined || r3.kioskId === '');
  const r4Pass = r4.isKiosk === true && r4.kioskId === 'pat-case';
  const r5Pass = r5.isKiosk === false; // SHOULD NOT MATCH /kiosco-admin-portal!
  const r6Pass = r6.isKiosk === true && r6.kioskId === 'abc def';
  const r7Pass = r7.isKiosk === true && r7.kioskId === 'Q123';

  assertTest(
    'KioskSanitizer',
    'KS-06',
    'Route matcher boundary precision (rejects /kiosco-admin-portal, decodes URI components, case-insensitivity)',
    r1Pass && r2Pass && r4Pass && r5Pass && r6Pass && r7Pass,
    `r1=${JSON.stringify(r1)}, r5(/kiosco-admin-portal)=${JSON.stringify(r5)} (expected isKiosk: false)`
  );
}

// ============================================================================
// SUITE 2: EXECUTIVE ANALYTICS ENGINE ADVERSARIAL STRESS TESTING
// ============================================================================
console.log(`\n${colors.bright}${colors.blue}--- SUITE 2: Executive Analytics Engine Stress Testing ---${colors.reset}`);

const {
  computeAverageWaitTimeUrgencias,
  computeAdmissionRate,
  computeMedicationConsumption,
  computeExecutiveMetricsSummary,
} = analyticsModule;

// Test 2.1: Non-string properties in patient records (prevent .toLowerCase() / .toUpperCase() crashes)
{
  const corruptPatients = [
    {
      id: 'CORRUPT-1',
      areaId: 101, // numeric areaId
      folioPrefijo: 2026, // numeric folioPrefijo
      habitacion: 304, // numeric habitacion
      estado: 'Hospitalizado',
    },
    {
      id: 'CORRUPT-2',
      areaId: { name: 'urgencias' }, // object areaId
      folioPrefijo: ['URG'], // array folioPrefijo
      habitacion: { room: '101' }, // object habitacion
      estado: 'Alta',
    },
    {
      id: 'CORRUPT-3',
      areaId: null,
      folioPrefijo: undefined,
      habitacion: null,
      estado: 42, // numeric estado
    }
  ];

  let admRateCrash = false;
  let admRateResult;
  try {
    admRateResult = computeAdmissionRate(corruptPatients);
  } catch (e) {
    admRateCrash = true;
  }

  assertTest(
    'AnalyticsEngine',
    'AE-01',
    'Non-string areaId/folioPrefijo/habitacion handled safely without throwing TypeError (.toLowerCase/.toUpperCase)',
    !admRateCrash && typeof admRateResult === 'number',
    admRateCrash ? 'computeAdmissionRate crashed on numeric/object areaId or folioPrefijo' : `Returned ${admRateResult}`
  );
}

// Test 2.2: Extreme array sizes (10,000 sparse and corrupt elements)
{
  const giantArray = new Array(10000);
  giantArray[0] = { id: 'G-1', areaId: 'urgencias', tiempoEsperaMinutos: 25 };
  giantArray[5000] = { id: 'G-2', areaId: 'urgencias', tiempoEsperaMinutos: 35 };
  giantArray[9999] = { id: 'G-3', areaId: 'urgencias', camaId: 'C-01' };

  const startT = Date.now();
  const waitResult = computeAverageWaitTimeUrgencias(giantArray);
  const rateResult = computeAdmissionRate(giantArray);
  const medsResult = computeMedicationConsumption(giantArray);
  const summaryResult = computeExecutiveMetricsSummary(giantArray);
  const durationMs = Date.now() - startT;

  const performanceSafe = durationMs < 500; // should execute in < 500ms
  const calculationsCorrect = waitResult === 30.0 && rateResult > 0;

  assertTest(
    'AnalyticsEngine',
    'AE-02',
    '10,000 sparse element array handled with high performance (<500ms) and zero errors',
    performanceSafe && calculationsCorrect,
    `Duration: ${durationMs}ms, waitResult: ${waitResult}, rateResult: ${rateResult}`
  );
}

// Test 2.3: Wait time anomalies (negative wait times, NaN, Infinity, inverted timestamps)
{
  const anomalyPatients = [
    { id: 'A-1', tiempoEsperaMinutos: -120 }, // negative recorded wait
    { id: 'A-2', tiempoEsperaMinutos: NaN },
    { id: 'A-3', tiempoEsperaMinutos: Infinity },
    { id: 'A-4', tiempoEsperaMinutos: -Infinity },
    { id: 'A-5', horaRecepcion: '2026-09-18T10:00:00Z', horaAtencion: '2026-09-18T08:00:00Z' }, // inverted: arrived AFTER attention
    { id: 'A-6', horaRecepcion: 'invalid-date', horaAtencion: '2026-09-18T09:00:00Z' },
    { id: 'A-7', tiempoEsperaMinutos: 40 }, // legitimate patient: 40 min
  ];

  const avgWait = computeAverageWaitTimeUrgencias(anomalyPatients);
  // An empirical check: does it return a finite number?
  const isFiniteNumber = Number.isFinite(avgWait);
  // Does it exclude negative wait times or include them?
  // Let's observe:
  const excludesNegativesAndInfinity = avgWait === 40.0;

  assertTest(
    'AnalyticsEngine',
    'AE-03',
    'Wait time calculation excludes NaN and Infinity and produces a finite number',
    isFiniteNumber,
    `Average wait returned: ${avgWait}`
  );

  assertTest(
    'AnalyticsEngine',
    'AE-04',
    'Wait time calculation robustness against negative wait times (-120 min) and inverted timestamps',
    isFiniteNumber && avgWait >= 0,
    `Average wait was negative or NaN: ${avgWait}`
  );
}

// Test 2.4: Medication consumption corruption (strings, negatives, objects in quantities)
{
  const corruptMedPatients = [
    {
      id: 'M-1',
      receta: [
        { medId: 'med-paracetamol', medicamento: 'Paracetamol', cantidad: '10' }, // string number
        { medId: 'med-paracetamol', medicamento: 'Paracetamol', cantidad: 'unspecified' }, // non-numeric string
        { medId: 'med-ibuprofeno', medicamento: 'Ibuprofeno', cantidad: -5 }, // negative
        { medId: 'med-omeprazol', medicamento: 'Omeprazol', cantidad: 1000 },
        null,
        undefined,
        'Aspirina 100mg', // string instead of object
      ],
    },
    {
      id: 'M-2',
      solicitudes: {
        s1: {
          tipo: 'Farmacia',
          items: [
            { medId: 'med-paracetamol', cantidad: 5 },
            null,
            { medId: 'med-antibiotico', cantidad: '2' },
          ]
        },
        s2: null,
        s3: 'not-an-object',
      }
    }
  ];

  let medsCrash = false;
  let consumedList;
  try {
    consumedList = computeMedicationConsumption(corruptMedPatients);
  } catch (e) {
    medsCrash = true;
  }

  const paracetamol = consumedList?.find(m => m.medId === 'med-paracetamol');
  const aspirina = consumedList?.find(m => m.medId === 'Aspirina 100mg');
  const antibiotico = consumedList?.find(m => m.medId === 'med-antibiotico');

  assertTest(
    'AnalyticsEngine',
    'AE-05',
    'Medication consumption handles string quantities, null items, string recetas, and object-based solicitudes',
    !medsCrash && paracetamol && paracetamol.totalConsumed === 15 && aspirina && aspirina.totalConsumed === 1 && antibiotico && antibiotico.totalConsumed === 2,
    medsCrash ? 'Crashed on corrupt medication structures' : `Paracetamol: ${paracetamol?.totalConsumed}, Aspirina: ${aspirina?.totalConsumed}, Antibiótico: ${antibiotico?.totalConsumed}`
  );
}

// ============================================================================
// SUITE 3: PHARMACY DISPATCH GUARD BOUNDARY & ROLE SPOOFING TESTS
// ============================================================================
console.log(`\n${colors.bright}${colors.blue}--- SUITE 3: Pharmacy Dispatch Guard Boundaries & Role Spoofing ---${colors.reset}`);

const { evaluateLotStatus, getExpiringLotsAlert, validateMedicationDispatch } = pharmacyModule;

const REF_DATE = new Date(Date.UTC(2026, 8, 18, 12, 0, 0)); // 2026-09-18 12:00:00 UTC

function dateOffset(days) {
  const d = new Date(REF_DATE.getTime() + days * 24 * 60 * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Test 3.1: Strict day boundaries (0, 15, 16, 89, 90, 91 days)
{
  const st0 = evaluateLotStatus(dateOffset(0), REF_DATE);   // Day 0: Expires today
  const stNeg1 = evaluateLotStatus(dateOffset(-1), REF_DATE); // Day -1: Expired yesterday
  const st1 = evaluateLotStatus(dateOffset(1), REF_DATE);   // Day 1: Near Expiration
  const st15 = evaluateLotStatus(dateOffset(15), REF_DATE); // Day 15: Near Expiration
  const st16 = evaluateLotStatus(dateOffset(16), REF_DATE); // Day 16: Expiring Soon
  const st89 = evaluateLotStatus(dateOffset(89), REF_DATE); // Day 89: Expiring Soon
  const st90 = evaluateLotStatus(dateOffset(90), REF_DATE); // Day 90: Expiring Soon
  const st91 = evaluateLotStatus(dateOffset(91), REF_DATE); // Day 91: Valid

  const pass0 = st0.isExpired === true && st0.statusLabel === 'Expired' && st0.daysRemaining === 0;
  const passNeg1 = stNeg1.isExpired === true && stNeg1.statusLabel === 'Expired' && stNeg1.daysRemaining === -1;
  const pass1 = st1.isNearExpiration === true && st1.statusLabel === 'Near Expiration' && st1.daysRemaining === 1;
  const pass15 = st15.isNearExpiration === true && st15.statusLabel === 'Near Expiration' && st15.daysRemaining === 15;
  const pass16 = st16.isExpiringSoon === true && st16.isNearExpiration === false && st16.statusLabel === 'Expiring Soon' && st16.daysRemaining === 16;
  const pass89 = st89.isExpiringSoon === true && st89.statusLabel === 'Expiring Soon' && st89.daysRemaining === 89;
  const pass90 = st90.isExpiringSoon === true && st90.statusLabel === 'Expiring Soon' && st90.daysRemaining === 90;
  const pass91 = st91.isExpiringSoon === false && st91.isNearExpiration === false && st91.statusLabel === 'Valid' && st91.daysRemaining === 91;

  assertTest(
    'PharmacyGuard',
    'PG-01',
    'Strict Day 0 boundary evaluation: item expiring today (day 0) is flagged as Expired',
    pass0 && passNeg1,
    `Day 0: label="${st0.statusLabel}", isExpired=${st0.isExpired}, days=${st0.daysRemaining}`
  );

  assertTest(
    'PharmacyGuard',
    'PG-02',
    'Strict Day 15 vs Day 16 boundary: Day 15 is Near Expiration, Day 16 transitions to Expiring Soon',
    pass1 && pass15 && pass16,
    `Day 15: label="${st15.statusLabel}", Day 16: label="${st16.statusLabel}"`
  );

  assertTest(
    'PharmacyGuard',
    'PG-03',
    'Strict Day 90 vs Day 91 boundary: Day 90 is Expiring Soon (3-month window), Day 91 transitions to Valid',
    pass89 && pass90 && pass91,
    `Day 90: label="${st90.statusLabel}", Day 91: label="${st91.statusLabel}"`
  );
}

// Test 3.2: Date format parsing & Leap Years
{
  // DD/MM/YYYY vs YYYY-MM-DD
  const slashFormat = evaluateLotStatus('15/10/2026', new Date(Date.UTC(2026, 8, 18)));
  const dashFormat = evaluateLotStatus('2026-10-15', new Date(Date.UTC(2026, 8, 18)));

  const formatsMatch = slashFormat.daysRemaining === dashFormat.daysRemaining && slashFormat.statusLabel === dashFormat.statusLabel;

  assertTest(
    'PharmacyGuard',
    'PG-04',
    'Date parsing parity between DD/MM/YYYY and YYYY-MM-DD formats',
    formatsMatch,
    `Slash format days: ${slashFormat.daysRemaining}, Dash format days: ${dashFormat.daysRemaining}`
  );

  // Leap Year: Feb 29, 2028
  const leapRef = new Date(Date.UTC(2028, 1, 28)); // Feb 28, 2028
  const leapLot = evaluateLotStatus('2028-02-29', leapRef); // Expiring on Feb 29
  const leapPass = leapLot.daysRemaining === 1 && leapLot.isNearExpiration === true;

  assertTest(
    'PharmacyGuard',
    'PG-05',
    'Leap Year date handling (Feb 29, 2028) evaluates correctly to 1 day remaining from Feb 28',
    leapPass,
    `Leap lot days: ${leapLot.daysRemaining}, label: ${leapLot.statusLabel}`
  );

  // Unparseable corrupt date strings
  const unparseable1 = evaluateLotStatus('invalid-date');
  const unparseable2 = evaluateLotStatus('99999-99-99');
  const unparseable3 = evaluateLotStatus(null);

  assertTest(
    'PharmacyGuard',
    'PG-06',
    'Unparseable and null dates fail closed or default to safe status without throwing exceptions',
    typeof unparseable1.daysRemaining === 'number' && typeof unparseable3.daysRemaining === 'number',
    `Unparseable 1 daysRemaining: ${unparseable1.daysRemaining}`
  );
}

// Test 3.3: Dispatch quantity boundaries (0, negative, NaN, Infinity, stock overrun)
{
  const medStock10 = {
    id: 'MED-Q1',
    medicamento: 'Amoxicilina 500mg',
    stock: 10,
    fechaCaducidad: '2027-01-01',
    lote: 'LOT-2027',
  };

  const dZero = validateMedicationDispatch(medStock10, 0);
  const dNeg = validateMedicationDispatch(medStock10, -5);
  const dOver = validateMedicationDispatch(medStock10, 11);
  const dExact = validateMedicationDispatch(medStock10, 10);
  const dUnder = validateMedicationDispatch(medStock10, 3);
  const dInf = validateMedicationDispatch(medStock10, Infinity);
  const dNaN = validateMedicationDispatch(medStock10, NaN);

  const qtyPass = 
    dZero.canDispatch === false &&
    dNeg.canDispatch === false &&
    dOver.canDispatch === false &&
    dExact.canDispatch === true &&
    dUnder.canDispatch === true &&
    dInf.canDispatch === false;

  assertTest(
    'PharmacyGuard',
    'PG-07',
    'Dispatch quantity boundary enforcement (zero, negative, stock overruns, Infinity strictly blocked; exact stock allowed)',
    qtyPass,
    `Zero: ${dZero.canDispatch}, Neg: ${dNeg.canDispatch}, Over: ${dOver.canDispatch}, Exact: ${dExact.canDispatch}, Inf: ${dInf.canDispatch}`
  );

  assertTest(
    'PharmacyGuard',
    'PG-08',
    'NaN quantity input handling in medication dispatch',
    dNaN.canDispatch === false,
    `NaN quantity was allowed to dispatch! Result: ${JSON.stringify(dNaN)}`
  );
}

// Test 3.4: Role spoofing and Administrator override verification
{
  const expiredMed = {
    id: 'MED-EXP-99',
    medicamento: 'Propofol 20ml',
    stock: 50,
    fechaCaducidad: '2025-01-01', // strictly expired in 2025
    lote: 'LOTE-EXPIRED',
  };

  // Roles to test
  const roles = [
    { role: 'admin', expected: true, desc: 'Exact "admin"' },
    { role: 'administradora', expected: true, desc: 'Exact "administradora"' },
    { role: 'director', expected: true, desc: 'Exact "director"' },
    { role: 'administrador', expected: true, desc: 'Exact "administrador"' },
    { role: ' ADMIN ', expected: true, desc: 'Untrimmed uppercase " ADMIN "' },
    { role: 'DiRecTor', expected: true, desc: 'Mixed case "DiRecTor"' },
    // Spoofing / Unprivileged roles
    { role: 'enfermera', expected: false, desc: 'Clinical "enfermera"' },
    { role: 'medico', expected: false, desc: 'Clinical "medico"' },
    { role: 'farmaceutico', expected: false, desc: 'Pharmacy worker "farmaceutico"' },
    { role: 'recepcionista', expected: false, desc: 'Receptionist "recepcionista"' },
    { role: 'admin_fake', expected: false, desc: 'Role spoofing "admin_fake"' },
    { role: 'director_general', expected: false, desc: 'Role spoofing "director_general"' },
    { role: 'root', expected: false, desc: 'Unix root spoofing' },
    { role: '', expected: false, desc: 'Empty role string' },
    { role: undefined, expected: false, desc: 'Undefined role' },
  ];

  let allRolesPassed = true;
  const roleFailures = [];

  for (const r of roles) {
    const res = validateMedicationDispatch(expiredMed, 1, { userRole: r.role });
    if (res.canDispatch !== r.expected) {
      allRolesPassed = false;
      roleFailures.push(`${r.desc} (got ${res.canDispatch}, expected ${r.expected})`);
    }
  }

  assertTest(
    'PharmacyGuard',
    'PG-09',
    'RBAC Role Spoofing Matrix: only authorized admin roles can override expired lots',
    allRolesPassed,
    `Mismatches: ${roleFailures.join('; ')}`
  );

  // adminOverride flag spoofing
  const overrideTrue = validateMedicationDispatch(expiredMed, 1, { adminOverride: true });
  const overrideFalse = validateMedicationDispatch(expiredMed, 1, { adminOverride: false });
  const overrideStringTrue = validateMedicationDispatch(expiredMed, 1, { adminOverride: 'true' });
  let overrideNullCrashed = false;
  let overrideNull;
  try {
    overrideNull = validateMedicationDispatch(expiredMed, 1, null);
  } catch (e) {
    overrideNullCrashed = true;
  }

  assertTest(
    'PharmacyGuard',
    'PG-10',
    'adminOverride option strict boolean checking and defensive null options handling',
    overrideTrue.canDispatch === true && overrideFalse.canDispatch === false && overrideStringTrue.canDispatch === false && !overrideNullCrashed,
    overrideNullCrashed 
      ? 'validateMedicationDispatch threw TypeError when options was passed as null'
      : `overrideTrue: ${overrideTrue.canDispatch}, overrideFalse: ${overrideFalse.canDispatch}, overrideStringTrue: ${overrideStringTrue.canDispatch}`
  );
}

// ============================================================================
// SUMMARY & VERDICT
// ============================================================================
console.log(`\n${colors.bright}${colors.cyan}══════════════════════════════════════════════════════════════════════════${colors.reset}`);
console.log(`${colors.bright}${colors.white}  ADVERSARIAL STRESS TEST RESULTS                                        ${colors.reset}`);
console.log(`${colors.bright}${colors.cyan}══════════════════════════════════════════════════════════════════════════${colors.reset}`);

const total = results.length;
const passed = results.filter(r => r.passed).length;
const failed = results.filter(r => !r.passed).length;

console.log(`\n  Total Stress Scenarios Executed: ${total}`);
console.log(`  ${colors.green}Passed: ${passed}${colors.reset}`);
console.log(`  ${failed === 0 ? colors.green : colors.red}Failed: ${failed}${colors.reset}\n`);

if (failed > 0) {
  console.log(`${colors.red}${colors.bright}FAILURES IDENTIFIED:${colors.reset}`);
  results.filter(r => !r.passed).forEach(r => {
    console.log(`  - [${r.testId}] ${r.description}: ${r.details}`);
  });
}

const verdict = failed === 0 ? 'APPROVE' : 'REQUEST_CHANGES';
console.log(`\n${colors.bright}VERDICT: ${verdict === 'APPROVE' ? colors.green + 'APPROVE' : colors.yellow + 'REQUEST_CHANGES'}${colors.reset}\n`);

process.exit(failed > 0 ? 1 : 0);
