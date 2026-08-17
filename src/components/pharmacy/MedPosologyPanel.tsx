import { useState } from 'react';
import type { Med, Theme } from '../../types';
import { POSOLOGY_OPTIONS } from '../../constants/posology';
import { getStockLevel } from '../../utils/stockLevel';
import { Plus, X } from '../../constants/icons';

interface Props {
  med: Med;
  theme: Theme;
  readOnly?: boolean;
  onConfirm: (posologyLabel: string) => void;
  onCancel: () => void;
}

export function MedPosologyPanel({ med, theme, readOnly, onConfirm, onCancel }: Props) {
  const [optionId, setOptionId] = useState(POSOLOGY_OPTIONS[0].id);
  const [customText, setCustomText] = useState('');
  const stock = getStockLevel(med.stock);

  const handleConfirm = () => {
    const label =
      optionId === 'custom'
        ? customText.trim()
        : POSOLOGY_OPTIONS.find((o) => o.id === optionId)?.label ?? '';
    if (!label) return;
    onConfirm(label);
  };

  return (
    <div
      className={`mt-4 p-4 rounded-xl border-2 border-mdc-blue shadow-md ${theme.panelAlt}`}
      role="region"
      aria-label={`Posología para ${med.nombre}`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex gap-3 min-w-0">
          <div>
            <p className="font-mono text-xs font-bold text-mdc-blue mb-0.5">{med.codigo}</p>
            <h4 className={`font-bold text-sm ${theme.text}`}>{med.nombre}</h4>
            <p className={`text-xs mt-0.5 ${theme.muted}`}>{med.presentacion}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className={`text-xs font-black px-2 py-0.5 rounded border ${stock.badge}`}>
                {med.stock} {med.unidad ?? 'uds'}
              </span>
              <span className={`text-[10px] font-bold ${stock.text}`}>{stock.label}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-600 shrink-0"
          aria-label="Cerrar"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>

      <label className={`block text-xs font-bold uppercase tracking-wide mb-2 ${theme.text}`}>
        Posología
      </label>
      <select
        value={optionId}
        onChange={(e) => setOptionId(e.target.value)}
        disabled={readOnly}
        className={`w-full px-3 py-2.5 border rounded-lg text-sm min-h-[44px] mb-3 ${theme.input}`}
      >
        {POSOLOGY_OPTIONS.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>

      {optionId === 'custom' && (
        <input
          type="text"
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          disabled={readOnly}
          placeholder="Escriba dosis, vía, frecuencia y duración…"
          className={`w-full px-3 py-2 border rounded-lg text-sm min-h-[44px] mb-3 ${theme.input}`}
        />
      )}

      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleConfirm}
            disabled={optionId === 'custom' && !customText.trim()}
            className="his-btn-primary"
          >
            <Plus className="w-4 h-4" strokeWidth={2} />
            Agregar a la receta
          </button>
          <button type="button" onClick={onCancel} className="his-btn-secondary">
            Cancelar
          </button>
        </div>
      )}
    </div>
  );
}