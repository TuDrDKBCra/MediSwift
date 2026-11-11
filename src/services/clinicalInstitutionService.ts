import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { HOSPITAL_ADDRESS, HOSPITAL_LOGO_BASE64, HOSPITAL_NAME, HOSPITAL_PHONE, HOSPITAL_TAGLINE } from '../constants/hospitalBranding';
import { db, auth } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { cleanImageSource } from '../utils/imageInputHelper';
import { ACHE_SWIFT_CHANNEL_NAME } from './acheSwiftSyncService';
import { cleanFirestoreData } from './persistentSettingsService';
import { tenantService } from './tenantService';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import { normalizeSwiftTenantId, persistBootBrandingSnapshot } from '../utils/bootBrandingSync';

// Motor de Persistencia Multinivel para MediSwift (IndexedDB + Cloud Firestore)
// Garantiza permanencia absoluta frente a borrados de caché, Hard Refresh (Ctrl+F5) o cambio de equipos
const IDB_NAME = 'mediswift_persistent_db';
const IDB_VERSION = 1;
const IDB_STORE = 'settings';
let idbPromise: Promise<IDBDatabase | null> | null = null;

function getIDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve(null);
  if (idbPromise) return idbPromise;
  idbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = (ev) => {
        const d = (ev.target as IDBOpenDBRequest).result;
        if (!d.objectStoreNames.contains(IDB_STORE)) {
          d.createObjectStore(IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = (ev) => {
        resolve((ev.target as IDBOpenDBRequest).result);
      };
      req.onerror = () => {
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
  return idbPromise;
}

async function idbSet(key: string, val: unknown): Promise<boolean> {
  const d = await getIDB();
  if (!d) return false;
  return new Promise((res) => {
    try {
      const tx = d.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({ key, val, updatedAt: Date.now() });
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const d = await getIDB();
  if (!d) return null;
  return new Promise((res) => {
    try {
      const tx = d.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        res(req.result ? (req.result.val as T) : null);
      };
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

export interface ClinicalInstitution {
  id: string;
  name: string;
  logoUrl: string;
  templateId: string;
  address?: string;
  phone?: string;
  tagline?: string;
  clues?: string;
  oid?: string;
  licenciaSanitaria?: string;
  responsableSanitario?: string;
  cedulaResponsable?: string;
  rfc?: string;
  fontFamily?: string;
  primaryColor?: string;
  secTitleSize?: number;
  logoHeight?: number;
  updatedAt?: string;
}

export interface ClinicalFormatSettings {
  logoHeight: number; // px (50 - 140)
  fontFamily:
    | 'Inter'
    | 'Outfit'
    | 'Roboto'
    | 'Montserrat'
    | 'Open Sans'
    | 'Lato'
    | 'Poppins'
    | 'Arial'
    | 'Times New Roman'
    | 'Merriweather'
    | 'Playfair Display'
    | 'Courier Prime'
    | 'Roboto Mono';
  secTitleSize: number; // px (10 - 16)
  lblSize: number; // px (8 - 13)
  valSize: number; // px (10 - 16)
  boxDensity: 'compact' | 'standard' | 'spacious';
  boxPaddingY: number; // px
  boxPaddingX: number; // px
  boxMinHeight: number; // px
}

export const INSTITUTIONS_STORAGE_KEY = 'ache_swift_institutions_v1';
export const ACTIVE_INSTITUTION_STORAGE_KEY = 'ache_swift_active_institution_id';
export const FORMAT_SETTINGS_STORAGE_KEY = 'ache_swift_format_settings_v1';
export const INSTITUTION_CHANGED_EVENT = 'ache_swift:institution_changed';
export const FORMAT_CHANGED_EVENT = 'ache_swift:format_changed';

export const DEFAULT_CLINICAL_FORMAT_SETTINGS: ClinicalFormatSettings = {
  logoHeight: 98,
  fontFamily: 'Inter',
  secTitleSize: 12,
  lblSize: 9,
  valSize: 12.5,
  boxDensity: 'standard',
  boxPaddingY: 3.5,
  boxPaddingX: 6,
  boxMinHeight: 28,
};

export const DEFAULT_CLINICAL_INSTITUTIONS: ClinicalInstitution[] = [
  {
    id: 'mediswift-general',
    name: 'MediSwift Clinical Platform',
    logoUrl: '/logo-mediswift.png',
    templateId: 'hc',
    address: '',
    phone: '',
    tagline: '',
  },
];

function slugifyId(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `inst-${Date.now()}`
  );
}

class ClinicalInstitutionService {
  private channel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        if ('BroadcastChannel' in window) {
          this.channel = new BroadcastChannel(ACHE_SWIFT_CHANNEL_NAME);
          this.channel.onmessage = (ev) => {
            const data = ev.data;
            if (!data) return;
            if (data.type === 'ACHE_SWIFT_INSTITUTION_UPDATED') {
              if (Array.isArray(data.institutions)) {
                try {
                  localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(data.institutions));
                } catch {}
              }
              if (data.activeId) {
                try {
                  localStorage.setItem(ACTIVE_INSTITUTION_STORAGE_KEY, String(data.activeId));
                } catch {}
              }
              window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT, { detail: data }));
            } else if (data.type === 'ACHE_SWIFT_FORMAT_UPDATED') {
              if (data.formatSettings) {
                try {
                  localStorage.setItem(FORMAT_SETTINGS_STORAGE_KEY, JSON.stringify(data.formatSettings));
                } catch {}
                this.applyFormatToDOM(data.formatSettings);
                window.dispatchEvent(new CustomEvent(FORMAT_CHANGED_EVENT, { detail: data.formatSettings }));
              }
            }
          };
        }
      } catch {}

      window.addEventListener('storage', (ev) => {
        if (ev.key === INSTITUTIONS_STORAGE_KEY || ev.key?.startsWith(ACTIVE_INSTITUTION_STORAGE_KEY)) {
          window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT));
        } else if (ev.key?.startsWith(FORMAT_SETTINGS_STORAGE_KEY)) {
          this.applyFormatToDOM();
          window.dispatchEvent(new CustomEvent(FORMAT_CHANGED_EVENT));
        }
      });

      window.addEventListener('mediswift_tenant_changed', () => {
        this.applyFormatToDOM();
        window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT));
        window.dispatchEvent(new CustomEvent(FORMAT_CHANGED_EVENT, { detail: this.getFormatSettings() }));
      });

      this.applyFormatToDOM();
      this.initPersistence();
    }
  }

  private async saveToCloudCustomizations(partial: Record<string, unknown>): Promise<void> {
    const cleaned = cleanFirestoreData({
      ...partial,
      updatedAt: new Date().toISOString(),
      clientApp: 'mediswift',
      version: 2,
    });
    try {
      const docRef = doc(db, 'settings', 'hospital_customizations');
      await setDoc(docRef, cleaned, { merge: true });
    } catch (err) {
      console.warn('[MediSwift Cloud Customizations]', err);
    }
    try {
      const bridge = await getAcheSwiftBridge();
      if (bridge?.db) {
        await setDoc(doc(bridge.db, 'settings', 'hospital_customizations'), cleaned, { merge: true });
      }
    } catch (err) {
      console.warn('[AcheSwift Bridge Customizations]', err);
    }
  }

  private initPersistence(): void {
    if (typeof window === 'undefined') return;
    const tenantId = tenantService.getActiveTenant()?.id || 'mediswift-flagship';

    // 1. Rehidratar desde IndexedDB si se borró la memoria caché o se ejecutó Hard Refresh
    void Promise.all([
      idbGet<ClinicalFormatSettings>(`format_settings:${tenantId}`),
      idbGet<ClinicalFormatSettings>('format_settings'),
      idbGet<ClinicalInstitution[]>('institutions'),
      idbGet<string>(`active_institution_id:${tenantId}`),
      idbGet<string>('active_institution_id'),
    ]).then(([idbTenantFormat, idbGlobalFormat, idbList, idbTenantActive, idbGlobalActive]) => {
      const idbFormat = idbTenantFormat || idbGlobalFormat;
      const idbActive = idbTenantActive || idbGlobalActive;
      const localFormat =
        localStorage.getItem(`${FORMAT_SETTINGS_STORAGE_KEY}:${tenantId}`) ||
        localStorage.getItem(FORMAT_SETTINGS_STORAGE_KEY);
      const localList = localStorage.getItem(INSTITUTIONS_STORAGE_KEY);
      const localActive =
        localStorage.getItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${tenantId}`) ||
        localStorage.getItem(ACTIVE_INSTITUTION_STORAGE_KEY);

      let needsRefresh = false;
      if (!localFormat && idbFormat) {
        try {
          localStorage.setItem(`${FORMAT_SETTINGS_STORAGE_KEY}:${tenantId}`, JSON.stringify(idbFormat));
          localStorage.setItem(FORMAT_SETTINGS_STORAGE_KEY, JSON.stringify(idbFormat));
        } catch {}
        this.applyFormatToDOM(idbFormat);
        window.dispatchEvent(new CustomEvent(FORMAT_CHANGED_EVENT, { detail: idbFormat }));
        needsRefresh = true;
      }
      if (!localList && Array.isArray(idbList) && idbList.length) {
        try { localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(idbList)); } catch {}
        needsRefresh = true;
      }
      if (!localActive && idbActive) {
        try {
          localStorage.setItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${tenantId}`, idbActive);
          localStorage.setItem(ACTIVE_INSTITUTION_STORAGE_KEY, idbActive);
        } catch {}
        needsRefresh = true;
      }

      // Sincronizar hacia IndexedDB si no existía
      if (localFormat && !idbFormat) {
        try {
          const parsed = JSON.parse(localFormat);
          void idbSet(`format_settings:${tenantId}`, parsed);
          void idbSet('format_settings', parsed);
        } catch {}
      }
      if (localList && !idbList) {
        try { void idbSet('institutions', JSON.parse(localList)); } catch {}
      }
      if (localActive && !idbActive) {
        void idbSet(`active_institution_id:${tenantId}`, localActive);
        void idbSet('active_institution_id', localActive);
      }

      if (needsRefresh) {
        window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT));
      }
    });

    // 2. Suscribir a Firestore Cloud para persistencia entre sesiones y equipos (solo con sesión autenticada)
    try {
      let unsubCloud: (() => void) | null = null;
      onAuthStateChanged(auth, (user) => {
        if (unsubCloud) { unsubCloud(); unsubCloud = null; }
        if (!user || user.isAnonymous) return;
        const docRef = doc(db, 'settings', 'hospital_customizations');
        unsubCloud = onSnapshot(docRef, (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (!data) return;

        const currentTenantId = tenantService.getActiveTenant()?.id || 'mediswift-flagship';
        let changed = false;

        const formatByTenant = data.formatSettingsByTenant as Record<string, ClinicalFormatSettings> | undefined;
        const cloudFormat = formatByTenant?.[currentTenantId] || data.formatSettings;
        if (cloudFormat && typeof cloudFormat === 'object') {
          const current = this.getFormatSettings(currentTenantId);
          if (JSON.stringify(current) !== JSON.stringify(cloudFormat)) {
            try {
              localStorage.setItem(`${FORMAT_SETTINGS_STORAGE_KEY}:${currentTenantId}`, JSON.stringify(cloudFormat));
              localStorage.setItem(FORMAT_SETTINGS_STORAGE_KEY, JSON.stringify(cloudFormat));
            } catch {}
            void idbSet(`format_settings:${currentTenantId}`, cloudFormat);
            void idbSet('format_settings', cloudFormat);
            this.applyFormatToDOM(cloudFormat as ClinicalFormatSettings);
            window.dispatchEvent(new CustomEvent(FORMAT_CHANGED_EVENT, { detail: cloudFormat }));
            changed = true;
          }
        }
        if (Array.isArray(data.institutions) && data.institutions.length) {
          const sanitizedCloud = data.institutions.map((inst: ClinicalInstitution) => {
            const hasLegacyLogo = !inst.logoUrl || inst.logoUrl.includes('logo-medicaciudad');
            const hasLegacyName = inst.name?.includes('Médica de la Ciudad');
            return {
              ...inst,
              name: hasLegacyName ? 'MediSwift Sede Hospitalaria' : (inst.name || 'Institución Médica'),
              logoUrl: hasLegacyLogo ? '/logo-mediswift.png' : inst.logoUrl,
            };
          });
          const currentList = this.getInstitutions();
          const merged = currentList.map((local) => {
            const cloud = sanitizedCloud.find((c: ClinicalInstitution) => c.id === local.id);
            if (!cloud) return local;
            const cloudTime = cloud.updatedAt ? new Date(cloud.updatedAt).getTime() : 0;
            const localTime = local.updatedAt ? new Date(local.updatedAt).getTime() : 0;
            return localTime >= cloudTime ? local : cloud;
          });
          for (const c of sanitizedCloud) {
            if (!merged.some((m) => m.id === c.id)) merged.push(c);
          }
          if (JSON.stringify(currentList) !== JSON.stringify(merged)) {
            try { localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(merged)); } catch {}
            void idbSet('institutions', merged);
            changed = true;
          }
        }
        const activeByTenant = data.activeIdByTenant as Record<string, string> | undefined;
        const cloudActiveId = activeByTenant?.[currentTenantId];
        if (cloudActiveId) {
          const currentActive = localStorage.getItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${currentTenantId}`);
          if (currentActive !== String(cloudActiveId)) {
            try {
              localStorage.setItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${currentTenantId}`, String(cloudActiveId));
            } catch {}
            void idbSet(`active_institution_id:${currentTenantId}`, String(cloudActiveId));
            changed = true;
          }
        }
        if (changed) {
          window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT));
        }
      }, (err) => {
        console.warn('[MediSwift Cloud Customizations Listener]', err);
      });
      });
    } catch (e) {
      console.warn('[MediSwift Cloud Customizations Init]', e);
    }
  }

  public getFormatSettings(tenantId?: string): ClinicalFormatSettings {
    const activeTenantId = tenantId || tenantService.getActiveTenant()?.id || 'mediswift-flagship';
    try {
      const raw =
        localStorage.getItem(`${FORMAT_SETTINGS_STORAGE_KEY}:${activeTenantId}`) ||
        localStorage.getItem(FORMAT_SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_CLINICAL_FORMAT_SETTINGS, ...parsed };
        }
      }
    } catch {}
    return { ...DEFAULT_CLINICAL_FORMAT_SETTINGS };
  }

  public saveFormatSettings(input: Partial<ClinicalFormatSettings>, tenantId?: string): ClinicalFormatSettings {
    const activeTenantId = tenantId || tenantService.getActiveTenant()?.id || 'mediswift-flagship';
    const current = this.getFormatSettings(activeTenantId);
    const updated: ClinicalFormatSettings = cleanFirestoreData({ ...current, ...input, updatedAt: new Date().toISOString() });
    try {
      localStorage.setItem(`${FORMAT_SETTINGS_STORAGE_KEY}:${activeTenantId}`, JSON.stringify(updated));
      localStorage.setItem(FORMAT_SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    void idbSet(`format_settings:${activeTenantId}`, updated);
    void idbSet('format_settings', updated);
    void this.saveToCloudCustomizations({
      formatSettings: updated,
      [`formatSettingsByTenant.${activeTenantId}`]: updated,
    });
    this.applyFormatToDOM(updated);
    try {
      this.channel?.postMessage({
        type: 'ACHE_SWIFT_FORMAT_UPDATED',
        formatSettings: updated,
        tenantId: activeTenantId,
        timestamp: Date.now(),
      });
    } catch {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(FORMAT_CHANGED_EVENT, { detail: updated }));
    }
    return updated;
  }

  public getFontFamilyCSS(name?: string): string {
    switch (name) {
      case 'Outfit':
        return "'Outfit', 'Inter', system-ui, sans-serif";
      case 'Roboto':
        return "'Roboto', 'Segoe UI', system-ui, sans-serif";
      case 'Montserrat':
        return "'Montserrat', sans-serif";
      case 'Open Sans':
        return "'Open Sans', sans-serif";
      case 'Lato':
        return "'Lato', sans-serif";
      case 'Poppins':
        return "'Poppins', sans-serif";
      case 'Arial':
        return 'Arial, Helvetica, sans-serif';
      case 'Times New Roman':
        return "'Times New Roman', Times, serif";
      case 'Merriweather':
        return "'Merriweather', Georgia, serif";
      case 'Playfair Display':
        return "'Playfair Display', Georgia, serif";
      case 'Courier Prime':
        return "'Courier Prime', Courier, monospace";
      case 'Roboto Mono':
        return "'Roboto Mono', monospace";
      case 'Inter':
      default:
        return "'Inter', system-ui, -apple-system, sans-serif";
    }
  }

  public applyFormatToDOM(settings?: ClinicalFormatSettings): void {
    if (typeof document === 'undefined') return;
    const s = settings || this.getFormatSettings();
    const root = document.documentElement;
    root.style.setProperty('--as-logo-height', `${s.logoHeight || 98}px`);
    root.style.setProperty('--as-font-family', this.getFontFamilyCSS(s.fontFamily));
    root.style.setProperty('--as-sec-title-size', `${s.secTitleSize || 12}px`);
    root.style.setProperty('--as-lbl-size', `${s.lblSize || 9}px`);
    root.style.setProperty('--as-val-size', `${s.valSize || 12.5}px`);
    root.style.setProperty('--as-box-padding-y', `${s.boxPaddingY || 3.5}px`);
    root.style.setProperty('--as-box-padding-x', `${s.boxPaddingX || 6}px`);
    root.style.setProperty('--as-box-min-height', `${s.boxMinHeight || 28}px`);
  }

  public getInstitutions(): ClinicalInstitution[] {
    let stored: ClinicalInstitution[] = [];
    try {
      const raw = localStorage.getItem(INSTITUTIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          stored = parsed;
        }
      }
    } catch {}

    if (stored.length === 0) {
      stored = [...DEFAULT_CLINICAL_INSTITUTIONS];
      try {
        localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(stored));
      } catch {}
    }

    // Sincronizar también hospitales registrados en TenantService si no existen aún
    try {
      const tenants = tenantService.getRegistry();
      let changed = false;
      tenants.forEach((t) => {
        if (!t.id || t.id === 'mediswift-flagship') return;
        const existing = stored.find((i) => i.id === t.id);
        if (!existing) {
          stored.push({
            id: t.id,
            name: t.name || 'Institución Médica',
            logoUrl: t.logoUrl || '',
            templateId: 'hc',
            address: t.address,
            phone: t.phone,
            tagline: t.tagline,
          });
          changed = true;
        }
      });
      if (changed) {
        localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(stored));
      }
    } catch {}

    return stored;
  }

  public getActiveInstitution(): ClinicalInstitution {
    const list = this.getInstitutions();
    const activeTenant = tenantService.getActiveTenant();
    const tenantId = activeTenant?.id || 'mediswift-flagship';

    try {
      const tenantScopedId = localStorage.getItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${tenantId}`);
      if (tenantScopedId) {
        const normalizedId =
          tenantScopedId === 'mediswift' || tenantScopedId === 'mediswift-flagship'
            ? 'mediswift-general'
            : tenantScopedId;
        const found = list.find((i) => i.id === normalizedId);
        if (found) return found;
      }

      // Buscar coincidencia directa con el ID del tenant activo
      const normalizedTenantId =
        tenantId === 'mediswift' || tenantId === 'mediswift-flagship' ? 'mediswift-general' : tenantId;
      const byTenant = list.find((i) => i.id === normalizedTenantId || i.id === tenantId);
      if (byTenant) return byTenant;

      const globalRawId = localStorage.getItem(ACTIVE_INSTITUTION_STORAGE_KEY);
      if (globalRawId) {
        const normalizedId =
          globalRawId === 'mediswift' || globalRawId === 'mediswift-flagship' ? 'mediswift-general' : globalRawId;
        const found = list.find((i) => i.id === normalizedId);
        if (found) return found;
      }
    } catch {}

    return list[0] || DEFAULT_CLINICAL_INSTITUTIONS[0];
  }

  public setActiveInstitution(id: string): ClinicalInstitution {
    const list = this.getInstitutions();
    const normalizedId = id === 'mediswift' || id === 'mediswift-flagship' ? 'mediswift-general' : id;
    const found = list.find((i) => i.id === normalizedId) || list[0] || DEFAULT_CLINICAL_INSTITUTIONS[0];
    const tenantId = tenantService.getActiveTenant()?.id || 'mediswift-flagship';
    try {
      localStorage.setItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${tenantId}`, found.id);
      localStorage.setItem(ACTIVE_INSTITUTION_STORAGE_KEY, found.id);
    } catch {}
    void idbSet(`active_institution_id:${tenantId}`, found.id);
    void idbSet('active_institution_id', found.id);
    void this.saveToCloudCustomizations({
      activeId: found.id,
      [`activeIdByTenant.${tenantId}`]: found.id,
    });
    this.broadcast(list, found.id);
    return found;
  }

  public saveInstitution(input: {
    id?: string;
    name: string;
    logoUrl: string;
    templateId?: string;
    address?: string;
    phone?: string;
    tagline?: string;
    clues?: string;
    oid?: string;
    licenciaSanitaria?: string;
    responsableSanitario?: string;
    cedulaResponsable?: string;
    rfc?: string;
    emailContacto?: string;
    fontFamily?: string;
    primaryColor?: string;
    secTitleSize?: number;
    logoHeight?: number;
  }): ClinicalInstitution {
    const list = this.getInstitutions();
    const cleanName = input.name.trim() || 'Institución Médica';
    const cleanTemplate = (input.templateId || 'hc').trim() || 'hc';
    const id = input.id?.trim() ? slugifyId(input.id) : slugifyId(cleanName);
    const idx = list.findIndex((i) => i.id === id);
    const cleanLogo =
      cleanImageSource(input.logoUrl) ||
      (idx >= 0 && list[idx]?.logoUrl ? list[idx].logoUrl : id === 'mediswift-general' ? '/logo-mediswift.png' : '');

    const record: ClinicalInstitution = cleanFirestoreData({
      id,
      name: cleanName,
      logoUrl: cleanLogo,
      templateId: cleanTemplate,
      address: (input.address ?? '').trim(),
      phone: (input.phone ?? '').trim(),
      tagline: (input.tagline ?? '').trim(),
      ...(input.clues !== undefined ? { clues: input.clues.trim() } : {}),
      ...(input.oid !== undefined ? { oid: input.oid.trim() } : {}),
      ...(input.licenciaSanitaria !== undefined ? { licenciaSanitaria: input.licenciaSanitaria.trim() } : {}),
      ...(input.responsableSanitario !== undefined ? { responsableSanitario: input.responsableSanitario.trim() } : {}),
      ...(input.cedulaResponsable !== undefined ? { cedulaResponsable: input.cedulaResponsable.trim() } : {}),
      ...(input.rfc !== undefined ? { rfc: input.rfc.trim().toUpperCase() } : {}),
      ...(input.emailContacto !== undefined ? { emailContacto: input.emailContacto.trim() } : {}),
      ...(input.fontFamily !== undefined ? { fontFamily: input.fontFamily } : {}),
      ...(input.primaryColor !== undefined ? { primaryColor: input.primaryColor } : {}),
      ...(input.secTitleSize !== undefined ? { secTitleSize: input.secTitleSize } : {}),
      ...(input.logoHeight !== undefined ? { logoHeight: input.logoHeight } : {}),
      updatedAt: new Date().toISOString(),
    });

    const nextList = cleanFirestoreData(
      idx >= 0 ? list.map((item, i) => (i === idx ? record : item)) : [...list, record],
    );

    const tenantId = tenantService.getActiveTenant()?.id || 'mediswift-flagship';
    try {
      localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(nextList));
      localStorage.setItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${tenantId}`, record.id);
      localStorage.setItem(ACTIVE_INSTITUTION_STORAGE_KEY, record.id);
    } catch {}
    void idbSet('institutions', nextList);
    void idbSet(`active_institution_id:${tenantId}`, record.id);
    void idbSet('active_institution_id', record.id);
    void this.saveToCloudCustomizations({
      institutions: nextList,
      [`activeIdByTenant.${tenantId}`]: record.id,
    });

    persistBootBrandingSnapshot(normalizeSwiftTenantId(record.id), {
      logoUrl: record.logoUrl,
      displayName: record.name,
      tagline: record.tagline,
      address: record.address,
      phone: record.phone,
      clues: record.clues,
      ...(record.primaryColor ? { primary: record.primaryColor } : {}),
      hydrated: true,
    });

    this.broadcast(nextList, record.id);
    return record;
  }

  public deleteInstitution(id: string): ClinicalInstitution[] {
    const list = this.getInstitutions();
    if (list.length <= 1) return list;
    const nextList = cleanFirestoreData(list.filter((i) => i.id !== id));
    const activeId = this.getActiveInstitution().id;
    const nextActiveId = activeId === id ? nextList[0].id : activeId;

    const tenantId = tenantService.getActiveTenant()?.id || 'mediswift-flagship';
    try {
      localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(nextList));
      localStorage.setItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${tenantId}`, nextActiveId);
      localStorage.setItem(ACTIVE_INSTITUTION_STORAGE_KEY, nextActiveId);
    } catch {}
    void idbSet('institutions', nextList);
    void idbSet(`active_institution_id:${tenantId}`, nextActiveId);
    void idbSet('active_institution_id', nextActiveId);
    void this.saveToCloudCustomizations({
      institutions: nextList,
      activeId: nextActiveId,
      [`activeIdByTenant.${tenantId}`]: nextActiveId,
    });

    this.broadcast(nextList, nextActiveId);
    return nextList;
  }

  private broadcast(institutions: ClinicalInstitution[], activeId: string): void {
    const detail = {
      type: 'ACHE_SWIFT_INSTITUTION_UPDATED',
      institutions,
      activeId,
      timestamp: Date.now(),
    };
    try {
      this.channel?.postMessage(detail);
    } catch {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT, { detail }));
      const activeInst = institutions.find((i) => i.id === activeId);
      if (activeInst) {
        window.dispatchEvent(
          new CustomEvent('mediswift_branding_updated', {
            detail: {
              id: normalizeSwiftTenantId(activeId),
              name: activeInst.name,
              logoUrl: activeInst.logoUrl,
              tagline: activeInst.tagline,
              address: activeInst.address,
              phone: activeInst.phone,
              clues: activeInst.clues,
              oid: activeInst.oid,
              licenciaSanitaria: activeInst.licenciaSanitaria,
              responsableSanitario: activeInst.responsableSanitario,
              cedulaResponsable: activeInst.cedulaResponsable,
              rfc: activeInst.rfc,
            },
          }),
        );
      }
    }
  }
}

export const clinicalInstitutionService = new ClinicalInstitutionService();
