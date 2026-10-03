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
  /** Texto visible. Es también el nombre accesible (WCAG 2.5.3: el nombre contiene el texto visible). */
  label: string;
  /** Descripción visible; va en aria-describedby, no en el nombre. */
  hint: string;
  keywords: string;
}

const SHORTCUTS: readonly SegurosShortcut[] = [
  {
    tab: 'informes',
    label: 'Seguros · Informes',
    hint: 'Informe médico de aseguradora',
    keywords: 'seguros informes informe aseguradora siniestro pdf quálitas qualitas chubb',
  },
  {
    tab: 'plantillas',
    label: 'Seguros · Plantillas',
    hint: 'Plantillas de aseguradoras',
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
