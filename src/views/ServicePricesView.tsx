import { useState, useMemo } from 'react';
import type { Theme } from '../types';
import type { ServiceCategory, ServicePrice } from '../types/settings';
import { SERVICE_CATEGORY_LABELS } from '../types/settings';
import { HisPanel } from '../components/ui/HisPanel';
import { useServicePrices } from '../hooks/useServicePrices';
import { useInsurerFormats } from '../hooks/useInsurerFormats';
import {
  DollarSign,
  Plus,
  Pencil,
  Shield,
  Search,
  Copy,
  Trash2,
  LayoutGrid,
} from '../constants/icons';
import {
  DEFAULT_TABULADOR_INSURERS,
  normalizeInsurerKey,
  resolveServicePrice,
} from '../utils/insurerPriceResolver';

interface Props {
  theme: Theme;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

const CATEGORIES = Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[];

export function ServicePricesView({ theme, onNotify }: Props) {
  const { prices, loading, savePrices } = useServicePrices(true);
  const { insurers } = useInsurerFormats(true);

  const [draft, setDraft] = useState<ServicePrice[]>([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedInsurerKey, setSelectedInsurerKey] = useState<string>('particular');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'individual' | 'matriz'>('individual');

  // Unifica las aseguradoras del catálogo sincronizado (AcheSwift <-> MediSwift) con el tabulador
  const availableInsurers = useMemo(() => {
    const sourceList =
      insurers.length > 0
        ? insurers.map((ins) => {
            const key = normalizeInsurerKey(ins.nombre || ins.id);
            const known = DEFAULT_TABULADOR_INSURERS.find((d) => d.key === key);
            return {
              key,
              label: ins.nombre,
              badgeClass: known?.badgeClass || 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',
            };
          })
        : [...DEFAULT_TABULADOR_INSURERS];

    const deduped: { key: string; label: string; badgeClass: string }[] = [];
    for (const item of sourceList) {
      if (!deduped.some((d) => d.key === item.key)) {
        deduped.push(item);
      }
    }
    return deduped;
  }, [insurers]);

  const activeInsurerObj = useMemo(() => {
    return availableInsurers.find((i) => i.key === selectedInsurerKey) || availableInsurers[0];
  }, [availableInsurers, selectedInsurerKey]);

  const list = editing ? draft : prices;

  const startEdit = () => {
    setDraft(prices.map((p) => ({
      ...p,
      preciosPorAseguradora: p.preciosPorAseguradora ? { ...p.preciosPorAseguradora } : {},
    })));
    setEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await savePrices(draft);
      setEditing(false);
      onNotify('Tabuladores y precios de aseguradoras actualizados');
    } catch {
      onNotify('No se pudieron guardar los precios', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateBasePrice = (id: string, precio: number) => {
    setDraft((items) =>
      items.map((p) => (p.id === id ? { ...p, precio } : p)),
    );
  };

  const updateInsurerPrice = (id: string, insurerKey: string, precio: number | null) => {
    setDraft((items) =>
      items.map((p) => {
        if (p.id !== id) return p;
        const nextMap = { ...(p.preciosPorAseguradora || {}) };
        if (precio === null || isNaN(precio) || precio < 0) {
          delete nextMap[insurerKey];
        } else {
          nextMap[insurerKey] = precio;
        }
        return { ...p, preciosPorAseguradora: nextMap };
      }),
    );
  };

  const updateItemDetails = (id: string, patch: Partial<ServicePrice>) => {
    setDraft((items) => items.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addItem = () => {
    const newId = `srv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setDraft((items) => [
      ...items,
      {
        id: newId,
        nombre: 'Nuevo servicio médico',
        categoria: 'otro',
        precio: 0,
        preciosPorAseguradora: {},
        activo: true,
      },
    ]);
    setEditing(true);
  };

  // Herramienta: Aplicar ajuste porcentual en lote para la aseguradora activa
  const handleApplyBatchAdjustment = (multiplier: number) => {
    if (selectedInsurerKey === 'particular') return;
    setDraft((items) =>
      items.map((p) => {
        const base = Number(p.precio || 0);
        const calculated = Math.round(base * multiplier * 100) / 100;
        const nextMap = { ...(p.preciosPorAseguradora || {}), [selectedInsurerKey]: calculated };
        return { ...p, preciosPorAseguradora: nextMap };
      }),
    );
    onNotify(`Ajuste de ${(multiplier - 1) * 100 > 0 ? '+' : ''}${Math.round((multiplier - 1) * 100)}% aplicado a ${activeInsurerObj.label}`);
  };

  // Herramienta: Copiar precios base a la aseguradora activa
  const handleCopyBaseToInsurer = () => {
    if (selectedInsurerKey === 'particular') return;
    setDraft((items) =>
      items.map((p) => {
        const base = Number(p.precio || 0);
        const nextMap = { ...(p.preciosPorAseguradora || {}), [selectedInsurerKey]: base };
        return { ...p, preciosPorAseguradora: nextMap };
      }),
    );
    onNotify(`Precios base copiados al tabulador de ${activeInsurerObj.label}`);
  };

  // Filtrado por texto
  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter((p) => p.nombre.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q));
  }, [list, searchQuery]);

  const grouped = useMemo(() => {
    return CATEGORIES.map((cat) => ({
      cat,
      items: filteredList.filter((p) => p.categoria === cat),
    })).filter((g) => g.items.length > 0);
  }, [filteredList]);

  return (
    <div className="space-y-4">
      {/* Encabezado del Tabulador de Precios */}
      <HisPanel
        title="Tabuladores de Precios y Convenios de Aseguradoras"
        subtitle="Configuración individualizada de tarifas, montos y cobros por aseguradora para el hospital"
        actions={
          editing ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(false)} className="his-btn-secondary">
                Cancelar
              </button>
              <button type="button" onClick={handleSave} disabled={saving} className="his-btn-primary">
                {saving ? 'Guardando…' : 'Guardar Tabuladores'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'individual' ? 'matriz' : 'individual'))}
                className="his-btn-secondary text-xs"
                title="Alternar entre vista de aseguradora y matriz comparativa"
              >
                <LayoutGrid className="w-4 h-4" />
                <span>{viewMode === 'individual' ? 'Ver Matriz Comparativa' : 'Ver por Aseguradora'}</span>
              </button>
              <button type="button" onClick={startEdit} className="his-btn-primary">
                <Pencil className="w-4 h-4" strokeWidth={1.75} />
                Editar Tabulador
              </button>
            </div>
          )
        }
      >
        {loading ? (
          <p className={theme.muted}>Cargando tabuladores y tarifas hospitalarias…</p>
        ) : (
          <div className="space-y-4">
            {/* Barra de Filtros y Selector de Aseguradora */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
              {/* Pestañas de Aseguradoras */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                {availableInsurers.map((ins) => {
                  const isSelected = selectedInsurerKey === ins.key;
                  return (
                    <button
                      key={ins.key}
                      type="button"
                      onClick={() => setSelectedInsurerKey(ins.key)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'bg-mdc-blue text-white shadow-md'
                          : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {ins.key === 'particular' ? (
                        <DollarSign className="w-3.5 h-3.5" />
                      ) : (
                        <Shield className="w-3.5 h-3.5 text-mdc-teal" />
                      )}
                      <span>{ins.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Búsqueda rápida */}
              <div className="relative min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder=""
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full text-xs rounded-xl pl-8 pr-3 py-2 border ${theme.input}`}
                />
              </div>
            </div>

            {/* Panel de Convenio Activo / Herramientas en Bloque */}
            {selectedInsurerKey !== 'particular' && (
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-500/10 via-teal-500/10 to-purple-500/10 border border-blue-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-lg font-black border ${activeInsurerObj.badgeClass}`}>
                    {activeInsurerObj.label}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    Los montos editados aquí se aplicarán exclusivamente cuando el paciente pertenezca a esta aseguradora.
                  </span>
                </div>

                {editing && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyBaseToInsurer}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 font-bold text-[11px] flex items-center gap-1 transition"
                      title="Copiar todos los precios base como punto de partida"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copiar desde Base</span>
                    </button>

                    <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => handleApplyBatchAdjustment(1.10)}
                        className="px-2 py-1 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
                        title="Incrementar 10% sobre la tarifa base"
                      >
                        +10%
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyBatchAdjustment(1.20)}
                        className="px-2 py-1 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
                        title="Incrementar 20% sobre la tarifa base"
                      >
                        +20%
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyBatchAdjustment(0.90)}
                        className="px-2 py-1 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-amber-600"
                        title="Descuento de 10% de convenio respecto a la tarifa base"
                      >
                        -10%
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Botón para agregar nuevo servicio */}
            {editing && (
              <button type="button" onClick={addItem} className="his-btn-secondary text-xs">
                <Plus className="w-4 h-4" strokeWidth={2} />
                Agregar Nuevo Servicio al Catálogo
              </button>
            )}

            {/* VISTA POR ASEGURADORA */}
            {viewMode === 'individual' && (
              <div className="space-y-6">
                {grouped.map(({ cat, items }) => (
                  <div key={cat} className="space-y-2">
                    <h3 className={`text-xs font-black uppercase tracking-wider mb-2 flex items-center gap-2 ${theme.text}`}>
                      <DollarSign className="w-4 h-4 text-mdc-teal" strokeWidth={2} />
                      {SERVICE_CATEGORY_LABELS[cat]} ({items.length})
                    </h3>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className={`text-left text-[11px] uppercase tracking-wider ${theme.muted} bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800`}>
                            <th className="py-2.5 px-3">Servicio / Concepto</th>
                            <th className="py-2.5 px-3">Tarifa Base (Particular)</th>
                            {selectedInsurerKey !== 'particular' && (
                              <th className="py-2.5 px-3">
                                Tarifa Convenio ({activeInsurerObj.label})
                              </th>
                            )}
                            <th className="py-2.5 px-3">Estado</th>
                            {editing && <th className="py-2.5 px-3 text-right">Acciones</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {items.map((item) => {
                            const resolved = resolveServicePrice(item, activeInsurerObj.label);
                            const hasCustom = item.preciosPorAseguradora?.[selectedInsurerKey] !== undefined;

                            return (
                              <tr
                                key={item.id}
                                className="border-b border-slate-100 dark:border-slate-800 hover:bg-blue-50/30 dark:hover:bg-slate-800/40 transition"
                              >
                                <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                                  {editing ? (
                                    <input
                                      value={item.nombre}
                                      onChange={(e) => updateItemDetails(item.id, { nombre: e.target.value })}
                                      className={`w-full px-2.5 py-1.5 border rounded-lg text-xs font-bold ${theme.input}`}
                                    />
                                  ) : (
                                    item.nombre
                                  )}
                                </td>

                                <td className="py-2.5 px-3 font-mono text-xs">
                                  {editing && selectedInsurerKey === 'particular' ? (
                                    <div className="flex items-center gap-1">
                                      <span className="text-slate-400 font-bold">$</span>
                                      <input
                                        type="number"
                                        min={0}
                                        step={0.01}
                                        value={item.precio}
                                        onChange={(e) => updateBasePrice(item.id, parseFloat(e.target.value) || 0)}
                                        className={`w-28 px-2 py-1 border rounded-lg text-xs font-mono font-bold ${theme.input}`}
                                      />
                                    </div>
                                  ) : (
                                    <span className="font-bold text-slate-900 dark:text-white">
                                      ${Number(item.precio || 0).toFixed(2)}
                                    </span>
                                  )}
                                </td>

                                {selectedInsurerKey !== 'particular' && (
                                  <td className="py-2.5 px-3 font-mono text-xs">
                                    {editing ? (
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-slate-400 font-bold">$</span>
                                        <input
                                          type="number"
                                          min={0}
                                          step={0.01}
                                          placeholder={String(item.precio || 0)}
                                          value={item.preciosPorAseguradora?.[selectedInsurerKey] ?? ''}
                                          onChange={(e) => {
                                            const val = e.target.value === '' ? null : parseFloat(e.target.value);
                                            updateInsurerPrice(item.id, selectedInsurerKey, val);
                                          }}
                                          className={`w-28 px-2 py-1 border rounded-lg text-xs font-mono font-bold ${
                                            hasCustom
                                              ? 'border-teal-500 bg-teal-50/10 text-teal-700 dark:text-teal-300'
                                              : theme.input
                                          }`}
                                        />
                                        {hasCustom && (
                                          <button
                                            type="button"
                                            onClick={() => updateInsurerPrice(item.id, selectedInsurerKey, null)}
                                            className="text-[10px] text-red-500 hover:underline"
                                            title="Restablecer a tarifa base"
                                          >
                                            Reset
                                          </button>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-1.5">
                                        <span className={`font-bold ${hasCustom ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500'}`}>
                                          ${resolved.precio.toFixed(2)}
                                        </span>
                                        {hasCustom ? (
                                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                                            Convenio
                                          </span>
                                        ) : (
                                          <span className="text-[10px] text-slate-400 italic">
                                            (Tarifa Base)
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                )}

                                <td className="py-2.5 px-3">
                                  {editing ? (
                                    <input
                                      type="checkbox"
                                      checked={item.activo}
                                      onChange={(e) => updateItemDetails(item.id, { activo: e.target.checked })}
                                      className="rounded text-mdc-blue"
                                    />
                                  ) : (
                                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${item.activo ? 'bg-emerald-500/10 text-emerald-600' : 'bg-slate-200 dark:bg-slate-700 text-slate-500'}`}>
                                      {item.activo ? 'Activo' : 'Inactivo'}
                                    </span>
                                  )}
                                </td>

                                {editing && (
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => setDraft((prev) => prev.filter((p) => p.id !== item.id))}
                                      className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                                      title="Eliminar servicio del catálogo"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* VISTA MATRIZ COMPARATIVA */}
            {viewMode === 'matriz' && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-900 text-left uppercase text-[10px] tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2.5 px-3 font-black">Servicio</th>
                      <th className="py-2.5 px-3 font-black">Categoría</th>
                      <th className="py-2.5 px-3 font-black">Base (MXN)</th>
                      {availableInsurers
                        .filter((i) => i.key !== 'particular')
                        .map((ins) => (
                          <th key={ins.key} className="py-2.5 px-3 font-black whitespace-nowrap">
                            {ins.label}
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredList.map((item) => (
                      <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">{item.nombre}</td>
                        <td className="py-2 px-3 text-[11px] text-slate-500">{SERVICE_CATEGORY_LABELS[item.categoria]}</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-white">${Number(item.precio || 0).toFixed(2)}</td>
                        {availableInsurers
                          .filter((i) => i.key !== 'particular')
                          .map((ins) => {
                            const res = resolveServicePrice(item, ins.label);
                            return (
                              <td key={ins.key} className="py-2 px-3 font-mono text-[11px] whitespace-nowrap">
                                <span className={res.isCustom ? 'font-black text-teal-600 dark:text-teal-400' : 'text-slate-400'}>
                                  ${res.precio.toFixed(2)}
                                </span>
                              </td>
                            );
                          })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </HisPanel>
    </div>
  );
}