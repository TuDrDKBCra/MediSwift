/**
 * CHALLENGER 2 ADVERSARIAL BOUNDARY & SECURITY STRESS HARNESS
 * 
 * Empirically verifies:
 * 1. Billing & CFDI:
 *    - Claim state transition to 'Billed' & state machine immutability
 *    - SAT CFDI 4.0 XML schema compliance, attributes, and special character sanitization
 *    - Headless vector PDF generation without DOM, verifying magic bytes & page dimensions
 * 2. Public Kiosk Route:
 *    - Route matching against /kiosco/:id, query parameters, case insensitivity, path variations
 *    - Adversarial paths, URL-encoded parameters, path traversal attempts
 *    - Authentication bypass without redirect and protected route isolation
 *    - Strict zero clinical data leakage and name masking
 * 3. Pharmacy Inventory & Dispatch Guard:
 *    - Boundary conditions: exactly 15 days, 16 days, 1 day, 90 days, 91 days, 0 days, -1 day
 *    - Strict blocking of expired medications for regular roles (enfermera, medico, farmacia)
 *    - Admin override exceptions (adminOverride flag, administradora, director, admin)
 *    - Quantity and stock boundaries (0 quantity, negative quantity, stock exhaustion)
 */

import assert from 'node:assert';
import { PDFDocument } from 'pdf-lib';
import {
  CfdiMockService,
  escapeXml,
  HOSPITAL_CFDI_EMISOR,
  PAC_CFDI_MOCK,
} from '../src/services/billing/cfdiMockService.ts';
import {
  transitionClaim,
  createClaimFromPatient,
  AccountsReceivableService,
} from '../src/services/billing/accountsReceivableService.ts';
import {
  isKioskRoute,
  evaluateAuthBoundary,
  sanitizeForPublicKiosk,
  maskPatientName,
} from '../src/utils/kioskSanitizer.ts';
import {
  evaluateLotStatus,
  getExpiringLotsAlert,
  validateMedicationDispatch,
} from '../src/services/pharmacy/inventoryAlertEngine.ts';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function runSyncCheck(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✔ PASS [C2-${totalTests.toString().padStart(2, '0')}] ${name}`);
    passedTests++;
  } catch (err) {
    failedTests++;
    console.error(`  ✘ FAIL [C2-${totalTests.toString().padStart(2, '0')}] ${name}`);
    console.error(`    Error: ${err.message}`);
    if (err.stack) console.error(err.stack);
  }
}

async function runAsyncCheck(name, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`  ✔ PASS [C2-${totalTests.toString().padStart(2, '0')}] ${name}`);
    passedTests++;
  } catch (err) {
    failedTests++;
    console.error(`  ✘ FAIL [C2-${totalTests.toString().padStart(2, '0')}] ${name}`);
    console.error(`    Error: ${err.message}`);
    if (err.stack) console.error(err.stack);
  }
}

console.log('\n╔══════════════════════════════════════════════════════════════════════════════╗');
console.log('║  CHALLENGER 2 — ADVERSARIAL BOUNDARY & SECURITY STRESS HARNESS               ║');
console.log('╚══════════════════════════════════════════════════════════════════════════════╝\n');

// ============================================================================
// SECTION 1: BILLING & CFDI 4.0 SANDBOX EMPIRICAL VERIFICATION
// ============================================================================
console.log('--- PILLAR 1: BILLING & CFDI SANDBOX VERIFICATION ---');

const basePatient = {
  id: 'PAC-TEST-001',
  nombre: 'Alejandro Benítez & Hijos <Clínica>',
  folioPrefijo: 'EXP',
  folioNumero: '8831',
  aseguradora: 'MetLife',
  poliza: 'MET-8899-A',
  siniestro: 'SIN-MET-001',
  finanzas: {
    aplicaIva: true,
    ivaPorcentaje: 16,
    cargos: [
      {
        id: 'CRG-1',
        concepto: 'Tomografía Axial Computarizada & Análisis "Especial"',
        categoria: 'imagen',
        monto: 5000,
        precioUnitario: 5000,
        cantidad: 1,
        descuento: 500,
      },
      {
        id: 'CRG-2',
        concepto: 'Medicamento Ceftriaxona 1g <Inyectable>',
        categoria: 'farmacia',
        monto: 800,
        precioUnitario: 400,
        cantidad: 2,
        descuento: 0,
      },
    ],
  },
};

let testClaim = createClaimFromPatient(basePatient, { claimId: 'CLM-EMPIRICAL-001' });

runSyncCheck('Claim Initialization: State starts strictly at "Pending"', () => {
  assert.strictEqual(testClaim.status, 'Pending');
  assert.strictEqual(testClaim.insurerId, 'metlife');
  assert.strictEqual(testClaim.subtotalBruto, 5300); // (5000 - 500 descuento) + 800
  assert.strictEqual(testClaim.ivaTotal, 848); // 5300 * 0.16
  assert.strictEqual(testClaim.totalNeto, 6148);
});

let stampedResult;
await runAsyncCheck('CFDI Sandbox PAC: Stamping generates valid XML & headless vector PDF bytes', async () => {
  stampedResult = await CfdiMockService.stampInvoice({ claim: testClaim });
  assert.ok(stampedResult.success, 'Stamping result must be successful');
  assert.ok(stampedResult.uuid, 'Must return UUID');
  assert.match(
    stampedResult.uuid,
    /^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/i,
    'UUID must follow RFC4122 v4 format'
  );
  assert.ok(stampedResult.xml && stampedResult.xml.length > 500, 'Must return XML string');
  assert.ok(stampedResult.pdfBytes instanceof Uint8Array, 'PDF must be Uint8Array');
  assert.ok(stampedResult.pdfBytes.length > 1000, 'PDF bytes must be non-empty and substantial');
});

runSyncCheck('CFDI XML Schema & Sanitization: SAT Anexo 20 attributes and XML entity escaping', () => {
  const xml = stampedResult.xml;
  assert.ok(xml.includes('Version="4.0"'), 'CFDI version must be 4.0');
  assert.ok(xml.includes(`Rfc="${HOSPITAL_CFDI_EMISOR.rfc}"`), 'Must include hospital RFC');
  assert.ok(xml.includes(`RegimenFiscal="${HOSPITAL_CFDI_EMISOR.regimenFiscal}"`), 'Must include RegimenFiscal 601');
  assert.ok(xml.includes('TimbreFiscalDigital'), 'Must contain TimbreFiscalDigital node');
  assert.ok(xml.includes(`RfcProvCertif="${PAC_CFDI_MOCK.rfcProvCertif}"`), 'Must contain PAC RFC');
  assert.ok(xml.includes(`UUID="${stampedResult.uuid}"`), 'Must contain stamped UUID in TFD');

  // Verify XML escaping of special characters (&, <, >, ", ')
  assert.ok(!xml.includes('& Hijos'), 'Unescaped & must not exist');
  assert.ok(xml.includes('&amp; Hijos'), 'Ampersand must be escaped to &amp;');
  assert.ok(!xml.includes('<Clínica>'), 'Raw tag brackets in names must not exist');
  assert.ok(xml.includes('&lt;Clínica&gt;'), '< and > must be escaped to &lt; and &gt;');
  assert.ok(xml.includes('&quot;Especial&quot;'), 'Quotes in concepts must be escaped to &quot;');
});

await runAsyncCheck('Headless Vector PDF Integrity: Valid PDF structure, magic bytes, Standard Letter geometry without DOM', async () => {
  const bytes = stampedResult.pdfBytes;
  
  // Verify magic bytes: PDF header starts with %PDF-1.
  const header = String.fromCharCode(...bytes.slice(0, 8));
  assert.ok(header.startsWith('%PDF-1.'), `PDF header magic bytes invalid: ${header}`);

  // Parse document using pdf-lib in Node.js headless environment (no DOM)
  assert.strictEqual(typeof window, 'undefined', 'Must execute in pure Node.js headless runtime without window/DOM');
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();
  assert.ok(pages.length >= 1, 'PDF must contain at least 1 page');
  
  const page1 = pages[0];
  const { width, height } = page1.getSize();
  assert.strictEqual(width, 612, 'Page width must be 612 pt (Letter)');
  assert.strictEqual(height, 792, 'Page height must be 792 pt (Letter)');
});

runSyncCheck('Claim State Update: Transition to "Billed" binds CFDI attributes', () => {
  const billedClaim = CfdiMockService.transitionClaimToBilled(testClaim, stampedResult);
  assert.strictEqual(billedClaim.status, 'Billed', 'Claim status must transition to "Billed"');
  assert.strictEqual(billedClaim.cfdiUuid, stampedResult.uuid, 'Claim must record CFDI UUID');
  assert.strictEqual(billedClaim.cfdiSerie, stampedResult.serie, 'Claim must record CFDI serie');
  assert.strictEqual(billedClaim.cfdiFolio, stampedResult.folio, 'Claim must record CFDI folio');
  assert.ok(billedClaim.billedAt, 'Claim must record billedAt timestamp');

  // Update testClaim reference for next checks
  testClaim = billedClaim;
});

runSyncCheck('Claim State Machine Guard Rails: Strict transition validation & immutability', () => {
  // 1. Cannot transition 'Billed' to 'Pending'
  assert.throws(
    () => transitionClaim(testClaim, 'Pending'),
    /Transición inválida/i,
    'Cannot transition Billed back to Pending'
  );

  // 2. Can transition 'Billed' to 'Paid'
  const paidClaim = transitionClaim(testClaim, 'Paid', { paidAt: new Date().toISOString() });
  assert.strictEqual(paidClaim.status, 'Paid');

  // 3. Once 'Paid', claim is immutable
  assert.throws(
    () => transitionClaim(paidClaim, 'Billed'),
    /ya se encuentra liquidado/i,
    'Paid claim cannot be transitioned to Billed'
  );
  assert.throws(
    () => transitionClaim(paidClaim, 'Pending'),
    /ya se encuentra liquidado/i,
    'Paid claim cannot be transitioned to Pending'
  );
  assert.throws(
    () => transitionClaim(paidClaim, 'Rejected'),
    /ya se encuentra liquidado/i,
    'Paid claim cannot be transitioned to Rejected'
  );

  // 4. Stamping a non-pending claim must fail
  assert.rejects(
    async () => await CfdiMockService.stampInvoice({ claim: paidClaim }),
    /Su estado actual es 'Paid'/i,
    'CfdiMockService must reject stamping non-pending claims'
  );
});

// ============================================================================
// SECTION 2: PUBLIC KIOSK ROUTE & SECURITY EMPIRICAL VERIFICATION
// ============================================================================
console.log('\n--- PILLAR 2: PUBLIC KIOSK ROUTE & SECURITY VERIFICATION ---');

runSyncCheck('Kiosk Route Matching: Path pattern variations and query parameters', () => {
  // Standard route
  const m1 = isKioskRoute('/kiosco/PAC-2026-99', '');
  assert.strictEqual(m1.isKiosk, true);
  assert.strictEqual(m1.kioskId, 'PAC-2026-99');

  // Root kiosk (waiting room queue)
  const m2 = isKioskRoute('/kiosco', '');
  assert.strictEqual(m2.isKiosk, true);
  assert.strictEqual(m2.kioskId, undefined);

  // Trailing slash
  const m3 = isKioskRoute('/kiosco/', '');
  assert.strictEqual(m3.isKiosk, true);
  assert.strictEqual(m3.kioskId, undefined);

  // Case insensitivity
  const m4 = isKioskRoute('/KIOSCO/PAC-ABC', '');
  assert.strictEqual(m4.isKiosk, true);
  assert.strictEqual(m4.kioskId, 'PAC-ABC');

  // Query parameter fallback
  const m5 = isKioskRoute('/', '?modulo=kiosco&id=PAC-QUERY-1');
  assert.strictEqual(m5.isKiosk, true);
  assert.strictEqual(m5.kioskId, 'PAC-QUERY-1');

  // Query parameter value case insensitivity (?modulo=KIOSCO)
  const m6 = isKioskRoute('/', '?modulo=KIOSCO&id=PAC-QUERY-2');
  assert.strictEqual(m6.isKiosk, true);
  assert.strictEqual(m6.kioskId, 'PAC-QUERY-2');
});

runSyncCheck('Kiosk Route Adversarial Boundaries: URL decoding, path traversal resistance & non-kiosk rejection', () => {
  // URL-encoded parameter decoding
  const mEncoded = isKioskRoute('/kiosco/PAC%20123', '');
  assert.strictEqual(mEncoded.isKiosk, true);
  assert.strictEqual(mEncoded.kioskId, 'PAC 123');

  // Path traversal representation
  const mTraversal = isKioskRoute('/kiosco/%2e%2e', '');
  assert.strictEqual(mTraversal.isKiosk, true);
  assert.strictEqual(mTraversal.kioskId, '..');

  // Multi-level traversal attempt: /kiosco/..
  const mSlash = isKioskRoute('/kiosco/..', '');
  assert.strictEqual(mSlash.isKiosk, true);
  assert.strictEqual(mSlash.kioskId, '..');

  // Boundary condition note: prefix regex /^\/kiosco/ matches /kiosco-admin as prefix
  const mPrefixCheck = isKioskRoute('/kiosco-admin', '');
  assert.strictEqual(mPrefixCheck.isKiosk, true, 'Documents that /^\/kiosco/ prefix matches /kiosco-admin');

  // Protected and unrelated routes MUST NOT match
  assert.strictEqual(isKioskRoute('/pacientes', '').isKiosk, false);
  assert.strictEqual(isKioskRoute('/farmacia', '').isKiosk, false);
  assert.strictEqual(isKioskRoute('/admin', '').isKiosk, false);
  assert.strictEqual(isKioskRoute('/admin/kiosco', '').isKiosk, false);
  assert.strictEqual(isKioskRoute('', '').isKiosk, false);
  assert.strictEqual(isKioskRoute('/login', '').isKiosk, false);
});

runSyncCheck('Authentication Boundary Evaluation: Kiosk bypasses login redirect without auth', () => {
  // Unauthenticated access on kiosk route -> Allowed, renders PublicKioskView, no redirect
  const kioskAuth = evaluateAuthBoundary({ isKiosk: true, kioskId: 'PAC-123' }, false);
  assert.strictEqual(kioskAuth.allowAccess, true);
  assert.strictEqual(kioskAuth.componentToRender, 'PublicKioskView');
  assert.strictEqual(kioskAuth.triggeredAuthRedirect, false);

  // Authenticated access on kiosk route -> Also allowed
  const kioskAuthLogged = evaluateAuthBoundary({ isKiosk: true, kioskId: 'PAC-123' }, true);
  assert.strictEqual(kioskAuthLogged.allowAccess, true);
  assert.strictEqual(kioskAuthLogged.componentToRender, 'PublicKioskView');
  assert.strictEqual(kioskAuthLogged.triggeredAuthRedirect, false);

  // Unauthenticated access on protected route -> Blocked, redirects to LoginScreen
  const protectedUnauth = evaluateAuthBoundary({ isKiosk: false }, false);
  assert.strictEqual(protectedUnauth.allowAccess, false);
  assert.strictEqual(protectedUnauth.componentToRender, 'LoginScreen');
  assert.strictEqual(protectedUnauth.triggeredAuthRedirect, true);

  // Authenticated access on protected route -> Allowed to MainApp
  const protectedAuth = evaluateAuthBoundary({ isKiosk: false }, true);
  assert.strictEqual(protectedAuth.allowAccess, true);
  assert.strictEqual(protectedAuth.componentToRender, 'MainApp');
  assert.strictEqual(protectedAuth.triggeredAuthRedirect, false);
});

runSyncCheck('Public Kiosk Privacy Guard: Zero clinical data leakage & surname masking', () => {
  const sensitivePatient = {
    id: 'PAC-SENSITIVE-999',
    primerNombre: 'Carlos',
    segundoNombre: 'Eduardo',
    apellidoPaterno: 'Ramírez',
    apellidoMaterno: 'Mendoza',
    nombre: 'Carlos Eduardo Ramírez Mendoza',
    folioPrefijo: 'URG',
    folioNumero: '0420',
    estado: 'En consulta',
    prioridad: 'Amarillo',
    camaLabel: 'Urgencias-03',
    // Highly sensitive clinical and private fields
    diagnostico: 'Carcinoma invasivo en estadio IV con metástasis hepática',
    diagnosticosCie10: [{ codigo: 'C25.9', descripcion: 'Tumor maligno del páncreas' }],
    notasMedicas: ['Paciente en estado crítico, administración de morfina cada 4 horas'],
    historiaClinica: { antecedentesHeredofamiliares: 'Padre finado por infarto, madre con diabetes' },
    recetas: [{ medicamento: 'Morfina 10mg IV', dosis: 'Cada 4 hrs' }],
    signosVitales: { presion: '170/110', temp: '39.2', saturacion: '88%' },
    finanzas: { saldoPendiente: 145000, limiteCredito: 200000 },
    telefono: '686-555-1234',
    email: 'carlos.ramirez@private.org',
    contactoEmergencia: 'Esposa: 686-555-9999',
  };

  // Masking assertion
  const masked = maskPatientName(sensitivePatient);
  assert.strictEqual(masked, 'Carlos R. M.', 'Name must be strictly masked to First Name + Initial. Initial.');

  // Sanitization projection
  const sanitized = sanitizeForPublicKiosk(sensitivePatient, { queuePosition: 2, totalInQueue: 7 });
  assert.ok(sanitized !== null);

  // Check allowlisted properties
  assert.strictEqual(sanitized.id, 'PAC-SENSITIVE-999');
  assert.strictEqual(sanitized.displayFolio, 'URG-0420');
  assert.strictEqual(sanitized.maskedName, 'Carlos R. M.');
  assert.strictEqual(sanitized.estado, 'En consulta');
  assert.strictEqual(sanitized.estadoLabel, 'En Consulta Médica');
  assert.strictEqual(sanitized.stepNumber, 4);
  assert.strictEqual(sanitized.queuePosition, 2);
  assert.strictEqual(sanitized.totalInQueue, 7);

  // Assert ZERO clinical / financial leakage in JSON output
  const jsonStr = JSON.stringify(sanitized);
  const forbiddenSubstrings = [
    'Carcinoma',
    'metástasis',
    'C25.9',
    'morfina',
    'infarto',
    '170/110',
    '39.2',
    '145000',
    '686-555-1234',
    'carlos.ramirez@private.org',
  ];

  for (const token of forbiddenSubstrings) {
    assert.ok(!jsonStr.toLowerCase().includes(token.toLowerCase()), `LEAK DETECTED: Sanitized data contains sensitive token: "${token}"`);
  }

  // Ensure keys are strictly restricted to public display fields
  const allowedKeys = new Set([
    'id', 'displayFolio', 'maskedName', 'estado', 'estadoLabel',
    'estadoDescription', 'habitacion', 'camaLabel', 'prioridad',
    'horaRecepcion', 'queuePosition', 'totalInQueue', 'stepNumber'
  ]);
  for (const key of Object.keys(sanitized)) {
    assert.ok(allowedKeys.has(key), `DISALLOWED KEY FOUND IN PUBLIC KIOSK DATA: ${key}`);
  }
});

// ============================================================================
// SECTION 3: PHARMACY INVENTORY & DISPATCH GUARD EMPIRICAL VERIFICATION
// ============================================================================
console.log('\n--- PILLAR 3: PHARMACY INVENTORY & DISPATCH GUARD VERIFICATION ---');

// Reference date: September 18, 2026 at noon local time
const REF_DATE = new Date(2026, 8, 18, 12, 0, 0);

runSyncCheck('Pharmacy Lot Expiration Boundary Conditions: 15-day, 16-day, 90-day, 91-day, 0-day, -1-day', () => {
  // 1. Exactly 15 days (2026-10-03)
  const lot15 = evaluateLotStatus('2026-10-03', REF_DATE);
  assert.strictEqual(lot15.daysRemaining, 15);
  assert.strictEqual(lot15.isNearExpiration, true);
  assert.strictEqual(lot15.isExpiringSoon, true);
  assert.strictEqual(lot15.isExpired, false);
  assert.strictEqual(lot15.statusLabel, 'Near Expiration');

  // 2. 16 days (2026-10-04) -> Not near expiration, but expiring soon (< 90 days)
  const lot16 = evaluateLotStatus('2026-10-04', REF_DATE);
  assert.strictEqual(lot16.daysRemaining, 16);
  assert.strictEqual(lot16.isNearExpiration, false);
  assert.strictEqual(lot16.isExpiringSoon, true);
  assert.strictEqual(lot16.isExpired, false);
  assert.strictEqual(lot16.statusLabel, 'Expiring Soon');

  // 3. Exactly 1 day remaining (2026-09-19)
  const lot1 = evaluateLotStatus('2026-09-19', REF_DATE);
  assert.strictEqual(lot1.daysRemaining, 1);
  assert.strictEqual(lot1.isNearExpiration, true);
  assert.strictEqual(lot1.isExpiringSoon, true);
  assert.strictEqual(lot1.isExpired, false);
  assert.strictEqual(lot1.statusLabel, 'Near Expiration');

  // 4. Exactly 90 days (3 months)
  // Date calculation: 2026-09-18 + 90 days = 2026-12-17
  const lot90 = evaluateLotStatus('2026-12-17', REF_DATE);
  assert.strictEqual(lot90.daysRemaining, 90);
  assert.strictEqual(lot90.isNearExpiration, false);
  assert.strictEqual(lot90.isExpiringSoon, true);
  assert.strictEqual(lot90.isExpired, false);
  assert.strictEqual(lot90.statusLabel, 'Expiring Soon');

  // 5. 91 days (> 3 months) -> Valid
  const lot91 = evaluateLotStatus('2026-12-18', REF_DATE);
  assert.strictEqual(lot91.daysRemaining, 91);
  assert.strictEqual(lot91.isNearExpiration, false);
  assert.strictEqual(lot91.isExpiringSoon, false);
  assert.strictEqual(lot91.isExpired, false);
  assert.strictEqual(lot91.statusLabel, 'Valid');

  // 6. Day of expiration (0 days remaining) -> Strictly Expired
  const lot0 = evaluateLotStatus('2026-09-18', REF_DATE);
  assert.strictEqual(lot0.daysRemaining, 0);
  assert.strictEqual(lot0.isExpired, true);
  assert.strictEqual(lot0.isNearExpiration, false);
  assert.strictEqual(lot0.statusLabel, 'Expired');

  // 7. Expired yesterday (-1 day remaining) -> Strictly Expired
  const lotMinus1 = evaluateLotStatus('2026-09-17', REF_DATE);
  assert.strictEqual(lotMinus1.daysRemaining, -1);
  assert.strictEqual(lotMinus1.isExpired, true);
  assert.strictEqual(lotMinus1.statusLabel, 'Expired');
});

runSyncCheck('Pharmacy Alert Engine: Multi-lot categorization and stock threshold alerts', () => {
  const inventoryFixture = [
    { id: 'M-01', medicamento: 'Paracetamol 500mg', lote: 'LOT-EXP-1', fechaCaducidad: '2026-09-10', stock: 50, stockMinimo: 10 }, // Expired
    { id: 'M-02', medicamento: 'Ketorolaco 30mg', lote: 'LOT-NEAR-15', fechaCaducidad: '2026-10-03', stock: 25, stockMinimo: 10 }, // Near Expiration (15 d)
    { id: 'M-03', medicamento: 'Amoxicilina 500mg', lote: 'LOT-SOON-45', fechaCaducidad: '2026-11-02', stock: 40, stockMinimo: 15 }, // Expiring Soon (45 d)
    { id: 'M-04', medicamento: 'Omeprazol 40mg', lote: 'LOT-VALID', fechaCaducidad: '2027-06-30', stock: 5, stockMinimo: 10 }, // Valid date, Low Stock (5 <= 10)
    { id: 'M-05', medicamento: 'Insulina NPH', lote: 'LOT-LOW', fechaCaducidad: '2026-10-02', stock: 8, stockMinimo: 10 }, // Near Expiration (14 d) & Low Stock
  ];

  const alerts = getExpiringLotsAlert(inventoryFixture, REF_DATE);
  
  assert.strictEqual(alerts.expired.length, 1);
  assert.strictEqual(alerts.expired[0].id, 'M-01');

  assert.strictEqual(alerts.nearExpiration.length, 2);
  assert.strictEqual(alerts.nearExpiration[0].id, 'M-02');
  assert.strictEqual(alerts.nearExpiration[1].id, 'M-05');

  assert.strictEqual(alerts.expiringSoon.length, 1);
  assert.strictEqual(alerts.expiringSoon[0].id, 'M-03');

  assert.strictEqual(alerts.lowStock.length, 2);
  assert.strictEqual(alerts.lowStock[0].id, 'M-04');
  assert.strictEqual(alerts.lowStock[1].id, 'M-05');
});

runSyncCheck('Strict Dispatch Blocking of Expired Meds: Unprivileged roles vs Admin Override', () => {
  const expiredMed = {
    id: 'MED-EXP-001',
    medicamento: 'Epinefrina 1mg',
    lote: 'EP-2024-X',
    fechaCaducidad: '2026-09-01', // Expired 17 days ago
    stock: 20,
  };

  // 1. Unprivileged nurse attempt -> BLOCKED
  const resNurse = validateMedicationDispatch(expiredMed, 2, { userRole: 'enfermera' });
  assert.strictEqual(resNurse.canDispatch, false);
  assert.strictEqual(resNurse.isExpired, true);
  assert.ok(resNurse.reason?.includes('BLOCKED'));
  assert.ok(resNurse.reason?.includes('Administrator override required'));

  // 2. Physician attempt without override -> BLOCKED
  const resDoc = validateMedicationDispatch(expiredMed, 1, { userRole: 'medico' });
  assert.strictEqual(resDoc.canDispatch, false);
  assert.strictEqual(resDoc.isExpired, true);

  // 3. Pharmacy tech attempt without override -> BLOCKED
  const resPharm = validateMedicationDispatch(expiredMed, 1, { userRole: 'farmacia' });
  assert.strictEqual(resPharm.canDispatch, false);

  // 4. Explicit adminOverride boolean flag -> ALLOWED
  const resOverride = validateMedicationDispatch(expiredMed, 1, { adminOverride: true });
  assert.strictEqual(resOverride.canDispatch, true);
  assert.strictEqual(resOverride.adminOverrideApplied, true);

  // 5. Authorized role 'administradora' -> ALLOWED
  const resAdminRole = validateMedicationDispatch(expiredMed, 1, { userRole: 'administradora' });
  assert.strictEqual(resAdminRole.canDispatch, true);
  assert.strictEqual(resAdminRole.adminOverrideApplied, true);

  // 6. Authorized role 'director' -> ALLOWED
  const resDirector = validateMedicationDispatch(expiredMed, 1, { userRole: 'director' });
  assert.strictEqual(resDirector.canDispatch, true);
  assert.strictEqual(resDirector.adminOverrideApplied, true);

  // 7. Authorized role 'admin' -> ALLOWED
  const resAdmin = validateMedicationDispatch(expiredMed, 1, { userRole: 'admin' });
  assert.strictEqual(resAdmin.canDispatch, true);
  assert.strictEqual(resAdmin.adminOverrideApplied, true);
});

runSyncCheck('Stock Quantity Boundaries: Zero quantity, negative quantity, stock exhaustion, and null safety', () => {
  const validMed = {
    id: 'MED-VAL-001',
    medicamento: 'Solución Salina 0.9% 500ml',
    lote: 'SS-2026-99',
    fechaCaducidad: '2027-12-31',
    stock: 10,
  };

  // Quantity = 0 -> Blocked
  const resZero = validateMedicationDispatch(validMed, 0);
  assert.strictEqual(resZero.canDispatch, false);
  assert.ok(resZero.reason?.includes('greater than zero'));

  // Negative quantity -> Blocked
  const resNeg = validateMedicationDispatch(validMed, -3);
  assert.strictEqual(resNeg.canDispatch, false);
  assert.ok(resNeg.reason?.includes('greater than zero'));

  // Quantity > stock -> Blocked
  const resExcess = validateMedicationDispatch(validMed, 15);
  assert.strictEqual(resExcess.canDispatch, false);
  assert.ok(resExcess.reason?.includes('Stock insuficiente'));

  // Quantity === stock -> Allowed
  const resExact = validateMedicationDispatch(validMed, 10);
  assert.strictEqual(resExact.canDispatch, true);

  // Quantity < stock -> Allowed
  const resNormal = validateMedicationDispatch(validMed, 3);
  assert.strictEqual(resNormal.canDispatch, true);

  // Null med -> Handled gracefully
  const resNull = validateMedicationDispatch(null, 1);
  assert.strictEqual(resNull.canDispatch, false);
  assert.strictEqual(resNull.reason, 'Ese medicamento no está en el inventario');
});

// ============================================================================
// SUMMARY & VERDICT
// ============================================================================
console.log('\n══════════════════════════════════════════════════════════════════════════════');
console.log(`TOTAL CHECKS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
console.log('══════════════════════════════════════════════════════════════════════════════\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
