import { useState } from 'react';
import type { Theme } from '../types';
import type { ServiceCategory, ServicePrice } from '../types/settings';
import { SERVICE_CATEGORY_LABELS } from '../types/settings';
import { HisPanel } from '../components/ui/HisPanel';
import { useServicePrices } from '../hooks/useServicePrices';
import { DollarSign, Plus, Pencil } from '../constants/icons';

interface Props {
  theme: Theme;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

const CATEGORIES = Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[];

export function ServicePricesView({ theme, onNotify }: Props) {
  const { prices, loading, savePrices } = useServicePrices(true);
  const [draft, setDraft] = useState<ServicePrice[]>([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const list = editing ? draft : prices;

  const startEdit = () => {
    setDraft(prices.map((p) => ({ ...p })));
    setEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await savePrices(draft);
      setEditing(false);
      onNotify('Precios de servicios actualizados');
    } catch {
      onNotify('No se pudieron guardar los precios', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateItem = (id: string, patch: Partial<ServicePrice>) => {
    setDraft((items) => items.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addItem = () => {
    setDraft((items) => [
      ...items,
      {
        id: crypto.randomUUID(),
        nombre: 'Nuevo servicio',
        categoria: 'otro',
        precio: 0,
        activo: true,
      },
    ]);
    setEditing(true);
  };

  const grouped = CATEGORIES.map((cat) => ({
    cat,
    items: list.filter((p) => p.categoria === cat),
  })).filter((g) => g.items.length > 0);

  return (
    <HisPanel
      title="Precios de servicios"
      subtitle="Tarifas del hospital para cargos en la pestaña Finanzas y cobranza (no llenan informes médicos)"
      actions={
        editing ? (
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditing(false)} className="his-btn-secondary">
              Cancelar
            </button>
            <button type="button" onClick={handleSave} disabled={saving} className="his-btn-primary">
              {saving ? 'Guardando…' : 'Guardar precios'}
            </button>
          </div>
        ) : (
          <button type="button" onClick={startEdit} className="his-btn-primary">
            <Pencil className="w-4 h-4" strokeWidth={1.75} />
            Editar precios
          </button>
        )
      }
    >
      {loading ? (
        <p className={theme.muted}>Cargando tarifario…</p>
      ) : (
        <>
          {editing && (
            <button type="button" onClick={addItem} className="his-btn-secondary mb-4">
              <Plus className="w-4 h-4" strokeWidth={2} />
              Agregar servicio
            </button>
          )}

          <div className="space-y-6">
            {grouped.map(({ cat, items }) => (
              <div key={cat}>
                <h3 className={`text-sm font-bold uppercase tracking-wide mb-2 flex items-center gap-2 ${theme.text}`}>
                  <DollarSign className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                  {SERVICE_CATEGORY_LABELS[cat]}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm his-data-table">
                    <thead>
                      <tr className={`text-left text-xs uppercase tracking-wide ${theme.muted} border-b`}>
                        <th className="py-2 pr-4">Servicio</th>
                        <th className="py-2 pr-4">Precio (MXN)</th>
                        <th className="py-2">Activo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr key={item.id} className="border-b border-slate-100 dark:border-slate-700">
                          <td className="py-2 pr-4">
                            {editing ? (
                              <input
                                value={item.nombre}
                                onChange={(e) => updateItem(item.id, { nombre: e.target.value })}
                                className={`w-full px-2 py-1 border rounded text-sm ${theme.input}`}
                              />
                            ) : (
                              item.nombre
                            )}
                          </td>
                          <td className="py-2 pr-4">
                            {editing ? (
                              <input
                                type="number"
                                min={0}
                                step={0.01}
                                value={item.precio}
                                onChange={(e) => updateItem(item.id, { precio: parseFloat(e.target.value) || 0 })}
                                className={`w-28 px-2 py-1 border rounded text-sm font-mono ${theme.input}`}
                              />
                            ) : (
                              <span className="font-mono">${item.precio.toFixed(2)}</span>
                            )}
                          </td>
                          <td className="py-2">
                            {editing ? (
                              <input
                                type="checkbox"
                                checked={item.activo}
                                onChange={(e) => updateItem(item.id, { activo: e.target.checked })}
                              />
                            ) : (
                              <span className={item.activo ? 'text-emerald-600' : 'text-slate-400'}>
                                {item.activo ? 'Sí' : 'No'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </HisPanel>
  );
}