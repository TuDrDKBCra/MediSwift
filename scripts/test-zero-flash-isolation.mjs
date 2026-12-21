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
  resolveShellSurfaces,
  getCachedInstitutionForHostname,
  cacheInstitutionForHostname,
  getLockedOriginTenantId,
  isOriginLockedToSingleTenant,
} = await import('../src/utils/bootBrandingSync.ts');

const { getAcheClinicNamespace } = await import('../src/services/acheSwiftSyncService.ts');
const { getContrastRatio, resolveDarkAccessiblePrimary } = await import('../src/utils/contrast.ts');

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
  globalThis.window.location.search = '';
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

test('Review Focus #1: legacy dark BootBrandingEntry resolves to #090D16 unless useCustomShellSurfaces === true', () => {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();
  metaTags.clear();
  globalThis.window.location.search = '';
  globalThis.window.location.hostname = 'mediswift-hospital.web.app';

  assert.equal(typeof resolveShellSurfaces, 'function', 'resolveShellSurfaces helper must be exported');

  // 1. Direct helper check with legacy dark surface + opt-out (false / undefined)
  const legacyEntry = {
    tenantId: 'clinica-legada',
    logoUrl: '',
    isCustomLogo: false,
    displayName: 'Clínica Legada',
    shortName: 'Legada',
    primary: '#1E40AF',
    navy: '#0F172A',
    accent: '#0284C7',
    bgLight: '#F1F5F9',
    bgDark: '#060e18',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#0B1F3A',
    useCustomShellSurfaces: false,
    hydrated: true,
    updatedAt: Date.now(),
  };

  const resolvedNeutral = resolveShellSurfaces(legacyEntry);
  assert.equal(resolvedNeutral.bgDark, '#090D16', 'Legacy dark bg must resolve to #090D16 when useCustomShellSurfaces is false');
  assert.equal(resolvedNeutral.surfaceDark, '#111827', 'Legacy dark surface must resolve to #111827 when useCustomShellSurfaces is false');
  assert.equal(resolvedNeutral.bgLight, '#F8FAFC', 'Light bg must resolve to #F8FAFC when useCustomShellSurfaces is false');
  assert.equal(resolvedNeutral.surfaceLight, '#FFFFFF', 'Light surface must resolve to #FFFFFF when useCustomShellSurfaces is false');

  // 2. Stored legacy snapshot in localStorage without opt-in
  globalThis.localStorage.setItem(
    'mediswift_boot_branding_v1',
    JSON.stringify({ 'clinica-legada': legacyEntry }),
  );
  const snapNeutral = resolveBootBrandingSnapshot('clinica-legada');
  assert.ok(snapNeutral);
  assert.equal(snapNeutral.bgDark, '#090D16', 'resolveBootBrandingSnapshot must override legacy #060e18 to #090D16');

  // 3. Explicit opt-in (useCustomShellSurfaces: true) preserves #060e18
  const customEntry = {
    ...legacyEntry,
    tenantId: 'clinica-custom',
    useCustomShellSurfaces: true,
  };
  const resolvedCustom = resolveShellSurfaces(customEntry);
  assert.equal(resolvedCustom.bgDark, '#060e18', 'Custom dark bg #060e18 must apply when useCustomShellSurfaces is true');
  assert.equal(resolvedCustom.surfaceDark, '#0B1F3A', 'Custom dark surface #0B1F3A must apply when useCustomShellSurfaces is true');

  persistBootBrandingSnapshot('clinica-custom', customEntry);
  const snapCustom = resolveBootBrandingSnapshot('clinica-custom');
  assert.ok(snapCustom);
  assert.equal(snapCustom.bgDark, '#060e18', 'resolveBootBrandingSnapshot must preserve #060e18 when useCustomShellSurfaces is true');

  // 4. Synchronous 0ms boot script in index.html must obey the same gate
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  const scriptMatches = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const bootScriptMatch = scriptMatches.find((m) => m[1].includes('mediswift_boot_branding_v1'));
  assert.ok(bootScriptMatch, 'index.html must contain the 0ms boot branding script');

  const runIndexBootScript = (lsData, sessionData = {}) => {
    const ls = new MemoryStorage();
    const ss = new MemoryStorage();
    for (const [k, v] of Object.entries(lsData)) ls.setItem(k, v);
    for (const [k, v] of Object.entries(sessionData)) ss.setItem(k, v);

    const cssVars = new Map();
    const attrs = new Map();
    const classes = new Set();
    const metaTheme = { content: '#f8fafc', setAttribute(k, v) { if (k === 'content') this.content = v; } };
    const mockDoc = {
      title: '',
      head: { appendChild: () => {} },
      documentElement: {
        setAttribute: (k, v) => attrs.set(k, v),
        classList: { toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)) },
        style: { setProperty: (k, v) => cssVars.set(k, v) },
      },
      querySelector: (sel) => (sel === 'meta[name="theme-color"]' ? metaTheme : null),
      querySelectorAll: () => [],
      getElementById: () => null,
      createElement: () => ({ setAttribute: () => {} }),
    };
    const mockWin = {
      location: { search: '?clinic=clinica-boot', pathname: '/', hostname: 'mediswift-hospital.web.app' },
      localStorage: ls,
      sessionStorage: ss,
    };
    const runner = new Function('window', 'document', 'localStorage', 'sessionStorage', bootScriptMatch[1]);
    runner(mockWin, mockDoc, ls, ss);
    return { cssVars, attrs, metaTheme, bootBrand: mockWin.__MEDISWIFT_BOOT_BRAND__ };
  };

  // Legacy entry with useCustomShellSurfaces: false in index.html 0ms boot
  const bootNeutral = runIndexBootScript({
    'mediswift-theme:clinica-boot': 'dark',
    'ms:v2:clinica-boot:boot_branding': JSON.stringify({
      tenantId: 'clinica-boot',
      primary: '#1E40AF',
      accent: '#0284C7',
      bgLight: '#F1F5F9',
      bgDark: '#060e18',
      surfaceLight: '#FFFFFF',
      surfaceDark: '#0B1F3A',
      useCustomShellSurfaces: false,
    }),
  });
  assert.equal(bootNeutral.cssVars.get('--ms-bg-dark'), '#090D16', 'index.html 0ms boot must resolve --ms-bg-dark to #090D16 when useCustomShellSurfaces is false');
  assert.equal(bootNeutral.cssVars.get('--ms-surface-dark'), '#111827', 'index.html 0ms boot must resolve --ms-surface-dark to #111827 when useCustomShellSurfaces is false');
  assert.equal(bootNeutral.cssVars.get('--as-blue'), '#1E40AF', 'index.html 0ms boot must link --as-blue to primary');

  // Opt-in entry with useCustomShellSurfaces: true in index.html 0ms boot
  const bootCustom = runIndexBootScript({
    'mediswift-theme:clinica-boot': 'dark',
    'ms:v2:clinica-boot:boot_branding': JSON.stringify({
      tenantId: 'clinica-boot',
      primary: '#1E40AF',
      accent: '#0284C7',
      bgLight: '#F1F5F9',
      bgDark: '#060e18',
      surfaceLight: '#FFFFFF',
      surfaceDark: '#0B1F3A',
      useCustomShellSurfaces: true,
    }),
  });
  assert.equal(bootCustom.cssVars.get('--ms-bg-dark'), '#060e18', 'index.html 0ms boot must apply #060e18 when useCustomShellSurfaces is true');
  assert.equal(bootCustom.cssVars.get('--ms-surface-dark'), '#0B1F3A', 'index.html 0ms boot must apply #0B1F3A when useCustomShellSurfaces is true');

  // Default fallback for --as-blue when no primary is configured
  const bootFallback = runIndexBootScript({});
  assert.equal(bootFallback.cssVars.get('--as-blue'), '#1F4E79', 'index.html 0ms boot must fallback --as-blue to #1F4E79 when no primary is stored');
});

