import { initializeApp, getApps, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getFirestore, doc, getDoc, type Firestore } from 'firebase/firestore';
import { app as defaultApp, db as defaultDb } from '../lib/firebase';
import type { TenantProfile } from '../types/tenant';
import { normalizeInstitutionId } from './tenantStorage';
import { tenantService } from './tenantService';

export type InstitutionConfigDocId = 'design' | 'operations' | 'service_prices' | 'catalogs';

export const GLOBAL_PLATFORM_COLLECTIONS = Object.freeze([
  'platform_admins',
  'domain_routes',
  'format_master_schemas',
  'format_resolved',
  'plantillas_pdf',
  'insurance_templates',
  'settings',
  'users',
  'institutions',
] as const);

export type GlobalPlatformCollection = (typeof GLOBAL_PLATFORM_COLLECTIONS)[number];

const GLOBAL_PLATFORM_COLLECTION_SET = new Set<string>(GLOBAL_PLATFORM_COLLECTIONS);

export type DedicatedTenantDatabaseErrorCode =
  | 'DEDICATED_DB_CONFIG_INVALID'
  | 'DEDICATED_DB_INIT_FAILED'
  | 'GLOBAL_DB_FORBIDDEN_FOR_CLINICAL_DATA';

export class DedicatedTenantDatabaseError extends Error {
  public readonly code: DedicatedTenantDatabaseErrorCode;
  public readonly institutionId: string;
  public readonly projectId?: string;
  public readonly cause?: unknown;

  constructor(
    code: DedicatedTenantDatabaseErrorCode,
    institutionId: string,
    message: string,
    projectId?: string,
    cause?: unknown,
  ) {
    super(message);
    this.name = 'DedicatedTenantDatabaseError';
    this.code = code;
    this.institutionId = institutionId;
    this.projectId = projectId;
    this.cause = cause;
  }
}

export interface VerifiedSessionTenantContext {
  uid: string;
  institutionId: string;
  isSuperAdmin: boolean;
}

export interface ResolvedTenantFirestoreContext {
  db: Firestore;
  institutionId: string;
  projectId: string;
  isDedicated: boolean;
}

export interface TenantDatabaseBridgeDeps {
  defaultApp?: FirebaseApp;
  defaultDb?: Firestore;
  initializeAppFn?: (options: FirebaseOptions, name?: string) => FirebaseApp;
  getAppsFn?: () => FirebaseApp[];
  getFirestoreFn?: (app: FirebaseApp) => Firestore;
  getActiveTenantFn?: () => TenantProfile;
  getTenantByIdFn?: (institutionId: string) => TenantProfile | undefined;
}

const ACHE_QUEUE_LEGACY_COLLECTIONS = new Set([
  'hc_pacientes_global',
  'cola_recepcion',
  'hc_papelera',
]);

function trimSlashes(path: string): string {
  return String(path || '').trim().replace(/^\/+|\/+$/g, '');
}

/**
 * Puente de Aislamiento Canónico Multi-Institución.
 * Unifica todas las rutas hacia `/institutions/{institutionId}/...` y `/domain_routes/{normalizedHostname}`,
 * y resuelve la instancia de Firestore por institución sin fallback silencioso a la base global.
 */
export class TenantDatabaseBridge {
  private tenantAppMap: Map<string, FirebaseApp> = new Map();
  private tenantDbMap: Map<string, Firestore> = new Map();
  private verifiedSessionContext: VerifiedSessionTenantContext | null = null;
  private lastErrorByTenant: Map<string, DedicatedTenantDatabaseError> = new Map();
  private lastError: DedicatedTenantDatabaseError | null = null;
  private errorListeners: Set<(err: DedicatedTenantDatabaseError | null) => void> = new Set();

  private readonly deps: TenantDatabaseBridgeDeps;

  constructor(deps: TenantDatabaseBridgeDeps = {}) {
    this.deps = deps;
  }

  private getDefaultApp(): FirebaseApp {
    return this.deps.defaultApp ?? defaultApp;
  }

  private getDefaultDb(): Firestore {
    return this.deps.defaultDb ?? defaultDb;
  }

  private getActiveTenant(): TenantProfile {
    if (this.deps.getActiveTenantFn) {
      return this.deps.getActiveTenantFn();
    }
    return tenantService.getActiveTenant();
  }

  private findTenantById(institutionId: string): TenantProfile | undefined {
    const normalized = normalizeInstitutionId(institutionId);
    if (this.deps.getTenantByIdFn) {
      return this.deps.getTenantByIdFn(normalized);
    }
    const active = tenantService.getActiveTenant();
    if (normalizeInstitutionId(active.id) === normalized) {
      return active;
    }
    return tenantService
      .getRegistry()
      .find((t) => normalizeInstitutionId(t.id) === normalized);
  }

