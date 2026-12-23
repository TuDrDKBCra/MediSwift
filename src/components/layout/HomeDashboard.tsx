import { lazy, Suspense, useMemo, useState, type CSSProperties } from 'react';
import type { Patient, Theme, Med } from '../../types';
import type { PharmacyRequest } from '../../types/pharmacy';
import type { AppSection } from '../../constants/navigation';
import type { SessionIdentity } from '../../types/comms';
import type { StaffMember } from '../../types/staff';
import { canPerform, ROLE_LABELS } from '../../constants/permissions';
import { patientOperationalCensus } from '../../utils/operationalCensus';
import type { UserRole } from '../../types/auth';
import {
  Users,
  User,
  Stethoscope,
  Wallet,
  Plus,
  ArrowRight,
} from '../../constants/icons';
import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';
import { HomeDailyItinerary, type HomeStageFilter } from './HomeDailyItinerary';
import { HomeWorklist } from './HomeWorklist';
import { HomeClock } from './HomeClock';
import { buildDashboardWorklist, formatMxn } from '../../utils/dashboardWorklist';
import { isSameLocalDay, localDateISO, parseFlexibleDate } from '../../utils/datetime';
import { isAnulado } from '../../utils/auditLog';
import { financeSnapshot } from '../../utils/patientSearch';
import { useAppConfig } from '../../hooks/useAppConfig';
import { useTenant } from '../../hooks/useTenant';
import { useDeviceProfile } from '../../hooks/useDeviceProfile';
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

function isDischargedToday(patient: Patient): boolean {
  if (isAnulado(patient) || patient.estado !== 'Alta') return false;
  const times: number[] = [];
  for (const event of patient.eventosClinicos ?? []) {
    if (event.deleted || event.type !== 'nota_alta' || !event.createdAt) continue;
    const at = new Date(event.createdAt);
    if (!Number.isNaN(at.getTime())) times.push(at.getTime());
  }
  for (const stay of patient.hospitalizaciones ?? []) {
    if (!stay.fechaEgreso) continue;
    const at = parseFlexibleDate(stay.fechaEgreso) ?? new Date(stay.fechaEgreso);
    if (!Number.isNaN(at.getTime())) times.push(at.getTime());
  }
  if (times.length > 0) {
    return isSameLocalDay(new Date(Math.max(...times)));
  }
  const fallback =
    parseFlexibleDate(patient.notaMedicaUpdatedAt) ||
    parseFlexibleDate(patient.fechaIngreso);
  return fallback != null && isSameLocalDay(fallback);
}

