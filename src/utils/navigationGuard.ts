import type { AppSection } from '../constants/navigation';
import type { UserRole } from '../types/auth';
import { canAccessSection, getDefaultSection } from '../constants/permissions';

export interface SectionGuardInput {
  section: AppSection | null | undefined;
  effectiveRole: UserRole | null;
  isSuperAdmin?: boolean;
  allowedSections: readonly AppSection[];
  defaultLanding?: AppSection;
}

export interface DeepLinkResolution {
  section: AppSection;
  redirected: boolean;
  reason: 'permitted' | 'redirected_disabled_or_forbidden' | 'fallback_default';
}

export function isSectionPermitted(args: {
  section: AppSection | null | undefined;
  effectiveRole: UserRole | null;
  isSuperAdmin?: boolean;
  allowedSections: readonly AppSection[];
}): args is {
  section: AppSection;
  effectiveRole: UserRole;
  isSuperAdmin?: boolean;
  allowedSections: readonly AppSection[];
} {
  if (!args.section || !args.effectiveRole) return false;
  if (!canAccessSection(args.effectiveRole, args.section, args.isSuperAdmin === true)) {
    return false;
  }
  return args.allowedSections.includes(args.section);
}

/**
 * Selecciona una sección de respaldo válida y habilitada para nunca dejar la UI en blanco
 * ni elevar privilegios ni alterar la institución activa.
 */
export function resolveFallbackSection(args: {
  effectiveRole: UserRole | null;
  isSuperAdmin?: boolean;
  allowedSections: readonly AppSection[];
  defaultLanding?: AppSection;
}): AppSection {
  const { effectiveRole, isSuperAdmin = false, allowedSections, defaultLanding } = args;
  if (!effectiveRole) {
    return allowedSections[0] || defaultLanding || 'inicio';
  }

  const candidates: Array<AppSection | undefined> = [
    defaultLanding,
    getDefaultSection(effectiveRole),
    'inicio',
    ...allowedSections,
  ];

  for (const candidate of candidates) {
    if (
      candidate &&
      isSectionPermitted({
        section: candidate,
        effectiveRole,
        isSuperAdmin,
        allowedSections,
      })
    ) {
      return candidate;
    }
  }

  const firstAllowedByMatrix = allowedSections.find((sec) =>
    canAccessSection(effectiveRole, sec, isSuperAdmin),
  );
  return firstAllowedByMatrix || getDefaultSection(effectiveRole);
}

/**
 * Valida un deep link / módulo solicitado contra el rol y `allowedSections` del tenant.
 */
export function resolveDeepLinkSection(input: SectionGuardInput): DeepLinkResolution {
  const fallback = resolveFallbackSection({
    effectiveRole: input.effectiveRole,
    isSuperAdmin: input.isSuperAdmin,
    allowedSections: input.allowedSections,
    defaultLanding: input.defaultLanding,
  });

  if (!input.section) {
    return {
      section: fallback,
      redirected: false,
      reason: 'fallback_default',
    };
  }

  if (
    isSectionPermitted({
      section: input.section,
      effectiveRole: input.effectiveRole,
      isSuperAdmin: input.isSuperAdmin,
      allowedSections: input.allowedSections,
    })
  ) {
    return {
      section: input.section,
      redirected: false,
      reason: 'permitted',
    };
  }

  return {
    section: fallback,
    redirected: true,
    reason: 'redirected_disabled_or_forbidden',
  };
}

/**
 * Actualiza únicamente `?modulo=` en la URL cuando un deep link fue redirigido,
 * preservando intactos `?tenant=`, `?clinic=` u otros parámetros de ruta.
 */
export function sanitizeModuloQueryUrl(currentHref: string, resolvedSection: AppSection): string | null {
  try {
    const url = new URL(currentHref, 'https://mediswift-hospital.web.app');
    if (!url.searchParams.has('modulo')) return null;
    if (url.searchParams.get('modulo') === resolvedSection) return null;
    url.searchParams.set('modulo', resolvedSection);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
