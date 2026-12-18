import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const RULES_PATH = path.join(ROOT_DIR, 'firestore.rules');

const PROJECT_ID = 'mediswift-rules-test';

function resolveEmulatorHostPort() {
  const raw = process.env.FIRESTORE_EMULATOR_HOST;
  if (raw && raw.includes(':')) {
    const [host, portStr] = raw.split(':');
    const port = Number(portStr);
    if (host && Number.isFinite(port) && port > 0) {
      return { host, port };
    }
  }
  return { host: '127.0.0.1', port: 8088 };
}

let testEnv;

function anonCtx(uid = 'anon-user') {
  return testEnv.authenticatedContext(uid, {
    firebase: { sign_in_provider: 'anonymous' },
  });
}

function userCtx(uid, claims = {}) {
  return testEnv.authenticatedContext(uid, {
    email: `${uid}@mediswift.test`,
    firebase: { sign_in_provider: 'password' },
    ...claims,
  });
}

async function seedFixture() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const futureTs = Timestamp.fromMillis(Date.now() + 600_000);
    const pastTs = Timestamp.fromMillis(Date.now() - 60_000);

    // Global platform & catalogs
    await setDoc(doc(db, 'domain_routes', 'clinica-a.mx'), {
      hostname: 'clinica-a.mx',
      institutionId: 'clinic-a',
      isPrimary: true,
      status: 'active',
    });
    await setDoc(doc(db, 'format_master_schemas', 's1'), {
      id: 's1',
      version: '1.0.0',
      title: 'Schema Maestro',
    });
    await setDoc(doc(db, 'plantillas_pdf', 't1'), {
      nombre: 'Qualitas Base',
      url: 'https://example.com/t1.pdf',
    });
    await setDoc(doc(db, 'insurance_templates', 'it1'), {
      nombre: 'Template 1',
    });
    await setDoc(doc(db, 'settings', 'hc_aseguradoras_cat'), {
      aseguradoras: ['Qualitas', 'GNP'],
    });
    await setDoc(doc(db, 'settings', 'system'), {
      maintenance: false,
    });
    await setDoc(doc(db, 'settings', 'insurers_migration'), {
      status: 'in_progress',
    });
    await setDoc(doc(db, 'settings', 'insurance_ai'), {
      enabled: false,
    });

    // Sensitive legacy /users & /settings & root PHI
    await setDoc(doc(db, 'settings', 'hc_admin_gate'), { hash: 'secret-hash' });
    await setDoc(doc(db, 'settings', 'tenant_fleet_registry'), { clinics: ['clinic-a', 'clinic-b'] });
    await setDoc(doc(db, 'users', 'u-legacy-only'), {
      uid: 'u-legacy-only',
      role: 'medico',
      activo: true,
      institutionId: 'clinic-a',
    });
    await setDoc(doc(db, 'users', 'u-medico-a'), {
      uid: 'u-medico-a',
      role: 'medico',
      activo: true,
      institutionId: 'clinic-a',
    });
    await setDoc(doc(db, 'patients', 'p1'), { nombre: 'Legacy Root Patient' });
    await setDoc(doc(db, 'mediswift_patients', 'p1'), { nombre: 'Legacy Flagship Patient' });
    await setDoc(doc(db, 'hosp_x_patients', 'p1'), { nombre: 'Legacy Hosp X Patient' });
    await setDoc(doc(db, 'hc_pacientes_global', 'p1'), { nombre: 'Legacy Global HC' });
    await setDoc(doc(db, 'cola_recepcion', 'c1'), { nombre: 'Legacy Cola' });
    await setDoc(doc(db, 'hc_papelera', 'h1'), { nombre: 'Legacy Papelera' });
    await setDoc(doc(db, 'meds', 'm1'), { nombre: 'Legacy Med' });
    await setDoc(doc(db, 'radiografias', 'r1'), { patientId: 'p1' });

    // Platform admin registry (does NOT grant SuperAdmin without Custom Claim)
    await setDoc(doc(db, 'platform_admins', 'u-db-only-superadmin'), {
      uid: 'u-db-only-superadmin',
      active: true,
      nombre: 'Solo DB sin claim',
    });
    await setDoc(doc(db, 'platform_admins', 'u-superadmin-granted'), {
      uid: 'u-superadmin-granted',
      active: true,
      nombre: 'SuperAdmin Auditado',
    });

    // Institutions A and B
    for (const instId of ['clinic-a', 'clinic-b']) {
      await setDoc(doc(db, 'institutions', instId), {
        id: instId,
        nombre: `Clinica ${instId}`,
      });
      await setDoc(doc(db, 'institutions', instId, 'config', 'design'), {
        brandName: `Brand ${instId}`,
      });
      await setDoc(doc(db, 'institutions', instId, 'config', 'operations'), {
        requirePin: true,
      });
      await setDoc(doc(db, 'institutions', instId, 'config', 'catalogs'), {
        doctors: ['Dr. Uno'],
      });
      await setDoc(doc(db, 'institutions', instId, 'patients', 'p1'), {
        id: 'p1',
        institutionId: instId,
        nombre: `Paciente ${instId}`,
      });
      await setDoc(doc(db, 'institutions', instId, 'patients', 'p1', 'clinicalDocuments', 'd1'), {
        id: 'd1',
        patientId: 'p1',
        institutionId: instId,
        status: 'borrador',
      });
      await setDoc(doc(db, 'institutions', instId, 'patients', 'p1', 'clinicalNotes', 'n1'), {
        id: 'n1',
        patientId: 'p1',
        status: 'borrador',
        body: 'Nota inicial',
      });
      await setDoc(doc(db, 'institutions', instId, 'clinical_drafts', 'p1__hc'), {
        patientKey: 'p1',
        formatType: 'hc',
        institutionId: instId,
        data: { motivo: 'Control' },
      });
      await setDoc(doc(db, 'institutions', instId, 'radiografias', 'rx1'), {
        patientId: 'p1',
        institutionId: instId,
        storagePath: `institutions/${instId}/dicom/rx1.dcm`,
      });
      await setDoc(doc(db, 'institutions', instId, 'beds', 'b1'), {
        numero: '101',
        status: 'disponible',
      });
      await setDoc(doc(db, 'institutions', instId, 'meds', 'm1'), {
        nombre: 'Paracetamol 500mg',
        stock: 20,
      });
      await setDoc(doc(db, 'institutions', instId, 'pharmacy_requests', 'pr1'), {
        patientId: 'p1',
        status: 'pendiente',
      });
      await setDoc(doc(db, 'institutions', instId, 'auxiliary_requests', 'ax1'), {
        patientId: 'p1',
        type: 'laboratorio',
        status: 'pendiente',
      });
      await setDoc(doc(db, 'institutions', instId, 'ache_queue', 'q1'), {
        patientId: 'p1',
        estado: 'En espera',
      });
      await setDoc(doc(db, 'institutions', instId, 'audit_logs', 'a1'), {
        action: 'view',
        patientId: 'p1',
      });
      await setDoc(doc(db, 'institutions', instId, 'presence', 'u-medico-a'), {
        online: true,
      });
    }

    // Clinic A employees
    await setDoc(doc(db, 'institutions', 'clinic-a', 'employees', 'u-admin-a'), {
      uid: 'u-admin-a',
      institutionId: 'clinic-a',
      role: 'administradora',
      activo: true,
      nombre: 'Admin A',
    });
    await setDoc(doc(db, 'institutions', 'clinic-a', 'employees', 'u-medico-a'), {
      uid: 'u-medico-a',
      institutionId: 'clinic-a',
      role: 'medico',
      activo: true,
      nombre: 'Medico A',
    });
    await setDoc(doc(db, 'institutions', 'clinic-a', 'employees', 'u-recep-a'), {
      uid: 'u-recep-a',
      institutionId: 'clinic-a',
      role: 'recepcionista',
      activo: true,
      nombre: 'Recepcion A',
    });
    await setDoc(doc(db, 'institutions', 'clinic-a', 'employees', 'u-farm-a'), {
      uid: 'u-farm-a',
      institutionId: 'clinic-a',
      role: 'farmacia',
      activo: true,
      nombre: 'Farmacia A',
    });
    await setDoc(doc(db, 'institutions', 'clinic-a', 'employees', 'u-lab-a'), {
      uid: 'u-lab-a',
      institutionId: 'clinic-a',
      role: 'laboratorio',
      activo: true,
      nombre: 'Laboratorio A',
    });
    await setDoc(doc(db, 'institutions', 'clinic-a', 'employees', 'u-inactive-a'), {
      uid: 'u-inactive-a',
      institutionId: 'clinic-a',
      role: 'medico',
      activo: false,
      nombre: 'Inactivo A',
    });
    await setDoc(doc(db, 'institutions', 'clinic-a', 'employees', 'u-mismatch-a'), {
      uid: 'u-mismatch-a',
      institutionId: 'clinic-b',
      role: 'medico',
      activo: true,
      nombre: 'Mismatch A',
    });
    await setDoc(doc(db, 'institutions', 'clinic-a', 'employees', 'u-missing-inst-a'), {
      uid: 'u-missing-inst-a',
      role: 'medico',
      activo: true,
      nombre: 'Sin institutionId',
    });

    // Clinic B employee
    await setDoc(doc(db, 'institutions', 'clinic-b', 'employees', 'u-medico-b'), {
      uid: 'u-medico-b',
      institutionId: 'clinic-b',
      role: 'medico',
      activo: true,
      nombre: 'Medico B',
    });

    // SuperAdmin grants
    await setDoc(doc(db, 'institutions', 'clinic-a', 'superadmin_grants', 'u-superadmin-granted'), {
      uid: 'u-superadmin-granted',
      institutionId: 'clinic-a',
      active: true,
      expiresAt: futureTs,
      auditLogId: 'grant-audit-001',
    });
    await setDoc(doc(db, 'institutions', 'clinic-a', 'superadmin_grants', 'u-superadmin-expired'), {
      uid: 'u-superadmin-expired',
      institutionId: 'clinic-a',
      active: true,
      expiresAt: pastTs,
      auditLogId: 'grant-audit-002',
    });
    await setDoc(doc(db, 'institutions', 'clinic-a', 'superadmin_grants', 'u-superadmin-noaudit'), {
      uid: 'u-superadmin-noaudit',
      institutionId: 'clinic-a',
      active: true,
      expiresAt: futureTs,
      auditLogId: '',
    });
  });
}

