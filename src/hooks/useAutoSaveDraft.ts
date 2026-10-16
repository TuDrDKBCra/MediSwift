import { useState, useEffect, useRef, useCallback } from 'react';

export type AutoSaveStatus = 'idle' | 'saving' | 'saved' | 'offline_cached' | 'error';

interface UseAutoSaveDraftOptions<T> {
  key: string;
  data: T;
  debounceMs?: number;
  onSyncOnline?: (data: T) => Promise<void>;
  enabled?: boolean;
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

  // Monitor de conectividad de red
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Al recuperar conexión a internet, sincronizar borrador acumulado a Firestore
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

  // Guardado automático local en localStorage con debounce
  useEffect(() => {
    if (!enabled || !key) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      try {
        setStatus('saving');
        const serialized = JSON.stringify({
          data: dataRef.current,
          updatedAt: Date.now(),
          isOnline: navigator.onLine,
        });
        localStorage.setItem(storageKey, serialized);
        setLastSavedAt(new Date());
        setStatus(navigator.onLine ? 'saved' : 'offline_cached');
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

  // Recuperación manual del borrador
  const getStoredDraft = useCallback((): { data: T; updatedAt: number } | null => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, [storageKey]);

  // Limpieza del borrador cuando el documento es guardado definitivamente en el servidor
  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
      setStatus('idle');
    } catch {}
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
      setStatus(navigator.onLine ? 'error' : 'offline_cached');
    }
  }, [onSyncOnline]);

  return {
    status,
    isOnline,
    lastSavedAt,
    getStoredDraft,
    clearDraft,
    syncNow,
  };
}
