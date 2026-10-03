import { useMemo, type ReactNode } from 'react';
import type { Theme } from '../../../types';
import { getCanonicalField, listCanonicalFields } from '../../../engine/insurance/canonical';
import { isFieldEnabled, type FormatField, type OnEmpty } from '../../../engine/insurance/schema';
import type { SuggestionSet } from '../../../engine/insurance/ai';
import { CanonicalPicker } from './CanonicalPicker';
import { FOCUS_RING } from './focus';

const ORIGIN_LABEL: Record<string, string> = {
  manual: 'manual', default: 'fábrica', rule: 'regla', ai: 'IA', 'rule+ai': 'regla+IA', migrated: 'migrado',
};

function dot(conf?: number) {
  if (conf === undefined) return 'bg-slate-300';
  return conf >= 0.85 ? 'bg-emerald-500' : conf >= 0.6 ? 'bg-amber-400' : 'bg-rose-400';
}

interface Props {
  theme: Theme;
  fields: FormatField[];
  onChange: (next: FormatField[]) => void;
  readOnly?: boolean;
  suggestions?: SuggestionSet | null;
}

/** Celda que en pantallas angostas muestra su encabezado como etiqueta (decorativa: el lector de pantalla usa el encabezado de columna). */
function Cell({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <td role="cell" className={`block md:table-cell px-2 py-1.5 ${className}`}>
      <span aria-hidden="true" className="md:hidden block text-xs font-bold uppercase text-slate-600 dark:text-slate-300">{label}</span>
      {children}
    </td>
  );
}

