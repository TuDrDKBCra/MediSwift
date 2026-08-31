import type { LucideIcon } from 'lucide-react';
import { NAV_ICONS } from './icons';

export type AppSection =
  | 'inicio'
  | 'urgencias'
  | 'pacientes'
  | 'farmacia'
  | 'reportes'
  | 'aseguradoras'
  | 'comunicacion'
  | 'usuarios'
  | 'apariencia'
  | 'configuracion';

/** Módulos del HIS (Apariencia y Configuración se abren desde el menú de usuario). */
export const APP_SECTIONS: { id: AppSection; label: string; icon: LucideIcon; shortLabel?: string }[] = [
  { id: 'inicio', label: 'Inicio', shortLabel: 'Inicio', icon: NAV_ICONS.inicio },
  { id: 'urgencias', label: 'Admisión', shortLabel: 'Admisión', icon: NAV_ICONS.urgencias },
  { id: 'pacientes', label: 'Pacientes', shortLabel: 'Pac.', icon: NAV_ICONS.pacientes },
  { id: 'farmacia', label: 'Farmacia', shortLabel: 'Farm.', icon: NAV_ICONS.farmacia },
  { id: 'aseguradoras', label: 'Seguros y Finanzas', shortLabel: 'Seg. y Fin.', icon: NAV_ICONS.aseguradoras },
  { id: 'reportes', label: 'Reportes', shortLabel: 'Rep.', icon: NAV_ICONS.reportes },
  { id: 'comunicacion', label: 'Comunicación', shortLabel: 'Chat', icon: NAV_ICONS.comunicacion },
  { id: 'usuarios', label: 'Usuarios', shortLabel: 'Usr.', icon: NAV_ICONS.usuarios },
];

/** Barra principal: un solo menú, sin duplicar Chat / Reportes / Usuarios. */
export const PRIMARY_NAV: AppSection[] = [
  'inicio',
  'urgencias',
  'pacientes',
  'farmacia',
  'aseguradoras',
];

/** Módulos secundarios: menú de cuenta. */
export const SECONDARY_NAV: AppSection[] = ['comunicacion', 'reportes', 'usuarios'];

export const ACCOUNT_SECTIONS: { id: AppSection; label: string; icon: LucideIcon }[] = [
  { id: 'apariencia', label: 'Apariencia', icon: NAV_ICONS.apariencia },
  { id: 'configuracion', label: 'Configuración general', icon: NAV_ICONS.configuracion },
];