before(async () => {
  setLogLevel('error');
  const { host, port } = resolveEmulatorHostPort();
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(RULES_PATH, 'utf8'),
      host,
      port,
    },
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedFixture();
});

test('1. No autenticados y cuentas anónimas: pre-auth limitado y rechazo total de anónimos', async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(unauthDb, 'domain_routes', 'clinica-a.mx')));
  await assertSucceeds(getDoc(doc(unauthDb, 'institutions', 'clinic-a', 'config', 'design')));
  await assertFails(getDocs(collection(unauthDb, 'domain_routes')));
  await assertFails(getDoc(doc(unauthDb, 'institutions', 'clinic-a', 'config', 'operations')));
  await assertFails(getDoc(doc(unauthDb, 'institutions', 'clinic-a', 'patients', 'p1')));

  const anonDb = anonCtx('anon-station').firestore();
  await assertFails(getDoc(doc(anonDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertFails(setDoc(doc(anonDb, 'institutions', 'clinic-a', 'patients', 'p-anon'), { nombre: 'Anon' }));
  await assertFails(getDoc(doc(anonDb, 'institutions', 'clinic-a', 'ache_queue', 'q1')));
  await assertFails(setDoc(doc(anonDb, 'institutions', 'clinic-a', 'ache_queue', 'q-anon'), { estado: 'En espera' }));
  await assertFails(getDoc(doc(anonDb, 'institutions', 'clinic-a', 'config', 'operations')));
  await assertFails(getDoc(doc(anonDb, 'patients', 'p1')));
  await assertFails(getDoc(doc(anonDb, 'settings', 'hc_admin_gate')));
  await assertFails(getDoc(doc(anonDb, 'plantillas_pdf', 't1')));
  await assertFails(getDoc(doc(anonDb, 'users', 'u-medico-a')));
});

test('2. Aislamiento estricto cross-tenant (Clínica A vs Clínica B)', async () => {
  const medicoADb = userCtx('u-medico-a').firestore();
  const adminADb = userCtx('u-admin-a').firestore();

  // Positivo en Clínica A
  await assertSucceeds(getDoc(doc(medicoADb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertSucceeds(getDoc(doc(medicoADb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'n1')));
  await assertSucceeds(getDoc(doc(medicoADb, 'institutions', 'clinic-a', 'radiografias', 'rx1')));
  await assertSucceeds(getDoc(doc(adminADb, 'institutions', 'clinic-a', 'config', 'operations')));

  // Negativo en Clínica B (get, list, create, update, delete)
  const deniedReads = [
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'patients', 'p1')),
    () => getDocs(collection(medicoADb, 'institutions', 'clinic-b', 'patients')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'patients', 'p1', 'clinicalDocuments', 'd1')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'patients', 'p1', 'clinicalNotes', 'n1')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'clinical_drafts', 'p1__hc')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'radiografias', 'rx1')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'beds', 'b1')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'meds', 'm1')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'pharmacy_requests', 'pr1')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'auxiliary_requests', 'ax1')),
    () => getDoc(doc(adminADb, 'institutions', 'clinic-b', 'config', 'operations')),
    () => getDocs(collection(adminADb, 'institutions', 'clinic-b', 'employees')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'ache_queue', 'q1')),
    () => getDoc(doc(adminADb, 'institutions', 'clinic-b', 'audit_logs', 'a1')),
    () => getDoc(doc(medicoADb, 'institutions', 'clinic-b', 'presence', 'u-medico-a')),
  ];
  for (const runOp of deniedReads) {
    await assertFails(runOp());
  }

  const deniedWrites = [
    () => setDoc(doc(medicoADb, 'institutions', 'clinic-b', 'patients', 'p-x'), { institutionId: 'clinic-b', nombre: 'Cross' }),
    () => updateDoc(doc(medicoADb, 'institutions', 'clinic-b', 'patients', 'p1'), { nombre: 'Hack' }),
    () => setDoc(doc(medicoADb, 'institutions', 'clinic-b', 'patients', 'p1', 'clinicalNotes', 'n-x'), { status: 'borrador' }),
    () => setDoc(doc(medicoADb, 'institutions', 'clinic-b', 'clinical_drafts', 'p1__x'), { institutionId: 'clinic-b' }),
    () => setDoc(doc(adminADb, 'institutions', 'clinic-b', 'config', 'operations'), { hacked: true }),
    () => setDoc(doc(adminADb, 'institutions', 'clinic-b', 'employees', 'u-hack'), { institutionId: 'clinic-b', role: 'administradora', activo: true }),
    () => deleteDoc(doc(adminADb, 'institutions', 'clinic-b', 'beds', 'b1')),
    () => setDoc(doc(medicoADb, 'institutions', 'clinic-b', 'ache_queue', 'q-x'), { estado: 'x' }),
    () => setDoc(doc(medicoADb, 'institutions', 'clinic-b', 'audit_logs', 'a-x'), { action: 'hack' }),
  ];
  for (const runOp of deniedWrites) {
    await assertFails(runOp());
  }
});

