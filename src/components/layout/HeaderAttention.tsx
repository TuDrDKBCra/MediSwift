import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AppSection } from '../../constants/navigation';
import type { ClinicalTabId } from '../../types/auth';
import {
  ATTENTION_DOT_CLASS,
  ATTENTION_PILL_CLASS,
  type AttentionItem,
  type AttentionPriority,
} from '../../constants/attention';
import { Bell } from '../../constants/icons';
import { OverlayPortal } from '../ui/OverlayPortal';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface Props {
  items: AttentionItem[];
  flash: AttentionItem | null;
  onOpenItem: (item: AttentionItem) => void;
  onDismissItem: (item: AttentionItem) => void;
}

export function HeaderAttention({ items, flash, onOpenItem, onDismissItem }: Props) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<AttentionItem | null>(null);
  const [coords, setCoords] = useState<{ top: number; right: number }>({ top: 0, right: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useExclusiveOverlay('header-attention', open, close);
  useFocusTrap(open, panelRef, { onEscape: close });

  const updateCoords = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setCoords({
      top: Math.min(r.bottom + 4, window.innerHeight - 8),
      right: Math.max(8, window.innerWidth - r.right),
    });
  }, []);

  useEffect(() => {
    if (!flash) return;
    setToast(flash);
    const t = window.setTimeout(() => setToast(null), 7000);
    return () => window.clearTimeout(t);
  }, [flash]);

  useLayoutEffect(() => {
    if (!open && !toast) return;
    updateCoords();
  }, [open, toast, updateCoords]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => updateCoords();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open, updateCoords]);

  const count = items.length;
  const top = items[0];

  return (
    <div className="relative shrink-0">
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-lg hover:bg-white/10 min-h-[44px] min-w-[44px] flex items-center justify-center border border-white/20"
        aria-label={count ? `${count} avisos pendientes` : 'Avisos'}
        aria-expanded={open}
        title={count ? `${count} aviso(s) de atención` : 'Sin avisos pendientes'}
      >
        <Bell className="w-5 h-5 text-white" strokeWidth={2} aria-hidden />
        {top ? (
          <span
            className={`absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-mdc-navy ${ATTENTION_DOT_CLASS[top.priority]}`}
            aria-hidden
          />
        ) : null}
      </button>

      <OverlayPortal open={Boolean(toast && !open)}>
        <div
          className={`fixed z-[65] w-[min(18rem,calc(100vw-2rem))] rounded-lg border px-3 py-2 shadow-xl text-xs font-semibold ${toast ? ATTENTION_PILL_CLASS[toast.priority] : ''}`}
          style={{ top: coords.top, right: coords.right }}
          role="status"
          aria-live="polite"
        >
          {toast && (
            <button
              type="button"
              className="text-left w-full"
              onClick={() => {
                setToast(null);
                onOpenItem(toast);
              }}
            >
              <span className="block font-black uppercase tracking-wide text-[10px] opacity-90">
                {toast.title}
              </span>
              <span className="block mt-0.5 leading-snug">{toast.message}</span>
            </button>
          )}
        </div>
      </OverlayPortal>

      <OverlayPortal open={open}>
        <button
          type="button"
          className="fixed inset-0 z-[60] bg-transparent"
          aria-label="Cerrar avisos"
          onClick={close}
        />
        <div
          ref={panelRef}
          tabIndex={-1}
          className="fixed z-[70] w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-slate-500 bg-slate-900 text-white shadow-2xl overflow-hidden max-h-[min(80vh,28rem)] flex flex-col"
          style={{ top: coords.top, right: coords.right }}
          role="dialog"
          aria-modal="true"
          aria-label="Avisos de atención"
        >
          <div className="px-3 py-2 border-b border-slate-700 flex items-center justify-between shrink-0">
            <span className="text-[10px] uppercase tracking-widest font-black text-slate-300">
              Avisos
            </span>
            <span className="text-[10px] text-slate-400">{count ? `${count} pendientes` : 'Al día'}</span>
          </div>
          {count === 0 ? (
            <p className="px-3 py-4 text-xs text-slate-400">No hay avisos pendientes para su rol.</p>
          ) : (
            <ul className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-1">
              {items.map((item) => (
                <li key={item.id} className="border-b border-slate-800 last:border-0">
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2.5 hover:bg-white/5 flex items-start gap-2"
                    onClick={() => {
                      close();
                      onOpenItem(item);
                    }}
                  >
                    <span
                      className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${ATTENTION_DOT_CLASS[item.priority]}`}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-white">{item.title}</span>
                      <span className="block text-[11px] text-slate-300 leading-snug mt-0.5">
                        {item.message}
                      </span>
                    </span>
                    {item.count && item.count > 1 ? (
                      <span className="text-[10px] font-black bg-white/10 rounded-full px-1.5 py-0.5">
                        {item.count > 9 ? '9+' : item.count}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {count > 0 && (
            <button
              type="button"
              className="w-full text-[11px] font-semibold text-slate-300 hover:text-white px-3 py-2 border-t border-slate-700 shrink-0"
              onClick={() => {
                items.forEach(onDismissItem);
                close();
              }}
            >
              Marcar avisos como vistos
            </button>
          )}
        </div>
      </OverlayPortal>
    </div>
  );
}

export function AttentionDot({
  priority,
  className = '',
}: {
  priority: AttentionPriority | null | undefined;
  className?: string;
}) {
  if (!priority) return null;
  return (
    <span
      className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-mdc-navy ${ATTENTION_DOT_CLASS[priority]} ${className}`}
      aria-hidden
    />
  );
}

export type AttentionNavigateTarget = {
  section?: AppSection;
  clinicalTab?: ClinicalTabId;
};
