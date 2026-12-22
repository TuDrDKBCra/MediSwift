import { useState } from 'react';
import type { Theme } from '../../types';
import { Hash, RefreshCw } from 'lucide-react';
import {
  PREDEFINED_FOLIO_PREFIXES,
  composeFolio,
  prefixLabel,
} from '../../utils/patientFolio';

interface Props {
  theme: Theme;
  prefix: string;
  serial: string;
  hasFolio?: boolean;
  onToggleHasFolio?: (enabled: boolean) => void;
  onPrefixChange: (value: string) => void;
  onSerialChange: (value: string) => void;
  onAutoSerial?: () => void;
  onStartEdit?: () => void;
  onSave?: () => void;
  onCancel?: () => void;
  locked?: boolean;
  disabled?: boolean;
  hint?: string;
}

export function FolioSerialFields({
  theme,
  prefix,
  serial,
  hasFolio: controlledHasFolio,
  onToggleHasFolio,
  onPrefixChange,
  onSerialChange,
  onAutoSerial,
  disabled,
  hint,
}: Props) {
  const [internalHasFolio, setInternalHasFolio] = useState(() => Boolean(prefix && serial));
  const hasFolio = controlledHasFolio !== undefined ? controlledHasFolio : internalHasFolio;

  const isPredefined = PREDEFINED_FOLIO_PREFIXES.some((p) => p.prefix === prefix);
  const [customPrefixMode, setCustomPrefixMode] = useState(!isPredefined && Boolean(prefix));

  const handleToggle = (enabled: boolean) => {
    if (onToggleHasFolio) {
      onToggleHasFolio(enabled);
    } else {
      setInternalHasFolio(enabled);
      if (!enabled) {
        onPrefixChange('');
        onSerialChange('');
      } else {
        if (!prefix) onPrefixChange('MDCXLS');
        if (onAutoSerial) onAutoSerial();
      }
    }
  };

  const composed = composeFolio(prefix, serial);
  const kind = prefixLabel(prefix);

  return (
    <div className={`rounded-xl border px-3.5 py-3 ${theme.panelAlt} ${theme.border}`}>
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={hasFolio}
            onChange={(e) => handleToggle(e.target.checked)}
            disabled={disabled}
            className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 accent-sky-600 cursor-pointer"
          />
          <span className={`text-xs font-bold uppercase tracking-wider ${theme.text}`}>
            Asignar folio hospitalario
          </span>
        </label>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-200/60 dark:bg-slate-800 px-2.5 py-0.5 rounded-full">
          {hasFolio ? 'Asignado' : 'Opcional'}
        </span>
      </div>

      {!hasFolio ? (
        <p className={`mt-2 text-xs ${theme.muted}`}>
          Sin folio hospitalario asignado. El paciente se guardará sin folio obligatorio (ideal para uso de herramienta propia).
        </p>
      ) : (
        <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="text-xs font-semibold text-slate-500">Folio actual:</span>
              <span className="font-mono font-bold text-sm text-sky-600 dark:text-sky-400">
                {composed || '—'}
              </span>
              <span className={`text-[11px] ${theme.muted}`}>({kind})</span>
            </div>
            {onAutoSerial && (
              <button
                type="button"
                onClick={onAutoSerial}
                disabled={disabled}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 hover:text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                title="Generar el siguiente número de serie consecutivo"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Autoserializar siguiente
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-3">
            <div>
              <label htmlFor="folio-prefijo-select" className={`block text-[11px] font-semibold ${theme.muted}`}>
                Prefijo hospitalario
              </label>
              <select
                id="folio-prefijo-select"
                value={customPrefixMode ? 'CUSTOM' : prefix}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'CUSTOM') {
                    setCustomPrefixMode(true);
                  } else {
                    setCustomPrefixMode(false);
                    onPrefixChange(val);
                  }
                }}
                disabled={disabled}
                className={`mt-1 block w-full rounded-lg border min-h-[42px] px-3 text-xs font-bold ${theme.input}`}
              >
                {PREDEFINED_FOLIO_PREFIXES.map((item) => (
                  <option key={item.prefix} value={item.prefix}>
                    {item.label}
                  </option>
                ))}
                <option value="CUSTOM">Otro prefijo personalizado...</option>
              </select>

              {customPrefixMode && (
                <input
                  type="text"
                  value={prefix}
                  onChange={(e) => onPrefixChange(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder="Prefijo institucional de serie"
                  disabled={disabled}
                  className={`mt-1.5 block w-full rounded-lg border min-h-[38px] px-3 font-mono text-xs uppercase font-bold ${theme.input}`}
                />
              )}
            </div>

            <div>
              <label htmlFor="folio-serie" className={`block text-[11px] font-semibold ${theme.muted}`}>
                Número de serie
              </label>
              <input
                id="folio-serie"
                value={serial}
                onChange={(e) => onSerialChange(e.target.value.replace(/[^\dA-Za-z-]/g, '').toUpperCase())}
                disabled={disabled}
                inputMode="numeric"
                placeholder="Número consecutivo"
                className={`mt-1 block w-full rounded-lg border min-h-[42px] px-3 font-mono text-sm font-bold ${theme.input}`}
              />
            </div>
          </div>

          {hint && (
            <p className={`text-[11px] ${theme.muted}`}>
              {hint}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
