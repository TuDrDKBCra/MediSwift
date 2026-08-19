import { useEffect, useRef, useCallback } from 'react';

const INACTIVITY_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutos de inactividad
const CHECK_INTERVAL_MS = 10 * 1000; // Verificar cada 10 segundos

interface Props {
  isAuthenticated: boolean;
  onTimeout: () => void;
}

/**
 * Hook de seguridad hospitalaria (NOM-024-SSA3 / NOM-004-SSA3):
 * Cierra automáticamente la sesión tras 20 minutos de inactividad sincronizada
 * entre Medi-Swift y ventanas/pestañas de Ache-Swift.
 */
export function useInactivityTimeout({ isAuthenticated, onTimeout }: Props) {
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const updateActivity = useCallback(() => {
    if (!isAuthenticated) return;
    try {
      localStorage.setItem('mediswift_last_activity', String(Date.now()));
    } catch (e) {
      console.warn('[Inactivity] Error writing last activity', e);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;

    // Inicializar marca de actividad al autenticarse
    updateActivity();

    // Eventos de interacción del usuario
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    
    // Throttled handler para no sobrecargar el almacenamiento en mousemove
    let lastUpdate = Date.now();
    const handleActivity = () => {
      const now = Date.now();
      if (now - lastUpdate > 3000) {
        lastUpdate = now;
        updateActivity();
      }
    };

    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));

    // Verificador periódico de inactividad compartida
    const interval = setInterval(() => {
      try {
        const lastRaw = localStorage.getItem('mediswift_last_activity');
        const lastTime = lastRaw ? parseInt(lastRaw, 10) : Date.now();
        const elapsed = Date.now() - lastTime;

        if (elapsed >= INACTIVITY_TIMEOUT_MS) {
          console.warn('[Inactivity] Timeout excedido (20 min sin actividad). Cerrando sesión...');
          onTimeoutRef.current();
        }
      } catch (e) {
        console.error('[Inactivity] Error checking elapsed time', e);
      }
    }, CHECK_INTERVAL_MS);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      clearInterval(interval);
    };
  }, [isAuthenticated, updateActivity]);
}
