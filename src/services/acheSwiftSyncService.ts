import type { Firestore } from 'firebase/firestore';
import { collection, doc, getDoc, getDocs, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import type { Patient } from '../types.ts';
import {
  type AcheSwiftFormData,
  acheReconcileBucketKey,
  acheSwiftToMediSwiftPatient,
  assembleFullName,
  attachAcheDocumentAsEvent,
  isAchePatientDocument,
  mediSwiftToAcheSwiftFormData,
  nameDobKey,
  normalizePersonName,
  resolveAchePatientId,
  resolveImportedPatientId,
  samePersonName,
} from '../utils/acheSwiftAdapter.ts';
import { stripUndefined } from '../utils/firestore.ts';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase.ts';
import { tenantService } from './tenantService.ts';
import { normalizeSwiftTenantId } from '../utils/bootBrandingSync.ts';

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
  const tenantId = normalizeSwiftTenantId(rawTenantId || tenantService.getActiveTenant().id);
  const isMedicaCiudad = tenantId === 'medicaciudad';
  const isFlagship = tenantId === 'mediswift-flagship';
  return {
    tenantId,
    isMedicaCiudad,
    isFlagship,
    patientsCol: isMedicaCiudad ? 'patients' : isFlagship ? 'mediswift_patients' : `hosp_${tenantId}_patients`,
    pacientesGlobalCol: isMedicaCiudad
      ? 'hc_pacientes_global'
      : isFlagship
        ? 'mediswift_hc_pacientes_global'
        : `hosp_${tenantId}_hc_pacientes_global`,
    colaCol: isMedicaCiudad
      ? 'cola_recepcion'
      : isFlagship
        ? 'mediswift_cola_recepcion'
        : `hosp_${tenantId}_cola_recepcion`,
    localHistorialKeys: isMedicaCiudad
      ? ['hc_historial', 'hc_historial_v1']
      : [`hc_historial:${tenantId}`],
  };
}

export class AcheSwiftSyncService {
  private static channel: BroadcastChannel | null = null;
  private static lanChannel: BroadcastChannel | null = null;
  private static altChannel: BroadcastChannel | null = null;
  private static listeners: ((msg: AcheSwiftSyncMessage) => void)[] = [];
  /** Folio cuya hoja está abierta en MediSwift; el persistido lo hace NotaMedicaTab. */
  private static embedPatientId: string | null = null;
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
        const rawClinic = rawMsg.tenantId || rawMsg.clinicId || payload?.clinicId || '';
        msg = {
          type: 'ACHE_SWIFT_DATA_SAVED',
          patientId,
          tenantId: rawClinic ? normalizeSwiftTenantId(String(rawClinic)) : undefined,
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
        const rawClinic = rawMsg.tenantId || rawMsg.clinicId || (rawMsg.payload as any)?.clinicId || '';
        if (rawClinic) {
          msg.tenantId = normalizeSwiftTenantId(String(rawClinic));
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

    window.addEventListener('message', (event) => {
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data && data.type && (data.type.startsWith('ACHE_SWIFT_') || data.type === 'SYNC_PATIENT_ENTRY')) {
          handleIncomingMessage(data);
        }
      } catch {}
    });

