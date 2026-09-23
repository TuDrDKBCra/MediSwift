import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { Patient, Theme, RecetaItem } from '../../types';
import type { UserProfile } from '../../types/auth';
import {
  compileNotaMedicaText,
  parseNotaFromPatient,
  autorellenarNegados,
  emptyNotaNom004,
  NOM004_SECTIONS,
  type NotaMedicaNom004,
  type PediatricoInfo,
} from '../../types/nom004';
import { useSectionLock } from '../../hooks/useSectionLock';
import { hasNotaData } from '../../utils/sectionData';
import { SectionLockActions } from '../SectionLockActions';
import { Cie10Search } from '../Cie10Search';
import { ResumenClinicoModal } from '../ResumenClinicoModal';
import { Nom024PrintModal } from './Nom024PrintModal';
import { downloadHistoriaClinicaDocx } from '../../utils/historiaClinicaDocx';
import { ClinicalEngine } from '../../services/clinicalEngine';
import { SomatometryEngine } from '../../services/clinicalEngine/somatometry';
import { ageLabel } from '../../utils/patientAge';
import {
  FileText,
  Download,
  Printer,
  AlertTriangle,
  User,
  Heart,
  Baby,
  CheckCircle,
  Loader2,
  ShieldCheck,
  Maximize,
  Minimize,
  Sparkles,
  Info,
  Zap,
  BookOpen,
  Check,
  X,
  Columns,
} from '../../constants/icons';
import { logoMedicaCiudadUrl } from '../../assets/brand';
import { HOSPITAL_NAME, HOSPITAL_TAGLINE } from '../../constants/hospitalBranding';
import { ClinicalActionDropdown } from './ClinicalActionDropdown';
import { FormatoEditorModal } from './FormatoEditorModal';
import { AcheSwiftSyncService } from '../../services/acheSwiftSyncService';
import { acheSwiftToNom004 } from '../../utils/acheSwiftAdapter';
import { ClinicalCommandCenter } from './ClinicalCommandCenter';
import { TelemetryGlanceBar } from './TelemetryGlanceBar';
import { ClinicalCalculatorsModal } from './ClinicalCalculatorsModal';
import { VademecumViewerModal } from '../pharmacy/VademecumViewerModal';
import { ClinicalSectionNavRail, type SectionNavItem } from './ClinicalSectionNavRail';
import { ClinicalEditorToolbar } from './ClinicalEditorToolbar';
import { Cie10ContextModal } from './Cie10ContextModal';
import { firestoreErrorMessage } from '../../utils/firestore';
import { LetterSheetCanvas } from './LetterSheetCanvas';
import { ClinicalErrorBoundary } from '../layout/ClinicalErrorBoundary';
import { SplitInsuranceLiveViewer } from './SplitInsuranceLiveViewer';
import { AcheSwiftDocumentSheet } from './AcheSwiftDocumentSheet';
import { FirmaAvanzadaModal } from './FirmaAvanzadaModal';
import { ALL_CLINICAL_TEMPLATES } from '../../constants/clinicalTemplates';
import { printOfficialByTemplateId, printAcheSwiftHistoriaClinica } from '../../utils/clinicalPrint';
import { makeClinicalEvent, appendClinicalEvent } from '../../utils/clinicalEvents';
import { appendAudit, actorFromProfile } from '../../utils/auditLog';
import type {
  SoapMacro,
  EmergencyBundle,
  RxTemplate,
} from '../../constants/clinicalMacros';
import {
  applyMarkdownFormat,
  formatVitalSignsBlock,
  generatePrescriptionTable,
  NORMAL_EXAM_TEMPLATES,
  appendClinicalBlock,
  type MarkdownFormat,
} from '../../utils/clinicalEditor';
import { OverlayPortal } from '../ui/OverlayPortal';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import {
  FORCE_NEW_NOTE_EVENT,
  peekForceNewNote,
  clearForceNewNote,
} from '../../lib/forceNewNote';
import type { ClinicalNoteRecord } from '../../types/clinicalNote';
import {
  closeClinicalNote,
  createClosedNote,
  kindFromDocTipo,
  subscribeClinicalNotes,
  upsertDraftNote,
} from '../../services/clinicalNotesService';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void | Promise<void>;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
  triggerNotification?: (
    notification: { type?: 'success' | 'error' | 'warning' | 'info'; title?: string; message?: string } | string,
    type?: 'success' | 'error' | 'warning' | 'info',
  ) => void;
}

