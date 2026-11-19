/**
 * Hook de Guardado Automático de Borradores Clínicos (NOM-004 / NOM-024)
 * Persiste borradores locales en localStorage e IndexedDB usando exclusivamente
 * `createTenantStorage(institutionId)` y la clave canónica `swift_doc_draft:${institutionId}:${patientId}:${docId}`.
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  createTenantStorage,
  getDraftStorageKey,
  normalizeInstitutionId,
  type TenantDraftEnvelope,
} from '../services/tenantStorage';

export type AutoSaveStatus = 'idle' | 'saving' | 'saved' | 'offline_cached' | 'error';

export interface UseAutoSaveDraftOptions<T> {
  institutionId?: string;
  patientId?: string;
  docId?: string;
  key?: string; // Fallback para compatibilidad con llamadas existentes
  data: T;
  debounceMs?: number;
  onSyncOnline?: (data: T) => Promise<void>;
  enabled?: boolean;
}

export interface StoredDraftResult<T> {
  data: T;
  updatedAt: number;
}

export function useAutoSaveDraft<T>({
  institutionId,
  patientId,
  docId,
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

  const effectiveInstId = useMemo(
    () => normalizeInstitutionId(institutionId || 'mediswift-flagship'),
    [institutionId],
  );

  const tenantStorage = useMemo(
    () => createTenantStorage(effectiveInstId),
    [effectiveInstId],
  );

  // Resuelve la clave canónica según instrucción estricta:
  // `swift_doc_draft:${institutionId}:${patientId}:${docId}`
  const storageKey = useMemo(() => {
    if (patientId && docId) {
      return getDraftStorageKey(effectiveInstId, patientId, docId);
    }
    if (key) {
      return key.startsWith('swift_doc_draft:') ? key : `swift_doc_draft:${effectiveInstId}:${key}`;
    }
    return `swift_doc_draft:${effectiveInstId}:anonymous:default`;
  }, [effectiveInstId, patientId, docId, key]);

  // Monitor de conectividad de red y sincronización automática al recuperar conexión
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

  // Guardado automático particionado en localStorage + IndexedDB vía tenantStorage con debounce
  useEffect(() => {
    if (!enabled || !storageKey) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      try {
        setStatus('saving');
        const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
        const payload: TenantDraftEnvelope<T> = {
          data: dataRef.current,
          updatedAt: Date.now(),
          institutionId: effectiveInstId,
          patientId: patientId || '',
          docId: docId || '',
        };

        // Persistencia atómica en localStorage particionado
        tenantStorage.setJSON(storageKey, payload);

        // Respaldo asíncrono en IndexedDB particionado
        void tenantStorage.idbSet(storageKey, payload);

        setLastSavedAt(new Date());
        setStatus(online ? 'saved' : 'offline_cached');
      } catch (err) {
        console.warn('[AutoSaveDraft] Error guardando borrador en tenantStorage:', err);
        setStatus('error');
      }
    }, debounceMs);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [data, enabled, storageKey, debounceMs, tenantStorage, effectiveInstId, patientId, docId]);

  // Recuperación síncrona desde localStorage de la institución activa
  const getStoredDraft = useCallback((): StoredDraftResult<T> | null => {
    try {
      const envelope = tenantStorage.getJSON<TenantDraftEnvelope<T>>(storageKey);
      if (envelope && envelope.data && typeof envelope.updatedAt === 'number') {
        return { data: envelope.data, updatedAt: envelope.updatedAt };
      }
      return null;
    } catch {
      return null;
    }
  }, [tenantStorage, storageKey]);

  // Recuperación asíncrona con respaldo en IndexedDB particionado
  const getStoredDraftAsync = useCallback(async (): Promise<StoredDraftResult<T> | null> => {
    const local = getStoredDraft();
    const idbEnvelope = await tenantStorage.idbGet<TenantDraftEnvelope<T>>(storageKey);

    if (idbEnvelope && idbEnvelope.data && typeof idbEnvelope.updatedAt === 'number') {
      const idbResult: StoredDraftResult<T> = {
        data: idbEnvelope.data,
        updatedAt: idbEnvelope.updatedAt,
      };
      if (local) {
        return idbResult.updatedAt >= local.updatedAt ? idbResult : local;
      }
      return idbResult;
    }

    return local;
  }, [getStoredDraft, tenantStorage, storageKey]);

  // Limpieza del borrador cuando el documento es sellado o cerrado
  const clearDraft = useCallback(() => {
    tenantStorage.removeItem(storageKey);
    void tenantStorage.idbRemove(storageKey);
    setStatus('idle');
  }, [tenantStorage, storageKey]);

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
