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
        {/* Hoja Izquierda Verde */}
        <path
          d="M 88 148 C 50 148 14 116 10 74 C 7 60 22 65 48 68 C 68 70 82 104 88 148 Z"
          fill="url(#brandMcGreenLeaf)"
        />
        {/* Hoja Derecha Teal */}
        <path
          d="M 88 148 C 126 148 162 116 166 74 C 169 60 154 65 128 68 C 108 70 94 104 88 148 Z"
          fill="url(#brandMcTealLeaf)"
        />
        {/* Cruz Central Dorada */}
        <g fill="url(#brandMcCrossGrad)">
          <rect x="68" y="24" width="40" height="106" rx="3" />
          <rect x="35" y="57" width="106" height="40" rx="3" />
        </g>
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