import { useEffect, useState, useCallback } from 'react';

/** Preferencia del usuario: claro, oscuro o seguir el sistema. */
export type ThemeMode = 'light' | 'dark' | 'system';
/** Tema resuelto aplicado al DOM. */
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'mediswift-theme';
const LEGACY_STORAGE_KEY = 'medicaciudad-theme';

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* ignore */
  }
  // Por defecto la página es clara
  return 'light';
}

function resolveMode(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') return 'light';
  return mode;
}

function applyThemeColor(resolved: ResolvedTheme) {
  const color = resolved === 'dark' ? '#060e18' : '#0B1F3A';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', color);
}

function applyDomTheme(resolved: ResolvedTheme) {
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  applyThemeColor(resolved);
}

export function useThemeMode() {
  const [mode, setModeState] = useState<ThemeMode>(() => readStoredMode());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveMode(readStoredMode()));

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
  }, []);

  useEffect(() => {
    const nextResolved = resolveMode(mode);
    setResolved(nextResolved);
    applyDomTheme(nextResolved);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  // Seguir prefers-color-scheme cuando la preferencia es "system"
  useEffect(() => {
    if (mode !== 'system') return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const next = getSystemTheme();
      setResolved(next);
      applyDomTheme(next);
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [mode]);

  /** Cicla Claro → Oscuro → Claro */
  const toggle = useCallback(() => {
    setModeState((m) => (m === 'light' ? 'dark' : 'light'));
  }, []);

  return {
    mode,
    resolved,
    isDark: resolved === 'dark',
    toggle,
    setMode,
  };
}
