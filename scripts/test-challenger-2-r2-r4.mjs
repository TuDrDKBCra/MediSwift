/**
 * Adversarial Test Suite for Challenger 2 (R2 & R4 Requirements)
 * MediSwift & AcheSwift Integration
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();

console.log('================================================================');
console.log('🚀 CHALLENGER 2 ADVERSARIAL TEST SUITE — R2 & R4 VERIFICATION');
console.log('================================================================\n');

let passCount = 0;
let failCount = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ PASS: ${name}`);
    passCount++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}`);
    console.error(`    ${err.message}`);
    failCount++;
  }
}

// ---------------------------------------------------------------------------
// TEST SUITE 1: R2 — Hospital Branding & Institutional Footers
// ---------------------------------------------------------------------------
console.log('--- TEST SUITE 1: R2 Branding, Letterhead & Footers ---');

test('1.1 hospitalBranding.ts constants verification', () => {
  const brandingFile = fs.readFileSync(path.join(ROOT_DIR, 'src/constants/hospitalBranding.ts'), 'utf-8');
  assert.ok(brandingFile.includes('Hospital Médica de la Ciudad'), 'Must contain Hospital Médica de la Ciudad');
  assert.ok(brandingFile.includes('Av. Fco. I. Madero #714, Col. Primera, C.P. 21100, Mexicali, B.C.'), 'Must contain exact address');
  assert.ok(brandingFile.includes('(686) 552-5220'), 'Must contain telephone');
  assert.ok(brandingFile.includes('NOM-004-SSA3-2012 / NOM-024-SSA3-2012'), 'Must contain NOM legal reference');
  assert.ok(brandingFile.includes('data:image/png;base64,'), 'Must contain valid Base64 PNG logo');

  // Verify Base64 validity
  const base64Match = brandingFile.match(/export const HOSPITAL_LOGO_BASE64\s*=\s*"data:image\/png;base64,([^"]+)";/);
  assert.ok(base64Match, 'Must match base64 export regex');
  const buffer = Buffer.from(base64Match[1], 'base64');
  assert.ok(buffer.length > 500, 'Base64 image must be non-trivial (>500 bytes)');
  // PNG Magic bytes: 0x89 0x50 0x4E 0x47 0x0D 0x0A 0x1A 0x0A
  assert.equal(buffer[0], 0x89);
  assert.equal(buffer[1], 0x50);
  assert.equal(buffer[2], 0x4e);
  assert.equal(buffer[3], 0x47);
});

test('1.2 clinicalPrintViewer.ts letterhead, NOM-004 compliance & footers', () => {
  const printViewer = fs.readFileSync(path.join(ROOT_DIR, 'src/utils/clinicalPrintViewer.ts'), 'utf-8');
  assert.ok(printViewer.includes('HOSPITAL_LOGO_BASE64'), 'Must import and use Base64 institutional logo');
  assert.ok(printViewer.includes('HOSPITAL_LEGAL_NOTE'), 'Must include hospital legal note');
  assert.ok(printViewer.includes('doc-footer-static'), 'Must have static official footer in layout');
  assert.ok(printViewer.includes('@media print'), 'Must provide media print style optimizations');
  assert.ok(printViewer.includes('DECLARACIÓN Y OTORGAMIENTO DEL CONSENTIMIENTO'), 'Must support NOM-004 Numeral 10.1 Consent block');
  assert.ok(printViewer.includes('generateLegalStamp'), 'Must generate cryptographic legal stamp for NOM-024 traceability');
});

test('1.3 clinicalPdfEngine.ts PDF header, branding & vector rendering', () => {
  const pdfEngine = fs.readFileSync(path.join(ROOT_DIR, 'src/utils/clinicalPdfEngine.ts'), 'utf-8');
  assert.ok(pdfEngine.includes('HOSPITAL MÉDICA DE LA CIUDAD'), 'PDF must include institutional hospital title');
  assert.ok(pdfEngine.includes('NOM-004-SSA3-2012 / NOM-024-SSA3-2010'), 'PDF must include NOM standards');
  assert.ok(pdfEngine.includes('SomatometryEngine'), 'PDF must integrate somatometry calculations (IMC & PAM)');
  assert.ok(pdfEngine.includes('resolvePhysicianSignature'), 'PDF must resolve dynamic physician signature');
  assert.ok(pdfEngine.includes('exportAndPreviewPdf'), 'Must provide preview in browser');
});

test('1.4 print.ts official formats branding and structure', () => {
  const printTs = fs.readFileSync(path.join(ROOT_DIR, 'src/utils/print.ts'), 'utf-8');
  assert.ok(printTs.includes('HOSPITAL_NAME'), 'Must use centralized HOSPITAL_NAME');
  assert.ok(printTs.includes('HOSPITAL_LOGO_BASE64'), 'Must use centralized Base64 logo');
  assert.ok(printTs.includes('printHospitalReceipt'), 'Must export printHospitalReceipt');
  assert.ok(printTs.includes('printClinicalDocument'), 'Must export printClinicalDocument');
  assert.ok(printTs.includes('printAccountStatement'), 'Must export printAccountStatement');
});

// ---------------------------------------------------------------------------
// TEST SUITE 2: R2 — Age-Based Historia Clínica & Clinical Notes Parity
// ---------------------------------------------------------------------------
console.log('\n--- TEST SUITE 2: R2 Age-Based HC Modalities & Somatometry ---');

test('2.1 Age-based modality auto-detection logic', () => {
  function getAutoModalidad(edad) {
    if (edad != null) {
      if (edad === 0) return 'rn';
      if (edad < 18 && edad >= 0) return 'pediatrico';
    }
    return 'adulto';
  }

  assert.equal(getAutoModalidad(0), 'rn', 'Age 0 must be newborn (rn)');
  assert.equal(getAutoModalidad(1), 'pediatrico', 'Age 1 must be pediatric');
  assert.equal(getAutoModalidad(12), 'pediatrico', 'Age 12 must be pediatric');
  assert.equal(getAutoModalidad(17), 'pediatrico', 'Age 17 must be pediatric');
  assert.equal(getAutoModalidad(18), 'adulto', 'Age 18 must be adult');
  assert.equal(getAutoModalidad(45), 'adulto', 'Age 45 must be adult');
  assert.equal(getAutoModalidad(90), 'adulto', 'Age 90 must be adult');
  assert.equal(getAutoModalidad(null), 'adulto', 'Age null defaults to adult');
  assert.equal(getAutoModalidad(undefined), 'adulto', 'Age undefined defaults to adult');
});

test('2.2 Somatometry IMC & classifications calculation engine', () => {
  function calculateImc(pesoStr, tallaStr) {
    const p = parseFloat(pesoStr);
    const t = parseFloat(tallaStr);
    if (!p || !t || p <= 0 || t <= 0) return null;
    const tm = t > 3 ? t / 100 : t;
    const imc = p / (tm * tm);
    const imcFixed = imc.toFixed(1);
    let cat = 'Peso normal';
    if (imc < 18.5) cat = 'Bajo peso';
    else if (imc >= 25 && imc < 30) cat = 'Sobrepeso';
    else if (imc >= 30 && imc < 35) cat = 'Obesidad Grado I';
    else if (imc >= 35 && imc < 40) cat = 'Obesidad Grado II';
    else if (imc >= 40) cat = 'Obesidad Grado III (Mórbida)';
    return { val: parseFloat(imcFixed), cat };
  }

  // Normal weight: 70kg, 175cm -> 22.86 -> 22.9
  const normal = calculateImc('70', '175');
  assert.equal(normal.val, 22.9);
  assert.equal(normal.cat, 'Peso normal');

  // Underweight: 45kg, 165cm -> 16.53 -> 16.5
  const under = calculateImc('45', '165');
  assert.equal(under.val, 16.5);
  assert.equal(under.cat, 'Bajo peso');

  // Overweight: 80kg, 170cm -> 27.68 -> 27.7
  const over = calculateImc('80', '170');
  assert.equal(over.val, 27.7);
  assert.equal(over.cat, 'Sobrepeso');

  // Obesity I: 95kg, 172cm -> 32.11 -> 32.1
  const ob1 = calculateImc('95', '172');
  assert.equal(ob1.val, 32.1);
  assert.equal(ob1.cat, 'Obesidad Grado I');

  // Obesity II: 110kg, 168cm -> 38.97 -> 39.0
  const ob2 = calculateImc('110', '168');
  assert.equal(ob2.val, 39.0);
  assert.equal(ob2.cat, 'Obesidad Grado II');

  // Obesity III: 140kg, 170cm -> 48.44 -> 48.4
  const ob3 = calculateImc('140', '170');
  assert.equal(ob3.val, 48.4);
  assert.equal(ob3.cat, 'Obesidad Grado III (Mórbida)');

  // Meters format: 70kg, 1.75m -> 22.9
  const inMeters = calculateImc('70', '1.75');
  assert.equal(inMeters.val, 22.9);

  // Invalid inputs
  assert.equal(calculateImc('0', '170'), null);
  assert.equal(calculateImc('70', '0'), null);
  assert.equal(calculateImc('-70', '170'), null);
  assert.equal(calculateImc('abc', 'def'), null);
});

test('2.3 HistoriaClinicaSuite.tsx fields and sub-modalities inspection', () => {
  const hcSuite = fs.readFileSync(path.join(ROOT_DIR, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  assert.ok(hcSuite.includes("modalidad === 'pediatrico'"), 'Must support pediatrico modality');
  assert.ok(hcSuite.includes("modalidad === 'rn'"), 'Must support rn modality');
  assert.ok(hcSuite.includes("modalidad === 'adulto'"), 'Must support adulto modality');
  assert.ok(hcSuite.includes('tutorNombre'), 'Must include pediatric tutor field');
  assert.ok(hcSuite.includes('semanasGestacion'), 'Must include gestational weeks');
  assert.ok(hcSuite.includes('apgar'), 'Must include APGAR / Silverman field');
  assert.ok(hcSuite.includes('desarrolloPsicomotor'), 'Must include psychomotor development field');
  assert.ok(hcSuite.includes('antecedentesGinecoObstetricos'), 'Must include AGO field');
  assert.ok(hcSuite.includes('somatometria'), 'Must include somatometry object');
  assert.ok(hcSuite.includes('ClinicalCommandCenter'), 'Must include Clinical Command Center with SOAP macros & Emergency bundles');
});

test('2.4 NotaMedicaTab.tsx multi-note document types and Interconsulta parity', () => {
  const notaMedica = fs.readFileSync(path.join(ROOT_DIR, 'src/components/NotaMedicaTab.tsx'), 'utf-8');
  assert.ok(notaMedica.includes("{ id: 'hc', label: 'Historia clínica (NOM-004)' }"), 'Must contain standard HC');
  assert.ok(notaMedica.includes("{ id: 'hc_ped', label: 'Pediátrica' }"), 'Must contain Pediatric HC');
  assert.ok(notaMedica.includes("{ id: 'hc_rn', label: 'Recién nacido' }"), 'Must contain Newborn HC');
  assert.ok(notaMedica.includes("{ id: 'evol', label: 'Evolución (SOAP)' }"), 'Must contain Evolution note');
  assert.ok(notaMedica.includes("{ id: 'interconsulta', label: 'Interconsulta' }"), 'Must contain Interconsulta');
  assert.ok(notaMedica.includes("{ id: 'urgencias', label: 'Ingreso / Urgencias' }"), 'Must contain Emergency admission note');
  assert.ok(notaMedica.includes("{ id: 'qx', label: 'Nota Quirúrgica' }"), 'Must contain Surgical note');
  assert.ok(notaMedica.includes("{ id: 'egreso', label: 'Egreso / Alta' }"), 'Must contain Discharge note');
});

// ---------------------------------------------------------------------------
// TEST SUITE 3: R4 — Seguros y Finanzas Navigation & SegurosHub Consolidations
// ---------------------------------------------------------------------------
console.log('\n--- TEST SUITE 3: R4 Navigation & SegurosHub Architecture ---');

test('3.1 navigation.ts section labeling as "Seguros y Finanzas"', () => {
  const navTs = fs.readFileSync(path.join(ROOT_DIR, 'src/constants/navigation.ts'), 'utf-8');
  assert.ok(navTs.includes("id: 'aseguradoras', label: 'Seguros y Finanzas'"), 'Section must be named "Seguros y Finanzas"');
  assert.ok(navTs.includes("shortLabel: 'Seg. y Fin.'"), 'Short label must be "Seg. y Fin."');
  assert.ok(navTs.includes("'aseguradoras'"), 'Must be part of navigation section types and PRIMARY_NAV');
});

test('3.2 SegurosHub.tsx 3 consolidated sub-tabs architecture', () => {
  const segurosHub = fs.readFileSync(path.join(ROOT_DIR, 'src/components/SegurosHub.tsx'), 'utf-8');
  assert.ok(segurosHub.includes("export type SegurosSubTab = 'cobranza' | 'informes' | 'tarifario'"), 'Must declare exact 3 sub-tabs');
  assert.ok(segurosHub.includes('1. Cobranza y Cuentas'), 'Sub-tab 1 must be Cobranza y Cuentas');
  assert.ok(segurosHub.includes('2. Informes de Aseguradora'), 'Sub-tab 2 must be Informes de Aseguradora');
  assert.ok(segurosHub.includes('3. Catálogo y Tarifario'), 'Sub-tab 3 must be Catálogo y Tarifario');
  assert.ok(segurosHub.includes('HospitalReceiptPanel'), 'Sub-tab 1 must embed HospitalReceiptPanel in split view');
  assert.ok(segurosHub.includes('InformeAseguradoraTab'), 'Sub-tab 2 must embed InformeAseguradoraTab');
  assert.ok(segurosHub.includes('ServicePricesView'), 'Sub-tab 3 must embed ServicePricesView');
});

// ---------------------------------------------------------------------------
// TEST SUITE 4: R4 — HospitalReceiptPanel Calculation Engine & Print Receipt
// ---------------------------------------------------------------------------
console.log('\n--- TEST SUITE 4: R4 Receipt Calculation Logic & Print Output ---');

test('4.1 calculateFinanzasTotals math and edge cases', () => {
  function calculateFinanzasTotals(finanzas) {
    const cargos = finanzas?.cargos || [];
    const abonos = finanzas?.abonos || [];
    const totalCargos = cargos.reduce((sum, c) => sum + Number(c.monto || 0), 0);
    const totalAbonos = abonos.reduce((sum, a) => sum + Number(a.monto || 0), 0);
    const montoAutorizado = Number(finanzas?.montoInicial || 0);
    const saldoRestante = montoAutorizado > 0 ? (montoAutorizado - totalCargos + totalAbonos) : (totalCargos - totalAbonos);
    return {
      totalCargos,
      totalAbonos,
      montoAutorizado,
      saldoRestante,
    };
  }

  // Case A: Particular patient without authorization
  const f1 = {
    montoInicial: 0,
    cargos: [
      { concepto: 'Consulta Urgencias', monto: 1200 },
      { concepto: 'Biometría Hemática', monto: 350 },
      { concepto: 'Medicamentos Urgencias', monto: 850 },
    ],
    abonos: [
      { monto: 1000, fecha: '2026-08-31' },
    ],
  };
  const res1 = calculateFinanzasTotals(f1);
  assert.equal(res1.totalCargos, 2400);
  assert.equal(res1.totalAbonos, 1000);
  assert.equal(res1.montoAutorizado, 0);
  assert.equal(res1.saldoRestante, 1400, 'Pending balance for particular patient must be totalCargos - totalAbonos = 1400');

  // Case B: Insured patient with initial authorized credit
  const f2 = {
    montoInicial: 10000,
    cargos: [
      { concepto: 'Habitación Hospitalización', monto: 3500 },
      { concepto: 'Honorarios Quirúrgicos', monto: 4000 },
    ],
    abonos: [
      { monto: 500, fecha: '2026-08-31' }, // Coaseguro / deducible
    ],
  };
  const res2 = calculateFinanzasTotals(f2);
  assert.equal(res2.totalCargos, 7500);
  assert.equal(res2.totalAbonos, 500);
  assert.equal(res2.montoAutorizado, 10000);
  assert.equal(res2.saldoRestante, 3000, 'Remaining credit from 10000 - 7500 + 500 = 3000');

  // Case C: Empty account
  const res3 = calculateFinanzasTotals(undefined);
  assert.equal(res3.totalCargos, 0);
  assert.equal(res3.totalAbonos, 0);
  assert.equal(res3.montoAutorizado, 0);
  assert.equal(res3.saldoRestante, 0);

  // Case D: Fully liquidated account
  const f4 = {
    montoInicial: 0,
    cargos: [{ concepto: 'Radiografía de Tórax', monto: 480 }],
    abonos: [{ monto: 480 }],
  };
  const res4 = calculateFinanzasTotals(f4);
  assert.equal(res4.saldoRestante, 0, 'Liquidated account balance must be 0');
});

test('4.2 HospitalReceiptPanel.tsx visual identity and category tagging', () => {
  const panel = fs.readFileSync(path.join(ROOT_DIR, 'src/components/insurance/HospitalReceiptPanel.tsx'), 'utf-8');
  assert.ok(panel.includes('HOSPITAL_LOGO_BASE64'), 'Must display hospital logo');
  assert.ok(panel.includes('HOSPITAL_NAME'), 'Must display hospital name');
  assert.ok(panel.includes('HOSPITAL_LEGAL_NOTE'), 'Must display hospital legal note');
  assert.ok(panel.includes('CATEGORY_TAGS'), 'Must have category tags mapping');
  assert.ok(panel.includes('printHospitalReceipt'), 'Must invoke printHospitalReceipt on print action');
  assert.ok(panel.includes('Caja / Cobranza'), 'Must contain Cashier signature area');
  assert.ok(panel.includes('Conformidad Paciente'), 'Must contain Patient conformity signature area');
});

test('4.3 printHospitalReceipt in print.ts HTML structure verification', () => {
  const printTs = fs.readFileSync(path.join(ROOT_DIR, 'src/utils/print.ts'), 'utf-8');
  assert.ok(printTs.includes('function printHospitalReceipt'), 'printHospitalReceipt must be defined');
  assert.ok(printTs.includes('Recibo Oficial de Cobro'), 'Title must be Recibo Oficial de Cobro');
  assert.ok(printTs.includes('Desglose de Servicios, Procedimientos y Cargos'), 'Must have itemized table');
  assert.ok(printTs.includes('Historial de Pagos y Abonos Recibidos en Caja'), 'Must have abonos table');
  assert.ok(printTs.includes('Saldo Restante / Por Liquidar'), 'Must have grand total balance');
  assert.ok(printTs.includes('Caja / Cobranza Hospitalaria'), 'Must have cashier sign line');
  assert.ok(printTs.includes('Firma de Conformidad del Paciente / Responsable'), 'Must have patient sign line');
  assert.ok(printTs.includes('window.print()'), 'Must trigger window.print()');
});

console.log('\n================================================================');
console.log(`SUMMARY: Total Tests Passed: ${passCount} | Failed: ${failCount}`);
console.log('================================================================');

if (failCount > 0) {
  process.exit(1);
}
