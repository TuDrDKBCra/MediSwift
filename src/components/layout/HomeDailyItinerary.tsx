import { useMemo, useState, type CSSProperties } from 'react';
import type { Patient, Theme } from '../../types';
import { useAgenda } from '../../hooks/useAgenda';
import {
  buildDailyItinerary,
  DAY_VISIT_LABEL,
  type DayVisit,
  type DayVisitKind,
  type DateFilterOptions,
} from '../../utils/dailyItinerary';
import { isAnulado } from '../../utils/auditLog';
import { isInConsultStatus, isWaitingStatus } from '../../constants/patientStatus';
import { financeSnapshot } from '../../utils/patientSearch';
import { formatMxn } from '../../utils/dashboardWorklist';
import { insurerDisplayName } from '../../utils/insurerDisplay';
import { displayFolio } from '../../utils/patientFolio';
import { altaMotivoLabel } from '../../constants/clinicalWorkflow';
import {
  Activity,
  Stethoscope,
  ClipboardList,
  Scissors,
  Calendar,
  Search,
  X,
  Filter,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from '../../constants/icons';
import { localDateISO } from '../../utils/datetime';

export type HomeStageFilter = 'todos' | 'espera' | 'consulta' | 'cobro' | 'altas_hoy';

interface Props {
  theme: Theme;
  patients: Patient[];
  onSelectPatient?: (id: string) => void;
  selectedDate?: string;
  onSelectDate?: (dateIso: string) => void;
  isDark?: boolean;
  stageFilter?: HomeStageFilter;
  onClearStageFilter?: () => void;
  dischargedTodayIds?: Set<string>;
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

const STAGE_LABEL: Record<HomeStageFilter, string> = {
  todos: 'Todos',
  espera: 'En espera',
  consulta: 'En consulta',
  cobro: 'Pendiente Cobro',
  altas_hoy: 'Altas hoy',
};

type DatePreset = 'hoy' | 'ayer' | 'semana' | 'mes' | 'todos' | 'personalizado';

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'ayer', label: 'Ayer' },
  { id: 'semana', label: '7 días' },
  { id: 'mes', label: 'Este mes' },
  { id: 'todos', label: 'Todos' },
  { id: 'personalizado', label: 'Personalizado' },
];

function activePillStyle(isDark: boolean): CSSProperties {
  if (isDark) {
    return {
      backgroundColor: 'color-mix(in srgb, var(--ms-primary-dark, var(--ms-accent, #38BDF8)) 18%, transparent)',
      color: 'color-mix(in srgb, var(--ms-primary-dark, var(--ms-accent, #38BDF8)) 42%, #F8FAFC)',
      borderColor: 'color-mix(in srgb, var(--ms-primary-dark, var(--ms-accent, #38BDF8)) 40%, transparent)',
    };
  }
  return {
    backgroundColor: 'var(--ms-brand-soft)',
    color: 'var(--ms-primary)',
    borderColor: 'color-mix(in srgb, var(--ms-primary) 35%, transparent)',
  };
}

function KindIcon({ kind }: { kind: DayVisitKind }) {
  if (kind === 'quirofano') {
    return <Scissors className="w-3.5 h-3.5 shrink-0 text-rose-600 dark:text-rose-300" strokeWidth={1.75} aria-hidden />;
  }
  if (kind === 'urgencias') {
    return <Activity className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-300" strokeWidth={1.75} aria-hidden />;
  }
  return <Stethoscope className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-300" strokeWidth={1.75} aria-hidden />;
}

