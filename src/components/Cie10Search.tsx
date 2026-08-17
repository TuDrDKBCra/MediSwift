import { useEffect, useMemo, useState } from 'react';
import type { Theme } from '../types';
import { Search, X, Loader2 } from '../constants/icons';
import { formatDiagnosticoCie10 } from '../utils/cie10Search';
import { useCie10Catalog, preloadCie10Catalog } from '../hooks/useCie10Catalog';
import { CIE10_URGENCIAS, searchCie10UrgenciasFallback } from '../data/cie10Urgencias';

interface Props {
  theme: Theme;
  readOnly?: boolean;
  codigoActual?: string;
  onSelect: (codigo: string, diagnosticoLine: string) => void;
}

export function Cie10Search({ theme, readOnly, codigoActual, onSelect }: Props) {
  const { count, loading, error, ready, search } = useCie10Catalog();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    preloadCie10Catalog();
  }, []);

  const results = useMemo(() => {
    if (query.trim().length < 2) return [];
    if (ready) return search(query, 30);
    return searchCie10UrgenciasFallback(query, 15);
  }, [query, ready, search]);

  const handleSelect = (code: string, desc: string) => {
    onSelect(code, formatDiagnosticoCie10(code, desc));
    setQuery('');
    setOpen(false);
  };

  return (
    <div className={`rounded-xl border p-3 ${theme.border} ${theme.panelAlt}`}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <Search className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} />
          <p className={`text-xs font-bold uppercase ${theme.text}`}>Buscador CIE-10</p>
        </div>
        <div className="flex items-center gap-2">
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-mdc-teal" strokeWidth={2} />}
          {codigoActual && (
            <span className="text-[10px] font-mono font-bold text-mdc-blue bg-mdc-blue/10 px-2 py-0.5 rounded">
              {codigoActual}
            </span>
          )}
        </div>
      </div>

      {!readOnly && (
        <div className="relative">
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Código (J06.9) o diagnóstico (neumonía, diabetes…)"
            className={`w-full px-3 py-2.5 pr-9 border rounded-lg text-sm ${theme.input}`}
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setOpen(false);
              }}
              className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 ${theme.muted}`}
              aria-label="Limpiar búsqueda"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}
        </div>
      )}

      {open && !readOnly && query.length >= 2 && (
        <ul className={`mt-2 max-h-64 overflow-y-auto rounded-lg border divide-y ${theme.border} ${theme.panel}`}>
          {results.length === 0 ? (
            <li className={`px-3 py-3 text-sm ${theme.muted}`}>
              {loading ? 'Cargando catálogo completo…' : 'Sin coincidencias en el catálogo CIE-10.'}
            </li>
          ) : (
            results.map((item) => (
              <li key={item.code}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.code, item.desc)}
                  className={`w-full text-left px-3 py-2.5 hover:bg-mdc-teal/10 transition ${theme.text}`}
                >
                  <span className="font-mono font-bold text-mdc-blue text-sm">{item.code}</span>
                  <span className={`block text-xs mt-0.5 ${theme.muted}`}>{item.desc}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}

      <p className={`text-[10px] mt-2 ${theme.muted}`}>
        {ready
          ? `Catálogo CIE-10 completo (${count.toLocaleString('es-MX')} códigos). Se carga una sola vez y no aumenta el tamaño inicial de la app.`
          : `Mientras carga el catálogo completo, se usan ${CIE10_URGENCIAS.length} diagnósticos frecuentes de urgencias.`}
        {error ? ` Error: ${error}` : ''}
      </p>
    </div>
  );
}