import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AdminHubHeadInjector,
  LockedTenantHeadInjector,
  parseSubdomainTenant,
} from '../src/router.ts';
import {
  ALLOWED_STORAGE_FOLDERS,
  getMimeTypeForFilename,
  isAllowedStorageFolder,
  normalizeTenantSlug,
  sanitizeStorageFilename,
} from '../src/types.ts';

test('Fase 1: parseSubdomainTenant - Admin Hub detection (no locked tenant injected)', () => {
  const baseDomain = 'mediswift.app';
  const adminSub = 'admin';

  // Apex and www
  assert.deepEqual(parseSubdomainTenant('mediswift.app', baseDomain, adminSub), {
    mode: 'admin_hub',
  });
  assert.deepEqual(parseSubdomainTenant('www.mediswift.app', baseDomain, adminSub), {
    mode: 'admin_hub',
  });
  // Admin subdomain
  assert.deepEqual(parseSubdomainTenant('admin.mediswift.app', baseDomain, adminSub), {
    mode: 'admin_hub',
  });
  // Hub subdomain
  assert.deepEqual(parseSubdomainTenant('hub.mediswift.app', baseDomain, adminSub), {
    mode: 'admin_hub',
  });
});

test('Fase 1: parseSubdomainTenant - MediSwift clinic subdomains in 0s', () => {
  const baseDomain = 'mediswift.app';

  const res1 = parseSubdomainTenant('clinica-norte.mediswift.app', baseDomain);
  assert.equal(res1.mode, 'clinic_subdomain');
  assert.equal(res1.slug, 'clinica-norte');
  assert.equal(res1.appTarget, 'mediswift');

  const res2 = parseSubdomainTenant('hospital-angeles.mediswift.app', baseDomain);
  assert.equal(res2.mode, 'clinic_subdomain');
  assert.equal(res2.slug, 'hospital-angeles');
  assert.equal(res2.appTarget, 'mediswift');
});

test('Fase 1: parseSubdomainTenant - AcheSwift subdomains in 0s (as-{slug})', () => {
  const baseDomain = 'mediswift.app';

  // as-clinica-norte -> AcheSwift targeting clinica-norte
  const res1 = parseSubdomainTenant('as-clinica-norte.mediswift.app', baseDomain);
  assert.equal(res1.mode, 'clinic_subdomain');
  assert.equal(res1.slug, 'clinica-norte');
  assert.equal(res1.appTarget, 'ache-swift');

  // as.mediswift.app -> flagship AcheSwift
  const res2 = parseSubdomainTenant('as.mediswift.app', baseDomain);
  assert.equal(res2.mode, 'clinic_subdomain');
  assert.equal(res2.slug, 'mediswift-flagship');
  assert.equal(res2.appTarget, 'ache-swift');
});

test('Fase 1: parseSubdomainTenant - Custom domains for private hospitals', () => {
  const baseDomain = 'mediswift.app';

  const res1 = parseSubdomainTenant('hospitalangeles.com', baseDomain);
  assert.equal(res1.mode, 'custom_or_root');

  const res2 = parseSubdomainTenant('expediente.medicaherrera.mx', baseDomain);
  assert.equal(res2.mode, 'custom_or_root');
});

test('Fase 1: R2 Storage folder isolation and filename sanitation', () => {
  // Allowed folders
  assert.ok(isAllowedStorageFolder('logos'));
  assert.ok(isAllowedStorageFolder('pdfs'));
  assert.ok(isAllowedStorageFolder('attachments'));
  assert.ok(isAllowedStorageFolder('backups'));

  // Disallowed folders
  assert.ok(!isAllowedStorageFolder('users'));
  assert.ok(!isAllowedStorageFolder('configs'));
  assert.ok(!isAllowedStorageFolder('../system'));

  // Sanitation of path traversal
  const clean1 = sanitizeStorageFilename('../../etc/passwd');
  assert.ok(!clean1.includes('..'));

  const clean2 = sanitizeStorageFilename('receta 2026 #1.pdf');
  assert.equal(clean2, 'receta_2026__1.pdf');

  // MIME types
  assert.equal(getMimeTypeForFilename('reporte.pdf'), 'application/pdf');
  assert.equal(getMimeTypeForFilename('logo.png'), 'image/png');
  assert.equal(getMimeTypeForFilename('backup.json'), 'application/json');
});

test('Fase 2: Tenant slug normalization rules', () => {
  assert.equal(normalizeTenantSlug(''), 'mediswift-flagship');
  assert.equal(normalizeTenantSlug('mediswift'), 'mediswift-flagship');
  assert.equal(normalizeTenantSlug('mediswift-general'), 'mediswift-flagship');
  assert.equal(normalizeTenantSlug('medicaciudad'), 'medicaciudad');
  assert.equal(normalizeTenantSlug('medica-ciudad'), 'medicaciudad');
  assert.equal(normalizeTenantSlug('Clinica-Del-Valle_01'), 'clinica-del-valle_01');
});

