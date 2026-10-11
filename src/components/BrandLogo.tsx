import { useAppConfig } from '../hooks/useAppConfig';
import { tenantService } from '../services/tenantService';

interface Props {
  className?: string;
  alt?: string;
  /** En fondos oscuros aplica un contraste de texto blanco o halo */
  onDark?: boolean;
  /** Envuelve en píldora de contraste blanca para logos con letras oscuras */
  contrastPill?: boolean;
  /** Sin sombra ni halo */
  plain?: boolean;
  /** Mostrar solo el isotipo compacto (la primera letra / pico) */
  iconOnly?: boolean;
}

export function BrandLogo({
  className = 'h-10',
  alt,
  onDark = false,
  contrastPill = false,
  plain = false,
  iconOnly = false,
}: Props) {
  const { config } = useAppConfig();
  const activeTenant = tenantService.getActiveTenant();

  const shadow = plain ? '' : 'drop-shadow-xs';

  // Si se solicita solo el icono compacto (monograma)
  if (iconOnly) {
    return (
      <img
        src="/icons/icon-192.png"
        alt="MediSwift Icon"
        className={`w-auto object-contain bg-transparent ${shadow} ${className}`}
      />
    );
  }

  // 1. Logotipo personalizado del hospital o inquilino
  const logoToRender = config.hospitalLogoUrl || activeTenant.logoUrl;
  const isCustomLogo = Boolean(logoToRender && logoToRender !== '/logo-mediswift.png');
  const logoSrc = isCustomLogo ? logoToRender : '/mediswift-logo.png';
  const logoAlt = alt || (isCustomLogo ? (config.hospitalDisplayName || activeTenant.name) : 'MediSwift Clinical Platform');

  // Si se solicita píldora de contraste para fondos oscuros
  if (contrastPill || (onDark && !plain)) {
    return (
      <div
        className={`inline-flex items-center justify-center bg-white/95 px-2 py-0.5 rounded-lg shadow-xs ring-1 ring-white/20 shrink-0 ${className}`}
      >
        <img
          src={logoSrc}
          alt={logoAlt}
          className="h-full w-auto max-h-full object-contain"
        />
      </div>
    );
  }

  if (isCustomLogo) {
    return (
      <img
        src={logoSrc}
        alt={logoAlt}
        className={`w-auto object-contain bg-transparent ${shadow} ${
          onDark ? 'brightness-110 drop-shadow-[0_2px_8px_rgba(255,255,255,0.15)]' : ''
        } ${className}`}
      />
    );
  }

  // 2. Marca Neutra Oficial MediSwift (Flagship de la plataforma)
  return (
    <div className={`inline-flex items-center gap-2 shrink-0 ${shadow} ${className}`}>
      <img
        src="/mediswift-logo.png"
        alt={logoAlt}
        className={`h-full w-auto object-contain ${
          onDark
            ? 'brightness-125 filter drop-shadow-[0_0_12px_rgba(45,212,191,0.35)]'
            : ''
        }`}
      />
    </div>
  );
}