import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { TenantDesignConfig } from '../types/tenant';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';
import { getContrastTextColor, getNightShiftTint } from '../utils/contrast';
import { persistBootBrandingSnapshot } from '../utils/bootBrandingSync';
import { syncDocumentIconsAndPwaManifest } from '../services/institutionIconsService';

/**
 * Cache en memoria del último hash aplicado al DOM para evitar re-escrituras redundantes.
 */
let lastAppliedHash = '';

/**
 * Inyecta reactivamente los tokens CSS `--ms-*` (app) y `--as-*` (hoja clínica AcheSwift)
 * directamente en document.documentElement de forma unificada y sin duplicidad.
 */
export function injectDesignTokensToDOM(
  design: Partial<TenantDesignConfig>,
  rawInstitutionId?: string,
): void {
  if (typeof document === 'undefined' || !document.documentElement) return;

  const institutionId = normalizeInstitutionId(
    rawInstitutionId || design.institutionId || tenantService.getActiveTenant().id,
  );

  const primary = design.primary || '#0B1F3A';
  const accent = design.accent || '#0284c7';
  const navy = design.navy || '#071527';
  const onPrimary = getContrastTextColor(primary);
  const onAccent = getContrastTextColor(accent);
  const nightSurface = getNightShiftTint(primary);

  const bgLight = design.bgLight || '#F1F5F9';
  const bgDark = design.bgDark || '#060E18';
  const surfaceLight = design.surfaceLight || '#FFFFFF';
  const surfaceDark = design.surfaceDark || '#0B1F3A';
  const fontFamily = design.fontFamily || 'plus-jakarta';

  // Tokens de la hoja clínica blanca AcheSwift
  const sheetFontFamily = design.sheetFontFamily || "'Inter', system-ui, -apple-system, sans-serif";
  const secTitleSize = design.sheetSecTitleSize || 12;
  const lblSize = design.sheetLblSize || 9;
  const valSize = design.sheetValSize || 12.5;
  const logoHeight = design.logoHeightPx || 98;
  const boxPaddingY = design.sheetBoxDensity === 'compact' ? 2.5 : design.sheetBoxDensity === 'spacious' ? 5 : 3.5;
  const boxPaddingX = design.sheetBoxDensity === 'compact' ? 4 : design.sheetBoxDensity === 'spacious' ? 8 : 6;
  const boxMinHeight = design.sheetBoxDensity === 'compact' ? 24 : design.sheetBoxDensity === 'spacious' ? 34 : 28;

  const currentHash = `${institutionId}:${primary}:${accent}:${navy}:${bgLight}:${bgDark}:${surfaceLight}:${surfaceDark}:${fontFamily}:${secTitleSize}:${lblSize}:${valSize}:${logoHeight}:${boxPaddingY}:${boxPaddingX}:${design.displayName || ''}:${design.logoUrl || ''}:${design.faviconUrl || ''}:${design.appIconUrl || ''}:${design.appIcon192Url || ''}:${design.appIcon512Url || ''}:${design.appleTouchIconUrl || ''}`;

  if (currentHash === lastAppliedHash) {
    return;
  }
  lastAppliedHash = currentHash;

  const root = document.documentElement;

  // 1. Tokens Canónicos de la Aplicación MediSwift (--ms-*)
  root.style.setProperty('--ms-primary', primary);
  root.style.setProperty('--ms-accent', accent);
  root.style.setProperty('--ms-navy', navy);
  root.style.setProperty('--ms-on-primary', onPrimary);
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
  root.style.setProperty('--mdc-blue', primary);
  root.style.setProperty('--mdc-navy', navy);
  root.style.setProperty('--mdc-teal', accent);
  root.style.setProperty('--mdc-primary-fg', onPrimary);
  root.style.setProperty('--mdc-accent-fg', onAccent);
  root.style.setProperty('--md-sys-color-primary', primary);
  root.style.setProperty('--md-sys-color-on-primary-container', primary);
  root.style.setProperty('--app-bg-light', bgLight);
  root.style.setProperty('--app-bg-dark', bgDark);
  root.style.setProperty('--app-surface-light', surfaceLight);
  root.style.setProperty('--app-surface-dark', surfaceDark);

  // 3. Tokens Canónicos de la Hoja Clínica AcheSwift (--as-*)
  root.style.setProperty('--as-blue', primary);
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
    themeColor: primary,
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
  const [institutionId, setInstitutionId] = useState<string>(() =>
    normalizeInstitutionId(targetInstitutionId || tenantService.getActiveTenant().id),
  );

  const storage = useMemo(() => createTenantStorage(institutionId), [institutionId]);

  const [design, setDesign] = useState<Partial<TenantDesignConfig>>(() => {
    const cached =
      storage.getJSON<Partial<TenantDesignConfig>>('config/design') ||
      storage.getJSON<Partial<TenantDesignConfig>>('config_design');
    if (cached) {
      injectDesignTokensToDOM(cached, institutionId);
      return cached;
    }
    const tenant = tenantService.getActiveTenant();
    const fallback: Partial<TenantDesignConfig> = {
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
      fontFamily: tenant.theme.fontFamily,
      logoUrl: tenant.logoUrl,
      faviconUrl: tenant.faviconUrl,
      appIconUrl: tenant.appIconUrl,
      appIcon192Url: tenant.appIcon192Url,
      appIcon512Url: tenant.appIcon512Url,
      appleTouchIconUrl: tenant.appleTouchIconUrl,
    };
    injectDesignTokensToDOM(fallback, institutionId);
    return fallback;
  });

  const [loading, setLoading] = useState(true);

  // Escuchar cambios de institución activa
  useEffect(() => {
    if (targetInstitutionId) {
      setInstitutionId(normalizeInstitutionId(targetInstitutionId));
      return;
    }
    return tenantService.subscribe((t) => {
      setInstitutionId(normalizeInstitutionId(t.id));
    });
  }, [targetInstitutionId]);

  // Suscripción en tiempo real a /institutions/{institutionId}/config/design
  useEffect(() => {
    setLoading(true);
    const localCached =
      storage.getJSON<Partial<TenantDesignConfig>>('config/design') ||
      storage.getJSON<Partial<TenantDesignConfig>>('config_design');
    if (localCached) {
      setDesign(localCached);
      injectDesignTokensToDOM(localCached, institutionId);
    } else {
      const tenant = tenantService.getActiveTenant();
      if (normalizeInstitutionId(tenant.id) === institutionId) {
        const tenantDesign: Partial<TenantDesignConfig> = {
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
          fontFamily: tenant.theme.fontFamily,
          logoUrl: tenant.logoUrl,
          faviconUrl: tenant.faviconUrl,
          appIconUrl: tenant.appIconUrl,
          appIcon192Url: tenant.appIcon192Url,
          appIcon512Url: tenant.appIcon512Url,
          appleTouchIconUrl: tenant.appleTouchIconUrl,
        };
        setDesign(tenantDesign);
        injectDesignTokensToDOM(tenantDesign, institutionId);
      }
    }

    const designDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('design', institutionId);
    const docRef = doc(db, designDocPath);

    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<TenantDesignConfig>;
          const merged: Partial<TenantDesignConfig> = {
            ...data,
            institutionId,
          };
          setDesign(merged);
          storage.setJSON('config/design', merged);
          storage.setJSON('config_design', merged);
          injectDesignTokensToDOM(merged, institutionId);
        } else {
          const local =
            storage.getJSON<Partial<TenantDesignConfig>>('config/design') ||
            storage.getJSON<Partial<TenantDesignConfig>>('config_design');
          if (local) {
            setDesign(local);
            injectDesignTokensToDOM(local, institutionId);
          }
        }
        setLoading(false);
      },
      (err) => {
        console.warn(`[DesignTokenProvider] Error reading /config/design for ${institutionId}:`, err);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [institutionId, storage]);

  // Canal Broadcast para sincronización instantánea entre pestañas
  useEffect(() => {
    const channel = storage.createChannel('design_tokens_sync');
    const unsub = channel.subscribe((msg: any) => {
      if (msg?.type === 'DESIGN_TOKENS_UPDATED' && msg?.design) {
        setDesign(msg.design);
        injectDesignTokensToDOM(msg.design, institutionId);
      }
    });
    return () => unsub();
  }, [storage, institutionId]);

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
