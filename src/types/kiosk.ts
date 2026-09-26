/**
 * MediSwift Hospital Information System (HIS)
 * Public Patient Kiosk & Real-time Traceability Domain Models (Milestone 2)
 */

export type KioskPriority = 'Rojo' | 'Amarillo' | 'Verde';

export interface KioskStatusDetail {
  step: number;
  label: string;
  desc: string;
}

export interface PublicKioskTracingData {
  id: string;
  displayFolio: string;
  maskedName: string;
  estado: string;
  estadoLabel: string;
  estadoDescription: string;
  habitacion?: string;
  camaLabel?: string;
  prioridad?: KioskPriority;
  horaRecepcion?: string;
  queuePosition?: number;
  totalInQueue?: number;
  stepNumber: number;
}

export interface KioskRouteMatch {
  isKiosk: boolean;
  kioskId?: string;
}

export interface KioskQueueContext {
  queuePosition?: number;
  totalInQueue?: number;
}

export interface AuthBoundaryEvaluation {
  allowAccess: boolean;
  componentToRender: 'PublicKioskView' | 'LoginScreen' | 'MainApp';
  triggeredAuthRedirect: boolean;
}
