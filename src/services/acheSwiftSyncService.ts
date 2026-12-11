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
    pacientesGlobalCol: patientsCol,
    colaCol: acheQueueCol,
    localHistorialKeys: [`ms:v2:${tenantId}:historial`],
  };
}

export interface PatientTombstoneRecord {
  id: string;
  rev: number;
  deleted: boolean;
  purgado?: boolean;
  deletedAt?: string;
  purgedAt?: string | null;
  pendingSync?: boolean;
}

const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

export function isPatientDeletedOrPurged(raw: Record<string, unknown> | Patient | null | undefined): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  return r.papelera === true || r.anulado === true || r.deleted === true || r.purgado === true;
}

export function getPatientEffectiveRev(raw: Record<string, unknown> | Patient | null | undefined): number {
  if (!raw || typeof raw !== 'object') return 0;
  const r = raw as Record<string, unknown>;
  const directRev = Number(r.rev || (r.acheSwift as { rev?: number } | undefined)?.rev || 0);
  if (Number.isFinite(directRev) && directRev > 0) return directRev;

  const tsCandidates = [r.updatedAt, r.actualizado_server];
  for (const ts of tsCandidates) {
    if (ts && typeof ts === 'object' && typeof (ts as { toMillis?: () => number }).toMillis === 'function') {
      const ms = (ts as { toMillis: () => number }).toMillis();
      if (Number.isFinite(ms) && ms > 0) return ms;
    }
  }

  const iso = r.purgedAt || r.anuladoAt || r.deletedAt || r.lastModifiedAt || r.guardado_local;
  if (typeof iso === 'string' && iso.trim()) {
    const parsed = Date.parse(iso);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

export function getPatientTombstones(rawTenantId?: string): Record<string, PatientTombstoneRecord> {
  const tid = normalizeInstitutionId(rawTenantId || tenantService.getActiveTenant().id);
  try {
    const storage = createTenantStorage(tid);
    const stored = storage.getJSON<Record<string, PatientTombstoneRecord>>('deleted_tombstones');
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
    const now = Date.now();
    const out: Record<string, PatientTombstoneRecord> = {};
    let changed = false;
    for (const [k, item] of Object.entries(stored)) {
      if (!item || typeof item !== 'object') {
        changed = true;
        continue;
      }
      if (!item.purgado && !item.pendingSync) {
        const parsedDeletedAt = Date.parse(item.deletedAt || '');
        const revNum = Number(item.rev || 0);
        const ts =
          Number.isFinite(parsedDeletedAt) && parsedDeletedAt > 0
            ? parsedDeletedAt
            : revNum > 1e12
              ? revNum
              : 0;
        if (ts > 0 && now - ts > TOMBSTONE_TTL_MS) {
          changed = true;
          continue;
        }
      }
      out[String(k)] = item;
    }
    if (changed) {
      storage.setJSON('deleted_tombstones', out);
    }
    return out;
  } catch {
    return {};
  }
}

export function recordPatientTombstone(
  patientId: string,
  meta: {
    rev?: number;
    purgado?: boolean;
    deletedAt?: string;
    purgedAt?: string | null;
    pendingSync?: boolean;
  } = {},
  rawTenantId?: string,
): PatientTombstoneRecord {
  const tid = normalizeInstitutionId(rawTenantId || tenantService.getActiveTenant().id);
  const id = String(patientId);
  const map = getPatientTombstones(tid);
  const prev = map[id];
  const nextRev = Number(meta.rev || Date.now());
  const nextPurged = Boolean(meta.purgado || (prev?.purgado && nextRev <= Number(prev.rev || 0)));
  const record: PatientTombstoneRecord = {
    id,
    rev: nextRev,
    deleted: true,
    purgado: nextPurged,
    deletedAt: meta.deletedAt || prev?.deletedAt || new Date().toISOString(),
    purgedAt: meta.purgedAt ?? prev?.purgedAt ?? (nextPurged ? new Date().toISOString() : null),
    pendingSync: meta.pendingSync ?? prev?.pendingSync ?? true,
  };
  if (!prev || nextRev >= Number(prev.rev || 0) || (nextPurged && !prev.purgado) || meta.pendingSync !== undefined) {
    map[id] = record;
    try {
      createTenantStorage(tid).setJSON('deleted_tombstones', map);
    } catch {}
  }
  return map[id] || record;
}

export function clearPatientTombstone(patientId: string, rev?: number, rawTenantId?: string): void {
  const tid = normalizeInstitutionId(rawTenantId || tenantService.getActiveTenant().id);
  const id = String(patientId);
  const map = getPatientTombstones(tid);
  const prev = map[id];
  if (!prev) return;
  const r = Number(rev || 0);
  if (!r || r > Number(prev.rev || 0)) {
    delete map[id];
    try {
      createTenantStorage(tid).setJSON('deleted_tombstones', map);
    } catch {}
  }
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
  /** Deduplicación acotada de mensajes entrantes y salientes por (tenant, tipo/acción, paciente, rev) */
  private static recentInboundMessages = new Map<string, number>();
  private static recentOutboundBroadcasts = new Map<string, { rev: number; at: number }>();
  private static readonly MAX_CACHE_ENTRIES = 1000;
  private static readonly INBOUND_DEDUPE_TTL_MS = 3000;
  private static readonly OUTBOUND_DEDUPE_TTL_MS = 1500;

  private static trimMapIfNeeded<K, V>(map: Map<K, V>, maxSize = this.MAX_CACHE_ENTRIES): void {
    if (map.size <= maxSize) return;
    const toDrop = map.size - Math.floor(maxSize * 0.8);
    let dropped = 0;
    for (const k of map.keys()) {
      map.delete(k);
      dropped += 1;
      if (dropped >= toDrop) break;
    }
  }

  private static isDuplicateInboundMessage(msg: AcheSwiftSyncMessage): boolean {
    const pid = String(msg.patientId || '').trim();
    if (!pid) return false;
    const tid = normalizeSwiftTenantId(msg.tenantId || tenantService.getActiveTenant().id);
    const payload = (msg.payload || {}) as Record<string, unknown>;
    const lifecycleTag = payload.purgado
      ? 'purged'
      : isPatientDeletedOrPurged(payload)
        ? 'deleted'
        : 'active';
    const rev = Number(msg.rev || payload.rev || 0);
    const sig = rev > 0
      ? `${tid}:${msg.type}:${lifecycleTag}:${pid}:${rev}`
      : `${tid}:${msg.type}:${lifecycleTag}:${pid}:${Math.floor((msg.timestamp || Date.now()) / 250)}`;
    const now = Date.now();
    const prevAt = this.recentInboundMessages.get(sig);
    if (prevAt && now - prevAt < this.INBOUND_DEDUPE_TTL_MS) {
      return true;
    }
    this.recentInboundMessages.set(sig, now);
    this.trimMapIfNeeded(this.recentInboundMessages, 600);
    return false;
  }

  private static shouldSkipOutboundBroadcast(
    tenantId: string,
    action: 'update' | 'papelera' | 'restore' | 'purge',
    patientId: string,
    rev: number,
  ): boolean {
    const key = `${normalizeSwiftTenantId(tenantId)}:${action}:${patientId}`;
    const now = Date.now();
    const prev = this.recentOutboundBroadcasts.get(key);
    if (prev) {
      if (rev > 0 && prev.rev === rev && now - prev.at < this.OUTBOUND_DEDUPE_TTL_MS) {
        return true;
      }
      if (rev > 0 && rev < prev.rev && now - prev.at < this.OUTBOUND_DEDUPE_TTL_MS) {
        return true;
      }
    }
    this.recentOutboundBroadcasts.set(key, { rev, at: now });
    this.trimMapIfNeeded(this.recentOutboundBroadcasts, 600);
    return false;
  }

  private static revMapKey(tenantId: string, id: string): string {
    return `${normalizeSwiftTenantId(tenantId)}:${id}`;
  }

  public static markPatientRevSeen(id: string | null | undefined, rev: number | undefined, tenantId?: string): void {
    if (!id || !rev) return;
    const key = this.revMapKey(tenantId || tenantService.getActiveTenant().id, id);
    const prev = this.lastSeenRevByPatient.get(key) || 0;
    if (rev > prev) {
      this.lastSeenRevByPatient.set(key, rev);
      this.trimMapIfNeeded(this.lastSeenRevByPatient);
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
        if (this.isDuplicateInboundMessage(msg)) return;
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
    if (!patient?.id) return;
    this.initChannel();
    const ns = getAcheClinicNamespace(rawTenantId);
    const revision = rev ?? Date.now();
    const action: 'update' | 'papelera' | 'purge' = patient.purgado
      ? 'purge'
      : isPatientDeletedOrPurged(patient)
        ? 'papelera'
        : 'update';
    if (this.shouldSkipOutboundBroadcast(ns.tenantId, action, patient.id, revision)) {
      return;
    }

    const asData = mediSwiftToAcheSwiftFormData(patient);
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

    // Emitir una sola vez por el canal canónico (ache_swift_mediswift_bridge) que escuchan
    // AcheSwift y MediSwift; solo caer a canales legacy o localStorage si el canal principal no está disponible.
    let deliveredViaChannel = false;
    if (this.channel) {
      try {
        this.channel.postMessage(msg);
        deliveredViaChannel = true;
      } catch {}
    }

    if (!deliveredViaChannel && this.altChannel) {
      try {
        this.altChannel.postMessage(msg);
        deliveredViaChannel = true;
      } catch {}
    }

    if (!deliveredViaChannel && this.lanChannel) {
      try {
        this.lanChannel.postMessage({
          type: 'SYNC_PATIENT_ENTRY',
          folio: patient.id,
          tenantId: ns.tenantId,
          clinicId: ns.tenantId,
          institutionId: ns.tenantId,
          payload: asData,
          timestamp: Date.now(),
          rev: revision,
        });
        deliveredViaChannel = true;
      } catch {}
    }

    if (!deliveredViaChannel) {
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
  }

  private static buildAcheSwiftCloudPayload(
    patient: Patient,
    ns: AcheClinicNamespace,
    revision: number,
  ): Record<string, unknown> {
    const asData = mediSwiftToAcheSwiftFormData(patient);
    const isPurged = Boolean(patient.purgado);
    const isAnulado = isPurged || Boolean(patient.anulado || patient.papelera || patient.deleted);
    const delIso = isAnulado ? (patient.anuladoAt || patient.deletedAt || new Date().toISOString()) : null;
    const purgedIso = isPurged ? (patient.purgedAt || new Date().toISOString()) : null;
    const nowIso = new Date().toISOString();
    return stripUndefined({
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
      anulado: isAnulado,
      deleted: isAnulado,
      purgado: isPurged,
      purgedAt: purgedIso,
      deletedAt: delIso,
      anuladoAt: delIso,
      deletedReason: isAnulado ? (patient.anuladoMotivo || 'Anulación lógica desde MediSwift') : null,
      data: asData,
      actualizado_server: serverTimestamp(),
      updatedAt: serverTimestamp(),
      guardado_local: nowIso,
      lastModifiedAt: nowIso,
      syncedFrom: 'medi-swift',
      rev: revision,
    });
  }

  public static async syncPatientToAcheSwiftCloud(
    db: Firestore,
    patient: Patient,
    rev?: number,
    rawTenantId?: string,
    opts?: { skipPrimaryPatientsWrite?: boolean },
  ): Promise<void> {
    if (!db || !patient?.id) return;
    const ns = getAcheClinicNamespace(rawTenantId);
    const revision = rev ?? Date.now();
    const isPurged = Boolean(patient.purgado);
    const isAnulado = isPurged || Boolean(patient.anulado || patient.papelera || patient.deleted);
    const cloudPayload = this.buildAcheSwiftCloudPayload(patient, ns, revision);

    const isUnified = ns.pacientesGlobalCol === ns.patientsCol;
    if (!isUnified) {
      await setDoc(doc(db, ns.pacientesGlobalCol, patient.id), cloudPayload, { merge: true });
    } else if (!opts?.skipPrimaryPatientsWrite) {
      await setDoc(doc(db, ns.patientsCol, patient.id), cloudPayload, { merge: true });
    }

    const bridge = await getAcheSwiftBridge();
    if (bridge?.db && bridge.db !== db) {
      const bridgeDoc = stripUndefined({
        ...patient,
        ...cloudPayload,
        ...(isAnulado ? {} : { anuladoAt: null, anuladoMotivo: null, deletedAt: null, purgedAt: null }),
        updatedAt: serverTimestamp(),
        actualizado_server: serverTimestamp(),
      });
      await setDoc(doc(bridge.db, ns.patientsCol, patient.id), bridgeDoc, { merge: true });
      if (!isUnified) {
        await setDoc(doc(bridge.db, ns.pacientesGlobalCol, patient.id), cloudPayload, { merge: true });
      }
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
    const isPurged = Boolean(patient.purgado);
    const isAnulado = isPurged || Boolean(patient.anulado || patient.papelera || patient.deleted);
    const isUnified = ns.pacientesGlobalCol === ns.patientsCol;
    const cloudPayload = isUnified ? this.buildAcheSwiftCloudPayload(patient, ns, revision) : {};
    const sanitizedPatient = stripUndefined({
      ...patient,
      ...cloudPayload,
      anulado: isAnulado,
      papelera: isAnulado,
      deleted: isAnulado,
      purgado: isPurged,
      ...(isAnulado ? {} : { anuladoAt: null, anuladoMotivo: null, deletedAt: null, purgedAt: null }),
      rev: revision,
      updatedAt: serverTimestamp(),
      actualizado_server: serverTimestamp(),
      lastModifiedAt: new Date().toISOString(),
    });

    try {
      const patientDocRef = doc(db, ns.patientsCol, patient.id);
      await setDoc(patientDocRef, sanitizedPatient, { merge: true });
      await this.syncPatientToAcheSwiftCloud(db, patient, revision, ns.tenantId, {
        skipPrimaryPatientsWrite: isUnified,
      });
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
    meta?: { actorNombre?: string; motivo?: string; rev?: number; purgado?: boolean; purgedAt?: string },
  ): Promise<void> {
    if (!db || !patientId) return;
    const ns = getAcheClinicNamespace(rawTenantId);
    const revision = Math.max(Date.now(), Number(meta?.rev || 0));
    const isPurged = Boolean(meta?.purgado);
    const effectiveDeleted = isPapelera || isPurged;
    const nowIso = new Date().toISOString();
    const purgedIso = isPurged ? (meta?.purgedAt || nowIso) : null;
    this.markPatientRevSeen(patientId, revision, ns.tenantId);

    if (effectiveDeleted) {
      recordPatientTombstone(
        patientId,
        {
          rev: revision,
          purgado: isPurged,
          deletedAt: nowIso,
          purgedAt: purgedIso,
          pendingSync: true,
        },
        ns.tenantId,
      );
    } else {
      clearPatientTombstone(patientId, revision, ns.tenantId);
    }

    const cloudPayload = stripUndefined({
      id: patientId,
      folio: patientId,
      clinicId: ns.tenantId,
      institutionId: ns.tenantId,
      anulado: effectiveDeleted,
      papelera: effectiveDeleted,
      deleted: effectiveDeleted,
      purgado: isPurged,
      purgedAt: purgedIso,
      anuladoAt: effectiveDeleted ? nowIso : null,
      deletedAt: effectiveDeleted ? nowIso : null,
      anuladoPor: effectiveDeleted ? (meta?.actorNombre || '') : null,
      anuladoMotivo: effectiveDeleted ? (meta?.motivo || (isPurged ? 'Eliminado definitivo desde MediSwift' : 'Anulación lógica desde MediSwift')) : null,
      deletedReason: effectiveDeleted ? (meta?.motivo || 'Anulación lógica desde MediSwift') : null,
      deletedBy: meta?.actorNombre || '',
      actualizado_server: serverTimestamp(),
      updatedAt: serverTimestamp(),
      guardado_local: nowIso,
      lastModifiedAt: nowIso,
      syncedFrom: 'medi-swift',
      rev: revision,
    });

    let bothSynced = false;
    try {
      await setDoc(doc(db, ns.patientsCol, patientId), cloudPayload, { merge: true });
      if (ns.pacientesGlobalCol !== ns.patientsCol) {
        await setDoc(doc(db, ns.pacientesGlobalCol, patientId), cloudPayload, { merge: true });
      }
      const bridge = await getAcheSwiftBridge();
      if (bridge?.db) {
        await setDoc(doc(bridge.db, ns.patientsCol, patientId), cloudPayload, { merge: true });
        if (ns.pacientesGlobalCol !== ns.patientsCol) {
          await setDoc(doc(bridge.db, ns.pacientesGlobalCol, patientId), cloudPayload, { merge: true });
        }
        bothSynced = true;
      }
    } catch (err) {
      console.warn(`Error syncing patient papelera to ${ns.patientsCol}:`, err);
      throw err;
    }

    if (effectiveDeleted && bothSynced) {
      recordPatientTombstone(
        patientId,
        {
          rev: revision,
          purgado: isPurged,
          deletedAt: nowIso,
          purgedAt: purgedIso,
          pendingSync: false,
        },
        ns.tenantId,
      );
    }

    const lifecycleAction: 'purge' | 'papelera' | 'restore' = isPurged
      ? 'purge'
      : effectiveDeleted
        ? 'papelera'
        : 'restore';
    if (!this.shouldSkipOutboundBroadcast(ns.tenantId, lifecycleAction, patientId, revision)) {
      this.initChannel();
      const lifecyclePayload = {
        id: patientId,
        folio: patientId,
        anulado: effectiveDeleted,
        papelera: effectiveDeleted,
        deleted: effectiveDeleted,
        purgado: isPurged,
        purgedAt: purgedIso,
        deletedAt: effectiveDeleted ? nowIso : null,
        anuladoAt: effectiveDeleted ? nowIso : null,
        rev: revision,
        institutionId: ns.tenantId,
        tenantId: ns.tenantId,
      };

      const msgMediUpdated: AcheSwiftSyncMessage = {
        type: 'MEDISWIFT_PATIENT_UPDATED',
        patientId,
        tenantId: ns.tenantId,
        payload: lifecyclePayload as any,
        timestamp: Date.now(),
        rev: revision,
        syncedFrom: 'medi-swift',
      };

      let deliveredViaChannel = false;
      if (this.channel) {
        try {
          this.channel.postMessage(msgMediUpdated);
          deliveredViaChannel = true;
        } catch {}
      }

      if (!deliveredViaChannel && this.altChannel) {
        try {
          this.altChannel.postMessage(msgMediUpdated);
          deliveredViaChannel = true;
        } catch {}
      }

      if (!deliveredViaChannel && this.lanChannel) {
        try {
          this.lanChannel.postMessage({
            type: 'SYNC_PATIENT_ENTRY',
            folio: patientId,
            tenantId: ns.tenantId,
            clinicId: ns.tenantId,
            institutionId: ns.tenantId,
            payload: lifecyclePayload,
            timestamp: Date.now(),
            rev: revision,
          });
          deliveredViaChannel = true;
        } catch {}
      }

      if (!deliveredViaChannel) {
        try {
          const storage = createTenantStorage(ns.tenantId);
          storage.setJSON('ache_swift_patient_payload', {
            ...lifecyclePayload,
            clinicId: ns.tenantId,
            syncedFrom: 'medi-swift',
          });
        } catch {}
      }
    }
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
    const incomingRev = Math.max(Number(asFormData.rev || 0), getPatientEffectiveRev(raw));

    // Paridad Bidireccional de Papelera y Purga Definitiva + bloqueo anti-resurrección
    const isIncomingPurged = raw.purgado === true;
    const isIncomingPapelera = isIncomingPurged || isPatientDeletedOrPurged(raw);
    if (isIncomingPapelera) {
      if (incomingRev) this.markPatientRevSeen(docId, incomingRev, ns.tenantId);
      const delIso = (raw.deletedAt as string) || (raw.anuladoAt as string) || new Date().toISOString();
      const purgedIso = isIncomingPurged ? ((raw.purgedAt as string) || new Date().toISOString()) : null;
      recordPatientTombstone(
        docId,
        {
          rev: incomingRev || Date.now(),
          purgado: isIncomingPurged,
          deletedAt: delIso,
          purgedAt: purgedIso,
          pendingSync: false,
        },
        ns.tenantId,
      );
      const needsLocalUpdate =
        !current ||
        !current.anulado ||
        (isIncomingPurged && !current.purgado) ||
        (incomingRev > 0 && incomingRev > getPatientEffectiveRev(current));
      if (needsLocalUpdate) {
        const deletedPatient: Patient = {
          ...(current || {
            id: docId,
            nombre: String(raw.nombre || 'Paciente'),
            fechaIngreso: new Date().toISOString(),
            prioridad: 'Verde',
            estado: 'Ambulatorio',
            aseguradora: String(raw.aseguradora || 'Particular'),
            edad: Number(raw.edad || 0) || 0,
          }),
          id: docId,
          anulado: true,
          papelera: true,
          deleted: true,
          purgado: isIncomingPurged,
          ...(isIncomingPurged ? { purgedAt: purgedIso || delIso } : {}),
          anuladoAt: delIso,
          deletedAt: delIso,
          anuladoMotivo:
            (raw.deletedReason as string) ||
            (isIncomingPurged ? 'Eliminado definitivamente desde Ache-Swift' : 'Eliminado desde Ache-Swift (papelera)'),
          rev: incomingRev || Date.now(),
        };
        try {
          await setDoc(doc(db, ns.patientsCol, docId), stripUndefined(deletedPatient), { merge: true });
        } catch {}
        return deletedPatient;
      }
      return null;
    }

    // Bloqueo tombstone local antes de permitir reactivación
    const tombstones = getPatientTombstones(ns.tenantId);
    const tomb = tombstones[docId];
    if (tomb) {
      if (incomingRev <= Number(tomb.rev || 0)) {
        return null;
      }
      clearPatientTombstone(docId, incomingRev, ns.tenantId);
    }

    // Si el paciente estaba anulado en MediSwift pero viene restaurado en la nube con mayor rev, restaurar
    let isRestoring = false;
    if (current?.anulado) {
      if (!isIncomingPapelera && incomingRev && incomingRev > getPatientEffectiveRev(current)) {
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
        converted.papelera = false;
        converted.deleted = false;
        converted.purgado = false;
        delete converted.anuladoAt;
        delete converted.deletedAt;
        delete converted.purgedAt;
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

    const BATCH_CONCURRENCY = 4;
    const pendingById = new Map<string, { id: string; raw: Record<string, unknown>; rev: number }>();
    const inFlightIds = new Set<string>();
    let pumping = false;
    let pumpTimer: ReturnType<typeof setTimeout> | null = null;

    const schedulePump = (delayMs = 0) => {
      if (cancelled || pumping || pumpTimer !== null) return;
      pumpTimer = setTimeout(() => {
        pumpTimer = null;
        void pumpQueue();
      }, delayMs);
    };

    const pumpQueue = async () => {
      if (cancelled || pumping) return;
      pumping = true;
      try {
        while (!cancelled && pendingById.size > 0) {
          const batch: Array<{ id: string; raw: Record<string, unknown>; rev: number }> = [];
          for (const [id, entry] of pendingById) {
            if (inFlightIds.has(id)) continue;
            batch.push(entry);
            pendingById.delete(id);
            inFlightIds.add(id);
            if (batch.length >= BATCH_CONCURRENCY) break;
          }
          if (batch.length === 0) break;

          await Promise.all(
            batch.map(async (item) => {
              try {
                if (cancelled) return;
                const patient = await this.ingestAcheSwiftCloudPayload(
                  msDb,
                  item.id,
                  item.raw,
                  getExisting(item.id) || null,
                  ns.tenantId,
                );
                if (!cancelled && patient) onPatient(patient);
              } finally {
                inFlightIds.delete(item.id);
              }
            }),
          );

          // Ceder turno al hilo principal entre lotes para evitar Long Tasks en ráfagas iniciales
          if (!cancelled && pendingById.size > 0) {
            await new Promise<void>((resolve) => setTimeout(resolve, 0));
          }
        }
      } finally {
        pumping = false;
        if (!cancelled && pendingById.size > 0) {
          schedulePump(16);
        }
      }
    };

    void getAcheSwiftBridge().then((bridge) => {
      if (!bridge?.db || cancelled) return;
      try {
        unsub = onSnapshot(
          collection(bridge.db, ns.patientsCol),
          (snapshot) => {
            if (cancelled) return;
            const isFromCache = Boolean(snapshot.metadata?.fromCache);
            let enqueued = 0;

            snapshot.docChanges().forEach((change) => {
              const id = change.doc.id;
              let raw: Record<string, unknown>;
              if (change.type === 'removed') {
                if (isFromCache) return;
                const removedIso = new Date().toISOString();
                raw = {
                  id,
                  anulado: true,
                  papelera: true,
                  deleted: true,
                  purgado: true,
                  purgedAt: removedIso,
                  deletedAt: removedIso,
                  rev: Date.now(),
                  deletedReason: 'Eliminado definitivamente en servidor',
                };
              } else {
                raw = change.doc.data() as Record<string, unknown>;
                if (typeof raw.clinicId === 'string' && raw.clinicId.trim()) {
                  if (normalizeSwiftTenantId(raw.clinicId) !== ns.tenantId) return;
                }
              }

              const nestedRev = Number((raw.data as Record<string, unknown> | undefined)?.rev || 0);
              const incomingRev = Math.max(nestedRev, Number(raw.rev || 0), getPatientEffectiveRev(raw));
              const isDeleted = raw.purgado === true || isPatientDeletedOrPurged(raw);

              // Pre-filtro rápido por (id, rev) antes de encolar/disparar lecturas Firestore
              if (!isDeleted) {
                if (incomingRev > 0 && this.hasSeenPatientRev(id, incomingRev, ns.tenantId)) {
                  return;
                }
                const existing = getExisting(id);
                if (existing && !existing.anulado && this.incomingRevIsStale(incomingRev, existing)) {
                  return;
                }
              }

              const prevQueued = pendingById.get(id);
              if (prevQueued && prevQueued.rev > incomingRev && !(isDeleted && !isPatientDeletedOrPurged(prevQueued.raw))) {
                return;
              }
              pendingById.set(id, { id, raw, rev: incomingRev });
              enqueued += 1;
            });

            if (enqueued > 0) {
              schedulePump(0);
            }
          },
          (err) => {
            console.warn(`Listener AcheSwift ${ns.patientsCol}:`, err);
          },
        );
      } catch (err) {
        console.warn('No se pudo abrir el listener AcheSwift:', err);
      }
    });

    return () => {
      cancelled = true;
      pendingById.clear();
      if (pumpTimer !== null) {
        clearTimeout(pumpTimer);
        pumpTimer = null;
      }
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
    const isPayloadPurged = payloadRecord.purgado === true;
    const isPayloadPapelera = isPayloadPurged || isPatientDeletedOrPurged(payloadRecord);
    const revision = Math.max(Number(rev ?? payload.rev ?? 0), getPatientEffectiveRev(payloadRecord)) || Date.now();
    this.markPatientRevSeen(patientId, revision, ns.tenantId);

    if (isPayloadPapelera) {
      const delIso = String(payloadRecord.deletedAt || payloadRecord.anuladoAt || new Date().toISOString());
      const purgedIso = isPayloadPurged ? String(payloadRecord.purgedAt || new Date().toISOString()) : undefined;
      recordPatientTombstone(
        patientId,
        { rev: revision, purgado: isPayloadPurged, deletedAt: delIso, purgedAt: purgedIso || null, pendingSync: false },
        ns.tenantId,
      );
      const deletedPatient: Patient = {
        ...(existingPatient || {
          id: patientId,
          nombre: String(payloadRecord.nombre || 'Paciente'),
          fechaIngreso: new Date().toISOString(),
          prioridad: 'Verde',
          estado: 'Ambulatorio',
          aseguradora: String(payloadRecord.aseguradora || 'Particular'),
          edad: Number(payloadRecord.edad || 0) || 0,
        }),
        id: patientId,
        anulado: true,
        papelera: true,
        deleted: true,
        purgado: isPayloadPurged,
        ...(purgedIso ? { purgedAt: purgedIso } : {}),
        anuladoAt: delIso,
        deletedAt: delIso,
        anuladoMotivo: String(payloadRecord.deletedReason || (isPayloadPurged ? 'Eliminado definitivamente' : 'Eliminado desde Ache-Swift (papelera)')),
        rev: revision,
      };
      await this.syncPatientDirectlyToFirestore(db, deletedPatient, revision, ns.tenantId);
      return deletedPatient;
    }

    const converted = acheSwiftToMediSwiftPatient(payload, existingPatient);
    converted.id = patientId;
    if (existingPatient?.anulado && payloadRecord.papelera === false) {
      converted.anulado = false;
      converted.papelera = false;
      converted.deleted = false;
      converted.purgado = false;
      delete converted.anuladoAt;
      delete converted.deletedAt;
      delete converted.purgedAt;
      delete converted.anuladoMotivo;
      clearPatientTombstone(patientId, revision, ns.tenantId);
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
      if ((msg.type === 'ACHE_SWIFT_DATA_SAVED' || msg.type === 'MEDISWIFT_PATIENT_UPDATED') && msg.payload) {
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
    if (!db) throw new Error('No hay conexión con Firestore para reconciliar AcheSwift.');
    const ns = getAcheClinicNamespace(rawTenantId);
    let imported = 0;
    let updated = 0;
    let skipped = 0;

    const tombstones = getPatientTombstones(ns.tenantId);
    const remoteDeletedById = new Map<string, { rev: number; purgado: boolean }>();

    const patientMap = new Map<string, Patient>();
    const nameDobIndex = new Map<string, string>();
    const nameIndex = new Map<string, string>();
    const nameAmbiguous = new Set<string>();
    const indexPatient = (p: Patient) => {
      if (!p?.id) return;
      patientMap.set(p.id, p);
      if (isPatientDeletedOrPurged(p)) {
        const rev = getPatientEffectiveRev(p);
        const purged = Boolean(p.purgado);
        const prevRem = remoteDeletedById.get(p.id);
        if (!prevRem || rev > prevRem.rev || (purged && !prevRem.purgado)) {
          remoteDeletedById.set(p.id, { rev, purgado: purged });
        }
      }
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
    const liveRawDocs: Array<{ id: string; raw: Record<string, unknown> }> = [];
    try {
      const live = await getDocs(collection(db, ns.patientsCol));
      live.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        liveRawDocs.push({ id: d.id, raw });
        indexPatient({ id: d.id, ...raw } as Patient);
      });
    } catch (err) {
      console.error(`Reconcile: no se pudieron leer /${ns.patientsCol}`, err);
      throw err;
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
      const incomingRev = Math.max(Number(asFormData.rev || 0), getPatientEffectiveRev(asFormData as Record<string, unknown>));
      const tomb = tombstones[targetId];
      if (tomb && incomingRev <= Number(tomb.rev || 0)) {
        skipped += 1;
        return;
      }
      const remDel = remoteDeletedById.get(targetId);
      if (remDel && incomingRev <= remDel.rev) {
        skipped += 1;
        return;
      }
      const existed = patientMap.has(targetId);
      const existingP = patientMap.get(targetId);
      if (existingP && isPatientDeletedOrPurged(existingP) && incomingRev <= getPatientEffectiveRev(existingP)) {
        skipped += 1;
        return;
      }
      const existingRev = getPatientEffectiveRev(existingP);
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
      } catch (err) {
        console.error(`No se pudo guardar el expediente ${targetId} durante la reconciliación:`, err);
        throw err;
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

    const processRemoteDocs = async (docsList: Array<{ id: string; raw: Record<string, unknown> }>) => {
      for (const entry of docsList) {
        const dId = entry.id;
        const raw = entry.raw;
        if (typeof raw.clinicId === 'string' && raw.clinicId.trim()) {
          if (normalizeSwiftTenantId(raw.clinicId) !== ns.tenantId) continue;
        }
        if (isPatientDeletedOrPurged(raw)) {
          const delRev = getPatientEffectiveRev(raw);
          const purged = raw.purgado === true;
          const delIso = String(raw.deletedAt || raw.anuladoAt || new Date().toISOString());
          const purgedIso = purged ? String(raw.purgedAt || delIso) : null;
          const prevRem = remoteDeletedById.get(dId);
          if (!prevRem || delRev > prevRem.rev || (purged && !prevRem.purgado)) {
            remoteDeletedById.set(dId, { rev: delRev, purgado: purged });
          }
          recordPatientTombstone(dId, { rev: delRev, purgado: purged, deletedAt: delIso, purgedAt: purgedIso, pendingSync: false }, ns.tenantId);
          const curP = patientMap.get(dId);
          if (curP && (!curP.anulado || (purged && !curP.purgado) || delRev > getPatientEffectiveRev(curP))) {
            const delPatch = stripUndefined({
              anulado: true,
              papelera: true,
              deleted: true,
              purgado: purged,
              purgedAt: purgedIso || undefined,
              anuladoAt: delIso,
              deletedAt: delIso,
              rev: delRev || Date.now(),
              updatedAt: serverTimestamp(),
            });
            await setDoc(doc(db, ns.patientsCol, dId), delPatch, { merge: true });
            patientMap.set(dId, { ...curP, anulado: true, papelera: true, deleted: true, purgado: purged });
          }
          skipped += 1;
          continue;
        }
        const nested = (raw.data as AcheSwiftFormData) || {};
        const asFormData: AcheSwiftFormData = {
          ...raw,
          ...nested,
          id: String(nested.id || raw.folio || raw.id || dId),
          folio: String(nested.folio || raw.folio || raw.id || dId),
          nombre: String(nested.nombre || raw.nombre || ''),
        };
        queue(asFormData, dId);
      }
    };

    const pullHcGlobal = async (source: Firestore | null | undefined) => {
      if (!source) return;
      try {
        const snap = await getDocs(collection(source, ns.pacientesGlobalCol));
        const docsList = snap.docs.map((d) => ({
          id: d.id,
          raw: d.data() as Record<string, unknown>,
        }));
        await processRemoteDocs(docsList);
      } catch (err) {
        console.error(`Error during ${ns.pacientesGlobalCol} reconciliation:`, err);
        throw err;
      }
    };

    // Reutilizar los documentos ya descargados de db/patientsCol cuando la colección es unificada
    if (ns.pacientesGlobalCol === ns.patientsCol) {
      await processRemoteDocs(liveRawDocs);
    } else {
      await pullHcGlobal(db);
    }
    const bridge = await getAcheSwiftBridge();
    if (bridge?.db && bridge.db !== db) {
      await pullHcGlobal(bridge.db);
    }

    // Push pending local tombstones before pushing any active items (anti-zombie guarantee)
    const freshTombs = getPatientTombstones(ns.tenantId);
    for (const t of Object.values(freshTombs)) {
      if (!t || !t.id) continue;
      const remDel = remoteDeletedById.get(t.id);
      if (t.pendingSync || !remDel || (t.purgado && !remDel.purgado) || t.rev > remDel.rev) {
        try {
          await this.syncPatientPapeleraToAcheSwiftCloud(db, t.id, true, ns.tenantId, {
            rev: t.rev,
            purgado: Boolean(t.purgado),
            purgedAt: t.purgedAt || undefined,
            motivo: t.purgado ? 'Purga definitiva sincronizada' : 'Eliminación sincronizada',
          });
        } catch (err) {
          console.error(`No se pudo sincronizar la baja del expediente ${t.id}:`, err);
          throw err;
        }
      }
    }

    for (const list of buckets.values()) {
      list.sort((a, b) => Number(b.rev || 0) - Number(a.rev || 0));
      const latest = list[0];
      await ingest(latest, String(latest.id || latest.folio || ''));
    }

    // Reconciliación inversa: solo pacientes activos reales no presentes en tombstones
    const latestTombsAfter = getPatientTombstones(ns.tenantId);
    const toPush: Patient[] = [];
    for (const p of patientMap.values()) {
      if (!p || !p.id || isPatientDeletedOrPurged(p)) continue;
      const pRev = getPatientEffectiveRev(p);
      const t = latestTombsAfter[p.id];
      if (t && (t.purgado || pRev <= t.rev)) continue;
      const remDel = remoteDeletedById.get(p.id);
      if (remDel && (remDel.purgado || pRev <= remDel.rev)) continue;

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
      if (!bucketList?.length || (pRev && pRev > bucketMaxRev)) {
        toPush.push(p);
      }
    }

    if (toPush.length > 0) {
      for (const p of toPush) {
        try {
          const pRev = getPatientEffectiveRev(p) || Date.now();
          await this.syncPatientToAcheSwiftCloud(db, p, pRev, ns.tenantId);
        } catch (err) {
          console.error(`No se pudo sincronizar el expediente ${p.id}:`, err);
          throw err;
        }
      }
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('mediswift:ache-sync-reconciled', {
          detail: { tenantId: ns.tenantId },
        }),
      );
    }

    return { imported, updated, skipped, total: imported + updated };
  }
}
