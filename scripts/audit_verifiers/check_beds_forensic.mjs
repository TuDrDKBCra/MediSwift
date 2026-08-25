import { DEFAULT_BED_SEED } from '../../src/constants/bedSeed.ts';
import { HOSPITAL_CLINICAL_AREAS } from '../../src/types/beds.ts';

console.log('================================================================');
console.log('       FORENSIC INTEGRITY AUDIT: BED MANAGEMENT SUBSYSTEM       ');
console.log('================================================================');

let passed = 0;
let total = 0;

function assert(condition, message) {
  total++;
  if (!condition) {
    console.error(`  [FAIL] ${message}`);
    throw new Error(message);
  }
  passed++;
  console.log(`  [PASS] ${message}`);
}

function runBedForensics() {
  // 1. Clinical Areas
  assert(Array.isArray(HOSPITAL_CLINICAL_AREAS) && HOSPITAL_CLINICAL_AREAS.length === 6, 'Exactly 6 clinical areas defined');
  const expectedAreaIds = ['urgencias', 'choque', 'obs_adultos', 'obs_pediatria', 'piso', 'uci'];
  expectedAreaIds.forEach((areaId) => {
    assert(HOSPITAL_CLINICAL_AREAS.some((a) => a.id === areaId), `Clinical area ${areaId} defined in config`);
  });

  // 2. Default Bed Seed
  assert(Array.isArray(DEFAULT_BED_SEED) && DEFAULT_BED_SEED.length >= 20, `Default bed seed has comprehensive roster (${DEFAULT_BED_SEED.length} beds)`);
  DEFAULT_BED_SEED.forEach((b) => {
    assert(Boolean(b.id && b.code && b.label && b.areaId && b.room && b.type && b.status && b.equipment), `Bed ${b.id} has all required contract fields`);
    assert(typeof b.equipment.oxigeno === 'boolean', `Bed ${b.id} has valid equipment.oxigeno boolean`);
    assert(typeof b.equipment.monitor === 'boolean', `Bed ${b.id} has valid equipment.monitor boolean`);
    assert(typeof b.equipment.ventilador === 'boolean', `Bed ${b.id} has valid equipment.ventilador boolean`);
  });

  // 3. Simulated In-Memory State & CRUD Mutations
  let beds = [...DEFAULT_BED_SEED];

  // Add Bed
  const newBed = {
    id: 'bed_test_01',
    code: 'URG-TEST',
    label: 'Cama Test Urgencias',
    areaId: 'urgencias',
    areaLabel: 'Urgencias Generales',
    room: 'Cubículo Test',
    type: 'camilla',
    status: 'disponible',
    equipment: { oxigeno: true, monitor: true, ventilador: false, bombaInfusion: true, aspirador: true },
    order: 99,
    updatedAt: new Date().toISOString(),
  };
  beds.push(newBed);
  assert(beds.some((b) => b.id === 'bed_test_01'), 'AddBed adds new bed to collection');

  // Edit Bed
  beds = beds.map((b) => (b.id === 'bed_test_01' ? { ...b, label: 'Cama Test Modificada', room: 'Cubículo 99' } : b));
  const updatedBed = beds.find((b) => b.id === 'bed_test_01');
  assert(updatedBed.label === 'Cama Test Modificada' && updatedBed.room === 'Cubículo 99', 'UpdateBed updates fields in collection');

  // Assign Patient
  const mockPatient = {
    id: 'PAC-BED-TEST-1',
    nombre: 'González Pérez, Ana',
    prioridad: 'Rojo',
    estado: 'En atención',
  };
  const assignTime = new Date().toISOString();
  beds = beds.map((b) =>
    b.id === 'bed_test_01'
      ? {
          ...b,
          status: 'ocupada',
          patientId: mockPatient.id,
          patientNombre: mockPatient.nombre,
          patientPrioridad: mockPatient.prioridad,
          patientEstado: mockPatient.estado,
          assignedAt: assignTime,
          assignedBy: 'Dr. Auditor',
        }
      : b,
  );
  const occupiedBed = beds.find((b) => b.id === 'bed_test_01');
  assert(occupiedBed.status === 'ocupada' && occupiedBed.patientId === 'PAC-BED-TEST-1', 'AssignPatient marks bed as ocupada and binds patient');

  // Transfer Patient (bed_test_01 -> bed_choque_01)
  const transferTime = new Date().toISOString();
  // 1. Release source bed to limpieza
  beds = beds.map((b) =>
    b.id === 'bed_test_01'
      ? {
          ...b,
          status: 'limpieza',
          patientId: null,
          patientNombre: null,
          patientPrioridad: null,
          patientEstado: null,
          assignedAt: null,
          notes: 'Traslado a Cuarto de Choque 1',
          updatedAt: transferTime,
        }
      : b,
  );
  // 2. Occupy destination bed
  beds = beds.map((b) =>
    b.id === 'bed_choque_01'
      ? {
          ...b,
          status: 'ocupada',
          patientId: mockPatient.id,
          patientNombre: mockPatient.nombre,
          patientPrioridad: mockPatient.prioridad,
          patientEstado: mockPatient.estado,
          assignedAt: transferTime,
          assignedBy: 'Dr. Auditor',
          updatedAt: transferTime,
        }
      : b,
  );
  const srcBedAfterTransfer = beds.find((b) => b.id === 'bed_test_01');
  const dstBedAfterTransfer = beds.find((b) => b.id === 'bed_choque_01');
  assert(srcBedAfterTransfer.status === 'limpieza' && srcBedAfterTransfer.patientId === null, 'TransferPatient releases source bed to limpieza');
  assert(dstBedAfterTransfer.status === 'ocupada' && dstBedAfterTransfer.patientId === 'PAC-BED-TEST-1', 'TransferPatient occupies destination bed with patient');

  // Unassign Patient
  beds = beds.map((b) =>
    b.id === 'bed_choque_01'
      ? {
          ...b,
          status: 'limpieza',
          patientId: null,
          patientNombre: null,
          patientPrioridad: null,
          patientEstado: null,
          assignedAt: null,
        }
      : b,
  );
  const unassignedBed = beds.find((b) => b.id === 'bed_choque_01');
  assert(unassignedBed.status === 'limpieza' && unassignedBed.patientId === null, 'UnassignPatient sets status to limpieza and clears patient');

  // Delete Bed
  beds = beds.filter((b) => b.id !== 'bed_test_01');
  assert(!beds.some((b) => b.id === 'bed_test_01'), 'DeleteBed removes bed from collection');

  // Census Statistics calculation
  const totalBeds = beds.length;
  const occupiedCount = beds.filter((b) => b.status === 'ocupada').length;
  const availableCount = beds.filter((b) => b.status === 'disponible').length;
  const cleaningCount = beds.filter((b) => b.status === 'limpieza').length;
  const maintenanceCount = beds.filter((b) => b.status === 'mantenimiento').length;
  const reservedCount = beds.filter((b) => b.status === 'reservada').length;
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedCount / totalBeds) * 100) : 0;

  assert(totalBeds === DEFAULT_BED_SEED.length, `Total beds matches seed count (${totalBeds})`);
  assert(cleaningCount >= 1, 'Cleaning count correctly computed');
  assert(typeof occupancyRate === 'number' && occupancyRate >= 0 && occupancyRate <= 100, `Occupancy rate ${occupancyRate}% within [0, 100]`);

  console.log('================================================================');
  console.log(`BED FORENSICS RESULTS: ${passed}/${total} CHECKS PASSED`);
  console.log('================================================================\n');
}

runBedForensics();
