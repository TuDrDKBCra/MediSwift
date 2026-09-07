import { lazy, Suspense, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Patient, Theme, Med } from '../../types';
import type { PharmacyRequest } from '../../types/pharmacy';
import type { AppSection } from '../../constants/navigation';
import { BRAND_NAME } from '../../constants/brandMeta';
import { ROLE_LABELS } from '../../constants/permissions';
import { isInConsultStatus, isWaitingStatus } from '../../constants/patientStatus';
import type { UserRole } from '../../types/auth';
import { AlertTriangle, Users, ArrowRight, Calendar, ClipboardList, Columns } from '../../constants/icons';
import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';
import { HomeWorklist } from './HomeWorklist';
import { HomeDailyItinerary } from './HomeDailyItinerary';
import { buildDashboardWorklist } from '../../utils/dashboardWorklist';
import { localDateISO } from '../../utils/datetime';
import { useAppConfig } from '../../hooks/useAppConfig';

const AgendaCalendar = lazy(() =>
  import('../agenda/AgendaCalendar').then((m) => ({ default: m.AgendaCalendar })),
);

interface Props {
  theme: Theme;
  isDark: boolean;
  role: UserRole;
  displayName: string;
  patients: Patient[];
  allowedSections: AppSection[];
  pharmacyPending?: number;
  pharmacyRequests?: PharmacyRequest[];
  medStock?: Med[];
  unreadMessages?: number;
  onNavigate: (section: AppSection) => void;
  onSelectPatient?: (id: string) => void;
}

