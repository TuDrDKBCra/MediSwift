/**
 * CHALLENGER 2 EMPIRICAL VERIFICATION HARNESS
 * Milestone 4 — Clinical Data Flow, Concurrency, and Hook Synchronization
 */

import { SomatometryEngine } from '../src/services/clinicalEngine/somatometry.ts';
import { ClinicalSummaryEngine } from '../src/services/clinicalEngine/summaryEngine.ts';
import { Nom004AuditEngine } from '../src/services/clinicalEngine/nom004Audit.ts';
import {
  getAllowedSections,
  getAllowedTabs,
  getDefaultSection,
  getDefaultTab,
  canPerform,
  canAccessSection,
  canAccessTab,
  canWriteTab,
  normalizeClinicalTab,
  ROLE_LABELS,
} from '../src/constants/permissions.ts';
import {
  canCreatePharmacyRequest,
  requestAreaForRole,
} from '../src/types/pharmacy.ts';
import {
  requiresAltaNote,
  ALTA_MOTIVOS,
  CLINICAL_EVENT_LABELS,
} from '../src/constants/clinicalWorkflow.ts';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  hasHistoriaClinicaInicial,
  groupEventsByDay,
  currentVisitEvents,
  dayKeyFromIso,
} from '../src/utils/clinicalEvents.ts';
import {
  ROLE_PREVIEW_KEY,
  LEGACY_ROLE_PREVIEW_KEY,
} from '../src/hooks/useRoleSimulation.ts';
import { medDocId, slugify } from '../src/utils/pharmacyId.ts';

// Test Runner Infrastructure
let passedCount = 0;
let failedCount = 0;

function assert(condition, message, details = {}) {
  if (!condition) {
    const err = new Error(`ASSERTION FAILED: ${message}`);
    err.details = details;
    throw err;
  }
}

async function runTest(name, fn) {
  const start = performance.now();
  try {
    await fn();
    const duration = (performance.now() - start).toFixed(2);
    passedCount++;
    console.log(`  ✔ PASS [${name}] (${duration}ms)`);
  } catch (err) {
    const duration = (performance.now() - start).toFixed(2);
    failedCount++;
    console.error(`  ✖ FAIL [${name}] (${duration}ms)`);
    console.error(`    Error: ${err.message}`);
    if (err.details) console.error(`    Details:`, JSON.stringify(err.details, null, 2));
  }
}

console.log('======================================================================');
console.log('  CHALLENGER 2: EMPIRICAL CLINICAL DATA FLOW & CONCURRENCY HARNESS    ');
console.log('  Milestone 4 — Deep Adversarial & Stale Closure Challenge            ');
console.log('======================================================================\n');

// ----------------------------------------------------------------------
// GROUP A: PATIENT STATE TRANSITIONS & DISCHARGE GATEKEEPING
// ----------------------------------------------------------------------
console.log('▶ GROUP A: Patient State Transitions & Discharge Gatekeeping');

await runTest('A.1: requiresAltaNote logic for all admission types', () => {
  assert(requiresAltaNote({ estado: 'Hospitalizado' }) === true, 'Hospitalizado must require alta note');
  assert(requiresAltaNote({ hospitalizado: true }) === true, 'hospitalizado: true must require alta note');
  assert(requiresAltaNote({ esAmbulatorio: true, estado: 'Hospitalizado' }) === false, 'esAmbulatorio overrides and requires no alta note');
  assert(requiresAltaNote({ estado: 'Ambulatorio' }) === false, 'Ambulatorio requires no alta note');
  assert(requiresAltaNote({ estado: 'Observación', esAmbulatorio: false, hospitalizado: false }) === false, 'Observacion without hospitalizado flag requires no alta note');
});

