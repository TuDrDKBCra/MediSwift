import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import type { Firestore } from 'firebase/firestore';
import type { TenantProfile } from '../src/types/tenant';
import {
  DedicatedTenantDatabaseError,
  GLOBAL_PLATFORM_COLLECTIONS,
  TenantDatabaseBridge,
} from '../src/services/tenantDatabaseBridge';

function makeTenant(
  id: string,
  database?: TenantProfile['database'],
): TenantProfile {
  return {
    id,
    name: `Clínica ${id}`,
    database,
  } as unknown as TenantProfile;
}

function createMockHarness(tenants: Record<string, TenantProfile>, initialActiveId = 'clinic-a') {
  let activeTenantId = initialActiveId;
  const defaultApp = {
    name: '[DEFAULT]',
    options: { projectId: 'mediswift-hospital' },
  } as unknown as FirebaseApp;
  const defaultDb = { __tag: 'default-db', projectId: 'mediswift-hospital' } as unknown as Firestore;

  const createdApps: Array<{ name: string; options: FirebaseOptions; app: FirebaseApp; db: Firestore }> = [];
  let initCounter = 0;
  let shouldFailInit = false;

  const bridge = new TenantDatabaseBridge({
    defaultApp,
    defaultDb,
    getActiveTenantFn: () => tenants[activeTenantId] ?? makeTenant(activeTenantId),
    getTenantByIdFn: (id) => tenants[id],
    getAppsFn: () => [defaultApp, ...createdApps.map((entry) => entry.app)],
    initializeAppFn: (options, name) => {
      if (shouldFailInit) {
        throw new Error('Firebase initializeApp rejected credentials');
      }
      initCounter += 1;
      const appName = name || `app_${initCounter}`;
      const app = { name: appName, options } as unknown as FirebaseApp;
      const db = {
        __tag: `dedicated-db-${initCounter}`,
        projectId: options.projectId,
        appName,
      } as unknown as Firestore;
      createdApps.push({ name: appName, options, app, db });
      return app;
    },
    getFirestoreFn: (app) => {
      if (app === defaultApp) return defaultDb;
      const match = createdApps.find((entry) => entry.app === app);
      if (!match) {
        throw new Error(`Unknown FirebaseApp: ${app.name}`);
      }
      return match.db;
    },
  });

  return {
    bridge,
    defaultApp,
    defaultDb,
    createdApps,
    setActiveTenantId: (id: string) => {
      activeTenantId = id;
    },
    setFailInit: (fail: boolean) => {
      shouldFailInit = fail;
    },
  };
}

test('a) Resolución global vs dedicada y reuso en caché', () => {
  const clinicShared = makeTenant('clinic-a', { mode: 'shared' });
  const clinicDedicated = makeTenant('clinic-b', {
    mode: 'isolated',
    customConfig: {
      apiKey: 'key-b1',
      authDomain: 'clinic-b1.firebaseapp.com',
      projectId: 'clinic-b1-proj',
      appId: '1:111:web:b1',
    },
  });
  const clinicDedicatedNewProj = makeTenant('clinic-b', {
    mode: 'isolated',
    customConfig: {
      apiKey: 'key-b2',
      authDomain: 'clinic-b2.firebaseapp.com',
      projectId: 'clinic-b2-proj',
      appId: '1:222:web:b2',
    },
  });

  const tenants: Record<string, TenantProfile> = {
    'clinic-a': clinicShared,
    'clinic-b': clinicDedicated,
  };
  const h = createMockHarness(tenants);

  // Tenant compartido -> defaultDb + namespace aislado
  const sharedCtx = h.bridge.resolveTenantContext('clinic-a');
  assert.equal(sharedCtx.db, h.defaultDb);
  assert.equal(sharedCtx.isDedicated, false);
  assert.equal(sharedCtx.projectId, 'mediswift-hospital');
  assert.equal(sharedCtx.institutionId, 'clinic-a');
  assert.equal(h.bridge.getCollectionNamespace('patients', 'clinic-a'), 'institutions/clinic-a/patients');

  // Tenant dedicado -> app Firebase dedicado + Firestore distinto + cache hit
  const dedCtx1 = h.bridge.resolveTenantContext(clinicDedicated);
  assert.notEqual(dedCtx1.db, h.defaultDb);
  assert.equal(dedCtx1.isDedicated, true);
  assert.equal(dedCtx1.projectId, 'clinic-b1-proj');
  assert.equal(dedCtx1.institutionId, 'clinic-b');
  assert.equal(h.createdApps.length, 1);
  assert.equal(h.createdApps[0].name, 'mediswift_tenant_clinic-b');

  const dedCtx2 = h.bridge.getFirestoreForTenant(clinicDedicated);
  assert.equal(dedCtx2, dedCtx1.db);
  assert.equal(h.createdApps.length, 1);

  // Cambio de projectId para la misma clínica -> inicializa instancia separada sin colisionar
  tenants['clinic-b'] = clinicDedicatedNewProj;
  const dedCtx3 = h.bridge.resolveTenantContext(clinicDedicatedNewProj);
  assert.notEqual(dedCtx3.db, dedCtx1.db);
  assert.notEqual(dedCtx3.db, h.defaultDb);
  assert.equal(dedCtx3.projectId, 'clinic-b2-proj');
  assert.equal(h.createdApps.length, 2);
  assert.equal(h.createdApps[1].name, 'mediswift_tenant_clinic-b_clinic-b2-proj');
});

