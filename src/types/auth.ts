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

export type ClinicalTabId =
  | 'signos'
  | 'nota'
  | 'solicitudes'
  | 'receta'
  | 'finanzas'
  | 'nom004'
  | 'aseguradoras';

export type AppAction =
  | 'createPatient'
  | 'deletePatient'
  | 'changeStatus'
  | 'managePharmacy'
  | 'manageUsers'
  | 'saveClinical';

export interface UserProfile {
  uid: string;
  email: string;
  nombre: string;
  role: UserRole;
  especialidad?: string;
  activo: boolean;
  createdAt?: string;
  updatedAt?: string;
}