test('3. Empleado inactivo, tenant discrepante y usuario sin membresía institucional', async () => {
  const inactiveDb = userCtx('u-inactive-a').firestore();
  const mismatchDb = userCtx('u-mismatch-a').firestore();
  const missingInstDb = userCtx('u-missing-inst-a').firestore();
  const legacyOnlyDb = userCtx('u-legacy-only').firestore();

  for (const db of [inactiveDb, mismatchDb, missingInstDb, legacyOnlyDb]) {
    await assertFails(getDoc(doc(db, 'institutions', 'clinic-a', 'patients', 'p1')));
    await assertFails(getDocs(collection(db, 'institutions', 'clinic-a', 'patients')));
    await assertFails(setDoc(doc(db, 'institutions', 'clinic-a', 'patients', 'p-new'), { institutionId: 'clinic-a', nombre: 'X' }));
    await assertFails(getDoc(doc(db, 'institutions', 'clinic-a', 'config', 'operations')));
  }
});

test('4. RBAC por operación dentro de clinic-a', async () => {
  // Recepcionista
  const recepDb = userCtx('u-recep-a').firestore();
  await assertSucceeds(getDoc(doc(recepDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertSucceeds(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'patients', 'p-rec'), { institutionId: 'clinic-a', nombre: 'Nuevo' }));
  await assertSucceeds(updateDoc(doc(recepDb, 'institutions', 'clinic-a', 'patients', 'p1'), { telefono: '5551234' }));
  await assertSucceeds(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'agenda', 'ag1'), { title: 'Cita' }));
  await assertSucceeds(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'beds', 'b2'), { numero: '102' }));
  await assertFails(deleteDoc(doc(recepDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertFails(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'n-rec'), { status: 'borrador' }));
  await assertFails(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalDocuments', 'd-rec'), { status: 'borrador', institutionId: 'clinic-a' }));
  await assertFails(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'clinical_drafts', 'p1__rec'), { institutionId: 'clinic-a' }));
  await assertFails(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'meds', 'm2'), { nombre: 'X' }));
  await assertFails(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'purchase_orders', 'po1'), { status: 'Borrador', requestedByUid: 'u-recep-a' }));
  await assertFails(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'config', 'operations'), { x: 1 }));
  await assertFails(setDoc(doc(recepDb, 'institutions', 'clinic-a', 'employees', 'u-new'), { institutionId: 'clinic-a', role: 'medico', activo: true }));

  // Médico
  const medDb = userCtx('u-medico-a').firestore();
  await assertSucceeds(getDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertSucceeds(updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1'), { diagnostico: 'Gastritis' }));
  await assertSucceeds(setDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'n-med'), { status: 'borrador', body: 'Evolución' }));
  await assertSucceeds(setDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalDocuments', 'd-med'), { status: 'borrador', institutionId: 'clinic-a', patientId: 'p1' }));
  await assertSucceeds(setDoc(doc(medDb, 'institutions', 'clinic-a', 'clinical_drafts', 'p1__evol'), { institutionId: 'clinic-a', patientKey: 'p1' }));
  await assertSucceeds(setDoc(doc(medDb, 'institutions', 'clinic-a', 'auxiliary_requests', 'ax-med'), { patientId: 'p1', type: 'laboratorio', status: 'pendiente' }));
  await assertSucceeds(setDoc(doc(medDb, 'institutions', 'clinic-a', 'pharmacy_requests', 'pr-med'), { patientId: 'p1', status: 'pendiente' }));
  await assertFails(setDoc(doc(medDb, 'institutions', 'clinic-a', 'meds', 'm-med'), { nombre: 'X' }));
  await assertFails(setDoc(doc(medDb, 'institutions', 'clinic-a', 'config', 'operations'), { x: 1 }));
  await assertFails(setDoc(doc(medDb, 'institutions', 'clinic-a', 'employees', 'u-new'), { institutionId: 'clinic-a', role: 'medico', activo: true }));
  await assertFails(setDoc(doc(medDb, 'institutions', 'clinic-a', 'radiografias', 'rx-new'), { patientId: 'p1' }));
  await assertFails(deleteDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  // Auto-escalamiento prohibido
  await assertFails(updateDoc(doc(medDb, 'institutions', 'clinic-a', 'employees', 'u-medico-a'), { role: 'administradora' }));
  await assertFails(updateDoc(doc(medDb, 'institutions', 'clinic-a', 'employees', 'u-medico-a'), { institutionId: 'clinic-b' }));
  await assertFails(updateDoc(doc(medDb, 'institutions', 'clinic-a', 'employees', 'u-medico-a'), { activo: false }));

  // Farmacia
  const farmDb = userCtx('u-farm-a').firestore();
  await assertSucceeds(getDoc(doc(farmDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertSucceeds(setDoc(doc(farmDb, 'institutions', 'clinic-a', 'meds', 'm-farm'), { nombre: 'Ibuprofeno', stock: 10 }));
  await assertSucceeds(setDoc(doc(farmDb, 'institutions', 'clinic-a', 'suppliers', 'sup1'), { nombre: 'Distribuidora' }));
  await assertSucceeds(setDoc(doc(farmDb, 'institutions', 'clinic-a', 'purchase_orders', 'po1'), { status: 'Borrador', requestedByUid: 'u-farm-a' }));
  await assertSucceeds(setDoc(doc(farmDb, 'institutions', 'clinic-a', 'pharmacy_requests', 'pr-farm'), { patientId: 'p1', status: 'despachado' }));
  await assertFails(setDoc(doc(farmDb, 'institutions', 'clinic-a', 'patients', 'p-farm'), { institutionId: 'clinic-a', nombre: 'No' }));
  await assertFails(setDoc(doc(farmDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'n-farm'), { status: 'borrador' }));
  await assertFails(setDoc(doc(farmDb, 'institutions', 'clinic-a', 'config', 'operations'), { x: 1 }));
  await assertFails(setDoc(doc(farmDb, 'institutions', 'clinic-a', 'employees', 'u-new'), { institutionId: 'clinic-a', role: 'farmacia', activo: true }));

  // Laboratorio
  const labDb = userCtx('u-lab-a').firestore();
  await assertSucceeds(getDoc(doc(labDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertSucceeds(setDoc(doc(labDb, 'institutions', 'clinic-a', 'auxiliary_requests', 'ax-lab'), { patientId: 'p1', type: 'laboratorio', status: 'pendiente' }));
  await assertSucceeds(updateDoc(doc(labDb, 'institutions', 'clinic-a', 'auxiliary_requests', 'ax1'), { status: 'completado' }));
  await assertSucceeds(updateDoc(doc(labDb, 'institutions', 'clinic-a', 'patients', 'p1'), { ultimoResultadoLab: 'Normal' }));
  await assertFails(setDoc(doc(labDb, 'institutions', 'clinic-a', 'patients', 'p-lab'), { institutionId: 'clinic-a', nombre: 'No' }));
  await assertFails(setDoc(doc(labDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'n-lab'), { status: 'borrador' }));
  await assertFails(setDoc(doc(labDb, 'institutions', 'clinic-a', 'meds', 'm-lab'), { nombre: 'No' }));

  // Administradora
  const adminDb = userCtx('u-admin-a').firestore();
  await assertSucceeds(setDoc(doc(adminDb, 'institutions', 'clinic-a', 'config', 'operations'), { requirePin: false }));
  await assertSucceeds(setDoc(doc(adminDb, 'institutions', 'clinic-a', 'employees', 'u-nuevo-a'), { institutionId: 'clinic-a', role: 'enfermeria', activo: true }));
  await assertSucceeds(setDoc(doc(adminDb, 'institutions', 'clinic-a', 'announcements', 'ann1'), { titulo: 'Aviso' }));
  await assertSucceeds(setDoc(doc(adminDb, 'institutions', 'clinic-a', 'meds', 'm-admin'), { nombre: 'Omeprazol', stock: 5 }));
  await assertFails(deleteDoc(doc(adminDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertFails(updateDoc(doc(adminDb, 'institutions', 'clinic-a', 'audit_logs', 'a1'), { action: 'tamper' }));
  await assertFails(deleteDoc(doc(adminDb, 'institutions', 'clinic-a', 'audit_logs', 'a1')));
  await assertFails(setDoc(doc(adminDb, 'domain_routes', 'evil.mx'), { institutionId: 'clinic-a' }));
  await assertFails(setDoc(doc(adminDb, 'platform_admins', 'u-admin-a'), { active: true }));
  await assertFails(setDoc(doc(adminDb, 'institutions', 'clinic-a', 'superadmin_grants', 'u-admin-a'), { active: true }));
});

test('5. Flujo explícito y auditado de SuperAdmin (Custom Claims + Grant temporal)', async () => {
  // Usuario solo en /platform_admins sin Custom Claims -> DENEGADO
  const dbOnlyDb = userCtx('u-db-only-superadmin').firestore();
  await assertFails(getDocs(collection(dbOnlyDb, 'institutions')));
  await assertFails(setDoc(doc(dbOnlyDb, 'domain_routes', 'new.mx'), { institutionId: 'clinic-a' }));
  await assertFails(getDoc(doc(dbOnlyDb, 'institutions', 'clinic-a', 'patients', 'p1')));

  // SuperAdmin con claims pero SIN grant en clinic-a -> gobernanza OK, PHI DENEGADO
  const saNoGrantDb = userCtx('u-superadmin-nogrant', { superadmin: true, active: true }).firestore();
  await assertSucceeds(getDoc(doc(saNoGrantDb, 'institutions', 'clinic-a')));
  await assertSucceeds(setDoc(doc(saNoGrantDb, 'domain_routes', 'new.mx'), { institutionId: 'clinic-a', status: 'active' }));
  await assertSucceeds(setDoc(doc(saNoGrantDb, 'format_master_schemas', 's2'), { version: '2.0.0' }));
  await assertSucceeds(setDoc(doc(saNoGrantDb, 'settings', 'system'), { maintenance: true }));
  await assertFails(getDoc(doc(saNoGrantDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertFails(getDoc(doc(saNoGrantDb, 'institutions', 'clinic-a', 'meds', 'm1')));

  // SuperAdmin con claims + grant válido en clinic-a -> clinic-a OK, clinic-b PHI DENEGADO
  const saGrantedDb = userCtx('u-superadmin-granted', { superadmin: true, active: true }).firestore();
  await assertSucceeds(getDoc(doc(saGrantedDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertSucceeds(setDoc(doc(saGrantedDb, 'institutions', 'clinic-a', 'patients', 'p-sa'), { institutionId: 'clinic-a', nombre: 'SA' }));
  await assertFails(getDoc(doc(saGrantedDb, 'institutions', 'clinic-b', 'patients', 'p1')));
  // Auto-creación o edición de superadmin_grants desde cliente -> DENEGADO
  await assertFails(setDoc(doc(saGrantedDb, 'institutions', 'clinic-b', 'superadmin_grants', 'u-superadmin-granted'), {
    uid: 'u-superadmin-granted',
    institutionId: 'clinic-b',
    active: true,
    expiresAt: Timestamp.fromMillis(Date.now() + 600_000),
    auditLogId: 'fake',
  }));

  // Grant expirado o sin auditLogId -> DENEGADO en PHI
  const saExpiredDb = userCtx('u-superadmin-expired', { superadmin: true, active: true }).firestore();
  await assertFails(getDoc(doc(saExpiredDb, 'institutions', 'clinic-a', 'patients', 'p1')));

  const saNoAuditDb = userCtx('u-superadmin-noaudit', { superadmin: true, active: true }).firestore();
  await assertFails(getDoc(doc(saNoAuditDb, 'institutions', 'clinic-a', 'patients', 'p1')));
});

test('6. Operación legítima de AcheSwift por mecanismo autorizado (acheBridge por clínica)', async () => {
  const bridgeADb = userCtx('svc-ache-bridge-a', {
    acheBridge: true,
    institutionId: 'clinic-a',
  }).firestore();

  // Permitido en clinic-a
  await assertSucceeds(getDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertSucceeds(setDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'patients', 'p-as'), { institutionId: 'clinic-a', nombre: 'Desde AS' }));
  await assertSucceeds(updateDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'patients', 'p1'), { syncedFrom: 'ache-swift' }));
  await assertSucceeds(setDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'ache_queue', 'q2'), { patientId: 'p1', estado: 'En consulta' }));
  await assertSucceeds(setDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'auxiliary_requests', 'ax-as'), { patientId: 'p1', type: 'imagenologia', status: 'pendiente' }));
  await assertSucceeds(setDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'pharmacy_requests', 'pr-as'), { patientId: 'p1', status: 'pendiente' }));
  await assertSucceeds(getDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'config', 'catalogs')));
  await assertSucceeds(setDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'audit_logs', 'a-as'), { action: 'bridge_sync' }));
  await assertSucceeds(getDoc(doc(bridgeADb, 'plantillas_pdf', 't1')));
  await assertSucceeds(getDoc(doc(bridgeADb, 'settings', 'hc_aseguradoras_cat')));

  // Denegado fuera de su alcance o en clinic-b
  await assertFails(getDoc(doc(bridgeADb, 'institutions', 'clinic-b', 'patients', 'p1')));
  await assertFails(setDoc(doc(bridgeADb, 'institutions', 'clinic-b', 'patients', 'p-cross'), { institutionId: 'clinic-b' }));
  await assertFails(getDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'employees', 'u-medico-a')));
  await assertFails(deleteDoc(doc(bridgeADb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertFails(setDoc(doc(bridgeADb, 'plantillas_pdf', 't-hack'), { nombre: 'Hack' }));
  await assertFails(setDoc(doc(bridgeADb, 'settings', 'hc_aseguradoras_cat'), { aseguradoras: [] }));

  // Token anónimo con claims bridge -> DENEGADO
  const anonBridgeDb = testEnv.authenticatedContext('anon-bridge', {
    acheBridge: true,
    institutionId: 'clinic-a',
    firebase: { sign_in_provider: 'anonymous' },
  }).firestore();
  await assertFails(getDoc(doc(anonBridgeDb, 'institutions', 'clinic-a', 'patients', 'p1')));
  await assertFails(setDoc(doc(anonBridgeDb, 'institutions', 'clinic-a', 'ache_queue', 'q-anon'), { estado: 'x' }));
});

test('7. Clasificación de colecciones globales y cierre de legadas con PHI/config privada', async () => {
  const medDb = userCtx('u-medico-a').firestore();
  const anonDb = anonCtx('anon-2').firestore();

  // Legadas con PHI/config privada -> DENEGADAS
  const closedPaths = [
    ['patients', 'p1'],
    ['mediswift_patients', 'p1'],
    ['hosp_x_patients', 'p1'],
    ['hc_pacientes_global', 'p1'],
    ['cola_recepcion', 'c1'],
    ['hc_papelera', 'h1'],
    ['settings', 'hc_admin_gate'],
    ['settings', 'tenant_fleet_registry'],
    ['settings', 'insurers_migration'],
    ['settings', 'insurance_ai'],
    ['meds', 'm1'],
    ['radiografias', 'r1'],
  ];
  for (const [col, id] of closedPaths) {
    await assertFails(getDoc(doc(medDb, col, id)));
    await assertFails(setDoc(doc(medDb, col, id), { hack: true }));
    await assertFails(getDoc(doc(anonDb, col, id)));
  }

  // /users/{uid}: solo get propio (no list, no ajeno, no write)
  await assertSucceeds(getDoc(doc(medDb, 'users', 'u-medico-a')));
  await assertFails(getDoc(doc(medDb, 'users', 'u-legacy-only')));
  await assertFails(getDocs(collection(medDb, 'users')));
  await assertFails(setDoc(doc(medDb, 'users', 'u-medico-a'), { role: 'administradora' }));

  // Catálogos globales no-PHI: read para usuario autenticado no anónimo; write solo SuperAdmin
  const globalCatalogs = [
    ['plantillas_pdf', 't1'],
    ['insurance_templates', 'it1'],
    ['settings', 'hc_aseguradoras_cat'],
    ['format_master_schemas', 's1'],
    ['settings', 'system'],
  ];
  for (const [col, id] of globalCatalogs) {
    await assertSucceeds(getDoc(doc(medDb, col, id)));
    await assertFails(setDoc(doc(medDb, col, 'new-doc'), { nombre: 'Hack' }));
  }
});

test('8. Fase 4: sync_outbox durable, sync_metrics, sync_dead_letter y portal_pin_attempts', async () => {
  const medADb = userCtx('u-medico-a').firestore();
  const medBDb = userCtx('u-medico-b').firestore();
  const anonDb = anonCtx('anon-sync').firestore();

  const validOutboxDoc = {
    id: 'p1__5__upsert_patient',
    institutionId: 'clinic-a',
    patientId: 'p1',
    idempotencyKey: 'clinic-a:p1:5:upsert_patient',
    opType: 'upsert_patient',
    rev: 5,
    status: 'pending',
    attempts: 0,
    maxAttempts: 5,
    createdByUid: 'u-medico-a',
  };

  // Positivo: escritor clínico de clinic-a puede encolar pending con attempts=0 y leer su outbox
  await assertSucceeds(
    setDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_outbox', validOutboxDoc.id), validOutboxDoc),
  );
  await assertSucceeds(
    getDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_outbox', validOutboxDoc.id)),
  );

  // Negativo: el cliente NO puede actualizar ni borrar operaciones de outbox (solo Admin SDK worker)
  await assertFails(
    updateDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_outbox', validOutboxDoc.id), { status: 'delivered' }),
  );
  await assertFails(
    deleteDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_outbox', validOutboxDoc.id)),
  );

  // Negativo: no puede crear outbox con status != pending, attempts != 0 o createdByUid suplantado
  await assertFails(
    setDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_outbox', 'p1__6__upsert_patient'), {
      ...validOutboxDoc,
      id: 'p1__6__upsert_patient',
      status: 'delivered',
    }),
  );
  await assertFails(
    setDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_outbox', 'p1__7__upsert_patient'), {
      ...validOutboxDoc,
      id: 'p1__7__upsert_patient',
      createdByUid: 'otro-uid',
    }),
  );

  // Negativo cross-tenant y anónimo
  await assertFails(
    getDoc(doc(medBDb, 'institutions', 'clinic-a', 'sync_outbox', validOutboxDoc.id)),
  );
  await assertFails(
    setDoc(doc(medBDb, 'institutions', 'clinic-a', 'sync_outbox', 'p1__8__upsert_patient'), {
      ...validOutboxDoc,
      id: 'p1__8__upsert_patient',
      createdByUid: 'u-medico-b',
    }),
  );
  await assertFails(
    setDoc(doc(anonDb, 'institutions', 'clinic-a', 'sync_outbox', 'p1__9__upsert_patient'), {
      ...validOutboxDoc,
      id: 'p1__9__upsert_patient',
      createdByUid: 'anon-sync',
    }),
  );

  // sync_metrics y sync_dead_letter: lectura para empleados propios, escritura prohibida al cliente
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminDb = ctx.firestore();
    await setDoc(doc(adminDb, 'institutions', 'clinic-a', 'sync_metrics', 'summary'), {
      institutionId: 'clinic-a',
      deliveredCount: 1,
    });
    await setDoc(doc(adminDb, 'institutions', 'clinic-a', 'sync_dead_letter', 'dlq-1'), {
      id: 'dlq-1',
      institutionId: 'clinic-a',
      errorCode: 'PATIENT_NOT_FOUND',
    });
    await setDoc(doc(adminDb, 'institutions', 'clinic-a', 'portal_pin_attempts', 'hash-1'), {
      attempts: 2,
    });
  });

  await assertSucceeds(getDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_metrics', 'summary')));
  await assertSucceeds(getDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_dead_letter', 'dlq-1')));
  await assertFails(setDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_metrics', 'summary'), { deliveredCount: 999 }));
  await assertFails(setDoc(doc(medADb, 'institutions', 'clinic-a', 'sync_dead_letter', 'dlq-2'), { hack: true }));
  await assertFails(getDoc(doc(medBDb, 'institutions', 'clinic-a', 'sync_metrics', 'summary')));
  await assertFails(getDoc(doc(medADb, 'institutions', 'clinic-a', 'portal_pin_attempts', 'hash-1')));
  await assertFails(setDoc(doc(medADb, 'institutions', 'clinic-a', 'portal_pin_attempts', 'hash-1'), { attempts: 0 }));
});

test('9. Fase 5: cierre clínico con signedAtServer, plazo de gracia desde firma, admin y adenda', async () => {
  const medDb = userCtx('u-medico-a').firestore();
  const adminDb = userCtx('u-admin-a').firestore();
  const oldCreatedTs = Timestamp.fromMillis(Date.now() - 3 * 60 * 60 * 1000);
  const recentSignedTs = Timestamp.fromMillis(Date.now() - 5 * 60 * 1000);
  const expiredSignedTs = Timestamp.fromMillis(Date.now() - 35 * 60 * 1000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const rawDb = ctx.firestore();
    // 1. Borrador antiguo (creado hace 3h)
    await setDoc(doc(rawDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-old-draft'), {
      id: 'note-old-draft',
      patientId: 'p1',
      status: 'borrador',
      title: 'Nota previa',
      body: 'Borrador hace 3 horas',
      createdAt: new Date(oldCreatedTs.toMillis()).toISOString(),
      createdAtServer: oldCreatedTs,
      autorNombre: 'Medico A',
      autorUid: 'u-medico-a',
      addenda: [],
    });
    // 2. Nota cerrada reciente (borrador antiguo, pero firmada hace 5 min)
    await setDoc(doc(rawDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-recent-signed'), {
      id: 'note-recent-signed',
      patientId: 'p1',
      status: 'cerrada',
      isLocked: true,
      title: 'Nota reciente',
      body: 'Cuerpo firmado hace 5 min',
      createdAt: new Date(oldCreatedTs.toMillis()).toISOString(),
      createdAtServer: oldCreatedTs,
      signedAtServer: recentSignedTs,
      autorNombre: 'Medico A',
      autorUid: 'u-medico-a',
      addenda: [],
    });
    // 3. Nota cerrada fuera de plazo (firmada hace 35 min)
    await setDoc(doc(rawDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-expired-signed'), {
      id: 'note-expired-signed',
      patientId: 'p1',
      status: 'cerrada',
      isLocked: true,
      title: 'Nota vencida',
      body: 'Cuerpo firmado hace 35 min',
      createdAt: new Date(oldCreatedTs.toMillis()).toISOString(),
      createdAtServer: oldCreatedTs,
      signedAtServer: expiredSignedTs,
      autorNombre: 'Medico A',
      autorUid: 'u-medico-a',
      addenda: [],
    });
  });

  // Borrador antiguo editable y cerrable CON signedAtServer == request.time
  await assertSucceeds(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-old-draft'), {
      body: 'Borrador actualizado antes de firma',
      updatedAt: new Date().toISOString(),
      updatedAtServer: serverTimestamp(),
    }),
  );
  // Cerrar sin signedAtServer o con signedAtServer manipulado -> DENEGADO
  await assertFails(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-old-draft'), {
      status: 'cerrada',
      isLocked: true,
      closedAt: new Date().toISOString(),
    }),
  );
  await assertFails(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-old-draft'), {
      status: 'cerrada',
      isLocked: true,
      signedAtServer: expiredSignedTs,
    }),
  );
  // Cerrar correctamente con serverTimestamp() -> PERMITIDO
  await assertSucceeds(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-old-draft'), {
      status: 'cerrada',
      isLocked: true,
      closedAt: new Date().toISOString(),
      signedAtServer: serverTimestamp(),
      updatedAt: new Date().toISOString(),
      updatedAtServer: serverTimestamp(),
      hashIntegridad: 'sha-ok-1',
    }),
  );

  // Nota recién cerrada (<30m desde signedAtServer aunque borrador tenga 3h): edición permitida, campos inmutables protegidos
  await assertSucceeds(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-recent-signed'), {
      body: 'Corrección dentro de 30m desde firma',
      hashIntegridad: 'sha-ok-2',
      updatedAt: new Date().toISOString(),
      updatedAtServer: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-recent-signed'), {
      body: 'Hack de inmutabilidad',
      signedAtServer: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-recent-signed'), {
      status: 'borrador',
    }),
  );

  // Nota fuera de plazo (>30m desde firma): médico NO puede editar body, SÍ puede agregar adenda (+1)
  await assertFails(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-expired-signed'), {
      body: 'Edición tardía denegada',
      updatedAt: new Date().toISOString(),
      updatedAtServer: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-expired-signed'), {
      body: 'Trampa mezclada con adenda',
      addenda: [{ id: 'ad-1', texto: 'Aclaración' }],
      updatedAt: new Date().toISOString(),
      updatedAtServer: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-expired-signed'), {
      addenda: [{ id: 'ad-1', texto: 'Nota aclaratoria formal NOM-004' }],
      updatedAt: new Date().toISOString(),
      updatedAtServer: serverTimestamp(),
    }),
  );

  // Admin sí puede corregir fuera de plazo, pero sin mutar signedAtServer/createdAtServer ni borrar definitivo
  await assertSucceeds(
    updateDoc(doc(adminDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-expired-signed'), {
      body: 'Corrección administrativa auditada',
      updatedAt: new Date().toISOString(),
      updatedAtServer: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(adminDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-expired-signed'), {
      signedAtServer: serverTimestamp(),
    }),
  );
  await assertFails(
    deleteDoc(doc(adminDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-expired-signed')),
  );
  // Borrador sí puede eliminarse
  await assertSucceeds(
    setDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-temp-draft'), {
      status: 'borrador',
      body: 'Temporal',
    }),
  );
  await assertSucceeds(
    deleteDoc(doc(medDb, 'institutions', 'clinic-a', 'patients', 'p1', 'clinicalNotes', 'note-temp-draft')),
  );
});
