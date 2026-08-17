import { useCallback, useEffect, useRef, useState } from 'react';

const TIMEOUT_MIN = Number(import.meta.env.VITE_INACTIVITY_TIMEOUT_MINUTES ?? 20);
const WARNING_MIN = Number(import.meta.env.VITE_INACTIVITY_WARNING_MINUTES ?? 2);

const TIMEOUT_MS = Math.max(5, TIMEOUT_MIN) * 60 * 1000;
const WARNING_MS = Math.min(Math.max(1, WARNING_MIN) * 60 * 1000, TIMEOUT_MS - 60_000);

const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click'] as const;

export function useInactivityLogout(enabled: boolean, onLogout: () => void | Promise<void>) {
  const [showWarning, setShowWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const logoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const showWarningRef = useRef(false);
  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;
  showWarningRef.current = showWarning;

  const clearAllTimers = useCallback(() => {
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    logoutTimerRef.current = null;
    warningTimerRef.current = null;
    countdownRef.current = null;
  }, []);

  const performLogout = useCallback(async () => {
    clearAllTimers();
    setShowWarning(false);
    await onLogoutRef.current();
  }, [clearAllTimers]);

  const resetTimer = useCallback(() => {
    clearAllTimers();
    setShowWarning(false);

    warningTimerRef.current = setTimeout(() => {
      const remainingSec = Math.ceil(WARNING_MS / 1000);
      setSecondsLeft(remainingSec);
      setShowWarning(true);

      countdownRef.current = setInterval(() => {
        setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
      }, 1000);
    }, TIMEOUT_MS - WARNING_MS);

    logoutTimerRef.current = setTimeout(() => {
      performLogout();
    }, TIMEOUT_MS);
  }, [clearAllTimers, performLogout]);

  const stayLoggedIn = useCallback(() => {
    resetTimer();
  }, [resetTimer]);

  useEffect(() => {
    if (!enabled) {
      clearAllTimers();
      setShowWarning(false);
      return;
    }

    resetTimer();

    const onActivity = () => {
      if (!showWarningRef.current) resetTimer();
    };

    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));

    return () => {
      clearAllTimers();
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, onActivity));
    };
  }, [enabled, resetTimer, clearAllTimers]);

  return {
    showWarning,
    secondsLeft,
    stayLoggedIn,
    timeoutMinutes: TIMEOUT_MIN,
    logoutNow: performLogout,
  };
}