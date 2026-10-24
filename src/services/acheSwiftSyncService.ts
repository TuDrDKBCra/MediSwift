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

export const ACHE_SWIFT_CHANNEL_NAME = 'ache_swift_mediswift_bridge';
export const ACHE_SWIFT_LAN_CHANNEL_NAME = 'hc_medica_ciudad_lan';
export const ACHE_SWIFT_LEGACY_CHANNEL_NAME = 'ache_swift_channel';

export interface AcheSwiftSyncMessage {
  type: 'ACHE_SWIFT_DATA_SAVED' | 'MEDISWIFT_PATIENT_UPDATED' | 'REQUEST_PATIENT_SYNC' | 'RECONCILE_DATABASE' | 'SYNC_PATIENT_ENTRY';
  patientId: string;
  payload?: AcheSwiftFormData | Partial<Patient>;
  timestamp: number;
  rev?: number;
  syncedFrom?: 'medi-swift' | 'ache-swift';
  folio?: string;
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

  public static markPatientRevSeen(id: string | null | undefined, rev: number | undefined): void {
    if (!id || !rev) return;
    const prev = this.lastSeenRevByPatient.get(id) || 0;
    if (rev > prev) {
      this.lastSeenRevByPatient.set(id, rev);
    }
  }

  public static hasSeenPatientRev(id: string | null | undefined, rev: number | undefined): boolean {
    if (!id || !rev) return false;
    const prev = this.lastSeenRevByPatient.get(id) || 0;
    return prev >= rev;
  }

  public static setEmbedPatientId(id: string | null): void {
    this.embedPatientId = id;
  }

  public static isEmbedPatient(id: string | null | undefined): boolean {
    return Boolean(id && this.embedPatientId === id);
  }

