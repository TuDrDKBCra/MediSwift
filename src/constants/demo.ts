import { INSTITUTIONAL_EMAIL_DOMAIN } from './institution';

/**
 * Referencia (solo identificador, sin contraseña) a la cuenta demo antigua de Firebase Auth.
 * El modo observador YA NO inicia sesión con ella; se conserva solo para reconocerla
 * (reglas de Firestore/Storage la niegan) hasta que se deshabilite en producción.
 */
export const LEGACY_DEMO_ACCOUNT_EMAIL = `demo@${INSTITUTIONAL_EMAIL_DOMAIN}`;
/** @deprecated usar LEGACY_DEMO_ACCOUNT_EMAIL */
export const DEFAULT_DEMO_EMAIL = LEGACY_DEMO_ACCOUNT_EMAIL;

/**
 * Botón «modo observador» en el login. Solo depende de una bandera: no hay credenciales en el cliente.
 */
export function getDemoLoginConfig(): { enabled: boolean } {
  return { enabled: import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true' };
}

/** ¿Es la cuenta demo antigua? (por si alguien la usa con usuario/contraseña: se le niega el acceso). */
export function isDemoEmail(email: string): boolean {
  return email.trim().toLowerCase() === LEGACY_DEMO_ACCOUNT_EMAIL;
}
