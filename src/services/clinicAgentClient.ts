import { auth } from '../lib/firebase';
import type { TenantDesignConfig, TenantHostingConfig, TenantOperationalConfig } from '../types/tenant';
import { normalizeInstitutionId } from './tenantStorage';

export const AGENTS_EDGE_HOST_STORAGE_KEY = 'ms:v2:agents_edge_host';
export const AGENTS_EDGE_DOMAIN_STORAGE_KEY = 'ms:v2:agents_edge_base_domain';

export interface ClinicAgentStateSnapshot {
  institutionId: string;
  design?: Partial<TenantDesignConfig> | null;
  operations?: Partial<TenantOperationalConfig> | null;
  updatedAt?: string;
}

export interface EdgeHealthResult {
  ok: boolean;
  edgeHost: string;
  latencyMs: number;
  baseDomain?: string;
  message: string;
}

export interface StorageFileMeta {
  key: string;
  filename: string;
  size: number;
  uploadedAt: string;
  httpEtag?: string;
}

export interface NoteSealEvent {
  institutionId: string;
  noteId: string;
  sealedAt: number;
}

export interface PatientSyncEvent {
  institutionId: string;
  patientId: string;
  patient: Record<string, unknown>;
  updatedAt: string;
}

type StateListener = (state: ClinicAgentStateSnapshot) => void;
type NoteSealListener = (ev: NoteSealEvent) => void;
type PatientSyncListener = (ev: PatientSyncEvent) => void;

function cleanEdgeUrl(raw?: string | null): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
  return withProto.replace(/\/+$/, '');
}

function cleanBaseDomain(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^\*\./, '')
    .split('/')[0]
    .replace(/:\d+$/, '')
    .replace(/\.+$/, '');
}

const DEFAULT_CLOUDFLARE_AGENTS_HOST = 'https://mediswift-agents-edge.mediswift.workers.dev';
const DEFAULT_CLOUDFLARE_EDGE_DOMAIN = 'mediswift.workers.dev';

export function getAgentsEdgeHost(): string {
  if (typeof window !== 'undefined') {
    // Si HTMLRewriter inyectó window.__MS_AGENTS_HOST__, tiene máxima prioridad de borde
    const injected = (window as unknown as { __MS_AGENTS_HOST__?: string }).__MS_AGENTS_HOST__;
    if (injected && String(injected).trim()) {
      return cleanEdgeUrl(injected);
    }
    try {
      const stored = window.localStorage.getItem(AGENTS_EDGE_HOST_STORAGE_KEY);
      if (stored !== null) {
        return cleanEdgeUrl(stored);
      }
    } catch {}
  }
  const envUrl = cleanEdgeUrl(import.meta.env.VITE_CLOUDFLARE_AGENTS_HOST as string | undefined);
  return envUrl || DEFAULT_CLOUDFLARE_AGENTS_HOST;
}

export function setAgentsEdgeHost(rawHost: string): string {
  const cleaned = cleanEdgeUrl(rawHost);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AGENTS_EDGE_HOST_STORAGE_KEY, cleaned);
    } catch {}
  }
  return cleaned;
}

export function getAgentsEdgeBaseDomain(): string {
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(AGENTS_EDGE_DOMAIN_STORAGE_KEY);
      if (stored !== null) {
        return cleanBaseDomain(stored);
      }
    } catch {}
  }
  const envDom = cleanBaseDomain(import.meta.env.VITE_CLOUDFLARE_EDGE_DOMAIN as string | undefined);
  return envDom || DEFAULT_CLOUDFLARE_EDGE_DOMAIN;
}

export function setAgentsEdgeBaseDomain(rawDomain: string): string {
  const cleaned = cleanBaseDomain(rawDomain);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AGENTS_EDGE_DOMAIN_STORAGE_KEY, cleaned);
    } catch {}
  }
  return cleaned;
}

async function getAuthIdToken(): Promise<string> {
  try {
    if (auth.currentUser) {
      return await auth.currentUser.getIdToken();
    }
  } catch {}
  return '';
}

class ClinicAgentClientService {
  private sockets = new Map<string, WebSocket>();
  private stateListeners = new Map<string, Set<StateListener>>();
  private sealListeners = new Map<string, Set<NoteSealListener>>();
  private patientSyncListeners = new Map<string, Set<PatientSyncListener>>();
  private reconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private attempts = new Map<string, number>();

