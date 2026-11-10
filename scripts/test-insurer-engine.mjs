// Pruebas del motor de aseguradoras (Hito A). Ejecutar: npx tsx scripts/test-insurer-engine.mjs
// Sin Firebase, sin red, sin producción: solo PDFs de public/pdfs y pacientes ficticios.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { GOLDEN_PATIENT, GOLDEN_PROFILE, SPARSE_PATIENT } from './fixtures/insurerGolden.ts';
import * as E from '../src/engine/insurance/index.ts';
import { buildCanonicalContext } from '../src/insurance/mediswiftContext.ts';
import { fillBuiltinInsurerPdf, fillLegacyBindings } from '../src/insurance/fillInsurerPdf.ts';
import {
  hasInsurerAutofillCapability,
  fillDynamicPdfTemplateBytes,
  findMatchingTemplatesForInsurer,
} from '../src/insurance/autofillCapabilities.ts';
import { QUALITAS_FIELD_MAP, CHUBB_FIELD_MAP } from '../src/utils/informeHcMap.ts';
import { findInsurerForPatient } from '../src/utils/insurerMatch.ts';
import { detectInsurerTemplate } from '../src/utils/pdfFormHelpers.ts';
import { isOnlyHistoriaClinicaInsurer } from '../src/constants/aseguradoras.ts';
import { formatReceptionDateTime, formatBirthDate, formatDateOrDash, parseFlexibleDate, parseReceptionInstant } from '../src/utils/datetime.ts';
import { buildDailyItinerary, NO_DATE_LABEL } from '../src/utils/dailyItinerary.ts';
import { renderToStaticMarkup } from 'react-dom/server';
import React, { createElement } from 'react';
globalThis.React = React; // tsx compila JSX clásico fuera del tsconfig de la app
import { DateValue } from '../src/components/ui/DateValue.tsx';
import { APP_SECTIONS, sectionAccessibleName } from '../src/constants/navigation.ts';
import { segurosShortcutsFor } from '../src/utils/segurosShortcuts.ts';
import { getAllowedSections, ROLE_LABELS } from '../src/constants/permissions.ts';
import { resolveSegurosPatient } from '../src/utils/segurosPatient.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pdf = (n) => new Uint8Array(fs.readFileSync(path.join(root, 'public/pdfs', n)));
const baseline = JSON.parse(fs.readFileSync(path.join(root, 'scripts/fixtures/insurer-baseline-v1.json'), 'utf8'));

let passed = 0;
const failures = [];
async function t(name, fn) {
  try { await fn(); passed += 1; console.log('  ✓', name); }
  catch (e) { failures.push(name); console.log('  ✗', name, '\n    ', e.message.split('\n').slice(0, 6).join('\n     ')); }
}

async function dump(bytes) {
  const doc = await PDFDocument.load(bytes);
  const out = {};
  for (const f of doc.getForm().getFields()) {
    const n = f.getName();
    if (f.constructor.name === 'PDFTextField') out[n] = f.getText() ?? '';
    else if (f.constructor.name === 'PDFCheckBox') out[n] = f.isChecked() ? '[x]' : '';
  }
  return out;
}
const NOW = Date.UTC(2026, 9, 2, 17, 0, 0);

console.log('\n[A1] Núcleo agnóstico y registro canónico');
await t('el núcleo no importa React/Firebase/tipos de la app', () => {
  const dir = path.join(root, 'src/engine/insurance');
  const dirNorm = dir.replace(/\\/g, '/');
  const files = [];
  (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? walk(path.join(d, f.name)) : files.push(path.join(d, f.name)); })(dir);
  const bad = [];
  for (const f of files) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/from\s+'([^']+)'/g)) {
      const spec = m[1];
      if (spec.startsWith('.') && !spec.startsWith('./') && !spec.startsWith('../') ) bad.push([f, spec]);
      const resolved = spec.startsWith('.') ? path.resolve(path.dirname(f), spec).replace(/\\/g, '/') : null;
      if (resolved && !resolved.startsWith(dirNorm) && !resolved.endsWith('constants/hcFieldCatalog.ts')) bad.push([path.relative(root, f), spec]);
      if (/^(react|firebase|firebase\/.*|react-dom)$/.test(spec)) bad.push([path.relative(root, f), spec]);
    }
  }
  assert.deepEqual(bad, []);
});
await t('registro: 189 claves hc.* activas (184 nativas + 5 ficha)', () => {
  const hc = E.listCanonicalFields().filter((f) => f.key.startsWith('hc.'));
  assert.equal(hc.length, 189);
});
await t('claves heredadas v1 conservan nombre (todas las de HcSourceKey)', async () => {
  const { HC_SOURCE_OPTIONS } = await import('../src/utils/informeHcMap.ts');
  const legacy = E.listCanonicalFields().filter((f) => f.legacy);
  const v1 = HC_SOURCE_OPTIONS.map((o) => o.key).filter(Boolean);
  assert.equal(legacy.length, v1.length);
  assert.deepEqual(v1.filter((k) => !E.isActiveKey(k)), []);
  for (const k of ['nombre', 'resumenMedico', 'fechaIngresoYyyy', 'marcaX', 'medicoCedula']) assert.ok(E.isActiveKey(k), k);
});
await t('datos de póliza en STANDBY: no aparecen, no se resuelven, no rompen', () => {
  assert.equal(E.STANDBY_POLICY_KEYS.length, 8);
  const active = new Set(E.listCanonicalFields().map((f) => f.key));
  for (const k of E.STANDBY_POLICY_KEYS) { assert.ok(!active.has(k)); assert.ok(E.isKnownKey(k)); assert.ok(!E.isActiveKey(k)); }
  const f = { id: 'x', pdfField: 'Text117', kind: 'text', source: { type: 'canonical', key: 'seguro.certificado' }, origin: 'manual' };
  const r = E.resolveField(f, { 'seguro.certificado': 'NO-DEBE-SALIR' });
  assert.equal(r.value, ''); assert.equal(r.inactiveKey, 'seguro.certificado');
  const g = E.resolveField({ ...f, source: { type: 'canonical', key: 'clave.inexistente' } }, {});
  assert.equal(g.value, '');
});
await t('extensión: activar una clave standby la hace visible sin rehacer nada', () => {
  assert.ok(E.setCanonicalStatus('seguro.vigencia_hasta', 'active'));
  assert.ok(E.listCanonicalFields().some((f) => f.key === 'seguro.vigencia_hasta'));
  assert.equal(E.resolveField({ id: 'v', kind: 'text', source: { type: 'canonical', key: 'seguro.vigencia_hasta' }, origin: 'manual' }, { 'seguro.vigencia_hasta': '31/12/2026' }).value, '31/12/2026');
  E.setCanonicalStatus('seguro.vigencia_hasta', 'standby');
  assert.ok(!E.isActiveKey('seguro.vigencia_hasta'));
});
await t('transforms: singleLine/truncate/dropPlaceholders/defaultIfEmpty', () => {
  assert.equal(E.applyTransforms('a\nb\n\nc', [{ op: 'singleLine' }]), 'a; b; c');
  assert.equal(E.applyTransforms('abcdefghij', [{ op: 'truncate', arg: 4 }]), 'abcd');
  assert.equal(E.applyTransforms('Pendiente de integrar', [{ op: 'dropPlaceholders' }]), '');
  assert.equal(E.applyTransforms('Pendiente de integrar.', [{ op: 'dropPlaceholders' }]), '');
  assert.equal(E.applyTransforms('Fractura', [{ op: 'dropPlaceholders' }]), 'Fractura');
  assert.equal(E.applyTransforms('', [{ op: 'defaultIfEmpty', arg: 'N/A' }]), 'N/A');
});
await t('concat y enumMap', () => {
  const ctx = { a: 'uno', b: '', c: 'dos', t: 'agudo' };
  const cc = { type: 'concat', sep: ' / ', parts: [{ type: 'canonical', key: 'a' }, { type: 'canonical', key: 'b' }, { type: 'canonical', key: 'c' }, { type: 'const', value: 'fin' }] };
  assert.equal(E.resolveSource(cc, ctx).value, 'uno / dos / fin');
  assert.equal(E.resolveSource({ type: 'enumMap', key: 't', map: { agudo: 'A' }, fallback: '?' }, ctx).value, 'A');
});

console.log('\n[A2] Catálogo único');
await t('ocho aseguradoras/convenios ordenados, listos: qualitas, chubb, particular y consultas-privadas', () => {
  assert.equal(E.INSURER_CATALOG.length, 8);
  assert.deepEqual(
    E.sortedCatalog().map((e) => e.id),
    ['qualitas', 'chubb', 'general-seguros', 'convenio-laser', 'convenio-farms', 'mapfre', 'particular', 'consultas-privadas'],
  );
  assert.deepEqual(E.sortedCatalog(true).map((e) => e.id), ['qualitas', 'chubb', 'particular', 'consultas-privadas']);
  assert.equal(E.INSURER_CATALOG.filter((e) => e.integrationStatus === 'listo').length, 4);
  assert.equal(E.findCatalogInsurer('QUÁLITAS')?.id, 'qualitas');
  assert.equal(E.findCatalogInsurer('CHUBB Seguros México')?.id, 'chubb');
  assert.equal(E.findCatalogInsurer('MAPFRE')?.id, 'mapfre');
  assert.equal(E.findCatalogInsurer('Quálitas Salud'), undefined);
  assert.equal(E.INSURER_CATALOG.find((e) => e.id === 'mapfre').integrationStatus, 'pendiente_de_integrar');
});

console.log('\n[A1/A4] Llenado de Quálitas y Chubb con el motor (igual o mejor que v1)');
const ctxGolden = buildCanonicalContext(GOLDEN_PATIENT, GOLDEN_PROFILE);
const qGold = await dump(await fillBuiltinInsurerPdf('qualitas', pdf('qualitas_informe.pdf'), GOLDEN_PATIENT, GOLDEN_PROFILE));
const cGold = await dump(await fillBuiltinInsurerPdf('chubb', pdf('chubb_informe.pdf'), GOLDEN_PATIENT, GOLDEN_PROFILE));
const qSparse = await dump(await fillBuiltinInsurerPdf('qualitas', pdf('qualitas_informe.pdf'), SPARSE_PATIENT, GOLDEN_PROFILE));
const cSparse = await dump(await fillBuiltinInsurerPdf('chubb', pdf('chubb_informe.pdf'), SPARSE_PATIENT, GOLDEN_PROFILE));

await t('Quálitas: cajas de identificadores en su lugar (reporte/siniestro/póliza/inciso)', () => {
  assert.equal(qGold.Text113, 'REP-445566'); assert.equal(qGold.Text114, 'SIN-2026-0099');
  assert.equal(qGold.Text115, 'POL-778899'); assert.equal(qGold.Text116, '001');
});
await t('Quálitas: fechas ocurrido / emisión / atención (no nacimiento)', () => {
  assert.deepEqual([qGold.Text121, qGold.Text122, qGold.Text123], ['28', '09', '2026']);
  const t0 = new Date(); const dd = String(t0.getDate()).padStart(2, '0'); const mm = String(t0.getMonth() + 1).padStart(2, '0');
  assert.deepEqual([qGold.Text124, qGold.Text125, qGold.Text126], [dd, mm, String(t0.getFullYear())]);
  assert.deepEqual([qGold.Text127, qGold.Text128, qGold.Text129], ['28', '09', '2026']);
});
await t('Quálitas: cinemática y plan marcan según el dato, y 142/143 quedan apagadas', () => {
  assert.equal(qGold.Text132, 'X');
  for (const k of ['Text133', 'Text134', 'Text135', 'Text136', 'Text137']) assert.equal(qGold[k], '');
  assert.equal(qGold.Text141, 'X'); assert.equal(qGold.Text142, ''); assert.equal(qGold.Text143, '');
  assert.equal(qGold.Text119, ''); assert.equal(qGold.Text120, 'X');
});
await t('Quálitas: Text139 = resumen narrativo AcheSwift (signos vitales una vez); Text138 = resumen APP (solo positivos o "Negado")', () => {
  const n = (qGold.Text139.match(/signos vitales/gi) || []).length;
  assert.equal(n, 1, 'signos vitales una sola vez');
  assert.ok(qGold.Text139.includes('Dolor en hombro derecho posterior a colisión'));
  assert.equal(qGold.Text138, 'Negado');
  assert.ok(!qGold.Text138.includes('Madre con hipertensión'));
  assert.ok(qGold.Text145.includes('Naproxeno'));
});
await t('Quálitas: paciente con huecos NO hereda X ni fechas de muestra de la plantilla', () => {
  assert.equal(qSparse.Text132, ''); assert.equal(qSparse.Text141, '');
  assert.equal(qSparse.Text122, ''); assert.equal(qSparse.Text123, ''); // "06"/"26" de la plantilla
  assert.equal(qSparse.Text127, '01'); // atención = ingreso
  assert.equal(qSparse.Text117, 'Juan Soto');
});
await t('Chubb: apellidos/nombres separados (v1 duplicaba el nombre completo) y Firma_Paciente en blanco', () => {
  assert.equal(cGold.Apellidos_Paciente, 'de la Cruz Pérez López');
  assert.equal(cGold.Nombres_Paciente, 'María Fernanda');
  assert.equal(cGold.Sexo_F, '[x]');
  assert.equal(cGold.Sexo_M, '');
  assert.equal(cGold.Firma_Paciente, '');
});
await t('Chubb: gineco ≠ heredofamiliares; perinatales vacío en adulto; causa accidente y año 4 dígitos', () => {
  assert.equal(cGold.Antecedentes_Gineco_Obstetricos, 'G:1 P:1 C:0 A:0');
  assert.equal(cGold.Antecedentes_Perinatales || '', '');
  assert.equal(cGold.Causa_Accidente, '[x]');
  assert.equal(cGold.Causa_Enfermedad, '');
  assert.equal(cGold.Causa_Embarazo, '');
  assert.equal(cGold.Inicio_Sintomas_Anio, '2026');
  assert.deepEqual([cGold.Inicio_Sintomas_Dia, cGold.Inicio_Sintomas_Mes], ['28', '09']);
  assert.deepEqual([cGold.Dx_Dia, cGold.Dx_Mes, cGold.Dx_Anio], ['28', '09', '2026']);
});
await t('Chubb: signos y síntomas incluye signos vitales + padecimiento + exploración', () => {
  const v = cGold.Signos_y_Sintomas;
  assert.ok(v.includes('Signos vitales: TA: 120/80') && v.includes('Refiere colisión') && v.includes('Exploración:'));
});
await t('Chubb: casillas 2026 se llenan (tipo, relacionado, referido, firma médico, tel/email y Lugar_y_Fecha sin coma inicial)', () => {
  assert.equal(cGold.Tipo_Agudo, '[x]'); assert.equal(cGold.Tipo_Cronico, '');
  assert.equal(cGold.Relacionado_No, '[x]'); assert.equal(cGold.Relacionado_Si, '');
  assert.equal(cGold.Referido_No, '[x]'); assert.equal(cGold.Referido_Si, ''); assert.equal(cGold.Referido_Cual, '');
  assert.equal(cGold.Firma_Medico, 'Dra. Prueba Ficticia');
  assert.equal(cGold.Medico_Telefono, '6860000000'); assert.equal(cGold.Medico_Email, 'prueba@example.invalid');
  assert.ok(!cGold.Lugar_y_Fecha.startsWith(','), `Lugar_y_Fecha no debe iniciar con coma: ${cGold.Lugar_y_Fecha}`);
});
await t('Chubb: tipo "crónico", relacionado "Sí" + cuál, causa explícita, ocupación y referido por otro médico', async () => {
  const p = structuredClone(GOLDEN_PATIENT);
  p.ocupacion = 'Ingeniera Civil';
  p.historiaClinicaNom004.siniestro.tipoPadecimiento = 'crónico';
  p.historiaClinicaNom004.siniestro.relacionadoOtro = 'Sí';
  p.historiaClinicaNom004.siniestro.relacionadoOtroCual = 'Contractura previa';
  p.historiaClinicaNom004.siniestro.causaAtencion = 'Enfermedad';
  p.historiaClinicaNom004.siniestro.referido = 'Dr. Gómez / Urgencias';
  const d = await dump(await fillBuiltinInsurerPdf('chubb', pdf('chubb_informe.pdf'), p, GOLDEN_PROFILE));
  assert.equal(d.Ocupacion, 'Ingeniera Civil');
  assert.equal(d.Causa_Enfermedad, '[x]'); assert.equal(d.Causa_Accidente, '');
  assert.equal(d.Referido_Si, '[x]'); assert.equal(d.Referido_No, ''); assert.equal(d.Referido_Cual, 'Dr. Gómez / Urgencias');
  assert.equal(d.Tipo_Agudo, ''); assert.equal(d.Tipo_Cronico, '[x]');
  assert.equal(d.Relacionado_Si, '[x]'); assert.equal(d.Relacionado_No, ''); assert.equal(d.Relacionado_Cual, 'Contractura previa');
});
await t('"Pendiente de integrar" (autollenado) no sale en el informe', async () => {
  const p = structuredClone(GOLDEN_PATIENT);
  p.diagnostico = 'Pendiente de integrar';
  p.historiaClinicaNom004.diagnostico = 'Pendiente de integrar';
  p.historiaClinicaNom004.codigoCie10 = '';
  const q = await dump(await fillBuiltinInsurerPdf('qualitas', pdf('qualitas_informe.pdf'), p, GOLDEN_PROFILE));
  const c = await dump(await fillBuiltinInsurerPdf('chubb', pdf('chubb_informe.pdf'), p, GOLDEN_PROFILE));
  assert.ok(!(q.Text140 || '').includes('Pendiente'));
  assert.ok(!(c.Diagnostico || '').includes('Pendiente'));
  assert.deepEqual([c.Dx_Dia, c.Dx_Mes, c.Dx_Anio], ['', '', '']);
});
await t('perinatales de pediatría (incluyendo Gesta y CPN) se llenan en Chubb', async () => {
  const p = structuredClone(GOLDEN_PATIENT); p.historiaClinicaNom004.pediatrico = { gesta: '2', cpn: '8', semanasGestacion: '39', tipoParto: 'Eutócico', apgar: '9/9' };
  const d = await dump(await fillBuiltinInsurerPdf('chubb', pdf('chubb_informe.pdf'), p, GOLDEN_PROFILE));
  assert.ok(d.Antecedentes_Perinatales.includes('Gesta: 2') && d.Antecedentes_Perinatales.includes('CPN: 8') && d.Antecedentes_Perinatales.includes('Semanas de gestación: 39'));
});
await t('cobertura: el motor llena ≥ los campos que llenaba v1 (salvo cambios intencionales)', () => {
  const intentionalDrop = new Set(['Text116' /*folio→inciso*/, 'Complicaciones' /*sin complicaciones reales ni pronóstico adverso*/]);
  for (const [label, now, base] of [['qualitas', qGold, baseline.golden.qualitas_map], ['chubb', cGold, baseline.golden.chubb_map]]) {
    const lost = Object.keys(base).filter((k) => base[k] && !now[k] && !intentionalDrop.has(k));
    // Chubb: 'Antecedentes_Perinatales' v1 traía heredofamiliares (error semántico), Tratamiento etc. siguen
    const allowed = new Set(['Antecedentes_Perinatales', 'Text141x']);
    const real = lost.filter((k) => !allowed.has(k));
    assert.deepEqual(real, [], `${label} perdió: ${real.join(', ')}`);
    const gained = Object.keys(now).filter((k) => now[k] && !base[k]);
    console.log(`     ${label}: v1 llenaba ${Object.values(base).filter(Boolean).length} casillas, motor ${Object.values(now).filter(Boolean).length} (+${gained.length}: ${gained.join(', ')})`);
  }
});
await t('migración sin pérdida: mapa v1 vía motor == fillMappedPdf v1 (salvo claves corregidas)', async () => {
  const q = await dump(await fillLegacyBindings(pdf('qualitas_informe.pdf'), QUALITAS_FIELD_MAP, GOLDEN_PATIENT, GOLDEN_PROFILE));
  const c = await dump(await fillLegacyBindings(pdf('chubb_informe.pdf'), CHUBB_FIELD_MAP, GOLDEN_PATIENT, GOLDEN_PROFILE));
  const diffsQ = Object.keys(q).filter((k) => q[k] !== baseline.golden.qualitas_map[k]);
  const diffsC = Object.keys(c).filter((k) => c[k] !== baseline.golden.chubb_map[k]);
  assert.deepEqual(diffsQ, ['Text139'], 'solo Text139 (de-duplicación de signos vitales)');
  assert.deepEqual(diffsC, [], 'Chubb idéntico');
});

