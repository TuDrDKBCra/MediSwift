import { useCallback, useEffect, useRef, useState } from 'react';
import {
  HARD_LOGOUT_MIN,
  HARD_WARNING_MIN,
  SOFT_LOCK_MIN,
  TAB_HIDDEN_LOCK_MIN,
} from '../constants/session';

const SOFT_LOCK_MS = Math.max(1, SOFT_LOCK_MIN) * 60_000;
const TAB_HIDDEN_LOCK_MS = Math.max(1, TAB_HIDDEN_LOCK_MIN) * 60_000;
const HARD_LOGOUT_MS = Math.max(5, HARD_LOGOUT_MIN) * 60_000;
const HARD_WARNING_MS = Math.min(
  Math.max(1, HARD_WARNING_MIN) * 60_000,
  HARD_LOGOUT_MS - 30_000,
);

const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click'] as const;

interface Options {
  enabled: boolean;
  /** Bloqueo de identidad de empleado (PIN). */
  onSoftLock: () => void;
  /** Cierre de sesión Firebase completo. */
  onHardLogout: () => void | Promise<void>;
  /** Si false, solo aplica cierre total (ej. administradora sin identidad). */
  softLockEnabled?: boolean;
}

export function useSessionSecurity({
  enabled,
  onSoftLock,
  onHardLogout,
  softLockEnabled = true,
}: Options) {
  const [showWarning, setShowWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const softTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hardWarningRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hardLogoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hiddenAtRef = useRef<number | null>(null);
  const showWarningRef = useRef(false);
  const onSoftLockRef = useRef(onSoftLock);
  const onHardLogoutRef = useRef(onHardLogout);

  onSoftLockRef.current = onSoftLock;
  onHardLogoutRef.current = onHardLogout;
  showWarningRef.current = showWarning;

  const clearTimers = useCallback(() => {
    if (softTimerRef.current) clearTimeout(softTimerRef.current);
    if (hardWarningRef.current) clearTimeout(hardWarningRef.current);
    if (hardLogoutRef.current) clearTimeout(hardLogoutRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    softTimerRef.current = null;
    hardWarningRef.current = null;
    hardLogoutRef.current = null;
    countdownRef.current = null;
  }, []);

  const performHardLogout = useCallback(async () => {
    clearTimers();
    setShowWarning(false);
    await onHardLogoutRef.current();
  }, [clearTimers]);

  const triggerSoftLock = useCallback(() => {
    if (!softLockEnabled) return;
    clearTimers();
    setShowWarning(false);
    onSoftLockRef.current();
  }, [clearTimers, softLockEnabled]);

  const resetTimers = useCallback(() => {
    if (!enabled || document.visibilityState !== 'visible') return;
    clearTimers();
    setShowWarning(false);

    if (softLockEnabled) {
      softTimerRef.current = setTimeout(triggerSoftLock, SOFT_LOCK_MS);
    }

    hardWarningRef.current = setTimeout(() => {
      const remainingSec = Math.ceil(HARD_WARNING_MS / 1000);
      setSecondsLeft(remainingSec);
      setShowWarning(true);
      countdownRef.current = setInterval(() => {
        setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
      }, 1000);
    }, HARD_LOGOUT_MS - HARD_WARNING_MS);

    hardLogoutRef.current = setTimeout(performHardLogout, HARD_LOGOUT_MS);
  }, [enabled, clearTimers, triggerSoftLock, performHardLogout, softLockEnabled]);

  const stayLoggedIn = useCallback(() => {
    resetTimers();
  }, [resetTimers]);

  useEffect(() => {
    if (!enabled) {
      clearTimers();
      setShowWarning(false);
      return;
    }

    resetTimers();

    const onActivity = () => {
      if (document.visibilityState === 'visible' && !showWarningRef.current) {
        resetTimers();
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
        clearTimers();
        return;
      }

      const hiddenAt = hiddenAtRef.current;
      hiddenAtRef.current = null;

      if (hiddenAt && Date.now() - hiddenAt >= HARD_LOGOUT_MS) {
        performHardLogout();
        return;
      }

      if (hiddenAt && Date.now() - hiddenAt >= TAB_HIDDEN_LOCK_MS && softLockEnabled) {
        triggerSoftLock();
        return;
      }

      resetTimers();
    };

    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearTimers();
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, onActivity));
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, resetTimers, clearTimers, triggerSoftLock, softLockEnabled]);

  return {
    showWarning,
    secondsLeft,
    stayLoggedIn,
    hardLogoutMinutes: HARD_LOGOUT_MIN,
    softLockMinutes: SOFT_LOCK_MIN,
    logoutNow: performHardLogout,
    resetTimers,
  };
}