  /**
   * Inicializa los canales de comunicación en tiempo real
   */
  public static initChannel(): void {
    if (typeof window === 'undefined') return;

    const handleIncomingMessage = (rawMsg: any) => {
      if (!rawMsg) return;
      let msg: AcheSwiftSyncMessage | null = null;

      if (rawMsg.type === 'SYNC_PATIENT_ENTRY') {
        const payload = rawMsg.payload || rawMsg.entry || rawMsg.data || rawMsg;
        const patientId = String(rawMsg.folio || rawMsg.patientId || payload?.folio || payload?.id || '').trim();
        msg = {
          type: 'ACHE_SWIFT_DATA_SAVED',
          patientId,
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
        } catch (e) {}
      }

      if (!this.lanChannel) {
        try {
          this.lanChannel = new BroadcastChannel(ACHE_SWIFT_LAN_CHANNEL_NAME);
          this.lanChannel.onmessage = (event) => handleIncomingMessage(event.data);
        } catch (e) {}
      }

      if (!this.altChannel) {
        try {
          this.altChannel = new BroadcastChannel(ACHE_SWIFT_LEGACY_CHANNEL_NAME);
          this.altChannel.onmessage = (event) => handleIncomingMessage(event.data);
        } catch (e) {}
      }
    }

    // Escucha también postMessage de ventanas popup
    window.addEventListener('message', (event) => {
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data && data.type && (data.type.startsWith('ACHE_SWIFT_') || data.type === 'SYNC_PATIENT_ENTRY')) {
          handleIncomingMessage(data);
        }
      } catch (e) {}
    });

    // Escucha cambios en localStorage para sincronización entre pestañas
    if (!this.storageListenerAttached) {
      this.storageListenerAttached = true;
      window.addEventListener('storage', (event) => {
        if (event.key === 'ache_swift_patient_payload' && event.newValue) {
          try {
            const parsed = JSON.parse(event.newValue);
            if (parsed && (parsed.id || parsed.folio)) {
              handleIncomingMessage({
                type: 'ACHE_SWIFT_DATA_SAVED',
                patientId: String(parsed.folio || parsed.id),
                payload: parsed,
                timestamp: Date.now(),
                rev: parsed.rev,
                syncedFrom: 'ache-swift',
              });
            }
          } catch (e) {}
        }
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
    this.markPatientRevSeen(patient.id, revision);
    const msg: AcheSwiftSyncMessage = {
      type: 'MEDISWIFT_PATIENT_UPDATED',
      patientId: patient.id,
      payload: asData,
      timestamp: Date.now(),
      rev: revision,
      syncedFrom: 'medi-swift',
    };

    const lanMsg = {
      type: 'SYNC_PATIENT_ENTRY',
      folio: patient.id,
      payload: asData,
      timestamp: Date.now(),
      rev: revision,
    };

    try {
      this.channel?.postMessage(msg);
    } catch (e) {}

    try {
      this.lanChannel?.postMessage(lanMsg);
    } catch (e) {}

    try {
      this.altChannel?.postMessage(msg);
    } catch (e) {}

    try {
      localStorage.setItem('ache_swift_patient_payload', JSON.stringify({ ...asData, rev: revision }));
      localStorage.setItem('ache_swift_last_sync', Date.now().toString());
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
      const bridge = await getAcheSwiftBridge();
      if (bridge?.db) {
        await setDoc(doc(bridge.db, 'hc_pacientes_global', patient.id), cloudPayload, { merge: true });
      }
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
   * Une un documento de hc_pacientes_global (AcheSwift o espejo) en /patients de MediSwift.
   * Respeta rev: no pisa un expediente más nuevo. Conserva cama, bitácora y anulado.
   */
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
  ): Promise<Patient | null> {
    if (!db || !docId) return null;
    let current = existing || null;
    if (!current) {
      try {
        const snap = await getDoc(doc(db, 'patients', docId));
        if (snap.exists()) current = { id: snap.id, ...snap.data() } as Patient;
      } catch {
        /* lectura previa opcional */
      }
    }
    if (current?.anulado) return null;
    const asFormData = this.parseAcheSwiftCloudDoc(docId, raw);
    const incomingRev = Number(asFormData.rev || 0);
    if (raw.syncedFrom === 'medi-swift' && incomingRev && this.hasSeenPatientRev(docId, incomingRev)) return null;
    if (this.hasSeenPatientRev(docId, incomingRev)) return null;
    if (this.incomingRevIsStale(incomingRev, current)) return null;
    this.markPatientRevSeen(docId, incomingRev);
    try {
      const converted = acheSwiftToMediSwiftPatient(asFormData, current);
      converted.id = docId;
      if (converted.acheSwift) {
        converted.acheSwift.source = current ? (current.acheSwift?.source || 'ache-swift') : 'import';
      }
      await this.syncPatientDirectlyToFirestore(db, converted, incomingRev || Date.now());
      return converted;
    } catch (err) {
      console.warn('Ingest AcheSwift cloud:', err);
      return null;
    }
  }

  /**
   * Escucha hc_pacientes_global del proyecto ache-swift y lo refleja en MediSwift.
   * Pacientes nuevos y actualizaciones con rev mayor entran sin importar dónde se crearon.
   */
  public static startAcheSwiftCloudListener(
    msDb: Firestore,
    getExisting: (id: string) => Patient | undefined,
    onPatient: (patient: Patient) => void,
  ): () => void {
    let unsub: (() => void) | null = null;
    let cancelled = false;

    void getAcheSwiftBridge().then((bridge) => {
      if (!bridge?.db || cancelled) return;
      try {
        unsub = onSnapshot(
          collection(bridge.db, 'hc_pacientes_global'),
          (snapshot) => {
            snapshot.docChanges().forEach((change) => {
              if (change.type === 'removed') return;
              const id = change.doc.id;
              const raw = change.doc.data() as Record<string, unknown>;
              void this.ingestAcheSwiftCloudPayload(msDb, id, raw, getExisting(id) || null).then((patient) => {
                if (patient) onPatient(patient);
              });
            });
          },
          (err) => {
            console.warn('Listener AcheSwift hc_pacientes_global:', err);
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
        if (this.embedPatientId && this.embedPatientId === targetId) return;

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
  ): Promise<{ imported: number; updated: number; skipped: number; total: number }> {
    if (!db) return { imported: 0, updated: 0, skipped: 0, total: 0 };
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
      const live = await getDocs(collection(db, 'patients'));
      live.forEach((d) => indexPatient({ id: d.id, ...d.data() } as Patient));
    } catch (err) {
      console.warn('Reconcile: no se pudieron leer /patients', err);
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
        await setDoc(doc(db, 'patients', merged.id), stripUndefined(merged as unknown as Record<string, unknown>), { merge: true });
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
      const key = normalizePersonName(preview.nombre) || incomingId;
      const list = buckets.get(key) ?? [];
      list.push({ ...asFormData, id: incomingId, folio: asFormData.folio || incomingId });
      buckets.set(key, list);
    };

    const pullHcGlobal = async (source: Firestore | null | undefined) => {
      if (!source) return;
      try {
        const snap = await getDocs(collection(source, 'hc_pacientes_global'));
        for (const d of snap.docs) {
          const raw = d.data() as Record<string, unknown>;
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
        console.error('Error during hc_pacientes_global reconciliation:', err);
      }
    };

    await pullHcGlobal(db);
    const bridge = await getAcheSwiftBridge();
    await pullHcGlobal(bridge?.db ?? null);

    // HOTFIX: el respaldo recovered-hc-backup.json ya no se publica en Hosting; se retira su descarga.

    if (typeof localStorage !== 'undefined') {
      for (const k of ['hc_historial', 'hc_historial_v1']) {
        try {
          const raw = localStorage.getItem(k);
          if (!raw) continue;
          const list = JSON.parse(raw) as Array<Record<string, unknown>>;
          if (!Array.isArray(list)) continue;
          for (const item of list) {
            if (item?.papelera) continue;
            const data = ((item.data as AcheSwiftFormData) || (item as AcheSwiftFormData));
            const id = String(item.id || data.folio || data.id || '').trim();
            if (!id) continue;
            queue({ ...data, id, folio: data.folio || id, nombre: data.nombre || String(item.nombre || '') }, id);
          }
        } catch (err) {
          console.warn('Error importing local AcheSwift historial', k, err);
        }
      }
    }

    for (const list of buckets.values()) {
      list.sort((a, b) => Number(b.rev || 0) - Number(a.rev || 0));
      const latest = list[0];
      await ingest(latest, String(latest.id || latest.folio || ''));
    }

    return { imported, updated, skipped, total: imported + updated };
  }
}

