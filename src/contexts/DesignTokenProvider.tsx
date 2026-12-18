import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import { doc, onSnapshot, type Firestore } from 'firebase/firestore';
import type { TenantDesignConfig } from '../types/tenant';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';
import {
  getContrastTextColor,
  getNightShiftTint,
  resolveAccessibleInkColor,
  resolveDarkAccessiblePrimary,
  resolveLightAccessiblePrimary,
} from '../utils/contrast';
import { persistBootBrandingSnapshot, resolveShellSurfaces } from '../utils/bootBrandingSync';
import { syncDocumentIconsAndPwaManifest } from '../services/institutionIconsService';

/**
 * Cache en memoria del último hash aplicado al DOM para evitar re-escrituras redundantes.
 */
let lastAppliedHash = '';

/**
 * Inyecta reactivamente los tokens CSS `--ms-*` (app) y `--as-*` (hoja clínica AcheSwift)
 * directamente en document.documentElement de forma unificada y sin duplicidad.
 */
// eslint-disable-next-line react-refresh/only-export-components -- shared token injector exported for hooks/services
export function injectDesignTokensToDOM(
  design: Partial<TenantDesignConfig>,
  rawInstitutionId?: string,
): void {
  if (typeof document === 'undefined' || !document.documentElement) return;

  const institutionId = normalizeInstitutionId(
    rawInstitutionId || design.institutionId || tenantService.getActiveTenant().id,
  );

  const primary = design.primary || '#0B1F3A';
  const asBlue = design.primary || '#1F4E79';
  const accent = design.accent || '#0284c7';
  const navy = design.navy || '#071527';
  const onPrimary = getContrastTextColor(primary);
  const onAccent = getContrastTextColor(accent);
  const nightSurface = getNightShiftTint(primary);

  const surfaces = resolveShellSurfaces({
    useCustomShellSurfaces: design.useCustomShellSurfaces === true,
    bgLight: design.bgLight,
    bgDark: design.bgDark,
    surfaceLight: design.surfaceLight,
    surfaceDark: design.surfaceDark,
  });
  const bgLight = surfaces.bgLight;
  const bgDark = surfaces.bgDark;
  const surfaceLight = surfaces.surfaceLight;
  const surfaceDark = surfaces.surfaceDark;
  const fontFamily = design.fontFamily || 'plus-jakarta';
  const darkAccessiblePrimary = resolveDarkAccessiblePrimary(primary, accent, surfaceDark);
  const lightAccessiblePrimary = resolveLightAccessiblePrimary(primary, accent, surfaceLight);
  const darkAccessibleAccent = resolveDarkAccessiblePrimary(accent, primary, surfaceDark);
  const lightAccessibleAccent = resolveLightAccessiblePrimary(accent, primary, surfaceLight);
  const primaryInkLight = resolveAccessibleInkColor(primary, surfaceLight, 4.5);
  const primaryInkDark = resolveAccessibleInkColor(darkAccessiblePrimary.background, surfaceDark, 4.8);
  const accentInkLight = resolveAccessibleInkColor(accent, surfaceLight, 4.5);
  const accentInkDark = resolveAccessibleInkColor(darkAccessibleAccent.background, surfaceDark, 4.8);

  const root = document.documentElement;
  const isDarkMode =
    root.getAttribute('data-theme') === 'dark' || root.classList.contains('dark');
  const activeThemeColor = isDarkMode ? bgDark : bgLight;

  const activePrimaryInk = isDarkMode ? primaryInkDark : primaryInkLight;
  const activeAccentInk = isDarkMode ? accentInkDark : accentInkLight;
  const activeInteractiveBg = isDarkMode
    ? darkAccessiblePrimary.background
    : lightAccessiblePrimary.background;
  const activeInteractiveFg = isDarkMode
    ? darkAccessiblePrimary.foreground
    : lightAccessiblePrimary.foreground;
  const activeAccentBg = isDarkMode
    ? darkAccessibleAccent.background
    : lightAccessibleAccent.background;
  const activeAccentFg = isDarkMode
    ? darkAccessibleAccent.foreground
    : lightAccessibleAccent.foreground;

  // Tokens de la hoja clínica blanca AcheSwift
  const sheetFontFamily = design.sheetFontFamily || "'Inter', system-ui, -apple-system, sans-serif";
  const secTitleSize = design.sheetSecTitleSize || 12;
  const lblSize = design.sheetLblSize || 9;
  const valSize = design.sheetValSize || 12.5;
  const logoHeight = design.logoHeightPx || 98;
  const boxPaddingY = design.sheetBoxDensity === 'compact' ? 2.5 : design.sheetBoxDensity === 'spacious' ? 5 : 3.5;
  const boxPaddingX = design.sheetBoxDensity === 'compact' ? 4 : design.sheetBoxDensity === 'spacious' ? 8 : 6;
  const boxMinHeight = design.sheetBoxDensity === 'compact' ? 24 : design.sheetBoxDensity === 'spacious' ? 34 : 28;

  const currentHash = `${institutionId}:${isDarkMode ? 'dark' : 'light'}:${primary}:${asBlue}:${accent}:${navy}:${bgLight}:${bgDark}:${surfaceLight}:${surfaceDark}:${surfaces.useCustomShellSurfaces}:${darkAccessiblePrimary.background}:${darkAccessiblePrimary.hoverBackground}:${darkAccessiblePrimary.foreground}:${lightAccessiblePrimary.background}:${darkAccessibleAccent.background}:${primaryInkLight}:${primaryInkDark}:${accentInkLight}:${accentInkDark}:${fontFamily}:${secTitleSize}:${lblSize}:${valSize}:${logoHeight}:${boxPaddingY}:${boxPaddingX}:${design.displayName || ''}:${design.logoUrl || ''}:${design.faviconUrl || ''}:${design.appIconUrl || ''}:${design.appIcon192Url || ''}:${design.appIcon512Url || ''}:${design.appleTouchIconUrl || ''}`;

  if (currentHash === lastAppliedHash) {
    return;
  }
  lastAppliedHash = currentHash;

  // 1. Tokens Canónicos de la Aplicación MediSwift (--ms-*)
  root.style.setProperty('--ms-primary', primary);
  root.style.setProperty('--ms-primary-light', lightAccessiblePrimary.background);
  root.style.setProperty('--ms-primary-light-hover', lightAccessiblePrimary.hoverBackground);
  root.style.setProperty('--ms-primary-dark', darkAccessiblePrimary.background);
  root.style.setProperty('--ms-primary-dark-hover', darkAccessiblePrimary.hoverBackground);
  root.style.setProperty('--ms-primary-ink', activePrimaryInk);
  root.style.setProperty('--ms-accent-ink', activeAccentInk);
  root.style.setProperty('--ms-brand-soft', isDarkMode ? `color-mix(in srgb, ${darkAccessiblePrimary.background} 22%, transparent)` : `color-mix(in srgb, ${primaryInkLight} 11%, transparent)`);
  root.style.setProperty('--ms-accent', accent);
  root.style.setProperty('--ms-navy', navy);
  root.style.setProperty('--ms-on-primary', onPrimary);
  root.style.setProperty('--ms-on-primary-light', lightAccessiblePrimary.foreground);
  root.style.setProperty('--ms-on-primary-dark', darkAccessiblePrimary.foreground);
  root.style.setProperty('--ms-on-accent', onAccent);
  root.style.setProperty('--ms-night-surface', nightSurface);
  root.style.setProperty('--ms-bg-light', bgLight);
  root.style.setProperty('--ms-bg-dark', bgDark);
  root.style.setProperty('--ms-surface-light', surfaceLight);
  root.style.setProperty('--ms-surface-dark', surfaceDark);
  root.style.setProperty('--ms-font-family', fontFamily);

  // 2. Retrocompatibilidad con selectores heredados (--swift-* y --mdc-*)
  root.style.setProperty('--swift-primary', primary);
  root.style.setProperty('--swift-accent', accent);
  root.style.setProperty('--swift-navy', navy);
  root.style.setProperty('--swift-on-primary', onPrimary);
  root.style.setProperty('--swift-on-accent', onAccent);
  root.style.setProperty('--swift-night-surface', nightSurface);
  root.style.setProperty('--mdc-blue', activeInteractiveBg);
  root.style.setProperty('--mdc-navy', navy);
  root.style.setProperty('--mdc-teal', activeAccentBg);
  root.style.setProperty('--mdc-primary-fg', activeInteractiveFg);
  root.style.setProperty('--mdc-accent-fg', activeAccentFg);
  root.style.setProperty('--md-sys-color-primary', activeInteractiveBg);
  root.style.setProperty('--md-sys-color-on-primary-container', activePrimaryInk);
  root.style.setProperty('--app-bg-light', bgLight);
  root.style.setProperty('--app-bg-dark', bgDark);
  root.style.setProperty('--app-surface-light', surfaceLight);
  root.style.setProperty('--app-surface-dark', surfaceDark);

  // 3. Tokens Canónicos de la Hoja Clínica AcheSwift (--as-*)
  root.style.setProperty('--as-blue', asBlue);
  root.style.setProperty('--as-accent', accent);
  root.style.setProperty('--as-font-family', sheetFontFamily);
  root.style.setProperty('--as-sec-title-size', `${secTitleSize}px`);
  root.style.setProperty('--as-lbl-size', `${lblSize}px`);
  root.style.setProperty('--as-val-size', `${valSize}px`);
  root.style.setProperty('--as-logo-height', `${logoHeight}px`);
  root.style.setProperty('--as-box-padding-y', `${boxPaddingY}px`);
  root.style.setProperty('--as-box-padding-x', `${boxPaddingX}px`);
  root.style.setProperty('--as-box-min-height', `${boxMinHeight}px`);

  // 4. Atributos de aislamiento en DOM
  root.setAttribute('data-institution-id', institutionId);
  root.setAttribute('data-tenant', institutionId);
  root.setAttribute('data-neutral', institutionId === 'mediswift-flagship' ? 'true' : 'false');

  const displayName = design.displayName || design.shortName || '';
  if (institutionId !== 'mediswift-flagship') {
    document.title = displayName || 'Portal Clínico';
  } else {
    document.title = displayName || 'MediSwift — Sistema Hospitalario';
  }

  // 5. Persistir snapshot de arranque para Zero-Flash
  persistBootBrandingSnapshot(institutionId, {
    logoUrl: design.logoUrl,
    faviconUrl: design.faviconUrl,
    appIconUrl: design.appIconUrl,
    appIcon192Url: design.appIcon192Url,
    appIcon512Url: design.appIcon512Url,
    appleTouchIconUrl: design.appleTouchIconUrl,
    displayName: design.displayName,
    shortName: design.shortName,
    tagline: design.tagline,
    primary,
    navy,
    accent,
    bgLight,
    bgDark,
    surfaceLight,
    surfaceDark,
    useCustomShellSurfaces: surfaces.useCustomShellSurfaces,
    hydrated: true,
  });

  // 6. Sincronizar en tiempo real icono de pestaña superior (favicon) e iconos PWA de escritorio/celular
  syncDocumentIconsAndPwaManifest({
    institutionId,
    displayName: design.displayName,
    shortName: design.shortName,
    logoUrl: design.logoUrl,
    faviconUrl: design.faviconUrl,
    appIconUrl: design.appIconUrl,
    appIcon192Url: design.appIcon192Url,
    appIcon512Url: design.appIcon512Url,
    appleTouchIconUrl: design.appleTouchIconUrl,
    themeColor: activeThemeColor,
    monogramColor: primary,
    backgroundColor: bgLight,
  });
}

