import type { Patient } from '../types';
import type { AppSection } from './navigation';
import type { Announcement } from '../types/comms';
import type { ClinicalTabId, UserRole } from '../types/auth';
import { canAccessTab, canPerform } from './permissions';
import { hasHistoriaClinicaInicial } from '../utils/clinicalEvents';

export type AttentionPriority = 'critical' | 'high' | 'medium' | 'info';

export interface AttentionItem {
  id: string;
  fingerprint: string;
  section?: AppSection;
  clinicalTab?: ClinicalTabId;
  priority: AttentionPriority;
  title: string;
  message: string;
  count?: number;
  /** Si el aviso apunta a un solo paciente, abrir su expediente. */
  patientId?: string;
}

export const ATTENTION_PRIORITY_ORDER: Record<AttentionPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  info: 3,
};

export const ATTENTION_DOT_CLASS: Record<AttentionPriority, string> = {
  critical: 'bg-red-500',
  high: 'bg-amber-400',
  medium: 'bg-sky-400',
  info: 'bg-emerald-400',
};

export const ATTENTION_PILL_CLASS: Record<AttentionPriority, string> = {
  critical: 'bg-red-600 text-white border-red-400',
  high: 'bg-amber-400 text-slate-950 border-amber-200',
  medium: 'bg-sky-500 text-white border-sky-300',
  info: 'bg-emerald-500 text-white border-emerald-300',
};

export function highestPriority(
  items: Array<{ priority: AttentionPriority }>,
): AttentionPriority | null {
  if (!items.length) return null;
  return items.reduce<AttentionPriority>((best, item) => {
    return ATTENTION_PRIORITY_ORDER[item.priority] < ATTENTION_PRIORITY_ORDER[best]
      ? item.priority
      : best;
  }, items[0].priority);
}

function isOpenStay(patient: Patient): boolean {
  return !patient.anulado && patient.estado !== 'Alta';
}

function idsFingerprint(patients: Patient[]): string {
  return patients
    .map((p) => p.id)
    .sort()
    .join(',');
}

