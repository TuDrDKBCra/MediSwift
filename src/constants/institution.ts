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

const USERNAME_ALIASES: Record<string, string> = {
  'dr.josefabiansf': 'drjosefabiansf',
  'drjosefabian': 'drjosefabiansf',
  'dr.josefabian': 'drjosefabiansf',
  'drjose': 'drjosefabiansf',
  'dr.jose': 'drjosefabiansf',
  'josefabian': 'drjosefabiansf',
  'fabiansf': 'drjosefabiansf',
  'fabiansf32': 'drjosefabiansf',
  'tudrdkbcra': 'drjosefabiansf',
  'salcedo': 'drjosefabiansf',
  'dr.salcedo': 'drjosefabiansf',
  'drsalcedo': 'drjosefabiansf',
  'dr.beltranh': 'drbeltranh',
  'dr.colosiobr': 'drcolosiobr',
  'drarturoo': 'dr.arturoo',
  'administrador': 'admin',
  'administradora': 'admin',
};

/**
 * Convierte un nombre de usuario (ej. "dr.sanchez" o "admin") a su correo institucional.
 * Si el usuario ya incluye "@", se respeta el correo institucional.
 */
export function usernameToInstitutionalEmail(identifier: string): string {
  let clean = identifier.trim().toLowerCase();
  clean = clean.replace(/\s+/g, '');
  if (clean === 'fabiansf32@gmail.com') {
    return `drjosefabiansf@${INSTITUTIONAL_EMAIL_DOMAIN}`;
  }
  if (clean.includes('@')) {
    const [userPart, domainPart] = clean.split('@');
    const resolvedUser = USERNAME_ALIASES[userPart] || userPart;
    if (domainPart === INSTITUTIONAL_EMAIL_DOMAIN) {
      return `${resolvedUser}@${INSTITUTIONAL_EMAIL_DOMAIN}`;
    }
    return clean;
  }
  const resolved = USERNAME_ALIASES[clean] || clean;
  // Sanitiza caracteres para formar el correo institucional
  const safeUsername = resolved.replace(/[^a-z0-9._-]/g, '');
  return `${safeUsername || 'usuario'}@${INSTITUTIONAL_EMAIL_DOMAIN}`;
}

/**
 * Extrae el nombre de usuario limpio a partir de un correo o username.
 */
export function emailToUsername(emailOrUsername?: string): string {
  if (!emailOrUsername) return '';
  const clean = emailOrUsername.trim();
  if (clean.includes('@')) {
    return clean.split('@')[0];
  }
  return clean;
}

/**
 * Valida que el nombre de usuario cumpla con los estándares institucionales.
 */
export function validateUsername(username: string): string | null {
  const clean = username.trim();
  if (!clean) return 'Ingrese un nombre de usuario';
  if (clean.length < 3) return 'El nombre de usuario debe tener al menos 3 caracteres';
  if (clean.includes('@') && !clean.endsWith(`@${INSTITUTIONAL_EMAIL_DOMAIN}`)) {
    return `Solo se permiten usuarios o cuentas @${INSTITUTIONAL_EMAIL_DOMAIN}`;
  }
  if (!clean.includes('@') && !/^[a-zA-Z0-9._-]+$/.test(clean)) {
    return 'El nombre de usuario solo puede contener letras, números, puntos (.), guiones (-) o guiones bajos (_)';
  }
  return null;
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