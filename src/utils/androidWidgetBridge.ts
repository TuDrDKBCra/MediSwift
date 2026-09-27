/**
 * Puente mínimo PWA → app Android (WebView).
 * Si MediSwift no corre dentro del APK, no hace nada.
 *
 * El envoltorio nativo inyecta `window.MediSwiftAndroid.updateWidgets(json)`.
 * Los App Widgets de la pantalla de inicio leen ese snapshot (caché).
 * Firestore exige usuario activo: los widgets no consultan la nube por su cuenta.
 */
import type { Patient } from '../types';
import type { Announcement } from '../types/comms';
import type { AttentionItem } from '../constants/attention';
import type { UserRole } from '../types/auth';
import { isInUrgenciasQueue, isWaitingStatus, isInConsultStatus } from '../constants/patientStatus';

interface AndroidBridge {
  updateWidgets?: (json: string) => void;
}

function getBridge(): AndroidBridge | null {
  if (typeof window === 'undefined') return null;
  const raw = (window as Window & { MediSwiftAndroid?: AndroidBridge }).MediSwiftAndroid;
  return raw && typeof raw.updateWidgets === 'function' ? raw : null;
}

export function isMediSwiftAndroidShell(): boolean {
  return getBridge() != null || (typeof navigator !== 'undefined' && /MediSwiftAndroid/i.test(navigator.userAgent));
}

export function publishAndroidWidgetSnapshot(input: {
  loggedIn: boolean;
  userName: string;
  role: UserRole | null;
  patients: Patient[];
  attentionItems: AttentionItem[];
  announcements: Announcement[];
}): void {
  const bridge = getBridge();
  if (!bridge?.updateWidgets) return;

  const live = input.patients.filter((p) => isInUrgenciasQueue(p));
  const waiting = live.filter((p) => isWaitingStatus(p.estado));
  const consulta = live.filter((p) => isInConsultStatus(p.estado));
  const rojo = live.filter((p) => p.prioridad === 'Rojo');

  const queueItems = [...waiting, ...consulta]
    .sort((a, b) => {
      const order = { Rojo: 0, Naranja: 1, Amarillo: 2, Verde: 3, Azul: 4 } as const;
      return (order[a.prioridad] ?? 3) - (order[b.prioridad] ?? 3);
    })
    .slice(0, 6)
    .map((p) => ({
      nombre: p.nombre || 'Paciente',
      estado: p.estado || '',
      prioridad: p.prioridad || '',
    }));

  const payload = {
    updatedAt: new Date().toISOString(),
    loggedIn: input.loggedIn,
    userName: input.userName || '',
    role: input.role || '',
    queue: {
      total: live.length,
      waiting: waiting.length,
      consulta: consulta.length,
      rojo: rojo.length,
      items: queueItems,
    },
    pending: {
      source: input.role ? 'role' : 'global',
      label: input.role
        ? `Pendientes de ${input.userName || input.role}`
        : 'Pendientes globales (inicia sesión para filtrar por tu rol)',
      items: input.attentionItems.slice(0, 8).map((item) => ({
        id: item.id,
        title: item.title,
        message: item.message,
        count: item.count ?? 1,
        section: item.section || 'inicio',
      })),
    },
    announcements: input.announcements.slice(0, 5).map((a) => ({
      title: a.title || 'Aviso',
      body: a.body || '',
      fromName: a.fromName || '',
      createdAt: a.createdAt || '',
      active: Boolean(a.active),
    })),
  };

  try {
    bridge.updateWidgets(JSON.stringify(payload));
  } catch {
    /* puente nativo ausente o WebView destruido */
  }
}