function priorityBadgeFor(
  visit: DayVisit,
  patient?: Patient,
): { label: string; badgeClass: string; rank: number } {
  if (patient?.prioridad === 'Rojo') {
    return {
      label: 'Urgente · Rojo',
      badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
      rank: 0,
    };
  }
  if (patient?.prioridad === 'Naranja') {
    return {
      label: 'Prioridad · Naranja',
      badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
      rank: 1,
    };
  }
  if (patient?.estado === 'Pendiente de autorización' || patient?.estado === 'Espera Aseguradora') {
    return {
      label: 'Autorización',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
      rank: 2,
    };
  }
  if (patient?.prioridad === 'Amarillo') {
    return {
      label: 'Prioritario',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
      rank: 2,
    };
  }
  if (visit.kind === 'quirofano') {
    return {
      label: visit.statusLabel || 'Quirófano',
      badgeClass: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
      rank: 3,
    };
  }
  if (patient && isInConsultStatus(patient.estado)) {
    return {
      label: 'En consulta',
      badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
      rank: 3,
    };
  }
  if (patient?.estado === 'Alta') {
    return {
      label: 'Alta',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      rank: 5,
    };
  }
  if (patient && isWaitingStatus(patient.estado)) {
    return {
      label: patient.estado,
      badgeClass: 'bg-[var(--ms-surface-alt)] text-[var(--ms-text)] border border-[var(--ms-border)]',
      rank: 4,
    };
  }
  return {
    label: KIND_CHIP[visit.kind],
    badgeClass: 'bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] border border-[var(--ms-border)]',
    rank: 4,
  };
}

function deriveNextAction(visit: DayVisit, patient?: Patient): string {
  if (!patient) {
    if (visit.kind === 'quirofano') {
      return [visit.procedure, visit.clinician].filter(Boolean).join(' · ') || 'Confirmar programación quirúrgica';
    }
    return visit.motivo || visit.summary || DAY_VISIT_LABEL[visit.kind];
  }

  const snap = financeSnapshot(patient);
  if (patient.estado === 'Alta') {
    const egreso = patient.altaMotivo
      ? `Egreso registrado (${altaMotivoLabel(patient.altaMotivo)})`
      : 'Atención concluida y egresada';
    return snap.pending ? `${egreso} · Saldo pendiente ${formatMxn(snap.saldoPorPagar)}` : egreso;
  }
  if (patient.estado === 'Pendiente de autorización' || patient.estado === 'Espera Aseguradora') {
    return 'Esperando autorización de aseguradora o pase médico';
  }
  if (
    patient.estado === 'Registrado' ||
    patient.estado === 'Espera Triage' ||
    patient.estado === 'En toma de signos vitales'
  ) {
    return visit.motivo
      ? `Toma de signos vitales y triage · ${visit.motivo}`
      : 'Toma de signos vitales y triage inicial';
  }
  if (isInConsultStatus(patient.estado)) {
    if (!patient.historiaClinicaCompleta) {
      return visit.motivo
        ? `Completar Historia Clínica / Nota (${visit.motivo})`
        : 'Completar Historia Clínica y plan terapéutico';
    }
    if (snap.pending) {
      return `Validar indicaciones y liquidar saldo (${formatMxn(snap.saldoPorPagar)})`;
    }
    return visit.motivo || 'Seguimiento clínico en consulta';
  }
  if (patient.estado === 'En espera de medicamentos') {
    return 'Surtido de receta en farmacia o aplicación de medicamentos';
  }
  if (snap.pending) {
    return `Cobro pendiente en caja (${formatMxn(snap.saldoPorPagar)})`;
  }
  return visit.motivo || visit.summary || 'Revisar expediente clínico';
}