test('Fase 2: Dual authorization channel PHI isolation simulation', () => {
  interface SimulatedClaims {
    uid: string;
    isSuperAdmin: boolean;
    institutionId?: string;
  }

  function authorizeRequest(claims: SimulatedClaims | null, targetInstitution: string): { ok: boolean; status: number } {
    if (!claims) {
      return { ok: false, status: 401 };
    }
    if (claims.isSuperAdmin) {
      return { ok: true, status: 200 };
    }
    if (claims.institutionId === targetInstitution) {
      return { ok: true, status: 200 };
    }
    return { ok: false, status: 403 };
  }

  const superAdmin: SimulatedClaims = { uid: 'sa1', isSuperAdmin: true };
  const clinicianClinicA: SimulatedClaims = { uid: 'dr1', isSuperAdmin: false, institutionId: 'clinica-a' };
  const clinicianClinicB: SimulatedClaims = { uid: 'dr2', isSuperAdmin: false, institutionId: 'clinica-b' };

  // 1. Unauthenticated -> 401
  assert.deepEqual(authorizeRequest(null, 'clinica-a'), { ok: false, status: 401 });

  // 2. SuperAdmin can access any clinic -> 200
  assert.deepEqual(authorizeRequest(superAdmin, 'clinica-a'), { ok: true, status: 200 });
  assert.deepEqual(authorizeRequest(superAdmin, 'clinica-b'), { ok: true, status: 200 });

  // 3. Clinician of Clinic A can access Clinic A -> 200
  assert.deepEqual(authorizeRequest(clinicianClinicA, 'clinica-a'), { ok: true, status: 200 });

  // 4. Clinician of Clinic A BLOCKED from Clinic B (Strict PHI isolation) -> 403
  assert.deepEqual(authorizeRequest(clinicianClinicA, 'clinica-b'), { ok: false, status: 403 });
  assert.deepEqual(authorizeRequest(clinicianClinicB, 'clinica-a'), { ok: false, status: 403 });
});

test('Fase 2: NOM-004 Note Sealing and immutability logic', () => {
  interface MockNote {
    id: string;
    status: 'open' | 'sealed';
    payload: string;
    createdAt: number;
    sealedAt?: number;
  }

  const database = new Map<string, MockNote>();

  function registerNote(noteId: string, payload: string): { ok: boolean; sealed: boolean; error?: string } {
    const existing = database.get(noteId);
    if (existing?.status === 'sealed') {
      return {
        ok: false,
        sealed: true,
        error: 'Nota médica sellada bajo NOM-004. Inmutable.',
      };
    }
    database.set(noteId, {
      id: noteId,
      status: 'open',
      payload,
      createdAt: Date.now(),
    });
    return { ok: true, sealed: false };
  }

  function sealNote(noteId: string): void {
    const note = database.get(noteId);
    if (note && note.status === 'open') {
      note.status = 'sealed';
      note.sealedAt = Date.now();
    }
  }

  // 1. Create open note
  const res1 = registerNote('note-101', 'Nota inicial del paciente');
  assert.equal(res1.ok, true);
  assert.equal(res1.sealed, false);

  // 2. Edit open note within 30-minute grace period
  const res2 = registerNote('note-101', 'Nota corregida');
  assert.equal(res2.ok, true);
  assert.equal(database.get('note-101')?.payload, 'Nota corregida');

  // 3. Automated server seal triggered
  sealNote('note-101');
  assert.equal(database.get('note-101')?.status, 'sealed');

  // 4. Attempt to edit after sealing -> REJECTED strictly under NOM-004
  const res3 = registerNote('note-101', 'Intento ilegal de modificación');
  assert.equal(res3.ok, false);
  assert.equal(res3.sealed, true);
  assert.match(res3.error || '', /NOM-004/);
  assert.equal(database.get('note-101')?.payload, 'Nota corregida');
});

test('Fase 1: HTMLRewriter injection simulation (institutional vs admin hub)', () => {
  const branding = {
    tenantId: 'clinica-a',
    institutionId: 'clinica-a',
    displayName: 'Clínica A',
    shortName: 'Clínica A',
    logoUrl: 'https://r2.mediswift.app/logo.png',
    isCustomLogo: true,
    primary: '#0B2F64',
    navy: '#071527',
    accent: '#0284c7',
    hydrated: true,
    updatedAt: Date.now(),
  };

  const clinicInjector = new LockedTenantHeadInjector('clinica-a', branding, 'https://edge.mediswift.app');
  const clinicHtml = clinicInjector.generateInjectedHtml();

  assert.ok(clinicHtml.includes('<meta name="ms-locked-tenant" content="clinica-a" />'));
  assert.ok(clinicHtml.includes('window.__MS_EDGE_BRANDING__='));
  assert.ok(clinicHtml.includes('window.__MS_AGENTS_HOST__="https://edge.mediswift.app"'));

  // Admin Hub MUST NOT have ms-locked-tenant
  const adminInjector = new AdminHubHeadInjector('https://edge.mediswift.app');
  const adminHtml = adminInjector.generateInjectedHtml();

  assert.ok(!adminHtml.includes('ms-locked-tenant'));
  assert.ok(adminHtml.includes('window.__MS_AGENTS_HOST__="https://edge.mediswift.app"'));
});
