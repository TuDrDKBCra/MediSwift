import type { AltaMotivo, ClinicalEventType } from '../constants/clinicalWorkflow';

export interface ClinicalEventRevision {
  at: string;
  actorNombre: string;
  detalle: string;
}

export interface ClinicalEvent {
  id: string;
  type: ClinicalEventType;
  title: string;
  body?: string;
  createdAt: string;
  createdBy?: string;
  /** Agrupa eventos de una misma estancia hospitalaria. */
  hospitalizacionId?: string;
  altaMotivo?: AltaMotivo;
  dayKey?: string;
  /** Huella de ediciones/borrados en la ventana de 30 minutos. */
  revisions?: ClinicalEventRevision[];
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface Hospitalizacion {
  id: string;
  fechaIngreso: string;
  fechaEgreso?: string;
  motivoIngreso?: string;
  altaMotivo?: AltaMotivo;
  ambulatorio?: boolean;
  activa?: boolean;
}
