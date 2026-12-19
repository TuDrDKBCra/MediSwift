/* eslint-disable react-refresh/only-export-components -- preview mount entry */
import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { AppConfigProvider } from './contexts/AppConfigContext';
import { HospitalBrandingModal } from './components/modals/HospitalBrandingModal';
import type { UserRole } from './types/auth';

function PreviewShell({ role }: { role: UserRole }) {
  const { theme, isDark, mode, setThemeMode } = useTheme();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  useEffect(() => {
    if (params.get('theme') === 'dark') setThemeMode('dark');
    if (params.get('theme') === 'light') setThemeMode('light');
  }, [params, setThemeMode]);

  return (
    <div className={`min-h-screen ${isDark ? 'bg-slate-950' : 'bg-slate-100'}`}>
      <div className="p-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="min-h-[44px] px-4 rounded-xl bg-mdc-navy text-white text-sm font-bold border border-white/30"
          onClick={() => setOpen(true)}
          data-testid="open-branding"
        >
          Abrir Marca del hospital
        </button>
        <button
          type="button"
          className="min-h-[44px] px-4 rounded-xl border border-slate-400 text-sm font-bold"
          onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
          data-testid="toggle-theme"
        >
          Tema: {mode}
        </button>
        <span className="text-xs self-center opacity-70">Rol preview: {role}</span>
      </div>
      <HospitalBrandingModal
        isOpen={open}
        onClose={() => setOpen(false)}
        theme={theme}
        isDark={isDark}
        role={role}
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

  const params = new URLSearchParams(window.location.search);
  const role = params.get('role') === 'medico' ? 'medico' : 'administradora';

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AuthProvider>
        <AppConfigProvider>
          <ThemeProvider>
            <PreviewShell role={role} />
          </ThemeProvider>
        </AppConfigProvider>
      </AuthProvider>
    </StrictMode>,
  );
}
