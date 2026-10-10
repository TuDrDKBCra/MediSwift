import type { LucideIcon } from 'lucide-react';
import { NAV_ICONS } from './icons';

export type AppSection =
  | 'inicio'
  | 'urgencias'
  | 'pacientes'
  | 'farmacia'
  | 'compras'
  | 'laboratorio'
  | 'imagenologia'
  | 'agenda'
  | 'reportes'
  | 'aseguradoras'
  | 'comunicacion'
  | 'usuarios'
  | 'apariencia'
  | 'configuracion'
  | 'ceo_console';

/** Módulos del HIS (Apariencia y Configuración se abren desde el menú de usuario). */
export const APP_SECTIONS: { id: AppSection; label: string; icon: LucideIcon; shortLabel?: string }[] = [
  { id: 'inicio', label: 'Inicio', shortLabel: 'Inicio', icon: NAV_ICONS.inicio },
  { id: 'agenda', label: 'Agenda Quirúrgica', shortLabel: 'Agenda', icon: NAV_ICONS.agenda },
  { id: 'urgencias', label: 'Admisión / Triage', shortLabel: 'Admisión', icon: NAV_ICONS.urgencias },
  { id: 'pacientes', label: 'Pacientes', shortLabel: 'Pacientes', icon: NAV_ICONS.pacientes },
  { id: 'farmacia', label: 'Farmacia', shortLabel: 'Farmacia', icon: NAV_ICONS.farmacia },
  { id: 'compras', label: 'Compras y Proveedores', shortLabel: 'Compras', icon: NAV_ICONS.compras },
  { id: 'laboratorio', label: 'Laboratorio', shortLabel: 'Laboratorio', icon: NAV_ICONS.laboratorio },
  { id: 'imagenologia', label: 'Imagenología', shortLabel: 'Imagenología', icon: NAV_ICONS.imagenologia },
  { id: 'aseguradoras', label: 'Seguros', shortLabel: 'Seguros', icon: NAV_ICONS.aseguradoras },
  { id: 'reportes', label: 'Reportes', shortLabel: 'Reportes', icon: NAV_ICONS.reportes },
  { id: 'comunicacion', label: 'Comunicación', shortLabel: 'Chat', icon: NAV_ICONS.comunicacion },
  { id: 'usuarios', label: 'Usuarios', shortLabel: 'Usuarios', icon: NAV_ICONS.usuarios },
  { id: 'ceo_console', label: 'Consola CEO', shortLabel: 'CEO', icon: NAV_ICONS.ceo_console },
];

/**
 * Nombre accesible de un módulo en la barra inferior móvil. WCAG 2.5.3 (Label in Name): debe contener el texto visible
 * (`shortLabel`, p. ej. «Chat»). Si el nombre completo ya lo contiene se usa tal cual; si no, «Chat · Comunicación».
 */
export function sectionAccessibleName(s: { label: string; shortLabel?: string }): string {
  const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const visible = s.shortLabel ?? s.label;
  return norm(s.label).includes(norm(visible)) ? s.label : `${visible} · ${s.label}`;
}

/** Barra principal: un solo menú, sin duplicar Chat / Reportes / Usuarios. */
export const PRIMARY_NAV: AppSection[] = [
  'inicio',
  'agenda',
  'urgencias',
  'pacientes',
  'farmacia',
  'compras',
  'laboratorio',
  'imagenologia',
  'aseguradoras',
];

/** Módulos secundarios: menú de cuenta. */
export const SECONDARY_NAV: AppSection[] = ['comunicacion', 'reportes'];

export const ACCOUNT_SECTIONS: { id: AppSection; label: string; icon: LucideIcon }[] = [
  { id: 'apariencia', label: 'Apariencia', icon: NAV_ICONS.apariencia },
  { id: 'configuracion', label: 'Configuración general', icon: NAV_ICONS.configuracion },
];

const ALL_SECTION_IDS: AppSection[] = [
  ...APP_SECTIONS.map((s) => s.id),
  ...ACCOUNT_SECTIONS.map((s) => s.id),
];

/** Deep link de la app Android: `/?modulo=urgencias` (u otro id de sección). */
export function isAppSection(value: string | null | undefined): value is AppSection {
  return Boolean(value && (ALL_SECTION_IDS as string[]).includes(value));
}
export type SegurosSubTab = 'cobranza' | 'informes' | 'tarifario' | 'plantillas';

export const MODULOS_SEGUROS = [
  { id: 'cobranza', label: 'Cobranza', iconKey: 'finanzas' },
  { id: 'informes', label: 'Informes', iconKey: 'informe' },
  { id: 'tarifario', label: 'Tarifario', iconKey: 'tarifario' },
  { id: 'plantillas', label: 'Plantillas', iconKey: 'informe' },
] as const;
