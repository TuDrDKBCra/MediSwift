import React from 'react';
import { BrandLogo } from './BrandLogo';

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
 * Muestra siempre la marca maestra MediSwift sin personalización de sede hospitalaria.
 */
export function MediSwiftLogo({
  className = '',
  onDark = true,
  variant = 'full',
  height = 24,
  alt = 'MediSwift Clinical Platform',
  style,
}: MediSwiftLogoProps) {
  const computedStyle: React.CSSProperties = {
    ...(typeof height === 'number' ? { height: `${height}px` } : height ? { height } : {}),
    ...style,
  };

  return (
    <BrandLogo
      forceMediSwift
      className={className}
      onDark={onDark}
      iconOnly={variant === 'icon'}
      plain
      alt={alt}
      style={computedStyle}
    />
  );
}

export default MediSwiftLogo;