export function TemplateFieldsTable({ theme, fields, onChange, readOnly, suggestions }: Props) {
  const groups = useMemo(() => {
    const m = new Map<string, ReturnType<typeof listCanonicalFields>>();
    for (const f of listCanonicalFields()) m.set(f.group, [...(m.get(f.group) ?? []), f]);
    return [...m.entries()];
  }, []);
  const sugById = useMemo(() => new Map((suggestions?.items ?? []).map((s) => [s.fieldId, s])), [suggestions]);

  const patch = (id: string, p: Partial<FormatField>) => onChange(fields.map((f) => (f.id === id ? { ...f, ...p } : f)));

  return (
    <div
      role="region"
      aria-label="Casillas del formato y a qué dato se llena cada una (tabla con desplazamiento)"
      tabIndex={0}
      className="max-h-[70vh] overflow-y-auto overflow-x-hidden md:overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-sky-300"
    >
      {/* En pantallas angostas cada fila se apila como tarjeta (sin scroll horizontal); los roles ARIA conservan la semántica de tabla. */}
      <table role="table" className="w-full text-left text-xs block md:table">
        <caption className="sr-only">
          Casillas del formato PDF: activa, nombre de la casilla, dato con el que se llena, origen del mapeo, qué hacer si queda vacío{suggestions ? ' y sugerencia' : ''}.
        </caption>
        <thead role="rowgroup" className="max-md:sr-only md:table-header-group md:sticky md:top-0 z-10 bg-slate-50 dark:bg-slate-800 text-xs uppercase tracking-wide text-slate-600 dark:text-slate-300">
          <tr role="row">
            <th role="columnheader" scope="col" className="px-2 py-2" title="Desactiva una casilla para que NO se llene (conserva lo que traiga la plantilla). Se puede reactivar cuando quieras.">Activa</th>
            <th role="columnheader" scope="col" className="px-2 py-2">Casilla del formato</th>
            <th role="columnheader" scope="col" className="px-2 py-2">Se llena con</th>
            <th role="columnheader" scope="col" className="px-2 py-2">Origen</th>
            <th role="columnheader" scope="col" className="px-2 py-2">Si queda vacío</th>
            {suggestions ? <th role="columnheader" scope="col" className="px-2 py-2">Sugerencia</th> : null}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block md:table-row-group">
          {fields.map((f) => {
            const key = f.source.type === 'canonical' || f.source.type === 'enumMap' ? f.source.key : '';
            const def = getCanonicalField(key);
            const sug = sugById.get(f.id);
            return (
              <tr key={f.id} role="row" className="block md:table-row border-t-2 md:border-t border-slate-200 dark:border-slate-800 align-top p-2 md:p-0">
                <Cell label="Activa">
                  <label className="inline-flex items-center gap-2 min-h-[44px] min-w-[44px] cursor-pointer">
                    <input
                      type="checkbox"
                      className={`w-5 h-5 ${FOCUS_RING} focus-visible:shadow-none`}
                      checked={isFieldEnabled(f)}
                      disabled={readOnly}
                      onChange={(e) => patch(f.id, { enabled: e.target.checked ? undefined : false })}
                      aria-label={`Casilla activa: ${f.pdfField || f.id}`}
                      title={isFieldEnabled(f) ? 'Activa: se llena. Desmarca para cancelar este mapeo.' : 'Desactivada: no se llena. Marca para reactivar.'}
                    />
                    <span className={`text-xs font-semibold ${isFieldEnabled(f) ? '' : 'text-amber-800 dark:text-amber-300'}`}>{isFieldEnabled(f) ? 'Activa' : 'Cancelada (no se llena)'}</span>
                  </label>
                </Cell>
                <Cell label="Casilla del formato">
                  <div className="font-semibold break-words">{f.pdfField || f.label || f.id}</div>
                  <div className={`text-xs ${theme.muted}`}>{f.kind}{f.maxLen ? ` · máx ${f.maxLen}` : ''}</div>
                  {f.note ? <div className="text-xs text-sky-800 dark:text-sky-300">{f.note}</div> : null}
                </Cell>
                <Cell label="Se llena con">
                  {f.source.type === 'canonical' ? (
                    <CanonicalPicker
                      theme={theme}
                      value={key}
                      def={def}
                      groups={groups}
                      disabled={readOnly}
                      dimmed={!isFieldEnabled(f)}
                      ariaLabel={`Se llena con, casilla ${f.pdfField}`}
                      onPick={(k) => patch(f.id, { source: { type: 'canonical', key: k }, origin: 'manual', confidence: undefined })}
                    />
                  ) : (
                    <span className={theme.muted}>{f.source.type} (se edita en JSON)</span>
                  )}
                  {def?.status === 'standby' ? <p className="text-xs text-amber-800 dark:text-amber-300">Clave en standby: sale vacía</p> : null}
                </Cell>
                <Cell label="Origen">
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden="true" className={`w-2 h-2 rounded-full ${dot(f.confidence)}`} />
                    {ORIGIN_LABEL[f.origin] ?? f.origin}
                    {f.confidence !== undefined ? ` ${Math.round(f.confidence * 100)}%` : ''}
                  </span>
                </Cell>
                <Cell label="Si queda vacío">
                  <select
                    disabled={readOnly}
                    value={f.onEmpty ?? 'keep'}
                    onChange={(e) => patch(f.id, { onEmpty: e.target.value as OnEmpty })}
                    className={`min-h-[44px] px-1.5 py-1 rounded border ${theme.input} ${FOCUS_RING} ${isFieldEnabled(f) ? '' : 'opacity-60'}`}
                    aria-label={`Si queda vacío ${f.pdfField}`}
                  >
                    <option value="keep">Respetar plantilla</option>
                    <option value="clear">Limpiar</option>
                  </select>
                </Cell>
                {suggestions ? (
                  <Cell label="Sugerencia">
                    {sug?.key ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded text-xs font-bold ${sug.origin === 'rule' ? 'bg-slate-200 text-slate-800' : 'bg-violet-100 text-violet-800'}`}>
                          {sug.origin === 'rule' ? 'regla' : sug.origin === 'ai' ? 'IA' : 'regla+IA'}
                        </span>
                        <span>{getCanonicalField(sug.key)?.label ?? sug.key} · {Math.round(sug.confidence * 100)}%</span>
                        {!readOnly ? (
                          <button
                            type="button"
                            className="min-h-[44px] min-w-[44px] px-2 text-blue-800 dark:text-sky-300 underline font-bold"
                            aria-label={`Aceptar sugerencia para ${f.pdfField || f.id}`}
                            onClick={() => patch(f.id, { source: { type: 'canonical', key: sug.key! }, origin: sug.origin, confidence: sug.confidence })}
                          >
                            Aceptar
                          </button>
                        ) : null}
                      </div>
                    ) : <span className={theme.muted}>—</span>}
                  </Cell>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
