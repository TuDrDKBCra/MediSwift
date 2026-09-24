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
  // Logo oficial MediSwift (A + M). Verde oscuro en fondo claro para >=3:1; verde original en fondo oscuro.
  const primaryColor = onDark ? '#FFFFFF' : '#122A4C';
  const limeColor = onDark ? '#8AC30E' : '#6F9E0B';

  if (variant === 'icon') {
    return (
      <svg
        viewBox="321.959 556.958 238.434 277.039"
        height={height}
        style={{ height, width: 'auto', display: 'inline-block' }}
        className={`shrink-0 ${className}`}
        aria-label="MediSwift"
      >
        {/* A (azul) */}
        <path
          d="M366.82583,790.01305l43.81738,-100.70011l30.39088,-69.84362l27.53403,61.43559l15.87727,-23.80344l-43.4113,-100.14334l-119.07509,276.00035z"
          fill={primaryColor}
        />
        {/* M (verde) */}
        <path
          d="M484.34651,718.39073l32.646,75.12122l43.40083,40.48518l-71.2954,-166.09406l-48.06385,72.84226l-25.04519,-39.65088l-11.49552,26.75281l36.54071,57.40505z"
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
        viewBox="321.959 556.958 238.434 277.039"
        height={height}
        style={{ height: '100%', width: 'auto' }}
        className="shrink-0"
        aria-hidden="true"
      >
        <path
          d="M366.82583,790.01305l43.81738,-100.70011l30.39088,-69.84362l27.53403,61.43559l15.87727,-23.80344l-43.4113,-100.14334l-119.07509,276.00035z"
          fill={primaryColor}
        />
        <path
          d="M484.34651,718.39073l32.646,75.12122l43.40083,40.48518l-71.2954,-166.09406l-48.06385,72.84226l-25.04519,-39.65088l-11.49552,26.75281l36.54071,57.40505z"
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