  public setVerifiedSessionContext(ctx: VerifiedSessionTenantContext | null): void {
    if (!ctx) {
      this.verifiedSessionContext = null;
      return;
    }
    this.verifiedSessionContext = {
      uid: String(ctx.uid || '').trim(),
      institutionId: normalizeInstitutionId(ctx.institutionId),
      isSuperAdmin: ctx.isSuperAdmin === true,
    };
  }

  public getVerifiedSessionContext(): VerifiedSessionTenantContext | null {
    return this.verifiedSessionContext ? { ...this.verifiedSessionContext } : null;
  }

  public subscribeErrors(
    listener: (err: DedicatedTenantDatabaseError | null) => void,
  ): () => void {
    this.errorListeners.add(listener);
    listener(this.lastError);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  public getLastError(institutionId?: string): DedicatedTenantDatabaseError | null {
    if (institutionId) {
      return this.lastErrorByTenant.get(normalizeInstitutionId(institutionId)) ?? null;
    }
    return this.lastError;
  }

  public clearError(institutionId?: string): void {
    if (institutionId) {
      const id = normalizeInstitutionId(institutionId);
      const removed = this.lastErrorByTenant.delete(id);
      if (this.lastError && this.lastError.institutionId === id) {
        this.lastError = null;
        this.notifyErrorListeners();
      } else if (removed) {
        this.notifyErrorListeners();
      }
      return;
    }
    if (this.lastError || this.lastErrorByTenant.size > 0) {
      this.lastErrorByTenant.clear();
      this.lastError = null;
      this.notifyErrorListeners();
    }
  }

  public resetForTests(): void {
    this.tenantAppMap.clear();
    this.tenantDbMap.clear();
    this.verifiedSessionContext = null;
    this.lastErrorByTenant.clear();
    this.lastError = null;
    this.errorListeners.clear();
  }

  private notifyErrorListeners(): void {
    for (const listener of this.errorListeners) {
      try {
        listener(this.lastError);
      } catch {
        // Ignorar errores de suscriptores UI
      }
    }
  }

  private recordError(err: DedicatedTenantDatabaseError): void {
    this.lastErrorByTenant.set(err.institutionId, err);
    this.lastError = err;
    this.notifyErrorListeners();
  }

  private resolveTargetTenant(tenant?: TenantProfile | string): {
    institutionId: string;
    profile?: TenantProfile;
  } {
    const verified = this.verifiedSessionContext;
    if (verified && !verified.isSuperAdmin) {
      const verifiedId = normalizeInstitutionId(verified.institutionId);
      if (tenant && typeof tenant === 'object' && normalizeInstitutionId(tenant.id) === verifiedId) {
        return { institutionId: verifiedId, profile: tenant };
      }
      const found = this.findTenantById(verifiedId);
      return { institutionId: verifiedId, profile: found };
    }

    if (tenant && typeof tenant === 'object') {
      const id = normalizeInstitutionId(tenant.id);
      return { institutionId: id, profile: tenant };
    }

    if (typeof tenant === 'string' && tenant.trim()) {
      const id = normalizeInstitutionId(tenant);
      const found = this.findTenantById(id);
      return { institutionId: id, profile: found };
    }

    const active = this.getActiveTenant();
    return { institutionId: normalizeInstitutionId(active.id), profile: active };
  }

  public getInstitutionId(tenant?: TenantProfile | string): string {
    return this.resolveTargetTenant(tenant).institutionId;
  }

  /**
   * Devuelve la instancia de Firestore global únicamente para colecciones de plataforma explícitamente permitidas.
   * Rechaza cualquier colección clínica u operativa para evitar fugas hacia la base global.
   */
  public getGlobalPlatformFirestore(collectionName: GlobalPlatformCollection): Firestore {
    const cleanName = trimSlashes(collectionName);
    if (!GLOBAL_PLATFORM_COLLECTION_SET.has(cleanName)) {
      const instId = this.getInstitutionId();
      throw new DedicatedTenantDatabaseError(
        'GLOBAL_DB_FORBIDDEN_FOR_CLINICAL_DATA',
        instId,
        `Operación rechazada: "${cleanName}" no es una colección global de plataforma; debe resolverse vía getFirestoreForTenant().`,
      );
    }
    return this.getDefaultDb();
  }

  /**
   * Obtiene la instancia de Firestore correspondiente a la institución activa o especificada.
   * Si la clínica declara `database.customConfig` (servidor Firebase externo dedicado),
   * exige inicialización válida (projectId, apiKey, authDomain, appId) y NUNCA hace fallback silencioso a defaultDb.
   * Si `mode === 'isolated'` sin `customConfig`, opera con aislamiento lógico estricto bajo `/institutions/{institutionId}` en la base principal.
   */
  public getFirestoreForTenant(tenant?: TenantProfile | string): Firestore {
    return this.resolveTenantContext(tenant).db;
  }

  public resolveTenantContext(tenant?: TenantProfile | string): ResolvedTenantFirestoreContext {
    const { institutionId, profile } = this.resolveTargetTenant(tenant);
    const cfg = profile?.database?.customConfig;
    const hasCustomCfgObject = Boolean(cfg && typeof cfg === 'object' && !Array.isArray(cfg));
    const hasCustomCfgFields = Boolean(
      cfg &&
        (String(cfg.projectId ?? '').trim() ||
          String(cfg.apiKey ?? '').trim() ||
          String(cfg.appId ?? '').trim() ||
          String(cfg.authDomain ?? '').trim() ||
          String(cfg.storageBucket ?? '').trim() ||
          String(cfg.messagingSenderId ?? '').trim()),
    );
    const requiresDedicated = hasCustomCfgObject || hasCustomCfgFields;

    if (!requiresDedicated) {
      this.clearError(institutionId);
      const defaultProjectId = String(
        (this.getDefaultApp()?.options?.projectId as string | undefined) || 'mediswift-hospital',
      );
      return {
        db: this.getDefaultDb(),
        institutionId,
        projectId: defaultProjectId,
        isDedicated: false,
      };
    }

    const projectId = typeof cfg?.projectId === 'string' ? cfg.projectId.trim() : '';
    const apiKey = typeof cfg?.apiKey === 'string' ? cfg.apiKey.trim() : '';
    const authDomain = typeof cfg?.authDomain === 'string' ? cfg.authDomain.trim() : '';
    const appId = typeof cfg?.appId === 'string' ? cfg.appId.trim() : '';

    if (!projectId || !apiKey || !authDomain || !appId) {
      const missingFields: string[] = [];
      if (!projectId) missingFields.push('projectId');
      if (!apiKey) missingFields.push('apiKey');
      if (!authDomain) missingFields.push('authDomain');
      if (!appId) missingFields.push('appId');
      const err = new DedicatedTenantDatabaseError(
        'DEDICATED_DB_CONFIG_INVALID',
        institutionId,
        `Error de aislamiento (${institutionId}): configuración incompleta de base dedicada (${missingFields.join(', ')}). Escrituras clínicas detenidas.`,
        projectId || undefined,
      );
      this.recordError(err);
      throw err;
    }

    const baseAppName = `mediswift_tenant_${institutionId}`;
    const cacheKey = `${baseAppName}::${projectId}`;

    if (this.tenantDbMap.has(cacheKey)) {
      this.clearError(institutionId);
      return {
        db: this.tenantDbMap.get(cacheKey)!,
        institutionId,
        projectId,
        isDedicated: true,
      };
    }

    const getAppsFn = this.deps.getAppsFn ?? getApps;
    const initializeAppFn = this.deps.initializeAppFn ?? initializeApp;
    const getFirestoreFn = this.deps.getFirestoreFn ?? getFirestore;

    try {
      const existingApps = getAppsFn();
      const sameProjectApp = existingApps.find(
        (a) =>
          (a.name === baseAppName || a.name === `${baseAppName}_${projectId}`) &&
          a.options?.projectId === projectId,
      );

      let tenantApp: FirebaseApp;
      if (sameProjectApp) {
        tenantApp = sameProjectApp;
      } else {
        const nameCollision = existingApps.some((a) => a.name === baseAppName);
        const appName = nameCollision ? `${baseAppName}_${projectId}` : baseAppName;
        tenantApp = initializeAppFn(
          {
            apiKey,
            authDomain,
            projectId,
            storageBucket: cfg?.storageBucket,
            messagingSenderId: cfg?.messagingSenderId,
            appId,
          },
          appName,
        );
      }

      const tenantDb = getFirestoreFn(tenantApp);
      this.tenantAppMap.set(cacheKey, tenantApp);
      this.tenantDbMap.set(cacheKey, tenantDb);
      this.clearError(institutionId);

      return {
        db: tenantDb,
        institutionId,
        projectId,
        isDedicated: true,
      };
    } catch (rawErr) {
      const detail = rawErr instanceof Error ? rawErr.message : String(rawErr);
      const err =
        rawErr instanceof DedicatedTenantDatabaseError
          ? rawErr
          : new DedicatedTenantDatabaseError(
              'DEDICATED_DB_INIT_FAILED',
              institutionId,
              `Error al inicializar base dedicada para ${institutionId} (${projectId}): ${detail}. Operaciones detenidas sin fallback.`,
              projectId,
              rawErr,
            );
      this.recordError(err);
      throw err;
    }
  }

  /**
   * Resuelve la ruta de colección canónica aislada bajo `/institutions/{institutionId}/{subcollection}`.
   */
  public getCollectionNamespace(
    baseCollection: string,
    tenant?: TenantProfile | string,
  ): string {
    const institutionId = this.getInstitutionId(tenant);
    const rawSub = trimSlashes(baseCollection);
    const subcollection = ACHE_QUEUE_LEGACY_COLLECTIONS.has(rawSub) ? 'ache_queue' : rawSub;
    return `institutions/${institutionId}/${subcollection}`;
  }

  public getInstitutionDocPath(tenant?: TenantProfile | string): string {
    return `institutions/${this.getInstitutionId(tenant)}`;
  }

  public getInstitutionCollectionPath(
    subcollection: string,
    tenant?: TenantProfile | string,
  ): string {
    return this.getCollectionNamespace(subcollection, tenant);
  }

  public getInstitutionConfigDocPath(
    docId: InstitutionConfigDocId,
    tenant?: TenantProfile | string,
  ): string {
    return `institutions/${this.getInstitutionId(tenant)}/config/${docId}`;
  }

  public getDomainRouteDocPath(normalizedHostname: string): string {
    const cleanHost = trimSlashes(String(normalizedHostname || '').toLowerCase());
    return `domain_routes/${cleanHost}`;
  }

  public getMasterSchemaDocPath(schemaIdWithVersion: string): string {
    return `format_master_schemas/${trimSlashes(schemaIdWithVersion)}`;
  }

  public getResolvedFormatDocPath(hash: string): string {
    return `format_resolved/${trimSlashes(hash)}`;
  }

  public getStorageBrandingPath(institutionId: string, fileName?: string): string {
    const id = normalizeInstitutionId(institutionId);
    const suffix = fileName ? `/${trimSlashes(fileName)}` : '';
    return `institutions/${id}/branding${suffix}`;
  }

  public getStoragePatientPath(
    institutionId: string,
    patientId: string,
    subPath?: string,
  ): string {
    const id = normalizeInstitutionId(institutionId);
    const pid = trimSlashes(patientId);
    const suffix = subPath ? `/${trimSlashes(subPath)}` : '';
    return `institutions/${id}/pacientes/${pid}${suffix}`;
  }

  public getStorageClinicalSnapshotPath(
    institutionId: string,
    docId: string,
    fileName?: string,
  ): string {
    const id = normalizeInstitutionId(institutionId);
    const did = trimSlashes(docId);
    const suffix = fileName ? `/${trimSlashes(fileName)}` : '';
    return `institutions/${id}/clinical_snapshots/${did}${suffix}`;
  }

  public getStorageDicomPath(institutionId: string, subPath?: string): string {
    const id = normalizeInstitutionId(institutionId);
    const suffix = subPath ? `/${trimSlashes(subPath)}` : '';
    return `institutions/${id}/dicom${suffix}`;
  }

  public isMedicaCiudad(tenant?: TenantProfile): boolean {
    return this.getInstitutionId(tenant) === 'medicaciudad';
  }

  public isFlagship(tenant?: TenantProfile): boolean {
    const resolved = this.resolveTargetTenant(tenant);
    return resolved.institutionId === 'mediswift-flagship' || Boolean(resolved.profile?.isNeutral);
  }

  /**
   * Test de diagnóstico de salud del servidor de datos de la institución.
   */
  public async testTenantConnection(tenant: TenantProfile): Promise<{
    ok: boolean;
    latencyMs: number;
    mode: string;
    projectId: string;
    message: string;
  }> {
    const start = performance.now();
    try {
      const ctx = this.resolveTenantContext(tenant);
      const pingRef = doc(ctx.db, 'institutions', ctx.institutionId);
      await getDoc(pingRef);
      const latencyMs = Math.round(performance.now() - start);

      return {
        ok: true,
        latencyMs,
        mode: ctx.isDedicated ? 'Servidor Dedicado (Aislado 100%)' : 'Entorno Institucional Aislado',
        projectId: ctx.projectId,
        message: ctx.isDedicated
          ? `Conexión verificada con el proyecto ${ctx.projectId}. Aislamiento total activo.`
          : 'Operando en entorno institucional aislado de MediSwift.',
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error desconocido';
      const projectId =
        err instanceof DedicatedTenantDatabaseError && err.projectId
          ? err.projectId
          : tenant.database?.customConfig?.projectId || 'Desconocido';
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        mode: 'Error',
        projectId,
        message: `Fallo al verificar el servidor del hospital: ${msg}`,
      };
    }
  }
}

export const tenantDatabaseBridge = new TenantDatabaseBridge();