export function HomeDailyItinerary({
  theme,
  patients,
  onSelectPatient,
  selectedDate,
  onSelectDate,
  isDark = false,
  stageFilter = 'todos',
  onClearStageFilter,
  dischargedTodayIds,
}: Props) {
  void theme;
  const { events, loading } = useAgenda(true);
  const [filter, setFilter] = useState<DayVisitKind | 'todas'>('todas');
  const [expandedVisitId, setExpandedVisitId] = useState<string | null>(null);

  // Filtros por fecha de registro (sincroniza con selectedDate sin setState en useEffect)
  const [dateOverride, setDateOverride] = useState<{
    forSelectedDate: string | undefined;
    datePreset: DatePreset;
    startDate: string;
    endDate: string;
  } | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);

  const { datePreset, startDate, endDate } = useMemo(() => {
    if (dateOverride && dateOverride.forSelectedDate === selectedDate) {
      return {
        datePreset: dateOverride.datePreset,
        startDate: dateOverride.startDate,
        endDate: dateOverride.endDate,
      };
    }
    const todayIso = localDateISO();
    if (!selectedDate || selectedDate === todayIso) {
      return { datePreset: 'hoy' as DatePreset, startDate: todayIso, endDate: todayIso };
    }
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayIso = localDateISO(yesterday);
    if (selectedDate === yesterdayIso) {
      return { datePreset: 'ayer' as DatePreset, startDate: yesterdayIso, endDate: yesterdayIso };
    }
    return {
      datePreset: 'personalizado' as DatePreset,
      startDate: selectedDate,
      endDate: selectedDate,
    };
  }, [dateOverride, selectedDate]);

  const setDateState = (nextPreset: DatePreset, nextStart: string, nextEnd: string) => {
    setDateOverride({
      forSelectedDate: selectedDate,
      datePreset: nextPreset,
      startDate: nextStart,
      endDate: nextEnd,
    });
  };

  const dateFilterOptions: DateFilterOptions = useMemo(
    () => ({
      mode: datePreset,
      startDate: datePreset === 'personalizado' ? startDate : undefined,
      endDate: datePreset === 'personalizado' ? endDate : undefined,
    }),
    [datePreset, startDate, endDate],
  );

  const patientById = useMemo(
    () => new Map(patients.map((p) => [p.id, p])),
    [patients],
  );

  const baseVisits = useMemo(
    () => buildDailyItinerary(patients, events, dateFilterOptions),
    [patients, events, dateFilterOptions],
  );

  const stageVisits = useMemo(() => {
    if (stageFilter === 'todos') return baseVisits;

    const matchesStage = (p: Patient): boolean => {
      if (isAnulado(p)) return false;
      if (stageFilter === 'espera') return p.estado !== 'Alta' && isWaitingStatus(p.estado);
      if (stageFilter === 'consulta') return p.estado !== 'Alta' && isInConsultStatus(p.estado);
      if (stageFilter === 'cobro') return financeSnapshot(p).pending;
      if (stageFilter === 'altas_hoy') {
        if (dischargedTodayIds) return dischargedTodayIds.has(p.id);
        return p.estado === 'Alta';
      }
      return true;
    };

    const matchedFromBase = baseVisits.filter((v) => {
      if (!v.patientId) return false;
      const p = patientById.get(v.patientId);
      return p ? matchesStage(p) : false;
    });

    const seenPatientIds = new Set(
      matchedFromBase.map((v) => v.patientId).filter((id): id is string => Boolean(id)),
    );
    const missingPatients = patients.filter(
      (p) => matchesStage(p) && !seenPatientIds.has(p.id),
    );
    if (missingPatients.length === 0) return matchedFromBase;

    const extras = buildDailyItinerary(missingPatients, [], { mode: 'todos' });
    return [...matchedFromBase, ...extras];
  }, [stageFilter, baseVisits, patientById, patients, dischargedTodayIds]);

  const searchedVisits = useMemo(() => {
    if (!searchTerm.trim()) return stageVisits;
    const q = searchTerm.toLowerCase().trim();
    return stageVisits.filter((v) => {
      const p = v.patientId ? patientById.get(v.patientId) : undefined;
      const folio = p ? displayFolio(p).toLowerCase() : '';
      return (
        v.patientName.toLowerCase().includes(q) ||
        folio.includes(q) ||
        (v.clinician && v.clinician.toLowerCase().includes(q)) ||
        (v.motivo && v.motivo.toLowerCase().includes(q)) ||
        (v.location && v.location.toLowerCase().includes(q)) ||
        (v.procedure && v.procedure.toLowerCase().includes(q))
      );
    });
  }, [stageVisits, searchTerm, patientById]);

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

  const visible = useMemo(() => {
    const filtered =
      filter === 'todas' ? searchedVisits : searchedVisits.filter((v) => v.kind === filter);
    return [...filtered].sort((a, b) => {
      const pa = a.patientId ? patientById.get(a.patientId) : undefined;
      const pb = b.patientId ? patientById.get(b.patientId) : undefined;
      const ra = priorityBadgeFor(a, pa).rank;
      const rb = priorityBadgeFor(b, pb).rank;
      if (ra !== rb) return ra - rb;
      return a.timeMs - b.timeMs;
    });
  }, [searchedVisits, filter, patientById]);

  const dateSubtitle = useMemo(() => {
    if (loading) return 'Cargando…';
    const countLabel = `${searchedVisits.length} paciente(s)`;
    if (stageFilter !== 'todos') return `${countLabel} · Etapa: ${STAGE_LABEL[stageFilter]}`;
    if (datePreset === 'hoy') return `${countLabel} activos o registrados hoy`;
    if (datePreset === 'ayer') return `${countLabel} registrados ayer`;
    if (datePreset === 'semana') return `${countLabel} últimos 7 días`;
    if (datePreset === 'mes') return `${countLabel} este mes`;
    if (datePreset === 'todos') return `${countLabel} en todo el historial`;
    if (datePreset === 'personalizado') {
      if (startDate === endDate) return `${countLabel} del ${startDate}`;
      return `${countLabel} (${startDate} a ${endDate})`;
    }
    return countLabel;
  }, [loading, searchedVisits.length, stageFilter, datePreset, startDate, endDate]);

  return (
    <section
      className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] flex flex-col overflow-hidden"
      aria-label="Itinerario y Registro de Pacientes"
    >
      <div className="px-4 pt-3.5 pb-3 shrink-0 border-b border-[var(--ms-border)] space-y-2.5">
        {/* Encabezado con título y filtro de fechas */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 text-[var(--ms-primary)] dark:text-sky-300 shrink-0" strokeWidth={1.75} aria-hidden />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-[var(--ms-text)]">
                  Registro y Atenciones
                </h2>
                {stageFilter !== 'todos' && (
                  <button
                    type="button"
                    onClick={onClearStageFilter}
                    style={activePillStyle(isDark)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium cursor-pointer"
                    title="Quitar filtro de etapa"
                  >
                    <span>{STAGE_LABEL[stageFilter]}</span>
                    <X className="w-3 h-3" aria-hidden />
                  </button>
                )}
              </div>
              <p className="text-xs text-[var(--ms-muted)] tabular-nums truncate">{dateSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDatePicker((prev) => !prev)}
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[34px] text-xs font-medium rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] flex items-center gap-1.5 transition cursor-pointer"
            title="Ajustar filtro de fechas de registro"
          >
            <Calendar className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
            <span>Fechas</span>
          </button>
        </div>

        {/* Fila de Filtro Rápido por Fecha */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[var(--ms-muted)] mr-0.5 flex items-center gap-1">
            <Filter className="w-3 h-3" aria-hidden />
            <span>Fecha:</span>
          </span>
          {DATE_PRESETS.map((dp) => {
            const active = datePreset === dp.id;
            return (
              <button
                key={dp.id}
                type="button"
                onClick={() => {
                  if (dp.id === 'hoy') {
                    const t = localDateISO();
                    setDateOverride({
                      forSelectedDate: onSelectDate ? t : selectedDate,
                      datePreset: 'hoy',
                      startDate: t,
                      endDate: t,
                    });
                    onSelectDate?.(t);
                  } else if (dp.id === 'ayer') {
                    const y = new Date();
                    y.setDate(y.getDate() - 1);
                    const yIso = localDateISO(y);
                    setDateOverride({
                      forSelectedDate: onSelectDate ? yIso : selectedDate,
                      datePreset: 'ayer',
                      startDate: yIso,
                      endDate: yIso,
                    });
                    onSelectDate?.(yIso);
                  } else if (dp.id === 'personalizado') {
                    setDateState('personalizado', startDate, endDate);
                    setShowDatePicker(true);
                  } else {
                    setDateState(dp.id, startDate, endDate);
                  }
                }}
                style={active ? activePillStyle(isDark) : undefined}
                className={`px-2.5 py-1 min-h-[44px] lg:min-h-[30px] rounded-full border text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'font-semibold'
                    : 'border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                }`}
              >
                {dp.label}
              </button>
            );
          })}
        </div>

        {/* Panel Desplegable de Rango Personalizado */}
        {(showDatePicker || datePreset === 'personalizado') && (
          <div className="p-2.5 rounded-xl bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-[var(--ms-muted)]">Desde:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setDateState('personalizado', e.target.value, endDate);
                }}
                className="px-2 py-1 min-h-[40px] lg:min-h-[32px] rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] text-xs font-mono tabular-nums"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-[var(--ms-muted)]">Hasta:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setDateState('personalizado', startDate, e.target.value);
                }}
                className="px-2 py-1 min-h-[40px] lg:min-h-[32px] rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] text-xs font-mono tabular-nums"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                const t = localDateISO();
                setDateOverride({
                  forSelectedDate: onSelectDate ? t : selectedDate,
                  datePreset: 'hoy',
                  startDate: t,
                  endDate: t,
                });
                onSelectDate?.(t);
                setShowDatePicker(false);
              }}
              className="px-2.5 py-1 min-h-[40px] lg:min-h-[32px] rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] hover:bg-[var(--ms-bg-canvas)] text-xs font-medium text-[var(--ms-text)] transition ml-auto cursor-pointer"
            >
              Volver a hoy
            </button>
          </div>
        )}

        {/* Buscador en Tiempo Real */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ms-muted)]" aria-hidden />
          <input
            type="text"
            placeholder="Buscar por paciente, folio, médico, cama o motivo…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Buscar en registro y atenciones"
            className="w-full pl-8 pr-8 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] text-xs placeholder:text-[var(--ms-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--ms-primary)]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] lg:min-h-[30px] lg:min-w-[30px] flex items-center justify-center text-[var(--ms-muted)] hover:text-[var(--ms-text)] cursor-pointer"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-3.5 h-3.5" aria-hidden />
            </button>
          )}
        </div>

        {/* Categorías de Atención */}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrar por tipo de atención">
          {KIND_FILTER.map((k) => {
            const active = filter === k;
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(k)}
                style={active ? activePillStyle(isDark) : undefined}
                className={`px-2.5 py-1 min-h-[44px] lg:min-h-[30px] rounded-full border text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'font-semibold'
                    : 'border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                }`}
              >
                {KIND_CHIP[k]} <span className="tabular-nums opacity-80">({counts[k]})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista Priorizada de Tarjetas de Acción */}
      {visible.length === 0 ? (
        <div className="px-4 py-8 text-center space-y-2.5 flex flex-col items-center justify-center">
          <p className="text-xs text-[var(--ms-muted)]">
            No se encontraron pacientes ni registros para los filtros seleccionados.
          </p>
          {(datePreset !== 'hoy' || searchTerm || filter !== 'todas' || stageFilter !== 'todos') && (
            <button
              type="button"
              onClick={() => {
                const t = localDateISO();
                setDateOverride({
                  forSelectedDate: onSelectDate ? t : selectedDate,
                  datePreset: 'hoy',
                  startDate: t,
                  endDate: t,
                });
                onSelectDate?.(t);
                setSearchTerm('');
                setFilter('todas');
                onClearStageFilter?.();
              }}
              className="px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-xs font-medium text-[var(--ms-text)] transition cursor-pointer"
            >
              Restablecer filtros
            </button>
          )}
        </div>
      ) : (
        <div className="p-3 space-y-2.5 max-h-[32rem] overflow-y-auto">
          {visible.map((v) => {
            const patient = v.patientId ? patientById.get(v.patientId) : undefined;
            const badge = priorityBadgeFor(v, patient);
            const snap = patient ? financeSnapshot(patient) : null;
            const nextAction = deriveNextAction(v, patient);
            const insurer = patient ? insurerDisplayName(patient.aseguradora) : null;
            const locationOrFolio =
              v.location || (patient ? displayFolio(patient) : v.dateIso || '');
            const isExpanded = expandedVisitId === v.id;

            return (
              <article
                key={v.id}
                className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-3 space-y-2.5 transition hover:border-[var(--ms-border-strong)]"
              >
                {/* Fila superior: prioridad / categoría + cama o folio */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${badge.badgeClass}`}
                    >
                      <KindIcon kind={v.kind} />
                      <span>{badge.label}</span>
                    </span>
                    <span className="text-[11px] text-[var(--ms-muted)]">
                      {KIND_CHIP[v.kind]}
                    </span>
                  </div>
                  {locationOrFolio && (
                    <span className="text-xs font-mono tabular-nums text-[var(--ms-muted)] shrink-0">
                      {locationOrFolio}
                    </span>
                  )}
                </div>

                {/* Nombre del paciente y aseguradora / monto pendiente */}
                <div>
                  <h3 className="text-sm font-semibold text-[var(--ms-text)] truncate">
                    {v.patientName}
                  </h3>
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-1 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      {insurer && (
                        <span className="px-2 py-0.5 rounded-md border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-muted)]">
                          {insurer}
                        </span>
                      )}
                      {v.clinician && (
                        <span className="text-[var(--ms-muted)] truncate">{v.clinician}</span>
                      )}
                    </div>
                    {snap?.pending && (
                      <span className="font-medium tabular-nums text-amber-700 dark:text-amber-300 shrink-0">
                        {formatMxn(snap.saldoPorPagar)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Bloque "Próxima acción" sobre --ms-surface-alt */}
                <div className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface-alt)] px-2.5 py-2 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ms-muted)]">
                    <span className="uppercase tracking-wider font-medium">Próxima acción</span>
                    <span className="tabular-nums">
                      {v.timeLabel}
                      {v.dateIso ? ` · ${v.dateIso}` : ''}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ms-text)] leading-snug">{nextAction}</p>
                </div>

                {/* Acción única de tarjeta */}
                {v.patientId && onSelectPatient ? (
                  <button
                    type="button"
                    onClick={() => onSelectPatient(v.patientId!)}
                    className="his-btn-primary !min-h-[44px] lg:!min-h-[36px] w-full !py-1.5 !px-3 !text-xs !rounded-xl flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>Atender / Abrir expediente</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden />
                  </button>
                ) : (
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedVisitId(isExpanded ? null : v.id)}
                      className="w-full min-h-[44px] lg:min-h-[34px] px-3 py-1.5 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-xs font-medium text-[var(--ms-text)] flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <span>{isExpanded ? 'Ocultar detalle' : 'Ver detalle de agenda'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
                      )}
                    </button>
                    {isExpanded && (
                      <dl className="mt-2 px-2.5 py-2 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-xs space-y-1">
                        <div className="flex justify-between gap-2">
                          <dt className="text-[var(--ms-muted)]">Tipo</dt>
                          <dd className="text-[var(--ms-text)] font-medium">{DAY_VISIT_LABEL[v.kind]}</dd>
                        </div>
                        {v.specialty && (
                          <div className="flex justify-between gap-2">
                            <dt className="text-[var(--ms-muted)]">Especialidad</dt>
                            <dd className="text-[var(--ms-text)]">{v.specialty}</dd>
                          </div>
                        )}
                        {v.statusLabel && (
                          <div className="flex justify-between gap-2">
                            <dt className="text-[var(--ms-muted)]">Estado</dt>
                            <dd className="text-[var(--ms-text)]">{v.statusLabel}</dd>
                          </div>
                        )}
                      </dl>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
