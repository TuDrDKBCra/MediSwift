import type {
  DomainRouteRecord,
  TenantDesignConfig,
  TenantOperationalConfig,
  TenantProfile,
} from '../types/tenant';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { cleanFirestoreData, idbGetSetting, idbSetSetting } from './persistentSettingsService';
import { createTenantStorage, normalizeInstitutionId } from './tenantStorage';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import { clinicAgentClient } from './clinicAgentClient';
import {
  cacheInstitutionForHostname,
  getCachedInstitutionForHostname,
  getLockedOriginTenantId,
  isOriginLockedToSingleTenant,
  normalizeHostname,
  normalizeSwiftTenantId,
  persistBootBrandingSnapshot,
  SESSION_TENANT_STORAGE_KEY,
} from '../utils/bootBrandingSync';
import { injectDesignTokensToDOM } from '../contexts/DesignTokenProvider';

export const FLAGSHIP_TENANT: TenantProfile = {
  id: 'mediswift-flagship',
  name: 'MediSwift Clinical Platform',
  shortName: 'MediSwift',
  tagline: '',
  address: '',
  phone: '',
  location: '',
  clues: '',
  oid: '',
  licenciaSanitaria: '',
  responsableSanitario: '',
  cedulaResponsable: '',
  rfc: '',
  razonSocial: '',
  emailContacto: '',
  emergencyPhone: '',
  folioPrefix: '',
  rentNotice: '',
  logoUrl: '/mediswift-logo.png',
  isNeutral: true,
  theme: {
    primary: '#0B1F3A',
    accent: '#8AC30E',
    navy: '#071527',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
    useCustomShellSurfaces: false,
    fontFamily: 'plus-jakarta',
    mode: 'light',
    contrast: 'standard',
  },
  database: {
    mode: 'isolated',
    firestorePrefix: '/institutions/mediswift-flagship',
    lastBackup: new Date().toISOString(),
  },
  modules: {
    urgencias: true,
    hospitalizacion: true,
    farmacia: true,
    laboratorio: true,
    imagenologia: true,
    aseguradoras: true,
    censo: true,
    reportes: true,
    portalPacientes: true,
    quirofano: true,
  },
  versionControl: {
    channel: 'trunk_latest',
    pinnedVersion: 'v2.6.0-core',
    allowCoreUpdates: true,
    lastCoreSyncDate: new Date().toISOString(),
  },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: new Date().toISOString(),
};

export const MEDICA_CIUDAD_TENANT: TenantProfile = {
  id: 'medicaciudad',
  name: 'MediSwift',
  shortName: 'MediSwift',
  tagline: '',
  address: '',
  phone: '',
  location: '',
  clues: '',
  oid: '',
  licenciaSanitaria: '',
  responsableSanitario: '',
  cedulaResponsable: '',
  rfc: '',
  logoUrl: '/logo-mediswift.png',
  isNeutral: false,
  theme: {
    primary: '#0B1F3A',
    accent: '#0284c7',
    navy: '#071527',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
    useCustomShellSurfaces: false,
    fontFamily: 'plus-jakarta',
    mode: 'light',
    contrast: 'standard',
  },
  database: {
    mode: 'isolated',
    firestorePrefix: '/institutions/medicaciudad',
    lastBackup: new Date().toISOString(),
  },
  modules: {
    urgencias: true,
    hospitalizacion: true,
    farmacia: true,
    laboratorio: true,
    imagenologia: true,
    aseguradoras: true,
    censo: true,
    reportes: true,
    portalPacientes: true,
    quirofano: false,
  },
  versionControl: {
    channel: 'trunk_latest',
    pinnedVersion: 'v2.6.0-core',
    allowCoreUpdates: true,
    lastCoreSyncDate: new Date().toISOString(),
  },
  createdAt: '2026-02-15T00:00:00.000Z',
  updatedAt: new Date().toISOString(),
};

const STORAGE_KEY_REGISTRY = 'mediswift_tenant_fleet_registry_v1';
const STORAGE_KEY_ACTIVE_ID = 'mediswift_active_tenant_id';
const FIRESTORE_FLEET_DOC_ID = 'tenant_fleet_registry';

export function tenantToDesignConfig(tenant: TenantProfile): TenantDesignConfig {
  return cleanFirestoreData({
    institutionId: normalizeInstitutionId(tenant.id),
    displayName: tenant.name || '',
    shortName: tenant.shortName || '',
    tagline: tenant.tagline || '',
    logoUrl: tenant.logoUrl || '',
    faviconUrl: tenant.faviconUrl || undefined,
    appIconUrl: tenant.appIconUrl || undefined,
    appIcon192Url: tenant.appIcon192Url || undefined,
    appIcon512Url: tenant.appIcon512Url || undefined,
    appleTouchIconUrl: tenant.appleTouchIconUrl || undefined,
    primary: tenant.theme.primary || '#0B1F3A',
    navy: tenant.theme.navy || tenant.theme.primary || '#071527',
    accent: tenant.theme.accent || '#0284c7',
    bgLight: tenant.theme.bgLight || '#F8FAFC',
    bgDark: tenant.theme.bgDark || '#090D16',
    surfaceLight: tenant.theme.surfaceLight || '#FFFFFF',
    surfaceDark: tenant.theme.surfaceDark || '#111827',
    useCustomShellSurfaces: tenant.theme.useCustomShellSurfaces === true,
    fontFamily: tenant.theme.fontFamily || 'plus-jakarta',
    mode: tenant.theme.mode || 'light',
    contrast: tenant.theme.contrast || 'standard',
    updatedAt: tenant.updatedAt || new Date().toISOString(),
  });
}

export function tenantToOperationalConfig(tenant: TenantProfile): TenantOperationalConfig {
  return cleanFirestoreData({
    institutionId: normalizeInstitutionId(tenant.id),
    razonSocial: tenant.razonSocial,
    rfc: tenant.rfc,
    regimenFiscal: tenant.regimenFiscal,
    clues: tenant.clues,
    oid: tenant.oid,
    licenciaSanitaria: tenant.licenciaSanitaria,
    responsableSanitario: tenant.responsableSanitario,
    cedulaResponsable: tenant.cedulaResponsable,
    address: tenant.address,
    phone: tenant.phone,
    emergencyPhone: tenant.emergencyPhone,
    emailContacto: tenant.emailContacto,
    location: tenant.location,
    folioPrefix: tenant.folioPrefix,
    rentNotice: tenant.rentNotice,
    hosting: tenant.hosting,
    modules: tenant.modules,
    subscription: tenant.subscription,
    versionControl: tenant.versionControl,
    updatedAt: tenant.updatedAt || new Date().toISOString(),
  });
}

