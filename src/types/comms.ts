import type { UserRole } from './auth';

export interface StaffMember {
  id: string;
  nombre: string;
  role: UserRole;
  area?: string;
  activo: boolean;
  pinHash?: string;
}

export interface PresenceRecord {
  uid: string;
  accountNombre: string;
  role: UserRole;
  staffId?: string;
  staffNombre?: string;
  area?: string;
  online: boolean;
  lastSeen: string;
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
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  fromUid: string;
  fromName: string;
  createdAt: string;
  active: boolean;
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
  area?: string;
}