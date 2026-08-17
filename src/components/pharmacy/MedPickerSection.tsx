import { useMemo, useState } from 'react';
import type { Med, Theme } from '../../types';
import { getStockLevel } from '../../utils/stockLevel';
import { PosologyCombobox } from './PosologyCombobox';
import { Plus } from '../../constants/icons';

function rankMed(med: Med, query: string): number {
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  const n = med.nombre.toLowerCase();
  const p = med.presentacion.toLowerCase();
  const c = med.codigo.toLowerCase();
  if (c === q || c.startsWith(q)) return 0;
  if (n.startsWith(q)) return 1;
  if (n.includes(q)) return 2;
  if (c.includes(q)) return 2;
  if (p.includes(q)) return 3;
  return 99;
}

interface Props {
  medStock: Med[];
  theme: Theme;
  readOnly?: boolean;
  onAdd: (med: Med, posology: string, cantidad: number) => void;
}

export function MedPickerSection({ medStock, theme, readOnly, onAdd }: Props) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Med | null>(null);
  const [posology, setPosology] = useState('');
  const [cantidad, setCantidad] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim();
    return [...medStock]
      .filter((m) => m.stock > 0)
      .map((m) => ({ med: m, rank: rankMed(m, q) }))
      .filter((x) => !q || x.rank < 99)
      .sort((a, b) => a.rank - b.rank || a.med.nombre.localeCompare(b.med.nombre, 'es'))
      .slice(0, 30)
      .map((x) => x.med);
  }, [medStock, search]);

  const handleAdd = () => {
    if (!selected || !posology.trim() || readOnly) return;
    onAdd(selected, posology.trim(), Math.max(1, cantidad));
    setPosology('');
    setCantidad(1);
    setSelected(null);
    setSearch('');
  };

  return (
    <div className={`p-4 rounded-xl border ${theme.border} ${theme.panelAlt} space-y-4`}>
      <h3 className={`text-sm font-bold ${theme.text}`}>Agregar medicamento con posología</h3>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        disabled={readOnly}
        placeholder="Código ATC/internacional, nombre o presentación…"
        className={`w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
      />

      <ul className={`max-h-56 overflow-y-auto rounded-lg border divide-y ${theme.border}`}>
        {filtered.length === 0 ? (
          <li className={`p-4 text-sm text-center ${theme.muted}`}>Sin coincidencias en inventario</li>
        ) : (
          filtered.map((med) => {
            const stock = getStockLevel(med.stock);
            const active = selected?.id === med.id;
            return (
              <li key={med.id}>
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => setSelected(med)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition ${
                    active ? 'bg-mdc-blue/15 dark:bg-mdc-teal/20' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
                  }`}
                >
                  <span className="font-mono text-xs font-bold text-mdc-blue shrink-0 w-20">{med.codigo}</span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold truncate ${theme.text}`}>{med.nombre}</p>
                    <p className={`text-xs truncate ${theme.muted}`}>{med.presentacion}</p>
                  </div>
                  <span className={`shrink-0 text-xs font-black px-2 py-0.5 rounded border ${stock.badge}`}>
                    {med.stock} {med.unidad ?? 'uds'}
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>

      {selected && (
        <div className={`p-3 rounded-lg border ${theme.border} space-y-3`}>
          <p className="font-mono text-xs font-bold text-mdc-blue">{selected.codigo}</p>
          <p className={`text-sm font-bold ${theme.text}`}>{selected.nombre}</p>
          <p className={`text-xs ${theme.muted}`}>{selected.presentacion}</p>
          <PosologyCombobox theme={theme} value={posology} onChange={setPosology} disabled={readOnly} />
          <label className={`flex items-center gap-2 text-sm ${theme.text}`}>
            <span className="font-semibold">Cantidad</span>
            <input
              type="number"
              min={1}
              max={selected.stock}
              value={cantidad}
              disabled={readOnly}
              onChange={(e) => setCantidad(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className={`w-20 px-2 py-1 border rounded ${theme.input}`}
            />
          </label>
          {!readOnly && (
            <button
              type="button"
              onClick={handleAdd}
              disabled={!posology.trim()}
              className="his-btn-primary"
            >
              <Plus className="w-4 h-4" strokeWidth={2} />
              Agregar a la receta
            </button>
          )}
        </div>
      )}
    </div>
  );
}