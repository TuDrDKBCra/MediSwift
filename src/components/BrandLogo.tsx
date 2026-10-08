import { useAppConfig } from '../hooks/useAppConfig';

interface Props {
  className?: string;
  alt?: string;
  /** En fondos oscuros aplica un contraste de texto blanco */
  onDark?: boolean;
  /** Sin sombra ni halo */
  plain?: boolean;
}

export function BrandLogo({ className = 'h-10', alt, onDark = false, plain = false }: Props) {
  const { config } = useAppConfig();
  const shadow = plain
    ? ''
    : onDark
      ? 'drop-shadow-[0_2px_10px_rgba(3,105,161,0.3)]'
      : 'drop-shadow-xs';

  // Si el administrador configuró un logotipo personalizado para la clínica o cliente, usarlo
  if (config.hospitalLogoUrl) {
    return (
      <img
        src={config.hospitalLogoUrl}
        alt={alt || config.hospitalDisplayName || 'Logotipo Institucional'}
        className={`w-auto object-contain bg-transparent ${shadow} ${className}`}
      />
    );
  }

  // Emblema clínico universal neutral cuando aún no se ha subido logotipo
  const displayName = config.hospitalDisplayName?.trim() || 'HOSPITAL';
  const tagline = config.hospitalTagline?.trim() || 'SISTEMA CLÍNICO HIS';

  const textColor = onDark ? '#F8FAFC' : '#0B1F3A';
  const tagColor = onDark ? '#94A3B8' : '#475569';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${shadow} ${className}`}>
      {/* Símbolo Clínico Vectorial Universal */}
      <svg
        viewBox="0 0 44 44"
        className="h-full w-auto shrink-0 aspect-square"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="44" height="44" rx="10" fill="#0B1F3A" />
        <rect x="17" y="9" width="10" height="26" rx="3" fill="#0284c7" />
        <rect x="9" y="17" width="26" height="10" rx="3" fill="#0284c7" />
        <circle cx="22" cy="22" r="3.5" fill="#ffffff" />
      </svg>
      <div className="flex flex-col justify-center leading-tight">
        <span
          className="font-black tracking-tight text-xs sm:text-sm uppercase"
          style={{ color: textColor }}
        >
          {displayName}
        </span>
        <span
          className="font-bold tracking-wider text-[8px] sm:text-[9px] uppercase"
          style={{ color: tagColor }}
        >
          {tagline}
        </span>
      </div>
    </div>
  );
}