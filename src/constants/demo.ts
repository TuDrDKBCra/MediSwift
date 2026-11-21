import { INSTITUTIONAL_EMAIL_DOMAIN } from './institution';

export const DEFAULT_DEMO_EMAIL = `demo@${INSTITUTIONAL_EMAIL_DOMAIN}`;

export function getDemoLoginConfig() {
  const enabled = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';
  const email = (import.meta.env.VITE_DEMO_EMAIL as string | undefined)?.trim().toLowerCase() || DEFAULT_DEMO_EMAIL;
  const password = (import.meta.env.VITE_DEMO_PASSWORD as string | undefined)?.trim() || '';
  return { enabled: enabled && password.length >= 6, email, password };
}

export function isDemoEmail(email: string): boolean {
  const demoEmail =
    (import.meta.env.VITE_DEMO_EMAIL as string | undefined)?.trim().toLowerCase() || DEFAULT_DEMO_EMAIL;
  return email.trim().toLowerCase() === demoEmail;
}

/**
 * Guard inviolable del sistema (Principio 0.2):
 * Solo cuando isDemoSession(profile) sea true se cargan datos o inventarios simulados/prueba.
 * En entornos reales o sesiones regulares, se garantizan CERO datos ficticios.
 */
export function isDemoSession(profile?: { isDemoAccount?: boolean; email?: string } | null): boolean {
  if (!profile) return false;
  if (profile.isDemoAccount) return true;
  if (profile.email && isDemoEmail(profile.email)) return true;
  return false;
}
