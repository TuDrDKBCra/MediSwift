import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Patient, Theme, Med } from '../../types';
import type { PharmacyRequest } from '../../types/pharmacy';
import type { AppSection } from '../../constants/navigation';
import { BRAND_NAME } from '../../constants/brandMeta';
import { ROLE_LABELS } from '../../constants/permissions';
import { patientOperationalCensus, CENSUS_LABELS, nextWaitingPatient } from '../../utils/operationalCensus';
import { useBedContext } from '../../contexts/BedContext';
import type { UserRole } from '../../types/auth';
import { AlertTriangle, Users, ArrowRight, Calendar, ClipboardList, Columns, Clock, Heart } from '../../constants/icons';
import { displayFolio } from '../../utils/patientFolio';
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

  const [activeTab, setActiveTab] = useState<'itinerario' | 'split' | 'agenda'>(() =>
    OPERATIONAL_HOME_ROLES.has(role) ? 'itinerario' : 'split',
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => localDateISO());


  // Pacientes favoritos persistentes
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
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

  const toggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev].slice(0, 8);
      try {
        localStorage.setItem('mediswift_favorite_patients', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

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

  // Módulos frecuentes permitidos
  const frequentSections = useMemo(() => {
    const list: { id: AppSection; label: string }[] = [
      { id: 'urgencias', label: 'Admisión' },
      { id: 'pacientes', label: 'Pacientes' },
      { id: 'farmacia', label: 'Farmacia' },
      { id: 'aseguradoras', label: 'Seguros' },
    ];
    return list.filter((s) => allowedSections.includes(s.id));
  }, [allowedSections]);

  return (
    <div className="h-full min-h-0 max-w-[96rem] mx-auto w-full px-3 sm:px-4 lg:px-6 py-3 flex flex-col gap-3 overflow-hidden">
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

      {primaryUrgent && (
        <div className="shrink-0 w-full flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={() => {
            if (nextPatient && onStartTurn) onStartTurn(nextPatient.id);
            else onNavigate('urgencias');
          }}
          className="flex-1 rounded-xl border-2 border-red-600 bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 text-left shadow-md transition group min-h-[44px]"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold">
              {nextPatient
                ? `Siguiente: ${nextPatient.nombre}`
                : `Cola de urgencias: ${waitingTriage} en espera`}
              {urgentRed > 0 ? ` · ${urgentRed} en rojo` : ''}
            </p>
            <ArrowRight className="w-5 h-5 shrink-0 group-hover:translate-x-1 transition" strokeWidth={2} />
          </div>
          {nextPatient && (
            <p className="text-[11px] mt-0.5 text-red-100">Abre Admisión → Signos. Luego Historia y Receta.</p>
          )}
        </button>
        </div>
      )}

      {/* Barra de Pacientes Recientes / Favoritos y Accesos Frecuentes */}
      <section className={`shrink-0 rounded-2xl border p-2.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 ${theme.panel} ${theme.border}`}>
        <div className="flex flex-col gap-1.5 min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0 pr-1">
              <Clock className="w-3.5 h-3.5 text-blue-500" />
              <span>Recientes:</span>
            </div>
            {recentPatients.length === 0 ? (
              <span className="text-xs text-slate-400 italic ms-empty !p-2 !border-0 !bg-transparent">Sin pacientes recientes</span>
            ) : (
              recentPatients.map((p) => {
                const isFav = favoriteIds.includes(p.id);
                return (
                  <div key={p.id} className="inline-flex items-center gap-0.5 shrink-0 max-w-[220px] rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => onSelectPatient?.(p.id)}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 text-xs font-semibold hover:text-blue-600 dark:hover:text-cyan-300 transition min-w-0"
                      title={`Abrir expediente de ${p.nombre} (${displayFolio(p)})`}
                    >
                      <span className="font-mono text-[10px] text-blue-600 dark:text-cyan-400 font-bold">{displayFolio(p)}</span>
                      <span className="truncate">{p.nombre.split(' ')[0]}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(p.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                      title={isFav ? 'Quitar de favoritos' : 'Marcar favorito'}
                      aria-label={isFav ? 'Quitar de favoritos' : 'Marcar favorito'}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'text-rose-500 fill-rose-500' : 'text-slate-400'}`} strokeWidth={2} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
          <div className="flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0 pr-1">
              <Heart className="w-3.5 h-3.5 text-rose-500" />
              <span>Favoritos:</span>
            </div>
            {favoritePatients.length === 0 ? (
              <span className="text-xs text-slate-400 italic">Marca un paciente reciente con ♥</span>
            ) : (
              favoritePatients.map((p) => (
                <button
                  key={`fav-${p.id}`}
                  type="button"
                  onClick={() => onSelectPatient?.(p.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 hover:border-rose-400 text-slate-800 dark:text-slate-100 transition shadow-2xs shrink-0 max-w-[200px]"
                  title={`Favorito: ${p.nombre}`}
                >
                  <Heart className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
                  <span className="font-mono text-[10px] text-rose-600 dark:text-rose-300 font-bold">{displayFolio(p)}</span>
                  <span className="truncate">{p.nombre.split(' ')[0]}</span>
                </button>
              ))
            )}
          </div>
        </div>

        {frequentSections.length > 0 && (
          <div className="flex items-center gap-1.5 shrink-0 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-700 pt-2 md:pt-0 md:pl-2.5">
            <span className="text-[11px] font-bold text-slate-400 hidden lg:inline">Frecuentes:</span>
            {frequentSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => onNavigate(sec.id)}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition shadow-2xs"
              >
                {sec.label}
              </button>
            ))}
          </div>
        )}
      </section>

      {allowedSections.includes('urgencias') && (
        <section className="shrink-0 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2.5 items-stretch" aria-label="Primer cuadrante operativo">
          <div className="col-span-2 sm:col-span-4 lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <StatCard theme={theme} label={CENSUS_LABELS.waitingShort} value={waitingTriage} accent={waitingTriage > 0 ? 'text-red-600 dark:text-red-400' : 'text-teal-600 dark:text-teal-400'} icon={Users} />
            <StatCard theme={theme} label={CENSUS_LABELS.inConsult} value={inConsult} accent="text-mdc-teal" icon={Users} />
            <StatCard theme={theme} label={CENSUS_LABELS.active} value={totalActive} accent="text-blue-600 dark:text-sky-400" icon={Users} />
            <StatCard theme={theme} label={CENSUS_LABELS.urgentRed} value={urgentRed} accent={urgentRed > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'} icon={AlertTriangle} />

            <StatCard theme={theme} label={CENSUS_LABELS.bedsOccupied} value={censusStats.occupiedBeds} accent={censusStats.occupancyRate > 80 ? 'text-amber-600 dark:text-amber-400' : 'text-teal-600 dark:text-teal-400'} icon={Users} />
            <StatCard theme={theme} label={CENSUS_LABELS.bedsAvailable} value={censusStats.availableBeds} accent="text-emerald-600 dark:text-emerald-400" icon={Users} />
          </div>
          <div className="col-span-2 sm:col-span-4 lg:col-span-7 min-w-0">
            <UrgenciasCensusPanel theme={theme} patients={patients} onSelectPatient={onSelectPatient || (() => undefined)} compact showConsult={false} />
          </div>
        </section>
      )}

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'split' ? (
          <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch overflow-hidden">
            <div className="lg:col-span-6 xl:col-span-6 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
              <HomeDailyItinerary theme={theme} patients={patients} onSelectPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
            </div>
            <div className="lg:col-span-6 xl:col-span-6 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
              <Suspense fallback={<div className={`h-full min-h-[20rem] rounded-2xl border p-6 text-center text-sm flex items-center justify-center ${theme.panel} ${theme.muted}`}>Cargando agenda hospitalaria…</div>}>
                <AgendaCalendar theme={theme} isDark={isDark} patients={patients} actorName={displayName} onOpenPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} fill />
              </Suspense>
            </div>
          </div>
        ) : activeTab === 'itinerario' ? (
          <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start overflow-hidden">
            <div className="lg:col-span-8 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
              <HomeDailyItinerary theme={theme} patients={patients} onSelectPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
            </div>
            <div className="lg:col-span-4 min-w-0 min-h-0 h-full overflow-y-auto space-y-3 pr-1 no-scrollbar">
              <HomeWorklist theme={theme} items={workItems} onNavigate={onNavigate} />
              <UrgenciasCensusPanel theme={theme} patients={patients} onSelectPatient={onSelectPatient || (() => undefined)} compact showBeds={false} showConsult />
            </div>
          </div>
        ) : (
          <div className="h-full min-h-0 overflow-hidden">
            <Suspense fallback={<div className={`h-full min-h-[20rem] rounded-2xl border p-6 text-center text-sm flex items-center justify-center ${theme.panel} ${theme.muted}`}>Cargando agenda hospitalaria…</div>}>
              <AgendaCalendar theme={theme} isDark={isDark} patients={patients} actorName={displayName} onOpenPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} fill />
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