export function buildRoleAttentionItems(input: {
  role: UserRole | null;
  patients: Patient[];
  unreadMessages: number;
  pharmacyPending: number;
  connectionError: string | null;
  latestAnnouncement: Announcement | null;
  allowedSections: AppSection[];
}): AttentionItem[] {
  const {
    role,
    patients,
    unreadMessages,
    pharmacyPending,
    connectionError,
    latestAnnouncement,
    allowedSections,
  } = input;

  if (!role) return [];

  const items: AttentionItem[] = [];
  const active = patients.filter(isOpenStay);
  const hasSection = (s: AppSection) => allowedSections.includes(s);

  if (connectionError) {
    items.push({
      id: 'sys:connection',
      fingerprint: connectionError,
      priority: 'critical',
      title: 'Fallo de conexión',
      message: connectionError,
    });
  }

  if (hasSection('comunicacion') && unreadMessages > 0) {
    items.push({
      id: 'chat:unread',
      fingerprint: String(unreadMessages),
      section: 'comunicacion',
      priority: 'medium',
      title: 'Mensajes sin leer',
      message: unreadMessages === 1 ? '1 mensaje sin leer' : `${unreadMessages} mensajes sin leer`,
      count: unreadMessages,
    });
  }

  if (hasSection('farmacia') && pharmacyPending > 0 && canPerform(role, 'managePharmacy')) {
    items.push({
      id: 'farm:pending',
      fingerprint: String(pharmacyPending),
      section: 'farmacia',
      priority: 'high',
      title: 'Solicitudes de farmacia',
      message:
        pharmacyPending === 1
          ? '1 solicitud pendiente de despacho'
          : `${pharmacyPending} solicitudes pendientes de despacho`,
      count: pharmacyPending,
    });
  }

  const missingHc = canAccessTab(role, 'nota')
    ? active.filter((p) => !hasHistoriaClinicaInicial(p))
    : [];
  if (missingHc.length && hasSection('urgencias')) {
    items.push({
      id: 'hc:missing',
      fingerprint: idsFingerprint(missingHc),
      section: 'urgencias',
      clinicalTab: 'nota',
      priority: 'high',
      title: 'Historia clínica pendiente',
      message:
        missingHc.length === 1
          ? `${missingHc[0].nombre} no tiene historia clínica inicial`
          : `${missingHc.length} pacientes sin historia clínica inicial`,
      count: missingHc.length,
      patientId: missingHc.length === 1 ? missingHc[0].id : undefined,
    });
  }

  const rojo = hasSection('urgencias')
    ? active.filter((p) => p.prioridad === 'Rojo')
    : [];
  if (rojo.length && ['medico', 'enfermeria', 'cirujano', 'especialista', 'administradora', 'director'].includes(role)) {
    items.push({
      id: 'triage:rojo',
      fingerprint: idsFingerprint(rojo),
      section: 'urgencias',
      priority: 'critical',
      title: 'Triage rojo',
      message:
        rojo.length === 1
          ? `${rojo[0].nombre} está en prioridad roja`
          : `${rojo.length} pacientes en prioridad roja`,
      count: rojo.length,
      patientId: rojo.length === 1 ? rojo[0].id : undefined,
    });
  }

  const newAdmissions = hasSection('urgencias')
    ? active.filter((p) => p.estado === 'Registrado' || p.estado === 'Espera Triage')
    : [];
  if (
    newAdmissions.length &&
    ['medico', 'enfermeria', 'recepcionista', 'administradora', 'director'].includes(role)
  ) {
    items.push({
      id: 'adm:new',
      fingerprint: idsFingerprint(newAdmissions),
      section: 'urgencias',
      priority: 'high',
      title: 'Nuevos ingresos',
      message:
        newAdmissions.length === 1
          ? `${newAdmissions[0].nombre} acaba de ingresar`
          : `${newAdmissions.length} pacientes recién ingresados`,
      count: newAdmissions.length,
      patientId: newAdmissions.length === 1 ? newAdmissions[0].id : undefined,
    });
  }

  const waitSigns = canAccessTab(role, 'signos')
    ? active.filter((p) => p.estado === 'En toma de signos vitales')
    : [];
  if (waitSigns.length && hasSection('urgencias')) {
    items.push({
      id: 'vs:pending',
      fingerprint: idsFingerprint(waitSigns),
      section: 'urgencias',
      clinicalTab: 'signos',
      priority: 'high',
      title: 'Signos vitales pendientes',
      message:
        waitSigns.length === 1
          ? `${waitSigns[0].nombre} espera toma de signos`
          : `${waitSigns.length} pacientes en toma de signos vitales`,
      count: waitSigns.length,
      patientId: waitSigns.length === 1 ? waitSigns[0].id : undefined,
    });
  }

  const waitMeds = active.filter((p) => p.estado === 'En espera de medicamentos');
  if (waitMeds.length) {
    if (canPerform(role, 'managePharmacy') && hasSection('farmacia')) {
      items.push({
        id: 'farm:wait',
        fingerprint: idsFingerprint(waitMeds),
        section: 'farmacia',
        clinicalTab: 'receta',
        priority: 'high',
        title: 'Medicamentos pendientes',
        message:
          waitMeds.length === 1
            ? `${waitMeds[0].nombre} espera medicamentos`
            : `${waitMeds.length} pacientes esperan medicamentos`,
        count: waitMeds.length,
      });
    } else if (canAccessTab(role, 'receta') && hasSection('urgencias')) {
      items.push({
        id: 'rx:wait',
        fingerprint: idsFingerprint(waitMeds),
        section: 'urgencias',
        clinicalTab: 'receta',
        priority: 'medium',
        title: 'Espera de medicamentos',
        message:
          waitMeds.length === 1
            ? `${waitMeds[0].nombre} espera medicamentos`
            : `${waitMeds.length} pacientes esperan medicamentos`,
        count: waitMeds.length,
      });
    }
  }

  const waitAuth = active.filter(
    (p) => p.estado === 'Pendiente de autorización' || p.estado === 'Espera Aseguradora',
  );
  if (
    waitAuth.length &&
    hasSection('aseguradoras') &&
    ['coordinadora_seguros', 'administradora', 'director'].includes(role)
  ) {
    items.push({
      id: 'ins:auth',
      fingerprint: idsFingerprint(waitAuth),
      section: 'aseguradoras',
      clinicalTab: 'informe',
      priority: 'high',
      title: 'Autorización de seguro',
      message:
        waitAuth.length === 1
          ? `${waitAuth[0].nombre} espera autorización`
          : `${waitAuth.length} pacientes pendientes de autorización`,
      count: waitAuth.length,
    });
  }

  if (latestAnnouncement?.active) {
    items.push({
      id: `ann:${latestAnnouncement.id}`,
      fingerprint: latestAnnouncement.id,
      section: 'comunicacion',
      priority: 'info',
      title: latestAnnouncement.title || 'Aviso hospitalario',
      message: latestAnnouncement.body?.slice(0, 140) || 'Hay un anuncio nuevo',
    });
  }

  return items.sort(
    (a, b) => ATTENTION_PRIORITY_ORDER[a.priority] - ATTENTION_PRIORITY_ORDER[b.priority],
  );
}

