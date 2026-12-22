import { ListFilter } from 'lucide-react';
import { useEffect, useMemo, useState, useRef } from 'react';
import type { Theme } from '../types';
import { Search, X, Loader2, Check, ArrowRight } from '../constants/icons';
import { formatDiagnosticoCie10 } from '../utils/cie10Search';
import { matchesCie10StrictAnd, mergeCie10Results, searchCie10ApiStrict } from '../utils/cie10Api';
import { useCie10Catalog, preloadCie10Catalog } from '../hooks/useCie10Catalog';
import { CIE10_URGENCIAS, searchCie10UrgenciasFallback } from '../data/cie10Urgencias';
import type { Cie10Entry } from '../types/cie10';

interface Props {
  theme: Theme;
  readOnly?: boolean;
  codigoActual?: string;
  onSelect: (codigo: string, diagnosticoLine: string) => void;
}

const EMERGENCY_FAST_CHIPS = [
  { code: 'J06.9', label: 'Rinofaringitis / IRAS', full: 'Infección aguda de las vías respiratorias superiores, no especificada' },
  { code: 'A09', label: 'Gastroenteritis / Diarrea', full: 'Diarrea y gastroenteritis de presunto origen infeccioso' },
  { code: 'I10', label: 'Hipertensión Esencial', full: 'Hipertensión esencial (primaria)' },
  { code: 'E11.9', label: 'Diabetes Mellitus Tipo 2', full: 'Diabetes mellitus tipo 2 sin mención de complicación' },
  { code: 'K35.8', label: 'Apendicitis Aguda', full: 'Apendicitis aguda, no especificada' },
  { code: 'S13.4', label: 'Esguince Cervical', full: 'Esguince y torcedura de la columna cervical' },
  { code: 'R10.0', label: 'Abdomen Agudo', full: 'Abdomen agudo' },
  { code: 'J18.9', label: 'Neumonía', full: 'Neumonía, no especificada' },
  { code: 'N39.0', label: 'Infección Vías Urinarias', full: 'Infección de vías urinarias, sitio no especificado' },
  { code: 'M54.5', label: 'Lumbalgia Aguda', full: 'Lumbago no especificado' },
  { code: 'K29.7', label: 'Gastritis', full: 'Gastritis, no especificada' },
  { code: 'T14.9', label: 'Politraumatismo', full: 'Traumatismo no especificado' },
];