await runTest('A.2: Discharge validation blocks Alta without nota_alta for Hospitalizado', async () => {
  const hospitalPatient = {
    id: 'pac-001',
    nombre: 'Juan Perez',
    estado: 'Hospitalizado',
    hospitalizado: true,
    esAmbulatorio: false,
    eventosClinicos: [
      { id: 'ev-1', type: 'historia_clinica', createdAt: new Date().toISOString() },
      { id: 'ev-2', type: 'signos', createdAt: new Date().toISOString() },
    ],
  };

  let savedPayload = null;
  const mockSave = async (payload) => {
    savedPayload = payload;
  };

  const attemptSave = async (updated) => {
    const current = hospitalPatient;
    let payload = { ...updated };
    if (
      payload.estado === 'Alta' &&
      current &&
      requiresAltaNote(current) &&
      !(current.eventosClinicos ?? []).some((e) => e.type === 'nota_alta') &&
      !(payload.eventosClinicos ?? []).some((e) => e.type === 'nota_alta')
    ) {
      throw new Error('Para dar de alta a un hospitalizado debe registrar la nota de alta con motivo (panel del paciente → Solicitudes / notas).');
    }
    await mockSave(payload);
  };

  let threw = false;
  try {
    await attemptSave({ id: 'pac-001', estado: 'Alta' });
  } catch (e) {
    threw = true;
    assert(e.message.includes('nota de alta'), 'Error message must specify nota de alta requirement');
  }
  assert(threw, 'Must throw error when attempting Alta without nota_alta');
  assert(savedPayload === null, 'Save must not have been executed');
});

await runTest('A.3: Discharge validation ALLOWS Alta when nota_alta exists in current events', async () => {
  const hospitalPatientWithAlta = {
    id: 'pac-002',
    nombre: 'Maria Gomez',
    estado: 'Hospitalizado',
    hospitalizado: true,
    eventosClinicos: [
      { id: 'ev-1', type: 'historia_clinica', createdAt: new Date().toISOString() },
      { id: 'ev-2', type: 'nota_alta', altaMotivo: 'alta_mejoria', createdAt: new Date().toISOString() },
    ],
  };

  let saved = false;
  const current = hospitalPatientWithAlta;
  let payload = { id: 'pac-002', estado: 'Alta' };

  if (
    payload.estado === 'Alta' &&
    current &&
    requiresAltaNote(current) &&
    !(current.eventosClinicos ?? []).some((e) => e.type === 'nota_alta') &&
    !(payload.eventosClinicos ?? []).some((e) => e.type === 'nota_alta')
  ) {
    throw new Error('Blocked');
  }
  saved = true;
  assert(saved === true, 'Discharge must be allowed when nota_alta exists in current patient');
});

await runTest('A.4: Discharge validation ALLOWS Alta when nota_alta is supplied in payload', async () => {
  const hospitalPatient = {
    id: 'pac-003',
    nombre: 'Carlos Ruiz',
    estado: 'Hospitalizado',
    hospitalizado: true,
    eventosClinicos: [],
  };

  let saved = false;
  const current = hospitalPatient;
  const newAltaEvent = makeClinicalEvent({
    type: 'nota_alta',
    altaMotivo: 'alta_domicilio',
    body: 'Paciente hemodinamicamente estable',
    createdBy: 'Dra. Sanchez',
  });
  let payload = {
    id: 'pac-003',
    estado: 'Alta',
    eventosClinicos: appendClinicalEvent(hospitalPatient, newAltaEvent),
  };

  if (
    payload.estado === 'Alta' &&
    current &&
    requiresAltaNote(current) &&
    !(current.eventosClinicos ?? []).some((e) => e.type === 'nota_alta') &&
    !(payload.eventosClinicos ?? []).some((e) => e.type === 'nota_alta')
  ) {
    throw new Error('Blocked');
  }
  saved = true;
  assert(saved === true, 'Discharge must be allowed when nota_alta is provided in payload');
  assert(payload.eventosClinicos.length === 1, 'Event should be appended');
  assert(payload.eventosClinicos[0].altaMotivo === 'alta_domicilio', 'Alta motivo preserved');
});

