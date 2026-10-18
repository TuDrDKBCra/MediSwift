import type { TenantProfile } from '../types/tenant';
import { getContrastTextColor, getNightShiftTint } from '../utils/contrast';

export const FLAGSHIP_TENANT: TenantProfile = {
  id: 'mediswift-flagship',
  name: 'MediSwift Clinical Platform',
  shortName: 'MediSwift',
  tagline: 'Plataforma Inteligente de Información Hospitalaria y EMR',
  address: 'Infraestructura Cloud MediSwift Enterprise',
  phone: 'Soporte y Operaciones MediSwift',
  location: 'Red Hospitalaria Swift',
  clues: 'MSW-CORP-001',
  oid: '2.16.840.1.113883.3.215.100',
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
  name: 'Hospital Médica de la Ciudad',
  shortName: 'Médica de la Ciudad',
  tagline: 'Cuidamos la vida — Urgencias 24 hrs',
  address: 'Av. Fco. I. Madero #714, Col. Primera, C.P. 21100, Mexicali, B.C.',
  phone: 'Tel. (686) 552-5220',
  location: 'Mexicali, B.C.',
  clues: 'BCMS00042',
  oid: '2.16.840.1.113883.3.215.1',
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

class TenantService {
  private activeTenant: TenantProfile | null = null;
  private listeners: Array<(tenant: TenantProfile) => void> = [];

  constructor() {
    this.ensureDefaults();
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
          return parsed;
        }
      }
    } catch {}
    return [FLAGSHIP_TENANT, MEDICA_CIUDAD_TENANT];
  }

  public getActiveTenant(): TenantProfile {
    if (this.activeTenant) return this.activeTenant;

    // Verificar si viene especificado por URL (?tenant=xyz)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlTenant = params.get('tenant') || params.get('hospital');
      if (urlTenant) {
        const found = this.getRegistry().find((t) => t.id === urlTenant);
        if (found) {
          this.activeTenant = found;
          this.applyThemeToDOM(found);
          return found;
        }
      }
    }

    // Verificar en localStorage
    try {
      const activeId = localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
      if (activeId) {
        const found = this.getRegistry().find((t) => t.id === activeId);
        if (found) {
          this.activeTenant = found;
          this.applyThemeToDOM(found);
          return found;
        }
      }
    } catch {}

    // Fallback del entorno operativo de este hospital (Fase 0):
    // Preserva las colecciones históricas ('patients') para que la lista de pacientes
    // cargue sin errores de permisos ni pantallas vacías cuando no hay tenant previo.
    const defaultTenant = MEDICA_CIUDAD_TENANT;
    this.activeTenant = defaultTenant;
    this.applyThemeToDOM(defaultTenant);
    return defaultTenant;
  }

  public setActiveTenant(tenantId: string): TenantProfile {
    const registry = this.getRegistry();
    const found = registry.find((t) => t.id === tenantId) || FLAGSHIP_TENANT;
    this.activeTenant = found;
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_ID, found.id);
    } catch {}
    this.applyThemeToDOM(found);
    this.notify(found);
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('mediswift_tenant_changed', { detail: found }));
      } catch {}
    }
    return found;
  }

  public saveTenant(tenant: TenantProfile): void {
    const registry = this.getRegistry();
    const idx = registry.findIndex((t) => t.id === tenant.id);
    const updated = { ...tenant, updatedAt: new Date().toISOString() };

    let newRegistry: TenantProfile[];
    if (idx >= 0) {
      newRegistry = [...registry];
      newRegistry[idx] = updated;
    } else {
      newRegistry = [...registry, updated];
    }

    try {
      localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(newRegistry));
    } catch (err) {
      console.error('[TenantService] Error guardando inquilino:', err);
    }

    if (this.activeTenant?.id === tenant.id) {
      this.activeTenant = updated;
      this.applyThemeToDOM(updated);
      this.notify(updated);
    }
  }

  public deleteTenant(tenantId: string): boolean {
    if (tenantId === 'mediswift-flagship') return false; // Proteger el tronco flagship

    const registry = this.getRegistry().filter((t) => t.id !== tenantId);
    try {
      localStorage.setItem(STORAGE_KEY_REGISTRY, JSON.stringify(registry));
    } catch {}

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

    const newTenant: TenantProfile = {
      id: id || `tenant-${Date.now()}`,
      name: draft.name || 'Nuevo Hospital Cliente',
      shortName: draft.shortName || 'Nuevo Hospital',
      tagline: draft.tagline || 'Atención Médica Especializada',
      address: draft.address || 'Domicilio Institucional',
      phone: draft.phone || 'Tel. Atención',
      location: draft.location || 'México',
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
    if (tenant.isNeutral) {
      document.title = 'MediSwift HIS — Enterprise Clinical Platform';
    } else {
      document.title = `${tenant.shortName} — MediSwift HIS`;
    }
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
