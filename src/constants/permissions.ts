import type { AppSection } from './navigation';
import type { AppAction, ClinicalTabId, UserRole } from '../types/auth';

export const ROLE_LABELS: Record<UserRole, string> = {
  recepcionista: 'Recepcionista',
  coordinadora_seguros: 'Coordinadora de seguros',
  medico: 'Médico de urgencias',
  farmacia: 'Farmacia',
  enfermeria: 'Enfermería',
  director: 'Director del hospital',
  administradora: 'Administradora',
  cirujano: 'Cirujano',
  especialista: 'Especialista',
};

type TabAccess = 'read' | 'write';

interface RoleConfig {
  sections: AppSection[];
  tabs: Partial<Record<ClinicalTabId, TabAccess>>;
  actions: AppAction[];
}

const ALL_SECTIONS: AppSection[] = ['urgencias', 'pacientes', 'farmacia', 'aseguradoras', 'reportes', 'usuarios'];

const ROLE_CONFIG: Record<UserRole, RoleConfig> = {
  recepcionista: {
    sections: ['urgencias', 'pacientes'],
    tabs: {},
    actions: ['createPatient', 'changeStatus'],
  },
  enfermeria: {
    sections: ['urgencias', 'pacientes'],
    tabs: { signos: 'write', solicitudes: 'write' },
    actions: ['changeStatus', 'saveClinical'],
  },
  medico: {
    sections: ['urgencias', 'pacientes', 'reportes'],
    tabs: {
      signos: 'write',
      nota: 'write',
      solicitudes: 'write',
      receta: 'write',
      nom004: 'read',
    },
    actions: ['changeStatus', 'saveClinical'],
  },
  cirujano: {
    sections: ['urgencias', 'pacientes'],
    tabs: {
      signos: 'read',
      nota: 'write',
      solicitudes: 'write',
      nom004: 'read',
    },
    actions: ['saveClinical'],
  },
  especialista: {
    sections: ['urgencias', 'pacientes'],
    tabs: {
      signos: 'read',
      nota: 'write',
      solicitudes: 'write',
      nom004: 'read',
    },
    actions: ['saveClinical'],
  },
  farmacia: {
    sections: ['farmacia', 'urgencias'],
    tabs: { receta: 'read' },
    actions: ['managePharmacy'],
  },
  coordinadora_seguros: {
    sections: ['aseguradoras', 'pacientes', 'urgencias'],
    tabs: { finanzas: 'write', aseguradoras: 'write', nom004: 'read' },
    actions: ['changeStatus', 'saveClinical'],
  },
  administradora: {
    sections: ALL_SECTIONS,
    tabs: {
      signos: 'read',
      nota: 'read',
      solicitudes: 'read',
      receta: 'read',
      finanzas: 'write',
      nom004: 'read',
      aseguradoras: 'read',
    },
    actions: ['createPatient', 'deletePatient', 'changeStatus', 'managePharmacy', 'manageUsers'],
  },
  director: {
    sections: ALL_SECTIONS.filter((s) => s !== 'usuarios'),
    tabs: {
      signos: 'read',
      nota: 'read',
      solicitudes: 'read',
      receta: 'read',
      finanzas: 'read',
      nom004: 'read',
      aseguradoras: 'read',
    },
    actions: [],
  },
};

export function getAllowedSections(role: UserRole): AppSection[] {
  return ROLE_CONFIG[role].sections;
}

export function getAllowedTabs(role: UserRole): ClinicalTabId[] {
  return Object.keys(ROLE_CONFIG[role].tabs) as ClinicalTabId[];
}

export function canAccessSection(role: UserRole, section: AppSection): boolean {
  return ROLE_CONFIG[role].sections.includes(section);
}

export function canAccessTab(role: UserRole, tab: ClinicalTabId): boolean {
  return tab in ROLE_CONFIG[role].tabs;
}

export function canWriteTab(role: UserRole, tab: ClinicalTabId): boolean {
  return ROLE_CONFIG[role].tabs[tab] === 'write';
}

export function canPerform(role: UserRole, action: AppAction): boolean {
  return ROLE_CONFIG[role].actions.includes(action);
}

export function getDefaultSection(role: UserRole): AppSection {
  return ROLE_CONFIG[role].sections[0] ?? 'urgencias';
}

export function getDefaultTab(role: UserRole): ClinicalTabId | null {
  const tabs = getAllowedTabs(role);
  return tabs[0] ?? null;
}

export function isReadOnlyRole(role: UserRole): boolean {
  return role === 'director';
}