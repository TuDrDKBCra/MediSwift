interface MediSwiftLogoProps {
  className?: string;
  /** Si está sobre fondo oscuro (texto y pico navy pasan a blanco) */
  onDark?: boolean;
  /** Variante compacta (solo icono) o completa con texto */
  variant?: 'full' | 'icon';
  /** Altura aproximada */
  height?: number | string;
}

export function MediSwiftLogo({
  className = '',
  onDark = false,
  variant = 'full',
  height = 24,
}: MediSwiftLogoProps) {
  const primaryColor = onDark ? '#FFFFFF' : '#0B2F64';
  const limeColor = '#7CB342';

  if (variant === 'icon') {
    return (
      <svg
        viewBox="100 130 360 300"
        height={height}
        style={{ height, width: 'auto', display: 'inline-block' }}
        className={`shrink-0 ${className}`}
        aria-label="MediSwift"
      >
        {/* Pieza 1 (Superior / Compás) */}
        <path
          d="M130 412 L282 161 L338 258 L308 276 L282 230 L186 390 Z"
          fill={primaryColor}
        />
        {/* Pieza 2 (Inferior / Zigzag S Puntiaguda) */}
        <path
          d="M 198 296 L 242 228 L 262 268 L 282 308 L 345 258 L 434 412 L 384 412 L 322 305 L 282 367 L 224 314 Z"
          fill={limeColor}
        />
      </svg>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 select-none ${className}`}
      style={{ height }}
    >
      <svg
        viewBox="100 130 360 300"
        height={height}
        style={{ height: '100%', width: 'auto' }}
        className="shrink-0"
        aria-hidden="true"
      >
        <path
          d="M130 412 L282 161 L338 258 L308 276 L282 230 L186 390 Z"
          fill={primaryColor}
        />
        <path
          d="M 198 296 L 242 228 L 262 268 L 282 308 L 345 258 L 434 412 L 384 412 L 322 305 L 282 367 L 224 314 Z"
          fill={limeColor}
        />
      </svg>
      <span
        className="font-bold tracking-tight leading-none"
        style={{
          color: primaryColor,
          fontFamily: 'Outfit, "Segoe UI", system-ui, sans-serif',
          fontSize: typeof height === 'number' ? `${height * 0.72}px` : '1em',
        }}
      >
        ed<span className="relative inline-block">
          <span
            className="absolute"
            style={{
              top: '-0.28em',
              left: '0.04em',
              width: 0,
              height: 0,
              borderLeft: '0.2em solid transparent',
              borderRight: '0.2em solid transparent',
              borderBottom: `0.32em solid ${limeColor}`,
            }}
          />
          i
        </span>Swift
      </span>
    </div>
  );
}
