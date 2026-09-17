import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) =>
      !el.hasAttribute('disabled') &&
      el.getAttribute('aria-hidden') !== 'true' &&
      el.tabIndex !== -1 &&
      (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0),
  );
}

/**
 * Trampa de foco + restauración al cerrar.
 * Pensado para usarse junto a useExclusiveOverlay en menús/diálogos exclusivos.
 */
export function useFocusTrap(
  open: boolean,
  containerRef: RefObject<HTMLElement | null>,
  options?: {
    /** Escape → cerrar (además del trap). */
    onEscape?: () => void;
    /** Elemento a enfocar al abrir; si no, el primer focusable del contenedor. */
    initialFocusRef?: RefObject<HTMLElement | null>;
  },
): void {
  const onEscape = options?.onEscape;
  const initialFocusRef = options?.initialFocusRef;
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    prevFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusInitial = () => {
      const root = containerRef.current;
      if (!root) return;
      const preferred = initialFocusRef?.current;
      if (preferred && root.contains(preferred)) {
        preferred.focus({ preventScroll: true });
        return;
      }
      const items = getFocusable(root);
      (items[0] ?? root).focus({ preventScroll: true });
    };

    // Tras portal/layout (OverlayPortal monta en el siguiente tick)
    let tries = 0;
    let t = 0;
    const tryFocus = () => {
      if (containerRef.current) {
        focusInitial();
        return;
      }
      if (tries++ < 10) {
        t = window.setTimeout(tryFocus, 16);
      }
    };
    t = window.setTimeout(tryFocus, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (onEscape) {
          e.preventDefault();
          e.stopPropagation();
          onEscape();
        }
        return;
      }
      if (e.key !== 'Tab') return;
      const root = containerRef.current;
      if (!root) return;
      const items = getFocusable(root);
      if (items.length === 0) {
        e.preventDefault();
        root.focus({ preventScroll: true });
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (!active || active === first || !root.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !root.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKeyDown, true);
      const prev = prevFocusRef.current;
      if (prev && document.contains(prev)) {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          /* ignore */
        }
      }
      prevFocusRef.current = null;
    };
  }, [open, containerRef, onEscape, initialFocusRef]);
}

/** Región aria-live única para anuncios de overlays exclusivos. */
let liveRegion: HTMLDivElement | null = null;

function ensureLiveRegion(): HTMLDivElement {
  if (liveRegion && document.body.contains(liveRegion)) return liveRegion;
  const el = document.createElement('div');
  el.id = 'mediswift-exclusive-live';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.setAttribute('aria-atomic', 'true');
  el.className = 'sr-only';
  document.body.appendChild(el);
  liveRegion = el;
  return el;
}

/** Anuncia apertura/cierre de overlay exclusivo (una sola live region). */
export function announceExclusiveOverlay(message: string): void {
  if (typeof document === 'undefined') return;
  const el = ensureLiveRegion();
  el.textContent = '';
  // Forzar re-anuncio
  window.setTimeout(() => {
    el.textContent = message;
  }, 30);
}