test('Task 3 hybrid policy guardrails: Option A tokens, neutral presets, no forced font-bold, and GeneralSettingsView toggle', () => {
  const indexCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'index.css'), 'utf8');
  for (const token of ['--ms-bg-canvas', '--ms-surface', '--ms-surface-alt', '--ms-border', '--ms-text', '--ms-muted', '--as-blue']) {
    assert.ok(indexCss.includes(token), `src/index.css must define ${token}`);
  }
  assert.ok(indexCss.includes("[data-contrast='high']"), 'src/index.css must preserve [data-contrast="high"] overrides');
  assert.ok(indexCss.includes('border-width: 2px !important'), 'src/index.css must preserve 2px high-contrast border overrides');
  assert.ok(indexCss.includes('.dark .hc-sheet'), 'src/index.css must keep .hc-sheet white in dark mode');
  assert.ok(
    indexCss.includes('--ms-primary-dark'),
    'src/index.css must use AA-adjusted --ms-primary-dark in .dark .his-btn-primary',
  );
  assert.ok(
    /\.dark\s+\.his-btn-primary,\s*\[data-theme='dark'\]\s+\.his-btn-primary\s*\{[\s\S]*border-color:\s*rgba\(255,\s*255,\s*255,\s*0\.22\)/.test(
      indexCss,
    ),
    'src/index.css .dark .his-btn-primary must include visible border protection against Obsidian #111827',
  );
  assert.ok(
    /\.agenda-calendar-dark\s+\.fc\s*\{[\s\S]*--fc-button-bg-color:\s*var\(--ms-primary-dark/.test(indexCss) &&
      /\.agenda-calendar-dark\s+\.fc\s*\{[\s\S]*--fc-button-border-color:\s*rgba\(255,\s*255,\s*255,\s*0\.22\)/.test(
        indexCss,
      ),
    'src/index.css .agenda-calendar-dark .fc must override FullCalendar button fill/border for AA dark contrast',
  );

  const useAppConfigTs = fs.readFileSync(path.join(REPO_ROOT, 'src', 'hooks', 'useAppConfig.ts'), 'utf8');
  assert.ok(useAppConfigTs.includes('useCustomShellSurfaces: boolean'), 'AppConfig must include useCustomShellSurfaces');
  assert.ok(useAppConfigTs.includes('useCustomShellSurfaces: false'), 'DEFAULT_CONFIG must default useCustomShellSurfaces to false');
  assert.ok(useAppConfigTs.includes('resolveShellSurfaces('), 'useAppConfig.ts must gate shell surfaces with resolveShellSurfaces');

  const designProviderTsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'contexts', 'DesignTokenProvider.tsx'), 'utf8');
  assert.ok(designProviderTsx.includes('resolveShellSurfaces('), 'DesignTokenProvider.tsx must gate shell surfaces with resolveShellSurfaces');
  assert.ok(
    !/themeColor:\s*primary\b/.test(designProviderTsx),
    'DesignTokenProvider.tsx must NOT pass raw primary as themeColor to syncDocumentIconsAndPwaManifest',
  );
  assert.ok(
    designProviderTsx.includes('const activeThemeColor = isDarkMode ? bgDark : bgLight;') &&
      designProviderTsx.includes('themeColor: activeThemeColor,'),
    'DesignTokenProvider.tsx must pass resolved light/dark shell surface as themeColor',
  );
  assert.ok(
    designProviderTsx.includes('resolveDarkAccessiblePrimary(') &&
      designProviderTsx.includes("root.style.setProperty('--ms-primary-dark'"),
    'DesignTokenProvider.tsx must inject AA-contrasting --ms-primary-dark token',
  );

  const useThemeModeTs = fs.readFileSync(path.join(REPO_ROOT, 'src', 'hooks', 'useThemeMode.ts'), 'utf8');
  assert.ok(useThemeModeTs.includes('resolveShellSurfaces('), 'useThemeMode.ts must gate theme-color with resolveShellSurfaces');

  const hospitalThemeTs = fs.readFileSync(path.join(REPO_ROOT, 'src', 'theme', 'hospitalTheme.ts'), 'utf8');
  assert.ok(!/text:\s*'[^']*font-bold/.test(hospitalThemeTs), 'hospitalTheme.ts must not force font-bold on text');
  assert.ok(!/muted:\s*'[^']*font-bold/.test(hospitalThemeTs), 'hospitalTheme.ts must not force font-bold on muted');
  assert.ok(!/input:\s*'[^']*font-bold/.test(hospitalThemeTs), 'hospitalTheme.ts must not force font-bold on input');

  const settingsTsx = fs.readFileSync(path.join(REPO_ROOT, 'src', 'views', 'GeneralSettingsView.tsx'), 'utf8');
  assert.ok(settingsTsx.includes('Personalizar superficies manualmente'), 'GeneralSettingsView.tsx must expose manual surfaces opt-in toggle');
  assert.ok(settingsTsx.includes('local.useCustomShellSurfaces &&'), 'GeneralSettingsView.tsx must hide manual surface pickers unless opted in');
});

