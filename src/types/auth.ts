export type UserRole =
  | 'recepcionista'
  | 'coordinadora_seguros'
  | 'medico'
  | 'farmacia'
  | 'laboratorio'
  | 'imagenologia'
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
  | 'laboratorio'
  | 'imagenologia'
  | 'interconsultas'
  | 'solicitudes'
  | 'consentimiento'
  | 'resultados'
  | 'receta'
  | 'nom004'
  | 'finanzas'
  | 'informe'
  | 'seguros';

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
  /** Identificador canónico de la institución a la que pertenece este empleado (`/institutions/{institutionId}/employees/{uid}`). */
  institutionId: string;
  /** True únicamente cuando la sesión posee Custom Claim `{ superadmin: true, active: true }` o registro activo en `/platform_admins/{uid}`. */
  isSuperAdmin?: boolean;
  /** @deprecated Alias transicional de `institutionId`. */
  tenantId?: string;
  especialidad?: string;
  cedulaProfesional?: string;
  telefono?: string;
  /** Celular y RFC del médico (se usan en los informes de aseguradora). Sin pantalla de captura todavía. */
  celular?: string;
  rfc?: string;
  area?: string;
  activo: boolean;
  canDeleteStaff?: boolean;
  canDeletePatient?: boolean;
  canAssignDoctor?: boolean;
  isDemoAccount?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserProfileInput {
  username?: string;
  nombre: string;
  role: UserRole;
  /** Identificador canónico de la institución destino (`/institutions/{institutionId}/employees/{uid}`). */
  institutionId: string;
  /** Reservado exclusivamente para gobierno de plataforma; nunca otorgable por administradores locales. */
  isSuperAdmin?: boolean;
  /** @deprecated Alias transicional de `institutionId`. */
  tenantId?: string;
  especialidad?: string;
  cedulaProfesional?: string;
  telefono?: string;
  /** Celular y RFC del médico (se usan en los informes de aseguradora). Sin pantalla de captura todavía. */
  celular?: string;
  rfc?: string;
  area?: string;
  activo: boolean;
  canDeleteStaff?: boolean;
  canDeletePatient?: boolean;
  canAssignDoctor?: boolean;
}