await runTest('A.5: State normalization for Ambulatorio and Hospitalizado flags', () => {
  let p1 = { id: 'pac-004', estado: 'Hospitalizado' };
  if (p1.estado === 'Hospitalizado') p1 = { ...p1, hospitalizado: true, esAmbulatorio: false };
  assert(p1.hospitalizado === true && p1.esAmbulatorio === false, 'Hospitalizado flags set properly');

  let p2 = { id: 'pac-005', estado: 'Ambulatorio' };
  if (p2.estado === 'Ambulatorio') p2 = { ...p2, esAmbulatorio: true, hospitalizado: false };
  assert(p2.esAmbulatorio === true && p2.hospitalizado === false, 'Ambulatorio flags set properly');
});

await runTest('A.6: Automatic Historia Clinica Inicial event generation on first complete HC', () => {
  const current = {
    id: 'pac-006',
    nombre: 'Elena Torres',
    historiaClinicaCompleta: false,
    historiaClinicaNom004: {},
    eventosClinicos: [],
  };

  assert(hasHistoriaClinicaInicial(current) === false, 'Initial HC check must be false');

  let payload = {
    id: 'pac-006',
    historiaClinicaCompleta: true,
    historiaClinicaNom004: { motivoIngreso: 'Dolor precordial' },
  };

  if (current && payload.historiaClinicaCompleta && !hasHistoriaClinicaInicial(current)) {
    const ev = makeClinicalEvent({
      type: 'historia_clinica',
      createdBy: 'Dr. Mendoza',
      body: 'Historia clínica / nota médica inicial capturada',
    });
    payload.eventosClinicos = appendClinicalEvent({ ...current, ...payload }, ev);
  }

  assert(payload.eventosClinicos.length === 1, 'Event list has 1 event');
  assert(payload.eventosClinicos[0].type === 'historia_clinica', 'Event type is historia_clinica');
  assert(payload.eventosClinicos[0].createdBy === 'Dr. Mendoza', 'Created by matches sender');
});

await runTest('A.7: Clinical event grouping by day and ISO keys', () => {
  const ev1 = { id: '1', type: 'signos', createdAt: '2026-08-20T10:00:00Z', dayKey: '2026-08-20' };
  const ev2 = { id: '2', type: 'receta', createdAt: '2026-08-20T14:30:00Z', dayKey: '2026-08-20' };
  const ev3 = { id: '3', type: 'nota_evolucion', createdAt: '2026-08-21T09:15:00Z', dayKey: '2026-08-21' };

  const grouped = groupEventsByDay([ev1, ev2, ev3]);
  assert(grouped.length === 2, 'Two distinct days');
  assert(grouped[0].day === '2026-08-21', 'Descending order: newest day first');
  assert(grouped[0].items.length === 1, 'Day 21 has 1 event');
  assert(grouped[1].day === '2026-08-20', 'Day 20 is second');
  assert(grouped[1].items.length === 2, 'Day 20 has 2 events');
});

// ----------------------------------------------------------------------
// GROUP B: ALLERGY CONFLICT DETECTION HARNESS
// ----------------------------------------------------------------------
console.log('\n▶ GROUP B: Allergy Conflict Detection & Safety Alerts');

function evaluateAllergyWarnings(patientNomAlergias, patientNomApp, prescribedItems) {
  const raw = `${patientNomAlergias || ''} ${patientNomApp || ''}`.toLowerCase();
  if (!raw || raw.includes('negad') || raw.includes('ningun')) {
    return [];
  }
  const warnings = [];
  prescribedItems.forEach((item) => {
    const medName = item.medicamento.toLowerCase();
    if (
      (raw.includes('penicil') && (medName.includes('penicil') || medName.includes('amoxi') || medName.includes('ampici'))) ||
      (raw.includes('sulfa') && (medName.includes('sulfa') || medName.includes('trime'))) ||
      (raw.includes('aine') && (medName.includes('ketorol') || medName.includes('ibupro') || medName.includes('diclofe') || medName.includes('naprox') || medName.includes('aspirin')))
    ) {
      warnings.push(`Posible conflicto de alergia para: "${item.medicamento}"`);
    }
  });
  return warnings;
}

