import { lazy, Suspense, useMemo, useState, useEffect } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Patient, Theme, Med } from '../../types';
import type { PharmacyRequest } from '../../types/pharmacy';
import type { AppSection } from '../../constants/navigation';
import type { SessionIdentity } from '../../types/comms';
import type { StaffMember } from '../../types/staff';
import { ROLE_LABELS } from '../../constants/permissions';
import { patientOperationalCensus } from '../../utils/operationalCensus';
import { useBedContext } from '../../contexts/BedContext';
import type { UserRole } from '../../types/auth';
import { Users, User, Stethoscope } from '../../constants/icons';
import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';
import { HomeDailyItinerary } from './HomeDailyItinerary';
import { HomeWorklist } from './HomeWorklist';
import { HomeClock } from './HomeClock';
import { buildDashboardWorklist } from '../../utils/dashboardWorklist';
import { localDateISO } from '../../utils/datetime';
import { useAppConfig } from '../../hooks/useAppConfig';
import { useTenant } from '../../hooks/useTenant';
import { isOriginLockedToSingleTenant } from '../../utils/bootBrandingSync';
import { BRAND_NAME } from '../../constants/brandMeta';

const AgendaCalendar = lazy(() =>
  import('../agenda/AgendaCalendar').then((m) => ({ default: m.AgendaCalendar })),
);

interface Props {
  theme: Theme;
  isDark: boolean;
  role: UserRole;
  displayName: string;
  identity?: SessionIdentity | null;
  staff?: StaffMember[];
  onSelectIdentity?: (
    staffId: string,
    staffNombre: string,
    area?: string,
    cedulaProfesional?: string,
    especialidad?: string,
  ) => void;
  onClearIdentity?: () => void;
  onChangeIdentity?: () => void;
  patients: Patient[];
  allowedSections: AppSection[];
  pharmacyPending?: number;
  pharmacyRequests?: PharmacyRequest[];
  medStock?: Med[];
  unreadMessages?: number;
  onNavigate: (section: AppSection) => void;
  onSelectPatient?: (id: string) => void;
  onStartTurn?: (id: string) => void;
}

