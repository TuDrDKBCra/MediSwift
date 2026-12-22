import { ListFilter } from 'lucide-react';
import { useEffect, useMemo, useState, useRef } from 'react';
import type { Theme } from '../../types';
import { Search, X, Loader2, ChevronRight } from '../../constants/icons';
import { formatDiagnosticoCie10 } from '../../utils/cie10Search';
import { useCie10Catalog, preloadCie10Catalog } from '../../hooks/useCie10Catalog';
import { searchCie10UrgenciasFallback } from '../../data/cie10Urgencias';
import { CIE11_URGENCIAS, searchCie11Urgencias } from '../../data/cie11Urgencias';

export interface Cie10ChipItem {
  code: string;
  label: string;
  full: string;
}

export const EMERGENCY_FAST_CHIPS: Cie10ChipItem[] = [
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

export const EMERGENCY_CIE11_CHIPS: Cie10ChipItem[] = [
  { code: 'ME84.2', label: 'Cervicalgia', full: 'Cervicalgia' },
  { code: 'ME84.4', label: 'Lumbalgia', full: 'Lumbalgia' },
  { code: 'NC15', label: 'Esguince de Cuello', full: 'Esguince o distensión del cuello' },
  { code: 'NA07', label: 'Conmoción Cerebral', full: 'Conmoción cerebral' },
  { code: 'ND14', label: 'Esguince de Rodilla', full: 'Esguince o distensión de la rodilla' },
  { code: 'ND24', label: 'Esguince de Tobillo', full: 'Esguince o distensión del tobillo' },
  { code: '8A80', label: 'Migraña', full: 'Migraña' },
  { code: 'BA00', label: 'Hipertensión Esencial', full: 'Hipertensión esencial' },
  { code: '5A11', label: 'Diabetes Mellitus Tipo 2', full: 'Diabetes mellitus tipo 2' },
  { code: 'CA40', label: 'Neumonía', full: 'Neumonía' },
  { code: 'MD81', label: 'Dolor Abdominal', full: 'Dolor abdominal' },
  { code: 'QA00', label: 'Examen Médico General', full: 'Examen médico general' },
];

export interface Cie10ContextModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (codigo: string, diagnosticoLine: string) => void;
  theme?: Theme;
  targetFieldLabel?: string;
}

/**
 * Cie10ContextModal — Selector Contextual Rápido de Diagnósticos CIE-10 / CIE-11
 *
 * Permite buscar instantáneamente entre 11,000 códigos CIE-10 oficiales o 37 CIE-11 de urgencias
 * o seleccionar de los chips rápidos sin perder la posición ni el contexto de edición.
 */
