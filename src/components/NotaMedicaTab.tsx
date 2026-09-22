import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { OverlayPortal } from './ui/OverlayPortal';
import { useExclusiveOverlay } from '../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../hooks/useFocusTrap';
import {
  FORCE_NEW_NOTE_EVENT,
  peekForceNewNote,
  clearForceNewNote,
} from '../lib/forceNewNote';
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
  Maximize,
  Minimize,
  Plus,
} from '../constants/icons';
import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';
import { DgisXmlService } from '../services/dgisXmlService';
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
import { openClinicalPrintWindow, type ClinicalPrintSection } from '../utils/clinicalPrintViewer';
import { ClinicalDocRow } from './clinical/ClinicalDocRow';
import { ClinicalPdfEngine } from '../utils/clinicalPdfEngine';
import { openClinicalPrint, printAcheSwiftHistoriaClinica } from '../utils/clinicalPrint';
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
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const morePanelRef = useRef<HTMLDivElement>(null);
  const [moreCoords, setMoreCoords] = useState<{ top: number; right: number }>({ top: 0, right: 8 });
  const confirmDialogRef = useRef<HTMLDivElement>(null);
  const confirmCancelRef = useRef<HTMLButtonElement>(null);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const closeConfirmNew = useCallback(() => setConfirmNew(false), []);
  useExclusiveOverlay('nota-mas-menu', moreOpen, closeMore);
  useFocusTrap(moreOpen, morePanelRef, { onEscape: closeMore });
  useExclusiveOverlay('nueva-nota-confirm', confirmNew, closeConfirmNew);
  useFocusTrap(confirmNew, confirmDialogRef, { onEscape: closeConfirmNew, initialFocusRef: confirmCancelRef });
  useLayoutEffect(() => {
    if (!moreOpen) return;
    const el = moreBtnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setMoreCoords({
      top: Math.min(r.bottom + 4, window.innerHeight - 8),
      right: Math.max(8, window.innerWidth - r.right),
    });
  }, [moreOpen]);
  useEffect(() => {
    if (!moreOpen) return;
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (moreBtnRef.current?.contains(target) || morePanelRef.current?.contains(target)) return;
      closeMore();
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [moreOpen, closeMore]);
  useEffect(() => {
    if (peekForceNewNote(patient.id)) {
      clearForceNewNote(patient.id);
      setConfirmNew(true);
    }
    const onForce = (e: Event) => {
      const id = (e as CustomEvent<{ patientId?: string }>).detail?.patientId;
      if (id && id === patient.id) {
        clearForceNewNote(patient.id);
        setConfirmNew(true);
      }
    };
    window.addEventListener(FORCE_NEW_NOTE_EVENT, onForce);
    return () => window.removeEventListener(FORCE_NEW_NOTE_EVENT, onForce);
  }, [patient.id]);

  const [iframeError, setIframeError] = useState(false);
  const [iframeGen, setIframeGen] = useState(0);
  const [showResumenModal, setShowResumenModal] = useState(false);
  const [showBitacora, setShowBitacora] = useState(false);
  const [showCie9Panel, setShowCie9Panel] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [notes, setNotes] = useState<ClinicalNoteRecord[]>([]);
  const [noteBusy, setNoteBusy] = useState(false);
  const [editNote, setEditNote] = useState<ClinicalNoteRecord | null>(null);
  const [showAddendaModal, setShowAddendaModal] = useState(false);
  const [addendaText, setAddendaText] = useState('');
  const [addendaMotivo, setAddendaMotivo] = useState('');
  const [targetClosedNoteId, setTargetClosedNoteId] = useState<string | null>(null);
  const isAdmin = profile?.role === 'administradora';

  // Listener para guardado rápido global Ctrl+S / Cmd+S
  useEffect(() => {
    const handleQuickSave = () => {
      if (readOnly) return;
      postToPaper(iframeRef.current?.contentWindow ?? null, { type: 'ACHE_SWIFT_REQUEST_SAVE' });
    };
    const handleEscape = () => {
      if (zenMode) setZenMode(false);
      if (showCie9Panel) setShowCie9Panel(false);
    };

    window.addEventListener('mediswift_quick_save', handleQuickSave);
    window.addEventListener('mediswift_escape_pressed', handleEscape);
    return () => {
      window.removeEventListener('mediswift_quick_save', handleQuickSave);
      window.removeEventListener('mediswift_escape_pressed', handleEscape);
    };
  }, [readOnly, zenMode, showCie9Panel]);

  const handleCie9Change = (newItems: Cie9Item[]) => {
    if (readOnly) return;
    onSave({
      id: patient.id,
      procedimientosCie9: newItems,
    });
  };

  const paperSrc = `/ache-swift-his/index.html?embed=1&folio=${encodeURIComponent(patient.id || '')}&nombre=${encodeURIComponent(patient.nombre || '')}&tipo=${encodeURIComponent(docTipo)}&doc=${encodeURIComponent(docTipo)}`;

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
    setSaveState('saving');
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
      await upsertDraftNote({
        patientId: patient.id,
        kind,
        title: DOC_TIPOS.find((t) => t.id === docTipo)?.label || 'Nota clínica',
        body: '',
        autorNombre: actor.actorNombre,
        autorCedula: actor.actorCedula,
        autorUid: actor.actorUid,
      });
      await Promise.resolve(
        onSave({
          id: patient.id,
          notaCerrada: false,
          bitacora: appendAudit(patient, {
            ...actor,
            action: 'nota',
            detalle: 'Cerró la nota previa e inició una nueva (5.10)',
          }),
        }),
      );
      postToPaper(iframeRef.current?.contentWindow ?? null, { type: 'ACHE_SWIFT_NEW_DOC' });
      setSaveState('saved');
      window.setTimeout(() => setSaveState('idle'), 2500);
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

  const handleOpenAddendaModal = (noteId?: string) => {
    setTargetClosedNoteId(noteId || latestClosed?.id || null);
    setAddendaText('');
    setAddendaMotivo('');
    setShowAddendaModal(true);
  };

  const handleAddAddendum = async () => {
    if (!addendaText.trim() || noteBusy) return;
    const actor = actorFromProfile(profile);
    setNoteBusy(true);
    try {
      let noteId = targetClosedNoteId || latestClosed?.id;
      if (!noteId) {
        // Si no hay nota cerrada en Firestore pero la nota está cerrada a nivel paciente, crear una nota cerrada primero
        const snapshot = compileNotaMedicaText(
          parseNotaFromPatient(
            patient.historiaClinicaNom004,
            typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
          ),
        );
        noteId = await createClosedNote({
          patientId: patient.id,
          kind,
          title: DOC_TIPOS.find((t) => t.id === docTipo)?.label || 'Nota clínica',
          body: snapshot,
          autorNombre: actor.actorNombre,
          autorCedula: actor.actorCedula,
          autorUid: actor.actorUid,
        });
      }

      const fullAddendaText = addendaMotivo.trim()
        ? `[Motivo: ${addendaMotivo.trim()}]\n${addendaText.trim()}`
        : addendaText.trim();

      await appendNoteAddendum({
        patientId: patient.id,
        noteId,
        texto: fullAddendaText,
        autorNombre: actor.actorNombre,
        autorCedula: actor.actorCedula,
        autorUid: actor.actorUid,
      });

      onSave({
        id: patient.id,
        bitacora: appendAudit(patient, {
          ...actor,
          action: 'nota',
          detalle: `Agregó adenda/aclaración (NOM-004 5.11) a la nota clínica${addendaMotivo ? `: ${addendaMotivo}` : ''}`,
        }),
      });

      setShowAddendaModal(false);
      setAddendaText('');
      setAddendaMotivo('');
      setTargetClosedNoteId(null);
    } catch (e) {
      console.error('Error al anexar adenda:', e);
      alert('Error al registrar la adenda clínica.');
    } finally {
      setNoteBusy(false);
    }
  };

  const handleOpenInNewWindow = () => {
    const parsed = parseNotaFromPatient(
      patient.historiaClinicaNom004,
      typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
    );

    if (docTipo === 'hc' || docTipo === 'hc_ped' || docTipo === 'hc_rn') {
      printAcheSwiftHistoriaClinica(patient, parsed, profile);
      return;
    }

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
    <div
      className={`flex flex-col h-full min-h-0 bg-slate-200/80 dark:bg-slate-900 ${
        zenMode
          ? 'fixed inset-0 z-50 bg-slate-900 text-white animate-in fade-in duration-200'
          : 'relative'
      }`}
    >
      <div
        className={`flex flex-wrap items-center gap-1.5 px-2 py-1 border-b shrink-0 ${
          zenMode ? 'bg-slate-950/95 border-slate-800 text-white' : `${theme.panel} ${theme.border}`
        }`}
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

        {(latestClosed && !draftNote) || patient.notaCerrada ? (
          <button
            type="button"
            disabled={readOnly || noteBusy}
            onClick={() => handleOpenAddendaModal()}
            className="his-btn-primary text-xs min-h-[36px] px-3 inline-flex items-center gap-1 bg-amber-600 hover:bg-amber-700 text-white font-bold"
            title="Agregar adenda o nota aclaratoria según NOM-004 (5.11)"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Adenda (5.11)</span>
          </button>
        ) : (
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
        )}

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

        <span
          className={`text-[11px] ${theme.muted} hidden sm:inline`}
          role="status"
          aria-live={saveState === 'error' ? 'assertive' : 'polite'}
          aria-atomic="true"
        >
          {saveState === 'saving' && 'Guardando…'}
          {saveState === 'saved' && (
            <span className="inline-flex items-center gap-1 text-emerald-600">
              <CheckCircle className="w-3.5 h-3.5" aria-hidden /> Guardado
            </span>
          )}
          {saveState === 'error' && 'Error'}
        </span>

        <button
          type="button"
          onClick={() => setZenMode((z) => !z)}
          className={`text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border font-bold transition shadow-xs ${
            zenMode
              ? 'bg-amber-500 text-white border-amber-600 ring-2 ring-amber-400/50'
              : 'his-btn-secondary'
          }`}
          title={zenMode ? 'Salir del Modo Foco (Esc)' : 'Activar Modo Foco (Zen Mode)'}
        >
          {zenMode ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{zenMode ? 'Salir Foco' : 'Modo Foco'}</span>
        </button>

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
            ref={moreBtnRef}
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="his-btn-secondary text-xs min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1"
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            aria-label="Más acciones"
          >
            <Menu className="w-4 h-4" aria-hidden />
            <span className="hidden sm:inline">Más</span>
          </button>
          <OverlayPortal open={moreOpen}>
            <button
              type="button"
              className="fixed inset-0 z-[70] bg-transparent"
              aria-label="Cerrar menú Más"
              onClick={closeMore}
            />
            <div
              ref={morePanelRef}
              tabIndex={-1}
              className={`fixed z-[80] min-w-[220px] rounded-lg border shadow-lg py-1 ${theme.panel} ${theme.border}`}
              style={{ top: moreCoords.top, right: moreCoords.right }}
              role="menu"
              aria-label="Más acciones de nota"
            >
              <button
                type="button"
                role="menuitem"
                className="w-full text-left px-3 py-2.5 min-h-[44px] text-xs hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2"
                onClick={() => {
                  closeMore();
                  downloadHistoriaClinicaDocx(patient, profile);
                }}
              >
                <Download className="w-3.5 h-3.5" aria-hidden /> Expediente Word
              </button>
              <button
                type="button"
                role="menuitem"
                className="w-full text-left px-3 py-2.5 min-h-[44px] text-xs hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2"
                onClick={() => {
                  closeMore();
                  setShowResumenModal(true);
                }}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden /> Resumen SOAP
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={readOnly}
                className="w-full text-left px-3 py-2.5 min-h-[44px] text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                onClick={() => {
                  closeMore();
                  postToPaper(iframeRef.current?.contentWindow ?? null, { type: 'ACHE_SWIFT_RELLENAR_NEG' });
                }}
              >
                Rellenar NEG en vacíos
              </button>
              <button
                type="button"
                role="menuitem"
                className="w-full text-left px-3 py-2.5 min-h-[44px] text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                onClick={() => {
                  closeMore();
                  setShowBitacora((v) => !v);
                }}
              >
                Bitácora de Auditoría
              </button>
              <button
                type="button"
                role="menuitem"
                className="w-full text-left px-3 py-2.5 min-h-[44px] text-xs hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-blue-700 dark:text-blue-300"
                onClick={() => {
                  closeMore();
                  setShowCie9Panel((v) => !v);
                }}
              >
                Procedimientos CIE-9-MC {(patient.procedimientosCie9?.length ?? 0) > 0 ? `(${patient.procedimientosCie9?.length})` : ''}
              </button>
            </div>
          </OverlayPortal>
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
        <div className="px-3 py-1.5 text-xs font-semibold bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100 border-b border-emerald-200 shrink-0 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              Nota cerrada el {latestClosed.closedAt ? new Date(latestClosed.closedAt).toLocaleString('es-MX') : '—'}{' '}
              · {latestClosed.autorNombre}
              {latestClosed.autorCedula ? ` · Céd. ${latestClosed.autorCedula}` : ''}. Inmutable (NOM-004 5.10).
              {latestClosed.addenda?.length ? ` Adendas: ${latestClosed.addenda.length}.` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleOpenAddendaModal(latestClosed.id)}
            disabled={readOnly || noteBusy}
            className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[11px] flex items-center gap-1 shadow-xs transition active:scale-95"
          >
            <Plus className="w-3 h-3" />
            <span>+ Agregar Adenda / Nota Aclaratoria (5.11)</span>
          </button>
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
                    openClinicalPrint(patient, {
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
        <div className={`flex-1 w-full min-h-0 flex flex-col items-center overflow-hidden relative ${zenMode ? 'bg-slate-950 p-2 sm:p-4' : ''}`}>
          <div className={`w-full h-full min-h-0 flex-1 flex flex-col ${zenMode ? 'max-w-4xl shadow-2xl rounded-2xl overflow-hidden border border-slate-800' : ''}`}>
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
          </div>

          {/* Barra Flotante de Acciones Persistente (Sticky Bottom Action Bar) */}
          <div className="sticky bottom-2 z-30 w-full max-w-4xl px-3 sm:px-4 py-2 mt-auto rounded-2xl backdrop-blur-md bg-slate-900/90 dark:bg-slate-900/95 border border-slate-700/80 shadow-2xl flex flex-wrap items-center justify-between gap-2.5 animate-in slide-in-from-bottom-2 duration-150">
            {/* Lado izquierdo: Estado de guardado en la nube */}
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  saveState === 'saving' ? 'bg-amber-400' : 'bg-emerald-400'
                }`} />
                <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  saveState === 'saving' ? 'bg-amber-500' : 'bg-emerald-500'
                }`} />
              </span>
              <span
                className="text-xs font-semibold text-slate-200"
                role="status"
                aria-live={saveState === 'error' ? 'assertive' : 'polite'}
                aria-atomic="true"
              >
                {saveState === 'saving'
                  ? 'Guardando cambios en la nube…'
                  : saveState === 'saved'
                  ? '✓ Guardado en la nube'
                  : saveState === 'error'
                  ? 'Error al guardar'
                  : '● Cambios sincronizados'}
              </span>
            </div>

            {/* Lado derecho: Acciones jerarquizadas */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={readOnly}
                onClick={() => postToPaper(iframeRef.current?.contentWindow ?? null, { type: 'ACHE_SWIFT_REQUEST_SAVE' })}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition flex items-center gap-1.5"
                title="Guardar borrador de la nota (Ctrl+S)"
              >
                <span>Guardar Borrador</span>
                <kbd className="hidden sm:inline px-1 py-0.2 text-[9px] bg-slate-700 rounded text-slate-300 font-mono">
                  Ctrl+S
                </kbd>
              </button>

              {(latestClosed && !draftNote) || patient.notaCerrada ? (
                <button
                  type="button"
                  disabled={readOnly || noteBusy}
                  onClick={() => handleOpenAddendaModal()}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white shadow-md transition flex items-center gap-1.5 ring-1 ring-white/20"
                  title="Anexar adenda o nota aclaratoria (NOM-004 5.11)"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-200" />
                  <span>+ Agregar Adenda (5.11)</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={readOnly || noteBusy}
                  onClick={handleCloseAndSign}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-teal-600 to-mdc-blue hover:from-teal-500 hover:to-sky-500 text-white shadow-md transition flex items-center gap-1.5 ring-1 ring-white/20"
                  title="Cierra y asienta la nota clínica de forma oficial (NOM-004)"
                >
                  <Lock className="w-3.5 h-3.5 text-teal-200" />
                  <span>Firmar y Cerrar Nota</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleOpenInNewWindow}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition"
                title="Exportar formato oficial en PDF"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => DgisXmlService.downloadXml(docTipo === 'urgencias' ? 'GIIS-B014' : docTipo === 'egreso' ? 'GIIS-B002' : 'GIIS-B001', patient)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/60 transition flex items-center gap-1"
                title="Descargar paquete oficial XML DGIS"
              >
                <Download className="w-3 h-3" />
                <span className="hidden md:inline">XML DGIS</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <OverlayPortal open={confirmNew}>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Cancelar nueva nota"
            onClick={closeConfirmNew}
          />
          <div
            ref={confirmDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="nueva-nota-title"
            aria-describedby="nueva-nota-desc"
            className={`relative max-w-sm w-full rounded-xl p-5 shadow-xl ${theme.panel}`}
          >
            <h3 id="nueva-nota-title" className={`font-bold text-sm ${theme.text}`}>¿Crear una nota nueva?</h3>
            <p id="nueva-nota-desc" className={`text-xs mt-2 ${theme.muted}`}>
              Esto abre un documento nuevo. Para solo cambiar la vista use el menú de tipo de nota.
            </p>
            <div className="flex justify-end gap-2 mt-4">
              <button
                ref={confirmCancelRef}
                type="button"
                className="his-btn-secondary text-xs min-h-[44px] px-3"
                onClick={closeConfirmNew}
              >
                Cancelar
              </button>
              <button type="button" className="his-btn-primary text-xs min-h-[44px] px-3" onClick={handleConfirmNew}>
                Crear
              </button>
            </div>
          </div>
        </div>
      </OverlayPortal>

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
      {showAddendaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl ${theme.panel} ${theme.border}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-sm font-black ${theme.text}`}>Nueva Adenda / Nota Aclaratoria</h3>
                  <p className={`text-[11px] ${theme.muted}`}>NOM-004-SSA3-2012 (Numeral 5.11) — Anexo inmutable</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddendaModal(false)}
                className={`p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 ${theme.muted}`}
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 mt-3">
              <div className="text-xs p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 font-medium">
                La nota médica original permanece inalterable. Esta aclaración se anexará de forma cronológica con fecha, hora y firma del médico responsable.
              </div>

              <div>
                <label className={`block text-xs font-bold uppercase mb-1 ${theme.muted}`}>Motivo de la Adenda / Aclaración:</label>
                <input
                  type="text"
                  placeholder="Ej. Resultado de laboratorio recibido / Corrección de posología / Evolución posterior"
                  value={addendaMotivo}
                  onChange={(e) => setAddendaMotivo(e.target.value)}
                  className={`w-full min-h-[38px] rounded-xl border px-3 text-xs font-medium ${theme.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-bold uppercase mb-1 ${theme.muted}`}>Texto Clínico de la Adenda:</label>
                <textarea
                  placeholder="Describa los hallazgos, aclaraciones o adiciones clínicas pertinentes..."
                  rows={5}
                  value={addendaText}
                  onChange={(e) => setAddendaText(e.target.value)}
                  className={`w-full rounded-xl border p-3 text-xs font-medium ${theme.input}`}
                />
              </div>

              <div className={`p-2.5 rounded-xl border ${theme.panelAlt} text-[11px] space-y-1`}>
                <div className="flex justify-between">
                  <span className={theme.muted}>Médico firmante:</span>
                  <span className="font-bold">{profile?.nombre || patient.notaFirma?.nombre || 'Médico en turno'}</span>
                </div>
                <div className="flex justify-between">
                  <span className={theme.muted}>Cédula profesional:</span>
                  <span className="font-bold">{profile?.cedulaProfesional || patient.notaFirma?.cedula || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className={theme.muted}>Fecha y Hora de emisión:</span>
                  <span className="font-mono">{new Date().toLocaleString('es-MX')}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                className="his-btn-secondary text-xs min-h-[38px] px-4"
                onClick={() => setShowAddendaModal(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!addendaText.trim() || noteBusy}
                className="his-btn-primary text-xs min-h-[38px] px-4 bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                onClick={handleAddAddendum}
              >
                <Plus className="w-4 h-4" />
                <span>Firmar y Asentar Adenda</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
