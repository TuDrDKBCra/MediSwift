import React, { useEffect, useRef } from 'react';
import { Chart as ChartJS, registerables, type ChartConfiguration } from 'chart.js';
import type { Patient, Theme, Med } from '../../types';
import {
  computeExecutiveMetricsSummary,
  computeAverageWaitTimeUrgencias,
  type MedicationConsumptionItem,
} from '../../services/analytics/executiveAnalyticsEngine';
import {
  Clock,
  TrendingUp,
  Pill,
  Users,
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  BarChart3,
  PieChart,
} from '../../constants/icons';
import { clinicalInstitutionService } from '../../services/clinicalInstitutionService';

// Register Chart.js modules
ChartJS.register(...registerables);

export interface ExecutiveAnalyticsDashboardProps {
  patients?: Patient[] | null;
  medStock?: Med[] | null;
  theme?: Theme;
  onQuickFilter?: (key: string, value: string) => void;
}

const fallbackTheme: Theme = {
  bg: 'bg-slate-50 dark:bg-slate-900',
  panel: 'bg-white dark:bg-slate-800',
  panelAlt: 'bg-slate-50 dark:bg-slate-850',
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

export const ExecutiveAnalyticsDashboard: React.FC<ExecutiveAnalyticsDashboardProps> = ({
  patients,
  medStock,
  theme = fallbackTheme,
  onQuickFilter,
}) => {
  // Safe normalization of datasets
  const safePatients = Array.isArray(patients) ? patients.filter((p): p is Patient => Boolean(p)) : [];
  const safeMedStock = Array.isArray(medStock) ? medStock.filter((m): m is Med => Boolean(m)) : [];

  // Compute metrics summary
  const summary = computeExecutiveMetricsSummary(safePatients, safeMedStock);
  const isEmptyDataset = safePatients.length === 0;

  // Chart canvas refs
  const waitTimeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const admissionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const medCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Chart instance refs for clean lifecycle management
  const waitTimeChartRef = useRef<ChartJS | null>(null);
  const admissionChartRef = useRef<ChartJS | null>(null);
  const medChartRef = useRef<ChartJS | null>(null);

  useEffect(() => {
    // Destroy previous instances if re-rendering
    if (waitTimeChartRef.current) {
      waitTimeChartRef.current.destroy();
      waitTimeChartRef.current = null;
    }
    if (admissionChartRef.current) {
      admissionChartRef.current.destroy();
      admissionChartRef.current = null;
    }
    if (medChartRef.current) {
      medChartRef.current.destroy();
      medChartRef.current = null;
    }

    if (isEmptyDataset) {
      return;
    }

    // 1. Chart: Wait Time Distribution by Triage Priority
    if (waitTimeCanvasRef.current) {
      const rojoPatients = safePatients.filter((p) => p.prioridad === 'Rojo');
      const amarilloPatients = safePatients.filter((p) => p.prioridad === 'Amarillo');
      const verdePatients = safePatients.filter((p) => p.prioridad === 'Verde');

      const avgWaitRojo = computeAverageWaitTimeUrgencias(rojoPatients);
      const avgWaitAmarillo = computeAverageWaitTimeUrgencias(amarilloPatients);
      const avgWaitVerde = computeAverageWaitTimeUrgencias(verdePatients);

      const waitTimeConfig: ChartConfiguration<'bar'> = {
        type: 'bar',
        data: {
          labels: ['Rojo (Reanimación)', 'Amarillo (Urgencia)', 'Verde (No Urgente)', 'Promedio Global'],
          datasets: [
            {
              label: 'Tiempo Promedio (min)',
              data: [avgWaitRojo, avgWaitAmarillo, avgWaitVerde, summary.averageWaitTimeMinutes],
              backgroundColor: [
                'rgba(239, 68, 68, 0.85)',   // Red
                'rgba(245, 158, 11, 0.85)',  // Amber
                'rgba(16, 185, 129, 0.85)',  // Emerald
                'rgba(59, 130, 246, 0.85)',  // Blue
              ],
              borderColor: [
                '#dc2626',
                '#d97706',
                '#059669',
                '#2563eb',
              ],
              borderWidth: 1.5,
              borderRadius: 8,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.parsed.y} minutos`,
              },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              title: {
                display: true,
                text: 'Minutos de espera',
                font: { size: 11, weight: 'bold' },
              },
              grid: {
                color: 'rgba(148, 163, 184, 0.15)',
              },
            },
            x: {
              grid: { display: false },
            },
          },
        },
      };

      waitTimeChartRef.current = new ChartJS(waitTimeCanvasRef.current, waitTimeConfig);
    }

    // 2. Chart: Hospital Admission vs Outpatient Distribution
    if (admissionCanvasRef.current) {
      const admitted = summary.admittedCount;
      const discharged = summary.dischargedCount;
      const pendingOrConsult = Math.max(0, summary.totalPatients - admitted - discharged);

      const admissionConfig: ChartConfiguration<'doughnut'> = {
        type: 'doughnut',
        data: {
          labels: ['Ingresados a Piso / Cama', 'Alta / Ambulatorio', 'En Consulta / Triage'],
          datasets: [
            {
              data: [admitted, discharged, pendingOrConsult],
              backgroundColor: [
                'rgba(59, 130, 246, 0.85)',   // Blue
                'rgba(16, 185, 129, 0.85)',  // Emerald
                'rgba(245, 158, 11, 0.85)',  // Amber
              ],
              borderColor: [
                '#2563eb',
                '#059669',
                '#d97706',
              ],
              borderWidth: 1.5,
              hoverOffset: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 12,
                padding: 14,
                font: { size: 11, weight: 'bold' },
              },
            },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.label}: ${ctx.raw} pacientes`,
              },
            },
          },
          cutout: '68%',
        },
      };

      admissionChartRef.current = new ChartJS(admissionCanvasRef.current, admissionConfig);
    }

    // 3. Chart: Medication Consumption Volume
    if (medCanvasRef.current) {
      const topMeds: MedicationConsumptionItem[] = summary.medicationConsumption.slice(0, 6);
      const labels = topMeds.length > 0 ? topMeds.map((m) => m.medicamento) : ['Sin consumos'];
      const data = topMeds.length > 0 ? topMeds.map((m) => m.totalConsumed) : [0];

      const medConfig: ChartConfiguration<'bar'> = {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Unidades Dispensadas',
              data,
              backgroundColor: 'rgba(99, 102, 241, 0.8)', // Indigo
              borderColor: '#4f46e5',
              borderWidth: 1.5,
              borderRadius: 6,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.parsed.x} unidades consumidas`,
              },
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              title: {
                display: true,
                text: 'Unidades',
                font: { size: 11, weight: 'bold' },
              },
              grid: {
                color: 'rgba(148, 163, 184, 0.15)',
              },
            },
            y: {
              grid: { display: false },
            },
          },
        },
      };

      medChartRef.current = new ChartJS(medCanvasRef.current, medConfig);
    }

    return () => {
      if (waitTimeChartRef.current) {
        waitTimeChartRef.current.destroy();
        waitTimeChartRef.current = null;
      }
      if (admissionChartRef.current) {
        admissionChartRef.current.destroy();
        admissionChartRef.current = null;
      }
      if (medChartRef.current) {
        medChartRef.current.destroy();
        medChartRef.current = null;
      }
    };
  }, [safePatients, safeMedStock, summary, isEmptyDataset]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner Header */}
      <div className={`p-5 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4`}>
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              Tablero Ejecutivo de Analítica y Rendimiento Hospitalario
              <span className="text-[10px] uppercase px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-extrabold border border-blue-500/20">
                Analítica HIS
              </span>
            </h2>
            <p className={`text-xs ${theme.muted} mt-0.5`}>
              Monitoreo en tiempo real de tiempos de espera en Urgencias, tasa de hospitalización y consumo farmacéutico
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className={`px-3 py-1.5 rounded-xl border ${theme.border} font-semibold flex items-center gap-1.5 ${theme.muted}`}>
            <Building2 className="w-3.5 h-3.5 text-blue-500" />
            {clinicalInstitutionService.getActiveInstitution().name || 'MediSwift Clinical Platform'}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            En Línea
          </span>
        </div>
      </div>

      {/* Empty State Informative Banner */}
      {isEmptyDataset && (
        <div className="p-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200 flex items-start gap-4">
          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h4 className="font-extrabold text-sm text-amber-800 dark:text-amber-300">
              Sin pacientes registrados en el periodo seleccionado
            </h4>
            <p className="text-xs text-amber-700/90 dark:text-amber-300/90 leading-relaxed">
              El tablero ejecutivo se encuentra en estado de espera defensivo. Las tarjetas KPI muestran valores en cero y los gráficos se inicializarán automáticamente en cuanto se capturen pacientes en Urgencias, Piso o Consulta Externa.
            </p>
          </div>
        </div>
      )}

      {/* 6 Executive KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* KPI 1: Tiempo Promedio Urgencias */}
        <div
          onClick={() => onQuickFilter?.('status', 'urgencias')}
          className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${theme.panel} ${theme.border} border-l-4 border-l-amber-500`}
        >
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Espera Urgencias
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black mt-2 ${theme.text}`}>
            {summary.averageWaitTimeMinutes.toFixed(1)} <span className="text-xs font-semibold text-slate-500">min</span>
          </div>
          <div className="flex items-center gap-1 mt-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
            <span>Objetivo triage: &lt; 30 min</span>
          </div>
        </div>

        {/* KPI 2: Tasa de Admisión Hospitalaria */}
        <div
          onClick={() => onQuickFilter?.('status', 'Hospitalizado')}
          className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${theme.panel} ${theme.border} border-l-4 border-l-blue-600`}
        >
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Tasa de Admisión
            </span>
            <div className="p-2 rounded-xl bg-blue-600/10 text-blue-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black mt-2 text-blue-600 dark:text-blue-400">
            {summary.admissionRatePercentage.toFixed(1)}%
          </div>
          <div className="flex items-center gap-1 mt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>{summary.admittedCount} de {summary.urgenciasCount || summary.totalPatients} urgencias</span>
          </div>
        </div>

        {/* KPI 3: Unidades de Medicamentos Consumidas */}
        <div
          onClick={() => onQuickFilter?.('service', 'farmacia')}
          className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${theme.panel} ${theme.border} border-l-4 border-l-indigo-500`}
        >
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Consumo Farmacia
            </span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500">
              <Pill className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black mt-2 ${theme.text}`}>
            {summary.totalMedicationsConsumed} <span className="text-xs font-semibold text-slate-500">uds</span>
          </div>
          <div className="flex items-center gap-1 mt-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
            <span>{summary.medicationConsumption.length} tipos de fármacos</span>
          </div>
        </div>

        {/* KPI 4: Pacientes Activos en Cohorte */}
        <div
          onClick={() => onQuickFilter?.('status', 'all')}
          className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${theme.panel} ${theme.border} border-l-4 border-l-emerald-500`}
        >
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Censo Total
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black mt-2 ${theme.text}`}>
            {summary.totalPatients}
          </div>
          <div className="flex items-center gap-1 mt-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            <span>{summary.dischargedCount} altas tramitadas</span>
          </div>
        </div>

        {/* KPI 5: Triage Rojo Crítico */}
        <div
          onClick={() => onQuickFilter?.('triage', 'Rojo')}
          className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${theme.panel} ${theme.border} border-l-4 border-l-red-500`}
        >
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Triage Rojo
            </span>
            <div className="p-2 rounded-xl bg-red-500/10 text-red-500">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black mt-2 text-red-600 dark:text-red-400">
            {summary.triageDistribution.rojo}
          </div>
          <div className="flex items-center gap-1 mt-1 text-[11px] font-bold text-amber-500">
            <span>{summary.triageDistribution.amarillo} en Amarillo</span>
          </div>
        </div>

        {/* KPI 6: Stock Crítico de Farmacia */}
        <div
          onClick={() => onQuickFilter?.('stock', 'critical')}
          className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${theme.panel} ${theme.border} border-l-4 ${
            summary.criticalStockCount > 0 ? 'border-l-rose-500' : 'border-l-emerald-500'
          }`}
        >
          <div className="flex justify-between items-start">
            <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted}`}>
              Alerta Inventario
            </span>
            <div className={`p-2 rounded-xl ${summary.criticalStockCount > 0 ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black mt-2 ${theme.text}`}>
            {summary.criticalStockCount}
          </div>
          <div className="flex items-center gap-1 mt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>{summary.totalMedStockItems} ítems catalogados</span>
          </div>
        </div>
      </div>

      {/* 3 Executive Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Tiempos de Espera por Nivel de Triage */}
        <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm flex flex-col justify-between`}>
          <div className="mb-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" />
                Distribución de Tiempo de Espera
              </h3>
              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                Media: {summary.averageWaitTimeMinutes} min
              </span>
            </div>
            <p className={`text-xs ${theme.muted} mt-1`}>
              Tiempo de respuesta desde recepción hasta primera consulta médica
            </p>
          </div>

          <div className="relative h-64 w-full flex items-center justify-center">
            {isEmptyDataset ? (
              <div className="text-center p-6 space-y-2">
                <Clock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className={`text-xs font-bold ${theme.muted}`}>Sin datos de espera disponibles</p>
              </div>
            ) : (
              <canvas ref={waitTimeCanvasRef} />
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 flex justify-between font-semibold">
            <span>Estándar Internacional: &lt; 30 min</span>
            <span className={`inline-flex items-center gap-1 font-bold ${summary.averageWaitTimeMinutes <= 30 ? 'text-emerald-600' : 'text-amber-600'}`}>
              {summary.averageWaitTimeMinutes <= 30 ? (
                <><CheckCircle2 className="w-3.5 h-3.5" /> En cumplimiento</>
              ) : (
                <><AlertTriangle className="w-3.5 h-3.5" /> Supera parámetro</>
              )}
            </span>
          </div>
        </div>

        {/* Chart 2: Tasa de Admisión Hospitalaria vs Ambulatorios */}
        <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm flex flex-col justify-between`}>
          <div className="mb-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <PieChart className="w-4 h-4 text-blue-600" />
                Tasa de Admisión vs Egreso
              </h3>
              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                {summary.admissionRatePercentage}% Admisión
              </span>
            </div>
            <p className={`text-xs ${theme.muted} mt-1`}>
              Proporción de ingresos a piso/cama sobre el total de pacientes en Urgencias
            </p>
          </div>

          <div className="relative h-64 w-full flex items-center justify-center">
            {isEmptyDataset ? (
              <div className="text-center p-6 space-y-2">
                <Building2 className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className={`text-xs font-bold ${theme.muted}`}>Sin datos de admisión registrados</p>
              </div>
            ) : (
              <canvas ref={admissionCanvasRef} />
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 flex justify-between font-semibold">
            <span>Hospitalizados: {summary.admittedCount}</span>
            <span>Altas: {summary.dischargedCount}</span>
            <span>Censo Urgencias: {summary.urgenciasCount}</span>
          </div>
        </div>

        {/* Chart 3: Top Consumo de Medicamentos */}
        <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm flex flex-col justify-between`}>
          <div className="mb-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Pill className="w-4 h-4 text-indigo-500" />
                Volumen de Consumo Farmacéutico
              </h3>
              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                {summary.totalMedicationsConsumed} Uds Totales
              </span>
            </div>
            <p className={`text-xs ${theme.muted} mt-1`}>
              Medicamentos más prescritos y despachados en piso y urgencias
            </p>
          </div>

          <div className="relative h-64 w-full flex items-center justify-center">
            {isEmptyDataset || summary.medicationConsumption.length === 0 ? (
              <div className="text-center p-6 space-y-2">
                <Pill className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className={`text-xs font-bold ${theme.muted}`}>Sin consumos de medicamentos registrados</p>
              </div>
            ) : (
              <canvas ref={medCanvasRef} />
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 flex justify-between font-semibold">
            <span>Fármaco principal:</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-bold truncate max-w-[180px]">
              {summary.medicationConsumption[0]?.medicamento || 'N/A'} ({summary.medicationConsumption[0]?.totalConsumed || 0} uds)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