export interface DesignTokenContextValue {
  design: Partial<TenantDesignConfig>;
  institutionId: string;
  loading: boolean;
  refreshTokens: () => void;
}

const DesignTokenContext = createContext<DesignTokenContextValue | null>(null);

export function DesignTokenProvider({
  children,
  targetInstitutionId,
}: {
  children: React.ReactNode;
  targetInstitutionId?: string;
}) {
  const [subscribedInstitutionId, setSubscribedInstitutionId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id),
  );
  const institutionId = targetInstitutionId
    ? normalizeInstitutionId(targetInstitutionId)
    : subscribedInstitutionId;

  const storage = useMemo(() => createTenantStorage(institutionId), [institutionId]);

  const [cloudDesignState, setCloudDesignState] = useState<{
    institutionId: string;
    data: Partial<TenantDesignConfig>;
  } | null>(null);

  const localOrTenantDesign = useMemo<Partial<TenantDesignConfig>>(() => {
    const cached =
      storage.getJSON<Partial<TenantDesignConfig>>('config/design') ||
      storage.getJSON<Partial<TenantDesignConfig>>('config_design');
    if (cached) {
      return cached;
    }
    const tenant = tenantService.getActiveTenant();
    return {
      institutionId,
      displayName: tenant.name,
      shortName: tenant.shortName,
      tagline: tenant.tagline,
      primary: tenant.theme.primary,
      navy: tenant.theme.navy,
      accent: tenant.theme.accent,
      bgLight: tenant.theme.bgLight,
      bgDark: tenant.theme.bgDark,
      surfaceLight: tenant.theme.surfaceLight,
      surfaceDark: tenant.theme.surfaceDark,
      useCustomShellSurfaces: tenant.theme.useCustomShellSurfaces,
      fontFamily: tenant.theme.fontFamily,
      logoUrl: tenant.logoUrl,
      faviconUrl: tenant.faviconUrl,
      appIconUrl: tenant.appIconUrl,
      appIcon192Url: tenant.appIcon192Url,
      appIcon512Url: tenant.appIcon512Url,
      appleTouchIconUrl: tenant.appleTouchIconUrl,
    };
  }, [institutionId, storage]);

  const design =
    cloudDesignState?.institutionId === institutionId
      ? cloudDesignState.data
      : localOrTenantDesign;

  const [loadedInstitutionId, setLoadedInstitutionId] = useState<string | null>(null);
  const loading = loadedInstitutionId !== institutionId;

  // Escuchar cambios de institución activa
  useEffect(() => {
    if (targetInstitutionId) {
      return;
    }
    return tenantService.subscribe((t) => {
      setSubscribedInstitutionId(normalizeInstitutionId(t.id));
    });
  }, [targetInstitutionId]);

  // Sincronizar tokens iniciales al DOM y suscribirse en tiempo real a /institutions/{institutionId}/config/design
  useEffect(() => {
    injectDesignTokensToDOM(localOrTenantDesign, institutionId);

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(institutionId);
    } catch (err) {
      console.warn(`[DesignTokenProvider] Error de aislamiento para ${institutionId}:`, err);
      setLoadedInstitutionId(institutionId);
      return;
    }

    const designDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('design', institutionId);
    const docRef = doc(targetDb, designDocPath);

    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<TenantDesignConfig>;
          const merged: Partial<TenantDesignConfig> = {
            ...data,
            institutionId,
          };
          setCloudDesignState({ institutionId, data: merged });
          storage.setJSON('config/design', merged);
          storage.setJSON('config_design', merged);
          injectDesignTokensToDOM(merged, institutionId);
        } else {
          const local =
            storage.getJSON<Partial<TenantDesignConfig>>('config/design') ||
            storage.getJSON<Partial<TenantDesignConfig>>('config_design');
          if (local) {
            setCloudDesignState({ institutionId, data: local });
            injectDesignTokensToDOM(local, institutionId);
          }
        }
        setLoadedInstitutionId(institutionId);
      },
      (err) => {
        console.warn(`[DesignTokenProvider] Error reading /config/design for ${institutionId}:`, err);
        setLoadedInstitutionId(institutionId);
      },
    );

    return () => unsub();
  }, [institutionId, storage, localOrTenantDesign]);

  // Canal Broadcast para sincronización instantánea entre pestañas
  useEffect(() => {
    const channel = storage.createChannel('design_tokens_sync');
    const unsub = channel.subscribe((msg: unknown) => {
      if (
        msg &&
        typeof msg === 'object' &&
        (msg as { type?: unknown }).type === 'DESIGN_TOKENS_UPDATED' &&
        (msg as { design?: Partial<TenantDesignConfig> }).design
      ) {
        const nextDesign = (msg as { design: Partial<TenantDesignConfig> }).design;
        setCloudDesignState({ institutionId, data: nextDesign });
        injectDesignTokensToDOM(nextDesign, institutionId);
      }
    });
    return () => unsub();
  }, [storage, institutionId]);

  // Mantener theme-color e iconos sincronizados al alternar entre modo claro y oscuro
  useEffect(() => {
    if (
      typeof document === 'undefined' ||
      typeof MutationObserver === 'undefined' ||
      !document.documentElement
    ) {
      return;
    }
    const observer = new MutationObserver(() => {
      injectDesignTokensToDOM(design, institutionId);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    return () => observer.disconnect();
  }, [design, institutionId]);

  const refreshTokens = useCallback(() => {
    injectDesignTokensToDOM(design, institutionId);
  }, [design, institutionId]);

  const value = useMemo(
    () => ({
      design,
      institutionId,
      loading,
      refreshTokens,
    }),
    [design, institutionId, loading, refreshTokens],
  );

  return <DesignTokenContext.Provider value={value}>{children}</DesignTokenContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- shared context hook exported alongside DesignTokenProvider
export function useDesignTokens(): DesignTokenContextValue {
  const ctx = useContext(DesignTokenContext);
  if (!ctx) {
    const tenant = tenantService.getActiveTenant();
    return {
      design: {
        institutionId: tenant.id,
        displayName: tenant.name,
        shortName: tenant.shortName,
        primary: tenant.theme.primary,
        accent: tenant.theme.accent,
      },
      institutionId: tenant.id,
      loading: false,
      refreshTokens: () => {},
    };
  }
  return ctx;
}
