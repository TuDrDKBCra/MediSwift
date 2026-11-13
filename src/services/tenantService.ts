import { assertNotDemo, isDemoSession } from '../lib/demoSession';
import type { TenantProfile } from '../types/tenant';
import { getContrastTextColor, getNightShiftTint } from '../utils/contrast';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { cleanFirestoreData, idbGetSetting, idbSetSetting } from './persistentSettingsService';
import {
  normalizeSwiftTenantId,
  persistBootBrandingSnapshot,
  SESSION_TENANT_STORAGE_KEY,
} from '../utils/bootBrandingSync';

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
    primary: '#0B1F3A',   // Navy corporativo MediSwift (#122645 / #0B1F3A)
    accent: '#8AC30E',    // Verde Lima oficial MediSwift (#8AC30E)
    navy: '#071527',      // Azul profundo de cabecera
    bgLight: '#F1F5F9',
    bgDark: '#060e18',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#0B1F3A',
    fontFamily: 'plus-jakarta',
    mode: 'light',
    contrast: 'standard',
  },
  database: {
    mode: 'isolated',
    firestorePrefix: 'mediswift_core',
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
  name: 'MediSwift Sede Hospitalaria',
  shortName: 'Sede Hospitalaria',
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
    bgLight: '#F1F5F9',
    bgDark: '#060e18',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#0B1F3A',
    fontFamily: 'plus-jakarta',
    mode: 'light',
    contrast: 'standard',
  },
  database: {
    mode: 'isolated',
    firestorePrefix: 'hosp_medicaciudad',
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

class TenantService {
  private activeTenant: TenantProfile | null = null;
  private listeners: Array<(tenant: TenantProfile) => void> = [];
  private hydrationListeners: Array<() => void> = [];
  private hydrated = false;
  private cloudInitStarted = false;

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
      } catch {}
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

  private initPersistentSync(): void {
    if (typeof window === 'undefined' || this.cloudInitStarted) return;
    this.cloudInitStarted = true;

    // 1. Rehidratar desde IndexedDB si localStorage fue borrado
    void (async () => {
      try {
        const idbRegistry = await idbGetSetting<TenantProfile[]>(STORAGE_KEY_REGISTRY);
        const idbActiveId = await idbGetSetting<string>(STORAGE_KEY_ACTIVE_ID);

        if (Array.isArray(idbRegistry) && idbRegistry.length > 0) {
          const currentRaw = localStorage.getItem(STORAGE_KEY_REGISTRY);
          // Si localStorage estaba en blanco o solo tenía defaults vacíos, rehidratar desde IDB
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

        if (idbActiveId && !localStorage.getItem(STORAGE_KEY_ACTIVE_ID) && !sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY)) {
          localStorage.setItem(STORAGE_KEY_ACTIVE_ID, idbActiveId);
          sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, normalizeSwiftTenantId(idbActiveId));
        }

        const refreshed = this.resolveActiveFromStorage();
        if (refreshed) {
          this.activeTenant = refreshed;
          this.applyThemeToDOM(refreshed);
          this.notify(refreshed);
        }
        this.markHydrated();
      } catch {
        this.markHydrated();
      }
    })();

    // 2. Suscribirse a Firestore (`settings/tenant_fleet_registry`) para recuperar la flota tras purgar caché
    try {
      const ref = doc(db, 'settings', FIRESTORE_FLEET_DOC_ID);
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
            for (const cloudItem of data.registry) {
              if (!cloudItem?.id) continue;
              const existing = map.get(cloudItem.id);
              if (!existing) {
                map.set(cloudItem.id, cloudItem);
              } else {
                const cloudTime = cloudItem.updatedAt ? new Date(cloudItem.updatedAt).getTime() : 0;
                const localTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
                if (cloudItem.logoUrl && cloudItem.logoUrl.includes('logo-medicaciudad')) {
                  cloudItem.logoUrl = '/logo-mediswift.png';
                }
                if (!cloudItem.name) {
                  cloudItem.name = cloudItem.id === 'medicaciudad' ? 'MediSwift Sede Hospitalaria' : (cloudItem.shortName || `Sede ${cloudItem.id}`);
                }
                if (!cloudItem.shortName) {
                  cloudItem.shortName = cloudItem.id === 'medicaciudad' ? 'Sede Hospitalaria' : cloudItem.id;
                }
                if (cloudTime > localTime) {
                  map.set(cloudItem.id, { ...existing, ...cloudItem });
                }
              }
            }
            const merged = Array.from(map.values());
            try {
              localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(merged));
            } catch {}
            void idbSetSetting(STORAGE_KEY_REGISTRY, merged);

            // P0 AISLAMIENTO DE SESIÓN: Jamás forzar `data.lastActiveId` global sobre una sesión limpia
            // (eso exponía `medicaciudad` en otros equipos/sesiones). Cada sesión conserva su clínica propia o neutral.
            const sessionId =
              (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY)) ||
              this.activeTenant?.id ||
              localStorage.getItem(STORAGE_KEY_ACTIVE_ID) ||
              'mediswift-flagship';
            const updatedActive = merged.find((t) => t.id === sessionId) || this.activeTenant || FLAGSHIP_TENANT;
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
              } catch {}
            }
          }
          this.markHydrated();
        },
        () => {
          this.markHydrated();
        }
      );
    } catch {
      this.markHydrated();
    }
  }

  private resolveActiveFromStorage(): TenantProfile | null {
    try {
      const sessionId =
        typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY) : null;
      const activeId = sessionId || localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
      if (activeId) {
        const normalized = normalizeSwiftTenantId(activeId);
        const found = this.getRegistry().find((t) => t.id === activeId || t.id === normalized);
        if (found) return found;
      }
    } catch {}
    return null;
  }

  public async persistRegistryEverywhere(registry: TenantProfile[], activeId?: string): Promise<void> {
    // Modo observador: se invoca también de forma automática (al fijar la clínica); no se escribe nada.
    if (isDemoSession()) return;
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
      const ref = doc(db, 'settings', FIRESTORE_FLEET_DOC_ID);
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
      } catch {}
    }
  }

  public isFlagship(tenantId?: string): boolean {
    const id = tenantId || this.getActiveTenant().id;
    return id === 'mediswift-flagship';
  }

  public getRegistry(): TenantProfile[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_REGISTRY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          let updated = false;
          const normalized = parsed.map((t) => {
            const cleanName = t.name?.trim();
            const cleanShort = t.shortName?.trim();
            const hasLegacyLogo = t.logoUrl && t.logoUrl.includes('logo-medicaciudad');
            if (!cleanName || hasLegacyLogo) {
              updated = true;
              return {
                ...t,
                name: cleanName || (cleanShort || `Sede ${t.id}`),
                shortName: cleanShort || t.id,
                logoUrl: hasLegacyLogo || !t.logoUrl ? '/logo-mediswift.png' : t.logoUrl,
              };
            }
            return t;
          });
          if (updated) {
            try { localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(normalized)); } catch {}
          }
          return normalized;
        }
      }
    } catch {}
    return [FLAGSHIP_TENANT, MEDICA_CIUDAD_TENANT];
  }

  public getActiveTenant(): TenantProfile {
    if (this.activeTenant) return this.activeTenant;

    // 1. Verificar si viene especificado por URL (?tenant=xyz o ?clinic=xyz)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlTenant = params.get('tenant') || params.get('clinic') || params.get('hospital');
      if (urlTenant) {
        const normalizedUrl = normalizeSwiftTenantId(urlTenant);
        const found = this.getRegistry().find((t) => t.id === urlTenant || t.id === normalizedUrl);
        if (found) {
          this.activeTenant = found;
          try {
            sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, found.id);
            sessionStorage.setItem(
              'ache_swift_session_clinic_id',
              found.id === 'mediswift-flagship' ? 'mediswift-general' : found.id,
            );
          } catch {}
          this.applyThemeToDOM(found);
          return found;
        }
      }
    }

    // 2. Verificar sesión aislada por pestaña (`sessionStorage`) y luego estación (`localStorage`)
    try {
      const sessionId =
        typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY) : null;
      const activeId = sessionId || localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
      if (activeId) {
        const normalized = normalizeSwiftTenantId(activeId);
        const found = this.getRegistry().find((t) => t.id === activeId || t.id === normalized);
        if (found) {
          this.activeTenant = found;
          if (!sessionId && typeof sessionStorage !== 'undefined') {
            try {
              sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, found.id);
            } catch {}
          }
          this.applyThemeToDOM(found);
          return found;
        }
      }
    } catch {}

    // 3. Fallback neutral estricto: MediSwift Flagship (jamás exponer otra sede por defecto)
    const defaultTenant = this.getRegistry().find((t) => t.id === 'mediswift-flagship') || FLAGSHIP_TENANT;
    this.activeTenant = defaultTenant;
    this.applyThemeToDOM(defaultTenant);
    return defaultTenant;
  }

  public setActiveTenant(tenantId: string): TenantProfile {
    const registry = this.getRegistry();
    const normalized = normalizeSwiftTenantId(tenantId);
    const found = registry.find((t) => t.id === tenantId || t.id === normalized) || FLAGSHIP_TENANT;
    this.activeTenant = found;
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, found.id);
        sessionStorage.setItem(
          'ache_swift_session_clinic_id',
          found.id === 'mediswift-flagship' ? 'mediswift-general' : found.id,
        );
        localStorage.setItem(
          'ache_swift_active_institution_id',
          found.id === 'mediswift-flagship' ? 'mediswift-general' : found.id,
        );
      } catch {}
    }
    void this.persistRegistryEverywhere(registry, found.id);
    this.applyThemeToDOM(found);
    this.notify(found);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('mediswift_tenant_changed', { detail: found }));
        window.dispatchEvent(new CustomEvent('mediswift_branding_updated', { detail: found }));
      } catch {}
    }
    return found;
  }

  public async saveTenant(tenant: TenantProfile): Promise<void> {
    // Modo observador: el registro de hospitales nunca se guarda (ni local real ni nube).
    if (isDemoSession()) return;
    const registry = this.getRegistry();
    const idx = registry.findIndex((t) => t.id === tenant.id);
    const updated = cleanFirestoreData({ ...tenant, updatedAt: new Date().toISOString() });

    let newRegistry: TenantProfile[];
    if (idx >= 0) {
      newRegistry = [...registry];
      newRegistry[idx] = updated;
    } else {
      newRegistry = [...registry, updated];
    }

    await this.persistRegistryEverywhere(newRegistry, this.activeTenant?.id === tenant.id ? tenant.id : this.activeTenant?.id);

    if (this.activeTenant?.id === tenant.id) {
      this.activeTenant = updated;
      this.applyThemeToDOM(updated);
      this.notify(updated);
    }

    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('mediswift_tenant_changed', { detail: updated }));
        window.dispatchEvent(new CustomEvent('mediswift_branding_updated', { detail: updated }));
      } catch {}
    }
  }

  public deleteTenant(tenantId: string): boolean {
    assertNotDemo('hospitales.delete');
    if (tenantId === 'mediswift-flagship') return false; // Proteger el tronco flagship

    const registry = this.getRegistry().filter((t) => t.id !== tenantId);
    void this.persistRegistryEverywhere(registry);

    if (this.activeTenant?.id === tenantId) {
      this.setActiveTenant('mediswift-flagship');
    }
    return true;
  }

  public createNewTenant(draft: Partial<TenantProfile>): TenantProfile {
    assertNotDemo('hospitales.create');
    const id = (draft.id || draft.shortName || 'hospital-nuevo')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-');

    const newTenant: TenantProfile = {
      id: id || `tenant-${Date.now()}`,
      name: draft.name || 'Nuevo Hospital Cliente',
      shortName: draft.shortName || 'Nuevo Hospital',
      tagline: draft.tagline || '',
      address: draft.address || '',
      phone: draft.phone || '',
      location: draft.location || '',
      clues: draft.clues || '',
      oid: draft.oid || '',
      logoUrl: draft.logoUrl || '',
      isNeutral: false,
      theme: draft.theme || {
        primary: '#0B2F64',
        accent: '#7CB342',
        navy: '#071527',
        bgLight: '#F1F5F9',
        bgDark: '#060e18',
        surfaceLight: '#FFFFFF',
        surfaceDark: '#0B1F3A',
        fontFamily: 'plus-jakarta',
        mode: 'light',
        contrast: 'standard',
      },
      database: draft.database || {
        mode: 'isolated',
        firestorePrefix: `hosp_${id}`,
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

    this.saveTenant(newTenant);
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
    this.saveTenant(parsed);
    return parsed;
  }

  public applyThemeToDOM(tenant: TenantProfile): void {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;
    const onPrimary = getContrastTextColor(tenant.theme.primary);
    const onAccent = getContrastTextColor(tenant.theme.accent);
    const nightSurface = getNightShiftTint(tenant.theme.primary);
    const navyColor = tenant.theme.navy || tenant.theme.primary;

    root.style.setProperty('--swift-primary', tenant.theme.primary);
    root.style.setProperty('--swift-accent', tenant.theme.accent);
    root.style.setProperty('--swift-navy', navyColor);
    root.style.setProperty('--swift-on-primary', onPrimary);
    root.style.setProperty('--swift-on-accent', onAccent);
    root.style.setProperty('--swift-night-surface', nightSurface);
    root.style.setProperty('--mdc-blue', tenant.theme.primary);
    root.style.setProperty('--mdc-navy', navyColor);
    root.style.setProperty('--mdc-teal', tenant.theme.accent);
    root.style.setProperty('--mdc-primary-fg', onPrimary);
    root.style.setProperty('--mdc-accent-fg', onAccent);
    root.style.setProperty('--md-sys-color-primary', tenant.theme.primary);
    root.style.setProperty('--md-sys-color-on-primary-container', tenant.theme.primary);

    if (tenant.theme.bgLight) root.style.setProperty('--app-bg-light', tenant.theme.bgLight);
    else root.style.removeProperty('--app-bg-light');
    if (tenant.theme.bgDark) root.style.setProperty('--app-bg-dark', tenant.theme.bgDark);
    else root.style.removeProperty('--app-bg-dark');
    if (tenant.theme.surfaceLight) root.style.setProperty('--app-surface-light', tenant.theme.surfaceLight);
    else root.style.removeProperty('--app-surface-light');
    if (tenant.theme.surfaceDark) root.style.setProperty('--app-surface-dark', tenant.theme.surfaceDark);
    else root.style.removeProperty('--app-surface-dark');

    root.setAttribute('data-tenant', tenant.id);
    root.setAttribute('data-neutral', tenant.isNeutral ? 'true' : 'false');

    // Título de la pestaña según el inquilino activo
    if (tenant.isNeutral || !tenant.shortName) {
      document.title = 'MediSwift HIS — Enterprise Clinical Platform';
    } else {
      document.title = `${tenant.shortName} — MediSwift HIS`;
    }

    persistBootBrandingSnapshot(tenant.id, {
      logoUrl: tenant.logoUrl,
      displayName: tenant.name,
      shortName: tenant.shortName,
      tagline: tenant.tagline,
      address: tenant.address,
      phone: tenant.phone,
      clues: tenant.clues,
      primary: tenant.theme.primary,
      navy: navyColor,
      accent: tenant.theme.accent,
      bgLight: tenant.theme.bgLight,
      bgDark: tenant.theme.bgDark,
      hydrated: true,
    });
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
