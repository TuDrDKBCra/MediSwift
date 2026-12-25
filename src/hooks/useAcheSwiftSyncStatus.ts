import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import {
  deriveSyncUiStatus,
  normalizeSyncInstitutionId,
  type SyncMetricsSummary,
  type SyncOutboxRecord,
  type SyncUiStatus,
} from '../services/acheSwiftSyncEngine';
import { requestAuthorizedSyncRetry } from '../services/acheSwiftOutboxService';

export interface UseAcheSwiftSyncStatusResult extends SyncUiStatus {
  failedOps: SyncOutboxRecord[];
  isRetrying: boolean;
  retryError: string | null;
  retryAll: () => Promise<void>;
  retryOp: (opId: string) => Promise<void>;
}

interface ScopedSyncState {
  tenantId: string;
  ops: SyncOutboxRecord[];
  metrics: SyncMetricsSummary | null;
  retryError: string | null;
}

const INITIAL_STATUS: SyncUiStatus = {
  status: 'synced',
  pendingCount: 0,
  retryingCount: 0,
  deadLetterCount: 0,
  deliveredCount: 0,
  lastDeliveredAtMs: null,
  lastErrorCode: null,
};

export function useAcheSwiftSyncStatus(
  enabled: boolean,
  activeTenantId: string,
): UseAcheSwiftSyncStatusResult {
  const currentInstId = normalizeSyncInstitutionId(activeTenantId);
  const [scopedState, setScopedState] = useState<ScopedSyncState>({
    tenantId: '',
    ops: [],
    metrics: null,
    retryError: null,
  });
  const [isRetrying, setIsRetrying] = useState(false);
  const [clockTick, setClockTick] = useState(() => Date.now());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled || !currentInstId) {
      return;
    }

    let disposed = false;
    let unsubOutbox: (() => void) | null = null;
    let unsubMetrics: (() => void) | null = null;

    try {
      const db = tenantDatabaseBridge.getFirestoreForTenant(currentInstId);

      const outboxQuery = query(
        collection(db, `institutions/${currentInstId}/sync_outbox`),
        orderBy('updatedAtMs', 'desc'),
        limit(40),
      );

      unsubOutbox = onSnapshot(
        outboxQuery,
        (snap) => {
          if (disposed) return;
          const nextOps = snap.docs.map((d) => ({
            ...(d.data() as Omit<SyncOutboxRecord, 'id'>),
            id: d.id,
          }));
          setScopedState((prev) => ({
            tenantId: currentInstId,
            ops: nextOps,
            metrics: prev.tenantId === currentInstId ? prev.metrics : null,
            retryError: null,
          }));
        },
        (err) => {
          if (!disposed) {
            console.warn('[useAcheSwiftSyncStatus] outbox listener:', err);
            setScopedState((prev) => ({
              tenantId: currentInstId,
              ops: [],
              metrics: prev.tenantId === currentInstId ? prev.metrics : null,
              retryError: null,
            }));
          }
        },
      );

      unsubMetrics = onSnapshot(
        doc(db, `institutions/${currentInstId}/sync_metrics/summary`),
        (snap) => {
          if (disposed) return;
          const nextMetrics = snap.exists() ? (snap.data() as SyncMetricsSummary) : null;
          setScopedState((prev) => ({
            tenantId: currentInstId,
            ops: prev.tenantId === currentInstId ? prev.ops : [],
            metrics: nextMetrics,
            retryError: prev.tenantId === currentInstId ? prev.retryError : null,
          }));
        },
        (err) => {
          if (!disposed) {
            console.warn('[useAcheSwiftSyncStatus] metrics listener:', err);
          }
        },
      );
    } catch (err) {
      console.warn('[useAcheSwiftSyncStatus] setup error:', err);
    }

    return () => {
      disposed = true;
      unsubOutbox?.();
      unsubMetrics?.();
    };
  }, [enabled, currentInstId]);

  const runRetry = useCallback(
    async (opId?: string) => {
      if (!enabled || !currentInstId || isRetrying) return;
      setIsRetrying(true);
      setScopedState((prev) => ({
        tenantId: currentInstId,
        ops: prev.tenantId === currentInstId ? prev.ops : [],
        metrics: prev.tenantId === currentInstId ? prev.metrics : null,
        retryError: null,
      }));
      try {
        await requestAuthorizedSyncRetry(currentInstId, opId);
      } catch (err) {
        if (mountedRef.current) {
          const message =
            err instanceof Error ? err.message : 'No se pudo reintentar la sincronización.';
          setScopedState((prev) => ({
            tenantId: currentInstId,
            ops: prev.tenantId === currentInstId ? prev.ops : [],
            metrics: prev.tenantId === currentInstId ? prev.metrics : null,
            retryError: message,
          }));
        }
      } finally {
        if (mountedRef.current) {
          setIsRetrying(false);
        }
      }
    },
    [enabled, currentInstId, isRetrying],
  );

  const retryAll = useCallback(() => runRetry(undefined), [runRetry]);
  const retryOp = useCallback((opId: string) => runRetry(opId), [runRetry]);

  const activeMatch = enabled && Boolean(currentInstId) && scopedState.tenantId === currentInstId;
  const ops = activeMatch ? scopedState.ops : [];
  const metrics = activeMatch ? scopedState.metrics : null;
  const retryError = activeMatch ? scopedState.retryError : null;

  const derived = enabled ? deriveSyncUiStatus(ops, metrics, clockTick) : INITIAL_STATUS;

  useEffect(() => {
    if (!enabled || derived.status !== 'pending') return;
    const timer = window.setInterval(() => {
      setClockTick(Date.now());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [enabled, derived.status]);

  const failedOps = activeMatch
    ? ops.filter((o) => o.status === 'dead_letter' || o.status === 'retrying')
    : [];

  return {
    ...derived,
    failedOps,
    isRetrying,
    retryError,
    retryAll,
    retryOp,
  };
}