console.log('\n[A3] Sugerencias por capas, IA opcional y privacidad');
const qDesc = await E.describeAcroFormFields(pdf('chubb_informe.pdf'));
const inputs = qDesc.map((f) => ({ id: f.name, pdfField: f.name, label: f.name, kind: f.kind, maxLen: f.maxLen }));
await t('reglas locales: ≥60 % de las casillas de Chubb 2026 con clave coincidente a la de fábrica', () => {
  const sug = E.suggestAllLocal(inputs);
  const GENERIC = /^$/;
  const builtin = new Map(E.CHUBB_INFORME_FIELDS.filter((f) => !GENERIC.test(f.pdfField)).map((f) => [f.pdfField, f.source.key]));
  let agree = 0; let hi = 0; let hiAgree = 0;
  for (const s of sug) {
    const exp = builtin.get(s.fieldId);
    if (!exp) continue;
    const EQ = { antecedentesPersonalesPatologicos: 'antecedentesPatologicosLinea', antecedentesPersonalesNoPatologicos: 'antecedentesNoPatologicosResumen', antecedentesGinecoObstetricos: 'antecedentesGinecoObstetricosResumen' };
    const same = s.key === exp || (EQ[s.key] ?? s.key) === exp;
    if (same) agree += 1;
    if (s.confidence >= 0.85) { hi += 1; if (same) hiAgree += 1; }
  }
  const ratio = agree / builtin.size;
  console.log(`     coinciden ${agree}/${builtin.size} (${Math.round(ratio * 100)} %); con conf ≥ 0.85: ${hiAgree}/${hi}`);
  assert.ok(ratio >= 0.6, `ratio ${ratio}`);
  assert.ok(hi === 0 || hiAgree / hi >= 0.9, 'las sugerencias de alta confianza deben ser correctas');
});
await t('modo manual: la IA NO se llama; reglas locales corren; nada se aplica solo', async () => {
  let calls = 0;
  const spy = { id: 'spy', describe: () => ({ provider: 'spy', model: 'x' }), async suggest() { calls += 1; return []; } };
  const set = await E.suggestMapping({ mode: 'manual', fields: inputs, insurerName: 'Chubb', formatName: 'Informe', ai: spy });
  assert.equal(calls, 0); assert.equal(set.aiUsed, false); assert.equal(set.aiSentFields, 0);
  assert.ok(set.items.every((i) => i.status === 'pending' || i.status === 'preselected'));
  const base = inputs.map((i) => ({ id: i.id, pdfField: i.pdfField, kind: 'text', source: { type: 'canonical', key: '' }, origin: 'manual' }));
  const untouched = E.applySuggestions(base, set, { ids: [] });
  assert.deepEqual(untouched, base);
  const acc = E.applySuggestions(base, set, { aboveThreshold: 0.85 });
  assert.ok(acc.some((f) => f.source.key && f.origin === 'rule'));
});
await t('modo IA: solo recibe casillas dudosas, descarta claves inventadas, marca origen rule+ai/ai', async () => {
  let captured = null;
  const ai = {
    id: 'spy', describe: () => ({ provider: 'spy', model: 'x' }),
    async suggest(req) {
      captured = req;
      const f0 = req.fields[0];
      return [{ fieldId: f0.id, key: 'medicoRfc', confidence: 0.9 }, { fieldId: f0.id, key: 'clave.inventada', confidence: 0.99 }, { fieldId: 'no-existe', key: 'edad', confidence: 1 }];
    },
  };
  const odd = [{ id: 'Casilla X', pdfField: 'Casilla X', label: 'Zzz qqq', kind: 'text' }, { id: 'Edad', pdfField: 'Edad', label: 'Edad', kind: 'text' }];
  const set = await E.suggestMapping({ mode: 'ai', fields: odd, insurerName: 'Chubb', formatName: 'Informe', ai });
  assert.equal(set.aiUsed, true);
  assert.ok(captured.fields.every((f) => f.id !== 'Edad'), 'Edad ya tenía regla local ≥0.85: no se manda a la IA');
  const x = set.items.find((i) => i.fieldId === 'Casilla X');
  assert.equal(x.key, 'medicoRfc'); assert.equal(x.origin, 'ai'); assert.equal(x.status, 'preselected');
  assert.equal(set.items.find((i) => i.fieldId === 'Edad').origin, 'rule');
});
await t('si la IA falla, se usan las reglas locales (respaldo)', async () => {
  const bad = { id: 'bad', describe: () => ({ provider: 'bad', model: 'x' }), async suggest() { throw new Error('sin red'); } };
  const set = await E.suggestMapping({ mode: 'ai', fields: [{ id: 'Casilla', label: 'Zzz', kind: 'text' }, { id: 'Edad', label: 'Edad', kind: 'text' }], insurerName: 'X', formatName: 'Y', ai: bad });
  assert.equal(set.aiUsed, false); assert.equal(set.aiError, 'sin red');
  assert.equal(set.items.find((i) => i.fieldId === 'Edad').key, 'edad');
});
await t('PRIVACIDAD: el payload a la IA no contiene datos de paciente ni de médico ni valores prellenados', async () => {
  // Plantilla Quálitas CON valores prellenados del médico ("José Luis Beltrán", cédula 12851652)
  let payload = '';
  const spy = { id: 'spy', describe: () => ({ provider: 'spy', model: 'x' }), async suggest(req) { payload = JSON.stringify(req); return []; } };
  const desc = await E.describeAcroFormFields(pdf('qualitas_informe.pdf'));
  const fields = desc.map((f) => ({ id: f.name, pdfField: f.name, label: f.name, kind: f.kind, maxLen: f.maxLen }));
  await E.suggestMapping({ mode: 'ai', fields, insurerName: 'Quálitas', formatName: 'Informe médico', ai: spy, threshold: 1.01 });
  assert.ok(payload.length > 100, 'sí se envió estructura');
  const sentinels = [
    'María', 'Fernanda', 'Cruz', 'Pérez', 'SIN-2026-0099', 'POL-778899', 'REP-445566', 'Dolor en hombro', 'Naproxeno',
    'Dra. Prueba', 'prueba@example', '6860000000', '0000000', 'Col. Centro', '1992-03-14',
    'Beltrán', 'Beltran', '12851652', 'Hernández', // valores prellenados de la plantilla
    ...Object.values(ctxGolden).filter((v) => typeof v === 'string' && v.length > 12).slice(0, 400),
  ];
  const leaks = sentinels.filter((s) => s && payload.includes(s));
  // el catálogo contiene etiquetas genéricas; ninguna debe coincidir con valores reales
  assert.deepEqual(leaks.slice(0, 5), []);
});
await t('PRIVACIDAD: cadenas con CURP/RFC/correo/teléfono/fecha se redactan', () => {
  assert.ok(E.containsPii('CURP PEPM920314MBCRRR09'));
  assert.ok(E.containsPii('juan@correo.com')); assert.ok(E.containsPii('686 123 4567')); assert.ok(E.containsPii('14/03/1992'));
  const req = E.buildAiRequest({ insurerName: 'X', formatName: 'Y', fields: [{ id: 'a', pdfField: 'Text1', label: 'Paciente MARA920314HBCRRR09', kind: 'text' }] });
  assert.equal(req.fields[0].label, undefined);
  assert.ok(E.summarizeAiRequest(req).includes('Sin datos de pacientes'));
});
await t('disponibilidad de IA: apagada, sin proveedor, rol sin permiso, cuota', () => {
  assert.equal(E.aiAvailability({ enabled: false, hasProvider: true, role: 'coordinadora_seguros' }).available, false);
  assert.equal(E.aiAvailability({ enabled: true, hasProvider: false, role: 'administradora' }).available, false);
  assert.equal(E.aiAvailability({ enabled: true, hasProvider: true, role: 'medico' }).available, false);
  assert.equal(E.aiAvailability({ enabled: true, hasProvider: true, role: 'administradora', remainingQuota: 0 }).available, false);
  assert.equal(E.aiAvailability({ enabled: true, hasProvider: true, role: 'administradora', remainingQuota: 5 }).available, true);
});

