import { useMemo, useState } from 'react';
import type { Patient, Theme } from '../../types';
import { useAgenda } from '../../hooks/useAgenda';
import {
  buildDailyItinerary,
  DAY_VISIT_LABEL,
  type DayVisit,
  type DayVisitKind,
} from '../../utils/dailyItinerary';
import { Activity, Stethoscope, ClipboardList, Scissors } from '../../constants/icons';

interface Props {
  theme: Theme;
  patients: Patient[];
  onSelectPatient?: (id: string) => void;
}

const KIND_FILTER: Array<DayVisitKind | 'todas'> = [
  'todas',
  'consulta_general',
  'consulta_especialista',
  'urgencias',
  'quirofano',
];

const KIND_CHIP: Record<DayVisitKind | 'todas', string> = {
  todas: 'Todos',
  consulta_general: 'Med. general',
  consulta_especialista: 'Especialista',
  urgencias: 'Urgencias',
  quirofano: 'Quirófano',
};

const KIND_TINT: Record<DayVisitKind, string> = {
  consulta_general: 'text-teal-700 dark:text-teal-300',
  consulta_especialista: 'text-sky-800 dark:text-sky-300',
  urgencias: 'text-red-700 dark:text-red-400',
  quirofano: 'text-rose-800 dark:text-rose-300',
};

function KindIcon({ kind }: { kind: DayVisitKind }) {
  const tint = KIND_TINT[kind];
  if (kind === 'quirofano') return <Scissors className={`w-4 h-4 shrink-0 ${tint}`} strokeWidth={1.75} aria-hidden />;
  if (kind === 'urgencias') return <Activity className={`w-4 h-4 shrink-0 ${tint}`} strokeWidth={1.75} aria-hidden />;
  return <Stethoscope className={`w-4 h-4 shrink-0 ${tint}`} strokeWidth={1.75} aria-hidden />;
}

function listSubtitle(v: DayVisit): string {
  if (v.kind === 'quirofano') {
    return [v.procedure, v.clinician, v.specialty].filter(Boolean).join(' · ') || 'Quirófano';
  }
  if (v.kind === 'consulta_especialista') {
    return [v.clinician, v.specialty, v.motivo].filter(Boolean).join(' · ') || 'Consulta de especialista';
  }
  if (v.kind === 'consulta_general') {
    return [v.clinician, v.motivo || v.summary].filter(Boolean).join(' · ');
  }
  return [v.motivo || v.summary, v.location].filter(Boolean).join(' · ');
}

function Detail({ visit, theme, onOpen }: { visit: DayVisit; theme: Theme; onOpen?: () => void }) {
  return (
    <div className={`rounded-xl border p-3 space-y-2 min-h-0 overflow-y-auto ${theme.panelAlt}`}>
      <p className={`text-[10px] font-extrabold uppercase tracking-wide ${theme.muted}`}>
        {DAY_VISIT_LABEL[visit.kind]}
      </p>
      <p className={`text-sm font-black leading-snug ${theme.text}`}>{visit.patientName}</p>
      <dl className="grid grid-cols-1 gap-1.5 text-xs">
        <div>
          <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Hora</dt>
          <dd className={`font-semibold ${theme.text}`}>{visit.timeLabel}</dd>
        </div>
        {visit.kind === 'quirofano' && (
          <>
            <div>
              <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Procedimiento</dt>
              <dd className={`font-semibold ${theme.text}`}>{visit.procedure || '—'}</dd>
            </div>
            <div>
              <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Cirujano/a</dt>
              <dd className={`font-semibold ${theme.text}`}>{visit.clinician || 'Sin asignar'}</dd>
            </div>
            <div>
              <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Especialidad</dt>
              <dd className={`font-semibold ${theme.text}`}>{visit.specialty || '—'}</dd>
            </div>
          </>
        )}
        {visit.kind === 'consulta_especialista' && (
          <>
            <div>
              <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Médico/a tratante</dt>
              <dd className={`font-semibold ${theme.text}`}>{visit.clinician || 'Sin asignar'}</dd>
            </div>
            <div>
              <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Especialidad</dt>
              <dd className={`font-semibold ${theme.text}`}>{visit.specialty || '—'}</dd>
            </div>
          </>
        )}
        {(visit.kind === 'consulta_general' || visit.kind === 'urgencias') && visit.clinician && (
          <div>
            <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Médico/a</dt>
            <dd className={`font-semibold ${theme.text}`}>{visit.clinician}</dd>
          </div>
        )}
        {visit.kind === 'urgencias' && visit.specialty && (
          <div>
            <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Especialidad</dt>
            <dd className={`font-semibold ${theme.text}`}>{visit.specialty}</dd>
          </div>
        )}
        {(visit.motivo || visit.kind !== 'quirofano') && (
          <div>
            <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Motivo de atención</dt>
            <dd className={`${theme.text}`}>{visit.motivo || visit.summary || 'Sin motivo registrado'}</dd>
          </div>
        )}
        {visit.location && (
          <div>
            <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Lugar</dt>
            <dd className={`font-semibold ${theme.text}`}>{visit.location}</dd>
          </div>
        )}
        {visit.statusLabel && (
          <div>
            <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Estado</dt>
            <dd className={`font-semibold ${theme.text}`}>{visit.statusLabel}</dd>
          </div>
        )}
      </dl>
      {visit.patientId && onOpen && (
        <button type="button" className="his-btn-primary text-xs w-full mt-1" onClick={onOpen}>
          Abrir expediente
        </button>
      )}
    </div>
  );
}

