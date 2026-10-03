/**
 * Accesos directos a subpestañas de Seguros para móvil (menú «Más») y búsqueda global.
 * No concede acceso nuevo: exige la sección `aseguradoras` (permisos por rol / overlay del administrador)
 * y la misma regla de subpestaña que usa el sidebar (`isSegurosSubTabAllowed`).
 */
import type { AppSection } from '../constants/navigation';
import { isSegurosSubTabAllowed, type SegurosSubTabId } from '../engine/insurance/access';

export type SegurosShortcutTab = Extract<SegurosSubTabId, 'informes' | 'plantillas'>;

export interface SegurosShortcut {
  tab: SegurosShortcutTab;
  label: string;
  hint: string;
  /** Texto para lector de pantalla / búsqueda. */
  ariaLabel: string;
  keywords: string;
}

const SHORTCUTS: readonly SegurosShortcut[] = [
  {
    tab: 'informes',
    label: 'Seguros · Informes',
    hint: 'Informe médico de aseguradora',
    ariaLabel: 'Ir a Seguros, pestaña Informes',
    keywords: 'seguros informes informe aseguradora siniestro pdf quálitas qualitas chubb',
  },
  {
    tab: 'plantillas',
    label: 'Seguros · Plantillas',
    hint: 'Plantillas de aseguradoras',
    ariaLabel: 'Ir a Seguros, pestaña Plantillas de aseguradoras',
    keywords: 'seguros plantillas formatos mapeo aseguradoras motor',
  },
];

export function segurosShortcutsFor(
  allowedSections: readonly AppSection[] | undefined,
  role: string | undefined | null,
): SegurosShortcut[] {
  if (!allowedSections?.includes('aseguradoras')) return [];
  return SHORTCUTS.filter((s) => isSegurosSubTabAllowed(role, s.tab));
}
