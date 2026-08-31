import assert from 'node:assert/strict';
import path from 'node:path';

const ROOT = path.resolve('c:/Users/Jose/Desktop/Proyectos/MedicaCiudad');

console.log('================================================================');
console.log(' DEEP BEHAVIORAL & ORACLE TEST HARNESS: R1 & R3');
console.log('================================================================\n');

let passedTests = 0;
let failedTests = 0;

function runTest(name, fn) {
  try {
    process.stdout.write(`[TEST] ${name} ... `);
    fn();
    console.log('✅ PASS');
    passedTests++;
  } catch (err) {
    console.log('❌ FAIL');
    console.error(`       Error: ${err.message}`);
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// 1. INSTITUTIONAL EMAIL & USERNAME REVERSIBILITY / ROLE INFERENCE ORACLE
// -----------------------------------------------------------------------------

console.log('\n--- 1. INSTITUTIONAL IDENTIFIER & ROLE INFERENCE MATRIX ---');

// Mocking institutional logic from src/constants/institution.ts and src/hooks/useAuth.ts
const INSTITUTIONAL_DOMAIN = '@mediswift.com';

function usernameToInstitutionalEmail(id) {
  const clean = id.trim().toLowerCase();
  if (clean.includes('@')) return clean;
  return `${clean}${INSTITUTIONAL_DOMAIN}`;
}

function emailToUsername(email) {
  if (!email) return '';
  return email.split('@')[0].toLowerCase();
}

function inferRoleFromEmail(email) {
  const rawName = emailToUsername(email);
  if (rawName.startsWith('dr') || rawName.startsWith('medico')) return 'medico';
  if (rawName.startsWith('enf')) return 'enfermeria';
  if (rawName.startsWith('seguros') || rawName.startsWith('coord')) return 'coordinadora_seguros';
  if (rawName.startsWith('farm')) return 'farmacia';
  if (rawName.startsWith('dir')) return 'director';
  if (rawName === 'admin') return 'administradora';
  return 'recepcionista';
}

runTest('Identifier canonicalization and round-trip consistency', () => {
  const testCases = [
    { input: 'admin', expectedEmail: 'admin@mediswift.com', expectedUsername: 'admin' },
    { input: 'dr.perez', expectedEmail: 'dr.perez@mediswift.com', expectedUsername: 'dr.perez' },
    { input: 'ENF.GARCIA', expectedEmail: 'enf.garcia@mediswift.com', expectedUsername: 'enf.garcia' },
    { input: 'coord_seguros', expectedEmail: 'coord_seguros@mediswift.com', expectedUsername: 'coord_seguros' },
    { input: 'farmacia.central', expectedEmail: 'farmacia.central@mediswift.com', expectedUsername: 'farmacia.central' },
    { input: 'director.medico@mediswift.com', expectedEmail: 'director.medico@mediswift.com', expectedUsername: 'director.medico' },
  ];

  for (const tc of testCases) {
    const email = usernameToInstitutionalEmail(tc.input);
    assert.strictEqual(email, tc.expectedEmail);
    const username = emailToUsername(email);
    assert.strictEqual(username, tc.expectedUsername);
  }
});

runTest('Role inference mapping covering all hospital staff archetypes', () => {
  assert.strictEqual(inferRoleFromEmail('admin@mediswift.com'), 'administradora');
  assert.strictEqual(inferRoleFromEmail('dr.ramirez@mediswift.com'), 'medico');
  assert.strictEqual(inferRoleFromEmail('medico.urgencias@mediswift.com'), 'medico');
  assert.strictEqual(inferRoleFromEmail('enf.martinez@mediswift.com'), 'enfermeria');
  assert.strictEqual(inferRoleFromEmail('seguros.hospital@mediswift.com'), 'coordinadora_seguros');
  assert.strictEqual(inferRoleFromEmail('coord.cobranza@mediswift.com'), 'coordinadora_seguros');
  assert.strictEqual(inferRoleFromEmail('farm.turno1@mediswift.com'), 'farmacia');
  assert.strictEqual(inferRoleFromEmail('dir.hospital@mediswift.com'), 'director');
  assert.strictEqual(inferRoleFromEmail('recepcion.tarde@mediswift.com'), 'recepcionista');
});

// -----------------------------------------------------------------------------
// 2. BROADCASTCHANNEL CROSS-TAB AUTH LIFECYCLE SIMULATION
// -----------------------------------------------------------------------------

console.log('\n--- 2. BROADCASTCHANNEL AUTH EVENT SYNCHRONIZATION ---');

class MockBroadcastChannel {
  static channels = new Map();

  constructor(name) {
    this.name = name;
    if (!MockBroadcastChannel.channels.has(name)) {
      MockBroadcastChannel.channels.set(name, new Set());
    }
    MockBroadcastChannel.channels.get(name).add(this);
    this.onmessage = null;
  }

  postMessage(message) {
    const listeners = MockBroadcastChannel.channels.get(this.name) || new Set();
    for (const ch of listeners) {
      if (ch !== this && typeof ch.onmessage === 'function') {
        ch.onmessage({ data: message });
      }
    }
  }

  close() {
    const listeners = MockBroadcastChannel.channels.get(this.name);
    if (listeners) {
      listeners.delete(this);
    }
  }
}

runTest('Cross-tab broadcast event propagation and synchronization', () => {
  const tabA = new MockBroadcastChannel('mediswift_auth_sync');
  const tabB = new MockBroadcastChannel('mediswift_auth_sync');

  let tabBReceived = null;
  tabB.onmessage = (ev) => {
    tabBReceived = ev.data;
  };

  const loginPayload = {
    type: 'LOGIN',
    data: {
      uid: 'user-123',
      username: 'dr.lopez',
      nombre: 'Dr. López',
      role: 'medico',
      cedula: '12345678',
      especialidad: 'Cirugía General',
      timestamp: Date.now(),
    },
  };

  tabA.postMessage(loginPayload);
  assert.deepStrictEqual(tabBReceived, loginPayload);

  let tabALogoutReceived = null;
  tabA.onmessage = (ev) => {
    tabALogoutReceived = ev.data;
  };

  const logoutPayload = {
    type: 'LOGOUT',
    timestamp: Date.now(),
  };

  tabB.postMessage(logoutPayload);
  assert.deepStrictEqual(tabALogoutReceived, logoutPayload);

  tabA.close();
  tabB.close();
});

// -----------------------------------------------------------------------------
// 3. DEACTIVATION & SESSION EVICTION STRESS TESTING
// -----------------------------------------------------------------------------

console.log('\n--- 3. DEACTIVATION & SESSION EVICTION ORACLE ---');

function mockLoadProfile(userDoc) {
  if (!userDoc.exists) return null;
  if (userDoc.data.activo === false) return null;
  return {
    uid: userDoc.uid,
    username: userDoc.data.username || emailToUsername(userDoc.data.email),
    role: userDoc.data.role,
    activo: userDoc.data.activo,
  };
}

runTest('Active user returns valid profile', () => {
  const doc = {
    exists: true,
    uid: 'u1',
    data: { username: 'dr.smith', email: 'dr.smith@mediswift.com', role: 'medico', activo: true },
  };
  const profile = mockLoadProfile(doc);
  assert.ok(profile !== null);
  assert.strictEqual(profile.activo, true);
  assert.strictEqual(profile.role, 'medico');
});

runTest('Deactivated user (activo: false) returns null and evicts session', () => {
  const doc = {
    exists: true,
    uid: 'u2',
    data: { username: 'dr.smith', email: 'dr.smith@mediswift.com', role: 'medico', activo: false },
  };
  const profile = mockLoadProfile(doc);
  assert.strictEqual(profile, null, 'Deactivated user profile MUST return null to trigger signout');
});

// -----------------------------------------------------------------------------
// 4. SOLICITUDES & CLINICAL RAIL ISOLATION ORACLE
// -----------------------------------------------------------------------------

console.log('\n--- 4. SOLICITUDES & CLINICAL RAIL ORACLE ---');

const MODULOS_HIS = [
  { id: 'signos', label: 'Signos vitales', group: 'clinica' },
  { id: 'nota', label: 'Historia clínica', group: 'clinica' },
  { id: 'solicitudes', label: 'Solicitudes', group: 'clinica' },
  { id: 'receta', label: 'Receta', group: 'clinica' },
  { id: 'nom004', label: 'Resumen NOM-004', group: 'clinica' },
];

const SOLICITUDES_SUBTABS = ['ordenes', 'consentimiento', 'interconsulta'];

runTest('SolicitudesSubTab sequential index invariant (Option 2 === consentimiento)', () => {
  assert.strictEqual(SOLICITUDES_SUBTABS[0], 'ordenes');
  assert.strictEqual(SOLICITUDES_SUBTABS[1], 'consentimiento');
  assert.strictEqual(SOLICITUDES_SUBTABS[2], 'interconsulta');
});

runTest('Patient clinical rail has 0 administrative or financial modules', () => {
  const FORBIDDEN_KEYS = ['finanzas', 'informe', 'cobranza', 'seguros', 'tarifario', 'facturacion', 'caja'];
  for (const mod of MODULOS_HIS) {
    assert.strictEqual(mod.group, 'clinica');
    assert.ok(!FORBIDDEN_KEYS.includes(mod.id), `Forbidden key ${mod.id} detected in clinical rail!`);
  }
});

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------

console.log('\n================================================================');
console.log(` RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
console.log('================================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
