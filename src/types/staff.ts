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
  medico: 'Médico General',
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

export const DEFAULT_STAFF_MEMBERS: StaffMember[] = [
  {
    id: 'staff-betzabe-gomez',
    nombre: 'Dra. Betzabé Gómez Morales',
    rol: 'medico',
    role: 'medico',
    rolLabel: 'Médico Especialista en Urgencias',
    email: 'betzabe.gomez@medicaciudad.mx',
    telefono: '(686) 552-2026 Ext. 101',
    cedulaProfesional: '12851652',
    especialidad: 'Urgencióloga / Medicina Crítica',
    turno: 'matutino',
    areasAsignadas: ['urgencias', 'choque', 'obs_adultos'],
    area: 'Urgencias y Choque',
    activo: true,
    isQuickSwitch: true,
    avatarUrl: '',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'staff-jose-figueroa',
    nombre: 'Dr. José Manuel Figueroa',
    rol: 'cirujano',
    role: 'cirujano',
    rolLabel: 'Médico Cirujano General',
    email: 'jose.figueroa@medicaciudad.mx',
    telefono: '(686) 552-2026 Ext. 102',
    cedulaProfesional: '9481234',
    especialidad: 'Cirugía General y Laparoscopía Avanzada',
    turno: 'vespertino',
    areasAsignadas: ['urgencias', 'piso', 'uci', 'quirofano'],
    area: 'Quirófano / Cirugía',
    activo: true,
    isQuickSwitch: true,
    avatarUrl: '',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'staff-carmen-valenzuela',
    nombre: 'Dra. Carmen Valenzuela',
    rol: 'especialista',
    role: 'especialista',
    rolLabel: 'Especialista en Medicina Interna',
    email: 'carmen.valenzuela@medicaciudad.mx',
    telefono: '(686) 552-2026 Ext. 103',
    cedulaProfesional: '11029481',
    especialidad: 'Medicina Interna y Cuidados Críticos',
    turno: 'nocturno_a',
    areasAsignadas: ['urgencias', 'uci', 'obs_adultos'],
    area: 'Terapia Intensiva / Piso',
    activo: true,
    isQuickSwitch: true,
    avatarUrl: '',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'staff-mariana-torres',
    nombre: 'Enf. Mariana Torres Ruiz',
    rol: 'enfermeria',
    role: 'enfermeria',
    rolLabel: 'Enfermera Especialista Quirúrgica / Triage',
    email: 'mariana.torres@medicaciudad.mx',
    telefono: '(686) 552-2026 Ext. 201',
    cedulaProfesional: '9845123',
    especialidad: 'Enfermería Quirúrgica y Triage Hospitalario',
    turno: 'matutino',
    areasAsignadas: ['urgencias', 'choque'],
    area: 'Triage de Urgencias',
    activo: true,
    isQuickSwitch: true,
    avatarUrl: '',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'staff-carlos-benitez',
    nombre: 'Enf. Carlos Benítez',
    rol: 'enfermeria',
    role: 'enfermeria',
    rolLabel: 'Enfermero General de Observación',
    email: 'carlos.benitez@medicaciudad.mx',
    telefono: '(686) 552-2026 Ext. 202',
    cedulaProfesional: '8741029',
    especialidad: 'Enfermería General',
    turno: 'vespertino',
    areasAsignadas: ['urgencias', 'obs_adultos', 'obs_pediatria'],
    area: 'Observación y Hospitalización',
    activo: true,
    isQuickSwitch: false,
    avatarUrl: '',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'staff-roberto-sanchez',
    nombre: 'Lic. Roberto Sánchez Pineda',
    rol: 'recepcion',
    role: 'recepcionista',
    rolLabel: 'Oficial de Recepción y Admisión Hospitalaria',
    email: 'roberto.sanchez@medicaciudad.mx',
    telefono: '(686) 552-2026 Ext. 301',
    turno: 'matutino',
    areasAsignadas: ['recepcion'],
    area: 'Recepción y Triage',
    activo: true,
    isQuickSwitch: true,
    avatarUrl: '',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'staff-ana-mendoza',
    nombre: 'Lic. Ana Laura Mendoza',
    rol: 'coordinacion',
    role: 'coordinadora_seguros',
    rolLabel: 'Coordinadora de Convenios y Aseguradoras',
    email: 'ana.mendoza@medicaciudad.mx',
    telefono: '(686) 552-2026 Ext. 302',
    turno: 'matutino',
    areasAsignadas: ['seguros', 'recepcion'],
    area: 'Módulo de Aseguradoras',
    activo: true,
    isQuickSwitch: true,
    avatarUrl: '',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'staff-alejandro-navarro',
    nombre: 'Dr. Alejandro Navarro',
    rol: 'direccion',
    role: 'director',
    rolLabel: 'Director Médico y Hospitalario',
    email: 'alejandro.navarro@medicaciudad.mx',
    telefono: '(686) 552-2026 Ext. 500',
    cedulaProfesional: '7129401',
    especialidad: 'Cardiología / Alta Dirección Médica',
    turno: 'jornada_acumulada',
    areasAsignadas: ['direccion', 'urgencias', 'uci'],
    area: 'Dirección Médica',
    activo: true,
    isQuickSwitch: false,
    avatarUrl: '',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'staff-patricia-beltran',
    nombre: 'Q.F.B. Patricia Beltrán',
    rol: 'farmacia',
    role: 'farmacia',
    rolLabel: 'Responsable de Farmacia Hospitalaria',
    email: 'patricia.beltran@medicaciudad.mx',
    telefono: '(686) 552-2026 Ext. 401',
    cedulaProfesional: '6512390',
    especialidad: 'Farmacología Clínica Hospitalaria',
    turno: 'rotatorio',
    areasAsignadas: ['farmacia'],
    area: 'Farmacia Hospitalaria',
    activo: true,
    isQuickSwitch: false,
    avatarUrl: '',
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
  },
];

export function normalizeStaffMember(item: any): StaffMember {
  const rol: StaffRole = item.rol || item.role || 'medico';
  const role: UserRole = item.role || mapStaffRoleToUserRole(rol);
  let rolLabel = item.rolLabel || STAFF_ROLE_LABELS[rol] || STAFF_ROLE_LABELS[role as StaffRole] || 'Personal Clínico';
  if ((rol === 'medico' || rol === 'cirujano' || rol === 'especialista') && item.especialidad) {
    rolLabel = item.especialidad.toLowerCase().includes('médico') || item.especialidad.toLowerCase().includes('medico') ? item.especialidad : `Médico `;
  }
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


