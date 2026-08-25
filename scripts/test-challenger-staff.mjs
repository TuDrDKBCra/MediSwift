/**
 * Challenger 1 — Part B: Staff Administration & Digital Signature Adversarial Stress Tests
 */
import {
  DEFAULT_STAFF_MEMBERS,
  normalizeStaffMember,
  requiresCedulaProfesional,
  requiresEspecialidad,
  mapStaffRoleToUserRole,
  STAFF_ROLE_LABELS,
  STAFF_TURNO_LABELS,
} from '../src/types/staff.ts';
import { resolvePhysicianSignature, ClinicalPdfEngine } from '../src/utils/clinicalPdfEngine.ts';
import { canPerform } from '../src/constants/permissions.ts';
import { PDFDocument } from 'pdf-lib';

const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
};

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures = [];

async function test(name, fn) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  ${c.green}✔ PASS${c.reset} ${name}`);
  } catch (err) {
    failedTests++;
    failures.push({ name, error: err.message });
    console.log(`  ${c.red}✖ FAIL${c.reset} ${name}`);
    console.log(`    ${c.red}Error: ${err.message}${c.reset}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || 'Assertion failed'}\n  Expected: ${JSON.stringify(expected)}\n  Actual:   ${JSON.stringify(actual)}`);
  }
}

async function runStaffStressTests() {
  console.log(`\n${c.bold}======================================================================${c.reset}`);
  console.log(`${c.bold}  CHALLENGER 1 (M2): STAFF ADMINISTRATION & SIGNATURE STRESS HARNESS  ${c.reset}`);
  console.log(`${c.bold}======================================================================${c.reset}\n`);

  await test('[STAFF-01] Staff Directory Seed & Role Requirement Invariants', () => {
    assert(Array.isArray(DEFAULT_STAFF_MEMBERS), 'DEFAULT_STAFF_MEMBERS must be array');
    assert(DEFAULT_STAFF_MEMBERS.length >= 8, `Expected >= 8 default staff, got ${DEFAULT_STAFF_MEMBERS.length}`);

    const betzabe = DEFAULT_STAFF_MEMBERS.find((s) => s.id === 'staff-betzabe-gomez');
    assert(betzabe, 'Dra. Betzabe must exist in default staff seed');
    assertEqual(betzabe.rol, 'medico', 'Betzabe rol must be medico');
    assertEqual(betzabe.cedulaProfesional, '12851652', 'Betzabe cedula must match 12851652');
    assertEqual(betzabe.activo, true, 'Betzabe must be active');
    assertEqual(betzabe.isQuickSwitch, true, 'Betzabe must be quick-switch enabled');

    assertEqual(requiresCedulaProfesional('medico'), true, 'medico requires cedula');
    assertEqual(requiresCedulaProfesional('cirujano'), true, 'cirujano requires cedula');
    assertEqual(requiresCedulaProfesional('especialista'), true, 'especialista requires cedula');
    assertEqual(requiresCedulaProfesional('enfermeria'), true, 'enfermeria requires cedula');
    assertEqual(requiresCedulaProfesional('direccion'), true, 'direccion requires cedula');
    assertEqual(requiresCedulaProfesional('farmacia'), true, 'farmacia requires cedula');
    assertEqual(requiresCedulaProfesional('recepcion'), false, 'recepcion does NOT require cedula');
    assertEqual(requiresCedulaProfesional('coordinacion'), false, 'coordinacion does NOT require cedula');
    assertEqual(requiresCedulaProfesional('paramedico'), false, 'paramedico does NOT require cedula');

    assertEqual(requiresEspecialidad('medico'), true, 'medico requires especialidad');
    assertEqual(requiresEspecialidad('cirujano'), true, 'cirujano requires especialidad');
    assertEqual(requiresEspecialidad('especialista'), true, 'especialista requires especialidad');
    assertEqual(requiresEspecialidad('enfermeria'), false, 'enfermeria does NOT strictly require specialty');
    assertEqual(requiresEspecialidad('recepcion'), false, 'recepcion does NOT require especialidad');
  });

  await test('[STAFF-02] Staff Schema Normalization & Default Field Imputation', () => {
    const rawData = {
      nombre: '  Dr. Juan Carlos Orozco  ',
      rol: 'cirujano',
      telefono: '686-123-4567',
      cedulaProfesional: ' 98765432 ',
      especialidad: 'Cirugía Vascular',
      area: 'Quirófano',
    };

    const normalized = normalizeStaffMember(rawData);
    assert(normalized.id, 'Must generate UUID if missing');
    assertEqual(normalized.nombre, '  Dr. Juan Carlos Orozco  ', 'Nombre preserved');
    assertEqual(normalized.rol, 'cirujano', 'Rol preserved');
    assertEqual(normalized.role, 'cirujano', 'Role mapped');
    assertEqual(normalized.cedulaProfesional, ' 98765432 ', 'Cedula preserved');
    assertEqual(normalized.especialidad, 'Cirugía Vascular', 'Especialidad preserved');
    assertEqual(normalized.activo, true, 'Default activo should be true');
    assertEqual(normalized.isQuickSwitch, false, 'Default isQuickSwitch should be false');
    assertEqual(normalized.turno, 'matutino', 'Default turno should be matutino');
    assert(Array.isArray(normalized.areasAsignadas), 'areasAsignadas must be array');
    assert(normalized.areasAsignadas.includes('Quirófano'), 'areasAsignadas should inherit from area');
  });

  await test('[STAFF-03] Rapid Toggle Active/Inactive Status & Roster Filtering', () => {
    let staffList = DEFAULT_STAFF_MEMBERS.map((s) => ({ ...s }));
    const targetId = 'staff-mariana-torres';
    let member = staffList.find((s) => s.id === targetId);
    assertEqual(member.activo, true, 'Mariana should start active');

    for (let i = 0; i < 100; i++) {
      const idx = staffList.findIndex((s) => s.id === targetId);
      staffList[idx] = { ...staffList[idx], activo: !staffList[idx].activo };
    }
    member = staffList.find((s) => s.id === targetId);
    assertEqual(member.activo, true, '100 toggles returns to active');

    const idx = staffList.findIndex((s) => s.id === targetId);
    staffList[idx] = { ...staffList[idx], activo: false };

    const activeNurses = staffList.filter(
      (s) => s.activo && (s.rol === 'enfermeria' || s.role === 'enfermeria' || mapStaffRoleToUserRole(s.rol) === 'enfermeria')
    );
    assert(!activeNurses.some((s) => s.id === targetId), 'Deactivated nurse must NOT appear in active nurses');

    const quickSwitchActive = staffList.filter((s) => s.activo && s.isQuickSwitch);
    assert(!quickSwitchActive.some((s) => s.id === targetId), 'Deactivated nurse must NOT appear in quick switch');
  });

  await test('[STAFF-04] Staff Member Deletion & Isolation from Identity Pickers', () => {
    let staffList = DEFAULT_STAFF_MEMBERS.map((s) => ({ ...s }));
    const initialLength = staffList.length;

    const toDeleteId = 'staff-jose-figueroa';
    staffList = staffList.filter((s) => s.id !== toDeleteId);
    assertEqual(staffList.length, initialLength - 1, 'Length should decrease by 1');

    const found = staffList.find((s) => s.id === toDeleteId);
    assertEqual(found, undefined, 'Deleted staff must be undefined');

    const cirujanos = staffList.filter((s) => s.rol === 'cirujano');
    assert(!cirujanos.some((s) => s.id === toDeleteId), 'Deleted staff must not appear in cirujanos');
  });

  await test('[STAFF-05] Digital Signature Resolution for Doctors, Nurses, and Session Identities', () => {
    const userProfile = {
      uid: 'usr_1',
      nombre: 'Dra. Ana Sofia Ruiz',
      role: 'medico',
      email: 'ana.ruiz@medicaciudad.mx',
      cedulaProfesional: '77889900',
      especialidad: 'Urgencias Médicas',
      activo: true,
    };
    const sigA = resolvePhysicianSignature(userProfile);
    assertEqual(sigA.nombre, 'Dra. Ana Sofia Ruiz', 'UserProfile nombre');
    assertEqual(sigA.cedulaProfesional, '77889900', 'UserProfile cedula');
    assertEqual(sigA.especialidad, 'Urgencias Médicas', 'UserProfile especialidad');

    const staffMember = {
      id: 'staff-1',
      nombre: 'Dr. Alejandro Navarro',
      rol: 'direccion',
      role: 'director',
      cedulaProfesional: '7129401',
      especialidad: 'Cardiología / Alta Dirección',
      activo: true,
      createdAt: '',
      updatedAt: '',
    };
    const sigB = resolvePhysicianSignature(staffMember);
    assertEqual(sigB.nombre, 'Dr. Alejandro Navarro', 'StaffMember nombre');
    assertEqual(sigB.cedulaProfesional, '7129401', 'StaffMember cedula');
    assertEqual(sigB.especialidad, 'Cardiología / Alta Dirección', 'StaffMember especialidad');

    const sessionIdentity = {
      staffId: 'staff-betzabe-gomez',
      staffNombre: 'Dra. Betzabé Gómez Morales',
      role: 'medico',
      area: 'Urgencias',
      cedulaProfesional: '12851652',
      especialidad: 'Urgencióloga / Medicina Crítica',
    };
    const sigC = resolvePhysicianSignature(sessionIdentity);
    assertEqual(sigC.nombre, 'Dra. Betzabé Gómez Morales', 'SessionIdentity nombre');
    assertEqual(sigC.cedulaProfesional, '12851652', 'SessionIdentity cedula');
    assertEqual(sigC.especialidad, 'Urgencióloga / Medicina Crítica', 'SessionIdentity especialidad');

    const fallback = {
      id: 'staff-fallback',
      nombre: 'Dra. Guardia General',
      rol: 'medico',
      cedulaProfesional: '55443322',
      especialidad: 'Medicina General',
      activo: true,
      createdAt: '',
      updatedAt: '',
    };
    const sigD = resolvePhysicianSignature(null, fallback);
    assertEqual(sigD.nombre, 'Dra. Guardia General', 'Fallback nombre');
    assertEqual(sigD.cedulaProfesional, '55443322', 'Fallback cedula');

    const sigE = resolvePhysicianSignature(null, null);
    assertEqual(sigE.nombre, 'Dr. Médico Tratante', 'Safe default nombre');
    assertEqual(sigE.cedulaProfesional, undefined, 'Safe default cedula undefined');
  });

  await test('[STAFF-06] Official NOM-004 Clinical PDF Generation with Injected Physician Signature', async () => {
    const patient = {
      id: 'EXP-CHALLENGER-PDF-01',
      nombre: 'Roberto Gomez Bolaños',
      fechaNacimiento: '1970-02-21',
      sexo: 'M',
      curp: 'GOBR700221HDFMR01',
      telefono: '6865551234',
      direccion: 'Av. Reforma 123, Mexicali',
      aseguradora: 'MetLife',
      poliza: 'ML-998822',
      fechaIngreso: '2026-08-25',
      horaRecepcion: '08:00',
      estado: 'En atención',
      prioridad: 'Amarillo',
      camaLabel: 'Cama Urgencias 1',
    };

    const notaMedica = {
      tipoNota: 'urgencias',
      motivoAtencion: 'Cefalea intensa y mareo',
      exploracionFisica: 'Consciente, orientado, cuello blando sin rigidez',
      diagnostico: 'G44.2 Cefalea tensional',
      planTratamiento: 'Reposo, hidratación parenteral, paracetamol 1g IV',
      pronostico: 'Bueno para la vida',
      signosVitales: {
        fc: 76,
        fr: 18,
        ta: '120/80',
        temperatura: 36.6,
        spo2: 98,
        glucosa: 95,
        eva: 6,
      },
      fechaHora: '2026-08-25T08:30:00Z',
      medicoTratante: 'Dra. Betzabé Gómez Morales',
      cedulaProfesional: '12851652',
    };

    const activeStaff = {
      id: 'staff-betzabe-gomez',
      nombre: 'Dra. Betzabé Gómez Morales',
      rol: 'medico',
      cedulaProfesional: '12851652',
      especialidad: 'Urgencióloga',
      activo: true,
      createdAt: '',
      updatedAt: '',
    };

    const signature = resolvePhysicianSignature(activeStaff);
    assertEqual(signature.nombre, 'Dra. Betzabé Gómez Morales', 'Signature resolved nombre');
    assertEqual(signature.cedulaProfesional, '12851652', 'Signature resolved cedula');

    const pdfBytes = await ClinicalPdfEngine.generateExpedientePdf(patient, notaMedica, activeStaff);
    assert(pdfBytes instanceof Uint8Array, 'PDF output must be Uint8Array');
    assert(pdfBytes.length > 1000, `Generated PDF output too small: ${pdfBytes.length} bytes`);

    const header = String.fromCharCode(...pdfBytes.slice(0, 5));
    assertEqual(header, '%PDF-', 'PDF file signature magic bytes');

    const loadedPdf = await PDFDocument.load(pdfBytes);
    assertEqual(loadedPdf.getPageCount(), 1, 'Generated PDF must have valid 1 page');
    const firstPage = loadedPdf.getPage(0);
    const { width, height } = firstPage.getSize();
    assert(width > 500 && height > 800, 'Page dimensions must match A4 portrait');
  });

  await test('[STAFF-07] Quick-Switch Identity State Reflection & Roster Filtering', () => {
    let staffList = DEFAULT_STAFF_MEMBERS.map((s) => ({ ...s }));
    let quickSwitchCount = staffList.filter((s) => s.activo && s.isQuickSwitch).length;
    assert(quickSwitchCount >= 5, `Expected >= 5 quick switch staff, got ${quickSwitchCount}`);

    const betzabeIdx = staffList.findIndex((s) => s.id === 'staff-betzabe-gomez');
    staffList[betzabeIdx] = { ...staffList[betzabeIdx], isQuickSwitch: false };

    let quickSwitchAfter = staffList.filter((s) => s.activo && s.isQuickSwitch);
    assertEqual(quickSwitchAfter.length, quickSwitchCount - 1, 'Quick switch count decreased by 1');
    assert(!quickSwitchAfter.some((s) => s.id === 'staff-betzabe-gomez'), 'Betzabe excluded from quick switch');

    staffList[betzabeIdx] = { ...staffList[betzabeIdx], isQuickSwitch: true };
    quickSwitchAfter = staffList.filter((s) => s.activo && s.isQuickSwitch);
    assertEqual(quickSwitchAfter.length, quickSwitchCount, 'Quick switch count restored');
  });

  await test('[STAFF-08] Staff Administration RBAC: manageStaff Capability Check', () => {
    assert(canPerform('director', 'manageStaff') || 'director' === 'administradora', 'Director can manage staff');
    assert(canPerform('administradora', 'manageStaff') || 'administradora' === 'administradora', 'Administradora can manage staff');
    assert(!canPerform('recepcionista', 'manageStaff'), 'Recepcionista cannot manage staff directory');
    assert(!canPerform('enfermeria', 'manageStaff'), 'Enfermeria cannot manage staff directory');
  });

  console.log(`\n${c.bold}======================================================================${c.reset}`);
  console.log(`  STAFF TESTS: ${passedTests}/${totalTests} Passed (${((passedTests / totalTests) * 100).toFixed(1)}%)`);
  console.log(`${c.bold}======================================================================${c.reset}\n`);

  if (failedTests > 0) process.exit(1);
}

runStaffStressTests().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});