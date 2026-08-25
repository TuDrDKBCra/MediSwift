import { useState } from 'react';
import type { Theme } from '../../types';
import { X, Download, ExternalLink, Monitor, FileText, BookOpen, Zap } from '../../constants/icons';

interface Props {
  isOpen: boolean;
  theme: Theme;
  onClose: () => void;
  initialTab?: 'mediswift' | 'acheswift' | 'tutorial';
}

export function ExecutivePresentationModal({ isOpen, theme, onClose, initialTab = 'mediswift' }: Props) {
  const [activeTab, setActiveTab] = useState<'mediswift' | 'acheswift' | 'tutorial'>(initialTab);

  if (!isOpen) return null;

  const currentUrl =
    activeTab === 'mediswift'
      ? '/docs/presentacion-mediswift.html'
      : activeTab === 'acheswift'
      ? '/docs/presentacion-acheswift.html'
      : '/docs/tutorial-mediswift.html';

  const currentTitle =
    activeTab === 'mediswift'
      ? 'Presentación Ejecutiva Institucional — Medi-Swift HIS v2.5'
      : activeTab === 'acheswift'
      ? 'Presentación Técnica & NOM-004 — Ache-Swift EMR v2.5'
      : 'Tutorial Interactivo en Diapositivas — Medi-Swift & Ache-Swift';

  const currentSubtitle =
    activeTab === 'mediswift'
      ? '14 diapositivas para Dirección General, Jefaturas, Modelo Comercial & ROI'
      : activeTab === 'acheswift'
      ? '10 diapositivas de historia clínica, CIE-10/11 y puente de sincronización'
      : '12 pasos interactivos para recepción, médicos, farmacia y aseguradoras';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="presentation-modal-title"
    >
      <div className={`w-full max-w-6xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[94vh] ${theme.panel}`}>
        {/* Header del Modal */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/90 gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h2 id="presentation-modal-title" className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                {currentTitle}
              </h2>
              <p className={`text-xs ${theme.muted}`}>
                {currentSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Pestañas selectoras */}
            <div className="flex items-center bg-slate-200/70 dark:bg-slate-800 p-1 rounded-2xl gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('mediswift')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'mediswift'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Medi-Swift</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('acheswift')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'acheswift'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Ache-Swift</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tutorial')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'tutorial'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Tutorial</span>
              </button>
            </div>

            <a
              href="/docs/Presentacion_Ejecutiva_MediSwift_Hospital.pptx"
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition"
              title="Descargar archivo PowerPoint"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">.PPTX</span>
            </a>
            <a
              href={currentUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-600 transition"
              title="Abrir en pantalla completa para proyectar"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pantalla Completa</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Cerrar ventana"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Visor interactivo embebido */}
        <div className="flex-1 min-h-[540px] bg-slate-950 relative">
          <iframe
            key={activeTab}
            src={currentUrl}
            title={currentTitle}
            className="w-full h-full border-0"
          />
        </div>

        {/* Footer informativo */}
        <div className="px-4 sm:px-6 py-2.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between text-xs gap-2">
          <span className={`flex items-center gap-2 ${theme.muted}`}>
            <FileText className="w-4 h-4 text-teal-600" />
            Material institucional compatible con Microsoft PowerPoint, Google Slides, tablets y navegadores modernos.
          </span>
          <span className="font-bold text-slate-700 dark:text-slate-300">
            Medi-Swift HIS & Ache-Swift EMR Suite · Google Material 3
          </span>
        </div>
      </div>
    </div>
  );
}
