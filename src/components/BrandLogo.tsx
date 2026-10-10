import { useAppConfig } from '../hooks/useAppConfig';
import { tenantService } from '../services/tenantService';

interface Props {
  className?: string;
  alt?: string;
  /** En fondos oscuros aplica un contraste de texto blanco o halo */
  onDark?: boolean;
  /** Sin sombra ni halo */
  plain?: boolean;
  /** Mostrar solo el isotipo compacto (la primera letra / pico) */
  iconOnly?: boolean;
}

export function BrandLogo({
  className = 'h-10',
  alt,
  onDark = false,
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
  if (logoToRender && logoToRender !== '/logo-mediswift.png') {
    return (
      <img
        src={logoToRender}
        alt={alt || config.hospitalDisplayName || activeTenant.name}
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
        alt={alt || 'MediSwift Clinical Platform'}
        className={`h-full w-auto object-contain ${
          onDark
            ? 'brightness-125 filter drop-shadow-[0_0_12px_rgba(45,212,191,0.35)]'
            : ''
        }`}
      />
    </div>
  );
}