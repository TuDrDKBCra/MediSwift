#!/usr/bin/env node
/**
 * MEDISWIFT HIS — ADVERSARIAL & COMPREHENSIVE E2E TEST SUITE
 * 
 * Deep test suite exercising corner cases, security boundaries, and
 * contract invariants across all four operational expansion pillars (R1 - R4).
 * 
 * Usage:
 *   node --experimental-strip-types scripts/test-pillars-e2e.mjs
 */

import assert from 'node:assert';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Import Pillar 1 services
import {
  AccountsReceivableService,
  createClaimFromPatient,
  transitionClaim,
  calculateAccountsReceivableSummary,
} from '../src/services/billing/accountsReceivableService.ts';
import {
  CfdiMockService,
  escapeXml,
  numeroALetras,
  generateCfdiUuid,
  HOSPITAL_CFDI_EMISOR,
} from '../src/services/billing/cfdiMockService.ts';

// Import Pillar 2 contracts/functions
import {
  verifyPillar2,
  sanitizeForPublicKiosk,
  isKioskRoute,
} from './verify-r2-kiosk.mjs';

// Import Pillar 3 contracts/functions
import {
  MockFirestore,
  computeAverageWaitTimeUrgencias,
  computeAdmissionRate,
  computeMedicationConsumption,
} from './verify-r3-analytics.mjs';

// Import Pillar 4 contracts/functions
import {
  evaluateLotStatus,
  getExpiringLotsAlert,
  validateMedicationDispatch,
} from './verify-r4-pharmacy.mjs';

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

console.log(`\n${colors.cyan}╔══════════════════════════════════════════════════════════════════════════════╗${colors.reset}`);
console.log(`${colors.cyan}║${colors.reset}${colors.bright}  MEDISWIFT HIS — 4-PILLAR ADVERSARIAL E2E TEST SUITE                         ${colors.reset}${colors.cyan}║${colors.reset}`);
console.log(`${colors.cyan}║${colors.reset}${colors.dim}  Deep contract testing, security boundaries, and edge case invariants        ${colors.reset}${colors.cyan}║${colors.reset}`);
console.log(`${colors.cyan}╚══════════════════════════════════════════════════════════════════════════════╝${colors.reset}\n`);

let suiteTotal = 0;
let suitePassed = 0;
let suiteFailed = 0;

function it(title, testFn) {
  suiteTotal++;
  try {
    testFn();
    console.log(`  ${colors.green}✔${colors.reset} [TC-${suiteTotal.toString().padStart(2, '0')}] ${title}`);
    suitePassed++;
  } catch (err) {
    suiteFailed++;
    console.error(`  ${colors.red}✘ [TC-${suiteTotal.toString().padStart(2, '0')}] ${title}${colors.reset}`);
    console.error(`    ${colors.red}Error: ${err.message}${colors.reset}`);
  }
}

async function itAsync(title, asyncFn) {
  suiteTotal++;
  try {
    await asyncFn();
    console.log(`  ${colors.green}✔${colors.reset} [TC-${suiteTotal.toString().padStart(2, '0')}] ${title}`);
    suitePassed++;
  } catch (err) {
    suiteFailed++;
    console.error(`  ${colors.red}✘ [TC-${suiteTotal.toString().padStart(2, '0')}] ${title}${colors.reset}`);
    console.error(`    ${colors.red}Error: ${err.message}${colors.reset}`);
  }
}

// ----------------------------------------------------------------------------
// SUITE SECTION 1: PILLAR R1 (BILLING, AR & CFDI 4.0 SANDBOX)
// ----------------------------------------------------------------------------
console.log(`${colors.bright}${colors.blue}--- PILLAR R1: BILLING, AR & CFDI 4.0 SANDBOX ---${colors.reset}`);

