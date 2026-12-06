import { useState, useMemo, useEffect } from 'react';
import type { Patient, Theme, Med } from '../types';
import type { ServicePrice } from '../types/settings';
import { PatientHistoryView } from './PatientHistoryView';
import { AnalyticsExecutiveCockpit } from '../components/analytics/AnalyticsExecutiveCockpit';
import { AnalyticsTriageFlow } from '../components/analytics/AnalyticsTriageFlow';
import { AnalyticsEpidemiology } from '../components/analytics/AnalyticsEpidemiology';
import { AnalyticsRevenueCycle } from '../components/analytics/AnalyticsRevenueCycle';
import { AnalyticsPharmacySupply } from '../components/analytics/AnalyticsPharmacySupply';
import { AnalyticsQualityAudit } from '../components/analytics/AnalyticsQualityAudit';
import { AnalyticsExportTools } from '../components/analytics/AnalyticsExportTools';
import { ClinicalEngine } from '../services/clinicalEngine';
import { matchesCobro, matchesPatientQuery, type CobroFilter, COBRO_FILTER_LABEL } from '../utils/patientSearch';
import { getActiveAseguradoras } from '../constants/catalogs';
import { insurerDisplayName } from '../utils/insurerDisplay';
import {
  BarChart3,
  Activity,
  Stethoscope,
  DollarSign,
  Package,
  ShieldCheck,
  Download,
  Search,
  RotateCcw,
  ClipboardList,
  Printer,
} from '../constants/icons';
import { useAppConfig } from '../hooks/useAppConfig';
import { usePurchaseOrders } from '../hooks/usePurchaseOrders';

interface Props {
  patients: Patient[];
  theme: Theme;
  medStock?: Med[];
  servicePrices?: ServicePrice[];
  onSelectPatient: (id: string) => void;
}

type TimeFilter = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom';

export type AnalyticsTab =
  | 'cockpit'
  | 'triage'
  | 'epidemiology'
  | 'revenue'
  | 'pharmacy'
  | 'quality'
  | 'history';