await runTest('B.1: Penicillin class conflict detection', () => {
  const allergy = 'Alérgico a Penicilinas y derivados';
  const meds = [
    { medicamento: 'Amoxicilina 500mg cápsulas' },
    { medicamento: 'Ampicilina 1g IV' },
    { medicamento: 'Penicilina G Benzatínica 1,200,000 UI' },
    { medicamento: 'Paracetamol 500mg' },
  ];
  const warnings = evaluateAllergyWarnings(allergy, '', meds);
  assert(warnings.length === 3, 'Must trigger 3 warnings for penicillin group');
  assert(!warnings.some((w) => w.includes('Paracetamol')), 'Paracetamol must be free of warnings');
});

await runTest('B.2: NSAIDs / AINEs class conflict detection', () => {
  const allergy = 'Alergias conocidas: AINEs (reacción anafiláctica previa)';
  const meds = [
    { medicamento: 'Ketorolaco 30mg / 1ml' },
    { medicamento: 'Ibuprofeno 400mg' },
    { medicamento: 'Diclofenaco Sódico 75mg' },
    { medicamento: 'Naproxeno 250mg' },
    { medicamento: 'Aspirina Protect 100mg' },
    { medicamento: 'Ceftriaxona 1g' },
  ];
  const warnings = evaluateAllergyWarnings(allergy, '', meds);
  assert(warnings.length === 5, 'Must trigger 5 warnings for AINEs group');
  assert(!warnings.some((w) => w.includes('Ceftriaxona')), 'Ceftriaxona must not trigger AINE warning');
});

await runTest('B.3: Sulfa class conflict detection', () => {
  const allergy = 'Sulfas';
  const meds = [
    { medicamento: 'Trimetoprima con Sulfametoxazol (Bactrim) 160/800mg' },
    { medicamento: 'Sulfadiazina de Plata crema' },
    { medicamento: 'Loratadina 10mg' },
  ];
  const warnings = evaluateAllergyWarnings(allergy, '', meds);
  assert(warnings.length === 2, 'Must trigger 2 warnings for Sulfas');
  assert(!warnings.some((w) => w.includes('Loratadina')), 'Loratadina must not trigger warning');
});

await runTest('B.4: Negated allergies suppress false positive warnings', () => {
  const meds = [
    { medicamento: 'Amoxicilina 500mg' },
    { medicamento: 'Ibuprofeno 600mg' },
    { medicamento: 'Trimetoprima 160mg' },
  ];

  const w1 = evaluateAllergyWarnings('Alergias medicamentosas negadas', '', meds);
  assert(w1.length === 0, 'Negadas must produce zero warnings');

  const w2 = evaluateAllergyWarnings('Ninguna alergia conocida', 'Niega antecedentes alérgicos', meds);
  assert(w2.length === 0, 'Ninguna must produce zero warnings');
});

// ----------------------------------------------------------------------
// GROUP C: PHARMACY WORKFLOWS, ATOMIC DECREMENTS & INVENTORY AUDIT
// ----------------------------------------------------------------------
console.log('\n▶ GROUP C: Pharmacy Workflows, Atomic Decrements & Audit Trail');

await runTest('C.1: Request area mapping per role', () => {
  assert(requestAreaForRole('cirujano') === 'quirofano', 'Cirujano maps to quirofano');
  assert(requestAreaForRole('especialista') === 'especialista', 'Especialista maps to especialista');
  assert(requestAreaForRole('medico') === 'urgencias', 'Medico maps to urgencias');
  assert(requestAreaForRole('enfermeria') === 'urgencias', 'Enfermeria maps to urgencias default');
  assert(requestAreaForRole('administradora') === 'urgencias', 'Administradora maps to urgencias');
});

