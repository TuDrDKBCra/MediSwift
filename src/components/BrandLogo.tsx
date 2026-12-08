import React, { useState, useRef, useEffect } from 'react';
import { useAppConfig } from '../hooks/useAppConfig';
import { useTenant } from '../hooks/useTenant';
import { tenantService } from '../services/tenantService';
import { clinicalInstitutionService, INSTITUTION_CHANGED_EVENT } from '../services/clinicalInstitutionService';
import { getHospitalPrintConfig } from '../types/printConfig';
import { isBackgroundDark, parseCssColorToRgb } from '../utils/contrastEngine';
import {
  isCustomHospitalLogoUrl,
  resolveBootBrandingSnapshot,
} from '../utils/bootBrandingSync';

interface Props {
  className?: string;
  alt?: string;
  /** En fondos oscuros aplica versión clara/blanca. Si no se pasa, se detecta automáticamente */
  onDark?: boolean;
  /** Color de fondo explícito (hex o rgb) para cálculo matemático de luminancia */
  bg?: string;
  /** @deprecated Zero-Box Policy: Prohibido envolver en cajas o píldoras artificiales */
  contrastPill?: boolean;
  /** Sin sombra ni halo */
  plain?: boolean;
  /** Mostrar solo el isotipo compacto (la primera letra / pico) */
  iconOnly?: boolean;
  /** Forzar siempre la marca oficial MediSwift ignorando logos de sedes/hospitales */
  forceMediSwift?: boolean;
  /** Estilos en línea opcionales */
  style?: React.CSSProperties;
}

