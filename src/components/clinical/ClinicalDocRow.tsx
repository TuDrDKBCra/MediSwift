import type { Theme } from '../../types';
import {
  canDeleteDocument,
  canHardDeleteDocument,
  documentLockState,
  formatGraceRemaining,
} from '../../utils/documentLock';
import { FileText, Lock, Pencil, Trash2 } from '../../constants/icons';

interface Props {
  theme: Theme;
  title: string;
  subtitle?: string;
  createdAt?: string;
  isAdmin?: boolean;
  canWrite?: boolean;
  deleted?: boolean;
  onView: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onHardDelete?: () => void;
}

export function ClinicalDocRow({
  theme,
  title,
  subtitle,
  createdAt,
  isAdmin,
  canWrite,
  deleted,
  onView,
  onEdit,
  onDelete,
  onHardDelete,
}: Props) {
  const locked = documentLockState(createdAt) === 'locked';
  const showEdit = Boolean(canWrite && onEdit && canDeleteDocument(createdAt, false) && !deleted);
  const showSoftDel = Boolean(canWrite && onDelete && canDeleteDocument(createdAt, false) && !deleted);
  const showHard = Boolean(isAdmin && onHardDelete && (locked || deleted || canHardDeleteDocument(true)));

  return (
    <li className={`rounded-lg border ${theme.border} ${deleted ? 'opacity-70' : ''}`}>
      <button
        type="button"
        onClick={onView}
        className={`w-full text-left px-3 py-2 min-h-[48px] hover:bg-slate-50 dark:hover:bg-slate-800/50 ${theme.panelAlt}`}
      >
        <span className="flex items-start gap-2">
          <FileText className="w-4 h-4 text-mdc-teal shrink-0 mt-0.5" strokeWidth={1.75} />
          <span className="min-w-0 flex-1">
            <span className={`block text-sm font-bold ${theme.text}`}>
              {title}
              {deleted ? ' · (eliminado)' : ''}
            </span>
            {subtitle ? <span className={`block text-[11px] ${theme.muted}`}>{subtitle}</span> : null}
            <span className={`block text-[10px] font-semibold mt-0.5 ${locked ? 'text-rose-700 dark:text-rose-300' : 'text-mdc-teal'}`}>
              {locked ? (
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Bloqueado · click para ver formato de impresión
                </span>
              ) : (
                `${formatGraceRemaining(createdAt)} · click para ver formato de impresión`
              )}
            </span>
          </span>
        </span>
      </button>
      {(showEdit || showSoftDel || showHard) && (
        <div className="flex flex-wrap gap-1 px-3 pb-2">
          {showEdit && (
            <button type="button" className="his-btn-secondary text-[10px] min-h-[32px] px-2" onClick={onEdit}>
              <Pencil className="w-3 h-3" /> Editar
            </button>
          )}
          {showSoftDel && (
            <button type="button" className="his-btn-secondary text-[10px] min-h-[32px] px-2 text-red-700" onClick={onDelete}>
              <Trash2 className="w-3 h-3" /> Eliminar
            </button>
          )}
          {showHard && (
            <details className="inline-block">
              <summary className="his-btn-secondary text-[10px] min-h-[32px] px-2 cursor-pointer list-none inline-flex items-center">
                Más
              </summary>
              <button type="button" className="his-btn-secondary text-[10px] min-h-[32px] px-2 text-red-800 mt-1" onClick={onHardDelete}>
                <Trash2 className="w-3 h-3" /> Eliminar por completo (admin)
              </button>
            </details>
          )}
        </div>
      )}
    </li>
  );
}