test('Task 3 Round 1: resolveDarkAccessiblePrimary guarantees AA button contrast on Obsidian #111827 across all dark presets', () => {
  const darkPresetPairs = [
    ['classic', '#0B1F3A', '#0369a1'],
    ['clinical', '#0B1F3A', '#0284c7'],
    ['pediatric', '#0B2F64', '#8AC30E'],
    ['ocean', '#0f4c81', '#0ea5e9'],
    ['midnight', '#1e293b', '#38bdf8'],
    ['rose', '#541220', '#E11D48'],
    ['forest', '#064e3b', '#10b981'],
    ['graphite', '#27272a', '#6366f1'],
    ['amber', '#78350f', '#d97706'],
    ['cyan', '#155e75', '#06b6d4'],
    ['lavender', '#4c1d95', '#8b5cf6'],
    ['coral', '#7c2d12', '#f97316'],
    ['custom-azure', '#0284c7', '#38bdf8'],
  ];

  for (const [name, primary, accent] of darkPresetPairs) {
    const resolved = resolveDarkAccessiblePrimary(primary, accent, '#111827');
    const vsSurface = getContrastRatio(resolved.background, '#111827');
    const vsText = getContrastRatio(resolved.foreground, resolved.background);
    const hoverVsSurface = getContrastRatio(resolved.hoverBackground, '#111827');
    const hoverVsText = getContrastRatio(resolved.foreground, resolved.hoverBackground);
    assert.ok(vsSurface >= 3.3, `${name} button contrast vs #111827 (${vsSurface.toFixed(2)}) must be >= 3.3`);
    assert.ok(vsText >= 4.5, `${name} button text contrast (${vsText.toFixed(2)}) must be >= 4.5`);
    assert.ok(hoverVsSurface >= 3.3, `${name} hover contrast vs #111827 (${hoverVsSurface.toFixed(2)}) must be >= 3.3`);
    assert.ok(hoverVsText >= 4.5, `${name} hover text contrast (${hoverVsText.toFixed(2)}) must be >= 4.5`);
  }
});

