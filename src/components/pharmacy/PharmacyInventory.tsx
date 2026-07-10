import { useState, useMemo } from 'react';
import type { Med, Theme } from '../../types';
import { MedThumbnail } from './MedThumbnail';
import { getStockLevel } from '../../utils/stockLevel';

interface Props {
  medStock: Med[];
  loading?: boolean;
  theme: Theme;
  onSelect: (med: Med) => void;
}

export function PharmacyInventory({ medStock, loading, theme, onSelect }: Props) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'todos' | 'disponible' | 'bajo' | 'agotado'>('todos');

  const filtered = useMemo(() => {
    return medStock.filter((m) => {
      const q = search.toLowerCase();
      const match =
        m.nombre.toLowerCase().includes(q) ||
        m.presentacion.toLowerCase().includes(q) ||
        (m.categoria ?? '').toLowerCase().includes(q);
      if (!match) return false;
      const level = getStockLevel(m.stock).level;
      if (filter === 'disponible') return level === 'alto' || level === 'medio';
      if (filter === 'bajo') return level === 'bajo' || level === 'critico';
      if (filter === 'agotado') return level === 'agotado';
      return true;
    });
  }, [medStock, search, filter]);

  if (loading) {
    return <p className={`text-sm ${theme.muted} py-4`}>Cargando inventario de farmacia…</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar medicamento…"
          className={`flex-1 min-w-[200px] px-3 py-2 text-sm border rounded-lg ${theme.input}`}
        />
        <div className="flex gap-1 flex-wrap">
          {([
            ['todos', 'Todos'],
            ['disponible', 'Disponible'],
            ['bajo', 'Stock bajo'],
            ['agotado', 'Agotado'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded border ${
                filter === key ? 'bg-mdc-blue text-white border-mdc-blue' : `${theme.input} hover:opacity-80`
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-3 text-[10px] uppercase font-bold text-slate-500 flex-wrap">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Alto</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-mdc-gold" /> Medio</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /> Bajo</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> Crítico</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-500" /> Agotado</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
        {filtered.map((med) => {
          const stock = getStockLevel(med.stock);
          const disabled = med.stock <= 0;
          return (
            <button
              key={med.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(med)}
              className={`flex gap-3 p-3 rounded-lg border text-left transition ${
                disabled
                  ? 'opacity-50 cursor-not-allowed border-slate-300'
                  : `hover:border-mdc-blue hover:shadow-md ${theme.panel} hover:scale-[1.01]`
              }`}
            >
              <MedThumbnail med={med} />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm leading-tight truncate">{med.nombre}</div>
                <div className={`text-xs mt-0.5 ${theme.muted} line-clamp-2`}>{med.presentacion}</div>
                {med.categoria && (
                  <div className="text-[10px] text-mdc-blue font-semibold mt-1">{med.categoria}</div>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <span className={`text-xs font-black px-2 py-0.5 rounded border ${stock.badge}`}>
                    {med.stock} {med.unidad ?? 'uds'}
                  </span>
                  <span className={`text-[10px] font-bold ${stock.text}`}>{stock.label}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className={`text-sm text-center py-6 ${theme.muted}`}>No hay medicamentos que coincidan</p>
      )}
    </div>
  );
}