export function Cie10Search({ theme, readOnly, codigoActual, onSelect }: Props) {
  const { count, loading, error, ready, search } = useCie10Catalog();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [apiResults, setApiResults] = useState<Cie10Entry[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    preloadCie10Catalog();
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setApiResults([]);
      return;
    }
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      const api = await searchCie10ApiStrict(q, { limit: 25, signal: ctrl.signal });
      if (!ctrl.signal.aborted) setApiResults(api);
    }, 180);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  const results = useMemo(() => {
    const q = query.trim();
    if (q.length < 2) return [];
    const local = ready ? search(q, 30) : searchCie10UrgenciasFallback(q, 15);
    const localStrict = local.filter((e) => matchesCie10StrictAnd(e, q));
    return mergeCie10Results(localStrict, apiResults, 30);
  }, [query, ready, search, apiResults]);

  useEffect(() => {
    setHighlightedIndex(results.length > 0 ? 0 : -1);
  }, [results]);

  const handleSelect = (code: string, desc: string) => {
    onSelect(code, formatDiagnosticoCie10(code, desc));
    setQuery('');
    setOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) {
      if (e.key === 'ArrowDown' && query.length >= 2) {
        setOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < results.length) {
        const item = results[highlightedIndex];
        handleSelect(item.code, item.desc);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  // Scroll into view on highlight change
  useEffect(() => {
    if (highlightedIndex >= 0 && listRef.current) {
      const activeEl = listRef.current.children[highlightedIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex]);

  return (
    <div className={`rounded-2xl border p-4 ${theme.border} ${theme.panelAlt} shadow-xs`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-mdc-blue/10 text-mdc-blue dark:text-mdc-teal">
            <Search className="w-4 h-4 shrink-0" strokeWidth={2} />
          </div>
          <div>
            <p className={`text-xs font-bold uppercase tracking-wider ${theme.text}`}>
              Buscador Inteligente CIE-10
            </p>
            <p className={`text-[10px] ${theme.muted}`}>
              Búsqueda en tiempo real de 11,000+ códigos OMS con navegación por teclado (↑ ↓ Enter)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {loading && <Loader2 className="w-4 h-4 animate-spin text-mdc-teal" strokeWidth={2.5} />}
          {codigoActual && (
            <span className="text-xs font-mono font-bold text-mdc-blue bg-mdc-blue/15 px-2.5 py-1 rounded-lg border border-mdc-blue/20">
              {codigoActual}
            </span>
          )}
        </div>
      </div>

      {!readOnly && (
        <div className="relative">
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => {
              if (query.trim().length >= 2) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder=""
            className={`w-full px-4 py-3 pr-10 border rounded-xl text-sm font-medium focus:ring-2 focus:ring-mdc-teal min-h-[44px] ${theme.input}`}
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={open}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setOpen(false);
                setHighlightedIndex(-1);
                inputRef.current?.focus();
              }}
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 min-h-[36px] min-w-[36px] flex items-center justify-center ${theme.muted}`}
              aria-label="Limpiar búsqueda"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>
          )}
        </div>
      )}

      {/* Resultados de búsqueda con navegación por teclado */}
      {open && !readOnly && query.length >= 2 && (
        <ul
          ref={listRef}
          className={`mt-2 max-h-72 overflow-y-auto rounded-xl border divide-y shadow-lg ${theme.border} ${theme.panel} z-20`}
          role="listbox"
        >
          {results.length === 0 ? (
            <li className={`px-4 py-3.5 text-xs ${theme.muted}`}>
              {loading ? 'Cargando catálogo completo…' : 'Sin coincidencias en el catálogo CIE-10.'}
            </li>
          ) : (
            results.map((item, idx) => {
              const isSelected = idx === highlightedIndex;
              return (
                <li
                  key={item.code}
                  role="option"
                  aria-selected={isSelected}
                  className={`transition ${isSelected ? 'bg-mdc-blue/15 dark:bg-mdc-teal/20' : 'hover:bg-mdc-teal/10'}`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelect(item.code, item.desc)}
                    className={`w-full text-left px-4 py-3 min-h-[44px] flex items-center justify-between gap-3 ${theme.text}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-mdc-blue dark:text-mdc-teal text-sm">
                          {item.code}
                        </span>
                        <span className="text-xs font-semibold line-clamp-1">{item.desc}</span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}

      {/* Chips Rápidos de Diagnósticos Frecuentes de Urgencias */}
      {!readOnly && (
        <div className="mt-3.5 pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 mb-2">
            <ListFilter className="w-3.5 h-3.5 text-mdc-teal" />
            <span className={`text-[11px] font-bold uppercase tracking-wider ${theme.muted}`}>
              Diagnósticos Frecuentes de Urgencias:
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EMERGENCY_FAST_CHIPS.map((chip) => {
              const isCurrent = codigoActual === chip.code;
              return (
                <button
                  key={chip.code}
                  type="button"
                  onClick={() => handleSelect(chip.code, chip.full)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold transition border active:scale-98 shadow-2xs ${
                    isCurrent
                      ? 'bg-mdc-blue text-white border-mdc-blue shadow-xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-mdc-teal hover:text-mdc-teal'
                  }`}
                  title={`${chip.code} - ${chip.full}`}
                >
                  <span className="font-mono font-bold text-[11px]">{chip.code}</span>
                  <span>{chip.label}</span>
                  {isCurrent && <Check className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className={`text-[10px] mt-2.5 ${theme.muted}`}>
        {ready
          ? `Catálogo CIE-10 completo (${count.toLocaleString('es-MX')} códigos). Se carga una sola vez y no aumenta el tamaño inicial de la app.`
          : `Mientras carga el catálogo completo, se usan ${CIE10_URGENCIAS.length} diagnósticos frecuentes de urgencias.`}
        {error ? ` Error: ${error}` : ''}
      </p>
    </div>
  );
}
