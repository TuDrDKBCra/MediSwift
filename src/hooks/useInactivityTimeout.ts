import { useEffect, useRef, useCallback } from 'react';

const INACTIVITY_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutos de inactividad
const CHECK_INTERVAL_MS = 5 * 1000; // Verificar cada 5 segundos

interface Props {
  isAuthenticated: boolean;
  onTimeout: () => void;
  timeoutMs?: number;
}

/**
 * Hook de seguridad hospitalaria (NOM-024-SSA3 / NOM-004-SSA3):
 * Cierra automáticamente la sesión tras 20 minutos de inactividad,
 * computando el tiempo transcurrido incluso cuando la computadora entra
 * en modo de suspensión o suspensión híbrida.
 */
export function useInactivityTimeout({
  isAuthenticated,
  onTimeout,
  timeoutMs = INACTIVITY_TIMEOUT_MS,
}: Props) {
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const isTimedOutRef = useRef(false);

  // Función determinista para comprobar si se superó el límite de inactividad
  const checkInactivity = useCallback((): boolean => {
    if (!isAuthenticated || isTimedOutRef.current) return false;
    try {
      const lastRaw =
        localStorage.getItem('mediswift_last_activity') ||
        sessionStorage.getItem('mediswift_last_activity');

      if (!lastRaw) {
        // Si no hay registro previo, inicializar con el momento actual
        const nowStr = String(Date.now());
        localStorage.setItem('mediswift_last_activity', nowStr);
        sessionStorage.setItem('mediswift_last_activity', nowStr);
        return false;
      }

      const lastTime = parseInt(lastRaw, 10);
      if (isNaN(lastTime) || lastTime <= 0) return false;

      const now = Date.now();
      const elapsed = now - lastTime;

      if (elapsed >= timeoutMs) {
        isTimedOutRef.current = true;
        console.warn(
          `[Inactivity] Límite de inactividad alcanzado (${Math.round(elapsed / 60000)} min transcurridos con límite de ${Math.round(timeoutMs / 60000)} min, computado durante suspensión). Cerrando sesión...`
        );
        onTimeoutRef.current();
        return true;
      }
    } catch (e) {
      console.error('[Inactivity] Error al verificar tiempo de inactividad:', e);
    }
    return false;
  }, [isAuthenticated, timeoutMs]);

  const updateActivity = useCallback(() => {
    if (!isAuthenticated || isTimedOutRef.current) return;
    // PRIMERO verificar si ya expiró antes de permitir sobreescribir la marca de tiempo
    if (checkInactivity()) return;

    try {
      const nowStr = String(Date.now());
      localStorage.setItem('mediswift_last_activity', nowStr);
      sessionStorage.setItem('mediswift_last_activity', nowStr);
    } catch (e) {
      console.warn('[Inactivity] Error escribiendo marca de actividad:', e);
    }
  }, [isAuthenticated, checkInactivity]);

  useEffect(() => {
    if (!isAuthenticated) {
      isTimedOutRef.current = false;
      return;
    }

    // 1. Verificar de inmediato al montar / reconectar sesión
    if (checkInactivity()) return;

    // 2. Inicializar marca si no existe
    updateActivity();

    // 3. Eventos de interacción con throttling (verificando siempre expiración previa)
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click', 'wheel'];
    let lastThrottled = Date.now();

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastThrottled > 2000) {
        lastThrottled = now;
        updateActivity();
      }
    };

    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));

    // 4. Despertar de suspensión / Cambio de visibilidad de pestaña o ventana
    const handleWakeupOrVisibility = () => {
      // Al volver de suspensión, la pestaña se vuelve visible o recupera foco
      if (checkInactivity()) return;
      if (document.visibilityState === 'visible') {
        updateActivity();
      }
    };

    document.addEventListener('visibilitychange', handleWakeupOrVisibility);
    window.addEventListener('focus', handleWakeupOrVisibility);
    window.addEventListener('pageshow', handleWakeupOrVisibility);

    // 5. Verificador periódico para detectar el paso del tiempo o reanudación del reloj
    const interval = setInterval(() => {
      checkInactivity();
    }, CHECK_INTERVAL_MS);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      document.removeEventListener('visibilitychange', handleWakeupOrVisibility);
      window.removeEventListener('focus', handleWakeupOrVisibility);
      window.removeEventListener('pageshow', handleWakeupOrVisibility);
      clearInterval(interval);
    };
  }, [isAuthenticated, checkInactivity, updateActivity]);
}
