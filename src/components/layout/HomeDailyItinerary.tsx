import { useMemo, useState, useEffect } from 'react';
import type { Patient, Theme } from '../../types';
import { useAgenda } from '../../hooks/useAgenda';
import {
  buildDailyItinerary,
  DAY_VISIT_LABEL,
  type DayVisit,
  type DayVisitKind,
  type DateFilterOptions,
} from '../../utils/dailyItinerary';
import {
  Activity,
  Stethoscope,
  ClipboardList,
  Scissors,
  Calendar,
  Search,
  X,
  Filter,
} from '../../constants/icons';
import { localDateISO } from '../../utils/datetime';

interface Props {
  theme: Theme;
  patients: Patient[];
  onSelectPatient?: (id: string) => void;
  selectedDate?: string;
  onSelectDate?: (dateIso: string) => void;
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
  urgencias: 'Admisión/Urg.',
  quirofano: 'Quirófano',
};

const KIND_TINT: Record<DayVisitKind, string> = {
  consulta_general: 'text-teal-700 dark:text-teal-300',
  consulta_especialista: 'text-sky-800 dark:text-sky-300',
  urgencias: 'text-red-700 dark:text-red-400',
  quirofano: 'text-rose-800 dark:text-rose-300',
};

type DatePreset = 'hoy' | 'ayer' | 'semana' | 'mes' | 'todos' | 'personalizado';

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: 'hoy', label: 'Pacientes de Hoy' },
  { id: 'ayer', label: 'Ayer' },
  { id: 'semana', label: 'Últimos 7 días' },
  { id: 'mes', label: 'Este mes' },
  { id: 'todos', label: 'Histórico' },
  { id: 'personalizado', label: 'Rango...' },
];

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
      <div className="flex items-center justify-between gap-1">
        <p className={`text-[10px] font-extrabold uppercase tracking-wide ${theme.muted}`}>
          {DAY_VISIT_LABEL[visit.kind]}
        </p>
        {visit.dateIso && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700/80 font-mono text-slate-600 dark:text-slate-300">
            {visit.dateIso}
          </span>
        )}
      </div>
      <p className={`text-sm font-black leading-snug ${theme.text}`}>{visit.patientName}</p>
      <dl className="grid grid-cols-1 gap-1.5 text-xs">
        <div>
          <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Hora / Registro</dt>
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
            <dt className={`font-bold uppercase tracking-wide ${theme.muted}`}>Lugar / Cama</dt>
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

