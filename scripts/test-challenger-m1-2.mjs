/**
 * MediSwift HIS — Milestone 1 Adversarial Challenger Harness
 * Agent: challenger_m1_7_2
 *
 * Empirical stress testing of:
 * 1. Aging bucket boundaries (0, 30, 31, 60, 61, 90, 91 days + extreme bounds)
 * 2. Pure PDF buffer integrity (magic headers, %%EOF trailer, pdf-lib load, WinAnsi & Unicode stress)
 * 3. CFDI 4.0 XML schema compliance (SAT Anexo 20, namespaces, attributes, math consistency, escaping)
 * 4. High-concurrency stamping stress test (UUID collision resistance, parallel integrity, no state pollution)
 * 5. State machine boundary enforcement & rejection guarantees
 */

import assert from 'node:assert';
import { PDFDocument } from 'pdf-lib';
import {
  AccountsReceivableService,
  createClaimFromPatient,
  calculateAccountsReceivableSummary,
  transitionClaim,
  resolveSatClaveProdServ,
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
console.log('   CHALLENGER 2: EMPIRICAL STRESS HARNESS — MILESTONE 1 (BILLING)    ');
console.log('======================================================================\n');

let passCount = 0;
let failCount = 0;
const results = [];

function recordPass(suite, name, details = '') {
  passCount++;
  console.log(`  ✔ [PASS] [${suite}] ${name}${details ? ` -> ${details}` : ''}`);
  results.push({ suite, name, status: 'PASS', details });
}

function recordFail(suite, name, err) {
  failCount++;
  console.error(`  ✘ [FAIL] [${suite}] ${name}`);
  console.error(`    Error: ${err.message}`);
  results.push({ suite, name, status: 'FAIL', error: err.message });
}

// ============================================================================
// SUITE 1: AGING BUCKET BOUNDARY ACCURACY (0, 30, 31, 60, 61, 90, 91 DAYS)
// ============================================================================
console.log('--- SUITE 1: AGING BUCKET EXACT BOUNDARIES ---');

function runAgingBoundaryTests() {
  const suite = 'AGING_BOUNDARIES';
  const refDateStr = '2026-09-18T12:00:00.000Z';
  const refDate = new Date(refDateStr);
  const refTime = refDate.getTime();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  function makeBoundaryClaim(id, daysAgo, amount, status = 'Pending') {
    const claimTime = new Date(refTime - daysAgo * ONE_DAY_MS).toISOString();
    return {
      id: `CLM-AGE-${id}`,
      patientId: `PAC-AGE-${id}`,
      patientFolio: `FOL-${id}`,
      patientNombre: `Paciente Aging ${id}`,
      insurerId: 'gnp',
      insurerNombre: 'GNP Seguros',
      poliza: 'POL-GNP-001',
      siniestro: `SIN-AGE-${id}`,
      numeroAutorizacion: 'AUT-001',
      fechaIngreso: claimTime.split('T')[0],
      montoAutorizadoCarta: amount,
      subtotalBruto: amount,
      descuentoTotal: 0,
      ivaTotal: 0,
      totalNeto: amount,
      deducible: 0,
      coaseguroPorcentaje: 0,
      coaseguroMonto: 0,
      cargoAseguradora: amount,
      cargoPaciente: 0,
      totalAbonosPaciente: 0,
      saldoPendientePaciente: 0,
      status,
      createdAt: claimTime,
      items: [
        {
          id: `ITM-${id}`,
          concepto: 'Atención médica',
          categoria: 'consulta',
          claveProdServ: '85121500',
          claveUnidad: 'E48',
          cantidad: 1,
          precioUnitario: amount,
          descuento: 0,
          importe: amount,
          aplicaIva: false,
          ivaMonto: 0,
        },
      ],
    };
  }

  // Exact boundary matrix: [daysAgo, expectedBucket, amount]
  const boundaryCases = [
    { daysAgo: 0, expected: 'current_0_30', amount: 100, label: 'Boundary 0 days (exact creation at ref time)' },
    { daysAgo: 15, expected: 'current_0_30', amount: 150, label: 'Mid-bucket 15 days' },
    { daysAgo: 30, expected: 'current_0_30', amount: 200, label: 'Boundary 30 days (exact <= 30)' },
    { daysAgo: 31, expected: 'days_31_60', amount: 300, label: 'Boundary 31 days (exact transition to 31-60)' },
    { daysAgo: 45, expected: 'days_31_60', amount: 350, label: 'Mid-bucket 45 days' },
    { daysAgo: 60, expected: 'days_31_60', amount: 400, label: 'Boundary 60 days (exact <= 60)' },
    { daysAgo: 61, expected: 'days_61_90', amount: 500, label: 'Boundary 61 days (exact transition to 61-90)' },
    { daysAgo: 75, expected: 'days_61_90', amount: 550, label: 'Mid-bucket 75 days' },
    { daysAgo: 90, expected: 'days_61_90', amount: 600, label: 'Boundary 90 days (exact <= 90)' },
    { daysAgo: 91, expected: 'over_90', amount: 700, label: 'Boundary 91 days (exact transition to 90+)' },
    { daysAgo: 180, expected: 'over_90', amount: 800, label: 'Deep over 90 days (180 days)' },
    { daysAgo: 365, expected: 'over_90', amount: 900, label: 'Deep over 90 days (365 days)' },
  ];

  // Test 1.1: Individual isolation test for each boundary
  for (const tc of boundaryCases) {
    try {
      const singleClaim = makeBoundaryClaim(`ISO-${tc.daysAgo}`, tc.daysAgo, tc.amount, 'Pending');
      const summary = calculateAccountsReceivableSummary([singleClaim], refDate);

      assert.strictEqual(
        summary.aging[tc.expected],
        tc.amount,
        `Expected bucket ${tc.expected} to have ${tc.amount}, got ${summary.aging[tc.expected]}`,
      );

      // Verify other buckets are strictly 0
      const otherBuckets = Object.keys(summary.aging).filter((k) => k !== tc.expected);
      for (const ob of otherBuckets) {
        assert.strictEqual(
          summary.aging[ob],
          0,
          `Expected other bucket ${ob} to be 0, but was ${summary.aging[ob]}`,
        );
      }

      recordPass(suite, tc.label, `Bucket: ${tc.expected} = $${tc.amount}`);
    } catch (err) {
      recordFail(suite, tc.label, err);
    }
  }

  // Test 1.2: Cumulative composite portfolio containing all boundaries simultaneously
  try {
    const allBoundaryClaims = boundaryCases.map((tc, idx) =>
      makeBoundaryClaim(`ALL-${idx}`, tc.daysAgo, tc.amount, 'Pending'),
    );
    const summary = calculateAccountsReceivableSummary(allBoundaryClaims, refDate);

    const expectedCurrent0_30 = 100 + 150 + 200; // 450
    const expectedDays31_60 = 300 + 350 + 400;   // 1050
    const expectedDays61_90 = 500 + 550 + 600;   // 1650
    const expectedOver90 = 700 + 800 + 900;       // 2400

    assert.strictEqual(summary.aging.current_0_30, expectedCurrent0_30, 'current_0_30 sum mismatch');
    assert.strictEqual(summary.aging.days_31_60, expectedDays31_60, 'days_31_60 sum mismatch');
    assert.strictEqual(summary.aging.days_61_90, expectedDays61_90, 'days_61_90 sum mismatch');
    assert.strictEqual(summary.aging.over_90, expectedOver90, 'over_90 sum mismatch');

    const expectedTotalPending = expectedCurrent0_30 + expectedDays31_60 + expectedDays61_90 + expectedOver90;
    assert.strictEqual(summary.totalPendingAmount, expectedTotalPending, 'totalPendingAmount mismatch');

    recordPass(suite, 'Composite All-Boundary Portfolio Reconciliation', `Sum matches exactly $${expectedTotalPending}`);
  } catch (err) {
    recordFail(suite, 'Composite All-Boundary Portfolio Reconciliation', err);
  }

  // Test 1.3: Sub-second boundary precision (e.g. 30 days + 1 second vs 30 days - 1 second)
  try {
    const claim30DaysMinus1Sec = {
      ...makeBoundaryClaim('30D-MINUS', 30, 111, 'Pending'),
      createdAt: new Date(refTime - 30 * ONE_DAY_MS + 1000).toISOString(),
    };
    const claim30DaysPlus1Sec = {
      ...makeBoundaryClaim('30D-PLUS', 30, 222, 'Pending'),
      createdAt: new Date(refTime - (30 * ONE_DAY_MS + 1000)).toISOString(),
    };

    const sMinus = calculateAccountsReceivableSummary([claim30DaysMinus1Sec], refDate);
    assert.strictEqual(sMinus.aging.current_0_30, 111, '29d 23h 59m 59s should be in current_0_30');

    const sPlus = calculateAccountsReceivableSummary([claim30DaysPlus1Sec], refDate);
    assert.strictEqual(sPlus.aging.days_31_60, 222, '30d 00h 00m 01s should be in days_31_60');

    recordPass(suite, 'Sub-second Boundary Edge Test (30d ± 1s)', 'Correctly classifies 29d23h59s and 30d00h01s');
  } catch (err) {
    recordFail(suite, 'Sub-second Boundary Edge Test (30d ± 1s)', err);
  }

  // Test 1.4: Status isolation — 'Paid' and 'Rejected' claims MUST NOT enter aging buckets
  try {
    const pendingClaim = makeBoundaryClaim('ST-PEND', 40, 500, 'Pending');
    const billedClaim = makeBoundaryClaim('ST-BILL', 70, 600, 'Billed');
    const paidClaim = makeBoundaryClaim('ST-PAID', 80, 700, 'Paid');
    const rejectedClaim = makeBoundaryClaim('ST-REJ', 100, 800, 'Rejected');

    const summary = calculateAccountsReceivableSummary(
      [pendingClaim, billedClaim, paidClaim, rejectedClaim],
      refDate,
    );

    // Aging should only include pending ($500 in 31-60) and billed ($600 in 61-90)
    assert.strictEqual(summary.aging.days_31_60, 500, 'Pending claim must be in days_31_60');
    assert.strictEqual(summary.aging.days_61_90, 600, 'Billed claim must be in days_61_90');
    assert.strictEqual(summary.aging.current_0_30, 0, 'No claims in 0-30');
    assert.strictEqual(summary.aging.over_90, 0, 'Rejected claim must NOT be included in over_90');

    assert.strictEqual(summary.totalPendingAmount, 500);
    assert.strictEqual(summary.totalBilledAmount, 600);
    assert.strictEqual(summary.totalPaidAmount, 700);
    assert.strictEqual(summary.totalRejectedAmount, 800);

    recordPass(suite, 'Status Filter in Aging (Paid/Rejected Excluded)', 'Only Pending and Billed enter aging buckets');
  } catch (err) {
    recordFail(suite, 'Status Filter in Aging (Paid/Rejected Excluded)', err);
  }
}

// ============================================================================
// SUITE 2: PDF BUFFER INTEGRITY & BINARY STRUCTURE
// ============================================================================
console.log('\n--- SUITE 2: PDF BUFFER INTEGRITY & BINARY STRUCTURE ---');

async function runPdfIntegrityTests() {
  const suite = 'PDF_INTEGRITY';

  const mockPatient = {
    id: 'PAC-PDF-001',
    nombre: 'Sra. María Eugenia Peña-Nieto de León (Ñandú & Corazón)',
    folioPrefijo: 'MDCXLS',
    folioNumero: '9988',
    fechaIngreso: '2026-09-17',
    aseguradora: 'MetLife',
    poliza: 'MET-883921-X',
    siniestro: 'SIN-MET-9912',
    finanzas: {
      montoInicial: 35000,
      aplicaIva: true,
      ivaPorcentaje: 16,
      deducible: 2500,
      coaseguroPorcentaje: 10,
      cargos: [
        {
          id: 'CRG-P1',
          concepto: 'Colecistectomía laparoscópica con técnica mínimamente invasiva — Quím/Anestés',
          monto: 28000,
          precioUnitario: 28000,
          cantidad: 1,
          categoria: 'quirofano',
        },
        {
          id: 'CRG-P2',
          concepto: 'Cefalotina 1g I.V. solución inyectable c/frasco ámpula',
          monto: 1450,
          precioUnitario: 1450,
          cantidad: 2,
          categoria: 'farmacia',
        },
      ],
    },
  };

  const claim = createClaimFromPatient(mockPatient, { claimId: 'CLM-PDF-TEST' });

  // Test 2.1: Basic generation & Uint8Array assertion
  let result;
  try {
    result = await CfdiMockService.stampInvoice({ claim, serie: 'PDFTEST', folio: '77001' });

    assert.ok(result.pdfBytes, 'Result must contain pdfBytes');
    assert.ok(result.pdfBytes instanceof Uint8Array, 'pdfBytes must be instance of Uint8Array');
    assert.ok(result.pdfBytes.length > 5000, `PDF buffer length should be substantial (>5KB), got ${result.pdfBytes.length}`);

    recordPass(suite, 'Uint8Array Type and Buffer Size Verification', `Size: ${result.pdfBytes.length} bytes`);
  } catch (err) {
    recordFail(suite, 'Uint8Array Type and Buffer Size Verification', err);
    return;
  }

  // Test 2.2: PDF Binary Header Magic Bytes (%PDF-1.x)
  try {
    const bytes = result.pdfBytes;
    // Magic: %PDF- (0x25 0x50 0x44 0x46 0x2D)
    const headerStr = Buffer.from(bytes.slice(0, 8)).toString('ascii');
    assert.ok(headerStr.startsWith('%PDF-1.'), `PDF magic header must start with '%PDF-1.', got '${headerStr}'`);

    recordPass(suite, 'PDF Magic Header Integrity (%PDF-1.x)', `Header: ${headerStr.trim()}`);
  } catch (err) {
    recordFail(suite, 'PDF Magic Header Integrity (%PDF-1.x)', err);
  }

  // Test 2.3: PDF Trailer Integrity (%%EOF)
  try {
    const bytes = result.pdfBytes;
    // Trailer: %%EOF within last 64 bytes
    const tailStr = Buffer.from(bytes.slice(-64)).toString('ascii');
    assert.ok(tailStr.includes('%%EOF'), `PDF trailer must contain '%%EOF' in last 64 bytes. Tail: ${tailStr}`);

    recordPass(suite, 'PDF Trailer Integrity (%%EOF)', '%%EOF successfully detected in buffer tail');
  } catch (err) {
    recordFail(suite, 'PDF Trailer Integrity (%%EOF)', err);
  }

  // Test 2.4: pdf-lib Re-parsing & Structural Validation
  try {
    const loadedDoc = await PDFDocument.load(result.pdfBytes);
    const pages = loadedDoc.getPages();

    assert.strictEqual(pages.length, 1, 'PDF must contain exactly 1 page');
    const { width, height } = pages[0].getSize();
    assert.strictEqual(width, 612, 'Page width must be 612pt (Letter)');
    assert.strictEqual(height, 792, 'Page height must be 792pt (Letter)');

    recordPass(suite, 'pdf-lib Document Re-parse and Page Geometry', `Pages: ${pages.length}, Size: ${width}x${height}pt`);
  } catch (err) {
    recordFail(suite, 'pdf-lib Document Re-parse and Page Geometry', err);
  }

  // Test 2.5: Text and Metadata Stream Presence in Buffer
  try {
    const rawContent = Buffer.from(result.pdfBytes).toString('latin1');
    assert.ok(rawContent.includes('HOSPITAL'), 'PDF stream must contain HOSPITAL text');
    assert.ok(rawContent.includes('CFDI'), 'PDF stream must contain CFDI text');
    assert.ok(rawContent.includes(result.uuid), 'PDF stream should reference the UUID');

    recordPass(suite, 'PDF Content Stream Text Presence', `Contains hospital header and UUID ${result.uuid.substring(0, 8)}...`);
  } catch (err) {
    recordFail(suite, 'PDF Content Stream Text Presence', err);
  }

  // Test 2.6: Adversarial Character Encoding Stress (WinAnsi vs Unicode characters)
  try {
    const unicodePatient = {
      id: 'PAC-UNICODE-ADVERSARIAL',
      nombre: 'Dr. René Niño & Cía. © ® € ¥ 医療 病院 👨‍⚕️',
      folioPrefijo: 'MDCXLS',
      folioNumero: '9999',
      fechaIngreso: '2026-09-17',
      aseguradora: 'particular',
      poliza: 'POL-UNI-1',
      siniestro: 'SIN-UNI-1',
      finanzas: {
        montoInicial: 1000,
        cargos: [
          {
            id: 'C-UNI',
            concepto: 'Tratamiento especial: “Ángel” — 100% éxito • ¡Atención! / Corazón <3 & 50€',
            monto: 1000,
            precioUnitario: 1000,
            cantidad: 1,
            categoria: 'consulta',
          },
        ],
      },
    };

    const claimUni = createClaimFromPatient(unicodePatient, { claimId: 'CLM-UNI-TEST' });
    const stampedUni = await CfdiMockService.stampInvoice({ claim: claimUni });

    // Ensure it generated a valid, loadable PDF without throw
    const loadedUni = await PDFDocument.load(stampedUni.pdfBytes);
    assert.strictEqual(loadedUni.getPageCount(), 1);

    recordPass(suite, 'Adversarial Unicode & Diacritics pdf-lib Rendering', 'Sanitized WinAnsi gracefully without throwing font encoding error');
  } catch (err) {
    recordFail(suite, 'Adversarial Unicode & Diacritics pdf-lib Rendering', err);
  }
}

// ============================================================================
// SUITE 3: CFDI 4.0 XML SCHEMA COMPLIANCE (SAT ANEXO 20)
// ============================================================================
console.log('\n--- SUITE 3: CFDI 4.0 XML SCHEMA COMPLIANCE ---');

function runXmlSchemaTests() {
  const suite = 'CFDI_XML_SCHEMA';

  const mockClaim = {
    id: 'CLM-XML-001',
    patientId: 'PAC-XML-001',
    patientFolio: 'MDC-001',
    patientNombre: 'Juan Carlos Rodríguez & Pérez <Obregón>',
    insurerId: 'axxa', // Canonical key is axa
    insurerNombre: 'AXA Seguros',
    poliza: 'POL-AXA-77',
    siniestro: 'SIN-AXA-88',
    numeroAutorizacion: 'AUT-AXA-99',
    fechaIngreso: '2026-09-15',
    status: 'Pending',
    createdAt: '2026-09-15T10:00:00Z',
    items: [
      {
        id: 'ITM-01',
        concepto: 'Honorarios Quirúrgicos & Material de Curación "Especial"',
        categoria: 'quirofano',
        claveProdServ: '85121600',
        claveUnidad: 'E48',
        cantidad: 2,
        precioUnitario: 5000,
        descuento: 1000,
        importe: 9000, // 2 * 5000 - 1000
        aplicaIva: true,
        ivaMonto: 1440, // 9000 * 0.16
      },
      {
        id: 'ITM-02',
        concepto: 'Medicamento antibiótico exento',
        categoria: 'farmacia',
        claveProdServ: '51101500',
        claveUnidad: 'H87',
        cantidad: 3,
        precioUnitario: 400,
        descuento: 0,
        importe: 1200,
        aplicaIva: false,
        ivaMonto: 0,
      },
    ],
  };

  const xml = CfdiMockService.generateCfdiXml(
    { claim: mockClaim, serie: 'XMLTEST', folio: '1001' },
    {
      uuid: 'B9B25B3C-9A52-4F54-B1F7-00B291244301',
      serie: 'XMLTEST',
      folio: '1001',
      fechaTimbrado: '2026-09-18T12:00:00',
      selloEmisor: 'SELLO_EMISOR_MOCK_TEST_BASE64==',
      selloSat: 'SELLO_SAT_MOCK_TEST_BASE64==',
    },
  );

  // Test 3.1: XML Header & Version 4.0
  try {
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'Must begin with standard XML declaration');
    assert.ok(xml.includes('<cfdi:Comprobante'), 'Root element must be cfdi:Comprobante');
    assert.ok(xml.includes('Version="4.0"'), 'Version attribute must be strictly "4.0"');
    assert.ok(xml.includes('xmlns:cfdi="http://www.sat.gob.mx/cfd/4"'), 'Missing cfdi 4 namespace');
    assert.ok(xml.includes('xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"'), 'Missing xsi namespace');
    assert.ok(xml.includes('xsi:schemaLocation="http://www.sat.gob.mx/cfd/4 http://www.sat.gob.mx/sitio_internet/cfd/4/cfdv40.xsd"'), 'Missing schemaLocation');

    recordPass(suite, 'CFDI 4.0 Root Namespaces and Declaration', 'Valid XML declaration and Anexo 20 schema location');
  } catch (err) {
    recordFail(suite, 'CFDI 4.0 Root Namespaces and Declaration', err);
  }

  // Test 3.2: Math Totals Reconciliation in Root Attributes
  try {
    // items:
    // ITM-01: importe 9000, desc 1000, iva 1440
    // ITM-02: importe 1200, desc 0, iva 0
    // Subtotal: 9000 + 1200 = 10200.00
    // Descuento: 1000.00
    // Total IVA: 1440.00
    // Total: 10200 + 1440 = 11640.00 (or net)
    assert.ok(xml.includes('SubTotal="10200.00"'), 'SubTotal must equal 10200.00');
    assert.ok(xml.includes('Descuento="1000.00"'), 'Descuento must equal 1000.00');
    assert.ok(xml.includes('Total="11640.00"'), 'Total must equal 11640.00');
    assert.ok(xml.includes('Moneda="MXN"'), 'Moneda must be MXN');
    assert.ok(xml.includes('TipoDeComprobante="I"'), 'TipoDeComprobante must be I');
    assert.ok(xml.includes('Exportacion="01"'), 'Exportacion must be 01 (No aplica)');
    assert.ok(xml.includes('LugarExpedicion="21100"'), 'LugarExpedicion must match emitter CP');

    recordPass(suite, 'Root Totals & Fixed Attribute Fidelity', 'SubTotal=10200.00, Descuento=1000.00, Total=11640.00');
  } catch (err) {
    recordFail(suite, 'Root Totals & Fixed Attribute Fidelity', err);
  }

  // Test 3.3: Emisor and Receptor Structure
  try {
    assert.ok(xml.includes(`<cfdi:Emisor\n    Rfc="${HOSPITAL_CFDI_EMISOR.rfc}"`), 'Missing or malformed cfdi:Emisor Rfc');
    assert.ok(xml.includes(`RegimenFiscal="${HOSPITAL_CFDI_EMISOR.regimenFiscal}"`), 'Missing cfdi:Emisor RegimenFiscal');

    // Receptor checks (AXA)
    assert.ok(xml.includes('<cfdi:Receptor'), 'Missing cfdi:Receptor element');
    assert.ok(xml.includes('Rfc="AXA040109KN3"'), 'Receptor RFC must match canonical AXA RFC');
    assert.ok(xml.includes('DomicilioFiscalReceptor="03100"'), 'Receptor CP must match canonical AXA CP');
    assert.ok(xml.includes('RegimenFiscalReceptor="601"'), 'Receptor Regimen must match canonical AXA 601');
    assert.ok(xml.includes('UsoCFDI="G03"'), 'Receptor UsoCFDI must match canonical default G03');

    recordPass(suite, 'Emisor and Receptor Entity Validation', 'Valid Emitter and Receptor RFC, CP, RegimenFiscal, UsoCFDI');
  } catch (err) {
    recordFail(suite, 'Emisor and Receptor Entity Validation', err);
  }

  // Test 3.4: Conceptos and Impuestos Subtree
  try {
    assert.ok(xml.includes('<cfdi:Conceptos>'), 'Missing cfdi:Conceptos tag');
    assert.ok(xml.includes('ClaveProdServ="85121600"'), 'Concept 1 ClaveProdServ mismatch');
    assert.ok(xml.includes('ClaveUnidad="E48"'), 'Concept 1 ClaveUnidad mismatch');
    assert.ok(xml.includes('ObjetoImp="02"'), 'Concept 1 with IVA must have ObjetoImp="02"');
    assert.ok(xml.includes('ObjetoImp="01"'), 'Concept 2 exempt must have ObjetoImp="01"');

    // Taxes
    assert.ok(xml.includes('<cfdi:Impuestos TotalImpuestosTrasladados="1440.00">'), 'Root Impuestos must have TotalImpuestosTrasladados="1440.00"');
    assert.ok(xml.includes('Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="1440.00"'), 'Missing Traslado tag');

    recordPass(suite, 'Conceptos and Impuestos Subtree Fidelity', 'ObjetoImp 01/02 and Traslados 16% correctly articulated');
  } catch (err) {
    recordFail(suite, 'Conceptos and Impuestos Subtree Fidelity', err);
  }

  // Test 3.5: TimbreFiscalDigital Complemento v1.1
  try {
    assert.ok(xml.includes('<cfdi:Complemento>'), 'Missing cfdi:Complemento tag');
    assert.ok(xml.includes('<tfd:TimbreFiscalDigital'), 'Missing tfd:TimbreFiscalDigital');
    assert.ok(xml.includes('xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital"'), 'Missing tfd namespace');
    assert.ok(xml.includes('Version="1.1"'), 'TFD Version must be 1.1');
    assert.ok(xml.includes('UUID="B9B25B3C-9A52-4F54-B1F7-00B291244301"'), 'TFD UUID mismatch');
    assert.ok(xml.includes(`RfcProvCertif="${PAC_CFDI_MOCK.rfcProvCertif}"`), 'TFD RfcProvCertif mismatch');
    assert.ok(xml.includes(`NoCertificadoSAT="${PAC_CFDI_MOCK.noCertificadoSat}"`), 'TFD NoCertificadoSAT mismatch');

    recordPass(suite, 'TimbreFiscalDigital Complemento v1.1 Fidelity', 'PAC certificate and TFD attributes strictly present');
  } catch (err) {
    recordFail(suite, 'TimbreFiscalDigital Complemento v1.1 Fidelity', err);
  }

  // Test 3.6: Strict XML Special Characters Escaping
  try {
    // Check that patient name "Juan Carlos Rodríguez & Pérez <Obregón>" is escaped in Descripcion
    assert.ok(!xml.includes(' & '), 'Unescaped ampersand found in XML');
    assert.ok(!xml.includes(' <Obregón>'), 'Unescaped angle brackets found in XML');
    assert.ok(xml.includes('&amp;'), 'Ampersand was properly escaped to &amp;');
    assert.ok(xml.includes('&lt;Obregón&gt;'), 'Angle brackets were properly escaped to &lt; &gt;');
    assert.ok(xml.includes('&quot;Especial&quot;'), 'Quotes in concept were properly escaped to &quot;');

    recordPass(suite, 'XML Entity Escaping (&, <, >, ", \')', 'All dangerous XML characters safely escaped');
  } catch (err) {
    recordFail(suite, 'XML Entity Escaping (&, <, >, ", \')', err);
  }
}

