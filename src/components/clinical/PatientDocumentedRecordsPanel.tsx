import { useState, useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { ClinicalEvent } from '../../types/clinical';
import {
  FileText,
  FlaskConical,
  Activity,
  Pill,
  Printer,
  Edit3,
  Trash2,
  Lock,
  Plus,
  Clock,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CheckCircle2,
} from '../../constants/icons';
import {
  hasHistoriaClinicaInicial,
  summarizeClinicalEventBody,
  mapEventToTemplateId,
  extractEventTemplateValues,
} from '../../utils/clinicalEvents';
import {
  documentLockState,
  formatGraceRemaining,
  canDeleteDocument,
} from '../../utils/documentLock';
import {
  printOfficialByEventType,
  printAcheSwiftHistoriaClinica,
} from '../../utils/clinicalPrint';
import { printAcheSwiftHcPed } from '../../utils/printAcheSwiftHcPed';
import { printAcheSwiftHcRn } from '../../utils/printAcheSwiftHcRn';
import { parseNotaFromPatient } from '../../types/nom004';
import {
  buildRequestSoftDeletePatch,
  isDeletableClinicalRequestEvent,
} from '../../utils/clinicalDeleteRequest';

interface Props {
  patient: Patient;
  theme?: Theme;
  profile?: UserProfile | null;
  onSavePatient?: (patch: Partial<Patient> & { id: string }) => void;
  /** Si se pasa, al pulsar en editar/abrir formato se invoca con el templateId (ej. 'sol_imagen', 'sol_lab', 'hc') */
  onOpenFormat?: (formatId: string, initialValues?: Record<string, string>) => void;
  defaultExpanded?: boolean;
  compact?: boolean;
}

function formatDateTimeShort(iso?: string): string {
  if (!iso) return 'Reciente';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function badgeForEvent(ev: ClinicalEvent): {
  label: string;
  colorClass: string;
  Icon: typeof FileText;
} {
  const tpl = mapEventToTemplateId(ev);
  if (ev.type === 'solicitud_laboratorio' || tpl === 'sol_lab') {
    return {
      label: 'Solicitud de Laboratorio',
      colorClass:
        'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
      Icon: FlaskConical,
    };
  }
  if (ev.type === 'solicitud_radiologia' || tpl === 'sol_imagen') {
    return {
      label: 'Solicitud de Imagenología',
      colorClass:
        'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300 dark:border-sky-800',
      Icon: Activity,
    };
  }
  if (ev.type === 'receta' || tpl === 'nota_receta') {
    return {
      label: 'Receta Médica',
      colorClass:
        'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-300 dark:border-purple-800',
      Icon: Pill,
    };
  }
  if (ev.type === 'nota_evolucion' || tpl === 'nota_evolucion') {
    return {
      label: 'Nota de Evolución',
      colorClass:
        'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300 dark:border-blue-800',
      Icon: FileText,
    };
  }
  if (ev.type === 'historia_clinica' || tpl === 'hc' || tpl === 'nota_hc') {
    return {
      label: 'Historia Clínica',
      colorClass:
        'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800',
      Icon: ClipboardList,
    };
  }
  return {
    label: ev.title || 'Documento Clínico',
    colorClass:
      'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700',
    Icon: FileText,
  };
}

export function PatientDocumentedRecordsPanel({
  patient,
  profile,
  onSavePatient,
  onOpenFormat,
  defaultExpanded = true,
  compact = false,
}: Props) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [filterType, setFilterType] = useState<'todos' | 'solicitudes' | 'notas'>('todos');
  const [softDeleteTarget, setSoftDeleteTarget] = useState<{
    title: string;
    event?: ClinicalEvent;
    directKind?: 'lab' | 'imaging';
  } | null>(null);
  const [softDeleteReason, setSoftDeleteReason] = useState<string>('Solicitud o registro cancelado por el médico');

  const isAdmin =
    profile?.role === 'director' || profile?.role === 'administradora';
  const canWrite =
    !profile?.role ||
    isAdmin ||
    profile?.role === 'medico' ||
    profile?.role === 'cirujano' ||
    profile?.role === 'especialista';

  const hasHc = useMemo(() => hasHistoriaClinicaInicial(patient), [patient]);
  const hcNota = useMemo(
    () =>
      parseNotaFromPatient(
        patient.historiaClinicaNom004,
        typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
      ),
    [patient.historiaClinicaNom004, patient.notaMedica],
  );

  const sortedEvents = useMemo(() => {
    const list = [...(patient.eventosClinicos ?? [])];
    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [patient.eventosClinicos]);

  const filteredEvents = useMemo(() => {
    if (filterType === 'todos') return sortedEvents;
    return sortedEvents.filter((ev) => {
      const tpl = mapEventToTemplateId(ev) || '';
      const isReq =
        ev.type === 'solicitud_laboratorio' ||
        ev.type === 'solicitud_radiologia' ||
        ev.type === 'consentimiento' ||
        tpl.startsWith('sol_');
      return filterType === 'solicitudes' ? isReq : !isReq;
    });
  }, [sortedEvents, filterType]);

  const totalDocsCount =
    sortedEvents.filter((e) => !e.deleted).length +
    (hasHc && !sortedEvents.some((e) => e.type === 'historia_clinica') ? 1 : 0);

  const handleTriggerOpenFormat = (
    formatId: string,
    initialValues?: Record<string, string>,
  ) => {
    if (initialValues) {
      try {
        localStorage.setItem(
          `mediswift_wip_formato_${patient.id}_${formatId}`,
          JSON.stringify(initialValues),
        );
      } catch {}
    }
    if (onOpenFormat) {
      onOpenFormat(formatId, initialValues);
      return;
    }
    window.dispatchEvent(
      new CustomEvent('mediswift:open-format', {
        detail: { patientId: patient.id, formatId, initialValues },
      }),
    );
  };

  const handleOpenSoftDeleteModal = (ev: ClinicalEvent) => {
    if (!onSavePatient) return;
    if (!isDeletableClinicalRequestEvent(ev) && !canDeleteDocument(ev.createdAt, false)) return;
    setSoftDeleteReason(
      isDeletableClinicalRequestEvent(ev)
        ? 'Solicitud cancelada por el médico'
        : 'Corrección dentro de ventana de 30 minutos',
    );
    setSoftDeleteTarget({ title: ev.title || 'Documento clínico', event: ev });
  };

  const handleOpenDirectSolicitudDelete = (kind: 'lab' | 'imaging') => {
    if (!onSavePatient) return;
    setSoftDeleteReason('Solicitud cancelada por el médico');
    setSoftDeleteTarget({
      title: kind === 'lab' ? 'Solicitud de Laboratorio' : 'Solicitud de Imagenología',
      directKind: kind,
    });
  };

  const handleConfirmSoftDelete = () => {
    const target = softDeleteTarget;
    if (!target || !onSavePatient) return;
    const patch = buildRequestSoftDeletePatch({
      patient,
      profile,
      event: target.event,
      directSolicitudKind: target.directKind,
      motivo: softDeleteReason,
    });
    onSavePatient(patch);
    setSoftDeleteTarget(null);
  };

  const handlePrintHcByModalidad = () => {
    if (hcNota.tipoModalidad === 'pediatrico') {
      printAcheSwiftHcPed(patient, hcNota, profile);
    } else if (hcNota.tipoModalidad === 'rn') {
      printAcheSwiftHcRn(patient, hcNota, profile);
    } else {
      printAcheSwiftHistoriaClinica(patient, hcNota, profile);
    }
  };

  return (
    <div className="print:hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
      {/* Cabecera colapsable / siempre visible */}
      <div className="px-4 py-3 bg-gradient-to-r from-slate-50 via-blue-50/50 to-slate-50 dark:from-slate-900 dark:via-slate-800/80 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-[#0B2F64] text-white flex items-center justify-center shrink-0 shadow-xs">
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                Lo Documentado en el Expediente (Notas y Solicitudes)
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#0B2F64] text-white">
                {totalDocsCount} registro{totalDocsCount === 1 ? '' : 's'}
              </span>
            </div>
            {!compact && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Vista rápida de notas médicas, solicitudes de imagenología, laboratorio y recetas registradas para este paciente.
              </p>
            )}
          </div>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400 ml-1" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 ml-1" />
          )}
        </button>

        {/* Botones de acción rápida para registrar nueva solicitud o nota */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => handleTriggerOpenFormat('sol_imagen')}
            className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>+ Solicitud Imagen</span>
          </button>
          <button
            type="button"
            onClick={() => handleTriggerOpenFormat('sol_lab')}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>+ Solicitud Lab / Paquetes</span>
          </button>
          <button
            type="button"
            onClick={() => handleTriggerOpenFormat('nota_evolucion')}
            className="px-2.5 py-1.5 rounded-xl bg-[#0B2F64] hover:bg-blue-900 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Nota Evolución</span>
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 space-y-3">
          {/* Resumen rápido de Solicitudes Activas en el perfil del paciente */}
          {(patient.solicitudes?.imaging || patient.solicitudes?.lab) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {patient.solicitudes?.imaging && (
                <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-black uppercase text-sky-900 dark:text-sky-300 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-sky-600" />
                        Estudios de Imagenología Solicitados
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTriggerOpenFormat('sol_imagen')}
                          className="text-[11px] font-bold text-sky-700 dark:text-sky-300 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" /> Editar / Imprimir
                        </button>
                        {canWrite && onSavePatient && (
                          <button
                            type="button"
                            onClick={() => handleOpenDirectSolicitudDelete('imaging')}
                            className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                            title="Eliminar solicitud de imagenología"
                          >
                            <Trash2 className="w-3 h-3" /> Eliminar
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-line font-medium">
                      {patient.solicitudes.imaging}
                    </p>
                    {patient.solicitudes.imagingNotas && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Nota: {patient.solicitudes.imagingNotas}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {patient.solicitudes?.lab && (
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-black uppercase text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                        <FlaskConical className="w-3.5 h-3.5 text-emerald-600" />
                        Estudios / Paquetes de Laboratorio Solicitados
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTriggerOpenFormat('sol_lab')}
                          className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" /> Editar / Imprimir
                        </button>
                        {canWrite && onSavePatient && (
                          <button
                            type="button"
                            onClick={() => handleOpenDirectSolicitudDelete('lab')}
                            className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                            title="Eliminar solicitud de laboratorio"
                          >
                            <Trash2 className="w-3 h-3" /> Eliminar
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-line font-medium">
                      {patient.solicitudes.lab}
                    </p>
                    {patient.solicitudes.labNotas && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Indicaciones: {patient.solicitudes.labNotas}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Filtros de categoría */}
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 dark:border-slate-800 pb-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'todos', label: 'Todos los registros' },
                  { id: 'solicitudes', label: 'Solicitudes (Imagen / Lab)' },
                  { id: 'notas', label: 'Notas y Recetas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    filterType === tab.id
                      ? 'bg-[#0B2F64] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400">
              Orden cronológico (más reciente primero)
            </span>
          </div>

          {/* Tarjeta fija de Historia Clínica Inicial cuando existe y aún no está duplicada como evento */}
          {hasHc && filterType !== 'solicitudes' && (
            <div className="p-3 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase border bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Historia Clínica Oficial
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatDateTimeShort(patient.notaMedicaUpdatedAt || patient.fechaIngreso)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-2">
                  {[
                    hcNota.motivoConsulta ? `Motivo: ${hcNota.motivoConsulta}` : '',
                    hcNota.diagnostico || patient.diagnostico
                      ? `Dx: ${hcNota.diagnostico || patient.diagnostico}`
                      : '',
                    hcNota.tratamientoPlan ? `Plan: ${hcNota.tratamientoPlan}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Historia clínica registrada en el expediente.'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleTriggerOpenFormat('hc')}
                  className="px-2.5 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-800 hover:bg-indigo-50 text-indigo-800 dark:text-indigo-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Abrir HC</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintHcByModalidad}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0B2F64] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir</span>
                </button>
              </div>
            </div>
          )}

          {/* Lista de eventos documentados (Solicitudes y Notas) */}
          {filteredEvents.length === 0 && (!hasHc || filterType === 'solicitudes') ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs">
              No hay documentos registrados en esta categoría todavía. Use los botones superiores para crear una Solicitud de Imagenología, Laboratorio o Nota de Evolución.
            </div>
          ) : (
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {filteredEvents.map((ev) => {
                const badge = badgeForEvent(ev);
                const BadgeIcon = badge.Icon;
                const summary = summarizeClinicalEventBody(ev);
                const tplId = mapEventToTemplateId(ev);
                const parsedVals = extractEventTemplateValues(ev);
                const locked = documentLockState(ev.createdAt) === 'locked';
                const canSoftDel =
                  canWrite &&
                  !ev.deleted &&
                  (isDeletableClinicalRequestEvent(ev) || canDeleteDocument(ev.createdAt, false));

                return (
                  <div
                    key={ev.id}
                    className={`p-3 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      ev.deleted
                        ? 'opacity-60 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                        : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80 hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border flex items-center gap-1 ${badge.colorClass}`}
                        >
                          <BadgeIcon className="w-3 h-3" />
                          <span>{ev.title || badge.label}</span>
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatDateTimeShort(ev.createdAt)}
                          {ev.createdBy ? ` · ${ev.createdBy}` : ''}
                        </span>
                        <span
                          className={`text-[10px] font-bold ${
                            locked
                              ? 'text-slate-400 dark:text-slate-500'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {locked ? (
                            <span className="inline-flex items-center gap-0.5">
                              <Lock className="w-2.5 h-2.5" /> Firmado
                            </span>
                          ) : (
                            formatGraceRemaining(ev.createdAt)
                          )}
                        </span>
                        {ev.deleted && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-black uppercase">
                            Eliminado (huella conservada)
                          </span>
                        )}
                      </div>

                      {summary && (
                        <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 font-medium">
                          {summary}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {tplId && !ev.deleted && (
                        <button
                          type="button"
                          onClick={() =>
                            handleTriggerOpenFormat(tplId, parsedVals || undefined)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          title="Abrir en el formato para revisar o editar"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Abrir</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          printOfficialByEventType(patient, ev.type, {
                            profile,
                            event: ev,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#0B2F64] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        title="Ver e imprimir formato oficial"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Ver / Imprimir</span>
                      </button>
                      {canSoftDel && onSavePatient && (
                        <button
                          type="button"
                          onClick={() => handleOpenSoftDeleteModal(ev)}
                          className="px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          title="Eliminar solicitud o documento creado (borrado lógico con huella en bitácora)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal in-app de borrado lógico (sin window.prompt / window.confirm nativos) */}
      {softDeleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSoftDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Anular documento clínico (borrado lógico)
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              «{softDeleteTarget.title}» quedará marcado como inactivo conservando trazabilidad completa en la bitácora del expediente.
            </p>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Motivo de anulación
              </label>
              <input
                type="text"
                value={softDeleteReason}
                onChange={(e) => setSoftDeleteReason(e.target.value)}
                autoFocus
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSoftDeleteTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmSoftDelete}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Confirmar anulación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
