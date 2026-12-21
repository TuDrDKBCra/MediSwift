import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { handleEdgeRequest } from '../src/edgeCore.ts';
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
import {
  extractClaimsFromJwtPayload,
  setCustomJwksProvider,
  verifyFirebaseIdToken,
} from '../src/auth/verifyFirebaseJwt.ts';

let testKeyPair: CryptoKeyPair;
let testPublicJwk: JsonWebKey & { kid: string };

before(async () => {
  // Generar par de llaves RSA en memoria para pruebas criptográficas reales
  testKeyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const exported = (await crypto.subtle.exportKey('jwk', testKeyPair.publicKey)) as JsonWebKey;
  testPublicJwk = { ...exported, kid: 'test-kid-mediswift-01' };
  setCustomJwksProvider(async () => [testPublicJwk]);
});

after(() => {
  setCustomJwksProvider(null);
});

async function signTestJwt(payload: Record<string, unknown>, kid = 'test-kid-mediswift-01'): Promise<string> {
  const header = { alg: 'RS256', typ: 'JWT', kid };
  const enc = new TextEncoder();
  const b64 = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const unsignedToken = `${b64(header)}.${b64(payload)}`;
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    testKeyPair.privateKey,
    enc.encode(unsignedToken),
  );
  const sigB64 = Buffer.from(sig).toString('base64url');
  return `${unsignedToken}.${sigB64}`;
}

test('Fase 1: parseSubdomainTenant - Admin Hub detection (no locked tenant injected, ports handled)', () => {
  const baseDomain = 'mediswift.app';
  const adminSub = 'admin';

  // Apex and www
  assert.deepEqual(parseSubdomainTenant('mediswift.app', baseDomain, adminSub), { mode: 'admin_hub' });
  // Workers.dev primary worker host must stay admin_hub, while clinic workers lock to their tenant
  assert.deepEqual(parseSubdomainTenant('mediswift-agents-edge.mediswift.workers.dev', 'mediswift.workers.dev', adminSub), {
    mode: 'admin_hub',
  });
  assert.deepEqual(parseSubdomainTenant('medicaciudad.mediswift.workers.dev', 'mediswift.workers.dev', adminSub), {
    mode: 'clinic_subdomain',
    slug: 'medicaciudad',
    appTarget: 'mediswift',
  });
  assert.deepEqual(parseSubdomainTenant('as-medicaciudad.mediswift.workers.dev', 'mediswift.workers.dev', adminSub), {
    mode: 'clinic_subdomain',
    slug: 'medicaciudad',
    appTarget: 'ache-swift',
  });
  assert.deepEqual(parseSubdomainTenant('www.mediswift.app', baseDomain, adminSub), { mode: 'admin_hub' });
  assert.deepEqual(parseSubdomainTenant('mediswift.app:8787', baseDomain, adminSub), { mode: 'admin_hub' });

  // Admin and Hub subdomains
  assert.deepEqual(parseSubdomainTenant('admin.mediswift.app', baseDomain, adminSub), { mode: 'admin_hub' });
  assert.deepEqual(parseSubdomainTenant('admin.mediswift.app:443', baseDomain, adminSub), { mode: 'admin_hub' });
  assert.deepEqual(parseSubdomainTenant('hub.mediswift.app', baseDomain, adminSub), { mode: 'admin_hub' });
});

test('Fase 1: parseSubdomainTenant - MediSwift clinic subdomains in 0s', () => {
  const baseDomain = 'mediswift.app';

  const res1 = parseSubdomainTenant('clinica-norte.mediswift.app', baseDomain);
  assert.equal(res1.mode, 'clinic_subdomain');
  assert.equal(res1.slug, 'clinica-norte');
  assert.equal(res1.appTarget, 'mediswift');

  const res2 = parseSubdomainTenant('hospital-angeles.mediswift.app:8787', baseDomain);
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
  const res2 = parseSubdomainTenant('as.mediswift.app:8787', baseDomain);
  assert.equal(res2.mode, 'clinic_subdomain');
  assert.equal(res2.slug, 'mediswift-flagship');
  assert.equal(res2.appTarget, 'ache-swift');
});