  public subscribeClinicState(institutionId: string, listener: StateListener): () => void {
    const cid = normalizeInstitutionId(institutionId);
    let set = this.stateListeners.get(cid);
    if (!set) {
      set = new Set();
      this.stateListeners.set(cid, set);
    }
    set.add(listener);
    void this.ensureSocket(cid);

    return () => {
      const currentSet = this.stateListeners.get(cid);
      if (currentSet) {
        currentSet.delete(listener);
        this.cleanupIfIdle(cid);
      }
    };
  }

  public subscribeNoteSeals(institutionId: string, listener: NoteSealListener): () => void {
    const cid = normalizeInstitutionId(institutionId);
    let set = this.sealListeners.get(cid);
    if (!set) {
      set = new Set();
      this.sealListeners.set(cid, set);
    }
    set.add(listener);
    void this.ensureSocket(cid);

    return () => {
      const currentSet = this.sealListeners.get(cid);
      if (currentSet) {
        currentSet.delete(listener);
        this.cleanupIfIdle(cid);
      }
    };
  }

  public subscribePatientSync(institutionId: string, listener: PatientSyncListener): () => void {
    const cid = normalizeInstitutionId(institutionId);
    let set = this.patientSyncListeners.get(cid);
    if (!set) {
      set = new Set();
      this.patientSyncListeners.set(cid, set);
    }
    set.add(listener);
    void this.ensureSocket(cid);

    return () => {
      const currentSet = this.patientSyncListeners.get(cid);
      if (currentSet) {
        currentSet.delete(listener);
        this.cleanupIfIdle(cid);
      }
    };
  }

  private cleanupIfIdle(cid: string): void {
    const totalSubs =
      (this.stateListeners.get(cid)?.size || 0) +
      (this.sealListeners.get(cid)?.size || 0) +
      (this.patientSyncListeners.get(cid)?.size || 0);

    if (totalSubs === 0) {
      this.stateListeners.delete(cid);
      this.sealListeners.delete(cid);
      this.patientSyncListeners.delete(cid);
      this.closeSocket(cid);
    }
  }

  private closeSocket(cid: string): void {
    const timer = this.reconnectTimers.get(cid);
    if (timer) {
      clearTimeout(timer);
      this.reconnectTimers.delete(cid);
    }
    const existing = this.sockets.get(cid);
    if (existing) {
      try {
        existing.onclose = null;
        existing.close();
      } catch {}
      this.sockets.delete(cid);
    }
  }

  private scheduleReconnect(cid: string): void {
    const hasListeners =
      (this.stateListeners.get(cid)?.size || 0) +
        (this.sealListeners.get(cid)?.size || 0) +
        (this.patientSyncListeners.get(cid)?.size || 0) >
      0;
    if (!hasListeners || !getAgentsEdgeHost()) return;
    const prevTimer = this.reconnectTimers.get(cid);
    if (prevTimer) clearTimeout(prevTimer);
    const attempt = this.attempts.get(cid) || 0;
    const delay = Math.min(30_000, Math.round(1500 * Math.pow(1.8, attempt)));
    this.attempts.set(cid, attempt + 1);
    const timer = setTimeout(() => {
      void this.ensureSocket(cid);
    }, delay);
    this.reconnectTimers.set(cid, timer);
  }

