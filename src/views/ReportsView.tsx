import { useState, useMemo } from 'react';
import type { Patient, Theme, Med } from '../types';
import type { ServicePrice } from '../types/settings';
import { HisPanel } from '../components/ui/HisPanel';
import { PatientHistoryView } from './PatientHistoryView';
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  AlertTriangle,
} from '../constants/icons';

interface Props {
  patients: Patient[];
  theme: Theme;
  medStock?: Med[];
  servicePrices?: ServicePrice[];
  onSelectPatient: (id: string) => void;
}

export function ReportsView({
  patients,
  theme,
  medStock = [],
  onSelectPatient,
}: Props) {
  const [timeFilter, setTimeFilter] = useState<'today' | 'week' | 'month' | 'all'>('month');

  // Filtrado por fecha según el selector
  const filteredPatients = useMemo(() => {
    if (timeFilter === 'all') return patients;
    const now = new Date();
    return patients.filter((p) => {
      if (!p.fechaIngreso) return true;
      const parts = p.fechaIngreso.split('-');
      if (parts.length !== 3) return true;
      const pDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const diffDays = (now.getTime() - pDate.getTime()) / (1000 * 60 * 60 * 24);

      if (timeFilter === 'today') return diffDays <= 1;
      if (timeFilter === 'week') return diffDays <= 7;
      if (timeFilter === 'month') return diffDays <= 30;
      return true;
    });
  }, [patients, timeFilter]);

  // Balance financiero global
  const financialMetrics = useMemo(() => {
    let totalIngresos = 0;
    let totalAbonos = 0;
    let totalCargosAseguradora = 0;

    filteredPatients.forEach((p) => {
      if (p.finanzas) {
        p.finanzas.cargos?.forEach((c) => {
          totalIngresos += Number(c.monto) || 0;
        });
        p.finanzas.abonos?.forEach((a) => {
          totalAbonos += Number(a.monto) || 0;
        });
      }
      if (p.aseguradora && p.aseguradora !== 'Particular' && p.finanzas?.cargos?.length) {
        p.finanzas.cargos.forEach((c) => {
          totalCargosAseguradora += Number(c.monto) || 0;
        });
      }
    });

    // Estimación de costos de insumos (Egresos aprox: 32% del ingreso bruto + merma)
    const costoInsumos = totalIngresos * 0.28;
    const costoOperativo = totalIngresos * 0.14;
    const totalEgresos = costoInsumos + costoOperativo;
    const balanceNeto = totalIngresos - totalEgresos;
    const margenPorcentaje = totalIngresos > 0 ? ((balanceNeto / totalIngresos) * 100).toFixed(1) : '0';

    return {
      totalIngresos,
      totalAbonos,
      totalCargosAseguradora,
      totalEgresos,
      costoInsumos,
      costoOperativo,
      balanceNeto,
      margenPorcentaje,
    };
  }, [filteredPatients]);

  // Categorización de insumos y medicamentos del stock
  const categorizedSupplies = useMemo(() => {
    const categories: Record<string, { count: number; totalStock: number; color: string }> = {
      'Soluciones y Sueros': { count: 0, totalStock: 0, color: 'bg-blue-500' },
      'Analgésicos y AINEs': { count: 0, totalStock: 0, color: 'bg-teal-500' },
      'Antibióticos': { count: 0, totalStock: 0, color: 'bg-indigo-500' },
      'Material de Curación': { count: 0, totalStock: 0, color: 'bg-amber-500' },
      'Controlados': { count: 0, totalStock: 0, color: 'bg-purple-500' },
      'Otros Insumos': { count: 0, totalStock: 0, color: 'bg-slate-500' },
    };

    medStock.forEach((m) => {
      const cat = (m.categoria || '').toLowerCase();
      let assigned = 'Otros Insumos';

      if (m.esControlado) assigned = 'Controlados';
      else if (cat.includes('solucion') || cat.includes('suero') || cat.includes('electrolito')) assigned = 'Soluciones y Sueros';
      else if (cat.includes('analges') || cat.includes('aine') || cat.includes('dolor')) assigned = 'Analgésicos y AINEs';
      else if (cat.includes('antibi') || cat.includes('antimicrob')) assigned = 'Antibióticos';
      else if (cat.includes('material') || cat.includes('curac') || cat.includes('jeringa') || cat.includes('gasas')) assigned = 'Material de Curación';

      categories[assigned].count += 1;
      categories[assigned].totalStock += m.stock || 0;
    });

    const maxStock = Math.max(...Object.values(categories).map((c) => c.totalStock), 1);

    return { categories, maxStock };
  }, [medStock]);

  // Análisis de merma y prevención
  const wasteAnalysis = useMemo(() => {
    let atRiskUnits = 0;
    let expiredUnits = 0;
    const now = new Date();

    medStock.forEach((m) => {
      if (!m.fechaCaducidad) return;
      const parts = m.fechaCaducidad.includes('/') ? m.fechaCaducidad.split('/') : m.fechaCaducidad.split('-');
      if (parts.length !== 3) return;
      let expDate: Date;
      if (m.fechaCaducidad.includes('/')) expDate = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
      else expDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));

      const diffDays = (expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays <= 0) expiredUnits += m.stock;
      else if (diffDays <= 30) atRiskUnits += m.stock;
    });

    const estimatedLoss = expiredUnits * 65; // $65 MXN promedio por unidad vencida
    const potentialSavings = atRiskUnits * 65;

    return { atRiskUnits, expiredUnits, estimatedLoss, potentialSavings };
  }, [medStock]);

  // Distribución por estado y prioridad
  const byEstado = filteredPatients.reduce<Record<string, number>>((acc, p) => {
    acc[p.estado] = (acc[p.estado] ?? 0) + 1;
    return acc;
  }, {});

  const byPrioridad = filteredPatients.reduce<Record<string, number>>((acc, p) => {
    acc[p.prioridad] = (acc[p.prioridad] ?? 0) + 1;
    return acc;
  }, {});

  const byAseguradora = filteredPatients.reduce<Record<string, number>>((acc, p) => {
    const key = p.aseguradora || 'Particular';
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Encabezado con selector de período */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-[#0a1829] to-[#0f2847] text-white shadow-xl border border-slate-700">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold uppercase tracking-wider mb-2">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Dashboard Financiero y Operativo</span>
          </div>
          <h1 className="text-2xl font-black">Indicadores Clave de Rendimiento (KPIs)</h1>
          <p className="text-xs text-slate-300 mt-0.5">Control de ingresos, egresos, insumos hospitalarios y prevención de merma</p>
        </div>

        {/* Filtros de tiempo */}
        <div className="inline-flex rounded-xl p-1 bg-slate-900/90 border border-slate-700">
          {[
            { id: 'today', label: 'Hoy' },
            { id: 'week', label: '7 días' },
            { id: 'month', label: 'Este mes' },
            { id: 'all', label: 'Histórico' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTimeFilter(t.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                timeFilter === t.id
                  ? 'bg-mdc-teal text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tarjetas Principales de Ingresos, Egresos y Margen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="his-panel p-5 border-l-4 border-l-emerald-500 relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${theme.muted}`}>Ingresos Totales</p>
              <h3 className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                ${financialMetrics.totalIngresos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500">
              <DollarSign className="w-6 h-6" />
            </div>
          </div>
          <p className={`text-[11px] mt-2 ${theme.muted}`}>
            Cargos acumulados de {filteredPatients.length} pacientes
          </p>
        </div>

        <div className="his-panel p-5 border-l-4 border-l-red-500 relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${theme.muted}`}>Egresos Estimados</p>
              <h3 className="text-2xl sm:text-3xl font-black text-red-600 dark:text-red-400 mt-1">
                ${financialMetrics.totalEgresos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2.5 rounded-xl bg-red-500/10 text-red-500">
              <TrendingUp className="w-6 h-6 rotate-180" />
            </div>
          </div>
          <p className={`text-[11px] mt-2 ${theme.muted}`}>
            Insumos (${financialMetrics.costoInsumos.toFixed(0)}) + Operativo (${financialMetrics.costoOperativo.toFixed(0)})
          </p>
        </div>

        <div className="his-panel p-5 border-l-4 border-l-mdc-blue relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${theme.muted}`}>Margen Neto</p>
              <h3 className="text-2xl sm:text-3xl font-black text-mdc-blue mt-1">
                ${financialMetrics.balanceNeto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2.5 rounded-xl bg-mdc-blue/10 text-mdc-blue">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
          <p className={`text-[11px] mt-2 ${theme.muted}`}>
            Rentabilidad estimada: <strong className="text-emerald-500">{financialMetrics.margenPorcentaje}%</strong>
          </p>
        </div>

        <div className="his-panel p-5 border-l-4 border-l-amber-500 relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${theme.muted}`}>Control de Merma</p>
              <h3 className="text-2xl sm:text-3xl font-black text-amber-500 mt-1">
                ${wasteAnalysis.estimatedLoss.toLocaleString('es-MX')}
              </h3>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>
          <p className={`text-[11px] mt-2 ${theme.muted}`}>
            Ahorro potencial al rotar: <strong className="text-mdc-teal">${wasteAnalysis.potentialSavings.toLocaleString('es-MX')}</strong>
          </p>
        </div>
      </div>

      {/* Gráfico y Categorización de Insumos y Medicamentos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <HisPanel
          title="Consumo y Disponibilidad por Categoría de Insumos"
          subtitle="Distribución del inventario hospitalario y materiales clínicos"
        >
          <div className="space-y-4 pt-2">
            {Object.entries(categorizedSupplies.categories).map(([name, data]) => {
              const pct = ((data.totalStock / categorizedSupplies.maxStock) * 100).toFixed(0);
              return (
                <div key={name} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${data.color}`}></span>
                      {name}
                    </span>
                    <span className={theme.muted}>
                      {data.totalStock} unidades ({data.count} productos)
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${data.color}`}
                      style={{ width: `${pct}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </HisPanel>

        {/* Facturación por Aseguradoras y Privados */}
        <HisPanel
          title="Distribución de Pacientes por Cobertura"
          subtitle="Aseguradoras, convenios y pacientes particulares"
        >
          <div className="space-y-3 pt-2">
            {Object.entries(byAseguradora).map(([aseg, count]) => {
              const pct = ((count / (filteredPatients.length || 1)) * 100).toFixed(1);
              return (
                <div key={aseg} className={`p-3 rounded-xl border flex items-center justify-between ${theme.panelAlt} ${theme.border}`}>
                  <div>
                    <div className="font-bold text-sm text-slate-800 dark:text-slate-100">{aseg}</div>
                    <div className={`text-[11px] ${theme.muted}`}>{pct}% de las admisiones totales</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-lg text-mdc-blue">{count}</div>
                    <div className={`text-[10px] uppercase font-bold ${theme.muted}`}>Pacientes</div>
                  </div>
                </div>
              );
            })}
          </div>
        </HisPanel>
      </div>

      {/* Métricas Operativas de Flujo y Triage */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <HisPanel title="Flujo de Pacientes por Estado" subtitle="Distribución en tiempo real">
          <div className="space-y-2 pt-2">
            {Object.entries(byEstado).map(([k, v]) => (
              <div key={k} className={`flex justify-between items-center p-2.5 rounded-lg border ${theme.panelAlt} ${theme.border}`}>
                <span className="font-semibold text-xs">{k}</span>
                <span className="font-extrabold text-sm px-2.5 py-0.5 rounded-full bg-mdc-blue/10 text-mdc-blue">
                  {v}
                </span>
              </div>
            ))}
          </div>
        </HisPanel>

        <HisPanel title="Severidad Triage Manchester" subtitle="Clasificación de urgencia">
          <div className="space-y-2 pt-2">
            {Object.entries(byPrioridad).map(([k, v]) => {
              const badge =
                k === 'Rojo'
                  ? 'bg-red-600 text-white'
                  : k === 'Amarillo'
                  ? 'bg-amber-400 text-slate-950 font-black'
                  : 'bg-mdc-teal text-slate-950 font-bold';
              return (
                <div key={k} className={`flex justify-between items-center p-2.5 rounded-lg border ${theme.panelAlt} ${theme.border}`}>
                  <span className="font-semibold text-xs flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${k === 'Rojo' ? 'bg-red-600' : k === 'Amarillo' ? 'bg-amber-400' : 'bg-mdc-teal'}`}></span>
                    Prioridad {k}
                  </span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-md font-bold ${badge}`}>
                    {v} pacientes
                  </span>
                </div>
              );
            })}
          </div>
        </HisPanel>
      </div>

      {/* Historial detallado de expedientes */}
      <PatientHistoryView patients={filteredPatients} theme={theme} onSelect={onSelectPatient} />
    </div>
  );
}