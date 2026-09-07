import { useCallback, useEffect, useRef, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import {
  FileText,
  Download,
  Printer,
  Menu,
  CheckCircle,
  AlertTriangle,
  User,
  Lock,
  ExternalLink,
} from '../constants/icons';
import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';
import { ResumenClinicoModal } from './ResumenClinicoModal';
import { parseNotaFromPatient, compileNotaMedicaText } from '../types/nom004';
import type { ClinicalNoteRecord } from '../types/clinicalNote';
import {
  appendNoteAddendum,
  closeClinicalNote,
  createClosedNote,
  hardDeleteNote,
  kindFromDocTipo,
  softDeleteNoteInGrace,
  subscribeClinicalNotes,
  updateNoteInGrace,
  upsertDraftNote,
} from '../services/clinicalNotesService';
import { openPrintableClinicalPopup } from '../utils/printDocumentPopup';
import { openClinicalPrintWindow, type ClinicalPrintSection } from '../utils/clinicalPrintViewer';
import { ClinicalDocRow } from './clinical/ClinicalDocRow';
import { ClinicalPdfEngine } from '../utils/clinicalPdfEngine';
import { mediSwiftToAcheSwiftFormData, acheSwiftToMediSwiftPatient } from '../utils/acheSwiftAdapter';
import { AcheSwiftSyncService, type AcheSwiftSyncMessage } from '../services/acheSwiftSyncService';
import {
  appendAudit,
  actorFromProfile,
  auditActionLabel,
  formatAuditWhen,
} from '../utils/auditLog';
import { syncPatientFinanzas } from '../services/billingEngine';
import { Cie9Selector } from './clinical/Cie9Selector';
import type { Cie9Item } from '../services/cie9Service';


interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
  initialDocTipo?: string;
}

const DOC_TIPOS = [
  { id: 'hc', label: 'Historia clínica' },
  { id: 'hc_ped', label: 'Pediátrica' },
  { id: 'hc_rn', label: 'Recién nacido' },
  { id: 'evol', label: 'Evolución (SOAP)' },
  { id: 'interconsulta', label: 'Interconsulta' },
  { id: 'urgencias', label: 'Ingreso / Urgencias' },
  { id: 'qx', label: 'Nota Quirúrgica' },
  { id: 'egreso', label: 'Egreso / Alta' },
] as const;

function seedPayload(patient: Patient, profile?: UserProfile | null) {
  const payload = {
    ...mediSwiftToAcheSwiftFormData(patient),
    medicoTratante: profile?.nombre || '',
    cedulaTratante: profile?.cedulaProfesional || '',
  };
  try {
    const json = JSON.stringify(payload);
    sessionStorage.setItem('ache_swift_patient_payload', json);
    localStorage.setItem('ache_swift_patient_payload', json);
    sessionStorage.setItem('hc_staff_authenticated', 'true');
    localStorage.setItem('hc_staff_authenticated', 'true');
  } catch {
    /* ignore quota */
  }
  return payload;
}

function postToPaper(win: Window | null, msg: Record<string, unknown>) {
  try {
    win?.postMessage(msg, '*');
  } catch {
    /* iframe not ready */
  }
}

/**
 * Historia clínica embebida: hoja AcheSwift dentro del expediente, sin ventana aparte.
 */