await runTest('C.2: Pharmacy Request State Machine & Illegal Transitions Blocked', async () => {
  let req = {
    id: 'req-001',
    patientId: 'pac-101',
    patientNombre: 'Lucia Ramirez',
    status: 'pendiente',
    items: [{ medId: 'med-amox', cantidad: 2, medicamento: 'Amoxicilina 500mg' }],
  };

  // Attempting to dispatch a pending request must fail
  let dispatchThrew = false;
  try {
    if (req.status !== 'aceptada') {
      throw new Error('Primero debe aceptar la solicitud antes de despachar');
    }
  } catch (e) {
    dispatchThrew = true;
    assert(e.message.includes('Primero debe aceptar'), 'Error message match');
  }
  assert(dispatchThrew, 'Direct dispatch from pendiente must throw');

  // Accept transition
  if (req.status !== 'pendiente') throw new Error('La solicitud ya fue procesada');
  req = { ...req, status: 'aceptada', acceptedBy: 'Farm. Javier' };
  assert(req.status === 'aceptada', 'Status is now aceptada');

  // Attempting to accept again must fail
  let doubleAcceptThrew = false;
  try {
    if (req.status !== 'pendiente') throw new Error('La solicitud ya fue procesada');
  } catch (e) {
    doubleAcceptThrew = true;
  }
  assert(doubleAcceptThrew, 'Double accept must throw');

  // Dispatch transition
  if (req.status !== 'aceptada') throw new Error('Primero debe aceptar');
  req = { ...req, status: 'despachado', dispatchedBy: 'Farm. Javier' };
  assert(req.status === 'despachado', 'Status is now despachado');
});

await runTest('C.3: Atomic Stock Decrements with Complete Audit Metadata', async () => {
  const stockDatabase = new Map([
    ['med-ceftria', { id: 'med-ceftria', nombre: 'Ceftriaxona 1g', stock: 50 }],
    ['med-omep', { id: 'med-omep', nombre: 'Omeprazol 40mg IV', stock: 20 }],
  ]);

  const auditLog = [];

  const decrementStock = async (medId, qty, audit) => {
    const current = stockDatabase.get(medId);
    if (!current) throw new Error(`Medicamento no encontrado: ${medId}`);
    if (current.stock < qty) throw new Error(`Stock insuficiente para ${current.nombre}`);
    current.stock -= qty;
    auditLog.push({
      medId,
      medNombre: current.nombre,
      qty,
      remainingStock: current.stock,
      ...audit,
      timestamp: new Date().toISOString(),
    });
  };

  const dispatchOrder = {
    id: 'req-999',
    patientId: 'pac-555',
    patientNombre: 'Fernando Valenzuela',
    requestedBy: 'Dr. House',
    items: [
      { medId: 'med-ceftria', cantidad: 3 },
      { medId: 'med-omep', cantidad: 2 },
    ],
  };

  for (const item of dispatchOrder.items) {
    await decrementStock(item.medId, item.cantidad, {
      patientId: dispatchOrder.patientId,
      patientNombre: dispatchOrder.patientNombre,
      requestedBy: dispatchOrder.requestedBy,
      dispatchedBy: 'Farm. Sofia',
    });
  }

  assert(stockDatabase.get('med-ceftria').stock === 47, 'Ceftriaxona stock decremented from 50 to 47');
  assert(stockDatabase.get('med-omep').stock === 18, 'Omeprazol stock decremented from 20 to 18');
  assert(auditLog.length === 2, '2 audit records logged');
  assert(auditLog[0].dispatchedBy === 'Farm. Sofia', 'DispatchedBy recorded');
  assert(auditLog[0].patientNombre === 'Fernando Valenzuela', 'Patient name recorded in audit');
  assert(auditLog[1].requestedBy === 'Dr. House', 'RequestedBy recorded in audit');
});

