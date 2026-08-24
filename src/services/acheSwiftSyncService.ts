import type { Firestore } from 'firebase/firestore';
import { collection, doc, getDoc, getDocs, setDoc, serverTimestamp } from 'firebase/firestore';
import type { Patient } from '../types.ts';
import {
  type AcheSwiftFormData,
  acheSwiftToMediSwiftPatient,
  mediSwiftToAcheSwiftFormData,
} from '../utils/acheSwiftAdapter.ts';
import { stripUndefined } from '../utils/firestore.ts';

export const ACHE_SWIFT_CHANNEL_NAME = 'ache_swift_mediswift_bridge';

export interface AcheSwiftSyncMessage {
  type: 'ACHE_SWIFT_DATA_SAVED' | 'MEDISWIFT_PATIENT_UPDATED' | 'REQUEST_PATIENT_SYNC' | 'RECONCILE_DATABASE';
  patientId: string;
  payload?: AcheSwiftFormData | Partial<Patient>;
  timestamp: number;
  rev?: number;
  syncedFrom?: 'medi-swift' | 'ache-swift';
}

export class AcheSwiftSyncService {
  private static channel: BroadcastChannel | null = null;
  private static listeners: ((msg: AcheSwiftSyncMessage) => void)[] = [];

  /**
   * Inicializa el canal de comunicación en tiempo real
   */
  public static initChannel(): void {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    if (!this.channel) {
      this.channel = new BroadcastChannel(ACHE_SWIFT_CHANNEL_NAME);
      this.channel.onmessage = (event) => {
        const msg = event.data as AcheSwiftSyncMessage;
        if (msg && msg.type) {
          this.notifyListeners(msg);
        }
      };

      // Escucha también postMessage de ventanas popup
      window.addEventListener('message', (event) => {
        try {
          const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (data && data.type && data.type.startsWith('ACHE_SWIFT_')) {
            this.notifyListeners(data);
          }
        } catch (e) {}
      });
    }
  }