test('b) Errores de configuración e inicialización dedicada nunca hacen fallback a defaultDb', () => {
  const incompleteTenant = makeTenant('clinic-broken', {
    mode: 'isolated',
    customConfig: {
      apiKey: 'only-key',
      authDomain: '',
      projectId: 'broken-proj',
      appId: '',
    },
  });
  const failingInitTenant = makeTenant('clinic-fail-init', {
    mode: 'isolated',
    customConfig: {
      apiKey: 'key-fail',
      authDomain: 'fail.firebaseapp.com',
      projectId: 'fail-proj',
      appId: '1:999:web:fail',
    },
  });

  const h = createMockHarness({
    'clinic-broken': incompleteTenant,
    'clinic-fail-init': failingInitTenant,
  });

  const observedErrors: Array<DedicatedTenantDatabaseError | null> = [];
  const unsubscribe = h.bridge.subscribeErrors((err) => observedErrors.push(err));

  assert.throws(
    () => h.bridge.getFirestoreForTenant(incompleteTenant),
    (err: unknown) =>
      err instanceof DedicatedTenantDatabaseError &&
      err.code === 'DEDICATED_DB_CONFIG_INVALID' &&
      err.institutionId === 'clinic-broken',
  );
  assert.equal(h.bridge.getLastError('clinic-broken')?.code, 'DEDICATED_DB_CONFIG_INVALID');
  assert.equal(observedErrors[observedErrors.length - 1]?.code, 'DEDICATED_DB_CONFIG_INVALID');

  h.setFailInit(true);
  assert.throws(
    () => h.bridge.getFirestoreForTenant(failingInitTenant),
    (err: unknown) =>
      err instanceof DedicatedTenantDatabaseError &&
      err.code === 'DEDICATED_DB_INIT_FAILED' &&
      err.institutionId === 'clinic-fail-init' &&
      err.projectId === 'fail-proj',
  );
  assert.equal(h.bridge.getLastError('clinic-fail-init')?.code, 'DEDICATED_DB_INIT_FAILED');
  assert.equal(observedErrors[observedErrors.length - 1]?.code, 'DEDICATED_DB_INIT_FAILED');
  assert.equal(h.createdApps.length, 0);

  unsubscribe();
});

test('c) Allowlist de colecciones globales permite plataforma y rechaza PHI/clínica', () => {
  const h = createMockHarness({ 'clinic-a': makeTenant('clinic-a', { mode: 'shared' }) });

  assert.equal(GLOBAL_PLATFORM_COLLECTIONS.includes('domain_routes'), true);
  assert.equal(GLOBAL_PLATFORM_COLLECTIONS.includes('settings'), true);
  assert.equal(h.bridge.getGlobalPlatformFirestore('domain_routes'), h.defaultDb);
  assert.equal(h.bridge.getGlobalPlatformFirestore('settings'), h.defaultDb);

  for (const forbidden of ['patients', 'meds', 'clinicalNotes'] as const) {
    assert.throws(
      () => h.bridge.getGlobalPlatformFirestore(forbidden as never),
      (err: unknown) =>
        err instanceof DedicatedTenantDatabaseError &&
        err.code === 'GLOBAL_DB_FORBIDDEN_FOR_CLINICAL_DATA',
    );
  }
});

