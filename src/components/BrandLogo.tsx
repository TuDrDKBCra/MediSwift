import React, { useState, useRef, useEffect } from 'react';
import { useAppConfig } from '../hooks/useAppConfig';
import { tenantService } from '../services/tenantService';
import { isBackgroundDark, parseCssColorToRgb } from '../utils/contrastEngine';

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
  style,
}: Props) {
  const { config } = useAppConfig();
  const activeTenant = tenantService.getActiveTenant();
  const containerRef = useRef<HTMLDivElement>(null);
  const [domIsDark, setDomIsDark] = useState<boolean | null>(null);

  // Auto-detección dinámica de fondo en tiempo de ejecución (DOM tree search)
  useEffect(() => {
    if (typeof onDark === 'boolean' || bg) return;
    if (!containerRef.current) return;

    let el: HTMLElement | null = containerRef.current.parentElement;
    while (el && el !== document.body) {
      const computed = window.getComputedStyle(el);
      const bgCol = computed.backgroundColor;
      const parsed = parseCssColorToRgb(bgCol);
      // Validar que no sea completamente transparente
      if (parsed && !bgCol.includes('rgba(0, 0, 0, 0)') && !bgCol.includes('transparent')) {
        setDomIsDark(isBackgroundDark(bgCol));
        break;
      }
      el = el.parentElement;
    }
  }, [onDark, bg]);

  // Resolución de fondo efectivo
  const isEffectiveDark =
    typeof onDark === 'boolean'
      ? onDark
      : bg
        ? isBackgroundDark(bg)
        : domIsDark !== null
          ? domIsDark
          : true; // Default seguro a fondo oscuro en el shell de MediSwift

  const shadow = plain ? '' : 'drop-shadow-xs';

  // Si se solicita solo el icono compacto (monograma 2B: primera letra M)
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
          className="h-full w-auto max-h-full object-contain bg-transparent select-none"
        />
      </div>
    );
  }

  // 1. Logotipo personalizado de la franquicia/hospital si existe
  const customLogoUrl = config.hospitalLogoUrl || activeTenant.logoUrl;
  const isCustomLogo = Boolean(
    customLogoUrl &&
      customLogoUrl !== '/logo-mediswift.png' &&
      customLogoUrl !== '/mediswift-logo.png' &&
      !customLogoUrl.includes('mediswift-logo')
  );

  if (isCustomLogo) {
    const isMedicaCiudad = Boolean(customLogoUrl?.includes('medicaciudad') || activeTenant.id === 'medicaciudad');
    const effectiveLogoUrl = isMedicaCiudad
      ? (isEffectiveDark ? '/assets/logo-medicaciudad-dark.svg' : '/assets/logo-medicaciudad.svg')
      : (customLogoUrl || '/logo-mediswift.png');

    const logoAlt = alt || config.hospitalDisplayName || activeTenant.name;
    return (
      <div
        ref={containerRef}
        style={style}
        className={`inline-flex items-center shrink-0 ${shadow} ${className}`}
      >
        <img
          src={effectiveLogoUrl}
          alt={logoAlt}
          className={`h-full w-auto max-h-full object-contain bg-transparent ${
            isEffectiveDark ? 'drop-shadow-[0_2px_8px_rgba(255,255,255,0.12)]' : ''
          }`}
        />
      </div>
    );
  }

  // 2. Marca Maestra Oficial MediSwift (1B: Geometría Original Navy/Blanco + Verde Lima #8AC30E, 100% transparente)
  const officialLogoSrc = isEffectiveDark
    ? '/mediswift-logo-white.png'
    : '/mediswift-logo.png';

  const logoAlt = alt || 'MediSwift Clinical Platform';

  return (
    <div
      ref={containerRef}
      style={style}
      className={`inline-flex items-center gap-2 shrink-0 bg-transparent ${shadow} ${className}`}
    >
      <img
        src={officialLogoSrc}
        alt={logoAlt}
        className="h-full w-auto max-h-full object-contain select-none transition-opacity duration-200"
      />
    </div>
  );
}