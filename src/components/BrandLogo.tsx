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
        <image href="data:image/png;base64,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" x="15" y="15" width="145" height="125" />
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