export function Cie10ContextModal({
  isOpen,
  onClose,
  onSelect,
  theme,
  targetFieldLabel,
}: Cie10ContextModalProps) {
  void theme;
  const { count, loading, ready, search } = useCie10Catalog();
  const [catalogVersion, setCatalogVersion] = useState<'cie10' | 'cie11'>('cie10');
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (isOpen) {
      preloadCie10Catalog();
      setQuery('');
      setHighlightedIndex(-1);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Cierre global con tecla Escape aunque el foco esté fuera del input
  useEffect(() => {
    if (!isOpen) return;
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    if (catalogVersion === 'cie11') {
      if (!query.trim()) return CIE11_URGENCIAS.slice(0, 15);
      return searchCie11Urgencias(query, 25);
    }
    if (query.trim().length < 2) return [];
    if (ready) return search(query, 25);
    return searchCie10UrgenciasFallback(query, 15);
  }, [query, ready, search, catalogVersion]);

  useEffect(() => {
    setHighlightedIndex(results.length > 0 ? 0 : -1);
  }, [results]);

  const handleSelect = (code: string, desc: string) => {
    onSelect(code, formatDiagnosticoCie10(code, desc));
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }

    if (results.length === 0) return;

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
    }
  };

  useEffect(() => {
    if (highlightedIndex >= 0 && listRef.current) {
      const activeEl = listRef.current.children[highlightedIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Buscador Contextual CIE-10"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Cabecera del Modal */}
        <div className="bg-[#1F4E79] text-white px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
              <Search className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-wide flex items-center gap-2">
                <span>Selector Contextual {catalogVersion === 'cie11' ? 'CIE-11' : 'CIE-10'}</span>
                {targetFieldLabel && (
                  <span className="text-[11px] font-normal text-blue-200 bg-white/10 px-2 py-0.5 rounded">
                    Campo: {targetFieldLabel}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-blue-100/80">
                {catalogVersion === 'cie11'
                  ? `${CIE11_URGENCIAS.length} diagnósticos de alta frecuencia CIE-11 (OMS)`
                  : '11,000+ diagnósticos indexados · Navegación por teclado (↑ ↓ Enter)'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex border border-white/30 rounded-md overflow-hidden text-xs bg-white/10">
              <button
                type="button"
                onClick={() => setCatalogVersion('cie10')}
                className={`px-2.5 py-1 font-bold transition-colors ${
                  catalogVersion === 'cie10' ? 'bg-white text-[#1F4E79]' : 'text-white hover:bg-white/20'
                }`}
              >
                CIE-10
              </button>
              <button
                type="button"
                onClick={() => setCatalogVersion('cie11')}
                className={`px-2.5 py-1 font-bold transition-colors ${
                  catalogVersion === 'cie11' ? 'bg-white text-[#1F4E79]' : 'text-white hover:bg-white/20'
                }`}
              >
                CIE-11
              </button>
            </div>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-white/20 text-white/90 hover:text-white transition min-h-[36px] min-w-[36px] flex items-center justify-center"
              title="Cerrar (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Input de Búsqueda */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 shrink-0">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                catalogVersion === 'cie11'
                  ? 'Buscar código o diagnóstico CIE-11...'
                  : 'Buscar código CIE-10 o diagnóstico (ej. J06.9, neumonía)...'
              }
              className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F4E79] min-h-[44px]"
              autoComplete="off"
            />
            {loading && (
              <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-[#1F4E79] dark:text-blue-400" />
            )}
            {query && !loading && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 min-h-[36px] min-w-[36px] flex items-center justify-center"
                title="Limpiar búsqueda"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Cuerpo con Resultados o Chips Rápidos de Urgencias */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Si hay resultados de búsqueda */}
          {results.length > 0 ? (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Resultados ({results.length} de{' '}
                {catalogVersion === 'cie11'
                  ? CIE11_URGENCIAS.length
                  : count > 0
                    ? count
                    : '10,982'}{' '}
                diagnósticos)
              </p>
              <ul ref={listRef} className="space-y-1" role="listbox">
                {results.map((item, idx) => {
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <li
                      key={`${item.code}-${idx}`}
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelect(item.code, item.desc)}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={`px-3 py-2 rounded-lg cursor-pointer flex items-start gap-3 transition min-h-[40px] ${
                        isHighlighted
                          ? 'bg-[#1F4E79] text-white shadow-xs'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span
                        className={`font-mono font-bold text-xs px-2 py-0.5 rounded shrink-0 ${
                          isHighlighted
                            ? 'bg-white/20 text-white'
                            : 'bg-blue-50 dark:bg-blue-950/60 text-[#1F4E79] dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                        }`}
                      >
                        {item.code}
                      </span>
                      <span className="text-xs font-medium leading-snug flex-1">
                        {item.desc}
                      </span>
                      {isHighlighted && (
                        <span className="text-[10px] text-blue-200 shrink-0 self-center">
                          Presione Enter
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : query.trim().length >= 2 ? (
            <div className="text-center py-8 text-slate-500 dark:text-slate-400 space-y-1">
              <p className="text-sm font-semibold">No se encontraron diagnósticos para "{query}"</p>
              <p className="text-xs text-slate-400">Pruebe con sinónimos o seleccione de los atajos rápidos de urgencias</p>
            </div>
          ) : null}

          {/* 12 Chips Rápidos de Urgencias (Siempre visibles si no hay búsqueda activa) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <ListFilter className="w-3.5 h-3.5 text-amber-500" />
                <span>12 Atajos Rápidos de Urgencias</span>
              </span>
              <span className="text-[10px] text-slate-400">Clic para insertar diagnóstico</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(catalogVersion === 'cie11' ? EMERGENCY_CIE11_CHIPS : EMERGENCY_FAST_CHIPS).map((chip) => (
                <button
                  key={chip.code}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(chip.code, chip.full)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#1F4E79] dark:hover:border-blue-400 bg-white dark:bg-slate-800/60 hover:bg-blue-50/50 dark:hover:bg-slate-800 text-left transition flex items-center justify-between gap-2 min-h-[44px] group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#1F4E79] dark:text-blue-300 group-hover:underline">
                        {chip.code}
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                        {chip.label}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                      {chip.full}
                    </p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1F4E79] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Pie de Página del Modal */}
        <div className="px-4 py-2.5 bg-slate-100 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>Atajos: ↑ ↓ Navegar · Enter Seleccionar · Esc Cerrar</span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition min-h-[36px]"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
