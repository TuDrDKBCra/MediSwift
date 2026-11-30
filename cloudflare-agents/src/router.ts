import type { BootBrandingPayload } from './types.ts';
import { normalizeTenantSlug } from './types.ts';

export function escapeAttr(val: string): string {
  return val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export class LockedTenantHeadInjector {
  readonly institutionId: string;
  readonly branding?: BootBrandingPayload;
  readonly edgeHost?: string;

  constructor(
    institutionId: string,
    branding?: BootBrandingPayload,
    edgeHost?: string,
  ) {
    this.institutionId = institutionId;
    this.branding = branding;
    this.edgeHost = edgeHost;
  }

  generateInjectedHtml(): string {
    const safeId = escapeAttr(this.institutionId);
    const jsonBranding = this.branding ? JSON.stringify(this.branding).replace(/</g, '\\u003c') : 'null';
    const jsonEdgeHost = this.edgeHost ? JSON.stringify(this.edgeHost).replace(/</g, '\\u003c') : '""';
    return (
      `<meta name="ms-locked-tenant" content="${safeId}" />` +
      `<script>window.__MS_AGENTS_HOST__=${jsonEdgeHost};${
        this.branding ? `window.__MS_EDGE_BRANDING__=${jsonBranding};` : ''
      }</script>`
    );
  }

  element(el: { prepend: (content: string, options: { html: boolean }) => void }): void {
    el.prepend(this.generateInjectedHtml(), { html: true });
  }
}

export class AdminHubHeadInjector {
  readonly edgeHost?: string;

  constructor(edgeHost?: string) {
    this.edgeHost = edgeHost;
  }

  generateInjectedHtml(): string {
    const jsonEdgeHost = this.edgeHost ? JSON.stringify(this.edgeHost).replace(/</g, '\\u003c') : '""';
    return `<script>window.__MS_AGENTS_HOST__=${jsonEdgeHost};</script>`;
  }

  element(el: { prepend: (content: string, options: { html: boolean }) => void }): void {
    el.prepend(this.generateInjectedHtml(), { html: true });
  }
}

export function parseSubdomainTenant(
  hostname: string,
  baseDomain: string,
  adminSubdomain = 'admin',
): {
  mode: 'admin_hub' | 'clinic_subdomain' | 'custom_or_root';
  slug?: string;
  appTarget?: 'mediswift' | 'ache-swift';
} {
  const host = hostname.toLowerCase().split(':')[0].trim();
  const base = baseDomain.toLowerCase().split(':')[0].trim();

  // Host maestro SuperAdmin: NO inyectar jamás ms-locked-tenant
  if (
    !base ||
    host === base ||
    host === `www.${base}` ||
    host === `${adminSubdomain}.${base}` ||
    host === `hub.${base}`
  ) {
    return { mode: 'admin_hub' };
  }

  if (host.endsWith(`.${base}`)) {
    const sub = host.slice(0, -(base.length + 1));
    if (!sub || sub.includes('.')) return { mode: 'custom_or_root' };
    if (sub === adminSubdomain || sub === 'hub' || sub === 'mediswift-agents-edge') {
      return { mode: 'admin_hub' };
    }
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
