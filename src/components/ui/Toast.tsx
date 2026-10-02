import { useState, useCallback, useEffect } from 'react';
import { CheckCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastContainerProps {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}

const TOAST_ICONS = {
  success: CheckCircle,
  error: AlertTriangle,
  info: Info,
  warning: AlertTriangle,
};

const TOAST_STYLES = {
  success: 'bg-emerald-600 text-white border-emerald-700',
  error: 'bg-rose-600 text-white border-rose-700',
  info: 'bg-blue-600 text-white border-blue-700',
  warning: 'bg-amber-500 text-slate-900 border-amber-600',
};

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => {
        const Icon = TOAST_ICONS[toast.type];
        return (
          <div
            key={toast.id}
            role="alert"
            aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl shadow-2xl border max-w-sm animate-in fade-in slide-in-from-bottom-4 duration-300 ${TOAST_STYLES[toast.type]}`}
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden />
            <span className="flex-1 text-sm font-semibold leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="shrink-0 opacity-70 hover:opacity-100 transition p-0.5 rounded"
              aria-label="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

// Hook for easy toast management
export function useToast(autoDismissMs = 4500) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message: string, type: ToastType = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts((prev) => [...prev.slice(-4), { id, type, message }]);
    if (autoDismissMs > 0) {
      setTimeout(() => dismiss(id), autoDismissMs);
    }
    return id;
  }, [autoDismissMs, dismiss]);

  return { toasts, toast, dismiss };
}

// Global singleton for usage outside React (replaces window.alert)
type ToastFn = (message: string, type?: ToastType) => void;
let _globalToast: ToastFn | null = null;

export function registerGlobalToast(fn: ToastFn) {
  _globalToast = fn;
}

/** Drop-in replacement for alert() — use this everywhere instead of alert() */
export function showToast(message: string, type: ToastType = 'info') {
  if (_globalToast) {
    _globalToast(message, type);
  } else {
    // Fallback only if toast system not initialized
    console.warn('[Toast]', type.toUpperCase(), message);
  }
}