// ============================================================================
// SUITE 4: CONCURRENCY, STATE POLLUTION & PARALLEL STAMPING STRESS
// ============================================================================
console.log('\n--- SUITE 4: CONCURRENCY & PARALLEL STAMPING STRESS ---');

async function runConcurrencyTests() {
  const suite = 'CONCURRENCY_STRESS';
  const PARALLEL_COUNT = 50;

  try {
    const claims = [];
    for (let i = 0; i < PARALLEL_COUNT; i++) {
      claims.push({
        id: `CLM-CONC-${i.toString().padStart(3, '0')}`,
        patientId: `PAC-C-${i}`,
        patientFolio: `FOL-${i}`,
        patientNombre: `Paciente Paralelo ${i}`,
        insurerId: i % 2 === 0 ? 'gnp' : 'metlife',
        insurerNombre: i % 2 === 0 ? 'GNP Seguros' : 'MetLife',
        poliza: `POL-C-${i}`,
        siniestro: `SIN-C-${i}`,
        numeroAutorizacion: `AUT-C-${i}`,
        fechaIngreso: '2026-09-17',
        status: 'Pending',
        createdAt: '2026-09-17T08:00:00Z',
        items: [
          {
            id: `ITM-C-${i}`,
            concepto: `Servicio médico de prueba simultánea ${i}`,
            categoria: 'laboratorio',
            claveProdServ: '85121800',
            claveUnidad: 'E48',
            cantidad: 1,
            precioUnitario: 1000 + i * 10,
            descuento: 0,
            importe: 1000 + i * 10,
            aplicaIva: true,
            ivaMonto: Number(((1000 + i * 10) * 0.16).toFixed(2)),
          },
        ],
      });
    }

    // Execute stamping in parallel
    const startMs = Date.now();
    const stampPromises = claims.map((c, idx) =>
      CfdiMockService.stampInvoice({ claim: c, serie: 'PAR', folio: `${2000 + idx}` }),
    );

    const results = await Promise.all(stampPromises);
    const durationMs = Date.now() - startMs;

    assert.strictEqual(results.length, PARALLEL_COUNT, `Expected ${PARALLEL_COUNT} results`);

    // Verify all UUIDs are unique (no collisions)
    const uuidSet = new Set();
    for (const res of results) {
      assert.ok(res.uuid, 'Result must contain UUID');
      assert.ok(!uuidSet.has(res.uuid), `UUID Collision detected: ${res.uuid}`);
      uuidSet.add(res.uuid);

      assert.ok(res.pdfBytes instanceof Uint8Array, 'pdfBytes must be Uint8Array');
      assert.ok(res.xml.includes(res.uuid), 'XML must contain matching UUID');
      assert.strictEqual(res.status, 'Stamped');
    }

    assert.strictEqual(uuidSet.size, PARALLEL_COUNT, 'All stamped UUIDs must be unique');

    // Verify all 50 generated PDFs can be parsed back concurrently
    const parsePromises = results.map((r) => PDFDocument.load(r.pdfBytes));
    const loadedDocs = await Promise.all(parsePromises);
    assert.strictEqual(loadedDocs.length, PARALLEL_COUNT);

    recordPass(
      suite,
      `${PARALLEL_COUNT} Parallel Invoices Stamped & Parsed`,
      `Completed in ${durationMs}ms (avg ${(durationMs / PARALLEL_COUNT).toFixed(1)}ms/inv), 0 UUID collisions`,
    );
  } catch (err) {
    recordFail(suite, `${PARALLEL_COUNT} Parallel Invoices Stamped & Parsed`, err);
  }
}

