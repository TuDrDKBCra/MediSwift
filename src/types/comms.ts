import type { UserRole } from './auth';

export type { StaffMember, StaffRole, StaffTurno } from './staff';

export interface PresenceRecord {
  uid: string;
  accountNombre: string;
  role: UserRole;
  staffId?: string;
  staffNombre?: string;
  area?: string;
  online: boolean;
  lastSeen: string;
  institutionId?: string;
  tenantId?: string;
  clinicId?: string;
}

export interface ChatMessage {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  text: string;
  createdAt: string;
  read: boolean;
  replyToId?: string;
  readAt?: string;
  institutionId?: string;
  tenantId?: string;
  clinicId?: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  fromUid: string;
  fromName: string;
  createdAt: string;
  active: boolean;
  institutionId?: string;
  tenantId?: string;
  clinicId?: string;
}

export interface SystemControl {
  suspensionScheduled: boolean;
  noticeAt?: string;
  effectiveAt?: string;
  message?: string;
  scheduledBy?: string;
}

export interface SessionIdentity {
  staffId: string;
  staffNombre: string;
  role?: UserRole | string;
  area?: string;
  cedulaProfesional?: string;
  especialidad?: string;
  selectedAt?: number;
}
