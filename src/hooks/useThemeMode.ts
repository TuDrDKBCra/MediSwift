import { useEffect, useState, useCallback } from 'react';
import { tenantService } from '../services/tenantService';

/** Preferencia del usuario/hospital: claro, oscuro o seguir el sistema. */
export type ThemeMode = 'light' | 'dark' | 'system';
/** Tema resuelto aplicado al DOM. */
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY_PREFIX = 'mediswift-theme';
const LEGACY_STORAGE_KEY = 'medicaciudad-theme';

function getTenantThemeKey(tenantId: string): string {
  return `${STORAGE_KEY_PREFIX}:${tenantId}`;
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function readStoredModeForTenant(tenantId?: string): ThemeMode {
  const activeTenant = tenantService.getActiveTenant();
  const id = tenantId || activeTenant.id;
  try {
    const scoped = localStorage.getItem(getTenantThemeKey(id));
    if (scoped === 'light' || scoped === 'dark' || scoped === 'system') return scoped;
  } catch {
    /* ignore */
  }
  if (activeTenant.id === id && (activeTenant.theme?.mode === 'light' || activeTenant.theme?.mode === 'dark')) {
    return activeTenant.theme.mode;
  }
  if (id === 'medicaciudad') {
    try {
      const legacy = localStorage.getItem(STORAGE_KEY_PREFIX) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy === 'light' || legacy === 'dark') return legacy;
    } catch {
      /* ignore */
    }
  }
  return 'light';
}

function resolveMode(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') return getSystemTheme();
  return mode;
}

function applyThemeColor(resolved: ResolvedTheme) {
  const activeTenant = tenantService.getActiveTenant();
  const color =
    resolved === 'dark'
      ? activeTenant.theme?.bgDark || '#060e18'
      : activeTenant.theme?.primary || '#0B1F3A';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', color);
}

function applyDomTheme(resolved: ResolvedTheme) {
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  applyThemeColor(resolved);
}

export function useThemeMode() {
  const [tenantId, setTenantId] = useState<string>(() => tenantService.getActiveTenant().id);
  const [mode, setModeState] = useState<ThemeMode>(() => readStoredModeForTenant(tenantId));
  const [resolved, setResolved] = useState<ResolvedTheme>(() =>
    resolveMode(readStoredModeForTenant(tenantId)),
  );

  const persistTenantMode = useCallback((targetTenantId: string, nextMode: ThemeMode) => {
    try {
      localStorage.setItem(getTenantThemeKey(targetTenantId), nextMode);
      localStorage.setItem(STORAGE_KEY_PREFIX, nextMode);
    } catch {
      /* ignore */
    }
    const currentTenant = tenantService.getActiveTenant();
    if (currentTenant.id === targetTenantId && currentTenant.theme.mode !== nextMode) {
      tenantService.saveTenant({
        ...currentTenant,
        theme: {
          ...currentTenant.theme,
          mode: nextMode,
        },
      });
    }
  }, []);

  const setMode = useCallback(
    (next: ThemeMode) => {
      const currentId = tenantService.getActiveTenant().id;
      setTenantId(currentId);
      setModeState(next);
      persistTenantMode(currentId, next);
    },
    [persistTenantMode],
  );

  useEffect(() => {
    const nextResolved = resolveMode(mode);
    setResolved(nextResolved);
    applyDomTheme(nextResolved);
    try {
      localStorage.setItem(getTenantThemeKey(tenantId), mode);
    } catch {
      /* ignore */
    }
  }, [mode, tenantId]);

  // Escuchar cambios de hospital activo para aplicar su modo claro/oscuro independiente
  useEffect(() => {
    const syncFromTenant = () => {
      const active = tenantService.getActiveTenant();
      setTenantId(active.id);
      const nextMode = readStoredModeForTenant(active.id);
      setModeState(nextMode);
      const nextResolved = resolveMode(nextMode);
      setResolved(nextResolved);
      applyDomTheme(nextResolved);
    };

    const unsub = tenantService.subscribe(() => {
      syncFromTenant();
    });
    window.addEventListener('mediswift_tenant_changed', syncFromTenant);
    return () => {
      unsub();
      window.removeEventListener('mediswift_tenant_changed', syncFromTenant);
    };
  }, []);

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
    const currentId = tenantService.getActiveTenant().id;
    setTenantId(currentId);
    setModeState((m) => {
      const currentResolved = resolveMode(m);
      const next: ThemeMode = currentResolved === 'light' ? 'dark' : 'light';
      persistTenantMode(currentId, next);
      return next;
    });
  }, [persistTenantMode]);

  return {
    mode,
    resolved,
    isDark: resolved === 'dark',
    toggle,
    setMode,
  };
}
