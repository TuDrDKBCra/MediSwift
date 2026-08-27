import { lazy, Suspense } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Patient, Theme } from '../../types';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS } from '../../constants/navigation';
import { BRAND_NAME } from '../../constants/brandMeta';
import { ROLE_LABELS } from '../../constants/permissions';
import type { UserRole } from '../../types/auth';
import { AlertTriangle, Users, ArrowRight } from '../../constants/icons';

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

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-4 lg:p-6 space-y-4 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-2 px-1" aria-label="Bienvenida">
        <div className="min-w-0">
          <h1 className={`text-lg sm:text-xl font-black ${theme.text}`}>{BRAND_NAME}</h1>
          <p className={`text-xs sm:text-sm ${theme.muted}`}>
            <span className="font-semibold text-mdc-teal">{displayName}</span>
            {' · '}
            {ROLE_LABELS[role]}
          </p>
        </div>
        {allowedSections.includes('urgencias') && (
          <div className="flex flex-wrap gap-2">
            <StatCard theme={theme} label="En espera" value={waitingTriage} accent={waitingTriage > 0 ? 'text-red-600' : 'text-teal-600'} icon={Users} />
            <StatCard theme={theme} label="Activos" value={totalActive} accent="text-mdc-blue dark:text-sky-400" icon={Users} />
            {urgentRed > 0 && (
              <StatCard theme={theme} label="Urgentes" value={urgentRed} accent="text-red-600" icon={AlertTriangle} />
            )}
          </div>
        )}
      </header>

      {primaryUrgent && (
        <button
          type="button"
          onClick={() => onNavigate('urgencias')}
          className="w-full rounded-xl border-2 border-red-600 bg-red-600 hover:bg-red-700 text-white px-4 py-3 text-left shadow-md transition group"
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

      <Suspense
        fallback={
          <div className={`rounded-2xl border p-8 text-center text-sm ${theme.panel} ${theme.muted}`}>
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
        />
      </Suspense>

      <section aria-labelledby="modulos-heading">
        <h2 id="modulos-heading" className={`text-[10px] font-bold uppercase tracking-wide mb-2 ${theme.muted}`}>
          Módulos
        </h2>
        <div className="flex flex-wrap gap-2">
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
                className={`relative inline-flex items-center gap-2 px-3 py-2 rounded-xl border min-h-[44px] text-sm font-semibold ${theme.panel} ${
                  section.id === 'urgencias' && waitingTriage > 0 ? 'ring-2 ring-red-500' : ''
                }`}
              >
                <Icon className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                {section.label}
                {badge ? (
                  <span className="min-w-[18px] h-[18px] rounded-full bg-teal-600 text-white text-[10px] font-bold flex items-center justify-center px-1">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>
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
    <div className={`rounded-xl border px-3 py-2 min-w-[5.5rem] ${theme.panel}`} role="group" aria-label={`${label}: ${value}`}>
      <div className="flex items-center gap-1.5">
        <Icon className={`w-3.5 h-3.5 ${accent}`} strokeWidth={1.75} aria-hidden />
        <span className={`text-[10px] uppercase font-bold ${theme.muted}`}>{label}</span>
      </div>
      <div className={`text-xl font-black ${accent}`}>{value}</div>
    </div>
  );
}