export function HomeDailyItinerary({ theme, patients, onSelectPatient }: Props) {
  const { events, loading } = useAgenda(true);
  const [filter, setFilter] = useState<DayVisitKind | 'todas'>('todas');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visits = useMemo(() => buildDailyItinerary(patients, events), [patients, events]);
  const counts = useMemo(() => {
    const c: Record<DayVisitKind | 'todas', number> = {
      todas: visits.length,
      consulta_general: 0,
      consulta_especialista: 0,
      urgencias: 0,
      quirofano: 0,
    };
    for (const v of visits) c[v.kind] += 1;
    return c;
  }, [visits]);
  const visible = filter === 'todas' ? visits : visits.filter((v) => v.kind === filter);
  const selected = visible.find((v) => v.id === selectedId) || visible[0] || null;

  return (
    <section className={`rounded-2xl border flex flex-col flex-1 min-h-[18rem] overflow-hidden ${theme.panel}`} aria-label="Itinerario del día">
      <div className="px-3 pt-2.5 pb-2 shrink-0 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} aria-hidden />
          <div className="min-w-0">
            <h2 className={`text-sm font-black ${theme.text}`}>Itinerario del día</h2>
            <p className={`text-[11px] ${theme.muted}`}>
              {loading ? 'Cargando…' : `${visits.length} atención(es) de hoy`}
            </p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1" role="tablist" aria-label="Filtrar itinerario">
          {KIND_FILTER.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={filter === k}
              onClick={() => {
                setFilter(k);
                setSelectedId(null);
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold min-h-[32px] ${
                filter === k ? 'bg-mdc-teal text-white' : theme.muted
              }`}
            >
              {KIND_CHIP[k]} {counts[k]}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className={`px-3 py-4 text-xs ${theme.muted}`}>Nadie ha acudido aún el día de hoy, ni hay citas o cirugías agendadas.</p>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-5 overflow-hidden">
          <ul className="sm:col-span-3 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-700 min-h-0">
            {visible.map((v) => {
              const active = selected?.id === v.id;
              return (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(v.id)}
                    aria-current={active ? 'true' : undefined}
                    className={`w-full text-left px-3 py-2 min-h-[48px] flex items-start gap-2 ${
                      active ? 'bg-teal-50 dark:bg-teal-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <KindIcon kind={v.kind} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[10px] font-extrabold uppercase tracking-wide ${theme.muted}`}>
                        {v.timeLabel} · {KIND_CHIP[v.kind]}
                      </span>
                      <span className={`block text-sm font-bold truncate ${theme.text}`}>{v.patientName}</span>
                      <span className={`block text-[11px] truncate ${theme.muted}`}>{listSubtitle(v)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="sm:col-span-2 p-2 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-700 min-h-0 overflow-hidden">
            {selected && (
              <Detail
                visit={selected}
                theme={theme}
                onOpen={
                  selected.patientId && onSelectPatient
                    ? () => onSelectPatient(selected.patientId!)
                    : undefined
                }
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
