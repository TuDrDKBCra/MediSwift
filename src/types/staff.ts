import type { UserRole } from './auth';

export type StaffRole =
  | 'medico'
  | 'enfermeria'
  | 'recepcion'
  | 'coordinacion'
  | 'direccion'
  | 'farmacia'
  | 'laboratorio'
  | 'radiologia'
  | 'paramedico'
  | 'recepcionista'
  | 'coordinadora_seguros'
  | 'director'
  | 'administradora'
  | 'cirujano'
  | 'especialista';

export type StaffTurno =
  | 'matutino'
  | 'vespertino'
  | 'nocturno_a'
  | 'nocturno_b'
  | 'jornada_acumulada'
  | 'rotatorio';

export interface StaffMember {
  id: string;
  nombre: string;
  rol: StaffRole;
  role?: UserRole;
  rolLabel?: string;
  email?: string;
  telefono?: string;
  cedulaProfesional?: string;
  especialidad?: string;
  turno?: StaffTurno;
  areasAsignadas?: string[];
  area?: string;
  activo: boolean;
  isQuickSwitch?: boolean;
  avatarUrl?: string;
  pinHash?: string;
  createdAt: string;
  updatedAt: string;
}

export type StaffMemberInput = Omit<StaffMember, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: string;
  createdAt?: string;
  updatedAt?: string;
};

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  medico: 'Médico Urgenciólogo / General',
  enfermeria: 'Enfermería Clínica / Triage',
  recepcion: 'Recepción y Admisión',
  coordinacion: 'Coordinación de Seguros',
  direccion: 'Dirección Médica / Hospitalaria',
  farmacia: 'Farmacia Hospitalaria',
  laboratorio: 'Laboratorio Clínico',
  radiologia: 'Imagenología y Radiología',
  paramedico: 'Paramédico / Ambulancia',
  recepcionista: 'Recepción y Admisión',
  coordinadora_seguros: 'Coordinación de Seguros',
  director: 'Dirección Médica',
  administradora: 'Administrador General',
  cirujano: 'Médico Cirujano',
  especialista: 'Médico Especialista',
};

export const STAFF_TURNO_LABELS: Record<StaffTurno, string> = {
  matutino: 'Matutino (07:00 – 15:00)',
  vespertino: 'Vespertino (15:00 – 22:00)',
  nocturno_a: 'Nocturno A (22:00 – 07:00)',
  nocturno_b: 'Nocturno B (22:00 – 07:00)',
  jornada_acumulada: 'Jornada Acumulada (Fines de semana / Festivos)',
  rotatorio: 'Rotatorio / Mixto',
};

export const CLINICAL_AREAS = [
  { id: 'urgencias', label: 'Urgencias Generales' },
  { id: 'choque', label: 'Sala de Choque y Reanimación' },
  { id: 'obs_adultos', label: 'Observación Adultos' },
  { id: 'obs_pediatria', label: 'Observación Pediatría' },
  { id: 'piso', label: 'Hospitalización / Piso' },
  { id: 'uci', label: 'Terapia Intensiva (UCI)' },
  { id: 'quirofano', label: 'Quirófano' },
  { id: 'recepcion', label: 'Recepción y Admisión' },
  { id: 'seguros', label: 'Módulo de Aseguradoras' },
  { id: 'farmacia', label: 'Farmacia Hospitalaria' },
  { id: 'laboratorio', label: 'Laboratorio Clínico' },
  { id: 'imagenologia', label: 'Imagenología' },
] as const;

export function requiresCedulaProfesional(rol: StaffRole): boolean {
  const normalized = rol.toLowerCase();
  return (
    normalized === 'medico' ||
    normalized === 'cirujano' ||
    normalized === 'especialista' ||
    normalized === 'enfermeria' ||
    normalized === 'director' ||
    normalized === 'direccion' ||
    normalized === 'farmacia'
  );
}

export function requiresEspecialidad(rol: StaffRole): boolean {
  const normalized = rol.toLowerCase();
  return (
    normalized === 'especialista' ||
    normalized === 'cirujano' ||
    normalized === 'medico' ||
    normalized === 'director' ||
    normalized === 'direccion'
  );
}

export function mapStaffRoleToUserRole(rol: StaffRole): UserRole {
  switch (rol) {
    case 'recepcion':
      return 'recepcionista';
    case 'coordinacion':
      return 'coordinadora_seguros';
    case 'direccion':
      return 'director';
    case 'recepcionista':
    case 'coordinadora_seguros':
    case 'director':
    case 'medico':
    case 'enfermeria':
    case 'farmacia':
    case 'administradora':
    case 'cirujano':
    case 'especialista':
      return rol;
    default:
      return 'recepcionista';
  }
}

export const DEFAULT_STAFF_MEMBERS: StaffMember[] = [];

export function normalizeStaffMember(item: any): StaffMember {
  const rol: StaffRole = item.rol || item.role || 'medico';
  const role: UserRole = item.role || mapStaffRoleToUserRole(rol);
  const rolLabel = item.rolLabel || STAFF_ROLE_LABELS[rol] || STAFF_ROLE_LABELS[role as StaffRole] || 'Personal Clínico';
  const now = new Date().toISOString();

  return {
    id: item.id || crypto.randomUUID(),
    nombre: item.nombre || 'Personal sin nombre',
    rol,
    role,
    rolLabel,
    email: item.email || undefined,
    telefono: item.telefono || undefined,
    cedulaProfesional: item.cedulaProfesional || undefined,
    especialidad: item.especialidad || undefined,
    turno: (item.turno as StaffTurno) || 'matutino',
    areasAsignadas: Array.isArray(item.areasAsignadas) ? item.areasAsignadas : (item.area ? [item.area] : []),
    area: item.area || (item.areasAsignadas && item.areasAsignadas[0]) || undefined,
    activo: item.activo !== false,
    isQuickSwitch: Boolean(item.isQuickSwitch),
    avatarUrl: item.avatarUrl || '',
    pinHash: item.pinHash || undefined,
    createdAt: item.createdAt || now,
    updatedAt: item.updatedAt || now,
  };
}


