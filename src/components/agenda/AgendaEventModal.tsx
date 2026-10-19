import { useMemo, useState } from 'react';
import type { Patient, Theme } from '../../types';
import type { AgendaEvent, AgendaKind, AgendaStatus } from '../../types/agenda';
import { AGENDA_KIND_LABEL, AGENDA_STATUS_LABEL, SURGERY_PROCEDURE_LABEL } from '../../types/agenda';
import type { SurgeryProcedureStatus } from '../../types/agenda';
import { ESPECIALIDADES } from '../../constants/catalogs';
import { fromLocalInput, toLocalInput } from '../../utils/surgeryTimer';
import { X } from '../../constants/icons';

interface Props {
  theme: Theme;
  initial: AgendaEvent;
  patients: Patient[];
  actorName: string;
  onClose: () => void;
  onSave: (event: AgendaEvent) => Promise<void>;
  onPostpone: (days: number, reason?: string) => Promise<void>;
  onDelete?: () => Promise<void>;
}

function requiredIso(value: string): string {
  return fromLocalInput(value) || new Date().toISOString();
}

const DEFAULT_MINUTES: Record<AgendaKind, number> = {
  cirugia: 90,
  cita: 30,
  recordatorio: 15,
};

export function AgendaEventModal({
  theme,
  initial,
  patients,
  actorName,
  onClose,
  onSave,
  onPostpone,
  onDelete,
}: Props) {
  const [draft, setDraft] = useState<AgendaEvent>(initial);
  const [patientQuery, setPatientQuery] = useState(initial.patientNombre || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = !initial.createdAt;

  const matches = useMemo(() => {
    const q = patientQuery.trim().toLowerCase();
    if (!q) return patients.filter((p) => !p.anulado).slice(0, 8);
    return patients
      .filter((p) => !p.anulado && (p.nombre || '').toLowerCase().includes(q))
      .slice(0, 8);
  }, [patients, patientQuery]);

  const patch = (partial: Partial<AgendaEvent>) => setDraft((d) => ({ ...d, ...partial }));

  const applyKind = (kind: AgendaKind) => {
    const start = new Date(draft.start || Date.now());
    const end = new Date(start.getTime() + DEFAULT_MINUTES[kind] * 60_000);
    patch({ kind, end: end.toISOString() });
  };

  const submit = async () => {
    const title = draft.title.trim() || AGENDA_KIND_LABEL[draft.kind];
    if (!draft.start) {
      setError('Indique fecha y hora de inicio.');
      return;
    }
    if (draft.end && new Date(draft.end).getTime() <= new Date(draft.start).getTime()) {
      setError('La fecha y hora de fin debe ser posterior a la de inicio.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        ...draft,
        title,
        interventionName:
          draft.kind === 'cirugia' ? (draft.interventionName || title).trim() : draft.interventionName,
        createdBy: draft.createdBy || actorName,
        patientNombre: draft.patientNombre || patientQuery.trim() || undefined,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la cita.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
      <div
        className={`w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border shadow-2xl ${theme.panel}`}
        role="dialog"
        aria-labelledby="agenda-event-title"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
          <h2 id="agenda-event-title" className={`text-base font-bold ${theme.text}`}>
            {isNew ? 'Nueva cita o cirugía' : 'Editar evento'}
          </h2>
          <button type="button" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" onClick={onClose} aria-label="Cerrar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wide">
            <span className={theme.muted}>Tipo</span>
            <select
              className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
              value={draft.kind}
              onChange={(e) => applyKind(e.target.value as AgendaKind)}
            >
              {(Object.keys(AGENDA_KIND_LABEL) as AgendaKind[]).map((k) => (
                <option key={k} value={k}>
                  {AGENDA_KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-bold uppercase tracking-wide">
            <span className={theme.muted}>Título</span>
            <input
              className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value })}
              placeholder={
                draft.kind === 'cirugia' ? 'Ej. Colecistectomía laparoscópica' : 'Ej. Control postoperatorio'
              }
            />
          </label>

          {draft.kind === 'cita' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-bold uppercase tracking-wide">
                <span className={theme.muted}>Médico/a tratante</span>
                <input
                  className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                  value={draft.clinicianName || ''}
                  onChange={(e) => patch({ clinicianName: e.target.value })}
                  placeholder="Dr. / Dra. que atiende la consulta"
                />
              </label>
              <label className="block text-xs font-bold uppercase tracking-wide">
                <span className={theme.muted}>Especialidad</span>
                <input
                  list="cita-especialidades"
                  className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                  value={draft.clinicianSpecialty || ''}
                  onChange={(e) => patch({ clinicianSpecialty: e.target.value })}
                  placeholder="Medicina general o especialidad"
                />
                <datalist id="cita-especialidades">
                  <option value="Medicina general" />
                  {ESPECIALIDADES.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>
            </div>
          )}

          {draft.kind === 'cirugia' && (
            <div className={`rounded-xl border p-3 space-y-3 ${theme.panelAlt}`}>
              <p className={`text-[10px] font-bold uppercase tracking-wide ${theme.muted}`}>Datos de la intervención</p>
              <label className="block text-xs font-bold uppercase tracking-wide">
                <span className={theme.muted}>Nombre de la intervención</span>
                <input
                  className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                  value={draft.interventionName || draft.title}
                  onChange={(e) => patch({ interventionName: e.target.value, title: e.target.value || draft.title })}
                  placeholder="Nombre del procedimiento o técnica quirúrgica"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-bold uppercase tracking-wide">
                  <span className={theme.muted}>Cirujano</span>
                  <input
                    className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                    value={draft.surgeonName || ''}
                    onChange={(e) => patch({ surgeonName: e.target.value })}
                    placeholder="Nombre del médico que opera"
                  />
                </label>
                <label className="block text-xs font-bold uppercase tracking-wide">
                  <span className={theme.muted}>Especialidad</span>
                  <input
                    list="cirugia-especialidades"
                    className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                    value={draft.surgeonSpecialty || ''}
                    onChange={(e) => patch({ surgeonSpecialty: e.target.value })}
                    placeholder="Cirugía General"
                  />
                  <datalist id="cirugia-especialidades">
                    {ESPECIALIDADES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </label>
              </div>
              <label className="block text-xs font-bold uppercase tracking-wide">
                <span className={theme.muted}>Estado del procedimiento</span>
                <select
                  className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                  value={draft.procedureStatus || 'programada'}
                  onChange={(e) => patch({ procedureStatus: e.target.value as SurgeryProcedureStatus })}
                >
                  {(Object.keys(SURGERY_PROCEDURE_LABEL) as SurgeryProcedureStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {SURGERY_PROCEDURE_LABEL[s]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-bold uppercase tracking-wide">
                  <span className={theme.muted}>Inicio de intervención</span>
                  <input
                    type="datetime-local"
                    className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                    value={toLocalInput(draft.interventionStart)}
                    onChange={(e) => patch({ interventionStart: fromLocalInput(e.target.value) })}
                  />
                </label>
                <label className="block text-xs font-bold uppercase tracking-wide">
                  <span className={theme.muted}>Fin de intervención</span>
                  <input
                    type="datetime-local"
                    className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                    value={toLocalInput(draft.interventionEnd)}
                    onChange={(e) => patch({ interventionEnd: fromLocalInput(e.target.value) })}
                  />
                </label>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide">
              <span className={theme.muted}>Paciente</span>
              <input
                className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                value={patientQuery}
                onChange={(e) => {
                  setPatientQuery(e.target.value);
                  patch({ patientNombre: e.target.value, patientId: undefined });
                }}
                placeholder="Buscar en el directorio o escribir nombre"
              />
            </label>
            {matches.length > 0 && (
              <ul className="mt-1 max-h-32 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                {matches.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                      onClick={() => {
                        setPatientQuery(p.nombre);
                        patch({
                          patientId: p.id,
                          patientNombre: p.nombre,
                          title: draft.title || p.nombre,
                          ...(draft.kind === 'cita'
                            ? {
                                clinicianName: draft.clinicianName || p.medicoAtencion,
                                clinicianSpecialty: draft.clinicianSpecialty || p.especialidad,
                              }
                            : draft.kind === 'cirugia'
                              ? {
                                  surgeonName: draft.surgeonName || p.medicoAtencion,
                                  surgeonSpecialty: draft.surgeonSpecialty || p.especialidad,
                                }
                              : {}),
                        });
                      }}
                    >
                      {p.nombre}
                      <span className={`ml-2 text-[11px] ${theme.muted}`}>{p.aseguradora}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-bold uppercase tracking-wide">
              <span className={theme.muted}>Inicio</span>
              <input
                type="datetime-local"
                className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                value={toLocalInput(draft.start)}
                onChange={(e) => {
                  const start = requiredIso(e.target.value);
                  const dur = new Date(draft.end).getTime() - new Date(draft.start).getTime();
                  const safeDur = Number.isFinite(dur) && dur > 0 ? dur : DEFAULT_MINUTES[draft.kind] * 60_000;
                  patch({ start, end: new Date(new Date(start).getTime() + safeDur).toISOString() });
                }}
              />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wide">
              <span className={theme.muted}>Fin</span>
              <input
                type="datetime-local"
                className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
                value={toLocalInput(draft.end)}
                onChange={(e) => patch({ end: requiredIso(e.target.value) })}
              />
            </label>
          </div>

          <label className="block text-xs font-bold uppercase tracking-wide">
            <span className={theme.muted}>Lugar</span>
            <input
              className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
              value={draft.location || ''}
              onChange={(e) => patch({ location: e.target.value })}
              placeholder={draft.kind === 'cirugia' ? 'Quirófano 1' : 'Consultorio'}
            />
          </label>

          <label className="block text-xs font-bold uppercase tracking-wide">
            <span className={theme.muted}>Estado</span>
            <select
              className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
              value={draft.status}
              onChange={(e) => patch({ status: e.target.value as AgendaStatus })}
            >
              {(Object.keys(AGENDA_STATUS_LABEL) as AgendaStatus[]).map((s) => (
                <option key={s} value={s}>
                  {AGENDA_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-bold uppercase tracking-wide">
            <span className={theme.muted}>Notas</span>
            <textarea
              className={`mt-1 w-full rounded-xl border px-3 py-2 min-h-[72px] ${theme.input}`}
              value={draft.notes || ''}
              onChange={(e) => patch({ notes: e.target.value })}
              placeholder="Indicaciones, ayuno, material especial…"
            />
          </label>

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="px-4 pb-4 space-y-2">
          {!isNew && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="his-btn-secondary text-xs"
                disabled={saving}
                onClick={() => void onPostpone(1, 'Pospuesta 1 día')}
              >
                Posponer 1 día
              </button>
              <button
                type="button"
                className="his-btn-secondary text-xs"
                disabled={saving}
                onClick={() => void onPostpone(7, 'Pospuesta 1 semana')}
              >
                Posponer 1 semana
              </button>
              {onDelete && (
                <button
                  type="button"
                  className="his-btn-secondary text-xs text-red-600"
                  disabled={saving}
                  onClick={() => void onDelete()}
                >
                  Eliminar
                </button>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="his-btn-secondary" onClick={onClose} disabled={saving}>
              Cerrar
            </button>
            <button type="button" className="his-btn-primary" onClick={() => void submit()} disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
