import { useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { ClinicalEventType } from '../constants/clinicalWorkflow';
import {
  ALTA_MOTIVOS,
  FOLLOW_UP_ACTIONS,
  CLINICAL_EVENT_LABELS,
  altaMotivoLabel,
  requiresAltaNote,
} from '../constants/clinicalWorkflow';
import {
  currentVisitEvents,
  groupEventsByDay,
  hasHistoriaClinicaInicial,
  makeClinicalEvent,
  appendClinicalEvent,
} from '../utils/clinicalEvents';
import { ClipboardList, FileText, Calendar, AlertTriangle, Download } from '../constants/icons';
import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';
import type { UserProfile } from '../types/auth';

interface Props {
  patient: Patient;
  theme: Theme;
  readOnly?: boolean;
  canWrite?: boolean;
  onOpenTab: (tab: string) => void;
  onSave: (patch: Partial<Patient> & { id: string }) => void;
  actorName?: string;
  profile?: UserProfile | null;
}

export function PatientVisitHub({
  patient,
  theme,
  readOnly,
  canWrite,
  onOpenTab,
  onSave,
  actorName,
  profile,
}: Props) {
  const [panel, setPanel] = useState<'actual' | 'historial' | 'acciones'>('actual');
  const [altaMotivo, setAltaMotivo] = useState(patient.altaMotivo ?? 'alta_domicilio');
  const [showAltaMotivoSelector, setShowAltaMotivoSelector] = useState(false);
  const missingHc = !hasHistoriaClinicaInicial(patient);
  const needsAlta = requiresAltaNote(patient);
  const hasAltaEvent = (patient.eventosClinicos ?? []).some((e) => e.type === 'nota_alta');

  const visitEvents = useMemo(() => currentVisitEvents(patient), [patient]);
  const byDay = useMemo(
    () => groupEventsByDay(patient.eventosClinicos ?? []),
    [patient.eventosClinicos],
  );

  const registerAction = (type: ClinicalEventType, extra?: { body?: string; altaMotivo?: string }) => {
    if (readOnly || !canWrite) return;
    const event = makeClinicalEvent({
      type,
      createdBy: actorName,
      body: extra?.body,
      altaMotivo: extra?.altaMotivo as never,
    });
    const eventos = appendClinicalEvent(patient, event);
    const patch: Partial<Patient> & { id: string } = {
      id: patient.id,
      eventosClinicos: eventos,
    };
    if (type === 'historia_clinica') {
      patch.historiaClinicaCompleta = true;
    }
    if (type === 'nota_alta') {
      patch.altaMotivo = extra?.altaMotivo as never;
      patch.estado = 'Alta';
      patch.hospitalizado = false;
    }
    if (type === 'nota_ingreso_hospitalizacion') {
      patch.estado = 'Hospitalizado';
      patch.hospitalizado = true;
      patch.esAmbulatorio = false;
    }
    onSave(patch);
    const action = FOLLOW_UP_ACTIONS.find((a) => a.id === type);
    if (action?.tab) onOpenTab(action.tab);
  };

  return (
    <div className={`rounded-xl border mb-4 overflow-hidden ${theme.panel}`}>
      {missingHc && (
        <div
          className="px-4 py-3 bg-amber-500 text-mdc-navy text-sm font-semibold flex flex-wrap items-center justify-between gap-2"
          role="alert"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" strokeWidth={2} aria-hidden />
            Falta la nota médica inicial (historia clínica). Puede omitirse temporalmente, pero debe completarse.
          </span>
          <button
            type="button"
            onClick={() => onOpenTab('nota')}
            className="px-3 py-2 rounded-lg bg-mdc-navy text-white text-xs font-bold min-h-[40px]"
          >
            Ir a historia clínica
          </button>
        </div>
      )}

      <div className={`px-4 py-2 border-b flex flex-wrap gap-2 items-center ${theme.border} ${theme.panelAlt}`}>
        <button
          type="button"
          onClick={() => downloadHistoriaClinicaDocx(patient, profile)}
          className="his-btn-primary text-xs min-h-[40px]"
        >
          <Download className="w-4 h-4" strokeWidth={1.75} />
          HC hospitalaria (Word)
        </button>
        <button
          type="button"
          onClick={() => onOpenTab('informe')}
          className="his-btn-secondary text-xs min-h-[40px]"
        >
          Informe aseguradora (PDF)
        </button>
        <button
          type="button"
          onClick={() => onOpenTab('finanzas')}
          className="his-btn-secondary text-xs min-h-[40px]"
        >
          Cobranza
        </button>
        <span className={`text-[11px] ${theme.muted} basis-full sm:basis-auto`}>
          HC = clínica · Informe = siniestro · Cobranza = dinero
        </span>
      </div>

      {needsAlta && !hasAltaEvent && patient.estado === 'Hospitalizado' && (
        <div className="px-4 py-2 bg-red-600/15 text-red-800 dark:text-red-200 text-xs font-semibold border-b border-red-300">
          Paciente hospitalizado: para marcar Alta se requiere nota de alta con motivo (no aplica a ambulatorios).
        </div>
      )}

      <div className="flex border-b overflow-x-auto">
        {(
          [
            ['actual', 'Atención actual', ClipboardList],
            ['acciones', 'Solicitudes / notas', FileText],
            ['historial', 'Historial digital', Calendar],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPanel(id)}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wide min-h-[48px] border-b-2 shrink-0 ${
              panel === id
                ? 'border-mdc-teal text-mdc-blue dark:text-mdc-teal'
                : `border-transparent ${theme.muted}`
            }`}
          >
            <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {panel === 'actual' && (
          <div className="space-y-3">
            <p className={`text-sm ${theme.muted}`}>
              Resumen de lo solicitado en esta visita (desde el ingreso).
            </p>
            {visitEvents.length === 0 ? (
              <p className={`text-sm ${theme.muted}`}>Aún no hay documentos en esta atención.</p>
            ) : (
              <ul className="space-y-2">
                {visitEvents.map((e) => (
                  <li
                    key={e.id}
                    className={`flex flex-wrap items-start justify-between gap-2 p-3 rounded-lg border ${theme.border} ${theme.panelAlt}`}
                  >
                    <div>
                      <p className={`text-sm font-semibold ${theme.text}`}>{e.title}</p>
                      <p className={`text-[11px] ${theme.muted}`}>
                        {CLINICAL_EVENT_LABELS[e.type]}
                        {e.altaMotivo ? ` · ${altaMotivoLabel(e.altaMotivo)}` : ''}
                      </p>
                      {e.body && <p className={`text-xs mt-1 ${theme.muted}`}>{e.body}</p>}
                    </div>
                    <time className={`text-[11px] font-mono ${theme.muted}`}>
                      {new Date(e.createdAt).toLocaleString('es-MX')}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {panel === 'acciones' && (
          <div className="space-y-3">
            <p className={`text-sm ${theme.muted}`}>
              Para pacientes de reconsulta o seguimiento: elija el documento a generar. Se registra en el historial
              digital.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {FOLLOW_UP_ACTIONS.map((a) => {
                const isNotaAlta = a.id === 'nota_alta';
                return (
                  <div key={a.id} className="flex flex-col">
                    <button
                      type="button"
                      disabled={readOnly || !canWrite}
                      onClick={() => {
                        if (isNotaAlta) {
                          setShowAltaMotivoSelector((prev) => !prev);
                          return;
                        }
                        registerAction(a.id);
                      }}
                      className={`text-left p-3 rounded-xl border transition min-h-[72px] ${theme.border} ${theme.panelAlt} hover:border-mdc-teal disabled:opacity-50 ${
                        isNotaAlta && showAltaMotivoSelector
                          ? 'border-mdc-teal ring-2 ring-mdc-teal/30 bg-teal-50/10'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`block text-sm font-bold ${theme.text}`}>{a.label}</span>
                        {isNotaAlta && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-500/15 text-teal-600 dark:text-teal-400">
                            {showAltaMotivoSelector ? '▲ Ocultar motivos' : '▼ Seleccionar motivo'}
                          </span>
                        )}
                      </div>
                      <span className={`block text-[11px] mt-0.5 ${theme.muted}`}>{a.description}</span>
                    </button>

                    {/* Selector desplegable de Motivo de Alta: Solo aparece al hacer click en Nota de alta */}
                    {isNotaAlta && showAltaMotivoSelector && (
                      <div className="mt-2 p-3.5 rounded-xl border border-teal-500/40 bg-slate-50 dark:bg-slate-800/90 shadow-sm space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-black uppercase text-teal-700 dark:text-teal-300">
                            Seleccionar Motivo de Alta
                          </label>
                          <button
                            type="button"
                            onClick={() => setShowAltaMotivoSelector(false)}
                            className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            ✕ Cancelar
                          </button>
                        </div>

                        <select
                          value={altaMotivo}
                          onChange={(e) => setAltaMotivo(e.target.value as typeof altaMotivo)}
                          disabled={readOnly}
                          className={`w-full px-3 py-2.5 border rounded-lg min-h-[44px] text-xs font-bold ${theme.input} focus:ring-2 focus:ring-mdc-teal`}
                        >
                          {ALTA_MOTIVOS.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={readOnly || !canWrite}
                          onClick={() => {
                            registerAction('nota_alta', {
                              altaMotivo,
                              body: altaMotivoLabel(altaMotivo),
                            });
                            setShowAltaMotivoSelector(false);
                          }}
                          className="w-full py-2.5 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 active:bg-teal-800 text-white font-bold text-xs shadow transition flex items-center justify-center gap-1.5"
                        >
                          <span>✓ Confirmar y Registrar Nota de Alta</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {panel === 'historial' && (
          <div className="space-y-4">
            <p className={`text-sm ${theme.muted}`}>
              Historial digital agrupado por día. Incluye hospitalizaciones y notas previas.
            </p>
            {(patient.hospitalizaciones ?? []).length > 0 && (
              <div>
                <h4 className={`text-xs font-bold uppercase mb-2 ${theme.muted}`}>Hospitalizaciones</h4>
                <ul className="space-y-2 mb-4">
                  {(patient.hospitalizaciones ?? []).map((h) => (
                    <li key={h.id} className={`p-3 rounded-lg border text-sm ${theme.border}`}>
                      <span className="font-semibold">
                        {new Date(h.fechaIngreso).toLocaleDateString('es-MX')}
                        {h.fechaEgreso
                          ? ` → ${new Date(h.fechaEgreso).toLocaleDateString('es-MX')}`
                          : ' (activa)'}
                      </span>
                      {h.altaMotivo && (
                        <span className={`block text-xs ${theme.muted}`}>
                          {altaMotivoLabel(h.altaMotivo)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {byDay.length === 0 ? (
              <p className={`text-sm ${theme.muted}`}>Sin eventos clínicos registrados aún.</p>
            ) : (
              byDay.map(({ day, items }) => (
                <div key={day}>
                  <h4 className={`text-xs font-bold uppercase mb-2 text-mdc-blue`}>
                    {new Date(`${day}T12:00:00`).toLocaleDateString('es-MX', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </h4>
                  <ul className="space-y-2 border-l-2 border-mdc-teal/40 pl-3">
                    {items.map((e) => (
                      <li key={e.id} className="text-sm">
                        <span className={`font-semibold ${theme.text}`}>{e.title}</span>
                        <span className={`block text-[11px] ${theme.muted}`}>
                          {new Date(e.createdAt).toLocaleTimeString('es-MX', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {e.createdBy ? ` · ${e.createdBy}` : ''}
                          {e.altaMotivo ? ` · ${altaMotivoLabel(e.altaMotivo)}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
