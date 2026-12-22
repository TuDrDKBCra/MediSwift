import { useEffect, useMemo, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import esLocale from '@fullcalendar/core/locales/es';
import type { DateSelectArg, EventClickArg, EventDropArg } from '@fullcalendar/core';
import type { DateClickArg, EventResizeDoneArg } from '@fullcalendar/interaction';
import type { Patient, Theme } from '../../types';
import type { AgendaEvent, AgendaKind } from '../../types/agenda';
import { AGENDA_KIND_LABEL, SURGERY_PROCEDURE_LABEL, agendaEventColor } from '../../types/agenda';
import { useAgenda } from '../../hooks/useAgenda';
import { AgendaEventModal } from './AgendaEventModal';
import { SurgeryQuickView } from './SurgeryQuickView';
import { Calendar, Plus, Maximize, Minimize } from '../../constants/icons';
import { formatElapsed, elapsedMs, resolveProcedureStatus } from '../../utils/surgeryTimer';
import { localDateISO, parseFlexibleDate } from '../../utils/datetime';

interface Props {
  theme: Theme;
  isDark: boolean;
  patients: Patient[];
  actorName: string;
  onOpenPatient?: (id: string) => void;
  compact?: boolean;
  /** Ocupa el alto del contenedor (pantalla de Inicio sin scroll). */
  fill?: boolean;
  /** En Inicio estrecho abre el día, no el mes, y no pisa la vista guardada de Agenda. */
  focusDay?: boolean;
  /** Fecha seleccionada/activa en formato YYYY-MM-DD */
  selectedDate?: string;
  /** Callback al hacer click en una casilla de fecha */
  onSelectDate?: (dateIso: string) => void;
}

const KINDS: Array<AgendaKind | 'todas'> = ['todas', 'cirugia', 'cita', 'recordatorio'];

function newDraft(start: Date, end: Date, kind: AgendaKind = 'cita'): AgendaEvent {
  return {
    id: '',
    title: '',
    kind,
    status: 'programada',
    start: start.toISOString(),
    end: end.toISOString(),
    procedureStatus: kind === 'cirugia' ? 'programada' : undefined,
  };
}

export function AgendaCalendar({
  theme,
  isDark,
  patients,
  actorName,
  onOpenPatient,
  compact,
  fill,
  focusDay,
  selectedDate,
  onSelectDate,
}: Props) {
  const { events, loading, error, saveEvent, moveEvent, postponeEvent, deleteEvent } = useAgenda(true);
  const [kindFilter, setKindFilter] = useState<AgendaKind | 'todas'>(() => {
    const saved = localStorage.getItem('mediswift_agenda_kind');
    return (saved as AgendaKind | 'todas') || 'todas';
  });

  useEffect(() => {
    const onSetAgendaFilter = (e: Event) => {
      const custom = e as CustomEvent<string>;
      const raw = (custom.detail || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const matched = KINDS.find((k) => k === raw);
      if (matched) {
        setKindFilter(matched);
        try {
          localStorage.setItem('mediswift_agenda_kind', matched);
        } catch {}
      }
    };
    window.addEventListener('mediswift:set-agenda-filter', onSetAgendaFilter);
    return () => window.removeEventListener('mediswift:set-agenda-filter', onSetAgendaFilter);
  }, []);

  const [savedView] = useState<string>(() => {
    return localStorage.getItem('mediswift_agenda_view') || 'dayGridMonth';
  });
  const [internalSelectedDate, setInternalSelectedDate] = useState<string>(() => selectedDate || localDateISO());
  const [editing, setEditing] = useState<AgendaEvent | null>(null);
  const [quick, setQuick] = useState<AgendaEvent | null>(null);
  const [now, setNow] = useState(Date.now());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFullscreen]);

  const activeDate = selectedDate || internalSelectedDate;

  const onDateClick = (info: DateClickArg) => {
    const iso = localDateISO(info.date);
    setInternalSelectedDate(iso);
    onSelectDate?.(iso);
  };

  const visible = useMemo(
    () => events.filter((e) => kindFilter === 'todas' || e.kind === kindFilter),
    [events, kindFilter],
  );

  const liveSurgeries = useMemo(
    () => visible.filter((e) => e.kind === 'cirugia' && resolveProcedureStatus(e) === 'en_curso'),
    [visible],
  );

  useEffect(() => {
    if (liveSurgeries.length === 0) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [liveSurgeries.length]);

  useEffect(() => {
    if (!quick) return;
    const fresh = events.find((e) => e.id === quick.id);
    if (fresh) setQuick(fresh);
  }, [events, quick?.id]);

  const fcEvents = useMemo(
    () =>
      visible.map((e) => {
        const proc = e.kind === 'cirugia' ? resolveProcedureStatus(e) : null;
        const name = e.interventionName || e.title;
        return {
          id: e.id,
          title:
            e.status === 'cancelada'
              ? `[Cancelada] ${name}`
              : proc
                ? `${SURGERY_PROCEDURE_LABEL[proc]} · ${name}`
                : `${AGENDA_KIND_LABEL[e.kind]} · ${name}`,
          start: e.start,
          end: e.end,
          allDay: e.allDay,
          backgroundColor: agendaEventColor(e),
          borderColor: agendaEventColor(e),
          extendedProps: { agenda: e },
        };
      }),
    [visible],
  );

  const onSelect = (info: DateSelectArg) => {
    const iso = localDateISO(info.start);
    setInternalSelectedDate(iso);
    onSelectDate?.(iso);
    const start = info.start;
    const end = info.end ?? new Date(start.getTime() + 30 * 60_000);
    if (info.view.type !== 'dayGridMonth' || info.end.getTime() - info.start.getTime() > 24 * 3600 * 1000) {
      setEditing(newDraft(start, end, kindFilter === 'todas' ? 'cita' : kindFilter));
    }
  };

  const onEventClick = (info: EventClickArg) => {
    const ev = info.event.extendedProps.agenda as AgendaEvent | undefined;
    if (!ev) return;
    if (ev.kind === 'cirugia') setQuick(ev);
    else setEditing(ev);
  };

  const onDrop = async (info: EventDropArg) => {
    const start = info.event.start;
    const end = info.event.end ?? (start ? new Date(start.getTime() + 30 * 60_000) : null);
    if (!start || !end) {
      info.revert();
      return;
    }
    try {
      await moveEvent(info.event.id, start.toISOString(), end.toISOString());
    } catch {
      info.revert();
    }
  };

  const onResize = async (info: EventResizeDoneArg) => {
    const start = info.event.start;
    const end = info.event.end;
    if (!start || !end) {
      info.revert();
      return;
    }
    try {
      await moveEvent(info.event.id, start.toISOString(), end.toISOString());
    } catch {
      info.revert();
    }
  };

  const upcoming = useMemo(() => {
    const now = Date.now();
    return visible
      .filter((e) => e.status !== 'cancelada' && e.status !== 'realizada' && new Date(e.end).getTime() >= now)
      .slice(0, 8);
  }, [visible]);

  return (
    <>
      {isFullscreen && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-40 animate-in fade-in duration-150"
          onClick={() => setIsFullscreen(false)}
        />
      )}
      <section
        className={`rounded-2xl border overflow-hidden transition-colors ${theme.panel} ${
          isFullscreen
            ? 'fixed inset-2 md:inset-4 z-50 shadow-2xl flex flex-col'
            : fill
              ? 'min-h-[52rem] flex flex-col'
              : ''
        }`}
        aria-label="Agenda hospitalaria"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-700 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} />
            <div className="min-w-0">
              <h2 className={`text-sm font-black ${theme.text}`}>Agenda</h2>
              {!fill && (
                <p className={`text-xs ${theme.muted}`}>Mes · pulse una casilla para activar · arrastre para reagendar</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 sm:p-1">
              {KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setKindFilter(k);
                    localStorage.setItem('mediswift_agenda_kind', k);
                  }}
                  className={`px-2 py-1 sm:px-2.5 sm:py-1 rounded-lg text-[11px] font-bold min-h-[32px] sm:min-h-[34px] transition ${
                    kindFilter === k ? 'bg-mdc-teal text-white shadow-xs' : theme.muted
                  }`}
                >
                  {k === 'todas' ? 'Todas' : AGENDA_KIND_LABEL[k]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              className="his-btn-secondary text-xs py-1.5 px-2.5 min-h-[32px] sm:min-h-[34px] flex items-center gap-1.5"
              title={isFullscreen ? 'Salir de pantalla completa' : 'Ampliar a pantalla completa'}
            >
              {isFullscreen ? (
                <>
                  <Minimize className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Restaurar</span>
                </>
              ) : (
                <>
                  <Maximize className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Pantalla Completa</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="his-btn-primary text-xs py-1.5 px-2.5 min-h-[32px] sm:min-h-[34px]"
              onClick={() => {
                const start = parseFlexibleDate(activeDate) || new Date();
                const currentNow = new Date();
                start.setHours(currentNow.getHours() + 1, 0, 0, 0);
                const kind = kindFilter === 'todas' ? 'cita' : kindFilter;
                const end = new Date(start.getTime() + (kind === 'cirugia' ? 90 : 30) * 60_000);
                setEditing(newDraft(start, end, kind));
              }}
            >
              <Plus className="w-4 h-4" />
              Nueva
            </button>
          </div>
        </div>

      {error && (
        <p className="px-4 py-2 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      {liveSurgeries.length > 0 && (
        <div className="px-3 py-2 border-b border-amber-300/50 bg-amber-500/10 space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-200">
            Cirugías en curso
          </p>
          {liveSurgeries.map((e) => (
            <button
              key={e.id}
              type="button"
              className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-amber-500/15 min-h-[40px]"
              onClick={() => setQuick(e)}
            >
              <span className={`block text-sm font-bold truncate ${theme.text}`}>
                {e.interventionName || e.title}
              </span>
              <span className={`block text-[11px] ${theme.muted}`}>
                {e.surgeonName || 'Sin cirujano'}
                {e.surgeonSpecialty ? ` · ${e.surgeonSpecialty}` : ''}
                {' · '}
                <span className="font-mono font-bold text-mdc-teal">
                  {formatElapsed(elapsedMs(e.interventionStart, e.interventionEnd, now))}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      <div
        className={`agenda-calendar px-3 sm:px-4 py-2 ${
          isFullscreen
            ? 'flex-1 min-h-0'
            : fill
              ? focusDay ? 'min-h-[28rem]' : 'min-h-[52rem]'
              : compact
                ? 'min-h-[40rem]'
                : 'min-h-[52rem]'
        } ${isDark ? 'agenda-calendar-dark' : ''}`}
      >
        {loading && <p className={`text-center text-xs py-6 ${theme.muted}`}>Cargando agenda…</p>}
        <style>{`
          @media (max-width: 640px) {
            .agenda-calendar .fc .fc-toolbar {
              flex-wrap: wrap;
              gap: 0.35rem;
              justify-content: space-between;
            }
            .agenda-calendar .fc .fc-toolbar-title {
              font-size: 0.95rem !important;
            }
            .agenda-calendar .fc .fc-button {
              padding: 0.2rem 0.45rem !important;
              font-size: 0.72rem !important;
            }
          }
        `}</style>
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
          locale={esLocale}
          initialView={focusDay ? 'timeGridDay' : savedView}
          datesSet={(arg) => {
            if (focusDay) return;
            localStorage.setItem('mediswift_agenda_view', arg.view.type);
          }}
          dayMaxEvents={6}
          dayMaxEventRows={true}
          moreLinkText={(num) => `+${num} más`}
          headerToolbar={
            isMobile
              ? {
                  left: 'prev,next',
                  center: 'title',
                  right: 'today,dayGridMonth,timeGridDay',
                }
              : {
                  left: 'prev,next today',
                  center: 'title',
                  right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
                }
          }
          buttonIcons={false}
          buttonText={{
            today: 'Hoy',
            month: 'Mes',
            week: 'Semana',
            day: 'Día',
            list: 'Lista',
            prev: '‹',
            next: '›',
          }}
          buttonHints={{
            today: 'Hoy',
            month: 'Vista de mes',
            week: 'Vista de semana',
            day: 'Vista de día',
            list: 'Vista de lista',
            prev: 'Anterior',
            next: 'Siguiente',
          }}
          height={isFullscreen ? '100%' : 'auto'}
          contentHeight={isFullscreen ? undefined : 'auto'}
          expandRows={!isFullscreen}
          nowIndicator
          selectable
          selectMirror
          editable
          eventStartEditable
          eventDurationEditable
          slotMinTime="06:00:00"
          slotMaxTime="22:00:00"
          slotDuration="00:30:00"
          weekends
          navLinks
          events={fcEvents}
          dateClick={onDateClick}
          dayCellClassNames={(arg) => (localDateISO(arg.date) === activeDate ? 'fc-day-selected' : '')}
          select={onSelect}
          eventClick={onEventClick}
          eventDrop={onDrop}
          eventResize={onResize}
        />
      </div>

      {!fill && upcoming.length > 0 && (
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700">
          <p className={`text-[10px] font-bold uppercase tracking-wide mb-2 ${theme.muted}`}>Próximas</p>
          <ul className="space-y-1.5">
            {upcoming.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: agendaEventColor(e) }}
                  aria-hidden
                />
                <span className={`font-semibold ${theme.text}`}>{e.title}</span>
                <span className={theme.muted}>
                  {new Date(e.start).toLocaleString('es-MX', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                {e.patientId && onOpenPatient && (
                  <button
                    type="button"
                    className="text-xs font-bold text-mdc-teal"
                    onClick={() => onOpenPatient(e.patientId!)}
                  >
                    Expediente
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {quick && (
        <SurgeryQuickView
          theme={theme}
          event={quick}
          onClose={() => setQuick(null)}
          onEdit={() => {
            setEditing(quick);
            setQuick(null);
          }}
          onPatch={async (partial) => {
            const next = { ...quick, ...partial };
            setQuick(next);
            if (quick.id) await saveEvent(next);
          }}
          onOpenPatient={onOpenPatient}
        />
      )}

      {editing && (
        <AgendaEventModal
          theme={theme}
          initial={editing}
          patients={patients}
          actorName={actorName}
          onClose={() => setEditing(null)}
          onSave={async (ev) => {
            await saveEvent(ev);
          }}
          onPostpone={async (days, reason) => {
            if (!editing.id) return;
            await postponeEvent(editing, days, reason);
            setEditing(null);
          }}
          onDelete={
            editing.id
              ? async () => {
                  await deleteEvent(editing.id);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </section>
    </>
  );
}
