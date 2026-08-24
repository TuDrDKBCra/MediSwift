import React, { createContext, useContext, useMemo } from 'react';
import { useThemeMode, type ThemeMode } from '../hooks/useThemeMode';
import { getTheme } from '../theme/hospitalTheme';
import type { Theme } from '../types';
import { useAppConfig } from '../hooks/useAppConfig';

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  theme: Theme;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { mode, isDark, toggle: toggleTheme } = useThemeMode();
  const theme = useMemo(() => getTheme(isDark), [isDark]);
  
  // AppConfig is injected globally via CSS vars in useAppConfig, but we initialize it here
  useAppConfig();

  const value = useMemo(() => ({
    mode,
    isDark,
    toggleTheme,
    theme
  }), [mode, isDark, toggleTheme, theme]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
