/**
 * MODO OBSERVADOR (demo).
 *
 * - No inicia sesión en Firebase Auth: no hay token, así que las reglas de Firestore/Storage niegan todo.
 * - Arranca vacío: la guarda del <head> de index.html sustituye localStorage por un almacén temporal
 *   de esta pestaña, y la capa de datos (firestoreDemoGuard / storageDemoGuard) devuelve lecturas vacías
 *   y no escribe nada.
 * - Todo vive en sessionStorage de la pestaña y se borra al cerrar sesión (o al cerrar la pestaña).
 * - Perfil sin privilegios (médico), sin secciones de administración ni ajustes.
 */
import type { AppAction, UserProfile } from '../types/auth';
import type { AppSection } from '../constants/navigation';

export const DEMO_SESSION_KEY = 'mediswift_demo_session';
export const DEMO_STORAGE_PREFIX = '__demo_ls__:';
export const DEMO_UID = 'demo-observador-local';
export const DEMO_TENANT_ID = 'mediswift-flagship';

/** Secciones que el modo observador no puede abrir (usuarios, membrete/apariencia, configuración, consola). */
export const DEMO_BLOCKED_SECTIONS: readonly AppSection[] = ['usuarios', 'apariencia', 'configuracion', 'ceo_console'];

/** Acciones de administración o ajustes que nunca se permiten en modo observador. */
export const DEMO_BLOCKED_ACTIONS: readonly AppAction[] = [
  'deletePatient',
  'manageUsers',
  'manageFormats',
  'manageServicePrices',
  'manageStaff',
  'broadcastAnnouncements',
  'manageSystemControl',
];

type DemoGlobal = typeof globalThis & { __MEDISWIFT_DEMO__?: boolean };

function sessionStore(): Storage | null {
  try {
    return typeof globalThis.sessionStorage !== 'undefined' ? globalThis.sessionStorage : null;
  } catch {
    return null;
  }
}

/** ¿Esta pestaña está en modo observador? */
export function isDemoSession(): boolean {
  const g = globalThis as DemoGlobal;
  if (g.__MEDISWIFT_DEMO__ === true) return true;
  if (g.__MEDISWIFT_DEMO__ === false) return false;
  try {
    return sessionStore()?.getItem(DEMO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export class DemoModeBlockedError extends Error {
  readonly code = 'permission-denied';
  constructor(action: string) {
    super(`Modo observador: «${action}» no está disponible (no se guarda ni se lee información real).`);
    this.name = 'DemoModeBlockedError';
  }
}

/** Bloqueo en la capa de servicio: lanza si la pestaña está en modo observador. */
export function assertNotDemo(action: string): void {
  if (isDemoSession()) throw new DemoModeBlockedError(action);
}

export function isDemoBlockedSection(section: AppSection): boolean {
  return isDemoSession() && DEMO_BLOCKED_SECTIONS.includes(section);
}

export function isDemoBlockedAction(action: AppAction): boolean {
  return isDemoSession() && DEMO_BLOCKED_ACTIONS.includes(action);
}

/** Perfil local del observador. Rol sin privilegios de administración. No existe en Firestore. */
export function buildDemoProfile(): UserProfile {
  return {
    uid: DEMO_UID,
    email: '',
    username: 'observador',
    nombre: 'Modo observador',
    role: 'medico',
    tenantId: DEMO_TENANT_ID,
    activo: true,
    isDemoAccount: true,
    canDeleteStaff: false,
    canDeletePatient: false,
    canAssignDoctor: false,
  };
}

/** Borra todo lo de esta pestaña (incluye el almacén temporal del observador). */
function wipeTabSession(): void {
  const ss = sessionStore();
  if (!ss) return;
  try {
    ss.clear();
  } catch {
    /* ignore */
  }
}

/**
 * Entra al modo observador: limpia la sesión de la pestaña, marca el modo y recarga para que la
 * guarda del <head> se instale ANTES de que cualquier módulo lea localStorage.
 */
export function startDemoSession(reload: () => void = () => window.location.reload()): void {
  wipeTabSession();
  sessionStore()?.setItem(DEMO_SESSION_KEY, '1');
  reload();
}

/** Sale del modo observador: borra todo lo temporal y recarga con el almacenamiento real. */
export function endDemoSession(reload: () => void = () => window.location.reload()): void {
  wipeTabSession();
  (globalThis as DemoGlobal).__MEDISWIFT_DEMO__ = false;
  reload();
}
