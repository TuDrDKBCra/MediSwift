// @ts-nocheck
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { Patient, Theme, RecetaItem } from '../../types';
import type { UserProfile } from '../../types/auth';
import {
  compileNotaMedicaText,
  parseNotaFromPatient,
  autorellenarNegados,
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
import { HistoriaClinicaAcheSwift } from './HistoriaClinicaAcheSwift';
import { SplitInsuranceLiveViewer } from './SplitInsuranceLiveViewer';
import { AcheSwiftDocumentSheet } from './AcheSwiftDocumentSheet';
import { FirmaAvanzadaModal } from './FirmaAvanzadaModal';
import { ALL_CLINICAL_TEMPLATES } from '../../constants/clinicalTemplates';
import { printOfficialByTemplateId } from '../../utils/printOfficialClinical';
import { printAcheSwiftHistoriaClinica } from '../../utils/printAcheSwiftHc';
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
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const isFirstRender = useRef(true);

  // Autoguardado de borrador local (no se publica en el expediente hasta dar clic en Guardar)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (fieldsLocked) return;

    setAutosaveStatus('saving');
    const timer = setTimeout(() => {
      try {
        const compiled = compileNotaMedicaText(nota);
        const payload: NotaMedicaNom004 = {
          ...nota,
          tipoModalidad: modalidad,
        };

        // 1. Guardar copia local del borrador (no publicado en Firestore)
        try {
          localStorage.setItem(
            `mediswift_draft_hc_${patient.id}`,
            JSON.stringify({ nota: payload, updatedAt: Date.now() }),
          );
        } catch (e) {}

        // 2. Sincronizar payload compartido para Ache-Swift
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
        } catch (e) {}

        setAutosaveStatus('saved');
        setLastSavedAt(new Date());
      } catch (err) {
        console.error('Error al guardar borrador local:', err);
        setAutosaveStatus('error');
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [nota, modalidad, patient.id, fieldsLocked]);

  const updateAcheSwiftData = useCallback((key: string, value: any) => {
    setNota((prev: any) => {
      const updated = {
        ...prev,
        acheSwiftData: {
          ...(prev.acheSwiftData || {}),
          [key]: value
        }
      };
      historyRef.current = [...historyRef.current.slice(-19), prev];
      futureRef.current = [];
      return updated;
    });
    scheduleAutosave();
  }, [scheduleAutosave]);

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
        printAcheSwiftHistoriaClinica(patient, nota.acheSwiftData || {}, profile);
      }
    } else {
        printAcheSwiftHistoriaClinica(patient, nota.acheSwiftData || {}, profile);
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
              <span className="text-[11px] font-bold text-red-800 dark:text-red-200 bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-800 px-2 py-1 rounded-md truncate max-w-[220px]">
                Alergias: {alergiasTexto}
              </span>
            )}

            {/* Selector de Modalidad Clínica */}
            <div className={`flex items-center gap-1 p-0.5 rounded-lg border ${theme.border} ${theme.panelAlt}`}>
              <button
                type="button"
                onClick={() => setModalidad('adulto')}
                disabled={fieldsLocked}
                className={`py-1 px-2.5 rounded-md text-xs font-bold transition flex items-center gap-1 ${
                  modalidad === 'adulto'
                    ? 'bg-[#0B2F64] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Adulto</span>
              </button>
              <button
                type="button"
                onClick={() => setModalidad('pediatrico')}
                disabled={fieldsLocked}
                className={`py-1 px-2.5 rounded-md text-xs font-bold transition flex items-center gap-1 ${
                  modalidad === 'pediatrico'
                    ? 'bg-[#1F4E79] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                <span>Ped</span>
              </button>
              <button
                type="button"
                onClick={() => setModalidad('rn')}
                disabled={fieldsLocked}
                className={`py-1 px-2.5 rounded-md text-xs font-bold transition flex items-center gap-1 ${
                  modalidad === 'rn'
                    ? 'bg-[#2563eb] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Baby className="w-3.5 h-3.5" />
                <span>RN</span>
              </button>
            </div>

            {/* 1-Click Maestro «Autorellenar NEG» */}
            <button
              type="button"
              onClick={handleAutorellenarNeg}
              disabled={fieldsLocked}
              className="py-1.5 px-3 rounded-md bg-gradient-to-r from-[#0B2F64] to-[#1F4E79] hover:from-[#1F4E79] hover:to-[#2E75B6] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs disabled:opacity-50 min-h-[36px]"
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
              className={`p-2 rounded-md border min-h-[36px] min-w-[36px] ${theme.border} ${theme.panelAlt} text-amber-700 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800`}
              title="Calculadoras clínicas"
            >
              <Zap className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowVademecumModal(true)}
              className={`p-2 rounded-md border min-h-[36px] min-w-[36px] ${theme.border} ${theme.panelAlt} text-[#1F4E79] dark:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800`}
              title="Vademécum"
            >
              <BookOpen className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowResumenModal(true)}
              className={`p-2 rounded-md border min-h-[36px] min-w-[36px] ${theme.border} ${theme.panelAlt} ${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`}
              title="Resumen clínico SOAP"
            >
              <FileText className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => downloadHistoriaClinicaDocx({ ...patient, historiaClinicaNom004: nota }, profile, nota)}
              className={`p-2 rounded-md border min-h-[36px] min-w-[36px] ${theme.border} ${theme.panelAlt} ${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`}
              title="Descargar Word"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => printAcheSwiftHistoriaClinica(patient, nota.acheSwiftData || {}, profile)}
              className="px-2.5 py-1.5 rounded-md text-xs font-bold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 min-h-[36px]"
              title="Generar y previsualizar expediente clínico oficial en PDF"
            >
              <Printer className="w-3.5 h-3.5 text-[#1F4E79] dark:text-blue-400" />
              <span>PDF Oficial</span>
            </button>
          </div>

          {/* Bloque Derecho: Estado de Guardado + Bloqueo/Edición + Fullscreen */}
          <div className="flex items-center gap-2">
            {/* Indicador de Autoguardado Continuo */}
            <div className="text-xs font-medium">
              {autosaveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 animate-pulse text-[11px]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Sincronizando…
                </span>
              )}
              {autosaveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[11px]">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Sincronizado {lastSavedAt && `(${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`}
                </span>
              )}
              {autosaveStatus === 'error' && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[11px]"
                  title="Error al guardar datos en el servidor"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                  Error al guardar
                </span>
              )}
              {autosaveStatus === 'idle' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-slate-500 text-[11px]">
                  ☁️ Autoguardado activo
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
              className="p-2 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition border border-slate-300 dark:border-slate-700 min-h-[36px] min-w-[36px] flex items-center justify-center"
              title={isFullScreen ? 'Salir de pantalla completa' : 'Modo Focus / Pantalla Completa'}
            >
              {isFullScreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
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
                autosaveStatus={autosaveStatus}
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
                    <HistoriaClinicaAcheSwift 
                      data={nota.acheSwiftData || {}} 
                      onChange={updateAcheSwiftData} 
                    />
                  )}
                </LetterSheetCanvas>
              </div>

              {/* COLUMNA DERECHA SPLIT SCREEN (50% en pantallas grandes): Visor oficial de aseguradora en tiempo real */}
              {isSplitInsuranceOpen && (
                <div className="min-w-0 w-full sticky top-1 bg-white dark:bg-slate-900 rounded-lg shadow-xl border border-slate-300 dark:border-slate-700 p-2 overflow-hidden">
                  <SplitInsuranceLiveViewer
                    patient={patient}
                    nota={nota}
                    profile={profile}
                    onClose={() => setIsSplitInsuranceOpen(false)}
                    selectedAseguradora={patient.aseguradora || 'qualitas'}
                  />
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
                autosaveStatus={autosaveStatus}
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
            className="shrink-0 p-2 rounded hover:bg-black/10 transition min-h-[36px] min-w-[36px] flex items-center justify-center"
            title="Cerrar notificación"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}





