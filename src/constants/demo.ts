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