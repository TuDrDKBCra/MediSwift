import type { Theme } from '../../types';
import { Pencil, Check, X, Lock } from '../../constants/icons';
import {
  FOLIO_PREFIX_ASEGURADORA,
  FOLIO_PREFIX_PARTICULAR,
  composeFolio,
  prefixLabel,
} from '../../utils/patientFolio';

interface Props {
  theme: Theme;
  prefix: string;
  serial: string;
  locked: boolean;
  onPrefixChange: (value: string) => void;
  onSerialChange: (value: string) => void;
  onStartEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  disabled?: boolean;
  hint?: string;
}

export function FolioSerialFields({
  theme,
  prefix,
  serial,
  locked,
  onPrefixChange,
  onSerialChange,
  onStartEdit,
  onSave,
  onCancel,
  disabled,
  hint,
}: Props) {
  const composed = composeFolio(prefix, serial) || '—';
  const kind = prefixLabel(prefix);

  return (
    <div className={`rounded-xl border px-3 py-3 ${theme.panelAlt} ${theme.border}`}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <div>
          <p className={`text-[10px] font-bold uppercase tracking-wide ${theme.muted}`}>Folio hospitalario</p>
          <p className={`text-sm font-black font-mono ${theme.text}`}>{composed}</p>
          <p className={`text-[11px] ${theme.muted}`}>{kind}</p>
        </div>
        {locked ? (
          <button
            type="button"
            onClick={onStartEdit}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border min-h-[36px] text-mdc-teal border-mdc-teal/50 hover:bg-teal-500/10 disabled:opacity-50"
          >
            <Pencil className="w-3.5 h-3.5" />
            Editar folio
          </button>
        ) : (
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold min-h-[36px] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
              Cancelar
            </button>
            <button
              type="button"
              onClick={onSave}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold min-h-[36px] bg-mdc-teal text-white"
            >
              <Check className="w-3.5 h-3.5" />
              Guardar folio
            </button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] gap-2">
        <div>
          <label htmlFor="folio-prefijo" className={`block text-[11px] font-semibold ${theme.muted}`}>
            Prefijo
          </label>
          <div className="relative">
            {locked && <Lock className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />}
            <input
              id="folio-prefijo"
              list="folio-prefijos"
              value={prefix}
              onChange={(e) => onPrefixChange(e.target.value.toUpperCase())}
              readOnly={locked}
              disabled={locked || disabled}
              className={`mt-1 block w-full rounded-lg border min-h-[44px] ${locked ? 'pl-8' : 'px-3'} pr-3 font-mono text-sm ${theme.input} ${locked ? 'opacity-80' : ''}`}
            />
            <datalist id="folio-prefijos">
              <option value={FOLIO_PREFIX_ASEGURADORA}>Aseguradora</option>
              <option value={FOLIO_PREFIX_PARTICULAR}>Consulta privada</option>
            </datalist>
          </div>
        </div>
        <div>
          <label htmlFor="folio-serie" className={`block text-[11px] font-semibold ${theme.muted}`}>
            Número de serie
          </label>
          <input
            id="folio-serie"
            value={serial}
            onChange={(e) => onSerialChange(e.target.value.replace(/[^\dA-Za-z-]/g, '').toUpperCase())}
            readOnly={locked}
            disabled={locked || disabled}
            inputMode="numeric"
            placeholder="Serie consecutiva"
            className={`mt-1 block w-full rounded-lg border min-h-[44px] px-3 font-mono text-sm ${theme.input} ${locked ? 'opacity-80' : ''}`}
          />
        </div>
      </div>
      <p className={`mt-1.5 text-[11px] ${theme.muted}`}>
        {hint || 'MDCXLS = enviados por aseguradora · MDCXLA = consulta privada. Puede escribir el número a mano.'}
      </p>
    </div>
  );
}
