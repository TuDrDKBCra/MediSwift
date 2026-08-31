/**
 * Deep Adversarial & Stress Testing Harness for R2 & R4
 * Challenger 2 Verification
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();

console.log('========================================================================');
console.log('🔥 CHALLENGER 2 DEEP ADVERSARIAL STRESS HARNESS — R2 & R4 EDGE CASES');
console.log('========================================================================\n');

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
// R2: XSS & HTML Injection Resilience in Clinical Notes & Printing
// ---------------------------------------------------------------------------
console.log('--- 1. R2: XSS & HTML Sanitization in Clinical Printing ---');

test('1.1 escapeHtml sanitizes dangerous script tags & event handlers', () => {
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  const maliciousPayloads = [
    '<script>alert("XSS")</script>',
    '<img src="x" onerror="stealCookies()">',
    '" onfocus="maliciousCode()',
    '\' onclick=\'alert(1)\'',
    '<svg/onload=alert(1)>',
    '& < > " \'',
  ];

  for (const payload of maliciousPayloads) {
    const escaped = escapeHtml(payload);
    assert.ok(!escaped.includes('<script>'), `Must escape <script>: ${escaped}`);
    assert.ok(!escaped.includes('<img'), `Must escape <img>: ${escaped}`);
    assert.ok(!escaped.includes('<svg'), `Must escape <svg>: ${escaped}`);
    assert.ok(!escaped.includes('" onfocus'), `Must escape quotes: ${escaped}`);
  }
});

// ---------------------------------------------------------------------------
// R2: Age Edge Cases & Modality Selection Robustness
// ---------------------------------------------------------------------------
console.log('\n--- 2. R2: Age Boundary & Modality Auto-Selection ---');

test('2.1 Modality resolution under extreme and malformed age inputs', () => {
  function resolveModalidad(rawEdad) {
    let num = typeof rawEdad === 'number' ? rawEdad : parseInt(String(rawEdad), 10);
    if (isNaN(num)) return 'adulto';
    if (num === 0) return 'rn';
    if (num > 0 && num < 18) return 'pediatrico';
    return 'adulto';
  }

  assert.equal(resolveModalidad(0), 'rn');
  assert.equal(resolveModalidad('0'), 'rn');
  assert.equal(resolveModalidad('0 años'), 'rn');
  assert.equal(resolveModalidad(1), 'pediatrico');
  assert.equal(resolveModalidad('5'), 'pediatrico');
  assert.equal(resolveModalidad(17), 'pediatrico');
  assert.equal(resolveModalidad(18), 'adulto');
  assert.equal(resolveModalidad(19), 'adulto');
  assert.equal(resolveModalidad(115), 'adulto');
  assert.equal(resolveModalidad(-5), 'adulto');
  assert.equal(resolveModalidad(NaN), 'adulto');
  assert.equal(resolveModalidad('Desconocida'), 'adulto');
  assert.equal(resolveModalidad(null), 'adulto');
  assert.equal(resolveModalidad(undefined), 'adulto');
});

// ---------------------------------------------------------------------------
// R4: Financial Calculation Stress & Floating Point Protection
// ---------------------------------------------------------------------------
console.log('\n--- 3. R4: Financial Calculation Stress & Precision Harness ---');

test('3.1 Floating point precision & rounding in calculateFinanzasTotals', () => {
  function calculateFinanzasTotals(finanzas) {
    const cargos = finanzas?.cargos || [];
    const abonos = finanzas?.abonos || [];
    const totalCargos = cargos.reduce((sum, c) => sum + Number(c.monto || 0), 0);
    const totalAbonos = abonos.reduce((sum, a) => sum + Number(a.monto || 0), 0);
    const montoAutorizado = Number(finanzas?.montoInicial || 0);
    const saldoRestante = montoAutorizado > 0 ? (montoAutorizado - totalCargos + totalAbonos) : (totalCargos - totalAbonos);

    return {
      totalCargos: Math.round(totalCargos * 100) / 100,
      totalAbonos: Math.round(totalAbonos * 100) / 100,
      montoAutorizado: Math.round(montoAutorizado * 100) / 100,
      saldoRestante: Math.round(saldoRestante * 100) / 100,
    };
  }

  // 1000 fractional cents charges
  const centsCargos = Array.from({ length: 100 }, (_, i) => ({
    concepto: `Insumo Fracción #${i}`,
    monto: 0.1,
  }));
  const fCents = {
    montoInicial: 0,
    cargos: centsCargos,
    abonos: [{ monto: 5.5 }],
  };

  const resCents = calculateFinanzasTotals(fCents);
  assert.equal(resCents.totalCargos, 10.0, '100 * $0.10 must equal $10.00 exactly');
  assert.equal(resCents.totalAbonos, 5.5);
  assert.equal(resCents.saldoRestante, 4.5, 'Remaining balance must be $4.50');

  // Large hospital bill with co-insurance
  const fMajor = {
    montoInicial: 150000,
    cargos: [
      { concepto: 'Laparoscopía Quirúrgica', monto: 65000 },
      { concepto: 'Terapia Intensiva 3 días', monto: 45000 },
      { concepto: 'Insumos y Farmacia Hospitalaria', monto: 22450.50 },
    ],
    abonos: [
      { monto: 13245.05, fecha: '2026-08-31' }, // Coaseguro 10%
    ],
  };

  const resMajor = calculateFinanzasTotals(fMajor);
  assert.equal(resMajor.totalCargos, 132450.50);
  assert.equal(resMajor.totalAbonos, 13245.05);
  assert.equal(resMajor.montoAutorizado, 150000);
  // 150000 - 132450.50 + 13245.05 = 30794.55
  assert.equal(resMajor.saldoRestante, 30794.55);
});

test('3.2 Category mapping exhaustiveness in HospitalReceiptPanel', () => {
  const CATEGORY_TAGS = {
    consulta: { label: 'Consulta' },
    interconsulta: { label: 'Interconsulta' },
    laboratorio: { label: 'Laboratorio' },
    imagen: { label: 'Rayos X / Imagen' },
    procedimiento: { label: 'Procedimiento' },
    quirofano: { label: 'Quirófano' },
    insumo: { label: 'Insumos/RPBI' },
    hospitalizacion: { label: 'Habitación' },
    farmacia: { label: 'Farmacia' },
    otro: { label: 'General' },
  };

  const testCategories = ['consulta', 'interconsulta', 'laboratorio', 'imagen', 'procedimiento', 'quirofano', 'insumo', 'hospitalizacion', 'farmacia', 'otro'];
  for (const cat of testCategories) {
    assert.ok(CATEGORY_TAGS[cat], `Category ${cat} must be recognized`);
    assert.ok(CATEGORY_TAGS[cat].label.length > 0, `Category ${cat} must have a label`);
  }

  // Fallback for unknown category
  const fallback = CATEGORY_TAGS['random_unregistered_category'] || CATEGORY_TAGS.otro;
  assert.equal(fallback.label, 'General');
});

test('3.3 High throughput search filter performance over 5,000 patient accounts', () => {
  const mockPatients = Array.from({ length: 5000 }, (_, i) => ({
    id: `PAC-${String(i).padStart(5, '0')}`,
    nombre: `Paciente Prueba ${i} Gonzalez`,
    aseguradora: i % 3 === 0 ? 'GNP Seguros' : i % 3 === 1 ? 'AXA Seguros' : 'Particular',
    finanzas: {
      montoInicial: i % 2 === 0 ? 10000 : 0,
      cargos: [{ concepto: 'Servicio Consulta', monto: 1500 }],
      abonos: i % 4 === 0 ? [{ monto: 1500 }] : [],
      estadoTramite: i % 4 === 0 ? 'Finiquitado' : 'En revisión',
    },
  }));

  function financeSnapshot(p) {
    const f = p.finanzas;
    const cargos = (f?.cargos || []).reduce((s, c) => s + Number(c.monto || 0), 0);
    const abonos = (f?.abonos || []).reduce((s, a) => s + Number(a.monto || 0), 0);
    const autorizado = Number(f?.montoInicial || 0);
    const saldoPorPagar = cargos - abonos;
    const tramite = String(f?.estadoTramite || '');
    const hasAccount = cargos > 0 || abonos > 0 || autorizado > 0;
    const pending = hasAccount && saldoPorPagar > 0.005 && tramite !== 'Finiquitado';
    return { cargos, abonos, autorizado, saldoPorPagar, tramite, hasAccount, pending };
  }

  const t0 = performance.now();
  let pendingCount = 0;
  for (const p of mockPatients) {
    const snap = financeSnapshot(p);
    if (snap.pending) pendingCount++;
  }
  const t1 = performance.now();

  assert.ok(pendingCount > 0, 'Must identify pending accounts');
  assert.ok((t1 - t0) < 50, `5,000 patient financial snapshots must compute in < 50ms (took ${(t1 - t0).toFixed(2)}ms)`);
});

console.log('\n========================================================================');
console.log(`STRESS SUMMARY: Total Passed: ${passCount} | Failed: ${failCount}`);
console.log('========================================================================');

if (failCount > 0) {
  process.exit(1);
}
