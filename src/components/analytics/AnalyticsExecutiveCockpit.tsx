import type { Patient, Theme, Med } from '../../types';
import { useBedContext } from '../../contexts/BedContext';
import { patientOperationalCensus } from '../../utils/operationalCensus';
import {
  Users,
  DollarSign,
  Activity,
  ShieldCheck,
  Package,
} from '../../constants/icons';
import { ExecutiveAnalyticsDashboard } from './ExecutiveAnalyticsDashboard';

interface Props {
  patients?: Patient[] | null;
  theme?: Theme;
  medStock?: Med[] | null;
  metrics?: {
    totalIngresos: number;
    totalEgresos: number;
    balanceNeto: number;
    margenPorcentaje: string;
    totalCargosAseguradora: number;
    costoInsumos: number;
    costoOperativo: number;
    nom004ScorePromedio: number;
    pacientesAptosFirma: number;
  };
  onQuickFilter?: (key: string, value: string) => void;
}

const defaultTheme: Theme = {
  bg: 'bg-slate-50 dark:bg-slate-900',
  panel: 'bg-white dark:bg-slate-800',
  panelAlt: 'bg-slate-50 dark:bg-slate-800/60',
  input: 'bg-white dark:bg-slate-900',
  text: 'text-slate-900 dark:text-white',
  muted: 'text-slate-500 dark:text-slate-400',
  accent: 'bg-blue-600 text-white',
  accentGreen: 'bg-emerald-600 text-white',
  header: 'bg-white dark:bg-slate-900',
  border: 'border-slate-200 dark:border-slate-700',
  textAccent: 'text-blue-600 dark:text-blue-400',
  content: 'text-slate-700 dark:text-slate-300',
  surface: 'bg-white dark:bg-slate-800',
};