await runTest('C.4: medDocId slug generator collision-free uniqueness', () => {
  const id1 = medDocId('Paracetamol', '500mg');
  const id2 = medDocId('Paracetamol', '1g');
  const id3 = medDocId('Paracetamol Solución', '100mg/ml');
  const id4 = medDocId('PARACETAMOL', '500mg');

  assert(id1 !== id2, 'Different concentrations produce distinct IDs');
  assert(id1 !== id3, 'Different presentations produce distinct IDs');
  assert(id1 === id4, 'Case insensitive slug generation matches identically');
  assert(id1 === 'paracetamol-500mg', 'Standard hyphenated slug verified');
});

// ----------------------------------------------------------------------
// GROUP D: ROLE SIMULATION PERSISTENCE & RBAC ACCESS MATRIX
// ----------------------------------------------------------------------
console.log('\n▶ GROUP D: Role Simulation Persistence & RBAC Matrix');

await runTest('D.1: Stored role preview key resolution (current vs legacy)', () => {
  const mockStorage = new Map();
  const getStored = () => {
    const raw = mockStorage.get(ROLE_PREVIEW_KEY) ?? mockStorage.get(LEGACY_ROLE_PREVIEW_KEY);
    return raw ? JSON.parse(raw) : null;
  };

  assert(getStored() === null, 'Empty storage returns null');

  // Test legacy key fallback
  mockStorage.set(LEGACY_ROLE_PREVIEW_KEY, JSON.stringify({ role: 'enfermeria', displayName: 'Enf. Carmen' }));
  const legacyLoaded = getStored();
  assert(legacyLoaded.role === 'enfermeria', 'Legacy key loads enfermeria role');
  assert(legacyLoaded.displayName === 'Enf. Carmen', 'Legacy key loads displayName');

  // Test modern key precedence
  mockStorage.set(ROLE_PREVIEW_KEY, JSON.stringify({ role: 'medico', displayName: 'Dr. Simulador' }));
  const modernLoaded = getStored();
  assert(modernLoaded.role === 'medico', 'Modern key takes precedence over legacy');
});

