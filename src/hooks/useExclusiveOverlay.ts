import { useEffect } from 'react';
import { announceExclusiveOverlay } from './useFocusTrap';

/** Evento global: al abrir un overlay, los demás con este hook se cierran. */
export const OVERLAY_OPEN_EVENT = 'mediswift:overlay-open';

const OVERLAY_LABELS: Record<string, string> = {
  'account-menu': 'Menú de cuenta',
  'header-attention': 'Avisos',
  'clinical-formats': 'Formatos clínicos',
  'mobile-more': 'Más módulos',
  'clinical-tools-mobile': 'Herramientas del paciente',
  'command-palette': 'Búsqueda global',
  'patient-row-menu': 'Opciones del paciente',
  'nota-mas-menu': 'Más acciones de nota',
  'nueva-nota-confirm': 'Confirmar nueva nota',
  'accessibility-modal': 'Accesibilidad',
  'hospital-branding-modal': 'Marca del hospital',
  'patients-queue': 'Cola de pacientes',
};

/**
 * Cierra este overlay cuando otro anuncia apertura.
 * Evita capas fantasma / scroll bloqueado por backdrops apilados.
 * Anuncia en la live region exclusiva compartida.
 */
export function useExclusiveOverlay(
  id: string,
  open: boolean,
  onClose: () => void,
): void {
  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent(OVERLAY_OPEN_EVENT, { detail: { id } }));
    const label = OVERLAY_LABELS[id] ?? 'Panel';
    announceExclusiveOverlay(`${label} abierto`);
    const handler = (e: Event) => {
      const other = (e as CustomEvent<{ id?: string }>).detail?.id;
      if (other && other !== id) onClose();
    };
    window.addEventListener(OVERLAY_OPEN_EVENT, handler);
    return () => {
      window.removeEventListener(OVERLAY_OPEN_EVENT, handler);
      announceExclusiveOverlay(`${label} cerrado`);
    };
  }, [open, id, onClose]);
}
