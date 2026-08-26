import { Download, Share2, X } from '../constants/icons';
import { usePwaInstall } from '../hooks/usePwaInstall';

export function InstallAppBanner() {
  const { canInstall, install, dismiss, isIos, showHint } = usePwaInstall();

  if (!showHint) return null;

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
            ? 'Instale MediSwift en este dispositivo — se abre como app, sin barra del navegador.'
            : 'En Safari: Compartir → Agregar a pantalla de inicio.'}
        </span>
      </p>
      <div className="flex items-center gap-1 shrink-0">
        {canInstall && (
          <button
            type="button"
            onClick={() => void install()}
            className="px-3 py-1.5 rounded-lg bg-mdc-navy text-white text-xs font-bold min-h-[36px]"
          >
            Instalar
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          className="p-2 rounded-lg min-h-[36px] min-w-[36px] flex items-center justify-center"
          aria-label="Cerrar aviso de instalación"
        >
          <X className="w-4 h-4" strokeWidth={2} aria-hidden />
        </button>
      </div>
    </div>
  );
}