it('R1-E2E-01: Claim State Machine Guardrails (Illegal Transition Prevention)', () => {
  const mockPatient = {
    id: 'PAT-E2E-R1-01',
    nombre: 'Valeria Cárdenas',
    aseguradora: 'GNP Seguros',
    poliza: 'POL-GNP-991',
    siniestro: 'SIN-GNP-552',
    finanzas: {
      totalCargos: 25000,
      montoAutorizadoAseguradora: 20000,
      cargos: [
        { id: 'c1', tipo: 'procedimiento', concepto: 'Apendicectomía Laparoscópica', precio: 20000, total: 20000 },
      ],
    },
  };

  const claim = createClaimFromPatient(mockPatient, 'gnp');
  assert.strictEqual(claim.status, 'Pending');

  // Cannot transition directly from Pending to Paid without being Billed
  assert.throws(
    () => transitionClaim(claim, 'Paid'),
    /Transición inválida/,
    'Debe prohibir pagar un siniestro que no ha sido facturado'
  );

  // Transition to Billed is allowed
  const billedClaim = transitionClaim(claim, 'Billed', { cfdiUuid: generateCfdiUuid() });
  assert.strictEqual(billedClaim.status, 'Billed');

  // Cannot transition from Billed back to Pending
  assert.throws(
    () => transitionClaim(billedClaim, 'Pending'),
    /Transición inválida/,
    'Debe prohibir regresar un siniestro facturado a pendiente'
  );

  // Transition from Billed to Paid is allowed
  const paidClaim = transitionClaim(billedClaim, 'Paid', { referenciaPago: 'REF-SPEI-9988' });
  assert.strictEqual(paidClaim.status, 'Paid');

  // Cannot modify or transition a Paid claim
  assert.throws(
    () => transitionClaim(paidClaim, 'Rejected'),
    /Transición inválida/,
    'Debe prohibir rechazar un siniestro ya liquidado'
  );
});

await itAsync('R1-E2E-02: CFDI Sandbox Stamping & Headless PDF Integrity', async () => {
  const mockPatient = {
    id: 'PAT-E2E-R1-02',
    nombre: 'Guillermo Ochoa',
    aseguradora: 'AXA Seguros',
    poliza: 'POL-AXA-7788',
    siniestro: 'SIN-AXA-1100',
    finanzas: {
      totalCargos: 15000,
      montoAutorizadoAseguradora: 15000,
      cargos: [
        { id: 'c1', categoria: 'laboratorio', concepto: 'Biometría y Panel Metabólico', precioUnitario: 3000, monto: 3000, cantidad: 1 },
        { id: 'c2', categoria: 'farmacia', concepto: 'Soluciones Intravenosas y Medicación', precioUnitario: 12000, monto: 12000, cantidad: 1 },
      ],
    },
  };

  const claim = createClaimFromPatient(mockPatient, { insurerId: 'axa' });
  const result = await CfdiMockService.stampInvoice({ claim });
  const billedClaim = CfdiMockService.transitionClaimToBilled(claim, result);

  assert.strictEqual(result.success, true);
  assert.strictEqual(billedClaim.status, 'Billed');
  assert.ok(result.uuid.length === 36, 'UUID debe tener 36 caracteres');
  assert.ok(result.xml.includes('Version="4.0"'));
  assert.ok(result.xml.includes('ClaveProdServ="85121800"'), 'Laboratorio debe mapear a 85121800');
  assert.ok(result.pdfBytes.length > 1000, 'PDF generado debe contener contenido binario');
});

it('R1-E2E-03: XML Special Character Escaping to Prevent SAT Injection', () => {
  const injectionText = `<script>alert("hack")</script> & 'quoted'`;
  const sanitized = escapeXml(injectionText);
  assert.strictEqual(sanitized, '&lt;script&gt;alert(&quot;hack&quot;)&lt;/script&gt; &amp; &apos;quoted&apos;');
  assert.ok(!sanitized.includes('<script>'));
  assert.ok(!sanitized.includes('"hack"'));
});

// ----------------------------------------------------------------------------
// SUITE SECTION 2: PILLAR R2 (PUBLIC PATIENT KIOSK & ZERO CLINICAL LEAKAGE)
// ----------------------------------------------------------------------------
console.log(`\n${colors.bright}${colors.blue}--- PILLAR R2: PUBLIC PATIENT KIOSK & ZERO LEAKAGE ---${colors.reset}`);

await itAsync('R2-E2E-04: Public Kiosk Verification Suite (6 Contract Checks)', async () => {
  const result = await verifyPillar2({ verbose: false });
  assert.strictEqual(result.status, 'PASS', 'Pillar R2 verification suite debe pasar al 100%');
  assert.strictEqual(result.failedChecks, 0);
  assert.strictEqual(result.passedChecks, 6);
});

