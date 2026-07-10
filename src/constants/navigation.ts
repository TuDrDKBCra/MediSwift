import type { LucideIcon } from 'lucide-react';
import { NAV_ICONS } from './icons';

export type AppSection =
  | 'urgencias'
  | 'pacientes'
  | 'farmacia'
  | 'reportes'
  | 'aseguradoras'
  | 'usuarios';

export const APP_SECTIONS: { id: AppSection; label: string; icon: LucideIcon; shortLabel?: string }[] = [
  { id: 'urgencias', label: 'Urgencias', shortLabel: 'Urg.', icon: NAV_ICONS.urgencias },
  { id: 'pacientes', label: 'Pacientes', shortLabel: 'Pac.', icon: NAV_ICONS.pacientes },
  { id: 'farmacia', label: 'Farmacia', shortLabel: 'Farm.', icon: NAV_ICONS.farmacia },
  { id: 'aseguradoras', label: 'Aseguradoras', shortLabel: 'Seg.', icon: NAV_ICONS.aseguradoras },
  { id: 'reportes', label: 'Reportes', shortLabel: 'Rep.', icon: NAV_ICONS.reportes },
  { id: 'usuarios', label: 'Usuarios', shortLabel: 'Usr.', icon: NAV_ICONS.usuarios },
];