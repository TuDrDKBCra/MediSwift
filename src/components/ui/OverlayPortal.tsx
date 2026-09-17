import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  children: ReactNode;
  /** Si false, no monta el portal. */
  open?: boolean;
}

/**
 * Renderiza hijos en document.body para escapar overflow:hidden del shell
 * (header, rails, drawers) y apilar overlays sin recorte.
 */
export function OverlayPortal({ children, open = true }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!open || !mounted || typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}
