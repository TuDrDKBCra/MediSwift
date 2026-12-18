import { useState, useEffect, useCallback } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import type { UserProfile } from '../types/auth';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';
import {
  type UserAccessibilitySettings,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  TEXT_SIZE_OPTIONS,
  ACCESSIBILITY_FONT_OPTIONS,
  ensureFontLoaded,
} from '../types/accessibility';

const A11Y_STORAGE_PREFIX = 'mediswift_a11y_';
const A11Y_GLOBAL_KEY = 'mediswift_a11y_global';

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

  // 5. Tipografía de alta legibilidad
  const fontId = settings.fontFamily || 'plus-jakarta';
  root.setAttribute('data-font', fontId);
  root.setAttribute('data-user-font', fontId);

  const fontMeta = ACCESSIBILITY_FONT_OPTIONS.find((f) => f.id === fontId);
  if (fontMeta) {
    root.style.setProperty('--app-font', fontMeta.css);
    if (document.body) {
      document.body.style.setProperty('--app-font', fontMeta.css);
      document.body.style.fontFamily = fontMeta.css;
    }
  }

  ensureFontLoaded(fontId);
}

function loadStoredSettings(storageKey: string): UserAccessibilitySettings {
  try {
    const saved = localStorage.getItem(storageKey) || localStorage.getItem(A11Y_GLOBAL_KEY);
    if (saved) {
      return { ...DEFAULT_ACCESSIBILITY_SETTINGS, ...JSON.parse(saved) };
    }
  } catch (e) {
    console.warn('[useUserAccessibility] Error reading local settings:', e);
  }
  return DEFAULT_ACCESSIBILITY_SETTINGS;
}

export function useUserAccessibility(userProfile: UserProfile | null) {
  const userId = userProfile?.uid || 'guest';
  const storageKey = `${A11Y_STORAGE_PREFIX}${userId}`;

  const [settings, setSettings] = useState<UserAccessibilitySettings>(() => loadStoredSettings(storageKey));

  // Aplicar inmediatamente al DOM al montar o cambiar configuraciones
  useEffect(() => {
    applyAccessibilityToDom(settings);
  }, [settings]);

  // Si cambia el usuario o clave de storage, recargar sus preferencias locales
  useEffect(() => {
    const loaded = loadStoredSettings(storageKey);
    setSettings((prev) => ({ ...prev, ...loaded }));
  }, [storageKey]);

  // Cargar si el perfil de Firestore contiene preferencias previas
  useEffect(() => {
    if (!userProfile?.uid) return;
    const remote = (userProfile as unknown as { accessibility?: Partial<UserAccessibilitySettings> }).accessibility;
    if (remote) {
      setSettings((prev) => {
        const merged = { ...prev, ...remote };
        try {
          localStorage.setItem(storageKey, JSON.stringify(merged));
          localStorage.setItem(A11Y_GLOBAL_KEY, JSON.stringify(merged));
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
          localStorage.setItem(A11Y_GLOBAL_KEY, JSON.stringify(next));
        } catch (e) {
          console.warn('[useUserAccessibility] Error saving local settings:', e);
        }
        applyAccessibilityToDom(next);
        return next;
      });

      // Persistir en Firestore en el perfil canónico del empleado (/institutions/{id}/employees/{uid})
      if (userProfile?.uid) {
        try {
          const instId = normalizeInstitutionId(
            userProfile.institutionId || userProfile.tenantId || tenantDatabaseBridge.getInstitutionId(),
          );
          const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
          const empCol = tenantDatabaseBridge.getInstitutionCollectionPath('employees', instId);
          const userRef = doc(targetDb, empCol, userProfile.uid);
          await updateDoc(userRef, {
            accessibility: partial,
            updatedAt: new Date().toISOString(),
          });
        } catch (err) {
          console.warn('[useUserAccessibility] Could not persist to Firestore:', err);
        }
      }
    },
    [storageKey, userProfile?.uid, userProfile?.institutionId, userProfile?.tenantId],
  );

  const resetToDefaults = useCallback(async () => {
    try {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(A11Y_GLOBAL_KEY);
    } catch {}
    setSettings(DEFAULT_ACCESSIBILITY_SETTINGS);
    const root = document.documentElement;
    root.removeAttribute('data-user-font');
    applyAccessibilityToDom(DEFAULT_ACCESSIBILITY_SETTINGS);
    if (userProfile?.uid) {
      try {
        const instId = normalizeInstitutionId(
          userProfile.institutionId || userProfile.tenantId || tenantDatabaseBridge.getInstitutionId(),
        );
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
        const empCol = tenantDatabaseBridge.getInstitutionCollectionPath('employees', instId);
        const userRef = doc(targetDb, empCol, userProfile.uid);
        await updateDoc(userRef, {
          accessibility: null,
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('[useUserAccessibility] Could not reset in Firestore:', err);
      }
    }
  }, [storageKey, userProfile?.uid, userProfile?.institutionId, userProfile?.tenantId]);

  return {
    settings,
    updateSettings,
    resetToDefaults,
  };
}