export function clinicalTabAlertsForPatient(
  patient: Patient | undefined,
  allowedTabs: ClinicalTabId[],
): Partial<Record<ClinicalTabId, AttentionPriority>> {
  if (!patient) return {};
  const alerts: Partial<Record<ClinicalTabId, AttentionPriority>> = {};
  if (allowedTabs.includes('nota') && !hasHistoriaClinicaInicial(patient)) {
    alerts.nota = 'high';
  }
  if (allowedTabs.includes('signos') && patient.estado === 'En toma de signos vitales') {
    alerts.signos = 'high';
  }
  if (allowedTabs.includes('receta') && patient.estado === 'En espera de medicamentos') {
    alerts.receta = 'medium';
  }
  if (
    allowedTabs.includes('informe') &&
    (patient.estado === 'Pendiente de autorización' || patient.estado === 'Espera Aseguradora')
  ) {
    alerts.informe = 'high';
  }
  if (patient.prioridad === 'Rojo' && allowedTabs.includes('nota')) {
    alerts.nota = alerts.nota === 'high' ? 'critical' : alerts.nota ?? 'critical';
  }
  return alerts;
}

const SEEN_KEY = (uid: string) => `mediswift_attn_seen_v1_${uid || 'anon'}`;

export function loadAttentionSeen(uid: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(SEEN_KEY(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

export function persistAttentionSeen(uid: string, seen: Record<string, string>): void {
  try {
    localStorage.setItem(SEEN_KEY(uid), JSON.stringify(seen));
  } catch {
    /* ignore quota */
  }
}

export interface AttentionHistoryRecord {
  id: string;
  fingerprint: string;
  section?: AppSection;
  clinicalTab?: ClinicalTabId;
  priority: AttentionPriority;
  title: string;
  message: string;
  count?: number;
  patientId?: string;
  createdAt: string;
  seenAt?: string;
  dismissed: boolean;
}

const HISTORY_KEY = (uid: string) => `mediswift_attn_history_v1_${uid || 'anon'}`;
export const MAX_ATTENTION_HISTORY_ITEMS = 100;

export function loadAttentionHistory(uid: string): AttentionHistoryRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as AttentionHistoryRecord[];
  } catch {
    return [];
  }
}

export function persistAttentionHistory(uid: string, history: AttentionHistoryRecord[]): void {
  try {
    localStorage.setItem(
      HISTORY_KEY(uid),
      JSON.stringify(history.slice(0, MAX_ATTENTION_HISTORY_ITEMS)),
    );
  } catch {
    /* ignore quota */
  }
}