// ============================================================================
// SUITE 5: ADVERSARIAL STATE TRANSITION DEFENSES & GUARD RAILS
// ============================================================================
console.log('\n--- SUITE 5: STATE TRANSITION DEFENSES & GUARD RAILS ---');

function runGuardRailTests() {
  const suite = 'STATE_GUARD_RAILS';

  const baseClaim = {
    id: 'CLM-GUARD-01',
    patientId: 'PAC-G1',
    patientFolio: 'MDC-G1',
    patientNombre: 'Paciente Guard Rail',
    insurerId: 'particular',
    insurerNombre: 'Particular',
    status: 'Pending',
    createdAt: '2026-09-18T00:00:00Z',
    items: [{ id: '1', concepto: 'C', importe: 100 }],
  };

  // Test 5.1: Disallow direct transition from Pending to Paid (must go through Billed)
  try {
    assert.throws(
      () => transitionClaim(baseClaim, 'Paid'),
      /Transición inválida: No es posible pasar de 'Pending' a 'Paid'/,
    );
    recordPass(suite, 'Disallow Pending -> Paid directly', 'Throws expected guard rail error');
  } catch (err) {
    recordFail(suite, 'Disallow Pending -> Paid directly', err);
  }

  // Test 5.2: Disallow modifying Paid claims
  try {
    const paidClaim = { ...baseClaim, status: 'Paid' };
    assert.throws(
      () => transitionClaim(paidClaim, 'Billed'),
      /Transición inválida: El siniestro ya se encuentra liquidado/,
    );
    recordPass(suite, 'Immutability of Paid Claims', 'Throws expected immutability error');
  } catch (err) {
    recordFail(suite, 'Immutability of Paid Claims', err);
  }

  // Test 5.3: Disallow stamping claims that are already Billed
  try {
    const billedClaim = { ...baseClaim, status: 'Billed' };
    assert.rejects(
      async () => await CfdiMockService.stampInvoice({ claim: billedClaim }),
      /Su estado actual es 'Billed' \(se requiere 'Pending'\)/,
    );
    recordPass(suite, 'Disallow Stamping already Billed Claim', 'Throws expected prerequisite error');
  } catch (err) {
    recordFail(suite, 'Disallow Stamping already Billed Claim', err);
  }

  // Test 5.4: Disallow stamping claims with zero billable items
  try {
    const emptyItemsClaim = { ...baseClaim, status: 'Pending', items: [] };
    assert.rejects(
      async () => await CfdiMockService.stampInvoice({ claim: emptyItemsClaim }),
      /El reclamo no contiene conceptos facturables/,
    );
    recordPass(suite, 'Disallow Stamping Claim with Empty Items', 'Throws expected empty items error');
  } catch (err) {
    recordFail(suite, 'Disallow Stamping Claim with Empty Items', err);
  }

  // Test 5.5: CFDI Cancellation simulation validation
  try {
    assert.rejects(
      async () => await CfdiMockService.cancelInvoice('INVALID-UUID-SHORT'),
      /UUID inválido para cancelación fiscal/,
    );
    recordPass(suite, 'Reject Malformed UUID in Cancellation', 'Throws expected short UUID error');
  } catch (err) {
    recordFail(suite, 'Reject Malformed UUID in Cancellation', err);
  }
}

