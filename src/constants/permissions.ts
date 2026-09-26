import type { AppSection } from './navigation';
import type { AppAction, ClinicalTabId, UserRole } from '../types/auth';

export const CAN_EDIT_BEDS = 'editBeds';

/** Roles that require a professional license (cedula) */
export const MEDICAL_ROLES: UserRole[] = [
  'medico',
  'cirujano',
  'especialista',
  'enfermeria',
];

/** Returns true if the role requires a professional license */
export function requiresCedulaProfesional(role: UserRole): boolean {
  return MEDICAL_ROLES.includes(role);
}

export const ROLE_LABELS: Record<UserRole, string> = {
  recepcionista: 'Recepcionista',
  coordinadora_seguros: 'Coordinadora de seguros',
  medico: 'Médico General',
  farmacia: 'Farmacia',
  laboratorio: 'Laboratorio Clínico',
  imagenologia: 'Imagenología',
  enfermeria: 'Enfermería',
  director: 'Director del hospital',
  administradora: 'Administrador',
  cirujano: 'Cirujano',
  especialista: 'Especialista',
};

type TabAccess = 'read' | 'write';

interface RoleConfig {
  sections: AppSection[];
  tabs: Partial<Record<ClinicalTabId, TabAccess>>;
  actions: AppAction[];
}

const ALL_SECTIONS: AppSection[] = [
  'inicio',
  'agenda',
  'urgencias',
  'pacientes',
  'farmacia',
  'compras',
  'laboratorio',
  'imagenologia',
  'aseguradoras',
  'reportes',
  'comunicacion',
  'usuarios',
  'apariencia',
  'configuracion',
];

function withHome(sections: AppSection[]): AppSection[] {
  return sections.includes('inicio') ? sections : (['inicio', ...sections] as AppSection[]);
}

const DIRECTOR_ACTIONS: AppAction[] = [
  'createPatient',
  'deletePatient',
  'changeStatus',
  'managePharmacy',
  'manageFormats',
  'manageServicePrices',
  'manageStaff',
  'broadcastAnnouncements',
  'saveClinical',
];

const ROLE_CONFIG: Record<UserRole, RoleConfig> = {
  recepcionista: {
    sections: ['inicio', 'agenda', 'urgencias', 'pacientes', 'comunicacion'],
    tabs: { hub: 'read' },
    actions: ['createPatient', 'changeStatus'],
  },
  enfermeria: {
    sections: ['urgencias', 'pacientes', 'comunicacion'],
    tabs: { hub: 'write', signos: 'write', laboratorio: 'write', imagenologia: 'write', interconsultas: 'write', resultados: 'read', receta: 'write', consentimiento: 'read' },
    actions: ['changeStatus', 'saveClinical'],
  },
  medico: {
    sections: ['agenda', 'urgencias', 'pacientes', 'reportes', 'comunicacion'],
    tabs: {
      hub: 'write',
      signos: 'write',
      nota: 'write',
      laboratorio: 'write',
      imagenologia: 'write',
      interconsultas: 'write',
      resultados: 'read',
      receta: 'write',
      nom004: 'write',
      consentimiento: 'write',
      informe: 'read',
    },
    actions: ['changeStatus', 'saveClinical'],
  },
  cirujano: {
    sections: ['agenda', 'urgencias', 'pacientes', 'comunicacion'],
    tabs: {
      signos: 'read',
      nota: 'write',
      laboratorio: 'write',
      imagenologia: 'write',
      interconsultas: 'write',
      resultados: 'read',
      nom004: 'read',
      consentimiento: 'write',
<<<<<<< HEAD
=======
      informe: 'read',
>>>>>>> origin/nom-004-freeze-consent-rules
    },
    actions: ['changeStatus', 'saveClinical'],
  },
  especialista: {
    sections: ['agenda', 'urgencias', 'pacientes', 'comunicacion'],
    tabs: {
      signos: 'read',
      nota: 'write',
      laboratorio: 'write',
      imagenologia: 'write',
      interconsultas: 'write',
      resultados: 'read',
      nom004: 'read',
      consentimiento: 'write',
      informe: 'read',
    },
    actions: ['saveClinical'],
  },
  farmacia: {
    sections: ['farmacia', 'compras', 'urgencias', 'comunicacion'],
    tabs: { receta: 'read' },
    actions: ['managePharmacy'],
  },
  laboratorio: {
    sections: ['urgencias', 'comunicacion'],
    tabs: { laboratorio: 'read', resultados: 'read' },
    actions: [],
  },
  imagenologia: {
    sections: ['urgencias', 'comunicacion'],
    tabs: { imagenologia: 'read', resultados: 'read' },
    actions: [],
  },
  coordinadora_seguros: {
    sections: ['aseguradoras', 'pacientes', 'urgencias', 'comunicacion'],
    tabs: {
      finanzas: 'write',
      informe: 'write',
      nom004: 'read',
      consentimiento: 'read',
      signos: 'read',
      nota: 'read',
    },
    actions: ['changeStatus', 'saveClinical'],
  },
  administradora: {
    sections: ALL_SECTIONS,
    tabs: {
      hub: 'write',
      signos: 'write',
      nota: 'write',
      laboratorio: 'write',
      imagenologia: 'write',
      interconsultas: 'write',
      resultados: 'read',
      receta: 'write',
      nom004: 'write',
      consentimiento: 'write',
      finanzas: 'write',
      informe: 'write',
    },
    actions: [
      'createPatient',
      'deletePatient',
      'changeStatus',
      'managePharmacy',
      'manageUsers',
      'manageFormats',
      'manageServicePrices',
      'manageStaff',
      'broadcastAnnouncements',
      'manageSystemControl',
      'saveClinical',
    ],
  },
  director: {
    sections: ALL_SECTIONS.filter((s) => s !== 'usuarios'),
    tabs: {
      hub: 'write',
      signos: 'write',
      nota: 'write',
      laboratorio: 'write',
      imagenologia: 'write',
      interconsultas: 'write',
      resultados: 'read',
      receta: 'write',
      nom004: 'write',
      consentimiento: 'write',
      finanzas: 'write',
      informe: 'write',
    },
    actions: DIRECTOR_ACTIONS,
  },
};

/** Normaliza pestañas legadas (aseguradoras → informe, consentimiento → solicitudes). */
export function normalizeClinicalTab(tab: string | null | undefined): ClinicalTabId | null {
  if (!tab) return null;
  if (tab === 'aseguradoras') return 'informe';
  if (tab === 'solicitudes') return 'laboratorio';
  const known: ClinicalTabId[] = [
    'hub',
    'signos',
    'nota',
    'laboratorio',
    'imagenologia',
    'interconsultas',
    'resultados',
    'receta',
    'nom004',
    'consentimiento',
    'finanzas',
    'informe',
  ];
  return known.includes(tab as ClinicalTabId) ? (tab as ClinicalTabId) : null;
}

export function getAllowedSections(role: UserRole): AppSection[] {
  return withHome(ROLE_CONFIG[role].sections);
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

export function getDefaultSection(_role: UserRole): AppSection {
  return 'inicio';
}

export function getDefaultTab(role: UserRole): ClinicalTabId | null {
  const tabs = getAllowedTabs(role);
  return tabs[0] ?? null;
}

export function isReadOnlyRole(_role: UserRole): boolean {
  return false;
}

/** Desactivado: basta con login correo/contraseña (sin identidad de empleado ni PIN). */
export function requiresStaffIdentity(_role: UserRole): boolean {
  return false;
}




