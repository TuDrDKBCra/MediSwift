/**
 * Challenger 1 — Part A: Bed Management Lifecycle Adversarial Stress Tests
 */
import { DEFAULT_BED_SEED } from '../src/constants/bedSeed.ts';
import { HOSPITAL_CLINICAL_AREAS } from '../src/types/beds.ts';
import { makeClinicalEvent, appendClinicalEvent } from '../src/utils/clinicalEvents.ts';
import { canAccessSection } from '../src/constants/permissions.ts';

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
  let entryDate = new Date(now);
  const parts = fechaIngreso.includes('/') ? fechaIngreso.split('/') : fechaIngreso.split('-');
  if (parts.length === 3) {
    if (fechaIngreso.includes('/')) {
      entryDate = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
    } else {
      entryDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
  } else {
    return 0;
  }

  if (isNaN(entryDate.getTime())) return 0;

  if (horaRecepcion) {
    const [hh, mm] = horaRecepcion.split(':').map(Number);
    if (!isNaN(hh)) entryDate.setHours(hh, mm || 0, 0, 0);
  }
  const diffMs = now.getTime() - entryDate.getTime();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));
}

class BedManagerSimulator {
  constructor(initialBeds = DEFAULT_BED_SEED) {
    this.beds = JSON.parse(JSON.stringify(initialBeds));
  }
  getBeds() { return this.beds; }
  addBed(bedData) {
    const id = bedData.id || `bed_${bedData.areaId}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newBed = {
      ...bedData,
      id,
      status: bedData.status || 'disponible',
      equipment: bedData.equipment || { oxigeno: false, monitor: false, ventilador: false, bombaInfusion: false, aspirador: false },
      order: bedData.order ?? this.beds.length + 1,
      updatedAt: new Date().toISOString(),
    };
    this.beds.push(newBed);
    return newBed;
  }
  updateBed(id, updates) {
    const idx = this.beds.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error(`Cama ${id} no encontrada`);
    this.beds[idx] = { ...this.beds[idx], ...updates, updatedAt: new Date().toISOString() };
    return this.beds[idx];
  }
  deleteBed(id) { this.beds = this.beds.filter((b) => b.id !== id); }
  setBedStatus(id, status, notes) {
    const updates = { status, ...(notes !== undefined ? { notes } : {}) };
    if (status !== 'ocupada') {
      updates.patientId = null;
      updates.patientNombre = null;
      updates.patientPrioridad = null;
      updates.patientEstado = null;
      updates.assignedAt = null;
    }
    return this.updateBed(id, updates);
  }
  assignPatientToBed(bedId, patient, staffName) {
    const bed = this.beds.find((b) => b.id === bedId);
    if (!bed) throw new Error(`Cama con ID ${bedId} no encontrada`);
    const assignedAt = new Date().toISOString();
    return this.updateBed(bedId, {
      status: 'ocupada',
      patientId: patient.id,
      patientNombre: patient.nombre,
      patientPrioridad: patient.prioridad,
      patientEstado: patient.estado,
      assignedAt,
      assignedBy: staffName || 'Personal de Turno',
    });
  }
  transferPatientBed(fromBedId, toBedId, patient, staffName, reason) {
    const fromBed = this.beds.find((b) => b.id === fromBedId);
    const toBed = this.beds.find((b) => b.id === toBedId);
    if (!toBed) throw new Error(`Cama destino con ID ${toBedId} no encontrada`);
    const transferTimestamp = new Date().toISOString();
    if (fromBed) {
      this.updateBed(fromBedId, {
        status: 'limpieza',
        patientId: null,
        patientNombre: null,
        patientPrioridad: null,
        patientEstado: null,
        assignedAt: null,
        notes: `Traslado a ${toBed.label}. Pendiente de sanitización.`,
      });
    }
    this.updateBed(toBedId, {
      status: 'ocupada',
      patientId: patient.id,
      patientNombre: patient.nombre,
      patientPrioridad: patient.prioridad,
      patientEstado: patient.estado,
      assignedAt: transferTimestamp,
      assignedBy: staffName || 'Personal de Turno',
    });
  }
  unassignPatientFromBed(bedId, nextStatus = 'limpieza', staffName) {
    const targetBed = this.beds.find((b) => b.id === bedId);
    if (!targetBed) return;
    const now = new Date().toISOString();
    return this.updateBed(bedId, {
      status: nextStatus,
      patientId: null,
      patientNombre: null,
      patientPrioridad: null,
      patientEstado: null,
      assignedAt: null,
      notes: nextStatus === 'limpieza' ? 'Desocupada. Pendiente de sanitización' : targetBed.notes,
      updatedBy: staffName || 'Personal Clínico',
    });
  }
  calculateStats() {
    const totalBeds = this.beds.length;
    const occupiedBeds = this.beds.filter((b) => b.status === 'ocupada').length;
    const availableBeds = this.beds.filter((b) => b.status === 'disponible').length;
    const cleaningBeds = this.beds.filter((b) => b.status === 'limpieza').length;
    const maintenanceBeds = this.beds.filter((b) => b.status === 'mantenimiento').length;
    const reservedBeds = this.beds.filter((b) => b.status === 'reservada').length;
    const occupancyRate = totalBeds > 0 ? Math.min(100, Math.round((occupiedBeds / totalBeds) * 100)) : 0;
    return { totalBeds, occupiedBeds, availableBeds, cleaningBeds, maintenanceBeds, reservedBeds, occupancyRate };
  }
}

async function runBedStressTests() {
  console.log(`\n${c.bold}======================================================================${c.reset}`);
  console.log(`${c.bold}  CHALLENGER 1 (M1): BED LIFECYCLE ADVERSARIAL STRESS TEST HARNESS    ${c.reset}`);
  console.log(`${c.bold}======================================================================${c.reset}\n`);

  await test('[BED-01] Default Bed Seed Integrity across All 6 Clinical Areas', () => {
    assert(Array.isArray(DEFAULT_BED_SEED), 'DEFAULT_BED_SEED must be an array');
    assertEqual(DEFAULT_BED_SEED.length, 23, 'Expected 23 default beds');
    const requiredAreas = ['urgencias', 'choque', 'obs_adultos', 'obs_pediatria', 'piso', 'uci'];
    const coveredAreas = new Set(DEFAULT_BED_SEED.map((b) => b.areaId));
    for (const area of requiredAreas) {
      assert(coveredAreas.has(area), `Seed must include beds for area: ${area}`);
    }
    const ids = new Set();
    const codes = new Set();
    for (const bed of DEFAULT_BED_SEED) {
      assert(!ids.has(bed.id), `Duplicate bed ID: ${bed.id}`);
      assert(!codes.has(bed.code), `Duplicate bed code: ${bed.code}`);
      ids.add(bed.id);
      codes.add(bed.code);
      assertEqual(bed.status, 'disponible', 'Seed bed must start as disponible');
    }
  });

  await test('[BED-02] Rapid Sequential Bed Creation & ID Collision Stress (200 beds)', () => {
    const manager = new BedManagerSimulator(DEFAULT_BED_SEED);
    const areas = ['urgencias', 'choque', 'obs_adultos', 'obs_pediatria', 'piso', 'uci'];
    const initialCount = manager.getBeds().length;
    const createdIds = new Set();

    for (let i = 0; i < 200; i++) {
      const areaId = areas[i % areas.length];
      const newBed = manager.addBed({
        code: `EXP-${i + 1}`,
        label: `Cama Stress ${i + 1}`,
        areaId,
        areaLabel: `Area ${areaId}`,
        room: `Sala ${Math.floor(i / 10) + 1}`,
        type: 'cama',
        status: 'disponible',
      });
      assert(!createdIds.has(newBed.id), `Bed ID collision: ${newBed.id}`);
      createdIds.add(newBed.id);
    }
    assertEqual(manager.getBeds().length, initialCount + 200, 'Total beds should be initial + 200');
    const stats = manager.calculateStats();
    assertEqual(stats.totalBeds, initialCount + 200, 'Stats total beds must match');
    assertEqual(stats.availableBeds, initialCount + 200, 'All new beds must be available');
  });

  await test('[BED-03] Strict Bed State Transitions & Patient Field Clearance Invariant', () => {
    const manager = new BedManagerSimulator(DEFAULT_BED_SEED);
    const bedId = 'bed_urg_01';
    const dummyPatient = { id: 'PAC-STRESS-001', nombre: 'Juan Perez', prioridad: 'Rojo', estado: 'En atención' };

    manager.assignPatientToBed(bedId, dummyPatient, 'Dra. Betzabe');
    let bed = manager.getBeds().find((b) => b.id === bedId);
    assertEqual(bed.status, 'ocupada', 'Bed must be ocupada');
    assertEqual(bed.patientId, dummyPatient.id, 'patientId set');

    manager.setBedStatus(bedId, 'limpieza', 'Paciente egresado');
    bed = manager.getBeds().find((b) => b.id === bedId);
    assertEqual(bed.status, 'limpieza', 'Status limpieza');
    assertEqual(bed.patientId, null, 'patientId MUST be null on limpieza');

    manager.setBedStatus(bedId, 'mantenimiento', 'Falla de O2');
    bed = manager.getBeds().find((b) => b.id === bedId);
    assertEqual(bed.status, 'mantenimiento', 'Status mantenimiento');
    assertEqual(bed.patientId, null, 'patientId MUST remain null');

    manager.setBedStatus(bedId, 'reservada', 'Apartada');
    bed = manager.getBeds().find((b) => b.id === bedId);
    assertEqual(bed.status, 'reservada', 'Status reservada');
    assertEqual(bed.patientId, null, 'patientId MUST remain null');

    manager.setBedStatus(bedId, 'disponible');
    bed = manager.getBeds().find((b) => b.id === bedId);
    assertEqual(bed.status, 'disponible', 'Status disponible');
    assertEqual(bed.patientId, null, 'patientId MUST remain null');
  });

  await test('[BED-04] Patient Hop Transfers Across All 6 Clinical Areas & Clinical Event Audit', () => {
    const manager = new BedManagerSimulator(DEFAULT_BED_SEED);
    const areas = ['urgencias', 'choque', 'obs_adultos', 'obs_pediatria', 'piso', 'uci'];
    const testPatient = { id: 'PAC-MULTI-AREA-99', nombre: 'Elena Morales', prioridad: 'Naranja', estado: 'En observación', eventosClinicos: [] };
    const targetBeds = areas.map((areaId) => manager.getBeds().find((b) => b.areaId === areaId));

    manager.assignPatientToBed(targetBeds[0].id, testPatient, 'Dra. Betzabe');
    for (let i = 0; i < targetBeds.length - 1; i++) {
      const fromBed = targetBeds[i];
      const toBed = targetBeds[i + 1];
      manager.transferPatientBed(fromBed.id, toBed.id, testPatient, 'Dr. Jose Figueroa', `Pase de ${fromBed.areaId} a ${toBed.areaId}`);

      const fromBedAfter = manager.getBeds().find((b) => b.id === fromBed.id);
      assertEqual(fromBedAfter.status, 'limpieza', `Source ${fromBed.code} in limpieza`);
      assertEqual(fromBedAfter.patientId, null, `Source ${fromBed.code} patientId is null`);

      const toBedAfter = manager.getBeds().find((b) => b.id === toBed.id);
      assertEqual(toBedAfter.status, 'ocupada', `Destination ${toBed.code} is ocupada`);
      assertEqual(toBedAfter.patientId, testPatient.id, `Destination ${toBed.code} holds patientId`);

      const event = makeClinicalEvent({
        type: 'otro',
        title: `Traslado de Cama: ${fromBed.label} ➔ ${toBed.label}`,
        body: `Paciente trasladado de ${fromBed.label} a ${toBed.label}.`,
        createdBy: 'Dr. Jose Figueroa',
      });
      testPatient.eventosClinicos = appendClinicalEvent(testPatient, event);
    }
    assertEqual(testPatient.eventosClinicos.length, 5, 'Must record 5 clinical transfer events');
  });

  await test('[BED-05] Census Statistics Formula and Zero Division Invariant', () => {
    const manager = new BedManagerSimulator([]);
    let stats = manager.calculateStats();
    assertEqual(stats.totalBeds, 0, 'Total beds 0');
    assertEqual(stats.occupancyRate, 0, 'Occupancy rate 0%');

    manager.addBed({ code: 'B1', label: 'Cama 1', areaId: 'urgencias', room: '1', type: 'cama', status: 'disponible' });
    manager.addBed({ code: 'B2', label: 'Cama 2', areaId: 'urgencias', room: '2', type: 'cama', status: 'ocupada' });
    manager.addBed({ code: 'B3', label: 'Cama 3', areaId: 'urgencias', room: '3', type: 'cama', status: 'limpieza' });
    manager.addBed({ code: 'B4', label: 'Cama 4', areaId: 'urgencias', room: '4', type: 'cama', status: 'mantenimiento' });
    manager.addBed({ code: 'B5', label: 'Cama 5', areaId: 'urgencias', room: '5', type: 'cama', status: 'reservada' });

    stats = manager.calculateStats();
    assertEqual(stats.totalBeds, 5, 'Total 5');
    assertEqual(stats.occupancyRate, 20, 'Occupancy rate 20%');
    assertEqual(stats.availableBeds + stats.occupiedBeds + stats.cleaningBeds + stats.maintenanceBeds + stats.reservedBeds, 5, 'Sum of parts equals total');
  });

  await test('[BED-06] Stay Duration Calculator: Boundary and Corrupt Inputs Stress', () => {
    const refTime = new Date('2026-08-25T12:00:00.000Z');
    const assigned3h = new Date('2026-08-25T09:00:00.000Z').toISOString();
    assertEqual(computeHoursOfStay(assigned3h, undefined, undefined, refTime), 3, '3 hours ago assignedAt');

    const assigned14h = new Date('2026-08-24T21:48:00.000Z').toISOString();
    assertEqual(computeHoursOfStay(assigned14h, undefined, undefined, refTime), 14, '14 hours ago assignedAt');

    const fechaIngresoSlash = '25/08/2026';
    const horaRecepcion = '07:00';
    const resSlash = computeHoursOfStay(null, fechaIngresoSlash, horaRecepcion, new Date(2026, 7, 25, 12, 0, 0));
    assertEqual(resSlash, 5, '5 hours stay via slash date');

    assertEqual(computeHoursOfStay(null, null, null, refTime), 0, 'Null inputs should return 0');
    assertEqual(computeHoursOfStay('', '', '', refTime), 0, 'Empty string inputs should return 0');
    assertEqual(computeHoursOfStay('invalid-date', 'corrupt', 'bad', refTime), 0, 'Corrupt dates should return 0');

    const futureAssigned = new Date('2026-08-25T15:00:00.000Z').toISOString();
    assertEqual(computeHoursOfStay(futureAssigned, undefined, undefined, refTime), 0, 'Future timestamp must clamp to 0');
  });

  await test('[BED-07] Multi-Role Bed Management Access & Permissions Matrix', () => {
    const roles = ['recepcionista', 'enfermeria', 'medico', 'cirujano', 'especialista', 'coordinadora_seguros', 'director', 'administradora'];
    for (const role of roles) {
      assert(canAccessSection(role, 'pacientes'), `Role ${role} must have access to pacientes section`);
      assert(canAccessSection(role, 'urgencias'), `Role ${role} must have access to urgencias section`);
    }
  });

  console.log(`\n${c.bold}======================================================================${c.reset}`);
  console.log(`  BED TESTS: ${passedTests}/${totalTests} Passed (${((passedTests / totalTests) * 100).toFixed(1)}%)`);
  console.log(`${c.bold}======================================================================${c.reset}\n`);

  if (failedTests > 0) process.exit(1);
}

runBedStressTests().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});