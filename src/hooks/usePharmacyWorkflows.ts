import { useCallback } from 'react';
import type { User } from 'firebase/auth';
import type { Notification } from '../types';
import type { UserRole } from '../types/auth';
import type { SessionIdentity } from '../types/comms';
import { requestAreaForRole } from '../types/pharmacy';
import type {
  PharmacyRequest,
  PharmacyRequestItem,
  RequestArea,
} from '../types/pharmacy';

export interface UsePharmacyWorkflowsOptions {
  user: User | null;
  effectiveRole: UserRole | null;
  senderName: string;
  sessionIdentity?: SessionIdentity | null;
  canRequestPharmacy: boolean;
  createRequest: (data: {
    patientId: string;
    patientNombre: string;
    area: RequestArea;
    items: PharmacyRequestItem[];
    requestedBy: string;
    requestedByUid: string;
    requestedStaffId?: string | null;
    requesterRole: UserRole;
  }) => Promise<string | void>;

  markAccepted: (id: string, by: string) => Promise<void>;
  markRejected: (id: string, by: string, notes?: string) => Promise<void>;
  markDispatched: (id: string, by: string) => Promise<void>;
  decrementMedStock: (
    medId: string,
    cantidad: number,
    audit: {
      patientId?: string;
      patientNombre?: string;
      requestedBy?: string;
      dispatchedBy: string;
    },
  ) => Promise<void>;
  triggerNotification: (text: string, type?: Notification['type']) => void;
}

export function usePharmacyWorkflows({
  user,
  effectiveRole,
  senderName,
  sessionIdentity = null,
  canRequestPharmacy,
  createRequest,
  markAccepted,
  markRejected,
  markDispatched,
  decrementMedStock,
  triggerNotification,
}: UsePharmacyWorkflowsOptions) {
  const handlePharmacyRequest = useCallback(
    async (patientId: string, patientNombre: string, items: PharmacyRequestItem[]) => {
      if (!user || !effectiveRole || !canRequestPharmacy || !items.length) return;
      await createRequest({
        patientId,
        patientNombre,
        area: requestAreaForRole(effectiveRole),
        items,
        requestedBy: senderName,
        requestedByUid: user.uid,
        requestedStaffId: sessionIdentity?.staffId ?? null,
        requesterRole: effectiveRole,
      });
      triggerNotification('Solicitud enviada a farmacia', 'success');
    },
    [
      user,
      effectiveRole,
      canRequestPharmacy,
      createRequest,
      senderName,
      sessionIdentity,
      triggerNotification,
    ],
  );

  const handleAcceptRequest = useCallback(
    async (request: PharmacyRequest, _notes?: string) => {
      const status = request.status ?? 'pendiente';
      if (status !== 'pendiente') throw new Error('La solicitud ya fue procesada');
      await markAccepted(request.id, senderName);
      triggerNotification('Solicitud aceptada — lista para despacho');
    },
    [markAccepted, senderName, triggerNotification],
  );

  const handleRejectRequest = useCallback(
    async (request: PharmacyRequest, notes?: string) => {
      const status = request.status ?? 'pendiente';
      if (status !== 'pendiente') throw new Error('La solicitud ya fue procesada');
      await markRejected(request.id, senderName, notes);
      triggerNotification('Solicitud rechazada / cancelada', 'warning');
    },
    [markRejected, senderName, triggerNotification],
  );

  const handleDispatchRequest = useCallback(
    async (request: PharmacyRequest, _notes?: string) => {
      const status = request.status ?? 'pendiente';
      if (status !== 'aceptada') {
        throw new Error('Primero debe aceptar la solicitud antes de despachar');
      }
      for (const item of request.items) {
        await decrementMedStock(item.medId, item.cantidad, {
          patientId: request.patientId,
          patientNombre: request.patientNombre,
          requestedBy: request.requestedBy,
          dispatchedBy: senderName,
        });
      }
      await markDispatched(request.id, senderName);
      triggerNotification(
        'Medicamentos despachados e inventario actualizado con registro de trazabilidad',
      );
    },
    [decrementMedStock, markDispatched, senderName, triggerNotification],
  );

  const handlePharmacyAction = useCallback(
    async (
      action: (request: PharmacyRequest, notes?: string) => Promise<void>,
      request: PharmacyRequest,
      notes?: string,
    ) => {
      try {
        await action(request, notes);
      } catch (e) {
        console.error(e);
        triggerNotification(e instanceof Error ? e.message : 'Error en farmacia', 'error');
        throw e;
      }
    },
    [triggerNotification],
  );

  return {
    handlePharmacyRequest,
    handleAcceptRequest,
    handleRejectRequest,
    handleDispatchRequest,
    handlePharmacyAction,
  };
}