it('R2-E2E-05: Adversarial Deep Clinical Leakage Inspection', () => {
  // Ultra-sensitive patient record containing confidential pathology, HIV tests, surgical notes, debt
  const adversaryPatient = {
    id: 'PAT-CONFIDENTIAL-999',
    primerNombre: 'Eduardo',
    apellidoPaterno: 'Villanueva',
    estado: 'En consulta',
    prioridad: 'Rojo',
    camaLabel: 'CHOQUE-01',
    curp: 'VILE790101HBCRLN02',
    telefono: '686-999-8877',
    motivoConsulta: 'Crisis hipertensiva y dolor torácico',
    notaMedica: 'Sospecha de Infarto Agudo al Miocardio e inmunodeficiencia',
    diagnostico: 'Infarto Agudo al Miocardio con elevación del ST',
    cie10: 'I21.0',
    signosVitales: {
      presionArterial: '190/110',
      frecuenciaCardiaca: 115,
      temperatura: 37.1,
    },
    receta: [{ medicamento: 'Nitroglicerina', dosis: 'Parche 5mg' }],
    finanzas: { totalCargos: 85000, saldo: 85000 },
  };

  const sanitized = sanitizeForPublicKiosk(adversaryPatient, { queuePosition: 2, totalInQueue: 8 });

  // Assert confidential fields are NOT in sanitized output
  assert.strictEqual(sanitized.notaMedica, undefined);
  assert.strictEqual(sanitized.diagnostico, undefined);
  assert.strictEqual(sanitized.cie10, undefined);
  assert.strictEqual(sanitized.signosVitales, undefined);
  assert.strictEqual(sanitized.receta, undefined);
  assert.strictEqual(sanitized.finanzas, undefined);
  assert.strictEqual(sanitized.curp, undefined);
  assert.strictEqual(sanitized.telefono, undefined);

  // Deep check on serialized representation
  const serializedSanitized = JSON.stringify(sanitized).toLowerCase();
  const forbiddenKeywords = ['infarto', 'i21.0', 'nitroglicerina', '190/110', '85000', 'vile790101'];
  for (const kw of forbiddenKeywords) {
    assert.ok(!serializedSanitized.includes(kw), `Leakage detected in sanitized output for term: ${kw}`);
  }

  // Verify public tracing fields ARE present
  assert.strictEqual(sanitized.displayFolio, 'URG-PAT-CONFIDENTIAL-999');
  assert.ok(sanitized.maskedName.startsWith('Eduardo'));
  assert.strictEqual(sanitized.prioridad, 'Rojo');
  assert.strictEqual(sanitized.camaLabel, 'CHOQUE-01');
});

// ----------------------------------------------------------------------------
// SUITE SECTION 3: PILLAR R3 (EXECUTIVE ANALYTICS ENGINE)
// ----------------------------------------------------------------------------
console.log(`\n${colors.bright}${colors.blue}--- PILLAR R3: EXECUTIVE ANALYTICS ENGINE ---${colors.reset}`);

it('R3-E2E-06: Emergency Average Wait Time Exact Arithmetic', () => {
  const cohort = [
    { horaRecepcion: '2026-09-18T10:00:00Z', horaAtencion: '2026-09-18T10:15:00Z' }, // 15 min
    { horaRecepcion: '2026-09-18T10:00:00Z', horaAtencion: '2026-09-18T10:45:00Z' }, // 45 min
    { horaRecepcion: '2026-09-18T10:00:00Z', horaAtencion: '2026-09-18T10:30:00Z' }, // 30 min
  ];
  // Mean: (15 + 45 + 30) / 3 = 30.0 min
  const avg = computeAverageWaitTimeUrgencias(cohort);
  assert.strictEqual(avg, 30.0);
});

it('R3-E2E-07: Hospital Admission Rate Calculation & Zero Denominator Safety', () => {
  // 5 emergency patients, 1 admitted to bed
  const cohort = [
    { areaId: 'urgencias', camaId: 'CAMA-101', estado: 'Hospitalizado' },
    { areaId: 'urgencias', estado: 'Alta' },
    { areaId: 'urgencias', estado: 'Alta' },
    { areaId: 'urgencias', estado: 'Alta' },
    { areaId: 'urgencias', estado: 'Alta' },
  ];
  const rate = computeAdmissionRate(cohort);
  assert.strictEqual(rate, 20.0); // 1 / 5 = 20.0%

  // Zero denominator safety
  assert.strictEqual(computeAdmissionRate([]), 0);
  assert.strictEqual(computeAdmissionRate(null), 0);
  assert.strictEqual(computeAdmissionRate(undefined), 0);
});