test('d) Bloqueo por contexto de sesión verificado (usuario ordinario vs SuperAdmin)', () => {
  const clinicA = makeTenant('clinic-a', { mode: 'shared' });
  const clinicB = makeTenant('clinic-b', {
    mode: 'isolated',
    customConfig: {
      apiKey: 'key-b',
      authDomain: 'b.firebaseapp.com',
      projectId: 'proj-b',
      appId: '1:2:web:b',
    },
  });
  const h = createMockHarness({ 'clinic-a': clinicA, 'clinic-b': clinicB }, 'clinic-a');

  // Usuario regular verificado en clinic-a NO puede resolver clinic-b
  h.bridge.setVerifiedSessionContext({
    uid: 'user-a1',
    institutionId: 'clinic-a',
    isSuperAdmin: false,
  });

  const forcedByString = h.bridge.resolveTenantContext('clinic-b');
  assert.equal(forcedByString.institutionId, 'clinic-a');
  assert.equal(forcedByString.db, h.defaultDb);

  const forcedByProfile = h.bridge.resolveTenantContext(clinicB);
  assert.equal(forcedByProfile.institutionId, 'clinic-a');
  assert.equal(forcedByProfile.db, h.defaultDb);

  // SuperAdmin autenticado SÍ puede resolver clinic-b explícitamente
  h.bridge.setVerifiedSessionContext({
    uid: 'superadmin-1',
    institutionId: 'clinic-a',
    isSuperAdmin: true,
  });
  const superCtx = h.bridge.resolveTenantContext('clinic-b');
  assert.equal(superCtx.institutionId, 'clinic-b');
  assert.equal(superCtx.isDedicated, true);
  assert.notEqual(superCtx.db, h.defaultDb);

  // Limpiar contexto libera el bloqueo
  h.bridge.setVerifiedSessionContext(null);
  assert.equal(h.bridge.getVerifiedSessionContext(), null);
  h.setActiveTenantId('clinic-b');
  assert.equal(h.bridge.getInstitutionId(), 'clinic-b');
});

test('e) Cambio de tenant en sesión cancela listener anterior, limpia estado y descarta snapshots tardíos', () => {
  const clinicA = makeTenant('clinic-a', { mode: 'shared' });
  const clinicB = makeTenant('clinic-b', {
    mode: 'isolated',
    customConfig: {
      apiKey: 'key-b',
      authDomain: 'b.firebaseapp.com',
      projectId: 'proj-b',
      appId: '1:2:web:b',
    },
  });
  const h = createMockHarness({ 'clinic-a': clinicA, 'clinic-b': clinicB }, 'clinic-a');

  interface SubRecord {
    db: Firestore;
    path: string;
    unsubscribed: boolean;
    emit: (rows: Array<{ id: string; tenant: string }>) => void;
  }
  const activeSubs: Record<string, SubRecord> = {};
  let currentTenant = 'clinic-a';
  let visibleRecords: Array<{ id: string; tenant: string }> = [];
  let activeUnsub: (() => void) | null = null;
  let seq = 0;

  function switchTenantSubscription(nextTenant: string) {
    if (activeUnsub) {
      activeUnsub();
      activeUnsub = null;
    }
    visibleRecords = [];
    currentTenant = nextTenant;
    seq += 1;
    const token = seq;

    const ctx = h.bridge.resolveTenantContext(nextTenant);
    const colPath = h.bridge.getCollectionNamespace('patients', nextTenant);
    let disposed = false;

    const rec: SubRecord = {
      db: ctx.db,
      path: colPath,
      unsubscribed: false,
      emit: (rows) => {
        if (disposed || token !== seq || currentTenant !== nextTenant) return;
        visibleRecords = rows;
      },
    };
    activeSubs[nextTenant] = rec;
    activeUnsub = () => {
      disposed = true;
      rec.unsubscribed = true;
    };
  }

  switchTenantSubscription('clinic-a');
  activeSubs['clinic-a'].emit([{ id: 'p-a1', tenant: 'clinic-a' }]);
  assert.deepEqual(visibleRecords, [{ id: 'p-a1', tenant: 'clinic-a' }]);

  switchTenantSubscription('clinic-b');
  assert.equal(activeSubs['clinic-a'].unsubscribed, true);
  assert.deepEqual(visibleRecords, []);

  // Snapshot tardío de clinic-a debe ser ignorado
  activeSubs['clinic-a'].emit([{ id: 'p-a-stale', tenant: 'clinic-a' }]);
  assert.deepEqual(visibleRecords, []);

  // Snapshot válido de clinic-b desde su base dedicada
  activeSubs['clinic-b'].emit([{ id: 'p-b1', tenant: 'clinic-b' }]);
  assert.deepEqual(visibleRecords, [{ id: 'p-b1', tenant: 'clinic-b' }]);
  assert.notEqual(activeSubs['clinic-b'].db, h.defaultDb);
});