console.log('\n[A2/A6] Modelo de colecciones, roles, versiones y rollback');
const base = { id: 'informe-medico', insurerId: 'chubb', nombre: 'Informe', kind: 'informe', engine: 'acroform', currentVersion: null, active: true, archived: false, portable: true, rev: 1, createdAt: NOW, updatedAt: NOW };
await t('matriz de permisos: administradora no publica/aprueba/archiva/rollback/estado; coordinadora sí', () => {
  for (const a of ['publish', 'approve', 'reject', 'archive', 'rollback', 'changeStatus', 'changePriority', 'changeOrder', 'toggleActive', 'configureAi']) {
    assert.equal(E.can('administradora', a), false, a); assert.equal(E.can('coordinadora_seguros', a), true, a);
  }
  for (const a of ['view', 'createInsurer', 'createFormat', 'editDraft', 'propose', 'versionize', 'useAi', 'exportPackage', 'importPackage']) {
    assert.equal(E.can('administradora', a), true, a); assert.equal(E.can('coordinadora_seguros', a), true, a);
  }
  for (const r of ['medico', 'recepcionista', 'enfermeria', 'director', undefined]) assert.equal(E.can(r, 'view'), false);
});
await t('flujo: admin edita borrador → propone → admin NO publica → coordinadora publica', () => {
  let v = E.newDraftVersion({ version: 1, fields: E.CHUBB_INFORME_FIELDS.slice(0, 3), by: 'admin1', now: NOW });
  v = E.editDraftFields(v, E.CHUBB_INFORME_FIELDS.slice(0, 5), 'administradora');
  const p = E.proposeVersion(v, 'admin1', 'administradora', NOW + 1);
  assert.equal(p.version.status, 'proposed'); assert.equal(p.history.action, 'propose');
  assert.throws(() => E.publishVersion(p.version, base, 'admin1', 'administradora', NOW + 2), E.PermissionError);
  const pub = E.publishVersion(p.version, base, 'coord1', 'coordinadora_seguros', NOW + 3);
  assert.equal(pub.version.status, 'published'); assert.equal(pub.version.approvedBy, 'coord1');
  assert.equal(pub.format.currentVersion, 1); assert.equal(pub.format.rev, 2); assert.equal(pub.history.action, 'approve');
  // la coordinadora también puede publicar directo un borrador
  const d = E.newDraftVersion({ version: 2, fields: [], by: 'c', now: NOW });
  assert.equal(E.publishVersion(d, pub.format, 'coord1', 'coordinadora_seguros', NOW + 4).history.action, 'publish');
});
await t('versión publicada es inmutable; archivar/rechazar exigen rol y comentario', () => {
  const pub = E.publishVersion(E.newDraftVersion({ version: 1, fields: [], by: 'c', now: NOW }), base, 'c', 'coordinadora_seguros', NOW).version;
  assert.throws(() => E.editDraftFields(pub, [], 'coordinadora_seguros'), E.ImmutableVersionError);
  assert.throws(() => E.archiveVersion(pub, base, 'a', 'administradora', NOW), E.PermissionError);
  const prop = E.proposeVersion(E.newDraftVersion({ version: 2, fields: [], by: 'a', now: NOW }), 'a', 'administradora', NOW).version;
  assert.throws(() => E.rejectVersion(prop, 'c', 'coordinadora_seguros', NOW, '  '));
  assert.equal(E.rejectVersion(prop, 'c', 'coordinadora_seguros', NOW, 'faltan casillas').version.status, 'rejected');
});
await t('rollback: puntero y copia; append-only; solo coordinadora', () => {
  const mk = (n) => E.publishVersion(E.newDraftVersion({ version: n, fields: [{ id: `f${n}`, kind: 'text', source: { type: 'const', value: String(n) }, origin: 'manual' }], by: 'c', now: NOW }), base, 'c', 'coordinadora_seguros', NOW + n).version;
  const versions = [mk(1), mk(2), mk(3)];
  const fmt = { ...base, currentVersion: 3, rev: 4 };
  assert.throws(() => E.rollbackFormat({ format: fmt, versions, toVersion: 1, mode: 'pointer', actor: 'a', role: 'administradora', now: NOW }), E.PermissionError);
  const ptr = E.rollbackFormat({ format: fmt, versions, toVersion: 1, mode: 'pointer', actor: 'c', role: 'coordinadora_seguros', now: NOW });
  assert.equal(ptr.format.currentVersion, 1); assert.equal(ptr.format.rev, 5); assert.equal(ptr.history.fromVersion, 3);
  const cp = E.rollbackFormat({ format: fmt, versions, toVersion: 1, mode: 'copy', actor: 'c', role: 'coordinadora_seguros', now: NOW });
  assert.equal(cp.newVersion.version, 4); assert.equal(cp.newVersion.rolledBackFrom, 1); assert.equal(cp.format.currentVersion, 4);
  assert.equal(cp.newVersion.fields[0].id, 'f1'); assert.equal(versions.length, 3, 'no se tocó el historial');
  assert.equal(E.nextVersionNumber(versions), 4);
});
await t('concurrencia (rev) y restricciones de campos del documento de aseguradora', () => {
  const ins = E.insurerFromCatalog(E.INSURER_CATALOG[0], NOW);
  assert.throws(() => E.updateInsurerDoc(ins, { nombre: 'X' }, 'a', 'administradora', NOW, 7), E.ConcurrencyError);
  const ok = E.updateInsurerDoc(ins, { nombre: 'Quálitas Seguros' }, 'a', 'administradora', NOW, 1);
  assert.equal(ok.doc.rev, 2);
  for (const patch of [{ integrationStatus: 'en_integracion' }, { priority: 'baja' }, { sortOrder: 9 }, { activa: false }]) {
    assert.throws(() => E.updateInsurerDoc(ins, patch, 'a', 'administradora', NOW, 1), E.PermissionError, JSON.stringify(patch));
    assert.doesNotThrow(() => E.updateInsurerDoc(ins, patch, 'c', 'coordinadora_seguros', NOW, 1));
  }
  assert.equal(E.updateInsurerDoc(ins, { integrationStatus: 'en_integracion' }, 'c', 'coordinadora_seguros', NOW, 1).history.action, 'status_change');
});

console.log('\n[A2] Migración idempotente + lectura de compatibilidad');
const legacy = [
  { id: 'qualitas', nombre: 'Quálitas', extraLegacy: 'x', formatos: [
    { id: 'uuid-1', nombre: 'Informe médico', pdfUrl: 'https://x/q.pdf', pdfStoragePath: 'aseguradoras/qualitas/uuid-1/plantilla.pdf', fieldMap: QUALITAS_FIELD_MAP.map((b) => ({ ...b })), campoRaro: 1 },
    { id: 'uuid-2', nombre: 'Historial clínico', hcUrl: 'https://x/h.docx' } ] },
  { id: 'chubb', nombre: 'CHUBB', formatos: [{ id: 'uuid-3', nombre: 'Informe médico', fieldMap: CHUBB_FIELD_MAP.map((b) => ({ ...b })) }] },
  { id: 'qualitas-salud', nombre: 'Quálitas Salud', formatos: [{ id: 'uuid-4', nombre: 'Informe de accidentes' }] },
  { id: 'consultas-privadas', nombre: 'Consultas privadas', formatos: [{ id: 'uuid-5', nombre: 'Historia clínica' }] },
  { id: 'mapfre', nombre: 'MAPFRE', formatos: [{ id: 'uuid-6', nombre: 'Informe médico' }] },
];
const plan = E.planMigration(legacy, { now: NOW });
await t('plan: 8 del catálogo + 1 extra inactivo (qualitas-salud); Quálitas/Chubb publicadas; nada se descarta', () => {
  assert.equal(plan.insurers.length, 9);
  assert.deepEqual(plan.insurers.slice(0, 2).map((i) => i.id), ['qualitas', 'chubb']);
  assert.equal(plan.insurers.filter((i) => !i.activa).length, 1);
  const qs = plan.insurers.find((i) => i.id === 'qualitas-salud'); assert.equal(qs.integrationStatus, 'por_agregar');
  assert.equal(plan.insurers.find((i) => i.id === 'consultas-privadas').tipo, 'privado');
  assert.equal(plan.insurers.find((i) => i.id === 'qualitas').legacyExtra.extraLegacy, 'x');
  assert.equal(plan.insurers.find((i) => i.id === 'mapfre').integrationStatus, 'pendiente_de_integrar');
  const qv = plan.versions.find((v) => v.insurerId === 'qualitas' && v.formatId === 'informe-medico');
  assert.equal(qv.version.status, 'published'); assert.equal(qv.version.fields.length, QUALITAS_FIELD_MAP.length);
  assert.equal(qv.version.migratedFrom.doc, 'settings/hc_aseguradoras_cat');
  const qf = plan.formats.find((f) => f.insurerId === 'qualitas' && f.id === 'informe-medico');
  assert.equal(qf.legacyAssets.pdfStoragePath, 'aseguradoras/qualitas/uuid-1/plantilla.pdf'); assert.equal(qf.legacyExtra.campoRaro, 1); assert.equal(qf.currentVersion, 1);
  assert.equal(plan.report.legacyFields, QUALITAS_FIELD_MAP.length + CHUBB_FIELD_MAP.length);
  assert.equal(plan.report.unknownKeys.length, 0);
  // Chubb sin mapa propio no se da: aquí sí tiene; Quálitas Salud no genera versión
  assert.ok(!plan.versions.some((v) => v.insurerId === 'qualitas-salud'));
});
await t('sin mapa guardado: Quálitas/Chubb/PEMEX se siembran con el mapa corregido de fábrica', () => {
  const p2 = E.planMigration([], { now: NOW });
  assert.equal(p2.insurers.length, 8); assert.deepEqual(p2.report.seededBuiltin.sort(), ['chubb/informe-medico', 'pemex/informe-medico', 'qualitas/informe-medico']);
  assert.equal(p2.versions.find((v) => v.insurerId === 'chubb').version.fields.length, E.CHUBB_INFORME_FIELDS.length);
  assert.equal(p2.formats.find((f) => f.insurerId === 'chubb').currentVersion, 1);
});
await t('idempotencia: re-ejecutar no cambia nada; el plan es determinista', () => {
  const plan2 = E.planMigration(legacy, { now: NOW + 99999 });
  const strip = (p) => JSON.stringify(p.insurers.map((i) => i.migratedFrom).concat(p.formats.map((f) => [f.id, f.insurerId, f.migratedFrom])));
  assert.equal(strip(plan), strip(plan2));
  const existing = { insurers: new Map(plan.insurers.map((i) => [i.id, i])), formats: new Map(plan.formats.map((f) => [`${f.insurerId}/${f.id}`, f])), versions: new Set(plan.versions.map((v) => `${v.insurerId}/${v.formatId}/${v.version.version}`)) };
  const ops = E.reconcileMigration(plan2, existing);
  const changed = ops.filter((o) => o.kind !== 'history' && o.decision !== 'noop');
  assert.deepEqual(changed.map((o) => o.path), []);
});
await t('no pisa ediciones posteriores (rev>1); sí actualiza si sigue en rev 1 y el legado cambió', () => {
  const legacy2 = structuredClone(legacy); legacy2[1].formatos[0].fieldMap[0].hcKey = 'edad';
  const plan2 = E.planMigration(legacy2, { now: NOW });
  const mk = (rev) => ({ insurers: new Map(plan.insurers.map((i) => [i.id, i])), formats: new Map(plan.formats.map((f) => [`${f.insurerId}/${f.id}`, { ...f, rev: f.insurerId === 'chubb' ? rev : 1 }])), versions: new Set(plan.versions.map((v) => `${v.insurerId}/${v.formatId}/${v.version.version}`)) });
  const opsEdited = E.reconcileMigration(plan2, mk(3)).filter((o) => o.kind === 'format' && o.path.includes('chubb'));
  assert.ok(opsEdited.every((o) => o.decision === 'skip-edited'));
  const opsFresh = E.reconcileMigration(plan2, mk(1)).filter((o) => o.kind === 'format' && o.path.includes('chubb/formats/informe-medico'));
  assert.equal(opsFresh[0].decision, 'update');
  const vers = E.reconcileMigration(plan2, mk(1)).filter((o) => o.kind === 'version');
  assert.ok(vers.every((o) => o.decision === 'noop'), 'las versiones son append-only');
});
await t('lectura de compatibilidad: colecciones → forma legada con el mismo fieldMap', () => {
  const back = E.collectionsToLegacy({ insurers: plan.insurers, formats: plan.formats, versions: plan.versions });
  assert.deepEqual(back.map((b) => b.id).slice(0, 2), ['qualitas', 'chubb']);
  const qb = back.find((b) => b.id === 'qualitas').formatos.find((f) => f.nombre === 'Informe médico');
  assert.deepEqual(qb.fieldMap.map((b) => [b.pdfField, b.hcKey]), QUALITAS_FIELD_MAP.map((b) => [b.pdfField, b.hcKey]));
  assert.equal(qb.id, 'uuid-1'); assert.equal(qb.pdfUrl, 'https://x/q.pdf');
  assert.ok(!back.some((b) => b.id === 'qualitas-salud'), 'inactivas no se listan');
  assert.equal(E.resolveReadSource(undefined, true), 'legacy'); assert.equal(E.resolveReadSource('legacy', true), 'legacy');
  assert.equal(E.resolveReadSource('dual_read', true), 'dual'); assert.equal(E.resolveReadSource('dual_read', false), 'legacy');
  assert.equal(E.resolveReadSource('cutover', true), 'collections'); assert.equal(E.resolveReadSource('done', false), 'legacy');
});
await t('verificación de llenado: legado vs. colecciones migradas dan PDF idéntico', async () => {
  const back = E.collectionsToLegacy({ insurers: plan.insurers, formats: plan.formats, versions: plan.versions });
  const qb = back.find((b) => b.id === 'qualitas').formatos.find((f) => f.nombre === 'Informe médico').fieldMap;
  const a = await dump(await fillLegacyBindings(pdf('qualitas_informe.pdf'), qb, GOLDEN_PATIENT, GOLDEN_PROFILE));
  const b = await dump(await fillLegacyBindings(pdf('qualitas_informe.pdf'), QUALITAS_FIELD_MAP, GOLDEN_PATIENT, GOLDEN_PROFILE));
  assert.deepEqual(a, b);
});

console.log('\n[A5] Paquete de plantilla exportable/importable');
await t('ida y vuelta: exportar → importar entra como "proposed", con sha256 y mismo llenado', async () => {
  const ver = E.publishVersion(E.newDraftVersion({ version: 3, fields: E.QUALITAS_INFORME_FIELDS, by: 'c', now: NOW, pageCount: 2 }), { ...base, insurerId: 'qualitas' }, 'c', 'coordinadora_seguros', NOW).version;
  const pdfBytes = pdf('qualitas_informe.pdf');
  const pkg = await E.exportTemplatePackage({ insurerId: 'qualitas', insurerName: 'Quálitas', formatId: 'informe-medico', formatName: 'Informe médico', version: ver, pdfBytes, from: 'mediswift', now: NOW });
  const wire = JSON.parse(JSON.stringify(pkg)); // simula archivo .json entre productos
  assert.equal(wire.manifest.exportedFrom, 'mediswift'); assert.equal(wire.manifest.pdfSha256.length, 64);
  const imp = await E.importTemplatePackage(wire, 'admin-acheswift', NOW + 10);
  assert.equal(imp.ok, true, imp.errors.join()); assert.equal(imp.version.status, 'proposed'); assert.equal(imp.version.proposedBy, 'admin-acheswift');
  assert.deepEqual(imp.warnings, []);
  assert.deepEqual(imp.pdfBytes, pdfBytes);
  const direct = await dump((await E.fillAcroForm(pdfBytes, E.QUALITAS_INFORME_FIELDS, ctxGolden)).bytes);
  const viaPkg = await dump((await E.fillAcroForm(imp.pdfBytes, imp.version.fields, ctxGolden)).bytes);
  assert.deepEqual(viaPkg, direct);
});
await t('importar: PDF alterado, esquema futuro, claves desconocidas/standby', async () => {
  const ver = E.newDraftVersion({ version: 1, fields: [{ id: 'a', pdfField: 'Text117', kind: 'text', source: { type: 'canonical', key: 'clave.nueva' }, origin: 'manual' }, { id: 'b', pdfField: 'Text118', kind: 'text', source: { type: 'canonical', key: 'seguro.deducible' }, origin: 'manual' }], by: 'c', now: NOW });
  const pdfBytes = pdf('qualitas_informe.pdf');
  const pkg = JSON.parse(JSON.stringify(await E.exportTemplatePackage({ insurerId: 'q', insurerName: 'Q', formatId: 'f', formatName: 'F', version: ver, pdfBytes, from: 'acheswift', now: NOW })));
  const ok = await E.importTemplatePackage(pkg, 'x', NOW);
  assert.equal(ok.ok, true); assert.equal(ok.warnings.length, 2);
  const tampered = structuredClone(pkg); tampered.pdfBase64 = tampered.pdfBase64.slice(0, -8) + 'AAAAAAAA';
  assert.equal((await E.importTemplatePackage(tampered, 'x', NOW)).ok, false);
  const future = structuredClone(pkg); future.manifest.schemaVersion = 99;
  assert.equal((await E.importTemplatePackage(future, 'x', NOW)).ok, false);
  assert.equal((await E.importTemplatePackage({ foo: 1 }, 'x', NOW)).ok, false);
});

// ───────────────────────── Decisiones de Fabián (2 oct 2026) ─────────────────────────
console.log('\n[Fabián 2-oct] Referencia = vista en vivo; casillas nuevas; defectos; flag enabled');
const { fillQualitasPdf } = await import('../src/utils/qualitasFill.ts');
const { fillChubbPdf } = await import('../src/utils/chubbFill.ts');
const live = async (id, p) => dump(await (id === 'qualitas' ? fillQualitasPdf : fillChubbPdf)(pdf(id === 'qualitas' ? 'qualitas_informe.pdf' : 'chubb_informe.pdf'), p, GOLDEN_PROFILE));
const eng = async (id, p, prof = GOLDEN_PROFILE) => dump(await fillBuiltinInsurerPdf(id, pdf(id === 'qualitas' ? 'qualitas_informe.pdf' : 'chubb_informe.pdf'), p, prof));