  private async ensureSocket(cid: string): Promise<void> {
    if (typeof window === 'undefined') return;
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return;

    const current = this.sockets.get(cid);
    if (current && (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const token = await getAuthIdToken();
    const wsProto = edgeHost.startsWith('http://') ? 'ws://' : 'wss://';
    const hostNoProto = edgeHost.replace(/^https?:\/\//, '');
    // Seguridad: enviar el JWT en el primer frame autenticado tras abrir el socket (nunca en ?token= URL).
    const wsUrl = `${wsProto}${hostNoProto}/agents/clinic-agent/${encodeURIComponent(cid)}`;

    try {
      const socket = new WebSocket(wsUrl);
      this.sockets.set(cid, socket);

      socket.onopen = () => {
        this.attempts.set(cid, 0);
        if (token) {
          try {
            socket.send(JSON.stringify({ type: 'AUTH', token, institutionId: cid }));
          } catch {}
        }
      };

      socket.onmessage = (ev) => {
        try {
          const parsed = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
          if (!parsed || typeof parsed !== 'object') return;

          // 1. Sincronización de configuración remota
          const statePayload: ClinicAgentStateSnapshot | null =
            parsed.type === 'cf_agent_state' && parsed.state
              ? (parsed.state as ClinicAgentStateSnapshot)
              : parsed.type === 'REMOTE_CONFIG_PUSH'
                ? (parsed as ClinicAgentStateSnapshot)
                : null;
          if (statePayload) {
            const subs = this.stateListeners.get(cid);
            subs?.forEach((cb) => {
              try {
                cb(statePayload);
              } catch {}
            });
          }

          // 2. Evento NOM-004 de sello inmutable a los 30 minutos
          if (parsed.type === 'CLINICAL_NOTE_SEALED') {
            const sealSubs = this.sealListeners.get(cid);
            sealSubs?.forEach((cb) => {
              try {
                cb({
                  institutionId: parsed.institutionId || cid,
                  noteId: parsed.noteId,
                  sealedAt: parsed.sealedAt || Date.now(),
                });
              } catch {}
            });
          }

          // 3. Evento de paciente sincronizado
          if (parsed.type === 'PATIENT_SYNC_PUSH' && parsed.patient) {
            const patientSubs = this.patientSyncListeners.get(cid);
            patientSubs?.forEach((cb) => {
              try {
                cb({
                  institutionId: parsed.institutionId || cid,
                  patientId: parsed.patientId,
                  patient: parsed.patient as Record<string, unknown>,
                  updatedAt: parsed.updatedAt || new Date().toISOString(),
                });
              } catch {}
            });
          }
        } catch {}
      };

      socket.onclose = () => {
        this.sockets.delete(cid);
        this.scheduleReconnect(cid);
      };

      socket.onerror = () => {};
    } catch {
      this.sockets.delete(cid);
    }
  }

  public async checkEdgeHealth(explicitHost?: string): Promise<EdgeHealthResult> {
    const edgeHost = cleanEdgeUrl(explicitHost ?? getAgentsEdgeHost());
    if (!edgeHost) {
      return {
        ok: false,
        edgeHost: '',
        latencyMs: 0,
        message: 'No se ha configurado aún la URL del Worker de Cloudflare Agents SDK.',
      };
    }
    const start = performance.now();
    try {
      const res = await fetch(`${edgeHost}/api/health`, { method: 'GET' });
      const latencyMs = Math.round(performance.now() - start);
      if (!res.ok) {
        return {
          ok: false,
          edgeHost,
          latencyMs,
          message: `El Worker respondió con estado HTTP ${res.status}.`,
        };
      }
      const data = (await res.json()) as { ok?: boolean; baseDomain?: string; service?: string };
      return {
        ok: Boolean(data.ok),
        edgeHost,
        latencyMs,
        baseDomain: data.baseDomain,
        message: `Cloudflare Agents SDK activo (${latencyMs} ms)${data.baseDomain ? ` · Dominio base: *.${data.baseDomain}` : ''}.`,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        edgeHost,
        latencyMs: Math.round(performance.now() - start),
        message: err instanceof Error ? err.message : 'No fue posible conectar con el Worker.',
      };
    }
  }

  public async registerInstitutionOnEdge(input: {
    institutionId: string;
    name: string;
    shortName?: string;
    tagline?: string;
    logoUrl?: string;
    faviconUrl?: string;
    appIconUrl?: string;
    appIcon192Url?: string;
    appIcon512Url?: string;
    appleTouchIconUrl?: string;
    primary?: string;
    accent?: string;
    hosting?: TenantHostingConfig;
  }): Promise<boolean> {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return false;
    const token = await getAuthIdToken();
    try {
      const res = await fetch(`${edgeHost}/api/registry/institutions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          ...input,
          institutionId: normalizeInstitutionId(input.institutionId),
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async pushRemoteInstitutionConfig(
    institutionId: string,
    designPatch?: Partial<TenantDesignConfig> | null,
    opsPatch?: Partial<TenantOperationalConfig> | null,
  ): Promise<boolean> {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return false;
    const cid = normalizeInstitutionId(institutionId);
    const token = await getAuthIdToken();
    try {
      const res = await fetch(`${edgeHost}/api/institutions/${encodeURIComponent(cid)}/remote-config`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          institutionId: cid,
          design: designPatch || undefined,
          operations: opsPatch || undefined,
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async scheduleClinicalNoteSeal(input: {
    institutionId: string;
    noteId: string;
    patientId: string;
    docType: string;
    payload: unknown;
    author: string;
  }): Promise<{ ok: boolean; sealed?: boolean; error?: string }> {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return { ok: false, error: 'Edge Host no configurado' };
    const cid = normalizeInstitutionId(input.institutionId);
    const token = await getAuthIdToken();
    try {
      const res = await fetch(`${edgeHost}/api/institutions/${encodeURIComponent(cid)}/rpc`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          method: 'registerClinicalNote',
          args: [input.noteId, input.patientId, input.docType, input.payload, input.author],
        }),
      });
      const data = (await res.json()) as { ok?: boolean; result?: { ok: boolean; sealed: boolean; error?: string } };
      return data.result || { ok: res.ok };
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Error al registrar nota' };
    }
  }

  public async getClinicalNoteStatus(
    institutionId: string,
    noteId: string,
  ): Promise<{ ok: boolean; note?: unknown; error?: string }> {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return { ok: false, error: 'Edge Host no configurado' };
    const cid = normalizeInstitutionId(institutionId);
    const token = await getAuthIdToken();
    try {
      const res = await fetch(`${edgeHost}/api/institutions/${encodeURIComponent(cid)}/notes/${encodeURIComponent(noteId)}`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      return (await res.json()) as { ok: boolean; note?: unknown };
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Error al consultar nota' };
    }
  }

  public async syncPatientMirror(
    institutionId: string,
    patientId: string,
    payload: Record<string, unknown>,
  ): Promise<boolean> {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return false;
    const cid = normalizeInstitutionId(institutionId);
    const token = await getAuthIdToken();
    try {
      const res = await fetch(`${edgeHost}/api/institutions/${encodeURIComponent(cid)}/rpc`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          method: 'upsertPatientSync',
          args: [patientId, payload],
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async triggerManualR2Backup(institutionId: string): Promise<{ ok: boolean; key?: string; error?: string }> {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return { ok: false, error: 'Edge Host no configurado' };
    const cid = normalizeInstitutionId(institutionId);
    const token = await getAuthIdToken();
    try {
      const res = await fetch(`${edgeHost}/api/institutions/${encodeURIComponent(cid)}/backup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = (await res.json()) as { ok?: boolean; result?: { ok: boolean; key?: string }; error?: string };
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      return { ok: true, key: data.result?.key };
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Error al disparar respaldo' };
    }
  }

  public async uploadClinicStorageFile(
    institutionId: string,
    folder: 'logos' | 'pdfs' | 'attachments' | 'backups',
    fileData: Blob | File | ArrayBuffer,
    filename: string,
  ): Promise<{ ok: boolean; url?: string; key?: string; error?: string }> {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return { ok: false, error: 'Edge Host no configurado' };
    const cid = normalizeInstitutionId(institutionId);
    const token = await getAuthIdToken();
    try {
      const contentType = fileData instanceof File || fileData instanceof Blob ? fileData.type : 'application/octet-stream';
      const res = await fetch(
        `${edgeHost}/api/institutions/${encodeURIComponent(cid)}/storage/${folder}/${encodeURIComponent(filename)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': contentType || 'application/octet-stream',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: fileData,
        },
      );
      const data = (await res.json()) as { ok?: boolean; url?: string; key?: string; error?: string };
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      return { ok: true, url: `${edgeHost}${data.url}`, key: data.key };
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Error al subir archivo a R2' };
    }
  }

  public async listClinicStorageFiles(
    institutionId: string,
    folder: 'logos' | 'pdfs' | 'attachments' | 'backups',
  ): Promise<StorageFileMeta[]> {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return [];
    const cid = normalizeInstitutionId(institutionId);
    const token = await getAuthIdToken();
    try {
      const res = await fetch(`${edgeHost}/api/institutions/${encodeURIComponent(cid)}/storage/${folder}`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { ok?: boolean; files?: StorageFileMeta[] };
      return data.files || [];
    } catch {
      return [];
    }
  }

  public getClinicStorageFileUrl(institutionId: string, folder: string, filename: string): string {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return '';
    const cid = normalizeInstitutionId(institutionId);
    return `${edgeHost}/api/institutions/${encodeURIComponent(cid)}/storage/${folder}/${encodeURIComponent(filename)}`;
  }
}

export const clinicAgentClient = new ClinicAgentClientService();