function stagePillStyle(active: boolean, isDark: boolean): CSSProperties | undefined {
  if (!active) return undefined;
  if (isDark) {
    return {
      backgroundColor: 'color-mix(in srgb, var(--ms-primary-dark, var(--ms-accent, #38BDF8)) 22%, transparent)',
      color: 'var(--ms-primary-ink, #E0F2FE)',
      borderColor: 'color-mix(in srgb, var(--ms-primary-dark, var(--ms-accent, #38BDF8)) 45%, transparent)',
    };
  }
  return {
    backgroundColor: 'var(--ms-brand-soft)',
    color: 'var(--ms-primary-ink, var(--ms-primary))',
    borderColor: 'var(--ms-primary-ink, var(--ms-primary))',
  };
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
  const { config: settings } = useAppConfig();
  const { activeTenant } = useTenant();
  const device = useDeviceProfile();
  const isDesktopGrid = device.viewportWidth >= 1024;
  const census = useMemo(() => patientOperationalCensus(patients), [patients]);
  const waitingTriage = census.waiting;
  const inConsult = census.inConsult;
  const totalActive = census.active;
  const urgentRed = census.urgentRed;

  const [selectedDate, setSelectedDate] = useState<string>(() => localDateISO());
  const [mobilePane, setMobilePane] = useState<'ops' | 'agenda'>('ops');
  const [stageFilter, setStageFilter] = useState<HomeStageFilter>('todos');

  const workItems = useMemo(
    () => buildDashboardWorklist({ patients, pharmacyRequests, medStock }),
    [patients, pharmacyRequests, medStock],
  );

  const pendingBilling = useMemo(() => {
    let count = 0;
    let amount = 0;
    for (const p of patients) {
      if (isAnulado(p)) continue;
      const snap = financeSnapshot(p);
      if (snap.pending) {
        count += 1;
        amount += snap.saldoPorPagar;
      }
    }
    return { count, amount };
  }, [patients]);

  const dischargedTodayIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of patients) {
      if (isDischargedToday(p)) ids.add(p.id);
    }
    return ids;
  }, [patients]);

  const totalWorkCount = useMemo(
    () => workItems.reduce((sum, item) => sum + item.count, 0),
    [workItems],
  );

  const canCreatePatient = canPerform(role, 'createPatient');
  const canOpenIntake = canCreatePatient || allowedSections.includes('urgencias');
  const canOpenSeguros = allowedSections.includes('aseguradoras');

  const handlePrimaryIntake = () => {
    if (canCreatePatient) {
      window.dispatchEvent(new CustomEvent('mediswift:open-new-patient'));
      return;
    }
    if (allowedSections.includes('urgencias')) {
      onNavigate('urgencias');
    }
  };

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

  const kpis = [
    {
      id: 'espera',
      label: 'En espera',
      value: String(waitingTriage),
      sub: urgentRed > 0 ? `${urgentRed} urgente(s) en triage` : 'Cola de admisión y signos',
      icon: User,
      iconClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      id: 'consulta',
      label: 'En consulta',
      value: String(inConsult),
      sub: 'Valoración médica en curso',
      icon: Stethoscope,
      iconClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      id: 'activos',
      label: 'Activos',
      value: String(totalActive),
      sub:
        dischargedTodayIds.size > 0
          ? `${dischargedTodayIds.size} alta(s) hoy`
          : 'Expedientes sin alta',
      icon: Users,
      iconClass: 'text-[var(--ms-primary)] dark:text-sky-300',
    },
    {
      id: 'pendientes',
      label: 'Pendientes / Caja',
      value: pendingBilling.amount > 0 ? formatMxn(pendingBilling.amount) : String(totalWorkCount),
      sub:
        pendingBilling.count > 0
          ? `${pendingBilling.count} cuenta(s) · ${workItems.length} rubro(s)`
          : workItems.length > 0
            ? `${workItems.length} rubro(s) operativo(s)`
            : 'Sin cobros ni trámites pendientes',
      icon: Wallet,
      iconClass: 'text-amber-600 dark:text-amber-400',
    },
  ];

  const stageOptions: Array<{ id: HomeStageFilter; label: string; count: number }> = [
    { id: 'todos', label: 'Todos', count: totalActive },
    { id: 'espera', label: 'En espera', count: waitingTriage },
    { id: 'consulta', label: 'En consulta', count: inConsult },
    { id: 'cobro', label: 'Pendiente Cobro', count: pendingBilling.count },
    { id: 'altas_hoy', label: 'Altas hoy', count: dischargedTodayIds.size },
  ];

  const opsPanel = (
    <div className="flex flex-col gap-4 min-w-0">
      <HomeDailyItinerary
        theme={theme}
        isDark={isDark}
        patients={patients}
        onSelectPatient={onSelectPatient}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        stageFilter={stageFilter}
        onClearStageFilter={() => setStageFilter('todos')}
        dischargedTodayIds={dischargedTodayIds}
      />

      <HomeWorklist
        theme={theme}
        items={workItems}
        onNavigate={onNavigate}
        highlightBilling={stageFilter === 'cobro'}
      />

      <UrgenciasCensusPanel
        theme={theme}
        patients={patients}
        onSelectPatient={onSelectPatient || (() => undefined)}
        compact
        showBeds
        showConsult={false}
      />
    </div>
  );

  const agendaPanel = (
    <div className="min-w-0 min-h-[38rem] flex flex-col h-full">
      <Suspense
        fallback={
          <div className="min-h-[38rem] rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-muted)] p-6 text-center text-sm flex items-center justify-center">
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
      {/* 1. Cabecera limpia de 1 línea + Reloj discreto + CTA Nuevo Ingreso */}
      <header
        className="flex flex-wrap items-center justify-between gap-3 shrink-0"
        aria-label="Encabezado del Hospital"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--ms-text)] truncate">
              {institutionTitle}
            </h1>
            <span className="text-xs font-normal text-[var(--ms-muted)] truncate">
              {subLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <HomeClock theme={theme} variant="dashboard" />
          {canOpenIntake && (
            <button
              type="button"
              onClick={handlePrimaryIntake}
              className="min-h-[36px] px-3 py-1.5 rounded-[2px] border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span>Nuevo Ingreso</span>
            </button>
          )}
        </div>
      </header>

      {/* 2. Tira plana de 4 KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0" aria-label="Indicadores operativos">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.id}
              className="ms-kpi-card rounded-[2px] border border-[var(--ms-border)] bg-[var(--ms-surface)] p-4 flex flex-col justify-between gap-1.5"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--ms-muted)]">
                <Icon className={`w-3.5 h-3.5 shrink-0 ${kpi.iconClass}`} aria-hidden />
                <span className="truncate">{kpi.label}</span>
              </div>
              <div className="text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight text-[var(--ms-text)] leading-tight">
                {kpi.value}
              </div>
              <p className="text-xs text-[var(--ms-muted)] leading-snug">{kpi.sub}</p>
            </div>
          );
        })}
      </section>

      {/* Selector de pestañas para móvil / tablet (< 1024px) */}
      {!isDesktopGrid && (
        <div
          className="shrink-0 grid grid-cols-2 gap-1 p-1 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)]"
          role="tablist"
          aria-label="Vistas de inicio"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'ops'}
            onClick={() => setMobilePane('ops')}
            style={stagePillStyle(mobilePane === 'ops', isDark)}
            className={`min-h-[44px] py-2 px-3 rounded-xl border border-transparent text-xs font-medium transition cursor-pointer ${
              mobilePane === 'ops' ? 'font-semibold' : 'text-[var(--ms-muted)]'
            }`}
          >
            Tablero y Atenciones
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'agenda'}
            onClick={() => setMobilePane('agenda')}
            style={stagePillStyle(mobilePane === 'agenda', isDark)}
            className={`min-h-[44px] py-2 px-3 rounded-xl border border-transparent text-xs font-medium transition cursor-pointer ${
              mobilePane === 'agenda' ? 'font-semibold' : 'text-[var(--ms-muted)]'
            }`}
          >
            Agenda Hospitalaria
          </button>
        </div>
      )}

      {/* 3. Grid principal (sin doble montaje): Escritorio (>= 1024px) o Móvil/Tablet (< 1024px) */}
      {isDesktopGrid ? (
        <div className="grid grid-cols-12 gap-5 items-start">
          <div className="col-span-5 min-w-0">{opsPanel}</div>
          <div className="col-span-7 min-w-0">{agendaPanel}</div>
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          {mobilePane === 'ops' ? opsPanel : agendaPanel}
        </div>
      )}

      {/* 4. Barra inferior de filtro por etapas en cliente */}
      <nav
        className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0"
        aria-label="Filtrar flujo operativo por etapa"
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0">
          {stageOptions.map((st) => {
            const active = stageFilter === st.id;
            return (
              <button
                key={st.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStageFilter(st.id);
                  setMobilePane('ops');
                }}
                style={stagePillStyle(active, isDark)}
                className={`min-h-[44px] lg:min-h-[38px] px-3.5 py-1.5 rounded-xl border text-left shrink-0 transition cursor-pointer flex items-center gap-2 ${
                  active
                    ? 'font-semibold'
                    : 'border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                }`}
              >
                <span className="text-sm font-semibold tabular-nums leading-none text-[var(--ms-text)]">
                  {st.count}
                </span>
                <span className="text-xs font-medium whitespace-nowrap">{st.label}</span>
              </button>
            );
          })}
        </div>

        {canOpenSeguros && (stageFilter === 'cobro' || pendingBilling.count > 0) && (
          <button
            type="button"
            onClick={() => onNavigate('aseguradoras')}
            className="min-h-[44px] lg:min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-xs font-semibold text-[var(--ms-text)] inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
          >
            <Wallet className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
            <span>Ir a Seguros y Caja</span>
            <ArrowRight className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
          </button>
        )}
      </nav>

      {/* Pie de página */}
      <footer className="mt-auto py-3 text-center text-xs text-[var(--ms-muted)] border-t border-[var(--ms-border)] shrink-0 select-none">
        {isOriginLockedToSingleTenant() && !activeTenant.isNeutral
          ? `${institutionTitle} · Expediente Clínico Electrónico`
          : 'MediSwift · Sistema Hospitalario y Expediente Clínico Electrónico'}
      </footer>
    </div>
  );
}