export function AnalyticsExecutiveCockpit({
  patients,
  theme = defaultTheme,
  medStock,
  metrics,
  onQuickFilter,
}: Props) {
  const { censusStats } = useBedContext();

  // Defensively normalize arrays and metrics to prevent crashes
  const safePatients = Array.isArray(patients) ? patients.filter((p): p is Patient => Boolean(p)) : [];
  const safeMedStock = Array.isArray(medStock) ? medStock.filter((m): m is Med => Boolean(m)) : [];
  const safeMetrics = metrics || {
    totalIngresos: 0,
    totalEgresos: 0,
    balanceNeto: 0,
    margenPorcentaje: '0',
    totalCargosAseguradora: 0,
    costoInsumos: 0,
    costoOperativo: 0,
    nom004ScorePromedio: 0,
    pacientesAptosFirma: 0,
  };

  const ops = patientOperationalCensus(safePatients);
  const triageRed = safePatients.filter((p) => p.prioridad === 'Rojo').length;
  const triageYellow = safePatients.filter((p) => p.prioridad === 'Amarillo').length;
  const triageGreen = safePatients.filter((p) => p.prioridad === 'Verde').length;

  const inConsult = ops.inConsult;
  const waiting = ops.waiting;
  const altas = safePatients.filter((p) => p.estado === 'Alta').length;

  const ticketPromedio = Math.round(safeMetrics.totalIngresos / (safePatients.length || 1));

  // Ocupación real del mapa de camas (misma fuente que Inicio / censo)
  const camasOcupadas = censusStats.occupiedBeds;
  const camasTotal = Math.max(1, censusStats.totalBeds);
  const tasaOcupacion = censusStats.occupancyRate;

  // Stock crítico
  const itemsCriticos = safeMedStock.filter((m) => Number(m.stock || 0) <= Number(m.stockMinimo || 5)).length;

  return (
    <div className="space-y-6">
      {/* 1. Tablero Ejecutivo Principal de Analítica (Chart.js & Métricas R3) */}
      <ExecutiveAnalyticsDashboard
        patients={safePatients}
        medStock={safeMedStock}
        theme={theme}
        onQuickFilter={onQuickFilter}
      />

      {/* 2. 6 KPIs Financieros y Operativos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* 1. Admisiones Totales */}
        <div
          onClick={() => onQuickFilter?.('status', 'all')}
          className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${theme.panel} ${theme.border} relative overflow-hidden`}
        >
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Total Pacientes
            </span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black mt-2 text-slate-900 dark:text-white">
            {safePatients.length}
          </div>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
            <span>{altas} altas ({((altas / (safePatients.length || 1)) * 100).toFixed(0)}%)</span>
          </div>
        </div>

        {/* 2. Triage Crítico */}
        <div
          onClick={() => onQuickFilter?.('triage', 'Rojo')}
          className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${theme.panel} ${theme.border} border-l-4 border-l-red-500`}
        >
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Triage Rojo (Crítico)
            </span>
            <div className="p-2 rounded-xl bg-red-500/10 text-red-500 animate-pulse">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black mt-2 text-red-600 dark:text-red-400">
            {triageRed}
          </div>
          <div className="text-[11px] font-bold text-amber-500 mt-1">
            {triageYellow} urgencia calificada
          </div>
        </div>

        {/* 3. Tasa de Ocupación */}
        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 ${tasaOcupacion > 80 ? 'border-l-amber-500' : 'border-l-mdc-teal'}`}>
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Ocupación de camas
            </span>
            <div className="text-xs font-black text-mdc-teal">
              {camasOcupadas}/{camasTotal} camas · {waiting} en espera · {inConsult} en consulta
            </div>
          </div>
          <div className="text-2xl font-black mt-2 text-slate-900 dark:text-white">
            {tasaOcupacion}%
          </div>
          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mt-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${tasaOcupacion > 80 ? 'bg-amber-500' : 'bg-mdc-teal'}`}
              style={{ width: `${tasaOcupacion}%` }}
            />
          </div>
        </div>

        {/* 4. Ingresos Totales */}
        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-emerald-500`}>
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Ingresos Brutos
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black mt-2 text-emerald-600 dark:text-emerald-400">
            ${(safeMetrics.totalIngresos / 1000).toFixed(1)}k
          </div>
          <div className={`text-[11px] font-semibold ${theme.muted} mt-1`}>
            Ticket: ${ticketPromedio.toLocaleString('es-MX')}
          </div>
        </div>

        {/* 5. Calidad de Expediente Clínico */}
        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-blue-600`}>
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Auditoría Clínica
            </span>
            <div className="p-2 rounded-xl bg-blue-600/10 text-blue-600">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black mt-2 text-blue-600 dark:text-blue-400">
            {safeMetrics.nom004ScorePromedio}%
          </div>
          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {safeMetrics.pacientesAptosFirma} expedientes listos
          </div>
        </div>

        {/* 6. Inventario y Farmacia */}
        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 ${itemsCriticos > 0 ? 'border-l-amber-500' : 'border-l-indigo-500'}`}>
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Stock Farmacia
            </span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black mt-2 text-slate-900 dark:text-white">
            {safeMedStock.length}
          </div>
          <div className={`text-[11px] font-bold ${itemsCriticos > 0 ? 'text-amber-500' : 'text-emerald-500'} mt-1`}>
            {itemsCriticos > 0 ? `⚠️ ${itemsCriticos} con bajo stock` : '✓ Stock óptimo'}
          </div>
        </div>
      </div>

      {/* 3. Panel de Rentabilidad Operativa y Censo en Vivo */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Desglose Financiero */}
        <div className={`lg:col-span-2 p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Estructura de Ingresos vs. Costos Operativos
              </h3>
              <p className={`text-xs ${theme.muted}`}>
                Relación entre facturación hospitalaria, costo de insumos y margen neto estimado
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              Margen: {safeMetrics.margenPorcentaje}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Facturación Bruta</span>
              <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                ${safeMetrics.totalIngresos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Costo Insumos (28%)</span>
              <span className="text-lg font-black text-red-500">
                ${safeMetrics.costoInsumos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Margen Neto Hospital</span>
              <span className="text-lg font-black text-mdc-blue">
                ${safeMetrics.balanceNeto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Barra de Distribución Financiera */}
          <div className="space-y-1.5 pt-2">
            <div className="flex justify-between text-xs font-bold">
              <span>Distribución de Costo & Margen</span>
              <span className={theme.muted}>100% Facturado</span>
            </div>
            <div className="w-full h-4 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${Math.max(10, parseFloat(safeMetrics.margenPorcentaje) || 58)}%` }}
                title="Margen Neto"
              />
              <div
                className="h-full bg-amber-500 transition-all duration-500"
                style={{ width: '28%' }}
                title="Insumos y Farmacia"
              />
              <div
                className="h-full bg-rose-500 transition-all duration-500"
                style={{ width: '14%' }}
                title="Gastos Operativos"
              />
            </div>
            <div className="flex justify-between text-[10px] font-bold text-slate-500 pt-1">
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Margen Neto ({safeMetrics.margenPorcentaje}%)</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500" /> Insumos (28%)</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-500" /> Operativo (14%)</span>
            </div>
          </div>
        </div>

        {/* Resumen de Triage & Distribución Rápida */}
        <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Distribución Triage Manchester
          </h3>
          <div className="space-y-2.5">
            <div
              onClick={() => onQuickFilter?.('triage', 'Rojo')}
              className="flex justify-between items-center p-3 rounded-xl bg-red-500/10 border border-red-500/30 cursor-pointer hover:bg-red-500/20 transition"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-red-600 animate-ping" />
                <span className="text-xs font-bold text-red-700 dark:text-red-300">Rojo · Reanimación</span>
              </div>
              <span className="font-black text-sm text-red-600">{triageRed} pac.</span>
            </div>

            <div
              onClick={() => onQuickFilter?.('triage', 'Amarillo')}
              className="flex justify-between items-center p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 cursor-pointer hover:bg-amber-500/20 transition"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-amber-400" />
                <span className="text-xs font-bold text-amber-700 dark:text-amber-300">Amarillo · Urgencia</span>
              </div>
              <span className="font-black text-sm text-amber-600">{triageYellow} pac.</span>
            </div>

            <div
              onClick={() => onQuickFilter?.('triage', 'Verde')}
              className="flex justify-between items-center p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 cursor-pointer hover:bg-emerald-500/20 transition"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">Verde · No Urgente</span>
              </div>
              <span className="font-black text-sm text-emerald-600">{triageGreen} pac.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
