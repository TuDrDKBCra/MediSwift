/* eslint-disable react-refresh/only-export-components -- preview mount entry */
import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { AccessibilityModal } from './components/modals/AccessibilityModal';
import type { UserAccessibilitySettings } from './types/accessibility';
import { DEFAULT_ACCESSIBILITY_SETTINGS } from './types/accessibility';
import type { BrandingCatalog } from './types/branding';
import { saveLocalBrandingCatalog } from './services/brandingStorageService';

/**
 * Vista de revisión sin login: ?brandingPreview=1
 * Semilla opcional vía localStorage (el script de Playwright la rellena).
 */
function PreviewShell() {
  const { theme, isDark, mode, toggleTheme, setThemeMode } = useTheme();
  const [settings, setSettings] = useState<UserAccessibilitySettings>(DEFAULT_ACCESSIBILITY_SETTINGS);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  useEffect(() => {
    if (params.get('theme') === 'dark') setThemeMode('dark');
    if (params.get('theme') === 'light') setThemeMode('light');
    if (params.get('error') === '1') {
      // Semilla vacía + forzar mensaje vía evento custom leído por sección no aplica;
      // el script de screenshots interactúa con el DOM para el estado de error.
    }
  }, [params, setThemeMode]);

  return (
    <div className={`min-h-screen ${isDark ? 'bg-slate-950' : 'bg-slate-100'}`}>
      <div className="p-4 flex gap-2">
        <button
          type="button"
          className="min-h-[44px] px-4 rounded-xl bg-mdc-navy text-white text-sm font-bold"
          onClick={() => setOpen(true)}
          data-testid="open-a11y"
        >
          Abrir Accesibilidad
        </button>
        <button
          type="button"
          className="min-h-[44px] px-4 rounded-xl border border-slate-400 text-sm font-bold"
          onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
          data-testid="toggle-theme"
        >
          Tema: {mode}
        </button>
      </div>
      <AccessibilityModal
        isOpen={open}
        onClose={() => setOpen(false)}
        theme={theme}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        themeMode={mode}
        onSetThemeMode={setThemeMode}
        settings={settings}
        onUpdateSettings={async (partial) => {
          setSettings((s) => ({ ...s, ...partial }));
        }}
        onResetToDefaults={async () => {
          setSettings(DEFAULT_ACCESSIBILITY_SETTINGS);
        }}
      />
    </div>
  );
}

export function mountBrandingPreview() {
  try {
    document.getElementById('boot-splash')?.remove();
    document.documentElement.removeAttribute('data-boot');
  } catch {
    /* ignore */
  }

  // Semilla demo si no hay catálogo
  try {
    const existing = localStorage.getItem('mediswift_branding_catalog_v1');
    if (!existing) {
      const seed: BrandingCatalog = { hospitalLogos: [], icons: [], thumbnails: [] };
      saveLocalBrandingCatalog(seed);
    }
  } catch {
    /* ignore */
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ThemeProvider>
        <PreviewShell />
      </ThemeProvider>
    </StrictMode>,
  );
}
