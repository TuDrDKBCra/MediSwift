import { useMemo } from 'react';
import type { Med, Patient, Theme } from '../../types';
import { Package } from '../../constants/icons';

interface Props {
  medStock: Med[];
  patients: Patient[];
  theme: Theme;
}

export function AnalyticsPharmacySupply({
  medStock,
  patients,
  theme,
}: Props) {
  // Categorización y stock
  const stockSummary = useMemo(() => {
    const totalItems = medStock.length;
    let totalUnits = 0;
    let lowStockCount = 0;
    let controlledCount = 0;
    let expiredCount = 0;
    let atRiskCount = 0;
    const now = new Date();

    const categories: Record<string, { count: number; totalStock: number; color: string }> = {
      'Soluciones y Sueros': { count: 0, totalStock: 0, color: 'bg-blue-500' },
      'Analgésicos y AINEs': { count: 0, totalStock: 0, color: 'bg-teal-500' },
      'Antibióticos': { count: 0, totalStock: 0, color: 'bg-indigo-500' },
      'Material de Curación': { count: 0, totalStock: 0, color: 'bg-amber-500' },
      'Controlados': { count: 0, totalStock: 0, color: 'bg-purple-500' },
      'Otros Insumos': { count: 0, totalStock: 0, color: 'bg-slate-500' },
    };

    medStock.forEach((m) => {
      const stock = m.stock || 0;
      totalUnits += stock;
      if (m.esControlado) controlledCount++;
      if (stock <= (m.stockMinimo || 5)) lowStockCount++;

      // Caducidad
      if (m.fechaCaducidad) {
        const parts = m.fechaCaducidad.includes('/') ? m.fechaCaducidad.split('/') : m.fechaCaducidad.split('-');
        if (parts.length === 3) {
          const expDate = m.fechaCaducidad.includes('/')
            ? new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]))
            : new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
          const diffDays = (expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
          if (diffDays <= 0) expiredCount++;
          else if (diffDays <= 30) atRiskCount++;
        }
      }

      // Clasificación categoría
      const cat = (m.categoria || '').toLowerCase();
      let assigned = 'Otros Insumos';
      if (m.esControlado) assigned = 'Controlados';
      else if (cat.includes('solucion') || cat.includes('suero') || cat.includes('electrolito')) assigned = 'Soluciones y Sueros';
      else if (cat.includes('analges') || cat.includes('aine') || cat.includes('dolor')) assigned = 'Analgésicos y AINEs';
      else if (cat.includes('antibi') || cat.includes('antimicrob')) assigned = 'Antibióticos';
      else if (cat.includes('material') || cat.includes('curac') || cat.includes('jeringa') || cat.includes('gasas')) assigned = 'Material de Curación';

      categories[assigned].count++;
      categories[assigned].totalStock += stock;
    });

    const maxCatStock = Math.max(...Object.values(categories).map((c) => c.totalStock), 1);

    return {
      totalItems,
      totalUnits,
      lowStockCount,
      controlledCount,
      expiredCount,
      atRiskCount,
      categories,
      maxCatStock,
    };
  }, [medStock]);

  // Recetas emitidas en pacientes
  const prescriptionsCount = useMemo(() => {
    let count = 0;
    patients.forEach((p) => {
      if (Array.isArray(p.receta) && p.receta.length > 0) count += p.receta.length;
      else if (typeof p.receta === 'string' && p.receta.trim()) count++;
    });
    return count;
  }, [patients]);

  return (
    <div className="space-y-6">
      {/* 1. Métricas Clave de Inventario y Farmacia */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-indigo-500`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Total Insumos / Fármacos
          </span>
          <div className="text-2xl font-black mt-1 text-indigo-600 dark:text-indigo-400">
            {stockSummary.totalUnits.toLocaleString('es-MX')} unid.
          </div>
          <span className={`text-[11px] font-semibold ${theme.muted} mt-1 block`}>
            {stockSummary.totalItems} códigos en catálogo
          </span>
        </div>

        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 ${stockSummary.lowStockCount > 0 ? 'border-l-amber-500' : 'border-l-emerald-500'}`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Alertas de Stock Mínimo
          </span>
          <div className={`text-2xl font-black mt-1 ${stockSummary.lowStockCount > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
            {stockSummary.lowStockCount} artículos
          </div>
          <span className={`text-[11px] font-semibold ${theme.muted} mt-1 block`}>
            {stockSummary.lowStockCount > 0 ? 'Requieren reabastecimiento' : 'Existencias suficientes'}
          </span>
        </div>

        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 ${stockSummary.expiredCount > 0 || stockSummary.atRiskCount > 0 ? 'border-l-rose-500' : 'border-l-emerald-500'}`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Control de Caducidad (FIFO)
          </span>
          <div className="text-2xl font-black mt-1 text-rose-600 dark:text-rose-400">
            {stockSummary.atRiskCount} por vencer
          </div>
          <span className={`text-[11px] font-semibold ${theme.muted} mt-1 block`}>
            {stockSummary.expiredCount} vencidos · Priorizar rotación
          </span>
        </div>

        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-purple-500`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Prescripciones Emitidas
          </span>
          <div className="text-2xl font-black mt-1 text-purple-600 dark:text-purple-400">
            {prescriptionsCount} recetas
          </div>
          <span className={`text-[11px] font-semibold ${theme.muted} mt-1 block`}>
            {stockSummary.controlledCount} medicamentos controlados
          </span>
        </div>
      </div>

      {/* 2. Distribución de Insumos por Categoría */}
      <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-indigo-500" />
              Existencias por Categoría de Farmacia e Insumos Hospitalarios
            </h3>
            <p className={`text-xs ${theme.muted}`}>
              Balance de existencias, soluciones parenterales y material de curación
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          {Object.entries(stockSummary.categories).map(([catName, catData]) => {
            const pct = ((catData.totalStock / stockSummary.maxCatStock) * 100).toFixed(0);

            return (
              <div key={catName} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${catData.color}`} />
                    {catName}
                  </span>
                  <span className={theme.muted}>
                    {catData.totalStock} unidades ({catData.count} productos)
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${catData.color} rounded-full transition-all duration-500`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