it('R3-E2E-08: Medication Consumption Aggregation Across Prescriptions and Requests', () => {
  const cohort = [
    {
      receta: [
        { medId: 'med-paracetamol', medicamento: 'Paracetamol 500mg', cantidad: 3 },
        { medId: 'med-ketorolaco', medicamento: 'Ketorolaco 30mg', cantidad: 2 },
      ],
    },
    {
      solicitudes: [
        {
          tipo: 'Farmacia',
          items: [
            { medId: 'med-paracetamol', medicamento: 'Paracetamol 500mg', cantidad: 5 },
            { medId: 'med-ceftriaxona', medicamento: 'Ceftriaxona 1g', cantidad: 1 },
          ],
        },
      ],
    },
  ];

  const consumption = computeMedicationConsumption(cohort);
  const paracetamol = consumption.find((m) => m.medId === 'med-paracetamol');
  const ketorolaco = consumption.find((m) => m.medId === 'med-ketorolaco');
  const ceftriaxona = consumption.find((m) => m.medId === 'med-ceftriaxona');

  assert.strictEqual(paracetamol.totalConsumed, 8); // 3 + 5
  assert.strictEqual(ketorolaco.totalConsumed, 2);
  assert.strictEqual(ceftriaxona.totalConsumed, 1);
});

// ----------------------------------------------------------------------------
// SUITE SECTION 4: PILLAR R4 (PHARMACY LOTS, EXPIRATIONS & DISPATCH GUARD)
// ----------------------------------------------------------------------------
console.log(`\n${colors.bright}${colors.blue}--- PILLAR R4: PHARMACY LOTS & DISPATCH GUARD ---${colors.reset}`);

it('R4-E2E-09: Expiration Window Boundaries (0, 15, 90, 180 Days)', () => {
  const now = new Date('2026-09-18T12:00:00Z');

  // Day 0 (today) -> Expired
  const statusToday = evaluateLotStatus('2026-09-18', now);
  assert.strictEqual(statusToday.isExpired, true);
  assert.strictEqual(statusToday.statusLabel, 'Expired');

  // Day 15 -> Near Expiration (Explicit AC R4)
  const status15 = evaluateLotStatus('2026-10-03', now);
  assert.strictEqual(status15.isNearExpiration, true);
  assert.strictEqual(status15.statusLabel, 'Near Expiration');

  // Day 45 -> Expiring Soon (3 months)
  const status45 = evaluateLotStatus('2026-11-02', now);
  assert.strictEqual(status45.isExpiringSoon, true);
  assert.strictEqual(status45.isNearExpiration, false);
  assert.strictEqual(status45.statusLabel, 'Expiring Soon');

  // Day 180 -> Valid
  const status180 = evaluateLotStatus('2027-03-17', now);
  assert.strictEqual(status180.isExpired, false);
  assert.strictEqual(status180.isNearExpiration, false);
  assert.strictEqual(status180.isExpiringSoon, false);
  assert.strictEqual(status180.statusLabel, 'Valid');
});

it('R4-E2E-10: Strict Dispatch Blocking Matrix (Roles & Admin Overrides)', () => {
  const expiredMed = {
    id: 'med-exp',
    lote: 'LOT-9988',
    medicamento: 'Epinefrina 1mg',
    stock: 10,
    fechaCaducidad: '2026-08-01', // Expired
  };

  // 1. Nurse cannot dispatch expired medication
  const nurseDispatch = validateMedicationDispatch(expiredMed, 1, { userRole: 'enfermeria' });
  assert.strictEqual(nurseDispatch.canDispatch, false);
  assert.ok(nurseDispatch.reason.includes('BLOCKED'));

  // 2. Physician cannot dispatch expired medication without admin override
  const doctorDispatch = validateMedicationDispatch(expiredMed, 1, { userRole: 'medico' });
  assert.strictEqual(doctorDispatch.canDispatch, false);

  // 3. Admin override flag permits controlled dispatch
  const overrideDispatch = validateMedicationDispatch(expiredMed, 1, { adminOverride: true });
  assert.strictEqual(overrideDispatch.canDispatch, true);
  assert.strictEqual(overrideDispatch.adminOverrideApplied, true);

  // 4. Hospital Administrator role permits controlled dispatch
  const adminRoleDispatch = validateMedicationDispatch(expiredMed, 1, { userRole: 'administradora' });
  assert.strictEqual(adminRoleDispatch.canDispatch, true);

  // 5. Medical Director role permits controlled dispatch
  const directorDispatch = validateMedicationDispatch(expiredMed, 1, { userRole: 'director' });
  assert.strictEqual(directorDispatch.canDispatch, true);
});

console.log('\n══════════════════════════════════════════════════════════════════════');
console.log(`  E2E SUITE RESULTS: ${suitePassed}/${suiteTotal} TESTS PASSED`);
if (suiteFailed > 0) {
  console.log(`  ${colors.red}FAILED: ${suiteFailed} tests failed${colors.reset}`);
} else {
  console.log(`  ${colors.green}SUCCESS: All adversarial and boundary conditions satisfied!${colors.reset}`);
}
console.log('══════════════════════════════════════════════════════════════════════\n');

process.exit(suiteFailed === 0 ? 0 : 1);
