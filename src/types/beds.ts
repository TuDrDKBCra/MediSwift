export type ClinicalAreaId =
  | 'urgencias'
  | 'choque'
  | 'obs_adultos'
  | 'obs_pediatria'
  | 'piso'
  | 'uci';

export type BedType = 'cama' | 'camilla' | 'cuna' | 'incubadora' | 'sillon';

export type BedMaintenanceStatus =
  | 'disponible'
  | 'ocupada'
  | 'limpieza'
  | 'mantenimiento'
  | 'reservada';

export type TriagePriority = 'Rojo' | 'Naranja' | 'Amarillo' | 'Verde' | 'Azul' | 'rojo' | 'naranja' | 'amarillo' | 'verde' | 'azul';

export interface BedEquipment {
  oxigeno: boolean;
  monitor: boolean;
  ventilador: boolean;
  bombaInfusion: boolean;
  aspirador: boolean;
  desfibrilador?: boolean;
}

export interface HospitalBed {
  id: string;
  code: string; // e.g. "URG-01", "CHOQUE-1", "UCI-02"
  label: string; // e.g. "Cama 1 Urgencias"
  areaId: ClinicalAreaId;
  areaLabel?: string;
  room: string;
  type: BedType;
  status: BedMaintenanceStatus;
  patientId?: string | null;
  patientNombre?: string | null;
  patientPrioridad?: TriagePriority | null;
  patientEstado?: string | null;
  assignedAt?: string | null;
  assignedBy?: string | null;
  equipment: BedEquipment;
  notes?: string;
  order?: number;
  updatedAt: string;
  updatedBy?: string;
}

export interface HospitalAreaConfig {
  id: ClinicalAreaId;
  name: string;
  shortName: string;
  badgeClass: string;
  borderClass?: string;
  description: string;
  iconName?: string;
  defaultCapacity: number;
}

export interface BedPatientAssignment {
  bedId: string;
  patientId: string;
  patientNombre: string;
  patientPrioridad?: TriagePriority | null;
  patientEstado?: string | null;
  assignedAt: string;
  assignedBy?: string;
}

export const HOSPITAL_CLINICAL_AREAS: HospitalAreaConfig[] = [
  {
    id: 'urgencias',
    name: 'Urgencias Generales',
    shortName: 'Urgencias',
    badgeClass: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30',
    borderClass: 'border-red-500/30',
    description: 'Atención inicial, estabilización y consulta médica inmediata',
    defaultCapacity: 6,
  },
  {
    id: 'choque',
    name: 'Choque y Reanimación',
    shortName: 'Choque',
    badgeClass: 'bg-rose-600/20 text-rose-600 dark:text-rose-400 border-rose-500/40',
    borderClass: 'border-rose-500/40',
    description: 'Reanimación avanzada, politrauma y soporte vital de emergencia',
    defaultCapacity: 2,
  },
  {
    id: 'obs_adultos',
    name: 'Observación Adultos',
    shortName: 'Obs. Adultos',
    badgeClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
    borderClass: 'border-blue-500/30',
    description: 'Vigilancia clínica continua y terapia intravenosa (< 24 horas)',
    defaultCapacity: 6,
  },
  {
    id: 'obs_pediatria',
    name: 'Observación Pediatría',
    shortName: 'Obs. Pediatría',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
    borderClass: 'border-amber-500/30',
    description: 'Cuidado pediátrico continuo, hidratación y nebulizaciones',
    defaultCapacity: 4,
  },
  {
    id: 'piso',
    name: 'Hospitalización Piso',
    shortName: 'Hospitalización',
    badgeClass: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
    borderClass: 'border-purple-500/30',
    description: 'Internamiento médico, quirúrgico y recuperación hospitalaria',
    defaultCapacity: 8,
  },
  {
    id: 'uci',
    name: 'Terapia Intensiva (UCI / UTI)',
    shortName: 'UCI / UTI',
    badgeClass: 'bg-red-600/25 text-red-700 dark:text-red-300 border-red-600/50',
    borderClass: 'border-red-600/50',
    description: 'Cuidados críticos, ventilación mecánica y monitoreo hemodinámico invasivo',
    defaultCapacity: 4,
  },
];
