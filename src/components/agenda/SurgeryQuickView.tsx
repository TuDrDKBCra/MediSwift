import { useEffect, useState } from 'react';
import type { Theme } from '../../types';
import type { AgendaEvent, SurgeryProcedureStatus } from '../../types/agenda';
import { SURGERY_PROCEDURE_BADGE, SURGERY_PROCEDURE_LABEL } from '../../types/agenda';
import {
  elapsedMs,
  formatClock,
  formatElapsed,
  fromLocalInput,
  resolveProcedureStatus,
  toLocalInput,
} from '../../utils/surgeryTimer';
import { X } from '../../constants/icons';

interface Props {
  theme: Theme;
  event: AgendaEvent;
  saving?: boolean;
  onClose: () => void;
  onEdit: () => void;
  onPatch: (partial: Partial<AgendaEvent>) => Promise<void>;
  onOpenPatient?: (id: string) => void;
}

export function SurgeryQuickView({ theme, event, saving, onClose, onEdit, onPatch, onOpenPatient }: Props) {
  const status = resolveProcedureStatus(event);
  const [now, setNow] = useState(Date.now());
  const running = status === 'en_curso' && Boolean(event.interventionStart) && !event.interventionEnd;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running, event.interventionStart, event.interventionEnd]);

  const elapsed = formatElapsed(elapsedMs(event.interventionStart, event.interventionEnd, now));
  const intervention = event.interventionName || event.title || 'Intervención';

  const setStatus = (procedureStatus: SurgeryProcedureStatus) => {
    const patch: Partial<AgendaEvent> = { procedureStatus };
    if (procedureStatus === 'en_curso' && !event.interventionStart) {
      patch.interventionStart = new Date().toISOString();
      patch.interventionEnd = '';
    }
    if (procedureStatus === 'finalizada' && !event.interventionEnd) {
      patch.interventionEnd = new Date().toISOString();
      if (!event.interventionStart) patch.interventionStart = new Date().toISOString();
    }
    if (procedureStatus === 'programada') {
      patch.interventionStart = '';
      patch.interventionEnd = '';
    }
    void onPatch(patch);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
      <div
        className={`w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border shadow-2xl ${theme.panel}`}
        role="dialog"
        aria-labelledby="surgery-quick-title"
      >
        <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
          <div className="min-w-0">
            <p className={`text-[10px] font-bold uppercase tracking-wide ${theme.muted}`}>Vista rápida · cirugía</p>
            <h2 id="surgery-quick-title" className={`text-base font-black truncate ${theme.text}`}>
              {intervention}
            </h2>
            {event.patientNombre && (
              <p className={`text-xs ${theme.muted}`}>{event.patientNombre}</p>
            )}
          </div>
          <button type="button" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" onClick={onClose} aria-label="Cerrar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${SURGERY_PROCEDURE_BADGE[status]}`}>
              {SURGERY_PROCEDURE_LABEL[status]}
            </span>
            {event.location && <span className={`text-xs ${theme.muted}`}>{event.location}</span>}
          </div>

          <div className={`rounded-xl border px-4 py-3 text-center ${running ? 'border-amber-400 bg-amber-500/10' : theme.panelAlt}`}>
            <p className={`text-[10px] font-bold uppercase tracking-wide ${theme.muted}`}>
              {running ? 'Tiempo transcurrido' : event.interventionEnd ? 'Duración' : 'Cronómetro'}
            </p>
            <p className="font-mono text-3xl font-black tabular-nums tracking-tight text-mdc-teal">{elapsed}</p>
            <p className={`text-[11px] mt-1 ${theme.muted}`}>
              {event.interventionStart
                ? `Inicio ${formatClock(event.interventionStart)}`
                : 'Aún no se registra el inicio'}
              {event.interventionEnd ? ` · Fin ${formatClock(event.interventionEnd)}` : ''}
            </p>
          </div>

          <dl className="grid grid-cols-1 gap-2 text-sm">
            <div>
              <dt className={`text-[10px] font-bold uppercase ${theme.muted}`}>Cirujano</dt>
              <dd className={`font-bold ${theme.text}`}>{event.surgeonName || 'Sin asignar'}</dd>
            </div>
            <div>
              <dt className={`text-[10px] font-bold uppercase ${theme.muted}`}>Especialidad</dt>
              <dd className={theme.text}>{event.surgeonSpecialty || '—'}</dd>
            </div>
            <div>
              <dt className={`text-[10px] font-bold uppercase ${theme.muted}`}>Intervención</dt>
              <dd className={theme.text}>{intervention}</dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block text-[10px] font-bold uppercase tracking-wide">
              <span className={theme.muted}>Inicio de intervención</span>
              <input
                type="datetime-local"
                className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 text-sm ${theme.input}`}
                value={toLocalInput(event.interventionStart)}
                onChange={(e) => {
                  const iso = fromLocalInput(e.target.value);
                  void onPatch({
                    interventionStart: iso,
                    procedureStatus: iso ? (event.interventionEnd ? 'finalizada' : 'en_curso') : 'programada',
                  });
                }}
              />
            </label>
            <label className="block text-[10px] font-bold uppercase tracking-wide">
              <span className={theme.muted}>Fin de intervención</span>
              <input
                type="datetime-local"
                className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 text-sm ${theme.input}`}
                value={toLocalInput(event.interventionEnd)}
                onChange={(e) => {
                  const iso = fromLocalInput(e.target.value);
                  void onPatch({
                    interventionEnd: iso,
                    procedureStatus: iso ? 'finalizada' : event.interventionStart ? 'en_curso' : 'programada',
                  });
                }}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            {status !== 'en_curso' && status !== 'finalizada' && (
              <button
                type="button"
                className="his-btn-primary text-xs"
                disabled={saving}
                onClick={() => setStatus('en_curso')}
              >
                Iniciar ahora
              </button>
            )}
            {status === 'en_curso' && (
              <button
                type="button"
                className="his-btn-primary text-xs"
                disabled={saving}
                onClick={() => setStatus('finalizada')}
              >
                Finalizar ahora
              </button>
            )}
            {status !== 'suspendida' && status !== 'finalizada' && (
              <button
                type="button"
                className="his-btn-secondary text-xs"
                disabled={saving}
                onClick={() => setStatus('suspendida')}
              >
                Suspender
              </button>
            )}
          </div>
        </div>

        <div className="px-4 pb-4 flex flex-wrap justify-end gap-2">
          {event.patientId && onOpenPatient && (
            <button type="button" className="his-btn-secondary text-xs" onClick={() => onOpenPatient(event.patientId!)}>
              Expediente
            </button>
          )}
          <button type="button" className="his-btn-secondary text-xs" onClick={onEdit}>
            Editar ficha
          </button>
          <button type="button" className="his-btn-primary text-xs" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
