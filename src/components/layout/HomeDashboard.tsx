import { lazy, Suspense, useMemo, useState, useEffect } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Patient, Theme, Med } from '../../types';
import type { PharmacyRequest } from '../../types/pharmacy';
import type { AppSection } from '../../constants/navigation';
import { BRAND_NAME } from '../../constants/brandMeta';
import { ROLE_LABELS } from '../../constants/permissions';
import { patientOperationalCensus, CENSUS_LABELS, nextWaitingPatient } from '../../utils/operationalCensus';
import { useBedContext } from '../../contexts/BedContext';
import type { UserRole } from '../../types/auth';
import { Users, ArrowRight, Calendar, ClipboardList, Columns, Clock, Heart } from '../../constants/icons';
import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';
import { HomeWorklist } from './HomeWorklist';
import { HomeDailyItinerary } from './HomeDailyItinerary';
import { buildDashboardWorklist } from '../../utils/dashboardWorklist';
import { localDateISO } from '../../utils/datetime';
import { useAppConfig } from '../../hooks/useAppConfig';

const AgendaCalendar = lazy(() =>
  import('../agenda/AgendaCalendar').then((m) => ({ default: m.AgendaCalendar })),
);

/** Roles operativos: Inicio por defecto en itinerario / cola de trabajo. */
const OPERATIONAL_HOME_ROLES: ReadonlySet<UserRole> = new Set([
  'medico',
  'enfermeria',
  'recepcionista',
  'cirujano',
  'especialista',
]);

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
  onStartTurn?: (id: string) => void;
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
  onStartTurn,
}: Props) {
  const { config: appConfig } = useAppConfig();
  const hospitalName = appConfig.hospitalDisplayName || BRAND_NAME;

  const { censusStats } = useBedContext();
  const census = useMemo(() => patientOperationalCensus(patients), [patients]);
  const waitingTriage = census.waiting;
  const inConsult = census.inConsult;
  const urgentRed = census.urgentRed;
  const totalActive = census.active;
  const live = useMemo(
    () => patients.filter((p) => !p.anulado && p.estado !== 'Alta'),
    [patients],
  );

  const primaryUrgent =
    allowedSections.includes('urgencias') && (waitingTriage > 0 || urgentRed > 0);
  const nextPatient = useMemo(() => nextWaitingPatient(patients), [patients]);

  const workItems = useMemo(
    () => buildDashboardWorklist({ patients, pharmacyRequests, medStock }),
    [patients, pharmacyRequests, medStock],
  );

  const [activeTab, setActiveTabState] = useState<'split' | 'itinerario' | 'agenda'>(() => {
    return (localStorage.getItem('mediswift_home_tab') as any) || (OPERATIONAL_HOME_ROLES.has(role) ? 'itinerario' : 'split');
  });

  const setActiveTab = (tab: 'split' | 'itinerario' | 'agenda') => {
    setActiveTabState(tab);
    localStorage.setItem('mediswift_home_tab', tab);
  };

  useState(() => {
    // Si hay un tab guardado, asegurar sincronización
  });

  // Escuchar cambio de pestaña desde el submenú de la barra lateral
  useEffect(() => {
    const handleSetHomeTab = (e: Event) => {
      const custom = e as CustomEvent<'split' | 'itinerario' | 'agenda'>;
      if (custom.detail) {
        setActiveTab(custom.detail);
      }
    };
    window.addEventListener('mediswift:set-home-tab', handleSetHomeTab);
    return () => window.removeEventListener('mediswift:set-home-tab', handleSetHomeTab);
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(() => localDateISO());

  // Pacientes favoritos persistentes
  const [favoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('mediswift_favorite_patients');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const favoritePatients = useMemo(() => {
    return favoriteIds
      .map((id) => patients.find((p) => p.id === id && !p.anulado))
      .filter((p): p is Patient => !!p)
      .slice(0, 5);
  }, [favoriteIds, patients]);

  // Pacientes recientes desde localStorage
  const recentPatients = useMemo(() => {
    try {
      const raw = localStorage.getItem('mediswift_recent_patients');
      if (raw) {
        const ids: string[] = JSON.parse(raw);
        const matched = ids
          .map((id) => patients.find((p) => p.id === id && !p.anulado))
          .filter((p): p is Patient => !!p);
        if (matched.length > 0) return matched.slice(0, 5);
      }
    } catch {}
    return live.slice(0, 4);
  }, [patients, live]);

  return (
    <div className="h-full min-h-0 max-w-[96rem] mx-auto w-full px-3 sm:px-4 lg:px-6 py-3 flex flex-col gap-3 overflow-y-auto">
      <header className="flex flex-wrap items-center justify-between gap-3 shrink-0" aria-label="Bienvenida">
        <div className="min-w-0">
          <h1 className={`text-base sm:text-lg font-black leading-tight ${theme.text}`}>{hospitalName}</h1>
          <p className={`text-xs ${theme.muted}`}>
            <span className="font-semibold text-mdc-teal">{displayName}</span>
            {' · '}
            {ROLE_LABELS[role]}
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200 dark:bg-slate-800 p-1 border border-slate-300 dark:border-slate-700 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('split')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              activeTab === 'split'
                ? 'bg-mdc-teal text-white shadow-sm'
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
                ? 'bg-mdc-teal text-white shadow-sm'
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
                ? 'bg-mdc-teal text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Agenda Completa</span>
          </button>
        </div>
      </header>

      {activeTab === 'split' ? (
        <div className="flex-1 min-h-[52rem] grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* LADO IZQUIERDO: EL RESTO */}
          <div className="lg:col-span-5 xl:col-span-4 min-w-0 flex flex-col gap-3 h-full">
            {primaryUrgent && (
              <button
                type="button"
                onClick={() => {
                  if (nextPatient && onStartTurn) onStartTurn(nextPatient.id);
                  else onNavigate('urgencias');
                }}
                className="w-full rounded-xl border-2 border-red-600 bg-red-600 hover:bg-red-700 text-white px-3 py-2 text-left shadow-md transition group shrink-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold truncate">
                    {nextPatient ? `Siguiente: ${nextPatient.nombre}` : `Urgencias: ${waitingTriage} en espera`}
                  </p>
                  <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-1 transition" />
                </div>
              </button>
            )}

            <section className={`shrink-0 rounded-xl border p-2 flex flex-col gap-2 ${theme.panel} ${theme.border}`}>
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <Clock className="w-3 h-3 text-blue-500" /> Recientes
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recentPatients.slice(0, 4).map((p) => (
                    <button key={p.id} onClick={() => onSelectPatient?.(p.id)} className="px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-800 border rounded-lg hover:border-blue-500 transition shadow-2xs truncate max-w-[140px]">
                      {p.nombre.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <Heart className="w-3 h-3 text-rose-500" /> Favoritos
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {favoritePatients.map((p) => (
                    <button key={`fav-${p.id}`} onClick={() => onSelectPatient?.(p.id)} className="px-2 py-1 text-xs font-semibold bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 rounded-lg hover:border-rose-400 transition shadow-2xs truncate max-w-[140px] text-slate-800 dark:text-slate-200">
                      {p.nombre.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {allowedSections.includes('urgencias') && (
              <section className={`shrink-0 space-y-1.5 p-2 rounded-xl border ${theme.panel} ${theme.border}`}>
                <div className="grid grid-cols-2 gap-1.5">
                  <StatCard theme={theme} label={CENSUS_LABELS.waitingShort} value={waitingTriage} accent={waitingTriage > 0 ? 'text-red-600 dark:text-red-400' : 'text-teal-600 dark:text-teal-400'} icon={Users} />
                  <StatCard theme={theme} label={CENSUS_LABELS.inConsult} value={inConsult} accent="text-mdc-teal" icon={Users} />
                  <StatCard theme={theme} label={CENSUS_LABELS.active} value={totalActive} accent="text-blue-600 dark:text-sky-400" icon={Users} />
                  <StatCard theme={theme} label={CENSUS_LABELS.bedsOccupied} value={censusStats.occupiedBeds} accent={censusStats.occupancyRate > 80 ? 'text-amber-600 dark:text-amber-400' : 'text-teal-600 dark:text-teal-400'} icon={Users} />
                </div>
                <UrgenciasCensusPanel theme={theme} patients={patients} onSelectPatient={onSelectPatient || (() => undefined)} compact showConsult={false} />
              </section>
            )}

            <div className="flex-1 min-h-[20rem] flex flex-col min-w-0">
              <HomeDailyItinerary theme={theme} patients={patients} onSelectPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
            </div>
          </div>

          {/* LADO DERECHO: CALENDARIO */}
          <div className="lg:col-span-7 xl:col-span-8 min-w-0 min-h-[52rem] flex flex-col">
            <Suspense fallback={<div className={`min-h-[52rem] rounded-2xl border p-6 text-center text-sm flex items-center justify-center ${theme.panel} ${theme.muted}`}>Cargando agenda hospitalaria…</div>}>
              <AgendaCalendar theme={theme} isDark={isDark} patients={patients} actorName={displayName} onOpenPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} fill />
            </Suspense>
          </div>
        </div>
      ) : activeTab === 'itinerario' ? (
        <div className="flex-1 flex flex-col gap-3 min-h-[40rem]">
           {primaryUrgent && (
             <div className="shrink-0 w-full flex flex-col sm:flex-row gap-2">
               <button type="button" onClick={() => onNavigate('urgencias')} className="flex-1 rounded-xl border-2 border-red-600 bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 text-left shadow-md transition group min-h-[44px]">
                 <div className="flex items-center justify-between gap-3">
                   <p className="text-sm font-bold">Urgencias: {waitingTriage} en espera</p>
                   <ArrowRight className="w-5 h-5 shrink-0 group-hover:translate-x-1 transition" strokeWidth={2} />
                 </div>
               </button>
             </div>
           )}
           <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start flex-1 min-h-0">
            <div className="lg:col-span-8 min-w-0 h-full flex flex-col">
              <HomeDailyItinerary theme={theme} patients={patients} onSelectPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
            </div>
            <div className="lg:col-span-4 min-w-0 space-y-3 pr-1">
              {allowedSections.includes('urgencias') && (
                <div className="grid grid-cols-2 gap-1.5 mb-2">
                  <StatCard theme={theme} label={CENSUS_LABELS.waitingShort} value={waitingTriage} accent={waitingTriage > 0 ? 'text-red-600 dark:text-red-400' : 'text-teal-600 dark:text-teal-400'} icon={Users} />
                  <StatCard theme={theme} label={CENSUS_LABELS.active} value={totalActive} accent="text-blue-600 dark:text-sky-400" icon={Users} />
                </div>
              )}
              <HomeWorklist theme={theme} items={workItems} onNavigate={onNavigate} />
              <UrgenciasCensusPanel theme={theme} patients={patients} onSelectPatient={onSelectPatient || (() => undefined)} compact showBeds={false} showConsult />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-[52rem] flex flex-col">
          <Suspense fallback={<div className={`min-h-[52rem] rounded-2xl border p-6 text-center text-sm flex items-center justify-center ${theme.panel} ${theme.muted}`}>Cargando agenda hospitalaria…</div>}>
            <AgendaCalendar theme={theme} isDark={isDark} patients={patients} actorName={displayName} onOpenPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} fill />
          </Suspense>
        </div>
      )}
    </div>
  );
}

function StatCard({ theme, label, value, accent, icon: Icon }: { theme: Theme; label: string; value: number; accent: string; icon: LucideIcon; }) {
  return (
    <div className={`rounded-md border px-2 py-1 flex items-center justify-between gap-1.5 ${theme.panel}`} role="group" aria-label={`${label}: ${value}`}>
      <div className="flex items-center gap-1 min-w-0">
        <Icon className={`w-3 h-3 shrink-0 ${accent}`} strokeWidth={2} aria-hidden />
        <span className={`text-[9px] uppercase font-bold truncate ${theme.muted}`}>{label}</span>
      </div>
      <span className={`text-xs font-black tabular-nums leading-none ${accent}`}>{value}</span>
    </div>
  );
}
