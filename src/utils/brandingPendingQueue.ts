import type { PendingBrandingItem } from '../types/branding';

const DB_NAME = 'mediswift_branding';
const DB_VERSION = 2;
const STORE = 'pending';
const LS_FALLBACK_KEY = 'mediswift_branding_pending_v1';

/** Serializable shape for localStorage (no Blob). */
type PendingLsItem = Omit<PendingBrandingItem, 'blob'> & { dataUrl: string };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

function lsLoad(): PendingBrandingItem[] {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingLsItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((p) => ({ ...p, blob: undefined }));
  } catch {
    return [];
  }
}

function lsSave(items: PendingLsItem[]): void {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(items));
  } catch {
    /* quota */
  }
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/** Ensure item has blob (IDB) and dataUrl (LS fallback). */
export async function normalizePendingItem(item: PendingBrandingItem): Promise<PendingBrandingItem> {
  let { blob, dataUrl } = item;
  if (!blob && dataUrl) {
    blob = await dataUrlToBlob(dataUrl);
  }
  if (!dataUrl && blob) {
    dataUrl = await blobToDataUrl(blob);
  }
  if (!blob && !dataUrl) {
    throw new Error('El pendiente requiere blob o dataUrl para vista previa.');
  }
  return { ...item, blob, dataUrl };
}

/**
 * Preview URL for a queued item: object URL from IndexedDB blob when present,
 * otherwise the stored data URL (localStorage fallback). Caller must revoke
 * blob: URLs when the asset leaves the UI.
 */
export function previewUrlFromPending(item: PendingBrandingItem): string {
  if (item.blob) return URL.createObjectURL(item.blob);
  if (item.dataUrl) return item.dataUrl;
  return '';
}

export async function listPendingBranding(): Promise<PendingBrandingItem[]> {
  try {
    const db = await openDb();
    const rows = await new Promise<PendingBrandingItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve((req.result as PendingBrandingItem[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    // Heal legacy rows that only have dataUrl (or rare blob-only)
    const healed: PendingBrandingItem[] = [];
    for (const row of rows) {
      try {
        healed.push(await normalizePendingItem(row));
      } catch {
        /* skip corrupt */
      }
    }
    return healed;
  } catch {
    return lsLoad();
  }
}

export async function putPendingBranding(item: PendingBrandingItem): Promise<void> {
  const normalized = await normalizePendingItem(item);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      // Prefer blob in IDB; keep dataUrl as backup for heal/export
      tx.objectStore(STORE).put(normalized);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    if (!normalized.dataUrl) {
      throw new Error('No se pudo guardar el pendiente (sin dataUrl para localStorage).');
    }
    const list = lsLoad()
      .filter((x) => x.id !== normalized.id)
      .map((x) => {
        const { blob: _b, ...rest } = x;
        return rest as PendingLsItem;
      });
    const { blob: _omit, ...serializable } = normalized;
    list.push({ ...serializable, dataUrl: normalized.dataUrl });
    lsSave(list);
  }
}

export async function removePendingBranding(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    lsSave(
      lsLoad()
        .filter((x) => x.id !== id)
        .map((x) => {
          const { blob: _b, ...rest } = x;
          return { ...rest, dataUrl: rest.dataUrl || '' } as PendingLsItem;
        })
        .filter((x) => x.dataUrl),
    );
  }
}

export async function clearPendingBranding(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    lsSave([]);
  }
}
