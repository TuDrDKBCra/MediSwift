import { useState, useEffect, useRef, useCallback } from 'react';

export type AutoSaveStatus = 'idle' | 'saving' | 'saved' | 'offline_cached' | 'error';

interface UseAutoSaveDraftOptions<T> {
  key: string;
  data: T;
  debounceMs?: number;
  onSyncOnline?: (data: T) => Promise<void>;
  enabled?: boolean;
}

const IDB_NAME = 'mediswift_offline_db';
const IDB_STORE = 'clinical_drafts';
const IDB_VERSION = 1;

function openOfflineIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveDraftToIdb<T>(key: string, payload: { data: T; updatedAt: number; isOnline: boolean }): Promise<void> {
  const db = await openOfflineIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ key, ...payload });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readDraftFromIdb<T>(key: string): Promise<{ data: T; updatedAt: number } | null> {
  const db = await openOfflineIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const res = req.result;
        if (res && res.data && typeof res.updatedAt === 'number') {
          resolve({ data: res.data as T, updatedAt: res.updatedAt });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function removeDraftFromIdb(key: string): Promise<void> {
  const db = await openOfflineIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function useAutoSaveDraft<T>({
  key,
  data,
  debounceMs = 1200,
  onSyncOnline,
  enabled = true,
}: UseAutoSaveDraftOptions<T>) {
  const [status, setStatus] = useState<AutoSaveStatus>('idle');
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dataRef = useRef<T>(data);
  dataRef.current = data;

  const storageKey = `mediswift_draft_${key}`;

  // Monitor de conectividad de red y sincronización automática con Firestore al recuperar conexión
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (onSyncOnline) {
        void (async () => {
          try {
            setStatus('saving');
            await onSyncOnline(dataRef.current);
            setStatus('saved');
            setLastSavedAt(new Date());
          } catch (err) {
            console.warn('[AutoSaveDraft] Error sincronizando a Firestore al reconectar:', err);
            setStatus('offline_cached');
          }
        })();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setStatus('offline_cached');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [onSyncOnline]);

  // Guardado automático local en localStorage + IndexedDB con debounce
  useEffect(() => {
    if (!enabled || !key) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      try {
        setStatus('saving');
        const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
        const payload = {
          data: dataRef.current,
          updatedAt: Date.now(),
          isOnline: online,
        };
        try {
          localStorage.setItem(storageKey, JSON.stringify(payload));
        } catch {
          /* Cuota excedida en localStorage; IndexedDB respalda el payload completo */
        }
        void saveDraftToIdb(storageKey, payload);
        setLastSavedAt(new Date());
        setStatus(online ? 'saved' : 'offline_cached');
      } catch (err) {
        console.warn('[AutoSaveDraft] Error guardando borrador local:', err);
        setStatus('error');
      }
    }, debounceMs);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [data, enabled, key, storageKey, debounceMs]);

  // Recuperación síncrona desde localStorage
  const getStoredDraft = useCallback((): { data: T; updatedAt: number } | null => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, [storageKey]);

  // Recuperación asíncrona con respaldo IndexedDB
  const getStoredDraftAsync = useCallback(async (): Promise<{ data: T; updatedAt: number } | null> => {
    const local = getStoredDraft();
    const idb = await readDraftFromIdb<T>(storageKey);
    if (local && idb) {
      return idb.updatedAt >= local.updatedAt ? idb : local;
    }
    return idb || local;
  }, [getStoredDraft, storageKey]);

  // Limpieza del borrador cuando el documento es cerrado
  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    void removeDraftFromIdb(storageKey);
    setStatus('idle');
  }, [storageKey]);

  // Forzar sincronización remota inmediata
  const syncNow = useCallback(async () => {
    if (!onSyncOnline) return;
    try {
      setStatus('saving');
      await onSyncOnline(dataRef.current);
      setStatus('saved');
      setLastSavedAt(new Date());
    } catch (err) {
      console.warn('[AutoSaveDraft] Fallo en syncNow manual:', err);
      setStatus(typeof navigator !== 'undefined' && navigator.onLine ? 'error' : 'offline_cached');
    }
  }, [onSyncOnline]);

  return {
    status,
    isOnline,
    lastSavedAt,
    getStoredDraft,
    getStoredDraftAsync,
    clearDraft,
    syncNow,
  };
}
