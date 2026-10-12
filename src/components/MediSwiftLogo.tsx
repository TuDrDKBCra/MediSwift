import React from 'react';
import { BrandLogo } from './BrandLogo';

interface MediSwiftLogoProps {
  className?: string;
  /** Si está sobre fondo oscuro (texto pasa a blanco y chevron rubí vibrante) */
  onDark?: boolean;
  /** Variante compacta (solo icono monograma) o completa con texto */
  variant?: 'full' | 'icon';
  /** Altura aproximada en píxeles o CSS */
  height?: number | string;
}

export function MediSwiftLogo({
  className = '',
  onDark,
  variant = 'full',
  height = 24,
}: MediSwiftLogoProps) {
  return (
    <BrandLogo
      className={className}
      onDark={onDark}
      iconOnly={variant === 'icon'}
      plain
      style={typeof height === 'number' ? { height: `${height}px` } : { height }}
    />
  );
}

export default MediSwiftLogo;
