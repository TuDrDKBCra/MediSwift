export type AuxiliaryRequestType = 'laboratorio' | 'imagenologia';
export type AuxiliaryRequestStatus = 'pendiente' | 'completado' | 'cancelado';

export interface AuxiliaryRequest {
  id: string;
  patientId: string;
  patientNombre: string;
  type: AuxiliaryRequestType;
  studies: string[];
  status: AuxiliaryRequestStatus;
  
  requestedBy: string;
  requestedAt: string; // ISO date
  notes?: string;
  
  completedBy?: string;
  completedAt?: string; // ISO date
  resultsText?: string;
  resultAttachments?: { url: string; name: string }[];
}
