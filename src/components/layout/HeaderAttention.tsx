import { useEffect, useRef, useState } from 'react';
import type { AppSection } from '../../constants/navigation';
import type { ClinicalTabId } from '../../types/auth';
import {
  ATTENTION_DOT_CLASS,
  ATTENTION_PILL_CLASS,
  type AttentionItem,
  type AttentionPriority,
} from '../../constants/attention';
import { Bell } from '../../constants/icons';

interface Props {
  items: AttentionItem[];
  flash: AttentionItem | null;
  onOpenItem: (item: AttentionItem) => void;
  onDismissItem: (item: AttentionItem) => void;
}

export function HeaderAttention({ items, flash, onOpenItem, onDismissItem }: Props) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<AttentionItem | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!flash) return;
    setToast(flash);
    const t = window.setTimeout(() => setToast(null), 7000);
    return () => window.clearTimeout(t);
  }, [flash]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const count = items.length;
  const top = items[0];

  return (
    <div className="relative shrink-0" ref={wrapRef}>
      <button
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

      {toast && !open && (
        <div
          className={`absolute right-0 top-full mt-1 z-50 w-[min(18rem,calc(100vw-2rem))] rounded-lg border px-3 py-2 shadow-xl text-xs font-semibold ${ATTENTION_PILL_CLASS[toast.priority]}`}
          role="status"
          aria-live="polite"
        >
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
        </div>
      )}

      {open && (
        <div
          className="absolute right-0 top-full mt-1 z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-slate-500 bg-slate-900 text-white shadow-2xl overflow-hidden"
          role="dialog"
          aria-label="Avisos de atención"
        >
          <div className="px-3 py-2 border-b border-slate-700 flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-widest font-black text-slate-300">
              Avisos
            </span>
            <span className="text-[10px] text-slate-400">{count ? `${count} pendientes` : 'Al día'}</span>
          </div>
          {count === 0 ? (
            <p className="px-3 py-4 text-xs text-slate-400">No hay avisos pendientes para su rol.</p>
          ) : (
            <ul className="max-h-72 overflow-y-auto py-1">
              {items.map((item) => (
                <li key={item.id} className="border-b border-slate-800 last:border-0">
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2.5 hover:bg-white/5 flex items-start gap-2"
                    onClick={() => {
                      setOpen(false);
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
              className="w-full text-[11px] font-semibold text-slate-300 hover:text-white px-3 py-2 border-t border-slate-700"
              onClick={() => {
                items.forEach(onDismissItem);
                setOpen(false);
              }}
            >
              Marcar avisos como vistos
            </button>
          )}
        </div>
      )}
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