    if (!this.storageListenerAttached) {
      this.storageListenerAttached = true;
      window.addEventListener('storage', (event) => {
        if (event.key?.startsWith('ache_swift_patient_payload') && event.newValue) {
          try {
            const parsed = JSON.parse(event.newValue);
            if (parsed && (parsed.id || parsed.folio)) {
              const rawClinic = parsed.clinicId || parsed.tenantId || '';
              handleIncomingMessage({
                type: 'ACHE_SWIFT_DATA_SAVED',
                patientId: String(parsed.folio || parsed.id),
                tenantId: rawClinic ? normalizeSwiftTenantId(String(rawClinic)) : undefined,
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
      const payloadStr = JSON.stringify({ ...asData, rev: revision, clinicId: ns.tenantId, tenantId: ns.tenantId });
      const scopedKey = ns.isMedicaCiudad ? 'ache_swift_patient_payload' : `ache_swift_patient_payload:${ns.tenantId}`;
      localStorage.setItem(scopedKey, payloadStr);
      localStorage.setItem('ache_swift_last_sync', Date.now().toString());
      sessionStorage.setItem(scopedKey, payloadStr);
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
      const cloudPayload = stripUndefined({
        id: patient.id,
        folio: patient.id,
        clinicId: ns.tenantId,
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
      const bridge = await getAcheSwiftBridge();
      if (bridge?.db) {
        await setDoc(doc(bridge.db, ns.pacientesGlobalCol, patient.id), cloudPayload, { merge: true });
        await setDoc(
          doc(bridge.db, ns.patientsCol, patient.id),
          stripUndefined({
            ...patient,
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
    const sanitizedPatient = stripUndefined({
      ...patient,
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
      payload: { id: patientId, folio: patientId, papelera: isPapelera, rev: revision } as any,
      timestamp: Date.now(),
      rev: revision,
      syncedFrom: 'medi-swift',
    };

    const lanMsg = {
      type: 'SYNC_PATIENT_ENTRY',
      folio: patientId,
      tenantId: ns.tenantId,
      clinicId: ns.tenantId,
      payload: { id: patientId, folio: patientId, papelera: isPapelera, rev: revision },
      timestamp: Date.now(),
      rev: revision,
    };

    try { this.channel?.postMessage(msg); } catch {}
    try { this.lanChannel?.postMessage(lanMsg); } catch {}
    try { this.altChannel?.postMessage(msg); } catch {}
  }

  public static parseAcheSwiftCloudDoc(
    docId: string,
    raw: Record<string, unknown>,
  ): AcheSwiftFormData {
    const nested = (raw.data as AcheSwiftFormData) || {};
    const { patientId } = resolveAchePatientId(docId, raw);
    return {
      ...raw,
      ...nested,
      id: patientId || docId,
      // Folio del PACIENTE (no el id del documento); vacío si el documento no tiene paciente.
      folio: patientId,
      nombre: String(nested.nombre || raw.nombre || ''),
      rev: Number(nested.rev || raw.rev || 0) || undefined,
    };
  }

  /**
   * Decide si un payload de AcheSwift puede escribirse sobre el paciente existente.
   * Rechaza revisiones viejas y payloads cuyo nombre no es el del paciente (folio prestado).
   */
  public static shouldRejectAchePayload(
    incomingRev: number,
    incomingNombre: string,
    existing?: Patient | null,
  ): 'stale' | 'name_mismatch' | null {
    if (!existing) return null;
    if (this.incomingRevIsStale(incomingRev, existing)) return 'stale';
    if (incomingNombre && existing.nombre && !samePersonName(incomingNombre, existing.nombre)) return 'name_mismatch';
    return null;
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

    // El paciente se identifica por su folio, no por el id del documento de AcheSwift.
    const { patientId, isPatientDoc } = resolveAchePatientId(docId, raw);
    if (!patientId) return null; // documento sin paciente (p. ej. solicitud vieja sin folio): no crea paciente

    let current = existing && existing.id === patientId ? existing : null;
    if (!current) {
      try {
        const snap = await getDoc(doc(db, ns.patientsCol, patientId));
        if (snap.exists()) current = { id: snap.id, ...snap.data() } as Patient;
      } catch {
        /* lectura previa opcional */
      }
    }

    const asFormData = this.parseAcheSwiftCloudDoc(docId, raw);
    const incomingRev = Number(asFormData.rev || 0);

    // Paridad Bidireccional de Papelera: solo el expediente del paciente (no una solicitud) anula al paciente
    const isIncomingPapelera = raw.papelera === true || raw.deleted === true;
    if (isIncomingPapelera) {
      if (isPatientDoc && patientId === docId && current && !current.anulado) {
        const deletedPatient: Patient = {
          ...current,
          anulado: true,
          anuladoAt: (raw.deletedAt as string) || new Date().toISOString(),
          anuladoMotivo: (raw.deletedReason as string) || 'Eliminado desde Ache-Swift (papelera)',
          rev: incomingRev || Date.now(),
        };
        try {
          await setDoc(doc(db, ns.patientsCol, patientId), stripUndefined(deletedPatient), { merge: true });
        } catch {}
        return deletedPatient;
      }
      return null;
    }

    if (raw.syncedFrom === 'medi-swift' && incomingRev && this.hasSeenPatientRev(docId, incomingRev, ns.tenantId)) return null;
    if (this.hasSeenPatientRev(docId, incomingRev, ns.tenantId)) return null;

    // Nota, solicitud, receta, consentimiento…: evento del paciente, sin tocar su ficha ni su HC.
    if (!isPatientDoc) {
      if (!current || current.anulado) return null; // no se crea un paciente desde una solicitud
      if (!samePersonName(String(asFormData.nombre || ''), current.nombre)) return null;
      this.markPatientRevSeen(docId, incomingRev, ns.tenantId);
      const withEvent = attachAcheDocumentAsEvent(current, asFormData, docId);
      if (withEvent.eventosClinicos === current.eventosClinicos) return null;
      try {
        await setDoc(
          doc(db, ns.patientsCol, patientId),
          stripUndefined({ eventosClinicos: withEvent.eventosClinicos, lastModifiedAt: new Date().toISOString() }),
          { merge: true },
        );
      } catch (err) {
        console.warn('Ingest AcheSwift evento:', err);
        return null;
      }
      return withEvent;
    }

    // Si el paciente estaba anulado en MediSwift pero viene restaurado en la nube con mayor rev, restaurar
    if (current?.anulado) {
      if (!(incomingRev && incomingRev > Number(current.rev || 0))) return null;
    }

    if (this.shouldRejectAchePayload(incomingRev, assembleFullName(asFormData), current)) return null;
    this.markPatientRevSeen(docId, incomingRev, ns.tenantId);
    try {
      const converted = acheSwiftToMediSwiftPatient(asFormData, current);
      converted.id = patientId;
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
  ): Promise<Patient | null> {
    if (!db || !patientId) throw new Error('Firestore instance or patientId missing');
    const ns = getAcheClinicNamespace(rawTenantId);

    // Solo la HC actualiza la ficha; las solicitudes/notas llegan como evento desde hc_pacientes_global.
    if (!isAchePatientDocument(payload as Record<string, unknown>)) return null;

    let existingPatient: Patient | null = null;
    try {
      const snap = await getDoc(doc(db, ns.patientsCol, patientId));
      if (snap.exists()) {
        existingPatient = { id: snap.id, ...snap.data() } as Patient;
      }
    } catch (e) {
      console.warn('Could not read existing patient doc before save:', e);
    }

    const revision = Number(rev ?? payload.rev ?? Date.now());
    const reject = this.shouldRejectAchePayload(revision, assembleFullName(payload), existingPatient);
    if (reject) {
      console.warn(`AcheSwift → MediSwift rechazado (${reject}) para el folio ${patientId}`);
      return null;
    }

    const converted = acheSwiftToMediSwiftPatient(payload, existingPatient);
    converted.id = patientId;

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
        if (msg.tenantId && normalizeSwiftTenantId(msg.tenantId) !== ns.tenantId) {
          return;
        }
        const raw = msg.payload as Record<string, unknown>;
        // Solo el folio explícito del paciente; sin folio no se escribe nada.
        const targetId = String(raw.folio || msg.folio || msg.patientId || '').trim();
        if (!targetId) return;
        if (this.embedPatientId && this.embedPatientId === targetId) return;

        try {
          const convertedPatient = await this.saveAcheSwiftPayloadDirectly(
            db,
            targetId,
            raw as AcheSwiftFormData,
            msg.rev ?? msg.timestamp,
            ns.tenantId,
          );
          if (convertedPatient) onPatientUpdated?.(convertedPatient);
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

    const ingest = async (asFormData: AcheSwiftFormData, incomingId: string, hasOwnFolio: boolean) => {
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
        // Con folio propio nunca se une a otro paciente solo por llamarse igual.
        allowNameOnly: !hasOwnFolio,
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
      if (existingP && !samePersonName(preview.nombre, existingP.nombre)) {
        skipped += 1; // folio de otro paciente: no se escribe encima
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

    type QueuedDoc = { data: AcheSwiftFormData; docId: string; patientId: string; hasOwnFolio: boolean };
    // HC agrupadas por nombre + fecha de nacimiento + folio (nunca solo por nombre).
    const buckets = new Map<string, QueuedDoc[]>();
    // Notas/solicitudes/recetas: eventos del paciente.
    const eventDocs: QueuedDoc[] = [];
    const queue = (asFormData: AcheSwiftFormData, docId: string, rawDoc: Record<string, unknown>) => {
      const { patientId, isPatientDoc } = resolveAchePatientId(docId, rawDoc);
      const nested = (rawDoc.data && typeof rawDoc.data === 'object' ? (rawDoc.data as Record<string, unknown>) : {}) as Record<string, unknown>;
      const hasOwnFolio = Boolean(String(rawDoc.folio || nested.folio || '').trim());
      const data: AcheSwiftFormData = { ...asFormData, id: patientId || docId, folio: patientId };
      if (!isPatientDoc) {
        eventDocs.push({ data, docId, patientId, hasOwnFolio });
        return;
      }
      if (!patientId) {
        skipped += 1;
        return;
      }
      const preview = acheSwiftToMediSwiftPatient(data, null);
      const key = acheReconcileBucketKey(preview.nombre, preview.fechaNacimiento || String(data.fnac || ''), patientId);
      const list = buckets.get(key) ?? [];
      list.push({ data, docId, patientId, hasOwnFolio });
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
          if (raw.papelera === true) continue;
          queue(this.parseAcheSwiftCloudDoc(d.id, raw), d.id, raw);
        }
      } catch (err) {
        console.error(`Error during ${ns.pacientesGlobalCol} reconciliation:`, err);
      }
    };

    await pullHcGlobal(db);
    const bridge = await getAcheSwiftBridge();
    await pullHcGlobal(bridge?.db ?? null);

    if (typeof localStorage !== 'undefined') {
      for (const k of ns.localHistorialKeys) {
        try {
          const raw = localStorage.getItem(k);
          if (!raw) continue;
          const list = JSON.parse(raw) as Array<Record<string, unknown>>;
          if (!Array.isArray(list)) continue;
          for (const item of list) {
            if (item?.papelera) continue;
            const docId = String(item.id || '').trim();
            if (!docId) continue;
            const data = ((item.data as AcheSwiftFormData) || (item as AcheSwiftFormData));
            const rawDoc: Record<string, unknown> = {
              ...item,
              folio: item.patientFolio || data.folio || '',
              data,
            };
            queue({ ...data, nombre: data.nombre || String(item.nombre || ''), rev: Number(item.rev || data.rev || 0) || undefined }, docId, rawDoc);
          }
        } catch (err) {
          console.warn('Error importing local AcheSwift historial', k, err);
        }
      }
    }

    for (const list of buckets.values()) {
      list.sort((a, b) => Number(b.data.rev || 0) - Number(a.data.rev || 0));
      const latest = list[0];
      await ingest(latest.data, latest.patientId, latest.hasOwnFolio);
    }

    // Eventos: al paciente de su folio; sin folio, solo si nombre + fecha de nacimiento apuntan a uno.
    const touched = new Map<string, Patient>();
    for (const ev of eventDocs) {
      let targetId = ev.patientId && patientMap.has(ev.patientId) ? ev.patientId : '';
      if (!targetId && !ev.patientId) {
        const dob = String(ev.data.fnac || ev.data.fechaNacimiento || '').slice(0, 10);
        if (dob) targetId = nameDobIndex.get(nameDobKey(assembleFullName(ev.data), dob)) || '';
      }
      const base = targetId ? touched.get(targetId) || patientMap.get(targetId) : undefined;
      if (!base || base.anulado || !samePersonName(assembleFullName(ev.data), base.nombre)) {
        skipped += 1;
        continue;
      }
      const next = attachAcheDocumentAsEvent(base, ev.data, ev.docId);
      if (next.eventosClinicos !== base.eventosClinicos) touched.set(targetId, next);
    }
    for (const [id, p] of touched) {
      try {
        await setDoc(
          doc(db, ns.patientsCol, id),
          stripUndefined({ eventosClinicos: p.eventosClinicos, lastModifiedAt: new Date().toISOString() }),
          { merge: true },
        );
        indexPatient(p);
        updated += 1;
      } catch {
        skipped += 1;
      }
    }

    return { imported, updated, skipped, total: imported + updated };
  }
}