export function BrandLogo({
  className = 'h-10',
  alt,
  onDark,
  bg,
  plain = false,
  iconOnly = false,
  forceMediSwift = false,
  style,
}: Props) {
  const { config, loading: configLoading } = useAppConfig();
  const { activeTenant } = useTenant();
  const containerRef = useRef<HTMLDivElement>(null);
  const [domIsDark, setDomIsDark] = useState<boolean | null>(null);
  const [, setBrandRev] = useState(0);

  useEffect(() => {
    const bump = () => setBrandRev((n) => n + 1);
    const unsubHydration = tenantService.subscribeHydration(bump);
    window.addEventListener('mediswift_branding_updated', bump);
    window.addEventListener('mediswift_boot_branding_synced', bump);
    window.addEventListener('mediswift_print_config_changed', bump);
    window.addEventListener(INSTITUTION_CHANGED_EVENT, bump);
    return () => {
      unsubHydration();
      window.removeEventListener('mediswift_branding_updated', bump);
      window.removeEventListener('mediswift_boot_branding_synced', bump);
      window.removeEventListener('mediswift_print_config_changed', bump);
      window.removeEventListener(INSTITUTION_CHANGED_EVENT, bump);
    };
  }, []);

  // Auto-detección dinámica de fondo en tiempo de ejecución (DOM tree search)
  useEffect(() => {
    if (typeof onDark === 'boolean' || bg) return;
    if (!containerRef.current) return;

    let el: HTMLElement | null = containerRef.current.parentElement;
    while (el && el !== document.body) {
      const computed = window.getComputedStyle(el);
      const bgCol = computed.backgroundColor;
      const parsed = parseCssColorToRgb(bgCol);
      if (parsed && !bgCol.includes('rgba(0, 0, 0, 0)') && !bgCol.includes('transparent')) {
        setDomIsDark(isBackgroundDark(bgCol));
        break;
      }
      el = el.parentElement;
    }
  }, [onDark, bg]);

  const isEffectiveDark =
    typeof onDark === 'boolean'
      ? onDark
      : bg
        ? isBackgroundDark(bg)
        : domIsDark !== null
          ? domIsDark
          : true;

  const shadow = plain ? '' : 'drop-shadow-xs';
  const tenantHydrated = tenantService.isHydrated();
  const bootSnap = resolveBootBrandingSnapshot(activeTenant.id);
  const inst = clinicalInstitutionService
    .getInstitutions()
    .find(
      (i) =>
        i.id === activeTenant.id ||
        (activeTenant.id === 'mediswift-flagship' && i.id === 'mediswift-general'),
    );
  const printCfg = getHospitalPrintConfig(activeTenant.id);

  // 1. Prioridad absoluta: logotipo personalizado de la clínica/hospital activo (Zero-Box, 0ms flash)
  const customCandidates = [
    config.hospitalLogoUrl,
    bootSnap?.isCustomLogo ? bootSnap.logoUrl : '',
    activeTenant.logoUrl,
    inst?.logoUrl,
    printCfg.logoUrl,
  ];
  const resolvedCustomLogo = !forceMediSwift
    ? customCandidates.find((u) => isCustomHospitalLogoUrl(u)) || ''
    : '';

  if (resolvedCustomLogo) {
    const logoAlt =
      alt ||
      config.hospitalDisplayName ||
      bootSnap?.displayName ||
      activeTenant.name ||
      'Logo institucional';
    return (
      <div
        ref={containerRef}
        style={style}
        className={`inline-flex items-center justify-center shrink-0 bg-transparent ${shadow} ${className}`}
      >
        <img
          src={resolvedCustomLogo}
          alt={logoAlt}
          loading="eager"
          fetchPriority="high"
          className={`h-full w-auto max-h-full max-w-full object-contain bg-transparent select-none ${
            isEffectiveDark
              ? 'brightness-110 contrast-110 drop-shadow-[0_0_1px_rgba(255,255,255,0.85)] drop-shadow-[0_0_10px_rgba(226,232,240,0.42)]'
              : ''
          }`}
        />
      </div>
    );
  }

  // 2. Guardia Anti-Flash 0ms: si el tenant o la configuración de nube siguen hidratando y NO hay snapshot confirmado,
  // jamás mostrar el logo por defecto de MediSwift mientras llega el personalizado.
  const isConfirmedNeutralFlagship =
    activeTenant.id === 'mediswift-flagship' &&
    tenantHydrated &&
    (!configLoading || Boolean(bootSnap?.hydrated));

  if (!forceMediSwift && !isConfirmedNeutralFlagship && (!tenantHydrated || configLoading)) {
    return (
      <div
        ref={containerRef}
        style={style}
        aria-hidden="true"
        className={`inline-flex items-center justify-center shrink-0 bg-transparent ${className}`}
      />
    );
  }

  // 3. Si es una sede distinta de flagship sin logotipo gráfico cargado, mostrar monograma/nombre limpio de la sede en vez de otra marca
  if (!forceMediSwift && activeTenant.id !== 'mediswift-flagship' && !activeTenant.isNeutral) {
    const clinicTitle =
      config.hospitalDisplayName || bootSnap?.displayName || activeTenant.shortName || activeTenant.name;
    if (iconOnly) {
      const initials = clinicTitle
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('');
      return (
        <div
          ref={containerRef}
          style={style}
          className={`inline-flex items-center justify-center shrink-0 bg-transparent font-extrabold tracking-tight ${
            isEffectiveDark ? 'text-white' : 'text-slate-900'
          } ${className}`}
        >
          {initials || 'HC'}
        </div>
      );
    }
    return (
      <div
        ref={containerRef}
        style={style}
        className={`inline-flex items-center shrink-0 bg-transparent font-extrabold tracking-tight ${
          isEffectiveDark ? 'text-white' : 'text-slate-900'
        } ${className}`}
      >
        <span className="truncate">{clinicTitle}</span>
      </div>
    );
  }

  // 4. Marca Maestra Oficial MediSwift (exclusivamente cuando la sesión confirmada es MediSwift Flagship sin logo personalizado)
  if (iconOnly) {
    const iconSrc = isEffectiveDark
      ? '/mediswift-app-icon-dark.png'
      : '/mediswift-app-icon.png';
    return (
      <div
        ref={containerRef}
        style={style}
        className={`inline-flex items-center justify-center shrink-0 bg-transparent ${shadow} ${className}`}
      >
        <img
          src={iconSrc}
          alt={alt || 'MediSwift'}
          className="h-full w-auto max-h-full max-w-full object-contain bg-transparent select-none"
        />
      </div>
    );
  }

  const officialLogoSrc = isEffectiveDark
    ? '/mediswift-logo-white.png'
    : '/mediswift-logo.png';

  return (
    <div
      ref={containerRef}
      style={style}
      className={`inline-flex items-center gap-2 shrink-0 bg-transparent ${shadow} ${className}`}
    >
      <img
        src={officialLogoSrc}
        alt={alt || 'MediSwift Clinical Platform'}
        className="h-full w-auto max-h-full max-w-full object-contain bg-transparent select-none"
      />
    </div>
  );
}