export function mergeConfigsIntoTenant(
  base: TenantProfile,
  design?: Partial<TenantDesignConfig> | null,
  ops?: Partial<TenantOperationalConfig> | null,
  root?: Partial<TenantProfile> | null,
): TenantProfile {
  const next: TenantProfile = {
    ...base,
    theme: { ...base.theme },
    database: {
      ...base.database,
      firestorePrefix: `/institutions/${normalizeInstitutionId(base.id)}`,
    },
    modules: { ...base.modules },
    versionControl: { ...base.versionControl },
  };

  if (root) {
    if (root.name !== undefined) next.name = root.name;
    if (root.shortName !== undefined) next.shortName = root.shortName;
    if (root.tagline !== undefined) next.tagline = root.tagline;
    if (root.logoUrl !== undefined) next.logoUrl = root.logoUrl;
    if (root.faviconUrl !== undefined) next.faviconUrl = root.faviconUrl;
    if (root.appIconUrl !== undefined) next.appIconUrl = root.appIconUrl;
    if (root.appIcon192Url !== undefined) next.appIcon192Url = root.appIcon192Url;
    if (root.appIcon512Url !== undefined) next.appIcon512Url = root.appIcon512Url;
    if (root.appleTouchIconUrl !== undefined) next.appleTouchIconUrl = root.appleTouchIconUrl;
    if ((root as { status?: string }).status !== undefined) {
      (next as TenantProfile & { status?: string }).status = (root as { status?: string }).status;
    }
    if (root.hosting !== undefined) next.hosting = root.hosting;
    if (root.modules !== undefined) next.modules = { ...next.modules, ...root.modules };
    if (root.subscription !== undefined) next.subscription = root.subscription;
    if (root.theme !== undefined) next.theme = { ...next.theme, ...root.theme };
  }

  if (design) {
    if (design.displayName !== undefined) next.name = design.displayName;
    if (design.shortName !== undefined) next.shortName = design.shortName;
    if (design.tagline !== undefined) next.tagline = design.tagline;
    if (design.logoUrl !== undefined) next.logoUrl = design.logoUrl;
    if (design.faviconUrl !== undefined) next.faviconUrl = design.faviconUrl;
    if (design.appIconUrl !== undefined) next.appIconUrl = design.appIconUrl;
    if (design.appIcon192Url !== undefined) next.appIcon192Url = design.appIcon192Url;
    if (design.appIcon512Url !== undefined) next.appIcon512Url = design.appIcon512Url;
    if (design.appleTouchIconUrl !== undefined) next.appleTouchIconUrl = design.appleTouchIconUrl;
    if (design.primary) next.theme.primary = design.primary;
    if (design.navy) next.theme.navy = design.navy;
    if (design.accent) next.theme.accent = design.accent;
    if (design.bgLight !== undefined) next.theme.bgLight = design.bgLight;
    if (design.bgDark !== undefined) next.theme.bgDark = design.bgDark;
    if (design.surfaceLight !== undefined) next.theme.surfaceLight = design.surfaceLight;
    if (design.surfaceDark !== undefined) next.theme.surfaceDark = design.surfaceDark;
    if (design.useCustomShellSurfaces !== undefined) {
      next.theme.useCustomShellSurfaces = design.useCustomShellSurfaces === true;
    }
    if (design.fontFamily) next.theme.fontFamily = design.fontFamily;
    if (design.mode) next.theme.mode = design.mode;
    if (design.contrast) next.theme.contrast = design.contrast;
  }

  if (ops) {
    if (ops.razonSocial !== undefined) next.razonSocial = ops.razonSocial;
    if (ops.rfc !== undefined) next.rfc = ops.rfc;
    if (ops.regimenFiscal !== undefined) next.regimenFiscal = ops.regimenFiscal;
    if (ops.clues !== undefined) next.clues = ops.clues;
    if (ops.oid !== undefined) next.oid = ops.oid;
    if (ops.licenciaSanitaria !== undefined) next.licenciaSanitaria = ops.licenciaSanitaria;
    if (ops.responsableSanitario !== undefined) next.responsableSanitario = ops.responsableSanitario;
    if (ops.cedulaResponsable !== undefined) next.cedulaResponsable = ops.cedulaResponsable;
    if (ops.address !== undefined) next.address = ops.address;
    if (ops.phone !== undefined) next.phone = ops.phone;
    if (ops.emergencyPhone !== undefined) next.emergencyPhone = ops.emergencyPhone;
    if (ops.emailContacto !== undefined) next.emailContacto = ops.emailContacto;
    if (ops.location !== undefined) next.location = ops.location;
    if (ops.folioPrefix !== undefined) next.folioPrefix = ops.folioPrefix;
    if (ops.rentNotice !== undefined) next.rentNotice = ops.rentNotice;
    if (ops.hosting) next.hosting = ops.hosting;
    if (ops.modules) next.modules = { ...next.modules, ...ops.modules };
    if (ops.subscription) next.subscription = ops.subscription;
    if (ops.versionControl) next.versionControl = { ...next.versionControl, ...ops.versionControl };
  }

  const timestamps = [base.updatedAt, design?.updatedAt, ops?.updatedAt, root?.updatedAt]
    .filter((v): v is string => Boolean(v))
    .map((v) => new Date(v).getTime())
    .filter((n) => !Number.isNaN(n));
  if (timestamps.length > 0) {
    next.updatedAt = new Date(Math.max(...timestamps)).toISOString();
  }

  return next;
}

class TenantService {
  private activeTenant: TenantProfile | null = null;
  private listeners: Array<(tenant: TenantProfile) => void> = [];
  private hydrationListeners: Array<() => void> = [];
  private hydrated = false;
  private cloudInitStarted = false;
  private subscribedConfigTenantId: string | null = null;
  private configUnsubRoot: (() => void) | null = null;
  private configUnsubDesign: (() => void) | null = null;
  private configUnsubOps: (() => void) | null = null;
  private configUnsubAgent: (() => void) | null = null;

  constructor() {
    this.ensureDefaults();
    this.initPersistentSync();
  }

  public isHydrated(): boolean {
    return this.hydrated;
  }

  public subscribeHydration(callback: () => void): () => void {
    this.hydrationListeners.push(callback);
    return () => {
      this.hydrationListeners = this.hydrationListeners.filter((cb) => cb !== callback);
    };
  }

  private markHydrated(): void {
    if (this.hydrated) return;
    this.hydrated = true;
    this.hydrationListeners.forEach((cb) => {
      try {
        cb();
      } catch {
        /* ignore listener error */
      }
    });
  }