export const NotaMedicaTab = ({ patient, onSave, theme, readOnly, profile, initialDocTipo = 'hc' }: Props) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    AcheSwiftSyncService.setEmbedPatientId(patient.id);
    return () => AcheSwiftSyncService.setEmbedPatientId(null);
  }, [patient.id]);
  const [docTipo, setDocTipo] = useState<string>(initialDocTipo || 'hc');
  const [confirmNew, setConfirmNew] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [iframeError, setIframeError] = useState(false);
  const [iframeGen, setIframeGen] = useState(0);
  const [showResumenModal, setShowResumenModal] = useState(false);
  const [showBitacora, setShowBitacora] = useState(false);
  const [showCie9Panel, setShowCie9Panel] = useState(false);
  const [notes, setNotes] = useState<ClinicalNoteRecord[]>([]);
  const [noteBusy, setNoteBusy] = useState(false);
  const [editNote, setEditNote] = useState<ClinicalNoteRecord | null>(null);
  const isAdmin = profile?.role === 'administradora';

  const handleCie9Change = (newItems: Cie9Item[]) => {
    if (readOnly) return;
    onSave({
      id: patient.id,
      procedimientosCie9: newItems,
    });
  };

  const paperSrc = `/ache-swift/index.html?embed=1&folio=${encodeURIComponent(patient.id || '')}&nombre=${encodeURIComponent(patient.nombre || '')}&tipo=${encodeURIComponent(docTipo)}&doc=${encodeURIComponent(docTipo)}`;

  useEffect(() => {
    return subscribeClinicalNotes(patient.id, setNotes);
  }, [patient.id]);

  const kind = kindFromDocTipo(docTipo);
  const draftNote = notes.find((n) => n.status === 'borrador' && n.kind === kind);
  const closedNotes = notes.filter((n) => n.status === 'cerrada' && n.kind === kind);
  const latestClosed = closedNotes[0];
  const notesRef = useRef(notes);
  notesRef.current = notes;



  useEffect(() => {
    seedPayload(patient, profile);
  }, [patient.id, profile?.nombre]);

  useEffect(() => {
    if (initialDocTipo) setDocTipo(initialDocTipo);
  }, [initialDocTipo, patient.id]);

  useEffect(() => {
    const key = `ms_hc_view_${patient.id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      return;
    }
    const bitacora = appendAudit(patient, {
      ...actorFromProfile(profile),
      action: 'consulta',
      detalle: 'Abrió la historia clínica',
    });
    void Promise.resolve(onSave({ id: patient.id, bitacora })).catch(() => {
      /* bitácora de consulta no debe tumbar la hoja */
    });
  }, [patient.id]);

  const pushPatientIntoPaper = useCallback(() => {
    const payload = seedPayload(patient, profile);
    postToPaper(iframeRef.current?.contentWindow ?? null, {
      type: 'MEDISWIFT_PATIENT_UPDATED',
      patientId: patient.id,
      payload,
    });
  }, [patient, profile]);

  useEffect(() => {
    let idleTimer: number | undefined;
    const unsub = AcheSwiftSyncService.subscribe((msg: AcheSwiftSyncMessage) => {
      if (readOnly) return;
      if (msg.type !== 'ACHE_SWIFT_DATA_SAVED' || !msg.payload) return;
      const targetId = String(msg.patientId || '').trim();
      if (targetId && targetId !== patient.id) return;
      setSaveState('saving');
      try {
        const converted = acheSwiftToMediSwiftPatient(msg.payload, patient);
        converted.id = patient.id;
        const at = new Date().toISOString();
        const actor = actorFromProfile(profile);
        converted.notaFirma = {
          nombre: actor.actorNombre,
          cedula: actor.actorCedula,
          at,
          uid: actor.actorUid,
        };
        if (converted.acheSwift?.data) {
          converted.acheSwift.data.medico_nombre = actor.actorNombre;
          converted.acheSwift.data.medico_cedula = actor.actorCedula || '';
        }
        converted.bitacora = appendAudit(patient, {
          ...actor,
          action: 'nota',
          detalle: `Guardó nota clínica (${docTipo})`,
        });
        converted.historiaClinicaCompleta = true;
        const snapshot = compileNotaMedicaText(
          parseNotaFromPatient(
            converted.historiaClinicaNom004,
            typeof converted.notaMedica === 'string' ? converted.notaMedica : '',
          ),
        );
        const liveNotes = notesRef.current;
        const liveKind = kindFromDocTipo(docTipo);
        const liveDraft = liveNotes.find((n) => n.status === 'borrador' && n.kind === liveKind);
        const liveClosed = liveNotes.find((n) => n.status === 'cerrada' && n.kind === liveKind);
        const persistLegal = async () => {
          if (liveDraft) {
            await upsertDraftNote({
              patientId: patient.id,
              existingDraftId: liveDraft.id,
              kind: liveKind,
              title: DOC_TIPOS.find((t) => t.id === docTipo)?.label || 'Nota clínica',
              body: snapshot || liveDraft.body,
              autorNombre: actor.actorNombre,
              autorCedula: actor.actorCedula,
              autorUid: actor.actorUid,
            });
            converted.notaCerrada = false;
            return;
          }
          if (liveClosed) {
            await appendNoteAddendum({
              patientId: patient.id,
              noteId: liveClosed.id,
              autorNombre: actor.actorNombre,
              autorCedula: actor.actorCedula,
              autorUid: actor.actorUid,
              texto: snapshot || 'Addendum de nota cerrada',
            });
            converted.notaCerrada = true;
            converted.bitacora = appendAudit(patient, {
              ...actor,
              action: 'nota',
              detalle: `Addendum a nota cerrada (${docTipo})`,
            });
            return;
          }
          await upsertDraftNote({
            patientId: patient.id,
            kind: liveKind,
            title: DOC_TIPOS.find((t) => t.id === docTipo)?.label || 'Nota clínica',
            body: snapshot,
            autorNombre: actor.actorNombre,
            autorCedula: actor.actorCedula,
            autorUid: actor.actorUid,
          });
          converted.notaCerrada = false;
        };
        void persistLegal()
          .then(() => Promise.resolve(onSave({ ...converted, id: patient.id })))
          .then(() => {
            setSaveState('saved');
            idleTimer = window.setTimeout(() => setSaveState('idle'), 2500);
          })
          .catch(() => setSaveState('error'));
      } catch {
        setSaveState('error');
      }
    });
    return () => {
      unsub();
      if (idleTimer) window.clearTimeout(idleTimer);
    };
  }, [patient, onSave, profile, docTipo, readOnly]);

  const handleTipoChange = (value: string) => {
    setDocTipo(value);
    postToPaper(iframeRef.current?.contentWindow ?? null, {
      type: 'ACHE_SWIFT_SET_DOC_TIPO',
      value,
    });
  };

  const handleConfirmNew = () => {
    setConfirmNew(false);
    const actor = actorFromProfile(profile);
    const snapshot = compileNotaMedicaText(
      parseNotaFromPatient(
        patient.historiaClinicaNom004,
        typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
      ),
    );
    void (async () => {
      if (draftNote) {
        await closeClinicalNote({
          patientId: patient.id,
          noteId: draftNote.id,
          body: snapshot || draftNote.body,
          autorNombre: actor.actorNombre,
          autorCedula: actor.actorCedula,
          autorUid: actor.actorUid,
        });
      } else if (snapshot.trim()) {
        await createClosedNote({
          patientId: patient.id,
          kind,
          title: DOC_TIPOS.find((t) => t.id === docTipo)?.label || 'Nota clínica',
          body: snapshot,
          autorNombre: actor.actorNombre,
          autorCedula: actor.actorCedula,
          autorUid: actor.actorUid,
        });
      }
      onSave({
        id: patient.id,
        notaCerrada: false,
        bitacora: appendAudit(patient, {
          ...actor,
          action: 'nota',
          detalle: 'Cerró la nota previa e inició una nueva (5.10)',
        }),
      });
      postToPaper(iframeRef.current?.contentWindow ?? null, { type: 'ACHE_SWIFT_NEW_DOC' });
    })().catch(() => setSaveState('error'));
  };

  const handleCloseAndSign = () => {
    if (readOnly || noteBusy) return;
    const actor = actorFromProfile(profile);
    const snapshot = compileNotaMedicaText(
      parseNotaFromPatient(
        patient.historiaClinicaNom004,
        typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
      ),
    );
    setNoteBusy(true);
    void (async () => {
      if (draftNote) {
        await closeClinicalNote({
          patientId: patient.id,
          noteId: draftNote.id,
          body: snapshot || draftNote.body,
          autorNombre: actor.actorNombre,
          autorCedula: actor.actorCedula,
          autorUid: actor.actorUid,
        });
      } else {
        await createClosedNote({
          patientId: patient.id,
          kind,
          title: DOC_TIPOS.find((t) => t.id === docTipo)?.label || 'Nota clínica',
          body: snapshot,
          autorNombre: actor.actorNombre,
          autorCedula: actor.actorCedula,
          autorUid: actor.actorUid,
        });
      }
      const withSigned: Patient = {
        ...patient,
        notaCerrada: true,
        historiaClinicaCompleta: true,
      };
      const synced = syncPatientFinanzas(withSigned);

      onSave({
        id: patient.id,
        notaCerrada: true,
        notaFirma: {
          nombre: actor.actorNombre,
          cedula: actor.actorCedula,
          at: new Date().toISOString(),
          uid: actor.actorUid,
        },
        historiaClinicaCompleta: true,
        finanzas: synced.finanzas,
        bitacora: appendAudit(patient, {
          ...actor,
          action: 'nota',
          detalle: 'Cerró y firmó la nota clínica',
        }),
      });
    })()
      .catch(() => setSaveState('error'))
      .finally(() => setNoteBusy(false));
  };

  const handleOpenInNewWindow = () => {
    const parsed = parseNotaFromPatient(
      patient.historiaClinicaNom004,
      typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
    );
    const sv = patient.signosVitales;
    const actor = actorFromProfile(profile);

    const docTypeLabel = DOC_TIPOS.find((t) => t.id === docTipo)?.label || 'Historia Clínica';

    const sections: ClinicalPrintSection[] = [
      {
        title: '1. SIGNOS VITALES Y SOMATOMETRÍA',
        items: [
          { label: 'T/A', value: sv?.ta ? `${sv.ta} mmHg` : undefined },
          { label: 'FC', value: sv?.fc ? `${sv.fc} lpm` : undefined },
          { label: 'FR', value: sv?.fr ? `${sv.fr} rpm` : undefined },
          { label: 'Temp', value: sv?.temp ? `${sv.temp} °C` : undefined },
          { label: 'SatO2', value: sv?.satO2 ? `${sv.satO2} %` : undefined },
          { label: 'Glucosa', value: sv?.glucosa ? `${sv.glucosa} mg/dL` : undefined },
          { label: 'Peso', value: parsed.somatometria?.peso ? `${parsed.somatometria.peso} kg` : undefined },
          { label: 'Talla', value: parsed.somatometria?.talla ? `${parsed.somatometria.talla} cm` : undefined },
          { label: 'IMC', value: parsed.somatometria?.imc ? `${parsed.somatometria.imc} kg/m²` : undefined },
        ],
      },
    ];

    if (parsed.motivoConsulta) sections.push({ title: '2. MOTIVO DE CONSULTA', content: String(parsed.motivoConsulta) });
    if (parsed.padecimientoActual) sections.push({ title: '3. PADECIMIENTO ACTUAL', content: String(parsed.padecimientoActual) });
    if (parsed.antecedentesHeredofamiliares) sections.push({ title: '4. ANTECEDENTES HEREDO-FAMILIARES', content: String(parsed.antecedentesHeredofamiliares) });
    if (parsed.antecedentesPersonalesNoPatologicos) sections.push({ title: '5. ANTECEDENTES PERSONALES NO PATOLÓGICOS', content: String(parsed.antecedentesPersonalesNoPatologicos) });
    if (parsed.antecedentesPersonalesPatologicos) sections.push({ title: '6. ANTECEDENTES PERSONALES PATOLÓGICOS', content: String(parsed.antecedentesPersonalesPatologicos) });
    if (parsed.antecedentesGinecoObstetricos) sections.push({ title: '7. ANTECEDENTES GINECO-OBSTÉTRICOS', content: String(parsed.antecedentesGinecoObstetricos) });
    if (parsed.interrogatorioAparatosSistemas) sections.push({ title: '8. INTERROGATORIO POR APARATOS Y SISTEMAS', content: String(parsed.interrogatorioAparatosSistemas) });
    if (parsed.exploracionFisica) sections.push({ title: '9. EXPLORACIÓN FÍSICA SEGMENTARIA', content: String(parsed.exploracionFisica) });
    if (parsed.estudiosAuxiliares) sections.push({ title: '10. RESULTADOS DE ESTUDIOS AUXILIARES DE DIAGNÓSTICO', content: String(parsed.estudiosAuxiliares) });

    sections.push({
      title: '11. DIAGNÓSTICO(S) CLÍNICO(S) Y PRONÓSTICO',
      items: [
        { label: 'Diagnóstico Principal', value: parsed.diagnostico ? String(parsed.diagnostico) : patient.diagnostico ? String(patient.diagnostico) : 'Por determinar' },
        { label: 'Código CIE-10', value: parsed.codigoCie10 ? String(parsed.codigoCie10) : '—' },
        { label: 'Pronóstico', value: parsed.pronostico ? String(parsed.pronostico) : 'Reservado a evolución' },
      ],
    });

    if (parsed.tratamientoPlan) sections.push({ title: '12. PLAN DE TRATAMIENTO E INDICACIONES MÉDICAS', content: String(parsed.tratamientoPlan) });

    openClinicalPrintWindow({
      documentTitle:
        docTipo === 'evol'
          ? 'NOTA DE EVOLUCIÓN CLÍNICA (SOAP)'
          : docTipo === 'interconsulta'
          ? 'SOLICITUD Y NOTA DE INTERCONSULTA MÉDICA'
          : docTipo === 'hc_ped'
          ? 'HISTORIA CLÍNICA PEDIÁTRICA'
          : docTipo === 'hc_rn'
          ? 'HISTORIA CLÍNICA DE RECIÉN NACIDO'
          : docTipo === 'urgencias'
          ? 'NOTA DE INGRESO Y URGENCIAS'
          : docTipo === 'qx'
          ? 'NOTA QUIRÚRGICA (PRE/POSTOPERATORIA)'
          : docTipo === 'egreso'
          ? 'NOTA DE EGRESO Y ALTA HOSPITALARIA'
          : 'HISTORIA CLÍNICA GENERAL',
      documentSubtitle: 'Expediente Clínico Electrónico Hospitalario',
      badge: docTypeLabel.toUpperCase(),
      patient,
      profile,
      timestamp: new Date(),
      authorName: actor.actorNombre,
      authorCedula: actor.actorCedula,
      authorSpecialty: profile?.especialidad || 'Medicina General / Urgencias',
      sections,
      addenda: latestClosed?.addenda,
    });
  };

  const alergias = patient.historiaClinicaNom004?.alergias || patient.acheSwift?.data?.alergias_lista;

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-200/80 dark:bg-slate-900">
      <div
        className={`flex flex-wrap items-center gap-1.5 px-2 py-1 border-b shrink-0 ${theme.panel} ${theme.border}`}
      >
        <label className="flex items-center gap-2 text-xs font-semibold min-w-0">
          <span className={theme.muted}>Nota</span>
          <select
            value={docTipo}
            onChange={(e) => handleTipoChange(e.target.value)}
            disabled={readOnly}
            className="text-xs rounded-lg border px-2 py-1.5 min-h-[36px] bg-white dark:bg-slate-800"
            aria-label="Tipo de nota (cambia la vista, no crea un documento)"
          >
            {DOC_TIPOS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          disabled={readOnly}
          onClick={() => setConfirmNew(true)}
          className="his-btn-secondary text-xs min-h-[36px] px-3"
        >
          Nueva nota
        </button>

        <button
          type="button"
          disabled={readOnly || noteBusy}
          onClick={handleCloseAndSign}
          className="his-btn-primary text-xs min-h-[36px] px-3 inline-flex items-center gap-1"
          title="Cierra y firma la nota vigente. Se registrará de forma inmutable con addenda para correcciones."
        >
          <Lock className="w-3.5 h-3.5" />
          Cerrar y firmar
        </button>

        <button
          type="button"
          onClick={handleOpenInNewWindow}
          className="his-btn-primary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5 bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 shadow-xs"
          title="Abre el formato actual diligenciado en una nueva ventana con membrete, timestamp oficial y firma digital"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Abrir en Nueva Ventana</span>
        </button>

        <span className={`inline-flex items-center gap-1.5 text-xs ${theme.muted} min-w-0`} title="Médico firmante de esta nota">
          <User className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate font-semibold">
            {profile?.nombre || patient.notaFirma?.nombre || 'Médico de sesión'}
            {profile?.cedulaProfesional || patient.notaFirma?.cedula
              ? ` · Céd. ${profile?.cedulaProfesional || patient.notaFirma?.cedula}`
              : ''}
          </span>
        </span>

        <div className="flex-1" />

        <span className={`text-[11px] ${theme.muted} hidden sm:inline`}>
          {saveState === 'saving' && 'Guardando…'}
          {saveState === 'saved' && (
            <span className="inline-flex items-center gap-1 text-emerald-600">
              <CheckCircle className="w-3.5 h-3.5" /> Guardado
            </span>
          )}
          {saveState === 'error' && 'No se pudo guardar'}
        </span>

        <button
          type="button"
          onClick={() => postToPaper(iframeRef.current?.contentWindow ?? null, { type: 'ACHE_SWIFT_PRINT' })}
          className="his-btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5"
          title="Imprimir / vista previa"
        >
          <Printer className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Imprimir</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="his-btn-secondary text-xs min-h-[36px] px-2.5 inline-flex items-center gap-1"
            aria-expanded={moreOpen}
            aria-haspopup="menu"
          >
            <Menu className="w-4 h-4" />
            <span className="hidden sm:inline">Más</span>
          </button>
          {moreOpen && (
            <div
              className={`absolute right-0 mt-1 z-20 min-w-[200px] rounded-lg border shadow-lg py-1 ${theme.panel} ${theme.border}`}
              role="menu"
            >
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2"
                onClick={() => {
                  setMoreOpen(false);
                  downloadHistoriaClinicaDocx(patient, profile);
                }}
              >
                <Download className="w-3.5 h-3.5" /> Expediente Word
              </button>
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2"
                onClick={() => {
                  setMoreOpen(false);
                  setShowResumenModal(true);
                }}
              >
                <FileText className="w-3.5 h-3.5" /> Resumen SOAP
              </button>
              <button
                type="button"
                disabled={readOnly}
                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                onClick={() => {
                  setMoreOpen(false);
                  postToPaper(iframeRef.current?.contentWindow ?? null, { type: 'ACHE_SWIFT_RELLENAR_NEG' });
                }}
              >
                Rellenar NEG en vacíos
              </button>
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                onClick={() => {
                  setMoreOpen(false);
                  setShowBitacora((v) => !v);
                }}
              >
                Bitácora de Auditoría
              </button>
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-blue-700 dark:text-blue-300"
                onClick={() => {
                  setMoreOpen(false);
                  setShowCie9Panel((v) => !v);
                }}
              >
                Procedimientos CIE-9-MC {(patient.procedimientosCie9?.length ?? 0) > 0 ? `(${patient.procedimientosCie9?.length})` : ''}
              </button>
            </div>
          )}
        </div>
      </div>

      {showCie9Panel && (
        <div className={`px-4 py-3 border-b shadow-inner shrink-0 ${theme.panelAlt} ${theme.border}`}>
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-700">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300">
              Catálogo Oficial de Procedimientos CIE-9-MC
            </span>
            <button
              type="button"
              onClick={() => setShowCie9Panel(false)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              ✕ Cerrar
            </button>
          </div>
          <Cie9Selector
            selectedItems={patient.procedimientosCie9 || []}
            onChange={handleCie9Change}
            theme={theme}
            readOnly={readOnly}
          />
        </div>
      )}

      {alergias ? (
        <div className="px-3 py-1.5 text-xs font-semibold bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200 border-b border-red-200 shrink-0 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Alergias: {String(alergias)}
        </div>
      ) : null}

      {latestClosed && !draftNote ? (
        <div className="px-3 py-1.5 text-xs font-semibold bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100 border-b border-emerald-200 shrink-0 flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          Nota cerrada el {latestClosed.closedAt ? new Date(latestClosed.closedAt).toLocaleString('es-MX') : '—'}{' '}
          · {latestClosed.autorNombre}
          {latestClosed.autorCedula ? ` · Céd. ${latestClosed.autorCedula}` : ''}. Guardar ahora crea addenda aclaratoria.
          {latestClosed.addenda?.length ? ` Addenda: ${latestClosed.addenda.length}.` : ''}
        </div>
      ) : null}

      {draftNote ? (
        <div className={`px-3 py-1 text-[11px] shrink-0 border-b ${theme.border} ${theme.muted}`}>
          Borrador abierto — pulse «Cerrar y firmar» para asentar y proteger la nota.
        </div>
      ) : null}

      {notes.filter((n) => !n.deleted || isAdmin).length > 0 ? (
        <div className={`shrink-0 max-h-40 overflow-y-auto border-b px-3 py-2 ${theme.panel} ${theme.border}`}>
          <p className={`text-[10px] font-bold uppercase mb-1.5 ${theme.muted}`}>Documentos de esta nota (click = formato de impresión)</p>
          <ul className="space-y-1.5">
            {notes
              .filter((n) => !n.deleted || isAdmin)
              .map((n) => (
                <ClinicalDocRow
                  key={n.id}
                  theme={theme}
                  title={n.title}
                  subtitle={`${n.status} · ${n.autorNombre} · ${new Date(n.createdAt).toLocaleString('es-MX')}`}
                  createdAt={n.createdAt}
                  isAdmin={isAdmin}
                  canWrite={!readOnly}
                  deleted={n.deleted}
                  onView={() => {
                    if (n.kind === 'historia_clinica' && patient.historiaClinicaNom004) {
                      void ClinicalPdfEngine.exportAndPreviewPdf(
                        patient,
                        parseNotaFromPatient(
                          patient.historiaClinicaNom004,
                          typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
                        ),
                        profile,
                      );
                      return;
                    }
                    openPrintableClinicalPopup(patient, {
                      title: n.title,
                      body: n.body,
                      createdAt: n.createdAt,
                      author: n.autorNombre,
                      authorCedula: n.autorCedula,
                      addenda: n.addenda,
                      revisions: n.revisions?.map((r) => ({
                        at: r.at,
                        actorNombre: r.autorNombre,
                        detalle: r.detalle,
                      })),
                    });
                  }}
                  onEdit={() => setEditNote(n)}
                  onDelete={() => {
                    if (!confirm('¿Eliminar este documento? Quedará huella (30 min).')) return;
                    const actor = actorFromProfile(profile);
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
        </div>
      ) : null}

      {showBitacora && (
        <div className={`shrink-0 max-h-48 overflow-y-auto border-b px-3 py-2 text-xs ${theme.panel} ${theme.border}`}>
          <p className={`font-bold mb-1.5 ${theme.text}`}>Bitácora de Auditoría Clínica</p>
          {(patient.bitacora ?? []).length === 0 ? (
            <p className={theme.muted}>Aún no hay movimientos registrados.</p>
          ) : (
            <ul className="space-y-1">
              {(patient.bitacora ?? []).slice(0, 30).map((e) => (
                <li key={e.id} className="flex flex-wrap gap-x-2">
                  <span className="font-mono text-[10px] opacity-70">{formatAuditWhen(e.at)}</span>
                  <span className="font-semibold">{auditActionLabel(e.action)}</span>
                  <span>{e.actorNombre}</span>
                  {e.actorCedula ? <span className={theme.muted}>Céd. {e.actorCedula}</span> : null}
                  <span className={theme.muted}>{e.detalle}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {iframeError ? (
        <div className={`m-4 p-4 rounded-xl border ${theme.border} ${theme.panel}`}>
          <p className={`text-sm font-semibold ${theme.text}`}>No se pudo cargar la historia clínica.</p>
          <button
            type="button"
            className="his-btn-primary mt-3 text-xs"
            onClick={() => {
              setIframeError(false);
              setIframeGen((n) => n + 1);
            }}
          >
            Reintentar
          </button>
        </div>
      ) : (
        <iframe
          key={`${patient.id}-${iframeGen}`}
          ref={iframeRef}
          title={`Historia clínica de ${patient.nombre || 'paciente'}`}
          src={paperSrc}
          className={`flex-1 w-full min-h-0 border-0 bg-slate-200 ${readOnly ? 'pointer-events-none opacity-90' : ''}`}
          onLoad={() => {
            setIframeError(false);
            pushPatientIntoPaper();
            postToPaper(iframeRef.current?.contentWindow ?? null, {
              type: 'ACHE_SWIFT_SET_DOC_TIPO',
              value: docTipo,
            });
          }}
          onError={() => setIframeError(true)}
        />
      )}

      {confirmNew && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className={`max-w-sm w-full rounded-xl p-5 shadow-xl ${theme.panel}`}>
            <h3 className={`font-bold text-sm ${theme.text}`}>¿Crear una nota nueva?</h3>
            <p className={`text-xs mt-2 ${theme.muted}`}>
              Esto abre un documento nuevo. Para solo cambiar la vista use el menú de tipo de nota.
            </p>
            <div className="flex justify-end gap-2 mt-4">
              <button type="button" className="his-btn-secondary text-xs" onClick={() => setConfirmNew(false)}>
                Cancelar
              </button>
              <button type="button" className="his-btn-primary text-xs" onClick={handleConfirmNew}>
                Crear
              </button>
            </div>
          </div>
        </div>
      )}

      {showResumenModal && (
        <ResumenClinicoModal
          isOpen={showResumenModal}
          onClose={() => setShowResumenModal(false)}
          patient={patient}
          nota={parseNotaFromPatient(
            patient.historiaClinicaNom004,
            typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
          )}
          theme={theme}
          profile={profile}
        />
      )}

      {editNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className={`w-full max-w-lg rounded-2xl border p-4 shadow-xl ${theme.panel}`}>
            <h3 className={`text-sm font-black ${theme.text}`}>Editar nota (30 min)</h3>
            <textarea
              className={`mt-2 w-full min-h-[180px] rounded-lg border px-3 py-2 ${theme.input}`}
              value={editNote.body}
              onChange={(e) => setEditNote({ ...editNote, body: e.target.value })}
            />
            <div className="flex justify-end gap-2 mt-3">
              <button type="button" className="his-btn-secondary text-xs" onClick={() => setEditNote(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="his-btn-primary text-xs"
                onClick={() => {
                  const actor = actorFromProfile(profile);
                  void updateNoteInGrace({
                    patientId: patient.id,
                    noteId: editNote.id,
                    body: editNote.body,
                    title: editNote.title,
                    autorNombre: actor.actorNombre,
                    autorCedula: actor.actorCedula,
                    autorUid: actor.actorUid,
                  });
                  setEditNote(null);
                }}
              >
                Guardar con huella
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