export function HomeDailyItinerary({ theme, patients, onSelectPatient, selectedDate, onSelectDate }: Props) {
  const { events, loading } = useAgenda(true);
  const [filter, setFilter] = useState<DayVisitKind | 'todas'>('todas');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  
  // Filtros por fecha de registro
  const [datePreset, setDatePreset] = useState<DatePreset>('hoy');
  const [startDate, setStartDate] = useState<string>(() => selectedDate || localDateISO());
  const [endDate, setEndDate] = useState<string>(() => selectedDate || localDateISO());
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);

  // Sincronizar con selección del calendario
  useEffect(() => {
    if (!selectedDate) return;
    const todayIso = localDateISO();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayIso = localDateISO(yesterday);

    if (selectedDate === todayIso) {
      setDatePreset('hoy');
      setStartDate(todayIso);
      setEndDate(todayIso);
    } else if (selectedDate === yesterdayIso) {
      setDatePreset('ayer');
      setStartDate(yesterdayIso);
      setEndDate(yesterdayIso);
    } else {
      setDatePreset('personalizado');
      setStartDate(selectedDate);
      setEndDate(selectedDate);
    }
  }, [selectedDate]);

  const dateFilterOptions: DateFilterOptions = useMemo(() => {
    return {
      mode: datePreset,
      startDate: datePreset === 'personalizado' ? startDate : undefined,
      endDate: datePreset === 'personalizado' ? endDate : undefined,
    };
  }, [datePreset, startDate, endDate]);

  const visits = useMemo(
    () => buildDailyItinerary(patients, events, dateFilterOptions),
    [patients, events, dateFilterOptions],
  );

  const searchedVisits = useMemo(() => {
    if (!searchTerm.trim()) return visits;
    const q = searchTerm.toLowerCase().trim();
    return visits.filter(
      (v) =>
        v.patientName.toLowerCase().includes(q) ||
        (v.clinician && v.clinician.toLowerCase().includes(q)) ||
        (v.motivo && v.motivo.toLowerCase().includes(q)) ||
        (v.location && v.location.toLowerCase().includes(q)) ||
        (v.procedure && v.procedure.toLowerCase().includes(q)),
    );
  }, [visits, searchTerm]);

  const counts = useMemo(() => {
    const c: Record<DayVisitKind | 'todas', number> = {
      todas: searchedVisits.length,
      consulta_general: 0,
      consulta_especialista: 0,
      urgencias: 0,
      quirofano: 0,
    };
    for (const v of searchedVisits) c[v.kind] += 1;
    return c;
  }, [searchedVisits]);

  const visible = filter === 'todas' ? searchedVisits : searchedVisits.filter((v) => v.kind === filter);
  const selected = visible.find((v) => v.id === selectedId) || visible[0] || null;

  const dateSubtitle = useMemo(() => {
    if (loading) return 'Cargando…';
    const countLabel = `${searchedVisits.length} paciente(s)`;
    if (datePreset === 'hoy') return `${countLabel} registrados hoy`;
    if (datePreset === 'ayer') return `${countLabel} registrados ayer`;
    if (datePreset === 'semana') return `${countLabel} últimos 7 días`;
    if (datePreset === 'mes') return `${countLabel} este mes`;
    if (datePreset === 'todos') return `${countLabel} en todo el historial`;
    if (datePreset === 'personalizado') {
      if (startDate === endDate) {
        return `${countLabel} del ${startDate}`;
      }
      return `${countLabel} (${startDate} a ${endDate})`;
    }
    return countLabel;
  }, [loading, searchedVisits.length, datePreset, startDate, endDate]);

  return (
    <section className={`rounded-2xl border flex flex-col flex-1 min-h-[20rem] overflow-hidden ${theme.panel}`} aria-label="Itinerario y Registro de Pacientes">
      <div className="px-3 pt-2.5 pb-2 shrink-0 border-b border-slate-200 dark:border-slate-700 space-y-2">
        {/* Encabezado con título y contador */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} aria-hidden />
            <div className="min-w-0">
              <h2 className={`text-sm font-black ${theme.text}`}>Registro y Atenciones</h2>
              <p className={`text-[11px] font-semibold text-mdc-teal`}>{dateSubtitle}</p>
            </div>
          </div>

          {/* Botón para expandir/colapsar selector personalizado */}
          <button
            type="button"
            onClick={() => setShowDatePicker((prev) => !prev)}
            className="px-2 py-1 text-xs rounded-lg font-bold border border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1 transition"
            title="Ajustar filtro de fechas de registro"
          >
            <Calendar className="w-3.5 h-3.5 text-mdc-teal" />
            <span className="text-[11px]">Filtrar Fechas</span>
          </button>
        </div>

        {/* Fila de Filtro Rápido por Fecha de Registro */}
        <div className="flex flex-wrap items-center gap-1">
          <span className={`text-[10px] font-black uppercase tracking-wider mr-1 flex items-center gap-1 ${theme.muted}`}>
            <Filter className="w-3 h-3" /> Fecha:
          </span>
          {DATE_PRESETS.map((dp) => (
            <button
              key={dp.id}
              type="button"
              onClick={() => {
                setDatePreset(dp.id);
                if (dp.id === 'hoy') {
                  const t = localDateISO();
                  setStartDate(t);
                  setEndDate(t);
                  onSelectDate?.(t);
                } else if (dp.id === 'ayer') {
                  const y = new Date();
                  y.setDate(y.getDate() - 1);
                  const yIso = localDateISO(y);
                  setStartDate(yIso);
                  setEndDate(yIso);
                  onSelectDate?.(yIso);
                } else if (dp.id === 'personalizado') {
                  setShowDatePicker(true);
                }
              }}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                datePreset === dp.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {dp.label}
            </button>
          ))}
        </div>

        {/* Panel Desplegable de Rango Personalizado */}
        {(showDatePicker || datePreset === 'personalizado') && (
          <div className="p-2 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2 text-xs animate-in fade-in duration-150">
            <div className="flex items-center gap-1">
              <span className={`text-[11px] font-bold ${theme.muted}`}>Desde:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDatePreset('personalizado');
                }}
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-mono"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className={`text-[11px] font-bold ${theme.muted}`}>Hasta:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDatePreset('personalizado');
                }}
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-mono"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setDatePreset('hoy');
                setStartDate(localDateISO());
                setEndDate(localDateISO());
                setShowDatePicker(false);
              }}
              className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 transition ml-auto"
            >
              Volver a Pacientes de Hoy
            </button>
          </div>
        )}

        {/* Buscador de Pacientes en Tiempo Real */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por paciente, médico, cama o motivo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-7 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs placeholder:text-slate-400 focus:outline-hidden focus:ring-1 focus:ring-mdc-teal"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Selector de Categorías / Tipo de Atención */}
        <div className="flex flex-wrap gap-1 pt-0.5" role="tablist" aria-label="Filtrar por tipo de atención">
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
              className={`px-2 py-1 rounded-lg text-[10px] font-bold min-h-[28px] transition ${
                filter === k
                  ? 'bg-mdc-teal text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {KIND_CHIP[k]} <span className="opacity-80">({counts[k]})</span>
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="px-4 py-8 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
          <p className={`text-xs ${theme.muted}`}>
            No se encontraron pacientes ni registros para el filtro de fechas seleccionado.
          </p>
          {(datePreset !== 'hoy' || searchTerm) && (
            <button
              type="button"
              onClick={() => {
                setDatePreset('hoy');
                setSearchTerm('');
                setFilter('todas');
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-mdc-teal text-white shadow-xs hover:opacity-90 transition"
            >
              Ver pacientes de hoy
            </button>
          )}
        </div>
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
                      <span className={`flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wide ${theme.muted}`}>
                        <span>{v.timeLabel} · {KIND_CHIP[v.kind]}</span>
                        {v.dateIso && <span className="font-mono text-[9px] opacity-75">{v.dateIso}</span>}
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
