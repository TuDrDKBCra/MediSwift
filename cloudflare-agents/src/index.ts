import { getAgentByName, routeAgentRequest } from 'agents';
import { ClinicAgent } from './agents/ClinicAgent';
import { RegistryAgent } from './agents/RegistryAgent';
import { extractBearerOrQueryToken, verifyFirebaseIdToken } from './auth/verifyFirebaseJwt';
import type { BootBrandingPayload, Env } from './types';
import { normalizeTenantSlug } from './types';

export { ClinicAgent, RegistryAgent };

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function escapeAttr(val: string): string {
  return val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

class LockedTenantHeadInjector implements HTMLRewriterElementContentHandlers {
  constructor(
    private readonly institutionId: string,
    private readonly branding?: BootBrandingPayload,
    private readonly edgeHost?: string,
  ) {}

  element(el: Element): void {
    const safeId = escapeAttr(this.institutionId);
    const jsonBranding = this.branding ? JSON.stringify(this.branding).replace(/</g, '\\u003c') : 'null';
    const jsonEdgeHost = this.edgeHost ? JSON.stringify(this.edgeHost).replace(/</g, '\\u003c') : '""';
    el.prepend(
      `<meta name="ms-locked-tenant" content="${safeId}" />` +
        `<script>window.__MS_AGENTS_HOST__=${jsonEdgeHost};${
          this.branding ? `window.__MS_EDGE_BRANDING__=${jsonBranding};` : ''
        }</script>`,
      { html: true },
    );
  }
}

function parseSubdomainTenant(
  hostname: string,
  baseDomain: string,
  adminSubdomain: string,
): { mode: 'admin_hub' | 'clinic_subdomain' | 'custom_or_root'; slug?: string; appTarget?: 'mediswift' | 'ache-swift' } {
  const host = hostname.toLowerCase();
  const base = baseDomain.toLowerCase();
  if (!base || host === base || host === `www.${base}` || host === `${adminSubdomain}.${base}`) {
    return { mode: 'admin_hub' };
  }
  if (host.endsWith(`.${base}`)) {
    const sub = host.slice(0, -(base.length + 1));
    if (!sub || sub.includes('.')) return { mode: 'custom_or_root' };
    if (sub === 'as') {
      return { mode: 'clinic_subdomain', slug: 'mediswift-flagship', appTarget: 'ache-swift' };
    }
    if (sub.startsWith('as-')) {
      return { mode: 'clinic_subdomain', slug: normalizeTenantSlug(sub.slice(3)), appTarget: 'ache-swift' };
    }
    return { mode: 'clinic_subdomain', slug: normalizeTenantSlug(sub), appTarget: 'mediswift' };
  }
  return { mode: 'custom_or_root' };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const edgeOrigin = `${url.protocol}//${url.host}`;

    // 1. Endpoint de diagnóstico de salud del Worker
    if (url.pathname === '/api/health') {
      return withCors(
        Response.json({
          ok: true,
          service: 'mediswift-cloudflare-agents',
          baseDomain: env.BASE_DOMAIN,
          durableObjects: ['ClinicAgent', 'RegistryAgent'],
          timestamp: new Date().toISOString(),
        }),
      );
    }

    // 2. Registro instantáneo (0s) de nuevas instituciones o dominios desde el Hub Central SuperAdmin
    if (url.pathname === '/api/registry/institutions' && request.method === 'POST') {
      const token = extractBearerOrQueryToken(request);
      const claims = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_IDS);
      if (!claims?.isSuperAdmin) {
        return withCors(Response.json({ ok: false, error: 'Requiere privilegios SuperAdmin' }, { status: 403 }));
      }
      const registry = await getAgentByName(env.RegistryAgent, 'global');
      const res = await registry.fetch(new Request('https://internal/upsert', { method: 'POST', body: request.body }));
      return withCors(res);
    }

    // 3. Control remoto en tiempo real (/api/institutions/:id/remote-config y /rpc)
    const instApiMatch = url.pathname.match(/^\/api\/institutions\/([a-zA-Z0-9_-]+)\/(remote-config|rpc)$/);
    if (instApiMatch && request.method === 'POST') {
      const targetId = normalizeTenantSlug(instApiMatch[1]);
      const action = instApiMatch[2];
      const token = extractBearerOrQueryToken(request);
      const claims = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_IDS);

      if (!claims) {
        return withCors(Response.json({ ok: false, error: 'Token de sesión inválido o ausente' }, { status: 401 }));
      }
      if (!claims.isSuperAdmin && claims.institutionId && claims.institutionId !== targetId) {
        return withCors(
          Response.json({ ok: false, error: 'Aislamiento estricto: no autorizado para otra institución' }, { status: 403 }),
        );
      }
      if (action === 'remote-config' && !claims.isSuperAdmin && claims.institutionId !== targetId) {
        return withCors(Response.json({ ok: false, error: 'No autorizado' }, { status: 403 }));
      }

      const clinicAgent = await getAgentByName(env.ClinicAgent, targetId);
      const forwardHeaders = new Headers(request.headers);
      forwardHeaders.set('X-Verified-Uid', claims.uid);
      const agentRes = await clinicAgent.fetch(
        new Request(`https://internal/${action}`, {
          method: 'POST',
          headers: forwardHeaders,
          body: request.body,
        }),
      );
      return withCors(agentRes);
    }

    // 4. WebSocket y ruteo nativo de Cloudflare Agents SDK (`/agents/clinic-agent/{institutionId}`)
    if (url.pathname.startsWith('/agents/')) {
      const routed = await routeAgentRequest(request, env, {
        cors: true,
        onBeforeConnect: async (req, { name }) => {
          const targetCid = normalizeTenantSlug(name);
          const token = extractBearerOrQueryToken(req);
          if (!token) {
            // Permitir lectura de branding público en WebSocket; las mutaciones RPC exigen JWT verificado
            return undefined;
          }
          const claims = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_IDS);
          if (!claims) {
            return new Response('Sesión inválida', { status: 401 });
          }
          if (!claims.isSuperAdmin && claims.institutionId && claims.institutionId !== targetCid) {
            return new Response('Aislamiento institucional: acceso denegado', { status: 403 });
          }
          return undefined;
        },
      });
      if (routed) return routed;
    }

    // 5. Edge Router Multi-Hospital con inyección en 0ms vía HTMLRewriter
    const parsedHost = parseSubdomainTenant(url.hostname, env.BASE_DOMAIN, env.ADMIN_SUBDOMAIN || 'admin');
    const pathLockMatch = url.pathname.match(/^\/c\/([a-zA-Z0-9_-]+)(?:\/|$)/);

    let lockedTenantId = '';
    let appTarget: 'mediswift' | 'ache-swift' = 'mediswift';
    let branding: BootBrandingPayload | undefined;

    if (parsedHost.mode === 'clinic_subdomain' && parsedHost.slug) {
      lockedTenantId = parsedHost.slug;
      appTarget = parsedHost.appTarget || 'mediswift';
      const registry = await getAgentByName(env.RegistryAgent, 'global');
      const regRes = await registry.fetch(`https://internal/resolve?slug=${encodeURIComponent(lockedTenantId)}`);
      if (regRes.ok) {
        const info = (await regRes.json()) as { branding?: BootBrandingPayload };
        branding = info.branding;
      }
    } else if (pathLockMatch && pathLockMatch[1]) {
      lockedTenantId = normalizeTenantSlug(pathLockMatch[1]);
      const registry = await getAgentByName(env.RegistryAgent, 'global');
      const regRes = await registry.fetch(`https://internal/resolve?slug=${encodeURIComponent(lockedTenantId)}`);
      if (regRes.ok) {
        const info = (await regRes.json()) as { branding?: BootBrandingPayload };
        branding = info.branding;
      }
    } else if (parsedHost.mode === 'custom_or_root' && !url.hostname.endsWith('.workers.dev')) {
      const registry = await getAgentByName(env.RegistryAgent, 'global');
      const regRes = await registry.fetch(`https://internal/resolve?hostname=${encodeURIComponent(url.hostname)}`);
      if (regRes.ok) {
        const info = (await regRes.json()) as {
          found: boolean;
          institutionId?: string;
          appTarget: 'mediswift' | 'ache-swift';
          branding?: BootBrandingPayload;
        };
        if (info.found && info.institutionId) {
          lockedTenantId = info.institutionId;
          appTarget = info.appTarget;
          branding = info.branding;
        }
      }
    }

    const upstreamBase = appTarget === 'ache-swift' ? env.ACHESWIFT_ORIGIN : env.MEDISWIFT_ORIGIN;
    const upstreamUrl = new URL(url.pathname + url.search, upstreamBase);
    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: request.method,
      headers: request.headers,
    });

    const contentType = upstreamRes.headers.get('content-type') || '';
    if (lockedTenantId && contentType.includes('text/html')) {
      return new HTMLRewriter()
        .on('head', new LockedTenantHeadInjector(lockedTenantId, branding, edgeOrigin))
        .transform(upstreamRes);
    }

    return upstreamRes;
  },
};
