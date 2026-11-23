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
const metaTags = new Map();
globalThis.document = {
  querySelector: (sel) => {
    if (sel === 'meta[name="ms-locked-tenant"]' && metaTags.has('ms-locked-tenant')) {
      return { content: metaTags.get('ms-locked-tenant') };
    }
    return null;
  },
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

const {
  normalizeSwiftTenantId,
  isCustomHospitalLogoUrl,
  persistBootBrandingSnapshot,
  resolveBootBrandingSnapshot,
  resolveInitialSessionTenantId,
  getCachedInstitutionForHostname,
  cacheInstitutionForHostname,
  getLockedOriginTenantId,
  isOriginLockedToSingleTenant,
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
  assert.equal(mc.patientsCol, 'institutions/medicaciudad/patients');
  assert.equal(mc.pacientesGlobalCol, mc.patientsCol);
  assert.equal(mc.colaCol, 'institutions/medicaciudad/ache_queue');
  assert.deepEqual(mc.localHistorialKeys, ['ms:v2:medicaciudad:historial']);

  const flagship = getAcheClinicNamespace('mediswift-flagship');
  assert.equal(flagship.patientsCol, 'institutions/mediswift-flagship/patients');
  assert.equal(flagship.pacientesGlobalCol, flagship.patientsCol);
  assert.equal(flagship.colaCol, 'institutions/mediswift-flagship/ache_queue');
  assert.deepEqual(flagship.localHistorialKeys, ['ms:v2:mediswift-flagship:historial']);

  const custom = getAcheClinicNamespace('clinica-sur');
  assert.equal(custom.patientsCol, 'institutions/clinica-sur/patients');
  assert.equal(custom.pacientesGlobalCol, custom.patientsCol);
  assert.equal(custom.colaCol, 'institutions/clinica-sur/ache_queue');
  assert.deepEqual(custom.localHistorialKeys, ['ms:v2:clinica-sur:historial']);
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

test('cacheInstitutionForHostname & getCachedInstitutionForHostname support JSON + plain-string domain maps and ignore shared hosts', () => {
  globalThis.localStorage.clear();
  cacheInstitutionForHostname('https://clinica-sur.example.com/', 'clinica-sur', {
    primaryDomain: 'clinica-sur.example.com',
    status: 'active',
  });
  assert.equal(getCachedInstitutionForHostname('clinica-sur.example.com'), 'clinica-sur');

  globalThis.localStorage.setItem('ms:v2:domain_map:norte.mediswift.mx', 'clinica-norte');
  assert.equal(getCachedInstitutionForHostname('norte.mediswift.mx'), 'clinica-norte');

  cacheInstitutionForHostname('mediswift-hospital.web.app', 'clinica-sur');
  globalThis.localStorage.setItem('ms:v2:domain_map:ache-swift.web.app', 'clinica-sur');
  assert.equal(getCachedInstitutionForHostname('mediswift-hospital.web.app'), null);
  assert.equal(getCachedInstitutionForHostname('ache-swift.web.app'), null);
});

test('Locked dedicated origin (<meta name="ms-locked-tenant"> and domain map) overrides URL ?clinic= and sessionStorage', () => {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();
  metaTags.clear();

  globalThis.sessionStorage.setItem('mediswift_session_tenant_id', 'otra-clinica');
  globalThis.window.location.search = '?clinic=otra-clinica';
  globalThis.window.location.hostname = 'ms-hospital-norte.web.app';
  metaTags.set('ms-locked-tenant', 'hospital-norte');

  assert.equal(getLockedOriginTenantId(), 'hospital-norte');
  assert.equal(isOriginLockedToSingleTenant(), true);
  assert.equal(resolveInitialSessionTenantId(), 'hospital-norte');

  metaTags.clear();
  cacheInstitutionForHostname('ms-hospital-este.web.app', 'hospital-este');
  globalThis.window.location.hostname = 'ms-hospital-este.web.app';
  assert.equal(getLockedOriginTenantId(), 'hospital-este');
  assert.equal(resolveInitialSessionTenantId(), 'hospital-este');

  metaTags.clear();
  globalThis.window.location.search = '';
  globalThis.window.location.hostname = 'mediswift-hospital.web.app';
});

test('Non-flagship resolveBootBrandingSnapshot returns null when empty and preserves custom hospital branding', () => {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();
  metaTags.clear();

  assert.equal(resolveBootBrandingSnapshot('hospital-exclusivo'), null);

  persistBootBrandingSnapshot('hospital-exclusivo', {
    displayName: 'Hospital Exclusivo SC',
    shortName: 'Exclusivo',
    logoUrl: 'https://cdn.example.com/exclusivo.png',
  });
  const snap = resolveBootBrandingSnapshot('hospital-exclusivo');
  assert.ok(snap);
  assert.equal(snap.displayName, 'Hospital Exclusivo SC');
  assert.equal(snap.shortName, 'Exclusivo');
  assert.equal(snap.logoUrl, 'https://cdn.example.com/exclusivo.png');
  assert.equal(snap.isCustomLogo, true);
});

test('Static guardrails verify scoped tenant events, preserved hospital names, and AcheSwift twin parity', () => {
  const tenantServiceTs = fs.readFileSync(
    path.join(REPO_ROOT, 'src', 'services', 'tenantService.ts'),
    'utf8',
  );
  assert.ok(
    tenantServiceTs.includes('if (activeIdNow === normalizedId)'),
    'tenantService.saveTenant must emit active DOM events only when editing the active tenant',
  );
  assert.ok(
    !tenantServiceTs.includes("toLowerCase().includes('médica de la ciudad') ? 'MediSwift'"),
    'tenantService.ts must not force-rename Médica de la Ciudad to MediSwift',
  );

  const publicAcheHtml = fs.readFileSync(
    path.join(REPO_ROOT, 'public', 'ache-swift', 'index.html'),
    'utf8',
  );
  assert.ok(
    publicAcheHtml.includes('purgarExpedienteDePapelera'),
    'public/ache-swift/index.html must include purgarExpedienteDePapelera',
  );
  assert.ok(
    publicAcheHtml.includes('resolveAcheDomainRouteFromCloud'),
    'public/ache-swift/index.html must include resolveAcheDomainRouteFromCloud',
  );
  assert.ok(
    publicAcheHtml.includes('fetchpriority="high"'),
    'public/ache-swift/index.html must include fetchpriority="high" on priority logo',
  );

  const publicAcheInst = fs.readFileSync(
    path.join(REPO_ROOT, 'public', 'ache-swift', 'instituciones-manager.js'),
    'utf8',
  );
  assert.ok(
    publicAcheInst.includes('function parseCloudTsMs'),
    'public/ache-swift/instituciones-manager.js must include parseCloudTsMs',
  );
  assert.ok(
    publicAcheInst.includes('function isFlagshipClinicId'),
    'public/ache-swift/instituciones-manager.js must include isFlagshipClinicId',
  );
  const flagshipFnMatch = publicAcheInst.match(/function isFlagshipClinicId\([^)]*\)\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(flagshipFnMatch, 'isFlagshipClinicId definition must be inspectable');
  assert.ok(
    !flagshipFnMatch[0].includes('medicaciudad'),
    'isFlagshipClinicId must not treat medicaciudad as flagship',
  );
});

console.log(`\nAll ${passed} Zero-Flash & Clinic Isolation checks PASSED.\n`);
process.exit(0);
