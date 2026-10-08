import { useAppConfig } from '../hooks/useAppConfig';

interface Props {
  className?: string;
  alt?: string;
  /** En fondos oscuros aplica un contraste de texto blanco */
  onDark?: boolean;
  /** Sin sombra ni halo */
  plain?: boolean;
}

export function BrandLogo({ className = 'h-10', alt, onDark: _onDark = false, plain = false }: Props) {
  const { config } = useAppConfig();
  const shadow = plain
    ? ''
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
  return (
    <div className={`inline-flex items-center justify-center shrink-0 ${shadow} ${className}`}>
      <svg
        viewBox="0 0 44 44"
        className="h-full w-auto aspect-square shrink-0"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="44" height="44" rx="10" fill="#0B1F3A" />
        <rect x="17" y="9" width="10" height="26" rx="3" fill="#0284c7" />
        <rect x="9" y="17" width="26" height="10" rx="3" fill="#0284c7" />
        <circle cx="22" cy="22" r="3.5" fill="#ffffff" />
      </svg>
    </div>
  );
}