// Diferencias INTENCIONALES (corrección de defectos de la vista en vivo; verificadas visualmente sobre el PDF):
const ALLOWED = {
  qualitas: {
    Text113: 'caja «Nº de reporte» (la vista en vivo ponía ahí el siniestro)', Text114: 'siniestro (en vivo: póliza)', Text115: 'póliza (en vivo: vacío)',
    Text116: 'inciso (en vivo: folio interno del paciente)', Text121: 'fecha de ocurrido (en vivo: hoy)', Text122: 'idem', Text123: 'idem',
    Text124: 'fecha de emisión (en vivo: ingreso)', Text125: 'idem', Text126: 'idem', Text127: 'fecha de atención (en vivo: NACIMIENTO)', Text128: 'idem', Text129: 'idem',
    Text131: 'residencia del paciente (en vivo: ciudad del hospital)', Text132: 'colisión solo si hay dato (en vivo: X para todos)', Text141: 'plan solo si hay dato',
    Text145: 'plan + receta', Text138: 'APP', Text139: 'resumen',
  },
  chubb: {},
};
for (const [id, patients] of [['qualitas', [['golden', GOLDEN_PATIENT], ['sparse', SPARSE_PATIENT]]], ['chubb', [['golden', GOLDEN_PATIENT], ['sparse', SPARSE_PATIENT]]]]) {
  for (const [pn, p] of patients) {
    await t(`${id}/${pn}: todo lo que llenaba la vista en vivo sale igual o mejor (diferencias solo en la lista de correcciones)`, async () => {
      const a = await live(id, p); const b = await eng(id, p);
      const unexpected = [];
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        // «igual o mejor»: solo se examina lo que la vista en vivo SÍ llenaba (casillas nuevas con dato = mejora)
        if ((a[k] ?? '') && (a[k] ?? '') !== (b[k] ?? '') && !(k in ALLOWED[id])) unexpected.push(`${k}: vivo=${JSON.stringify(a[k])} motor=${JSON.stringify(b[k])}`);
      }
      assert.deepEqual(unexpected, []);
      // y nada que llenaba la vista en vivo se pierde sin sustituto, salvo casillas de muestra de la plantilla
      const lost = Object.keys(a).filter((k) => a[k] && !b[k] && !(k in ALLOWED[id]));
      assert.deepEqual(lost, []);
    });
  }
}

const FULL = structuredClone(GOLDEN_PATIENT);
FULL.hospitalizaciones = [
  { id: 'h0', fechaIngreso: '2026-08-01T09:00', fechaEgreso: '2026-08-02T10:00', ambulatorio: true },
  { id: 'h1', fechaIngreso: '2026-09-28T16:05', fechaEgreso: '2026-09-30T11:40', activa: false },
];
FULL.historiaClinicaNom004.siniestro = { ...FULL.historiaClinicaNom004.siniestro, cpt: '99283', complicaciones: 'Ninguna inmediata', incapacidadTipo: 'Temporal', incapacidadInicio: '2026-09-28', incapacidadTermino: '2026-10-12', terapiasInicio: '2026-10-13' };
const FULL_PROFILE = { ...GOLDEN_PROFILE, rfc: 'XAXX010101000', celular: '6861112233' };
await t('Chubb 2026: CPT, tratamiento, complicaciones, incapacidad, terapias y hospitalización (ingreso/egreso con hora) se llenan desde la HC', async () => {
  const c = await eng('chubb', FULL, FULL_PROFILE);
  assert.equal(c.Codigo_CTP4, '99283');
  assert.equal(c.Complicaciones, 'Ninguna inmediata');
  assert.deepEqual([c.Tx_Inicio_Dia, c.Tx_Inicio_Mes, c.Tx_Inicio_Anio], ['28', '09', '2026']);
  assert.equal(c.Incapacidad_Temporal, '[x]'); assert.equal(c.Incapacidad_Permanente, '');
  assert.deepEqual([c.Incapacidad_Inicio_Dia, c.Incapacidad_Inicio_Mes, c.Incapacidad_Inicio_Anio], ['28', '09', '2026']);
  assert.deepEqual([c.Incapacidad_Termino_Dia, c.Incapacidad_Termino_Mes, c.Incapacidad_Termino_Anio], ['12', '10', '2026']);
  assert.deepEqual([c.Terapias_Inicio_Dia, c.Terapias_Inicio_Mes, c.Terapias_Inicio_Anio], ['13', '10', '2026']);
  assert.deepEqual([c.Hosp_Ingreso_Dia, c.Hosp_Ingreso_Mes, c.Hosp_Ingreso_Anio, c.Hosp_Ingreso_Hora, c.Hosp_Ingreso_Minutos], ['28', '09', '2026', '16', '05']);
  assert.deepEqual([c.Hosp_Egreso_Dia, c.Hosp_Egreso_Mes, c.Hosp_Egreso_Anio, c.Hosp_Egreso_Hora, c.Hosp_Egreso_Minutos], ['30', '09', '2026', '11', '40']);
  assert.equal(c.Medico_RFC, 'XAXX010101000'); assert.equal(c.Medico_Celular, '6861112233'); assert.equal(c.Medico_Telefono, '6860000000');
  assert.equal(c.Firma_Paciente, '');
});
await t('Chubb 2026: sin hospitalización ni incapacidad en la HC, esas casillas quedan vacías (no inventa datos)', async () => {
  const c = await eng('chubb', GOLDEN_PATIENT);
  for (const k of ['Codigo_CTP4', 'Incapacidad_Temporal', 'Incapacidad_Permanente', 'Incapacidad_Inicio_Dia', 'Incapacidad_Termino_Dia', 'Terapias_Inicio_Dia', 'Hosp_Ingreso_Dia', 'Hosp_Ingreso_Hora', 'Hosp_Egreso_Dia', 'Hosp_Egreso_Hora', 'Hosp_Egreso_Minutos']) assert.equal(c[k], '', k);
  assert.equal(c.Tx_Inicio_Dia, '28'); // inicio de tratamiento = fecha de atención (hay plan)
  const amb = structuredClone(GOLDEN_PATIENT); amb.hospitalizaciones = [{ id: 'a', fechaIngreso: '2026-09-28T14:35', ambulatorio: true }];
  assert.equal((await eng('chubb', amb)).Hosp_Ingreso_Dia, '');
  const inp = structuredClone(GOLDEN_PATIENT); inp.estado = 'Hospitalizado'; inp.horaRecepcion = '14:35';
  const ci = await eng('chubb', inp);
  assert.deepEqual([ci.Hosp_Ingreso_Dia, ci.Hosp_Ingreso_Hora, ci.Hosp_Ingreso_Minutos, ci.Hosp_Egreso_Dia], ['28', '14', '35', '']);
});
await t('Quálitas: teléfono y celular del médico (perfil)', async () => {
  const q = await eng('qualitas', FULL, FULL_PROFILE);
  assert.equal(q.Text149, '6860000000'); assert.equal(q.Text150, '6861112233');
});

const bindingsOf = (id) => (id === 'chubb' ? E.CHUBB_INFORME_FIELDS : E.QUALITAS_INFORME_FIELDS);
await t('flag enabled: una casilla desactivada NO se llena, se reporta y no afecta a las demás; reactivar la restablece', async () => {
  const fields = E.CHUBB_INFORME_FIELDS.map((f) => (f.pdfField === 'Incapacidad_Temporal' || f.pdfField === 'Medico_RFC' ? { ...f, enabled: false } : f));
  const res = await E.fillAcroForm(pdf('chubb_informe.pdf'), fields, buildCanonicalContext(FULL, FULL_PROFILE));
  const d = await dump(res.bytes);
  assert.equal(d.Incapacidad_Temporal, ''); assert.equal(d.Medico_RFC, '');
  assert.deepEqual(res.report.disabled.sort(), ['Incapacidad_Temporal', 'Medico_RFC']);
  assert.equal(d.Incapacidad_Permanente, ''); assert.equal(d.Codigo_CTP4, '99283'); assert.equal(d.Medico_Celular, '6861112233');
  assert.equal(E.isFieldEnabled({}), true); assert.equal(E.isFieldEnabled({ enabled: false }), false); assert.equal(E.isFieldEnabled({ enabled: true }), true);
  const again = await dump((await E.fillAcroForm(pdf('chubb_informe.pdf'), fields.map((f) => ({ ...f, enabled: true })), buildCanonicalContext(FULL, FULL_PROFILE))).bytes);
  assert.equal(again.Incapacidad_Temporal, '[x]'); assert.equal(again.Medico_RFC, 'XAXX010101000');
});
await t('flag enabled sobrevive a editar borrador, proponer, publicar y al paquete exportable', async () => {
  const fields = E.CHUBB_INFORME_FIELDS.map((f) => (f.pdfField === 'Incapacidad_Temporal' ? { ...f, enabled: false } : f));
  const draft = E.newDraftVersion({ version: 1, fields, by: 'adm', now: NOW });
  const edited = E.editDraftFields(draft, fields.map((f) => (f.pdfField === 'Medico_RFC' ? { ...f, enabled: false } : f)), 'administradora', 'cambio');
  assert.equal(edited.fields.find((f) => f.pdfField === 'Medico_RFC').enabled, false);
  const pkg = JSON.parse(JSON.stringify(await E.exportTemplatePackage({ insurerId: 'chubb', insurerName: 'Chubb', formatId: 'f', formatName: 'F', version: edited, pdfBytes: pdf('chubb_informe.pdf'), from: 'acheswift', now: NOW })));
  const imp = await E.importTemplatePackage(pkg, 'x', NOW);
  assert.equal(imp.ok, true);
  assert.deepEqual(imp.version.fields.filter((f) => f.enabled === false).map((f) => f.pdfField).sort(), ['Incapacidad_Temporal', 'Medico_RFC']);
});

// ── Defectos listados ──
const AUTO = structuredClone(GOLDEN_PATIENT);
Object.assign(AUTO.historiaClinicaNom004, {
  diagnostico: 'Pendiente de integrar', pronostico: 'Bueno', estudiosAuxiliares: 'Ninguno por el momento',
  tratamientoPlan: 'Medidas generales, vigilancia y revaloración.',
  antecedentesGinecoObstetricos: 'G:0 P:0 C:0 A:0. Sin antecedentes gineco-obstétricos patológicos.',
  antecedentesPersonalesPatologicos: 'Patologías crónico-degenerativas, quirúrgicos, traumáticos, alérgicos y transfusionales interrogados y negados.',
});
AUTO.diagnostico = 'Pendiente de integrar';
AUTO.acheSwift = { data: { dx: 'Pendiente de integrar', pronostico: 'Bueno', estudios: 'Ninguno por el momento', plan: 'Medidas generales, vigilancia y revaloración' }, rev: 1, savedAt: 'x', source: 'medi-swift' };
await t('textos automáticos («Pendiente de integrar», «Bueno», «Ninguno por el momento», negados genéricos) NO llegan a ningún informe', async () => {
  const banned = [/pendiente de integrar/i, /\bbueno\b\.?$/im, /ninguno por el momento/i, /medidas generales, vigilancia/i, /interrogados y negados/i, /sin antecedentes gineco/i, /G:0 P:0 C:0 A:0/];
  for (const id of ['qualitas', 'chubb']) {
    const d = await eng(id, AUTO);
    for (const [k, v] of Object.entries(d)) for (const re of banned) assert.ok(!re.test(v), `${id}/${k}: «${v.slice(0, 80)}» coincide con ${re}`);
  }
  const ctx = buildCanonicalContext(AUTO, GOLDEN_PROFILE);
  assert.ok(!/Pendiente de integrar/i.test(ctx.resumenNarrativo));
  assert.equal(ctx.pronostico, ''); assert.equal(ctx.estudiosAuxiliares, '');
  // una frase real que contiene la palabra no se toca
  assert.equal(E.resolveField({ id: 'x', kind: 'text', source: { type: 'canonical', key: 'pronostico' }, origin: 'manual' }, { pronostico: 'Bueno para la función' }).value, 'Bueno para la función');
  assert.equal(E.isAutoText('Bueno'), true); assert.equal(E.isAutoText('bueno.'), true); assert.equal(E.isAutoText('Regular'), false);
});
await t('textos automáticos se filtran también si llegan por el mapa legado (fieldMap guardado)', async () => {
  const bytes = await fillLegacyBindings(pdf('chubb_informe.pdf'), [{ pdfField: 'Diagnostico', hcKey: 'diagnostico' }, { pdfField: 'Complicaciones', hcKey: 'pronostico' }], AUTO, GOLDEN_PROFILE);
  const d = await dump(bytes);
  assert.equal(d.Diagnostico, ''); assert.equal(d.Complicaciones, '');
});
await t('Chubb: apellidos y nombres separados (no duplica el nombre completo); año de inicio de 4 dígitos', async () => {
  const c = await eng('chubb', GOLDEN_PATIENT);
  assert.equal(c.Apellidos_Paciente, 'de la Cruz Pérez López'); assert.equal(c.Nombres_Paciente, 'María Fernanda');
  assert.ok(!c.Apellidos_Paciente.includes('María') && !c.Nombres_Paciente.includes('Pérez'));
  assert.equal(c.Inicio_Sintomas_Anio, '2026'); assert.equal(c.Tx_Inicio_Anio, '2026');
  const sp = await eng('chubb', SPARSE_PATIENT);
  assert.equal(sp.Apellidos_Paciente, 'Soto'); assert.equal(sp.Nombres_Paciente, 'Juan');
});
await t('Chubb: Gineco-Obstétricos real (no heredofamiliares ni aparatos y sistemas); paciente masculino sin GO inventado', async () => {
  const c = await eng('chubb', GOLDEN_PATIENT);
  assert.equal(c.Antecedentes_Gineco_Obstetricos, 'G:1 P:1 C:0 A:0');
  assert.ok(!c.Antecedentes_Gineco_Obstetricos.includes('hipertensión') && !c.Antecedentes_Gineco_Obstetricos.includes('Sin otros síntomas'));
  assert.equal((await eng('chubb', SPARSE_PATIENT)).Antecedentes_Gineco_Obstetricos, '');
  const maleGo = structuredClone(SPARSE_PATIENT);
  maleGo.historiaClinicaNom004 = { ...(maleGo.historiaClinicaNom004 || {}), antecedentesGinecoObstetricos: 'No aplica · Paciente masculino' };
  assert.equal((await eng('chubb', maleGo)).Antecedentes_Gineco_Obstetricos, '');
});
await t('Quálitas: resumen médico sin duplicados (cada bloque una sola vez)', async () => {
  const q = await eng('qualitas', GOLDEN_PATIENT);
  const t139 = q.Text139;
  for (const frag of ['Dolor en hombro derecho posterior a colisión', 'presión arterial de 120/80', 'Rx hombro derecho sin fracturas']) {
    assert.equal(t139.split(frag).length - 1, 1, frag);
  }
});
await t('siniestro/póliza/reporte/inciso: HC nativa (siniestro.* y bolsa AcheSwift) además de patient.*', async () => {
  const onlyHc = structuredClone(GOLDEN_PATIENT); delete onlyHc.siniestro; delete onlyHc.poliza;
  const q = await eng('qualitas', onlyHc);
  assert.deepEqual([q.Text113, q.Text114, q.Text115, q.Text116], ['REP-445566', 'SIN-2026-0099', 'POL-778899', '001']);
  const bag = structuredClone(GOLDEN_PATIENT); delete bag.siniestro; delete bag.poliza; delete bag.historiaClinicaNom004.siniestro;
  bag.acheSwift = { data: { n_siniestro: 'SIN-BAG-1', n_poliza: 'POL-BAG-2', n_reporte: 'REP-BAG-3', n_inciso: '009' }, rev: 1, savedAt: 'x', source: 'medi-swift' };
  const q2 = await eng('qualitas', bag);
  assert.deepEqual([q2.Text113, q2.Text114, q2.Text115, q2.Text116], ['REP-BAG-3', 'SIN-BAG-1', 'POL-BAG-2', '009']);
  const pOnly = structuredClone(GOLDEN_PATIENT); delete pOnly.historiaClinicaNom004.siniestro;
  const q3 = await eng('qualitas', pOnly);
  assert.equal(q3.Text114, 'SIN-2026-0099'); assert.equal(q3.Text115, 'POL-778899');
  const both = structuredClone(GOLDEN_PATIENT); both.siniestro = 'OTRO';
  assert.equal((await eng('qualitas', both)).Text114, 'SIN-2026-0099'); // la HC nativa manda
});
await t('plantilla: valores de muestra (06/26, X, «Agudo», «No») no se heredan cuando no hay dato', async () => {
  const q = await eng('qualitas', SPARSE_PATIENT); const c = await eng('chubb', SPARSE_PATIENT);
  assert.equal(q.Text132, ''); assert.equal(q.Text141, ''); assert.notEqual(q.Text122, '06'); // mes = ingreso, no la muestra «06»
  assert.equal(c.Tipo_Agudo, ''); assert.equal(c.Relacionado_No, '');
});

