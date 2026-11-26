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

type StateListener = (state: ClinicAgentStateSnapshot) => void;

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

export function getAgentsEdgeHost(): string {
  const envUrl = cleanEdgeUrl(import.meta.env.VITE_CLOUDFLARE_AGENTS_HOST as string | undefined);
  if (envUrl) return envUrl;
  if (typeof window === 'undefined') return '';
  try {
    return cleanEdgeUrl(window.localStorage.getItem(AGENTS_EDGE_HOST_STORAGE_KEY));
  } catch {
    return '';
  }
}

export function setAgentsEdgeHost(rawHost: string): string {
  const cleaned = cleanEdgeUrl(rawHost);
  if (typeof window !== 'undefined') {
    try {
      if (cleaned) {
        window.localStorage.setItem(AGENTS_EDGE_HOST_STORAGE_KEY, cleaned);
      } else {
        window.localStorage.removeItem(AGENTS_EDGE_HOST_STORAGE_KEY);
      }
    } catch {}
  }
  return cleaned;
}

export function getAgentsEdgeBaseDomain(): string {
  const envDom = cleanBaseDomain(import.meta.env.VITE_CLOUDFLARE_EDGE_DOMAIN as string | undefined);
  if (envDom) return envDom;
  if (typeof window === 'undefined') return '';
  try {
    return cleanBaseDomain(window.localStorage.getItem(AGENTS_EDGE_DOMAIN_STORAGE_KEY));
  } catch {
    return '';
  }
}

export function setAgentsEdgeBaseDomain(rawDomain: string): string {
  const cleaned = cleanBaseDomain(rawDomain);
  if (typeof window !== 'undefined') {
    try {
      if (cleaned) {
        window.localStorage.setItem(AGENTS_EDGE_DOMAIN_STORAGE_KEY, cleaned);
      } else {
        window.localStorage.removeItem(AGENTS_EDGE_DOMAIN_STORAGE_KEY);
      }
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
  private listeners = new Map<string, Set<StateListener>>();
  private reconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private attempts = new Map<string, number>();

  public subscribeClinicState(institutionId: string, listener: StateListener): () => void {
    const cid = normalizeInstitutionId(institutionId);
    let set = this.listeners.get(cid);
    if (!set) {
      set = new Set();
      this.listeners.set(cid, set);
    }
    set.add(listener);
    void this.ensureSocket(cid);

    return () => {
      const currentSet = this.listeners.get(cid);
      if (currentSet) {
        currentSet.delete(listener);
        if (currentSet.size === 0) {
          this.listeners.delete(cid);
          this.closeSocket(cid);
        }
      }
    };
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
    if (!this.listeners.get(cid)?.size || !getAgentsEdgeHost()) return;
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
    const wsUrl = `${wsProto}${hostNoProto}/agents/clinic-agent/${encodeURIComponent(cid)}${
      token ? `?token=${encodeURIComponent(token)}` : ''
    }`;

    try {
      const socket = new WebSocket(wsUrl);
      this.sockets.set(cid, socket);

      socket.onopen = () => {
        this.attempts.set(cid, 0);
      };

      socket.onmessage = (ev) => {
        try {
          const parsed = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
          if (!parsed || typeof parsed !== 'object') return;
          const statePayload: ClinicAgentStateSnapshot | null =
            parsed.type === 'cf_agent_state' && parsed.state
              ? (parsed.state as ClinicAgentStateSnapshot)
              : parsed.type === 'REMOTE_CONFIG_PUSH'
                ? (parsed as ClinicAgentStateSnapshot)
                : null;
          if (statePayload) {
            const subs = this.listeners.get(cid);
            subs?.forEach((cb) => {
              try {
                cb(statePayload);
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
  }): Promise<boolean> {
    const edgeHost = getAgentsEdgeHost();
    if (!edgeHost) return false;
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
      return res.ok;
    } catch {
      return false;
    }
  }
}

export const clinicAgentClient = new ClinicAgentClientService();
