export type UserRole =
  | 'recepcionista'
  | 'coordinadora_seguros'
  | 'medico'
  | 'farmacia'
  | 'enfermeria'
  | 'director'
  | 'administradora'
  | 'cirujano'
  | 'especialista';

/** Pestañas del expediente del paciente en Urgencias. */
export type ClinicalTabId =
  | 'hub'
    | 'signos'
  | 'nota'
  | 'solicitudes'
  | 'receta'
  | 'nom004'
  | 'consentimiento'
  | 'finanzas'
  | 'informe';

/** @deprecated Use `informe` (informe médico de aseguradora). */
export type LegacyClinicalTabId = ClinicalTabId | 'aseguradoras';

export type AppAction =
  | 'createPatient'
  | 'deletePatient'
  | 'changeStatus'
  | 'managePharmacy'
  | 'manageUsers'
  | 'manageFormats'
  | 'manageServicePrices'
  | 'manageStaff'
  | 'broadcastAnnouncements'
  | 'manageSystemControl'
  | 'saveClinical';

export interface UserProfile {
  uid: string;
  email: string;
  username?: string;
  nombre: string;
  role: UserRole;
  especialidad?: string;
  cedulaProfesional?: string;
  telefono?: string;
  area?: string;
  activo: boolean;
  canDeleteStaff?: boolean;
  canDeletePatient?: boolean;
  isDemoAccount?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserProfileInput {
  username?: string;
  nombre: string;
  role: UserRole;
  especialidad?: string;
  cedulaProfesional?: string;
  telefono?: string;
  area?: string;
  activo: boolean;
  canDeleteStaff?: boolean;
  canDeletePatient?: boolean;
}
