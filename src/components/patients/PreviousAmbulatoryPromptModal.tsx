import type { Patient, Theme } from '../../types';
import { UserCheck, BookmarkCheck, Users, X } from 'lucide-react';

interface PreviousAmbulatoryPromptModalProps {
  open: boolean;
  patient: Patient | null;
  theme: Theme;
  onDischargeAndContinue: () => void;
  onKeepSavedAndContinue: () => void;
  onCancel: () => void;
}

export function PreviousAmbulatoryPromptModal({
  open,
  patient,
  theme,
  onDischargeAndContinue,
  onKeepSavedAndContinue,
  onCancel,
}: PreviousAmbulatoryPromptModalProps) {
  if (!open || !patient) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prev-amb-modal-title"
      onClick={onCancel}
    >
      <div
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${theme.panel} ${theme.border}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${theme.border}`}>
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300">
              <Users className="w-5 h-5" strokeWidth={1.75} />
            </span>
            <h2 id="prev-amb-modal-title" className={`text-base font-semibold truncate ${theme.text}`}>
              Paciente ambulatorio activo
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar aviso"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent hover:border-slate-300 dark:hover:border-slate-600 transition cursor-pointer ${theme.muted}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <p className={`text-sm leading-relaxed ${theme.muted}`}>
            Antes de iniciar el registro de un nuevo paciente, tienes activo el expediente ambulatorio de{' '}
            <strong className={theme.text}>{patient.nombre}</strong>. ¿Ya se retiró o prefieres dejarlo guardado?
          </p>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onDischargeAndContinue}
              className="his-btn-primary w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              <span>Ya se retiró — Dar de Alta y continuar</span>
            </button>

            <button
              type="button"
              onClick={onKeepSavedAndContinue}
              className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${theme.border} ${theme.text}`}
            >
              <BookmarkCheck className="w-4 h-4 shrink-0" />
              <span>Sigue en unidad — Dejar guardado y continuar</span>
            </button>

            <button
              type="button"
              onClick={onCancel}
              className={`w-full min-h-[38px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${theme.muted}`}
            >
              <span>Cancelar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
