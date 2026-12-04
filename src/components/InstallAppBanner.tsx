import { Download, Share2, X } from '../constants/icons';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { useTenant } from '../hooks/useTenant';
import { useAppConfig } from '../hooks/useAppConfig';

export function InstallAppBanner() {
  const { canInstall, install, dismiss, isIos, showHint } = usePwaInstall();
  const { activeTenant } = useTenant();
  const { config } = useAppConfig();

  if (!showHint) return null;

  const appLabel =
    (activeTenant.isNeutral
      ? activeTenant.shortName || activeTenant.name
      : config.hospitalDisplayName || activeTenant.shortName || activeTenant.name) || 'esta aplicación';

  return (
    <div
      className="px-3 py-2 bg-mdc-teal text-mdc-navy text-sm font-semibold flex items-center gap-2 justify-between"
      role="status"
    >
      <p className="flex items-center gap-2 min-w-0">
        {isIos && !canInstall ? (
          <Share2 className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden />
        ) : (
          <Download className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden />
        )}
        <span className="leading-snug">
          {canInstall
            ? `Instale ${appLabel} como Web App en este dispositivo — se abre en su propia ventana e icono exclusivo.`
            : `En Safari: Compartir > Agregar a pantalla de inicio para instalar ${appLabel}.`}
        </span>
      </p>
      <div className="flex items-center gap-1 shrink-0">
        {canInstall && (
          <button
            type="button"
            onClick={() => void install()}
            className="px-3 py-1.5 rounded-lg bg-mdc-navy text-white text-xs font-bold min-h-[36px] cursor-pointer"
          >
            Descargar Web App
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          className="p-2 rounded-lg min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
          aria-label="Cerrar aviso de instalación"
        >
          <X className="w-4 h-4" strokeWidth={2} aria-hidden />
        </button>
      </div>
    </div>
  );
}
