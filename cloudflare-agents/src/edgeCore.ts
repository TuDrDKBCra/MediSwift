import { extractBearerOrQueryToken, verifyFirebaseIdToken } from './auth/verifyFirebaseJwt.ts';
import { AdminHubHeadInjector, LockedTenantHeadInjector, parseSubdomainTenant } from './router.ts';
import type { BootBrandingPayload, Env, StorageFolder } from './types.ts';
import {
  getMimeTypeForFilename,
  isAllowedStorageFolder,
  normalizeTenantSlug,
  sanitizeStorageFilename,
} from './types.ts';

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Verified-Uid, X-Forwarded-Host',
};

export function withCors(res: Response): Response {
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

export interface EdgeCoreDependencies {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getAgentByName?: (namespace: any, name: string) => Promise<{ fetch: (request: Request | string) => Promise<Response> }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  routeAgentRequest?: (
    request: Request,
    env: any,
    options?: any,
  ) => Promise<Response | null | undefined>;
}

export async function handleEdgeRequest(
  request: Request,
  env: Env,
  deps: EdgeCoreDependencies = {},
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const edgeOrigin = `${url.protocol}//${url.host}`;

  // Helper para resolver agentes ya sea vía inyección o fallback dinámico
  const resolveAgent = async (namespace: unknown, name: string) => {
    if (deps.getAgentByName) {
      return await deps.getAgentByName(namespace, name);
    }
    const ns = namespace as { idFromName: (n: string) => unknown; get: (id: unknown) => { fetch: (req: Request | string) => Promise<Response> } };
    return ns.get(ns.idFromName(name));
  };

  // 1. Diagnóstico de salud del Worker
  if (url.pathname === '/api/health') {
    return withCors(
      Response.json({
        ok: true,
        service: 'mediswift-cloudflare-agents',
        baseDomain: env.BASE_DOMAIN,
        durableObjects: ['ClinicAgent', 'RegistryAgent'],
        r2StorageConfigured: Boolean(env.CLINIC_STORAGE),
        timestamp: new Date().toISOString(),
      }),
    );
  }

  // 2. Registro y consulta de instituciones desde el Hub Central SuperAdmin
  if (url.pathname === '/api/registry/institutions') {
    const token = extractBearerOrQueryToken(request);
    const claims = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_IDS);
    if (!claims?.isSuperAdmin) {
      return withCors(
        Response.json({ ok: false, error: 'Requiere privilegios SuperAdmin para gestionar el registro central' }, { status: 403 }),
      );
    }
    const registry = await resolveAgent(env.RegistryAgent, 'global');

    if (request.method === 'POST') {
      const res = await registry.fetch(
        new Request('https://internal/upsert', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Verified-SuperAdmin': 'true',
            'X-Verified-Uid': claims.uid,
          },
          body: request.body,
        }),
      );
      return withCors(res);
    }
    if (request.method === 'GET') {
      const res = await registry.fetch('https://internal/list');
      return withCors(res);
    }
  }

  // 3. R2 Vault Storage: Archivos y respaldos aislados en R2 (`institutions/{institutionId}/{logos,pdfs,attachments,backups}/`)
  const storageMatch = url.pathname.match(
    /^\/api\/institutions\/([a-zA-Z0-9_-]+)\/storage\/([a-zA-Z0-9_-]+)(?:\/([^/]+))?$/,
  );
  if (storageMatch) {
    if (!env.CLINIC_STORAGE) {
      return withCors(
        Response.json({ ok: false, error: 'R2 Bucket CLINIC_STORAGE no configurado en este entorno' }, { status: 503 }),
      );
    }

    const targetId = normalizeTenantSlug(storageMatch[1]);
    const rawFolder = storageMatch[2];
    const rawFilename = storageMatch[3] ? decodeURIComponent(storageMatch[3]) : undefined;

    if (!isAllowedStorageFolder(rawFolder)) {
      return withCors(
        Response.json({ ok: false, error: `Carpeta no permitida. Carpetas válidas: logos, pdfs, attachments, backups` }, { status: 400 }),
      );
    }
    const folder: StorageFolder = rawFolder;

    // Seguridad PHI: Para logos la lectura pública es permitida (branding rápido); para PDFs, adjuntos y respaldos se exige JWT con tenant verificado
    const isPublicRead = request.method === 'GET' && rawFilename && folder === 'logos';
    let verifiedUid = 'anonymous';
    let verifiedSuperAdmin = false;
    let verifiedTenantId = targetId;

    if (!isPublicRead) {
      const token = extractBearerOrQueryToken(request);
      const claims = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_IDS);
      if (!claims) {
        return withCors(
          Response.json({ ok: false, error: 'Sesión no autorizada o token ausente' }, { status: 401 }),
        );
      }
      if (!claims.isSuperAdmin && claims.institutionId && claims.institutionId !== targetId) {
        return withCors(
          Response.json(
            { ok: false, error: 'Aislamiento institucional estricto: no autorizado para acceder al almacenamiento de otra institución' },
            { status: 403 },
          ),
        );
      }
      verifiedUid = claims.uid;
      verifiedSuperAdmin = claims.isSuperAdmin;
      verifiedTenantId = claims.institutionId || targetId;
    }

    // GET: Descargar archivo o listar carpeta
    if (request.method === 'GET') {
      if (rawFilename) {
        const cleanFilename = sanitizeStorageFilename(rawFilename);
        const r2Key = `institutions/${targetId}/${folder}/${cleanFilename}`;
        const object = await env.CLINIC_STORAGE.get(r2Key);
        if (!object) {
          return withCors(Response.json({ ok: false, error: 'Archivo no encontrado en R2' }, { status: 404 }));
        }

        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set('etag', object.httpEtag);
        if (!headers.has('content-type')) {
          headers.set('content-type', getMimeTypeForFilename(cleanFilename));
        }
        headers.set(
          'cache-control',
          folder === 'logos' ? 'public, max-age=86400, stale-while-revalidate=604800' : 'private, no-cache',
        );
        for (const [k, v] of Object.entries(CORS_HEADERS)) {
          headers.set(k, v);
        }
        return new Response(object.body, { headers });
      } else {
        // Listar archivos en la carpeta
        const listPrefix = `institutions/${targetId}/${folder}/`;
        const listing = await env.CLINIC_STORAGE.list({ prefix: listPrefix, limit: 100 });
        const files = listing.objects.map((o) => ({
          key: o.key,
          filename: o.key.slice(listPrefix.length),
          size: o.size,
          uploadedAt: o.uploaded.toISOString(),
          httpEtag: o.httpEtag,
        }));
        return withCors(Response.json({ ok: true, institutionId: targetId, folder, files }));
      }
    }

    // POST / PUT: Subir archivo a R2 y registrarlo en SQLite físico
    if (request.method === 'POST' || request.method === 'PUT') {
      if (!rawFilename) {
        return withCors(Response.json({ ok: false, error: 'Falta nombre de archivo en la ruta' }, { status: 400 }));
      }
      const cleanFilename = sanitizeStorageFilename(rawFilename);
      const r2Key = `institutions/${targetId}/${folder}/${cleanFilename}`;
      const contentType = request.headers.get('content-type') || getMimeTypeForFilename(cleanFilename);

      const savedObj = await env.CLINIC_STORAGE.put(r2Key, request.body, {
        httpMetadata: { contentType },
        customMetadata: {
          institutionId: targetId,
          uploadedBy: verifiedUid,
          folder,
          uploadedAt: new Date().toISOString(),
        },
      });

      // Indexar en SQLite físico de ClinicAgent
      const clinicAgent = await resolveAgent(env.ClinicAgent, targetId);
      await clinicAgent.fetch(
        new Request('https://internal/rpc', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Verified-Uid': verifiedUid,
            'X-Verified-SuperAdmin': verifiedSuperAdmin ? 'true' : 'false',
            'X-Verified-TenantId': verifiedTenantId,
          },
          body: JSON.stringify({
            method: 'indexAttachment',
            args: [
              {
                key: r2Key,
                folder,
                filename: cleanFilename,
                contentType,
                sizeBytes: savedObj.size,
                uploadedBy: verifiedUid,
                createdAt: Date.now(),
              },
            ],
          }),
        }),
      );

      return withCors(
        Response.json({
          ok: true,
          key: r2Key,
          filename: cleanFilename,
          folder,
          size: savedObj.size,
          contentType,
          url: `/api/institutions/${targetId}/storage/${folder}/${encodeURIComponent(cleanFilename)}`,
        }),
      );
    }

    // DELETE: Eliminar archivo de R2
    if (request.method === 'DELETE') {
      if (!rawFilename) {
        return withCors(Response.json({ ok: false, error: 'Falta nombre de archivo en la ruta' }, { status: 400 }));
      }
      const cleanFilename = sanitizeStorageFilename(rawFilename);
      const r2Key = `institutions/${targetId}/${folder}/${cleanFilename}`;
      await env.CLINIC_STORAGE.delete(r2Key);

      const clinicAgent = await resolveAgent(env.ClinicAgent, targetId);
      await clinicAgent.fetch(
        new Request('https://internal/rpc', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Verified-Uid': verifiedUid,
            'X-Verified-SuperAdmin': verifiedSuperAdmin ? 'true' : 'false',
            'X-Verified-TenantId': verifiedTenantId,
          },
          body: JSON.stringify({
            method: 'removeAttachmentIndex',
            args: [r2Key, verifiedUid],
          }),
        }),
      );

      return withCors(Response.json({ ok: true, deletedKey: r2Key }));
    }
  }

  // 4. Disparar Respaldo Manual a R2 (/api/institutions/:id/backup)
  const backupMatch = url.pathname.match(/^\/api\/institutions\/([a-zA-Z0-9_-]+)\/backup$/);
  if (backupMatch && request.method === 'POST') {
    const targetId = normalizeTenantSlug(backupMatch[1]);
    const token = extractBearerOrQueryToken(request);
    const claims = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_IDS);
    if (!claims) {
      return withCors(Response.json({ ok: false, error: 'Sesión no autorizada o token ausente' }, { status: 401 }));
    }
    if (!claims.isSuperAdmin && claims.institutionId && claims.institutionId !== targetId) {
      return withCors(
        Response.json(
          { ok: false, error: 'Aislamiento institucional estricto: no autorizado para respaldar otra institución' },
          { status: 403 },
        ),
      );
    }

    const clinicAgent = await resolveAgent(env.ClinicAgent, targetId);
    const res = await clinicAgent.fetch(
      new Request('https://internal/rpc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Verified-Uid': claims.uid,
          'X-Verified-SuperAdmin': claims.isSuperAdmin ? 'true' : 'false',
          'X-Verified-TenantId': claims.institutionId || targetId,
        },
        body: JSON.stringify({ method: 'triggerManualR2Backup', args: [claims.uid] }),
      }),
    );
    return withCors(res);
  }

  // 5. Control remoto en tiempo real (/api/institutions/:id/remote-config y /rpc)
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

    const clinicAgent = await resolveAgent(env.ClinicAgent, targetId);
    const forwardHeaders = new Headers(request.headers);
    forwardHeaders.set('X-Verified-Uid', claims.uid);
    forwardHeaders.set('X-Verified-SuperAdmin', claims.isSuperAdmin ? 'true' : 'false');
    forwardHeaders.set('X-Verified-TenantId', claims.institutionId || targetId);

    const agentRes = await clinicAgent.fetch(
      new Request(`https://internal/${action}`, {
        method: 'POST',
        headers: forwardHeaders,
        body: request.body,
      }),
    );
    return withCors(agentRes);
  }

  // 6. Consulta de notas clínicas bajo NOM-004 (/api/institutions/:id/notes/:noteId)
  const noteMatch = url.pathname.match(/^\/api\/institutions\/([a-zA-Z0-9_-]+)\/notes\/([^/]+)$/);
  if (noteMatch && request.method === 'GET') {
    const targetId = normalizeTenantSlug(noteMatch[1]);
    const noteId = noteMatch[2];
    const token = extractBearerOrQueryToken(request);
    const claims = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_IDS);

    if (!claims) {
      return withCors(Response.json({ ok: false, error: 'Token de sesión requerido' }, { status: 401 }));
    }
    if (!claims.isSuperAdmin && claims.institutionId && claims.institutionId !== targetId) {
      return withCors(Response.json({ ok: false, error: 'Aislamiento estricto' }, { status: 403 }));
    }

    const clinicAgent = await resolveAgent(env.ClinicAgent, targetId);
    const res = await clinicAgent.fetch(
      new Request('https://internal/rpc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Verified-Uid': claims.uid,
          'X-Verified-SuperAdmin': claims.isSuperAdmin ? 'true' : 'false',
          'X-Verified-TenantId': claims.institutionId || targetId,
        },
        body: JSON.stringify({ method: 'getClinicalNote', args: [noteId] }),
      }),
    );
    return withCors(res);
  }

  // 7. WebSocket y ruteo nativo de Cloudflare Agents SDK (`/agents/clinic-agent/{institutionId}`)
  if (url.pathname.startsWith('/agents/')) {
    if (deps.routeAgentRequest) {
      const routed = await deps.routeAgentRequest(request, env, {
        cors: true,
        onBeforeConnect: async (req: Request, { name }: { name: string }) => {
          const targetCid = normalizeTenantSlug(name);
          const token = extractBearerOrQueryToken(req);
          if (!token) {
            // Permitir handshake WebSocket para recibir autenticación en el primer frame `{ type: 'AUTH', token, institutionId }`
            const isWsUpgrade = (req.headers.get('Upgrade') || '').toLowerCase() === 'websocket';
            if (isWsUpgrade) {
              req.headers.set('X-Auth-Pending', 'true');
              return undefined;
            }
            return new Response('Sesión no autorizada o token ausente', { status: 401 });
          }
          const claims = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_IDS);
          if (!claims) {
            return new Response('Sesión inválida', { status: 401 });
          }
          if (!claims.isSuperAdmin && claims.institutionId && claims.institutionId !== targetCid) {
            return new Response('Aislamiento institucional: acceso denegado', { status: 403 });
          }
          req.headers.set('X-Verified-Uid', claims.uid);
          req.headers.set('X-Verified-SuperAdmin', claims.isSuperAdmin ? 'true' : 'false');
          req.headers.set('X-Verified-TenantId', claims.institutionId || targetCid);
          return undefined;
        },
        onBeforeRequest: async (req: Request, { name }: { name: string }) => {
          const targetCid = normalizeTenantSlug(name);
          const reqUrl = new URL(req.url);
          // Snapshot de branding público en GET raíz del agente
          if (
            req.method === 'GET' &&
            (reqUrl.pathname.endsWith(`/${name}`) || reqUrl.pathname.endsWith(`/${name}/`))
          ) {
            return undefined;
          }
          const token = extractBearerOrQueryToken(req);
          if (!token) {
            return new Response('Sesión no autorizada o token ausente', { status: 401 });
          }
          const claims = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_IDS);
          if (!claims) {
            return new Response('Sesión inválida', { status: 401 });
          }
          if (reqUrl.pathname.includes('/registry-agent/')) {
            if (!claims.isSuperAdmin && req.method !== 'GET') {
              return new Response('Requiere privilegios SuperAdmin para el registro central', { status: 403 });
            }
          } else if (!claims.isSuperAdmin && claims.institutionId && claims.institutionId !== targetCid) {
            return new Response('Aislamiento institucional: acceso denegado', { status: 403 });
          }
          req.headers.set('X-Verified-Uid', claims.uid);
          req.headers.set('X-Verified-SuperAdmin', claims.isSuperAdmin ? 'true' : 'false');
          req.headers.set('X-Verified-TenantId', claims.institutionId || targetCid);
          return undefined;
        },
      });
      if (routed) return routed;
    }
  }

  // 8. Edge Router Multi-Hospital con inyección en 0ms vía HTMLRewriter
  const effectiveHost =
    request.headers.get('x-test-hostname') ||
    url.searchParams.get('cf_test_host') ||
    url.hostname;

  const parsedHost = parseSubdomainTenant(effectiveHost, env.BASE_DOMAIN, env.ADMIN_SUBDOMAIN || 'admin');
  const pathLockMatch = url.pathname.match(/^\/c\/([a-zA-Z0-9_-]+)(?:\/|$)/);

  let lockedTenantId = '';
  let appTarget: 'mediswift' | 'ache-swift' = 'mediswift';
  let branding: BootBrandingPayload | undefined;

  if (parsedHost.mode === 'clinic_subdomain' && parsedHost.slug) {
    lockedTenantId = parsedHost.slug;
    appTarget = parsedHost.appTarget || 'mediswift';
    try {
      const registry = await resolveAgent(env.RegistryAgent, 'global');
      const regRes = await registry.fetch(`https://internal/resolve?slug=${encodeURIComponent(lockedTenantId)}`);
      if (regRes.ok) {
        const info = (await regRes.json()) as { branding?: BootBrandingPayload };
        branding = info.branding;
      }
    } catch {}
  } else if (pathLockMatch && pathLockMatch[1]) {
    lockedTenantId = normalizeTenantSlug(pathLockMatch[1]);
    try {
      const registry = await resolveAgent(env.RegistryAgent, 'global');
      const regRes = await registry.fetch(`https://internal/resolve?slug=${encodeURIComponent(lockedTenantId)}`);
      if (regRes.ok) {
        const info = (await regRes.json()) as { branding?: BootBrandingPayload };
        branding = info.branding;
      }
    } catch {}
  } else if (parsedHost.mode === 'custom_or_root' && !effectiveHost.endsWith('.workers.dev')) {
    try {
      const registry = await resolveAgent(env.RegistryAgent, 'global');
      const regRes = await registry.fetch(`https://internal/resolve?hostname=${encodeURIComponent(effectiveHost)}`);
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
    } catch {}
  }

  // Si RegistryAgent no tenía el branding aún pero hay un tenant bloqueado, consultar al snapshot de ClinicAgent
  if (lockedTenantId && !branding) {
    try {
      const clinicAgent = await resolveAgent(env.ClinicAgent, lockedTenantId);
      const snapshotRes = await clinicAgent.fetch('https://internal/');
      if (snapshotRes.ok) {
        const snapData = (await snapshotRes.json()) as { state?: { design?: Record<string, unknown> } };
        const design = snapData.state?.design;
        if (design && (design.name || design.displayName)) {
          branding = {
            tenantId: lockedTenantId,
            institutionId: lockedTenantId,
            displayName: String(design.name || design.displayName || lockedTenantId),
            shortName: String(design.shortName || design.name || lockedTenantId),
            tagline: String(design.tagline || ''),
            logoUrl: String(design.logoUrl || ''),
            isCustomLogo: Boolean(design.logoUrl && !String(design.logoUrl).includes('mediswift-logo')),
            primary: String(design.primary || '#0B2F64'),
            navy: '#071527',
            accent: String(design.accent || '#0284c7'),
            hydrated: true,
            updatedAt: Date.now(),
          };
        }
      }
    } catch {}
  }

  // Proxy hacia el upstream (Firebase Hosting), saneando la cabecera Host para evitar error 404 Site Not Found
  const upstreamBase = appTarget === 'ache-swift' ? env.ACHESWIFT_ORIGIN : env.MEDISWIFT_ORIGIN;
  const upstreamUrl = new URL(url.pathname + url.search, upstreamBase);
  const upstreamHeaders = new Headers(request.headers);
  const targetHost = new URL(upstreamBase).host;
  upstreamHeaders.set('host', targetHost);
  upstreamHeaders.set('x-forwarded-host', url.host);
  upstreamHeaders.set('x-forwarded-proto', url.protocol.replace(':', ''));
  upstreamHeaders.delete('accept-encoding');

  const upstreamRes = await fetch(upstreamUrl.toString(), {
    method: request.method,
    headers: upstreamHeaders,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
  });

  const contentType = upstreamRes.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    const patchedHeaders = new Headers(upstreamRes.headers);
    const existingCsp = patchedHeaders.get('content-security-policy');
    if (existingCsp && existingCsp.includes('connect-src')) {
      const edgeConnectExtras = 'https://*.workers.dev wss://*.workers.dev https://cloudflare-dns.com';
      if (!existingCsp.includes('https://*.workers.dev')) {
        patchedHeaders.set(
          'content-security-policy',
          existingCsp.replace(/connect-src\s+([^;]+)/i, `connect-src $1 ${edgeConnectExtras}`),
        );
      }
    }
    const htmlRes = new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: patchedHeaders,
    });
    if (typeof HTMLRewriter !== 'undefined') {
      if (lockedTenantId) {
        return new HTMLRewriter()
          .on('head', new LockedTenantHeadInjector(lockedTenantId, branding, edgeOrigin))
          .transform(htmlRes);
      } else if (parsedHost.mode === 'admin_hub') {
        return new HTMLRewriter()
          .on('head', new AdminHubHeadInjector(edgeOrigin))
          .transform(htmlRes);
      }
    }
    return htmlRes;
  }

  return upstreamRes;
}
