import { useCallback } from 'react';
import type { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import type { Med, Notification } from '../types';
import type { UserRole } from '../types/auth';
import type { SessionIdentity } from '../types/comms';
import { requestAreaForRole } from '../types/pharmacy';
import type {
  PharmacyRequest,
  PharmacyRequestItem,
  RequestArea,
} from '../types/pharmacy';
import { validateMedicationDispatch } from '../services/pharmacy/inventoryAlertEngine.ts';
import type { MedicationDispatchOptions } from '../types/pharmacyLots.ts';
import { logClinicalEvent } from '../services/clinicalAuditService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';

export interface UsePharmacyWorkflowsOptions {
  user: User | null;
  effectiveRole: UserRole | null;
  senderName: string;
  sessionIdentity?: SessionIdentity | null;
  canRequestPharmacy: boolean;
  medStock?: Med[];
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

  markAccepted: (id: string, by: string, notes?: string) => Promise<void>;
  markRejected?: (id: string, by: string, notes?: string) => Promise<void>;
  markCancelled?: (id: string, by: string, notes?: string) => Promise<void>;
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
  medStock,
  createRequest,
  markAccepted,
  markRejected,
  markCancelled,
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
    async (request: PharmacyRequest, notes?: string) => {
      const status = request.status ?? 'pendiente';
      if (status !== 'pendiente') {
        triggerNotification('La solicitud ya se encuentra procesada', 'warning');
        return;
      }
      await markAccepted(request.id, senderName, notes);
      triggerNotification('Solicitud aceptada — lista para despacho', 'success');
    },
    [markAccepted, senderName, triggerNotification],
  );

  const handleRejectRequest = useCallback(
    async (request: PharmacyRequest, notes?: string) => {
      if (markRejected) {
        await markRejected(request.id, senderName, notes);
      }
      triggerNotification('Solicitud rechazada/denegada por farmacia', 'warning');
    },
    [markRejected, senderName, triggerNotification],
  );

  const handleCancelRequest = useCallback(
    async (request: PharmacyRequest, notes?: string) => {
      const status = request.status ?? 'pendiente';
      if (status !== 'pendiente') {
        triggerNotification('Solo se pueden cancelar solicitudes pendientes', 'warning');
        return;
      }
      if (markCancelled) {
        await markCancelled(request.id, senderName, notes);
      }
      triggerNotification('Solicitud cancelada exitosamente', 'success');
    },
    [markCancelled, senderName, triggerNotification],
  );

  const handleDispatchRequest = useCallback(
    async (
      request: PharmacyRequest,
      options?: MedicationDispatchOptions & { medStock?: Med[] },
    ) => {
      const status = request.status ?? 'pendiente';
      if (status !== 'aceptada') {
        throw new Error('Primero debe aceptar la solicitud antes de despachar');
      }

      const availableMeds = options?.medStock ?? medStock ?? [];

      // Strict validation before executing decrementMedStock
      for (const item of request.items) {
        let foundMed = availableMeds.find((m) => m.id === item.medId);

        if (!foundMed) {
          try {
            const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
            const medsCol = tenantDatabaseBridge.getCollectionNamespace('meds');
            const snap = await getDoc(doc(targetDb, medsCol, item.medId));
            if (snap.exists()) {
              foundMed = { id: snap.id, ...(snap.data() as any) } as Med;
            }
          } catch (e) {
            console.warn(`[PharmacyWorkflows] Could not fetch med doc ${item.medId}:`, e);
          }
        }

        if (foundMed) {
          const validation = validateMedicationDispatch(foundMed, item.cantidad);

          if (!validation.canDispatch && !options?.adminOverride) {
            const reason = validation.reason || `Despacho bloqueado para ${item.medicamento}`;
            triggerNotification(reason, 'error');
            throw new Error(reason);
          }
        }
      }

      for (const item of request.items) {
        await decrementMedStock(item.medId, item.cantidad, {
          patientId: request.patientId,
          patientNombre: request.patientNombre,
          requestedBy: request.requestedBy,
          dispatchedBy: senderName,
        });
        void logClinicalEvent('stock_adjustment', 'farmacia', item.medId, {
          cantidad: item.cantidad,
          medicamento: item.medicamento,
          patientId: request.patientId,
          requestId: request.id,
        });
      }
      await markDispatched(request.id, senderName);
      triggerNotification(
        'Medicamentos despachados e inventario actualizado con registro de trazabilidad',
        'success',
      );
    },
    [decrementMedStock, effectiveRole, markDispatched, medStock, senderName, triggerNotification],
  );

  const handlePharmacyAction = useCallback(
    async (
      action: (request: PharmacyRequest, ...args: any[]) => Promise<void>,
      request: PharmacyRequest,
      ...args: any[]
    ) => {
      try {
        await action(request, ...args);
      } catch (e) {
        console.error('Error en acción de farmacia:', e);
        triggerNotification(e instanceof Error ? e.message : 'Error en farmacia', 'error');
      }
    },
    [triggerNotification],
  );

  return {
    handlePharmacyRequest,
    handleAcceptRequest,
    handleRejectRequest,
    handleCancelRequest,
    handleDispatchRequest,
    handlePharmacyAction,
  };
}
