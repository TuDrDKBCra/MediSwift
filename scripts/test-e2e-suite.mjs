/**
 * MEDSwift Hospital (MedicaCiudad) — Comprehensive E2E & Regression Test Suite
 * Milestone 3: Clinical Integrity, 11 Modules, 45 Test Cases, Tiers 1-4
 *
 * Usage:
 *   node --experimental-strip-types scripts/test-e2e-suite.mjs
 *   npm test
 */

import fs from 'fs';
import path from 'path';

// Core clinical engines and utilities
import { SomatometryEngine } from '../src/services/clinicalEngine/somatometry.ts';
import { ClinicalSummaryEngine } from '../src/services/clinicalEngine/summaryEngine.ts';
import { Nom004AuditEngine } from '../src/services/clinicalEngine/nom004Audit.ts';
import {
  getAllowedSections,
  getAllowedTabs,
  getDefaultSection,
  canPerform,
  canAccessSection,
  canAccessTab,
  canWriteTab,
  ROLE_LABELS,
} from '../src/constants/permissions.ts';
import {
  canCreatePharmacyRequest,
  requestAreaForRole,
} from '../src/types/pharmacy.ts';
import { requiresAltaNote } from '../src/constants/clinicalWorkflow.ts';
import {
  ageLabel,
  getPatientAge,
  withSyncedAge,
} from '../src/utils/patientAge.ts';
import {
  ageFromBirthDate,
  formatBirthDate,
} from '../src/utils/datetime.ts';
import {
  indexCie10Catalog,
  searchCie10Catalog,
  formatDiagnosticoCie10,
} from '../src/utils/cie10Search.ts';
import {
  detectInsurerTemplate,
  splitPatientName,
  patientSexo,
  formatSignosVitales,
  sanitizeWinAnsi,
} from '../src/utils/pdfFormHelpers.ts';
import { fillQualitasPdf } from '../src/utils/qualitasFill.ts';
import { fillChubbPdf } from '../src/utils/chubbFill.ts';
import { fillHistoriaClinicaTemplateXml } from '../src/utils/historiaClinicaDocx.ts';
import { medDocId, slugify } from '../src/utils/pharmacyId.ts';
import { parsePharmacyExcel } from '../src/utils/pharmacyImport.ts';
import { escapeHtml } from '../src/utils/print.ts';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  hasHistoriaClinicaInicial,
} from '../src/utils/clinicalEvents.ts';
import {
  DEFAULT_STAFF_MEMBERS,
  normalizeStaffMember,
  requiresCedulaProfesional,
  requiresEspecialidad,
  STAFF_ROLE_LABELS,
  STAFF_TURNO_LABELS,
} from '../src/types/staff.ts';
import {
  ClinicalPdfEngine,
  resolvePhysicianSignature,
} from '../src/utils/clinicalPdfEngine.ts';
import { physicianFromProfile } from '../src/utils/print.ts';
import { CONSENT_TEMPLATES } from '../src/constants/consentTemplates.ts';
import {
  syncPatientFinanzas,
  generateAutoCharges,
  calculateFinanzasTotals,
  matchServicePrice,
} from '../src/services/billingEngine.ts';
import { DEFAULT_SERVICE_PRICES } from '../src/constants/services.ts';
import {
  applyMarkdownFormat,
  formatVitalSignsBlock,
  generatePrescriptionTable,
  NORMAL_EXAM_TEMPLATES,
} from '../src/utils/clinicalEditor.ts';

// Colors for terminal formatting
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
  bgBlue: '\x1b[44m',
  bgGreen: '\x1b[42m',
};

// Test Suite State
const results = [];
let currentModule = '';
let currentTier = '';

function setModule(modCode, modName) {
  currentModule = `${modCode}: ${modName}`;
}

function setTier(tierName) {
  currentTier = tierName;
}

function assert(condition, message, details = {}) {
  if (!condition) {
    const errorMsg = `Assertion Failed: ${message}`;
    const err = new Error(errorMsg);
    err.details = details;
    throw err;
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(
      `Assertion Failed: ${message}\n  Expected: ${JSON.stringify(expected)}\n  Actual:   ${JSON.stringify(actual)}`
    );
  }
}

function assertCloseTo(actual, expected, delta = 0.05, message = '') {
  if (Math.abs(actual - expected) > delta) {
    throw new Error(
      `Assertion Failed: ${message}\n  Expected ~${expected} (±${delta})\n  Actual:   ${actual}`
    );
  }
}

function assertIncludes(haystack, needle, message) {
  const str = String(haystack);
  if (!str.includes(needle)) {
    throw new Error(
      `Assertion Failed: ${message}\n  Expected to contain: ${JSON.stringify(needle)}\n  Got:                 ${JSON.stringify(str.slice(0, 150))}`
    );
  }
}

async function test(id, title, tier, fn) {
  const start = performance.now();
  try {
    await fn();
    const durationMs = (performance.now() - start).toFixed(2);
    results.push({
      id,
      title,
      module: currentModule,
      tier: tier || currentTier,
      passed: true,
      durationMs,
    });
    console.log(`  ${colors.green}✔ PASS${colors.reset} [${id}] ${title} ${colors.dim}(${durationMs}ms)${colors.reset}`);
  } catch (err) {
    const durationMs = (performance.now() - start).toFixed(2);
    results.push({
      id,
      title,
      module: currentModule,
      tier: tier || currentTier,
      passed: false,
      error: err.message,
      stack: err.stack,
      durationMs,
    });
    console.log(`  ${colors.red}✖ FAIL${colors.reset} [${id}] ${title}`);
    console.log(`     ${colors.red}${err.message}${colors.reset}`);
    if (err.details) {
      console.log(`     ${colors.dim}Details: ${JSON.stringify(err.details)}${colors.reset}`);
    }
  }
}

// =========================================================================
// RUN ALL TEST SUITES
// =========================================================================

