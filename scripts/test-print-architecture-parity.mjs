/**
 * MediSwift & AcheSwift — Unified Print Architecture & Brand Independence Verification Suite
 *
 * Usage:
 *   npx tsx scripts/test-print-architecture-parity.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MEDISWIFT_ROOT = path.resolve(__dirname, '..');
const ACHESWIFT_ROOT = path.resolve('c:/Users/Jose/OneDrive/Desktop/ache-swift');

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(String(k), String(v));
  }
  removeItem(k) {
    this.map.delete(String(k));
  }
  clear() {
    this.map.clear();
  }
}

globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();
globalThis.document = {
  querySelector: () => null,
};
globalThis.window = {
  location: { search: '', hostname: 'mediswift-hospital.web.app' },
  localStorage: globalThis.localStorage,
  sessionStorage: globalThis.sessionStorage,
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
};
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
  }
};

// Load AcheClinicalFormat directly from Ache-Swift
const acheFormatCode = fs.readFileSync(path.join(ACHESWIFT_ROOT, 'ache-clinical-format.js'), 'utf8');
const acheSandbox = {
  window: {},
  globalThis: {},
  module: { exports: {} },
  exports: {},
  console,
  Date,
};
acheSandbox.globalThis = acheSandbox;
acheSandbox.window = acheSandbox;
vm.runInNewContext(acheFormatCode, acheSandbox, { filename: 'ache-clinical-format.js' });
const AcheClinicalFormat = acheSandbox.AcheClinicalFormat || acheSandbox.module.exports;

// Load MediSwift TypeScript print modules
const { tenantService } = await import('../src/services/tenantService.ts');
const { clinicalInstitutionService } = await import('../src/services/clinicalInstitutionService.ts');
const { saveHospitalPrintConfig, resolveActivePrintBranding } = await import('../src/types/printConfig.ts');
const {
  buildAsPrintCss,
  asHeader,
  asPatientId,
  asVitals,
  asFooter,
  formatPrintVital,
  sanitizePrintFolio,
} = await import('../src/utils/printOfficialClinical.ts');
const {
  buildClinicalFileName: mswBuildFileName,
  buildClinicalDocTitle: mswBuildDocTitle,
  formatDDMMAAAA: mswFormatDate,
  sanitizeFileNamePart: mswSanitize,
  resolveDocTypePrefix: mswPrefix,
} = await import('../src/utils/clinicalFileName.ts');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

function collectFiles(dir, exts, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === 'dist') continue;
      collectFiles(full, exts, out);
    } else if (exts.some((e) => ent.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

console.log('\n=== Unified Print Architecture & Brand-Isolation Verification ===\n');

const customBrand = {
  tenantId: 'hospital-san-lucas',
  clinicId: 'hospital-san-lucas',
  hospitalName: 'Hospital San Lucas',
  name: 'Hospital San Lucas',
  subtitle: 'Especialidades Quirúrgicas',
  tagline: 'Especialidades Quirúrgicas',
  address: 'Av. Reforma #420, Tijuana B.C.',
  phone: '664-555-0100',
  clues: 'BCSSA001234',
  logoUrl: 'https://cdn.example.org/san-lucas-logo.png',
  accentColor: '#0f766e',
  headerLayout: 'centered',
  fontFamily: 'Times New Roman',
  logoHeight: 56,
  logoHeightPx: 56,
  showLogo: true,
  isPreprinted: false,
  footerLegalText: 'Hospital San Lucas · Expediente Clínico',
};

const samplePatient = {
  id: 'AbCdEfGhIjKlMnOpQrStUvWx',
  folioNumero: 'EXP-4082',
  nombre: 'Juan Pérez López',
  apellidoPaterno: 'Pérez',
  apellidoMaterno: 'López',
  nombres: 'Juan',
  edad: '34',
  sexo: 'M',
  aseguradora: 'Qualitas',
  fechaIngreso: '2026-11-20',
  horaRecepcion: '14:35',
  signosVitales: {
    peso: '72 kg',
    talla: '175',
    imc: '',
    ta: '120/80',
    fc: '76',
    fr: '18',
    temp: '36.6',
    satO2: '98',
  },
};

test('Runtime parity: MediSwift & AcheSwift emit matching architectural skeleton + custom CSS vars', () => {
  tenantService.setActiveTenant('hospital-san-lucas');
  clinicalInstitutionService.saveInstitution({
    id: 'hospital-san-lucas',
    name: customBrand.name,
    logoUrl: customBrand.logoUrl,
    address: customBrand.address,
    phone: customBrand.phone,
    tagline: customBrand.tagline,
    clues: customBrand.clues,
    fontFamily: 'Times New Roman',
    primaryColor: '#0f766e',
    logoHeight: 56,
  });
  clinicalInstitutionService.setActiveInstitution('hospital-san-lucas', true);
  clinicalInstitutionService.saveFormatSettings(
    { fontFamily: 'Times New Roman', logoHeight: 56, accentColor: '#0f766e' },
    'hospital-san-lucas',
  );
  saveHospitalPrintConfig('hospital-san-lucas', {
    headerLayout: 'centered',
    paperMargin: 'normal',
    topMarginMm: 0,
    accentColor: '#0f766e',
    institutionName: customBrand.name,
    subtitle: customBrand.subtitle,
    address: customBrand.address,
    phone: customBrand.phone,
    clues: customBrand.clues,
    showLogo: true,
    logoUrl: customBrand.logoUrl,
    footerLegalText: customBrand.footerLegalText,
    showDigitalSeal: false,
    showValidationQr: false,
    showWatermark: false,
  });

  const mswBranding = resolveActivePrintBranding('hospital-san-lucas');
  const mswCss = buildAsPrintCss(mswBranding);
  const mswBody = `${asHeader('NOTA DE EVOLUCIÓN')}${asPatientId(samplePatient)}${asVitals(samplePatient)}${asFooter()}`;
  const mswFull = `<style>${mswCss}</style><div class="doc-container">${mswBody}</div>`;

  const acheFull = AcheClinicalFormat.renderOfficialDocumentHtml({
    title: 'NOTA DE EVOLUCIÓN',
    brand: customBrand,
    patient: samplePatient,
    vitals: {
      peso: '72 kg',
      talla: '175',
      imc: '',
      pa: '120/80',
      fc: '76',
      fr: '18',
      temp: '36.6',
      sato2: '98',
    },
    bodyHtml: '<div class="as-sec">EVOLUCIÓN CLÍNICA</div><div class="as-block-body">Paciente estable.</div>',
  });

  for (const token of [
    '--as-accent: #0f766e',
    '--as-font:',
    '--as-logo-max-h: 56px',
    'max-width: 820px',
    '.as-header',
    '.as-header-centered',
    '.as-sec',
    '.as-grid',
    '.as-field',
    '.as-footer',
    'Hospital San Lucas',
    'BCSSA001234',
    'EXP-4082',
  ]) {
    assert.ok(mswFull.includes(token), `MediSwift output missing "${token}"`);
    assert.ok(acheFull.includes(token), `AcheSwift output missing "${token}"`);
  }

  for (const output of [mswFull, acheFull]) {
    assert.ok(!output.includes('tpl-editorial'), 'Unexpected tpl-editorial rule found');
    assert.ok(!output.includes('MediSwift Clinical Platform'), 'Flagship name leaked into custom clinic');
    assert.ok(!output.includes('logo-mediswift'), 'Flagship logo leaked into custom clinic');
    assert.ok(!output.includes('72 kg kg'), 'Duplicate vital unit "72 kg kg" emitted');
    assert.ok(!output.includes('— kg') && !output.includes('— kg/m²'), 'Broken missing vital unit emitted');
  }

  assert.equal(formatPrintVital('72 kg', 'kg'), '72 kg');
  assert.equal(formatPrintVital('—', 'kg'), '—');
  assert.equal(sanitizePrintFolio({ id: 'Qualitas', folioNumero: 'EXP-99' }), 'EXP-99');
});

test('Zero brand-fallback leaks for empty non-flagship clinics in both apps', () => {
  const emptyBranding = resolveActivePrintBranding('clinica-vacia-test');
  assert.equal(emptyBranding.isFlagship, false);
  assert.equal(emptyBranding.name, '');
  assert.equal(emptyBranding.logoUrl, '');

  const acheEmptyFooter = AcheClinicalFormat.buildFooterData({ clinicId: 'clinica-vacia-test', name: '' });
  assert.equal(acheEmptyFooter.hospitalName, '');

  const mcFooter = AcheClinicalFormat.buildFooterData({ clinicId: 'medicaciudad', name: '' });
  assert.equal(mcFooter.hospitalName, '');
});

test('Static guard: NO raw openHtmlInPrintWindow or window.open HTML bypassing openAsDocWin in MediSwift', () => {
  const srcFiles = collectFiles(path.join(MEDISWIFT_ROOT, 'src'), ['.ts', '.tsx']);
  const directOpenHtmlCallers = [];
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    if (content.includes('openHtmlInPrintWindow(')) {
      directOpenHtmlCallers.push(path.relative(MEDISWIFT_ROOT, file).replace(/\\/g, '/'));
    }
  }
  assert.deepEqual(
    directOpenHtmlCallers.sort(),
    ['src/utils/printOfficialClinical.ts', 'src/utils/printWindowHelper.ts'],
    `Unexpected openHtmlInPrintWindow callers: ${directOpenHtmlCallers.join(', ')}`,
  );

  for (const rel of ['src/views/PharmacyView.tsx', 'src/components/FinanzasTab.tsx']) {
    const txt = fs.readFileSync(path.join(MEDISWIFT_ROOT, rel), 'utf8');
    assert.ok(!txt.includes("window.open('', '_blank'"), `${rel} still builds raw HTML popup via window.open`);
    assert.ok(txt.includes('openAsDocWin('), `${rel} must route through openAsDocWin`);
  }

  for (const rel of [
    'src/utils/print.ts',
    'src/utils/printAcheSwiftHc.ts',
    'src/utils/printAcheSwiftEvol.ts',
    'src/utils/printAcheSwiftHcPed.ts',
    'src/utils/printAcheSwiftHcRn.ts',
    'src/utils/printAcheSwiftInterconsulta.ts',
    'src/utils/printLaboratorioResult.ts',
    'src/utils/printInterpretacionImagenologia.ts',
    'src/utils/clinicalPrintViewer.ts',
    'src/utils/printDocumentPopup.ts',
  ]) {
    const txt = fs.readFileSync(path.join(MEDISWIFT_ROOT, rel), 'utf8');
    const routed =
      txt.includes('openAsDocWin') ||
      txt.includes('printOfficialByTemplateId') ||
      txt.includes('printOfficialByEventType') ||
      txt.includes('openClinicalPrintWindow');
    assert.ok(routed, `${rel} is not routed through the unified openAsDocWin engine`);
  }
});

test('Static guard: AcheSwift vistaPreviaHC & static DOM contain zero hardcoded flagship brand/accent', () => {
  const html = fs.readFileSync(path.join(ACHESWIFT_ROOT, 'index.html'), 'utf8');
  const vpStart = html.indexOf('function vistaPreviaHC(');
  assert.ok(vpStart > 0, 'vistaPreviaHC not found in ache-swift/index.html');
  const vpEnd = html.indexOf('window.recibirEdicionImpresion', vpStart);
  const vpSlice = html.slice(vpStart, vpEnd > vpStart ? vpEnd : vpStart + 20000);
  assert.ok(vpSlice.includes('var(--as-accent'), 'vistaPreviaHC must use var(--as-accent)');
  assert.ok(
    vpSlice.includes('minmax(135px,1fr) auto minmax(135px,1fr)') ||
      vpSlice.includes('minmax(135px, 1fr) auto minmax(135px, 1fr)'),
    'vistaPreviaHC header must use 3-column grid',
  );
  assert.ok(!vpSlice.includes('#1F4E79 !important'), 'vistaPreviaHC must not force #1F4E79 !important');

  assert.ok(
    !/<div[^>]+class="[^"]*print-running-footer[^"]*"[^>]*>[\s\S]{0,120}MEDISWIFT CLINICAL PLATFORM/i.test(html),
    'Static .print-running-footer still hardcodes MEDISWIFT CLINICAL PLATFORM',
  );
  assert.ok(!/tpl-editorial/.test(html), 'index.html should not activate tpl-editorial');
});

test('Static guard: Zero unguarded "MediSwift Clinical Platform" fallbacks across AcheSwift JS & HTML', () => {
  const acheFiles = collectFiles(ACHESWIFT_ROOT, ['.js', '.html']).filter(
    (f) => !path.basename(f).startsWith('sw'),
  );
  for (const file of acheFiles) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (/\|\|\s*['"]MediSwift Clinical Platform['"]/.test(line)) {
        throw new Error(
          `Unguarded fallback at ${path.basename(file)}:${idx + 1}: ${line.trim()}`,
        );
      }
    });
  }
});

test('Preservation guard: Native insurer PDF fillers (Quálitas / Chubb) remain intact', () => {
  for (const p of [
    path.join(MEDISWIFT_ROOT, 'src/utils/qualitasFill.ts'),
    path.join(MEDISWIFT_ROOT, 'src/utils/chubbFill.ts'),
    path.join(MEDISWIFT_ROOT, 'public/pdfs/qualitas_informe.pdf'),
    path.join(MEDISWIFT_ROOT, 'public/pdfs/chubb_informe.pdf'),
    path.join(ACHESWIFT_ROOT, 'assets/chubb_informe.pdf'),
  ]) {
    assert.ok(fs.existsSync(p), `Missing insurer asset/module: ${p}`);
  }
});

test('File Autonaming Parity: MediSwift & AcheSwift match 1:1 on [tipo]_[aseguradora]_[nombre]_[fecha]', () => {
  const cases = [
    {
      opts: {
        docType: 'interconsulta',
        subType: 'Traumatología y Ortopedia',
        aseguradora: 'Quálitas',
        patientNombre: 'Juan Carlos Pérez Rodríguez',
        fecha: '2026-11-26',
        extension: 'pdf'
      },
      expected: 'IC-TyO_Quálitas_Juan_Carlos_Pérez_Rodríguez_26112026.pdf',
      expectedTitle: 'IC-TyO_Quálitas_Juan_Carlos_Pérez_Rodríguez_26112026'
    },
    {
      opts: {
        docType: 'historia_clinica',
        aseguradora: '',
        patientNombre: 'María José Nuñez Peña',
        fecha: '26/11/2026',
        extension: 'pdf'
      },
      expected: 'HC_Particular_María_José_Nuñez_Peña_26112026.pdf',
      expectedTitle: 'HC_Particular_María_José_Nuñez_Peña_26112026'
    },
    {
      opts: {
        docType: 'nota_evolucion',
        aseguradora: 'GNP Seguros',
        patientNombre: 'Pedro Gómez',
        fecha: '2026-11-27T09:00:00Z',
        extension: 'pdf'
      },
      expected: 'NE_GNP_Seguros_Pedro_Gómez_27112026.pdf',
      expectedTitle: 'NE_GNP_Seguros_Pedro_Gómez_27112026'
    },
    {
      opts: {
        docType: 'receta',
        aseguradora: 'particular',
        patientNombre: 'Ana Victoria Rangel',
        fecha: 1795773600000,
        extension: 'pdf'
      },
      expectedRegex: /^Rx_Particular_Ana_Victoria_Rangel_\d{8}\.pdf$/,
    },
    {
      opts: {
        docType: 'sol_lab',
        aseguradora: 'AXA',
        patientNombre: 'Roberto Sánchez',
        fecha: '2026-11-26',
        extension: 'pdf'
      },
      expected: 'Sol-Lab_AXA_Roberto_Sánchez_26112026.pdf',
      expectedTitle: 'Sol-Lab_AXA_Roberto_Sánchez_26112026'
    },
    {
      opts: {
        docType: 'sol_imagen',
        aseguradora: 'Particular',
        patientNombre: 'Laura Hernández',
        fecha: '2026-11-26',
        extension: 'pdf'
      },
      expected: 'Sol-Img_Particular_Laura_Hernández_26112026.pdf',
      expectedTitle: 'Sol-Img_Particular_Laura_Hernández_26112026'
    },
    {
      opts: {
        docType: 'resumen_medico',
        aseguradora: 'Chubb',
        patientNombre: 'Carlos Alberto Díaz',
        fecha: '2026-11-26',
        extension: 'pdf'
      },
      expected: 'RM_Chubb_Carlos_Alberto_Díaz_26112026.pdf',
      expectedTitle: 'RM_Chubb_Carlos_Alberto_Díaz_26112026'
    },
    {
      opts: {
        docType: 'paquete',
        aseguradora: 'Quálitas',
        patientNombre: 'Esteban Morales',
        fecha: '2026-11-26',
        extension: 'pdf'
      },
      expected: 'Paquete_Quálitas_Esteban_Morales_26112026.pdf',
      expectedTitle: 'Paquete_Quálitas_Esteban_Morales_26112026'
    }
  ];

  for (const c of cases) {
    const mswName = mswBuildFileName(c.opts);
    const acheName = AcheClinicalFormat.buildClinicalFileName(c.opts);
    assert.equal(mswName, acheName, `Discrepancy between MediSwift and AcheSwift: ${mswName} !== ${acheName}`);

    if (c.expected) {
      assert.equal(mswName, c.expected, `MediSwift output ${mswName} != expected ${c.expected}`);
      assert.equal(acheName, c.expected, `AcheSwift output ${acheName} != expected ${c.expected}`);
    }
    if (c.expectedRegex) {
      assert.ok(c.expectedRegex.test(mswName), `${mswName} does not match ${c.expectedRegex}`);
      assert.ok(c.expectedRegex.test(acheName), `${acheName} does not match ${c.expectedRegex}`);
    }
    if (c.expectedTitle) {
      const mswTitle = mswBuildDocTitle(c.opts);
      const acheTitle = AcheClinicalFormat.buildClinicalDocTitle(c.opts);
      assert.equal(mswTitle, c.expectedTitle);
      assert.equal(acheTitle, c.expectedTitle);
      assert.equal(mswTitle, acheTitle);
    }
  }
});

console.log(`\nPrint architecture parity passed (${passed}/${passed} checks)\n`);
process.exit(0);