export function HomeDashboard({
  theme,
  isDark,
  role,
  displayName,
  patients,
  allowedSections,
  pharmacyRequests,
  medStock,
  onNavigate,
  onSelectPatient,
}: Props) {
  const { config: appConfig } = useAppConfig();
  const hospitalName = appConfig.hospitalDisplayName || BRAND_NAME;

  // KPIs en tiempo real sincronizados exactamente con el censo vivo
  const live = useMemo(
    () => patients.filter((p) => !p.anulado && p.estado !== 'Alta'),
    [patients],
  );
  const waitingTriage = useMemo(
    () => live.filter((p) => isWaitingStatus(p.estado)).length,
    [live],
  );
  const inConsult = useMemo(
    () => live.filter((p) => isInConsultStatus(p.estado)).length,
    [live],
  );
  const urgentRed = useMemo(
    () => live.filter((p) => p.prioridad === 'Rojo').length,
    [live],
  );
  const totalActive = live.length;

  const primaryUrgent =
    allowedSections.includes('urgencias') && (waitingTriage > 0 || urgentRed > 0);

  const workItems = useMemo(
    () => buildDashboardWorklist({ patients, pharmacyRequests, medStock }),
    [patients, pharmacyRequests, medStock],
  );

  // Modo de visualización: Itinerario del Día, Vista Dual (Itinerario + Agenda) o Agenda Completa
  const [activeTab, setActiveTab] = useState<'itinerario' | 'split' | 'agenda'>('split');
  const [selectedDate, setSelectedDate] = useState<string>(() => localDateISO());

  return (
    <div className="h-full min-h-0 max-w-[96rem] mx-auto w-full px-3 sm:px-4 lg:px-6 py-3 flex flex-col gap-3 overflow-hidden">
      {/* Encabezado y Bienvenida */}
      <header className="flex flex-wrap items-center justify-between gap-3 shrink-0" aria-label="Bienvenida">
        <div className="min-w-0">
          <h1 className={`text-base sm:text-lg font-black leading-tight ${theme.text}`}>{hospitalName}</h1>
          <p className={`text-xs ${theme.muted}`}>
            <span className="font-semibold text-mdc-teal">{displayName}</span>
            {' · '}
            {ROLE_LABELS[role]}
          </p>
        </div>

        {/* Selector de vista principal: Itinerario vs Vista Dual vs Agenda */}
        <div className="inline-flex rounded-xl bg-slate-200 dark:bg-slate-800 p-1 border border-slate-300 dark:border-slate-700 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('split')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              activeTab === 'split'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Vista dividida con el itinerario y la agenda calendario en la misma pantalla"
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Itinerario + Agenda</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('itinerario')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              activeTab === 'itinerario'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Itinerario Solo</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('agenda')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              activeTab === 'agenda'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Agenda Completa</span>
          </button>
        </div>
      </header>

      {/* Alerta de urgencias prioritaria */}
      {primaryUrgent && (
        <button
          type="button"
          onClick={() => onNavigate('urgencias')}
          className="shrink-0 w-full rounded-xl border-2 border-red-600 bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 text-left shadow-md transition group"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold">
              Cola de urgencias: {waitingTriage} en espera
              {urgentRed > 0 ? ` · ${urgentRed} clasificados en rojo` : ''}
              {inConsult > 0 ? ` · ${inConsult} en consulta activa` : ''}
            </p>
            <ArrowRight className="w-5 h-5 shrink-0 group-hover:translate-x-1 transition" strokeWidth={2} />
          </div>
        </button>
      )}

      {/* PRIMER CUADRANTE: KPIs sincronizados y Mapa Rápido de Camas */}
      {allowedSections.includes('urgencias') && (
        <section className="shrink-0 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2.5 items-stretch" aria-label="Primer cuadrante operativo">
          <div className="col-span-2 sm:col-span-4 lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <StatCard
              theme={theme}
              label="En espera"
              value={waitingTriage}
              accent={waitingTriage > 0 ? 'text-red-600 dark:text-red-400' : 'text-teal-600 dark:text-teal-400'}
              icon={Users}
            />
            <StatCard
              theme={theme}
              label="En consulta"
              value={inConsult}
              accent="text-mdc-teal"
              icon={Users}
            />
            <StatCard
              theme={theme}
              label="Activos"
              value={totalActive}
              accent="text-blue-600 dark:text-sky-400"
              icon={Users}
            />
            <StatCard
              theme={theme}
              label="Urgentes (Rojo)"
              value={urgentRed}
              accent={urgentRed > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'}
              icon={AlertTriangle}
            />
          </div>

          {/* Censo compacto de camas en primer cuadrante */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-7 min-w-0">
            <UrgenciasCensusPanel
              theme={theme}
              patients={patients}
              onSelectPatient={onSelectPatient || (() => undefined)}
              compact
              showConsult={false}
            />
          </div>
        </section>
      )}

      {/* ÁREA PRINCIPAL: Vista Dual (Split), Itinerario del Día o Agenda Completa */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'split' ? (
          <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch overflow-hidden">
            {/* Mitad Izquierda: Itinerario y Registro de Pacientes del Día (6 o 7 columnas) */}
            <div className="lg:col-span-6 xl:col-span-6 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
              <HomeDailyItinerary
                theme={theme}
                patients={patients}
                onSelectPatient={onSelectPatient}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
              />
            </div>

            {/* Mitad Derecha: Agenda / Calendario Interactivo con vista de semana/día (6 columnas) */}
            <div className="lg:col-span-6 xl:col-span-6 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
              <Suspense
                fallback={
                  <div className={`h-full min-h-[20rem] rounded-2xl border p-6 text-center text-sm flex items-center justify-center ${theme.panel} ${theme.muted}`}>
                    Cargando agenda hospitalaria…
                  </div>
                }
              >
                <AgendaCalendar
                  theme={theme}
                  isDark={isDark}
                  patients={patients}
                  actorName={displayName}
                  onOpenPatient={onSelectPatient}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  fill
                />
              </Suspense>
            </div>
          </div>
        ) : activeTab === 'itinerario' ? (
          <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start overflow-hidden">
            {/* Itinerario como eje operativo central (8 columnas en escritorio) */}
            <div className="lg:col-span-8 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
              <HomeDailyItinerary
                theme={theme}
                patients={patients}
                onSelectPatient={onSelectPatient}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
              />
            </div>

            {/* Columna lateral derecha: Tareas pendientes y consulta en curso (4 columnas) */}
            <div className="lg:col-span-4 min-w-0 min-h-0 h-full overflow-y-auto space-y-3 pr-1 no-scrollbar">
              <HomeWorklist theme={theme} items={workItems} onNavigate={onNavigate} />

              <UrgenciasCensusPanel
                theme={theme}
                patients={patients}
                onSelectPatient={onSelectPatient || (() => undefined)}
                compact
                showBeds={false}
                showConsult
              />
            </div>
          </div>
        ) : (
          <div className="h-full min-h-0 overflow-hidden">
            <Suspense
              fallback={
                <div className={`h-full min-h-[20rem] rounded-2xl border p-6 text-center text-sm flex items-center justify-center ${theme.panel} ${theme.muted}`}>
                  Cargando agenda hospitalaria…
                </div>
              }
            >
              <AgendaCalendar
                theme={theme}
                isDark={isDark}
                patients={patients}
                actorName={displayName}
                onOpenPatient={onSelectPatient}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                fill
              />
            </Suspense>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  theme,
  label,
  value,
  accent,
  icon: Icon,
}: {
  theme: Theme;
  label: string;
  value: number;
  accent: string;
  icon: LucideIcon;
}) {
  return (
    <div className={`rounded-xl border px-3 py-2 min-w-[4.5rem] ${theme.panel}`} role="group" aria-label={`${label}: ${value}`}>
      <div className="flex items-center gap-1.5">
        <Icon className={`w-3.5 h-3.5 ${accent}`} strokeWidth={1.75} aria-hidden />
        <span className={`text-[10px] uppercase font-bold ${theme.muted}`}>{label}</span>
      </div>
      <div className={`text-xl font-black ${accent}`}>{value}</div>
    </div>
  );
}