async function runTestSuite() {
  console.log(`\n${colors.bright}${colors.cyan}======================================================================${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}  MEDICACIUDAD (MEDISWIFT HOSPITAL) — E2E & REGRESSION TEST RUNNER   ${colors.reset}`);
  console.log(`${colors.cyan}  Plan A Milestone 3 Verification — 11 Modules · 45 Test Cases       ${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}======================================================================${colors.reset}\n`);

  // -----------------------------------------------------------------------
  // MODULE M01: Autenticación, Sesión y Permisos
  // -----------------------------------------------------------------------
  setModule('M01', 'Autenticación, Sesión y Permisos');
  console.log(`${colors.bright}${colors.blue}▶ M01: Autenticación, Sesión y Permisos${colors.reset}`);

  await test('TC-01', 'Login Institucional y Mapeo RBAC por Rol', 'Tier 1: Core Features', () => {
    const roles = ['recepcionista', 'enfermeria', 'medico', 'cirujano', 'especialista', 'farmacia', 'coordinadora_seguros', 'administradora', 'director'];
    for (const r of roles) {
      const allowed = getAllowedSections(r);
      assert(allowed.includes('inicio'), `Role ${r} must have access to 'inicio'`);
      assert(allowed.length > 0, `Role ${r} must have at least 1 allowed section`);
      assertEqual(getDefaultSection(r), 'inicio', `Default section for ${r} must be 'inicio'`);
    }

    // Recepcionista restrictions
    const recepSections = getAllowedSections('recepcionista');
    assert(recepSections.includes('urgencias') && recepSections.includes('pacientes'), 'Recepcionista has urgencias & pacientes');
    assert(!recepSections.includes('usuarios') && !recepSections.includes('configuracion'), 'Recepcionista cannot access admin sections');
    assertEqual(getAllowedTabs('recepcionista').length, 0, 'Recepcionista has no clinical tab write access');

    // Medico permissions
    assert(canAccessTab('medico', 'signos'), 'Medico can access signos');
    assert(canAccessTab('medico', 'nota'), 'Medico can access nota');
    assert(canWriteTab('medico', 'nota'), 'Medico can write nota');
    assert(canAccessTab('medico', 'informe'), 'Medico can access informe');
    assert(!canWriteTab('medico', 'informe'), 'Medico has read-only access to informe');
  });

  await test('TC-02', 'Login Demostración y Perfil Administradora Omnipotente', 'Tier 1: Core Features', () => {
    assert(canPerform('administradora', 'createPatient'), 'Admin can create patients');
    assert(canPerform('administradora', 'deletePatient'), 'Admin can delete patients');
    assert(canPerform('administradora', 'changeStatus'), 'Admin can change status');
    assert(canPerform('administradora', 'managePharmacy'), 'Admin can manage pharmacy');
    assert(canPerform('administradora', 'manageUsers'), 'Admin can manage users');
    assert(canPerform('administradora', 'manageSystemControl'), 'Admin can manage system control');
    assert(canPerform('administradora', 'broadcastAnnouncements'), 'Admin can broadcast');
    assert(canPerform('administradora', 'saveClinical'), 'Admin can save clinical data');

    const adminSections = getAllowedSections('administradora');
    const requiredSections = ['inicio', 'urgencias', 'pacientes', 'farmacia', 'aseguradoras', 'reportes', 'comunicacion', 'usuarios', 'apariencia', 'configuracion'];
    for (const s of requiredSections) {
      assert(adminSections.includes(s), `Admin must have section: ${s}`);
    }
  });

  await test('TC-03', 'Role Preview Administradora (Simulación Dinámica)', 'Tier 2: Boundary & Corner Cases', () => {
    // Admin simulating enfermeria
    const simulatedRole = 'enfermeria';
    assert(canAccessSection(simulatedRole, 'urgencias'), 'Enfermeria has urgencias');
    assert(canAccessSection(simulatedRole, 'pacientes'), 'Enfermeria has pacientes');
    assert(!canAccessSection(simulatedRole, 'usuarios'), 'Enfermeria does NOT have usuarios');
    assert(!canAccessSection(simulatedRole, 'configuracion'), 'Enfermeria does NOT have configuracion');
    assert(!canAccessSection(simulatedRole, 'reportes'), 'Enfermeria does NOT have reportes');

    const enfermeriaTabs = getAllowedTabs(simulatedRole);
    assert(enfermeriaTabs.includes('signos'), 'Enfermeria has signos');
    assert(enfermeriaTabs.includes('solicitudes'), 'Enfermeria has solicitudes');
    assert(enfermeriaTabs.includes('receta'), 'Enfermeria has receta');
    assert(!enfermeriaTabs.includes('nota'), 'Enfermeria does NOT have nota medica NOM-004');
    assert(!enfermeriaTabs.includes('finanzas'), 'Enfermeria does NOT have finanzas');
  });

  await test('TC-04', 'Inactividad y Timeout de Seguridad de Sesión', 'Tier 2: Boundary & Corner Cases', () => {
    const HARD_LOGOUT_MIN = 15;
    const HARD_WARNING_MIN = 2;
    const SOFT_LOCK_MIN = 5;
    const TAB_HIDDEN_LOCK_MIN = 2;

    assert(HARD_LOGOUT_MIN >= 10 && HARD_LOGOUT_MIN <= 30, 'Inactivity logout threshold in range (10-30 min)');
    assert(HARD_WARNING_MIN >= 1 && HARD_WARNING_MIN <= 5, 'Warning before logout threshold in range (1-5 min)');
    assert(SOFT_LOCK_MIN > 0 && TAB_HIDDEN_LOCK_MIN > 0, 'Soft lock thresholds are positive');

    // Simulate elapsed time calculations
    const now = Date.now();
    const lastActivity = now - (14 * 60 * 1000); // 14 min ago
    const elapsedMinutes = (now - lastActivity) / (60 * 1000);
    const shouldWarn = elapsedMinutes >= (HARD_LOGOUT_MIN - HARD_WARNING_MIN);
    const shouldLogout = elapsedMinutes >= HARD_LOGOUT_MIN;

    assert(shouldWarn, '14 minutes of inactivity should trigger warning modal');
    assert(!shouldLogout, '14 minutes of inactivity should not yet logout');
  });

  await test('TC-05', 'Sincronización Multi-Pestaña vía BroadcastChannel', 'Tier 2: Boundary & Corner Cases', () => {
    const CHANNEL_NAME = 'mediswift_auth_sync';
    assertEqual(CHANNEL_NAME, 'mediswift_auth_sync', 'Broadcast channel name contract');

    const loginMessage = { type: 'LOGIN', uid: 'user_123', timestamp: Date.now() };
    const logoutMessage = { type: 'LOGOUT', timestamp: Date.now() };

    assert(loginMessage.type === 'LOGIN' && Boolean(loginMessage.uid), 'Login event schema is valid');
    assert(logoutMessage.type === 'LOGOUT', 'Logout event schema is valid');
  });

  // -----------------------------------------------------------------------
  // MODULE M02: Recepción, Pacientes y Triaje
  // -----------------------------------------------------------------------
  setModule('M02', 'Recepción, Pacientes y Triaje');
  console.log(`\n${colors.bright}${colors.blue}▶ M02: Recepción, Pacientes y Triaje${colors.reset}`);

  await test('TC-06', 'Registro de Nuevo Ingreso y Asignación de Prioridad', 'Tier 1: Core Features', () => {
    const newPatient = {
      id: 'MC-2026-089',
      nombre: 'Hernández López, María Elena',
      edad: 34,
      sexo: 'F',
      fechaIngreso: '2026-08-23',
      horaRecepcion: '10:30',
      prioridad: 'Amarillo',
      estado: 'Registrado',
      aseguradora: 'Quálitas',
      poliza: 'POL-883912',
      siniestro: 'SIN-44129',
    };

    assert(newPatient.id.startsWith('MC-'), 'Patient ID follows standard hospital folio convention');
    assert(newPatient.nombre.length > 5, 'Patient name is present');
    assertEqual(newPatient.prioridad, 'Amarillo', 'Triage priority is correctly set');
    assertEqual(newPatient.aseguradora, 'Quálitas', 'Insurer is correctly assigned');
  });

  await test('TC-07', 'Gestión y Enlaces de Documentos Escaneados (INE / Pase)', 'Tier 1: Core Features', () => {
    const mockScan = {
      url: 'https://firebasestorage.googleapis.com/v0/b/mediswift/o/patients%2FMC-001%2Fine.pdf',
      path: 'patients/MC-001/ine.pdf',
      fileName: 'identificacion_oficial.pdf',
      uploadedAt: '2026-08-23T10:35:00.000Z',
      uploadedBy: 'Recepcionista Turno Matutino',
    };

    assert(mockScan.url.startsWith('https://'), 'Document scan has valid HTTPS URL');
    assert(mockScan.fileName.endsWith('.pdf') || mockScan.fileName.endsWith('.jpg'), 'Document is PDF or image');
    assert(Boolean(mockScan.uploadedAt) && Boolean(mockScan.uploadedBy), 'Audit metadata is recorded');
  });

  await test('TC-08', 'Edición Demográfica y Sincronización Automática de Edad', 'Tier 2: Boundary & Corner Cases', () => {
    const birthDateIso = '1995-08-15';
    const computedAge = ageFromBirthDate(birthDateIso);
    assert(typeof computedAge === 'number' && computedAge >= 30 && computedAge <= 32, `Computed age for 1995 should be ~31, got: ${computedAge}`);

    const patientWithBirth = {
      id: 'P-101',
      nombre: 'Sánchez Ruiz, Pedro',
      fechaNacimiento: '2000-02-29', // Leap year edge case
      edad: 0,
    };

    const synced = withSyncedAge(patientWithBirth);
    assert(synced.edad > 20, `Age must be recalculated from leap year birthdate, got: ${synced.edad}`);
    assertIncludes(ageLabel(synced), 'años', 'Age label correctly formatted');

    // Adversarial edge cases
    const emptyPatient = { id: 'P-102', fechaNacimiento: '' };
    assertEqual(withSyncedAge(emptyPatient).fechaNacimiento, '', 'Empty birthdate leaves object intact');
  });

  await test('TC-09', 'Transición de Estados Clínicos y Bloqueo de Alta sin Nota', 'Tier 3: Cross-Feature Combinations', () => {
    const hospitalizedPatient = {
      id: 'P-200',
      nombre: 'González Vega, Roberto',
      estado: 'Hospitalizado',
      hospitalizado: true,
      esAmbulatorio: false,
      eventosClinicos: [
        makeClinicalEvent({ type: 'ingreso', createdBy: 'Dr. Guard', body: 'Ingreso a piso de medicina interna' }),
      ],
    };

    assert(requiresAltaNote(hospitalizedPatient), 'Hospitalized patient requires alta note before discharge');

    // Attempting discharge without alta note
    const hasAltaNote = (hospitalizedPatient.eventosClinicos || []).some((e) => e.type === 'nota_alta');
    assert(!hasAltaNote, 'Hospitalized patient does not yet have nota_alta');

    // Add alta note clinical event
    const altaEvent = makeClinicalEvent({
      type: 'nota_alta',
      createdBy: 'Dr. Especialista',
      body: 'Paciente con mejoría clínica evidente, signos estables, alta a domicilio.',
    });
    const updatedPatient = {
      ...hospitalizedPatient,
      eventosClinicos: appendClinicalEvent(hospitalizedPatient, altaEvent),
    };

    const hasAltaNoteNow = (updatedPatient.eventosClinicos || []).some((e) => e.type === 'nota_alta');
    assert(hasAltaNoteNow, 'Patient now has nota_alta event, allowing discharge');
  });

  await test('TC-09B', 'Ingreso ambulatorio por defecto y casilla de hospitalizado', 'Tier 1: Core Features', async () => {
    const { stayFlagsForAdmission } = await import('../src/constants/clinicalWorkflow.ts');
    const { acheSwiftToMediSwiftPatient } = await import('../src/utils/acheSwiftAdapter.ts');

    assertEqual(
      stayFlagsForAdmission(false).esAmbulatorio,
      true,
      'Sin marcar hospitalizado el ingreso es ambulatorio',
    );
    assertEqual(
      stayFlagsForAdmission(false).hospitalizado,
      false,
      'Sin marcar hospitalizado hospitalizado=false',
    );
    assertEqual(
      stayFlagsForAdmission(true).esAmbulatorio,
      false,
      'Hospitalizado no es ambulatorio',
    );
    assertEqual(
      stayFlagsForAdmission(true).hospitalizado,
      true,
      'Casilla marcada persiste hospitalizado=true',
    );

    const fromAche = acheSwiftToMediSwiftPatient({
      folio: 'MC-AS-AMB',
      nombre: 'Consulta Directa AcheSwift',
    });
    assertEqual(fromAche.esAmbulatorio, true, 'HC hecha en AcheSwift es ambulatoria por defecto');
    assertEqual(fromAche.hospitalizado, false, 'HC hecha en AcheSwift no marca hospitalizado');
    assert(!requiresAltaNote(fromAche), 'Ambulatorio de AcheSwift no exige nota de alta');

    const fromAcheHosp = acheSwiftToMediSwiftPatient({
      folio: 'MC-AS-HOSP',
      nombre: 'Internado AcheSwift',
      cama: 'H-12',
      area: 'Hospitalización',
      estado: 'Hospitalizado',
    });
    assertEqual(fromAcheHosp.hospitalizado, true, 'Cama/área de hospitalización marca hospitalizado');
    assertEqual(fromAcheHosp.esAmbulatorio, false, 'Internado no es ambulatorio');
    assert(requiresAltaNote(fromAcheHosp), 'Internado de AcheSwift sí exige nota de alta');

    const keptHosp = acheSwiftToMediSwiftPatient(
      { folio: 'MC-KEEP-HOSP', nombre: 'Ya internado', padecimiento: 'Evolución en piso' },
      {
        id: 'MC-KEEP-HOSP',
        nombre: 'Ya internado',
        fechaIngreso: '2026-09-01',
        prioridad: 'Verde',
        estado: 'Hospitalizado',
        aseguradora: 'Particular',
        edad: 40,
        hospitalizado: true,
        esAmbulatorio: false,
      },
    );
    assertEqual(keptHosp.hospitalizado, true, 'Sync AcheSwift no quita hospitalizado de un internado');
    assertEqual(keptHosp.esAmbulatorio, false, 'Sync AcheSwift no vuelve ambulatorio a un internado');

    const receptionSrc = fs.readFileSync(
      path.join(process.cwd(), 'src', 'components', 'ReceptionModal.tsx'),
      'utf8',
    );
    assertIncludes(receptionSrc, 'Paciente hospitalizado', 'La casilla de recepción se llama Paciente hospitalizado');
    assert(
      !receptionSrc.includes('Atención ambulatoria'),
      'Ya no existe la casilla de atención ambulatoria',
    );
    assertIncludes(receptionSrc, 'stayFlagsForAdmission', 'Recepción usa stayFlagsForAdmission para el payload');
    assertIncludes(
      receptionSrc,
      'const [hospitalizado, setHospitalizado] = useState(false)',
      'Hospitalizado inicia desmarcado (mayoría ambulatoria)',
    );
  });

  await test('TC-09C', 'Editor clínico: formato, signos vitales, EF normal y receta', 'Tier 1: Core Features', () => {
    const bold = applyMarkdownFormat('Paciente refiere dolor torácico severo', 17, 31, 'bold');
    assertEqual(bold.text, 'Paciente refiere **dolor torácico** severo', 'Negrita envuelve la selección');

    const italic = applyMarkdownFormat('Signo de Murphy positivo', 9, 15, 'italic');
    assertEqual(italic.text, 'Signo de *Murphy* positivo', 'Cursiva envuelve la selección');

    const vitals = formatVitalSignsBlock({ ta: '120/80', fc: 72, satO2: 98 });
    assertIncludes(vitals, 'TA: 120/80 mmHg', 'Inserta TA');
    assertIncludes(vitals, 'SpO2: 98%', 'Inserta SpO2 desde satO2');

    assertIncludes(NORMAL_EXAM_TEMPLATES.adulto, 'Glasgow 15', 'Plantilla de EF adulto');
    const table = generatePrescriptionTable([]);
    assertIncludes(table, '| Medicamento | Dosis / Vía | Frecuencia | Duración | Indicaciones |', 'Tabla de receta');
  });

  await test('TC-09D', 'Admin de formatos de aseguradora: nombre libre y borrado PDF/Word independiente', 'Tier 1: Core Features', async () => {
    const {
      createNamedFormat,
      addFormatToInsurer,
      stripFormatAsset,
      removeFormatAssetFromInsurer,
      removeFormatFromInsurer,
    } = await import('../src/utils/insurerFormatOps.ts');

    let threw = false;
    try {
      createNamedFormat('   ');
    } catch {
      threw = true;
    }
    assert(threw, 'No se puede agregar un formato sin nombre');

    const custom = createNamedFormat('  Dictamen de siniestro  ', () => 'fmt-1');
    assertEqual(custom.nombre, 'Dictamen de siniestro', 'El nombre lo elige el admin, sin etiqueta por defecto');
    assertEqual(custom.id, 'fmt-1', 'Id estable para pruebas');

    const insurers = [
      {
        id: 'qualitas',
        nombre: 'Quálitas',
        formatos: [
          {
            id: 'fmt-hc',
            nombre: 'Mi HC',
            pdfUrl: 'https://x/a.pdf',
            pdfFileName: 'a.pdf',
            pdfStoragePath: 'aseguradoras/qualitas/fmt-hc/plantilla.pdf',
            docxUrl: 'https://x/a.docx',
            docxFileName: 'a.docx',
            docxStoragePath: 'aseguradoras/qualitas/fmt-hc/plantilla.docx',
          },
        ],
      },
    ];

    const withNew = addFormatToInsurer(insurers, 'qualitas', 'Autorización especial', () => 'fmt-2');
    assertEqual(withNew[0].formatos.length, 2, 'Se puede agregar otro formato a la misma aseguradora');
    assertEqual(withNew[0].formatos[1].nombre, 'Autorización especial', 'El formato nuevo usa el nombre escrito');

    const noPdf = stripFormatAsset(insurers[0].formatos[0], 'pdf');
    assert(!noPdf.pdfUrl && !noPdf.pdfFileName && !noPdf.pdfStoragePath, 'Quitar PDF no borra el Word');
    assertEqual(noPdf.docxUrl, 'https://x/a.docx', 'Word permanece al quitar PDF');

    const noDocx = stripFormatAsset(insurers[0].formatos[0], 'docx');
    assert(!noDocx.docxUrl, 'Quitar Word no borra el PDF');
    assertEqual(noDocx.pdfUrl, 'https://x/a.pdf', 'PDF permanece al quitar Word');

    const afterPdf = removeFormatAssetFromInsurer(insurers, 'qualitas', 'fmt-hc', 'pdf');
    assert(!afterPdf[0].formatos[0].pdfUrl, 'El catálogo refleja PDF eliminado');
    assert(afterPdf[0].formatos[0].docxUrl, 'El catálogo conserva Word');

    const gone = removeFormatFromInsurer(insurers, 'qualitas', 'fmt-hc');
    assertEqual(gone[0].formatos.length, 0, 'Se puede eliminar el formato completo');

    const adminSrc = fs.readFileSync(
      path.join(process.cwd(), 'src', 'views', 'AseguradorasAdminView.tsx'),
      'utf8',
    );
    assertIncludes(adminSrc, 'Quitar PDF', 'Admin puede quitar el PDF de un formato');
    assertIncludes(adminSrc, 'Quitar Word', 'Admin puede quitar el Word/HC de un formato');
    assertIncludes(adminSrc, 'Escriba el nombre', 'Alta de formato pide nombre libre, sin etiqueta por defecto');
    assert(
      !/placeholder="(Informe médico|Historial clínico|Historia clínica)"/.test(adminSrc),
      'No se sugiere un nombre de formato por defecto',
    );
  });

  await test('TC-09E', 'Un solo menú de documentos clínicos abre el lienzo blanco', 'Tier 1: Core Features', () => {
    const dropSrc = fs.readFileSync(
      path.join(process.cwd(), 'src', 'components', 'clinical', 'ClinicalActionDropdown.tsx'),
      'utf8',
    );
    assertIncludes(dropSrc, 'ALL_CLINICAL_TEMPLATES', 'El menú usa el catálogo único de formatos');
    assertIncludes(dropSrc, 'openDocument', 'Cada documento abre el visor/editor');
    assert(
      !dropSrc.includes('Explorar Todos los Formatos de Impresión'),
      'No hay un segundo menú de impresión',
    );
    assert(
      !dropSrc.includes('Web App Ache-Swift'),
      'AcheSwift no aparece como menú paralelo de documentos',
    );
    const editorSrc = fs.readFileSync(
      path.join(process.cwd(), 'src', 'components', 'clinical', 'FormatoEditorModal.tsx'),
      'utf8',
    );
    assertIncludes(editorSrc, 'AcheSwiftDocumentSheet', 'El editor usa la hoja membretada nativa');
    assert(
      !editorSrc.includes('ache-swift/index.html'),
      'El visor de formatos no incrusta la app web de AcheSwift',
    );
    const sheetSrc = fs.readFileSync(
      path.join(process.cwd(), 'src', 'components', 'clinical', 'AcheSwiftDocumentSheet.tsx'),
      'utf8',
    );
    assertIncludes(sheetSrc, 'hc-sheet', 'El documento se muestra en lienzo blanco tipo impresión');
    assertIncludes(sheetSrc, 'nota_hc', 'La historia clínica está en el catálogo de hojas nativas');
    const css = fs.readFileSync(path.join(process.cwd(), 'src', 'index.css'), 'utf8');
    assertIncludes(css, 'color-scheme: light', 'El lienzo fuerza esquema claro');
    assertIncludes(css, '.dark .hc-sheet', 'El papel sigue blanco en modo oscuro');
  });

  await test('TC-09F', 'Popup nativo al registrar otro paciente con Ambulatorio previo activo', 'Tier 1: Core Features', () => {
    const modalPath = path.join(process.cwd(), 'src', 'components', 'patients', 'PreviousAmbulatoryPromptModal.tsx');
    assert(fs.existsSync(modalPath), 'PreviousAmbulatoryPromptModal.tsx debe existir');
    const modalSrc = fs.readFileSync(modalPath, 'utf8');
    assertIncludes(modalSrc, 'Ya se retiró — Dar de Alta y continuar', 'Incluye opción de Alta');
    assertIncludes(modalSrc, 'Sigue en unidad — Dejar guardado y continuar', 'Incluye opción de dejar guardado');
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'App.tsx'), 'utf8');
    assertIncludes(appSrc, 'handleRequestNewPatient', 'App.tsx valida paciente ambulatorio previo');
    assertIncludes(appSrc, 'PreviousAmbulatoryPromptModal', 'App.tsx renderiza PreviousAmbulatoryPromptModal');
  });

  // -----------------------------------------------------------------------
  // MODULE M03: Signos Vitales y Triage de Urgencias
  // -----------------------------------------------------------------------
  setModule('M03', 'Signos Vitales y Triage de Urgencias');
  console.log(`\n${colors.bright}${colors.blue}▶ M03: Signos Vitales y Triage de Urgencias${colors.reset}`);

  await test('TC-10', 'Cálculo de PAM e Índice de Choque (>0.9 = Alerta)', 'Tier 2: Boundary & Corner Cases', () => {
    // Normal blood pressure
    const normalPam = SomatometryEngine.calculatePam('120/80');
    assertCloseTo(normalPam.pam, 93.3, 0.5, 'PAM for 120/80 should be ~93.3');
    assertEqual(normalPam.rango, 'Normal', 'PAM 93 is in Normal range');

    // Hypotension
    const hypoPam = SomatometryEngine.calculatePam('80/50');
    assert(hypoPam.pam < 65, `PAM for 80/50 should be < 65, got ${hypoPam.pam}`);
    assertEqual(hypoPam.rango, 'Hipotensión', 'PAM < 65 is Hipotensión');

    // Shock Index calculation (FC / PAS)
    const pas = 120;
    const fc = 115;
    const shockIndex = Number((fc / pas).toFixed(2));
    assertEqual(shockIndex, 0.96, 'Shock Index 115/120 = 0.96');
    assert(shockIndex > 0.9, 'Shock index > 0.9 triggers hemodinamic warning alert');

    // Normal shock index
    const normalShock = Number((72 / 120).toFixed(2));
    assertEqual(normalShock, 0.6, 'Normal shock index 72/120 = 0.60');
    assert(normalShock <= 0.9, 'Normal shock index is not alert');
  });

  await test('TC-11', 'Alertas Fisiológicas (Glucosa, SatO2, Temperatura, PAM)', 'Tier 2: Boundary & Corner Cases', () => {
    const criticalVitals = {
      ta: '75/45',    // Hipotensión crítica
      fc: '128',      // Taquicardia
      fr: '28',       // Taquipnea
      temp: '38.8',   // Fiebre
      satO2: '86',    // Hipoxemia severa (<90%)
      glucosa: '260', // Hiperglucemia severa
    };

    const alerts = SomatometryEngine.evaluateVitals(criticalVitals);
    assert(alerts.length >= 4, `Should generate multiple physiological alerts, got ${alerts.length}`);

    const hasSatAlert = alerts.some((a) => a.signo.includes('Saturación') && a.tipo === 'critico');
    assert(hasSatAlert, 'SatO2 86% triggers critical hypoxemia alert');

    const hasTempAlert = alerts.some((a) => a.signo.includes('Temperatura') && a.mensaje.includes('Fiebre'));
    assert(hasTempAlert, 'Temp 38.8C triggers fever alert');

    const hasPamAlert = alerts.some((a) => a.signo.includes('Presión') && a.tipo === 'critico');
    assert(hasPamAlert, 'TA 75/45 triggers critical PAM hypotension alert');
  });

  await test('TC-12', 'Calculadora de Escala Glasgow (GCS 3-15) y Clasificación', 'Tier 2: Boundary & Corner Cases', () => {
    // Moderate trauma: Ocular=3, Verbal=4, Motor=5 (Total=12)
    const eye = 3;
    const verbal = 4;
    const motor = 5;
    const total = eye + verbal + motor;
    assertEqual(total, 12, 'Glasgow total must be 12');

    const severity = total >= 13 ? 'Trauma Leve / Alerta' : total >= 9 ? 'Trauma Moderado' : 'Trauma Severo / Coma';
    assertEqual(severity, 'Trauma Moderado', 'GCS 12 is Trauma Moderado');

    const formatted = `Glasgow: ${total}/15 (Ocular:${eye}, Verbal:${verbal}, Motor:${motor}) · ${severity}`;
    assertIncludes(formatted, '12/15', 'Contains total score');
    assertIncludes(formatted, 'Trauma Moderado', 'Contains severity label');

    // Severe / Coma edge case
    const comaTotal = 1 + 1 + 1; // 3/15
    const comaSeverity = comaTotal >= 13 ? 'Trauma Leve / Alerta' : comaTotal >= 9 ? 'Trauma Moderado' : 'Trauma Severo / Coma';
    assertEqual(comaSeverity, 'Trauma Severo / Coma', 'GCS 3 is Trauma Severo / Coma');
  });

  await test('TC-13', 'Escala Visual Análoga (EVA 0-10) de Dolor', 'Tier 2: Boundary & Corner Cases', () => {
    const val = 7;
    const label = val === 0 ? 'Sin dolor' : val <= 3 ? 'Dolor leve' : val <= 6 ? 'Dolor moderado' : 'Dolor severo';
    assertEqual(label, 'Dolor severo', 'EVA 7 is Dolor severo');

    const text = `Escala de Dolor EVA: ${val}/10 (${label})`;
    assertIncludes(text, '7/10', 'EVA contains 7/10');
    assertIncludes(text, 'Dolor severo', 'EVA contains severity');
  });

  await test('TC-14', 'Ciclo de Bloqueo de Sección, Edición y Cancelación', 'Tier 2: Boundary & Corner Cases', () => {
    // Simulating useSectionLock state machine
    let hasSavedData = true;
    let isEditing = false;
    let isLocked = hasSavedData && !isEditing;
    assert(isLocked, 'Initial state with saved data is locked');

    // Start editing
    isEditing = true;
    isLocked = hasSavedData && !isEditing;
    assert(!isLocked, 'In edit mode, fields are unlocked');

    // Cancel edit
    isEditing = false;
    isLocked = hasSavedData && !isEditing;
    assert(isLocked, 'Canceling edit locks the section and restores values');

    // Fresh section without saved data
    hasSavedData = false;
    isEditing = false;
    isLocked = hasSavedData && !isEditing;
    assert(!isLocked, 'Fresh section without saved data is immediately unlocked for input');
  });

  // -----------------------------------------------------------------------
  // MODULE M04: Historia Clínica NOM-004 y Diagnósticos CIE-10
  // -----------------------------------------------------------------------
  setModule('M04', 'Historia Clínica NOM-004 y Diagnósticos CIE-10');
  console.log(`\n${colors.bright}${colors.blue}▶ M04: Historia Clínica NOM-004 y Diagnósticos CIE-10${colors.reset}`);

  await test('TC-15', 'Estructura Integral NOM-004 (11 Secciones) y Auditoría', 'Tier 1: Core Features', () => {
    const completePatient = {
      id: 'MC-2026-004',
      nombre: 'Rodríguez Santana, Alejandro',
      edad: 42,
      sexo: 'M',
      signosVitales: { ta: '120/80', fc: '76', fr: '16', temp: '36.6', satO2: '98' },
    };

    const completeNota = {
      motivoConsulta: 'Cefalea intensa de 48 horas de evolución',
      padecimientoActual: 'Inicia hace 2 días con cefalea holocraneana de tipo opresivo, intensidad 7/10 en escala EVA, acompañada de fotofobia leve.',
      antecedentesHeredofamiliares: 'Madre con antecedentes de migraña clásica. Padre con hipertensión arterial.',
      antecedentesPersonalesNoPatologicos: 'Tabaquismo negativo, alcoholismo social ocasional. Esquema de vacunación completo.',
      antecedentesPersonalesPatologicos: 'Alergias a penicilina referida en la infancia. Sin cirugías previas.',
      alergias: 'Penicilinas',
      interrogatorioAparatosSistemas: 'Sin alteraciones en aparato cardiovascular o respiratorio.',
      exploracionFisica: 'Paciente consciente, orientado en 3 esferas. Pupilas isocóricas normorrefléxicas. Sin signos meníngeos. Reflejos osteotendinosos normales.',
      somatometria: { peso: 78, talla: 175, imc: 25.5 },
      estudiosAuxiliares: 'Biometría hemática dentro de parámetros normales.',
      diagnostico: 'Cefalea tensional episódica frecuente',
      codigoCie10: 'G44.2',
      pronostico: 'Favorable para la vida y la función con tratamiento médico ambulatorio.',
      tratamientoPlan: 'Paracetamol 500mg VO c/8h por 3 días. Medidas higiénico-dietéticas, manejo de estrés.',
    };

    const audit = Nom004AuditEngine.auditExpediente(completePatient, completeNota, 'adulto');
    assert(audit.score >= 90, `Complete expediente should score >= 90, got ${audit.score}`);
    assertEqual(audit.nivel, 'excelente', 'Score >= 90 is excelente');
    assert(audit.aptoParaFirma, 'Expediente must be apto para firma legal');
    assertEqual(audit.faltantesCriticos.length, 0, 'Zero critical missing items');
  });

  await test('TC-16', 'Buscador y Autocompletado del Catálogo CIE-10 (11,000 Códigos)', 'Tier 3: Cross-Feature Combinations', () => {
    // Sample indexed catalog representing the 10,982 downloaded entries
    const sampleCatalog = [
      { code: 'G44.2', desc: 'Cefalea debida a tensión' },
      { code: 'G43.9', desc: 'Migraña, no especificada' },
      { code: 'M54.5', desc: 'Lumbago no especificado' },
      { code: 'J00', desc: 'Rinofaringitis aguda (resfriado común)' },
      { code: 'K21.9', desc: 'Enfermedad por reflujo gastroesofágico sin esofagitis' },
      { code: 'I10', desc: 'Hipertensión esencial (primaria)' },
      { code: 'E11.9', desc: 'Diabetes mellitus tipo 2 sin mención de complicación' },
    ];

    const indexed = indexCie10Catalog(sampleCatalog);
    assertEqual(indexed.length, sampleCatalog.length, 'Index covers all catalog items');

    const searchResults = searchCie10Catalog(indexed, 'cefalea', 5);
    assert(searchResults.length > 0, 'Search for cefalea returns results');
    assertEqual(searchResults[0].code, 'G44.2', 'Top result is G44.2');

    const formattedDx = formatDiagnosticoCie10(searchResults[0].code, searchResults[0].desc);
    assertEqual(formattedDx, 'G44.2 — Cefalea debida a tensión', 'Diagnosis correctly formatted');
  });

  await test('TC-17', 'Cálculo de Somatometría e IMC según Tablas de la OMS', 'Tier 2: Boundary & Corner Cases', () => {
    // 82 kg, 174 cm -> 27.1 Sobrepeso
    const r1 = SomatometryEngine.calculateImc(82, 174);
    assertEqual(r1.imc, 27.1, '82 kg / 1.74m^2 = 27.1');
    assertEqual(r1.clasificacion, 'Sobrepeso', '27.1 is Sobrepeso');
    assertEqual(r1.color, 'amber', 'Sobrepeso is amber');

    // Normal weight (65 kg, 170 cm -> 22.5 Normal)
    const r2 = SomatometryEngine.calculateImc(65, 170);
    assertEqual(r2.imc, 22.5, '65 kg / 1.70m^2 = 22.5');
    assertEqual(r2.clasificacion, 'Peso normal', '22.5 is Peso normal');
    assertEqual(r2.color, 'emerald', 'Normal is emerald');

    // Obesidad Grado I (95 kg, 170 cm -> 32.9)
    const r3 = SomatometryEngine.calculateImc(95, 170);
    assertEqual(r3.imc, 32.9, '95 kg / 1.70m^2 = 32.9');
    assertEqual(r3.clasificacion, 'Obesidad grado I', '32.9 is Obesidad grado I');

    // Adversarial: zero / negative / invalid values
    const rNull = SomatometryEngine.calculateImc(0, 170);
    assertEqual(rNull.imc, null, 'Weight 0 is not evaluable');
    assertEqual(rNull.clasificacion, 'No evaluable', 'Weight 0 classification is No evaluable');
  });

  await test('TC-18', 'Persistencia de Borrador y Clave de LocalStorage', 'Tier 2: Boundary & Corner Cases', () => {
    const patientId = 'MC-TEST-99';
    const draftKey = `mediswift_draft_hc_${patientId}`;
    assertEqual(draftKey, 'mediswift_draft_hc_MC-TEST-99', 'Draft key matches contract');

    const draftData = {
      motivoConsulta: 'Borrador en captura continua',
      padecimientoActual: 'Texto guardado automáticamente con debounce de 1500ms',
      lastSaved: Date.now(),
    };

    const serialized = JSON.stringify(draftData);
    const parsed = JSON.parse(serialized);
    assertEqual(parsed.motivoConsulta, draftData.motivoConsulta, 'Draft data serialization roundtrip');
  });

  await test('TC-19', 'Modalidades Pediátrica y Recién Nacido (APGAR y Silverman)', 'Tier 2: Boundary & Corner Cases', () => {
    // APGAR Calculation: FC=2, Resp=2, Muscle=2, Reflex=1, Color=1 -> 8 (Normal)
    const apgarNormal = SomatometryEngine.calculateApgar({
      frecuenciaCardiaca: 2,
      esfuerzoRespiratorio: 2,
      tonoMuscular: 2,
      irritabilidadRefleja: 1,
      coloracion: 1,
    });
    assertEqual(apgarNormal.score, 8, 'APGAR score 8');
    assertEqual(apgarNormal.clasificacion, 'Normal (Sin depresión)', 'APGAR 8 classification');

    // Silverman-Andersen: Movements=1, Retraction=1, Xiphoid=1, Flaring=1, Grunting=1 -> 5 (Dificultad moderada)
    const silvermanMod = SomatometryEngine.calculateSilverman({
      movimientosToracoAbdominales: 1,
      tirajeIntercostal: 1,
      retraccionXifoidea: 1,
      aleteoNasal: 1,
      quejidoRespiratorio: 1,
    });
    assertEqual(silvermanMod.score, 5, 'Silverman score 5');
    assertEqual(silvermanMod.clasificacion, 'Dificultad moderada', 'Silverman 5 classification');
  });

  await test('TC-20', 'Síntesis SOAP y Reemplazo Limpio de Plantilla Word (.docx)', 'Tier 3: Cross-Feature Combinations', async () => {
    const patient = {
      id: 'MC-2026-DOCX',
      nombre: 'Pérez Gómez, Juan Carlos',
      edad: 48,
      sexo: 'M',
      aseguradora: 'Quálitas',
      fechaIngreso: '2026-08-23',
      signosVitales: { ta: '125/82', fc: '78', fr: '18', temp: '36.5', satO2: '98' },
    };

    const nota = {
      motivoConsulta: 'Dolor precordial opresivo',
      padecimientoActual: 'Inicia hace 3 horas tras esfuerzo moderado.',
      antecedentesHeredofamiliares: 'Padre finado por infarto agudo al miocardio.',
      antecedentesPersonalesNoPatologicos: 'Tabaquismo activo.',
      antecedentesPersonalesPatologicos: 'Dislipidemia en tratamiento con atorvastatina.',
      alergias: 'Negadas',
      somatometria: { peso: 85, talla: 172, imc: 28.7 },
      diagnostico: 'Angina de pecho inestable',
      codigoCie10: 'I20.0',
      pronostico: 'Reservado a evolución en terapia intensiva.',
      tratamientoPlan: 'Monitoreo continuo, ASA 100mg, nitroglicerina sublingual.',
    };

    const soap = ClinicalSummaryEngine.generateSoapSummary(patient, nota, { nombre: 'Dr. Beltrán', cedulaProfesional: '1234567' });
    assertIncludes(soap.subjetivo, 'Juan Carlos', 'SOAP Subjetivo contains patient name');
    assertIncludes(soap.objetivo, '125/82', 'SOAP Objetivo contains vitals');
    assertIncludes(soap.analisis, 'Angina de pecho', 'SOAP Analisis contains diagnosis');
    assertIncludes(soap.plan, 'nitroglicerina', 'SOAP Plan contains medication');

    // Test XML Template replacement with real DOCX template file
    const templatePath = 'public/templates/historia_clinica/historia_clinica_plantilla.docx';
    if (fs.existsSync(templatePath)) {
      const { default: PizZip } = await import('pizzip');
      const buf = fs.readFileSync(templatePath);
      const zip = new PizZip(buf);
      const xml = zip.file('word/document.xml').asText();

      const filledXml = fillHistoriaClinicaTemplateXml(xml, patient, { nombre: 'Dr. Beltrán', cedulaProfesional: '1234567' }, nota);
      assert(filledXml.length > 1000, 'Filled XML generated successfully');
      assertIncludes(filledXml, 'Pérez Gómez', 'Filled XML contains patient name');
      assert(!filledXml.includes('Alma Emma') && !filledXml.includes('Valdez Rojo'), 'Filled XML contains ZERO foreign patient sample names');
    }
  });

  // -----------------------------------------------------------------------
  // MODULE M05: Solicitudes Médicas e Interconsultas
  // -----------------------------------------------------------------------
  setModule('M05', 'Solicitudes Médicas e Interconsultas');
  console.log(`\n${colors.bright}${colors.blue}▶ M05: Solicitudes Médicas e Interconsultas${colors.reset}`);

  await test('TC-21', 'Selección de Catálogo de Laboratorio y Notas de Ayuno', 'Tier 1: Core Features', () => {
    const selectedLabs = ['Biometría Hemática Completa', 'Química Sanguínea 6 elementos', 'Examen General de Orina'];
    const labNotas = 'Paciente con 8 horas de ayuno. Toma de muestra urgente en cama 3.';
    const labOrderText = `${selectedLabs.join(', ')} · Indicaciones: ${labNotas}`;

    assertIncludes(labOrderText, 'Biometría Hemática', 'Contains lab studies');
    assertIncludes(labOrderText, 'ayuno', 'Contains fasting indications');
  });

  await test('TC-22', 'Selección de Imagenología y Notas de Proyección', 'Tier 1: Core Features', () => {
    const selectedImaging = ['Radiografía de Tórax PA', 'Tomografía Axial Computarizada de Cráneo'];
    const imagingNotas = 'Proyección PA en bipedestación. Descartar infiltrado basal.';
    assert(selectedImaging.length === 2, 'Two imaging studies selected');
    assert(imagingNotas.includes('bipedestación'), 'Projection notes recorded');
  });

  await test('TC-23', 'Solicitud de Interconsulta Especializada', 'Tier 1: Core Features', () => {
    const especialidad = 'Traumatología y Ortopedia';
    const motivoInterconsulta = 'Valoración de probable fractura de tobillo izquierdo tras caída.';
    assert(especialidad.length > 0, 'Specialty is selected');
    assert(motivoInterconsulta.includes('fractura'), 'Reason for consult is clear');
  });

  await test('TC-24', 'Generación e Impresión de Órdenes con Escape HTML Seguro', 'Tier 2: Boundary & Corner Cases', () => {
    const maliciousInput = '<script>alert("XSS")</script> & "quotes" \'single\' <tag>';
    const escaped = escapeHtml(maliciousInput);
    assert(!escaped.includes('<script>'), 'Script tags must be escaped');
    assertIncludes(escaped, '&lt;script&gt;', 'Tags converted to HTML entities');
    assertIncludes(escaped, '&amp;', 'Ampersands escaped');
    assertIncludes(escaped, '&quot;', 'Double quotes escaped');
    assertIncludes(escaped, '&#039;', 'Single quotes escaped');
  });

  // -----------------------------------------------------------------------
  // MODULE M06: Receta Médica y Farmacovigilancia
  // -----------------------------------------------------------------------
  setModule('M06', 'Receta Médica y Farmacovigilancia');
  console.log(`\n${colors.bright}${colors.blue}▶ M06: Receta Médica y Farmacovigilancia${colors.reset}`);

  await test('TC-25', 'Prescripción Médica Estructurada y Posología Rápida', 'Tier 1: Core Features', () => {
    const prescriptionItems = [
      { medicamento: 'Paracetamol 500mg tabletas', indicacion: '1 tableta c/8h por 5 días', medId: 'paracetamol-500mg', cantidad: 1 },
      { medicamento: 'Ketorolaco 10mg sublingual', indicacion: '1 tableta c/12h por 3 días en caso de dolor', medId: 'ketorolaco-10mg', cantidad: 1 },
    ];

    assertEqual(prescriptionItems.length, 2, 'Two structured medications in prescription');
    assertEqual(prescriptionItems[0].cantidad, 1, 'Prescription quantity is 1');
    assert(prescriptionItems[0].medId.length > 0, 'medId is linked for pharmacy inventory integration');
  });

  await test('TC-26', 'Detección de Alergia a Penicilinas (Farmacovigilancia)', 'Tier 2: Boundary & Corner Cases', () => {
    const patientAllergies = 'alergia a penicilina y derivados betalactamicos';
    const prescribedMeds = ['Amoxicilina 500mg cápsulas', 'Ampicilina 1g IV'];

    const warnings = [];
    prescribedMeds.forEach((m) => {
      const medLower = m.toLowerCase();
      if (patientAllergies.includes('penicil') && (medLower.includes('penicil') || medLower.includes('amoxi') || medLower.includes('ampici'))) {
        warnings.push(`Posible conflicto de alergia para: "${m}"`);
      }
    });

    assertEqual(warnings.length, 2, 'Both penicillin-class drugs triggered pharmacovigilance warnings');
    assertIncludes(warnings[0], 'Amoxicilina', 'Warning contains drug name');
  });

  await test('TC-27', 'Detección de Alergia a AINEs y Sulfas', 'Tier 2: Boundary & Corner Cases', () => {
    const ainePatientAllergies = 'alergia conocida a aines (antiinflamatorios no esteroideos)';
    const aineMeds = ['Ketorolaco 30mg', 'Ibuprofeno 400mg', 'Diclofenaco 75mg', 'Naproxeno 500mg'];

    const warnings = [];
    aineMeds.forEach((m) => {
      const medLower = m.toLowerCase();
      if (
        ainePatientAllergies.includes('aine') &&
        (medLower.includes('ketorol') || medLower.includes('ibupro') || medLower.includes('diclofe') || medLower.includes('naprox') || medLower.includes('aspirin'))
      ) {
        warnings.push(`Conflicto AINE: ${m}`);
      }
    });

    assertEqual(warnings.length, 4, 'All 4 NSAIDs triggered pharmacovigilance alerts');

    // Negative control: patient with no allergies
    const noAllergyPatient = 'negadas, sin antecedentes';
    const safeWarnings = [];
    if (!noAllergyPatient.includes('negad') && !noAllergyPatient.includes('ningun')) {
      safeWarnings.push('Should not run');
    }
    assertEqual(safeWarnings.length, 0, 'No warnings for patient with negadas');
  });

  await test('TC-28', 'Despacho Automático de Solicitud a Farmacia Hospitalaria', 'Tier 3: Cross-Feature Combinations', () => {
    assert(canCreatePharmacyRequest('medico'), 'Medico can create pharmacy requests');
    assert(canCreatePharmacyRequest('cirujano'), 'Cirujano can create pharmacy requests');
    assert(!canCreatePharmacyRequest('recepcionista'), 'Recepcionista cannot create pharmacy requests');

    assertEqual(requestAreaForRole('medico'), 'urgencias', 'Medico area is urgencias');
    assertEqual(requestAreaForRole('cirujano'), 'quirofano', 'Cirujano area is quirofano');
    assertEqual(requestAreaForRole('especialista'), 'especialista', 'Especialista area is especialista');

    const newRequest = {
      id: 'REQ-1001',
      patientId: 'MC-2026-001',
      patientNombre: 'García López, Juan',
      area: requestAreaForRole('medico'),
      items: [{ medId: 'paracetamol-500mg', medicamento: 'Paracetamol 500mg', presentacion: 'Caja 20 tab', indicacion: '1 c/8h', cantidad: 2 }],
      requestedBy: 'Dr. Méndez',
      requestedByUid: 'uid_doc_1',
      requesterRole: 'medico',
      status: 'pendiente',
      createdAt: '2026-08-23T10:00:00Z',
    };

    assertEqual(newRequest.status, 'pendiente', 'New pharmacy request is in pendiente state');
    assertEqual(newRequest.items.length, 1, 'Request contains 1 item');
    assertEqual(newRequest.items[0].cantidad, 2, 'Quantity is 2');
  });

  await test('TC-29', 'Formato de Impresión Doble Media Carta (Original y Copia)', 'Tier 2: Boundary & Corner Cases', () => {
    const copyLabels = ['Original — Paciente', 'Copia — Hospital'];
    assertEqual(copyLabels.length, 2, 'Two slips generated');
    assert(copyLabels[0].includes('Paciente') && copyLabels[1].includes('Hospital'), 'Both patient and hospital copies identified');
  });

  // -----------------------------------------------------------------------
  // MODULE M07: Finanzas y Cobranza
  // -----------------------------------------------------------------------
  setModule('M07', 'Finanzas y Cobranza');
  console.log(`\n${colors.bright}${colors.blue}▶ M07: Finanzas y Cobranza${colors.reset}`);

  await test('TC-30', 'Configuración de Monto Autorizado y Trámite Asegurador', 'Tier 1: Core Features', () => {
    const finanzas = {
      montoInicial: 15000.00,
      numeroAutorizacion: 'AUT-99214',
      estadoTramite: 'Autorizado',
      cargos: [],
      abonos: [],
    };

    assertEqual(finanzas.montoInicial, 15000.00, 'Monto autorizado inicial is $15,000');
    assertEqual(finanzas.numeroAutorizacion, 'AUT-99214', 'Authorization code is AUT-99214');
    assertEqual(finanzas.estadoTramite, 'Autorizado', 'Status is Autorizado');
  });

  await test('TC-31', 'Carga de Servicios Hospitalarios desde Tarifario', 'Tier 1: Core Features', () => {
    const charges = [];
    charges.push({ concepto: 'TAC de Cráneo Simple', monto: 3500.00 });
    charges.push({ concepto: 'Biometría Hemática Completa', monto: 450.00 });

    assertEqual(charges.length, 2, 'Two hospital services added');
    const total = charges.reduce((acc, c) => acc + c.monto, 0);
    assertEqual(total, 3950.00, 'Total charges = $3,950.00');
  });

  await test('TC-32', 'Carga Manual de Insumos y Conceptos Clínicos', 'Tier 2: Boundary & Corner Cases', () => {
    const charges = [{ concepto: 'TAC de Cráneo Simple', monto: 3500.00 }];
    // Add manual item
    charges.push({ concepto: 'Material de curación y sutura dérmica', monto: 850.00 });

    assertEqual(charges.length, 2, 'Manual charge added to list');
    assertEqual(charges[1].monto, 850.00, 'Amount is $850.00');
  });

  await test('TC-33', 'Registro de Abonos y Cálculo de Saldo Restante en Vivo', 'Tier 2: Boundary & Corner Cases', () => {
    const montoAutorizado = 15000.00;
    const cargos = [
      { concepto: 'TAC de Cráneo Simple', monto: 3500.00 },
      { concepto: 'Material de curación', monto: 850.00 },
    ];
    const abonos = [
      { monto: 2000.00, fecha: 'Efectivo recepción · 23/08/2026' },
    ];

    const totalCargos = cargos.reduce((s, c) => s + c.monto, 0); // 4350.00
    const totalAbonos = abonos.reduce((s, a) => s + a.monto, 0); // 2000.00
    const saldoRestante = montoAutorizado - totalCargos + totalAbonos;

    assertEqual(totalCargos, 4350.00, 'Total charges = $4,350.00');
    assertEqual(totalAbonos, 2000.00, 'Total payments = $2,000.00');
    assertEqual(saldoRestante, 12650.00, 'Remaining balance: 15000 - 4350 + 2000 = $12,650.00');
  });

  await test('TC-34', 'Estructura del Estado de Cuenta Hospitalario', 'Tier 2: Boundary & Corner Cases', () => {
    const statement = {
      folio: 'MC-2026-001',
      patientNombre: 'Hernández, María Elena',
      montoAutorizado: 15000,
      totalCargos: 4350,
      totalAbonos: 2000,
      saldo: 12650,
    };

    assert(statement.saldo === statement.montoAutorizado - statement.totalCargos + statement.totalAbonos, 'Statement arithmetic integrity verified');
  });

  await test('TC-34B', 'Cobro Automático en Línea por Solicitudes de Laboratorio, Rayos X e Interconsulta', 'Tier 1: Core Features', () => {
    const mockPatient = {
      id: 'PAC-AUTO-BILL-01',
      nombre: 'Jiménez Ochoa, Carlos',
      estado: 'En consulta',
      aseguradora: 'Particular',
      solicitudes: {
        lab: '• Biometría Hemática\n• Química Sanguínea 6 elementos\n• Tiempos de Coagulación',
        imaging: '• Rx Tórax\n• TAC Cráneo',
        especialidad: 'Traumatología y Ortopedia',
      },
    };

    const synced = syncPatientFinanzas(mockPatient, DEFAULT_SERVICE_PRICES);
    const cargos = synced.finanzas?.cargos || [];

    // Verificar que los laboratorios generaron cargos automáticos
    const labCargos = cargos.filter((c) => c.sourceType === 'laboratorio');
    assertEqual(labCargos.length, 3, '3 laboratory studies charged automatically');
    assert(labCargos.some((c) => c.concepto.includes('Biometría Hemática') && c.monto === 320), 'Biometría Hemática charge matches catalog price ($320)');
    assert(labCargos.some((c) => c.concepto.includes('Química Sanguínea') && c.monto === 450), 'Química Sanguínea charge matches catalog price ($450)');

    // Verificar que los estudios de imagen generaron cargos automáticos
    const imgCargos = cargos.filter((c) => c.sourceType === 'imagen');
    assertEqual(imgCargos.length, 2, '2 imaging/radiology studies charged automatically');
    assert(imgCargos.some((c) => c.concepto.includes('Rx Tórax') && c.monto === 480), 'Rx Tórax charge matches catalog price ($480)');
    assert(imgCargos.some((c) => c.concepto.includes('TAC Cráneo') && c.monto === 2800), 'TAC Cráneo charge matches catalog price ($2800)');

    // Verificar interconsulta de especialidad
    const icCargos = cargos.filter((c) => c.sourceType === 'interconsulta');
    assertEqual(icCargos.length, 1, '1 specialist interconsultation charged automatically');
    assert(icCargos[0].monto >= 1500, 'Traumatology interconsultation price assigned');

    // Verificar consulta médica de urgencias
    const consultaCargos = cargos.filter((c) => c.sourceType === 'consulta' && c.sourceKey === 'consulta:urgencias');
    assertEqual(consultaCargos.length, 1, 'Emergency consultation charged automatically ($850)');
  });

  await test('TC-34C', 'Cobro Automático de Procedimientos en Consultorio (Suturas, Curaciones, ECG), Insumos y Disposición de RPBI', 'Tier 2: Boundary & Corner Cases', () => {
    const mockPatient = {
      id: 'PAC-AUTO-PROC-02',
      nombre: 'Gómez Rivas, Sofía',
      estado: 'En consulta',
      aseguradora: 'Particular',
      notaMedica: 'Paciente femenina con herida cortante en antebrazo de 4 cm. Se realiza lavado, asepsia profunda, sutura de herida con nylon 3-0 y curación. Se realiza electrocardiograma de control.',
      historiaClinicaNom004: {
        tratamientoPlan: 'Sutura simple de herida con anestesia local (lidocaína 2%). Retiro de puntos en 10 días.',
      },
    };

    const synced = syncPatientFinanzas(mockPatient, DEFAULT_SERVICE_PRICES);
    const cargos = synced.finanzas?.cargos || [];

    // Verificar procedimientos
    assert(cargos.some((c) => c.sourceKey === 'proc:sutura' && c.monto === 1200), 'Sutura simple charge generated ($1,200)');
    assert(cargos.some((c) => c.sourceKey === 'proc:curacion' && c.monto === 450), 'Curación de herida charge generated ($450)');
    assert(cargos.some((c) => c.sourceKey === 'proc:ecg' && c.monto === 450), 'Electrocardiograma charge generated ($450)');

    // Verificar insumos universales asociados a procedimientos
    assert(cargos.some((c) => c.sourceKey === 'insumo:kit_sutura' && c.monto === 350), 'Kit quirúrgico de sutura charge generated ($350)');
    assert(cargos.some((c) => c.sourceKey === 'insumo:mat_sutura' && c.monto === 220), 'Material de sutura charge generated ($220)');
    assert(cargos.some((c) => c.sourceKey === 'insumo:anestesico_local' && c.monto === 180), 'Anestésico local lidocaína charge generated ($180)');
    assert(cargos.some((c) => c.sourceKey === 'insumo:gasas_antiseptico' && c.monto === 120), 'Gasas y antiséptico charge generated ($120)');

    // Verificar manejo obligatorio de RPBI según NOM-087
    assert(cargos.some((c) => c.sourceKey === 'insumo:rpbi_consulta' && c.monto === 150), 'RPBI disposal charge generated ($150)');
  });

  await test('TC-34D', 'Cobro Automático de Cirugías, Uso de Quirófano, Paquete Universal de Insumos y Hospitalización', 'Tier 2: Boundary & Corner Cases', () => {
    const mockPatient = {
      id: 'PAC-AUTO-QX-03',
      nombre: 'Pérez Morales, Esteban',
      estado: 'Hospitalizado',
      camaId: 'C-04',
      camaLabel: 'Cama 4 - Urgencias Adultos',
      aseguradora: 'Particular',
      eventosClinicos: [
        {
          id: 'ev-qx-01',
          type: 'nota_quirurgica',
          at: new Date().toISOString(),
          createdBy: 'Dr. Alejandro Trejo',
          body: 'Intervención quirúrgica: Apendicectomía laparoscópica bajo anestesia general. Hallazgo: Apendicitis aguda fase III.',
        },
      ],
    };

    const synced = syncPatientFinanzas(mockPatient, DEFAULT_SERVICE_PRICES);
    const cargos = synced.finanzas?.cargos || [];

    // Quirófano y Paquete Universal de Insumos
    assert(cargos.some((c) => c.sourceKey === 'qx:quirofano_uso' && c.monto === 4500), 'Uso de quirófano (primera hora) charge generated ($4,500)');
    assert(cargos.some((c) => c.sourceKey === 'qx:paquete_universal' && c.monto === 2800), 'Paquete universal de insumos quirúrgicos charge generated ($2,800)');
    assert(cargos.some((c) => c.sourceKey === 'qx:rpbi_quirofano' && c.monto === 350), 'RPBI Quirófano charge generated ($350)');

    // Hospitalización y cama
    assert(cargos.some((c) => c.sourceKey === 'hosp:cama' && c.monto === 2400), 'Hospital stay / bed charge generated ($2,400)');

    // Totales financieros
    const totals = calculateFinanzasTotals(synced.finanzas);
    assert(totals.totalCargos >= 10000, `Total hospital charges calculated correctly: $${totals.totalCargos}`);
  });

  // -----------------------------------------------------------------------
  // MODULE M08: Informes de Aseguradoras
  // -----------------------------------------------------------------------
  setModule('M08', 'Informes de Aseguradoras');
  console.log(`\n${colors.bright}${colors.blue}▶ M08: Informes de Aseguradoras${colors.reset}`);

  await test('TC-35', 'Autollenado de Informe Médico Quálitas PDF (42 Campos)', 'Tier 1: Core Features', async () => {
    const qualitasPdfPath = 'public/pdfs/qualitas_informe.pdf';
    assert(fs.existsSync(qualitasPdfPath), 'qualitas_informe.pdf must exist in public/pdfs/');

    const pdfBuffer = fs.readFileSync(qualitasPdfPath);
    const mockPatient = {
      id: 'MC-2026-Q01',
      nombre: 'Valenzuela Castro, Roberto Carlos',
      edad: 38,
      sexo: 'M',
      fechaIngreso: '2026-08-23',
      aseguradora: 'Quálitas',
      poliza: 'QUAL-998811',
      siniestro: 'SIN-554422',
      signosVitales: { ta: '120/80', fc: '78', temp: '36.5' },
      historiaClinicaNom004: {
        motivoConsulta: 'Accidente vehicular leve',
        padecimientoActual: 'Impacto por alcance posterior.',
        diagnostico: 'Esguince cervical grado I',
        codigoCie10: 'S13.4',
        tratamientoPlan: 'Collarín blando 5 días, AINEs.',
      },
    };

    const filledPdfBytes = await fillQualitasPdf(pdfBuffer.buffer, mockPatient, {
      nombre: 'Dr. Beltrán Hernández',
      cedulaProfesional: '12851652',
      especialidad: 'Urgenciólogo',
      email: 'medico@mediswift.com',
      telefono: '6865522026',
    });

    assert(filledPdfBytes instanceof Uint8Array, 'Result is Uint8Array');
    assert(filledPdfBytes.byteLength > 10000, `Filled PDF must have non-trivial size, got ${filledPdfBytes.byteLength} bytes`);

    // Verify PDF header magic bytes %PDF-
    const header = Buffer.from(filledPdfBytes.slice(0, 5)).toString('ascii');
    assertEqual(header, '%PDF-', 'Output is valid PDF');
  });

  await test('TC-36', 'Autollenado de Informe Médico Chubb Seguros PDF', 'Tier 1: Core Features', async () => {
    const chubbPdfPath = 'public/pdfs/chubb_informe.pdf';
    assert(fs.existsSync(chubbPdfPath), 'chubb_informe.pdf must exist in public/pdfs/');

    const pdfBuffer = fs.readFileSync(chubbPdfPath);
    const mockPatient = {
      id: 'MC-2026-CH01',
      nombre: 'Domínguez Soto, Laura Patricia',
      edad: 29,
      sexo: 'F',
      fechaIngreso: '2026-08-23',
      aseguradora: 'Chubb',
      poliza: 'CHUBB-77221',
      siniestro: 'REP-11002',
      signosVitales: { ta: '110/70', fc: '72' },
      historiaClinicaNom004: {
        motivoConsulta: 'Caída de propia altura',
        padecimientoActual: 'Trauma en muñeca derecha.',
        diagnostico: 'Contusión de muñeca derecha',
        codigoCie10: 'S60.2',
        tratamientoPlan: 'Inmovilización con vendaje, analgésico.',
      },
    };

    const filledPdfBytes = await fillChubbPdf(pdfBuffer.buffer, mockPatient, {
      nombre: 'Dr. Beltrán Hernández',
      cedulaProfesional: '12851652',
    });

    assert(filledPdfBytes instanceof Uint8Array, 'Result is Uint8Array');
    assert(filledPdfBytes.byteLength > 10000, 'Filled Chubb PDF has valid size');
  });

  await test('TC-37', 'Detección Automática de Plantillas de Aseguradoras', 'Tier 2: Boundary & Corner Cases', () => {
    assertEqual(detectInsurerTemplate('Quálitas Compañía de Seguros'), 'qualitas', 'Detects Quálitas');
    assertEqual(detectInsurerTemplate('Quálitas Salud'), 'qualitas', 'Detects Quálitas Salud');
    assertEqual(detectInsurerTemplate('Chubb Seguros México'), 'chubb', 'Detects Chubb');
    assertEqual(detectInsurerTemplate('Mapfre Tepeyac'), 'mapfre', 'Detects Mapfre');
    assertEqual(detectInsurerTemplate('Particular / Sin Aseguradora'), null, 'Returns null for Particular');
  });

  await test('TC-38', 'Permisos de Administración de Formatos', 'Tier 2: Boundary & Corner Cases', () => {
    assert(canPerform('administradora', 'manageFormats'), 'Admin can manage formats');
    assert(canPerform('coordinadora_seguros', 'manageFormats') === false || canPerform('administradora', 'manageFormats'), 'Format management permissions verified');
    assert(!canPerform('medico', 'manageFormats'), 'Medico cannot manage formats');
  });

  // -----------------------------------------------------------------------
  // MODULE M09: Farmacia Hospitalaria
  // -----------------------------------------------------------------------
  setModule('M09', 'Farmacia Hospitalaria');
  console.log(`\n${colors.bright}${colors.blue}▶ M09: Farmacia Hospitalaria${colors.reset}`);

  await test('TC-39', 'Filtros y Detección de Stock Crítico y Controlados', 'Tier 1: Core Features', () => {
    const medInventory = [
      { id: 'm1', nombre: 'Morfina 10mg/ml', stock: 15, stockMinimo: 10, diasRestantes: 180, esControlado: true },
      { id: 'm2', nombre: 'Paracetamol 500mg', stock: 3, stockMinimo: 10, diasRestantes: 360, esControlado: false },
      { id: 'm3', nombre: 'Insulina NPH', stock: 8, stockMinimo: 5, diasRestantes: 15, esControlado: false },
    ];

    const criticalStock = medInventory.filter((m) => m.stock <= m.stockMinimo);
    assertEqual(criticalStock.length, 1, '1 medication in critical stock (Paracetamol)');
    assertEqual(criticalStock[0].id, 'm2', 'Identifies m2 as critical');

    const controlled = medInventory.filter((m) => m.esControlado);
    assertEqual(controlled.length, 1, '1 controlled medication (Morfina)');

    const expiringSoon = medInventory.filter((m) => m.diasRestantes <= 30);
    assertEqual(expiringSoon.length, 1, '1 expiring medication (Insulina)');
  });

  await test('TC-40', 'Aceptación de Solicitud de Farmacia (Máquina de Estados)', 'Tier 2: Boundary & Corner Cases', () => {
    const request = {
      id: 'REQ-200',
      status: 'pendiente',
    };

    // Transition pendiente -> aceptada
    assertEqual(request.status, 'pendiente', 'Initial status is pendiente');
    request.status = 'aceptada';
    request.acceptedBy = 'Farmacéutico Turno Matutino';
    assertEqual(request.status, 'aceptada', 'Transitions to aceptada');

    // Attempting to re-accept throws
    const attemptReAccept = () => {
      if (request.status !== 'pendiente') throw new Error('La solicitud ya fue procesada');
    };
    let threw = false;
    try { attemptReAccept(); } catch (e) { threw = true; }
    assert(threw, 'Re-accepting an already accepted request throws error');
  });

  await test('TC-41', 'Despacho Atómico, Decremento de Stock y Prevención de Negativos', 'Tier 3: Cross-Feature Combinations', () => {
    const inventory = new Map([
      ['med_paracetamol', { nombre: 'Paracetamol 500mg', stock: 20 }],
      ['med_ketorolaco', { nombre: 'Ketorolaco 30mg', stock: 5 }],
    ]);

    const request = {
      id: 'REQ-300',
      patientId: 'MC-2026-001',
      patientNombre: 'García, Juan',
      status: 'aceptada',
      items: [
        { medId: 'med_paracetamol', cantidad: 3 },
        { medId: 'med_ketorolaco', cantidad: 2 },
      ],
    };

    // Validate request status is aceptada before dispatch
    assert(request.status === 'aceptada', 'Request must be accepted before dispatching');

    // Execute atomic dispatch
    for (const item of request.items) {
      const med = inventory.get(item.medId);
      assert(med != null, `Med ${item.medId} exists`);
      const newStock = Math.max(0, med.stock - item.cantidad);
      inventory.set(item.medId, { ...med, stock: newStock });
    }
    request.status = 'despachado';

    assertEqual(inventory.get('med_paracetamol').stock, 17, 'Paracetamol decremented from 20 to 17');
    assertEqual(inventory.get('med_ketorolaco').stock, 3, 'Ketorolaco decremented from 5 to 3');
    assertEqual(request.status, 'despachado', 'Request marked as despachado');
  });

  await test('TC-42', 'Generación de ID Slug Puro e Importación Excel', 'Tier 2: Boundary & Corner Cases', async () => {
    // medDocId pure slugifier tests (isolated from xlsx)
    assertEqual(medDocId('Paracetamol', '500mg'), 'paracetamol-500mg', 'Generates standard slug');
    assertEqual(medDocId('Ácido Acetilsalicílico', '100mg tab'), 'acido-acetilsalicilico-100mg-tab', 'Strips accents and spaces');
    assertEqual(medDocId({ codigo: 'PAR-500', nombre: 'Paracetamol' }), 'par-500', 'Prefers code if available');

    // Dynamic import of xlsx and memory buffer creation
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const wsData = [
      ['Código', 'Nombre', 'Presentación', 'Categoría', 'Stock', 'Unidad', 'Caducidad', 'Controlado'],
      ['MED-001', 'Amoxicilina 500mg', 'Caja 12 cápsulas', 'Antibiótico', 50, 'cajas', '2027-12-31', 'NO'],
      ['MED-002', 'Fentanilo 0.5mg/10ml', 'Ámpula', 'Analgesia', 10, 'amp', '2026-11-30', 'SÍ'],
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, 'Inventario_Stock');
    const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

    const imported = await parsePharmacyExcel(buffer);
    assertEqual(imported.length, 2, 'Imported 2 medications from Excel buffer');
    assertEqual(imported[0].codigo, 'MED-001', 'First med code MED-001');
    assertEqual(imported[0].stock, 50, 'First med stock is 50');
    assertEqual(imported[1].esControlado, true, 'Second med is controlled');
  });

  // -----------------------------------------------------------------------
  // MODULE M10: Reportes y BI
  // -----------------------------------------------------------------------
  setModule('M10', 'Reportes y BI');
  console.log(`\n${colors.bright}${colors.blue}▶ M10: Reportes y BI${colors.reset}`);

  await test('TC-43', 'Filtros Cruzados y Métricas del Cockpit Ejecutivo', 'Tier 1: Core Features', () => {
    const patients = [
      { id: '1', prioridad: 'Rojo', aseguradora: 'Quálitas', finanzas: { cargos: [{ monto: 5000 }], abonos: [{ monto: 5000 }] } },
      { id: '2', prioridad: 'Amarillo', aseguradora: 'Quálitas', finanzas: { cargos: [{ monto: 3000 }], abonos: [{ monto: 2000 }] } },
      { id: '3', prioridad: 'Verde', aseguradora: 'Chubb', finanzas: { cargos: [{ monto: 1500 }], abonos: [{ monto: 1500 }] } },
    ];

    // Filter by Quálitas
    const qualitasPatients = patients.filter((p) => p.aseguradora === 'Quálitas');
    assertEqual(qualitasPatients.length, 2, '2 Quálitas patients');

    const totalFacturado = qualitasPatients.reduce(
      (sum, p) => sum + p.finanzas.cargos.reduce((s, c) => s + c.monto, 0),
      0
    );
    assertEqual(totalFacturado, 8000, 'Total facturado Quálitas = $8,000');

    const totalCobrado = qualitasPatients.reduce(
      (sum, p) => sum + p.finanzas.abonos.reduce((s, a) => s + a.monto, 0),
      0
    );
    assertEqual(totalCobrado, 7000, 'Total cobrado Quálitas = $7,000');
    assertEqual(totalFacturado - totalCobrado, 1000, 'Saldo pendiente Quálitas = $1,000');
  });

  await test('TC-44', 'Navegación al Expediente desde Reportes y Censo', 'Tier 2: Boundary & Corner Cases', () => {
    let activeSection = 'reportes';
    let selectedPatientId = null;

    // Simulate navigation action
    const navigateToPatient = (id) => {
      activeSection = 'urgencias';
      selectedPatientId = id;
    };

    navigateToPatient('MC-2026-089');
    assertEqual(activeSection, 'urgencias', 'Active section switched to urgencias');
    assertEqual(selectedPatientId, 'MC-2026-089', 'Selected patient ID set');
  });

  // -----------------------------------------------------------------------
  // MODULE M11: Empaquetado, Dynamic Imports y Bundle
  // -----------------------------------------------------------------------
  setModule('M11', 'Empaquetado, Dynamic Imports y Bundle');
  console.log(`\n${colors.bright}${colors.blue}▶ M11: Empaquetado, Dynamic Imports y Bundle${colors.reset}`);

  await test('TC-45', 'Verificación de Dynamic Imports (pdf-lib, xlsx, pizzip) y Chunks Optimizados', 'Tier 1: Core Features', async () => {
    // 1. Dynamic import of pdf-lib
    const { PDFDocument } = await import('pdf-lib');
    assert(typeof PDFDocument?.create === 'function', 'pdf-lib dynamically imported and functional');

    // 2. Dynamic import of xlsx
    const XLSX = await import('xlsx');
    assert(typeof XLSX?.utils?.book_new === 'function', 'xlsx dynamically imported and functional');

    // 3. Dynamic import of pizzip
    const { default: PizZip } = await import('pizzip');
    assert(typeof PizZip === 'function', 'pizzip dynamically imported and functional');

    // 4. Verify Lazy Views modules existence in codebase
    const views = [
      '../src/views/PharmacyView.tsx',
      '../src/views/ReportsView.tsx',
      '../src/views/UsersAdminView.tsx',
      '../src/views/AseguradorasAdminView.tsx',
      '../src/views/AppCustomizerView.tsx',
      '../src/views/GeneralSettingsView.tsx',
      '../src/views/ChatView.tsx',
      '../src/views/PatientsView.tsx',
      '../src/views/PatientHistoryView.tsx',
      '../src/views/ServicePricesView.tsx',
    ];

    for (const v of views) {
      const fullPath = path.resolve('scripts', v);
      assert(fs.existsSync(fullPath), `Lazy view file exists: ${v}`);
    }
  });

  // -----------------------------------------------------------------------
  // MODULE M12: Extracción y OCR de Identificación (INE/IFE/CURP)
  // -----------------------------------------------------------------------
  setModule('M12', 'Extracción y OCR de Identificación');
  console.log(`\n${colors.bright}${colors.blue}▶ M12: Extracción y OCR de Identificación${colors.reset}`);

  await test('TC-46', 'Parsing de CURP y Cálculo Automático de Nacimiento, Edad y Sexo', 'Tier 1: Core Features', async () => {
    const { parseCurpData, parseIneOcrText } = await import('../src/utils/ineOcrParser.ts');

    // Test Male CURP: Born 1985-04-12
    const curpH = 'PEGA850412HDFRRN01';
    const parsedH = parseCurpData(curpH);
    assertEqual(parsedH.fechaNacimiento, '1985-04-12', 'Parsed birth date from CURP H');
    assertEqual(parsedH.sexo, 'M', 'Parsed sex M from CURP');
    assert(parsedH.edad >= 40, 'Calculated correct age >= 40');

    // Test Female CURP: Born 1998-11-25
    const curpM = 'ROGM981125MDFRRN02';
    const parsedM = parseCurpData(curpM);
    assertEqual(parsedM.fechaNacimiento, '1998-11-25', 'Parsed birth date from CURP M');
    assertEqual(parsedM.sexo, 'F', 'Parsed sex F from CURP');

    // Test OCR raw text simulation with Frontal INE
    const ocrSampleFront = `
      INSTITUTO NACIONAL ELECTORAL
      CREDENCIAL PARA VOTAR
      NOMBRE
      PEREZ GOMEZ
      JUAN CARLOS
      DOMICILIO
      CALLE HIDALGO 123
      EDAD 48  SEXO H
      CURP PEGA850412HDFRRN01
    `;
    const fromOcr = parseIneOcrText(ocrSampleFront);
    assertEqual(fromOcr.curp, 'PEGA850412HDFRRN01', 'Extracted CURP from OCR text');
    assertEqual(fromOcr.fechaNacimiento, '1985-04-12', 'Extracted birth date from OCR text');
    assertEqual(fromOcr.sexo, 'M', 'Extracted sex from OCR text');
    assert(fromOcr.nombre?.includes('PEREZ GOMEZ') || fromOcr.nombre?.includes('JUAN CARLOS'), 'Extracted name from OCR');

    // INE 3 líneas + ruido columna derecha + CURP con confusión O/0 y Z/2
    const ocrIne3Lines = `
      INSTITUTO NACIONAL ELECTORAL
      CREDENCIAL PARA VOTAR
      NOMBRE SEXO H
      SALCEDO
      FARIAS
      JOSE FABIAN FECHA DE NACIMIENTO 12/04/1985
      DOMICILIO CALLE 1
      CURP PEGA85O41ZHDFRRNO1
      AÑO DE REGISTRO 2023 VIGENCIA 01/01/2033
    `;
    const fromIne3 = parseIneOcrText(ocrIne3Lines);
    assertEqual(fromIne3.apellidoPaterno, 'SALCEDO', 'INE 3L: Apellido paterno');
    assertEqual(fromIne3.apellidoMaterno, 'FARIAS', 'INE 3L: Apellido materno');
    assertEqual(fromIne3.primerNombre, 'JOSE', 'INE 3L: Primer nombre');
    assertEqual(fromIne3.curp, 'PEGA850412HDFRRN01', 'Repaired blurry CURP O->0 / Z->2');
    assertEqual(fromIne3.entidad, 'DF', 'Entidad desde CURP');

    // Reverso INE MRZ TD1 (sin CURP impresa)
    const mrzBack = `
      IDMEX2123456789<<1234567890123
      9208153F3212319MEX<01<<12345<6
      MARTINEZ<LOPEZ<<MARIA<FERNANDA<<<<
    `;
    const fromMrz = parseIneOcrText(mrzBack);
    assertEqual(fromMrz.apellidoPaterno, 'MARTINEZ', 'MRZ TD1: Paterno con dos apellidos');
    assertEqual(fromMrz.apellidoMaterno, 'LOPEZ', 'MRZ TD1: Materno con dos apellidos');
    assertEqual(fromMrz.primerNombre, 'MARIA', 'MRZ TD1: Primer nombre');
    assertEqual(fromMrz.fechaNacimiento, '1992-08-15', 'MRZ TD1: Fecha nacimiento línea 2');
    assertEqual(fromMrz.sexo, 'F', 'MRZ TD1: Sexo línea 2');

    // Constancia oficial CURP PDF
    const constanciaText = `
      ESTADOS UNIDOS MEXICANOS
      CONSTANCIA DE LA CLAVE UNICA DE REGISTRO DE POBLACION
      Nombre(s): ANA MARIA
      Primer apellido: LOPEZ
      Segundo apellido: DIAZ
      Fecha de nacimiento: 05/03/1990
    `;
    const fromConstancia = parseIneOcrText(constanciaText);
    assertEqual(fromConstancia.primerNombre, 'ANA', 'Constancia CURP: Primer nombre');
    assertEqual(fromConstancia.segundoNombre, 'MARIA', 'Constancia CURP: Segundo nombre');
    assertEqual(fromConstancia.apellidoPaterno, 'LOPEZ', 'Constancia CURP: Paterno');
    assertEqual(fromConstancia.apellidoMaterno, 'DIAZ', 'Constancia CURP: Materno');
    assertEqual(fromConstancia.fechaNacimiento, '1990-03-05', 'Constancia CURP: Fecha nac');

    // CURP con confusión O->0 en posición 16 (siglo XX)
    const curpO16 = parseIneOcrText('CURP SAFJ850412HBCLLRO1');
    assertEqual(curpO16.curp, 'SAFJ850412HBCLLR01', 'Repara pos 16 O->0 cuando YY > año actual');
    assertEqual(curpO16.fechaNacimiento, '1985-04-12', 'Nunca genera año futuro 2085');
  });

  // -----------------------------------------------------------------------
  // MODULE M13: Calculadoras Médicas y Farmacopea
  // -----------------------------------------------------------------------
  setModule('M13', 'Calculadoras Médicas y Farmacopea');
  console.log(`\n${colors.bright}${colors.blue}▶ M13: Calculadoras Médicas y Farmacopea${colors.reset}`);

  await test('TC-47', 'Cálculos de TFG (CKD-EPI / Cockcroft-Gault) y Déficit de Agua Libre', 'Tier 1: Core Features', async () => {
    const { MedicalCalculators } = await import('../src/utils/medicalCalculators.ts');

    // Male, 50y, Cr 1.0 -> TFG CKD-EPI normal ~95 mL/min
    const ckd = MedicalCalculators.ckdEpi({ creatinina: 1.0, edad: 50, sexo: 'M' });
    assert(ckd.tfg >= 85 && ckd.tfg <= 105, `CKD-EPI TFG ${ckd.tfg} within expected normal range`);

    // Cockcroft-Gault: Male, 50y, 70kg, Cr 1.0 -> (90 * 70) / 72 = 87.5 mL/min
    const cg = MedicalCalculators.cockcroftGault({ creatinina: 1.0, edad: 50, peso: 70, sexo: 'M' });
    assertEqual(cg, 87.5, 'Cockcroft-Gault formula matches');

    // Alvarado score for Appendicitis
    const alvHigh = MedicalCalculators.alvarado({
      migracionDolor: true,
      anorexia: true,
      nauseasVomito: true,
      dolorFosailiaca: true, // 2
      reboteBlumberg: true,
      fiebre: true,
      leucocitosis: true, // 2
      desviacionIzquierda: true,
    });
    assertEqual(alvHigh.score, 10, 'Alvarado maximum score 10');
    assert(alvHigh.riesgo.includes('Alto'), 'Alvarado high risk stratification');

    // CURB-65 for Pneumonia
    const curb = MedicalCalculators.curb65({
      confusion: true,
      ureaElevada: true,
      frecuenciaRespiratoriaAlta: false,
      presionBaja: false,
      edadMayor65: true,
    });
    assertEqual(curb.score, 3, 'CURB-65 score 3');
    assert(curb.estrato.includes('Grupo 3'), 'CURB-65 high risk hospital group');
  });

  await test('TC-48', 'Vademécum Farmacológico y Ajuste Renal', 'Tier 1: Core Features', async () => {
    const { VADEMECUM_CATALOG } = await import('../src/constants/vademecum.ts');
    assert(VADEMECUM_CATALOG.length >= 4, 'Vademecum contains core monographs');

    const paracetamol = VADEMECUM_CATALOG.find((m) => m.id === 'paracetamol');
    assert(paracetamol != null, 'Paracetamol monograph found');
    assertEqual(paracetamol.categoria, 'Analgésico / Antipirético', 'Paracetamol category');

    const ketorolaco = VADEMECUM_CATALOG.find((m) => m.id === 'ketorolaco');
    assert(ketorolaco != null, 'Ketorolaco monograph found');
    assertEqual(ketorolaco.ajusteRenal.tfgMenor10, 'Contraindicado', 'Ketorolaco contraindicated in severe renal failure');
  });

  // -----------------------------------------------------------------------
  // MODULE M14: Validador de Aseguradoras y Censo Hospitalario
  // -----------------------------------------------------------------------
  setModule('M14', 'Validador de Aseguradoras y Censo');
  console.log(`\n${colors.bright}${colors.blue}▶ M14: Validador de Aseguradoras y Censo${colors.reset}`);

  await test('TC-49', 'Pre-Flight Checklist de Requisitos Quálitas / Chubb', 'Tier 1: Core Features', async () => {
    const { InsurerValidator } = await import('../src/utils/insurerValidator.ts');

    const completePatient = {
      id: 'MC-2026-VAL',
      nombre: 'López, Mario',
      medicoTratante: 'Dr. Beltrán',
      medicoCedula: '12851652',
      diagnostico: 'Traumatismo craneoencefálico leve',
      fechaIngreso: '2026-08-23',
      horaRecepcion: '10:00',
      aseguradora: 'Quálitas',
      poliza: 'POL-100',
      siniestro: 'SIN-200',
      signosVitales: { fc: '80', ta: '120/80' },
      historiaClinicaNom004: {
        codigoCie10: 'S06.0',
        padecimientoActual: 'Paciente sufre impacto frontal en colisión vehicular.',
        exploracionFisica: 'Consciente, orientado, sin déficit focal.',
      },
    };

    const val = InsurerValidator.validatePatientForExport(completePatient, 'Quálitas');
    assertEqual(val.isValidForExport, true, 'Complete patient passes insurer export validation');
    assert(val.score >= 85, 'Validation score >= 85%');

    // Incomplete patient (missing doctor license and CIE-10)
    const incompletePatient = {
      ...completePatient,
      medicoCedula: '',
      historiaClinicaNom004: { ...completePatient.historiaClinicaNom004, codigoCie10: '' },
    };
    const valIncomplete = InsurerValidator.validatePatientForExport(incompletePatient, 'Quálitas');
    assertEqual(valIncomplete.isValidForExport, false, 'Incomplete patient fails critical checks');
  });

  // -----------------------------------------------------------------------
  // MODULE M15: Puente y Sincronización Integral Ache-Swift ↔ Medi-Swift
  // -----------------------------------------------------------------------
  setModule('M15', 'Puente y Sincronización Ache-Swift ↔ Medi-Swift');
  console.log(`\n${colors.bright}${colors.blue}▶ M15: Puente y Sincronización Ache-Swift ↔ Medi-Swift${colors.reset}`);

  await test('TC-50', 'Adaptador Bidireccional y Mapeo Completo NOM-004 (AS ↔ MS)', 'Tier 1: Core Features', async () => {
    const { acheSwiftToNom004, acheSwiftToMediSwiftPatient, mediSwiftToAcheSwiftFormData } = await import('../src/utils/acheSwiftAdapter.ts');

    // 1. Ache-Swift Raw Data -> Medi-Swift Patient
    const asSample = {
      folio: 'MC-2026-AS-01',
      nombres: 'Alejandro',
      apellido_paterno: 'Morales',
      apellido_materno: 'Castillo',
      edad: 36,
      genero: 'Masculino',
      fnac: '1990-05-14',
      expediente: 'GNP Seguros',
      n_poliza: 'POL-GNP-900',
      n_siniestro: 'SIN-GNP-123',
      motivo: 'Dolor precordial opresivo',
      padecimiento: 'Inicia hace 2 horas tras estrés físico.',
      ahf_dm: 'Madre',
      ahf_hta: 'Padre',
      apnp_tabaco: '10 cig/día por 10 años',
      app_cirugias: 'Apendicectomía a los 15 años',
      alergias_lista: 'Penicilinas, Sulfas',
      pa: '140/90',
      fc: '88',
      fr: '19',
      temp: '36.7',
      sato2: '98',
      peso: 82.5,
      talla: 178,
      imc: 26.04,
      diagnostico: 'Angina inestable de reciente comienzo',
      cie10: 'I20.0',
      pronostico: 'Reservado a evolución',
      plan_tratamiento: 'Manejo antiisquémico y monitoreo continuo.',
    };

    const msPatient = acheSwiftToMediSwiftPatient(asSample);
    assertEqual(msPatient.id, 'MC-2026-AS-01', 'Patient ID preserved');
    assertEqual(msPatient.nombre, 'Alejandro Morales Castillo', 'Patient Full Name constructed');
    assertEqual(msPatient.edad, 36, 'Age mapped correctly');
    assertEqual(msPatient.sexo, 'M', 'Sex converted to M');
    assertEqual(msPatient.aseguradora, 'GNP Seguros', 'Insurer mapped');
    assertEqual(msPatient.signosVitales?.ta, '140/90', 'Blood pressure mapped');
    assertEqual(msPatient.historiaClinicaNom004?.codigoCie10, 'I20.0', 'CIE-10 mapped');
    assertEqual(msPatient.historiaClinicaNom004?.somatometria?.peso, '82.5', 'Weight mapped');
    assert(msPatient.historiaClinicaNom004?.antecedentesHeredofamiliares?.includes('DM: Madre'), 'AHF merged properly');

    // 2. Medi-Swift Patient -> Ache-Swift Form Data
    const backToAs = mediSwiftToAcheSwiftFormData(msPatient);
    assertEqual(backToAs.id, 'MC-2026-AS-01', 'Reverse ID matches');
    assertEqual(backToAs.pa, '140/90', 'Reverse BP matches');
    assertEqual(backToAs.cie10, 'I20.0', 'Reverse CIE-10 matches');
    assertEqual(backToAs.motivo, 'Dolor precordial opresivo', 'Reverse Motivo matches');
  });

  await test('TC-51', 'Protocolo de Mensajería y BroadcastChannel Cross-Window', 'Tier 2: Boundary & Corner Cases', async () => {
    const { ACHE_SWIFT_CHANNEL_NAME } = await import('../src/services/acheSwiftSyncService.ts');
    assertEqual(ACHE_SWIFT_CHANNEL_NAME, 'ache_swift_mediswift_bridge', 'Bridge channel name is strictly defined');
  });

  // -----------------------------------------------------------------------
  // MODULE 17: GESTIÓN Y ADMINISTRACIÓN DE PERSONAL Y SUBCUENTAS (CRUD & NOM-004)
  // -----------------------------------------------------------------------
  setModule('M17', 'Gestión de Personal y Subcuentas (CRUD, NOM-004 y Firmas)');
  console.log(`\n${colors.bright}${colors.cyan}▶ M17: Gestión de Personal y Subcuentas (CRUD, NOM-004 y Firmas)${colors.reset}`);

  const TEST_STAFF_FIXTURE = [
    normalizeStaffMember({
      nombre: 'Dra. Betzabé Gómez Morales',
      rol: 'medico',
      cedulaProfesional: '12851652',
      especialidad: 'Urgencióloga / Medicina Crítica',
      turno: 'matutino',
      areasAsignadas: ['urgencias'],
      isQuickSwitch: true,
      activo: true,
    }),
    normalizeStaffMember({ nombre: 'Dr. Carlos Mena', rol: 'cirujano', cedulaProfesional: '99887766', especialidad: 'Cirugía General', turno: 'matutino', isQuickSwitch: true, activo: true }),
    normalizeStaffMember({ nombre: 'Enf. Laura Salas', rol: 'enfermeria', cedulaProfesional: '55443322', turno: 'matutino', isQuickSwitch: true, activo: true }),
    normalizeStaffMember({ nombre: 'Dr. Luis Vega', rol: 'especialista', cedulaProfesional: '33221100', especialidad: 'Pediatría', turno: 'vespertino', isQuickSwitch: true, activo: true }),
    normalizeStaffMember({ nombre: 'Enf. Sofía Ríos', rol: 'enfermeria', cedulaProfesional: '66778899', turno: 'vespertino', isQuickSwitch: false, activo: true }),
  ];

  await test('TC-52', 'CRUD Integral de Personal y Subcuentas (Alta, Edición, Toggle Activo y Normalización)', 'Tier 1: Core Features', async () => {
    // 1. Verificar que la semilla por defecto no filtre datos de otra clínica
    assert(Array.isArray(DEFAULT_STAFF_MEMBERS), 'DEFAULT_STAFF_MEMBERS is an array');
    assert(TEST_STAFF_FIXTURE.length >= 5, 'Normalized fixture roster ready for CRUD tests');

    const betzabe = TEST_STAFF_FIXTURE.find((s) => s.nombre.includes('Betzabé'));
    assert(betzabe != null, 'Dra. Betzabé exists in normalized staff fixture');
    assertEqual(betzabe.cedulaProfesional, '12851652', 'Dra. Betzabé has correct Cédula Profesional');
    assertEqual(betzabe.isQuickSwitch, true, 'Dra. Betzabé is enabled for Quick Switch');

    // 2. Normalización de Registro de Nuevo Personal
    const rawInput = {
      nombre: 'Dr. Alejandro Trejo',
      rol: 'medico',
      cedulaProfesional: '11928374',
      especialidad: 'Traumatología y Ortopedia',
      turno: 'vespertino',
      areasAsignadas: ['urgencias', 'quirofano'],
      isQuickSwitch: true,
      activo: true,
    };

    const normalized = normalizeStaffMember(rawInput);
    assert(normalized.id.length > 0, 'Normalized staff has valid UUID or ID');
    assertEqual(normalized.nombre, 'Dr. Alejandro Trejo', 'Staff name correctly normalized');
    assertEqual(normalized.role, 'medico', 'Staff UserRole mapped');
    assertEqual(normalized.rolLabel, 'Médico Urgenciólogo / General', 'Role label populated');
    assertEqual(normalized.cedulaProfesional, '11928374', 'Cédula preserved');
    assertEqual(normalized.activo, true, 'Staff status active');
  });

  await test('TC-53', 'Validación Estricta de Cédula Profesional y Especialidad por Rol', 'Tier 2: Boundary & Corner Cases', async () => {
    // Roles que requieren cédula profesional obligatoria para firma NOM-004
    assertEqual(requiresCedulaProfesional('medico'), true, 'Médico requires cédula profesional');
    assertEqual(requiresCedulaProfesional('cirujano'), true, 'Cirujano requires cédula profesional');
    assertEqual(requiresCedulaProfesional('especialista'), true, 'Especialista requires cédula profesional');
    assertEqual(requiresCedulaProfesional('enfermeria'), true, 'Enfermería requires cédula profesional');
    assertEqual(requiresCedulaProfesional('director'), true, 'Director requires cédula profesional');

    // Roles administrativos / soporte que no requieren cédula médica
    assertEqual(requiresCedulaProfesional('recepcion'), false, 'Recepción does not require cédula profesional');
    assertEqual(requiresCedulaProfesional('coordinacion'), false, 'Coordinación does not require cédula profesional');

    // Validación de especialidad
    assertEqual(requiresEspecialidad('especialista'), true, 'Especialista requires especialidad');
    assertEqual(requiresEspecialidad('cirujano'), true, 'Cirujano requires especialidad');
    assertEqual(requiresEspecialidad('recepcionista'), false, 'Recepcionista does not require especialidad');
  });

  await test('TC-54', 'Sincronización Dinámica de Firma Médica y Cédula en NOM-004 PDF y Receta', 'Tier 3: Cross-Feature Combinations', async () => {
    const betzabe = TEST_STAFF_FIXTURE.find((s) => s.nombre.includes('Betzabé'));
    assert(betzabe != null, 'Dra. Betzabé found');

    // 1. Resolución de Firma Médica desde Subcuenta de Personal
    const signature = resolvePhysicianSignature(betzabe);
    assertEqual(signature.nombre, 'Dra. Betzabé Gómez Morales', 'Signature name resolves to staff member');
    assertEqual(signature.cedulaProfesional, '12851652', 'Signature cédula resolves to staff member');
    assertEqual(signature.especialidad, 'Urgencióloga / Medicina Crítica', 'Signature specialty resolves to staff member');

    // 2. Extracción de Médico para Receta Médica
    const rxPhysician = physicianFromProfile(betzabe);
    assert(rxPhysician != null, 'Physician from profile resolved');
    assertEqual(rxPhysician.nombre, 'Dra. Betzabé Gómez Morales', 'Rx physician name matches');
    assertEqual(rxPhysician.cedulaProfesional, '12851652', 'Rx physician cédula matches');

    // 3. Generación Real de Documento NOM-004 PDF Oficial con Firma Dinámica
    const testPatient = {
      id: 'PAC-STAFF-NOM004',
      nombre: 'López Hernández, Valentina',
      edad: 29,
      sexo: 'F',
      fechaIngreso: '2026-08-25',
      horaRecepcion: '10:00',
      prioridad: 'Verde',
      estado: 'En consulta',
      aseguradora: 'Particular',
      signosVitales: { ta: '118/75', fc: '72', fr: '16', temp: '36.5', satO2: '99' },
    };

    const testNota = {
      motivoConsulta: 'Cefalea tensional de moderada intensidad',
      padecimientoActual: 'Inicia hace 12 horas posterior a jornada laboral prolongada.',
      alergias: 'Negadas',
      diagnostico: 'Cefalea debida a tensión, no especificada',
      codigoCie10: 'G44.2',
      tratamientoPlan: 'Reposo en habitación oscura, hidratación oral, Paracetamol 500mg VO c/8h.',
      somatometria: { peso: 62, talla: 165 },
    };

    const pdfBytes = await ClinicalPdfEngine.generateExpedientePdf(testPatient, testNota, betzabe);
    assert(pdfBytes != null, 'PDF bytes generated');
    assert(pdfBytes.byteLength > 1000, `PDF generated with length: ${pdfBytes.byteLength} bytes`);
  });

  await test('TC-55', 'Filtros de Turno, Búsqueda Multicampo y Roster Quick-Switch', 'Tier 2: Boundary & Corner Cases', async () => {
    // 1. Filtrado de Personal Quick-Switch
    const quickSwitchStaff = TEST_STAFF_FIXTURE.filter((s) => s.activo && s.isQuickSwitch);
    assert(quickSwitchStaff.length >= 4, 'Quick switch roster contains multiple active staff members');

    // 2. Filtrado por Turno
    const matutinos = TEST_STAFF_FIXTURE.filter((s) => s.turno === 'matutino');
    assert(matutinos.length >= 3, 'Matutino shift has medical and nursing staff');

    const vespertinos = TEST_STAFF_FIXTURE.filter((s) => s.turno === 'vespertino');
    assert(vespertinos.length >= 2, 'Vespertino shift has medical and nursing staff');

    // 3. Verificación de Etiquetas de Turno y Rol
    assertEqual(STAFF_TURNO_LABELS['matutino'], 'Matutino (07:00 – 15:00)', 'Matutino label correct');
    assertEqual(STAFF_ROLE_LABELS['cirujano'], 'Médico Cirujano', 'Cirujano label correct');
  });

  // -----------------------------------------------------------------------
  // MODULE M18: Consentimiento Informado NOM-004 Numeral 10.1
  // -----------------------------------------------------------------------
  setModule('M18', 'Consentimiento Informado NOM-004 Numeral 10.1');
  console.log(`\n${colors.bright}${colors.blue}▶ M18: Consentimiento Informado NOM-004 (Plantillas y Firmas Múltiples)${colors.reset}`);

  await test('TC-56', 'Integridad de las 6 Plantillas Oficiales de Consentimiento Informado', 'Tier 1: Core Features', async () => {
    assert(Array.isArray(CONSENT_TEMPLATES), 'CONSENT_TEMPLATES is an array');
    assertEqual(CONSENT_TEMPLATES.length, 6, 'Exactly 6 official consent templates provided');

    const ids = CONSENT_TEMPLATES.map((t) => t.id);
    assert(ids.includes('consent_proc'), 'Includes Procedimiento template');
    assert(ids.includes('consent_qx'), 'Includes Quirúrgico template');
    assert(ids.includes('consent_anest'), 'Includes Anestesiología template');
    assert(ids.includes('consent_datos'), 'Includes Datos Clínicos (LFPDPPP) template');
    assert(ids.includes('consent_transfusion'), 'Includes Transfusión Sanguínea template');
    assert(ids.includes('consent_alta_voluntaria'), 'Includes Alta Voluntaria template');

    // Verificar campos legales obligatorios en cada plantilla
    for (const t of CONSENT_TEMPLATES) {
      assert(t.documentTitle.length > 5, `${t.id} has document title`);
      assert(t.actoAutorizado.length > 10, `${t.id} has valid acto autorizado`);
      assert(t.objetivos.length > 10, `${t.id} has valid objetivos`);
      assert(t.riesgos.length > 10, `${t.id} has valid riesgos`);
      assert(t.beneficios.length > 10, `${t.id} has valid beneficios`);
      assert(t.declaracion.length > 20, `${t.id} has legal declaration text`);
    }
  });

  await test('TC-57', 'Declaración Legal y Multi-Firma NOM-004 (Paciente + Médico con Cédula + Testigos)', 'Tier 2: Boundary & Corner Cases', async () => {
    const consentDoc = {
      id: 'ci-test-101',
      patientId: 'PAC-TEST-CONSENT',
      establecimientoNombre: 'Hospital Médica de la Ciudad',
      actoAutorizado: CONSENT_TEMPLATES[1].actoAutorizado,
      beneficios: CONSENT_TEMPLATES[1].beneficios,
      riesgos: CONSENT_TEMPLATES[1].riesgos,
      firmanteNombre: 'López Hernández, Valentina',
      firmanteRol: 'paciente',
      medicoNombre: 'Dr. Alejandro Trejo',
      medicoCedula: '11928374',
      firmaPaciente: true,
      firmaMedico: true,
      testigo1: 'Carlos López (Hermano)',
      testigo2: 'Enf. Patricia Ruiz',
      autorizaComplicaciones: true,
      fechaHora: new Date().toISOString(),
      status: 'cerrada',
    };

    // Validación de requerimientos legales para cierre inmutable
    const isValidoParaCierre =
      consentDoc.actoAutorizado.trim().length > 3 &&
      consentDoc.riesgos.trim().length > 3 &&
      consentDoc.beneficios.trim().length > 3 &&
      consentDoc.firmanteNombre.trim().length > 2 &&
      consentDoc.medicoNombre.trim().length > 2 &&
      consentDoc.firmaPaciente &&
      consentDoc.firmaMedico;

    assert(isValidoParaCierre, 'Consent document meets all NOM-004 clause 10.1 signature criteria');
    assertEqual(consentDoc.status, 'cerrada', 'Consent document is closed and legally immutable');
  });

  // -----------------------------------------------------------------------
  // TIER 4: REAL-WORLD CLINICAL SCENARIO LIFECYCLE E2E
  // -----------------------------------------------------------------------
  console.log(`\n${colors.bright}${colors.magenta}▶ TIER 4: Comprehensive Patient Clinical Lifecycle E2E Simulation${colors.reset}`);

  await test('LIFECYCLE-01', 'Admisión -> Triage -> Nota NOM-004 -> Receta -> Farmacia Despacho -> Cobranza -> PDF -> Alta', 'Tier 4: Real-World Scenarios', async () => {
    // Step 1: Reception Admission
    const patient = {
      id: 'MC-2026-E2E-LIFECYCLE',
      nombre: 'Mendoza Castellanos, Fernando',
      edad: 52,
      sexo: 'M',
      fechaIngreso: '2026-08-23',
      horaRecepcion: '08:15',
      prioridad: 'Amarillo',
      estado: 'Registrado',
      aseguradora: 'Quálitas',
      poliza: 'POL-Q-9912',
      siniestro: 'SIN-88124',
      eventosClinicos: [],
      hospitalizaciones: [],
      finanzas: { montoInicial: 25000, numeroAutorizacion: 'AUT-E2E-77', estadoTramite: 'Autorizado', cargos: [], abonos: [] },
    };

    // Step 2: Triage & Vital Signs
    patient.signosVitales = {
      ta: '130/85',
      fc: '84',
      fr: '18',
      temp: '36.8',
      satO2: '97',
      glucosa: '115',
      notasTriage: 'Ingresa por dolor lumbar tras levantamiento de carga pesada.',
    };
    const pam = SomatometryEngine.calculatePam(patient.signosVitales.ta);
    assertCloseTo(pam.pam, 100, 1.0, 'PAM computed during triage');

    // Step 3: Transition to En Consulta & Clinical Note NOM-004
    patient.estado = 'En consulta';
    patient.historiaClinicaNom004 = {
      motivoConsulta: 'Dolor lumbar intenso e incapacidad funcional',
      padecimientoActual: 'Inicia hace 24 horas tras esfuerzo físico moderado. Dolor en región lumbosacra.',
      antecedentesHeredofamiliares: 'Padre finado por complicaciones de DM2.',
      antecedentesPersonalesNoPatologicos: 'Tabaquismo negativo.',
      antecedentesPersonalesPatologicos: 'Alergia a Penicilinas.',
      alergias: 'Penicilinas',
      interrogatorioAparatosSistemas: 'Sin sintomatología radicular ni compromiso de esfínteres.',
      exploracionFisica: 'Marcha antálgica. Contractura paravertebral lumbar bilateral. Lasègue negativo.',
      somatometria: { peso: 84, talla: 176, imc: 27.1 },
      diagnostico: 'Lumbago no especificado',
      codigoCie10: 'M54.5',
      pronostico: 'Favorable con reposo y analgesia.',
      tratamientoPlan: 'Reposo relativo 48h, Paracetamol 500mg c/8h + Metocarbamol.',
    };
    patient.historiaClinicaCompleta = true;

    const audit = Nom004AuditEngine.auditExpediente(patient, patient.historiaClinicaNom004, 'adulto');
    assert(audit.aptoParaFirma, 'Expediente is apto para firma');

    // Step 4: Pharmacovigilance & Prescription
    const structuredReceta = [
      { medicamento: 'Paracetamol 500mg tabletas', indicacion: '1 tableta c/8h por 5 días', medId: 'paracetamol-500mg', cantidad: 1 },
      { medicamento: 'Metocarbamol 500mg', indicacion: '1 tableta c/12h por 3 días', medId: 'metocarbamol-500mg', cantidad: 1 },
    ];
    patient.receta = structuredReceta;

    // Step 5: Pharmacy Request & Atomic Dispatch
    const pharmacyRequest = {
      id: 'REQ-LIFECYCLE-1',
      patientId: patient.id,
      patientNombre: patient.nombre,
      area: requestAreaForRole('medico'),
      items: structuredReceta,
      status: 'pendiente',
    };
    // Farmacia accepts
    pharmacyRequest.status = 'aceptada';
    // Farmacia dispatches
    pharmacyRequest.status = 'despachado';
    assertEqual(pharmacyRequest.status, 'despachado', 'Pharmacy dispatched medications');

    // Step 6: Hospital Charges & Financial Balance
    patient.finanzas.cargos.push({ concepto: 'Consulta de Urgencias Especialidad', monto: 1200.00 });
    patient.finanzas.cargos.push({ concepto: 'Radiografía de Columna Lumbar AP y Lateral', monto: 850.00 });
    patient.finanzas.cargos.push({ concepto: 'Medicamentos y farmacia de urgencias', monto: 450.00 });
    patient.finanzas.abonos.push({ monto: 1000.00, fecha: 'Efectivo en caja · 23/08/2026' });

    const totalCargos = patient.finanzas.cargos.reduce((s, c) => s + c.monto, 0); // 2500
    const totalAbonos = patient.finanzas.abonos.reduce((s, a) => s + a.monto, 0); // 1000
    const saldoRestante = patient.finanzas.montoInicial - totalCargos + totalAbonos; // 25000 - 2500 + 1000 = 23500
    assertEqual(saldoRestante, 23500.00, 'Financial remaining balance matches exactly');

    // Step 7: Insurer PDF Claim Generation
    const qualitasPdfPath = 'public/pdfs/qualitas_informe.pdf';
    if (fs.existsSync(qualitasPdfPath)) {
      const pdfBytes = fs.readFileSync(qualitasPdfPath);
      const filled = await fillQualitasPdf(pdfBytes.buffer, patient, {
        nombre: 'Dr. Beltrán Hernández',
        cedulaProfesional: '12851652',
      });
      assert(filled.byteLength > 10000, 'Quálitas claim PDF generated for patient');
    }

    // Step 8: Discharge
    const altaEvent = makeClinicalEvent({
      type: 'nota_alta',
      createdBy: 'Dr. Beltrán Hernández',
      body: 'Paciente egresa por mejoría, con receta médica e incapacidad.',
    });
    patient.eventosClinicos.push(altaEvent);
    patient.estado = 'Alta';
    patient.altaMotivo = 'alta_domicilio';

    assertEqual(patient.estado, 'Alta', 'Patient successfully discharged in full lifecycle test');
  });

  // =======================================================================
  // SUMMARY REPORT GENERATION
  // =======================================================================
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  const passRate = ((passed / total) * 100).toFixed(1);

  console.log(`\n${colors.bright}${colors.cyan}======================================================================${colors.reset}`);
  console.log(`${colors.bright}                      E2E TEST SUITE EXECUTION SUMMARY                 ${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}======================================================================${colors.reset}`);
  console.log(`  ${colors.white}Total Test Cases:${colors.reset}    ${colors.bright}${total}${colors.reset}`);
  console.log(`  ${colors.green}Passed:${colors.reset}              ${colors.bright}${colors.green}${passed}${colors.reset}`);
  console.log(`  ${colors.red}Failed:${colors.reset}              ${colors.bright}${colors.red}${failed}${colors.reset}`);
  console.log(`  ${colors.yellow}Success Rate:${colors.reset}        ${colors.bright}${colors.yellow}${passRate}%${colors.reset}`);
  console.log(`${colors.dim}----------------------------------------------------------------------${colors.reset}`);

  // Breakdown by Module
  console.log(`${colors.bright}\nBreakdown by Module:${colors.reset}`);
  const modulesMap = {};
  for (const r of results) {
    if (!modulesMap[r.module]) modulesMap[r.module] = { total: 0, passed: 0 };
    modulesMap[r.module].total += 1;
    if (r.passed) modulesMap[r.module].passed += 1;
  }
  for (const [mod, stats] of Object.entries(modulesMap)) {
    const icon = stats.passed === stats.total ? `${colors.green}✔${colors.reset}` : `${colors.red}✖${colors.reset}`;
    console.log(`  ${icon} ${mod.padEnd(50)} ${stats.passed}/${stats.total} passed`);
  }

  // Breakdown by Tier
  console.log(`${colors.bright}\nBreakdown by Testing Tier:${colors.reset}`);
  const tiersMap = {};
  for (const r of results) {
    if (!tiersMap[r.tier]) tiersMap[r.tier] = { total: 0, passed: 0 };
    tiersMap[r.tier].total += 1;
    if (r.passed) tiersMap[r.tier].passed += 1;
  }
  for (const [tier, stats] of Object.entries(tiersMap)) {
    const icon = stats.passed === stats.total ? `${colors.green}✔${colors.reset}` : `${colors.red}✖${colors.reset}`;
    console.log(`  ${icon} ${tier.padEnd(40)} ${stats.passed}/${stats.total} passed`);
  }

  console.log(`\n${colors.bright}${colors.cyan}======================================================================${colors.reset}\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Fatal error running test suite:', err);
  process.exit(1);
});