// ============================================================================
// SUITE 6: NUMERO A LETRAS & CURRENCY CONVERSION STRESS
// ============================================================================
console.log('\n--- SUITE 6: NUMERO A LETRAS STRESS ---');

function runNumeroALetrasTests() {
  const suite = 'NUMERO_A_LETRAS';

  const cases = [
    { num: 0, expected: 'CERO PESOS 00/100 M.N.' },
    { num: 1, expected: 'UN PESOS 00/100 M.N.' }, // Standard Spanish phrasing in Mexican CFDI
    { num: 100, expected: 'CIEN PESOS 00/100 M.N.' },
    { num: 101.50, expected: 'CIENTO UN PESOS 50/100 M.N.' },
    { num: 1000, expected: 'UN MIL PESOS 00/100 M.N.' },
    { num: 15420.75, expected: 'QUINCE MIL CUATROCIENTOS VEINTE PESOS 75/100 M.N.' },
    { num: 1000000, expected: 'UN MILLÓN PESOS 00/100 M.N.' },
    { num: 2500000.25, expected: 'DOS MILLONES QUINIENTOS MIL PESOS 25/100 M.N.' },
  ];

  for (const tc of cases) {
    try {
      const result = numeroALetras(tc.num);
      assert.strictEqual(result, tc.expected);
      recordPass(suite, `numeroALetras(${tc.num})`, result);
    } catch (err) {
      recordFail(suite, `numeroALetras(${tc.num})`, err);
    }
  }
}

// ============================================================================
// MAIN RUNNER
// ============================================================================
async function runAll() {
  console.log('Starting execution of Milestone 1 Challenger Harness...\n');
  const startTime = Date.now();

  runAgingBoundaryTests();
  await runPdfIntegrityTests();
  runXmlSchemaTests();
  await runConcurrencyTests();
  runGuardRailTests();
  runNumeroALetrasTests();

  const totalTime = Date.now() - startTime;
  console.log('\n======================================================================');
  console.log(`  HARNESS SUMMARY: ${passCount} PASSED, ${failCount} FAILED in ${totalTime}ms`);
  console.log(`  VERDICT: ${failCount === 0 ? 'CONFIRM' : 'REJECT'}`);
  console.log('======================================================================\n');

  if (failCount > 0) {
    process.exit(1);
  }
}

runAll();
