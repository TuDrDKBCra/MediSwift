import { useState, useRef, useEffect } from 'react';
import type { FC } from 'react';
import type { Theme } from '../../types';
import { Cie9Service, type Cie9Item } from '../../services/cie9Service';
import { Search, X, Plus } from '../../constants/icons';

interface Props {
  selectedItems?: Cie9Item[];
  onChange: (items: Cie9Item[]) => void;
  theme?: Theme;
  readOnly?: boolean;
}

export const Cie9Selector: FC<Props> = ({
  selectedItems = [],
  onChange,
  theme,
  readOnly = false,
}) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const results = Cie9Service.search(query, 8);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleSelect = (item: Cie9Item) => {
    if (selectedItems.some((i) => i.codigo === item.codigo)) {
      setIsOpen(false);
      setQuery('');
      return;
    }
    onChange([...selectedItems, item]);
    setIsOpen(false);
    setQuery('');
  };

  const handleRemove = (codigo: string) => {
    if (readOnly) return;
    onChange(selectedItems.filter((i) => i.codigo !== codigo));
  };

  return (
    <div className="space-y-2" ref={containerRef}>
      <div className="flex items-center justify-between">
        <label className={`text-xs font-bold uppercase tracking-wider ${theme?.muted || 'text-slate-600 dark:text-slate-400'}`}>
          Procedimientos e Intervenciones Quirúrgicas (CIE-9-MC)
        </label>
        <span className="text-[10px] text-slate-400">
          {selectedItems.length} {selectedItems.length === 1 ? 'registrado' : 'registrados'}
        </span>
      </div>

      {!readOnly && (
        <div className="relative">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIsOpen(true);
              }}
              onFocus={() => setIsOpen(true)}
              placeholder="Buscar procedimiento por código o descripción (ej. 86.59 sutura, 89.52 ECG)..."
              className={`w-full text-xs rounded-xl border pl-9 pr-4 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${theme?.input || 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'}`}
            />
          </div>

          {isOpen && results.length > 0 && (
            <div className={`absolute left-0 right-0 mt-1 z-30 max-h-56 overflow-y-auto rounded-xl border shadow-xl divide-y ${theme?.panel || 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 divide-slate-100 dark:divide-slate-800'}`}>
              {results.map((item) => {
                const isSelected = selectedItems.some((i) => i.codigo === item.codigo);
                return (
                  <button
                    key={item.codigo}
                    type="button"
                    onClick={() => handleSelect(item)}
                    disabled={isSelected}
                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-3 transition ${
                      isSelected
                        ? 'opacity-50 cursor-not-allowed bg-slate-50 dark:bg-slate-800/50'
                        : 'hover:bg-blue-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-blue-700 dark:text-blue-300">
                          {item.codigo}
                        </span>
                        {item.categoria && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {item.categoria}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                        {item.descripcion}
                      </p>
                    </div>
                    {!isSelected ? (
                      <Plus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    ) : (
                      <span className="text-[10px] text-slate-400">Añadido</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Lista de chips de procedimientos seleccionados */}
      {selectedItems.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {selectedItems.map((item) => (
            <span
              key={item.codigo}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-900/60 shadow-xs"
            >
              <span className="font-mono font-bold text-[11px] text-blue-900 dark:text-blue-100">
                {item.codigo}
              </span>
              <span className="max-w-[280px] sm:max-w-xs truncate text-[11px]">
                {item.descripcion}
              </span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleRemove(item.codigo)}
                  className="p-0.5 rounded-md hover:bg-blue-200 dark:hover:bg-blue-800 text-blue-700 dark:text-blue-300 transition"
                  title="Eliminar procedimiento"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-slate-400 italic">
          Sin procedimientos CIE-9-MC registrados.
        </p>
      )}
    </div>
  );
};
