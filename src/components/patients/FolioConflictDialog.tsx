import type { Theme, Patient } from '../../types';
import { displayFolio } from '../../utils/patientFolio';

interface Props {
  theme: Theme;
  folio: string;
  other?: Patient | null;
  message?: string;
  onClose: () => void;
  onOpenOther?: (patient: Patient) => void;
}

export function FolioConflictDialog({ theme, folio, other, message, onClose, onOpenOther }: Props) {
  return (
    <div
      className="fixed inset-0 bg-mdc-navy/50 flex items-center justify-center z-[60] p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="folio-conflict-title"
    >
      <div className={`p-6 rounded-2xl border max-w-md w-full ${theme.panel}`}>
        <h2 id="folio-conflict-title" className={`text-lg font-black mb-2 ${theme.text}`}>
          {other ? 'Folio repetido' : 'Folio fuera de serie'}
        </h2>
        <p className={`text-sm leading-relaxed ${theme.muted}`}>
          {message || (
            <>
              El folio <span className="font-mono font-bold text-red-600">{folio}</span>
              {other ? (
                <>
                  {' '}ya está asignado a <span className={`font-bold ${theme.text}`}>{other.nombre}</span>
                  {' · '}
                  <span className="font-mono">{displayFolio(other)}</span>
                  {displayFolio(other) !== other.id ? ` (expediente ${other.id})` : ''}.
                  {' '}No se puede usar el mismo folio en pacientes distintos.
                </>
              ) : (
                ' no se puede asignar.'
              )}
            </>
          )}
        </p>
        <div className="flex justify-end gap-2 mt-5">
          {other && onOpenOther && (
            <button
              type="button"
              onClick={() => onOpenOther(other)}
              className="px-4 py-2.5 rounded-lg text-sm font-bold text-mdc-teal min-h-[44px]"
            >
              Abrir el otro expediente
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`${theme.accent} px-5 py-2.5 rounded-lg text-sm font-bold min-h-[44px]`}
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
