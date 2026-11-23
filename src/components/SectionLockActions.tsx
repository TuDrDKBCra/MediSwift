import type { ReactNode } from 'react';
import { Lock, Pencil } from '../constants/icons';

interface Props {
  isLocked: boolean;
  canEdit: boolean;
  editing: boolean;
  onEdit: () => void;
  onCancel?: () => void;
  onSave?: () => void;
  saveLabel?: string;
  saving?: boolean;
  disabled?: boolean;
  extra?: ReactNode;
  /** Barra compacta sticky (Guardar/Imprimir) sin cubrir el canvas. */
  sticky?: boolean;
}

export function SectionLockActions({
  isLocked,
  canEdit,
  editing,
  onEdit,
  onCancel: _onCancel,
  onSave,
  saveLabel = 'Guardar',
  saving = false,
  disabled = false,
  extra,
  sticky = false,
}: Props) {
  const isSaveDisabled = saving || disabled;
  const inner = (
    <div className="flex flex-wrap items-center gap-2">
      {extra}
      {isLocked && canEdit && (
        <button type="button" onClick={onEdit} className="his-btn-secondary min-h-[40px] touch-manipulation">
          <Pencil className="w-4 h-4" strokeWidth={1.75} />
          Editar
        </button>
      )}
      {isLocked && !canEdit && (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800">
          <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
          Bloqueado
        </span>
      )}
      {editing && onSave && (
        <button
          type="button"
          onClick={onSave}
          disabled={isSaveDisabled}
          aria-busy={saving}
          className="his-btn-primary min-h-[40px] touch-manipulation disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {saveLabel}
        </button>
      )}
    </div>
  );

  if (!sticky) return inner;

  return (
    <div className="sticky bottom-2 z-20 mt-4 -mx-1 px-1">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-lg px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {editing ? 'Editable · autosave de borrador' : isLocked ? 'Documento bloqueado' : 'Listo'}
        </span>
        {inner}
      </div>
    </div>
  );
}