export function ReportsView({
  patients,
  theme,
  medStock = [],
  onSelectPatient,
}: Props) {
  const { config } = useAppConfig();
  const { orders: purchaseOrders = [] } = usePurchaseOrders();
  // Navegación interna entre dashboards
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('cockpit');

  useEffect(() => {
    const handleSetTab = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail) {
        setActiveTab(customEvent.detail as AnalyticsTab);
      }
    };
    window.addEventListener('mediswift:set-reports-tab', handleSetTab);
    return () => window.removeEventListener('mediswift:set-reports-tab', handleSetTab);
  }, []);

  // Filtros interactivos cruzados
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [insurerFilter, setInsurerFilter] = useState<string>('all');
  const [triageFilter, setTriageFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cobroFilter, setCobroFilter] = useState<CobroFilter>('all');

  // Lista única de aseguradoras presentes en el conjunto
  const parseAdmissionDate = (fechaIngreso?: string): Date | null => {
    if (!fechaIngreso) return null;
    const raw = String(fechaIngreso).trim();
    if (raw.includes('/')) {
      const parts = raw.split('/');
      if (parts.length >= 3) {
        const d = new Date(Number(parts[2].slice(0, 4)), Number(parts[1]) - 1, Number(parts[0]));
        return Number.isNaN(d.getTime()) ? null : d;
      }
    }
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const [activeCatalogAsegs, setActiveCatalogAsegs] = useState<string[]>(getActiveAseguradoras);
  useEffect(() => {
    const handler = () => setActiveCatalogAsegs(getActiveAseguradoras());
    window.addEventListener('mediswift_aseguradoras_changed', handler);
    return () => window.removeEventListener('mediswift_aseguradoras_changed', handler);
  }, []);

  const uniqueInsurers = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const a of activeCatalogAsegs) {
      const disp = insurerDisplayName(a);
      const k = disp.toLowerCase();
      if (!byKey.has(k)) byKey.set(k, disp);
    }
    patients.forEach((p) => {
      const disp = insurerDisplayName(p.aseguradora || 'Particular');
      const k = disp.toLowerCase();
      if (!byKey.has(k)) byKey.set(k, disp);
    });
    return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b, 'es'));
  }, [patients, activeCatalogAsegs]);

  // Filtrado multidimensional cruzado
  const filteredPatients = useMemo(() => {
    const now = new Date();

    return patients.filter((p) => {
      // 1. Filtro temporal
      const pDate = parseAdmissionDate(p.fechaIngreso);
      if (timeFilter === 'custom') {
        if (pDate) {
          if (customFrom) {
            const from = new Date(`${customFrom}T00:00:00`);
            if (!Number.isNaN(from.getTime()) && pDate < from) return false;
          }
          if (customTo) {
            const to = new Date(`${customTo}T23:59:59.999`);
            if (!Number.isNaN(to.getTime()) && pDate > to) return false;
          }
        } else if (customFrom || customTo) {
          return false;
        }
      } else if (timeFilter !== 'all' && pDate) {
        const diffDays = (now.getTime() - pDate.getTime()) / (1000 * 60 * 60 * 24);
        if (timeFilter === 'today' && diffDays > 1) return false;
        if (timeFilter === 'week' && diffDays > 7) return false;
        if (timeFilter === 'month' && diffDays > 30) return false;
        if (timeFilter === 'year' && diffDays > 365) return false;
      }

      // 2. Filtro de Aseguradora
      if (insurerFilter !== 'all') {
        const pAseg = p.aseguradora || 'Particular';
        if (
          pAseg !== insurerFilter &&
          insurerDisplayName(pAseg).toLowerCase() !== insurerDisplayName(insurerFilter).toLowerCase()
        ) {
          return false;
        }
      }

      // 3. Filtro de Triage
      if (triageFilter !== 'all' && p.prioridad !== triageFilter) {
        return false;
      }

      // 4. Filtro de Estado
      if (statusFilter !== 'all') {
        if (statusFilter === 'urgencias') {
          const area = String(p.areaId || '').toLowerCase();
          const folio = String(p.folioPrefijo || '').toUpperCase();
          const isUrg = area.includes('urg') || folio.includes('URG') || p.esUrgencia === true || Boolean(p.horaRecepcion);
          const isActiveUrgent =
            isUrg ||
            (p.estado !== 'Alta' &&
              p.estado !== 'Hospitalizado' &&
              (Boolean(p.prioridad) ||
                p.estado === 'En consulta' ||
                p.estado === 'En sala de espera' ||
                p.estado === 'Registrado'));
          if (!isActiveUrgent) return false;
        } else if (p.estado !== statusFilter) {
          return false;
        }
      }

      if (!matchesPatientQuery(p, searchQuery)) return false;
      if (!matchesCobro(p, cobroFilter)) return false;

      return true;
    });
  }, [patients, timeFilter, customFrom, customTo, insurerFilter, triageFilter, statusFilter, searchQuery, cobroFilter]);

  // Balance financiero y métricas globales
  const financialMetrics = useMemo(() => {
    let totalIngresos = 0;
    let totalAbonos = 0;
    let totalCargosAseguradora = 0;
    let nom004ScoreTotal = 0;
    let pacientesAptosFirma = 0;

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

      // Auditoría rápida
      const nota = p.historiaClinicaNom004 || {
        codigoCie10: '',
        motivoConsulta: typeof p.diagnostico === 'string' ? p.diagnostico : '',
        padecimientoActual: typeof p.notaMedica === 'string' ? p.notaMedica : '',
        antecedentesHeredofamiliares: '',
        antecedentesPersonalesNoPatologicos: '',
        antecedentesPersonalesPatologicos: '',
        interrogatorioAparatosSistemas: '',
        exploracionFisica: '',
        estudiosAuxiliares: '',
        diagnostico: typeof p.diagnostico === 'string' ? p.diagnostico : '',
        pronostico: '',
        tratamientoPlan: typeof p.receta === 'string' ? p.receta : '',
      };
      const audit = ClinicalEngine.audit.auditExpediente(p, nota, 'adulto');
      nom004ScoreTotal += audit.score;
      if (audit.aptoParaFirma) pacientesAptosFirma++;
    });

    const realPurchaseSpend = purchaseOrders
      .filter((o) => o.status === 'Completada')
      .reduce((acc, o) => {
        const orderTotal = (o.items || []).reduce(
          (sum, it) => sum + (Number(it.cantidad) || 0) * (Number(it.precioUnitarioEstimado) || 0),
          0
        );
        return acc + orderTotal;
      }, 0);

    const stockReplacementCost = medStock.reduce((acc, m) => {
      const mExt = m as Med & { costo?: number | string; precioCompra?: number | string };
      const unitCost = Number(mExt.costo || mExt.precioCompra || 0);
      const min = Number(m.stockMinimo || 0);
      const cur = Number(m.stock || 0);
      const consumedOrNeeded = cur < min ? min - cur : 0;
      return acc + consumedOrNeeded * unitCost;
    }, 0);

    const costoInsumos = realPurchaseSpend > 0 ? realPurchaseSpend : stockReplacementCost;
    const costoOperativo = purchaseOrders
      .filter((o) => o.status !== 'Completada' && o.status !== 'Cancelada')
      .reduce((acc, o) => {
        const orderTotal = (o.items || []).reduce(
          (sum, it) => sum + (Number(it.cantidad) || 0) * (Number(it.precioUnitarioEstimado) || 0),
          0
        );
        return acc + orderTotal;
      }, 0);
    const totalEgresos = costoInsumos + costoOperativo;
    const balanceNeto = totalIngresos - totalEgresos;
    const margenPorcentaje = totalIngresos > 0 ? ((balanceNeto / totalIngresos) * 100).toFixed(1) : '0';
    const nom004ScorePromedio = Math.round(nom004ScoreTotal / (filteredPatients.length || 1));

    return {
      totalIngresos,
      totalAbonos,
      totalCargosAseguradora,
      totalEgresos,
      costoInsumos,
      costoOperativo,
      balanceNeto,
      margenPorcentaje,
      nom004ScorePromedio,
      pacientesAptosFirma,
    };
  }, [filteredPatients, purchaseOrders, medStock]);

  const handleQuickFilter = (key: string, value: string) => {
    if (key === 'triage') setTriageFilter(value);
    if (key === 'status') setStatusFilter(value);
    if (key === 'insurer') setInsurerFilter(value);
    if (key === 'service') {
      if (value === 'farmacia') {
        setActiveTab('pharmacy');
      } else if (value === 'urgencias') {
        setStatusFilter('urgencias');
      }
    }
    if (key === 'stock') {
      setActiveTab('pharmacy');
    }
  };

  const handleResetFilters = () => {
    setTimeFilter('month');
    setCustomFrom('');
    setCustomTo('');
    setInsurerFilter('all');
    setTriageFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    setCobroFilter('all');
  };

  const periodLabel =
    timeFilter === 'custom' && (customFrom || customTo)
      ? `Personalizado ${customFrom || '…'} a ${customTo || '…'}`
      : `Filtro ${timeFilter}`;

  const hasActiveFilters =
    timeFilter !== 'month' ||
    Boolean(customFrom || customTo) ||
    insurerFilter !== 'all' ||
    triageFilter !== 'all' ||
    statusFilter !== 'all' ||
    cobroFilter !== 'all' ||
    searchQuery.trim() !== '';

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      {/* 1. Encabezado Maestro de Analítica Hospitalaria (Opción A Neutral) */}
      <div
        style={{
          backgroundColor: 'var(--ms-surface)',
          borderColor: 'var(--ms-border)',
          color: 'var(--ms-text)',
        }}
        className="p-5 sm:p-6 rounded-2xl border shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div
              style={{
                backgroundColor: 'var(--ms-brand-soft)',
                color: 'var(--ms-primary)',
              }}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold"
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>Analítica e Indicadores Hospitalarios</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight" style={{ color: 'var(--ms-text)' }}>
              Estadísticas e Indicadores Integrados
            </h1>
            <p className="text-sm" style={{ color: 'var(--ms-muted)' }}>
              Correlación en tiempo real de censo clínico, morbilidad CIE-10, ciclo de ingresos y calidad clínica
            </p>
          </div>

          {/* Botones de Exportación Avanzada */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                AnalyticsExportTools.exportFullHospitalReport(
                  filteredPatients,
                  medStock,
                  financialMetrics,
                  `${periodLabel} - ${filteredPatients.length} pacientes`,
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Descargar reporte completo en Excel con pestañas interconectadas"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Exportar Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                AnalyticsExportTools.exportReportPdf(
                  filteredPatients,
                  financialMetrics,
                  `${periodLabel} - ${filteredPatients.length} pacientes`,
                  {
                    name: config?.hospitalDisplayName,
                    tagline: config?.hospitalTagline,
                    address: config?.hospitalAddress,
                    phone: config?.hospitalPhone,
                    logoBase64: (config as unknown as { logoBase64?: string })?.logoBase64 || config?.hospitalLogoUrl,
                  },
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Generar e imprimir informe ejecutivo hospitalario en formato PDF"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Exportar PDF</span>
            </button>
            <button
              type="button"
              onClick={() => AnalyticsExportTools.exportPatientsCsv(filteredPatients)}
              className="his-btn-secondary inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-sm font-medium cursor-pointer"
              title="Descargar lista de pacientes en CSV"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* 2. Barra de Filtros Cruzados Multidimensionales */}
        <div
          style={{ borderColor: 'var(--ms-border)' }}
          className="pt-4 border-t grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3"
        >
          {/* Rango Temporal */}
          <div>
            <label
              className="text-xs font-semibold block mb-1"
              style={{ color: 'var(--ms-muted)' }}
            >
              Periodo
            </label>
            <select
              value={timeFilter}
              onChange={(e) => {
                const next = e.target.value as TimeFilter;
                setTimeFilter(next);
                if (next === 'custom' && !customFrom && !customTo) {
                  const today = new Date();
                  const pad = (n: number) => String(n).padStart(2, '0');
                  const isoDay = (d: Date) =>
                    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
                  const from = new Date(today.getFullYear(), today.getMonth(), 1);
                  setCustomFrom(isoDay(from));
                  setCustomTo(isoDay(today));
                }
              }}
              style={{
                backgroundColor: 'var(--ms-surface-alt)',
                borderColor: 'var(--ms-border)',
                color: 'var(--ms-text)',
              }}
              className="w-full border text-sm font-medium rounded-xl px-3 py-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2"
            >
              <option value="today">Hoy (24 hrs)</option>
              <option value="week">Últimos 7 días</option>
              <option value="month">Este mes (30 días)</option>
              <option value="year">Este año</option>
              <option value="custom">Rango personalizado…</option>
              <option value="all">Histórico completo</option>
            </select>
          </div>

          {/* Aseguradora */}
          <div>
            <label
              className="text-xs font-semibold block mb-1"
              style={{ color: 'var(--ms-muted)' }}
            >
              Aseguradora
            </label>
            <select
              value={insurerFilter}
              onChange={(e) => setInsurerFilter(e.target.value)}
              style={{
                backgroundColor: 'var(--ms-surface-alt)',
                borderColor: 'var(--ms-border)',
                color: 'var(--ms-text)',
              }}
              className="w-full border text-sm font-medium rounded-xl px-3 py-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2"
            >
              <option value="all">Todas ({uniqueInsurers.length})</option>
              {uniqueInsurers.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          {/* Triage Manchester */}
          <div>
            <label
              className="text-xs font-semibold block mb-1"
              style={{ color: 'var(--ms-muted)' }}
            >
              Prioridad Triage
            </label>
            <select
              value={triageFilter}
              onChange={(e) => setTriageFilter(e.target.value)}
              style={{
                backgroundColor: 'var(--ms-surface-alt)',
                borderColor: 'var(--ms-border)',
                color: 'var(--ms-text)',
              }}
              className="w-full border text-sm font-medium rounded-xl px-3 py-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2"
            >
              <option value="all">Todos los niveles</option>
              <option value="Rojo">Rojo (Reanimación)</option>
              <option value="Amarillo">Amarillo (Urgencia)</option>
              <option value="Verde">Verde (No urgente)</option>
            </select>
          </div>

          {/* Estado de Flujo */}
          <div>
            <label
              className="text-xs font-semibold block mb-1"
              style={{ color: 'var(--ms-muted)' }}
            >
              Estado de Atención
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                backgroundColor: 'var(--ms-surface-alt)',
                borderColor: 'var(--ms-border)',
                color: 'var(--ms-text)',
              }}
              className="w-full border text-sm font-medium rounded-xl px-3 py-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2"
            >
              <option value="all">Todos los estados</option>
              <option value="urgencias">Urgencias (Atención activa)</option>
              <option value="Registrado">Registrado</option>
              <option value="Pendiente de autorización">Pendiente de autorización</option>
              <option value="En toma de signos vitales">En toma de signos vitales</option>
              <option value="En consulta">En consulta</option>
              <option value="En espera de medicamentos">En espera de medicamentos</option>
              <option value="En sala de espera">En sala de espera</option>
              <option value="Hospitalizado">Hospitalizado</option>
              <option value="Ambulatorio">Ambulatorio</option>
              <option value="Alta">Alta</option>
            </select>
          </div>

          <div>
            <label
              className="text-xs font-semibold block mb-1"
              style={{ color: 'var(--ms-muted)' }}
            >
              Cuentas / cobro
            </label>
            <select
              value={cobroFilter}
              onChange={(e) => setCobroFilter(e.target.value as CobroFilter)}
              style={{
                backgroundColor: 'var(--ms-surface-alt)',
                borderColor: 'var(--ms-border)',
                color: 'var(--ms-text)',
              }}
              className="w-full border text-sm font-medium rounded-xl px-3 py-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2"
            >
              {(Object.keys(COBRO_FILTER_LABEL) as CobroFilter[]).map((c) => (
                <option key={c} value={c}>
                  {COBRO_FILTER_LABEL[c]}
                </option>
              ))}
            </select>
          </div>

          {/* Búsqueda */}
          <div>
            <label
              className="text-xs font-semibold block mb-1"
              style={{ color: 'var(--ms-muted)' }}
            >
              Búsqueda
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Paciente o folio..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  backgroundColor: 'var(--ms-surface-alt)',
                  borderColor: 'var(--ms-border)',
                  color: 'var(--ms-text)',
                }}
                className="w-full border text-sm rounded-xl pl-9 pr-3 py-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2"
              />
              <Search className="w-4 h-4 absolute left-3 top-3" style={{ color: 'var(--ms-muted)' }} />
            </div>
          </div>
        </div>

        {timeFilter === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
            <label className="block">
              <span className="text-xs font-semibold" style={{ color: 'var(--ms-muted)' }}>Desde</span>
              <input
                type="date"
                value={customFrom}
                max={customTo || undefined}
                onChange={(e) => setCustomFrom(e.target.value)}
                style={{
                  backgroundColor: 'var(--ms-surface-alt)',
                  borderColor: 'var(--ms-border)',
                  color: 'var(--ms-text)',
                }}
                className="mt-1 w-full border text-sm font-medium rounded-xl px-3 py-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold" style={{ color: 'var(--ms-muted)' }}>Hasta</span>
              <input
                type="date"
                value={customTo}
                min={customFrom || undefined}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setCustomTo(e.target.value)}
                style={{
                  backgroundColor: 'var(--ms-surface-alt)',
                  borderColor: 'var(--ms-border)',
                  color: 'var(--ms-text)',
                }}
                className="mt-1 w-full border text-sm font-medium rounded-xl px-3 py-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2"
              />
            </label>
          </div>
        )}

        {/* Indicador de Filtros Activos */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm" style={{ color: 'var(--ms-muted)' }}>
            <span className="font-medium tabular-nums">
              Mostrando <strong style={{ color: 'var(--ms-text)' }}>{filteredPatients.length}</strong> de{' '}
              {patients.length} pacientes según los filtros seleccionados.
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 min-h-[40px] rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2"
              style={{ color: 'var(--ms-primary)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restablecer filtros
            </button>
          </div>
        )}
      </div>

      {/* 3. Navegación por Pestañas de Dashboards Especializados */}
      <div
        style={{
          backgroundColor: 'var(--ms-surface)',
          borderColor: 'var(--ms-border)',
        }}
        className="flex items-center gap-1.5 overflow-x-auto p-1.5 rounded-2xl border"
      >
        {[
          { id: 'cockpit', label: 'Resumen Ejecutivo 360°', icon: BarChart3 },
          { id: 'triage', label: 'Triage & Ocupación', icon: Activity },
          { id: 'epidemiology', label: 'Epidemiología & CIE-10', icon: Stethoscope },
          { id: 'revenue', label: 'Finanzas & Aseguradoras', icon: DollarSign },
          { id: 'pharmacy', label: 'Farmacia & Insumos', icon: Package },
          { id: 'quality', label: 'Calidad Clínica', icon: ShieldCheck },
          { id: 'history', label: 'Historial de Expedientes', icon: ClipboardList },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as AnalyticsTab)}
              className={`flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-xl font-medium text-sm whitespace-nowrap transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                isActive
                  ? 'his-btn-primary font-semibold'
                  : 'hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
              style={isActive ? undefined : { color: 'var(--ms-text)' }}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Renderizado del Dashboard Activo */}
      <div className="animate-in fade-in duration-200">
        {activeTab === 'cockpit' && (
          <AnalyticsExecutiveCockpit
            patients={filteredPatients}
            theme={theme}
            medStock={medStock}
            metrics={financialMetrics}
            onQuickFilter={handleQuickFilter}
          />
        )}

        {activeTab === 'triage' && (
          <AnalyticsTriageFlow
            patients={filteredPatients}
            theme={theme}
            onSelectPatient={onSelectPatient}
            onQuickFilter={handleQuickFilter}
          />
        )}

        {activeTab === 'epidemiology' && (
          <AnalyticsEpidemiology
            patients={filteredPatients}
            theme={theme}
            onSelectPatient={onSelectPatient}
            onQuickFilter={handleQuickFilter}
          />
        )}

        {activeTab === 'revenue' && (
          <AnalyticsRevenueCycle
            patients={filteredPatients}
            theme={theme}
            onQuickFilter={handleQuickFilter}
          />
        )}

        {activeTab === 'pharmacy' && (
          <AnalyticsPharmacySupply
            medStock={medStock}
            patients={filteredPatients}
            theme={theme}
          />
        )}

        {activeTab === 'quality' && (
          <AnalyticsQualityAudit
            patients={filteredPatients}
            theme={theme}
            onSelectPatient={onSelectPatient}
          />
        )}

        {activeTab === 'history' && (
          <PatientHistoryView
            patients={filteredPatients}
            theme={theme}
            onSelect={onSelectPatient}
          />
        )}
      </div>
    </div>
  );
}