import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { cleanImageSource } from '../utils/imageInputHelper';
import { ACHE_SWIFT_CHANNEL_NAME } from './acheSwiftSyncService';
import { cleanFirestoreData } from './persistentSettingsService';
import { tenantService } from './tenantService';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import {
  getLockedOriginTenantId,
  isOriginLockedToSingleTenant,
  normalizeSwiftTenantId,
  persistBootBrandingSnapshot,
} from '../utils/bootBrandingSync';
import type { TenantProfile } from '../types/tenant';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import { createTenantStorage, normalizeInstitutionId } from './tenantStorage';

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
  emailContacto?: string;
  fontFamily?: string;
  primaryColor?: string;
  secTitleSize?: number;
  logoHeight?: number;
  lblSize?: number;
  valSize?: number;
  boxDensity?: 'compact' | 'standard' | 'spacious';
  boxPaddingY?: number;
  boxPaddingX?: number;
  boxMinHeight?: number;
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
export const DELETED_INSTITUTIONS_STORAGE_KEY = 'ache_swift_deleted_institutions_v1';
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
    tagline: 'Plataforma Clínica Hospitalaria',
  },
  {
    id: 'medicaciudad',
    name: 'Médica de la Ciudad',
    logoUrl: '',
    templateId: 'hc',
    address: 'Blvd. Lázaro Cárdenas 2501, Col. Nuevo Mexicali, C.P. 21399, Mexicali, B.C.',
    phone: '(686) 561-8292',
    tagline: 'Urgencias 24 horas',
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
  private isSyncingWithTenant = false;
  private isHandlingBroadcast = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        if ('BroadcastChannel' in window) {
          this.channel = new BroadcastChannel(ACHE_SWIFT_CHANNEL_NAME);
          this.channel.onmessage = (ev) => {
            const data = ev.data;
            if (!data) return;
            this.isHandlingBroadcast = true;
            try {
              if (data.type === 'ACHE_SWIFT_INSTITUTION_UPDATED') {
                if (isOriginLockedToSingleTenant()) {
                  const lockedId = getLockedOriginTenantId();
                  if (lockedId && Array.isArray(data.institutions)) {
                    const own = data.institutions.find(
                      (x: ClinicalInstitution) => x && normalizeInstitutionId(x.id) === normalizeInstitutionId(lockedId),
                    );
                    if (own) {
                      createTenantStorage(lockedId).setJSON('institutions', [own]);
                    }
                  }
                  window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT, { detail: data }));
                  return;
                }
                if (Array.isArray(data.institutions)) {
                  try {
                    localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(data.institutions));
                  } catch {}
                  void idbSet('institutions', data.institutions);
                  this.syncTenantsFromInstitutions(data.institutions);
                }
                if (data.activeId) {
                  try {
                    localStorage.setItem(ACTIVE_INSTITUTION_STORAGE_KEY, String(data.activeId));
                  } catch {}
                  void idbSet('active_institution_id', String(data.activeId));
                }
                window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT, { detail: data }));
              } else if (data.type === 'ACHE_SWIFT_FORMAT_UPDATED') {
                if (data.formatSettings) {
                  try {
                    localStorage.setItem(FORMAT_SETTINGS_STORAGE_KEY, JSON.stringify(data.formatSettings));
                  } catch {}
                  void idbSet('format_settings', data.formatSettings);
                  this.applyFormatToDOM(data.formatSettings);
                  window.dispatchEvent(new CustomEvent(FORMAT_CHANGED_EVENT, { detail: data.formatSettings }));
                }
              }
            } finally {
              setTimeout(() => {
                this.isHandlingBroadcast = false;
              }, 400);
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

      window.addEventListener('mediswift_tenant_registry_updated', (ev) => {
        const detail = (ev as CustomEvent<{ registry?: TenantProfile[]; activeId?: string }>).detail;
        this.syncFromTenantRegistry(detail?.registry, detail?.activeId);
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
      const settingsDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
      const docRef = doc(settingsDb, 'settings', 'hospital_customizations');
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

    // 2. Suscribir a Firestore Cloud para persistencia entre sesiones y equipos (solo en Hub compartido; nunca mezclar en URL exclusiva)
    if (isOriginLockedToSingleTenant()) {
      return;
    }
    try {
      let unsubCloud: (() => void) | null = null;
      onAuthStateChanged(auth, (user) => {
        if (unsubCloud) { unsubCloud(); unsubCloud = null; }
        if (!user || user.isAnonymous) return;
        const settingsDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
        const docRef = doc(settingsDb, 'settings', 'hospital_customizations');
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
          const deletedIds = this.getDeletedIds();
          const sanitizedCloud = data.institutions
            .filter((inst: ClinicalInstitution) => inst && inst.id && !deletedIds.has(inst.id))
            .map((inst: ClinicalInstitution) => {
              const isFlag = inst.id === 'mediswift-general' || inst.id === 'mediswift-flagship';
              return {
                ...inst,
                name: inst.name || (isFlag ? 'MediSwift' : 'Institución Médica'),
                logoUrl:
                  (inst.logoUrl && !inst.logoUrl.includes('logo-medicaciudad') ? inst.logoUrl : '') ||
                  (isFlag ? '/logo-mediswift.png' : ''),
              };
            });
          const currentList = this.getInstitutions();
          const merged = currentList.map((local) => {
            const cloud = sanitizedCloud.find((c: ClinicalInstitution) => c.id === local.id);
            if (!cloud) return local;
            const cloudTime = cloud.updatedAt ? new Date(cloud.updatedAt).getTime() : 0;
            const localTime = local.updatedAt ? new Date(local.updatedAt).getTime() : 0;
            const winner = localTime >= cloudTime ? { ...cloud, ...local } : { ...local, ...cloud };
            return {
              ...winner,
              logoUrl: local.logoUrl || cloud.logoUrl || winner.logoUrl || '',
              address: local.address !== undefined && local.address !== '' ? local.address : (cloud.address ?? ''),
            };
          });
          for (const c of sanitizedCloud) {
            if (!merged.some((m) => m.id === c.id) && !deletedIds.has(c.id)) merged.push(c);
          }
          if (JSON.stringify(currentList) !== JSON.stringify(merged)) {
            try { localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(merged)); } catch {}
            void idbSet('institutions', merged);
            this.syncTenantsFromInstitutions(merged);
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

  private getDeletedIds(): Set<string> {
    try {
      const raw = localStorage.getItem(DELETED_INSTITUTIONS_STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return new Set(arr.map(String));
      }
    } catch {}
    return new Set();
  }

  private markDeletedId(id: string): void {
    if (!id) return;
    const set = this.getDeletedIds();
    set.add(String(id));
    try {
      localStorage.setItem(DELETED_INSTITUTIONS_STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch {}
  }

  private unmarkDeletedId(id: string): void {
    if (!id) return;
    const set = this.getDeletedIds();
    if (set.has(String(id))) {
      set.delete(String(id));
      try {
        localStorage.setItem(DELETED_INSTITUTIONS_STORAGE_KEY, JSON.stringify(Array.from(set)));
      } catch {}
    }
  }

  public getFormatSettings(tenantOrInstId?: string): ClinicalFormatSettings {
    const activeInst = this.getActiveInstitution();
    const instId = tenantOrInstId || activeInst?.id || tenantService.getActiveTenant()?.id || 'mediswift-general';
    const normalizedInstId = instId === 'mediswift-flagship' ? 'mediswift-general' : instId;
    const targetInst = this.getInstitutions().find((i) => i.id === normalizedInstId || i.id === instId) || activeInst;
    const instOverrides: Partial<ClinicalFormatSettings> = {};
    if (targetInst) {
      if (targetInst.logoHeight != null) instOverrides.logoHeight = Number(targetInst.logoHeight);
      if (targetInst.fontFamily) instOverrides.fontFamily = targetInst.fontFamily as ClinicalFormatSettings['fontFamily'];
      if (targetInst.secTitleSize != null) instOverrides.secTitleSize = Number(targetInst.secTitleSize);
      if (targetInst.lblSize != null) instOverrides.lblSize = Number(targetInst.lblSize);
      if (targetInst.valSize != null) instOverrides.valSize = Number(targetInst.valSize);
      if (targetInst.boxDensity) instOverrides.boxDensity = targetInst.boxDensity;
      if (targetInst.boxPaddingY != null) instOverrides.boxPaddingY = Number(targetInst.boxPaddingY);
      if (targetInst.boxPaddingX != null) instOverrides.boxPaddingX = Number(targetInst.boxPaddingX);
      if (targetInst.boxMinHeight != null) instOverrides.boxMinHeight = Number(targetInst.boxMinHeight);
    }
    try {
      const raw =
        localStorage.getItem(`${FORMAT_SETTINGS_STORAGE_KEY}:${normalizedInstId}`) ||
        localStorage.getItem(`${FORMAT_SETTINGS_STORAGE_KEY}:${instId}`) ||
        localStorage.getItem(FORMAT_SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_CLINICAL_FORMAT_SETTINGS, ...parsed, ...instOverrides };
        }
      }
    } catch {}
    return { ...DEFAULT_CLINICAL_FORMAT_SETTINGS, ...instOverrides };
  }

  public saveFormatSettings(input: Partial<ClinicalFormatSettings>, tenantId?: string): ClinicalFormatSettings {
    const activeInst = this.getActiveInstitution();
    const activeTenantId = tenantId || tenantService.getActiveTenant()?.id || 'mediswift-flagship';
    const instKeyId = activeInst?.id || (activeTenantId === 'mediswift-flagship' ? 'mediswift-general' : activeTenantId);
    const current = this.getFormatSettings(instKeyId);
    const updated: ClinicalFormatSettings = cleanFirestoreData({ ...current, ...input, updatedAt: new Date().toISOString() });
    try {
      localStorage.setItem(`${FORMAT_SETTINGS_STORAGE_KEY}:${instKeyId}`, JSON.stringify(updated));
      localStorage.setItem(`${FORMAT_SETTINGS_STORAGE_KEY}:${activeTenantId}`, JSON.stringify(updated));
      localStorage.setItem(FORMAT_SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    void idbSet(`format_settings:${instKeyId}`, updated);
    void idbSet(`format_settings:${activeTenantId}`, updated);
    void idbSet('format_settings', updated);

    // Guardar también en el objeto de la institución activa para hidratación inmediata al cambiar de hospital
    const list = this.getInstitutions().map((inst) =>
      inst.id === instKeyId
        ? {
            ...inst,
            logoHeight: updated.logoHeight,
            fontFamily: updated.fontFamily,
            secTitleSize: updated.secTitleSize,
            lblSize: updated.lblSize,
            valSize: updated.valSize,
            boxDensity: updated.boxDensity,
            boxPaddingY: updated.boxPaddingY,
            boxPaddingX: updated.boxPaddingX,
            boxMinHeight: updated.boxMinHeight,
            updatedAt: new Date().toISOString(),
          }
        : inst,
    );
    try {
      localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(list));
    } catch {}
    void idbSet('institutions', list);

    void this.saveToCloudCustomizations({
      institutions: list,
      formatSettings: updated,
      [`formatSettingsByTenant.${instKeyId}`]: updated,
      [`formatSettingsByTenant.${activeTenantId}`]: updated,
    });

    const targetInstId = normalizeInstitutionId(instKeyId);
    const designDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('design', targetInstId);
    try {
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(targetInstId);
      void setDoc(
        doc(targetDb, designDocPath),
        cleanFirestoreData({
          institutionId: targetInstId,
          sheetFontFamily: this.getFontFamilyCSS(updated.fontFamily),
          sheetSecTitleSize: updated.secTitleSize,
          sheetLblSize: updated.lblSize,
          sheetValSize: updated.valSize,
          sheetBoxDensity: updated.boxDensity,
          logoHeightPx: updated.logoHeight,
          updatedAt: new Date().toISOString(),
        }),
        { merge: true },
      ).catch(() => {});
    } catch {}

    this.applyFormatToDOM(updated);
    try {
      this.channel?.postMessage({
        type: 'ACHE_SWIFT_FORMAT_UPDATED',
        formatSettings: updated,
        institutionId: instKeyId,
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
    if (typeof document === 'undefined' || !document.documentElement) return;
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
    const lockedId = getLockedOriginTenantId();
    if (lockedId && isOriginLockedToSingleTenant()) {
      const normLocked = normalizeInstitutionId(lockedId);
      const t = tenantService.getActiveTenant();
      const targetId = normLocked === 'mediswift-flagship' ? 'mediswift-general' : normLocked;
      const scopedList = createTenantStorage(normLocked).getJSON<ClinicalInstitution[]>('institutions') || [];
      const fromScoped = scopedList.find(
        (i) => i && (i.id === targetId || normalizeInstitutionId(i.id) === normLocked),
      );
      const isFlag = normLocked === 'mediswift-flagship';
      const single: ClinicalInstitution = {
        ...(fromScoped || {}),
        id: targetId,
        name: t.name || fromScoped?.name || (isFlag ? 'MediSwift Clinical Platform' : normLocked),
        logoUrl:
          cleanImageSource(t.logoUrl || fromScoped?.logoUrl || '') || (isFlag ? '/logo-mediswift.png' : ''),
        templateId: fromScoped?.templateId || 'hc',
        address: t.address || fromScoped?.address || '',
        phone: t.phone || fromScoped?.phone || '',
        tagline: t.tagline || fromScoped?.tagline || '',
        clues: t.clues || fromScoped?.clues,
        oid: t.oid || fromScoped?.oid,
        licenciaSanitaria: t.licenciaSanitaria || fromScoped?.licenciaSanitaria,
        responsableSanitario: t.responsableSanitario || fromScoped?.responsableSanitario,
        cedulaResponsable: t.cedulaResponsable || fromScoped?.cedulaResponsable,
        rfc: t.rfc || fromScoped?.rfc,
        emailContacto: t.emailContacto || fromScoped?.emailContacto,
        primaryColor: t.theme?.primary || fromScoped?.primaryColor,
        fontFamily: fromScoped?.fontFamily || t.theme?.fontFamily,
        updatedAt: t.updatedAt || fromScoped?.updatedAt || new Date().toISOString(),
      };
      return [single];
    }
    const deletedIds = this.getDeletedIds();
    const activeTenantId = normalizeInstitutionId(tenantService.getActiveTenant()?.id || 'mediswift-flagship');
    const storage = createTenantStorage(activeTenantId);
    let stored: ClinicalInstitution[] = storage.getJSON<ClinicalInstitution[]>('institutions') || [];

    if (stored.length === 0) {
      try {
        const raw = localStorage.getItem(INSTITUTIONS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            stored = parsed.filter((i: ClinicalInstitution) => i && i.id && !deletedIds.has(i.id));
            storage.setJSON('institutions', stored);
          }
        }
      } catch {}
    }

    // Garantizar que las instituciones predeterminadas permanentes existan siempre que no hayan sido eliminadas explícitamente
    let seededDefaults = false;
    for (const def of DEFAULT_CLINICAL_INSTITUTIONS) {
      if (deletedIds.has(def.id)) continue;
      if (!stored.some((i) => i.id === def.id)) {
        stored.push({ ...def });
        seededDefaults = true;
      }
    }

    if (stored.length === 0) {
      stored = DEFAULT_CLINICAL_INSTITUTIONS.map((d) => ({ ...d }));
      seededDefaults = true;
    }

    // Agregar hospitales nuevos de TenantService sin sobrescribir instituciones ya configuradas ni disparar escrituras en red
    try {
      const tenants = tenantService.getRegistry();
      tenants.forEach((t) => {
        if (!t.id) return;
        const targetId = t.id === 'mediswift-flagship' ? 'mediswift-general' : t.id;
        if (deletedIds.has(targetId) || deletedIds.has(t.id)) return;
        const existing = stored.find((i) => i.id === targetId);
        if (!existing) {
          const isFlag = targetId === 'mediswift-general' || targetId === 'mediswift-flagship';
          const normalizedName = t.name || (isFlag ? 'MediSwift' : 'Institución Médica');
          stored.push({
            id: targetId,
            name: normalizedName,
            logoUrl: cleanImageSource(t.logoUrl || '') || (isFlag ? '/logo-mediswift.png' : ''),
            templateId: 'hc',
            address: t.address || '',
            phone: t.phone || '',
            tagline: t.tagline || '',
            clues: t.clues,
            oid: t.oid,
            licenciaSanitaria: t.licenciaSanitaria,
            responsableSanitario: t.responsableSanitario,
            cedulaResponsable: t.cedulaResponsable,
            rfc: t.rfc,
            emailContacto: t.emailContacto,
            primaryColor: t.theme?.primary,
            fontFamily: t.theme?.fontFamily,
            updatedAt: t.updatedAt || new Date().toISOString(),
          });
          seededDefaults = true;
        }
      });
    } catch {}

    if (seededDefaults) {
      try {
        localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(stored));
      } catch {}
    }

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

  public canSwitchInstitution(isSuperAdmin = false): boolean {
    return isSuperAdmin === true;
  }

  public setActiveInstitution(id: string, isSuperAdmin = false): ClinicalInstitution {
    const activeTenant = tenantService.getActiveTenant();
    const currentActiveId = activeTenant?.id || 'mediswift-flagship';
    const targetNormalized = normalizeInstitutionId(id);

    // Ocultar y bloquear conmutación para usuarios sin privilegios de Super Administrador
    if (!isSuperAdmin && targetNormalized !== normalizeInstitutionId(currentActiveId) && id !== 'mediswift-general') {
      console.warn('[ClinicalInstitutionService] Conmutación bloqueada: Solo Super Administrador puede cambiar de institución.');
      return this.getActiveInstitution();
    }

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

    // Restaurar e hidratar inmediatamente la configuración de formato propia de esta institución
    const instFormat = this.getFormatSettings(found.id);
    this.applyFormatToDOM(instFormat);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(FORMAT_CHANGED_EVENT, { detail: instFormat }));
    }

    persistBootBrandingSnapshot(normalizeSwiftTenantId(found.id), {
      logoUrl: found.logoUrl,
      displayName: found.name,
      tagline: found.tagline,
      address: found.address,
      phone: found.phone,
      clues: found.clues,
      ...(found.primaryColor ? { primary: found.primaryColor } : {}),
      hydrated: true,
    });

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
    this.unmarkDeletedId(id);
    const idx = list.findIndex((i) => i.id === id);
    const prevInst = idx >= 0 ? list[idx] : undefined;
    const cleanLogo =
      cleanImageSource(input.logoUrl) ||
      (prevInst?.logoUrl && !prevInst.logoUrl.includes('logo-medicaciudad')
        ? prevInst.logoUrl
        : id === 'mediswift-general' || id === 'mediswift-flagship'
          ? '/logo-mediswift.png'
          : '');

    const record: ClinicalInstitution = cleanFirestoreData({
      ...(prevInst || {}),
      id,
      name: cleanName,
      logoUrl: cleanLogo,
      templateId: cleanTemplate,
      address: (input.address ?? prevInst?.address ?? '').trim(),
      phone: (input.phone ?? prevInst?.phone ?? '').trim(),
      tagline: (input.tagline ?? prevInst?.tagline ?? '').trim(),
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

    const canonicalInstId = normalizeInstitutionId(record.id);
    const designDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('design', canonicalInstId);
    const opsDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('operations', canonicalInstId);
    try {
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(canonicalInstId);
      void Promise.all([
        setDoc(
          doc(targetDb, designDocPath),
          cleanFirestoreData({
            institutionId: canonicalInstId,
            displayName: record.name,
            shortName: record.name.slice(0, 30),
            tagline: record.tagline,
            logoUrl: record.logoUrl,
            primary: record.primaryColor,
            logoHeightPx: record.logoHeight,
            fontFamily: record.fontFamily,
            updatedAt: new Date().toISOString(),
          }),
          { merge: true },
        ),
        setDoc(
          doc(targetDb, opsDocPath),
          cleanFirestoreData({
            institutionId: canonicalInstId,
            address: record.address,
            phone: record.phone,
            clues: record.clues,
            oid: record.oid,
            licenciaSanitaria: record.licenciaSanitaria,
            responsableSanitario: record.responsableSanitario,
            cedulaResponsable: record.cedulaResponsable,
            rfc: record.rfc,
            emailContacto: record.emailContacto,
            updatedAt: new Date().toISOString(),
          }),
          { merge: true },
        ),
      ]).catch(() => {});
    } catch {}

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
    this.syncTenantFromInstitution(record);
    return record;
  }

  public deleteInstitution(id: string): ClinicalInstitution[] {
    const list = this.getInstitutions();
    if (list.length <= 1) return list;
    this.markDeletedId(id);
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

    if (!this.isSyncingWithTenant && id !== 'mediswift-flagship' && id !== 'mediswift-general') {
      this.isSyncingWithTenant = true;
      try {
        tenantService.deleteTenant(id);
      } catch {}
      finally {
        this.isSyncingWithTenant = false;
      }
    }

    this.broadcast(nextList, nextActiveId);
    return nextList;
  }

  public syncFromTenantRegistry(tenants?: TenantProfile[], targetActiveId?: string): void {
    if (this.isSyncingWithTenant) return;
    this.isSyncingWithTenant = true;
    try {
      const fleet = tenants || tenantService.getRegistry();
      const list = this.getInstitutions();
      let changed = false;
      const map = new Map<string, ClinicalInstitution>();
      for (const inst of list) {
        map.set(inst.id, inst);
      }

      const deletedIds = this.getDeletedIds();
      for (const t of fleet) {
        if (!t || !t.id) continue;
        const instId = t.id === 'mediswift-flagship' ? 'mediswift-general' : t.id;
        if (deletedIds.has(instId) || deletedIds.has(t.id)) continue;
        const isFlag = instId === 'mediswift-general';
        const existing = map.get(instId);
        const rawClean = cleanImageSource(t.logoUrl || '');
        const cleanLogo =
          !isFlag && (rawClean === '/logo-mediswift.png' || rawClean === '/mediswift-logo.png' || rawClean.includes('mediswift-logo'))
            ? ''
            : rawClean || (isFlag ? '/logo-mediswift.png' : '');

        const normalizedName = t.name || (isFlag ? 'MediSwift' : 'Institución Médica');

        if (!existing) {
          map.set(instId, {
            id: instId,
            name: normalizedName,
            logoUrl: cleanLogo,
            templateId: 'hc',
            address: t.address || '',
            phone: t.phone || '',
            tagline: t.tagline || '',
            clues: t.clues || '',
            oid: t.oid || '',
            licenciaSanitaria: t.licenciaSanitaria || '',
            responsableSanitario: t.responsableSanitario || '',
            cedulaResponsable: t.cedulaResponsable || '',
            rfc: t.rfc || '',
            emailContacto: t.emailContacto || '',
            primaryColor: t.theme?.primary,
            fontFamily: t.theme?.fontFamily,
            updatedAt: t.updatedAt || new Date().toISOString(),
          });
          changed = true;
        } else if (!existing.name || existing.name === 'Institución Médica') {
          map.set(instId, {
            ...existing,
            name: t.name || existing.name,
            logoUrl: existing.logoUrl || cleanLogo,
            address: existing.address || t.address || '',
            phone: existing.phone || t.phone || '',
            tagline: existing.tagline || t.tagline || '',
            updatedAt: t.updatedAt || new Date().toISOString(),
          });
          changed = true;
        }
      }

      if (changed) {
        const nextList = cleanFirestoreData(Array.from(map.values()));
        const tenantId = tenantService.getActiveTenant()?.id || 'mediswift-flagship';
        const activeId = targetActiveId || this.getActiveInstitution().id;

        try {
          localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(nextList));
        } catch {}
        void idbSet('institutions', nextList);
        void this.saveToCloudCustomizations({
          institutions: nextList,
          activeId,
          [`activeIdByTenant.${tenantId}`]: activeId,
        });
        this.broadcast(nextList, activeId);
      }
    } finally {
      this.isSyncingWithTenant = false;
    }
  }

  public syncTenantsFromInstitutions(institutions: ClinicalInstitution[]): void {
    if (this.isSyncingWithTenant) return;
    this.isSyncingWithTenant = true;
    try {
      const fleet = tenantService.getRegistry();
      const fleetMap = new Map<string, TenantProfile>();
      for (const t of fleet) fleetMap.set(t.id, t);
      let fleetChanged = false;

      for (const inst of institutions) {
        if (!inst || !inst.id) continue;
        const tenantId = inst.id === 'mediswift-general' ? 'mediswift-flagship' : inst.id;
        const existing = fleetMap.get(tenantId);
        const instLogo = cleanImageSource(inst.logoUrl || '') || (tenantId === 'mediswift-flagship' ? '/logo-mediswift.png' : '');

        if (!existing) {
          const newTenant = tenantService.createNewTenant({
            id: tenantId,
            name: inst.name || 'Institución Médica',
            shortName: inst.name && inst.name.length > 20 ? inst.name.substring(0, 18) + '…' : (inst.name || tenantId),
            tagline: inst.tagline || '',
            address: inst.address || '',
            phone: inst.phone || '',
            location: 'México',
            clues: inst.clues || '',
            oid: inst.oid || '',
            licenciaSanitaria: inst.licenciaSanitaria || '',
            responsableSanitario: inst.responsableSanitario || '',
            cedulaResponsable: inst.cedulaResponsable || '',
            rfc: inst.rfc || '',
            emailContacto: inst.emailContacto || '',
            logoUrl: instLogo,
            theme: {
              primary: inst.primaryColor || '#0B1F3A',
              accent: '#8AC30E',
              navy: '#071527',
              bgLight: '#F1F5F9',
              bgDark: '#060e18',
              surfaceLight: '#FFFFFF',
              surfaceDark: '#0B1F3A',
              fontFamily: inst.fontFamily || 'plus-jakarta',
              mode: 'light',
              contrast: 'standard',
            },
          });
          if (inst.updatedAt) newTenant.updatedAt = inst.updatedAt;
          fleetMap.set(tenantId, newTenant);
          fleetChanged = true;
        } else {
          const instTime = inst.updatedAt ? new Date(inst.updatedAt).getTime() : 0;
          const tenantTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
          const nameDiff = Boolean(inst.name && inst.name !== existing.name);
          const logoDiff = instLogo && instLogo !== existing.logoUrl;
          const addrDiff = inst.address && inst.address !== existing.address;
          const phoneDiff = inst.phone && inst.phone !== existing.phone;

          if (instTime > tenantTime || nameDiff || logoDiff || addrDiff || phoneDiff) {
            fleetMap.set(tenantId, {
              ...existing,
              name: inst.name || existing.name,
              logoUrl: instLogo,
              address: inst.address ?? existing.address,
              phone: inst.phone ?? existing.phone,
              tagline: inst.tagline ?? existing.tagline,
              clues: inst.clues ?? existing.clues,
              oid: inst.oid ?? existing.oid,
              licenciaSanitaria: inst.licenciaSanitaria ?? existing.licenciaSanitaria,
              responsableSanitario: inst.responsableSanitario ?? existing.responsableSanitario,
              cedulaResponsable: inst.cedulaResponsable ?? existing.cedulaResponsable,
              rfc: inst.rfc ?? existing.rfc,
              emailContacto: inst.emailContacto ?? existing.emailContacto,
              updatedAt: inst.updatedAt || new Date().toISOString(),
            });
            fleetChanged = true;
          }
        }
      }

      if (fleetChanged) {
        const nextFleet = Array.from(fleetMap.values());
        void tenantService.persistRegistryEverywhere(nextFleet);
      }
    } finally {
      this.isSyncingWithTenant = false;
    }
  }

  private syncTenantFromInstitution(inst: ClinicalInstitution): void {
    if (this.isSyncingWithTenant) return;
    this.isSyncingWithTenant = true;
    try {
      const tenantId = inst.id === 'mediswift-general' ? 'mediswift-flagship' : inst.id;
      const fleet = tenantService.getRegistry();
      const existing = fleet.find((t) => t.id === tenantId);
      const cleanLogo = cleanImageSource(inst.logoUrl || '') || (tenantId === 'mediswift-flagship' ? '/logo-mediswift.png' : '');

      if (existing) {
        void tenantService.saveTenant({
          ...existing,
          name: inst.name,
          logoUrl: cleanLogo,
          address: inst.address ?? existing.address,
          phone: inst.phone ?? existing.phone,
          tagline: inst.tagline ?? existing.tagline,
          clues: inst.clues ?? existing.clues,
          oid: inst.oid ?? existing.oid,
          licenciaSanitaria: inst.licenciaSanitaria ?? existing.licenciaSanitaria,
          responsableSanitario: inst.responsableSanitario ?? existing.responsableSanitario,
          cedulaResponsable: inst.cedulaResponsable ?? existing.cedulaResponsable,
          rfc: inst.rfc ?? existing.rfc,
          emailContacto: inst.emailContacto ?? existing.emailContacto,
          updatedAt: inst.updatedAt || new Date().toISOString(),
        });
      } else {
        const newTenant = tenantService.createNewTenant({
          id: tenantId,
          name: inst.name,
          shortName: inst.name.length > 20 ? inst.name.substring(0, 18) + '…' : inst.name,
          tagline: inst.tagline || '',
          address: inst.address || '',
          phone: inst.phone || '',
          location: 'México',
          clues: inst.clues || '',
          oid: inst.oid || '',
          licenciaSanitaria: inst.licenciaSanitaria || '',
          responsableSanitario: inst.responsableSanitario || '',
          cedulaResponsable: inst.cedulaResponsable || '',
          rfc: inst.rfc || '',
          emailContacto: inst.emailContacto || '',
          logoUrl: cleanLogo,
          theme: {
            primary: inst.primaryColor || '#0B1F3A',
            accent: '#8AC30E',
            navy: '#071527',
            bgLight: '#F1F5F9',
            bgDark: '#060e18',
            surfaceLight: '#FFFFFF',
            surfaceDark: '#0B1F3A',
            fontFamily: inst.fontFamily || 'plus-jakarta',
            mode: 'light',
            contrast: 'standard',
          },
        });
        if (inst.updatedAt) newTenant.updatedAt = inst.updatedAt;
        void tenantService.saveTenant(newTenant);
      }
    } finally {
      this.isSyncingWithTenant = false;
    }
  }

  private broadcast(institutions: ClinicalInstitution[], activeId: string): void {
    if (this.isHandlingBroadcast) return;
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
