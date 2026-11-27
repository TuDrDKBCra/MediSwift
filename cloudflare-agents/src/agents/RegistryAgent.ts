import { Agent, callable } from 'agents';
import type { BootBrandingPayload, Env, RegistryInstitutionRecord } from '../types';
import { normalizeTenantSlug } from '../types';

export interface RegistryState {
  totalInstitutions: number;
  updatedAt: string;
}

export class RegistryAgent extends Agent<Env, RegistryState> {
  initialState: RegistryState = {
    totalInstitutions: 0,
    updatedAt: new Date().toISOString(),
  };

  onStart(): void {
    this.sql`
      CREATE TABLE IF NOT EXISTS institutions_index (
        institution_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        short_name TEXT NOT NULL,
        tagline TEXT NOT NULL DEFAULT '',
        logo_url TEXT NOT NULL DEFAULT '',
        primary_color TEXT NOT NULL DEFAULT '#0B2F64',
        accent_color TEXT NOT NULL DEFAULT '#0284c7',
        custom_domain_ms TEXT,
        custom_domain_as TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        updated_at TEXT NOT NULL
      )
    `;

    this.sql`
      CREATE TABLE IF NOT EXISTS domain_routes (
        hostname TEXT PRIMARY KEY,
        institution_id TEXT NOT NULL,
        app_target TEXT NOT NULL DEFAULT 'mediswift',
        status TEXT NOT NULL DEFAULT 'active',
        updated_at TEXT NOT NULL
      )
    `;

    // Auto-semillado de base inicial si está vacía para arranque inmediato (0.00ms)
    const existingCount = [
      ...this.sql<{ total: number }>`SELECT COUNT(*) AS total FROM institutions_index`,
    ];
    if (!existingCount[0]?.total || existingCount[0].total === 0) {
      const now = new Date().toISOString();
      this.sql`
        INSERT INTO institutions_index (
          institution_id, name, short_name, tagline, logo_url, primary_color, accent_color, status, updated_at
        ) VALUES (
          'mediswift-flagship', 'MediSwift Central Hospital', 'MediSwift', 'Plataforma Clínica de Alta Especialidad',
          '/mediswift-logo.png', '#0B2F64', '#0284c7', 'active', ${now}
        ), (
          'medicaciudad', 'Hospital Médica de la Ciudad', 'Médica de la Ciudad', 'Cuidado y Salud Integral',
          '', '#0B2F64', '#0284c7', 'active', ${now}
        )
        ON CONFLICT(institution_id) DO NOTHING
      `;
      this.setState({
        totalInstitutions: 2,
        updatedAt: now,
      });
    }
  }

  @callable()
  listInstitutions(): RegistryInstitutionRecord[] {
    const rows = [
      ...this.sql<Record<string, string>>`
        SELECT * FROM institutions_index ORDER BY institution_id ASC
      `,
    ];
    return rows.map((r) => ({
      institutionId: r.institution_id,
      name: r.name,
      shortName: r.short_name,
      tagline: r.tagline || '',
      logoUrl: r.logo_url || '',
      primary: r.primary_color || '#0B2F64',
      accent: r.accent_color || '#0284c7',
      customDomainMediSwift: r.custom_domain_ms || undefined,
      customDomainAcheSwift: r.custom_domain_as || undefined,
      status: (r.status as 'active' | 'disabled') || 'active',
      updatedAt: r.updated_at,
    }));
  }