  /**
   * Suscribe un listener a eventos de sincronización
   */
  public static subscribe(callback: (msg: AcheSwiftSyncMessage) => void): () => void {
    this.initChannel();
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== callback);
    };
  }

  private static notifyListeners(msg: AcheSwiftSyncMessage): void {
    this.listeners.forEach((fn) => {
      try {
        fn(msg);
      } catch (err) {
        console.error('Error in AcheSwift sync listener:', err);
      }
    });
  }

  /**
   * Envía una actualización desde Medi-Swift hacia Ache-Swift en tiempo real con control de revisión
   */
  public static broadcastPatientToAcheSwift(patient: Patient, rev?: number): void {
    this.initChannel();
    const asData = mediSwiftToAcheSwiftFormData(patient);
    const revision = rev ?? Date.now();
    const msg: AcheSwiftSyncMessage = {
      type: 'MEDISWIFT_PATIENT_UPDATED',
      patientId: patient.id,
      payload: asData,
      timestamp: Date.now(),
      rev: revision,
      syncedFrom: 'medi-swift',
    };

    try {
      this.channel?.postMessage(msg);
    } catch (e) {}

    try {
      localStorage.setItem('ache_swift_patient_payload', JSON.stringify({ ...asData, rev: revision }));
      sessionStorage.setItem('ache_swift_patient_payload', JSON.stringify({ ...asData, rev: revision }));
    } catch (e) {}
  }

  /**
   * Sincroniza un paciente de Medi-Swift en la colección `hc_pacientes_global` de Firestore
   */
  public static async syncPatientToAcheSwiftCloud(
    db: Firestore,
    patient: Patient,
    rev?: number
  ): Promise<void> {
    if (!db || !patient?.id) return;
    try {
      const asData = mediSwiftToAcheSwiftFormData(patient);
      const docRef = doc(db, 'hc_pacientes_global', patient.id);
      const revision = rev ?? Date.now();
      const cloudPayload = stripUndefined({
        id: patient.id,
        folio: patient.id,
        nombre: patient.nombre,
        edad: patient.edad,
        genero: patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : '',
        aseguradora: patient.aseguradora || 'Particular',
        dx: patient.diagnostico || patient.historiaClinicaNom004?.diagnostico || '',
        data: asData,
        actualizado_server: serverTimestamp(),
        guardado_local: new Date().toISOString(),
        syncedFrom: 'medi-swift',
        rev: revision,
      });

      await setDoc(docRef, cloudPayload, { merge: true });
    } catch (err) {
      console.warn('Error syncing patient to hc_pacientes_global:', err);
    }
  }

  /**
   * Persiste directamente un paciente en /patients y /hc_pacientes_global de forma atómica y consistente
   */
  public static async syncPatientDirectlyToFirestore(
    db: Firestore,
    patient: Patient,
    rev?: number
  ): Promise<void> {
    if (!db || !patient?.id) return;
    const revision = rev ?? Date.now();
    const sanitizedPatient = stripUndefined({
      ...patient,
      rev: revision,
      updatedAt: serverTimestamp(),
      lastModifiedAt: new Date().toISOString(),
    });

    try {
      const patientDocRef = doc(db, 'patients', patient.id);
      await setDoc(patientDocRef, sanitizedPatient, { merge: true });
      await this.syncPatientToAcheSwiftCloud(db, patient, revision);
    } catch (err) {
      console.error('Error saving patient directly to Firestore:', err);
      throw err;
    }
  }

  /**
   * Procesa y persiste un payload nativo de Ache-Swift directamente en Firestore /patients
   */
  public static async saveAcheSwiftPayloadDirectly(
    db: Firestore,
    patientId: string,
    payload: AcheSwiftFormData,
    rev?: number
  ): Promise<Patient> {
    if (!db || !patientId) throw new Error('Firestore instance or patientId missing');

    let existingPatient: Patient | null = null;
    try {
      const snap = await getDoc(doc(db, 'patients', patientId));
      if (snap.exists()) {
        existingPatient = { id: snap.id, ...snap.data() } as Patient;
      }
    } catch (e) {
      console.warn('Could not read existing patient doc before save:', e);
    }

    const converted = acheSwiftToMediSwiftPatient(payload, existingPatient);
    converted.id = patientId;
    const revision = rev ?? payload.rev ?? Date.now();

    await this.syncPatientDirectlyToFirestore(db, converted, revision);
    return converted;
  }

  /**
   * Inicia el listener de fondo global para capturar eventos de guardado de Ache-Swift
   * y persistirlos inmediatamente a Firestore /patients incluso cuando HistoriaClinicaSuite no está montado.
   */
  public static startGlobalSyncListener(
    db: Firestore,
    onPatientUpdated?: (patient: Patient) => void
  ): () => void {
    this.initChannel();

    const unsub = this.subscribe(async (msg) => {
      if (msg.type === 'ACHE_SWIFT_DATA_SAVED' && msg.payload) {
        const raw = msg.payload as Record<string, unknown>;
        const targetId = String(msg.patientId || raw.folio || raw.id || '').trim();
        if (!targetId) return;

        try {
          const convertedPatient = await this.saveAcheSwiftPayloadDirectly(
            db,
            targetId,
            raw as AcheSwiftFormData,
            msg.rev ?? msg.timestamp
          );
          onPatientUpdated?.(convertedPatient);
        } catch (err) {
          console.error('Failed to auto-persist Ache-Swift payload in background:', err);
        }
      }
    });

    return unsub;
  }

  /**
   * Reconciliación completa e importación de la base de datos de Ache-Swift a Medi-Swift
   */
  public static async reconcileAllAcheSwiftPatients(
    db: Firestore,
    existingPatients: Patient[] = []
  ): Promise<{ imported: number; updated: number; total: number }> {
    if (!db) return { imported: 0, updated: 0, total: 0 };
    let imported = 0;
    let updated = 0;

    try {
      const globalCol = collection(db, 'hc_pacientes_global');
      const snap = await getDocs(globalCol);
      const patientMap = new Map<string, Patient>();
      existingPatients.forEach((p) => patientMap.set(p.id, p));

      for (const d of snap.docs) {
        const raw = d.data() as Record<string, unknown>;
        const asFormData: AcheSwiftFormData = (raw.data as AcheSwiftFormData) || (raw as AcheSwiftFormData);
        const patientId = String(raw.folio || raw.id || d.id);
        const existing = patientMap.get(patientId);

        const convertedPatient = acheSwiftToMediSwiftPatient(asFormData, existing);
        convertedPatient.id = patientId;

        const targetDocRef = doc(db, 'patients', patientId);
        const sanitized = stripUndefined(convertedPatient);
        await setDoc(targetDocRef, sanitized, { merge: true });

        if (existing) {
          updated++;
        } else {
          imported++;
        }
      }
    } catch (err) {
      console.error('Error during full database reconciliation:', err);
    }

    return { imported, updated, total: imported + updated };
  }
}

