import { useRef, useState, useMemo } from 'react';
import type { Med, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { MedThumbnail } from '../components/pharmacy/MedThumbnail';
import { getStockLevel } from '../utils/stockLevel';
import { parsePharmacyExcel } from '../utils/pharmacyImport';
import { Upload, Search, AlertTriangle, Package } from '../constants/icons';

interface Props {
  theme: Theme;
  medStock: Med[];
  loading: boolean;
  onUpdateMed: (med: Med) => Promise<void>;
  onImportMeds: (meds: Omit<Med, 'id'>[]) => Promise<void>;
  readOnly?: boolean;
}

export function PharmacyView({ theme, medStock, loading, onUpdateMed, onImportMeds, readOnly }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [importing, setImporting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStock, setEditStock] = useState('');

  const stats = useMemo(() => ({
    total: medStock.length,
    bajo: medStock.filter((m) => getStockLevel(m.stock).level === 'bajo' || getStockLevel(m.stock).level === 'critico').length,
    agotado: medStock.filter((m) => m.stock <= 0).length,
    controlados: medStock.filter((m) => m.esControlado).length,
  }), [medStock]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return medStock.filter(
      (m) =>
        m.nombre.toLowerCase().includes(q) ||
        m.codigo.toLowerCase().includes(q) ||
        m.categoria.toLowerCase().includes(q)
    );
  }, [medStock, search]);

  const handleImport = async (file: File) => {
    setImporting(true);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parsePharmacyExcel(buffer);
      await onImportMeds(parsed);
      alert(`Importados ${parsed.length} medicamentos. Sincronización en tiempo real activa.`);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Error al importar Excel');
    } finally {
      setImporting(false);
    }
  };

  const saveStock = async (med: Med) => {
    const n = parseInt(editStock, 10);
    if (isNaN(n) || n < 0) return;
    await onUpdateMed({ ...med, stock: n });
    setEditingId(null);
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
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
        subtitle="Tiempo real vía Firebase — MDC-MXLI-FH-INV-001"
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
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.muted}`} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar código, nombre, categoría…"
              className={`w-full pl-10 pr-4 py-2.5 text-sm border rounded-lg ${theme.input}`}
            />
          </div>
        </div>

        {loading ? (
          <p className={theme.muted}>Cargando inventario…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-[10px] uppercase tracking-wide ${theme.muted} border-b ${theme.border}`}>
                  <th className="py-2 pr-3">Producto</th>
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
                  return (
                    <tr key={med.id} className={`border-b ${theme.border} hover:opacity-90`}>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <MedThumbnail med={med} size="sm" />
                          <div>
                            <div className="font-semibold">{med.nombre}</div>
                            <div className="text-xs font-mono text-mdc-blue">{med.codigo}</div>
                            <div className={`text-[10px] ${theme.muted}`}>{med.categoria}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3">{med.presentacion}</td>
                      <td className="py-3 pr-3 text-xs">
                        {med.lote && <div>Lote: {med.lote}</div>}
                        {med.fechaCaducidad && <div>Cad: {med.fechaCaducidad}</div>}
                        {med.estadoSemaforo && <div className="text-mdc-teal">{med.estadoSemaforo}</div>}
                      </td>
                      <td className="py-3 pr-3 text-center">
                        {editingId === med.id ? (
                          <input
                            type="number"
                            value={editStock}
                            onChange={(e) => setEditStock(e.target.value)}
                            className={`w-20 px-2 py-1 border rounded text-center ${theme.input}`}
                            autoFocus
                          />
                        ) : (
                          <span className={`inline-flex flex-col items-center px-2 py-1 rounded border text-xs font-bold ${stock.badge}`}>
                            {med.stock} {med.unidad}
                            <span className="text-[10px] font-normal">{stock.label}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-xs">{med.ubicacion ?? '—'}</td>
                      {!readOnly && (
                      <td className="py-3">
                        {editingId === med.id ? (
                          <div className="flex gap-1">
                            <button type="button" onClick={() => saveStock(med)} className="his-btn-primary text-xs px-2 py-1 min-h-0">OK</button>
                            <button type="button" onClick={() => setEditingId(null)} className="his-btn-secondary text-xs px-2 py-1 min-h-0">✕</button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { setEditingId(med.id); setEditStock(String(med.stock)); }}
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
          </div>
        )}
      </HisPanel>
    </div>
  );
}