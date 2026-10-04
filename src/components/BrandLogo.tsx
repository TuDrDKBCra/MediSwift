import { useAppConfig } from '../hooks/useAppConfig';
import { BRAND_NAME } from '../constants/brandMeta';

interface Props {
  className?: string;
  alt?: string;
  /** En fondos oscuros aplica un brillo sutil y contraste de texto blanco */
  onDark?: boolean;
  /** Sin sombra ni halo */
  plain?: boolean;
}

export function BrandLogo({ className = 'h-12', alt = BRAND_NAME, onDark = false, plain = false }: Props) {
  const { config } = useAppConfig();
  const shadow = plain
    ? ''
    : onDark
      ? 'drop-shadow-[0_2px_12px_rgba(46,196,182,0.45)]'
      : 'drop-shadow-md';

  // Si el hospital tiene un logotipo personalizado configurado, mostrarlo directamente
  if (config.hospitalLogoUrl) {
    return (
      <img
        src={config.hospitalLogoUrl}
        alt={alt || config.hospitalDisplayName || BRAND_NAME}
        className={`w-auto object-contain bg-transparent ${shadow} ${className}`}
      />
    );
  }

  // Logotipo institucional vectorial de alta definición (Médica de la Ciudad)
  const textColor = onDark ? '#FFFFFF' : '#122A4C';
  const taglineColor = onDark ? '#2EC4B6' : '#008E9B';

  return (
    <svg
      viewBox="0 0 540 160"
      className={`w-auto object-contain select-none ${shadow} ${className}`}
      role="img"
      aria-label={alt || config.hospitalDisplayName || BRAND_NAME}
    >
      <title>{config.hospitalDisplayName || BRAND_NAME}</title>
      <defs>
        <linearGradient id="brandMcCrossGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C5DD00" />
          <stop offset="100%" stopColor="#A5C700" />
        </linearGradient>
        <linearGradient id="brandMcGreenLeaf" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38B342" />
          <stop offset="100%" stopColor="#24872C" />
        </linearGradient>
        <linearGradient id="brandMcTealLeaf" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#008E9B" />
          <stop offset="100%" stopColor="#006A76" />
        </linearGradient>
      </defs>

      {/* Emblema: Cruz Griega + Hojas Orgánicas */}
      <g id="brand-emblem">
        {/* 1. Hoja Derecha Azul / Teal (Al fondo, detrás de la cruz) */}
        <path
          d="M 88 144 C 120 144 148 126 164 96 C 168 88 170 76 166 68 C 163 62 154 64 142 67 C 122 71 106 94 90 134 Z"
          fill="url(#brandMcTealLeaf)"
        />

        {/* 2. Cruz Central Gruesa (Enfrente de la hoja azul, detrás de la hoja verde) */}
        <g fill="url(#brandMcCrossGrad)">
          {/* Brazo Vertical */}
          <rect x="62" y="20" width="52" height="114" rx="4" />
          {/* Brazo Horizontal */}
          <rect x="32" y="51" width="112" height="52" rx="4" />
        </g>

        {/* 3. Hoja Izquierda Verde (Al frente, cubriendo el brazo izquierdo y base de la cruz) */}
        <path
          d="M 92 144 C 54 144 20 120 12 82 C 9 66 22 66 42 68 C 66 70 82 98 92 144 Z"
          fill="url(#brandMcGreenLeaf)"
        />
      </g>

      {/* Tipografía Nítida Oficial */}
      <g id="brand-typography">
        <text
          x="185"
          y="62"
          fontFamily="'Plus Jakarta Sans', Montserrat, 'Segoe UI', system-ui, sans-serif"
          fontWeight="800"
          fontSize="46"
          letterSpacing="-0.5"
          fill={textColor}
        >
          MÉDICA DE
        </text>
        <text
          x="185"
          y="114"
          fontFamily="'Plus Jakarta Sans', Montserrat, 'Segoe UI', system-ui, sans-serif"
          fontWeight="900"
          fontSize="54"
          letterSpacing="-1"
          fill={textColor}
        >
          LA CIUDAD<tspan fontSize="24" fontWeight="700" dy="-22">®</tspan>
        </text>
        <text
          x="188"
          y="144"
          fontFamily="'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"
          fontWeight="700"
          fontSize="18"
          letterSpacing="5"
          fill={taglineColor}
        >
          CUIDAMOS LA VIDA
        </text>
      </g>
    </svg>
  );
}