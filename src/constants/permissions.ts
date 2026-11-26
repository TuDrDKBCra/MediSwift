import type { AppSection } from './navigation';
import type { AppAction, ClinicalTabId, UserProfile, UserRole } from '../types/auth';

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

/** Vistas que el administrador puede mostrar u ocultar por rol. */
export const CONFIGURABLE_SECTIONS: AppSection[] = [
  'inicio',
  'agenda',
  'urgencias',
  'pacientes',
  'farmacia',
  'compras',
  'laboratorio',
  'imagenologia',
  'aseguradoras',
  'comunicacion',
  'reportes',
];

const LOCKED_SECTIONS: AppSection[] = ['apariencia', 'configuracion', 'usuarios', 'ceo_console'];
const CLINICAL_FOR_HOME: AppSection[] = [
  'agenda',
  'urgencias',
  'pacientes',
  'laboratorio',
  'imagenologia',
  'aseguradoras',
  'farmacia',
  'compras',
];

export type RoleModuleMap = Partial<Record<UserRole, AppSection[]>>;

let roleModuleOverlay: RoleModuleMap | null = null;

export function setRoleModuleOverlay(map: RoleModuleMap | null | undefined) {
  roleModuleOverlay = map && Object.keys(map).length > 0 ? map : null;
}

export function defaultConfigurableSections(role: UserRole): AppSection[] {
  return ROLE_CONFIG[role].sections.filter((section) => CONFIGURABLE_SECTIONS.includes(section));
}

function resolveSections(role: UserRole): AppSection[] {
  const fallback = ROLE_CONFIG[role]?.sections ?? ['inicio'];
  const custom = roleModuleOverlay?.[role];
  if (!custom) return withHome(fallback);
  const picked = custom.filter((section) => CONFIGURABLE_SECTIONS.includes(section));
  const sections = [...picked];
  for (const section of fallback) {
    if (LOCKED_SECTIONS.includes(section) && !sections.includes(section)) sections.push(section);
  }
  if (sections.some((section) => CLINICAL_FOR_HOME.includes(section)) && !sections.includes('inicio')) {
    sections.unshift('inicio');
  }
  return sections;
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
    tabs: {},
    actions: ['createPatient', 'changeStatus'],
  },
  enfermeria: {
    sections: ['urgencias', 'pacientes', 'comunicacion'],
    tabs: { hub: 'write', signos: 'write', solicitudes: 'write', laboratorio: 'write', imagenologia: 'write', interconsultas: 'write', resultados: 'read', receta: 'write', consentimiento: 'read' },
    actions: ['changeStatus', 'saveClinical'],
  },
  medico: {
    sections: ['agenda', 'urgencias', 'pacientes', 'comunicacion'],
    tabs: {
      hub: 'write',
      signos: 'write',
      nota: 'write',
      solicitudes: 'write',
      laboratorio: 'write',
      imagenologia: 'write',
      interconsultas: 'write',
      resultados: 'read',
      receta: 'write',
      nom004: 'write',
      consentimiento: 'write',
      informe: 'read',
      seguros: 'read',
    },
    actions: ['changeStatus', 'saveClinical'],
  },
  cirujano: {
    sections: ['agenda', 'urgencias', 'pacientes', 'comunicacion'],
    tabs: {
      hub: 'write',
      signos: 'read',
      nota: 'write',
      solicitudes: 'write',
      laboratorio: 'write',
      imagenologia: 'write',
      interconsultas: 'write',
      resultados: 'read',
      nom004: 'read',
      consentimiento: 'write',
      seguros: 'read',
    },
    actions: ['changeStatus', 'saveClinical'],
  },
  especialista: {
    sections: ['agenda', 'urgencias', 'pacientes', 'comunicacion'],
    tabs: {
      hub: 'write',
      signos: 'read',
      nota: 'write',
      solicitudes: 'write',
      laboratorio: 'write',
      imagenologia: 'write',
      interconsultas: 'write',
      resultados: 'read',
      nom004: 'read',
      consentimiento: 'write',
      informe: 'read',
      seguros: 'read',
    },
    actions: ['saveClinical'],
  },
  farmacia: {
    sections: ['farmacia', 'compras', 'urgencias', 'comunicacion'],
    tabs: { receta: 'read', solicitudes: 'read' },
    actions: ['managePharmacy'],
  },
  laboratorio: {
    sections: ['laboratorio', 'urgencias', 'comunicacion'],
    tabs: { resultados: 'write', laboratorio: 'read', solicitudes: 'read' },
    actions: [],
  },
  imagenologia: {
    sections: ['imagenologia', 'urgencias', 'comunicacion'],
    tabs: { resultados: 'write', imagenologia: 'read', solicitudes: 'read' },
    actions: [],
  },
  coordinadora_seguros: {
    sections: ['aseguradoras', 'pacientes', 'urgencias', 'comunicacion'],
    tabs: {
      hub: 'read',
      seguros: 'write',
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
      solicitudes: 'write',
      laboratorio: 'write',
      imagenologia: 'write',
      interconsultas: 'write',
      resultados: 'read',
      receta: 'write',
      nom004: 'write',
      consentimiento: 'write',
      finanzas: 'write',
      informe: 'write',
      seguros: 'write',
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
  if (tab === 'caja' || tab === 'finanzas') return 'seguros';
  const known: ClinicalTabId[] = [
    'hub',
    'signos',
    'nota',
    'solicitudes',
    'laboratorio',
    'imagenologia',
    'interconsultas',
    'resultados',
    'receta',
    'nom004',
    'consentimiento',
    'finanzas',
    'informe',
    'seguros',
  ];
  return known.includes(tab as ClinicalTabId) ? (tab as ClinicalTabId) : null;
}

import { isOriginLockedToSingleTenant } from '../utils/bootBrandingSync';

export function getAllowedSections(role: UserRole, isSuperAdmin = false): AppSection[] {
  const sections = resolveSections(role);
  if (isOriginLockedToSingleTenant()) {
    return sections.filter((s) => s !== 'ceo_console');
  }
  if (isSuperAdmin === true && !sections.includes('ceo_console')) {
    return [...sections, 'ceo_console'];
  }
  return sections;
}

export function getAllowedTabs(role: UserRole): ClinicalTabId[] {
  return Object.keys(ROLE_CONFIG[role].tabs) as ClinicalTabId[];
}

export function canAccessSuperAdminConsole(
  profile?: Pick<UserProfile, 'isSuperAdmin'> | null,
): boolean {
  if (isOriginLockedToSingleTenant()) return false;
  return profile?.isSuperAdmin === true;
}

export function canAccessSection(
  role: UserRole,
  section: AppSection,
  isSuperAdmin = false,
): boolean {
  if (section === 'ceo_console') {
    if (isOriginLockedToSingleTenant()) return false;
    return isSuperAdmin === true;
  }
  return resolveSections(role).includes(section);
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
  if (tabs.includes('hub')) return 'hub';
  if (tabs.includes('resultados')) return 'resultados';
  return tabs[0] ?? null;
}

export function isReadOnlyRole(_role: UserRole): boolean {
  return false;
}

/** Desactivado: basta con login correo/contraseña (sin identidad de empleado ni PIN). */
export function requiresStaffIdentity(_role: UserRole): boolean {
  return false;
}



