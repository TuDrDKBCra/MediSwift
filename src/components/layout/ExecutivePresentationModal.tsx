import type { Theme } from '../../types';
import { X, Download, ExternalLink, Monitor, FileText } from '../../constants/icons';

interface Props {
  isOpen: boolean;
  theme: Theme;
  onClose: () => void;
}

export function ExecutivePresentationModal({ isOpen, theme, onClose }: Props) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="presentation-modal-title"
    >
      <div className={`w-full max-w-5xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${theme.panel}`}>
        {/* Header del Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-mdc-blue/10 text-mdc-blue dark:text-teal-400">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h2 id="presentation-modal-title" className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Presentación Ejecutiva Institucional — Medi-Swift HIS v2.0
              </h2>
              <p className={`text-xs ${theme.muted}`}>
                Material institucional de 12 diapositivas para Dirección General, Jefaturas y Administración
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/docs/Presentacion_Ejecutiva_MediSwift_Hospital.pptx"
              download
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition"
              title="Descargar archivo PowerPoint compatible con Microsoft PowerPoint y Google Slides"
            >
              <Download className="w-4 h-4" />
              <span>Descargar .PPTX</span>
            </a>
            <a
              href="/docs/presentacion-mediswift.html"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-600 transition"
              title="Abrir en pantalla completa para proyectar"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Proyectar Pantalla Completa</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Cerrar ventana"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Visor interactivo embebido */}
        <div className="flex-1 min-h-[500px] bg-slate-950 relative">
          <iframe
            src="/docs/presentacion-mediswift.html"
            title="Presentación Ejecutiva Medi-Swift"
            className="w-full h-full border-0"
          />
        </div>

        {/* Footer informativo */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between text-xs gap-3">
          <span className={`flex items-center gap-2 ${theme.muted}`}>
            <FileText className="w-4 h-4 text-teal-600" />
            Formato homologado compatible con Microsoft Office PowerPoint, Google Slides y Apple Keynote.
          </span>
          <span className="font-bold text-slate-700 dark:text-slate-300">
            Hospital Médica de la Ciudad Mexicali · Av. Madero #714
          </span>
        </div>
      </div>
    </div>
  );
}
