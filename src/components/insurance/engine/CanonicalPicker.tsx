import { useId, useMemo, useRef, useState } from 'react';
import { ChevronUp, ChevronDown, Check } from 'lucide-react';
import { FOCUS_RING } from './focus';
import type { Theme } from '../../../types';
import type { CanonicalField } from '../../../engine/insurance/canonical';

interface Props {
  theme: Theme;
  value: string;
  def: CanonicalField | undefined;
  groups: Array<[string, CanonicalField[]]>;
  disabled?: boolean;
  ariaLabel: string;
  dimmed?: boolean;
  onPick: (key: string) => void;
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Selector buscable del dato canónico (~300 claves): reemplaza al <select> gigante.
 * Se despliega en línea (sin popover absoluto, para no quedar recortado por el contenedor con scroll),
 * filtra por etiqueta, clave y sinónimos, y se cierra con Escape devolviendo el foco al botón.
 */
export function CanonicalPicker({ theme, value, def, groups, disabled, ariaLabel, dimmed, onPick }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const shown = useMemo(() => {
    const n = norm(q.trim());
    if (!n) return groups;
    return groups
      .map(([g, list]) => [g, list.filter((c) => norm(`${c.label} ${c.key} ${(c.synonyms ?? []).join(' ')}`).includes(n))] as [string, CanonicalField[]])
      .filter(([, list]) => list.length > 0);
  }, [groups, q]);
  const count = shown.reduce((a, [, l]) => a + l.length, 0);
  const current = value ? (def ? `${def.label}${def.status === 'standby' ? ' (standby)' : ''}` : `${value} (desconocida)`) : '(sin asignar)';

  const close = (refocus: boolean) => { setOpen(false); setQ(''); if (refocus) btnRef.current?.focus(); };
  const pick = (key: string) => { onPick(key); close(true); };

  return (
    <div onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); close(true); } }}>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`${ariaLabel}: ${current}`}
        onClick={() => setOpen((o) => !o)}
        className={`w-full min-h-[44px] px-2 py-1 rounded border text-left flex items-center justify-between gap-2 ${theme.input} ${FOCUS_RING} ${dimmed ? 'opacity-60' : ''}`}
      >
        <span className="min-w-0 break-words">{current}</span>
        {open ? <ChevronUp className="w-4 h-4 shrink-0 text-slate-500" aria-hidden="true" /> : <ChevronDown className="w-4 h-4 shrink-0 text-slate-500" aria-hidden="true" />}
      </button>
      {open ? (
        <div id={panelId} className={`mt-1 rounded border p-2 space-y-2 ${theme.panel}`}>
          <input
            type="search"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar dato…"
            aria-label="Buscar dato por nombre, clave o sinónimo"
            className={`w-full min-h-[44px] px-2 rounded border ${theme.input} ${FOCUS_RING}`}
          />
          <p role="status" className={`text-xs ${theme.muted}`}>{count} resultado(s)</p>
          <div className="max-h-64 overflow-y-auto space-y-2 p-1">
            <button type="button" onClick={() => pick('')} aria-current={!value ? 'true' : undefined} className={`w-full min-h-[44px] text-left px-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 ${FOCUS_RING}`}>
              {!value ? <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" /> : null}
              <span>(sin asignar)</span>
            </button>
            {shown.map(([g, list]) => (
              <div key={g}>
                <p className={`px-2 text-xs font-bold uppercase ${theme.muted}`}>{g}</p>
                {list.map((c) => (
                  <button key={c.key} type="button" onClick={() => pick(c.key)} aria-current={c.key === value ? 'true' : undefined}
                    className={`w-full min-h-[44px] text-left px-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 ${FOCUS_RING}`}>
                    {c.key === value ? <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" /> : null}
                    <span>{c.label}{c.status === 'standby' ? ' (standby)' : ''}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <button type="button" className="his-btn-secondary" onClick={() => close(true)}>Cerrar</button>
        </div>
      ) : null}
    </div>
  );
}
