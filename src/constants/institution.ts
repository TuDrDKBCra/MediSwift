/** Dominio institucional para cuentas de acceso al HIS. */
export const INSTITUTIONAL_EMAIL_DOMAIN = 'mediswift.com';

export const DEFAULT_BOOTSTRAP_ADMIN_EMAIL = `admin@${INSTITUTIONAL_EMAIL_DOMAIN}`;

/** Patrón HTML5 / validación: solo correos @mediswift.com */
export const INSTITUTIONAL_EMAIL_PATTERN = /^[^\s@]+@mediswift\.com$/i;

export const INSTITUTIONAL_EMAIL_PATTERN_ATTR = `[^\\s@]+@${INSTITUTIONAL_EMAIL_DOMAIN.replace('.', '\\.')}`;

export function institutionalEmailPlaceholder(localPart = 'nombre'): string {
  return `${localPart}@${INSTITUTIONAL_EMAIL_DOMAIN}`;
}

export function normalizeInstitutionalEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isInstitutionalEmail(email: string): boolean {
  return INSTITUTIONAL_EMAIL_PATTERN.test(normalizeInstitutionalEmail(email));
}

export function institutionalEmailError(email: string): string | null {
  const normalized = normalizeInstitutionalEmail(email);
  if (!normalized.includes('@')) {
    return `Ingrese un correo institucional @${INSTITUTIONAL_EMAIL_DOMAIN}`;
  }
  if (!isInstitutionalEmail(normalized)) {
    return `Solo se permiten correos @${INSTITUTIONAL_EMAIL_DOMAIN}`;
  }
  return null;
}

/** Lanza si el correo no pertenece al dominio institucional. */
export function assertInstitutionalEmail(email: string): string {
  const error = institutionalEmailError(email);
  if (error) throw new Error(error);
  return normalizeInstitutionalEmail(email);
}