test('Fase 2.2 guardrails: pureza de marca MediSwift, cero etiquetas NOM-004 en testigos y modal ambulatorio sin emojis', () => {
  const instService = fs.readFileSync(path.join(REPO_ROOT, 'src', 'services', 'clinicalInstitutionService.ts'), 'utf8');
  const defaultInstMatch = instService.match(/export const DEFAULT_CLINICAL_INSTITUTIONS[\s\S]*?\];/);
  assert.ok(defaultInstMatch, 'DEFAULT_CLINICAL_INSTITUTIONS debe existir');
  assert.ok(
    !defaultInstMatch[0].includes("name: 'Médica de la Ciudad'"),
    'DEFAULT_CLINICAL_INSTITUTIONS no debe declarar Médica de la Ciudad por defecto',
  );

  const consentTab = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'ConsentimientoTab.tsx'), 'utf8');
  assert.ok(!consentTab.includes('NOM-004'), 'ConsentimientoTab.tsx no debe exponer etiquetas NOM-004 en UI');

  const ambModalPath = path.join(REPO_ROOT, 'src', 'components', 'patients', 'PreviousAmbulatoryPromptModal.tsx');
  assert.ok(fs.existsSync(ambModalPath), 'PreviousAmbulatoryPromptModal.tsx debe existir');
  const ambModalSrc = fs.readFileSync(ambModalPath, 'utf8');
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(ambModalSrc), false, 'PreviousAmbulatoryPromptModal no debe usar emojis');

  const nom004Tab = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'Nom004Tab.tsx'), 'utf8');
  assert.ok(!nom004Tab.includes('className="as-doc w-full'), 'Nom004Tab.tsx no debe usar utilidades Tailwind dentro de .as-doc');
});

test('Fase 3 y 4.1 guardrails: Atlas local sin CSP, Gemini 4 server-side sin claves cliente y buscador accesible', () => {
  const dicomSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'dicom', 'DicomViewer.tsx'), 'utf8');
  assert.ok(!dicomSrc.includes('upload.wikimedia.org'), 'DicomViewer no debe cargar imágenes de upload.wikimedia.org (CSP)');
  assert.ok(!dicomSrc.includes('gemini-2.5-flash'), 'DicomViewer no debe usar modelo deprecado gemini-2.5-flash');
  assert.ok(!dicomSrc.includes('gemini_api_key'), 'DicomViewer no debe guardar API keys en localStorage');
  assert.ok(dicomSrc.includes('analyzeRadiographAbcde'), 'DicomViewer debe usar callable server-side analyzeRadiographAbcde');

  const vertexSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'engine', 'insurance', 'vertex.ts'), 'utf8');
  assert.ok(vertexSrc.includes("model: 'gemini-4-hydrogen'"), 'vertex.ts debe usar gemini-4-hydrogen');

  const bedMapSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'census', 'HospitalBedMap.tsx'), 'utf8');
  assert.ok(bedMapSrc.includes('aria-label="Buscar cama, habitación o paciente"'), 'HospitalBedMap debe tener aria-label en su buscador');
  assert.ok(bedMapSrc.includes('placeholder="Buscar cama, habitación o paciente..."'), 'HospitalBedMap debe tener placeholder legible');
});

console.log(`\nAll ${passed} Zero-Flash & Clinic Isolation checks PASSED.\n`);
process.exit(0);
