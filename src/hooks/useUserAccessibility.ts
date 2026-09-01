import { useState, useEffect, useCallback } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserProfile } from '../types/auth';
import {
  type UserAccessibilitySettings,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  TEXT_SIZE_OPTIONS,
} from '../types/accessibility';

const A11Y_STORAGE_PREFIX = 'mediswift_a11y_';

export function applyAccessibilityToDom(settings: UserAccessibilitySettings) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  // 1. Escala de fuente y tamaño de texto
  const sizeMeta = TEXT_SIZE_OPTIONS.find((s) => s.id === settings.textSize) || TEXT_SIZE_OPTIONS[0];
  root.setAttribute('data-text-size', settings.textSize);
  root.style.setProperty('--ui-scale', String(sizeMeta.scale));
  root.style.fontSize = `${sizeMeta.basePx}px`;

  // 2. Modo de contraste
  root.setAttribute('data-contrast', settings.contrast);

  // 3. Grosor de texto
  root.setAttribute('data-font-weight', settings.textWeight);

  // 4. Densidad de diseño
  root.setAttribute('data-density', settings.layoutDensity);

  // 5. Tipografía
  if (settings.fontFamily) {
    root.setAttribute('data-font', settings.fontFamily);
  }
}

export function useUserAccessibility(userProfile: UserProfile | null) {
  const userId = userProfile?.uid || 'guest';
  const storageKey = `${A11Y_STORAGE_PREFIX}${userId}`;

  const [settings, setSettings] = useState<UserAccessibilitySettings>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        return { ...DEFAULT_ACCESSIBILITY_SETTINGS, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.warn('[useUserAccessibility] Error reading local settings:', e);
    }
    return DEFAULT_ACCESSIBILITY_SETTINGS;
  });

  // Aplicar inmediatamente al DOM al montar o cambiar configuraciones
  useEffect(() => {
    applyAccessibilityToDom(settings);
  }, [settings]);

  // Cargar si el perfil de Firestore contiene preferencias previas
  useEffect(() => {
    if (!userProfile?.uid) return;
    const remote = (userProfile as unknown as { accessibility?: Partial<UserAccessibilitySettings> }).accessibility;
    if (remote) {
      setSettings((prev) => {
        const merged = { ...prev, ...remote };
        try {
          localStorage.setItem(storageKey, JSON.stringify(merged));
        } catch {}
        return merged;
      });
    }
  }, [userProfile?.uid, storageKey]);

  const updateSettings = useCallback(
    async (partial: Partial<UserAccessibilitySettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch (e) {
          console.warn('[useUserAccessibility] Error saving local settings:', e);
        }
        applyAccessibilityToDom(next);
        return next;
      });

      // Persistir en Firestore si el usuario está autenticado
      if (userProfile?.uid) {
        try {
          const userRef = doc(db, 'users', userProfile.uid);
          await updateDoc(userRef, {
            accessibility: partial,
            updatedAt: new Date().toISOString(),
          });
        } catch (err) {
          console.warn('[useUserAccessibility] Could not persist to Firestore:', err);
        }
      }
    },
    [storageKey, userProfile?.uid],
  );

  const resetToDefaults = useCallback(async () => {
    await updateSettings(DEFAULT_ACCESSIBILITY_SETTINGS);
  }, [updateSettings]);

  return {
    settings,
    updateSettings,
    resetToDefaults,
  };
}