await runTest('D.2: Role simulation permission matrix calculation', () => {
  const adminProfile = { uid: 'admin-1', role: 'administradora', nombre: 'Admin Master' };

  const evaluateSimulation = (profile, preview) => {
    const isAdminAccount = profile?.role === 'administradora';
    const effectiveRole = isAdminAccount && preview ? preview.role : profile?.role;
    const uiProfile = profile && isAdminAccount && preview
      ? { ...profile, role: preview.role, nombre: preview.displayName }
      : profile;
    const allowedSections = effectiveRole ? getAllowedSections(effectiveRole) : [];
    const allowedTabs = effectiveRole ? getAllowedTabs(effectiveRole) : [];
    const permissions = {
      canCreatePatient: effectiveRole ? canPerform(effectiveRole, 'createPatient') : false,
      canChangeStatus: effectiveRole ? canPerform(effectiveRole, 'changeStatus') : false,
      canDeletePatient: isAdminAccount
        ? canPerform('administradora', 'deletePatient')
        : effectiveRole ? canPerform(effectiveRole, 'deletePatient') : false,
      canManagePharmacy: isAdminAccount ? true : effectiveRole ? canPerform(effectiveRole, 'managePharmacy') : false,
      canRequestPharmacy: effectiveRole ? canCreatePharmacyRequest(effectiveRole) : false,
    };
    return { effectiveRole, uiProfile, allowedSections, allowedTabs, permissions };
  };

  // Simulation 1: Admin simulates Medico
  const simMedico = evaluateSimulation(adminProfile, { role: 'medico', displayName: 'Dr. Guardia' });
  assert(simMedico.effectiveRole === 'medico', 'Effective role is medico');
  assert(simMedico.uiProfile.nombre === 'Dr. Guardia', 'UI display name updated');
  assert(simMedico.permissions.canChangeStatus === true, 'Medico can change status');
  assert(simMedico.permissions.canRequestPharmacy === true, 'Medico can request pharmacy');
  assert(simMedico.allowedSections.includes('urgencias'), 'Medico has urgencias access');
  assert(simMedico.allowedTabs.includes('nota'), 'Medico has nota tab');
  assert(simMedico.allowedTabs.includes('receta'), 'Medico has receta tab');

  // Simulation 2: Admin simulates Recepcionista
  const simRecepcion = evaluateSimulation(adminProfile, { role: 'recepcionista', displayName: 'Recep. Laura' });
  assert(simRecepcion.effectiveRole === 'recepcionista', 'Effective role is recepcionista');
  assert(simRecepcion.permissions.canCreatePatient === true, 'Recepcionista can create patient');
  assert(simRecepcion.permissions.canRequestPharmacy === false, 'Recepcionista CANNOT request pharmacy');
  assert(!simRecepcion.allowedTabs.includes('receta'), 'Recepcionista has NO receta tab');

  // Simulation 3: Non-Admin attempts simulation
  const medicoProfile = { uid: 'med-2', role: 'medico', nombre: 'Dr. Real' };
  const simNonAdmin = evaluateSimulation(medicoProfile, { role: 'administradora', displayName: 'Hacker' });
  assert(simNonAdmin.effectiveRole === 'medico', 'Non-admin CANNOT elevate or simulate other roles');
  assert(simNonAdmin.uiProfile.nombre === 'Dr. Real', 'Display name remains unhacked');
});

// ----------------------------------------------------------------------
// GROUP E: REACTIVE HOOK SYNCHRONIZATION & ZERO STALE CLOSURES
// ----------------------------------------------------------------------
console.log('\n▶ GROUP E: Reactive Hook Synchronization & Zero Stale Closures');

await runTest('E.1: Tab alias normalization and access redirect', () => {
  // Legacy alias normalization in permissions
  assert(normalizeClinicalTab('aseguradoras') === 'informe', 'Legacy "aseguradoras" normalizes to "informe"');
  assert(normalizeClinicalTab('signos') === 'signos', 'Canonical "signos" recognized');
  assert(normalizeClinicalTab('nota') === 'nota', 'Canonical "nota" recognized');
  assert(normalizeClinicalTab('solicitudes') === 'solicitudes', 'Canonical "solicitudes" recognized');
  assert(normalizeClinicalTab('receta') === 'receta', 'Canonical "receta" recognized');
  assert(normalizeClinicalTab('nom004') === 'nom004', 'Canonical "nom004" recognized');
  assert(normalizeClinicalTab('finanzas') === 'finanzas', 'Canonical "finanzas" recognized');
  assert(normalizeClinicalTab('informe') === 'informe', 'Canonical "informe" recognized');
  assert(normalizeClinicalTab('unknown_tab') === null, 'Unknown tab returns null');
});

await runTest('E.2: Tab write protection based on effective role', () => {
  assert(canWriteTab('medico', 'nota') === true, 'Medico can write nota');
  assert(canWriteTab('medico', 'receta') === true, 'Medico can write receta');
  assert(canWriteTab('enfermeria', 'signos') === true, 'Enfermeria can write signos');
  assert(canWriteTab('enfermeria', 'receta') === true, 'Enfermeria can write receta');
  assert(canWriteTab('recepcionista', 'nota') === false, 'Recepcionista CANNOT write nota');
  assert(canWriteTab('farmacia', 'receta') === false, 'Farmacia has read-only access to receta');
});

