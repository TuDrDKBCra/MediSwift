import { useEffect, useState, useCallback } from 'react';
import type { Firestore } from 'firebase/firestore';
import type { Patient } from '../types';
import {
  AcheSwiftSyncService,
  type AcheSwiftSyncMessage,
} from '../services/acheSwiftSyncService';
import {
  acheSwiftToMediSwiftPatient,
  assembleFullName,
  isAchePatientDocument,
  samePersonName,
  type AcheSwiftFormData,
} from '../utils/acheSwiftAdapter';

interface UseAcheSwiftSyncProps {
  db: Firestore | null;
  activePatient?: Patient | null;
  onPatientUpdated?: (patient: Patient) => void;
  patients?: Patient[];
}

export function useAcheSwiftSync({
  db,
  activePatient,
  onPatientUpdated,
  patients = [],
}: UseAcheSwiftSyncProps) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'connected' | 'syncing' | 'error'>('connected');

  // Escuchar mensajes en tiempo real desde ventanas o pestañas de Ache-Swift
  useEffect(() => {
    const unsubscribe = AcheSwiftSyncService.subscribe((msg: AcheSwiftSyncMessage) => {
      if (msg.type === 'ACHE_SWIFT_DATA_SAVED' && msg.payload) {
        setSyncStatus('syncing');
        const asFormData = msg.payload as AcheSwiftFormData;
        const targetId = msg.patientId || asFormData.folio || asFormData.id;

        if (
          activePatient &&
          activePatient.id === targetId &&
          isAchePatientDocument(asFormData as Record<string, unknown>) &&
          samePersonName(assembleFullName(asFormData), activePatient.nombre)
        ) {
          const updated = acheSwiftToMediSwiftPatient(asFormData, activePatient);
          if (onPatientUpdated) {
            onPatientUpdated(updated);
          }
        }

        setLastSyncTime(new Date());
        setSyncStatus('connected');
      }
    });

    return () => {
      unsubscribe();
    };
  }, [activePatient, onPatientUpdated]);

  // Reconciliación completa de base de datos bajo demanda
  const reconcileDatabase = useCallback(async () => {
    if (!db) return { imported: 0, updated: 0, total: 0 };
    setIsSyncing(true);
    setSyncStatus('syncing');
    try {
      const stats = await AcheSwiftSyncService.reconcileAllAcheSwiftPatients(db, patients);
      setLastSyncTime(new Date());
      setSyncStatus('connected');
      return stats;
    } catch (err) {
      console.error('Error reconciling databases:', err);
      setSyncStatus('error');
      return { imported: 0, updated: 0, total: 0 };
    } finally {
      setIsSyncing(false);
    }
  }, [db, patients]);

  return {
    syncStatus,
    isSyncing,
    lastSyncTime,
    reconcileDatabase,
  };
}
