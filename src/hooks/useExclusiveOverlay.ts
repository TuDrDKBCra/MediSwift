import { useEffect } from 'react';

/** Evento global: al abrir un overlay, los demás con este hook se cierran. */
export const OVERLAY_OPEN_EVENT = 'mediswift:overlay-open';

/**
 * Cierra este overlay cuando otro anuncia apertura.
 * Evita capas fantasma / scroll bloqueado por backdrops apilados.
 */
export function useExclusiveOverlay(
  id: string,
  open: boolean,
  onClose: () => void,
): void {
  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent(OVERLAY_OPEN_EVENT, { detail: { id } }));
    const handler = (e: Event) => {
      const other = (e as CustomEvent<{ id?: string }>).detail?.id;
      if (other && other !== id) onClose();
    };
    window.addEventListener(OVERLAY_OPEN_EVENT, handler);
    return () => window.removeEventListener(OVERLAY_OPEN_EVENT, handler);
  }, [open, id, onClose]);
}
