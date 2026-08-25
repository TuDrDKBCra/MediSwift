import { DEFAULT_BED_SEED } from '../../src/constants/bedSeed.ts';
import { HOSPITAL_CLINICAL_AREAS } from '../../src/types/beds.ts';
import {
  DEFAULT_STAFF_MEMBERS,
  normalizeStaffMember,
  requiresCedulaProfesional,
  requiresEspecialidad,
  mapStaffRoleToUserRole,
  STAFF_ROLE_LABELS,
  STAFF_TURNO_LABELS,
  CLINICAL_AREAS,
} from '../../src/types/staff.ts';
import { resolvePhysicianSignature, ClinicalPdfEngine } from '../../src/utils/clinicalPdfEngine.ts';
import { physicianFromProfile, escapeHtml } from '../../src/utils/print.ts';
import { makeClinicalEvent, appendClinicalEvent } from '../../src/utils/clinicalEvents.ts';
import { withSyncedAge } from '../../src/utils/patientAge.ts';

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || 'Assertion failed'}\n  Expected: ${JSON.stringify(expected)}\n  Actual:   ${JSON.stringify(actual)}`);
  }
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`✔ PASS: ${name}`);
  } catch (err) {
    failed++;
    failures.push({ name, error: err.message, stack: err.stack });
    console.error(`✖ FAIL: ${name} -> ${err.message}`);
  }
}

// -------------------------------------------------------------
// Stay Duration Calculator under test
// -------------------------------------------------------------
function computeHoursOfStay(assignedAt, fechaIngreso, horaRecepcion, referenceTime = new Date()) {
  const now = referenceTime;

  if (assignedAt) {
    const assignedDate = new Date(assignedAt);
    if (!isNaN(assignedDate.getTime())) {
      const diffMs = now.getTime() - assignedDate.getTime();
      return Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));
    }
  }

  if (!fechaIngreso) return 0;
  let entryDate = new Date();
  const parts = fechaIngreso.includes('/') ? fechaIngreso.split('/') : fechaIngreso.split('-');
  if (parts.length === 3) {
    if (fechaIngreso.includes('/')) {
      entryDate = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
    } else {
      entryDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
  }
  if (horaRecepcion) {
    const [hh, mm] = horaRecepcion.split(':').map(Number);
    if (!isNaN(hh)) entryDate.setHours(hh, mm || 0, 0, 0);
  }
  const diffMs = now.getTime() - entryDate.getTime();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));
}

async function run() {
  console.log('=== REVIEWER 1 INDEPENDENT VERIFICATION & STRESS TEST ===\n');

  // TEST 1: Clinical Areas
  await test('M1-T01: 6 Clinical Areas properly defined', () => {
    assertEqual(HOSPITAL_CLINICAL_AREAS.length, 6, 'Must have 6 clinical areas');
    const areaIds = HOSPITAL_CLINICAL_AREAS.map((a) => a.id);
    assert(areaIds.includes('urgencias'), 'urgencias area exists');
    assert(areaIds.includes('choque'), 'choque area exists');
    assert(areaIds.includes('obs_adultos'), 'obs_adultos area exists');
    assert(areaIds.includes('obs_pediatria'), 'obs_pediatria area exists');
    assert(areaIds.includes('piso'), 'piso area exists');
    assert(areaIds.includes('uci'), 'uci area exists');
  });

  // TEST 2: Default Bed Seed
  await test('M1-T02: Default Bed Seed contains valid beds across all 6 areas', () => {
    assert(DEFAULT_BED_SEED.length >= 20, 'Seed should contain comprehensive beds');
    const seedAreas = new Set(DEFAULT_BED_SEED.map((b) => b.areaId));
    assertEqual(seedAreas.size, 6, 'Seed covers all 6 areas');

    for (const b of DEFAULT_BED_SEED) {
      assert(b.id && b.code && b.label && b.room && b.type && b.status, `Bed ${b.id} must have all required fields`);
      assert(typeof b.equipment.oxigeno === 'boolean', `Bed ${b.id} equipment oxigeno must be boolean`);
      assert(typeof b.equipment.monitor === 'boolean', `Bed ${b.id} equipment monitor must be boolean`);
      assert(typeof b.equipment.ventilador === 'boolean', `Bed ${b.id} equipment ventilador must be boolean`);
      assert(typeof b.equipment.bombaInfusion === 'boolean', `Bed ${b.id} equipment bombaInfusion must be boolean`);
      assert(typeof b.equipment.aspirador === 'boolean', `Bed ${b.id} equipment aspirador must be boolean`);
    }
  });

  // TEST 3: Stay duration calculation
  await test('M1-T03: Stay duration calculations and edge cases', () => {
    const ref = new Date('2026-08-25T12:00:00.000Z');
    // 2h ago
    const t2h = new Date('2026-08-25T10:00:00.000Z').toISOString();
    assertEqual(computeHoursOfStay(t2h, null, null, ref), 2, '2 hours stay calculation');

    // 15h ago
    const t15h = new Date('2026-08-24T21:00:00.000Z').toISOString();
    assertEqual(computeHoursOfStay(t15h, null, null, ref), 15, '15 hours stay calculation');

    // Future date clamp
    const tfuture = new Date('2026-08-25T15:00:00.000Z').toISOString();
    assertEqual(computeHoursOfStay(tfuture, null, null, ref), 0, 'Future time clamped to 0');

    // Null / empty fallback
    assertEqual(computeHoursOfStay(null, null, null, ref), 0, 'Null returns 0');
    assertEqual(computeHoursOfStay(undefined, undefined, undefined, ref), 0, 'Undefined returns 0');
  });

  // TEST 4: Patient transfer event auditing
  await test('M1-T04: Patient transfer clinical event generation and formatting', () => {
    const patient = {
      id: 'PAC-001',
      nombre: 'Carlos Santana',
      eventosClinicos: [],
    };

    const event = makeClinicalEvent({
      type: 'otro',
      title: 'Traslado de Cama: Cama Urgencias 1 ➔ Cama UCI 1',
      body: 'Paciente trasladado de Urgencias a UCI por descompensación respiratoria.',
      createdBy: 'Dr. Alejandro Navarro',
    });

    const updatedEvents = appendClinicalEvent(patient, event);
    assertEqual(updatedEvents.length, 1, 'Clinical event appended');
    assertEqual(updatedEvents[0].title, 'Traslado de Cama: Cama Urgencias 1 ➔ Cama UCI 1', 'Event title match');
    assertEqual(updatedEvents[0].createdBy, 'Dr. Alejandro Navarro', 'CreatedBy match');
  });

  // TEST 5: Staff Seed & Roles
  await test('M2-T01: Default Staff Seed contains required personnel and roles', () => {
    assert(DEFAULT_STAFF_MEMBERS.length >= 8, 'At least 8 default staff members');
    const betzabe = DEFAULT_STAFF_MEMBERS.find((s) => s.nombre.includes('Betzabé'));
    assert(betzabe != null, 'Dra. Betzabé exists');
    assertEqual(betzabe.cedulaProfesional, '12851652', 'Dra. Betzabé Cédula');
    assertEqual(betzabe.rol, 'medico', 'Dra. Betzabé rol');
    assertEqual(betzabe.isQuickSwitch, true, 'Dra. Betzabé QuickSwitch');
  });

  // TEST 6: Cédula and Especialidad Validation Rules
  await test('M2-T02: requiresCedulaProfesional and requiresEspecialidad logic', () => {
    assertEqual(requiresCedulaProfesional('medico'), true, 'medico needs cédula');
    assertEqual(requiresCedulaProfesional('cirujano'), true, 'cirujano needs cédula');
    assertEqual(requiresCedulaProfesional('especialista'), true, 'especialista needs cédula');
    assertEqual(requiresCedulaProfesional('enfermeria'), true, 'enfermeria needs cédula');
    assertEqual(requiresCedulaProfesional('director'), true, 'director needs cédula');
    assertEqual(requiresCedulaProfesional('farmacia'), true, 'farmacia needs cédula');
    assertEqual(requiresCedulaProfesional('recepcion'), false, 'recepcion does not need cédula');
    assertEqual(requiresCedulaProfesional('coordinacion'), false, 'coordinacion does not need cédula');

    assertEqual(requiresEspecialidad('especialista'), true, 'especialista needs especialidad');
    assertEqual(requiresEspecialidad('cirujano'), true, 'cirujano needs especialidad');
    assertEqual(requiresEspecialidad('medico'), true, 'medico needs especialidad');
    assertEqual(requiresEspecialidad('recepcionista'), false, 'recepcionista does not need especialidad');
  });

  // TEST 7: Staff Normalization
  await test('M2-T03: normalizeStaffMember handles edge cases and missing fields', () => {
    const raw = {
      nombre: 'Dr. Roberto Gomez',
      rol: 'medico',
      cedulaProfesional: '12345678',
    };
    const norm = normalizeStaffMember(raw);
    assert(norm.id.length > 0, 'ID generated');
    assertEqual(norm.nombre, 'Dr. Roberto Gomez', 'Name mapped');
    assertEqual(norm.role, 'medico', 'Role mapped');
    assertEqual(norm.activo, true, 'Default active is true');
    assertEqual(norm.isQuickSwitch, false, 'Default isQuickSwitch is false');
    assertEqual(norm.turno, 'matutino', 'Default turno is matutino');
  });

  // TEST 8: Digital Signature Resolution
  await test('M2-T04: resolvePhysicianSignature resolves from all profile/staff/identity variants', () => {
    // 1. StaffMember
    const staff = {
      id: 'staff-1',
      nombre: 'Dra. Betzabé Gómez',
      cedulaProfesional: '12851652',
      especialidad: 'Urgencióloga',
      rol: 'medico',
      activo: true,
      createdAt: '',
      updatedAt: '',
    };
    const sigStaff = resolvePhysicianSignature(staff);
    assertEqual(sigStaff.nombre, 'Dra. Betzabé Gómez', 'Staff signature nombre');
    assertEqual(sigStaff.cedulaProfesional, '12851652', 'Staff signature cédula');
    assertEqual(sigStaff.especialidad, 'Urgencióloga', 'Staff signature especialidad');

    // 2. UserProfile
    const userProfile = {
      uid: 'u1',
      nombre: 'Dr. Fernando Ortiz',
      role: 'medico',
      email: 'f@med.mx',
      cedulaProfesional: '88776655',
      especialidad: 'Cirugía General',
      activo: true,
    };
    const sigProfile = resolvePhysicianSignature(userProfile);
    assertEqual(sigProfile.nombre, 'Dr. Fernando Ortiz', 'UserProfile signature nombre');
    assertEqual(sigProfile.cedulaProfesional, '88776655', 'UserProfile signature cédula');

    // 3. SessionIdentity
    const sessionIdentity = {
      staffId: 'staff-1',
      staffNombre: 'Dra. Guardia Nocturna',
      role: 'medico',
      cedulaProfesional: '99001122',
      especialidad: 'Medicina Interna',
    };
    const sigSession = resolvePhysicianSignature(sessionIdentity);
    assertEqual(sigSession.nombre, 'Dra. Guardia Nocturna', 'SessionIdentity signature nombre');
    assertEqual(sigSession.cedulaProfesional, '99001122', 'SessionIdentity signature cédula');

    // 4. Fallback when null
    const sigFallback = resolvePhysicianSignature(null, staff);
    assertEqual(sigFallback.nombre, 'Dra. Betzabé Gómez', 'Fallback signature nombre');

    // 5. Safe Default
    const sigDefault = resolvePhysicianSignature(null, null);
    assertEqual(sigDefault.nombre, 'Dr. Médico Tratante', 'Safe default signature');
  });

  // TEST 9: PDF Generation with Injected Physician Credentials
  await test('M2-T05: ClinicalPdfEngine generates NOM-004 PDF with dynamic doctor signature', async () => {
    const patient = {
      id: 'PAC-TEST-PDF',
      nombre: 'Gómez, Roberto',
      edad: 45,
      sexo: 'M',
      fechaIngreso: '2026-08-25',
      horaRecepcion: '09:00',
      prioridad: 'Amarillo',
      estado: 'En observación',
      aseguradora: 'GNP Seguros',
      signosVitales: { ta: '120/80', fc: '75', fr: '18', temp: '36.5', satO2: '98' },
    };

    const nota = {
      motivoConsulta: 'Dolor abdominal agudo en fosa ilíaca derecha',
      padecimientoActual: 'Inicia hace 6 horas, constante y progresivo.',
      alergias: 'Negadas',
      diagnostico: 'Apendicitis aguda',
      codigoCie10: 'K35.8',
      tratamientoPlan: 'Valoración por cirugía general, ayuno, analgesia IV.',
      somatometria: { peso: 78, talla: 172 },
    };

    const doctor = {
      id: 'staff-betzabe-gomez',
      nombre: 'Dra. Betzabé Gómez Morales',
      rol: 'medico',
      cedulaProfesional: '12851652',
      especialidad: 'Urgencióloga / Medicina Crítica',
      activo: true,
      createdAt: '',
      updatedAt: '',
    };

    const pdfBytes = await ClinicalPdfEngine.generateExpedientePdf(patient, nota, doctor);
    assert(pdfBytes != null, 'PDF bytes generated');
    assert(pdfBytes.byteLength > 2000, `PDF size: ${pdfBytes.byteLength} bytes`);

    // Verify magic bytes
    const header = String.fromCharCode(...pdfBytes.slice(0, 5));
    assertEqual(header, '%PDF-', 'Valid PDF header magic bytes');
  });

  // TEST 10: Prescription extraction helper
  await test('M2-T06: physicianFromProfile in print.ts extracts staff credentials', () => {
    const doctor = {
      staffNombre: 'Dra. Betzabé Gómez Morales',
      cedulaProfesional: '12851652',
      especialidad: 'Urgencióloga',
    };
    const extracted = physicianFromProfile(doctor);
    assert(extracted != null, 'Extracted physician');
    assertEqual(extracted.nombre, 'Dra. Betzabé Gómez Morales', 'Extracted name');
    assertEqual(extracted.cedulaProfesional, '12851652', 'Extracted cédula');
    assertEqual(extracted.especialidad, 'Urgencióloga', 'Extracted especialidad');
  });

  console.log(`\n=================================================`);
  console.log(`TOTAL TESTS: ${passed + failed}`);
  console.log(`PASSED:      ${passed}`);
  console.log(`FAILED:      ${failed}`);
  console.log(`=================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((e) => {
  console.error('Fatal error in test runner:', e);
  process.exit(1);
});
