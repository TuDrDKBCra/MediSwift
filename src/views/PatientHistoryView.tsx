import { useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { formatReceptionDateTime } from '../utils/datetime';
import { DateValue } from '../components/ui/DateValue';
import {
  SHIFT_LABELS,
  SHIFT_ORDER,
  type HospitalShift,
  groupPatientsByDayAndShift,
  countByShift,
  getDayKeyFromDate,
  patientMatchesSearch,
} from '../utils/shifts';
import { prioridadStyles } from '../theme/hospitalTheme';
import { Search, Clock, Calendar, ExternalLink } from '../constants/icons';
import { InsurerTemplateViewer } from '../components/InsurerTemplateViewer';

interface Props {
  patients: Patient[];
  theme: Theme;
  onSelect: (id: string) => void;
}

export function PatientHistoryView({ patients, theme, onSelect }: Props) {
  const todayKey = getDayKeyFromDate(new Date());
  const [search, setSearch] = useState('');
  const [dayFilter, setDayFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState<HospitalShift | 'todos'>('todos');
  const [previewId, setPreviewId] = useState<string | null>(null);

  const previewPatient = previewId ? patients.find((p) => p.id === previewId) : undefined;

  const searchable = useMemo(
    () => patients.filter((p) => patientMatchesSearch(p, search)),
    [patients, search],
  );

  const shiftCounts = useMemo(() => countByShift(searchable), [searchable]);

  const groups = useMemo(
    () => groupPatientsByDayAndShift(patients, { dayFilter: dayFilter || undefined, shiftFilter, search }),
    [patients, dayFilter, shiftFilter, search],
  );

  const totalVisible = groups.reduce((sum, g) => sum + g.total, 0);

  return (
    <HisPanel
      title="Historial de pacientes"
      subtitle="Consulta por día y turno con buscador"
    >
      <div className="space-y-4 mb-5">
        <div className="relative">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.muted}`} strokeWidth={1.75} />
          <input
            type="search"
            placeholder="Buscar por nombre, folio, aseguradora, póliza, estado…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full pl-10 pr-3 py-2.5 border rounded-lg min-h-[44px] ${theme.input}`}
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <label className={`flex items-center gap-2 text-sm ${theme.text}`}>
            <Calendar className="w-4 h-4 text-mdc-blue shrink-0" strokeWidth={1.75} />
            <span className="hidden sm:inline">Fecha</span>
            <input
              type="date"
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value)}
              className={`px-2 py-1.5 border rounded text-sm ${theme.input}`}
            />
            {dayFilter && (
              <button
                type="button"
                onClick={() => setDayFilter('')}
                className="text-xs text-mdc-blue font-semibold hover:underline"
              >
                Todos
              </button>
            )}
          </label>

          <label className={`flex items-center gap-2 text-sm ${theme.text}`}>
            <Clock className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} />
            <span className="hidden sm:inline">Turno</span>
            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value as HospitalShift | 'todos')}
              className={`px-2 py-1.5 border rounded text-sm ${theme.input}`}
            >
              <option value="todos">Todos los turnos</option>
              {SHIFT_ORDER.map((s) => (
                <option key={s} value={s}>{SHIFT_LABELS[s]}</option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setDayFilter(todayKey)}
            className="his-btn-secondary text-xs py-1.5"
          >
            Hoy
          </button>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className={`px-2.5 py-1 rounded-full font-bold bg-mdc-blue/10 text-mdc-blue`}>
            {totalVisible} paciente{totalVisible !== 1 ? 's' : ''}
          </span>
          {SHIFT_ORDER.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setShiftFilter(shiftFilter === s ? 'todos' : s)}
              className={`px-2.5 py-1 rounded-full font-semibold transition ${
                shiftFilter === s
                  ? 'bg-mdc-teal text-white'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}: {shiftCounts[s]}
            </button>
          ))}
        </div>
      </div>

      {groups.length === 0 ? (
        <p className={`text-center py-10 ${theme.muted}`}>
          No hay pacientes que coincidan con los filtros seleccionados.
        </p>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.dayKey}>
              <h3 className={`font-bold text-sm uppercase tracking-wide mb-3 flex items-center justify-between ${theme.text}`}>
                <span>{group.label}</span>
                <span className={`text-xs font-normal ${theme.muted}`}>{group.total} ingreso{group.total !== 1 ? 's' : ''}</span>
              </h3>

              {SHIFT_ORDER.map((shift) => {
                const list = group.shifts[shift];
                if (list.length === 0) return null;
                if (shiftFilter !== 'todos' && shiftFilter !== shift) return null;

                return (
                  <div key={shift} className="mb-4">
                    <h4 className={`text-xs font-bold uppercase mb-2 flex items-center gap-2 ${theme.muted}`}>
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Turno {shift} ({list.length})
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm his-data-table">
                        <thead>
                          <tr className={`text-left text-[10px] uppercase ${theme.muted} border-b`}>
                            <th className="py-2 pr-3">Hora</th>
                            <th className="py-2 pr-3">Folio</th>
                            <th className="py-2 pr-3">Nombre</th>
                            <th className="py-2 pr-3 hidden sm:table-cell">Edad</th>
                            <th className="py-2 pr-3">Triage</th>
                            <th className="py-2 pr-3 hidden md:table-cell">Estado</th>
                            <th className="py-2 pr-3 hidden lg:table-cell">Aseguradora</th>
                          </tr>
                        </thead>
                        <tbody>
                          {list.map((p) => {
                            const { hora } = formatReceptionDateTime(p.fechaIngreso, p.horaRecepcion);
                            return (
                              <tr
                                key={p.id}
                                onClick={() => setPreviewId(previewId === p.id ? null : p.id)}
                                className={`border-b ${theme.border} cursor-pointer hover:bg-blue-50 dark:hover:bg-slate-700 ${
                                  previewId === p.id ? 'bg-blue-50 dark:bg-slate-700/80' : ''
                                }`}
                              >
                                <td className="py-2.5 font-bold text-mdc-gold whitespace-nowrap"><DateValue value={hora} /></td>
                                <td className="py-2.5 font-mono text-mdc-blue text-xs">{p.id}</td>
                                <td className="py-2.5 font-semibold">{p.nombre}</td>
                                <td className="py-2.5 hidden sm:table-cell">{p.edad}</td>
                                <td className="py-2.5">
                                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${prioridadStyles[p.prioridad]}`}>
                                    {p.prioridad}
                                  </span>
                                </td>
                                <td className="py-2.5 hidden md:table-cell text-xs">{p.estado}</td>
                                <td className="py-2.5 hidden lg:table-cell text-xs">{p.aseguradora}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {previewPatient && (
        <div className={`mt-6 pt-6 border-t ${theme.border}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className={`font-bold ${theme.text}`}>{previewPatient.nombre}</h3>
              <p className={`text-xs ${theme.muted}`}>
                {previewPatient.id} · {previewPatient.aseguradora} · {previewPatient.estado}
              </p>
            </div>
            <button type="button" onClick={() => onSelect(previewPatient.id)} className="his-btn-primary text-xs flex items-center gap-1.5">
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
              Abrir expediente completo
            </button>
          </div>
          <InsurerTemplateViewer
            patient={previewPatient}
            theme={theme}
            context="historial"
            title="Plantilla PDF de la aseguradora"
            subtitle="Formato oficial desde almacenamiento para consulta del historial"
            compact
          />
        </div>
      )}
    </HisPanel>
  );
}