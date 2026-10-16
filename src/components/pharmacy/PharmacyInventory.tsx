import { useState, useMemo } from 'react';
import type { Med, Theme } from '../../types';
import { getStockLevel } from '../../utils/stockLevel';
import { Search } from '../../constants/icons';

interface Props {
  medStock: Med[];
  loading?: boolean;
  theme: Theme;
  onSelect: (med: Med) => void;
  selectedMedId?: string | null;
}

function codeOf(med: Med): string {
  const atc = (med as { codigoAtc?: string }).codigoAtc;
  return (atc || med.codigo || '—').toString();
}

export function PharmacyInventory({ medStock, loading, theme, onSelect, selectedMedId }: Props) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filter, setFilter] = useState<'todos' | 'disponible' | 'bajo' | 'agotado'>('todos');

  // Debounce de 150ms para búsqueda instantánea sin lag
  const handleSearchChange = (val: string) => {
    setSearch(val);
    const trimmed = val.trim();
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 150);
    return () => clearTimeout(timer);
  };

  const filtered = useMemo(() => {
    const q = (debouncedSearch || search).toLowerCase().trim();
    return medStock.filter((m) => {
      const code = codeOf(m).toLowerCase();
      const match =
        !q ||
        m.nombre.toLowerCase().includes(q) ||
        m.presentacion.toLowerCase().includes(q) ||
        code.includes(q) ||
        m.codigo.toLowerCase().includes(q) ||
        (m.categoria ?? '').toLowerCase().includes(q);
      if (!match) return false;
      const level = getStockLevel(m.stock).level;
      if (filter === 'disponible') return level === 'alto' || level === 'medio';
      if (filter === 'bajo') return level === 'bajo' || level === 'critico';
      if (filter === 'agotado') return level === 'agotado';
      return true;
    });
  }, [medStock, debouncedSearch, search, filter]);

  // Selección directa si el lector de código de barras envía 'Enter' y hay coincidencia exacta
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered.length === 1 && filtered[0].stock > 0) {
        onSelect(filtered[0]);
      }
    }
  };

  if (loading) {
    return <p className={`text-sm ${theme.muted} py-4`}>Cargando inventario de farmacia…</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.muted}`} />
          <input
            type="search"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Código ATC/internacional, lector de barras, nombre…"
            className={`w-full pl-10 pr-3 py-2 text-sm border rounded-lg ${theme.input} min-h-[44px]`}
            autoComplete="off"
          />
        </div>
        <div className="flex gap-1 flex-wrap">
          {(
            [
              ['todos', 'Todos'],
              ['disponible', 'Disponible'],
              ['bajo', 'Stock bajo'],
              ['agotado', 'Agotado'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded border min-h-[38px] ${
                filter === key ? 'bg-mdc-blue text-white border-mdc-blue' : `${theme.input} hover:opacity-80`
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className={`overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border ${theme.border}`}>
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 z-10 hidden sm:table-header-group">
            <tr className={`text-left text-[10px] uppercase ${theme.muted}`}>
              <th className="py-2 px-3">Código</th>
              <th className="py-2 px-3">Medicamento</th>
              <th className="py-2 px-3 text-right">Stock</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((med) => {
              const stock = getStockLevel(med.stock);
              const disabled = med.stock <= 0;
              return (
                <tr key={med.id}>
                  <td colSpan={3} className="p-0">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onSelect(med)}
                      className={`w-full flex flex-col sm:grid sm:grid-cols-[7rem_1fr_auto] gap-1 sm:gap-2 items-start sm:items-center text-left px-3 py-2.5 min-h-[48px] border-b transition ${
                        disabled
                          ? 'opacity-50 cursor-not-allowed'
                          : selectedMedId === med.id
                            ? 'bg-mdc-blue/10 border-mdc-blue'
                            : `hover:bg-slate-50 dark:hover:bg-slate-700/40 ${theme.border}`
                      }`}
                    >
                      <div className="flex items-center justify-between w-full sm:w-auto">
                        <span className="font-mono text-xs font-bold text-mdc-blue">{codeOf(med)}</span>
                        <span className={`sm:hidden text-xs font-black px-2 py-0.5 rounded border shrink-0 ${stock.badge}`}>
                          {med.stock} {med.unidad ?? 'uds'}
                        </span>
                      </div>
                      <span className="min-w-0 w-full">
                        <span className={`block font-semibold text-sm truncate ${theme.text}`}>{med.nombre}</span>
                        <span className={`block text-[11px] truncate ${theme.muted}`}>{med.presentacion}</span>
                      </span>
                      <span className={`hidden sm:inline-block text-xs font-black px-2 py-0.5 rounded border shrink-0 ${stock.badge}`}>
                        {med.stock} {med.unidad ?? 'uds'}
                      </span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 && (
        <p className={`text-sm text-center py-6 ${theme.muted}`}>No hay medicamentos que coincidan</p>
      )}
    </div>
  );
}