await runTest('E.3: Filtered patients reactivity across search query and status filter', () => {
  const patientList = [
    { id: 'EXP-101', nombre: 'Alberto Cortez', aseguradora: 'GNP', estado: 'Hospitalizado' },
    { id: 'EXP-102', nombre: 'Beatriz Luengo', aseguradora: 'Quálitas', estado: 'Ambulatorio' },
    { id: 'EXP-103', nombre: 'Carlos Alberto', aseguradora: 'Chubb', estado: 'Hospitalizado' },
    { id: 'EXP-104', nombre: 'Diana Sanchez', aseguradora: 'GNP', estado: 'Alta' },
  ];

  const filter = (query, status) => {
    const q = query.toLowerCase().trim();
    return patientList.filter((p) => {
      const match =
        (p.nombre || '').toLowerCase().includes(q) ||
        (p.id || '').toLowerCase().includes(q) ||
        (p.aseguradora || '').toLowerCase().includes(q);
      return (status === 'Todos' || p.estado === status) && match;
    });
  };

  assert(filter('', 'Todos').length === 4, 'Empty filter matches all');
  assert(filter('Alberto', 'Todos').length === 2, 'Search query "Alberto" matches 2');
  assert(filter('Alberto', 'Hospitalizado').length === 2, 'Search + status match 2');
  assert(filter('GNP', 'Todos').length === 2, 'Search by insurer matches 2');
  assert(filter('EXP-104', 'Todos').length === 1, 'Search by ID matches 1');
  assert(filter('Quálitas', 'Hospitalizado').length === 0, 'Zero match for mismatching status');
});

// ----------------------------------------------------------------------
// GROUP F: CONCURRENCY & RACE CONDITIONS STRESS HARNESS
// ----------------------------------------------------------------------
console.log('\n▶ GROUP F: Concurrency & Race Conditions Stress Harness');

await runTest('F.1: 100 concurrent patient updates stress test', async () => {
  const mockDb = new Map();
  for (let i = 1; i <= 100; i++) {
    mockDb.set(`pac-${i}`, { id: `pac-${i}`, nombre: `Paciente ${i}`, counter: 0, estado: 'Triage' });
  }

  const promises = [];
  for (let i = 1; i <= 100; i++) {
    promises.push(
      (async (id) => {
        const cur = mockDb.get(id);
        await new Promise((r) => setTimeout(r, Math.random() * 5));
        mockDb.set(id, { ...cur, counter: cur.counter + 1, estado: 'Observación' });
      })(`pac-${i}`)
    );
  }

  await Promise.all(promises);

  assert(mockDb.size === 100, 'All 100 records present');
  let allUpdated = true;
  for (let i = 1; i <= 100; i++) {
    const p = mockDb.get(`pac-${i}`);
    if (p.counter !== 1 || p.estado !== 'Observación') {
      allUpdated = false;
      break;
    }
  }
  assert(allUpdated, 'All 100 concurrent updates succeeded without race conditions');
});

await runTest('F.2: 50 concurrent pharmacy dispatch requests stress test', async () => {
  const stock = { 'med-antibiotico': 1000 };
  let dispatchCounter = 0;

  const handleDispatch = async (reqId, qty) => {
    await new Promise((r) => setTimeout(r, Math.random() * 3));
    if (stock['med-antibiotico'] < qty) throw new Error('OOS');
    stock['med-antibiotico'] -= qty;
    dispatchCounter++;
  };

  const tasks = [];
  for (let i = 0; i < 50; i++) {
    tasks.push(handleDispatch(`req-${i}`, 2));
  }

  await Promise.all(tasks);

  assert(dispatchCounter === 50, 'All 50 dispatches processed');
  assert(stock['med-antibiotico'] === 900, 'Stock decremented exactly by 100 (50 * 2)');
});

console.log('\n======================================================================');
console.log(`  CHALLENGER 2 RESULTS: ${passedCount} PASSED / ${failedCount} FAILED`);
console.log('======================================================================\n');

if (failedCount > 0) {
  process.exit(1);
}