test('Fase 1: parseSubdomainTenant - Custom domains for private hospitals', () => {
  const baseDomain = 'mediswift.app';

  const res1 = parseSubdomainTenant('hospitalangeles.com', baseDomain);
  assert.equal(res1.mode, 'custom_or_root');

  const res2 = parseSubdomainTenant('expediente.medicaherrera.mx:8787', baseDomain);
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
  assert.equal(getMimeTypeForFilename('foto.jpeg'), 'image/jpeg');
  assert.equal(getMimeTypeForFilename('vector.svg'), 'image/svg+xml');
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

test('Fase 2: Real cryptographic RS256 JWT claim verification and role extraction', async () => {
  const now = Math.floor(Date.now() / 1000);

  // 1. Valid doctor token of clinica-a
  const tokenDocA = await signTestJwt({
    sub: 'dr_ana_01',
    aud: 'mediswift-hospital',
    iss: 'https://securetoken.google.com/mediswift-hospital',
    exp: now + 3600,
    institutionId: 'clinica-a',
    email: 'ana@clinica-a.mx',
  });
  const claimsDocA = await verifyFirebaseIdToken(tokenDocA, 'mediswift-hospital,ache-swift');
  assert.ok(claimsDocA);
  assert.equal(claimsDocA.uid, 'dr_ana_01');
  assert.equal(claimsDocA.institutionId, 'clinica-a');
  assert.equal(claimsDocA.isSuperAdmin, false);

  // 2. Valid SuperAdmin token with superadmin: true
  const tokenSa1 = await signTestJwt({
    sub: 'superadmin_01',
    aud: 'mediswift-hospital',
    iss: 'https://securetoken.google.com/mediswift-hospital',
    exp: now + 3600,
    superadmin: true,
  });
  const claimsSa1 = await verifyFirebaseIdToken(tokenSa1, 'mediswift-hospital,ache-swift');
  assert.ok(claimsSa1);
  assert.equal(claimsSa1.isSuperAdmin, true);

  // 3. Valid SuperAdmin token with role: 'superadmin'
  const tokenSa2 = await signTestJwt({
    sub: 'superadmin_02',
    aud: 'mediswift-hospital',
    iss: 'https://securetoken.google.com/mediswift-hospital',
    exp: now + 3600,
    role: 'superadmin',
  });
  const claimsSa2 = await verifyFirebaseIdToken(tokenSa2, 'mediswift-hospital,ache-swift');
  assert.ok(claimsSa2);
  assert.equal(claimsSa2.isSuperAdmin, true);

  // 4. Inactive SuperAdmin token (active: false)
  const tokenInactiveSa = await signTestJwt({
    sub: 'superadmin_03',
    aud: 'mediswift-hospital',
    iss: 'https://securetoken.google.com/mediswift-hospital',
    exp: now + 3600,
    superadmin: true,
    active: false,
  });
  const claimsInactive = await verifyFirebaseIdToken(tokenInactiveSa, 'mediswift-hospital,ache-swift');
  assert.ok(claimsInactive);
  assert.equal(claimsInactive.isSuperAdmin, false);

  // 5. Expired token -> must be rejected
  const tokenExpired = await signTestJwt({
    sub: 'dr_expired',
    aud: 'mediswift-hospital',
    iss: 'https://securetoken.google.com/mediswift-hospital',
    exp: now - 100,
  });
  const claimsExpired = await verifyFirebaseIdToken(tokenExpired, 'mediswift-hospital,ache-swift');
  assert.equal(claimsExpired, null);

  // 6. Token with mismatched project ID -> must be rejected
  const tokenWrongAud = await signTestJwt({
    sub: 'dr_wrong_aud',
    aud: 'unauthorized-project-id',
    iss: 'https://securetoken.google.com/unauthorized-project-id',
    exp: now + 3600,
  });
  const claimsWrongAud = await verifyFirebaseIdToken(tokenWrongAud, 'mediswift-hospital,ache-swift');
  assert.equal(claimsWrongAud, null);
});

test('Fase 2: Dual-channel PHI and Storage Authorization via worker.fetch (attacks untested edge cases)', async () => {
  const now = Math.floor(Date.now() / 1000);
  const tokenDocA = await signTestJwt({
    sub: 'dr_a',
    aud: 'mediswift-hospital',
    iss: 'https://securetoken.google.com/mediswift-hospital',
    exp: now + 3600,
    institutionId: 'clinica-a',
  });
  const tokenDocB = await signTestJwt({
    sub: 'dr_b',
    aud: 'mediswift-hospital',
    iss: 'https://securetoken.google.com/mediswift-hospital',
    exp: now + 3600,
    institutionId: 'clinica-b',
  });
  const tokenSuperAdmin = await signTestJwt({
    sub: 'sa_master',
    aud: 'mediswift-hospital',
    iss: 'https://securetoken.google.com/mediswift-hospital',
    exp: now + 3600,
    superadmin: true,
  });

  const storageVault = new Map<string, { body: Uint8Array; contentType: string }>();
  storageVault.set('institutions/clinica-a/logos/logo.png', {
    body: new Uint8Array([1, 2, 3]),
    contentType: 'image/png',
  });

  const mockStorage: any = {
    async get(key: string) {
      const item = storageVault.get(key);
      if (!item) return null;
      return {
        body: item.body,
        httpEtag: 'W/"etag-test"',
        writeHttpMetadata: (h: Headers) => h.set('content-type', item.contentType),
      };
    },
    async put(key: string, body: any, opts: any) {
      const data = body instanceof Uint8Array ? body : new Uint8Array([1, 2, 3, 4]);
      storageVault.set(key, { body: data, contentType: opts?.httpMetadata?.contentType || 'application/octet-stream' });
      return { size: data.length };
    },
    async delete(key: string) {
      storageVault.delete(key);
    },
    async list({ prefix }: { prefix: string }) {
      const objects = [...storageVault.keys()]
        .filter((k) => k.startsWith(prefix))
        .map((k) => ({
          key: k,
          size: 100,
          uploaded: new Date(),
          httpEtag: 'W/"etag"',
        }));
      return { objects };
    },
  };

  const mockClinicAgent: any = {
    idFromName: (name: string) => ({ toString: () => name }),
    get: (id: any) => ({
      fetch: async (req: Request) => {
        const url = new URL(req.url);
        if (url.pathname.endsWith('/rpc')) {
          const body = (await req.json()) as any;
          return Response.json({ ok: true, method: body.method });
        }
        return Response.json({ ok: true, state: { institutionId: id.toString() } });
      },
    }),
  };

  const mockRegistryAgent: any = {
    idFromName: (name: string) => ({ toString: () => name }),
    get: () => ({
      fetch: async () => Response.json({ ok: true, institutions: [] }),
    }),
  };

  const testEnv: any = {
    ClinicAgent: mockClinicAgent,
    RegistryAgent: mockRegistryAgent,
    CLINIC_STORAGE: mockStorage,
    BASE_DOMAIN: 'mediswift.app',
    ADMIN_SUBDOMAIN: 'admin',
    MEDISWIFT_ORIGIN: 'https://mediswift-hospital.web.app',
    ACHESWIFT_ORIGIN: 'https://ache-swift.web.app',
    FIREBASE_PROJECT_IDS: 'mediswift-hospital,ache-swift',
  };

  // Case 1: Untested edge case from prior report: Doctor of clinica-b uploads PDF to clinica-a -> MUST BE 403 FORBIDDEN
  const resCrossClinic = await handleEdgeRequest(
    new Request('https://edge.mediswift.app/api/institutions/clinica-a/storage/pdfs/prueba.pdf', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenDocB}`, 'Content-Type': 'application/pdf' },
      body: new Uint8Array([1, 2, 3]),
    }),
    testEnv,
  );
  assert.equal(resCrossClinic.status, 403);
  const jsonCross = await resCrossClinic.json() as any;
  assert.match(jsonCross.error, /Aislamiento institucional estricto/);

  // Case 2: Unauthenticated upload to clinica-a -> MUST BE 401 UNAUTHORIZED
  const resUnauthUpload = await handleEdgeRequest(
    new Request('https://edge.mediswift.app/api/institutions/clinica-a/storage/pdfs/prueba.pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf' },
      body: new Uint8Array([1, 2, 3]),
    }),
    testEnv,
  );
  assert.equal(resUnauthUpload.status, 401);

  // Case 3: Public read for logos -> MUST BE 200 ALLOWED without token
  const resPublicLogo = await handleEdgeRequest(
    new Request('https://edge.mediswift.app/api/institutions/clinica-a/storage/logos/logo.png', {
      method: 'GET',
    }),
    testEnv,
  );
  assert.equal(resPublicLogo.status, 200);
  assert.equal(resPublicLogo.headers.get('content-type'), 'image/png');

  // Case 4: Doctor of clinica-a uploads to clinica-a -> MUST BE 200 ALLOWED
  const resValidUpload = await handleEdgeRequest(
    new Request('https://edge.mediswift.app/api/institutions/clinica-a/storage/pdfs/prueba.pdf', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenDocA}`, 'Content-Type': 'application/pdf' },
      body: new Uint8Array([10, 20, 30]),
    }),
    testEnv,
  );
  assert.equal(resValidUpload.status, 200);
  const jsonValid = await resValidUpload.json() as any;
  assert.equal(jsonValid.ok, true);
  assert.equal(jsonValid.key, 'institutions/clinica-a/pdfs/prueba.pdf');

  // Case 5: SuperAdmin accesses clinica-a storage -> MUST BE 200 ALLOWED
  const resSaAccess = await handleEdgeRequest(
    new Request('https://edge.mediswift.app/api/institutions/clinica-a/storage/pdfs/prueba.pdf', {
      method: 'GET',
      headers: { Authorization: `Bearer ${tokenSuperAdmin}` },
    }),
    testEnv,
  );
  assert.equal(resSaAccess.status, 200);

  // Case 6: Disallowed folder -> MUST BE 400 BAD REQUEST
  const resBadFolder = await handleEdgeRequest(
    new Request('https://edge.mediswift.app/api/institutions/clinica-a/storage/passwords/root.txt', {
      method: 'GET',
      headers: { Authorization: `Bearer ${tokenSuperAdmin}` },
    }),
    testEnv,
  );
  assert.equal(resBadFolder.status, 400);

  // Case 7: Cross-tenant remote-config update -> MUST BE 403 FORBIDDEN
  const resCrossConfig = await handleEdgeRequest(
    new Request('https://edge.mediswift.app/api/institutions/clinica-a/remote-config', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenDocB}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ design: { name: 'Hacked' } }),
    }),
    testEnv,
  );
  assert.equal(resCrossConfig.status, 403);
});

