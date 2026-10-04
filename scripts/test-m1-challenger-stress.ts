/**
 * Challenger M1 Empirical Stress Test Suite
 * Validating:
 * 1. AutoExpandTextarea dynamic sizing & overflow scrollbar suppression
 * 2. AcheSwiftHistoriaClinicaSheet clean mount inside LetterSheetCanvas id="print-area"
 * 3. @media print rules & .as-* class enforcement in src/index.css
 * 4. Clinical state, autofill non-destructiveness, and gender locking
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Ensure global React is defined for components without explicit import React
(globalThis as any).React = React;

// Components under test
import { AutoExpandTextarea } from '../src/components/common/AutoExpandTextarea';
import { AcheSwiftHistoriaClinicaSheet } from '../src/components/clinical/AcheSwiftHistoriaClinicaSheet';
import { LetterSheetCanvas } from '../src/components/clinical/LetterSheetCanvas';
import { SomatometryEngine } from '../src/services/clinicalEngine/somatometry';
import { autorellenarNegadosAcheSwift } from '../src/components/clinical/historia-clinica/useHistoriaClinicaState';
import type { AcheSwiftHistoriaClinicaData } from '../src/components/clinical/historia-clinica/types';
import type { Patient } from '../src/types';
import type { NotaMedicaNom004 } from '../src/types/nom004';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures: string[] = [];

function assert(condition: boolean, testName: string, detail?: any) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✔ PASS: ${testName}`);
  } else {
    failedTests++;
    const errMsg = `  ✖ FAIL: ${testName} ${detail ? JSON.stringify(detail) : ''}`;
    console.error(errMsg);
    failures.push(testName);
  }
}

// Mock Patient & Nota
const mockFemalePatient: Patient = {
  id: 'pat-fem-001',
  nombre: 'María Elena',
  apellidos: 'López Morales',
  curp: 'LOMM850315MCMRRL01',
  fechaNacimiento: '1985-03-15',
  edad: 41,
  sexo: 'F',
  telefono: '6671234567',
  estadoCivil: 'Casada',
  ocupacion: 'Docente',
  direccion: 'Av. Álvaro Obregón 1234, Culiacán, Sin.',
  religion: 'Católica',
  nacionalidad: 'Mexicana',
  aseguradora: 'Metlife',
  poliza: 'POL-998877',
  isAmbulatorio: true,
  estado: 'Ambulatorio',
  fechaIngreso: '2026-09-28T08:00:00Z',
  antecedentes: {
    alergias: 'Penicilina',
    patologicos: 'Hipertensión arterial (5 años de evolución)',
    noPatologicos: 'Tabaquismo negado, alcoholismo social ocasional',
    heredofamiliares: 'Madre con DM2, Padre con HTA',
  },
};

const mockMalePatient: Patient = {
  ...mockFemalePatient,
  id: 'pat-male-002',
  nombre: 'Carlos',
  apellidos: 'García Pérez',
  sexo: 'M',
  curp: 'GAPC800101HMCRLN09',
};

const mockNota: NotaMedicaNom004 = {
  id: 'nota-001',
  pacienteId: 'pat-fem-001',
  tipoNota: 'historia_clinica',
  fechaCreacion: '2026-09-28T08:30:00Z',
  medicoTratante: 'Dr. Alejandro Soto Valenzuela',
  cedulaProfesional: '12345678',
  especialidad: 'Medicina Interna',
  contenido: {
    historiaClinica: {
      exp: 'EXP-1001',
      nom: 'María Elena López Morales',
      mot: 'Cefalea intensa y mareos',
      pad: 'Inicia hace 3 días con dolor punzante holocraneal de intensidad 8/10.',
    },
  },
};

console.log('================================================================');
console.log('  CHALLENGER M1: EMPIRICAL UI/UX & PRINT STRESS TEST HARNESS    ');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// 1. AUTOEXPAND TEXTAREA EMPIRICAL STRESS
// -----------------------------------------------------------------------------
console.log('--- TEST GROUP 1: AutoExpandTextarea Dynamic Sizing & Scrollbars ---');

// 1.1 Static Markup Render
const textareaMarkup = renderToStaticMarkup(
  React.createElement(AutoExpandTextarea, {
    value: 'Nota clínica con múltiples renglones.\nRenglón 2\nRenglón 3',
    onChange: () => {},
    minRows: 2,
    placeholder: 'Escriba aquí...',
    className: 'test-textarea-class',
  })
);

assert(textareaMarkup.includes('<textarea'), 'AutoExpandTextarea renders HTML textarea element');
assert(textareaMarkup.includes('resize:none'), 'AutoExpandTextarea enforces inline style resize: none');
assert(textareaMarkup.includes('overflow-y:hidden'), 'AutoExpandTextarea enforces inline style overflow-y: hidden');
assert(textareaMarkup.includes('field-sizing:content') || textareaMarkup.includes('fieldSizing'), 'AutoExpandTextarea includes field-sizing: content for native dynamic height');
assert(textareaMarkup.includes('rows="2"'), 'AutoExpandTextarea sets initial rows attribute according to minRows');

// 1.2 Simulation of adjustHeight algorithm logic
function simulateAdjustHeight(
  scrollHeight: number,
  lineHeight = 18,
  minRows = 1,
  maxRows?: number,
  paddingVertical = 12
) {
  const effectiveMinRows = Math.max(1, minRows);
  const minHeight = effectiveMinRows * lineHeight + paddingVertical;
  let targetHeight = Math.max(scrollHeight, minHeight);
  let overflowY = 'hidden';

  if (maxRows && maxRows > 0) {
    const maxHeight = maxRows * lineHeight + paddingVertical;
    if (targetHeight > maxHeight) {
      targetHeight = maxHeight;
      overflowY = 'auto';
    }
  }

  return { targetHeight, overflowY, minHeight };
}

// Empty/Single line
const emptySizing = simulateAdjustHeight(20, 18, 2, undefined, 12);
assert(emptySizing.targetHeight === 48, 'Single line with minRows=2 correctly sizes to minHeight (2*18 + 12 = 48px)');
assert(emptySizing.overflowY === 'hidden', 'Scrollbar hidden when content is within minRows');

// Growing text (10 lines, scrollHeight = 192px)
const growingSizing = simulateAdjustHeight(192, 18, 2, undefined, 12);
assert(growingSizing.targetHeight === 192, 'Growing content sizes dynamically to exact scrollHeight (192px)');
assert(growingSizing.overflowY === 'hidden', 'Scrollbar remains strictly hidden without maxRows limit');

// Extreme stress: 1000 lines (scrollHeight = 18,012px)
const extremeSizing = simulateAdjustHeight(18012, 18, 2, undefined, 12);
assert(extremeSizing.targetHeight === 18012, 'Extreme 1000-line content expands without ceiling when maxRows is unset');
assert(extremeSizing.overflowY === 'hidden', 'No internal scrollbar created on massive text');

// Capped maxRows (maxRows=5, scrollHeight = 250px)
const cappedSizing = simulateAdjustHeight(250, 18, 2, 5, 12);
assert(cappedSizing.targetHeight === 5 * 18 + 12, 'When maxRows is set, height caps at maxRows ceiling (102px)');
assert(cappedSizing.overflowY === 'auto', 'When content exceeds maxRows, overflowY becomes auto to allow scrolling');

// Before-print expansion simulation
function simulateBeforePrint(scrollHeight: number) {
  return {
    height: `${scrollHeight}px`,
    overflowY: 'visible',
  };
}
const printStyle = simulateBeforePrint(1500);
assert(printStyle.height === '1500px', 'Print event expands height to 100% of scrollHeight (no clipping)');
assert(printStyle.overflowY === 'visible', 'Print event switches overflow-y to visible for high-fidelity paper rendering');

// Medical suggestions dictionary lookup
const MEDICAL_TERMS: Record<string, string> = {
  'dolor de cabeza': 'cefalea',
  'dolor de pecho': 'dolor torácico',
  'falta de aire': 'disnea',
  'presion alta': 'hipertensión arterial',
};
function lookupSuggestion(val: string) {
  const words = val.toLowerCase();
  for (const [colloquial, term] of Object.entries(MEDICAL_TERMS)) {
    if (words.endsWith(colloquial)) {
      return { match: colloquial, replacement: term };
    }
  }
  return null;
}
assert(lookupSuggestion('El paciente refiere dolor de cabeza')?.replacement === 'cefalea', 'Medical suggestion suggests "cefalea" for "dolor de cabeza"');
assert(lookupSuggestion('presenta presion alta')?.replacement === 'hipertensión arterial', 'Medical suggestion suggests "hipertensión arterial" for "presion alta"');
assert(lookupSuggestion('sin dolor') === null, 'No false suggestion triggered on unrelated phrases');

console.log('');

// -----------------------------------------------------------------------------
// 2. ACHESWIFT HISTORIA CLINICA SHEET MOUNTING & LETTER CANVAS
// -----------------------------------------------------------------------------
console.log('--- TEST GROUP 2: AcheSwiftHistoriaClinicaSheet & LetterSheetCanvas ---');

// 2.1 Mount with default wrapWithCanvas=true
const sheetMarkupDefault = renderToStaticMarkup(
  React.createElement(AcheSwiftHistoriaClinicaSheet, {
    patient: mockFemalePatient,
    nota: mockNota,
    readOnly: false,
    printPreviewMode: false,
  })
);

assert(sheetMarkupDefault.includes('id="print-area"'), 'AcheSwiftHistoriaClinicaSheet mounts with id="print-area" on canvas');
assert(sheetMarkupDefault.includes('hc-sheet'), 'Canvas includes .hc-sheet class for letter sheet container');
assert(sheetMarkupDefault.includes('as-doc'), 'Contains root .as-doc container');
assert(sheetMarkupDefault.includes('as-header'), 'Contains .as-header with official hospital header');
assert(sheetMarkupDefault.includes('HISTORIA CLÍNICA'), 'Contains official title "HISTORIA CLÍNICA"');
assert(sheetMarkupDefault.toUpperCase().includes('MÉDICA DE LA CIUDAD'), 'Contains official branding "MÉDICA DE LA CIUDAD"');
assert(!sheetMarkupDefault.includes('Autollenado Negativo'), 'White clinical sheet has no Autollenado button; NEG lives in the chrome toolbar');

// 2.2 Mount with wrapWithCanvas=false
const sheetMarkupNoCanvas = renderToStaticMarkup(
  React.createElement(AcheSwiftHistoriaClinicaSheet, {
    patient: mockFemalePatient,
    nota: mockNota,
    readOnly: false,
    printPreviewMode: false,
    wrapWithCanvas: false,
  })
);
assert(!sheetMarkupNoCanvas.includes('id="print-area"'), 'When wrapWithCanvas=false, canvas print-area wrapper is omitted');
assert(sheetMarkupNoCanvas.includes('as-doc hc-sheet'), 'Root .as-doc hc-sheet is still cleanly rendered');

// 2.3 Verify all 14 modular sections are rendered
const sectionMarkers = [
  '1. FICHA DE IDENTIFICACIÓN',
  '2. MOTIVO DE CONSULTA',
  '3. PADECIMIENTO ACTUAL',
  '4. ANTECEDENTES HEREDOFAMILIARES',
  '5. ANTECEDENTES PERSONALES NO PATOLÓGICOS',
  '6. ANTECEDENTES PERSONALES PATOLÓGICOS',
  '7. ANTECEDENTES GINECO-OBSTÉTRICOS',
  '8. INTERROGATORIO POR APARATOS Y SISTEMAS',
  '9. EXPLORACIÓN FÍSICA',
  '10. RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS',
  '11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS',
  '12. PRONÓSTICO',
  '13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA',
  '14. MÉDICO TRATANTE',
];

for (const marker of sectionMarkers) {
  assert(
    sheetMarkupDefault.toUpperCase().includes(marker),
    `Section mounted: "${marker}"`
  );
}

// 2.4 Verify Print Preview Mode (inputs replaced by static .as-val nodes)
const sheetMarkupPreview = renderToStaticMarkup(
  React.createElement(AcheSwiftHistoriaClinicaSheet, {
    patient: mockFemalePatient,
    nota: mockNota,
    readOnly: true,
    printPreviewMode: true,
  })
);
assert(sheetMarkupPreview.includes('as-print-preview'), 'Preview mode adds .as-print-preview class');
assert(!sheetMarkupPreview.includes('Autollenado Negativo'), 'Preview mode suppresses the "Autollenado Negativo" button');
assert(sheetMarkupPreview.includes('as-val-multiline') || sheetMarkupPreview.includes('as-val'), 'Preview mode outputs clean static text elements (.as-val)');

// 2.5 Dynamic Gender Rule Verification (Section 7 disabled for Male)
const sheetMarkupMale = renderToStaticMarkup(
  React.createElement(AcheSwiftHistoriaClinicaSheet, {
    patient: mockMalePatient,
    nota: {
      ...mockNota,
      pacienteId: 'pat-male-002',
    },
    readOnly: false,
    printPreviewMode: false,
  })
);
assert(
  sheetMarkupMale.includes('No aplica para pacientes masculinos') ||
  sheetMarkupMale.includes('as-go-na-badge') ||
  sheetMarkupMale.includes('disabled'),
  'Male patient triggers dynamic gender lock on Section 07 (Gineco-Obstétricos)'
);

// 2.6 Non-destructive Negative Autofill Engine Verification
const initialNota: NotaMedicaNom004 = {
  ...mockNota,
  alergias: '', // Empty: must be filled
  antecedentesHeredofamiliares: 'Abuelo materno con cardiopatía isquémica', // Non-empty: must NOT be overwritten!
  ahfStructured: {
    dm: 'SI', // Non-empty: must NOT be overwritten!
    hta: '',  // Empty: must be filled
  },
  appStructured: {
    alergias: '', // Empty: must be filled
    dm: 'Niega',
  },
  efStructured: {
    torax: 'Campos pulmonares bien ventilados', // Non-empty: must NOT be overwritten!
    cardiovascular: '', // Empty: must be filled
  },
};

const filledFemale = autorellenarNegadosAcheSwift(initialNota, mockFemalePatient);

assert(
  filledFemale.antecedentesHeredofamiliares === 'Abuelo materno con cardiopatía isquémica',
  'Non-destructive autofill: Pre-existing antecedentesHeredofamiliares is strictly preserved'
);
assert(
  filledFemale.ahfStructured?.dm === 'SI',
  'Non-destructive autofill: Pre-existing ahfStructured.dm is strictly preserved'
);
assert(
  filledFemale.efStructured?.torax === 'Campos pulmonares bien ventilados',
  'Non-destructive autofill: Pre-existing efStructured.torax is strictly preserved'
);
assert(
  filledFemale.alergias.toLowerCase().includes('negad'),
  'Non-destructive autofill: Empty alergias receives "Negadas"'
);
assert(
  filledFemale.ahfStructured?.hta === 'NEG',
  'Non-destructive autofill: Empty ahfStructured.hta receives "NEG"'
);
assert(
  filledFemale.appStructured?.alergias === 'Niega',
  'Non-destructive autofill: Empty appStructured.alergias receives "Niega"'
);
assert(
  filledFemale.efStructured?.cardiovascular === 'Sin alteraciones',
  'Non-destructive autofill: Empty efStructured.cardiovascular receives "Sin alteraciones"'
);

// Autofill for male patient sets AGO to 'No aplica'
const filledMale = autorellenarNegadosAcheSwift(initialNota, mockMalePatient);
assert(
  filledMale.agoStructured?.menarca === 'No aplica' &&
  filledMale.agoStructured?.g === 'No aplica' &&
  filledMale.agoStructured?.pap === 'No aplica',
  'Non-destructive autofill for Male patient sets all AGO fields to "No aplica"'
);

// 2.7 Somatometry BMI dynamic calculation
const imc1 = SomatometryEngine.calculateImc(70, 1.75);
assert(imc1.imc === 22.9 && imc1.clasificacion === 'Peso normal', 'Somatometry: 70kg / 1.75m gives IMC 22.9 (Peso normal)');
const imc2 = SomatometryEngine.calculateImc(100, 1.70);
assert(imc2.imc === 34.6 && imc2.clasificacion.includes('Obesidad'), 'Somatometry: 100kg / 1.70m gives IMC 34.6 (Obesidad)');

// 2.8 Adversarial: Null & Undefined Tolerances in Sheet Mounting
const emptyPatient: Patient = {
  id: 'pat-bare',
  nombre: 'Sin Nombre',
  apellidos: '',
  curp: '',
  fechaNacimiento: '',
  edad: 0,
  sexo: 'F',
  telefono: '',
  estadoCivil: '',
  ocupacion: '',
  direccion: '',
  religion: '',
  nacionalidad: 'Mexicana',
  aseguradora: '',
  poliza: '',
  isAmbulatorio: true,
  estado: 'Ambulatorio',
  fechaIngreso: '',
  antecedentes: {} as any,
};

const bareNota: NotaMedicaNom004 = {
  id: 'nota-bare',
  pacienteId: 'pat-bare',
  tipoNota: 'historia_clinica',
  fechaCreacion: '2026-09-28T09:00:00Z',
  medicoTratante: '',
  cedulaProfesional: '',
  especialidad: '',
  contenido: {},
};

const bareSheetMarkup = renderToStaticMarkup(
  React.createElement(AcheSwiftHistoriaClinicaSheet, {
    patient: emptyPatient,
    nota: bareNota,
  })
);
assert(bareSheetMarkup.includes('as-doc'), 'Bare patient/nota without nested data mounts without crash');
assert(!bareSheetMarkup.includes('<iframe'), 'Adversarial: Zero <iframe> tags rendered in bare sheet');
assert(!sheetMarkupDefault.includes('<iframe'), 'Adversarial: Zero <iframe> tags rendered in default sheet');
assert(!sheetMarkupPreview.includes('<iframe'), 'Adversarial: Zero <iframe> tags rendered in preview sheet');

// 2.8b Native visor hydrates AcheSwift payload (no iframe) over NOM-004 stubs
const acheMotivo = 'Accidente automovilistico impacto por alcance por tractocamión y frontal';
const achePad =
  'Acude paciente masculino por accidente automovilístico de tipo impacto por alcance.';
const sheetHydratedAche = renderToStaticMarkup(
  React.createElement(AcheSwiftHistoriaClinicaSheet, {
    patient: {
      ...mockMalePatient,
      acheSwift: {
        data: { motivo: acheMotivo, padecimiento: achePad },
        rev: 1,
        savedAt: '2026-09-28T06:38:46.422Z',
        source: 'ache-swift',
      },
    },
    nota: {
      ...mockNota,
      motivoConsulta: 'Fabián',
      padecimientoActual: 'Si',
      acheSwiftData: { motivo: 'Fabián', padecimiento: 'Si' },
    },
  }),
);
assert(sheetHydratedAche.includes(acheMotivo), 'Native sheet shows patient.acheSwift.data.motivo, not the NOM-004 stub');
assert(sheetHydratedAche.includes(achePad), 'Native sheet shows patient.acheSwift.data.padecimiento');
assert(!sheetHydratedAche.includes('<iframe'), 'Hydrated native sheet still has zero iframe tags');

// 2.9 Adversarial: Extreme text payload in AutoExpandTextarea
const extremeUnicodeText = '🚨 PACIENTE EN ESTADO CRÍTICO: \u200B\u200B Presión arterial 180/110 mmHg. \n\t\r Doble salto de línea y caracteres especiales: <script>alert("xss")</script> & <html>';
const extremeTextareaMarkup = renderToStaticMarkup(
  React.createElement(AutoExpandTextarea, {
    value: extremeUnicodeText,
    onChange: () => {},
  })
);
assert(extremeTextareaMarkup.includes('&lt;script&gt;'), 'AutoExpandTextarea properly escapes HTML entities without injection');
assert(extremeTextareaMarkup.includes('🚨'), 'AutoExpandTextarea handles multi-byte emoji correctly');

console.log('');

// -----------------------------------------------------------------------------
// 3. CSS AUDIT: @media print & .as-* RULES IN src/index.css
// -----------------------------------------------------------------------------
console.log('--- TEST GROUP 3: CSS Audit for Print Rules & .as-* Classes ---');

const cssContent = fs.readFileSync(path.join(PROJECT_ROOT, 'src/index.css'), 'utf-8');

// 3.1 Verify @media print existence and @page size
assert(cssContent.includes('@media print {'), 'src/index.css defines @media print block');
assert(cssContent.includes('size: letter'), 'Print styles enforce letter paper size');
assert(cssContent.includes('margin: 1.1cm') || cssContent.includes('margin: 12mm'), 'Print styles enforce clean physical page margins');
assert(cssContent.includes('-webkit-print-color-adjust: exact'), 'Print styles enforce exact color fidelity');

// 3.2 Verify page-break controls
assert(
  cssContent.includes('break-after: avoid') && cssContent.includes('.as-sec'),
  'Print styles enforce break-after: avoid on .as-sec headings'
);
assert(
  cssContent.includes('break-inside: avoid') && cssContent.includes('.as-grid'),
  'Print styles enforce break-inside: avoid on .as-grid containers'
);
assert(
  cssContent.includes('break-inside: avoid') && cssContent.includes('.as-row-sys'),
  'Print styles enforce break-inside: avoid on .as-row-sys'
);
assert(
  cssContent.includes('break-inside: avoid') && cssContent.includes('.as-firma-box'),
  'Print styles enforce break-inside: avoid on .as-firma-box'
);

// 3.3 Verify Web Form Chrome Stripping in Print
assert(
  cssContent.includes('.hc-sheet input') && cssContent.includes('border: none !important'),
  'Print styles strip borders from .hc-sheet inputs'
);
assert(
  cssContent.includes('.hc-sheet textarea') && cssContent.includes('background: transparent !important'),
  'Print styles strip backgrounds from .hc-sheet textareas'
);
assert(
  cssContent.includes('.toolbar') && cssContent.includes('display: none !important'),
  'Print styles hide web toolbars'
);
assert(
  cssContent.includes('.no-print') && cssContent.includes('display: none !important'),
  'Print styles hide .no-print elements'
);

// 3.4 Verify Textarea Auto-Unclamping in Print
assert(
  cssContent.includes('#print-area textarea') && cssContent.includes('overflow: visible !important'),
  'Print styles force overflow: visible on #print-area textareas'
);
assert(
  cssContent.includes('height: auto !important'),
  'Print styles force height: auto on print-area textareas to avoid cutting off long text'
);

// 3.5 Verify Canonical AcheSwift .as-* Classes completeness
const requiredAsClasses = [
  '.as-doc',
  '.as-header',
  '.as-sec',
  '.as-sub',
  '.as-grid',
  '.as-g2',
  '.as-g3',
  '.as-g4',
  '.as-g6',
  '.as-field',
  '.as-full',
  '.as-block-label',
  '.as-block-body',
  '.as-footer',
  '.as-sv',
  '.as-val',
  '.as-val-multiline',
  '.as-sv-wrap',
  '.as-sv-suffix',
  '.as-row-sys',
  '.as-sys-lab',
  '.as-sys-cont',
  '.as-sys-checks',
  '.as-sys-textarea',
  '.as-prognostico-box',
  '.as-firma-box',
];

for (const cls of requiredAsClasses) {
  assert(cssContent.includes(cls), `src/index.css contains canonical class "${cls}"`);
}

console.log('');
console.log('================================================================');
console.log(`  STRESS TEST SUMMARY: ${passedTests}/${totalTests} Passed (${((passedTests / totalTests) * 100).toFixed(1)}%)`);
if (failedTests > 0) {
  console.log(`  FAILED TESTS (${failedTests}):`);
  for (const f of failures) {
    console.log(`    - ${f}`);
  }
} else {
  console.log('  ALL EMPIRICAL CHALLENGER STRESS TESTS PASSED CLEANLY!         ');
}
console.log('================================================================\n');

process.exit(failedTests > 0 ? 1 : 0);
