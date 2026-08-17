import { useMemo, useState, useRef, useEffect } from 'react';
import type { Theme } from '../../types';
import { POSOLOGY_OPTIONS } from '../../constants/posology';

interface Props {
  theme: Theme;
  value: string;
  onChange: (label: string) => void;
  disabled?: boolean;
}

function rankMatch(label: string, query: string): number {
  const l = label.toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  if (l.startsWith(q)) return 1;
  if (l.includes(q)) return 2;
  const words = q.split(/\s+/).filter(Boolean);
  if (words.every((w) => l.includes(w))) return 3;
  return 99;
}

export function PosologyCombobox({ theme, value, onChange, disabled }: Props) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const options = useMemo(() => {
    const base = POSOLOGY_OPTIONS.filter((o) => o.id !== 'custom');
    const q = query.trim();
    if (!q) return base;
    return [...base]
      .map((o) => ({ ...o, rank: rankMatch(o.label, q) }))
      .filter((o) => o.rank < 99)
      .sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label, 'es'));
  }, [query]);

  const showCustom = query.trim().length > 0 && !options.some((o) => o.label.toLowerCase() === query.trim().toLowerCase());

  return (
    <div ref={wrapRef} className="relative">
      <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>Posología</label>
      <input
        type="text"
        value={query}
        disabled={disabled}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Escriba para filtrar o ingrese posología manual…"
        className={`w-full px-3 py-2.5 border rounded-lg text-sm min-h-[44px] ${theme.input}`}
      />
      {open && !disabled && (options.length > 0 || showCustom) && (
        <ul className={`absolute z-20 mt-1 w-full max-h-48 overflow-y-auto rounded-lg border shadow-lg ${theme.panel}`}>
          {options.map((opt) => (
            <li key={opt.id}>
              <button
                type="button"
                className={`w-full text-left px-3 py-2 text-sm hover:bg-mdc-blue/10 dark:hover:bg-mdc-teal/15 ${theme.text}`}
                onClick={() => {
                  onChange(opt.label);
                  setQuery(opt.label);
                  setOpen(false);
                }}
              >
                {opt.label}
              </button>
            </li>
          ))}
          {showCustom && (
            <li>
              <button
                type="button"
                className={`w-full text-left px-3 py-2 text-sm font-semibold text-mdc-blue dark:text-mdc-teal hover:bg-mdc-blue/10`}
                onClick={() => {
                  onChange(query.trim());
                  setOpen(false);
                }}
              >
                Usar: «{query.trim()}»
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}