/**
 * MediSwift & AcheSwift — Zero-Flash Boot, Clinic Session Isolation & Print Unification Test Suite
 *
 * Usage:
 *   npx tsx scripts/test-zero-flash-isolation.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

// Minimal browser storage shim for synchronous boot/session tests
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
globalThis.window = {
  location: { search: '' },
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

const {
  normalizeSwiftTenantId,
  isCustomHospitalLogoUrl,
  persistBootBrandingSnapshot,
  resolveBootBrandingSnapshot,
  resolveInitialSessionTenantId,
} = await import('../src/utils/bootBrandingSync.ts');

const { getAcheClinicNamespace } = await import('../src/services/acheSwiftSyncService.ts');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('\n=== Zero-Flash Branding, Tenant Session Isolation & Twin Sync Verification ===\n');

test('normalizeSwiftTenantId defaults cold/neutral aliases to mediswift-flagship (never medicaciudad)', () => {
  assert.equal(normalizeSwiftTenantId(''), 'mediswift-flagship');
  assert.equal(normalizeSwiftTenantId(null), 'mediswift-flagship');
  assert.equal(normalizeSwiftTenantId('mediswift'), 'mediswift-flagship');
  assert.equal(normalizeSwiftTenantId('mediswift-general'), 'mediswift-flagship');
  assert.equal(normalizeSwiftTenantId('mediswift-flagship'), 'mediswift-flagship');
  assert.equal(normalizeSwiftTenantId('medicaciudad'), 'medicaciudad');
  assert.equal(normalizeSwiftTenantId('medica-de-la-ciudad'), 'medicaciudad');
  assert.equal(normalizeSwiftTenantId('Clinica San Jose'), 'clinicasanjose');
  assert.equal(normalizeSwiftTenantId('clinica-norte-01'), 'clinica-norte-01');
});

test('isCustomHospitalLogoUrl rejects default MediSwift/MedicaCiudad assets and accepts custom logos', () => {
  assert.equal(isCustomHospitalLogoUrl(''), false);
  assert.equal(isCustomHospitalLogoUrl('/mediswift-logo.png'), false);
  assert.equal(isCustomHospitalLogoUrl('/mediswift-logo-white.png'), false);
  assert.equal(isCustomHospitalLogoUrl('/logo-mediswift.png'), false);
  assert.equal(isCustomHospitalLogoUrl('/assets/logo-medicaciudad.svg'), false);
  assert.equal(isCustomHospitalLogoUrl('https://cdn.clinica-norte.mx/logo.png'), true);
  assert.equal(isCustomHospitalLogoUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='), true);
});

test('persistBootBrandingSnapshot isolates custom logos per clinic without cross-clinic bleed', () => {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();

  persistBootBrandingSnapshot('clinica-alfa', {
    logoUrl: 'https://alfa.example/logo.svg',
    displayName: 'Clínica Alfa',
    primary: '#112233',
    accent: '#00AA88',
    hydrated: true,
  });

  const alfa = resolveBootBrandingSnapshot('clinica-alfa');
  assert.ok(alfa);
  assert.equal(alfa.logoUrl, 'https://alfa.example/logo.svg');
  assert.equal(alfa.isCustomLogo, true);
  assert.equal(alfa.displayName, 'Clínica Alfa');

  // Unconfigured Clinic Beta must NOT inherit Clínica Alfa or default logo URL
  const beta = resolveBootBrandingSnapshot('clinica-beta');
  assert.equal(beta, null);
});

test('resolveInitialSessionTenantId prioritizes URL query -> sessionStorage -> localStorage -> flagship', () => {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();
  globalThis.window.location.search = '';
  assert.equal(resolveInitialSessionTenantId(), 'mediswift-flagship');

  globalThis.localStorage.setItem('mediswift_active_tenant_id', 'clinica-local');
  assert.equal(resolveInitialSessionTenantId(), 'clinica-local');

  // Tab-specific sessionStorage overrides another tab changing localStorage
  globalThis.sessionStorage.setItem('mediswift_session_tenant_id', 'clinica-tab-a');
  globalThis.localStorage.setItem('mediswift_active_tenant_id', 'clinica-tab-b');
  assert.equal(resolveInitialSessionTenantId(), 'clinica-tab-a');

  // Explicit URL query wins and updates sessionStorage
  globalThis.window.location.search = '?clinic=clinica-url';
  assert.equal(resolveInitialSessionTenantId(), 'clinica-url');
  assert.equal(globalThis.sessionStorage.getItem('mediswift_session_tenant_id'), 'clinica-url');
  globalThis.window.location.search = '';
});

test('getAcheClinicNamespace strictly isolates Firestore collections and localStorage keys per clinic', () => {
  const mc = getAcheClinicNamespace('medicaciudad');
  assert.equal(mc.patientsCol, 'patients');
  assert.equal(mc.pacientesGlobalCol, 'hc_pacientes_global');
  assert.equal(mc.colaCol, 'cola_recepcion');
  assert.deepEqual(mc.localHistorialKeys, ['hc_historial', 'hc_historial_v1']);

  const flagship = getAcheClinicNamespace('mediswift-flagship');
  assert.equal(flagship.patientsCol, 'mediswift_patients');
  assert.equal(flagship.pacientesGlobalCol, 'mediswift_hc_pacientes_global');
  assert.equal(flagship.colaCol, 'mediswift_cola_recepcion');
  assert.deepEqual(flagship.localHistorialKeys, ['hc_historial:mediswift-flagship']);

  const custom = getAcheClinicNamespace('clinica-sur');
  assert.equal(custom.patientsCol, 'hosp_clinica-sur_patients');
  assert.equal(custom.pacientesGlobalCol, 'hosp_clinica-sur_hc_pacientes_global');
  assert.equal(custom.colaCol, 'hosp_clinica-sur_cola_recepcion');
  assert.deepEqual(custom.localHistorialKeys, ['hc_historial:clinica-sur']);
});

test('Static guardrails verify 0ms boot flash & synchronous patient isolation in MediSwift + AcheSwift', () => {
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  assert.ok(!indexHtml.includes('src="/mediswift-logo.png"'), 'index.html must not hardcode src="/mediswift-logo.png"');
  assert.ok(indexHtml.includes('mediswift_boot_branding_v1'), 'index.html must hydrate boot branding synchronously');

  const splashTsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'SplashScreen.tsx'), 'utf8');
  assert.ok(!splashTsx.includes('mediswift-logo-white.png'), 'SplashScreen.tsx must not render default white MediSwift logo');

  const usePatientsTs = fs.readFileSync(path.join(REPO_ROOT, 'src', 'hooks', 'usePatients.ts'), 'utf8');
  assert.ok(
    usePatientsTs.includes('scopedState.uid === user.uid && scopedState.tenantId === activeTenantId'),
    'usePatients.ts must enforce render-synchronous UID + tenantId gate',
  );

  const appTsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'App.tsx'), 'utf8');
  assert.ok(
    appTsx.includes('usePatients(verifiedUser)'),
    'App.tsx must pass verifiedUser (not unhydrated auth user) to usePatients',
  );

  const publicAcheHtml = fs.readFileSync(path.join(REPO_ROOT, 'public', 'ache-swift', 'index.html'), 'utf8');
  assert.ok(
    publicAcheHtml.includes('ache_swift_session_clinic_id'),
    'public/ache-swift/index.html must isolate clinic session via ache_swift_session_clinic_id',
  );

  const publicAchePrintSuite = fs.readFileSync(
    path.join(REPO_ROOT, 'public', 'ache-swift', 'clinical-print-suite.js'),
    'utf8',
  );
  assert.ok(
    publicAchePrintSuite.includes('Documento Oficial'),
    'public/ache-swift/clinical-print-suite.js must include unified Documento Oficial print bar',
  );
});

console.log(`\nAll ${passed} Zero-Flash & Clinic Isolation checks PASSED.\n`);
process.exit(0);
