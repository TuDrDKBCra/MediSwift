/**
 * MediSwift Hospital Information System (HIS)
 * Public Patient Kiosk & Real-time Queue Tracing Sanitizer (Milestone 2)
 *
 * Implements strict zero clinical data leakage and privacy-safe public projections
 * for unauthenticated waiting room displays and mobile queue tracking.
 */

import type {
  KioskPriority,
  KioskStatusDetail,
  PublicKioskTracingData,
  KioskRouteMatch,
  KioskQueueContext,
  AuthBoundaryEvaluation,
} from '../types/kiosk';

/**
 * Recognizes unauthenticated public kiosk routes from pathname and search queries.
 * Supports:
 * - /kiosco/:id
 * - /kiosco
 * - ?modulo=kiosco&id=:id
 */
export function isKioskRoute(pathname: string = '', search: string = ''): KioskRouteMatch {
  const trimmedPath = (pathname || '').trim();
  const searchParams = new URLSearchParams(search || '');

  // Path pattern: /kiosco/:id or /kiosco (case-insensitive route prefix, preserving id case)
  const kioskPathMatch = trimmedPath.match(/^\/kiosco(?:\/([^/?#]*)|$|[?#])/i);
  if (kioskPathMatch) {
    const rawId = kioskPathMatch[1];
    return {
      isKiosk: true,
      kioskId: rawId ? decodeURIComponent(rawId) : undefined,
    };
  }

  // Query parameter pattern: ?modulo=kiosco&id=...
  if ((searchParams.get('modulo') || '').toLowerCase() === 'kiosco') {
    return {
      isKiosk: true,
      kioskId: searchParams.get('id') || undefined,
    };
  }

  return { isKiosk: false };
}

export function isPortalRoute(pathname: string = '', search: string = ''): { isPortal: boolean; patientId?: string } {
  const trimmedPath = (pathname || '').trim();
  const searchParams = new URLSearchParams(search || '');

  const portalPathMatch = trimmedPath.match(/^\/portal(?:\/([^/?#]*)|$|[?#])/i);
  if (portalPathMatch) {
    const rawId = portalPathMatch[1];
    return {
      isPortal: true,
      patientId: rawId ? decodeURIComponent(rawId) : undefined,
    };
  }

  if ((searchParams.get('modulo') || '').toLowerCase() === 'portal') {
    return {
      isPortal: true,
      patientId: searchParams.get('id') || undefined,
    };
  }

  return { isPortal: false };
}

/**
 * Simulates and validates AppSecurityBoundary route authorization check.
 * Public kiosk routes bypass authentication without triggering login redirect.
 */
export function evaluateAuthBoundary(routeInfo: KioskRouteMatch, isAuthenticated: boolean): AuthBoundaryEvaluation {
  // If route is public kiosk, unauthenticated access is permitted
  if (routeInfo && routeInfo.isKiosk) {
    return {
      allowAccess: true,
      componentToRender: 'PublicKioskView',
      triggeredAuthRedirect: false,
    };
  }

  // Otherwise, authentication is strictly required
  if (!isAuthenticated) {
    return {
      allowAccess: false,
      componentToRender: 'LoginScreen',
      triggeredAuthRedirect: true,
    };
  }

  return {
    allowAccess: true,
    componentToRender: 'MainApp',
    triggeredAuthRedirect: false,
  };
}

/**
 * Masks patient full name for waiting room privacy (e.g. "Carlos Eduardo Ramírez Mendoza" -> "Carlos R. M.").
 */
export function maskPatientName(patient: any): string {
  if (!patient || typeof patient !== 'object') return 'Paciente';
  const firstName = (patient.primerNombre || patient.nombre || 'Paciente').toString().trim().split(/\s+/)[0];
  const pPaterno = (patient.apellidoPaterno || '').toString().trim();
  const pMaterno = (patient.apellidoMaterno || '').toString().trim();

  let masked = firstName;
  if (pPaterno) {
    masked += ` ${pPaterno.charAt(0).toUpperCase()}.`;
  }
  if (pMaterno) {
    masked += ` ${pMaterno.charAt(0).toUpperCase()}.`;
  }
  return masked;
}

/**
 * Maps hospital states to corresponding visual step (1-6) and descriptive labels.
 */
export function getStatusDetails(estado?: string): KioskStatusDetail {
  const map: Record<string, KioskStatusDetail> = {
    'Registrado': { step: 1, label: 'En Recepción', desc: 'Registro completado, en espera de turno' },
    'Pendiente de autorización': { step: 2, label: 'En Verificación', desc: 'Validando datos y seguro' },
    'En toma de signos vitales': { step: 3, label: 'Triage / Signos', desc: 'Evaluación de signos vitales' },
    'En sala de espera': { step: 3, label: 'Sala de Espera', desc: 'Esperando llamado a consultorio' },
    'En consulta': { step: 4, label: 'En Consulta Médica', desc: 'Atención médica en curso' },
    'En espera de medicamentos': { step: 5, label: 'Farmacia', desc: 'Preparando medicamentos' },
    'Alta': { step: 6, label: 'Alta Médica', desc: 'Proceso de atención finalizado' },
  };
  return (estado && map[estado]) || { step: 1, label: estado || 'En Proceso', desc: 'En atención hospitalaria' };
}

/**
 * Sanitizes patient records for public kiosk and queue display.
 * STRICT ZERO CLINICAL DATA LEAKAGE:
 * Strictly excludes notes, diagnoses, CIE-10, vital signs, prescriptions, finances, contact info.
 */
export function sanitizeForPublicKiosk(
  patient: any,
  queueContext: KioskQueueContext = {}
): PublicKioskTracingData | null {
  if (!patient || typeof patient !== 'object') return null;
 
  const qc = queueContext || {};
  const statusInfo = getStatusDetails(patient.estado);
  const folioPrefijo = patient.folioPrefijo || 'URG';
  const folioNumero = patient.folioNumero || patient.id || '000';
  const displayFolio = `${folioPrefijo}-${folioNumero}`;

  // Safe public tracing payload strictly allowlisted
  const publicData: PublicKioskTracingData = {
    id: patient.id,
    displayFolio,
    maskedName: maskPatientName(patient),
    estado: patient.estado || 'Registrado',
    estadoLabel: statusInfo.label,
    estadoDescription: statusInfo.desc,
    habitacion: patient.habitacion || (patient.camaLabel ? `Cama ${patient.camaLabel}` : 'En Espera'),
    camaLabel: patient.camaLabel || undefined,
    prioridad: (patient.prioridad as KioskPriority) || 'Verde',
    horaRecepcion: patient.horaRecepcion || undefined,
    queuePosition: qc.queuePosition || undefined,
    totalInQueue: qc.totalInQueue || undefined,
    stepNumber: statusInfo.step,
  };

  return publicData;
}