// ── Plantillas con datos reales + IA ──
await t('plantilla subida CON datos reales: describe no devuelve valores, el filtro de IA no filtra nada y strip la deja en blanco', async () => {
  const filled = (await E.fillAcroForm(pdf('qualitas_informe.pdf'), E.QUALITAS_INFORME_FIELDS, ctxGolden)).bytes;
  const desc = await E.describeAcroFormFields(filled);
  assert.ok(desc.filter((d) => d.hasValue).length > 20);
  assert.ok(desc.every((d) => !('value' in d) && !('text' in d)));
  let payload = '';
  const spy = { id: 'spy', describe: () => ({ provider: 'spy', model: 'x' }), async suggest(req) { payload = JSON.stringify(req); return []; } };
  await E.suggestMapping({ mode: 'ai', fields: desc.filter((d) => d.kind !== 'other').map((d) => ({ id: d.name, pdfField: d.name, label: d.name, kind: d.kind, maxLen: d.maxLen })), insurerName: 'Quálitas', formatName: 'Informe', ai: spy, threshold: 1.01 });
  for (const sentinel of ['María', 'Pérez', 'SIN-2026-0099', 'POL-778899', 'REP-445566', 'Naproxeno', 'Dolor en hombro', 'Col. Centro', 'prueba@example', '6860000000']) assert.ok(!payload.includes(sentinel), sentinel);
  const { bytes, cleared } = await E.stripAcroFormValues(filled);
  assert.ok(cleared > 20);
  const after = await E.describeAcroFormFields(bytes);
  assert.equal(after.filter((d) => d.hasValue).length, 0);
});

// ───────────────────────── IA: Gemini en Vertex AI (servidor) ─────────────────────────
console.log('\n[Fabián 2-oct] IA = Gemini en Vertex AI vía Cloud Function (sin red real)');
const aiFields = [
  { id: 'Text117', pdfField: 'Text117', label: 'Text117', kind: 'text', maxLen: 80 },
  { id: 'Text118', pdfField: 'Text118', label: 'Text118', kind: 'text' },
  { id: 'Temporal', pdfField: 'Temporal', label: 'Temporal', kind: 'checkbox' },
];
const aiReq = E.buildAiRequest({ insurerName: 'Chubb', formatName: 'Informe médico', fields: aiFields });
const vertexOk = (items) => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(items) }] } }] });
function mkDeps(over = {}) {
  const calls = { vertex: [], runs: [] };
  const deps = {
    project: 'demo-proyecto',
    getUserRole: async (uid) => ({ u_adm: 'administradora', u_coord: 'coordinadora_seguros', u_med: 'medico' })[uid],
    getConfig: async () => ({ enabled: true, monthlyLimit: 10 }),
    countRunsThisMonth: async () => 0,
    callVertex: async (url, body) => { calls.vertex.push({ url, body }); return vertexOk([{ fieldId: 'Text117', key: 'nombre', confidence: 0.93, reason: 'etiqueta' }, { fieldId: 'Text118', key: 'clave.inventada', confidence: 1 }, { fieldId: 'ajeno', key: 'edad', confidence: 1 }]); },
    recordRun: async (r) => { calls.runs.push(r); },
    now: () => NOW,
    ...over,
  };
  return { deps, calls };
}
await t('Vertex: endpoint, cuerpo con JSON estructurado, sin claves y solo estructura', () => {
  const url = E.buildVertexEndpoint({ project: 'p1' });
  assert.equal(url, 'https://us-central1-aiplatform.googleapis.com/v1/projects/p1/locations/us-central1/publishers/google/models/gemini-2.5-flash:generateContent');
  const body = E.buildVertexRequestBody(aiReq);
  assert.equal(body.generationConfig.responseMimeType, 'application/json'); assert.equal(body.generationConfig.responseSchema.type, 'ARRAY');
  assert.equal(body.generationConfig.temperature, 0);
  const text = JSON.stringify(body);
  assert.ok(!/api[_-]?key|bearer|authorization|secret/i.test(text));
  assert.ok(text.includes('Text117') && text.includes('catalogo'));
});
await t('Vertex: respuesta válida → solo ids propios y claves activas del catálogo; basura → error claro', () => {
  const ok = E.parseVertexResponse(vertexOk([{ fieldId: 'Text117', key: 'nombre', confidence: 7 }, { fieldId: 'Text118', key: 'zzz', confidence: 1 }, { fieldId: 'otro', key: 'edad', confidence: 1 }, { fieldId: 'Text118', key: 'seguro.certificado', confidence: 1 }]), aiReq);
  assert.deepEqual(ok.map((i) => [i.fieldId, i.key, i.confidence]), [['Text117', 'nombre', 1]]);
  assert.throws(() => E.parseVertexResponse({}, aiReq), /candidatos/);
  assert.throws(() => E.parseVertexResponse({ candidates: [{ finishReason: 'SAFETY' }] }, aiReq), /SAFETY/);
  assert.throws(() => E.parseVertexResponse({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'no json' }] } }] }, aiReq), /JSON inválido/);
});
await t('servidor: re-valida que la petición sea SOLO estructura (rechaza PII, propiedades extra y valores)', () => {
  assert.doesNotThrow(() => E.sanitizeStructureOnly(JSON.parse(JSON.stringify(aiReq))));
  const bad = (mut) => { const r = JSON.parse(JSON.stringify(aiReq)); mut(r); return () => E.sanitizeStructureOnly(r); };
  assert.throws(bad((r) => { r.fields[0].value = 'María Pérez'; }), E.AiPayloadRejected);          // propiedad con valor
  assert.throws(bad((r) => { r.paciente = { nombre: 'x' }; }), E.AiPayloadRejected);                // propiedad extra
  assert.throws(bad((r) => { r.fields[0].label = 'juan@correo.com'; }), E.AiPayloadRejected);      // correo
  assert.throws(bad((r) => { r.fields[1].name = 'PEPJ920314HBCRRN09'; }), E.AiPayloadRejected);     // CURP
  assert.throws(bad((r) => { r.formatName = '686 123 4567 89'; }), E.AiPayloadRejected);            // teléfono
  assert.throws(bad((r) => { r.fields = []; }), E.AiPayloadRejected);
  assert.throws(bad((r) => { r.fields[0].label = 'x'.repeat(500); }), E.AiPayloadRejected);
});
await t('servidor: roles — administradora y coordinadora pueden; médico/anónimo no', async () => {
  for (const uid of ['u_adm', 'u_coord']) {
    const { deps } = mkDeps();
    const r = await E.handleSuggestMappingAI(deps, uid, aiReq);
    assert.deepEqual(r.items.map((i) => i.key), ['nombre']); assert.equal(r.provider, 'gemini-vertex'); assert.equal(r.model, 'gemini-2.5-flash');
  }
  await assert.rejects(E.handleSuggestMappingAI(mkDeps().deps, 'u_med', aiReq), (e) => e.code === 'permission-denied');
  await assert.rejects(E.handleSuggestMappingAI(mkDeps().deps, undefined, aiReq), (e) => e.code === 'unauthenticated');
  await assert.rejects(E.handleSuggestMappingAI(mkDeps().deps, 'desconocido', aiReq), (e) => e.code === 'permission-denied');
});
await t('servidor: interruptor apagado, tope mensual, petición con PII → NO llama a Vertex', async () => {
  const a = mkDeps({ getConfig: async () => ({ enabled: false, monthlyLimit: 10 }) });
  await assert.rejects(E.handleSuggestMappingAI(a.deps, 'u_adm', aiReq), (e) => e.code === 'failed-precondition');
  const b = mkDeps({ countRunsThisMonth: async () => 10 });
  await assert.rejects(E.handleSuggestMappingAI(b.deps, 'u_adm', aiReq), (e) => e.code === 'resource-exhausted');
  const c = mkDeps({ getConfig: async () => undefined });
  await assert.rejects(E.handleSuggestMappingAI(c.deps, 'u_adm', aiReq), (e) => e.code === 'failed-precondition');
  const dirty = JSON.parse(JSON.stringify(aiReq)); dirty.fields[0].label = 'paciente@correo.com';
  const d = mkDeps();
  await assert.rejects(E.handleSuggestMappingAI(d.deps, 'u_adm', dirty), (e) => e.code === 'invalid-argument');
  assert.equal(a.calls.vertex.length + b.calls.vertex.length + c.calls.vertex.length + d.calls.vertex.length, 0);
});
await t('servidor: auditoría sin contenido; si Vertex falla → error genérico + registro, el cliente cae a reglas locales', async () => {
  const ok = mkDeps();
  await E.handleSuggestMappingAI(ok.deps, 'u_adm', aiReq);
  const rec = ok.calls.runs[0];
  assert.deepEqual(Object.keys(rec).sort(), ['at', 'catalogSize', 'fieldsSent', 'formatName', 'insurerName', 'itemsReturned', 'location', 'model', 'ok', 'provider', 'uid']);
  assert.equal(rec.fieldsSent, 3); assert.equal(rec.ok, true);
  const bad = mkDeps({ callVertex: async () => { throw new Error('503 upstream con detalle interno'); } });
  await assert.rejects(E.handleSuggestMappingAI(bad.deps, 'u_adm', aiReq), (e) => e.code === 'internal' && !/503/.test(e.message));
  assert.equal(bad.calls.runs[0].ok, false);
  // configuración de modelo/región desde settings/insurance_ai
  const cfg = mkDeps({ getConfig: async () => ({ enabled: true, monthlyLimit: 5, model: 'gemini-2.5-pro', location: 'us-east4' }) });
  await E.handleSuggestMappingAI(cfg.deps, 'u_coord', aiReq);
  assert.ok(cfg.calls.vertex[0].url.includes('us-east4-aiplatform') && cfg.calls.vertex[0].url.includes('gemini-2.5-pro'));
});
await t('cliente: adaptador callable (simulado) + suggestMapping: la IA solo ve lo dudoso; el cliente apagado no instancia nada', async () => {
  const { createCallableAiAdapter, AI_MAPPING_ENABLED, getMappingAiAdapter } = await import('../src/insurance/aiAdapter.ts');
  assert.equal(AI_MAPPING_ENABLED, false); assert.equal(getMappingAiAdapter(), null);
  let seen;
  const adapter = createCallableAiAdapter(async (req) => { seen = req; return { items: [{ fieldId: 'Q1', key: 'medicoRfc', confidence: 0.9 }], provider: 'gemini-vertex', model: 'gemini-2.5-flash' }; });
  const set = await E.suggestMapping({ mode: 'ai', fields: [{ id: 'Q1', pdfField: 'Q1', label: 'Zzz qqq', kind: 'text' }, { id: 'Edad', pdfField: 'Edad', label: 'Edad', kind: 'text' }], insurerName: 'Chubb', formatName: 'Informe', ai: adapter });
  assert.deepEqual(seen.fields.map((f) => f.id), ['Q1']); // 'Edad' ya la resolvieron las reglas locales
  assert.equal(set.items.find((i) => i.fieldId === 'Q1').origin, 'ai');
  assert.deepEqual(adapter.describe(), { provider: 'gemini-vertex', model: 'gemini-2.5-flash' });
  assert.ok(set.items.every((i) => i.status === 'pending' || i.status === 'preselected')); // nada aplicado sin confirmar
});
await t('el código del cliente y del núcleo no contiene claves ni llama a Vertex directamente', () => {
  const files = ['src/insurance/aiAdapter.ts', 'src/engine/insurance/vertex.ts', 'src/engine/insurance/aiServer.ts', 'functions/src/index.ts'];
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    assert.ok(!/AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|-----BEGIN/.test(src), `clave embebida en ${f}`);
  }
  for (const f of ['src/insurance/aiAdapter.ts', 'src/engine/insurance/vertex.ts']) {
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|aiplatform\.googleapis\.com\/v1\/projects\/[^$`]*\)/.test(fs.readFileSync(path.join(root, f), 'utf8').replace(/`https:\/\/\$\{location\}[^`]*`/g, '')), `${f} no debe llamar a la red`);
  }
});

// ───────────────────────── Retención del documento legado ─────────────────────────
console.log('\n[Fabián 2-oct] Documento legado: 90 días de solo lectura tras migrar');
await t('retención 90 días: antes del corte editable; 90 días después solo lectura; luego retirable solo con autorización', () => {
  assert.equal(E.LEGACY_RETENTION_DAYS, 90);
  const cut = Date.UTC(2026, 10, 1);
  const r = E.legacyRetention(cut);
  assert.equal(r.readOnlyUntil - cut, 90 * 86_400_000);
  assert.equal(E.legacyRetentionState(cut - 1, undefined), 'legacy-writable');
  assert.equal(E.legacyRetentionState(cut, cut), 'legacy-read-only');
  assert.equal(E.legacyRetentionState(cut + 89 * 86_400_000, cut), 'legacy-read-only');
  assert.equal(E.legacyRetentionState(cut + 90 * 86_400_000, cut), 'legacy-retirable');
  const rules = fs.readFileSync(path.join(root, 'docs/insurer-engine/firestore.rules.draft'), 'utf8');
  assert.ok(/90 días/.test(rules) && /settings\/aseguradoras/.test(rules));
});

await t('roles: el motor se monta en Seguros solo para coordinadora_seguros y administradora; el resto no lo ve', () => {
  for (const r of ['coordinadora_seguros', 'administradora']) {
    assert.ok(E.canOpenInsurerTemplates(r), r);
    assert.deepEqual(E.segurosSubTabsForRole(r), ['cobranza', 'informes', 'tarifario', 'plantillas']);
    assert.ok(E.isSegurosSubTabAllowed(r, 'plantillas'));
  }
  for (const r of ['medico', 'recepcionista', 'farmacia', 'enfermeria', 'director', undefined, null, '']) {
    assert.ok(!E.canOpenInsurerTemplates(r), String(r));
    assert.deepEqual(E.segurosSubTabsForRole(r), ['cobranza', 'informes', 'tarifario']);
    assert.ok(!E.isSegurosSubTabAllowed(r, 'plantillas'));
  }
  // La coordinadora llega a Seguros por permisos de sección (sin Configuración) y desde ahí puede publicar.
  assert.ok(E.can('coordinadora_seguros', 'publish'));
  assert.ok(!E.can('administradora', 'publish') && E.can('administradora', 'editDraft'));
  // El subtab está cableado en los 3 tipos, el catálogo del sidebar, SegurosHub y App.
  const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  for (const f of ['src/constants/catalogs.ts', 'src/constants/navigation.ts', 'src/components/SegurosHub.tsx']) assert.ok(/'plantillas'/.test(rd(f)), f);
  assert.ok(/InsurerEnginePanel/.test(rd('src/components/SegurosHub.tsx')));
  assert.ok(/segurosSubTabsForRole\(effectiveRole\)/.test(rd('src/App.tsx')));
  assert.ok(/segurosTabs\.includes\(st\.id\)/.test(rd('src/components/layout/AppSidebar.tsx')));
});

