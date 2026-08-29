import { lazy, Suspense, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Patient, Theme, Med } from '../../types';
import type { PharmacyRequest } from '../../types/pharmacy';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS } from '../../constants/navigation';
import { BRAND_NAME } from '../../constants/brandMeta';
import { ROLE_LABELS } from '../../constants/permissions';
import type { UserRole } from '../../types/auth';
import { AlertTriangle, Users, ArrowRight } from '../../constants/icons';
import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';
import { HomeWorklist } from './HomeWorklist';
import { HomeClock } from './HomeClock';
import { HomeDailyItinerary } from './HomeDailyItinerary';
import { buildDashboardWorklist } from '../../utils/dashboardWorklist';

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
  pharmacyPending: number;
  pharmacyRequests?: PharmacyRequest[];
  medStock?: Med[];
  unreadMessages: number;
  onNavigate: (section: AppSection) => void;
  onSelectPatient?: (id: string) => void;
}

/** Módulos de trabajo del Inicio: el mismo menú de la barra, sin duplicar. */
const WORK_ORDER: AppSection[] = [
  'urgencias',
  'pacientes',
  'farmacia',
  'aseguradoras',
];

export function HomeDashboard({
  theme,
  isDark,
  role,
  displayName,
  patients,
  allowedSections,
  pharmacyPending,
  pharmacyRequests,
  medStock,
  unreadMessages,
  onNavigate,
  onSelectPatient,
}: Props) {
  const live = patients.filter((p) => !p.anulado && p.estado !== 'Alta');
  const waitingTriage = live.filter((p) => p.estado === 'Espera Triage').length;
  const inConsult = live.filter((p) => p.estado === 'En Consulta').length;
  const urgentRed = live.filter((p) => p.prioridad === 'Rojo' && p.estado !== 'Alta').length;
  const totalActive = live.filter((p) => p.estado !== 'Alta').length;

  const byId = new Map(APP_SECTIONS.map((s) => [s.id, s]));
  const tiles = WORK_ORDER.map((id) => byId.get(id)).filter(
    (s): s is (typeof APP_SECTIONS)[number] => !!s && allowedSections.includes(s.id),
  );

  const primaryUrgent =
    allowedSections.includes('urgencias') && (waitingTriage > 0 || urgentRed > 0);

  const workItems = useMemo(
    () => buildDashboardWorklist({ patients, pharmacyRequests, medStock }),
    [patients, pharmacyRequests, medStock],
  );

  const [mobilePane, setMobilePane] = useState<'ops' | 'agenda'>('ops');

  const opsPanel = (
    <aside className="min-w-0 flex flex-col gap-3 h-full min-h-0 max-lg:h-auto">
      {allowedSections.includes('urgencias') && (
        <div className="grid grid-cols-3 gap-2">
          <StatCard theme={theme} label="En espera" value={waitingTriage} accent={waitingTriage > 0 ? 'text-red-600' : 'text-teal-600'} icon={Users} />
          <StatCard theme={theme} label="En consulta" value={inConsult} accent="text-mdc-teal" icon={Users} />
          <StatCard theme={theme} label="Activos" value={totalActive} accent="text-mdc-blue dark:text-sky-400" icon={Users} />
          {urgentRed > 0 && (
            <StatCard theme={theme} label="Urgentes" value={urgentRed} accent="text-red-600" icon={AlertTriangle} />
          )}
        </div>
      )}

      <HomeDailyItinerary theme={theme} patients={patients} onSelectPatient={onSelectPatient} />

      <HomeWorklist theme={theme} items={workItems} onNavigate={onNavigate} />

      <div className="lg:hidden shrink-0 space-y-3">
      <UrgenciasCensusPanel
        theme={theme}
        patients={patients}
        onSelectPatient={onSelectPatient || (() => undefined)}
        compact
        showConsult
      />

      <section className="hidden md:block" aria-labelledby="modulos-heading">
        <h2 id="modulos-heading" className={`text-[10px] font-bold uppercase tracking-wide mb-1.5 ${theme.muted}`}>
          Módulos
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {tiles.map((section) => {
            const Icon = section.icon;
            const badge =
              (section.id === 'comunicacion' && unreadMessages > 0) ||
              (section.id === 'farmacia' && pharmacyPending > 0);
            const badgeCount = section.id === 'farmacia' ? pharmacyPending : unreadMessages;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => onNavigate(section.id)}
                className={`relative flex items-center gap-2 px-3 py-2 rounded-xl border min-h-[44px] text-left ${theme.panel} ${
                  section.id === 'urgencias' && waitingTriage > 0 ? 'ring-2 ring-red-500' : ''
                }`}
              >
                <Icon className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} />
                <span className="text-xs font-semibold truncate">{section.label}</span>
                {badge ? (
                  <span className="ml-auto min-w-[18px] h-[18px] rounded-full bg-teal-600 text-white text-[10px] font-bold flex items-center justify-center px-1">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>
      </div>
    </aside>
  );

  const agendaPanel = (
    <div className="min-w-0 min-h-0 h-full">
      <Suspense
        fallback={
          <div className={`h-full min-h-[20rem] rounded-2xl border p-6 text-center text-sm ${theme.panel} ${theme.muted}`}>
            Cargando agenda…
          </div>
        }
      >
        <AgendaCalendar
          theme={theme}
          isDark={isDark}
          patients={patients}
          actorName={displayName}
          onOpenPatient={onSelectPatient}
          fill
        />
      </Suspense>
    </div>
  );

  return (
    <div className="h-full min-h-0 max-w-[88rem] mx-auto w-full px-3 lg:px-5 py-3 flex flex-col gap-3 overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 shrink-0" aria-label="Bienvenida">
        <div className="min-w-0">
          <h1 className={`text-base sm:text-lg font-black leading-tight ${theme.text}`}>{BRAND_NAME}</h1>
          <p className={`text-xs ${theme.muted}`}>
            <span className="font-semibold text-mdc-teal">{displayName}</span>
            {' · '}
            {ROLE_LABELS[role]}
          </p>
        </div>
        <HomeClock theme={theme} />
      </header>

      {primaryUrgent && (
        <button
          type="button"
          onClick={() => onNavigate('urgencias')}
          className="shrink-0 w-full rounded-xl border-2 border-red-600 bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 text-left shadow-md transition group"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold">
              Cola de urgencias: {waitingTriage} en espera
              {urgentRed > 0 ? ` · ${urgentRed} rojos` : ''}
              {inConsult > 0 ? ` · ${inConsult} en consulta` : ''}
            </p>
            <ArrowRight className="w-5 h-5 shrink-0 group-hover:translate-x-1 transition" strokeWidth={2} />
          </div>
        </button>
      )}

      <div
        className="lg:hidden shrink-0 grid grid-cols-2 gap-1 p-1 rounded-xl border"
        role="tablist"
        aria-label="Vista de inicio"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'ops'}
          onClick={() => setMobilePane('ops')}
          className={`min-h-[44px] rounded-lg text-sm font-bold ${
            mobilePane === 'ops' ? 'bg-mdc-teal text-white' : theme.muted
          }`}
        >
          Tablero
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'agenda'}
          onClick={() => setMobilePane('agenda')}
          className={`min-h-[44px] rounded-lg text-sm font-bold ${
            mobilePane === 'agenda' ? 'bg-mdc-teal text-white' : theme.muted
          }`}
        >
          Agenda
        </button>
      </div>

      <div className="flex-1 min-h-0 hidden lg:grid lg:grid-cols-12 gap-4 items-start overflow-hidden">
        <div className="lg:col-span-7 min-w-0 min-h-0 h-full">{agendaPanel}</div>
        <div className="lg:col-span-5 min-w-0 min-h-0 h-full overflow-hidden">{opsPanel}</div>
      </div>

      <div className="flex-1 min-h-0 lg:hidden overflow-hidden">
        {mobilePane === 'ops' ? (
          <div className="h-full overflow-y-auto pb-2">{opsPanel}</div>
        ) : (
          <div className="h-full min-h-0">{agendaPanel}</div>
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
