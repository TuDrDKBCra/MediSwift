import React from 'react';

interface MediSwiftLogoProps {
  className?: string;
  /** Si está sobre fondo oscuro (texto y pico navy pasan a blanco) */
  onDark?: boolean;
  /** Variante compacta (solo icono monograma) o completa con texto */
  variant?: 'full' | 'icon';
  /** Altura aproximada en píxeles o CSS */
  height?: number | string;
}

export function MediSwiftLogo({
  className = '',
  onDark = false,
  variant = 'full',
  height = 24,
}: MediSwiftLogoProps) {
  // Logo oficial MediSwift (Monograma M + ediSwift con punto triangular lima)
  const primaryColor = onDark ? '#FFFFFF' : '#0B2F64';
  const limeColor = onDark ? '#8AC30E' : '#7CB342';

  if (variant === 'icon') {
    return (
      <svg
        viewBox="40 10 320 280"
        height={height}
        style={{ height, width: 'auto', display: 'inline-block' }}
        className={`shrink-0 select-none ${className}`}
        aria-label="MediSwift"
      >
        <g transform="translate(-80, -140)">
          {/* Pieza 1 (Pico / Compás Navy o Blanco) */}
          <path
            d="M130 412 L282 161 L338 258 L308 276 L282 230 L186 390 Z"
            fill={primaryColor}
          />
          {/* Pieza 2 (S Puntiaguda Verde Lima) */}
          <path
            d="M 198 296 L 242 228 L 262 268 L 282 308 L 345 258 L 434 412 L 384 412 L 322 305 L 282 367 L 224 314 Z"
            fill={limeColor}
          />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 1240 300"
      height={height}
      style={{ height, width: 'auto', display: 'inline-block' }}
      className={`shrink-0 select-none ${className}`}
      role="img"
      aria-label="MediSwift"
    >
      <title>MediSwift</title>
      {/* Monograma M Oficial */}
      <g transform="translate(-80, -140)">
        {/* Pieza 1 (Pico Navy o Blanco) */}
        <path
          d="M130 412 L282 161 L338 258 L308 276 L282 230 L186 390 Z"
          fill={primaryColor}
        />
        {/* Pieza 2 (S Verde Lima) */}
        <path
          d="M 198 296 L 242 228 L 262 268 L 282 308 L 345 258 L 434 412 L 384 412 L 322 305 L 282 367 L 224 314 Z"
          fill={limeColor}
        />
      </g>
      {/* Wordmark ediSwift (completa MediSwift junto a la M) */}
      <text
        x="375"
        y="245"
        fontFamily="Outfit, 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"
        fontSize="195"
        fontWeight="800"
        fill={primaryColor}
        letterSpacing="-6"
      >
        ediSwift
      </text>
      {/* Punto triangular lima oficial sobre la primera i */}
      <polygon points="562,70 584,116 540,116" fill={limeColor} />
    </svg>
  );
}

export default MediSwiftLogo;