await t('reglas sin publicar: el panel degrada a solo lectura con aviso (no botones que fallen)', () => {
  const ok = E.engineWriteGate({ readDenied: false, writeDenied: false, collectionsMissing: false });
  assert.deepEqual([ok.canWrite, ok.reason, ok.notice], [true, 'ok', '']);
  for (const g of [
    E.engineWriteGate({ readDenied: true, writeDenied: false, collectionsMissing: true }),
    E.engineWriteGate({ readDenied: false, writeDenied: true, collectionsMissing: false }),
  ]) {
    assert.equal(g.canWrite, false);
    assert.equal(g.reason, 'rules-not-published');
    assert.ok(/solo lectura hasta publicar/i.test(g.notice));
  }
  assert.equal(E.engineWriteGate({ readDenied: false, writeDenied: false, collectionsMissing: true }).reason, 'collections-missing');
  assert.ok(E.isPermissionDenied({ code: 'permission-denied', message: 'x' }));
  assert.ok(E.isPermissionDenied(new Error('Missing or insufficient permissions.')));
  assert.ok(E.isPermissionDenied({ code: 'storage/unauthorized' }));
  assert.ok(!E.isPermissionDenied(new Error('network down')) && !E.isPermissionDenied(null));
  const panel = fs.readFileSync(path.join(root, 'src/components/insurance/engine/InsurerEnginePanel.tsx'), 'utf8');
  assert.ok(/engineWriteGate/.test(panel) && /setWriteDenied\(true\)/.test(panel) && /disabled=\{[^}]*!canWrite/.test(panel));
});

await t('IA apagada (AI_MAPPING_ENABLED=false): la opción IA se ve «no disponible» y deshabilitada', () => {
  const off = E.aiAvailability({ enabled: false, hasProvider: false, role: 'coordinadora_seguros' });
  assert.equal(off.available, false);
  assert.ok(/desactivada/i.test(off.reason));
  const dlg = fs.readFileSync(path.join(root, 'src/components/insurance/engine/UploadTemplateDialog.tsx'), 'utf8');
  assert.ok(/disabled=\{!avail\.available\}/.test(dlg) && /no disponible/.test(dlg));
});

