import { lazy, Suspense, useMemo, useState, useEffect } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Patient, Theme, Med } from '../../types';
import type { PharmacyRequest } from '../../types/pharmacy';
import type { AppSection } from '../../constants/navigation';
import type { SessionIdentity } from '../../types/comms';
import type { StaffMember } from '../../types/staff';
import { ROLE_LABELS } from '../../constants/permissions';
import { patientOperationalCensus, CENSUS_LABELS, nextWaitingPatient } from '../../utils/operationalCensus';
import { useBedContext } from '../../contexts/BedContext';
import type { UserRole } from '../../types/auth';
import { Users, User, ArrowRight, Clock, Heart, Stethoscope, Activity, NAV_ICONS } from '../../constants/icons';
import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';
import { HomeDailyItinerary } from './HomeDailyItinerary';
import { localDateISO } from '../../utils/datetime';
import { useDeviceProfile } from '../../hooks/useDeviceProfile';
import { useAppConfig } from '../../hooks/useAppConfig';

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
  identity,
  staff = [],
  onSelectIdentity,
  onClearIdentity,
  onChangeIdentity,
  patients,
  allowedSections,
  pharmacyPending = 0,
  onNavigate,
  onSelectPatient,
  onStartTurn,
}: Props) {
  const { censusStats } = useBedContext();
  const deviceProfile = useDeviceProfile();
  const { config: settings } = useAppConfig();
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

  const [focusDay, setFocusDay] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const onChange = () => setFocusDay(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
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

  const quickActions = useMemo(() => {
    const items: {
      id: AppSection;
      title: string;
      subtitle: string;
      badge?: string | number;
      icon: LucideIcon;
      primary?: boolean;
    }[] = [
      {
        id: 'urgencias',
        title: 'Admisión',
        subtitle: waitingTriage > 0 ? `${waitingTriage} en espera` : 'Registrar ingreso / consulta',
        badge: waitingTriage > 0 ? waitingTriage : undefined,
        icon: NAV_ICONS.urgencias,
        primary: true,
      },
      {
        id: 'pacientes',
        title: 'Expedientes y Camas',
        subtitle: `${totalActive} activos · ${censusStats.occupiedBeds} camas`,
        icon: NAV_ICONS.pacientes,
      },
      {
        id: 'aseguradoras',
        title: 'Seguros e Informes',
        subtitle: 'Formatos, pólizas y tarifario',
        icon: NAV_ICONS.aseguradoras,
      },
      {
        id: 'farmacia',
        title: 'Farmacia y Stock',
        subtitle: pharmacyPending > 0 ? `${pharmacyPending} por surtir` : 'Despacho e inventario',
        badge: pharmacyPending > 0 ? pharmacyPending : undefined,
        icon: NAV_ICONS.farmacia,
      },
      {
        id: 'agenda',
        title: 'Agenda Quirúrgica',
        subtitle: 'Quirófanos y programación',
        icon: NAV_ICONS.agenda,
      },
    ];
    return items.filter((item) => allowedSections.includes(item.id));
  }, [allowedSections, waitingTriage, totalActive, censusStats.occupiedBeds, pharmacyPending]);

  return (
    <div className="h-full min-h-0 max-w-[96rem] mx-auto w-full px-3 sm:px-4 lg:px-6 py-3 flex flex-col gap-3 overflow-y-auto">
      <header className="flex flex-wrap items-center justify-between gap-2 shrink-0" aria-label="Bienvenida">
        <div className="min-w-0 flex items-center gap-2 flex-wrap">
          <p className={`text-xs sm:text-sm ${theme.muted}`}>
            <span className="font-bold text-mdc-teal">{displayName}</span>
            {' · '}
            <span className="font-medium">{ROLE_LABELS[role]}</span>
            {settings?.hospitalDisplayName ? (
              <span className="hidden sm:inline text-[11px] opacity-80">
                {' · '}
                {settings.hospitalDisplayName}
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border border-slate-200/80 dark:border-slate-700/80 bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Modo {deviceProfile.label}</span>
        </div>
      </header>

      {/* Barra de Identidad de Turno en Inicio Móvil / Desktop */}
      <div className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 shrink-0 ${
        identity
          ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-200'
          : `${theme.panel} ${theme.border}`
      }`}>
        <div className="flex items-center gap-2 min-w-0">
          <div className={`p-1.5 rounded-lg shrink-0 ${identity ? 'bg-emerald-500/20 text-emerald-400' : 'bg-mdc-blue/10 text-mdc-blue dark:text-sky-400'}`}>
            <User className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.muted}`}>
                {identity ? 'Médico de turno activo' : 'Identidad en estación'}
              </span>
              {identity && (
                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300">
                  Subcuenta
                </span>
              )}
            </div>
            <p className={`text-xs font-extrabold truncate ${theme.text}`}>
              {identity?.staffNombre || displayName}
              {identity?.especialidad ? ` · ${identity.especialidad}` : ''}
              {identity?.cedulaProfesional ? ` · Céd: ${identity.cedulaProfesional}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onChangeIdentity && (
            <button
              type="button"
              onClick={onChangeIdentity}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-mdc-blue hover:bg-mdc-blue/90 text-white shadow-xs transition cursor-pointer min-h-[36px]"
            >
              Cambiar Turno
            </button>
          )}
          {identity && onClearIdentity && (
            <button
              type="button"
              onClick={onClearIdentity}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer min-h-[36px]"
            >
              Restablecer
            </button>
          )}
        </div>
      </div>

      {/* Tarjetas de Acción Rápida SaaS */}
      {quickActions.length > 0 && (
        <section
          aria-label="Accesos rápidos operativos"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 shrink-0"
        >
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => onNavigate(action.id)}
                className={`group relative flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all shadow-2xs hover:shadow-md ${
                  action.primary
                    ? 'bg-mdc-navy text-white border-transparent hover:opacity-95'
                    : `${theme.panel} ${theme.border} hover:border-mdc-blue`
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                    action.primary
                      ? 'bg-white/15 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-mdc-teal'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p
                      className={`text-xs font-extrabold truncate ${
                        action.primary ? 'text-white' : theme.text
                      }`}
                    >
                      {action.title}
                    </p>
                    {action.badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-black rounded-full leading-none ${
                          action.primary
                            ? 'bg-red-500 text-white'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {action.badge}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-[10px] truncate mt-0.5 ${
                      action.primary ? 'text-white/80' : theme.muted
                    }`}
                  >
                    {action.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </section>
      )}

      <div className="flex-1 min-h-0 lg:min-h-[52rem] grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* LADO IZQUIERDO: OPERACIONES CLÍNICAS Y CENSO */}
          <div className="lg:col-span-7 xl:col-span-7 min-w-0 flex flex-col gap-3 h-full">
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
                  <StatCard theme={theme} label={CENSUS_LABELS.inConsult} value={inConsult} accent="text-mdc-teal" icon={Stethoscope} />
                  <StatCard theme={theme} label={CENSUS_LABELS.active} value={totalActive} accent="text-blue-600 dark:text-sky-400" icon={Activity} />
                  <StatCard theme={theme} label={CENSUS_LABELS.bedsOccupied} value={censusStats.occupiedBeds} accent={censusStats.occupancyRate > 80 ? 'text-amber-600 dark:text-amber-400' : 'text-teal-600 dark:text-teal-400'} icon={Users} />
                </div>
                <UrgenciasCensusPanel theme={theme} patients={patients} onSelectPatient={onSelectPatient || (() => undefined)} compact showConsult={false} />
              </section>
            )}

            <div className="flex-1 min-h-[20rem] flex flex-col min-w-0">
              <HomeDailyItinerary theme={theme} patients={patients} onSelectPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
            </div>
          </div>

          {/* LADO DERECHO: CALENDARIO Y AGENDA */}
          <div className="lg:col-span-5 xl:col-span-5 min-w-0 min-h-[28rem] lg:min-h-[52rem] flex flex-col">
            <Suspense fallback={<div className={`min-h-[28rem] lg:min-h-[52rem] rounded-2xl border p-6 text-center text-sm flex items-center justify-center ${theme.panel} ${theme.muted}`}>Cargando agenda hospitalaria…</div>}>
              <AgendaCalendar theme={theme} isDark={isDark} patients={patients} actorName={displayName} onOpenPatient={onSelectPatient} selectedDate={selectedDate} onSelectDate={setSelectedDate} fill focusDay={focusDay} />
            </Suspense>
          </div>
        </div>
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
