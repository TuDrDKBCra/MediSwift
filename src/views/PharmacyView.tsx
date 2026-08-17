import { useRef, useState, useMemo, useCallback } from 'react';
import type { Med, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { getStockLevel } from '../utils/stockLevel';
import { parsePharmacyExcel } from '../utils/pharmacyImport';
import { Upload, Search, AlertTriangle, Package } from '../constants/icons';
import { PharmacyRequestsPanel } from '../components/pharmacy/PharmacyRequestsPanel';
import type { PharmacyRequest } from '../types/pharmacy';
import { INVENTORY_DOC_ID } from '../constants/brandMeta';
import { openUrlPreview } from '../utils/filePreview';

interface Props {
  theme: Theme;
  medStock: Med[];
  loading: boolean;
  onUpdateMed: (med: Med) => Promise<void>;
  onImportMeds: (meds: Omit<Med, 'id'>[]) => Promise<void>;
  readOnly?: boolean;
  pharmacyRequests?: PharmacyRequest[];
  requestsLoading?: boolean;
  onAcceptRequest?: (request: PharmacyRequest) => Promise<void>;
  onDispatchRequest?: (request: PharmacyRequest) => Promise<void>;
  onNotify?: (text: string, type?: 'success' | 'error' | 'warning') => void;
}

/** Código internacional / ATC (usa codigo del inventario). */
function medInternationalCode(med: Med): string {
  const atc = (med as { codigoAtc?: string }).codigoAtc;
  return (atc || med.codigo || '—').toString();
}

export function PharmacyView({
  theme,
  medStock,
  loading,
  onUpdateMed,
  onImportMeds,
  readOnly,
  pharmacyRequests = [],
  requestsLoading,
  onAcceptRequest,
  onDispatchRequest,
  onNotify,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [importing, setImporting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStock, setEditStock] = useState('');
  const [savingStockId, setSavingStockId] = useState<string | null>(null);

  const stats = useMemo(
    () => ({
      total: medStock.length,
      bajo: medStock.filter(
        (m) => getStockLevel(m.stock).level === 'bajo' || getStockLevel(m.stock).level === 'critico',
      ).length,
      agotado: medStock.filter((m) => m.stock <= 0).length,
      controlados: medStock.filter((m) => m.esControlado).length,
    }),
    [medStock],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return medStock;
    return medStock.filter((m) => {
      const code = medInternationalCode(m).toLowerCase();
      return (
        m.nombre.toLowerCase().includes(q) ||
        code.includes(q) ||
        m.codigo.toLowerCase().includes(q) ||
        (m.categoria ?? '').toLowerCase().includes(q) ||
        (m.presentacion ?? '').toLowerCase().includes(q)
      );
    });
  }, [medStock, search]);

  const handleImport = async (file: File) => {
    setImporting(true);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parsePharmacyExcel(buffer);
      await onImportMeds(parsed);
      onNotify?.(`Importados ${parsed.length} medicamentos. Sincronización en tiempo real activa.`, 'success');
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : 'Error al importar Excel', 'error');
    } finally {
      setImporting(false);
    }
  };

  const saveStock = useCallback(
    async (med: Med) => {
      const n = Number(editStock);
      if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
        onNotify?.('Ingrese una cantidad válida (número entero ≥ 0)', 'error');
        return;
      }
      setSavingStockId(med.id);
      try {
        await onUpdateMed({ ...med, stock: n });
        setEditingId(null);
        onNotify?.(`Stock actualizado: ${med.nombre} → ${n} ${med.unidad}`);
      } catch (e) {
        console.error(e);
        onNotify?.(e instanceof Error ? e.message : 'No se pudo guardar el stock', 'error');
      } finally {
        setSavingStockId(null);
      }
    },
    [editStock, onUpdateMed, onNotify],
  );

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <PharmacyRequestsPanel
        theme={theme}
        requests={pharmacyRequests}
        loading={requestsLoading}
        medStock={medStock}
        readOnly={readOnly || (!onAcceptRequest && !onDispatchRequest)}
        onAccept={onAcceptRequest ?? (async () => {})}
        onDispatch={onDispatchRequest ?? (async () => {})}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Productos', value: stats.total, icon: Package, color: 'text-mdc-blue' },
          { label: 'Stock bajo', value: stats.bajo, icon: AlertTriangle, color: 'text-orange-500' },
          { label: 'Agotados', value: stats.agotado, icon: AlertTriangle, color: 'text-red-500' },
          { label: 'Controlados', value: stats.controlados, icon: Package, color: 'text-purple-600' },
        ].map((s) => (
          <div key={s.label} className="his-panel p-4 flex items-center gap-3">
            <s.icon className={`w-8 h-8 ${s.color}`} strokeWidth={1.5} />
            <div>
              <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
              <div className={`text-xs uppercase font-bold ${theme.muted}`}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      <HisPanel
        title="Inventario farmacia hospitalaria"
        subtitle={`Lista con código internacional / ATC — ${INVENTORY_DOC_ID}`}
        actions={
          !readOnly && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleImport(e.target.files[0])}
              />
              <button
                type="button"
                className="his-btn-secondary"
                onClick={() => {
                  openUrlPreview(
                    '/data/Plantilla_Inventario_Farmacia_MediSwift.xlsx',
                    'Plantilla_Inventario_Farmacia_MediSwift.xlsx',
                    'Plantilla inventario farmacia',
                  ).catch((e) => {
                    console.error(e);
                    onNotify?.('No se pudo abrir la vista previa de la plantilla.', 'error');
                  });
                }}
              >
                Vista previa plantilla
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={importing}
                className="his-btn-secondary"
              >
                <Upload className="w-4 h-4" strokeWidth={1.75} />
                {importing ? 'Importando…' : 'Importar Excel'}
              </button>
            </>
          )
        }
      >
        <div className="relative mb-4">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.muted}`} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código ATC/internacional, nombre, presentación o categoría…"
            className={`w-full pl-10 pr-4 py-2.5 text-sm border rounded-lg ${theme.input}`}
          />
          <p className={`text-[11px] mt-1.5 ${theme.muted}`}>
            {filtered.length} de {medStock.length} medicamentos
            {search.trim() ? ` · filtro: “${search.trim()}”` : ''}
          </p>
        </div>

        {loading ? (
          <p className={theme.muted}>Cargando inventario…</p>
        ) : (
          <div className="his-table-wrap">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className={`text-left text-[10px] uppercase tracking-wide ${theme.muted} border-b ${theme.border}`}>
                  <th className="py-2 pr-3">Código ATC / int.</th>
                  <th className="py-2 pr-3">Medicamento</th>
                  <th className="py-2 pr-3">Presentación</th>
                  <th className="py-2 pr-3">Lote / Caducidad</th>
                  <th className="py-2 pr-3 text-center">Existencia</th>
                  <th className="py-2 pr-3">Ubicación</th>
                  {!readOnly && <th className="py-2">Acción</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((med) => {
                  const stock = getStockLevel(med.stock);
                  const code = medInternationalCode(med);
                  return (
                    <tr key={med.id} className={`border-b ${theme.border} hover:bg-slate-50/80 dark:hover:bg-slate-800/40`}>
                      <td className="py-2.5 pr-3">
                        <span className="font-mono text-xs font-bold text-mdc-blue">{code}</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold">{med.nombre}</div>
                        <div className={`text-[10px] ${theme.muted}`}>{med.categoria || '—'}</div>
                        {med.esControlado && (
                          <span className="text-[10px] font-bold text-purple-600">Controlado</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-xs">{med.presentacion}</td>
                      <td className="py-2.5 pr-3 text-xs">
                        {med.lote && <div>Lote: {med.lote}</div>}
                        {med.fechaCaducidad && <div>Cad: {med.fechaCaducidad}</div>}
                        {med.estadoSemaforo && <div className="text-mdc-teal">{med.estadoSemaforo}</div>}
                      </td>
                      <td className="py-2.5 pr-3 text-center">
                        {editingId === med.id ? (
                          <input
                            type="number"
                            value={editStock}
                            onChange={(e) => setEditStock(e.target.value)}
                            className={`w-20 px-2 py-1 border rounded text-center ${theme.input}`}
                            autoFocus
                          />
                        ) : (
                          <span
                            className={`inline-flex flex-col items-center px-2 py-1 rounded border text-xs font-bold ${stock.badge}`}
                          >
                            {med.stock} {med.unidad}
                            <span className="text-[10px] font-normal">{stock.label}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-xs">{med.ubicacion ?? '—'}</td>
                      {!readOnly && (
                        <td className="py-2.5">
                          {editingId === med.id ? (
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => saveStock(med)}
                                disabled={savingStockId === med.id}
                                className="his-btn-primary text-xs px-2 py-1 min-h-0 disabled:opacity-50"
                              >
                                {savingStockId === med.id ? '…' : 'OK'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="his-btn-secondary text-xs px-2 py-1 min-h-0"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(med.id);
                                setEditStock(String(med.stock));
                              }}
                              className="his-btn-secondary text-xs px-2 py-1 min-h-0"
                            >
                              Ajustar
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <p className={`text-center py-8 text-sm ${theme.muted}`}>Sin coincidencias en el inventario.</p>
            )}
          </div>
        )}
      </HisPanel>
    </div>
  );
}