test('f) Enrutamiento de operaciones de pacientes/clínica y aborto seguro si falla base dedicada', () => {
  const clinicShared = makeTenant('clinic-shared', { mode: 'shared' });
  const clinicDed = makeTenant('clinic-ded', {
    mode: 'isolated',
    customConfig: {
      apiKey: 'key-ded',
      authDomain: 'ded.firebaseapp.com',
      projectId: 'proj-ded',
      appId: '1:555:web:ded',
    },
  });
  const clinicBroken = makeTenant('clinic-broken', {
    mode: 'isolated',
    customConfig: {
      apiKey: '',
      authDomain: '',
      projectId: '',
      appId: '',
    },
  });
  const h = createMockHarness({
    'clinic-shared': clinicShared,
    'clinic-ded': clinicDed,
    'clinic-broken': clinicBroken,
  });

  const subcollections = [
    'patients',
    'clinicalNotes',
    'clinicalDocuments',
    'clinical_drafts',
    'auxiliary_requests',
  ] as const;

  for (const sub of subcollections) {
    const sharedCtx = h.bridge.resolveTenantContext('clinic-shared');
    assert.equal(sharedCtx.projectId, 'mediswift-hospital');
    assert.equal(
      h.bridge.getCollectionNamespace(sub, 'clinic-shared'),
      `institutions/clinic-shared/${sub}`,
    );

    const dedCtx = h.bridge.resolveTenantContext('clinic-ded');
    assert.equal(dedCtx.projectId, 'proj-ded');
    assert.notEqual(dedCtx.db, h.defaultDb);
    assert.equal(
      h.bridge.getCollectionNamespace(sub, 'clinic-ded'),
      `institutions/clinic-ded/${sub}`,
    );
  }

  // Simular escritura clínica que debe abortar antes de tocar defaultDb
  let defaultDbTouched = false;
  function writeClinicalPatient(tenantId: string) {
    const db = h.bridge.getFirestoreForTenant(tenantId);
    const pathResolved = h.bridge.getCollectionNamespace('patients', tenantId);
    if (db === h.defaultDb) {
      defaultDbTouched = true;
    }
    return { db, pathResolved };
  }

  assert.throws(
    () => writeClinicalPatient('clinic-broken'),
    (err: unknown) =>
      err instanceof DedicatedTenantDatabaseError && err.code === 'DEDICATED_DB_CONFIG_INVALID',
  );
  assert.equal(defaultDbTouched, false);
});