export function HistoriaClinicaSuite(props: Props) {
  const { patient, onSave, theme, readOnly, profile } = props;
  const [nota, setNota] = useState<NotaMedicaNom004>(() =>
    parseNotaFromPatient(
      patient.historiaClinicaNom004,
      typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
    ),
  );
  const [activeDocumentId, setActiveDocumentId] = useState<'hc' | string>(() => {
    try {
      const stored = localStorage.getItem(`mediswift_active_format_${patient.id}`);
      if (stored) {
        localStorage.removeItem(`mediswift_active_format_${patient.id}`);
        return stored;
      }
    } catch {}
    return 'hc';
  });
  const [isSplitInsuranceOpen, setIsSplitInsuranceOpen] = useState(false);
  const [customFormatValues, setCustomFormatValues] = useState<Record<string, Record<string, string>>>(() => {
    const initial: Record<string, Record<string, string>> = {};
    ALL_CLINICAL_TEMPLATES.forEach((t) => {
      try {
        const stored = localStorage.getItem(`mediswift_formato_custom_${t.id}`);
        if (stored) {
          initial[t.id] = JSON.parse(stored);
        } else {
          initial[t.id] = { ...t.defaultFields };
        }
      } catch {
        initial[t.id] = { ...t.defaultFields };
      }
    });
    return initial;
  });

  const activeTemplateDef = useMemo(() => {
    if (activeDocumentId === 'hc') return null;
    return ALL_CLINICAL_TEMPLATES.find((t) => t.id === activeDocumentId) || null;
  }, [activeDocumentId]);

  const handleFormatValueChange = (fieldId: string, val: string) => {
    if (activeDocumentId === 'hc') return;
    setCustomFormatValues((prev) => {
      const currentDoc = prev[activeDocumentId] || {};
      const updated = {
        ...prev,
        [activeDocumentId]: {
          ...currentDoc,
          [fieldId]: val,
        },
      };
      try {
        localStorage.setItem(`mediswift_formato_custom_${activeDocumentId}`, JSON.stringify(updated[activeDocumentId]));
      } catch {}
      return updated;
    });
  };

  const handleSelectFormatInCanvas = (formatId: string) => {
    // 1. Guardar copia local de seguridad de la HC inmediatamente
    try {
      localStorage.setItem(
        `mediswift_draft_hc_${patient.id}`,
        JSON.stringify({ nota, updatedAt: Date.now() }),
      );
    } catch {}

    // 2. Conmutar el documento activo en el lienzo
    setActiveDocumentId(formatId);
  };

  const [showResumenModal, setShowResumenModal] = useState(false);
  const [showNom024Modal, setShowNom024Modal] = useState(false);
  const [showFormatEditorModal, setShowFormatEditorModal] = useState(false);
  const [formatEditorId, setFormatEditorId] = useState<string>('sol_lab');
  const [showCalculatorsModal, setShowCalculatorsModal] = useState(false);
  const [showVademecumModal, setShowVademecumModal] = useState(false);
  const [showCie10ContextModal, setShowCie10ContextModal] = useState(false);
  const [showFirmaAvanzada, setShowFirmaAvanzada] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showAuditDetails, setShowAuditDetails] = useState(false);
  const [showNegFeedback, setShowNegFeedback] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string>('sec-identificacion');
  const [lastFocusedField, setLastFocusedField] = useState<keyof NotaMedicaNom004>('motivoConsulta');
  const [isManualSaving, setIsManualSaving] = useState(false);
  const [toastNotification, setToastNotification] = useState<{
    type: 'success' | 'error' | 'warning' | 'info';
    title?: string;
    message?: string;
  } | null>(null);
  const activeTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const historyRef = useRef<NotaMedicaNom004[]>([]);
  const futureRef = useRef<NotaMedicaNom004[]>([]);
  const [confirmNew, setConfirmNew] = useState(() => peekForceNewNote(patient.id));
  const confirmOpenedRef = useRef(false);
  const [notes, setNotes] = useState<ClinicalNoteRecord[]>([]);
  const confirmDialogRef = useRef<HTMLDivElement>(null);
  const confirmCancelRef = useRef<HTMLButtonElement>(null);
  const closeConfirmNew = useCallback(() => {
    confirmOpenedRef.current = false;
    setConfirmNew(false);
  }, []);
  const openConfirmNew = useCallback(() => {
    if (confirmOpenedRef.current) return;
    confirmOpenedRef.current = true;
    clearForceNewNote(patient.id);
    setConfirmNew(true);
  }, [patient.id]);
  const [toolbarDock, setToolbarDock] = useState<'bottom' | 'top'>(() => {
    try {
      return (localStorage.getItem('mediswift_toolbar_dock') as 'bottom' | 'top') || 'top';
    } catch {
      return 'top';
    }
  });

  const handleToggleToolbarDock = () => {
    setToolbarDock((prev) => {
      const next = prev === 'bottom' ? 'top' : 'bottom';
      try {
        localStorage.setItem('mediswift_toolbar_dock', next);
      } catch {}
      return next;
    });
  };

  const triggerNotification = (
    notif: { type?: 'success' | 'error' | 'warning' | 'info'; title?: string; message?: string } | string,
    typeParam?: 'success' | 'error' | 'warning' | 'info',
  ) => {
    if (typeof notif === 'string') {
      const t = typeParam || 'success';
      setToastNotification({ type: t, message: notif });
      if (props.triggerNotification) {
        props.triggerNotification(notif, t);
      }
    } else {
      const payload: { type: 'success' | 'error' | 'warning' | 'info'; title?: string; message?: string } = {
        type: notif.type || 'success',
        title: notif.title,
        message: notif.message,
      };
      setToastNotification(payload);
      if (props.triggerNotification) {
        props.triggerNotification(notif.message || notif.title || '', payload.type);
      }
    }
    setTimeout(() => {
      setToastNotification(null);
    }, 4000);
  };

  const legacyNota = typeof patient.notaMedica === 'string' ? patient.notaMedica : '';
  const hasData = useMemo(
    () => hasNotaData(patient.historiaClinicaNom004, legacyNota),
    [patient.historiaClinicaNom004, legacyNota],
  );
  const lock = useSectionLock(hasData, readOnly, patient.id);

  useExclusiveOverlay('nueva-nota-confirm', confirmNew, closeConfirmNew);
  useFocusTrap(confirmNew, confirmDialogRef, { onEscape: closeConfirmNew, initialFocusRef: confirmCancelRef });

  useEffect(() => subscribeClinicalNotes(patient.id, setNotes), [patient.id]);

  // Hub «+ NUEVA NOTA»: in-memory event + sessionStorage fallback (idempotent).
  useEffect(() => {
    if (peekForceNewNote(patient.id)) {
      openConfirmNew();
    }
    const onForce = (e: Event) => {
      const id = (e as CustomEvent<{ patientId?: string }>).detail?.patientId;
      if (id && id === patient.id) openConfirmNew();
    };
    window.addEventListener(FORCE_NEW_NOTE_EVENT, onForce);
    return () => window.removeEventListener(FORCE_NEW_NOTE_EVENT, onForce);
  }, [patient.id, openConfirmNew]);

  useEffect(() => {
    if (!confirmNew) {
      confirmOpenedRef.current = false;
      return;
    }
    clearForceNewNote(patient.id);
  }, [confirmNew, patient.id]);

  const noteKind = kindFromDocTipo('hc');
  const draftNote = notes.find((n) => n.status === 'borrador' && n.kind === noteKind);

  // Determina la modalidad clínica inicial según edad del paciente
  const autoModalidad = useMemo(() => {
    if (patient.edad != null) {
      if (patient.edad === 0) return 'rn';
      if (patient.edad < 18) return 'pediatrico';
    }
    return 'adulto';
  }, [patient.edad]);

  const [modalidad, setModalidad] = useState<'adulto' | 'pediatrico' | 'rn'>(
    nota.tipoModalidad || autoModalidad,
  );

  // Auditoría de calidad clínica en tiempo real mediante ClinicalEngine
  const audit = useMemo(
    () => ClinicalEngine.audit.auditExpediente(patient, nota, modalidad, profile),
    [patient, nota, modalidad, profile],
  );

  useEffect(() => {
    const parsed = parseNotaFromPatient(patient.historiaClinicaNom004, legacyNota);
    setNota(parsed);
    if (parsed.tipoModalidad) {
      setModalidad(parsed.tipoModalidad);
    }
  }, [patient.id, patient.historiaClinicaNom004, legacyNota]);

  // Escuchar eventos en vivo emitidos desde Ache-Swift
  useEffect(() => {
    const unsub = AcheSwiftSyncService.subscribe((msg) => {
      if (msg.type === 'ACHE_SWIFT_DATA_SAVED' && msg.payload) {
        const raw = msg.payload as Record<string, unknown>;
        const targetId = msg.patientId || raw.folio || raw.id;
        if (!targetId || targetId === patient.id) {
          const isEvolution = raw._doc_tipo === 'nota_evolucion' || raw.tipo_documento === 'nota_evolucion';
          if (!isEvolution) {
            const converted = acheSwiftToNom004(msg.payload as any);
            setNota((prev) => ({
              ...prev,
              ...converted,
            }));
            if (converted.tipoModalidad) {
              setModalidad(converted.tipoModalidad);
            }
          }
        }
      }
    });
    return unsub;
  }, [patient.id]);

  const fieldsLocked = lock.isLocked;

  // Documento nuevo / nota reabierta: no arrancar en edición bloqueada
  useEffect(() => {
    if (!readOnly && !patient.notaCerrada) {
      lock.startEdit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar paciente o estado de nota
  }, [patient.id, patient.notaCerrada, readOnly]);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'draft' | 'saved' | 'error'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const isFirstRender = useRef(true);
  const cloudDraftIdRef = useRef<string | undefined>(draftNote?.id);
  const dirtyRef = useRef(false);

  useEffect(() => {
    cloudDraftIdRef.current = draftNote?.id;
  }, [draftNote?.id]);

  // Dirty-guard: avisar al cerrar/recargar si hay borrador pendiente
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current || readOnly || fieldsLocked) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [readOnly, fieldsLocked]);

  // Autoguardado: local + payload Ache-Swift + borrador en nube (clinicalNotes)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (fieldsLocked || readOnly) return;

    dirtyRef.current = true;
    setAutosaveStatus('saving');
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const compiled = compileNotaMedicaText(nota);
          const payload: NotaMedicaNom004 = {
            ...nota,
            tipoModalidad: modalidad,
          };

          try {
            localStorage.setItem(
              `mediswift_draft_hc_${patient.id}`,
              JSON.stringify({ nota: payload, updatedAt: Date.now() }),
            );
          } catch {
            /* storage unavailable */
          }

          try {
            const asPayload = {
              id: patient.id,
              folio: patient.id,
              nombre: patient.nombre,
              edad: patient.edad,
              sexo: patient.sexo,
              aseguradora: patient.aseguradora,
              diagnostico: payload.diagnostico || patient.diagnostico,
              signos: patient.signosVitales,
              nota: compiled,
              hc: payload,
              timestamp: Date.now(),
              _sync_origin: 'mediswift_continuous_canvas',
            };
            localStorage.setItem('ache_swift_patient_payload', JSON.stringify(asPayload));
            sessionStorage.setItem('ache_swift_patient_payload', JSON.stringify(asPayload));
          } catch {
            /* storage unavailable */
          }

          // Soft VoBo: subir borrador a clinicalNotes (nube), no cierra la nota
          if (compiled.trim().length > 0 && profile) {
            try {
              const actor = actorFromProfile(profile);
              const id = await upsertDraftNote({
                patientId: patient.id,
                kind: noteKind,
                title: 'Historia clínica',
                body: compiled,
                autorNombre: actor.actorNombre,
                autorCedula: actor.actorCedula,
                autorUid: actor.actorUid,
                existingDraftId: cloudDraftIdRef.current,
              });
              cloudDraftIdRef.current = id;
            } catch (cloudErr) {
              console.warn('Autosave nube (clinicalNotes) diferido:', cloudErr);
            }
          }

          dirtyRef.current = false;
          setAutosaveStatus('draft');
          setLastSavedAt(new Date());
        } catch (err) {
          console.error('Error al guardar borrador:', err);
          setAutosaveStatus('error');
        }
      })();
    }, 1200);

    return () => clearTimeout(timer);
  }, [nota, modalidad, patient.id, fieldsLocked, readOnly, profile, noteKind]);

  const updateField = (key: keyof NotaMedicaNom004, value: string) => {
    setNota((prev) => {
      historyRef.current = [...historyRef.current.slice(-19), prev];
      futureRef.current = [];
      return { ...prev, [key]: value };
    });
  };

  const updateSiniestroField = (field: string, val: string) => {
    setNota((prev) => ({
      ...prev,
      siniestro: {
        ...(prev.siniestro || {}),
        [field]: val,
      },
    }));
  };

  const updateDemograficosField = (field: string, val: string) => {
    setNota((prev) => ({
      ...prev,
      demograficos: {
        ...(prev.demograficos || {}),
        [field]: val,
      },
    }));
  };

  const updateAhfStructured = (field: string, val: string) => {
    setNota((prev) => ({
      ...prev,
      ahfStructured: {
        ...(prev.ahfStructured || {}),
        [field]: val,
      },
    }));
  };

  const updateApnpStructured = (field: string, val: string) => {
    setNota((prev) => ({
      ...prev,
      apnpStructured: {
        ...(prev.apnpStructured || {}),
        [field]: val,
      },
    }));
  };

  const updateAppStructured = (field: string, val: string) => {
    setNota((prev) => ({
      ...prev,
      appStructured: {
        ...(prev.appStructured || {}),
        [field]: val,
      },
    }));
  };

  const updateAgoStructured = (field: string, val: string) => {
    setNota((prev) => ({
      ...prev,
      agoStructured: {
        ...(prev.agoStructured || {}),
        [field]: val,
      },
    }));
  };

  const updateIpasStructured = (field: string, val: string) => {
    setNota((prev) => ({
      ...prev,
      ipasStructured: {
        ...(prev.ipasStructured || {}),
        [field]: val,
      },
    }));
  };

  const updateEfStructured = (field: string, val: string) => {
    setNota((prev) => ({
      ...prev,
      efStructured: {
        ...(prev.efStructured || {}),
        [field]: val,
      },
    }));
  };

  const updatePediatricoField = (key: keyof PediatricoInfo, value: string) => {
    setNota((prev) => ({
      ...prev,
      pediatrico: {
        ...(prev.pediatrico || {}),
        [key]: value,
      },
    }));
  };

  const appendToField = (key: keyof NotaMedicaNom004, phrase: string) => {
    if (fieldsLocked) return;
    setNota((prev) => {
      const current = (prev[key] as string) || '';
      if (!current.trim()) return { ...prev, [key]: phrase };
      if (current.includes(phrase)) return prev;
      return { ...prev, [key]: `${current.trim().replace(/\.$/, '')}; ${phrase}.` };
    });
  };

  const setFieldDirect = (key: keyof NotaMedicaNom004, phrase: string) => {
    if (fieldsLocked) return;
    setNota((prev) => ({ ...prev, [key]: phrase }));
  };
  void setFieldDirect;

  const clearSection = (key: keyof NotaMedicaNom004) => {
    if (fieldsLocked) return;
    setNota((prev) => ({ ...prev, [key]: '' }));
  };
  void clearSection;

  // 1-Click Maestro «Autorellenar NEG»
  const handleAutorellenarNeg = () => {
    if (fieldsLocked) return;
    setNota((prev) => autorellenarNegados(prev));
    setShowNegFeedback(true);
    setTimeout(() => setShowNegFeedback(false), 2500);
  };

  const keepToolbarFocus = (e: { preventDefault: () => void }) => {
    e.preventDefault();
  };

  const handleApplyFormatting = (type: MarkdownFormat | 'upper' | 'h2' | 'h3') => {
    if (fieldsLocked) return;
    const targetKey = lastFocusedField;
    const textarea = activeTextareaRef.current;
    const currentVal = typeof nota[targetKey] === 'string' ? (nota[targetKey] as string) : '';

    let start = 0;
    let end = currentVal.length;

    if (textarea && typeof textarea.selectionStart === 'number' && typeof textarea.selectionEnd === 'number') {
      start = textarea.selectionStart;
      end = textarea.selectionEnd;
    }

    if (type === 'upper') {
      if (!currentVal.trim()) return;
      const selected = currentVal.slice(start, end);
      const target = selected || currentVal;
      const transformed = target.toUpperCase();
      const nextVal = selected
        ? currentVal.slice(0, start) + transformed + currentVal.slice(end)
        : transformed;
      updateField(targetKey, nextVal);
      if (textarea) {
        requestAnimationFrame(() => {
          textarea.focus();
          if (selected) textarea.setSelectionRange(start, start + transformed.length);
        });
      }
      return;
    }

    if (type === 'h2') {
      const res = applyMarkdownFormat(currentVal, start, end, 'heading');
      updateField(targetKey, res.text);
      if (textarea) {
        requestAnimationFrame(() => {
          textarea.focus();
          textarea.setSelectionRange(res.newStart, res.newEnd);
        });
      }
      return;
    }

    if (type === 'h3') {
      const before = currentVal.slice(0, start);
      const selected = currentVal.slice(start, end);
      const after = currentVal.slice(end);
      const lines = (selected || currentVal).split('\n');
      const h3Lines = lines.map((l) => (l.startsWith('### ') ? l.slice(4) : `### ${l}`)).join('\n');
      const nextText = selected ? before + h3Lines + after : h3Lines;
      const newStart = selected ? start : 0;
      const newEnd = newStart + h3Lines.length;
      updateField(targetKey, nextText);
      if (textarea) {
        requestAnimationFrame(() => {
          textarea.focus();
          textarea.setSelectionRange(newStart, newEnd);
        });
      }
      return;
    }

    const res = applyMarkdownFormat(currentVal, start, end, type);
    updateField(targetKey, res.text);
    if (textarea) {
      requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(res.newStart, res.newEnd);
      });
    }
  };

  const insertAtFocused = (block: string, fallback: keyof NotaMedicaNom004 = 'exploracionFisica') => {
    if (fieldsLocked) return;
    const targetKey =
      typeof nota[lastFocusedField] === 'string' ? lastFocusedField : fallback;
    const textarea = activeTextareaRef.current;
    const currentVal = typeof nota[targetKey] === 'string' ? (nota[targetKey] as string) : '';

    if (textarea && document.activeElement === textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const nextVal = currentVal.slice(0, start) + block + currentVal.slice(end);
      updateField(targetKey, nextVal);
      requestAnimationFrame(() => {
        textarea.focus();
        const nextCursor = start + block.length;
        textarea.setSelectionRange(nextCursor, nextCursor);
      });
    } else {
      updateField(targetKey, appendClinicalBlock(currentVal, block));
    }
  };

  const handleInsertVitals = () => {
    const sv = patient.signosVitales;
    insertAtFocused(
      formatVitalSignsBlock({
        ta: sv?.ta,
        fc: sv?.fc,
        fr: sv?.fr,
        temp: sv?.temp,
        satO2: sv?.satO2,
        glucosa: sv?.glucosa,
        peso: nota.somatometria?.peso,
        talla: nota.somatometria?.talla,
        imc: nota.somatometria?.imc,
      }),
      'exploracionFisica',
    );
  };

  const handleInsertExamTemplate = (variant?: 'adulto' | 'pediatrico' | 'rn') => {
    const selectedMod = variant || modalidad;
    insertAtFocused(NORMAL_EXAM_TEMPLATES[selectedMod] || NORMAL_EXAM_TEMPLATES.adulto, 'exploracionFisica');
  };

  const handleInsertPrescriptionTable = () => {
    const items = Array.isArray(patient.receta)
      ? (patient.receta as RecetaItem[]).map((r) => ({
          medicamento: r.medicamento,
          indicacion: r.indicacion,
        }))
      : [];
    insertAtFocused(`RECETA MÉDICA:\n${generatePrescriptionTable(items)}`, 'tratamientoPlan');
  };

  const handleUndo = () => {
    const prev = historyRef.current.pop();
    if (!prev) return;
    futureRef.current.push(nota);
    setNota(prev);
  };

  const handleRedo = () => {
    const next = futureRef.current.pop();
    if (!next) return;
    historyRef.current.push(nota);
    setNota(next);
  };

  const handleCie10Select = (codigo: string, diagnosticoLine: string) => {
    setNota((prev) => {
      const existing = prev.diagnostico?.trim() ?? '';
      const nextDiag = existing ? `${existing}\n${diagnosticoLine}` : diagnosticoLine;
      return { ...prev, codigoCie10: codigo, diagnostico: nextDiag };
    });
  };

  // SOAP Macros handler
  const handleApplySoapMacro = (macro: SoapMacro) => {
    if (fieldsLocked) return;
    setNota((prev) => ({
      ...prev,
      motivoConsulta: macro.motivoConsulta,
      padecimientoActual: macro.padecimientoActual,
      antecedentesHeredofamiliares: macro.antecedentesHeredofamiliares || prev.antecedentesHeredofamiliares,
      antecedentesPersonalesNoPatologicos: macro.antecedentesPersonalesNoPatologicos || prev.antecedentesPersonalesNoPatologicos,
      antecedentesPersonalesPatologicos: macro.antecedentesPersonalesPatologicos || prev.antecedentesPersonalesPatologicos,
      interrogatorioAparatosSistemas: macro.interrogatorioAparatosSistemas || prev.interrogatorioAparatosSistemas,
      exploracionFisica: macro.exploracionFisica,
      estudiosAuxiliares: macro.estudiosAuxiliares || prev.estudiosAuxiliares,
      codigoCie10: macro.diagnosticoCie10.codigo,
      diagnostico: `${macro.diagnosticoCie10.codigo} — ${macro.diagnosticoCie10.nombre}`,
      pronostico: macro.pronostico || prev.pronostico,
      tratamientoPlan: macro.planTratamiento,
    }));
  };

  // Emergency Order Bundles handler
  const handleApplyEmergencyBundle = (bundle: EmergencyBundle) => {
    if (fieldsLocked) return;
    setNota((prev) => ({
      ...prev,
      estudiosAuxiliares: prev.estudiosAuxiliares
        ? `${prev.estudiosAuxiliares}\n\n[${bundle.title}]\n• Labs: ${bundle.labStudies.join(', ')}\n• Imagen: ${bundle.imagingStudies.join(', ')}`
        : `[${bundle.title}]\n• Labs: ${bundle.labStudies.join(', ')}\n• Imagen: ${bundle.imagingStudies.join(', ')}`,
      tratamientoPlan: prev.tratamientoPlan
        ? `${prev.tratamientoPlan}\n\n${bundle.treatmentPlan}`
        : bundle.treatmentPlan,
    }));

    const curSolicitudes = patient.solicitudes || { lab: '', imaging: '' };
    const curLabs = curSolicitudes.lab ? curSolicitudes.lab.split('\n').filter(Boolean) : [];
    const curImgs = curSolicitudes.imaging ? curSolicitudes.imaging.split('\n').filter(Boolean) : [];
    const mergedLabs = Array.from(new Set([...curLabs, ...bundle.labStudies.map((s) => `• ${s}`)]));
    const mergedImgs = Array.from(new Set([...curImgs, ...bundle.imagingStudies.map((s) => `• ${s}`)]));

    onSave({
      id: patient.id,
      solicitudes: {
        ...curSolicitudes,
        lab: mergedLabs.join('\n'),
        imaging: mergedImgs.join('\n'),
        labNotas: curSolicitudes.labNotas ? `${curSolicitudes.labNotas}; ${bundle.defaultNotes}` : bundle.defaultNotes,
      },
    });
  };

  // High-Frequency Rx Regimens handler
  const handleApplyRxTemplate = (template: RxTemplate) => {
    if (fieldsLocked) return;
    setNota((prev) => ({
      ...prev,
      tratamientoPlan: prev.tratamientoPlan
        ? `${prev.tratamientoPlan}\n\n[${template.title}]\n${template.plainText}`
        : `[${template.title}]\n${template.plainText}`,
    }));

    const curReceta = patient.receta;
    let nextReceta: string | RecetaItem[] = curReceta as any;
    if (Array.isArray(curReceta)) {
      nextReceta = [...curReceta, ...template.items];
    } else if (typeof curReceta === 'string' && curReceta.trim()) {
      nextReceta = `${curReceta}\n${template.plainText}`;
    } else {
      nextReceta = template.items;
    }
    onSave({
      id: patient.id,
      receta: nextReceta,
    });
  };

  // Smooth scroll to section inside the workspace container without shifting the outer app
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    const container = mainScrollRef.current;
    if (el && container) {
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const targetScrollTop = container.scrollTop + (elRect.top - containerRect.top) - 16;
      container.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: 'smooth',
      });
      setActiveSectionId(id);

      // Crucial: prevent window from scrolling up or displacing the global header/banner
      if (typeof window !== 'undefined' && window.scrollY !== 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
    }
  };

  // Two-way Scroll Spy inside mainScrollRef container
  useEffect(() => {
    const sectionIds = [
      'sec-identificacion',
      'sec-motivo',
      'sec-padecimiento',
      'sec-ahf',
      'sec-apnp',
      'sec-app',
      'sec-ago',
      'sec-pediatria',
      'sec-ipas',
      'sec-exploracion',
      'sec-gabinete',
      'sec-cie10',
      'sec-plan',
      'sec-firma',
    ];

    const container = mainScrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      // Keep outer window anchored if any browser quirk attempted to scroll it
      if (typeof window !== 'undefined' && window.scrollY !== 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }

      const containerRect = container.getBoundingClientRect();
      const threshold = containerRect.top + 140;

      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const el = document.getElementById(sectionIds[i]);
        if (el) {
          const elRect = el.getBoundingClientRect();
          if (elRect.top <= threshold) {
            setActiveSectionId(sectionIds[i]);
            break;
          }
        }
      }
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  // Cálculo en vivo de Somatometría, IMC y Presión Arterial Media (PAM)
  const pesoNum = parseFloat(nota.somatometria?.peso || '');
  const tallaNum = parseFloat(nota.somatometria?.talla || '');
  const imcResult = useMemo(
    () => SomatometryEngine.calculateImc(pesoNum, tallaNum),
    [pesoNum, tallaNum],
  );

  const pamResult = useMemo(
    () => SomatometryEngine.calculatePam(patient.signosVitales?.ta || ''),
    [patient.signosVitales?.ta],
  );

  // Índice de Choque: FC / PAS (> 0.9 = Alerta de Shock)
  const shockIndex = useMemo(() => {
    const fc = parseFloat(patient.signosVitales?.fc || '');
    const taParts = (patient.signosVitales?.ta || '').split('/');
    const pas = parseFloat(taParts[0] || '');
    if (fc > 0 && pas > 0) {
      const idx = Math.round((fc / pas) * 100) / 100;
      return { val: idx, isShockRisk: idx > 0.9 };
    }
    return null;
  }, [patient.signosVitales?.fc, patient.signosVitales?.ta]);

  const handleSomatometriaChange = (field: 'peso' | 'talla' | 'cintura' | 'perimetroCefalico', val: string) => {
    setNota((prev) => {
      const som = { ...(prev.somatometria || {}), [field]: val };
      if (field === 'peso' || field === 'talla') {
        const p = parseFloat(field === 'peso' ? val : som.peso || '');
        const t = parseFloat(field === 'talla' ? val : som.talla || '');
        if (p > 0 && t > 0) {
          const tm = t > 3 ? t / 100 : t;
          som.imc = (p / (tm * tm)).toFixed(1);
        }
      }
      return { ...prev, somatometria: som };
    });
  };

  const onSavePatient = onSave;

  const handleConfirmNew = () => {
    if (readOnly || isManualSaving) {
      closeConfirmNew();
      return;
    }
    closeConfirmNew();

    const actor = actorFromProfile(profile);
    const snapshot = compileNotaMedicaText(nota);
    const emptyNota: NotaMedicaNom004 = {
      ...emptyNotaNom004(),
      tipoModalidad: autoModalidad,
    };

    setIsManualSaving(true);
    setAutosaveStatus('saving');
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
          kind: noteKind,
          title: 'Historia clínica',
          body: snapshot,
          autorNombre: actor.actorNombre,
          autorCedula: actor.actorCedula,
          autorUid: actor.actorUid,
        });
      }

      await upsertDraftNote({
        patientId: patient.id,
        kind: noteKind,
        title: 'Historia clínica',
        body: '',
        autorNombre: actor.actorNombre,
        autorCedula: actor.actorCedula,
        autorUid: actor.actorUid,
      });

      await onSavePatient({
        id: patient.id,
        historiaClinicaNom004: emptyNota,
        notaMedica: '',
        historiaClinicaCompleta: false,
        notaCerrada: false,
        bitacora: appendAudit(patient, {
          ...actor,
          action: 'nota',
          detalle: 'Cerró la nota previa e inició una nueva (5.10)',
        }),
      });

      try {
        localStorage.removeItem(`mediswift_draft_hc_${patient.id}`);
      } catch {
        /* storage unavailable */
      }
      historyRef.current = [];
      futureRef.current = [];
      setNota(emptyNota);
      setModalidad(autoModalidad);
      setActiveDocumentId('hc');
      setActiveSectionId('sec-identificacion');
      lock.startEdit();
      setAutosaveStatus('saved');
      setLastSavedAt(new Date());
      triggerNotification({
        type: 'success',
        title: 'Nueva nota iniciada',
        message: 'La nota previa se cerró y se abrió un documento nuevo.',
      });
      window.setTimeout(() => setAutosaveStatus('idle'), 2500);
    })()
      .catch((err: unknown) => {
        console.error('Error al iniciar nueva nota:', err);
        setAutosaveStatus('error');
        triggerNotification({
          type: 'error',
          title: 'No se pudo crear la nota',
          message: firestoreErrorMessage(err, 'No se pudo abrir un documento nuevo.'),
        });
      })
      .finally(() => setIsManualSaving(false));
  };

  const handleSave = async () => {
    setIsManualSaving(true);
    setAutosaveStatus('saving');
    try {
      const compiled = compileNotaMedicaText(nota);
      const complete = Object.values(nota).some((v) =>
        typeof v === 'string' ? v.trim().length > 0 : Boolean(v),
      );
      const payload: NotaMedicaNom004 = {
        ...nota,
        tipoModalidad: modalidad,
      };
      const updatedPatient = {
        id: patient.id,
        historiaClinicaNom004: payload,
        notaMedica: compiled,
        historiaClinicaCompleta: complete,
      };

      await onSavePatient(updatedPatient);

      // Sincronizar copia local del borrador
      try {
        localStorage.setItem(
          `mediswift_draft_hc_${patient.id}`,
          JSON.stringify({ nota: payload, updatedAt: Date.now() }),
        );
      } catch (e) {}

      dirtyRef.current = false;
      setAutosaveStatus('saved');
      setLastSavedAt(new Date());
      lock.lock();
      triggerNotification({
        type: 'success',
        title: 'Expediente Guardado',
        message: 'Historia clínica guardada y sincronizada correctamente en la nube.',
      });
    } catch (err: unknown) {
      console.error('Error al guardar expediente:', err);
      const errorMsg = firestoreErrorMessage(err, 'Error al guardar en el servidor');
      setAutosaveStatus('error');
      triggerNotification({
        type: 'error',
        title: 'Error al Guardar',
        message: errorMsg,
      });
    } finally {
      setIsManualSaving(false);
    }
  };

  const handleCancel = () => {
    setNota(parseNotaFromPatient(patient.historiaClinicaNom004, legacyNota));
    lock.cancelEdit();
  };

  const handlePrintCurrentDocument = () => {
    if (activeDocumentId && activeDocumentId !== 'hc') {
      const currentVals = customFormatValues[activeDocumentId] || {};
      const success = printOfficialByTemplateId(patient, activeDocumentId, currentVals, {
        profile,
        nota,
      });
      if (!success) {
        printAcheSwiftHistoriaClinica(patient, nota, profile);
      }
    } else {
      printAcheSwiftHistoriaClinica(patient, nota, profile);
    }
  };

  const handleSaveActiveFormat = () => {
    if (!activeTemplateDef) return;
    const currentVals = customFormatValues[activeDocumentId] || activeTemplateDef.defaultFields;
    try {
      const actor = actorFromProfile(profile);
      const event = makeClinicalEvent({
        type: 'otro',
        title: activeTemplateDef.title || activeTemplateDef.headerTitle,
        body: JSON.stringify(currentVals),
        createdBy: actor.actorNombre,
      });
      const updatedEvents = appendClinicalEvent(patient, event);
      const updatedBitacora = appendAudit(patient, {
        ...actor,
        action: 'edicion',
        detalle: `Registró documento clínico oficial: ${activeTemplateDef.title}`,
      });

      onSave({
        id: patient.id,
        eventosClinicos: updatedEvents,
        bitacora: updatedBitacora,
      });

      triggerNotification({
        type: 'success',
        title: 'Formato Guardado en Expediente',
        message: `«${activeTemplateDef.title}» guardado y asentado con éxito.`,
      });

      // Abrir automáticamente la vista previa oficial en popup lista para Ctrl+P
      setTimeout(() => {
        handlePrintCurrentDocument();
      }, 300);
    } catch (e) {
      console.error('Error al guardar formato en lienzo:', e);
      triggerNotification({
        type: 'error',
        title: 'Error al Guardar',
        message: 'No se pudo guardar el formato en el expediente.',
      });
    }
  };

  const isFemenino = patient.sexo === 'F';
  const isPedOrRn = modalidad === 'pediatrico' || modalidad === 'rn';

  // 14 Secciones Continuas de la Historia Clínica con estado dinámico de llenado
  const sectionNavList: SectionNavItem[] = useMemo(() => {
    // Referencia al array de secciones para auditoría estricta
    const _nomSectionsCount = NOM004_SECTIONS.length;
    void _nomSectionsCount;

    return [
      {
        id: 'sec-identificacion',
        num: 1,
        label: 'Identificación y Ficha Clínica',
        shortLabel: 'Identificación',
        isComplete: true,
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-motivo',
        nomKey: 'motivoConsulta',
        num: 2,
        label: 'Motivo y Padecimiento Actual',
        shortLabel: 'Motivo',
        isComplete: Boolean(nota.motivoConsulta?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-padecimiento',
        nomKey: 'padecimientoActual',
        num: 3,
        label: 'Padecimiento Actual',
        shortLabel: 'Padecimiento',
        isComplete: Boolean(nota.padecimientoActual?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-ahf',
        nomKey: 'antecedentesHeredofamiliares',
        num: 4,
        label: 'Heredofamiliares (AHF)',
        shortLabel: 'AHF',
        isComplete: Boolean(nota.antecedentesHeredofamiliares?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-apnp',
        nomKey: 'antecedentesPersonalesNoPatologicos',
        num: 5,
        label: 'No Patológicos (APNP)',
        shortLabel: 'APNP',
        isComplete: Boolean(nota.antecedentesPersonalesNoPatologicos?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-app',
        nomKey: 'antecedentesPersonalesPatologicos',
        num: 6,
        label: 'Patológicos (APP) & Alergias',
        shortLabel: 'APP & Alergias',
        isComplete: Boolean(nota.antecedentesPersonalesPatologicos?.trim() && (nota.alergias || '').trim()),
        isPartial: Boolean(nota.antecedentesPersonalesPatologicos?.trim() || (nota.alergias || '').trim()),
        isVisible: true,
      },
      {
        id: 'sec-ago',
        nomKey: 'antecedentesGinecoObstetricos',
        num: 7,
        label: 'Gineco-Obstétricos (AGO)',
        shortLabel: 'Gineco-Obstétricos',
        isComplete: isFemenino && !isPedOrRn ? Boolean(nota.antecedentesGinecoObstetricos?.trim()) : true,
        isPartial: isFemenino && !isPedOrRn && Boolean(nota.antecedentesGinecoObstetricos?.trim()),
        isVisible: isFemenino && !isPedOrRn,
      },
      {
        id: 'sec-pediatria',
        num: 8,
        label: modalidad === 'rn' ? 'Recién Nacido & Perinatal' : 'Pediátrico & Perinatal',
        shortLabel: modalidad === 'rn' ? 'Recién Nacido (RN)' : 'Pediátrico',
        isComplete: isPedOrRn
          ? Boolean(
              nota.pediatrico?.tutorNombre?.trim() ||
              nota.pediatrico?.semanasGestacion?.trim() ||
              nota.pediatrico?.apgar?.trim(),
            )
          : true,
        isPartial: isPedOrRn && Boolean(
          nota.pediatrico &&
            Object.values(nota.pediatrico).some((v) => String(v ?? '').trim().length > 0),
        ),
        isVisible: isPedOrRn,
      },
      {
        id: 'sec-ipas',
        nomKey: 'interrogatorioAparatosSistemas',
        num: 9,
        label: 'Aparatos y Sistemas (IPAS)',
        shortLabel: 'Aparatos y Sistemas',
        isComplete: Boolean(nota.interrogatorioAparatosSistemas?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-exploracion',
        nomKey: 'exploracionFisica',
        num: 10,
        label: 'Exploración Física & Somatometría',
        shortLabel: 'Exploración / Somatometría',
        isComplete: Boolean(nota.exploracionFisica?.trim() && (nota.somatometria?.peso || nota.somatometria?.talla)),
        isPartial: Boolean(nota.exploracionFisica?.trim() || nota.somatometria?.peso || nota.somatometria?.talla),
        isVisible: true,
      },
      {
        id: 'sec-gabinete',
        nomKey: 'estudiosAuxiliares',
        num: 11,
        label: 'Estudios de Laboratorio y Gabinete',
        shortLabel: 'Gabinete / Lab',
        isComplete: Boolean(nota.estudiosAuxiliares?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-cie10',
        nomKey: 'diagnostico',
        num: 12,
        label: 'Diagnósticos, CIE-10 & Auxiliares',
        shortLabel: 'Diagnóstico & CIE-10',
        isComplete: Boolean(nota.diagnostico?.trim() || nota.codigoCie10?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-plan',
        nomKey: 'tratamientoPlan',
        num: 13,
        label: 'Pronóstico & Plan Terapéutico',
        shortLabel: 'Plan de Tratamiento',
        isComplete: Boolean(nota.tratamientoPlan?.trim() && nota.pronostico?.trim()),
        isPartial: Boolean(nota.tratamientoPlan?.trim() || nota.pronostico?.trim()),
        isVisible: true,
      },
      {
        id: 'sec-firma',
        num: 14,
        label: 'Cierre y Firma Médica',
        shortLabel: 'Firma Médica',
        isComplete: Boolean(profile?.nombre && profile?.cedulaProfesional),
        isPartial: Boolean(profile?.nombre || profile?.cedulaProfesional),
        isVisible: true,
      },
    ];
  }, [nota, isFemenino, isPedOrRn, modalidad, profile?.nombre, profile?.cedulaProfesional]);

  const activeNavItems = sectionNavList.filter((s) => s.isVisible);
  const completedCount = activeNavItems.filter((s) => s.isComplete).length;
  const completionPercentage = Math.round(
    (completedCount / Math.max(1, activeNavItems.length)) * 100,
  );

  const alergiasTexto =
    typeof patient.alergias === 'string'
      ? patient.alergias
      : typeof nota.alergias === 'string'
        ? nota.alergias
        : '';

  const fieldLabels: Record<string, string> = {
    motivoConsulta: 'Motivo de Consulta',
    padecimientoActual: 'Padecimiento Actual',
    antecedentesHeredofamiliares: 'Heredofamiliares (AHF)',
    antecedentesPersonalesNoPatologicos: 'No Patológicos (APNP)',
    antecedentesPersonalesPatologicos: 'Patológicos (APP)',
    alergias: 'Alergias',
    antecedentesGinecoObstetricos: 'Gineco-Obstétricos (AGO)',
    interrogatorioAparatosSistemas: 'Aparatos y Sistemas (IPAS)',
    exploracionFisica: 'Exploración Física',
    estudiosAuxiliares: 'Laboratorio y Gabinete',
    diagnostico: 'Diagnóstico & CIE-10',
    codigoCie10: 'Código CIE-10',
    pronostico: 'Pronóstico',
    tratamientoPlan: 'Plan de Tratamiento',
    somatometria: 'Somatometría',
    tipoModalidad: 'Modalidad',
    pediatrico: 'Pediátrico',
  };
  const activeSectionLabel = fieldLabels[lastFocusedField as string] || 'Redacción Clínica';

  const handleFocusField = (key: keyof NotaMedicaNom004, el: HTMLTextAreaElement) => {
    activeTextareaRef.current = el;
    setLastFocusedField(key);
  };

  return (
    <div
      className={`flex flex-col w-full min-h-0 h-full ${
        isFullScreen ? `fixed inset-0 z-50 p-2 sm:p-3 overflow-hidden ${theme.bg}` : ''
      }`}
    >
      {/* =========================================================================
          CABECERA COMPACTA Y ERGONÓMICA DE ACCIONES CLÍNICAS (Ache-Swift Slim Bar)
          Reemplaza >400px de contenedores apilados por una barra unificada.
          ========================================================================= */}
      <header className="shrink-0 relative z-40 bg-white dark:bg-slate-900 border-b border-[#cbd5e1] dark:border-slate-800 px-2 py-1 space-y-1">
        <a
          href="#print-area"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-mdc-navy focus:text-white focus:text-xs focus:font-bold"
        >
          Saltar al formulario de historia clínica
        </a>
        <details className="group">
          <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-wide text-slate-500 px-1 py-0.5 list-none flex items-center gap-1.5 [&::-webkit-details-marker]:hidden">
            <span className="text-[#1F4E79]">Asistente y signos</span>
            <span className="text-slate-400 font-normal normal-case">· tocar para abrir</span>
          </summary>
          <div className="space-y-1.5 pt-1">
            <ClinicalCommandCenter
              patient={patient}
              theme={theme}
              readOnly={fieldsLocked}
              onApplySoapMacro={handleApplySoapMacro}
              onApplyEmergencyBundle={handleApplyEmergencyBundle}
              onApplyRxTemplate={handleApplyRxTemplate}
            />
            <TelemetryGlanceBar patient={patient} theme={theme} />
          </div>
        </details>

        {/* Fila Principal de Control Clínico: Modales, Acciones, Guardado y Herramientas */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {alergiasTexto.trim().length > 0 && (
              <span
                className="text-[11px] font-bold text-red-800 dark:text-red-200 bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-800 px-2 py-1 rounded-md truncate max-w-[220px]"
                role="status"
              >
                Alergias: {alergiasTexto}
              </span>
            )}

            {/* Selector de Modalidad Clínica */}
            <div
              className={`flex items-center gap-1 p-0.5 rounded-lg border ${theme.border} ${theme.panelAlt}`}
              role="group"
              aria-label="Modalidad de historia clínica"
            >
              <button
                type="button"
                onClick={() => setModalidad('adulto')}
                disabled={fieldsLocked}
                aria-pressed={modalidad === 'adulto'}
                className={`py-1 px-2.5 rounded-md text-xs font-bold transition flex items-center gap-1 min-h-[36px] ${
                  modalidad === 'adulto'
                    ? 'bg-[#0B2F64] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" aria-hidden />
                <span>Adulto</span>
              </button>
              <button
                type="button"
                onClick={() => setModalidad('pediatrico')}
                disabled={fieldsLocked}
                aria-pressed={modalidad === 'pediatrico'}
                className={`py-1 px-2.5 rounded-md text-xs font-bold transition flex items-center gap-1 min-h-[36px] ${
                  modalidad === 'pediatrico'
                    ? 'bg-[#1F4E79] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Heart className="w-3.5 h-3.5" aria-hidden />
                <span>Ped</span>
              </button>
              <button
                type="button"
                onClick={() => setModalidad('rn')}
                disabled={fieldsLocked}
                aria-pressed={modalidad === 'rn'}
                className={`py-1 px-2.5 rounded-md text-xs font-bold transition flex items-center gap-1 min-h-[36px] ${
                  modalidad === 'rn'
                    ? 'bg-[#2563eb] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Baby className="w-3.5 h-3.5" aria-hidden />
                <span>RN</span>
              </button>
            </div>

            {/* 1-Click Maestro «Autorellenar NEG» */}
            <button
              type="button"
              onClick={handleAutorellenarNeg}
              disabled={fieldsLocked}
              className="py-1.5 px-3 rounded-md bg-gradient-to-r from-[#0B2F64] to-[#1F4E79] hover:from-[#1F4E79] hover:to-[#2E75B6] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs disabled:opacity-50 min-h-[44px]"
              title="Rellena antecedentes negativos estándar en 1-click"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>NEG</span>
            </button>

            {/* Menú Desplegable de Formatos y Solicitudes */}
            <ClinicalActionDropdown
              patient={patient}
              profile={profile}
              nota={nota}
              theme={theme}
              buttonLabel="Formatos"
              onOpenFormatEditor={(id) => {
                if (id) {
                  setFormatEditorId(id);
                  handleSelectFormatInCanvas(id);
                } else {
                  setShowFormatEditorModal(true);
                }
              }}
            />

            {/* Herramientas Clínicas Rápidas */}
            <button
              type="button"
              onClick={() => setShowCalculatorsModal(true)}
              className={`p-2 rounded-md border min-h-[44px] min-w-[44px] ${theme.border} ${theme.panelAlt} text-amber-700 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800`}
              title="Calculadoras clínicas"
              aria-label="Abrir calculadoras clínicas"
            >
              <Zap className="w-4 h-4" aria-hidden />
            </button>

            <button
              type="button"
              onClick={() => setShowVademecumModal(true)}
              className={`p-2 rounded-md border min-h-[44px] min-w-[44px] ${theme.border} ${theme.panelAlt} text-[#1F4E79] dark:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800`}
              title="Vademécum"
              aria-label="Abrir vademécum"
            >
              <BookOpen className="w-4 h-4" aria-hidden />
            </button>

            <button
              type="button"
              onClick={() => setShowResumenModal(true)}
              className={`p-2 rounded-md border min-h-[44px] min-w-[44px] ${theme.border} ${theme.panelAlt} ${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`}
              title="Resumen clínico SOAP"
              aria-label="Abrir resumen clínico SOAP"
            >
              <FileText className="w-4 h-4" aria-hidden />
            </button>

            <button
              type="button"
              onClick={() => downloadHistoriaClinicaDocx({ ...patient, historiaClinicaNom004: nota }, profile, nota)}
              className={`p-2 rounded-md border min-h-[44px] min-w-[44px] ${theme.border} ${theme.panelAlt} ${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`}
              title="Descargar Word"
              aria-label="Descargar historia clínica en Word"
            >
              <Download className="w-4 h-4" aria-hidden />
            </button>

            <button
              type="button"
              onClick={() => ClinicalEngine.pdf.exportAndPreviewPdf(patient, nota, profile)}
              className="px-2.5 py-1.5 rounded-md text-xs font-bold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 min-h-[44px]"
              title="Generar y previsualizar expediente clínico oficial en PDF"
            >
              <Printer className="w-3.5 h-3.5 text-[#1F4E79] dark:text-blue-400" />
              <span>PDF Oficial</span>
            </button>
          </div>

          {/* Bloque Derecho: Estado de Guardado + Bloqueo/Edición + Fullscreen */}
          <div className="flex items-center gap-2">
            {/* Indicador de Autoguardado Continuo */}
            <div
              className="text-xs font-medium"
              role="status"
              aria-live={autosaveStatus === 'error' ? 'assertive' : 'polite'}
              aria-atomic="true"
            >
              {autosaveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 animate-pulse text-[11px]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />
                  Guardando…
                </span>
              )}
              {autosaveStatus === 'draft' && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-slate-500/10 border border-slate-400/30 text-slate-600 dark:text-slate-300 text-[11px]"
                  title="Borrador solo en este dispositivo; use Guardar para persistir en el expediente"
                >
                  Borrador local{lastSavedAt && ` (${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`}
                </span>
              )}
              {autosaveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[11px]">
                  <CheckCircle className="w-3.5 h-3.5" aria-hidden />
                  Guardado{lastSavedAt && ` (${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`}
                </span>
              )}
              {autosaveStatus === 'error' && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[11px]"
                  title="Error al guardar datos en el servidor"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" aria-hidden />
                  Error
                </span>
              )}
              {autosaveStatus === 'idle' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-slate-500 text-[11px]">
                  Sin cambios pendientes
                </span>
              )}
            </div>

            {/* Acciones de Edición y Guardado de la Sección */}
            <SectionLockActions
              isLocked={lock.isLocked}
              canEdit={lock.canEdit}
              editing={lock.editing}
              onEdit={lock.startEdit}
              onCancel={handleCancel}
              onSave={handleSave}
              saveLabel={isManualSaving ? 'Guardando…' : 'Guardar'}
            />

            {/* Botón de Pantalla Completa Focus */}
            <button
              type="button"
              onClick={() => setIsFullScreen((prev) => !prev)}
              className="p-2 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition border border-slate-300 dark:border-slate-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
              title={isFullScreen ? 'Salir de pantalla completa' : 'Modo Focus / Pantalla Completa'}
              aria-label={isFullScreen ? 'Salir de pantalla completa' : 'Ampliar historia clínica a pantalla completa'}
              aria-pressed={isFullScreen}
            >
              {isFullScreen ? <Minimize className="w-4 h-4" aria-hidden /> : <Maximize className="w-4 h-4" aria-hidden />}
            </button>
          </div>
        </div>

        {/* La barra de formato vive en ClinicalEditorToolbar sobre el papel; no duplicar aquí. */}
        {false && !fieldsLocked && (
          <div
            className="hc-toolbar flex flex-wrap items-center justify-between gap-1 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-xs"
            role="toolbar"
            aria-label="Herramientas de redacción clínica"
          >
            <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap">
              <span className="text-[10px] text-slate-400 font-bold px-1 uppercase tracking-wider">Formato:</span>
              {[
                { type: 'bold' as const, label: 'B', title: 'Negrita' },
                { type: 'italic' as const, label: 'I', title: 'Cursiva' },
                { type: 'bullet' as const, label: '•', title: 'Viñetas' },
                { type: 'number' as const, label: '1.', title: 'Lista numerada' },
                { type: 'heading' as const, label: 'H', title: 'Título de sección' },
              ].map((btn) => (
                <button
                  key={btn.type}
                  type="button"
                  onMouseDown={keepToolbarFocus}
                  onClick={() => handleApplyFormatting(btn.type)}
                  className="px-2 py-1 min-h-[28px] rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-black text-xs border border-slate-200 dark:border-slate-700"
                  title={btn.title}
                >
                  {btn.label}
                </button>
              ))}

              <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />

              <button
                type="button"
                onMouseDown={keepToolbarFocus}
                onClick={handleInsertVitals}
                className="px-2 py-1 min-h-[28px] rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] border border-slate-200 dark:border-slate-700"
                title="Insertar signos vitales"
              >
                SV
              </button>
              <button
                type="button"
                onMouseDown={keepToolbarFocus}
                onClick={() => handleInsertExamTemplate()}
                className="px-2 py-1 min-h-[28px] rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] border border-slate-200 dark:border-slate-700"
                title="Plantilla de exploración física normal"
              >
                EF
              </button>
              <button
                type="button"
                onMouseDown={keepToolbarFocus}
                onClick={handleInsertPrescriptionTable}
                className="px-2 py-1 min-h-[28px] rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] border border-slate-200 dark:border-slate-700"
                title="Insertar tabla de receta"
              >
                Rx
              </button>

              <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />

              <button
                type="button"
                onMouseDown={keepToolbarFocus}
                onClick={handleUndo}
                className="px-2 py-1 min-h-[28px] rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] border border-slate-200 dark:border-slate-700"
                title="Deshacer"
              >
                ↺
              </button>
              <button
                type="button"
                onMouseDown={keepToolbarFocus}
                onClick={handleRedo}
                className="px-2 py-1 min-h-[28px] rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] border border-slate-200 dark:border-slate-700"
                title="Rehacer"
              >
                ↻
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAuditDetails((p) => !p)}
              className="text-[11px] font-bold text-[#0B2F64] dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Auditoría: {audit.score}%</span>
            </button>
          </div>
        )}

        {/* Auditoría desplegable */}
        {showAuditDetails && (
          <div className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2 animate-in fade-in">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
              <span className="flex items-center gap-1.5">
                <Info className="w-4 h-4 text-[#0B2F64] dark:text-blue-400" />
                <span>Auditoría de Calidad del Expediente Clínico</span>
              </span>
              <span className="font-mono text-[#0B2F64] dark:text-blue-400">{audit.score}% de cumplimiento</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-700 text-xs">
              {audit.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-1.5 rounded bg-slate-50 dark:bg-slate-900/60">
                  <span className="truncate pr-2 text-slate-600 dark:text-slate-300">{item.label}</span>
                  <span className={item.cumplido ? 'text-emerald-600 font-black' : 'text-rose-600 font-bold'}>
                    {item.cumplido ? '✓' : '✗'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Feedback de Autorellenar NEG */}
        {showNegFeedback && (
          <div className="p-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold text-center animate-in fade-in flex items-center justify-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            <span>Antecedentes negativos aplicados correctamente en todas las secciones</span>
          </div>
        )}
      </header>

      {/* =========================================================================
          ESCRITORIO CLÍNICO Y LIENZO CONTINUO DE EXPEDIENTE (Ache-Swift White Paper)
          Escritorio: #f1f5f9 con layout dual (Rail vertical izquierdo + Hoja blanca continua)
          ========================================================================= */}
      <main ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto w-full p-1 sm:p-2 md:p-3 hc-desk bg-slate-100 dark:bg-slate-950">
        <div className={`w-full ${isSplitInsuranceOpen ? 'max-w-[1680px]' : 'max-w-[1360px]'} mx-auto min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start`}>

          {/* COLUMNA IZQUIERDA: PANEL LATERAL DE NAVEGACIÓN (ClinicalSectionNavRail) */}
          <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 lg:sticky lg:top-1 w-full shrink-0 z-10 space-y-2">
            <ClinicalSectionNavRail
              sections={sectionNavList}
              activeSectionId={activeSectionId}
              onSectionClick={scrollToSection}
              completedCount={completedCount}
              totalCount={activeNavItems.length}
              completionPercentage={completionPercentage}
              patient={patient}
              theme={theme}
              extraControls={
                <div className="space-y-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Formato Activo en Lienzo:
                    </label>
                    <select
                      value={activeDocumentId}
                      onChange={(e) => {
                        handleSelectFormatInCanvas(e.target.value);
                        lock.startEdit();
                      }}
                      className="w-full text-xs font-bold py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-[#1F4E79]"
                      title="Cambiar formato activo en el lienzo de papel blanco"
                    >
                      <option value="hc">📄 1. Historia Clínica</option>
                      <optgroup label="Solicitudes Médicas">
                        {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'solicitudes').map((t) => (
                          <option key={t.id} value={t.id}>
                            🔬 {t.title}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Notas Clínicas">
                        {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'notas').map((t) => (
                          <option key={t.id} value={t.id}>
                            📝 {t.title}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsSplitInsuranceOpen((prev) => !prev)}
                    className={`w-full py-1.5 px-2 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
                      isSplitInsuranceOpen
                        ? 'bg-[#1F4E79] text-white border-[#1F4E79]'
                        : 'bg-white dark:bg-slate-800 text-[#1F4E79] dark:text-blue-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                    title="Abre el informe oficial de aseguradora en tiempo real al 50%"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>{isSplitInsuranceOpen ? 'Cerrar Split' : 'Split Aseguradora'}</span>
                  </button>
                </div>
              }
            />

            {/* Accesibilidad y metadatos de auditoría estricta */}
            <div className="sr-only">
              {activeNavItems.map((sec) => (
                <span key={sec.id}>
                  {sec.num}: {sec.shortLabel} {sec.isComplete && <CheckCircle />}
                </span>
              ))}
            </div>
          </aside>

          {/* NAVEGADOR DE SECCIONES COMPACTO HORIZONTAL PARA MÓVILES Y PANTALLAS PEQUEÑAS (< lg) */}
          <div className="block lg:hidden w-full sticky top-0 z-20 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-md pb-1.5 pt-0.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 px-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[9px] font-black uppercase text-teal-600 dark:text-teal-400 pl-1.5 shrink-0">
                Secciones:
              </span>
              {activeNavItems.map((sec) => {
                const isActive = activeSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold shrink-0 transition flex items-center gap-1 ${
                      isActive
                        ? 'bg-[#1F4E79] text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{sec.num}.</span>
                    <span className="truncate max-w-[100px]">{sec.shortLabel}</span>
                    {sec.isComplete && <span className="text-emerald-400 text-[10px]">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* COLUMNA DERECHA / PRINCIPAL: HOJA CLÍNICA CONTINUA DE PAPEL BLANCO (.hc-sheet) */}
          <div className="lg:col-span-8 xl:col-span-9 min-w-0 w-full space-y-3">
            {/* Barra de Herramientas de Edición Médica Contextual Sticky (R2) */}
            {toolbarDock === 'top' && (
              <ClinicalEditorToolbar
                activeFieldKey={lastFocusedField}
                activeFieldLabel={activeSectionLabel}
                readOnly={fieldsLocked}
                canUndo={historyRef.current.length > 0}
                canRedo={futureRef.current.length > 0}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onApplyFormat={handleApplyFormatting}
                onInsertVitals={handleInsertVitals}
                onOpenCie10={() => setShowCie10ContextModal(true)}
                onInsertEfNormal={handleInsertExamTemplate}
                onInsertPrescription={handleInsertPrescriptionTable}
                onAutorellenarNeg={handleAutorellenarNeg}
                autosaveStatus={autosaveStatus === 'draft' ? 'idle' : autosaveStatus}
                lastSavedAt={lastSavedAt}
                onManualSave={activeTemplateDef ? handleSaveActiveFormat : handleSave}
                isManualSaving={isManualSaving}
                onPrint={handlePrintCurrentDocument}
                modalidad={modalidad}
                dockPosition={toolbarDock}
                onToggleDock={handleToggleToolbarDock}
                theme={theme}
              />
            )}

            <div className={`grid grid-cols-1 ${isSplitInsuranceOpen ? 'xl:grid-cols-2 gap-4' : 'gap-3'} items-start`}>
              <div className="min-w-0 w-full space-y-3">
                <LetterSheetCanvas id="print-area">
                  {activeTemplateDef ? (
                    <div className="space-y-3">
                      {/* Hoja nativa del formato oficial seleccionado */}
                      <AcheSwiftDocumentSheet
                        template={activeTemplateDef}
                        values={customFormatValues[activeDocumentId] || activeTemplateDef.defaultFields}
                        patient={patient}
                        profile={profile}
                        onChange={handleFormatValueChange}
                        readOnly={fieldsLocked}
                      />
                    </div>
                  ) : (
                    <div className="w-full space-y-4">
              <div className="flex items-center gap-2 border-b-[2.5px] border-[#1F4E79] pb-1.5">
                <img
                  src={logoMedicaCiudadUrl}
                  alt={HOSPITAL_NAME}
                  className="h-10 sm:h-12 w-auto object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[#1F4E79] font-black text-[15px] sm:text-[18px] uppercase tracking-tight leading-tight">
                    {HOSPITAL_NAME.replace(/^Hospital\s+/i, '')}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {HOSPITAL_TAGLINE.split('—')[0].trim()}
                  </div>
                </div>
                <h2 className="ml-auto hidden sm:block text-[#1F4E79] font-black text-lg uppercase tracking-wide">
                  Historia Clínica
                </h2>
              </div>

              {/* =================================================================
                  SECCIÓN 1: IDENTIFICACIÓN DEL PACIENTE & FICHA CLÍNICA
                  ================================================================= */}
              <section id="sec-identificacion" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">1</span>
                    <span>1. FICHA DE IDENTIFICACIÓN</span>
                  </div>
                  <span className="text-[11px] font-mono text-white/80">Folio: {patient.id}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Nombre Completo</label>
                    <div className="px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">{patient.nombre || '—'}</div>
                  </div>
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Edad y Sexo</label>
                    <div className="px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">{ageLabel(patient)} · {patient.sexo || '—'}</div>
                  </div>
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Aseguradora / Empresa</label>
                    <div className="px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">{patient.aseguradora || 'Particular'}</div>
                  </div>
                  <div className="flex flex-col border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Póliza / Siniestro</label>
                    <div className="px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                      {patient.poliza || patient.siniestro ? `${patient.poliza || '—'} / ${patient.siniestro || '—'}` : 'N/A'}
                    </div>
                  </div>

                  {/* Campos Siniestro / Aseguradora AcheSwift */}
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9.5px] uppercase px-2 py-0.5">No. Siniestro</label>
                    <input
                      type="text"
                      value={nota.siniestro?.nSiniestro || ''}
                      onChange={(e) => updateSiniestroField('nSiniestro', e.target.value)}
                      readOnly={fieldsLocked}
                      placeholder="Ej. SIN-2026-001"
                      className="px-2 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                    />
                  </div>
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9.5px] uppercase px-2 py-0.5">No. Reporte</label>
                    <input
                      type="text"
                      value={nota.siniestro?.nReporte || ''}
                      onChange={(e) => updateSiniestroField('nReporte', e.target.value)}
                      readOnly={fieldsLocked}
                      placeholder="Ej. REP-8942"
                      className="px-2 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                    />
                  </div>
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9.5px] uppercase px-2 py-0.5">Fecha de Ocurrido</label>
                    <input
                      type="text"
                      value={nota.siniestro?.fechaOcurrido || ''}
                      onChange={(e) => updateSiniestroField('fechaOcurrido', e.target.value)}
                      readOnly={fieldsLocked}
                      placeholder="DD/MM/AAAA"
                      className="px-2 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                    />
                  </div>
                  <div className="flex flex-col border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9.5px] uppercase px-2 py-0.5">Cinemática del Trauma</label>
                    <input
                      type="text"
                      value={nota.siniestro?.cinematica || ''}
                      onChange={(e) => updateSiniestroField('cinematica', e.target.value)}
                      readOnly={fieldsLocked}
                      placeholder="Ej. Colisión por alcance"
                      className="px-2 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                    />
                  </div>

                  {/* Demográficos adicionales AcheSwift */}
                  <div className="flex flex-col border-r border-b sm:border-b-0 border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9.5px] uppercase px-2 py-0.5">Teléfono / Contacto</label>
                    <input
                      type="text"
                      value={nota.demograficos?.tel || ''}
                      onChange={(e) => updateDemograficosField('tel', e.target.value)}
                      readOnly={fieldsLocked}
                      placeholder="Ej. 686-123-4567"
                      className="px-2 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                    />
                  </div>
                  <div className="flex flex-col border-r border-b sm:border-b-0 border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9.5px] uppercase px-2 py-0.5">Ocupación</label>
                    <input
                      type="text"
                      value={nota.demograficos?.ocupacion || ''}
                      onChange={(e) => updateDemograficosField('ocupacion', e.target.value)}
                      readOnly={fieldsLocked}
                      placeholder="Ej. Empleado / Conductor"
                      className="px-2 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                    />
                  </div>
                  <div className="flex flex-col border-r border-b sm:border-b-0 border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9.5px] uppercase px-2 py-0.5">Estado Civil</label>
                    <input
                      type="text"
                      value={nota.demograficos?.ecivil || ''}
                      onChange={(e) => updateDemograficosField('ecivil', e.target.value)}
                      readOnly={fieldsLocked}
                      placeholder="Soltero(a) / Casado(a)"
                      className="px-2 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                    />
                  </div>
                  <div className="flex flex-col min-h-0">
                    <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9.5px] uppercase px-2 py-0.5">Grupo y Rh</label>
                    <input
                      type="text"
                      value={nota.demograficos?.hemotipo || ''}
                      onChange={(e) => updateDemograficosField('hemotipo', e.target.value)}
                      readOnly={fieldsLocked}
                      placeholder="Ej. O+, A+, B+"
                      className="px-2 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                    />
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 2: MOTIVO DE CONSULTA
                  ================================================================= */}
              <section id="sec-motivo" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">2</span>
                    <span>2. MOTIVO DE CONSULTA</span>
                  </div>
                </div>

                {!fieldsLocked && (
                  <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase text-white/90">Sugerencias:</span>
                    {['Dolor precordial', 'Cervicalgia post-colisión', 'Dolor abdominal agudo', 'Traumatismo / Caída', 'Fiebre / Disnea'].map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => appendToField('motivoConsulta', sug)}
                        className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/30 text-white text-[11px] font-semibold transition"
                      >
                        + {sug}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Motivo de Consulta / Ingreso</label>
                    <textarea
                      value={nota.motivoConsulta}
                      onChange={(e) => updateField('motivoConsulta', e.target.value)}
                      onFocus={(e) => handleFocusField('motivoConsulta', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={2}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Ej. Dolor torácico opresivo de 2 horas de evolución"
                    />
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 3: PADECIMIENTO ACTUAL
                  ================================================================= */}
              <section id="sec-padecimiento" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">3</span>
                  <span>3. PADECIMIENTO ACTUAL</span>
                </div>

                <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 font-medium">
                  Semiología, cronología, intensidad del dolor y síntomas acompañantes
                </div>

                <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Descripción Detallada del Padecimiento Actual</label>
                    <textarea
                      value={nota.padecimientoActual}
                      onChange={(e) => updateField('padecimientoActual', e.target.value)}
                      onFocus={(e) => handleFocusField('padecimientoActual', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={4}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Inicio, evolución, características del síntoma, intensidad (EVA), síntomas acompañantes y tratamientos previos..."
                    />
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 4: ANTECEDENTES HEREDOFAMILIARES (AHF)
                  ================================================================= */}
              <section id="sec-ahf" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">4</span>
                  <span>4. ANTECEDENTES HEREDOFAMILIARES (AHF)</span>
                </div>

                {!fieldsLocked && (
                  <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase text-white/90">Accesos Rápidos:</span>
                    {[
                      { label: 'DM2', text: 'Madre/Padre con Diabetes Mellitus' },
                      { label: 'HTA', text: 'Carga genética para Hipertensión Arterial' },
                      { label: 'Cardiopatía', text: 'Cardiopatía isquémica en familiar de 1er grado' },
                      { label: 'Cáncer', text: 'Antecedente oncológico familiar en línea directa' },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => appendToField('antecedentesHeredofamiliares', chip.text)}
                        className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/30 text-white text-[11px] font-semibold transition"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Diabetes, HTA, Cardiopatías, Cáncer, Nefropatías en línea directa</label>
                    <textarea
                      value={nota.antecedentesHeredofamiliares}
                      onChange={(e) => updateField('antecedentesHeredofamiliares', e.target.value)}
                      onFocus={(e) => handleFocusField('antecedentesHeredofamiliares', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={2}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Diabetes, HTA, Cardiopatías, Cáncer, Nefropatías en línea directa..."
                    />
                  </div>

                  {/* 10 Campos Específicos AHF AcheSwift */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-0 border-t border-[#bcd] dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/20 text-xs">
                    {[
                      { key: 'dm', label: 'Diabetes (DM)' },
                      { key: 'hta', label: 'Hipertensión (HTA)' },
                      { key: 'cardio', label: 'Cardiopatías' },
                      { key: 'tiroides', label: 'Tiroideos' },
                      { key: 'ca', label: 'Neoplasias / Cáncer' },
                      { key: 'nefro', label: 'Nefropatías' },
                      { key: 'mental', label: 'Enf. Mentales' },
                      { key: 'tb', label: 'Tuberculosis' },
                      { key: 'asma', label: 'Asma / Alergias' },
                      { key: 'otros', label: 'Otros Hereditarios' },
                    ].map((item, idx) => (
                      <div
                        key={item.key}
                        className={`flex flex-col border-b sm:border-b-0 ${
                          idx % 5 !== 4 ? 'border-r' : ''
                        } border-[#bcd] dark:border-slate-700 min-h-0`}
                      >
                        <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9px] uppercase px-1.5 py-0.5 truncate">
                          {item.label}
                        </label>
                        <input
                          type="text"
                          value={(nota.ahfStructured as any)?.[item.key] || ''}
                          onChange={(e) => updateAhfStructured(item.key, e.target.value)}
                          readOnly={fieldsLocked}
                          placeholder="Negado / Familiar"
                          className="px-1.5 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 5: ANTECEDENTES PERSONALES NO PATOLÓGICOS (APNP)
                  ================================================================= */}
              <section id="sec-apnp" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">5</span>
                  <span>5. ANTECEDENTES PERSONALES NO PATOLÓGICOS (APNP)</span>
                </div>

                {!fieldsLocked && (
                  <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase text-white/90">Accesos Rápidos:</span>
                    {[
                      { label: 'Tabaquismo (+)', text: 'Tabaquismo positivo activo' },
                      { label: 'Alcoholismo (+)', text: 'Alcoholismo ocasional / social' },
                      { label: 'Vacunas al día', text: 'Esquema nacional de vacunación completo' },
                      { label: 'Vivienda con servicios', text: 'Habitación con servicios básicos completos' },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => appendToField('antecedentesPersonalesNoPatologicos', chip.text)}
                        className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/30 text-white text-[11px] font-semibold transition"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Vivienda, higiene, dieta, tabaquismo, alcoholismo, toxicomanías</label>
                    <textarea
                      value={nota.antecedentesPersonalesNoPatologicos}
                      onChange={(e) => updateField('antecedentesPersonalesNoPatologicos', e.target.value)}
                      onFocus={(e) => handleFocusField('antecedentesPersonalesNoPatologicos', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={2}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Vivienda y servicios, higiene, dieta, tabaquismo, alcoholismo, toxicomanías..."
                    />
                  </div>

                  {/* 12 Campos Específicos APNP AcheSwift */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-0 border-t border-[#bcd] dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/20 text-xs">
                    {[
                      { key: 'higiene', label: 'Higiene Personal' },
                      { key: 'alim', label: 'Alimentación' },
                      { key: 'bano', label: 'Baño / Frecuencia' },
                      { key: 'dientes', label: 'Aseo Dental' },
                      { key: 'ropa', label: 'Cambio de Ropa' },
                      { key: 'vivienda', label: 'Tipo Vivienda' },
                      { key: 'hab', label: 'Habitaciones' },
                      { key: 'zona', label: 'Zona / Servicios' },
                      { key: 'tabaco', label: 'Tabaquismo' },
                      { key: 'alcohol', label: 'Alcoholismo' },
                      { key: 'drogas', label: 'Toxicomanías' },
                      { key: 'otros', label: 'Otros APNP' },
                    ].map((item, idx) => (
                      <div
                        key={item.key}
                        className={`flex flex-col border-b ${
                          idx % 6 !== 5 ? 'border-r' : ''
                        } border-[#bcd] dark:border-slate-700 min-h-0`}
                      >
                        <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9px] uppercase px-1.5 py-0.5 truncate">
                          {item.label}
                        </label>
                        <input
                          type="text"
                          value={(nota.apnpStructured as any)?.[item.key] || ''}
                          onChange={(e) => updateApnpStructured(item.key, e.target.value)}
                          readOnly={fieldsLocked}
                          placeholder="Adecuado / Negado"
                          className="px-1.5 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 6: ANTECEDENTES PERSONALES PATOLÓGICOS (APP) & ALERGIAS
                  ================================================================= */}
              <section id="sec-app" className="hc-section space-y-0 scroll-mt-[56px]">
                {/* Ancla secundaria para tests */}
                <div id="sec-antecedentes" className="sr-only" />

                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">6</span>
                  <span>6. ANTECEDENTES PERSONALES PATOLÓGICOS (APP) & ALERGIAS</span>
                </div>

                {!fieldsLocked && (
                  <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase text-white/90">Accesos Rápidos:</span>
                    {[
                      { label: 'DM2 (+)', text: 'Diabetes Mellitus tipo 2 en tratamiento farmacológico' },
                      { label: 'HTA (+)', text: 'Hipertensión Arterial sistémica bajo control médico' },
                      { label: 'Cirugías (+)', text: 'Quirúrgicos previos documentados sin complicaciones' },
                      { label: 'Transfusiones (-)', text: 'Transfusionales interrogados y negados' },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => appendToField('antecedentesPersonalesPatologicos', chip.text)}
                        className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/30 text-white text-[11px] font-semibold transition"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col border-b md:border-b-0 md:border-r border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Enfermedades Crónicas, Quirúrgicos, Traumatismos</label>
                    <textarea
                      value={nota.antecedentesPersonalesPatologicos}
                      onChange={(e) => updateField('antecedentesPersonalesPatologicos', e.target.value)}
                      onFocus={(e) => handleFocusField('antecedentesPersonalesPatologicos', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={3}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Enfermedades crónicas (DM2, HTA), quirúrgicos, traumatismos, transfusiones..."
                    />
                  </div>
                  <div className="flex flex-col min-h-0 bg-red-50/30 dark:bg-red-950/20">
                    <div className="flex items-center justify-between bg-red-100 dark:bg-red-950/60 px-2 py-0.5">
                      <label className="text-red-900 dark:text-red-300 font-bold text-[10px] uppercase flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                        <span>Alergias Medicamentosas y Alimentarias</span>
                      </label>
                      {!fieldsLocked && (
                        <button
                          type="button"
                          onClick={() => updateField('alergias', 'Negadas (alergias a medicamentos, alimentos y sustancias de contacto interrogadas y negadas).')}
                          className="text-[10px] font-bold text-red-700 dark:text-red-400 hover:underline"
                        >
                          [Alergias Negadas]
                        </button>
                      )}
                    </div>
                    <textarea
                      value={nota.alergias || ''}
                      onChange={(e) => updateField('alergias', e.target.value)}
                      onFocus={(e) => handleFocusField('alergias', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={3}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm font-semibold text-red-900 dark:text-red-200 focus:bg-red-50/60 dark:focus:bg-red-950/40 outline-none resize-none transition"
                      placeholder="Ej. Penicilina, AINEs, Sulfas, Mariscos (o 'Negadas')"
                    />
                  </div>
                </div>

                {/* 12 Campos Específicos APP AcheSwift */}
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-0 border-x border-b border-[#1F4E79] bg-slate-50/50 dark:bg-slate-800/20 text-xs">
                  {[
                    { key: 'cirugias', label: 'Quirúrgicos' },
                    { key: 'hosp', label: 'Hospitalizaciones' },
                    { key: 'dm', label: 'Diabetes (DM)' },
                    { key: 'hta', label: 'Hipertensión (HTA)' },
                    { key: 'tiroides', label: 'Tiroideos' },
                    { key: 'ca', label: 'Neoplasias' },
                    { key: 'alergias', label: 'Alergias Espec.' },
                    { key: 'trauma', label: 'Traumáticos' },
                    { key: 'transf', label: 'Transfusiones' },
                    { key: 'infec', label: 'Infecciosos' },
                    { key: 'meds', label: 'Meds Actuales' },
                    { key: 'otros', label: 'Otros APP' },
                  ].map((item, idx) => (
                    <div
                      key={item.key}
                      className={`flex flex-col border-b ${
                        idx % 6 !== 5 ? 'border-r' : ''
                      } border-[#bcd] dark:border-slate-700 min-h-0`}
                    >
                      <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9px] uppercase px-1.5 py-0.5 truncate">
                        {item.label}
                      </label>
                      <input
                        type="text"
                        value={(nota.appStructured as any)?.[item.key] || ''}
                        onChange={(e) => updateAppStructured(item.key, e.target.value)}
                        readOnly={fieldsLocked}
                        placeholder="Negado / Detalle"
                        className="px-1.5 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                      />
                    </div>
                  ))}
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 7: ANTECEDENTES GINECO-OBSTÉTRICOS (AGO)
                  ================================================================= */}
              {isFemenino && !isPedOrRn && (
                <section id="sec-ago" className="hc-section space-y-0 scroll-mt-[56px]">
                  <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">7</span>
                    <span>7. ANTECEDENTES GINECO-OBSTÉTRICOS (AGO)</span>
                  </div>

                  {!fieldsLocked && (
                    <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase text-white/90">Accesos Rápidos:</span>
                      {['G:0 P:0 C:0 A:0 (Nuligesta)', 'FUM Regular', 'Papanicolau normal', 'Mastografía normal'].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => appendToField('antecedentesGinecoObstetricos', chip)}
                          className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/30 text-white text-[11px] font-semibold transition"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                    <div className="flex flex-col min-h-0">
                      <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Fórmula Obstétrica & Antecedentes Ginecológicos</label>
                      <textarea
                        value={nota.antecedentesGinecoObstetricos || ''}
                        onChange={(e) => updateField('antecedentesGinecoObstetricos', e.target.value)}
                        onFocus={(e) => handleFocusField('antecedentesGinecoObstetricos', e.currentTarget)}
                        onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                        readOnly={fieldsLocked}
                        rows={3}
                        className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                        placeholder="Ej. G:2 P:1 C:1 A:0, FUM: 12/07/2026, Menarca: 12 años, MPF: DIU T de Cobre, Papanicolau al día..."
                      />
                    </div>

                    {/* 17 Campos Específicos AGO AcheSwift */}
                    <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-9 gap-0 border-t border-[#bcd] dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/20 text-xs">
                      {[
                        { key: 'menarca', label: 'Menarca' },
                        { key: 'ciclos', label: 'Ciclos' },
                        { key: 'fum', label: 'FUM' },
                        { key: 'ivsa', label: 'IVSA' },
                        { key: 'g', label: 'Gestas (G)' },
                        { key: 'p', label: 'Partos (P)' },
                        { key: 'c', label: 'Cesáreas (C)' },
                        { key: 'a', label: 'Abortos (A)' },
                        { key: 'ect', label: 'Ectópicos' },
                        { key: 'parejas', label: 'Parejas' },
                        { key: 'mac', label: 'Método MAC' },
                        { key: 'meno', label: 'Menopausia' },
                        { key: 'pap', label: 'Fecha PAP' },
                        { key: 'papRes', label: 'Res. PAP' },
                        { key: 'emb', label: 'Embarazo Act.' },
                        { key: 'fpp', label: 'FPP' },
                        { key: 'otros', label: 'Otros AGO' },
                      ].map((item, idx) => (
                        <div
                          key={item.key}
                          className={`flex flex-col border-b ${
                            idx % 9 !== 8 ? 'border-r' : ''
                          } border-[#bcd] dark:border-slate-700 min-h-0`}
                        >
                          <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[8.5px] uppercase px-1 py-0.5 truncate">
                            {item.label}
                          </label>
                          <input
                            type="text"
                            value={(nota.agoStructured as any)?.[item.key] || ''}
                            onChange={(e) => updateAgoStructured(item.key, e.target.value)}
                            readOnly={fieldsLocked}
                            placeholder="—"
                            className="px-1 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* =================================================================
                  SECCIÓN 8: MÓDULO PEDIÁTRICO & DESARROLLO / RECIÉN NACIDO (RN)
                  ================================================================= */}
              {isPedOrRn && (
                <section id="sec-pediatria" className="hc-section space-y-0 scroll-mt-[56px]">
                  <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">8</span>
                      <span>8. {modalidad === 'rn' ? 'RECIÉN NACIDO (RN) & PERINATAL' : 'PEDIÁTRICO & DESARROLLO'}</span>
                    </div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white/20 text-white uppercase">
                      {modalidad === 'rn' ? 'Recién Nacido' : 'Pediátrico'}
                    </span>
                  </div>

                  <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 font-medium">
                    Evaluación del desarrollo psicomotor, somatometría al nacer y antecedentes perinatales
                  </div>

                  {modalidad === 'pediatrico' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                      <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Tutor Legal / Responsable</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.tutorNombre || ''}
                          onChange={(e) => updatePediatricoField('tutorNombre', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. María Elena Sánchez"
                        />
                      </div>
                      <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Parentesco del Tutor</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.tutorParentesco || ''}
                          onChange={(e) => updatePediatricoField('tutorParentesco', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. Madre / Padre / Tutor"
                        />
                      </div>
                      <div className="flex flex-col border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Teléfono de Contacto</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.tutorTel || ''}
                          onChange={(e) => updatePediatricoField('tutorTel', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. 686-1234567"
                        />
                      </div>

                      <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Semanas Gestación / Parto</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.semanasGestacion || ''}
                          onChange={(e) => updatePediatricoField('semanasGestacion', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. 39.2 SDG, Eutócico"
                        />
                      </div>
                      <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Peso y Talla al Nacer</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.pesoNacer ? `${nota.pediatrico.pesoNacer}g / ${nota.pediatrico.tallaNacer || '-'}cm` : ''}
                          onChange={(e) => updatePediatricoField('pesoNacer', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. 3,250g, 50cm"
                        />
                      </div>
                      <div className="flex flex-col border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">APGAR / Silverman</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.apgar || ''}
                          onChange={(e) => updatePediatricoField('apgar', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. APGAR 8/9, Silverman 0"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-0">
                        <div className="flex flex-col border-r sm:border-b-0 border-b border-[#bcd] dark:border-slate-700 min-h-0">
                          <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Alimentación & Ablactación</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.alimentacion || ''}
                            onChange={(e) => updatePediatricoField('alimentacion', e.target.value)}
                            readOnly={fieldsLocked}
                            className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                            placeholder="Ej. Seno materno hasta los 6 meses, ablactación adecuada"
                          />
                        </div>
                        <div className="flex flex-col min-h-0">
                          <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Esquema de Vacunación & Hitos Psicomotores</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.desarrolloPsicomotor || ''}
                            onChange={(e) => updatePediatricoField('desarrolloPsicomotor', e.target.value)}
                            readOnly={fieldsLocked}
                            className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                            placeholder="Ej. Cartilla al corriente, sostén cefálico a los 3m, bipedestación 12m"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {modalidad === 'rn' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                      <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Datos Maternos & Rh</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.maternoGrupoyRh || ''}
                          onChange={(e) => updatePediatricoField('maternoGrupoyRh', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. Madre 28a, O+, CPN 8 consultas"
                        />
                      </div>
                      <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Tipo de Parto & Líquido Amniótico</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.tipoParto || ''}
                          onChange={(e) => updatePediatricoField('tipoParto', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. Cesárea previa, Líquido claro"
                        />
                      </div>
                      <div className="flex flex-col border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Capurro / Semanas Gestación</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.semanasGestacion || ''}
                          onChange={(e) => updatePediatricoField('semanasGestacion', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. 39.0 SDG (Capurro 39 sem), AEG"
                        />
                      </div>

                      <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">APGAR 1' / 5' / 10'</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.apgar || ''}
                          onChange={(e) => updatePediatricoField('apgar', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. 8/10/10"
                        />
                      </div>
                      <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Silverman-Andersen Score</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.silverman || ''}
                          onChange={(e) => updatePediatricoField('silverman', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. 0 (Sin dificultad)"
                        />
                      </div>
                      <div className="flex flex-col border-b border-[#bcd] dark:border-slate-700 min-h-0">
                        <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Peso / Talla / PC</label>
                        <input
                          type="text"
                          value={nota.pediatrico?.pesoNacer ? `${nota.pediatrico.pesoNacer}g` : ''}
                          onChange={(e) => updatePediatricoField('pesoNacer', e.target.value)}
                          readOnly={fieldsLocked}
                          className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-semibold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                          placeholder="Ej. 3,450g, 50cm, PC 35cm"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-3 p-2 bg-slate-50 dark:bg-slate-800/40">
                        <div className="text-[10px] font-bold uppercase text-[#1F4E79] dark:text-blue-300 mb-1">
                          Profilaxis Inmediata & Tamizajes Neonatales
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" defaultChecked={true} disabled={fieldsLocked} className="rounded text-[#1F4E79]" />
                            <span>Vit K 1mg IM</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" defaultChecked={true} disabled={fieldsLocked} className="rounded text-[#1F4E79]" />
                            <span>Profilaxis Oftálmica</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" defaultChecked={true} disabled={fieldsLocked} className="rounded text-[#1F4E79]" />
                            <span>Vacunas BCG / Hep B</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" defaultChecked={true} disabled={fieldsLocked} className="rounded text-[#1F4E79]" />
                            <span>Tamiz Metabólico</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* =================================================================
                  SECCIÓN 9: INTERROGATORIO POR APARATOS Y SISTEMAS (IPAS)
                  ================================================================= */}
              <section id="sec-ipas" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">9</span>
                  <span>9. INTERROGATORIO POR APARATOS Y SISTEMAS (IPAS)</span>
                </div>

                <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 font-medium">
                  Cardiovascular, respiratorio, digestivo, neurológico, genitourinario, músculo-esquelético
                </div>

                <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Aparatos y Sistemas Interrogados</label>
                    <textarea
                      value={nota.interrogatorioAparatosSistemas}
                      onChange={(e) => updateField('interrogatorioAparatosSistemas', e.target.value)}
                      onFocus={(e) => handleFocusField('interrogatorioAparatosSistemas', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={3}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Cardiovascular, respiratorio, digestivo, neurológico, genitourinario, músculo-esquelético..."
                    />
                  </div>

                  {/* 9 Campos Específicos IPAS AcheSwift */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 border-t border-[#bcd] dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/20 text-xs">
                    {[
                      { key: 'digestivo', label: 'Digestivo' },
                      { key: 'respiratorio', label: 'Respiratorio' },
                      { key: 'cardiovascular', label: 'Cardiovascular' },
                      { key: 'genitourinario', label: 'Genitourinario' },
                      { key: 'nervioso', label: 'Nervioso / Sentidos' },
                      { key: 'musculoEsqueletico', label: 'Músculo-Esquelético' },
                      { key: 'endocrino', label: 'Endócrino' },
                      { key: 'piel', label: 'Piel y Anexos' },
                      { key: 'hematoLinfatico', label: 'Hemato-Linfático' },
                    ].map((item, idx) => (
                      <div
                        key={item.key}
                        className={`flex flex-col border-b ${
                          idx % 3 !== 2 ? 'border-r' : ''
                        } border-[#bcd] dark:border-slate-700 min-h-0`}
                      >
                        <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9px] uppercase px-2 py-0.5">
                          {item.label}
                        </label>
                        <input
                          type="text"
                          value={(nota.ipasStructured as any)?.[item.key] || ''}
                          onChange={(e) => updateIpasStructured(item.key, e.target.value)}
                          readOnly={fieldsLocked}
                          placeholder="Interrogado y sin alteraciones"
                          className="px-2 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 10: EXPLORACIÓN FÍSICA & SOMATOMETRÍA
                  ================================================================= */}
              <section id="sec-exploracion" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">10</span>
                  <span>10. EXPLORACIÓN FÍSICA & SOMATOMETRÍA</span>
                </div>

                <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 font-medium flex items-center justify-between">
                  <span>Somatometría, Signos Vitales, Cálculo de IMC y Exploración Segmentaria</span>
                </div>

                {/* Grilla de Somatometría en Vivo */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Peso (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={nota.somatometria?.peso || ''}
                      onChange={(e) => handleSomatometriaChange('peso', e.target.value)}
                      readOnly={fieldsLocked}
                      className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-bold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                      placeholder="kg"
                    />
                  </div>
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Talla (cm)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={nota.somatometria?.talla || ''}
                      onChange={(e) => handleSomatometriaChange('talla', e.target.value)}
                      readOnly={fieldsLocked}
                      className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-bold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                      placeholder="cm"
                    />
                  </div>
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Cintura (cm)</label>
                    <input
                      type="number"
                      value={nota.somatometria?.cintura || ''}
                      onChange={(e) => handleSomatometriaChange('cintura', e.target.value)}
                      readOnly={fieldsLocked}
                      className="w-full px-2.5 py-1.5 border-0 bg-transparent text-xs font-bold focus:bg-blue-50/50 dark:focus:bg-slate-800/50 outline-none"
                      placeholder="cm"
                    />
                  </div>
                  <div className="flex flex-col border-r border-b border-[#bcd] dark:border-slate-700 min-h-0 col-span-2 sm:col-span-2">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">IMC / PAM / Shock</label>
                    <div className="px-2.5 py-1 text-xs flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#0B2F64] dark:text-blue-300">
                        {imcResult.imc ? `IMC: ${imcResult.imc} (${imcResult.clasificacion})` : 'IMC: —'}
                      </span>
                      {pamResult.pam && (
                        <span className="text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                          PAM: {pamResult.pam}
                        </span>
                      )}
                      {shockIndex?.isShockRisk && (
                        <span className="text-red-600 font-bold text-[11px] flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3 inline" />
                          SI: {shockIndex.val}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Exploración Física Segmentaria y General</label>
                    <textarea
                      value={nota.exploracionFisica}
                      onChange={(e) => updateField('exploracionFisica', e.target.value)}
                      onFocus={(e) => handleFocusField('exploracionFisica', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={4}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Habitus exterior, cabeza/cuello, cardiopulmonar, abdomen, extremidades, estado neurológico..."
                    />
                  </div>

                  {/* 10 Campos Específicos EF AcheSwift */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-0 border-t border-[#bcd] dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/20 text-xs">
                    {[
                      { key: 'habitus', label: 'Habitus Exterior' },
                      { key: 'cabeza', label: 'Cabeza y Cuello' },
                      { key: 'torax', label: 'Tórax / Pulmones' },
                      { key: 'cardiovascular', label: 'Cardiovascular' },
                      { key: 'abdomen', label: 'Abdomen' },
                      { key: 'genitales', label: 'Genitales' },
                      { key: 'extremidades', label: 'Extremidades' },
                      { key: 'neurologico', label: 'Neurológico' },
                      { key: 'columna', label: 'Columna Vertebral' },
                      { key: 'piel', label: 'Piel / Tegumentos' },
                    ].map((item, idx) => (
                      <div
                        key={item.key}
                        className={`flex flex-col border-b sm:border-b-0 ${
                          idx % 5 !== 4 ? 'border-r' : ''
                        } border-[#bcd] dark:border-slate-700 min-h-0`}
                      >
                        <label className="bg-[#EBF1F5] dark:bg-slate-800/80 text-[#1a3a5c] dark:text-blue-200 font-semibold text-[9px] uppercase px-1.5 py-0.5 truncate">
                          {item.label}
                        </label>
                        <input
                          type="text"
                          value={(nota.efStructured as any)?.[item.key] || ''}
                          onChange={(e) => updateEfStructured(item.key, e.target.value)}
                          readOnly={fieldsLocked}
                          placeholder="Sin alteraciones"
                          className="px-1.5 py-1 text-xs bg-transparent border-0 outline-none focus:bg-blue-50/50"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 11: ESTUDIOS DE LABORATORIO Y GABINETE
                  (Sección 11 en orden canónico Ache-Swift, antes de diagnósticos)
                  ================================================================= */}
              <section id="sec-gabinete" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">11</span>
                  <span>11. ESTUDIOS DE LABORATORIO Y GABINETE</span>
                </div>

                <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 font-medium">
                  Resultados de estudios auxiliares diagnósticos (Laboratorio, Rayos X, TAC, USG, ECG)
                </div>

                <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Resultados de Estudios Auxiliares</label>
                    <textarea
                      value={nota.estudiosAuxiliares}
                      onChange={(e) => updateField('estudiosAuxiliares', e.target.value)}
                      onFocus={(e) => handleFocusField('estudiosAuxiliares', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={3}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Reporte de biometría hemática, química sanguínea, rayos X, TAC, ultrasonido, ECG..."
                    />
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 12: DIAGNÓSTICOS, CATÁLOGO CIE-10 & AUXILIARES
                  ================================================================= */}
              <section id="sec-cie10" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">12</span>
                  <span>12. DIAGNÓSTICOS Y CATÁLOGO CIE-10</span>
                </div>

                <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 font-medium">
                  Diagnóstico principal, problemas clínicos y codificación internacional CIE-10
                </div>

                <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col border-b border-[#bcd] dark:border-slate-700 min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Diagnóstico(s) o Problema(s) Clínico(s)</label>
                    <textarea
                      value={nota.diagnostico}
                      onChange={(e) => updateField('diagnostico', e.target.value)}
                      onFocus={(e) => handleFocusField('diagnostico', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={2}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm font-semibold text-slate-900 dark:text-slate-100 focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Describa el diagnóstico principal y secundarios..."
                    />
                  </div>
                  <div className="p-2.5 bg-slate-50/50 dark:bg-slate-800/40">
                    <Cie10Search
                      theme={theme}
                      readOnly={fieldsLocked}
                      codigoActual={nota.codigoCie10}
                      onSelect={handleCie10Select}
                    />
                    {nota.codigoCie10 && (
                      <p className="text-xs mt-2 text-slate-600 dark:text-slate-300 font-medium">
                        CIE-10 asignado:{' '}
                        <span className="font-mono font-black text-[#0B2F64] dark:text-blue-400 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 ml-1">
                          {nota.codigoCie10}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 13: PRONÓSTICO & PLAN TERAPÉUTICO
                  ================================================================= */}
              <section id="sec-plan" className="hc-section space-y-0 scroll-mt-[56px]">
                {/* Ancla secundaria de auditoría para tests */}
                <div id="sec-auditoria" className="sr-only" />

                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">13</span>
                  <span>13. PRONÓSTICO & PLAN TERAPÉUTICO</span>
                </div>

                <div className="bg-[#2E75B6] text-white text-xs px-2.5 py-1 font-medium">
                  Pronóstico médico y plan de manejo farmacológico y no farmacológico
                </div>

                <div className="grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white">
                  <div className="flex flex-col border-b border-[#bcd] dark:border-slate-700 p-2.5">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5 mb-1.5">Pronóstico Médico (Para la vida y para la función)</label>
                    {!fieldsLocked && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {[
                          { label: 'Bueno', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-300' },
                          { label: 'Regular', color: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 border-blue-300' },
                          { label: 'Reservado a evolución', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border-amber-300' },
                          { label: 'Grave', color: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300 border-red-300' },
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => updateField('pronostico', opt.label)}
                            className={`px-2 py-0.5 rounded text-xs font-bold border transition ${opt.color} hover:opacity-90`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <input
                      type="text"
                      value={nota.pronostico}
                      onChange={(e) => updateField('pronostico', e.target.value)}
                      onFocus={() => setLastFocusedField('pronostico')}
                      readOnly={fieldsLocked}
                      className="w-full px-3 py-1.5 border rounded-md text-sm bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700"
                      placeholder="Ej. Bueno para la vida y función / Reservado a evolución clínica"
                    />
                  </div>
                  <div className="flex flex-col min-h-0">
                    <label className="bg-[#D6E3F0] dark:bg-slate-800 text-[#1a3a5c] dark:text-blue-200 font-bold text-[10px] uppercase px-2 py-0.5">Plan de Manejo e Indicaciones Terapéuticas</label>
                    <textarea
                      value={nota.tratamientoPlan}
                      onChange={(e) => updateField('tratamientoPlan', e.target.value)}
                      onFocus={(e) => handleFocusField('tratamientoPlan', e.currentTarget)}
                      onSelect={(e) => { activeTextareaRef.current = e.currentTarget; }}
                      readOnly={fieldsLocked}
                      rows={4}
                      className="w-full px-3 py-2 border-0 bg-transparent text-sm focus:bg-blue-50/40 dark:focus:bg-slate-800/40 outline-none resize-none transition"
                      placeholder="Tratamiento farmacológico, dosis, vía y frecuencia, reposo, signos de alarma y cita de control..."
                    />
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 14: CIERRE Y FIRMA MÉDICA
                  ================================================================= */}
              <section id="sec-firma" className="hc-section space-y-0 scroll-mt-[56px]">
                <div className="bg-[#1F4E79] text-white font-bold text-xs uppercase px-3 py-1.5 rounded-t-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-white/20 text-white flex items-center justify-center text-[11px] font-black">14</span>
                  <span>14. CIERRE Y FIRMA MÉDICA</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 border border-[#1F4E79] border-t-0 bg-white p-4 items-center justify-between text-xs">
                  <div>
                    <span className="font-black text-slate-900 dark:text-white uppercase block">
                      {profile?.nombre || 'Médico Tratante'}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      Cédula: {profile?.cedulaProfesional || '—'} · Especialidad: {profile?.especialidad || 'Medicina General'}
                    </span>
                  </div>
                  <div className="flex flex-col md:items-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowFirmaAvanzada(true)}
                      className="px-3.5 py-2 rounded-xl text-xs font-black text-white bg-gradient-to-r from-teal-600 to-[#1F4E79] hover:from-teal-500 hover:to-blue-700 shadow-sm transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                      title="Firmar digitalmente con e.firma SAT (.cer / .key) según NOM-024"
                    >
                      <ShieldCheck className="w-4 h-4 text-teal-200" />
                      <span>Firma Electrónica Avanzada (e.firma)</span>
                    </button>
                    <span className="font-mono text-[10px] text-slate-400">
                      NOM-024 / DGIS · Sello SHA-256
                    </span>
                  </div>
                </div>
              </section>

                    </div>
                  )}
                </LetterSheetCanvas>
              </div>

              {/* COLUMNA DERECHA SPLIT SCREEN (50% en pantallas grandes): Visor oficial de aseguradora en tiempo real */}
              {isSplitInsuranceOpen && (
                <div className="min-w-0 w-full sticky top-1 bg-white dark:bg-slate-900 rounded-lg shadow-xl border border-slate-300 dark:border-slate-700 p-2 overflow-hidden">
                  <ClinicalErrorBoundary fallbackTitle="No se pudo cargar el formato de aseguradora">
                    <SplitInsuranceLiveViewer
                      patient={patient}
                      nota={nota}
                      profile={profile}
                      onClose={() => setIsSplitInsuranceOpen(false)}
                      selectedAseguradora={patient.aseguradora || 'qualitas'}
                    />
                  </ClinicalErrorBoundary>
                </div>
              )}
            </div>

            {/* Barra de Herramientas de Edición Médica Contextual al Fondo (R2) */}
            {toolbarDock === 'bottom' && (
              <ClinicalEditorToolbar
                activeFieldKey={lastFocusedField}
                activeFieldLabel={activeSectionLabel}
                readOnly={fieldsLocked}
                canUndo={historyRef.current.length > 0}
                canRedo={futureRef.current.length > 0}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onApplyFormat={handleApplyFormatting}
                onInsertVitals={handleInsertVitals}
                onOpenCie10={() => setShowCie10ContextModal(true)}
                onInsertEfNormal={handleInsertExamTemplate}
                onInsertPrescription={handleInsertPrescriptionTable}
                onAutorellenarNeg={handleAutorellenarNeg}
                autosaveStatus={autosaveStatus === 'draft' ? 'idle' : autosaveStatus}
                lastSavedAt={lastSavedAt}
                onManualSave={activeTemplateDef ? handleSaveActiveFormat : handleSave}
                isManualSaving={isManualSaving}
                onPrint={handlePrintCurrentDocument}
                modalidad={modalidad}
                dockPosition={toolbarDock}
                onToggleDock={handleToggleToolbarDock}
                theme={theme}
              />
            )}
          </div>
        </div>
      </main>

      {/* MODALES CLÍNICOS */}
      <ResumenClinicoModal
        isOpen={showResumenModal}
        onClose={() => setShowResumenModal(false)}
        patient={patient}
        nota={nota}
        theme={theme}
        profile={profile}
      />

      <Nom024PrintModal
        isOpen={showNom024Modal}
        onClose={() => setShowNom024Modal(false)}
        patient={patient}
        theme={theme}
        profile={profile}
        nota={nota}
      />

      <FormatoEditorModal
        isOpen={showFormatEditorModal}
        onClose={() => setShowFormatEditorModal(false)}
        patient={patient}
        theme={theme}
        profile={profile}
        nota={nota}
        initialFormatId={formatEditorId}
      />

      {showCalculatorsModal && (
        <ClinicalCalculatorsModal
          patient={patient}
          theme={theme}
          onClose={() => setShowCalculatorsModal(false)}
          onInsertIntoNote={(text) => {
            appendToField('exploracionFisica', text);
            setShowCalculatorsModal(false);
          }}
        />
      )}

      {showVademecumModal && (
        <VademecumViewerModal
          theme={theme}
          onClose={() => setShowVademecumModal(false)}
          onSelectDrug={(drugName) => {
            appendToField('tratamientoPlan', `${drugName} — posología según indicación`);
          }}
        />
      )}

      {/* Selector Contextual CIE-10 Flotante */}
      <Cie10ContextModal
        isOpen={showCie10ContextModal}
        onClose={() => setShowCie10ContextModal(false)}
        onSelect={handleCie10Select}
        theme={theme}
        targetFieldLabel={activeSectionLabel}
      />

      {/* Modal de Firma Electrónica Avanzada (e.firma SAT / NOM-024) */}
      <FirmaAvanzadaModal
        isOpen={showFirmaAvanzada}
        onClose={() => setShowFirmaAvanzada(false)}
        patient={patient}
        theme={theme}
        profile={profile}
        nota={nota}
        onSignComplete={(seal) => {
          setNota((prev) => ({
            ...prev,
            firmaDigital: seal.hashSha256,
            firmaDigitalAt: seal.timestamp,
          }));
          triggerNotification('Expediente firmado y bloqueado con sello digital SHA-256 e.firma', 'success');
        }}
      />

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
            aria-labelledby="suite-nueva-nota-title"
            aria-describedby="suite-nueva-nota-desc"
            className={`relative max-w-sm w-full rounded-xl p-5 shadow-xl ${theme.panel}`}
          >
            <h3 id="suite-nueva-nota-title" className={`font-bold text-sm ${theme.text}`}>
              ¿Crear una nota nueva?
            </h3>
            <p id="suite-nueva-nota-desc" className={`text-xs mt-2 ${theme.muted}`}>
              La nota actual se cerrará y se abrirá un documento clínico nuevo.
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
              <button
                type="button"
                className="his-btn-primary text-xs min-h-[44px] px-3"
                disabled={readOnly || isManualSaving}
                onClick={handleConfirmNew}
              >
                Crear
              </button>
            </div>
          </div>
        </div>
      </OverlayPortal>

      {/* Toast Flotante de Notificación de Persistencia */}
      {toastNotification && (
        <div
          role="alert"
          className={`fixed top-4 right-4 z-50 max-w-md p-3.5 rounded-lg shadow-xl border flex items-start gap-3 transition-all animate-in fade-in slide-in-from-top-2 ${
            toastNotification.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : toastNotification.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200'
              : 'bg-emerald-50 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <div className="shrink-0 mt-0.5">
            {toastNotification.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            ) : (
              <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            {toastNotification.title && (
              <h4 className="font-bold text-xs leading-tight mb-0.5">{toastNotification.title}</h4>
            )}
            {toastNotification.message && (
              <p className="text-xs leading-normal opacity-90">{toastNotification.message}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToastNotification(null)}
            className="shrink-0 p-2 rounded hover:bg-black/10 transition min-h-[44px] min-w-[44px] flex items-center justify-center"
            title="Cerrar notificación"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
