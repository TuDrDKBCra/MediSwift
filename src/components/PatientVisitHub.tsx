import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useEffect, useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { ClinicalEvent } from '../types/clinical';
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
  groupEventsByEpisode,
  hasHistoriaClinicaInicial,
  makeClinicalEvent,
  appendClinicalEvent,
} from '../utils/clinicalEvents';
import { ClipboardList, FileText, Calendar, AlertTriangle, Printer } from '../constants/icons';
import type { UserProfile } from '../types/auth';
import { appendAudit, actorFromProfile } from '../utils/auditLog';
import { openClinicalPrint, printOfficialByEventType } from '../utils/clinicalPrint';
import { ClinicalDocRow } from './clinical/ClinicalDocRow';
import { FormatoEditorModal } from './clinical/FormatoEditorModal';
import { subscribeClinicalNotes, hardDeleteNote, softDeleteNoteInGrace, updateNoteInGrace } from '../services/clinicalNotesService';
import type { ClinicalNoteRecord } from '../types/clinicalNote';
import { canHardDeleteDocument } from '../utils/documentLock';
import { requestForceNewNote } from '../lib/forceNewNote';
import { useAuxiliaryRequests } from '../hooks/useAuxiliaryRequests';
import { ExternalResultModal } from './clinical/ExternalResultModal';
import { FlaskConical } from '../constants/icons';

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
  const [panel, setPanel] = useState<'actual' | 'historial' | 'acciones' | 'resultados'>('actual');
  const [docsExpanded, setDocsExpanded] = useState(false);
  const [altaMotivo, setAltaMotivo] = useState(patient.altaMotivo ?? 'alta_domicilio');
  const [showAltaMotivoSelector, setShowAltaMotivoSelector] = useState(false);
  const [showNom024Modal, setShowNom024Modal] = useState(false);
  const [notes, setNotes] = useState<ClinicalNoteRecord[]>([]);
  const [editing, setEditing] = useState<{ kind: 'event' | 'note'; id: string; title: string; body: string } | null>(
    null,
  );
  const isAdmin = profile?.role === 'administradora';
  const actor = actorFromProfile(profile);

  useEffect(() => subscribeClinicalNotes(patient.id, setNotes), [patient.id]);

  const missingHc = !hasHistoriaClinicaInicial(patient);
  const needsAlta = requiresAltaNote(patient);

  const { requests: labRequests } = useAuxiliaryRequests(patient.id);
  const [showExternalResultModal, setShowExternalResultModal] = useState(false);
  const completedLabs = useMemo(() => labRequests.filter(r => r.status === 'completado'), [labRequests]);
  const hasAltaEvent = (patient.eventosClinicos ?? []).some((e) => e.type === 'nota_alta');

  const visitEvents = useMemo(() => currentVisitEvents(patient), [patient]);
  const byEpisode = useMemo(
    () => groupEventsByEpisode(patient),
    [patient],
  );

  const registerAction = (type: ClinicalEventType, extra?: { body?: string; altaMotivo?: string }) => {
    if (readOnly || !canWrite) return;
    const event = makeClinicalEvent({
      type,
      createdBy: actorName,
      body: extra?.body,
      altaMotivo: extra?.altaMotivo as never,
    });
    
    // === MediSwift Digital Orders Integration ===
    if (type === 'solicitud_laboratorio' || type === 'solicitud_radiologia') {
      const reqId = crypto.randomUUID();
      setDoc(doc(db, 'auxiliary_requests', reqId), {
        patientId: patient.id,
        patientNombre: patient.nombreCompleto || patient.nombre,
        type: type === 'solicitud_laboratorio' ? 'laboratorio' : 'imagenologia',
        studies: [extra?.body || 'Estudios generales'],
        priority: 'rutina',
        status: 'pendiente',
        requestedBy: actorName,
        requestedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
        notes: extra?.body || '',
      }).catch(e => console.error('Error creating digital order:', e));
    }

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
    printOfficialByEventType(patient, type, { profile, event, body: extra?.body });
  };

  const visibleEvents = (list: ClinicalEvent[]) =>
    list.filter((e) => !e.deleted || isAdmin);

  const previewEvent = (e: ClinicalEvent) => {
    printOfficialByEventType(patient, e.type, { profile, event: e, body: e.body });
  };

  const previewNote = (n: ClinicalNoteRecord) => {
    openClinicalPrint(patient, {
      title: n.title,
      body: n.body || 'Sin contenido.',
      createdAt: n.createdAt,
      author: n.autorNombre,
      authorCedula: n.autorCedula,
      addenda: n.addenda,
      revisions: n.revisions?.map((r) => ({ at: r.at, actorNombre: r.autorNombre, detalle: r.detalle })),
      lockedLabel: n.deleted ? 'Documento marcado como eliminado (huella conservada).' : undefined,
    });
  };

  const saveEventPatch = (next: ClinicalEvent[]) => {
    onSave({
      id: patient.id,
      eventosClinicos: next,
      bitacora: appendAudit(patient, {
        ...actor,
        action: 'edicion',
        detalle: 'Cambio en documento clínico (ventana de 30 minutos)',
      }),
    });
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
          <button
            type="button"
            onClick={() => {
              requestForceNewNote(patient.id);
              onOpenTab('nota');
            }}
            className="his-btn-primary text-xs min-h-[44px] px-3 inline-flex items-center gap-1.5"
            disabled={readOnly || !canWrite}
          >
            <FileText className="w-3.5 h-3.5" />
            Nueva nota
          </button>

        </div>
      )}

      {needsAlta && !hasAltaEvent && patient.estado === 'Hospitalizado' && (
        <div className="px-4 py-2 bg-red-600/15 text-red-800 dark:text-red-200 text-xs font-semibold border-b border-red-300">
          Paciente hospitalizado: para marcar Alta se requiere nota de alta con motivo (no aplica a ambulatorios).
        </div>
      )}

      <div className="flex border-b overflow-x-auto" role="tablist" aria-label="Perfil de solicitudes y notas">
        {(
          [
            ['actual', 'Atención actual', ClipboardList],
            ['acciones', 'Solicitudes / notas', FileText],
            ['resultados', 'Laboratorio e Imagen', FlaskConical],
            ['historial', 'Historial digital', Calendar],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`visit-tab-${id}`}
            aria-selected={panel === id}
            aria-controls={`visit-panel-${id}`}
            tabIndex={panel === id ? 0 : -1}
            onClick={() => setPanel(id)}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wide min-h-[48px] border-b-2 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-mdc-teal ${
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
          <div className="space-y-3" role="tabpanel" id="visit-panel-actual" aria-labelledby="visit-tab-actual">
            <div className="grid grid-cols-2 gap-3 mb-4">
              <button
                type="button"
                onClick={() => {
                  requestForceNewNote(patient.id);
                  onOpenTab('nota');
                }}
                disabled={readOnly || !canWrite}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 font-black transition-all hover:-translate-y-0.5 hover:shadow-md disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none ${theme.panelAlt} border-mdc-blue/30 text-mdc-blue hover:bg-blue-50 dark:hover:bg-mdc-blue/10`}
              >
                + NUEVA NOTA
              </button>
              <button
                type="button"
                onClick={() => setShowNom024Modal(true)}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 font-black transition-all hover:-translate-y-0.5 hover:shadow-md ${theme.panelAlt} border-amber-500/30 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10`}
              >
                + NUEVA SOLICITUD / FORMATO
              </button>
            </div>
            <p className={`text-sm ${theme.muted}`}>
              Resumen de lo solicitado en esta visita (desde el ingreso).
            </p>
            {visitEvents.filter((e) => !e.deleted || isAdmin).length === 0 &&
            notes.filter((n) => !n.deleted || isAdmin).length === 0 ? (
              <p className={`text-sm ${theme.muted}`}>Aún no hay documentos en esta atención. Use Nueva nota o Nueva solicitud.</p>
            ) : (
              <>
              {!docsExpanded && (
                <button
                  type="button"
                  onClick={() => setDocsExpanded(true)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-sm font-semibold min-h-[44px] ${theme.border} ${theme.panelAlt}`}
                  aria-expanded="false"
                >
                  {visitEvents.filter((e) => !e.deleted || isAdmin).length + notes.filter((n) => !n.deleted || isAdmin).length} documentos en esta visita — ver lista
                </button>
              )}
              <ul className={`space-y-2 ${docsExpanded ? '' : 'hidden'}`} aria-label="Documentos de esta visita">
                {visibleEvents(visitEvents).map((e) => (
                  <ClinicalDocRow
                    key={e.id}
                    theme={theme}
                    title={e.title}
                    subtitle={`${CLINICAL_EVENT_LABELS[e.type]}${e.altaMotivo ? ` · ${altaMotivoLabel(e.altaMotivo)}` : ''} · ${new Date(e.createdAt).toLocaleString('es-MX')}`}
                    createdAt={e.createdAt}
                    isAdmin={isAdmin}
                    canWrite={canWrite && !readOnly}
                    deleted={e.deleted}
                    onView={() => previewEvent(e)}
                    onEdit={() => setEditing({ kind: 'event', id: e.id, title: e.title, body: e.body || '' })}
                    onDelete={() => {
                      if (!confirm('¿Eliminar este documento? Quedará huella en la bitácora (30 min).')) return;
                      saveEventPatch(
                        (patient.eventosClinicos ?? []).map((x) =>
                          x.id === e.id
                            ? {
                                ...x,
                                deleted: true,
                                deletedAt: new Date().toISOString(),
                                deletedBy: actor.actorNombre,
                                revisions: [
                                  ...(x.revisions || []),
                                  {
                                    at: new Date().toISOString(),
                                    actorNombre: actor.actorNombre,
                                    detalle: 'Eliminación con huella (30 min)',
                                  },
                                ],
                              }
                            : x,
                        ),
                      );
                    }}
                    onHardDelete={() => {
                      if (!canHardDeleteDocument(!!isAdmin)) return;
                      if (!confirm('¿Eliminar por completo? Solo administrador. No se puede deshacer.')) return;
                      saveEventPatch((patient.eventosClinicos ?? []).filter((x) => x.id !== e.id));
                    }}
                  />
                ))}
                {notes
                  .filter((n) => !n.deleted || isAdmin)
                  .map((n) => (
                    <ClinicalDocRow
                      key={n.id}
                      theme={theme}
                      title={n.title}
                      subtitle={`${n.kind} · ${n.autorNombre} · ${new Date(n.createdAt).toLocaleString('es-MX')}`}
                      createdAt={n.createdAt}
                      isAdmin={isAdmin}
                      canWrite={canWrite && !readOnly}
                      deleted={n.deleted}
                      onView={() => previewNote(n)}
                      onEdit={() => setEditing({ kind: 'note', id: n.id, title: n.title, body: n.body })}
                      onDelete={() => {
                        if (!confirm('¿Eliminar este documento? Quedará huella (30 min).')) return;
                        void softDeleteNoteInGrace({
                          patientId: patient.id,
                          noteId: n.id,
                          autorNombre: actor.actorNombre,
                          autorUid: actor.actorUid,
                        });
                      }}
                      onHardDelete={() => {
                        if (!confirm('¿Eliminar por completo? Solo administrador.')) return;
                        void hardDeleteNote(patient.id, n.id);
                      }}
                    />
                  ))}
              </ul>
              {docsExpanded && (
                <button
                  type="button"
                  onClick={() => setDocsExpanded(false)}
                  className={`text-xs font-semibold ${theme.muted}`}
                >
                  Ocultar lista
                </button>
              )}
              </>
            )}
          </div>
        )}

        {panel === 'acciones' && (
          <div className="space-y-3" role="tabpanel" id="visit-panel-acciones" aria-labelledby="visit-tab-acciones">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`text-sm ${theme.muted}`}>
                Elija un documento: se registra en el expediente y se abre su formato oficial de impresión.
              </p>
              <button
                type="button"
                onClick={() => setShowNom024Modal(true)}
                className="his-btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Más formatos
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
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
                      className={`text-left px-3 py-2 rounded-lg border transition min-h-[44px] flex items-center justify-between ${theme.border} ${theme.panelAlt} hover:border-mdc-teal disabled:opacity-50 ${
                        isNotaAlta && showAltaMotivoSelector
                          ? 'border-mdc-teal ring-1 ring-mdc-teal/30 bg-teal-50/10'
                          : ''
                      }`}
                    >
                      <div className="flex items-baseline gap-2 overflow-hidden flex-1 mr-2">
                        <span className={`block text-sm font-bold truncate ${theme.text}`}>{a.label}</span>
                        <span className={`block text-[11px] truncate ${theme.muted}`}>{a.description}</span>
                      </div>
                      {isNotaAlta && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
                          {showAltaMotivoSelector ? '▲ Ocultar' : '▼ Motivo'}
                        </span>
                      )}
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

        
        {panel === 'resultados' && (
          <div className="space-y-4" role="tabpanel" id="visit-panel-resultados" aria-labelledby="visit-tab-resultados">
            <div className="flex items-center justify-between mb-4">
              <p className={`text-sm ${theme.muted}`}>
                Resultados de estudios de laboratorio e imagenología.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowExternalResultModal(true);
                }}
                className="his-btn-secondary text-xs"
              >
                + Subir Externo
              </button>
            </div>
            {completedLabs.length === 0 ? (
              <p className={`text-sm ${theme.muted}`}>No hay resultados disponibles para este paciente.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {completedLabs.map(req => (
                  <div key={req.id} className={`p-4 rounded-xl border ${theme.panelAlt} border-mdc-blue/20`}>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold uppercase text-mdc-teal bg-teal-50 dark:bg-teal-900/30 px-2 py-0.5 rounded-full">
                        {req.type === 'laboratorio' ? 'Laboratorio' : 'Imagen'}
                      </span>
                      <span className={`text-[10px] ${theme.muted}`}>
                        {new Date(req.completedAt || new Date()).toLocaleDateString('es-MX')}
                      </span>
                    </div>
                    <h4 className={`font-bold text-sm mb-1 ${theme.text}`}>{req.studies.join(', ')}</h4>
                    <p className={`text-xs mb-3 line-clamp-2 ${theme.muted}`}>{req.resultsText}</p>
                    <div className="flex gap-3 mt-auto flex-wrap">
                      <button 
                        type="button"
                        onClick={() => {
                          const w = window.open('', '_blank');
                          w?.document.write(`
                            <html><head><title>Resultados: ${req.patientNombre}</title><style>body{font-family:sans-serif;padding:2rem;max-width:800px;margin:auto;} pre{white-space:pre-wrap;font-family:inherit;background:#f8f9fa;padding:1rem;border-radius:8px;}</style></head>
                            <body>
                              <h2>Reporte de Resultados - ${req.type === 'laboratorio' ? 'Laboratorio Clínico' : 'Imagenología'}</h2>
                              <p><strong>Paciente:</strong> ${req.patientNombre}</p>
                              <p><strong>Estudios:</strong> ${req.studies.join(', ')}</p>
                              <p><strong>Fecha de reporte:</strong> ${new Date(req.completedAt || new Date()).toLocaleString('es-MX')}</p>
                              <p><strong>Reportado por:</strong> ${req.completedBy}</p>
                              <hr/>
                              <pre>${req.resultsText}</pre>
                            </body></html>
                          `);
                        }}
                        className="text-xs text-mdc-blue font-bold hover:underline flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Ver reporte
                      </button>
                      {req.resultAttachments?.map((att, i) => (
                        <a 
                          key={i} 
                          href={att.url} 
                          target="_blank" 
                          rel="noreferrer"
                          className="text-xs text-mdc-teal font-bold hover:underline flex items-center gap-1"
                        >
                          Adjunto ${i+1}
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {panel === 'historial' && (
          <div className="space-y-4" role="tabpanel" id="visit-panel-historial" aria-labelledby="visit-tab-historial">
            <p className={`text-sm ${theme.muted}`}>
              Historial digital estructurado por episodios de atención (Hospitalizaciones y Notas de Consulta).
            </p>
            {byEpisode.length === 0 ? (
              <p className={`text-sm ${theme.muted}`}>Sin historial clínico registrado aún.</p>
            ) : (
              byEpisode.map((ep) => (
                <div key={ep.id} className={`p-4 rounded-xl border ${ep.type === 'ingreso' ? 'bg-blue-50/30 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800' : `${theme.border} ${theme.panelAlt}`}`}>
                  <div className="mb-4">
                    <h4 className={`text-sm font-bold uppercase flex items-center gap-2 ${ep.type === 'ingreso' ? 'text-mdc-blue dark:text-blue-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      {ep.type === 'ingreso' ? <ClipboardList className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
                      {ep.title}
                    </h4>
                    <p className={`text-xs mt-1 font-semibold ${theme.muted}`}>
                      {ep.type === 'ingreso' ? (
                        <>
                          {new Date(ep.startDate).toLocaleDateString('es-MX')}
                          {ep.endDate ? ` → ${new Date(ep.endDate).toLocaleDateString('es-MX')}` : ' (Actual)'}
                          {ep.altaMotivo && ` · ${altaMotivoLabel(ep.altaMotivo as any)}`}
                        </>
                      ) : (
                        new Date(`${ep.startDate}T12:00:00`).toLocaleDateString('es-MX', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })
                      )}
                    </p>
                  </div>
                  
                  {ep.items.length === 0 ? (
                    <p className={`text-xs italic ${theme.muted}`}>Sin documentos en este episodio.</p>
                  ) : (
                    <ul className="space-y-2 border-l-2 border-mdc-teal/40 pl-3">
                      {visibleEvents(ep.items).map((e) => (
                        <ClinicalDocRow
                          key={e.id}
                          theme={theme}
                          title={e.title}
                          subtitle={`${new Date(e.createdAt).toLocaleTimeString('es-MX', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}${e.createdBy ? ` · ${e.createdBy}` : ''}${e.altaMotivo ? ` · ${altaMotivoLabel(e.altaMotivo)}` : ''}`}
                          createdAt={e.createdAt}
                          isAdmin={isAdmin}
                          canWrite={canWrite && !readOnly}
                          deleted={e.deleted}
                          onView={() => previewEvent(e)}
                          onEdit={() => setEditing({ kind: 'event', id: e.id, title: e.title, body: e.body || '' })}
                        onDelete={() => {
                          if (!confirm('¿Eliminar este documento? Quedará huella (30 min).')) return;
                          saveEventPatch(
                            (patient.eventosClinicos ?? []).map((x) =>
                              x.id === e.id
                                ? {
                                    ...x,
                                    deleted: true,
                                    deletedAt: new Date().toISOString(),
                                    deletedBy: actor.actorNombre,
                                    revisions: [
                                      ...(x.revisions || []),
                                      {
                                        at: new Date().toISOString(),
                                        actorNombre: actor.actorNombre,
                                        detalle: 'Eliminación con huella (30 min)',
                                      },
                                    ],
                                  }
                                : x,
                            ),
                          );
                        }}
                        onHardDelete={() => {
                          if (!confirm('¿Eliminar por completo? Solo administrador.')) return;
                          saveEventPatch((patient.eventosClinicos ?? []).filter((x) => x.id !== e.id));
                        }}
                      />
                    ))}
                  </ul>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className={`w-full max-w-lg rounded-2xl border p-4 shadow-xl ${theme.panel}`}>
            <h3 className={`text-sm font-black ${theme.text}`}>Editar documento (30 min)</h3>
            <p className={`text-[11px] mb-2 ${theme.muted}`}>Quedará huella en la bitácora. Tras 30 minutos no se podrá editar.</p>
            <input
              className={`w-full min-h-[40px] rounded-lg border px-3 mb-2 ${theme.input}`}
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
            />
            <textarea
              className={`w-full min-h-[160px] rounded-lg border px-3 py-2 ${theme.input}`}
              value={editing.body}
              onChange={(e) => setEditing({ ...editing, body: e.target.value })}
            />
            <div className="flex justify-end gap-2 mt-3">
              <button type="button" className="his-btn-secondary text-xs" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="his-btn-primary text-xs"
                onClick={() => {
                  if (editing.kind === 'event') {
                    saveEventPatch(
                      (patient.eventosClinicos ?? []).map((x) =>
                        x.id === editing.id
                          ? {
                              ...x,
                              title: editing.title,
                              body: editing.body,
                              revisions: [
                                ...(x.revisions || []),
                                {
                                  at: new Date().toISOString(),
                                  actorNombre: actor.actorNombre,
                                  detalle: 'Edición del contenido (30 min)',
                                },
                              ],
                            }
                          : x,
                      ),
                    );
                  } else {
                    void updateNoteInGrace({
                      patientId: patient.id,
                      noteId: editing.id,
                      body: editing.body,
                      title: editing.title,
                      autorNombre: actor.actorNombre,
                      autorCedula: actor.actorCedula,
                      autorUid: actor.actorUid,
                    });
                  }
                  setEditing(null);
                }}
              >
                Guardar con huella
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal oficial de los 14 formatos clínicos de AcheSwift */}
      <FormatoEditorModal
        isOpen={showNom024Modal}
        onClose={() => setShowNom024Modal(false)}
        patient={patient}
        theme={theme}
        profile={profile}
        onSavePatient={onSave}
      />
    </div>
  );
}


