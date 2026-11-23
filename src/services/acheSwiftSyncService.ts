import type { Firestore } from 'firebase/firestore';
import { collection, doc, getDoc, getDocs, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import type { Patient } from '../types.ts';
import {
  type AcheSwiftFormData,
  acheSwiftToMediSwiftPatient,
  mediSwiftToAcheSwiftFormData,
  nameDobKey,
  normalizePersonName,
  resolveImportedPatientId,
} from '../utils/acheSwiftAdapter.ts';
import { stripUndefined } from '../utils/firestore.ts';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase.ts';
import { tenantService } from './tenantService.ts';
import { normalizeSwiftTenantId } from '../utils/bootBrandingSync.ts';
import { createTenantStorage, normalizeInstitutionId } from './tenantStorage.ts';
import { tenantDatabaseBridge } from './tenantDatabaseBridge.ts';

export const ACHE_SWIFT_CHANNEL_NAME = 'ache_swift_mediswift_bridge';
export const ACHE_SWIFT_LAN_CHANNEL_NAME = 'hc_medica_ciudad_lan';
export const ACHE_SWIFT_LEGACY_CHANNEL_NAME = 'ache_swift_channel';

export interface AcheSwiftSyncMessage {
  type: 'ACHE_SWIFT_DATA_SAVED' | 'MEDISWIFT_PATIENT_UPDATED' | 'REQUEST_PATIENT_SYNC' | 'RECONCILE_DATABASE' | 'SYNC_PATIENT_ENTRY';
  patientId: string;
  tenantId?: string;
  payload?: AcheSwiftFormData | Partial<Patient>;
  timestamp: number;
  rev?: number;
  syncedFrom?: 'medi-swift' | 'ache-swift';
  folio?: string;
}

export interface AcheClinicNamespace {
  tenantId: string;
  isMedicaCiudad: boolean;
  isFlagship: boolean;
  patientsCol: string;
  pacientesGlobalCol: string;
  colaCol: string;
  localHistorialKeys: string[];
}

export function getAcheClinicNamespace(rawTenantId?: string): AcheClinicNamespace {
  const tenantId = normalizeInstitutionId(rawTenantId || tenantService.getActiveTenant().id);
  const isMedicaCiudad = tenantId === 'medicaciudad';
  const isFlagship = tenantId === 'mediswift-flagship';
  const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', tenantId);
  const acheQueueCol = tenantDatabaseBridge.getCollectionNamespace('ache_queue', tenantId);
  return {
    tenantId,
    isMedicaCiudad,
    isFlagship,
    patientsCol,
    pacientesGlobalCol: acheQueueCol,
    colaCol: acheQueueCol,
    localHistorialKeys: [`ms:v2:${tenantId}:historial`],
  };
}

export class AcheSwiftSyncService {
  private static channel: BroadcastChannel | null = null;
  private static lanChannel: BroadcastChannel | null = null;
  private static altChannel: BroadcastChannel | null = null;
  private static listeners: ((msg: AcheSwiftSyncMessage) => void)[] = [];
  /** Folio cuya hoja está abierta en MediSwift; el persistido lo hace NotaMedicaTab. */
  private static embedPatientId: string | null = null;
  private static messageListenerAttached = false;
  private static storageListenerAttached = false;
  /** Puente v2: Deduplicación en memoria de revisiones (evita efecto ping-pong entre colecciones) */
  private static lastSeenRevByPatient = new Map<string, number>();

  private static revMapKey(tenantId: string, id: string): string {
    return `${normalizeSwiftTenantId(tenantId)}:${id}`;
  }

  public static markPatientRevSeen(id: string | null | undefined, rev: number | undefined, tenantId?: string): void {
    if (!id || !rev) return;
    const key = this.revMapKey(tenantId || tenantService.getActiveTenant().id, id);
    const prev = this.lastSeenRevByPatient.get(key) || 0;
    if (rev > prev) {
      this.lastSeenRevByPatient.set(key, rev);
    }
  }

  public static hasSeenPatientRev(id: string | null | undefined, rev: number | undefined, tenantId?: string): boolean {
    if (!id || !rev) return false;
    const key = this.revMapKey(tenantId || tenantService.getActiveTenant().id, id);
    const prev = this.lastSeenRevByPatient.get(key) || 0;
    return prev >= rev;
  }

  public static setEmbedPatientId(id: string | null): void {
    this.embedPatientId = id;
  }

  public static isEmbedPatient(id: string | null | undefined): boolean {
    return Boolean(id && this.embedPatientId === id);
  }

  public static initChannel(): void {
    if (typeof window === 'undefined') return;

    const handleIncomingMessage = (rawMsg: any) => {
      if (!rawMsg) return;
      let msg: AcheSwiftSyncMessage | null = null;

      if (rawMsg.type === 'SYNC_PATIENT_ENTRY') {
        const payload = rawMsg.payload || rawMsg.entry || rawMsg.data || rawMsg;
        const patientId = String(rawMsg.folio || rawMsg.patientId || payload?.folio || payload?.id || '').trim();
        const rawClinic = rawMsg.institutionId || rawMsg.tenantId || rawMsg.clinicId || payload?.institutionId || payload?.clinicId || '';
        const targetTenant = rawClinic ? normalizeInstitutionId(String(rawClinic)) : normalizeInstitutionId(tenantService.getActiveTenant().id);
        msg = {
          type: 'ACHE_SWIFT_DATA_SAVED',
          patientId,
          tenantId: targetTenant,
          payload,
          timestamp: rawMsg.timestamp || Date.now(),
          rev: rawMsg.rev || payload?.rev || Date.now(),
          syncedFrom: 'ache-swift',
        };
      } else if (rawMsg.type) {
        msg = rawMsg as AcheSwiftSyncMessage;
        if (!msg.patientId && msg.payload) {
          const p = msg.payload as any;
          msg.patientId = String(p.folio || p.id || '').trim();
        }
        const rawClinic = (rawMsg as any).institutionId || rawMsg.tenantId || rawMsg.clinicId || (rawMsg.payload as any)?.institutionId || (rawMsg.payload as any)?.clinicId || '';
        if (rawClinic) {
          msg.tenantId = normalizeInstitutionId(String(rawClinic));
        } else {
          msg.tenantId = normalizeInstitutionId(tenantService.getActiveTenant().id);
        }
      }

      if (msg && msg.type) {
        this.notifyListeners(msg);
      }
    };

    if ('BroadcastChannel' in window) {
      if (!this.channel) {
        try {
          this.channel = new BroadcastChannel(ACHE_SWIFT_CHANNEL_NAME);
          this.channel.onmessage = (event) => handleIncomingMessage(event.data);
        } catch {}
      }

      if (!this.lanChannel) {
        try {
          this.lanChannel = new BroadcastChannel(ACHE_SWIFT_LAN_CHANNEL_NAME);
          this.lanChannel.onmessage = (event) => handleIncomingMessage(event.data);
        } catch {}
      }

      if (!this.altChannel) {
        try {
          this.altChannel = new BroadcastChannel(ACHE_SWIFT_LEGACY_CHANNEL_NAME);
          this.altChannel.onmessage = (event) => handleIncomingMessage(event.data);
        } catch {}
      }
    }

    if (!this.messageListenerAttached) {
      this.messageListenerAttached = true;
      window.addEventListener('message', (event) => {
        try {
          const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (data && data.type && (data.type.startsWith('ACHE_SWIFT_') || data.type === 'SYNC_PATIENT_ENTRY')) {
            handleIncomingMessage(data);
          }
        } catch {}
      });
    }

    if (!this.storageListenerAttached) {
      this.storageListenerAttached = true;
      window.addEventListener('storage', (event) => {
        if (!event.key || !event.newValue) return;
        const tenantKeyMatch = event.key.match(/^ms:v2:([^:]+):ache_swift_patient_payload$/);
        if (tenantKeyMatch || event.key === 'ache_swift_patient_payload') {
          try {
            const parsed = JSON.parse(event.newValue);
            if (parsed && parsed.syncedFrom === 'medi-swift') return;
            if (parsed && (parsed.id || parsed.folio)) {
              const rawClinic =
                parsed.institutionId ||
                parsed.clinicId ||
                parsed.tenantId ||
                (tenantKeyMatch ? tenantKeyMatch[1] : '');
              handleIncomingMessage({
                type: 'ACHE_SWIFT_DATA_SAVED',
                patientId: String(parsed.folio || parsed.id),
                tenantId: rawClinic ? normalizeInstitutionId(String(rawClinic)) : undefined,
                payload: parsed,
                timestamp: Date.now(),
                rev: parsed.rev,
                syncedFrom: 'ache-swift',
              });
            }
          } catch {}
        }
      });
    }
  }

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

  public static broadcastPatientToAcheSwift(patient: Patient, rev?: number, rawTenantId?: string): void {
    this.initChannel();
    const ns = getAcheClinicNamespace(rawTenantId);
    const asData = mediSwiftToAcheSwiftFormData(patient);
    const revision = rev ?? Date.now();
    this.markPatientRevSeen(patient.id, revision, ns.tenantId);

    const msg: AcheSwiftSyncMessage = {
      type: 'MEDISWIFT_PATIENT_UPDATED',
      patientId: patient.id,
      tenantId: ns.tenantId,
      payload: asData,
      timestamp: Date.now(),
      rev: revision,
      syncedFrom: 'medi-swift',
    };

    const lanMsg = {
      type: 'SYNC_PATIENT_ENTRY',
      folio: patient.id,
      tenantId: ns.tenantId,
      clinicId: ns.tenantId,
      institutionId: ns.tenantId,
      payload: asData,
      timestamp: Date.now(),
      rev: revision,
    };

    try {
      this.channel?.postMessage(msg);
    } catch {}
    try {
      this.lanChannel?.postMessage(lanMsg);
    } catch {}
    try {
      this.altChannel?.postMessage(msg);
    } catch {}

    try {
      const storage = createTenantStorage(ns.tenantId);
      const payloadObj = {
        ...asData,
        papelera: Boolean(patient.anulado),
        rev: revision,
        clinicId: ns.tenantId,
        tenantId: ns.tenantId,
        institutionId: ns.tenantId,
        syncedFrom: 'medi-swift',
      };
      storage.setJSON('ache_swift_patient_payload', payloadObj);
      storage.setItem('ache_swift_last_sync', Date.now().toString());
    } catch {}
  }

  public static async syncPatientToAcheSwiftCloud(
    db: Firestore,
    patient: Patient,
    rev?: number,
    rawTenantId?: string,
  ): Promise<void> {
    if (!db || !patient?.id) return;
    const ns = getAcheClinicNamespace(rawTenantId);
    try {
      const asData = mediSwiftToAcheSwiftFormData(patient);
      const docRef = doc(db, ns.pacientesGlobalCol, patient.id);
      const revision = rev ?? Date.now();
      const isAnulado = Boolean(patient.anulado);
      const cloudPayload = stripUndefined({
        id: patient.id,
        folio: patient.id,
        clinicId: ns.tenantId,
        institutionId: ns.tenantId,
        nombre: patient.nombre,
        edad: patient.edad,
        genero: patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : '',
        aseguradora: patient.aseguradora || 'Particular',
        dx: patient.diagnostico || patient.historiaClinicaNom004?.diagnostico || '',
        papelera: isAnulado,
        deletedAt: isAnulado ? (patient.anuladoAt || new Date().toISOString()) : null,
        deletedReason: isAnulado ? (patient.anuladoMotivo || 'Anulación lógica desde MediSwift') : null,
        data: asData,
        actualizado_server: serverTimestamp(),
        guardado_local: new Date().toISOString(),
        syncedFrom: 'medi-swift',
        rev: revision,
      });

      await setDoc(docRef, cloudPayload, { merge: true });
      const bridge = await getAcheSwiftBridge();
      if (bridge?.db) {
        await setDoc(doc(bridge.db, ns.pacientesGlobalCol, patient.id), cloudPayload, { merge: true });
        await setDoc(
          doc(bridge.db, ns.patientsCol, patient.id),
          stripUndefined({
            ...patient,
            anulado: isAnulado,
            ...(isAnulado ? {} : { anuladoAt: null, anuladoMotivo: null }),
            rev: revision,
            lastModifiedAt: new Date().toISOString(),
          }),
          { merge: true }
        ).catch(() => {});
      }
    } catch (err) {
      console.warn(`Error syncing patient to ${ns.pacientesGlobalCol}:`, err);
    }
  }

  public static async syncPatientDirectlyToFirestore(
    db: Firestore,
    patient: Patient,
    rev?: number,
    rawTenantId?: string,
  ): Promise<void> {
    if (!db || !patient?.id) return;
    const ns = getAcheClinicNamespace(rawTenantId);
    const revision = rev ?? Date.now();
    const isAnulado = Boolean(patient.anulado);
    const sanitizedPatient = stripUndefined({
      ...patient,
      anulado: isAnulado,
      ...(isAnulado ? {} : { anuladoAt: null, anuladoMotivo: null }),
      rev: revision,
      updatedAt: serverTimestamp(),
      lastModifiedAt: new Date().toISOString(),
    });

    try {
      const patientDocRef = doc(db, ns.patientsCol, patient.id);
      await setDoc(patientDocRef, sanitizedPatient, { merge: true });
      await this.syncPatientToAcheSwiftCloud(db, patient, revision, ns.tenantId);
    } catch (err) {
      console.error(`Error saving patient directly to Firestore (${ns.patientsCol}):`, err);
      throw err;
    }
  }

  public static async syncPatientPapeleraToAcheSwiftCloud(
    db: Firestore,
    patientId: string,
    isPapelera: boolean,
    rawTenantId?: string,
    meta?: { actorNombre?: string; motivo?: string },
  ): Promise<void> {
    if (!db || !patientId) return;
    const ns = getAcheClinicNamespace(rawTenantId);
    const revision = Date.now();
    this.markPatientRevSeen(patientId, revision, ns.tenantId);

    const cloudPayload = stripUndefined({
      id: patientId,
      folio: patientId,
      clinicId: ns.tenantId,
      institutionId: ns.tenantId,
      papelera: isPapelera,
      deletedAt: isPapelera ? new Date().toISOString() : null,
      deletedReason: isPapelera ? (meta?.motivo || 'Anulación lógica desde MediSwift') : null,
      deletedBy: meta?.actorNombre || '',
      actualizado_server: serverTimestamp(),
      guardado_local: new Date().toISOString(),
      syncedFrom: 'medi-swift',
      rev: revision,
    });

    try {
      await setDoc(doc(db, ns.pacientesGlobalCol, patientId), cloudPayload, { merge: true });
      const bridge = await getAcheSwiftBridge();
      if (bridge?.db) {
        await setDoc(doc(bridge.db, ns.pacientesGlobalCol, patientId), cloudPayload, { merge: true });
      }
    } catch (err) {
      console.warn(`Error syncing patient papelera to ${ns.pacientesGlobalCol}:`, err);
    }

    const msg: AcheSwiftSyncMessage = {
      type: 'ACHE_SWIFT_DATA_SAVED',
      patientId,
      tenantId: ns.tenantId,
      payload: { id: patientId, folio: patientId, papelera: isPapelera, rev: revision, institutionId: ns.tenantId } as any,
      timestamp: Date.now(),
      rev: revision,
      syncedFrom: 'medi-swift',
    };

    const lanMsg = {
      type: 'SYNC_PATIENT_ENTRY',
      folio: patientId,
      tenantId: ns.tenantId,
      clinicId: ns.tenantId,
      institutionId: ns.tenantId,
      payload: { id: patientId, folio: patientId, papelera: isPapelera, rev: revision, institutionId: ns.tenantId },
      timestamp: Date.now(),
      rev: revision,
    };

    try { this.channel?.postMessage(msg); } catch {}
    try { this.lanChannel?.postMessage(lanMsg); } catch {}
    try { this.altChannel?.postMessage(msg); } catch {}

    try {
      const storage = createTenantStorage(ns.tenantId);
      storage.setJSON('ache_swift_patient_payload', {
        id: patientId,
        folio: patientId,
        papelera: isPapelera,
        rev: revision,
        institutionId: ns.tenantId,
        clinicId: ns.tenantId,
        tenantId: ns.tenantId,
        syncedFrom: 'medi-swift',
      });
    } catch {}
  }

  public static parseAcheSwiftCloudDoc(
    docId: string,
    raw: Record<string, unknown>,
  ): AcheSwiftFormData {
    const nested = (raw.data as AcheSwiftFormData) || {};
    return {
      ...raw,
      ...nested,
      id: String(nested.id || raw.folio || raw.id || docId),
      folio: String(nested.folio || raw.folio || raw.id || docId),
      nombre: String(nested.nombre || raw.nombre || ''),
      rev: Number(nested.rev || raw.rev || 0) || undefined,
    };
  }

  public static incomingRevIsStale(incomingRev: number, existing?: Patient | null): boolean {
    if (!existing) return false;
    if (!incomingRev) return true;
    const existingRev = Number(existing.rev || existing.acheSwift?.rev || 0);
    if (!existingRev) return false;
    return incomingRev <= existingRev;
  }

  public static async ingestAcheSwiftCloudPayload(
    db: Firestore,
    docId: string,
    raw: Record<string, unknown>,
    existing?: Patient | null,
    rawTenantId?: string,
  ): Promise<Patient | null> {
    if (!db || !docId) return null;
    const ns = getAcheClinicNamespace(rawTenantId);

    // Si el documento trae clinicId explícito de otra clínica, rechazarlo
    if (typeof raw.clinicId === 'string' && raw.clinicId.trim()) {
      const incomingClinic = normalizeSwiftTenantId(raw.clinicId);
      if (incomingClinic !== ns.tenantId) return null;
    }

    let current = existing || null;
    if (!current) {
      try {
        const snap = await getDoc(doc(db, ns.patientsCol, docId));
        if (snap.exists()) current = { id: snap.id, ...snap.data() } as Patient;
      } catch {
        /* lectura previa opcional */
      }
    }

    const asFormData = this.parseAcheSwiftCloudDoc(docId, raw);
    const incomingRev = Number(asFormData.rev || 0);

    // Paridad Bidireccional de Papelera: Si en Ache-Swift se manda a papelera, marcar anulado en MediSwift
    const isIncomingPapelera = raw.papelera === true || raw.deleted === true;
    if (isIncomingPapelera) {
      if (incomingRev) this.markPatientRevSeen(docId, incomingRev, ns.tenantId);
      if (current && !current.anulado) {
        const deletedPatient: Patient = {
          ...current,
          anulado: true,
          anuladoAt: (raw.deletedAt as string) || new Date().toISOString(),
          anuladoMotivo: (raw.deletedReason as string) || 'Eliminado desde Ache-Swift (papelera)',
          rev: incomingRev || Date.now(),
        };
        try {
          await setDoc(doc(db, ns.patientsCol, docId), stripUndefined(deletedPatient), { merge: true });
        } catch {}
        return deletedPatient;
      }
      return null;
    }

    // Si el paciente estaba anulado en MediSwift pero viene restaurado en la nube con mayor rev, restaurar
    let isRestoring = false;
    if (current?.anulado) {
      if (!isIncomingPapelera && incomingRev && incomingRev > Number(current.rev || 0)) {
        isRestoring = true;
      } else {
        return null;
      }
    }

    if (raw.syncedFrom === 'medi-swift' && incomingRev && this.hasSeenPatientRev(docId, incomingRev, ns.tenantId)) return null;
    if (this.hasSeenPatientRev(docId, incomingRev, ns.tenantId)) return null;
    if (this.incomingRevIsStale(incomingRev, current)) return null;
    this.markPatientRevSeen(docId, incomingRev, ns.tenantId);
    try {
      const converted = acheSwiftToMediSwiftPatient(asFormData, current);
      converted.id = docId;
      if (isRestoring) {
        converted.anulado = false;
        delete converted.anuladoAt;
        delete converted.anuladoMotivo;
      }
      if (converted.acheSwift) {
        converted.acheSwift.source = current ? (current.acheSwift?.source || 'ache-swift') : 'import';
      }
      await this.syncPatientDirectlyToFirestore(db, converted, incomingRev || Date.now(), ns.tenantId);
      return converted;
    } catch (err) {
      console.warn('Ingest AcheSwift cloud:', err);
      return null;
    }
  }

  public static startAcheSwiftCloudListener(
    msDb: Firestore,
    getExisting: (id: string) => Patient | undefined,
    onPatient: (patient: Patient) => void,
    rawTenantId?: string,
  ): () => void {
    const ns = getAcheClinicNamespace(rawTenantId);
    let unsub: (() => void) | null = null;
    let cancelled = false;

    void getAcheSwiftBridge().then((bridge) => {
      if (!bridge?.db || cancelled) return;
      try {
        unsub = onSnapshot(
          collection(bridge.db, ns.pacientesGlobalCol),
          (snapshot) => {
            if (cancelled) return;
            snapshot.docChanges().forEach((change) => {
              if (change.type === 'removed') return;
              const id = change.doc.id;
              const raw = change.doc.data() as Record<string, unknown>;
              void this.ingestAcheSwiftCloudPayload(msDb, id, raw, getExisting(id) || null, ns.tenantId).then(
                (patient) => {
                  if (!cancelled && patient) onPatient(patient);
                },
              );
            });
          },
          (err) => {
            console.warn(`Listener AcheSwift ${ns.pacientesGlobalCol}:`, err);
          },
        );
      } catch (err) {
        console.warn('No se pudo abrir el listener AcheSwift:', err);
      }
    });

    return () => {
      cancelled = true;
      try {
        unsub?.();
      } catch {
        /* ignore */
      }
    };
  }

  public static async saveAcheSwiftPayloadDirectly(
    db: Firestore,
    patientId: string,
    payload: AcheSwiftFormData,
    rev?: number,
    rawTenantId?: string,
  ): Promise<Patient> {
    if (!db || !patientId) throw new Error('Firestore instance or patientId missing');
    const ns = getAcheClinicNamespace(rawTenantId);

    let existingPatient: Patient | null = null;
    try {
      const snap = await getDoc(doc(db, ns.patientsCol, patientId));
      if (snap.exists()) {
        existingPatient = { id: snap.id, ...snap.data() } as Patient;
      }
    } catch (e) {
      console.warn('Could not read existing patient doc before save:', e);
    }

    const payloadRecord = payload as Record<string, unknown>;
    const isPayloadPapelera = payloadRecord.papelera === true || payloadRecord.deleted === true;
    const revision = rev ?? payload.rev ?? Date.now();
    this.markPatientRevSeen(patientId, revision, ns.tenantId);

    if (isPayloadPapelera && existingPatient) {
      const deletedPatient: Patient = {
        ...existingPatient,
        anulado: true,
        anuladoAt: String(payloadRecord.deletedAt || new Date().toISOString()),
        anuladoMotivo: String(payloadRecord.deletedReason || 'Eliminado desde Ache-Swift (papelera)'),
        rev: revision,
      };
      await this.syncPatientDirectlyToFirestore(db, deletedPatient, revision, ns.tenantId);
      return deletedPatient;
    }

    const converted = acheSwiftToMediSwiftPatient(payload, existingPatient);
    converted.id = patientId;
    if (existingPatient?.anulado && payloadRecord.papelera === false) {
      converted.anulado = false;
      delete converted.anuladoAt;
      delete converted.anuladoMotivo;
    }

    await this.syncPatientDirectlyToFirestore(db, converted, revision, ns.tenantId);
    return converted;
  }

  public static startGlobalSyncListener(
    db: Firestore,
    onPatientUpdated?: (patient: Patient) => void,
    rawTenantId?: string,
  ): () => void {
    this.initChannel();
    const ns = getAcheClinicNamespace(rawTenantId);

    const unsub = this.subscribe(async (msg) => {
      if (msg.type === 'ACHE_SWIFT_DATA_SAVED' && msg.payload) {
        if (msg.syncedFrom === 'medi-swift') return;
        if (msg.tenantId && normalizeSwiftTenantId(msg.tenantId) !== ns.tenantId) {
          return;
        }
        const raw = msg.payload as Record<string, unknown>;
        const targetId = String(msg.patientId || raw.folio || raw.id || '').trim();
        if (!targetId) return;
        const incomingRev = msg.rev ?? (typeof raw.rev === 'number' ? raw.rev : undefined);
        if (incomingRev && this.hasSeenPatientRev(targetId, incomingRev, ns.tenantId)) return;
        if (this.embedPatientId && this.embedPatientId === targetId) return;

        try {
          const convertedPatient = await this.saveAcheSwiftPayloadDirectly(
            db,
            targetId,
            raw as AcheSwiftFormData,
            msg.rev ?? msg.timestamp,
            ns.tenantId,
          );
          onPatientUpdated?.(convertedPatient);
        } catch (err) {
          console.error('Failed to auto-persist Ache-Swift payload in background:', err);
        }
      }
    });

    return unsub;
  }

  public static async reconcileAllAcheSwiftPatients(
    db: Firestore,
    existingPatients: Patient[] = [],
    rawTenantId?: string,
  ): Promise<{ imported: number; updated: number; skipped: number; total: number }> {
    if (!db) return { imported: 0, updated: 0, skipped: 0, total: 0 };
    const ns = getAcheClinicNamespace(rawTenantId);
    let imported = 0;
    let updated = 0;
    let skipped = 0;

    const patientMap = new Map<string, Patient>();
    const nameDobIndex = new Map<string, string>();
    const nameIndex = new Map<string, string>();
    const nameAmbiguous = new Set<string>();
    const indexPatient = (p: Patient) => {
      if (!p?.id) return;
      patientMap.set(p.id, p);
      const dobKey = nameDobKey(p.nombre, p.fechaNacimiento);
      if (p.nombre && String(p.fechaNacimiento || '').slice(0, 10)) nameDobIndex.set(dobKey, p.id);
      const nk = normalizePersonName(p.nombre);
      if (!nk || nameAmbiguous.has(nk)) return;
      const prev = nameIndex.get(nk);
      if (!prev) nameIndex.set(nk, p.id);
      else if (prev !== p.id) {
        nameIndex.delete(nk);
        nameAmbiguous.add(nk);
      }
    };
    try {
      const live = await getDocs(collection(db, ns.patientsCol));
      live.forEach((d) => indexPatient({ id: d.id, ...d.data() } as Patient));
    } catch (err) {
      console.warn(`Reconcile: no se pudieron leer /${ns.patientsCol}`, err);
    }
    existingPatients.forEach(indexPatient);

    const ingest = async (asFormData: AcheSwiftFormData, fallbackId: string) => {
      const incomingId = String(asFormData.folio || asFormData.id || fallbackId).trim();
      if (!incomingId) {
        skipped += 1;
        return;
      }
      const preview = acheSwiftToMediSwiftPatient(asFormData, patientMap.get(incomingId));
      const { targetId } = resolveImportedPatientId({
        incomingId,
        nombre: preview.nombre,
        fechaNacimiento: preview.fechaNacimiento || String(asFormData.fnac || asFormData.fechaNacimiento || ''),
        existingIds: patientMap,
        nameDobIndex,
        nameIndex,
      });
      if (!targetId) {
        skipped += 1;
        return;
      }
      const existed = patientMap.has(targetId);
      const existingP = patientMap.get(targetId);
      if (existingP?.anulado) {
        skipped += 1;
        return;
      }
      const incomingRev = Number(asFormData.rev || 0);
      const existingRev = Number(existingP?.rev || existingP?.acheSwift?.rev || 0);
      const hasClinical = Boolean(
        existingP?.acheSwift?.data && Object.keys(existingP.acheSwift.data).length > 0,
      );
      if (existed && hasClinical && incomingRev && existingRev && incomingRev <= existingRev) {
        skipped += 1;
        return;
      }
      try {
        const merged = acheSwiftToMediSwiftPatient(asFormData, existingP);
        merged.id = targetId;
        if (merged.acheSwift) merged.acheSwift.source = existed ? 'ache-swift' : 'import';
        await setDoc(
          doc(db, ns.patientsCol, merged.id),
          stripUndefined(merged as unknown as Record<string, unknown>),
          { merge: true },
        );
        indexPatient(merged);
        if (existed) updated += 1;
        else imported += 1;
      } catch {
        skipped += 1;
      }
    };

    const buckets = new Map<string, AcheSwiftFormData[]>();
    const queue = (asFormData: AcheSwiftFormData, fallbackId: string) => {
      const incomingId = String(asFormData.folio || asFormData.id || fallbackId).trim();
      if (!incomingId) {
        skipped += 1;
        return;
      }
      const preview = acheSwiftToMediSwiftPatient({ ...asFormData, id: incomingId }, null);
      const dob = String(preview.fechaNacimiento || asFormData.fnac || asFormData.fechaNacimiento || '').slice(0, 10);
      const normName = normalizePersonName(preview.nombre);
      // Nunca agrupar ni mezclar historias clínicas distintas por solo nombre sin DOB
      const key = normName && dob ? `${normName}|${dob}` : incomingId;
      const list = buckets.get(key) ?? [];
      list.push({ ...asFormData, id: incomingId, folio: asFormData.folio || incomingId });
      buckets.set(key, list);
    };

    const pullHcGlobal = async (source: Firestore | null | undefined) => {
      if (!source) return;
      try {
        const snap = await getDocs(collection(source, ns.pacientesGlobalCol));
        for (const d of snap.docs) {
          const raw = d.data() as Record<string, unknown>;
          if (typeof raw.clinicId === 'string' && raw.clinicId.trim()) {
            if (normalizeSwiftTenantId(raw.clinicId) !== ns.tenantId) continue;
          }
          if (raw.papelera === true || raw.deleted === true) {
            skipped += 1;
            continue;
          }
          const nested = (raw.data as AcheSwiftFormData) || {};
          const asFormData: AcheSwiftFormData = {
            ...raw,
            ...nested,
            id: String(nested.id || raw.folio || raw.id || d.id),
            folio: String(nested.folio || raw.folio || raw.id || d.id),
            nombre: String(nested.nombre || raw.nombre || ''),
          };
          queue(asFormData, d.id);
        }
      } catch (err) {
        console.error(`Error during ${ns.pacientesGlobalCol} reconciliation:`, err);
      }
    };

    await pullHcGlobal(db);
    const bridge = await getAcheSwiftBridge();
    await pullHcGlobal(bridge?.db ?? null);

    const storage = createTenantStorage(ns.tenantId);
    const localHistorial = storage.getJSON<Array<Record<string, unknown>>>('historial') || [];
    for (const item of localHistorial) {
      if (item?.papelera) continue;
      const data = (item.data as AcheSwiftFormData) || (item as AcheSwiftFormData);
      const id = String(item.id || data.folio || data.id || '').trim();
      if (!id) continue;
      queue({ ...data, id, folio: data.folio || id, nombre: data.nombre || String(item.nombre || '') }, id);
    }

    for (const list of buckets.values()) {
      list.sort((a, b) => Number(b.rev || 0) - Number(a.rev || 0));
      const latest = list[0];
      await ingest(latest, String(latest.id || latest.folio || ''));
    }

    // Reconciliación inversa: asegurar que pacientes activos de MediSwift ausentes o más recientes que en hc_pacientes_global se reflejen en AcheSwift
    const toPush: Patient[] = [];
    for (const p of patientMap.values()) {
      if (!p || !p.id || p.anulado) continue;
      const dob = String(p.fechaNacimiento || '').slice(0, 10);
      const normName = normalizePersonName(p.nombre);
      const compositeKey = normName && dob ? `${normName}|${dob}` : p.id;
      const bucketList =
        buckets.get(compositeKey) ||
        buckets.get(p.id) ||
        (normName ? buckets.get(normName) : undefined);
      const bucketMaxRev = bucketList?.length
        ? Math.max(...bucketList.map((b) => Number(b.rev || 0)))
        : 0;
      const pRev = Number(p.rev || p.acheSwift?.rev || 0);
      if (!bucketList?.length || (pRev && pRev > bucketMaxRev)) {
        toPush.push(p);
      }
    }

    if (toPush.length > 0) {
      for (const p of toPush) {
        try {
          const pRev = Number(p.rev || p.acheSwift?.rev || 0) || Date.now();
          await this.syncPatientToAcheSwiftCloud(db, p, pRev, ns.tenantId);
        } catch {}
      }
    }

    return { imported, updated, skipped, total: imported + updated };
  }
}