test('Fase 2: NOM-004 Note Sealing and Grace Period Immutability countdown', () => {
  interface ClinicalNoteState {
    id: string;
    status: 'open' | 'sealed';
    payload: string;
    createdAt: number;
    sealedAt?: number;
  }

  const notesDb = new Map<string, ClinicalNoteState>();

  function registerNote(
    noteId: string,
    payload: string,
    author: string,
    currentTime: number,
  ): { ok: boolean; sealScheduledInSeconds: number; sealed: boolean; error?: string } {
    const existing = notesDb.get(noteId);
    if (existing?.status === 'sealed') {
      return {
        ok: false,
        sealScheduledInSeconds: 0,
        sealed: true,
        error: 'Nota médica sellada bajo NOM-004. Las notas selladas son estrictamente inmutables.',
      };
    }

    if (existing) {
      const elapsedMs = currentTime - existing.createdAt;
      if (elapsedMs >= 1800 * 1000) {
        existing.status = 'sealed';
        existing.sealedAt = currentTime;
        return {
          ok: false,
          sealScheduledInSeconds: 0,
          sealed: true,
          error: 'La ventana de gracia de 30 minutos para edición bajo NOM-004 ha expirado. La nota ha sido sellada permanentemente.',
        };
      }
    }

    const createdAt = existing ? existing.createdAt : currentTime;
    notesDb.set(noteId, {
      id: noteId,
      status: 'open',
      payload,
      createdAt,
    });

    const remainingSec = Math.max(1, Math.floor((createdAt + 1800 * 1000 - currentTime) / 1000));
    return { ok: true, sealScheduledInSeconds: remainingSec, sealed: false };
  }

  const t0 = 1700000000000;

  // 1. Initial note creation at t0 -> open, 1800s remaining
  const res1 = registerNote('note-uuid-1', 'Nota inicial', 'Dr. Perez', t0);
  assert.equal(res1.ok, true);
  assert.equal(res1.sealed, false);
  assert.equal(res1.sealScheduledInSeconds, 1800);

  // 2. Edit note after 10 minutes (600s) -> remaining must be 1200s, NOT reset to 1800s
  const t10m = t0 + 600 * 1000;
  const res2 = registerNote('note-uuid-1', 'Nota corregida a los 10m', 'Dr. Perez', t10m);
  assert.equal(res2.ok, true);
  assert.equal(res2.sealed, false);
  assert.equal(res2.sealScheduledInSeconds, 1200);
  assert.equal(notesDb.get('note-uuid-1')?.payload, 'Nota corregida a los 10m');

  // 3. Edit attempt after 35 minutes (>1800s) -> rejected and note automatically sealed
  const t35m = t0 + 2100 * 1000;
  const res3 = registerNote('note-uuid-1', 'Intento ilegal de edición a los 35m', 'Dr. Perez', t35m);
  assert.equal(res3.ok, false);
  assert.equal(res3.sealed, true);
  assert.match(res3.error || '', /NOM-004/);
  assert.equal(notesDb.get('note-uuid-1')?.status, 'sealed');
  // Content remains preserved as it was at the last legal edit
  assert.equal(notesDb.get('note-uuid-1')?.payload, 'Nota corregida a los 10m');

  // 4. Any further attempt on a sealed note is rejected
  const res4 = registerNote('note-uuid-1', 'Segundo intento ilegal', 'Dr. Perez', t35m + 1000);
  assert.equal(res4.ok, false);
  assert.equal(res4.sealed, true);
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

test('Fase 5: onBeforeConnect permite handshake WebSocket sin ?token= con X-Auth-Pending y rechaza HTTP sin token', async () => {
  let capturedPending: string | null = null;
  let capturedResult: Response | undefined;
  let capturedHttpResult: Response | undefined;

  const env = {
    BASE_DOMAIN: 'mediswift.workers.dev',
    FIREBASE_PROJECT_IDS: 'mediswift-hospital',
  } as unknown as Parameters<typeof handleEdgeRequest>[1];

  const wsReq = new Request('https://mediswift-agents-edge.mediswift.workers.dev/agents/clinic-agent/medicaciudad', {
    headers: { Upgrade: 'websocket' },
  });
  await handleEdgeRequest(wsReq, env, {
    routeAgentRequest: async (req, _env, options) => {
      capturedResult = await options.onBeforeConnect(req, { name: 'medicaciudad' });
      capturedPending = req.headers.get('X-Auth-Pending');
      return new Response('ws-ok', { status: 200 });
    },
  });

  assert.equal(capturedResult, undefined);
  assert.equal(capturedPending, 'true');

  const httpReq = new Request('https://mediswift-agents-edge.mediswift.workers.dev/agents/clinic-agent/medicaciudad');
  await handleEdgeRequest(httpReq, env, {
    routeAgentRequest: async (req, _env, options) => {
      capturedHttpResult = await options.onBeforeConnect(req, { name: 'medicaciudad' });
      return new Response('should-not-hit', { status: 200 });
    },
  });

  assert.equal(capturedHttpResult?.status, 401);
});
