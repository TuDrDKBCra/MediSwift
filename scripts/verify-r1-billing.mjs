/**
 * MediSwift Hospital Information System (HIS)
 * Programmatic Verification Script: R1 — Billing, Accounts Receivable & CFDI 4.0 Sandbox
 *
 * Requirements:
 * - Sets up a claim in accounts receivable in 'Pending' state.
 * - Simulates CFDI fiscal invoice generation (XML & PDF).
 * - Verifies that the internal accounts receivable state is updated to 'Billed'.
 * - Asserts valid UUID, XML presence, and non-empty PDF bytes.
 * - Validates AR multi-insurer aggregation and aging analysis.
 * - Exits with code 0 on success.
 */

import assert from 'node:assert';
import {
  AccountsReceivableService,
  createClaimFromPatient,
  calculateAccountsReceivableSummary,
  transitionClaim,
} from '../src/services/billing/accountsReceivableService.ts';
import {
  CfdiMockService,
  escapeXml,
  numeroALetras,
  generateCfdiUuid,
  HOSPITAL_CFDI_EMISOR,
  PAC_CFDI_MOCK,
} from '../src/services/billing/cfdiMockService.ts';
import { CANONICAL_INSURERS } from '../src/types/billing.ts';

console.log('======================================================================');
console.log('       MEDISWIFT HIS — R1 BILLING & CFDI 4.0 VERIFICATION SUITE       ');
console.log('======================================================================\n');

