import { logoUrl } from '../assets/brand';
import { BRAND_NAME } from '../constants/brandMeta';

interface Props {
  className?: string;
  alt?: string;
  /** En fondos oscuros aplica un brillo sutil para legibilidad */
  onDark?: boolean;
  /** Sin sombra ni halo */
  plain?: boolean;
}

export function BrandLogo({ className = 'h-12', alt = BRAND_NAME, onDark = false, plain = false }: Props) {
  const shadow = plain
    ? ''
    : onDark
      ? 'drop-shadow-[0_2px_12px_rgba(46,196,182,0.45)]'
      : 'drop-shadow-md';
  return (
    <img
      src={logoUrl}
      alt={alt}
      className={`w-auto object-contain bg-transparent ${shadow} ${className}`}
    />
  );
}