await t('accesibilidad del diálogo y la tabla (presencia de los atributos pedidos)', () => {
  const rd = (f) => fs.readFileSync(path.join(root, 'src/components/insurance/engine', f), 'utf8');
  const dlg = rd('UploadTemplateDialog.tsx');
  for (const re of [/useFocusTrap\(/, /onEscape/, /initialFocusRef: selectedRadioRef/, /aria-labelledby=\{titleId\}/, /max-h-\[90dvh\] overflow-y-auto/, /<fieldset/, /<legend/, /aria-describedby/, /role="status"/, /role="alert"/]) assert.ok(re.test(dlg), String(re));
  assert.ok(!/text-amber-600/.test(dlg) && /text-amber-800 dark:text-amber-300/.test(dlg) && /dark:text-rose-300/.test(dlg));
  const tbl = rd('TemplateFieldsTable.tsx');
  for (const re of [/<caption className="sr-only">/, /scope="col"/, /role="region"/, /tabIndex=\{0\}/, /w-5 h-5/, /min-h-\[44px\]/, /Aceptar sugerencia para \$\{/, /aria-hidden="true"/]) assert.ok(re.test(tbl), String(re));
  assert.ok(!/text-\[1[01]px\]/.test(tbl) && !/text-amber-600/.test(tbl));
  const panel = rd('InsurerEnginePanel.tsx');
  assert.ok(/aria-pressed=\{sel\}/.test(panel) && !/aria-current/.test(panel) && /FOCUS_RING/.test(panel) && /role="status"/.test(panel) && !/\bconfirm\(|\bprompt\(/.test(panel));
  assert.ok(/se abre en otra pestaña/.test(panel));
});

await t('tamaños de letra fijos en casillas conflictivas (revisión visual): Chubb 2026 (6.5 / 5.8 / 7 pt); Quálitas resumen 10.2 pt y fechas 11 pt', async () => {
  const { PDFDocument } = await import('pdf-lib');
  const size = async (bytes, name) => {
    const da = (await PDFDocument.load(bytes)).getForm().getTextField(name).acroField.getDefaultAppearance() ?? '';
    return Number(/([\d.]+)\s+Tf/.exec(da)?.[1]);
  };
  const q = await fillBuiltinInsurerPdf('qualitas', pdf('qualitas_informe.pdf'), GOLDEN_PATIENT, GOLDEN_PROFILE);
  const c = await fillBuiltinInsurerPdf('chubb', pdf('chubb_informe.pdf'), GOLDEN_PATIENT, GOLDEN_PROFILE);
  const cFull = await fillBuiltinInsurerPdf('chubb', pdf('chubb_informe.pdf'), FULL, FULL_PROFILE);
  assert.equal(await size(c.bytes ?? c, 'Signos_y_Sintomas'), 6.5);
  assert.equal(await size(c.bytes ?? c, 'Estudios_Laboratorio_Gabinete'), 6.5);
  assert.equal(await size(c.bytes ?? c, 'Tratamiento'), 5.8);
  assert.equal(await size(cFull.bytes ?? cFull, 'Complicaciones'), 7);
  assert.equal(await size(cFull.bytes ?? cFull, 'Hosp_Egreso_Dia'), 7);
  for (const n of ['Text139', 'Text140', 'Text145']) assert.equal(await size(q.bytes ?? q, n), 10.2, n);
  for (let n = 121; n <= 129; n++) assert.equal(await size(q.bytes ?? q, `Text${n}`), 11, `Text${n}`);
});

await t('tabla de casillas: sin ancho mínimo fijo, tarjetas en pantallas angostas, selector buscable y encabezado fijo', () => {
  const rd = (f) => fs.readFileSync(path.join(root, 'src/components/insurance/engine', f), 'utf8');
  const tbl = rd('TemplateFieldsTable.tsx');
  assert.ok(!/min-w-\[(180|640)px\]/.test(tbl));
  assert.ok(/block md:table/.test(tbl) && /md:sticky md:top-0/.test(tbl) && /max-h-\[70vh\] overflow-y-auto/.test(tbl) && /role="cell"/.test(tbl));
  assert.ok(/CanonicalPicker/.test(tbl) && !/<select[^>]*Origen de/.test(tbl));
  assert.ok(/aria-expanded/.test(rd('CanonicalPicker.tsx')) && /type="search"/.test(rd('CanonicalPicker.tsx')));
  const dlg = rd('UploadTemplateDialog.tsx');
  assert.ok(/flex items-start gap-3/.test(dlg) && /mt-0\.5 w-5 h-5/.test(dlg));
});

console.log('\n[Informes] paciente sin aseguradora / datos incompletos (no debe lanzar TypeError)');
const INSURERS = [
  { id: 'qualitas', nombre: 'Quálitas', formatos: [] },
  { id: 'chubb', nombre: 'Chubb', formatos: [] },
  { id: 'sin-nombre', nombre: undefined, formatos: [] },   // dato legado incompleto
  { id: undefined, nombre: '', formatos: [] },
];
await t('findInsurerForPatient: undefined, null, vacío y solo espacios devuelven undefined sin lanzar', () => {
  for (const v of [undefined, null, '', '   ', '\t\n']) assert.equal(findInsurerForPatient(v, INSURERS), undefined);
});
await t('findInsurerForPatient: «Desconocido», Particular, IMSS y valores no string no lanzan ni coinciden con aseguradoras sin nombre/id', () => {
  assert.equal(findInsurerForPatient('Desconocido', INSURERS), undefined);
  for (const v of ['Particular', 'IMSS', 'ISSSTE', 'Seguro Popular', 'Otra']) assert.equal(findInsurerForPatient(v, INSURERS), undefined);
  assert.equal(findInsurerForPatient(123, INSURERS), undefined);
  assert.equal(findInsurerForPatient('Desconocido', []), undefined);
});
await t('findInsurerForPatient: sigue encontrando Quálitas/Chubb (con acentos y mayúsculas) aun con aseguradoras incompletas en la lista', () => {
  assert.equal(findInsurerForPatient('QUÁLITAS', INSURERS)?.id, 'qualitas');
  assert.equal(findInsurerForPatient('  chubb seguros ', INSURERS)?.id, 'chubb');
  assert.equal(findInsurerForPatient('Quálitas Salud', INSURERS)?.id, 'qualitas');
});
await t('detectInsurerTemplate e isOnlyHistoriaClinicaInsurer toleran undefined/null/vacío', () => {
  for (const v of [undefined, null, '', '   ']) { assert.equal(detectInsurerTemplate(v), null); assert.equal(isOnlyHistoriaClinicaInsurer(v), false); }
  assert.equal(detectInsurerTemplate('Quálitas Salud'), 'qualitas');
  assert.equal(isOnlyHistoriaClinicaInsurer('Particular'), true);
});
await t('error de render en Seguros: pantalla accesible en español con Reintentar y Volver al inicio', () => {
  const eb = fs.readFileSync(path.join(root, 'src/components/layout/ClinicalErrorBoundary.tsx'), 'utf8');
  assert.ok(/role="alert"/.test(eb) && /tabIndex=\{-1\}/.test(eb) && /\.focus\(\)/.test(eb));
  assert.ok(/Reintentar/.test(eb) && /Volver al inicio/.test(eb) && /min-h-\[44px\]/.test(eb));
  const am = fs.readFileSync(path.join(root, 'src/components/layout/AppMainContent.tsx'), 'utf8');
  assert.ok(/fallbackTitle="No se pudo abrir Seguros" onBack=\{\(\) => onNavigate\('inicio'\)\}/.test(am));
});

console.log('\n[v40·1] Seguros > Informes: selector de paciente sin cambiar de vista');
const PTS = [
  { id: 'PAC-1', nombre: 'Desconocido', aseguradora: undefined },
  { id: 'PAC-2', nombre: 'Ana Quálitas', aseguradora: 'Quálitas' },
  { id: 'PAC-3', nombre: 'Beto Chubb', aseguradora: 'CHUBB Seguros' },
];
await t('resolveSegurosPatient: el elegido manda; si no, el activo; si tampoco, NINGUNO (nunca patients[0])', () => {
  assert.equal(resolveSegurosPatient(PTS, 'PAC-2', PTS[0]).id, 'PAC-2');
  assert.equal(resolveSegurosPatient(PTS, null, PTS[2]).id, 'PAC-3');
  assert.equal(resolveSegurosPatient(PTS, 'no-existe', PTS[2]).id, 'PAC-3');
  assert.equal(resolveSegurosPatient(PTS, null, undefined), null);
  assert.equal(resolveSegurosPatient(PTS, '', null), null);
  assert.equal(resolveSegurosPatient([], null, null), null);
});
await t('aseguradora por paciente elegido: Quálitas → Quálitas, Chubb → Chubb, «Desconocido» → ninguna (sin botón de autollenado)', () => {
  const ins = [{ id: 'qualitas', nombre: 'Quálitas', formatos: [] }, { id: 'chubb', nombre: 'Chubb', formatos: [] }];
  const pick = (id) => findInsurerForPatient(resolveSegurosPatient(PTS, id, null)?.aseguradora, ins)?.id;
  assert.equal(pick('PAC-2'), 'qualitas'); assert.equal(pick('PAC-3'), 'chubb'); assert.equal(pick('PAC-1'), undefined); assert.equal(pick(null), undefined);
});
await t('selectPatientQuiet existe, NO cambia de sección ni de pestaña y se pasa a SegurosHub; selectPatient normal queda para las demás vistas', () => {
  const nav = fs.readFileSync(path.join(root, 'src/hooks/useAppNavigation.ts'), 'utf8');
  const body = /const selectPatientQuiet = useCallback\(([\s\S]*?)\r?\n  \);/.exec(nav)?.[1] ?? '';
  assert.ok(body.includes('setSelectedPatientIdState') && body.includes('rememberRecentPatient') && body.includes('pushHistory({ section: activeSection, tab: activeTab'));
  assert.ok(!/setActiveSectionState|setActiveTabState|setIsSidebarOpen/.test(body), 'cambia de vista');
  assert.ok(/selectPatientQuiet,\r?\n/.test(nav));
  const am = fs.readFileSync(path.join(root, 'src/components/layout/AppMainContent.tsx'), 'utf8');
  assert.ok(/onGoUrgencias=\{\(\) => onNavigate\('urgencias'\)\}\r?\n\s+onSelectPatient=\{nav\.selectPatientQuiet\}/.test(am));
  assert.equal((am.match(/nav\.selectPatient\b/g) || []).length, 2);
});
await t('selector de Informes: label asociado, opción «Elige un paciente» sin paciente, 44 px y anillo de foco', () => {
  const sh = fs.readFileSync(path.join(root, 'src/components/SegurosHub.tsx'), 'utf8');
  assert.ok(/htmlFor="seguros-informe-paciente"/.test(sh) && /id="seguros-informe-paciente"/.test(sh));
  assert.ok(/Elige un paciente/.test(sh) && /min-h-\[44px\]/.test(sh) && /\$\{FOCUS_RING\}/.test(sh));
  assert.ok(!/patients\[0\]/.test(sh), 'no debe elegir patients[0]');
});

console.log('\n[v40·2] Informes: botones ≥ 44 px y foco de 3 px');
await t('Ver PDF, Vista previa en blanco, Sincronizar, Adjuntar Carta/Póliza y selectores traen min-h-[44px] y FOCUS_RING', () => {
  const inf = fs.readFileSync(path.join(root, 'src/components/InformeAseguradoraTab.tsx'), 'utf8');
  const vault = fs.readFileSync(path.join(root, 'src/components/insurance/InsurerDocumentsVault.tsx'), 'utf8');
  const btnOf = (src, needle) => {
    const i = src.indexOf(needle); assert.ok(i > 0, needle);
    const start = src.lastIndexOf('<button', i); return src.slice(start, src.indexOf('</button>', i));
  };
  for (const [src, needle] of [[inf, 'Ver PDF de ${f.nombre}'], [inf, 'Vista previa en blanco'], [inf, 'Sincronizar y Precargar'], [vault, 'Adjuntar Carta / Póliza']]) {
    const b = btnOf(src, needle);
    assert.ok(/min-h-\[44px\]/.test(b), `${needle}: sin min-h-[44px]`);
    assert.ok(/FOCUS_RING/.test(b), `${needle}: sin FOCUS_RING`);
  }
  assert.ok(!/px-2 py-1 rounded/.test(inf), 'quedan botones chicos px-2 py-1');
  assert.ok(/id="vault-doc-category"/.test(vault) && /htmlFor="vault-doc-category"/.test(vault));
});

console.log('\n[v40·3] Fechas inválidas: «—» en lugar de «Invalid Date»');
await t('formatReceptionDateTime / formatBirthDate / formatDateOrDash devuelven «—» con fecha vacía o inválida', () => {
  for (const bad of [undefined, '', '   ', 'no-es-fecha', 'Invalid Date', '31/31/2026', 'undefined']) {
    const r = formatReceptionDateTime(bad, undefined);
    assert.equal(r.fecha, '—', `fecha ${JSON.stringify(bad)}`); assert.equal(r.hora, '—'); assert.equal(r.full, '—');
    assert.ok(!/Invalid/i.test(JSON.stringify(r)));
    assert.equal(formatBirthDate(bad), '—'); assert.equal(formatDateOrDash(bad), '—');
  }
  assert.equal(formatDateOrDash(new Date('x')), '—'); assert.equal(formatDateOrDash(null), '—');
  // fecha inválida pero con hora capturada: se conserva la hora y la fecha va con «—»
  const r = formatReceptionDateTime('basura', '06:15 p.m.');
  assert.equal(r.fecha, '—'); assert.equal(r.hora, '06:15 p.m.'); assert.ok(!/Invalid/.test(r.full));
});
await t('fechas válidas (ISO, ISO con hora, d/m/a) siguen formateando y respetan el día local', () => {
  const iso = formatReceptionDateTime('2026-09-28', '07:05 a.m.');
  assert.match(iso.fecha, /28/); assert.match(iso.fecha, /2026/); assert.equal(iso.hora, '07:05 a.m.');
  assert.match(formatReceptionDateTime('28/09/2026', '1:00 p.m.').fecha, /28.*2026/);
  assert.match(formatReceptionDateTime('2026-09-28T14:30:00', undefined).hora, /2:30|02:30/);
  assert.match(formatBirthDate('1990-03-05'), /05.*1990/);
  assert.match(formatDateOrDash('2026-09-28'), /28.*2026/);
});
await t('el flujo de informe/finanzas no usa new Date(...).toLocale* directo con fechas de paciente/cargo', () => {
  const fin = fs.readFileSync(path.join(root, 'src/components/FinanzasTab.tsx'), 'utf8');
  assert.ok(!/new Date\(cargo\.fecha\)\.toLocaleDateString/.test(fin) && /formatDateOrDash\(cargo\.fecha\)/.test(fin));
});

console.log('\n[v40·4] Ruta móvil / búsqueda global a Seguros > Informes y Plantillas');
await t('atajos por rol: coordinadora y administradora → Informes+Plantillas; director → solo Informes; el resto → ninguno (sin acceso nuevo)', () => {
  const tabs = (role) => segurosShortcutsFor(getAllowedSections(role), role).map((x) => x.tab);
  assert.deepEqual(tabs('coordinadora_seguros'), ['informes', 'plantillas']);
  assert.deepEqual(tabs('administradora'), ['informes', 'plantillas']);
  assert.deepEqual(tabs('director'), ['informes']);
  const extra = Object.keys(ROLE_LABELS).filter((r) => !['coordinadora_seguros', 'administradora', 'director'].includes(r));
  assert.ok(extra.length >= 8, 'roles esperados');
  for (const r of extra) assert.deepEqual(tabs(r), [], `rol ${r} no debe recibir atajos`);
  // un rol con la subpestaña permitida pero SIN la sección (overlay del administrador) tampoco
  assert.deepEqual(segurosShortcutsFor(['inicio', 'pacientes'], 'coordinadora_seguros'), []);
  assert.deepEqual(segurosShortcutsFor(undefined, 'administradora'), []);
  // la sección sí está para estos roles (cubre el caso de la regla real)
  for (const r of ['coordinadora_seguros', 'administradora', 'director']) assert.ok(getAllowedSections(r).includes('aseguradoras'), r);
});
await t('menú «Más» y búsqueda global: botones ≥ 44 px, etiquetas accesibles, foco de 3 px y cableado en App', () => {
  const nav = fs.readFileSync(path.join(root, 'src/components/layout/MobileBottomNav.tsx'), 'utf8');
  assert.ok(/aria-label=\{sc\.label\}/.test(nav) && /aria-describedby=\{`seguros-sc-\$\{sc\.tab\}-hint`\}/.test(nav) && /min-h-\[44px\]/.test(nav) && /outline-\[3px\]/.test(nav));
  const pal = fs.readFileSync(path.join(root, 'src/components/CommandPalette.tsx'), 'utf8');
  assert.ok(/segurosTab: sc\.tab/.test(pal) && /onNavigateSegurosTab\(item\.segurosTab\)/.test(pal) && /min-h-\[44px\]/.test(pal));
  const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.ok(/segurosShortcutsFor\(allowedSections, effectiveRole\)/.test(app));
  assert.ok(/onSegurosShortcut=\{handleSegurosShortcut\}/.test(app) && /onNavigateSegurosTab=/.test(app));
  assert.ok(/handleSectionChange\('aseguradoras'\);\s*handleSegurosTabChange\(tab\)/.test(app));
});

await t('WCAG 2.5.3: el nombre accesible de los atajos contiene el texto visible; la pista va en aria-describedby', () => {
  const sc = segurosShortcutsFor(['aseguradoras'], 'administradora');
  assert.deepEqual(sc.map((x) => x.label), ['Seguros · Informes', 'Seguros · Plantillas']);
  assert.ok(sc.every((x) => !('ariaLabel' in x)), 'ya no hay un aria-label distinto del texto visible');
  const nav = fs.readFileSync(path.join(root, 'src/components/layout/MobileBottomNav.tsx'), 'utf8');
  const pal = fs.readFileSync(path.join(root, 'src/components/CommandPalette.tsx'), 'utf8');
  // MobileBottomNav: aria-label = sc.label (idéntico al texto visible {sc.label}); la pista tiene id y se referencia
  assert.ok(/aria-label=\{sc\.label\}/.test(nav) && /\{sc\.label\}<\/span>/.test(nav));
  assert.ok(/id=\{`seguros-sc-\$\{sc\.tab\}-hint`\}[^>]*>\{sc\.hint\}/.test(nav));
  // CommandPalette: aria-label = item.title (texto visible) y subtítulo referenciado por aria-describedby
  assert.ok(/aria-label=\{item\.segurosTab \? item\.title : undefined\}/.test(pal) && /aria-describedby=\{item\.segurosTab && item\.subtitle \? `\$\{item\.id\}-hint`/.test(pal) && /id=\{`\$\{item\.id\}-hint`\}/.test(pal));
  // Regla general en el paquete v40: todo aria-label con texto visible lo contiene (Ver PDF de …)
  const inf = fs.readFileSync(path.join(root, 'src/components/InformeAseguradoraTab.tsx'), 'utf8');
  assert.ok(/aria-label=\{`Ver PDF de \$\{f\.nombre\}`\}/.test(inf));
});

console.log('\n[v40·5] ClinicalErrorBoundary: «Sigue el error» y detalle técnico con teclado');
await t('si «Reintentar» vuelve a fallar se muestra «Sigue el error» (texto visible, dentro de role=alert, sin aria-live duplicado); <pre> con tabIndex=0', () => {
  const src = fs.readFileSync(path.join(root, 'src/components/layout/ClinicalErrorBoundary.tsx'), 'utf8');
  const alertAt = src.indexOf('role="alert"');
  const msgAt = src.indexOf('Sigue el error');
  assert.ok(alertAt > 0 && msgAt > alertAt, '«Sigue el error» debe estar dentro del contenedor role=alert');
  assert.ok(!/aria-live=/.test(src) && /stillFailing &&/.test(src), 'v41: role=alert ya es assertive; sin aria-live duplicado');
  assert.ok(/attempts: s\.attempts \+ 1, retried: true/.test(src), 'Reintentar cuenta el intento');
  assert.ok(/this\.state\.error !== prevState\.error/.test(src), 'el foco vuelve al título también cuando el reintento falla');
  assert.ok(/<pre\s+tabIndex=\{0\}/.test(src) && /overflow-auto/.test(src));
  assert.ok(/min-h-\[44px\]/.test(src) && /outline-\[3px\]/.test(src));
});

console.log('\n[v41·3] Pestaña de Seguros persistente al recargar');
await t('restoreSegurosSubTab restaura informes/plantillas/tarifario/cobranza y descarta valores viejos o inválidos', () => {
  for (const tab of ['cobranza', 'informes', 'tarifario', 'plantillas']) assert.equal(E.restoreSegurosSubTab(tab), tab);
  for (const bad of [null, undefined, '', 'facturas', 'tabuladores', 'formatos', 'aseguradoras', 'INFORMES', '__proto__']) assert.equal(E.restoreSegurosSubTab(bad), 'cobranza');
  const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.ok(/restoreSegurosSubTab\(saved\)/.test(app), 'App.tsx usa restoreSegurosSubTab al iniciar');
  assert.ok(!/\['cobranza', 'facturas'/.test(app), 'ya no queda la lista vieja de pestañas');
});

console.log('\n[v41·4a] parseFlexibleDate: año de 2 dígitos');
await t('d/m/yy suma 2000 (no 1926); d/m/yyyy y fechas imposibles siguen igual', () => {
  const ymd = (d) => d && [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
  assert.equal(ymd(parseFlexibleDate('3/10/26')), '2026-10-3');
  assert.equal(ymd(parseFlexibleDate('03/10/26')), '2026-10-3');
  assert.equal(ymd(parseFlexibleDate('3/10/05')), '2005-10-3');
  assert.equal(ymd(parseFlexibleDate('3/10/26 10:15')), '2026-10-3');
  assert.equal(ymd(parseFlexibleDate('03/10/2026')), '2026-10-3');
  assert.equal(ymd(parseFlexibleDate('03/10/1985')), '1985-10-3');
  assert.equal(ymd(parseFlexibleDate('2026-10-03')), '2026-10-3');
  assert.equal(parseFlexibleDate('31/31/26'), null);
  assert.equal(parseFlexibleDate('30/02/26'), null);
  assert.equal(parseFlexibleDate('3/10/'), null);
  assert.equal(parseFlexibleDate(''), null);
  assert.equal(parseReceptionInstant('3/10/26', '06:15 p.m.').getFullYear(), 2026);
});

console.log('\n[v41·4b] dailyItinerary: fecha inválida no cae a «ahora»');
await t('paciente sin fecha válida: «Sin fecha» al final en «Hoy»; fuera de otros filtros; con fecha válida no cambia', () => {
  const now = new Date();
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const mk = (id, extra) => ({ id, nombre: `P ${id}`, estado: 'En consulta', prioridad: 'Verde', ...extra });
  const pts = [mk('OK', { fechaIngreso: iso, horaRecepcion: '10:15 a.m.' }), mk('BAD', { fechaIngreso: 'Invalid Date' }), mk('EMPTY', { fechaIngreso: '', horaRecepcion: '09:00 a.m.' })];
  const hoy = buildDailyItinerary(pts, [], { mode: 'hoy' });
  assert.deepEqual(hoy.map((v) => v.patientId), ['OK', 'BAD', 'EMPTY'], 'los sin fecha van al final');
  const bad = hoy.find((v) => v.patientId === 'BAD');
  assert.equal(bad.timeLabel, NO_DATE_LABEL); assert.equal(bad.dateIso, undefined);
  assert.ok(bad.timeMs > now.getTime() * 2, 'no usa la hora actual');
  assert.equal(hoy.find((v) => v.patientId === 'EMPTY').timeLabel, NO_DATE_LABEL);
  const ok = hoy.find((v) => v.patientId === 'OK');
  assert.equal(ok.dateIso, iso); assert.match(ok.timeLabel, /10:15/);
  for (const mode of ['ayer', 'semana', 'mes']) assert.ok(!buildDailyItinerary(pts, [], { mode }).some((v) => v.patientId === 'BAD'), `fuera de «${mode}»`);
  assert.ok(!/\|\| new Date\(\);/.test(fs.readFileSync(path.join(root, 'src/utils/dailyItinerary.ts'), 'utf8').split('function patientTime')[1].split('NO_DATE_LABEL')[0]));
});

console.log('\n[v41·5c] «—» de fecha inválida: texto solo para lector «sin fecha»');
await t('DateValue: «—» aria-hidden + sr-only «sin fecha»; fecha válida sin cambios; y se usa en el encabezado', () => {
  const dash = renderToStaticMarkup(createElement(DateValue, { value: formatReceptionDateTime('Invalid Date', '').fecha }));
  assert.match(dash, /<span aria-hidden="true">—<\/span><span class="sr-only">sin fecha<\/span>/);
  assert.equal(renderToStaticMarkup(createElement(DateValue, { value: '28 sep 2026' })), '28 sep 2026');
  const banner = fs.readFileSync(path.join(root, 'src/components/layout/PatientBanner.tsx'), 'utf8');
  assert.ok(/<DateValue value=\{hora\}/.test(banner) && /<DateValue value=\{fecha\}/.test(banner) && /date \? <DateValue value=\{value\}/.test(banner));
});

console.log('\n[v41·5a] Foco de «Reintentar» en oscuro');
await t('ClinicalErrorBoundary fuerza outline azul 700 sin box-shadow (pisa .dark .his-btn:focus-visible)', () => {
  const src = fs.readFileSync(path.join(root, 'src/components/layout/ClinicalErrorBoundary.tsx'), 'utf8');
  assert.ok(/focus-visible:!outline-blue-700/.test(src) && /focus-visible:!shadow-none/.test(src));
  const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  assert.ok(/\.dark \.his-btn:focus-visible/.test(css), 'la regla global sigue existiendo para el resto de la app');
});

console.log('\n[v41·5f] ClinicalErrorBoundary: foco en el primer montaje');
await t('componentDidMount enfoca el título cuando ya hay error al montar (la comprobación en navegador está en el arnés)', () => {
  const src = fs.readFileSync(path.join(root, 'src/components/layout/ClinicalErrorBoundary.tsx'), 'utf8');
  assert.ok(/componentDidMount\(\) \{[^}]*this\.state\.error\) this\.titleRef\.current\?\.focus\(\)/s.test(src));
});

console.log('\n[v41·5g] Barra inferior: nombre accesible contiene el texto visible (WCAG 2.5.3)');
await t('todo shortLabel está contenido en su nombre accesible; «Chat» ya no se llama solo «Comunicación»', () => {
  const norm = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  for (const s of APP_SECTIONS) {
    const visible = s.shortLabel ?? s.label;
    assert.ok(norm(sectionAccessibleName(s)).includes(norm(visible)), `${s.id}: «${sectionAccessibleName(s)}» no contiene «${visible}»`);
  }
  const chat = APP_SECTIONS.find((s) => s.id === 'comunicacion');
  assert.equal(sectionAccessibleName(chat), 'Chat · Comunicación');
  assert.equal(sectionAccessibleName(APP_SECTIONS.find((s) => s.id === 'agenda')), 'Agenda Quirúrgica');
  const nav = fs.readFileSync(path.join(root, 'src/components/layout/MobileBottomNav.tsx'), 'utf8');
  assert.ok(/aria-label=\{sectionAccessibleName\(s\)\}/.test(nav) && !/aria-label=\{s\.label\}\s*>\s*<Icon/.test(nav));
});

console.log('\n[v41·5d] «Cerrar» del panel «Más» con foco cian');
await t('el botón «Cerrar» del panel «Más» usa el FOCUS_RING cian del panel', () => {
  const nav = fs.readFileSync(path.join(root, 'src/components/layout/MobileBottomNav.tsx'), 'utf8');
  assert.ok(/\$\{FOCUS_RING\}`\}\s*aria-label="Cerrar"/.test(nav));
  assert.ok(/focus-visible:outline-cyan-300/.test(nav.split('const FOCUS_RING')[1].split(';')[0]));
});

console.log('\n[v41·5e] Textos nuevos de v40 ≥ 11 px');
await t('encabezados del panel «Más» y pista de los atajos de Seguros usan 11 px (no 10 px)', () => {
  const nav = fs.readFileSync(path.join(root, 'src/components/layout/MobileBottomNav.tsx'), 'utf8');
  assert.equal((nav.match(/text-\[11px\] uppercase font-bold tracking-wider text-slate-300/g) || []).length, 3);
  assert.ok(/text-\[11px\] text-slate-300 block leading-tight">\{sc\.hint\}/.test(nav));
  assert.ok(!/text-\[10px\] uppercase font-bold tracking-wider text-slate-300 px-1 block mb-1\.5/.test(nav));
});

console.log('\n[v41·6a] Pie de impresión legible');
await t('pie de impresión: asFooter delega al pie configurable legible (#1e293b/#64748b, sin 8.5 px #777)', () => {
  const src = fs.readFileSync(path.join(root, 'src/utils/printOfficialClinical.ts'), 'utf8');
  const cfg = fs.readFileSync(path.join(root, 'src/types/printConfig.ts'), 'utf8');
  assert.ok(/buildConfigurableFooterHtml\(\{ branding: b \}\)/.test(src) && !/font-size:8\.5px;color:#777/.test(src));
  assert.ok(/font-size:9\.5pt/.test(cfg) && /#64748b/.test(cfg));
});

console.log('\n[v41·6b] FOCUS_RING sin anillo ring doble');
await t('FOCUS_RING anula ring y ring-offset en focus-visible (solo queda el contorno de 3 px)', () => {
  const src = fs.readFileSync(path.join(root, 'src/components/insurance/engine/focus.ts'), 'utf8');
  assert.ok(/focus-visible:ring-0/.test(src) && /focus-visible:ring-offset-0/.test(src) && /outline-\[3px\]/.test(src));
});

console.log('\n[v41·1-2] Bóveda de documentos y botón de autollenado');
await t('bóveda: sin documento de demo, key por paciente, aviso honesto en role=status; sin descarga con url «#»', () => {
  const v = fs.readFileSync(path.join(root, 'src/components/insurance/InsurerDocumentsVault.tsx'), 'utf8');
  assert.ok(!/Carta_Garantia_\$\{/.test(v) && !/245 KB/.test(v) && /useState<VaultDoc\[\]>\(\[\]\)/.test(v), 'sin demo');
  assert.ok(!/exitosamente a la póliza/.test(v) && /Adjuntado solo en esta sesión; no se guarda en el expediente/.test(v));
  assert.ok(/role="status"/.test(v) && /doc\.url !== '#' &&/.test(v), 'región status y Descargar solo con archivo real');
  assert.ok(/URL\.revokeObjectURL/.test(v), 'libera los blob: temporales');
  assert.ok(!/ref=\{[^}]*\}[^>]*\bupload\(|uploadBytes|firebase\/storage/.test(v), 'no implementa guardado real');
  const inf = fs.readFileSync(path.join(root, 'src/components/InformeAseguradoraTab.tsx'), 'utf8');
  assert.ok(/<InsurerDocumentsVault key=\{patient\.id\} /.test(inf), 'estado reiniciado al cambiar de paciente');
});
await t('autollenar: sin aseguradora reconocida y sin elección no se ofrece «Autollenar informe PDF (…)» de la primera compañía', () => {
  const inf = fs.readFileSync(path.join(root, 'src/components/InformeAseguradoraTab.tsx'), 'utf8');
  assert.ok(/const needsInsurerPick = !selected && !patientInsurer && insurers\.length > 0;/.test(inf));
  assert.ok(/const isAutoFillable = capability\.capable && !needsInsurerPick;/.test(inf));
  assert.ok(/needsInsurerPick \? '' : insurers\[0\]\?\.id/.test(inf), 'no resalta una compañía por defecto');
});

console.log('\n[v41·2b] La compañía elegida a mano no se arrastra a otro paciente');
await t('SegurosHub monta InformeAseguradoraTab con key=paciente (reinicia la compañía elegida, sincronización y avisos)', () => {
  const hub = fs.readFileSync(path.join(root, 'src/components/SegurosHub.tsx'), 'utf8');
  assert.ok(/<InformeAseguradoraTab\s+key=\{activeSelectedPatient\.id\}/.test(hub));
});

console.log('\n[v41·SW] Service worker');
await t('public/sw.js: caché mediswift-shell-v158', () => {
  assert.match(fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8'), /const CACHE = 'mediswift-shell-v158';/);
});

console.log('\n[Universal] Autollenado habilitado para cualquier aseguradora o convenio con campos asignados');
await t('capacidad universal: Seguros Atlas / MAPFRE / Convenio Láser con PDF, motor o plantilla habilitan autofill (sin restringir a Quálitas/Chubb)', () => {
  const capAtlasMapped = hasInsurerAutofillCapability({
    insurer: {
      id: 'seguros-atlas',
      nombre: 'Seguros Atlas',
      formatos: [{
        id: 'fmt1',
        nombre: 'Informe Médico Atlas',
        pdfUrl: 'https://example.test/atlas.pdf',
        fieldMap: [{ pdfField: 'Paciente', hcKey: 'nombre' }],
      }],
    },
  });
  assert.equal(capAtlasMapped.capable, true);
  assert.equal(capAtlasMapped.sourceKind, 'mapped_pdf');

  const capGeneralEngine = hasInsurerAutofillCapability({
    insurer: { id: 'general-seguros', nombre: 'General de Seguros', formatos: [] },
    hasPublishedEngineFormat: true,
  });
  assert.equal(capGeneralEngine.capable, true);
  assert.equal(capGeneralEngine.sourceKind, 'engine');

  const mapfreSheetTpl = {
    id: 'mapfre_informe',
    name: 'MAPFRE — Informe médico',
    insurerKey: 'mapfre',
    kind: 'sheet',
    fields: [{ id: 'nombre_paciente', label: 'Paciente', mappedHcField: 'nombre' }],
    createdAt: 1,
    updatedAt: 1,
  };
  const capMapfreSheet = hasInsurerAutofillCapability({
    insurer: { id: 'mapfre', nombre: 'MAPFRE', formatos: [] },
    templates: [mapfreSheetTpl],
  });
  assert.equal(capMapfreSheet.capable, true);
  assert.equal(capMapfreSheet.sourceKind, 'dynamic_sheet');
  assert.equal(findMatchingTemplatesForInsurer({ id: 'mapfre', nombre: 'MAPFRE', formatos: [] }, 'MAPFRE', [mapfreSheetTpl]).length, 1);

  const capLaserWithPdf = hasInsurerAutofillCapability({
    insurer: {
      id: 'convenio-laser',
      nombre: 'Convenio Láser',
      formatos: [{ id: 'f', nombre: 'Pase', pdfUrl: 'https://example.test/laser.pdf' }],
    },
  });
  assert.equal(capLaserWithPdf.capable, true);
  assert.equal(capLaserWithPdf.sheetOnlyNoConfig, false);

  const capParticularSinConfig = hasInsurerAutofillCapability({
    insurerName: 'Particular',
    templates: [mapfreSheetTpl],
  });
  assert.equal(capParticularSinConfig.capable, false);
  assert.equal(capParticularSinConfig.sheetOnlyNoConfig, true);
});

await t('fillDynamicPdfTemplateBytes llena un PDF AcroForm de cualquier aseguradora (Seguros Atlas) con campos mapeados y valor por defecto', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 800]);
  const form = doc.getForm();
  const fNombre = form.createTextField('nombre_asegurado');
  fNombre.addToPage(page, { x: 40, y: 700, width: 250, height: 20 });
  const fDx = form.createTextField('dx_principal');
  fDx.addToPage(page, { x: 40, y: 660, width: 250, height: 20 });
  const fFijo = form.createTextField('convenio_tag');
  fFijo.addToPage(page, { x: 40, y: 620, width: 200, height: 20 });
  const fUrg = form.createCheckBox('marca_atencion');
  fUrg.addToPage(page, { x: 40, y: 580, width: 14, height: 14 });
  const rawBytes = await doc.save();

  const atlasTpl = {
    name: 'Seguros Atlas — Informe Médico',
    fields: [
      { id: 'nombre_asegurado', label: 'nombre_asegurado', mappedHcField: 'nombre' },
      { id: 'dx_principal', label: 'dx_principal', mappedHcField: 'dx' },
      { id: 'convenio_tag', label: 'convenio_tag', mappedHcField: null, defaultValue: 'HOSPITAL CONVENIO' },
      { id: 'marca_atencion', label: 'marca_atencion', mappedHcField: 'marcaX' },
    ],
  };

  const filled = await fillDynamicPdfTemplateBytes(rawBytes, atlasTpl, GOLDEN_PATIENT, GOLDEN_PROFILE);
  const out = await dump(filled.bytes);
  assert.match(out.nombre_asegurado, /Mar[ií]a|L[oó]pez/i);
  assert.ok(out.dx_principal.trim().length > 5);
  assert.equal(out.convenio_tag, 'HOSPITAL CONVENIO');
  assert.equal(out.marca_atencion, '[x]');
});

await t('UI sin mensajes restrictivos exclusivos a Quálitas o CHUBB ni bloqueo de publicación en AcheSwift', () => {
  const panel = fs.readFileSync(path.join(root, 'src/components/InsurerPdfPanel.tsx'), 'utf8');
  assert.ok(!/CHUBB y Quálitas están configuradas|Disponible: CHUBB y Quálitas/.test(panel));
  const enginePanel = fs.readFileSync(path.join(root, 'src/components/insurance/engine/InsurerEnginePanel.tsx'), 'utf8');
  assert.ok(!/No se promete autollenado hasta publicar su formato/.test(enginePanel));
  const acheHtml = fs.readFileSync(path.join(root, 'public/ache-swift/index.html'), 'utf8');
  assert.ok(!/SOLO puedes publicar el formato oficial si la aseguradora seleccionada es/i.test(acheHtml));
});

console.log('\n[CHUBB 2026] Plantilla 1 página (71 campos), no truncamiento de Tratamiento y paridad AcheSwift');
await t('public/pdfs/chubb_informe.pdf tiene 1 página Carta, 71 campos AcroForm y Firma_Paciente queda en blanco', async () => {
  const doc = await PDFDocument.load(pdf('chubb_informe.pdf'));
  assert.equal(doc.getPageCount(), 1);
  assert.equal(doc.getForm().getFields().length, 71);
  assert.equal(E.CHUBB_INFORME_FIELDS.length, 70);
  assert.ok(!E.CHUBB_INFORME_FIELDS.some((f) => f.pdfField === 'Firma_Paciente'));
  const emptySig = await eng('chubb', FULL, FULL_PROFILE);
  assert.equal(emptySig.Firma_Paciente, '');
});

await t('CHUBB 2026 no trunca Tratamiento >200 caracteres y AcheSwift maneja 1:1 todos los campos 2026', async () => {
  const longTx = 'Analgesia multimodal IV, inmovilización estricta, vigilancia neurológica cada 4 horas, profilaxis antitrombótica y seguimiento por traumatología en consulta externa tras egreso.';
  assert.ok(longTx.length > 170);
  const pLong = structuredClone(GOLDEN_PATIENT);
  pLong.historiaClinicaNom004.tratamientoPlan = longTx + ' Indicaciones completas sin corte.';
  const filled = await eng('chubb', pLong);
  assert.ok(filled.Tratamiento.includes('Indicaciones completas sin corte.'), filled.Tratamiento);

  const { acheSwiftToNom004, acheSwiftToMediSwiftPatient, mediSwiftToAcheSwiftFormData } = await import('../src/utils/acheSwiftAdapter.ts');
  const formIn = {
    nombre: 'Carlos Vega Ruiz',
    ocupacion: 'Contador Público',
    causa_atencion_chubb: 'accidente',
    tipo_padecimiento: 'agudo',
    referido: 'Dra. Morales',
    relacionado_otro: 'si',
    relacionado_otro_cual: 'Lumbalgia previa',
    cpt: '99284',
    complicaciones: 'Ninguna',
    incapacidad_tipo: 'temporal',
    incapacidad_inicio: '2026-10-01',
    incapacidad_termino: '2026-10-15',
    terapias_inicio: '2026-10-16',
    ped_gesta: '1',
    ped_cpn: '7',
  };
  const nom = acheSwiftToNom004(formIn, { pacienteId: 'P-CHUBB-1' });
  assert.equal(nom.demograficos?.ocupacion, 'Contador Público');
  assert.equal(nom.siniestro?.causaAtencion, 'accidente');
  assert.equal(nom.siniestro?.relacionadoOtroCual, 'Lumbalgia previa');
  assert.equal(nom.siniestro?.cpt, '99284');
  assert.equal(nom.siniestro?.complicaciones, 'Ninguna');
  assert.equal(nom.siniestro?.incapacidadTipo, 'temporal');
  assert.equal(nom.siniestro?.incapacidadInicio, '2026-10-01');
  assert.equal(nom.siniestro?.incapacidadTermino, '2026-10-15');
  assert.equal(nom.siniestro?.terapiasInicio, '2026-10-16');
  assert.equal(nom.pediatrico?.gesta, '1');
  assert.equal(nom.pediatrico?.cpn, '7');

  const pat = acheSwiftToMediSwiftPatient(formIn, { existing: { id: 'P-CHUBB-1' } });
  assert.equal(pat.ocupacion, 'Contador Público');

  const roundtrip = mediSwiftToAcheSwiftFormData(pat, 'P-CHUBB-1');
  assert.equal(roundtrip.ocupacion, 'Contador Público');
  assert.equal(roundtrip.causa_atencion_chubb, 'accidente');
  assert.equal(roundtrip.relacionado_otro_cual, 'Lumbalgia previa');
  assert.equal(roundtrip.cpt, '99284');
  assert.equal(roundtrip.complicaciones, 'Ninguna');
  assert.equal(roundtrip.incapacidad_tipo, 'temporal');
  assert.equal(roundtrip.incapacidad_inicio, '2026-10-01');
  assert.equal(roundtrip.incapacidad_termino, '2026-10-15');
  assert.equal(roundtrip.terapias_inicio, '2026-10-16');
  assert.equal(roundtrip.ped_gesta, '1');
  assert.equal(roundtrip.ped_cpn, '7');
});

await t('fieldMap con entradas sin asignar (hcKey vacío) no se considera mapped_pdf ni genera PDF vacío', () => {
  const capUnassigned = hasInsurerAutofillCapability({
    insurer: {
      id: 'otra-aseg',
      nombre: 'Aseguradora Nueva',
      formatos: [{
        id: 'fmt-empty',
        nombre: 'Formato Nuevo',
        pdfUrl: 'https://example.test/nuevo.pdf',
        fieldMap: [{ pdfField: 'Campo1', hcKey: '' }, { pdfField: 'Campo2', hcKey: '' }],
      }],
    },
  });
  assert.equal(capUnassigned.hasMappedFormat, false);
  assert.equal(capUnassigned.sourceKind, 'acroform_pdf');
  const { fields } = E.legacyFieldMapToFields([{ pdfField: 'Campo1', hcKey: '' }]);
  assert.equal(fields.length, 0);
  const resSrc = fs.readFileSync(path.join(root, 'src/insurance/resolveInsurerAutofill.ts'), 'utf8');
  assert.ok(/preferExplicitActiveFormatMap/.test(resSrc) && /assignedBindings/.test(resSrc));
});

await t('CHUBB Referido_Cual usa fuente de 6.5 pt en MediSwift y AcheSwift, y SegurosHub expone selector de subpestañas', () => {
  const refField = E.CHUBB_INFORME_FIELDS.find((f) => f.pdfField === 'Referido_Cual');
  assert.equal(refField?.fontSize, 6.5);
  const acheHtml = fs.readFileSync(path.join(root, 'public/ache-swift/index.html'), 'utf8');
  assert.match(acheHtml, /\['Referido_Cual', refSi \? refRaw : '', 6\.5\]/);
  const hub = fs.readFileSync(path.join(root, 'src/components/SegurosHub.tsx'), 'utf8');
  assert.ok(/aria-label="Vistas de Seguros y Finanzas"/.test(hub) && /handleSubTabSelect/.test(hub));
});

console.log(`\n${failures.length ? '✗' : '✓'} ${passed} pruebas OK, ${failures.length} con fallas`);
if (failures.length) { console.log('FALLAS:\n - ' + failures.join('\n - ')); process.exit(1); }
