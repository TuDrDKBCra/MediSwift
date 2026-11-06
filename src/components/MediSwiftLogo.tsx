import React from 'react';

interface MediSwiftLogoProps {
  className?: string;
  /** Si está sobre fondo oscuro (texto pasa a blanco y chevron lima vibrante) */
  onDark?: boolean;
  /** Variante compacta (solo icono monograma) o completa con texto */
  variant?: 'full' | 'icon';
  /** Altura aproximada en píxeles o CSS */
  height?: number | string;
  /** Texto alternativo para accesibilidad */
  alt?: string;
  /** Estilos en línea opcionales */
  style?: React.CSSProperties;
}

/**
 * Logotipo Oficial Inmutable de MediSwift Clinical Platform.
 * Siempre muestra la marca maestra MediSwift con sus letras completas
 * (o monograma si variant='icon'), blindado contra personalizaciones de sedes hospitalarias
 * para preservar la identidad y autoría de la plataforma médica.
 */
export function MediSwiftLogo({
  className = '',
  onDark = true,
  variant = 'full',
  height = 24,
  alt = 'MediSwift Clinical Platform',
  style,
}: MediSwiftLogoProps) {
  const isDark = onDark ?? true;

  // Logotipo oficial con letras completas (Zero-Box Policy, 100% transparente)
  const logoSrc =
    variant === 'icon'
      ? isDark
        ? '/mediswift-app-icon-dark.png'
        : '/mediswift-app-icon.png'
      : isDark
        ? '/mediswift-logo-white.png'
        : '/mediswift-logo.png';

  const computedStyle: React.CSSProperties = {
    ...(typeof height === 'number' ? { height: `${height}px` } : height ? { height } : {}),
    ...style,
  };

  return (
    <div
      style={computedStyle}
      className={`inline-flex items-center justify-center shrink-0 bg-transparent select-none ${className}`}
    >
      <img
        src={logoSrc}
        alt={alt}
        className="h-full w-auto max-h-full object-contain bg-transparent select-none transition-opacity duration-200"
      />
    </div>
  );
}

export default MediSwiftLogo;

