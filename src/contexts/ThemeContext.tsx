import React, { createContext, useContext, useMemo } from 'react';
import { useThemeMode, type ThemeMode, type ResolvedTheme } from '../hooks/useThemeMode';
import { getTheme } from '../theme/hospitalTheme';
import type { Theme } from '../types';
import { useAppConfig } from '../hooks/useAppConfig';

interface ThemeContextValue {
  /** Preferencia guardada: light | dark | system */
  mode: ThemeMode;
  /** Tema efectivo aplicado al chrome */
  resolved: ResolvedTheme;
  isDark: boolean;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  theme: Theme;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { mode, resolved, isDark, toggle: toggleTheme, setMode: setThemeMode } = useThemeMode();
  const theme = useMemo(() => getTheme(isDark), [isDark]);

  useAppConfig();

  const value = useMemo(
    () => ({
      mode,
      resolved,
      isDark,
      toggleTheme,
      setThemeMode,
      theme,
    }),
    [mode, resolved, isDark, toggleTheme, setThemeMode, theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
