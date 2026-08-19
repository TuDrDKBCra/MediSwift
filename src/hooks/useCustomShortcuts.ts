import { useState, useEffect, useCallback } from 'react';

export interface ShortcutConfig {
  id: string;
  label: string;
  description: string;
  defaultKey: string; // e.g. "Alt+N", "Ctrl+K", "Alt+T"
  currentKey: string;
}

export const DEFAULT_SHORTCUTS: ShortcutConfig[] = [
  {
    id: 'openReception',
    label: 'Nueva Admisión / Recepción',
    description: 'Abre el formulario rápido para registrar un nuevo paciente',
    defaultKey: 'Alt+N',
    currentKey: 'Alt+N',
  },
  {
    id: 'searchPatients',
    label: 'Buscar Paciente',
    description: 'Enfoca el buscador general de pacientes en urgencias',
    defaultKey: 'Ctrl+K',
    currentKey: 'Ctrl+K',
  },
  {
    id: 'goToPharmacy',
    label: 'Ir a Farmacia',
    description: 'Navega inmediatamente a la vista de inventario de farmacia',
    defaultKey: 'Alt+F',
    currentKey: 'Alt+F',
  },
  {
    id: 'goToChat',
    label: 'Ir a Comunicación / Chat',
    description: 'Navega a la mensajería interna entre personal',
    defaultKey: 'Alt+C',
    currentKey: 'Alt+C',
  },
  {
    id: 'toggleTheme',
    label: 'Modo Oscuro / Claro',
    description: 'Alterna la apariencia visual del sistema',
    defaultKey: 'Alt+T',
    currentKey: 'Alt+T',
  },
  {
    id: 'openShortcutsModal',
    label: 'Ver y Configurar Atajos',
    description: 'Abre este panel de configuración de teclas rápidas',
    defaultKey: 'Alt+?',
    currentKey: 'Alt+?',
  },
];

const STORAGE_KEY = 'mediswift_custom_shortcuts';

export function useCustomShortcuts(handlers: Record<string, () => void>) {
  const [shortcuts, setShortcuts] = useState<ShortcutConfig[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, string>;
        return DEFAULT_SHORTCUTS.map((s) => ({
          ...s,
          currentKey: parsed[s.id] || s.defaultKey,
        }));
      }
    } catch (e) {
      console.warn('Error reading saved shortcuts:', e);
    }
    return DEFAULT_SHORTCUTS;
  });

  const [isConfigOpen, setIsConfigOpen] = useState(false);

  const saveShortcut = useCallback((id: string, newKey: string) => {
    setShortcuts((prev) => {
      const updated = prev.map((s) => (s.id === id ? { ...s, currentKey: newKey } : s));
      const dict = updated.reduce<Record<string, string>>((acc, s) => {
        acc[s.id] = s.currentKey;
        return acc;
      }, {});
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dict));
      return updated;
    });
  }, []);

  const resetDefaults = useCallback(() => {
    setShortcuts(DEFAULT_SHORTCUTS);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignorar si el usuario está escribiendo en un input o textarea (salvo si es Escape o Ctrl+K)
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      for (const s of shortcuts) {
        const parts = s.currentKey.toLowerCase().split('+');
        const wantsCtrl = parts.includes('ctrl') || parts.includes('control');
        const wantsAlt = parts.includes('alt');
        const wantsShift = parts.includes('shift');
        const keyPart = parts[parts.length - 1];

        const matchCtrl = wantsCtrl ? e.ctrlKey || e.metaKey : !e.ctrlKey && !e.metaKey;
        const matchAlt = wantsAlt ? e.altKey : !e.altKey;
        const matchShift = wantsShift ? e.shiftKey : true;
        const matchKey = e.key.toLowerCase() === keyPart || (keyPart === '?' && e.key === '?');

        if (matchCtrl && matchAlt && matchShift && matchKey) {
          if (isInput && s.id !== 'searchPatients' && s.id !== 'openShortcutsModal') {
            continue;
          }
          e.preventDefault();
          if (s.id === 'openShortcutsModal') {
            setIsConfigOpen((prev) => !prev);
          } else if (handlers[s.id]) {
            handlers[s.id]();
          }
          break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts, handlers]);

  return {
    shortcuts,
    isConfigOpen,
    setIsConfigOpen,
    saveShortcut,
    resetDefaults,
  };
}