  @callable()
  upsertInstitution(record: Partial<RegistryInstitutionRecord> & { institutionId: string }): RegistryInstitutionRecord {
    const cleanId = normalizeTenantSlug(record.institutionId);
    const now = new Date().toISOString();
    const existingRows = [
      ...this.sql<Record<string, string>>`SELECT * FROM institutions_index WHERE institution_id = ${cleanId} LIMIT 1`,
    ];
    const prev = existingRows[0];

    const merged: RegistryInstitutionRecord = {
      institutionId: cleanId,
      name: record.name?.trim() || prev?.name || cleanId,
      shortName: record.shortName?.trim() || record.name?.trim()?.slice(0, 30) || prev?.short_name || cleanId,
      tagline: record.tagline ?? prev?.tagline ?? '',
      logoUrl: record.logoUrl ?? prev?.logo_url ?? '',
      primary: record.primary || prev?.primary_color || '#0B2F64',
      accent: record.accent || prev?.accent_color || '#0284c7',
      customDomainMediSwift: record.customDomainMediSwift ?? prev?.custom_domain_ms ?? undefined,
      customDomainAcheSwift: record.customDomainAcheSwift ?? prev?.custom_domain_as ?? undefined,
      status: record.status || (prev?.status as 'active' | 'disabled') || 'active',
      updatedAt: now,
    };

    this.sql`
      INSERT INTO institutions_index (
        institution_id, name, short_name, tagline, logo_url, primary_color, accent_color,
        custom_domain_ms, custom_domain_as, status, updated_at
      ) VALUES (
        ${merged.institutionId}, ${merged.name}, ${merged.shortName}, ${merged.tagline},
        ${merged.logoUrl}, ${merged.primary}, ${merged.accent},
        ${merged.customDomainMediSwift ?? null}, ${merged.customDomainAcheSwift ?? null},
        ${merged.status}, ${merged.updatedAt}
      )
      ON CONFLICT(institution_id) DO UPDATE SET
        name = excluded.name,
        short_name = excluded.short_name,
        tagline = excluded.tagline,
        logo_url = excluded.logo_url,
        primary_color = excluded.primary_color,
        accent_color = excluded.accent_color,
        custom_domain_ms = excluded.custom_domain_ms,
        custom_domain_as = excluded.custom_domain_as,
        status = excluded.status,
        updated_at = excluded.updated_at
    `;

    if (merged.customDomainMediSwift) {
      const hostMs = merged.customDomainMediSwift.trim().toLowerCase();
      this.sql`
        INSERT INTO domain_routes (hostname, institution_id, app_target, status, updated_at)
        VALUES (${hostMs}, ${cleanId}, 'mediswift', 'active', ${now})
        ON CONFLICT(hostname) DO UPDATE SET
          institution_id = excluded.institution_id,
          app_target = excluded.app_target,
          status = excluded.status,
          updated_at = excluded.updated_at
      `;
    }

    if (merged.customDomainAcheSwift) {
      const hostAs = merged.customDomainAcheSwift.trim().toLowerCase();
      this.sql`
        INSERT INTO domain_routes (hostname, institution_id, app_target, status, updated_at)
        VALUES (${hostAs}, ${cleanId}, 'ache-swift', 'active', ${now})
        ON CONFLICT(hostname) DO UPDATE SET
          institution_id = excluded.institution_id,
          app_target = excluded.app_target,
          status = excluded.status,
          updated_at = excluded.updated_at
      `;
    }

    const countRows = [...this.sql<{ total: number }>`SELECT COUNT(*) AS total FROM institutions_index`];
    this.setState({
      totalInstitutions: Number(countRows[0]?.total || 0),
      updatedAt: now,
    });

    return merged;
  }

  @callable()
  resolveHostOrSlug(input: { hostname?: string; slug?: string }): {
    found: boolean;
    institutionId?: string;
    appTarget: 'mediswift' | 'ache-swift';
    branding?: BootBrandingPayload;
  } {
    let targetId = input.slug ? normalizeTenantSlug(input.slug) : '';
    let appTarget: 'mediswift' | 'ache-swift' = 'mediswift';

    const host = String(input.hostname || '').trim().toLowerCase();
    if (!targetId && host) {
      const routeRows = [
        ...this.sql<{ institution_id: string; app_target: string }>`
          SELECT institution_id, app_target FROM domain_routes
          WHERE hostname = ${host} AND status = 'active' LIMIT 1
        `,
      ];
      if (routeRows[0]) {
        targetId = normalizeTenantSlug(routeRows[0].institution_id);
        appTarget = routeRows[0].app_target === 'ache-swift' ? 'ache-swift' : 'mediswift';
      }
    }

    if (!targetId) {
      return { found: false, appTarget };
    }

    const rows = [
      ...this.sql<Record<string, string>>`
        SELECT * FROM institutions_index WHERE institution_id = ${targetId} AND status = 'active' LIMIT 1
      `,
    ];
    const inst = rows[0];
    if (!inst) {
      return {
        found: true,
        institutionId: targetId,
        appTarget,
      };
    }

    const logoUrl = inst.logo_url || (targetId === 'mediswift-flagship' ? '/mediswift-logo.png' : '');
    const branding: BootBrandingPayload = {
      tenantId: targetId,
      institutionId: targetId,
      displayName: inst.name,
      shortName: inst.short_name || inst.name,
      tagline: inst.tagline || '',
      logoUrl,
      isCustomLogo: Boolean(logoUrl && !logoUrl.includes('mediswift-logo')),
      primary: inst.primary_color || '#0B2F64',
      navy: '#071527',
      accent: inst.accent_color || '#0284c7',
      hydrated: true,
      updatedAt: Date.now(),
    };

    return {
      found: true,
      institutionId: targetId,
      appTarget,
      branding,
    };
  }

  override async onRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname.endsWith('/upsert')) {
      const isSuperAdmin = request.headers.get('X-Verified-SuperAdmin') === 'true';
      if (!isSuperAdmin) {
        return Response.json(
          { ok: false, error: 'Requiere privilegios SuperAdmin para modificar el registro central' },
          { status: 403 },
        );
      }
      const body = (await request.json()) as Partial<RegistryInstitutionRecord> & { institutionId: string };
      const saved = this.upsertInstitution(body);
      return Response.json({ ok: true, institution: saved });
    }
    if (request.method === 'GET' && url.pathname.endsWith('/resolve')) {
      const hostname = url.searchParams.get('hostname') || undefined;
      const slug = url.searchParams.get('slug') || undefined;
      return Response.json(this.resolveHostOrSlug({ hostname, slug }));
    }
    if (request.method === 'GET' && url.pathname.endsWith('/list')) {
      return Response.json({ ok: true, institutions: this.listInstitutions() });
    }
    return new Response('Not found', { status: 404 });
  }
}
