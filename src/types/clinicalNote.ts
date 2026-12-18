/** Notas clínicas inmutables (NOM-004 5.10–5.11) y consentimiento 10.1. */

export type ClinicalNoteKind =
  | 'historia_clinica'
  | 'evolucion'
  | 'interconsulta'
  | 'urgencias'
  | 'ingreso'
  | 'egreso'
  | 'otro';

export type ClinicalDocStatus = 'borrador' | 'cerrada';

export interface ClinicalAddendum {
  id: string;
  at: string;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
  authorId?: string;
  authorRole?: string;
  cedulaProfesional?: string;
  sha256Hash?: string;
  serverTimestamp?: any;
  texto: string;
}

export interface ClinicalNoteRevision {
  at: string;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
  detalle: string;
}

export interface ClinicalNoteRecord {
  id: string;
  patientId: string;
  kind: ClinicalNoteKind;
  status: ClinicalDocStatus;
  title: string;
  body: string;
  createdAt: string;
  updatedAt?: string;
  closedAt?: string;
  createdAtServer?: unknown;
  updatedAtServer?: unknown;
  signedAtServer?: unknown;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
  addenda: ClinicalAddendum[];
  revisions?: ClinicalNoteRevision[];
  hashIntegridad?: string;
  isLocked?: boolean;
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export type ConsentFirmanteRol = 'paciente' | 'tutor' | 'representante';

export interface ConsentimientoInformado {
  id: string;
  patientId: string;
  status: ClinicalDocStatus;
  establecimientoNombre: string;
  clues?: string;
  actoAutorizado: string;
  riesgos: string;
  beneficios: string;
  alternativas: string;
  contingencias: string;
  autorizaComplicaciones: boolean;
  firmanteRol: ConsentFirmanteRol;
  firmanteNombre: string;
  parentesco?: string;
  testigo1?: string;
  testigo2?: string;
  medicoNombre: string;
  medicoCedula?: string;
  medicoUid?: string;
  fechaHora: string;
  firmaPaciente: boolean;
  firmaMedico: boolean;
  ligadoA?: string;
  createdAt: string;
}

export function emptyConsentimiento(
  patientId: string,
  establecimientoNombre: string,
  medicoNombre: string,
  medicoCedula?: string,
  medicoUid?: string,
): ConsentimientoInformado {
  const now = new Date().toISOString();
  return {
    id: `ci-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    patientId,
    status: 'borrador',
    establecimientoNombre,
    clues: '',
    actoAutorizado: '',
    riesgos: '',
    beneficios: '',
    alternativas: '',
    contingencias: '',
    autorizaComplicaciones: true,
    firmanteRol: 'paciente',
    firmanteNombre: '',
    parentesco: '',
    testigo1: '',
    testigo2: '',
    medicoNombre,
    medicoCedula,
    medicoUid,
    fechaHora: now,
    firmaPaciente: false,
    firmaMedico: false,
    ligadoA: '',
    createdAt: now,
  };
}
