import React, { useState, useEffect, useRef } from 'react';
import { AlertCircle, X, Save, ArrowLeft, Trash2 } from 'lucide-react';
import type { Theme } from '../../types';

interface DraftExitModalProps {
  isOpen: boolean;
  formatLabel: string;
  theme: Theme;
  onContinueEditing: () => void;
  onSaveDraftAndExit: () => void;
  onDiscardDraftAndExit: () => void;
}

/**
 * Modal Recordatorio con Botón Estratégico "Descartar borrador" (§1.2)
 * Incorpora protección de doble clic inline de 4 segundos antes de purgar el borrador.
 */
export const DraftExitModal: React.FC<DraftExitModalProps> = ({
  isOpen,
  formatLabel,
  theme,
  onContinueEditing,
  onSaveDraftAndExit,
  onDiscardDraftAndExit,
}) => {
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const discardTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setConfirmingDiscard(false);
      if (discardTimerRef.current) window.clearTimeout(discardTimerRef.current);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDiscardClick = () => {
    if (!confirmingDiscard) {
      setConfirmingDiscard(true);
      if (discardTimerRef.current) window.clearTimeout(discardTimerRef.current);
      discardTimerRef.current = window.setTimeout(() => {
        setConfirmingDiscard(false);
      }, 4000); // 4 segundos de protección inline
    } else {
      if (discardTimerRef.current) window.clearTimeout(discardTimerRef.current);
      setConfirmingDiscard(false);
      onDiscardDraftAndExit();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft_modal_title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn"
    >
      <div
        className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-6 ${theme.panel} ${theme.border || 'border-slate-700'}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 id="draft_modal_title" className={`text-base font-bold ${theme.text}`}>
                Cambios sin guardar
              </h3>
              <p className={`text-xs mt-0.5 ${theme.muted}`}>
                Hay cambios pendientes en el documento
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onContinueEditing}
            aria-label="Cerrar aviso y seguir editando"
            className="p-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-sm text-slate-700 dark:text-slate-300">
          Hay cambios sin guardar en <strong className="text-slate-900 dark:text-white font-semibold">{formatLabel}</strong>. Se guardará un borrador automático para que no pierdas tu avance si sales ahora.
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/80">
          {/* Acción de descarte (esquina inferior izquierda) con protección inline */}
          <div>
            <button
              type="button"
              onClick={handleDiscardClick}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer ${
                confirmingDiscard
                  ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-500/60 ring-2 ring-rose-500/30 animate-pulse'
                  : 'bg-transparent text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-300 border-transparent hover:border-rose-300 dark:hover:border-rose-700'
              }`}
              title={confirmingDiscard ? 'Pulsa de nuevo para confirmar eliminación permanente' : 'Descartar cambios y eliminar borrador'}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{confirmingDiscard ? '¿Confirmar descarte?' : 'Descartar borrador'}</span>
            </button>
          </div>

          {/* Acciones habituales (derecha) */}
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={onContinueEditing}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 inline mr-1" />
              Seguir editando
            </button>
            <button
              type="button"
              onClick={onSaveDraftAndExit}
              className="his-btn-primary px-4 py-2 text-xs font-semibold rounded-lg shadow-md flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              Guardar borrador y salir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