test('g) Auditoría estática: cero imports directos de db fuera de firebase.ts y tenantDatabaseBridge.ts, y cero colecciones raíz clínicas legadas', () => {
  const rootDir = path.resolve(process.cwd(), 'src');
  const allowedDbImportFiles = new Set([
    path.normalize('src/lib/firebase.ts'),
    path.normalize('src/services/tenantDatabaseBridge.ts'),
  ]);

  function walk(dir: string): string[] {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        out.push(...walk(full));
      } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
        out.push(full);
      }
    }
    return out;
  }

  const allSourceFiles = walk(rootDir);
  assert.ok(allSourceFiles.length > 20, 'Se esperaban archivos fuente en src/');

  const firebaseImportRegex = /import\s*\{([^}]*)\}\s*from\s*['"][^'"]*lib\/firebase['"]/g;
  const directDbOffenders: string[] = [];

  for (const filePath of allSourceFiles) {
    const rel = path.normalize(path.relative(process.cwd(), filePath));
    const content = fs.readFileSync(filePath, 'utf8');
    let match: RegExpExecArray | null;
    firebaseImportRegex.lastIndex = 0;
    while ((match = firebaseImportRegex.exec(content)) !== null) {
      const specifiers = match[1]
        .split(',')
        .map((s) => s.trim().split(/\s+as\s+/)[0].trim())
        .filter(Boolean);
      if (specifiers.includes('db') && !allowedDbImportFiles.has(rel)) {
        directDbOffenders.push(rel);
      }
    }
  }

  assert.deepEqual(
    directDbOffenders,
    [],
    `Se encontraron imports directos de "db" desde lib/firebase: ${directDbOffenders.join(', ')}`,
  );

  // Guardrail sobre colecciones clínicas raíz corregidas en Fase 2
  const clinicalFilesToVerify = [
    'src/hooks/useClinicalPredictions.ts',
    'src/hooks/usePharmacyWorkflows.ts',
    'src/hooks/useUserAccessibility.ts',
    'src/views/PurchasesView.tsx',
  ];

  for (const relPath of clinicalFilesToVerify) {
    const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
    assert.equal(
      content.includes('tenantDatabaseBridge'),
      true,
      `${relPath} debe usar tenantDatabaseBridge`,
    );
    assert.equal(
      /collection\(\s*[^,]+,\s*['"](patients|meds|med_stock|med_stock_movements)['"]\s*\)/.test(
        content,
      ),
      false,
      `${relPath} no debe consultar colecciones clínicas raíz sin namespace institucional`,
    );
    assert.equal(
      /doc\(\s*[^,]+,\s*['"]users['"]/.test(content),
      false,
      `${relPath} no debe leer/escribir /users raíz para accesibilidad por institución`,
    );
  }

  const superAdminContent = fs.readFileSync(
    path.resolve(process.cwd(), 'src/views/SuperAdminConsoleView.tsx'),
    'utf8',
  );
  assert.equal(
    superAdminContent.includes("'med_stock'"),
    false,
    'SuperAdminConsoleView.tsx no debe contener el typo med_stock',
  );
  assert.equal(
    superAdminContent.includes('tenantDatabaseBridge.getFirestoreForTenant'),
    true,
    'SuperAdminConsoleView.tsx debe resolver la base destino mediante getFirestoreForTenant',
  );
  assert.equal(
    /collection\(\s*sourceDb,\s*['"](patients|meds|staff)['"]\s*\)/.test(superAdminContent),
    false,
    'SuperAdminConsoleView.tsx no debe leer colecciones clínicas raíz (/patients, /meds, /staff) desde navegador',
  );

  const achePathsToCheck = [
    path.resolve(process.cwd(), 'public/ache-swift/index.html'),
    path.resolve('c:/Users/Jose/OneDrive/Desktop/ache-swift/index.html'),
  ];
  for (const acheHtmlPath of achePathsToCheck) {
    if (!fs.existsSync(acheHtmlPath)) continue;
    const acheHtml = fs.readFileSync(acheHtmlPath, 'utf8');
    assert.equal(
      acheHtml.includes("const FB_COLLECTION = 'cola_recepcion'"),
      false,
      `${acheHtmlPath} no debe usar cola_recepcion raíz como fallback de FB_COLLECTION`,
    );
    assert.equal(
      acheHtml.includes("altGlobal = clinicCtx.isFlagship ? 'hc_pacientes_global' : 'mediswift_hc_pacientes_global'"),
      false,
      `${acheHtmlPath} no debe usar altGlobal hacia colecciones raíz legadas`,
    );
    assert.equal(
      acheHtml.includes("globalCol: clinicCtx.isFlagship ? 'hc_pacientes_global' : 'mediswift_hc_pacientes_global'"),
      false,
      `${acheHtmlPath} no debe adjuntar altFallbackCols sobre colecciones raíz legadas`,
    );
  }
});
