/** Minutos sin actividad (pestaña visible) antes de pedir PIN de empleado. */
export const SOFT_LOCK_MIN = Number(import.meta.env.VITE_SOFT_LOCK_MINUTES ?? 5);

/** Minutos con pestaña oculta antes de bloquear identidad de empleado. */
export const TAB_HIDDEN_LOCK_MIN = Number(import.meta.env.VITE_TAB_HIDDEN_LOCK_MINUTES ?? 2);

/** Minutos sin actividad antes de cerrar sesión completa (cuenta Firebase). */
export const HARD_LOGOUT_MIN = Number(import.meta.env.VITE_INACTIVITY_TIMEOUT_MINUTES ?? 15);

/** Minutos de aviso previo al cierre total. */
export const HARD_WARNING_MIN = Number(import.meta.env.VITE_INACTIVITY_WARNING_MINUTES ?? 2);

export const LOCKED_IDENTITY_KEY = 'mediswift_locked_identity';