  private ensureDefaults(): void {
    const registry = this.getRegistry();
    if (registry.length === 0) {
      const initial = [FLAGSHIP_TENANT, MEDICA_CIUDAD_TENANT];
      try {
        localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(initial));
      } catch (err) {
        console.warn('[TenantService] No se pudo guardar registro inicial:', err);
      }
      void idbSetSetting(STORAGE_KEY_REGISTRY, initial);
    }
  }

  private createFallbackTenantShell(institutionId: string): TenantProfile {
    const id = normalizeInstitutionId(institutionId);
    const known = this.getRegistry().find((t) => normalizeInstitutionId(t.id) === id);
    if (known) return known;
    return {
      ...FLAGSHIP_TENANT,
      id,
      name: id === 'mediswift-flagship' ? FLAGSHIP_TENANT.name : '',
      shortName: id === 'mediswift-flagship' ? FLAGSHIP_TENANT.shortName : '',
      logoUrl: id === 'mediswift-flagship' ? '/mediswift-logo.png' : '',
      isNeutral: id === 'mediswift-flagship',
      database: {
        mode: 'isolated',
        firestorePrefix: `/institutions/${id}`,
        lastBackup: new Date().toISOString(),
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  private hydrateTenantWithPartitionedStorage(tenant: TenantProfile): TenantProfile {
    const id = normalizeInstitutionId(tenant.id);
    const storage = createTenantStorage(id);
    const localDesign = storage.getJSON<TenantDesignConfig>('config/design');
    const localOps = storage.getJSON<TenantOperationalConfig>('config/operations');
    if (!localDesign && !localOps) return tenant;
    return mergeConfigsIntoTenant(tenant, localDesign, localOps);
  }

  private upsertRegistryEntry(updated: TenantProfile): void {
    const registry = this.getRegistry();
    const id = normalizeInstitutionId(updated.id);
    const idx = registry.findIndex((t) => normalizeInstitutionId(t.id) === id);
    const nextRegistry =
      idx >= 0
        ? registry.map((t, i) => (i === idx ? updated : t))
        : [...registry, updated];
    try {
      localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(nextRegistry));
    } catch {
      /* ignore localStorage quota */
    }
    void idbSetSetting(STORAGE_KEY_REGISTRY, nextRegistry);
  }

  private emitTenantEvents(tenant: TenantProfile): void {
    if (typeof window === 'undefined') return;
    try {
      window.dispatchEvent(new CustomEvent('mediswift_tenant_changed', { detail: tenant }));
      window.dispatchEvent(new CustomEvent('mediswift_branding_updated', { detail: tenant }));
    } catch {
      /* ignore event dispatch error */
    }
  }

  private writeSessionTenantKeys(tenantId: string, includeLocal = false): void {
    if (typeof window === 'undefined') return;
    const acheId = tenantId === 'mediswift-flagship' ? 'mediswift-general' : tenantId;
    try {
      sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, tenantId);
      sessionStorage.setItem('ache_swift_session_clinic_id', acheId);
      if (includeLocal) {
        localStorage.setItem('ache_swift_active_institution_id', acheId);
      }
    } catch {
      /* ignore storage error */
    }
  }

  private applyCloudConfigUpdate(
    institutionId: string,
    design?: Partial<TenantDesignConfig> | null,
    ops?: Partial<TenantOperationalConfig> | null,
    root?: Partial<TenantProfile> | null,
  ): void {
    const id = normalizeInstitutionId(institutionId);
    const base =
      this.activeTenant && normalizeInstitutionId(this.activeTenant.id) === id
        ? this.activeTenant
        : this.createFallbackTenantShell(id);

    const merged = mergeConfigsIntoTenant(base, design, ops, root);
    if (JSON.stringify(base) === JSON.stringify(merged)) {
      return;
    }

    this.upsertRegistryEntry(merged);
    persistBootBrandingSnapshot(merged.id, {
      displayName: merged.name,
      shortName: merged.shortName,
      tagline: merged.tagline,
      address: merged.address,
      phone: merged.phone,
      clues: merged.clues,
      logoUrl: merged.logoUrl,
      faviconUrl: merged.faviconUrl,
      appIconUrl: merged.appIconUrl,
      appIcon192Url: merged.appIcon192Url,
      appIcon512Url: merged.appIcon512Url,
      appleTouchIconUrl: merged.appleTouchIconUrl,
      primary: merged.theme.primary,
      navy: merged.theme.navy,
      accent: merged.theme.accent,
      bgLight: merged.theme.bgLight,
      bgDark: merged.theme.bgDark,
      surfaceLight: merged.theme.surfaceLight,
      surfaceDark: merged.theme.surfaceDark,
      useCustomShellSurfaces: merged.theme.useCustomShellSurfaces === true,
      mode: merged.theme.mode === 'dark' ? 'dark' : 'light',
    });

    if (normalizeInstitutionId(this.getActiveTenant().id) === id) {
      this.activeTenant = merged;
      this.applyThemeToDOM(merged);
      this.notify(merged);
      this.emitTenantEvents(merged);
    }
  }

  private subscribeToActiveInstitutionConfig(institutionId: string): void {
    if (typeof window === 'undefined') return;
    const id = normalizeInstitutionId(institutionId);
    if (this.subscribedConfigTenantId === id && (this.configUnsubRoot || this.configUnsubDesign || this.configUnsubOps)) {
      return;
    }

    if (this.configUnsubRoot) {
      this.configUnsubRoot();
      this.configUnsubRoot = null;
    }
    if (this.configUnsubDesign) {
      this.configUnsubDesign();
      this.configUnsubDesign = null;
    }
    if (this.configUnsubOps) {
      this.configUnsubOps();
      this.configUnsubOps = null;
    }
    if (this.configUnsubAgent) {
      this.configUnsubAgent();
      this.configUnsubAgent = null;
    }
    this.subscribedConfigTenantId = id;

    const storage = createTenantStorage(id);

    // 1. Rehidratación desde IndexedDB particionado si localStorage fue limpiado
    void Promise.all([
      storage.idbGet<TenantDesignConfig>('config/design'),
      storage.idbGet<TenantOperationalConfig>('config/operations'),
    ]).then(([idbDesign, idbOps]) => {
      if (idbDesign && !storage.getJSON<TenantDesignConfig>('config/design')) {
        storage.setJSON('config/design', idbDesign);
      }
      if (idbOps && !storage.getJSON<TenantOperationalConfig>('config/operations')) {
        storage.setJSON('config/operations', idbOps);
      }
      if (idbDesign || idbOps) {
        this.applyCloudConfigUpdate(id, idbDesign, idbOps);
      }
    });

    // 2. Suscripción en tiempo real a `/institutions/{institutionId}` (documento raíz), `config/design` y `operations`
    try {
      const globalInstDb = tenantDatabaseBridge.getGlobalPlatformFirestore('institutions');
      const tenantDb = tenantDatabaseBridge.getFirestoreForTenant(id);
      const rootRef = doc(globalInstDb, 'institutions', id);
      this.configUnsubRoot = onSnapshot(
        rootRef,
        (snap) => {
          if (!snap.exists()) return;
          const rootData = snap.data() as Partial<TenantProfile>;
          this.applyCloudConfigUpdate(id, null, null, rootData);
        },
        () => {
          // Mantener caché local particionado si aún no hay permisos o red
        },
      );

      const designRef = doc(tenantDb, tenantDatabaseBridge.getInstitutionConfigDocPath('design', id));
      this.configUnsubDesign = onSnapshot(
        designRef,
        (snap) => {
          if (!snap.exists()) return;
          const design = snap.data() as TenantDesignConfig;
          storage.setJSON('config/design', design);
          void storage.idbSet('config/design', design);
          this.applyCloudConfigUpdate(id, design, null);
        },
        () => {
          // Mantener caché local particionado si aún no hay permisos o red
        },
      );

      const opsRef = doc(tenantDb, tenantDatabaseBridge.getInstitutionConfigDocPath('operations', id));
      this.configUnsubOps = onSnapshot(
        opsRef,
        (snap) => {
          if (!snap.exists()) return;
          const ops = snap.data() as TenantOperationalConfig;
          storage.setJSON('config/operations', ops);
          void storage.idbSet('config/operations', ops);
          this.applyCloudConfigUpdate(id, null, ops);
        },
        () => {
          // Mantener caché local particionado si aún no hay permisos o red
        },
      );
    } catch {
      // ignore snapshot initialization failure
    }

    // 3. Suscripción WebSocket en tiempo real al ClinicAgent (Cloudflare Agents SDK) si el Edge está activo
    try {
      this.configUnsubAgent = clinicAgentClient.subscribeClinicState(id, (agentState) => {
        const nextDesign = (agentState.design as TenantDesignConfig | undefined) || null;
        const nextOps = (agentState.operations as TenantOperationalConfig | undefined) || null;
        if (nextDesign) {
          storage.setJSON('config/design', nextDesign);
          void storage.idbSet('config/design', nextDesign);
        }
        if (nextOps) {
          storage.setJSON('config/operations', nextOps);
          void storage.idbSet('config/operations', nextOps);
        }
        if (nextDesign || nextOps) {
          this.applyCloudConfigUpdate(id, nextDesign, nextOps);
        }
      });
    } catch {
      /* ignore optional edge agent subscription failure */
    }
  }

  private async resolveDomainRouteFromCloud(): Promise<string | null> {
    if (typeof window === 'undefined') return null;
    const hostname = normalizeHostname(window.location.hostname);
    if (!hostname) return null;

    try {
      const routePath = tenantDatabaseBridge.getDomainRouteDocPath(hostname);
      const routeDb = tenantDatabaseBridge.getGlobalPlatformFirestore('domain_routes');
      const snap = await getDoc(doc(routeDb, routePath));
      if (!snap.exists()) return null;

      const route = snap.data() as Partial<DomainRouteRecord>;
      if (route.status !== 'disabled' && route.institutionId) {
        const resolvedId = normalizeInstitutionId(route.institutionId);
        cacheInstitutionForHostname(hostname, resolvedId, {
          primaryDomain: route.primaryDomain || hostname,
          status: route.status || 'active',
          customBranding: route.customBranding || null,
        });

        const resolvedTenant = this.hydrateTenantWithPartitionedStorage(
          this.createFallbackTenantShell(resolvedId),
        );
        this.upsertRegistryEntry(resolvedTenant);

        if (normalizeInstitutionId(this.activeTenant?.id) !== resolvedId) {
          this.activeTenant = resolvedTenant;
          this.writeSessionTenantKeys(resolvedId);
          this.applyThemeToDOM(resolvedTenant);
          this.notify(resolvedTenant);
          this.emitTenantEvents(resolvedTenant);
        }
        this.subscribeToActiveInstitutionConfig(resolvedId);
        return resolvedId;
      }
    } catch {
      // Fallback seguro al caché local / query / flagship si offline o sin lectura pública aún
    }
    return null;
  }

  private initPersistentSync(): void {
    if (typeof window === 'undefined' || this.cloudInitStarted) return;
    this.cloudInitStarted = true;

    // Deferir llamadas de puente/Firestore a microtask para garantizar cero ciclos de inicialización de módulos
    void (async () => {
      await Promise.resolve();

      try {
        const idbRegistry = await idbGetSetting<TenantProfile[]>(STORAGE_KEY_REGISTRY);
        const idbActiveId = await idbGetSetting<string>(STORAGE_KEY_ACTIVE_ID);

        if (Array.isArray(idbRegistry) && idbRegistry.length > 0) {
          const currentRaw = localStorage.getItem(STORAGE_KEY_REGISTRY);
          let shouldHydrate = !currentRaw;
          if (!shouldHydrate && currentRaw) {
            try {
              const parsed = JSON.parse(currentRaw) as TenantProfile[];
              const medLocal = parsed.find((t) => t.id === 'medicaciudad');
              const medIdb = idbRegistry.find((t) => t.id === 'medicaciudad');
              if (parsed.length < idbRegistry.length || (!medLocal?.name && medIdb?.name)) {
                shouldHydrate = true;
              }
            } catch {
              shouldHydrate = true;
            }
          }
          if (shouldHydrate) {
            localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(idbRegistry));
          }
        }

        if (
          idbActiveId &&
          !localStorage.getItem(STORAGE_KEY_ACTIVE_ID) &&
          !sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY)
        ) {
          localStorage.setItem(STORAGE_KEY_ACTIVE_ID, idbActiveId);
          sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, normalizeSwiftTenantId(idbActiveId));
        }

        const refreshed = this.resolveActiveFromStorage();
        if (refreshed) {
          const withScoped = this.hydrateTenantWithPartitionedStorage(refreshed);
          this.activeTenant = withScoped;
          this.applyThemeToDOM(withScoped);
          this.notify(withScoped);
        }
      } catch {
        // ignore local rehydration errors
      }

      // 1. Resolver asíncronamente `/domain_routes/{normalizedHostname}`
      const domainResolvedId = await this.resolveDomainRouteFromCloud();
      const targetId = domainResolvedId || this.getActiveTenant().id;

      // 2. Suscribirse a `/institutions/{institutionId}/config/design` y `operations`
      this.subscribeToActiveInstitutionConfig(targetId);
      this.markHydrated();
    })();

    // 3. Listener de flota legado: JAMÁS suscribir en URLs exclusivas de un solo hospital
    if (isOriginLockedToSingleTenant()) {
      return;
    }
    try {
      const settingsDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
      const ref = doc(settingsDb, 'settings', FIRESTORE_FLEET_DOC_ID);
      onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            this.markHydrated();
            return;
          }
          const data = snap.data() as {
            registry?: TenantProfile[];
            lastActiveId?: string;
          };
          if (Array.isArray(data.registry) && data.registry.length > 0) {
            const localReg = this.getRegistry();
            const map = new Map<string, TenantProfile>();
            for (const item of localReg) map.set(item.id, item);
            for (const rawCloudItem of data.registry) {
              if (!rawCloudItem?.id) continue;
              const normId = normalizeInstitutionId(rawCloudItem.id);
              const isFlag = normId === 'mediswift-flagship';
              const cloudItem: TenantProfile = {
                ...rawCloudItem,
                logoUrl:
                  rawCloudItem.logoUrl && rawCloudItem.logoUrl.includes('logo-medicaciudad')
                    ? isFlag
                      ? '/mediswift-logo.png'
                      : ''
                    : !isFlag &&
                        (rawCloudItem.logoUrl === '/logo-mediswift.png' ||
                          rawCloudItem.logoUrl === '/mediswift-logo.png')
                      ? ''
                      : rawCloudItem.logoUrl || '',
                name: rawCloudItem.name || (isFlag ? 'MediSwift Clinical Platform' : rawCloudItem.shortName || normId),
                shortName: rawCloudItem.shortName || (isFlag ? 'MediSwift' : rawCloudItem.name || normId),
              };
              const existing = map.get(rawCloudItem.id) || map.get(normId);
              if (!existing) {
                map.set(cloudItem.id, cloudItem);
              } else {
                const cloudTime = cloudItem.updatedAt ? new Date(cloudItem.updatedAt).getTime() : 0;
                const localTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
                const localDesign = createTenantStorage(normId).getJSON<TenantDesignConfig>('config/design');
                const designTime = localDesign?.updatedAt ? new Date(localDesign.updatedAt).getTime() : 0;
                const effectiveLocalTime = Math.max(localTime, designTime);
                if (cloudTime > effectiveLocalTime) {
                  map.set(existing.id, { ...existing, ...cloudItem });
                }
              }
            }
            const merged = Array.from(map.values());
            try {
              localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(merged));
            } catch {
              /* ignore storage quota */
            }
            void idbSetSetting(STORAGE_KEY_REGISTRY, merged);

            const sessionId =
              getLockedOriginTenantId() ||
              getCachedInstitutionForHostname() ||
              (typeof sessionStorage !== 'undefined' &&
                sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY)) ||
              this.activeTenant?.id ||
              localStorage.getItem(STORAGE_KEY_ACTIVE_ID) ||
              'mediswift-flagship';
            const updatedActive = this.hydrateTenantWithPartitionedStorage(
              merged.find((t) => normalizeInstitutionId(t.id) === normalizeInstitutionId(sessionId)) ||
                this.activeTenant ||
                FLAGSHIP_TENANT,
            );
            this.activeTenant = updatedActive;
            this.applyThemeToDOM(updatedActive);
            this.notify(updatedActive);

            if (typeof window !== 'undefined') {
              try {
                window.dispatchEvent(
                  new CustomEvent('mediswift_tenant_registry_updated', {
                    detail: { registry: merged, activeId: updatedActive.id, timestamp: Date.now() },
                  }),
                );
              } catch {
                /* ignore event dispatch error */
              }
            }
          }
          this.markHydrated();
        },
        () => {
          this.markHydrated();
        },
      );
    } catch {
      this.markHydrated();
    }
  }

  private resolveActiveFromStorage(): TenantProfile | null {
    try {
      const fromDomain = getCachedInstitutionForHostname();
      const sessionId =
        fromDomain ||
        (typeof sessionStorage !== 'undefined'
          ? sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY)
          : null);
      const activeId = sessionId || localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
      if (activeId) {
        const normalized = normalizeSwiftTenantId(activeId);
        const found = this.getRegistry().find((t) => t.id === activeId || t.id === normalized);
        if (found) return found;
        if (fromDomain) return this.createFallbackTenantShell(normalized);
      }
    } catch {
      /* ignore storage lookup error */
    }
    return null;
  }

  public async persistRegistryEverywhere(
    registry: TenantProfile[],
    activeId?: string,
  ): Promise<void> {
    const cleanedRegistry = cleanFirestoreData(registry);
    try {
      localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(cleanedRegistry));
      if (activeId) {
        localStorage.setItem(STORAGE_KEY_ACTIVE_ID, activeId);
      }
    } catch (err) {
      console.error('[TenantService] Error guardando inquilino en localStorage:', err);
    }
    try {
      await idbSetSetting(STORAGE_KEY_REGISTRY, cleanedRegistry);
      if (activeId) {
        await idbSetSetting(STORAGE_KEY_ACTIVE_ID, activeId);
      }
    } catch (err) {
      console.warn('[TenantService] Error guardando inquilinos en IndexedDB:', err);
    }

    try {
      const settingsDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
      const ref = doc(settingsDb, 'settings', FIRESTORE_FLEET_DOC_ID);
      const payload: Record<string, unknown> = {
        registry: cleanedRegistry,
        updatedAt: new Date().toISOString(),
      };
      if (activeId) {
        payload.lastActiveId = activeId;
      }
      await setDoc(ref, cleanFirestoreData(payload), { merge: true });
    } catch (err) {
      console.warn('[TenantService] Error sincronizando flota en Firestore:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(
          new CustomEvent('mediswift_tenant_registry_updated', {
            detail: { registry: cleanedRegistry, activeId, timestamp: Date.now() },
          }),
        );
      } catch {
        /* ignore event dispatch error */
      }
    }
  }

  public isFlagship(tenantId?: string): boolean {
    const id = tenantId || this.getActiveTenant().id;
    return normalizeInstitutionId(id) === 'mediswift-flagship';
  }

  public getRegistry(): TenantProfile[] {
    const lockedId = getLockedOriginTenantId();
    if (lockedId && isOriginLockedToSingleTenant()) {
      const normLocked = normalizeInstitutionId(lockedId);
      if (this.activeTenant && normalizeInstitutionId(this.activeTenant.id) === normLocked) {
        return [this.activeTenant];
      }
      let fromLocal: TenantProfile | null = null;
      try {
        const raw = localStorage.getItem(STORAGE_KEY_REGISTRY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            fromLocal =
              (parsed.find((t: TenantProfile) => t && normalizeInstitutionId(t.id) === normLocked) as TenantProfile) ||
              null;
          }
        }
      } catch {
        /* ignore malformed registry */
      }
      const base =
        fromLocal ||
        (normLocked === 'mediswift-flagship'
          ? FLAGSHIP_TENANT
          : {
              ...FLAGSHIP_TENANT,
              id: normLocked,
              name: '',
              shortName: '',
              logoUrl: '',
              isNeutral: false,
              database: {
                mode: 'isolated' as const,
                firestorePrefix: `/institutions/${normLocked}`,
                lastBackup: new Date().toISOString(),
              },
            });
      return [this.hydrateTenantWithPartitionedStorage(base)];
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY_REGISTRY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          let updated = false;
          const normalized = parsed.map((t: TenantProfile) => {
            const normId = normalizeInstitutionId(t.id);
            const isFlag = normId === 'mediswift-flagship';
            const rawName = t.name?.trim();
            const rawShort = t.shortName?.trim();
            const hasLegacyLogo = Boolean(t.logoUrl && t.logoUrl.includes('logo-medicaciudad'));
            const hasWrongFlagshipLogo = Boolean(
              !isFlag &&
                t.logoUrl &&
                (t.logoUrl === '/logo-mediswift.png' ||
                  t.logoUrl === '/mediswift-logo.png' ||
                  t.logoUrl.includes('mediswift-logo')),
            );
            if (!rawName || hasLegacyLogo || hasWrongFlagshipLogo) {
              updated = true;
              return {
                ...t,
                name: rawName || rawShort || (isFlag ? 'MediSwift Clinical Platform' : `Sede ${t.id}`),
                shortName: rawShort || rawName || (isFlag ? 'MediSwift' : t.id),
                logoUrl: hasLegacyLogo || hasWrongFlagshipLogo ? (isFlag ? '/mediswift-logo.png' : '') : t.logoUrl || '',
              };
            }
            return t;
          });
          if (updated) {
            try {
              localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(normalized));
            } catch {
              /* ignore storage quota */
            }
          }
          return normalized;
        }
      }
    } catch {
      /* ignore registry parse error */
    }
    return [FLAGSHIP_TENANT, MEDICA_CIUDAD_TENANT];
  }

  public getActiveTenant(): TenantProfile {
    if (this.activeTenant) return this.activeTenant;

    if (typeof window !== 'undefined') {
      // 1. Prioridad máxima: sitio web dedicado/bloqueado (`<meta name="ms-locked-tenant">` o `ms:v2:domain_map:${host}`)
      const lockedTenantId = getLockedOriginTenantId();
      if (lockedTenantId) {
        const found = this.hydrateTenantWithPartitionedStorage(
          this.createFallbackTenantShell(lockedTenantId),
        );
        this.activeTenant = found;
        this.writeSessionTenantKeys(found.id);
        this.applyThemeToDOM(found);
        return found;
      }

      // 2. Verificar si viene especificado por URL (?tenant=xyz o ?clinic=xyz) en orígenes compartidos
      const params = new URLSearchParams(window.location.search);
      const urlTenant = params.get('tenant') || params.get('clinic') || params.get('hospital');
      if (urlTenant) {
        const normalizedUrl = normalizeSwiftTenantId(urlTenant);
        const foundRaw = this.getRegistry().find(
          (t) => t.id === urlTenant || t.id === normalizedUrl,
        );
        if (foundRaw) {
          const found = this.hydrateTenantWithPartitionedStorage(foundRaw);
          this.activeTenant = found;
          this.writeSessionTenantKeys(found.id);
          this.applyThemeToDOM(found);
          return found;
        }
      }
    }

    // 3. Verificar sesión aislada por pestaña (`sessionStorage`) y luego estación (`localStorage`)
    try {
      const sessionId =
        typeof sessionStorage !== 'undefined'
          ? sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY)
          : null;
      const activeId = sessionId || localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
      if (activeId) {
        const normalized = normalizeSwiftTenantId(activeId);
        const foundRaw = this.getRegistry().find(
          (t) => t.id === activeId || t.id === normalized,
        );
        if (foundRaw) {
          const found = this.hydrateTenantWithPartitionedStorage(foundRaw);
          this.activeTenant = found;
          if (!sessionId && typeof sessionStorage !== 'undefined') {
            try {
              sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, found.id);
            } catch {
              /* ignore session storage error */
            }
          }
          this.applyThemeToDOM(found);
          return found;
        }
      }
    } catch {
      /* ignore session resolution error */
    }

    // 4. Fallback neutral estricto: MediSwift Flagship
    const defaultTenant = this.hydrateTenantWithPartitionedStorage(
      this.getRegistry().find((t) => t.id === 'mediswift-flagship') || FLAGSHIP_TENANT,
    );
    this.activeTenant = defaultTenant;
    this.applyThemeToDOM(defaultTenant);
    return defaultTenant;
  }

  public switchTenant(tenantId: string): TenantProfile {
    return this.setActiveTenant(tenantId);
  }

  public setActiveTenant(tenantId: string): TenantProfile {
    const normalized = normalizeSwiftTenantId(tenantId);
    const lockedId = getLockedOriginTenantId();
    if (lockedId && isOriginLockedToSingleTenant() && normalized !== lockedId) {
      return this.getActiveTenant();
    }
    const registry = this.getRegistry();
    const foundRaw =
      registry.find((t) => t.id === tenantId || t.id === normalized) ||
      this.createFallbackTenantShell(normalized);
    const found = this.hydrateTenantWithPartitionedStorage(foundRaw);
    this.activeTenant = found;
    this.writeSessionTenantKeys(found.id, true);
    this.subscribeToActiveInstitutionConfig(found.id);
    void this.persistRegistryEverywhere(registry, found.id);
    this.applyThemeToDOM(found);
    this.notify(found);
    this.emitTenantEvents(found);
    return found;
  }

  public async saveTenant(tenant: TenantProfile): Promise<void> {
    const registry = this.getRegistry();
    const normalizedId = normalizeInstitutionId(tenant.id);
    const idx = registry.findIndex((t) => normalizeInstitutionId(t.id) === normalizedId);
    const updated = cleanFirestoreData({
      ...tenant,
      id: normalizedId,
      database: {
        ...tenant.database,
        firestorePrefix: `/institutions/${normalizedId}`,
      },
      updatedAt: new Date().toISOString(),
    });

    const newRegistry: TenantProfile[] =
      idx >= 0
        ? registry.map((t, i) => (i === idx ? updated : t))
        : [...registry, updated];

    const storage = createTenantStorage(normalizedId);
    const designCfg = tenantToDesignConfig(updated);
    const opsCfg = tenantToOperationalConfig(updated);
    storage.setJSON('config/design', designCfg);
    storage.setJSON('config_design', designCfg);
    storage.setJSON('config/operations', opsCfg);
    void storage.idbSet('config/design', designCfg);
    void storage.idbSet('config/operations', opsCfg);

    const existingAppCfg = storage.getJSON<Record<string, unknown>>('app_config');
    if (existingAppCfg && typeof existingAppCfg === 'object') {
      storage.setJSON('app_config', {
        ...existingAppCfg,
        hospitalDisplayName: updated.name,
        hospitalTagline: updated.tagline || '',
        hospitalAddress: updated.address || '',
        hospitalPhone: updated.phone || '',
        hospitalClues: updated.clues || '',
        hospitalLogoUrl: updated.logoUrl || '',
        shellPrimary: updated.theme?.primary || existingAppCfg.shellPrimary || '',
        shellNavy: updated.theme?.navy || existingAppCfg.shellNavy || '',
        shellAccent: updated.theme?.accent || existingAppCfg.shellAccent || '',
        ...(updated.theme?.useCustomShellSurfaces !== undefined
          ? { useCustomShellSurfaces: updated.theme.useCustomShellSurfaces === true }
          : {}),
      });
    }

    try {
      const globalInstDb = tenantDatabaseBridge.getGlobalPlatformFirestore('institutions');
      const tenantDb = tenantDatabaseBridge.getFirestoreForTenant(updated);
      await Promise.all([
        setDoc(
          doc(globalInstDb, 'institutions', normalizedId),
          cleanFirestoreData({
            id: normalizedId,
            name: updated.name,
            shortName: updated.shortName,
            tagline: updated.tagline || '',
            logoUrl: updated.logoUrl || '',
            faviconUrl: updated.faviconUrl || undefined,
            appIconUrl: updated.appIconUrl || undefined,
            appIcon192Url: updated.appIcon192Url || undefined,
            appIcon512Url: updated.appIcon512Url || undefined,
            appleTouchIconUrl: updated.appleTouchIconUrl || undefined,
            hosting: updated.hosting,
            updatedAt: updated.updatedAt,
          }),
          { merge: true },
        ),
        setDoc(
          doc(tenantDb, tenantDatabaseBridge.getInstitutionConfigDocPath('design', normalizedId)),
          designCfg,
          { merge: true },
        ),
        setDoc(
          doc(tenantDb, tenantDatabaseBridge.getInstitutionConfigDocPath('operations', normalizedId)),
          opsCfg,
          { merge: true },
        ),
      ]);
    } catch (err) {
      console.warn('[TenantService] Error sincronizando /institutions/{id}/config/*:', err);
    }

    // Sincronizar también en tiempo real con ClinicAgent (Cloudflare Agents SDK) si está configurado
    void clinicAgentClient.pushRemoteInstitutionConfig(normalizedId, designCfg, opsCfg);

    const activeIdNow = this.activeTenant ? normalizeInstitutionId(this.activeTenant.id) : undefined;
    await this.persistRegistryEverywhere(
      newRegistry,
      activeIdNow === normalizedId ? updated.id : this.activeTenant?.id,
    );

    if (activeIdNow === normalizedId) {
      this.activeTenant = updated;
      this.applyThemeToDOM(updated);
      this.notify(updated);
      this.emitTenantEvents(updated);
    }
  }

  /**
   * Actualiza remotamente cualquier institución desde el Hub Central de MediSwift
   * sin contaminar campos de otros hospitales ni alterar la sesión activa del SuperAdmin,
   * propagando el cambio en tiempo real a las páginas independientes abiertas.
   */
  public async saveRemoteInstitution(
    institutionId: string,
    designPatch: Partial<TenantDesignConfig>,
    opsPatch: Partial<TenantOperationalConfig>,
  ): Promise<TenantProfile> {
    const cleanId = normalizeInstitutionId(institutionId);
    const nowIso = new Date().toISOString();

    let remoteDesign: Partial<TenantDesignConfig> = {};
    let remoteOps: Partial<TenantOperationalConfig> = {};
    const tenantDb = tenantDatabaseBridge.getFirestoreForTenant(cleanId);
    const globalInstDb = tenantDatabaseBridge.getGlobalPlatformFirestore('institutions');
    try {
      const [dSnap, oSnap] = await Promise.all([
        getDoc(doc(tenantDb, tenantDatabaseBridge.getInstitutionConfigDocPath('design', cleanId))),
        getDoc(doc(tenantDb, tenantDatabaseBridge.getInstitutionConfigDocPath('operations', cleanId))),
      ]);
      if (dSnap.exists()) remoteDesign = dSnap.data() as Partial<TenantDesignConfig>;
      if (oSnap.exists()) remoteOps = oSnap.data() as Partial<TenantOperationalConfig>;
    } catch {
      /* ignore remote fetch error */
    }

    const baseShell = this.createFallbackTenantShell(cleanId);
    const hydratedCurrent = mergeConfigsIntoTenant(baseShell, remoteDesign, remoteOps);

    const mergedDesign = cleanFirestoreData({
      ...tenantToDesignConfig(hydratedCurrent),
      ...remoteDesign,
      ...designPatch,
      institutionId: cleanId,
      updatedAt: nowIso,
    });

    const mergedOps = cleanFirestoreData({
      ...tenantToOperationalConfig(hydratedCurrent),
      ...remoteOps,
      ...opsPatch,
      institutionId: cleanId,
      modules: {
        ...hydratedCurrent.modules,
        ...(remoteOps.modules || {}),
        ...(opsPatch.modules || {}),
      },
      updatedAt: nowIso,
    });

    const finalTenant = cleanFirestoreData({
      ...mergeConfigsIntoTenant(hydratedCurrent, mergedDesign, mergedOps),
      id: cleanId,
      database: {
        ...hydratedCurrent.database,
        firestorePrefix: `/institutions/${cleanId}`,
      },
      updatedAt: nowIso,
    });

    const storage = createTenantStorage(cleanId);
    storage.setJSON('config/design', mergedDesign);
    storage.setJSON('config_design', mergedDesign);
    storage.setJSON('config/operations', mergedOps);
    void storage.idbSet('config/design', mergedDesign);
    void storage.idbSet('config/operations', mergedOps);

    await Promise.all([
      setDoc(
        doc(globalInstDb, 'institutions', cleanId),
        cleanFirestoreData({
          id: cleanId,
          name: finalTenant.name,
          shortName: finalTenant.shortName,
          tagline: finalTenant.tagline || '',
          logoUrl: finalTenant.logoUrl || '',
          faviconUrl: finalTenant.faviconUrl || undefined,
          appIconUrl: finalTenant.appIconUrl || undefined,
          appIcon192Url: finalTenant.appIcon192Url || undefined,
          appIcon512Url: finalTenant.appIcon512Url || undefined,
          appleTouchIconUrl: finalTenant.appleTouchIconUrl || undefined,
          hosting: finalTenant.hosting,
          status: (finalTenant as TenantProfile & { status?: string }).status || 'active',
          updatedAt: nowIso,
        }),
        { merge: true },
      ),
      setDoc(
        doc(tenantDb, tenantDatabaseBridge.getInstitutionConfigDocPath('design', cleanId)),
        mergedDesign,
        { merge: true },
      ),
      setDoc(
        doc(tenantDb, tenantDatabaseBridge.getInstitutionConfigDocPath('operations', cleanId)),
        mergedOps,
        { merge: true },
      ),
    ]);

    void clinicAgentClient.pushRemoteInstitutionConfig(cleanId, mergedDesign, mergedOps);
    void clinicAgentClient.registerInstitutionOnEdge({
      institutionId: cleanId,
      name: finalTenant.name,
      shortName: finalTenant.shortName,
      tagline: finalTenant.tagline,
      logoUrl: finalTenant.logoUrl,
      faviconUrl: finalTenant.faviconUrl,
      appIconUrl: finalTenant.appIconUrl,
      appIcon192Url: finalTenant.appIcon192Url,
      appIcon512Url: finalTenant.appIcon512Url,
      appleTouchIconUrl: finalTenant.appleTouchIconUrl,
      primary: finalTenant.theme.primary,
      accent: finalTenant.theme.accent,
      hosting: finalTenant.hosting,
    });

    const registry = this.getRegistry();
    const idx = registry.findIndex((t) => normalizeInstitutionId(t.id) === cleanId);
    const nextRegistry =
      idx >= 0
        ? registry.map((t, i) => (i === idx ? finalTenant : t))
        : [...registry, finalTenant];

    await this.persistRegistryEverywhere(nextRegistry, this.activeTenant?.id);
    persistBootBrandingSnapshot(cleanId, {
      displayName: finalTenant.name,
      shortName: finalTenant.shortName,
      tagline: finalTenant.tagline,
      address: finalTenant.address,
      phone: finalTenant.phone,
      clues: finalTenant.clues,
      logoUrl: finalTenant.logoUrl,
      faviconUrl: finalTenant.faviconUrl,
      appIconUrl: finalTenant.appIconUrl,
      appIcon192Url: finalTenant.appIcon192Url,
      appIcon512Url: finalTenant.appIcon512Url,
      appleTouchIconUrl: finalTenant.appleTouchIconUrl,
      primary: finalTenant.theme.primary,
      navy: finalTenant.theme.navy,
      accent: finalTenant.theme.accent,
      bgLight: finalTenant.theme.bgLight,
      bgDark: finalTenant.theme.bgDark,
      surfaceLight: finalTenant.theme.surfaceLight,
      surfaceDark: finalTenant.theme.surfaceDark,
      useCustomShellSurfaces: finalTenant.theme.useCustomShellSurfaces === true,
      mode: finalTenant.theme.mode === 'dark' ? 'dark' : 'light',
    });

    if (this.activeTenant && normalizeInstitutionId(this.activeTenant.id) === cleanId) {
      this.activeTenant = finalTenant;
      this.applyThemeToDOM(finalTenant);
      this.notify(finalTenant);
      this.emitTenantEvents(finalTenant);
    }

    return finalTenant;
  }

  public deleteTenant(tenantId: string): boolean {
    if (normalizeInstitutionId(tenantId) === 'mediswift-flagship') return false;

    const registry = this.getRegistry().filter((t) => t.id !== tenantId);
    void this.persistRegistryEverywhere(registry);

    if (this.activeTenant?.id === tenantId) {
      this.setActiveTenant('mediswift-flagship');
    }
    return true;
  }

  public createNewTenant(draft: Partial<TenantProfile>): TenantProfile {
    const id = (draft.id || draft.shortName || 'hospital-nuevo')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-');
    const finalId = id || `tenant-${Date.now()}`;

    const newTenant: TenantProfile = {
      id: finalId,
      name: draft.name || 'Nuevo Hospital Cliente',
      shortName: draft.shortName || 'Nuevo Hospital',
      tagline: draft.tagline || '',
      address: draft.address || '',
      phone: draft.phone || '',
      location: draft.location || '',
      clues: draft.clues || '',
      oid: draft.oid || '',
      logoUrl: draft.logoUrl || '',
      faviconUrl: draft.faviconUrl || '',
      appIconUrl: draft.appIconUrl || '',
      appIcon192Url: draft.appIcon192Url || '',
      appIcon512Url: draft.appIcon512Url || '',
      appleTouchIconUrl: draft.appleTouchIconUrl || '',
      isNeutral: false,
      theme: draft.theme || {
        primary: '#0B2F64',
        accent: '#7CB342',
        navy: '#071527',
        bgLight: '#F8FAFC',
        bgDark: '#090D16',
        surfaceLight: '#FFFFFF',
        surfaceDark: '#111827',
        useCustomShellSurfaces: false,
        fontFamily: 'plus-jakarta',
        mode: 'light',
        contrast: 'standard',
      },
      database: draft.database || {
        mode: 'isolated',
        firestorePrefix: `/institutions/${finalId}`,
        lastBackup: new Date().toISOString(),
      },
      modules: draft.modules || {
        urgencias: true,
        hospitalizacion: true,
        farmacia: true,
        laboratorio: true,
        imagenologia: true,
        aseguradoras: true,
        censo: true,
        reportes: true,
        portalPacientes: true,
        quirofano: false,
      },
      versionControl: draft.versionControl || {
        channel: 'trunk_latest',
        pinnedVersion: 'v2.6.0-core',
        allowCoreUpdates: true,
        lastCoreSyncDate: new Date().toISOString(),
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    void this.saveTenant(newTenant);
    return newTenant;
  }

  public exportTenantJson(tenantId: string): string {
    const tenant = this.getRegistry().find((t) => t.id === tenantId) || this.getActiveTenant();
    return JSON.stringify(tenant, null, 2);
  }

  public importTenantJson(jsonString: string): TenantProfile {
    const parsed = JSON.parse(jsonString) as TenantProfile;
    if (!parsed.id || !parsed.name || !parsed.theme) {
      throw new Error('El archivo no contiene un formato de inquilino MediSwift válido.');
    }
    void this.saveTenant(parsed);
    return parsed;
  }

  public applyThemeToDOM(tenant: TenantProfile): void {
    if (typeof document === 'undefined') return;
    injectDesignTokensToDOM(
      {
        displayName: tenant.name,
        shortName: tenant.shortName,
        tagline: tenant.tagline,
        primary: tenant.theme.primary,
        accent: tenant.theme.accent,
        navy: tenant.theme.navy,
        bgLight: tenant.theme.bgLight,
        bgDark: tenant.theme.bgDark,
        surfaceLight: tenant.theme.surfaceLight,
        surfaceDark: tenant.theme.surfaceDark,
        useCustomShellSurfaces: tenant.theme.useCustomShellSurfaces === true,
        fontFamily: tenant.theme.fontFamily,
        logoUrl: tenant.logoUrl,
        faviconUrl: tenant.faviconUrl,
        appIconUrl: tenant.appIconUrl,
        appIcon192Url: tenant.appIcon192Url,
        appIcon512Url: tenant.appIcon512Url,
        appleTouchIconUrl: tenant.appleTouchIconUrl,
      },
      tenant.id,
    );
  }

  public subscribe(callback: (tenant: TenantProfile) => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  private notify(tenant: TenantProfile): void {
    this.listeners.forEach((cb) => {
      try {
        cb(tenant);
      } catch (err) {
        console.error('[TenantService] Error en listener:', err);
      }
    });
  }
}

export const tenantService = new TenantService();
