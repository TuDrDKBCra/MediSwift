import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { OverlayPortal } from '../ui/OverlayPortal';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { UseAcheSwiftSyncStatusResult } from '../../hooks/useAcheSwiftSyncStatus';

interface Props {
  syncStatus: UseAcheSwiftSyncStatusResult;
  canRetry: boolean;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-sky-300';

export function AcheSwiftSyncStatusPill({ syncStatus, canRetry }: Props) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; right: number }>({ top: 56, right: 8 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useExclusiveOverlay('header-sync-status', open, close);
  useFocusTrap(open, panelRef, { onEscape: close });

  const updateCoords = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const panelWidth = Math.min(300, Math.max(0, window.innerWidth - 16));
    const rawRight = window.innerWidth - rect.right;
    const right = Math.min(Math.max(8, rawRight), Math.max(8, window.innerWidth - panelWidth - 8));
    setCoords({ top: rect.bottom + 6, right });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
  }, [open, updateCoords]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);
    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [open, updateCoords]);

  const activeBacklog =
    syncStatus.pendingCount + syncStatus.retryingCount + syncStatus.deadLetterCount;

  const isError = syncStatus.status === 'error';
  const isPending = syncStatus.status === 'pending';

  const pillClasses = isError
    ? 'bg-red-500/15 border-red-600/35 text-red-800 hover:bg-red-500/20 dark:bg-red-500/20 dark:border-red-400/45 dark:text-red-200'
    : isPending
      ? 'bg-amber-500/15 border-amber-600/35 text-amber-900 hover:bg-amber-500/20 dark:bg-amber-500/20 dark:border-amber-400/45 dark:text-amber-200'
      : 'bg-emerald-500/10 border-emerald-600/30 text-emerald-800 hover:bg-emerald-500/15 dark:bg-emerald-500/15 dark:border-emerald-400/35 dark:text-emerald-200';

  const label = isError
    ? `Error sync (${syncStatus.deadLetterCount + syncStatus.retryingCount})`
    : isPending
      ? `Pendiente (${syncStatus.pendingCount})`
      : 'Sincronizado';

  return (
    <div className="relative hidden xl:flex items-center shrink-0">
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-2.5 h-9 rounded-full text-xs font-medium border transition cursor-pointer ${pillClasses} ${FOCUS_RING}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Estado de sincronización AcheSwift"
      >
        {isError ? (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : isPending ? (
          <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="whitespace-nowrap">{label}</span>
      </button>

      <OverlayPortal open={open}>
        <button
          type="button"
          className="fixed inset-0 z-[110] bg-transparent"
          aria-label="Cerrar panel de sincronización"
          onClick={close}
        />
        <div
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-label="Métricas de sincronización AcheSwift"
          style={{ top: coords.top, right: coords.right }}
          className="fixed z-[120] w-[min(19rem,calc(100vw-1rem))] rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] shadow-2xl p-3.5 text-xs space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--ms-text)]">Sincronización AcheSwift</span>
            <span className="text-[11px] text-[var(--ms-muted)]">{label}</span>
          </div>

          <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-[var(--ms-surface-alt)] border border-[var(--ms-border)]">
            <div>
              <p className="text-[10px] text-[var(--ms-muted)]">Entregados</p>
              <p className="font-semibold text-[var(--ms-text)]">{syncStatus.deliveredCount}</p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--ms-muted)]">Pendientes</p>
              <p className="font-semibold text-[var(--ms-text)]">{syncStatus.pendingCount}</p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--ms-muted)]">En reintento</p>
              <p className="font-semibold text-[var(--ms-text)]">{syncStatus.retryingCount}</p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--ms-muted)]">Cola de revisión</p>
              <p className="font-semibold text-[var(--ms-text)]">{syncStatus.deadLetterCount}</p>
            </div>
          </div>

          {syncStatus.lastDeliveredAtMs && (
            <p className="text-[11px] text-[var(--ms-muted)]">
              Última entrega: {new Date(syncStatus.lastDeliveredAtMs).toLocaleTimeString('es-MX')}
            </p>
          )}

          {syncStatus.lastErrorCode && (
            <p className="text-[11px] text-red-700 dark:text-red-300 bg-red-500/10 border border-red-500/25 rounded-lg px-2 py-1">
              Último código: {syncStatus.lastErrorCode}
            </p>
          )}

          {syncStatus.retryError && (
            <p className="text-[11px] text-red-700 dark:text-red-300">{syncStatus.retryError}</p>
          )}

          {canRetry && activeBacklog > 0 && (
            <button
              type="button"
              disabled={syncStatus.isRetrying}
              onClick={() => void syncStatus.retryAll()}
              className={`w-full py-2 px-3 min-h-[38px] rounded-xl font-medium border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${FOCUS_RING}`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${syncStatus.isRetrying ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{syncStatus.isRetrying ? 'Reintentando...' : 'Reintentar ahora'}</span>
            </button>
          )}
        </div>
      </OverlayPortal>
    </div>
  );
}