export function HomeDashboard({
  theme,
  isDark,
  role,
  displayName,
  patients,
  allowedSections,
  pharmacyPending = 0,
  pharmacyRequests,
  medStock,
  onNavigate,
  onSelectPatient,
}: Props) {
  const { config: settings } = useAppConfig();
  const { activeTenant } = useTenant();
  const census = useMemo(() => patientOperationalCensus(patients), [patients]);
  const waitingTriage = census.waiting;
  const inConsult = census.inConsult;
  const totalActive = census.active;

  const [selectedDate, setSelectedDate] = useState<string>(() => localDateISO());
  const [mobilePane, setMobilePane] = useState<'agenda' | 'ops'>('agenda');

  const workItems = useMemo(
    () => buildDashboardWorklist({ patients, pharmacyRequests, medStock }),
    [patients, pharmacyRequests, medStock],
  );

  const institutionTitle =
    (activeTenant.isNeutral
      ? activeTenant.name
      : activeTenant.id !== 'medicaciudad'
        ? activeTenant.name
        : settings?.hospitalDisplayName || activeTenant.name) || BRAND_NAME;

  const subLabel = useMemo(() => {
    const roleText = ROLE_LABELS[role] || 'Administrador';
    if (!displayName || displayName === 'Administrador' || displayName === 'Admin') {
      return `Exploración — Demostración · ${roleText}`;
    }
    return `${displayName} · ${roleText}`;
  }, [displayName, role]);

  const opsPanel = (
    <div className="flex flex-col gap-3.5 min-w-0">
      {/* 1. Fila de 3 tarjetas de estadísticas (EN ESPERA, EN CONSULTA, ACTIVOS) */}
      <div className="grid grid-cols-3 gap-2.5">
        <div
          className={`p-3 rounded-2xl border flex flex-col gap-1 shadow-xs transition ${theme.panel} ${theme.border}`}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <User className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="truncate">EN ESPERA</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            {waitingTriage}
          </div>
        </div>

        <div
          className={`p-3 rounded-2xl border flex flex-col gap-1 shadow-xs transition ${theme.panel} ${theme.border}`}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Stethoscope className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span className="truncate">EN CONSULTA</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
            {inConsult}
          </div>
        </div>

        <div
          className={`p-3 rounded-2xl border flex flex-col gap-1 shadow-xs transition ${theme.panel} ${theme.border}`}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Users className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300" />
            <span className="truncate">ACTIVOS</span>
          </div>
          <div className={`text-2xl sm:text-3xl font-black tabular-nums ${theme.text}`}>
            {totalActive}
          </div>
        </div>
      </div>

      {/* 2. Registro y Atenciones (HomeDailyItinerary) */}
      <HomeDailyItinerary
        theme={theme}
        patients={patients}
        onSelectPatient={onSelectPatient}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
      />

      {/* 3. Pendiente a primera vista (HomeWorklist) */}
      <HomeWorklist
        theme={theme}
        items={workItems}
        onNavigate={onNavigate}
      />

      {/* 4. Camas - disponibilidad */}
      <div className={`rounded-2xl border p-3.5 space-y-3 shadow-xs ${theme.panel} ${theme.border}`}>
        <h2 className={`text-sm font-black ${theme.text}`}>Camas - disponibilidad</h2>
        <UrgenciasCensusPanel
          theme={theme}
          patients={patients}
          onSelectPatient={onSelectPatient || (() => undefined)}
          compact
          showBeds
          showConsult={false}
        />
      </div>
    </div>
  );

  const agendaPanel = (
    <div className="min-w-0 min-h-[38rem] flex flex-col h-full">
      <Suspense
        fallback={
          <div
            className={`min-h-[38rem] rounded-2xl border p-6 text-center text-sm flex items-center justify-center ${theme.panel} ${theme.muted}`}
          >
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
  );

  return (
    <div className="h-full min-h-0 max-w-[102rem] mx-auto w-full px-3 sm:px-5 lg:px-6 py-4 flex flex-col gap-4 overflow-y-auto">
      {/* SUBHEADER: HOSPITAL & ROL A LA IZQUIERDA, RELOJ AL ESTILO HIS A LA DERECHA */}
      <header
        className="flex flex-wrap items-center justify-between gap-4 shrink-0 pb-1"
        aria-label="Encabezado del Hospital"
      >
        <div className="min-w-0">
          <h1 className={`text-xl sm:text-2xl lg:text-3xl font-black leading-tight tracking-tight ${theme.text}`}>
            {institutionTitle}
          </h1>
          <p className={`text-xs sm:text-sm font-medium mt-0.5 ${theme.muted}`}>
            {subLabel}
          </p>
        </div>
        <HomeClock theme={theme} variant="dashboard" />
      </header>

      {/* Selector de pestañas para pantallas móviles */}
      <div
        className="lg:hidden shrink-0 grid grid-cols-2 gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80"
        role="tablist"
        aria-label="Vistas de inicio"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'agenda'}
          onClick={() => setMobilePane('agenda')}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
            mobilePane === 'agenda' ? 'bg-mdc-blue text-white shadow-xs' : theme.muted
          }`}
        >
          Agenda Hospitalaria
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'ops'}
          onClick={() => setMobilePane('ops')}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
            mobilePane === 'ops' ? 'bg-mdc-blue text-white shadow-xs' : theme.muted
          }`}
        >
          Tablero y Camas
        </button>
      </div>

      {/* DISPOSICIÓN PRINCIPAL DE 2 COLUMNAS (AGENDA 60% IZQUIERDA / TABLERO 40% DERECHA) */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 xl:col-span-7 min-w-0">{agendaPanel}</div>
        <div className="lg:col-span-5 xl:col-span-5 min-w-0">{opsPanel}</div>
      </div>

      {/* VISTA MÓVIL / TABLET */}
      <div className="lg:hidden min-h-0 flex-1">
        {mobilePane === 'agenda' ? agendaPanel : opsPanel}
      </div>

      {/* PIE DE PÁGINA OFICIAL */}
      <footer className="mt-auto py-3 text-center text-[11.5px] font-medium text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 shrink-0 select-none">
        {isOriginLockedToSingleTenant() && !activeTenant.isNeutral
          ? `${institutionTitle} · Expediente Clínico Electrónico`
          : 'MediSwift · Sistema Hospitalario y Expediente Clínico Electrónico'}
      </footer>
    </div>
  );
}
