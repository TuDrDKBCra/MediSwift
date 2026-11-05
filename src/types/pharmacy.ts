import type { UserRole } from './auth';

export type RequestArea = 'urgencias' | 'especialista' | 'quirofano';

export const REQUEST_AREA_LABELS: Record<RequestArea, string> = {
  urgencias: 'Urgencias / Medicina general',
  especialista: 'Consulta de especialista',
  quirofano: 'Quirófano',
};

export interface PharmacyRequestItem {
  medId: string;
  medicamento: string;
  presentacion: string;
  indicacion: string;
  cantidad: number;
}

export interface PharmacyRequest {
  id: string;
  patientId: string;
  patientNombre: string;
  area: RequestArea;
  items: PharmacyRequestItem[];
  requestedBy: string;
  requestedByUid: string;
  requestedStaffId?: string | null;
  requesterRole: UserRole;
  status: 'pendiente' | 'aceptada' | 'despachado' | 'cancelado' | 'rechazada';
  tenantId?: string;
  clinicId?: string;
  createdAt: string;
  acceptedAt?: string;
  acceptedBy?: string;
  dispatchedAt?: string;
  dispatchedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectNotes?: string;
  notes?: string;
}

export function requestAreaForRole(role: UserRole): RequestArea {
  if (role === 'cirujano') return 'quirofano';
  if (role === 'especialista') return 'especialista';
  return 'urgencias';
}

export function canCreatePharmacyRequest(role: UserRole): boolean {
  return ['medico', 'enfermeria', 'cirujano', 'especialista', 'administradora', 'director'].includes(role);
}