let totalTests = 0;
let passedTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✔ PASS [TC-${totalTests.toString().padStart(2, '0')}] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✘ FAIL [TC-${totalTests.toString().padStart(2, '0')}] ${name}`);
    console.error('    Error:', err.message);
    if (err.stack) {
      console.error(err.stack);
    }
    process.exit(1);
  }
}

async function runAsyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`  ✔ PASS [TC-${totalTests.toString().padStart(2, '0')}] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✘ FAIL [TC-${totalTests.toString().padStart(2, '0')}] ${name}`);
    console.error('    Error:', err.message);
    if (err.stack) {
      console.error(err.stack);
    }
    process.exit(1);
  }
}

// Reset state
AccountsReceivableService.clear();

// ----------------------------------------------------------------------------
// TEST 1: Creation of Claim from Patient & Initial Accounts Receivable State
// ----------------------------------------------------------------------------
runTest('Creación de Siniestro desde Paciente y Estado Inicial "Pending" en AR', () => {
  const mockPatient = {
    id: 'PAC-2026-0091',
    nombre: 'Mario López Valenzuela',
    folioPrefijo: 'MDCXLS',
    folioNumero: '0091',
    fechaIngreso: '2026-09-15',
    aseguradora: 'Quálitas',
    poliza: 'POL-QUAL-8842',
    siniestro: 'SIN-2026-5510',
    prioridad: 'Amarillo',
    estado: 'Hospitalizado',
    edad: 42,
    finanzas: {
      montoInicial: 25000,
      numeroAutorizacion: 'AUT-Q-99120',
      estadoTramite: 'Autorizado',
      aplicaIva: true,
      ivaPorcentaje: 16,
      deducible: 3000,
      coaseguroPorcentaje: 10,
      topeCoaseguro: 5000,
      cargos: [
        {
          id: 'CRG-01',
          concepto: 'Atención médica integral en urgencias y hospitalización',
          monto: 8500,
          precioUnitario: 8500,
          cantidad: 1,
          categoria: 'quirofano',
        },
        {
          id: 'CRG-02',
          concepto: 'Biometría hemática completa y química sanguínea 6 elementos',
          monto: 1200,
          precioUnitario: 1200,
          cantidad: 1,
          categoria: 'laboratorio',
        },
        {
          id: 'CRG-03',
          concepto: 'Radiografía de tórax PA y lateral',
          monto: 800,
          precioUnitario: 800,
          cantidad: 1,
          categoria: 'imagen',
        },
      ],
      abonos: [
        { monto: 1000, fecha: '2026-09-15', concepto: 'Anticipo paciente' },
      ],
    },
  };

  const claim = createClaimFromPatient(mockPatient, { claimId: 'CLM-QUALITAS-001' });

  assert.strictEqual(claim.id, 'CLM-QUALITAS-001');
  assert.strictEqual(claim.patientId, 'PAC-2026-0091');
  assert.strictEqual(claim.patientFolio, 'MDCXLS-0091');
  assert.strictEqual(claim.insurerId, 'qualitas');
  assert.strictEqual(claim.insurerNombre, 'Quálitas');
  assert.strictEqual(claim.poliza, 'POL-QUAL-8842');
  assert.strictEqual(claim.siniestro, 'SIN-2026-5510');
  assert.strictEqual(claim.numeroAutorizacion, 'AUT-Q-99120');
  assert.strictEqual(claim.status, 'Pending', 'El estado inicial debe ser estrictamente "Pending"');

  // Verify financial totals
  assert.strictEqual(claim.subtotalBruto, 10500); // 8500 + 1200 + 800
  assert.strictEqual(claim.ivaTotal, 1680); // 10500 * 0.16
  assert.strictEqual(claim.totalNeto, 12180); // 10500 + 1680
  assert.strictEqual(claim.deducible, 3000);
  assert.strictEqual(claim.coaseguroMonto, 918); // (12180 - 3000) * 0.10 = 918
  assert.strictEqual(claim.cargoAseguradora, 8262); // 12180 - 3000 - 918 = 8262
  assert.strictEqual(claim.cargoPaciente, 3918); // 3000 + 918 = 3918

  // Register in central Accounts Receivable service
  AccountsReceivableService.registerClaim(claim);
  const arSummary = AccountsReceivableService.getSummary();

  assert.strictEqual(arSummary.totalClaims, 1);
  assert.strictEqual(arSummary.totalPendingAmount, 8262);
  assert.strictEqual(arSummary.totalBilledAmount, 0);
  assert.strictEqual(arSummary.byInsurer.qualitas.pendingCount, 1);
  assert.strictEqual(arSummary.byInsurer.qualitas.billedCount, 0);
});

// ----------------------------------------------------------------------------
// TEST 2: CFDI 4.0 Mock Sandbox Digital Stamping (XML & Vector PDF Generation)
// ----------------------------------------------------------------------------
await runAsyncTest('Generación Determinista de CFDI 4.0 XML y PDF Vectorial en Sandbox', async () => {
  const claim = AccountsReceivableService.getClaim('CLM-QUALITAS-001');
  assert.ok(claim, 'El reclamo debe existir en Cuentas por Cobrar');
  assert.strictEqual(claim.status, 'Pending');

  const invoiceResult = await CfdiMockService.stampInvoice({
    claim,
    serie: 'FAC',
    folio: '1001',
  });

  // 1. Assert result structure
  assert.strictEqual(invoiceResult.success, true);
  assert.strictEqual(invoiceResult.status, 'Stamped');
  assert.strictEqual(invoiceResult.serie, 'FAC');
  assert.strictEqual(invoiceResult.folio, '1001');

  // 2. Assert UUID v4 format: 8-4-4-4-12 hex characters
  const uuidRegex = /^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/i;
  assert.match(invoiceResult.uuid, uuidRegex, 'El UUID debe cumplir con la especificación RFC4122 v4');

  // 3. Assert CFDI 4.0 XML compliance
  const xml = invoiceResult.xml;
  assert.ok(xml.includes('Version="4.0"'), 'XML debe especificar Version="4.0"');
  assert.ok(xml.includes('xmlns:cfdi="http://www.sat.gob.mx/cfd/4"'), 'XML debe incluir namespace cfdi v4');
  assert.ok(xml.includes(`Rfc="${HOSPITAL_CFDI_EMISOR.rfc}"`), 'XML debe incluir RFC emisor del hospital');
  assert.ok(xml.includes(`Nombre="${HOSPITAL_CFDI_EMISOR.nombre}"`), 'XML debe incluir nombre oficial del emisor');
  assert.ok(xml.includes('RegimenFiscal="601"'), 'XML debe incluir régimen fiscal 601');
  assert.ok(xml.includes('Rfc="QSE931209T59"'), 'XML debe incluir RFC de Quálitas Seguros');
  assert.ok(xml.includes('DomicilioFiscalReceptor="14210"'), 'XML debe incluir CP fiscal del receptor');
  assert.ok(xml.includes('UsoCFDI="G03"'), 'XML debe incluir Uso CFDI G03');
  assert.ok(xml.includes('<tfd:TimbreFiscalDigital'), 'XML debe incluir complemento Timbre Fiscal Digital');
  assert.ok(xml.includes(`UUID="${invoiceResult.uuid}"`), 'XML debe contener el UUID estampado en el Timbre Fiscal Digital');
  assert.ok(xml.includes(`RfcProvCertif="${PAC_CFDI_MOCK.rfcProvCertif}"`), 'XML debe incluir el RFC del PAC');
  assert.ok(xml.includes('ClaveProdServ="85121600"'), 'XML debe incluir clave SAT para servicios médicos');
  assert.ok(xml.includes('ClaveProdServ="85121800"'), 'XML debe incluir clave SAT para laboratorio');
  assert.ok(xml.includes('ClaveProdServ="85121900"'), 'XML debe incluir clave SAT para imagenología');

  // 4. Assert Headless Vector PDF generation
  assert.ok(invoiceResult.pdfBytes instanceof Uint8Array, 'Los bytes de PDF deben ser una instancia de Uint8Array');
  assert.ok(invoiceResult.pdfBytes.length > 1000, `El PDF debe tener un peso adecuado (obtenido: ${invoiceResult.pdfBytes.length} bytes)`);

  // Check PDF signature header "%PDF-"
  const pdfHeader = Buffer.from(invoiceResult.pdfBytes.slice(0, 5)).toString('ascii');
  assert.strictEqual(pdfHeader, '%PDF-', 'El archivo generado debe comenzar con la cabecera estándar %PDF-');

  // 5. Assert SAT QR Code verification link
  assert.ok(invoiceResult.qrUrl.startsWith('https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?id='), 'Debe generar URL SAT oficial');
  assert.ok(invoiceResult.qrUrl.includes(invoiceResult.uuid), 'La URL del QR debe incluir el UUID');
});

// ----------------------------------------------------------------------------
// TEST 3: Programmatic Verification R1 — State Transition to 'Billed'
// ----------------------------------------------------------------------------
await runAsyncTest('Programmatic Verification (R1): Transición del Siniestro a "Billed"', async () => {
  const claim = AccountsReceivableService.getClaim('CLM-QUALITAS-001');
  assert.ok(claim);
  assert.strictEqual(claim.status, 'Pending');

  // Stamp invoice
  const invoiceResult = await CfdiMockService.stampInvoice({ claim });

  // Execute transition
  const billedClaim = CfdiMockService.transitionClaimToBilled(claim, invoiceResult);

  // Assert local object state
  assert.strictEqual(billedClaim.status, 'Billed', 'El estado del reclamo debe haber cambiado a "Billed"');
  assert.strictEqual(billedClaim.cfdiUuid, invoiceResult.uuid, 'El reclamo debe enlazar el UUID del CFDI');
  assert.strictEqual(billedClaim.cfdiFolio, invoiceResult.folio, 'El reclamo debe registrar el folio de la factura');
  assert.ok(billedClaim.billedAt, 'Debe registrarse la marca de tiempo de facturación');

  // Assert internal accounts receivable service repository state
  const repoClaim = AccountsReceivableService.getClaim('CLM-QUALITAS-001');
  assert.strictEqual(repoClaim.status, 'Billed', 'El repositorio de Cuentas por Cobrar debe reflejar el estado "Billed"');
  assert.strictEqual(repoClaim.cfdiUuid, invoiceResult.uuid);

  // Assert Accounts Receivable Summary reflects the migration from Pending to Billed
  const summary = AccountsReceivableService.getSummary();
  assert.strictEqual(summary.totalPendingAmount, 0, 'No debe haber saldo pendiente para este siniestro');
  assert.strictEqual(summary.totalBilledAmount, 8262, 'El monto debe haber transitado a totalBilledAmount');
  assert.strictEqual(summary.byInsurer.qualitas.pendingCount, 0);
  assert.strictEqual(summary.byInsurer.qualitas.billedCount, 1);
  assert.strictEqual(summary.byInsurer.qualitas.billedAmount, 8262);
});

// ----------------------------------------------------------------------------
// TEST 4: Accounts Receivable Multi-Insurer Aggregation & Aging Buckets
// ----------------------------------------------------------------------------
runTest('Agrupación Multiaseguradora y Cálculo de Aging Buckets (0-30, 31-60, 61-90, 90+)', () => {
  const now = new Date('2026-09-18T10:00:00Z');

  // Seed claims with varying dates across different insurers
  const seededClaims = [
    // Quálitas: 1 Billed (10 days old -> 0-30 bucket)
    {
      id: 'CLM-AGE-01',
      patientId: 'P1',
      patientFolio: 'MDC-01',
      patientNombre: 'Juan Perez',
      insurerId: 'qualitas',
      insurerNombre: 'Quálitas',
      poliza: 'POL-1',
      siniestro: 'SIN-1',
      numeroAutorizacion: 'AUT-1',
      fechaIngreso: '2026-09-08',
      montoAutorizadoCarta: 10000,
      subtotalBruto: 5000,
      descuentoTotal: 0,
      ivaTotal: 800,
      totalNeto: 5800,
      deducible: 0,
      coaseguroPorcentaje: 0,
      coaseguroMonto: 0,
      cargoAseguradora: 5800,
      cargoPaciente: 0,
      totalAbonosPaciente: 0,
      saldoPendientePaciente: 0,
      status: 'Billed',
      createdAt: '2026-09-08T10:00:00Z', // 10 days ago
      items: [],
    },
    // CHUBB: 1 Pending (45 days old -> 31-60 bucket)
    {
      id: 'CLM-AGE-02',
      patientId: 'P2',
      patientFolio: 'MDC-02',
      patientNombre: 'Maria Garcia',
      insurerId: 'chubb',
      insurerNombre: 'CHUBB',
      poliza: 'POL-2',
      siniestro: 'SIN-2',
      numeroAutorizacion: 'AUT-2',
      fechaIngreso: '2026-08-04',
      montoAutorizadoCarta: 20000,
      subtotalBruto: 12000,
      descuentoTotal: 0,
      ivaTotal: 0,
      totalNeto: 12000,
      deducible: 0,
      coaseguroPorcentaje: 0,
      coaseguroMonto: 0,
      cargoAseguradora: 12000,
      cargoPaciente: 0,
      totalAbonosPaciente: 0,
      saldoPendientePaciente: 0,
      status: 'Pending',
      createdAt: '2026-08-04T10:00:00Z', // 45 days ago
      items: [],
    },
    // GNP: 1 Pending (75 days old -> 61-90 bucket)
    {
      id: 'CLM-AGE-03',
      patientId: 'P3',
      patientFolio: 'MDC-03',
      patientNombre: 'Carlos Morales',
      insurerId: 'gnp',
      insurerNombre: 'GNP',
      poliza: 'POL-3',
      siniestro: 'SIN-3',
      numeroAutorizacion: 'AUT-3',
      fechaIngreso: '2026-07-05',
      montoAutorizadoCarta: 30000,
      subtotalBruto: 15000,
      descuentoTotal: 0,
      ivaTotal: 0,
      totalNeto: 15000,
      deducible: 0,
      coaseguroPorcentaje: 0,
      coaseguroMonto: 0,
      cargoAseguradora: 15000,
      cargoPaciente: 0,
      totalAbonosPaciente: 0,
      saldoPendientePaciente: 0,
      status: 'Pending',
      createdAt: '2026-07-05T10:00:00Z', // 75 days ago
      items: [],
    },
    // AXA: 1 Billed (120 days old -> over_90 bucket)
    {
      id: 'CLM-AGE-04',
      patientId: 'P4',
      patientFolio: 'MDC-04',
      patientNombre: 'Sofia Hernandez',
      insurerId: 'axa',
      insurerNombre: 'AXA',
      poliza: 'POL-4',
      siniestro: 'SIN-4',
      numeroAutorizacion: 'AUT-4',
      fechaIngreso: '2026-05-21',
      montoAutorizadoCarta: 40000,
      subtotalBruto: 22000,
      descuentoTotal: 0,
      ivaTotal: 0,
      totalNeto: 22000,
      deducible: 0,
      coaseguroPorcentaje: 0,
      coaseguroMonto: 0,
      cargoAseguradora: 22000,
      cargoPaciente: 0,
      totalAbonosPaciente: 0,
      saldoPendientePaciente: 0,
      status: 'Billed',
      createdAt: '2026-05-21T10:00:00Z', // 120 days ago
      items: [],
    },
    // Quálitas: 1 Paid (already settled, should not count towards active aging)
    {
      id: 'CLM-AGE-05',
      patientId: 'P5',
      patientFolio: 'MDC-05',
      patientNombre: 'Roberto Diaz',
      insurerId: 'qualitas',
      insurerNombre: 'Quálitas',
      poliza: 'POL-5',
      siniestro: 'SIN-5',
      numeroAutorizacion: 'AUT-5',
      fechaIngreso: '2026-06-01',
      montoAutorizadoCarta: 10000,
      subtotalBruto: 8000,
      descuentoTotal: 0,
      ivaTotal: 0,
      totalNeto: 8000,
      deducible: 0,
      coaseguroPorcentaje: 0,
      coaseguroMonto: 0,
      cargoAseguradora: 8000,
      cargoPaciente: 0,
      totalAbonosPaciente: 0,
      saldoPendientePaciente: 0,
      status: 'Paid',
      createdAt: '2026-06-01T10:00:00Z',
      items: [],
    },
  ];

  const summary = calculateAccountsReceivableSummary(seededClaims, now);

  assert.strictEqual(summary.totalClaims, 5);
  assert.strictEqual(summary.totalPendingAmount, 27000); // 12000 (CHUBB) + 15000 (GNP)
  assert.strictEqual(summary.totalBilledAmount, 27800); // 5800 (Qualitas) + 22000 (AXA)
  assert.strictEqual(summary.totalPaidAmount, 8000); // 8000 (Qualitas)

  // Verify aging distribution
  assert.strictEqual(summary.aging.current_0_30, 5800, '0-30 días debe contener $5,800');
  assert.strictEqual(summary.aging.days_31_60, 12000, '31-60 días debe contener $12,000');
  assert.strictEqual(summary.aging.days_61_90, 15000, '61-90 días debe contener $15,000');
  assert.strictEqual(summary.aging.over_90, 22000, '90+ días debe contener $22,000');
});

// ----------------------------------------------------------------------------
// TEST 5: State Machine Guard Rails and Invalid Transition Prevention
// ----------------------------------------------------------------------------
runTest('Validación Estricta de la Máquina de Estados de Siniestros (Guard Rails)', () => {
  const claim = {
    id: 'CLM-GUARD-01',
    patientId: 'P1',
    patientFolio: 'MDC-01',
    patientNombre: 'Prueba Guard',
    insurerId: 'qualitas',
    insurerNombre: 'Quálitas',
    poliza: 'P',
    siniestro: 'S',
    numeroAutorizacion: 'A',
    fechaIngreso: '2026-09-01',
    montoAutorizadoCarta: 1000,
    subtotalBruto: 1000,
    descuentoTotal: 0,
    ivaTotal: 0,
    totalNeto: 1000,
    deducible: 0,
    coaseguroPorcentaje: 0,
    coaseguroMonto: 0,
    cargoAseguradora: 1000,
    cargoPaciente: 0,
    totalAbonosPaciente: 0,
    saldoPendientePaciente: 0,
    status: 'Pending',
    createdAt: new Date().toISOString(),
    items: [],
  };

  // 1. Pending -> Paid directly is prohibited (must be Billed first)
  assert.throws(
    () => transitionClaim(claim, 'Paid'),
    /Transición inválida: No es posible pasar de 'Pending' a 'Paid'/,
    'Debe rechazar pasar directamente de Pending a Paid sin facturar',
  );

  // 2. Pending -> Billed is valid
  const billed = transitionClaim(claim, 'Billed', { cfdiUuid: generateCfdiUuid() });
  assert.strictEqual(billed.status, 'Billed');

  // 3. Billed -> Paid is valid
  const paid = transitionClaim(billed, 'Paid');
  assert.strictEqual(paid.status, 'Paid');

  // 4. Paid cannot be transitioned to Pending
  assert.throws(
    () => transitionClaim(paid, 'Pending'),
    /El siniestro ya se encuentra liquidado/,
    'Debe impedir reabrir un siniestro ya liquidado',
  );

  // 5. CfdiMockService.stampInvoice on non-pending claim throws error
  assert.rejects(
    async () => CfdiMockService.stampInvoice({ claim: paid }),
    /Su estado actual es 'Paid' \(se requiere 'Pending'\)/,
    'stampInvoice debe fallar si el estado no es Pending',
  );
});

// ----------------------------------------------------------------------------
// TEST 6: XML Escaping and Spanish Currency Words Verification
// ----------------------------------------------------------------------------
runTest('Sanitización XML de Caracteres Especiales y Conversión a Letras', () => {
  // XML Escaping
  const rawText = `Médica & Quirúrgica "La Ciudad" <Norte> 'B.C.'`;
  const escaped = escapeXml(rawText);
  assert.strictEqual(escaped, 'Médica &amp; Quirúrgica &quot;La Ciudad&quot; &lt;Norte&gt; &apos;B.C.&apos;');

  // Currency words
  const words1 = numeroALetras(17400);
  assert.ok(words1.includes('DIECISIETE MIL CUATROCIENTOS PESOS 00/100 M.N.'), `Obtenido: ${words1}`);

  const words2 = numeroALetras(1523.50);
  assert.ok(words2.includes('UN MIL QUINIENTOS VEINTITRES PESOS 50/100 M.N.'), `Obtenido: ${words2}`);
});

// ----------------------------------------------------------------------------
// TEST 7: CFDI Cancellation Protocol Simulation (SAT Motivos 01, 02, 03, 04)
// ----------------------------------------------------------------------------
await runAsyncTest('Simulación de Cancelación Fiscal de CFDI ante SAT con Motivo Oficial', async () => {
  const testUuid = generateCfdiUuid();
  const cancelResult = await CfdiMockService.cancelInvoice(testUuid, '02');

  assert.strictEqual(cancelResult.success, true);
  assert.strictEqual(cancelResult.uuid, testUuid);
  assert.strictEqual(cancelResult.motivo, '02');
  assert.ok(cancelResult.acuseXml.includes('<Motivo>02</Motivo>'));
  assert.ok(cancelResult.acuseXml.includes(testUuid));
});

console.log('\n======================================================================');
console.log(`  VERIFICATION COMPLETED: ${passedTests}/${totalTests} TESTS PASSED (100%)`);
console.log('  PROGRAMMATIC VERIFICATION (R1): SUCCESSFUL (EXIT CODE 0)');
console.log('======================================================================\n');
process.exit(0);
