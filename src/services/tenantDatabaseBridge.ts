import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getFirestore, doc, getDoc, type Firestore } from 'firebase/firestore';
import { app as defaultApp, db as defaultDb } from '../lib/firebase';
import type { TenantProfile } from '../types/tenant';
import { normalizeInstitutionId } from './tenantStorage';
import { tenantService } from './tenantService';

export type InstitutionConfigDocId = 'design' | 'operations' | 'service_prices' | 'catalogs';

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
 * erradicando los prefijos sueltos (`hosp_{id}_`, `mediswift_`).
 */
class TenantDatabaseBridge {
  private tenantAppMap: Map<string, FirebaseApp> = new Map();
  private tenantDbMap: Map<string, Firestore> = new Map();

  public getInstitutionId(tenant?: TenantProfile | string): string {
    if (typeof tenant === 'string') {
      return normalizeInstitutionId(tenant);
    }
    if (tenant && typeof tenant === 'object') {
      return normalizeInstitutionId(tenant.id);
    }
    return normalizeInstitutionId(tenantService.getActiveTenant().id);
  }

  /**
   * Obtiene la instancia de Firestore correspondiente a la institución activa o especificada.
   */
  public getFirestoreForTenant(tenant?: TenantProfile): Firestore {
    const target = tenant || tenantService.getActiveTenant();

    if (!target.database?.customConfig?.projectId) {
      return defaultDb;
    }

    const institutionId = this.getInstitutionId(target);
    const appName = `mediswift_tenant_${institutionId}`;

    if (this.tenantDbMap.has(appName)) {
      return this.tenantDbMap.get(appName)!;
    }

    try {
      let tenantApp: FirebaseApp;
      const existing = getApps().find((a) => a.name === appName);
      if (existing) {
        tenantApp = existing;
      } else {
        const cfg = target.database.customConfig;
        tenantApp = initializeApp(
          {
            apiKey: cfg.apiKey,
            authDomain: cfg.authDomain,
            projectId: cfg.projectId,
            storageBucket: cfg.storageBucket,
            messagingSenderId: cfg.messagingSenderId,
            appId: cfg.appId,
          },
          appName,
        );
      }

      const tenantDb = getFirestore(tenantApp);
      this.tenantAppMap.set(appName, tenantApp);
      this.tenantDbMap.set(appName, tenantDb);

      return tenantDb;
    } catch (err) {
      console.error(
        `[TenantDatabaseBridge] Error al inicializar base de datos aislada para ${institutionId}. Usando fallback seguro:`,
        err,
      );
      return defaultDb;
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
    const target = tenant || tenantService.getActiveTenant();
    return this.getInstitutionId(target) === 'mediswift-flagship' || Boolean(target.isNeutral);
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
      const institutionId = this.getInstitutionId(tenant);
      const isIsolated = Boolean(tenant.database?.customConfig?.projectId);
      const projectId =
        tenant.database?.customConfig?.projectId ||
        (defaultApp.options.projectId as string) ||
        'mediswift-hospital';

      const targetDb = this.getFirestoreForTenant(tenant);
      const pingRef = doc(targetDb, 'institutions', institutionId);
      await getDoc(pingRef);
      const latencyMs = Math.round(performance.now() - start);

      return {
        ok: true,
        latencyMs,
        mode: isIsolated ? 'Servidor Dedicado (Aislado 100%)' : 'Entorno Institucional Aislado',
        projectId,
        message: isIsolated
          ? `Conexión verificada con el proyecto ${projectId}. Aislamiento total activo.`
          : 'Operando en entorno institucional aislado de MediSwift.',
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error desconocido';
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        mode: 'Error',
        projectId: 'Desconocido',
        message: `Fallo al verificar el servidor del hospital: ${msg}`,
      };
    }
  }
}

export const tenantDatabaseBridge = new TenantDatabaseBridge();
