import { useMemo, useState } from 'react';
import type { Theme } from '../../types';
import type { InsuranceTemplate, InsuranceTemplateField } from '../../types/insuranceTemplate';
import { hcCatalogGrouped, findHcCatalogField } from '../../constants/hcFieldCatalog';
import { suggestHcField } from '../../utils/hcFieldSuggest';
import { newTemplateField } from '../../services/insuranceTemplatesService';
import { Plus, Sparkles, Trash2 } from '../../constants/icons';

interface Props {
  theme: Theme;
  template: InsuranceTemplate;
  onChange: (next: InsuranceTemplate) => void;
}

export function InsuranceMappingEditor({ theme, template, onChange }: Props) {
  const [draftLabel, setDraftLabel] = useState('');
  const groups = useMemo(() => hcCatalogGrouped(), []);
  const suggestion = useMemo(() => suggestHcField(draftLabel), [draftLabel]);

  const updateField = (id: string, patch: Partial<InsuranceTemplateField>) => {
    onChange({
      ...template,
      fields: template.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  };

  const removeField = (id: string) => {
    onChange({ ...template, fields: template.fields.filter((f) => f.id !== id) });
  };

  const addField = (label: string, mapped: string | null) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    onChange({
      ...template,
      fields: [...template.fields, newTemplateField(trimmed, mapped)],
    });
    setDraftLabel('');
  };

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/80 text-[11px] uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2 font-bold">Campo del informe</th>
              <th className="px-3 py-2 font-bold">Se llena con (historia clínica)</th>
              <th className="px-3 py-2 w-12" />
            </tr>
          </thead>
          <tbody>
            {template.fields.map((field) => {
              const mapped = findHcCatalogField(field.mappedHcField);
              return (
                <tr key={field.id} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="px-3 py-2 align-top">
                    <input
                      value={field.label}
                      onChange={(e) => updateField(field.id, { label: e.target.value })}
                      className={`w-full px-2 py-1.5 rounded-lg border text-xs font-semibold ${theme.input}`}
                      aria-label="Etiqueta del campo"
                    />
                    <label className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-500">
                      <input
                        type="checkbox"
                        checked={Boolean(field.multiline)}
                        onChange={(e) => updateField(field.id, { multiline: e.target.checked })}
                      />
                      Varias líneas
                    </label>
                  </td>
                  <td className="px-3 py-2 align-top">
                    <select
                      value={field.mappedHcField || ''}
                      onChange={(e) => updateField(field.id, { mappedHcField: e.target.value || null })}
                      className={`w-full px-2 py-1.5 rounded-lg border text-xs ${theme.input}`}
                      aria-label={`Mapeo HC para ${field.label}`}
                    >
                      <option value="">(sin asignar)</option>
                      {groups.map((g) => (
                        <optgroup key={g.group} label={g.groupLabel}>
                          {g.fields.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    {mapped ? (
                      <p className={`mt-1 text-[10px] ${theme.muted}`}>
                        Clave: <span className="font-mono">{mapped.key}</span>
                      </p>
                    ) : null}
                  </td>
                  <td className="px-2 py-2 align-top">
                    <button
                      type="button"
                      onClick={() => removeField(field.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Quitar campo"
                      aria-label={`Quitar ${field.label}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className={`rounded-xl border p-3 space-y-2 ${theme.panel}`}>
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">Agregar campo</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            placeholder="Nombre del nuevo campo clínico o administrativo"
            className={`flex-1 px-3 py-2 rounded-lg border text-sm ${theme.input}`}
            aria-label="Nombre del nuevo campo"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addField(draftLabel, suggestion?.field.key ?? null);
              }
            }}
          />
          <button
            type="button"
            disabled={!draftLabel.trim()}
            onClick={() => addField(draftLabel, suggestion?.field.key ?? null)}
            className="his-btn-secondary shrink-0"
          >
            <Plus className="w-4 h-4" />
            Agregar
          </button>
        </div>
        {suggestion ? (
          <button
            type="button"
            onClick={() => addField(draftLabel || suggestion.field.label, suggestion.field.key)}
            className="w-full text-left px-3 py-2 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
            <span>
              ¿Quizá <strong>{suggestion.field.label}</strong>
              <span className="font-mono text-slate-500"> ({suggestion.field.key})</span>?
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
