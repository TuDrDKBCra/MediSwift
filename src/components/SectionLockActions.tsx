import type { ReactNode } from 'react';
import { Lock, Pencil, X } from '../constants/icons';

interface Props {
  isLocked: boolean;
  canEdit: boolean;
  editing: boolean;
  onEdit: () => void;
  onCancel?: () => void;
  onSave?: () => void;
  saveLabel?: string;
  extra?: ReactNode;
}

export function SectionLockActions({
  isLocked,
  canEdit,
  editing,
  onEdit,
  onCancel,
  onSave,
  saveLabel = 'Guardar',
  extra,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {extra}
      {isLocked && canEdit && (
        <button type="button" onClick={onEdit} className="his-btn-secondary">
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
      {editing && onCancel && (
        <button type="button" onClick={onCancel} className="his-btn-secondary">
          <X className="w-4 h-4" strokeWidth={1.75} />
          Cancelar
        </button>
      )}
      {editing && onSave && (
        <button type="button" onClick={onSave} className="his-btn-primary">
          {saveLabel}
        </button>
      )}
    </div>
  );
}