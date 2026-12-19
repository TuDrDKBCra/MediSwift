import { doc, setDoc, serverTimestamp, collection, getDocs } from 'firebase/firestore';
import { tenantService } from '../../services/tenantService';
import { tenantDatabaseBridge } from '../../services/tenantDatabaseBridge';
import { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import type { Patient, Theme, RecetaItem } from '../../types';
import type { UserProfile } from '../../types/auth';
import { HISTORIA_CLINICA_MASTER_SCHEMA } from '../../engine/format-core/masterSchemas';
import { resolveSchema } from '../../engine/format-core/extensionValidator';
import type {
  FormatResolvedSchema,
  ExtensionOp,
  FormatExtension,
  ClinicalDocumentRecord,
} from '../../engine/format-core/types';
import {
  saveClinicalDocument,
  NOM004_GRACE_PERIOD_MS,
} from '../../services/clinicalDocumentsService';
import {
  compileNotaMedicaText,
  autorellenarNegados,
  emptyNotaNom004,
  NOM004_SECTIONS,
  type NotaMedicaNom004,
} from '../../types/nom004';
import {
  parseNotaHydratedFromPatient,
  mergeAcheSwiftForSave,
  retainAcheSwiftFicha,
  mergePatientSignos,
} from '../../utils/hydrateAcheSwiftSheet';
import { useClinicalPredictions } from '../../hooks/useClinicalPredictions';
import { useSectionLock } from '../../hooks/useSectionLock';
import { hasNotaData } from '../../utils/sectionData';
import { SectionLockActions } from '../SectionLockActions';
const ResumenClinicoModal = lazy(() =>
  import('../ResumenClinicoModal').then((m) => ({ default: m.ResumenClinicoModal })),
);
import { ClinicalEngine } from '../../services/clinicalEngine';
import { SPECIALTY_TEMPLATES, CLINICAL_SMART_PHRASES_CATALOG } from '../../utils/swiftsClinicalCore';
import { displayFolio } from '../../utils/patientFolio';
import { allergyAlertText } from '../../utils/patientAllergies';
import {
  Printer,
  FileText,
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
  Check,
  X,
} from '../../constants/icons';
import {
  ChevronDown,
  MoreHorizontal,
  Pin,
  PinOff,
  Activity,
  Building2,
  ClipboardList,
  SlidersHorizontal,
} from 'lucide-react';
const FormatoEditorModal = lazy(() =>
  import('./FormatoEditorModal').then((m) => ({ default: m.FormatoEditorModal })),
);
import { AcheSwiftSyncService } from '../../services/acheSwiftSyncService';
const ClinicalCommandCenter = lazy(() =>
  import('./ClinicalCommandCenter').then((m) => ({ default: m.ClinicalCommandCenter })),
);
import { TelemetryGlanceBar } from './TelemetryGlanceBar';
const ClinicalCalculatorsModal = lazy(() =>
  import('./ClinicalCalculatorsModal').then((m) => ({ default: m.ClinicalCalculatorsModal })),
);
const VademecumViewerModal = lazy(() =>
  import('../pharmacy/VademecumViewerModal').then((m) => ({ default: m.VademecumViewerModal })),
);
import { ClinicalSectionNavRail, type SectionNavItem } from './ClinicalSectionNavRail';
import { ClinicalEditorToolbar } from './ClinicalEditorToolbar';
const Cie10ContextModal = lazy(() =>
  import('./Cie10ContextModal').then((m) => ({ default: m.Cie10ContextModal })),
);
import { firestoreErrorMessage, stripUndefined } from '../../utils/firestore';
import { LetterSheetHostProvider, type LetterMargin } from './LetterSheetCanvas';
import { useDeviceProfile } from '../../hooks/useDeviceProfile';
import { idbGetSetting, idbSetSetting } from '../../services/persistentSettingsService';
import { ClinicalErrorBoundary } from '../layout/ClinicalErrorBoundary';
const SplitInsuranceLiveViewer = lazy(() =>
  import('./SplitInsuranceLiveViewer').then((m) => ({ default: m.SplitInsuranceLiveViewer })),
);
import { AcheSwiftHistoriaClinicaSheet } from './AcheSwiftHistoriaClinicaSheet';
import { ClinicalInstitutionBar } from './ClinicalInstitutionBar';
import { ClinicalFormatFormView } from './ClinicalFormatFormView';
import {
  clinicalInstitutionService,
  type ClinicalInstitution,
} from '../../services/clinicalInstitutionService';
import { autorellenarNegadosAcheSwift } from './historia-clinica/useHistoriaClinicaState';
import { ListTree } from 'lucide-react';
const FirmaAvanzadaModal = lazy(() =>
  import('./FirmaAvanzadaModal').then((m) => ({ default: m.FirmaAvanzadaModal })),
);
import { Nom004AuditBadge } from './Nom004AuditBadge';
import { ALL_CLINICAL_TEMPLATES } from '../../constants/clinicalTemplates';
import {
  printOfficialByTemplateId,
  printAcheSwiftHistoriaClinica,
  printAcheSwiftHcPed,
  printAcheSwiftHcRn,
  printNativeAcheSwiftSheet,
} from '../../utils/clinicalPrint';
import { sanitizePrintFolio } from '../../utils/printOfficialClinical';
import { resolvePatientInsurerForFileName } from '../../utils/clinicalFileName';
import { resolveInsurerDisplayName } from '../../constants/catalogs';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  mapTemplateIdToEventType,
  mapEventToTemplateId,
  parseCleanStudiesArray,
} from '../../utils/clinicalEvents';
import { PatientDocumentedRecordsPanel } from './PatientDocumentedRecordsPanel';
import { requiresAltaNote } from '../../constants/clinicalWorkflow';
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
  appendNoteAddendum,
  closeClinicalNote,
  createClosedNote,
  kindFromDocTipo,
  subscribeClinicalNotes,
} from '../../services/clinicalNotesService';
import { useAutoSaveDraft } from '../../hooks/useAutoSaveDraft';
import { logClinicalEvent } from '../../services/clinicalAuditService';

function highlightNativeSection(el: HTMLElement) {
  const prevTransition = el.style.transition;
  const prevBg = el.style.backgroundColor;
  const prevBoxShadow = el.style.boxShadow;
  el.style.transition = 'background-color 0.3s ease, box-shadow 0.3s ease';
  el.style.backgroundColor = 'rgba(254, 240, 138, 0.45)';
  el.style.boxShadow = '0 0 0 3px rgba(250, 204, 21, 0.5)';
  window.setTimeout(() => {
    el.style.backgroundColor = prevBg;
    el.style.boxShadow = prevBoxShadow;
    window.setTimeout(() => {
      el.style.transition = prevTransition;
    }, 300);
  }, 1200);
}

function notasIguales(a: NotaMedicaNom004, b: NotaMedicaNom004): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function getNowTimestamp(): number {
  return Date.now();
}

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void | Promise<void>;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
  initialDocTipo?: string;
  triggerNotification?: (
    notification: { type?: 'success' | 'error' | 'warning' | 'info'; title?: string; message?: string } | string,
    type?: 'success' | 'error' | 'warning' | 'info',
  ) => void;
}

function resolveDocIdFromInitialTipo(raw?: string): string | null {
  if (!raw) return null;
  const k = raw.trim().toLowerCase();
  if (!k) return null;
  if (k === 'hc' || k === 'nota_hc' || k === 'historia_clinica') return 'hc';
  if (k === 'hc_ped' || k === 'nota_hc_ped' || k === 'pediatrico') return 'nota_hc_ped';
  if (k === 'hc_rn' || k === 'nota_hc_rn' || k === 'rn') return 'nota_hc_rn';
  if (k === 'evol' || k === 'evolucion' || k === 'nota_evolucion') return 'nota_evolucion';
  if (k === 'egreso' || k === 'alta' || k === 'nota_egreso') return 'nota_egreso';
  if (k === 'receta' || k === 'nota_receta') return 'nota_receta';
  if (k === 'lab' || k === 'laboratorio' || k === 'sol_lab') return 'sol_lab';
  if (k === 'imagen' || k === 'imagenologia' || k === 'sol_imagen') return 'sol_imagen';
  if (k === 'interconsulta' || k === 'sol_interconsulta') return 'sol_interconsulta';
  if (k === 'consentimiento' || k === 'sol_consentimiento') return 'sol_consentimiento';
  if (ALL_CLINICAL_TEMPLATES.some((t) => t.id === raw)) return raw;
  return null;
}

export function HistoriaClinicaSuite(props: Props) {
  const { patient, onSave, theme, readOnly, profile, initialDocTipo } = props;
  useClinicalPredictions(profile?.uid);
  const [nota, setNota] = useState<NotaMedicaNom004>(() =>
    parseNotaHydratedFromPatient(
      patient,
      typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
    ),
  );
  const autoModalidad = useMemo(() => {
    if (patient.edad != null) {
      if (patient.edad === 0) return 'rn';
      if (patient.edad < 18) return 'pediatrico';
    }
    return 'adulto';
  }, [patient.edad]);
  const [modalidad, setModalidad] = useState<'adulto' | 'pediatrico' | 'rn'>(() => {
    const fromProp = resolveDocIdFromInitialTipo(initialDocTipo);
    if (fromProp === 'nota_hc_ped') return 'pediatrico';
    if (fromProp === 'nota_hc_rn') return 'rn';
    return nota.tipoModalidad || autoModalidad;
  });
  const [activeDocumentId, setActiveDocumentId] = useState<'hc' | string>(() => {
    const fromProp = resolveDocIdFromInitialTipo(initialDocTipo);
    if (fromProp) return fromProp;
    try {
      const stored = localStorage.getItem(`mediswift_active_format_${patient.id}`);
      if (stored) {
        localStorage.removeItem(`mediswift_active_format_${patient.id}`);
        return stored === 'nota_hc' ? 'hc' : stored;
      }
    } catch {
      // Ignorar errores de almacenamiento local
    }
    return 'hc';
  });
  const [isSplitInsuranceOpen, setIsSplitInsuranceOpen] = useState(() => {
    try {
      return localStorage.getItem(`mediswift_split_insurance_${patient.id}`) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileSplitPane, setMobileSplitPane] = useState<'hc' | 'insurance'>('insurance');

  useEffect(() => {
    const onOpenSplit = (ev: Event) => {
      const detail = (ev as CustomEvent<{ patientId?: string }>).detail;
      if (!detail?.patientId || detail.patientId === patient.id) {
        setIsSplitInsuranceOpen(true);
        setMobileSplitPane('insurance');
      }
    };
    window.addEventListener('mediswift:open-split-insurance', onOpenSplit);
    return () => window.removeEventListener('mediswift:open-split-insurance', onOpenSplit);
  }, [patient.id]);
  const [activeInstitution, setActiveInstitution] = useState<ClinicalInstitution>(() =>
    clinicalInstitutionService.getActiveInstitution(),
  );

  const handleInstitutionChange = useCallback(
    (inst: ClinicalInstitution, applyTemplate = false) => {
      setActiveInstitution(inst);
      setNota((prev) => ({
        ...prev,
        acheSwiftData: {
          ...(prev.acheSwiftData || {}),
          institucion_id: inst.id,
          institucion_logo: inst.logoUrl,
          institucion_plantilla_id: inst.templateId || 'hc',
          med_estab: inst.name,
          med_dom: inst.address ?? '',
          ...(inst.clues !== undefined ? { med_clues: inst.clues } : {}),
        },
      }));
      if (applyTemplate && inst.templateId) {
        const tpl = inst.templateId.trim();
        if (tpl === 'hc' || tpl === 'nota_hc') {
          setActiveDocumentId('hc');
        } else if (ALL_CLINICAL_TEMPLATES.some((t) => t.id === tpl)) {
          setActiveDocumentId(tpl);
        } else {
          setIsSplitInsuranceOpen(true);
        }
      }
    },
    [],
  );
  const buildInitialPatientFormats = useCallback(
    (pt: Patient): Record<string, Record<string, string>> => {
      const initial: Record<string, Record<string, string>> = {};
      ALL_CLINICAL_TEMPLATES.forEach((t) => {
        let base: Record<string, string> = { ...t.defaultFields };
        if (t.id === 'sol_lab') {
          base = {
            ...base,
            estudios: (pt.solicitudes?.lab || '').trim(),
            diagnostico: pt.diagnostico || base.diagnostico || '',
            indicacionesMuestra: pt.solicitudes?.labNotas || base.indicacionesMuestra || '',
          };
        } else if (t.id === 'sol_imagen') {
          base = {
            ...base,
            estudios: (pt.solicitudes?.imaging || '').trim(),
            diagnosticoPresuntivo: pt.diagnostico || base.diagnosticoPresuntivo || '',
            regionAnatomica: pt.solicitudes?.imagingNotas || base.regionAnatomica || '',
          };
        }
        try {
          const savedForPatient =
            localStorage.getItem(`mediswift_wip_formato_${pt.id}_${t.id}`) ||
            localStorage.getItem(`mediswift_patient_formato_${pt.id}_${t.id}`);
          if (savedForPatient) {
            base = { ...base, ...JSON.parse(savedForPatient) };
          }
        } catch {
          // Ignorar JSON inválido en borrador local
        }
        initial[t.id] = base;
      });
      return initial;
    },
    [],
  );

  const [customFormatValues, setCustomFormatValues] = useState<
    Record<string, Record<string, string>>
  >(() => buildInitialPatientFormats(patient));
  const [confirmBoxChecked, setConfirmBoxChecked] = useState<boolean>(false);
  const [confirmedFormatIds, setConfirmedFormatIds] = useState<Record<string, boolean>>({});
  const [dirtyTemplateIds, setDirtyTemplateIds] = useState<Record<string, boolean>>({});
  const [pendingFormatSwitch, setPendingFormatSwitch] = useState<{
    formatId: string;
    initialVals?: Record<string, string>;
    label: string;
  } | null>(null);
  const [formatSwitchError, setFormatSwitchError] = useState<string | null>(null);
  const formatResetPatientRef = useRef<string>(patient.id);
  const patientSnapshotRef = useRef<Patient>(patient);
  useEffect(() => {
    patientSnapshotRef.current = patient;
  }, [patient]);

  useEffect(() => {
    if (formatResetPatientRef.current === patient.id) return;
    formatResetPatientRef.current = patient.id;
    const ptSnap = patientSnapshotRef.current;
    const timer = window.setTimeout(() => {
      setCustomFormatValues(buildInitialPatientFormats(ptSnap));
      setConfirmBoxChecked(false);
      setConfirmedFormatIds({});
      setDirtyTemplateIds({});
      setPendingFormatSwitch(null);
      setFormatSwitchError(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [patient.id, buildInitialPatientFormats]);

  const isSpecializedHc = activeDocumentId === 'nota_hc_ped' || activeDocumentId === 'nota_hc_rn';
  const activeTemplateDef = useMemo(() => {
    if (activeDocumentId === 'hc' || isSpecializedHc) return null;
    return ALL_CLINICAL_TEMPLATES.find((t) => t.id === activeDocumentId) || null;
  }, [activeDocumentId, isSpecializedHc]);

  const handleFormatValueChange = (fieldId: string, val: string) => {
    if (activeDocumentId === 'hc') return;
    setConfirmedFormatIds((prev) => ({ ...prev, [activeDocumentId]: false }));
    setDirtyTemplateIds((prev) => ({ ...prev, [activeDocumentId]: true }));
    setConfirmBoxChecked(false);
    setCustomFormatValues((prev) => {
      const currentDoc = prev[activeDocumentId] || {};
      const updatedDoc = {
        ...currentDoc,
        [fieldId]: val,
      };
      const updated = {
        ...prev,
        [activeDocumentId]: updatedDoc,
      };
      // Conservar solo edición temporal local; NO crea ni registra nada hasta confirmar creación
      try {
        localStorage.setItem(
          `mediswift_wip_formato_${patient.id}_${activeDocumentId}`,
          JSON.stringify(updatedDoc),
        );
      } catch {
        // Ignorar errores de almacenamiento local
      }
      return updated;
    });
  };

  const handleSelectFormatInCanvas = useCallback(
    (formatId: string, initialVals?: Record<string, string>) => {
      // Cambiar vista previa del formato SIN guardar ni autocrear documento en el expediente
      if (initialVals && formatId !== 'hc') {
        setCustomFormatValues((prev) => ({
          ...prev,
          [formatId]: {
            ...(prev[formatId] || {}),
            ...initialVals,
          },
        }));
      }

      const normalizedId = formatId === 'nota_hc' ? 'hc' : formatId;
      if (normalizedId === 'nota_hc_ped') {
        setModalidad('pediatrico');
        setNota((prev) =>
          prev.tipoModalidad === 'pediatrico' ? prev : { ...prev, tipoModalidad: 'pediatrico' },
        );
      } else if (normalizedId === 'nota_hc_rn') {
        setModalidad('rn');
        setNota((prev) => (prev.tipoModalidad === 'rn' ? prev : { ...prev, tipoModalidad: 'rn' }));
      } else if (normalizedId === 'hc') {
        setModalidad('adulto');
        setNota((prev) =>
          prev.tipoModalidad === 'adulto' || (!prev.tipoModalidad && autoModalidad === 'adulto')
            ? prev
            : { ...prev, tipoModalidad: 'adulto' },
        );
      }
      setConfirmBoxChecked(false);
      setActiveDocumentId(normalizedId);
    },
    [autoModalidad],
  );

  useEffect(() => {
    const onOpenFormat = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          patientId?: string;
          formatId?: string;
          initialValues?: Record<string, string>;
        }>
      ).detail;
      if (!detail?.formatId || detail.patientId !== patient.id) return;
      handleSelectFormatInCanvas(detail.formatId, detail.initialValues);
    };
    window.addEventListener('mediswift:open-format', onOpenFormat);
    return () => window.removeEventListener('mediswift:open-format', onOpenFormat);
  }, [patient.id, handleSelectFormatInCanvas]);

  const [showResumenModal, setShowResumenModal] = useState(false);
  const [showFormatEditorModal, setShowFormatEditorModal] = useState(false);
  const [formatEditorId] = useState<string>('sol_lab');
  const [showCalculatorsModal, setShowCalculatorsModal] = useState(false);
  const device = useDeviceProfile();
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [moreMenuPos, setMoreMenuPos] = useState<{ top: number; right: number; maxHeight: number }>({
    top: 56,
    right: 12,
    maxHeight: 520,
  });
  const moreMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [showVademecumModal, setShowVademecumModal] = useState(false);
  const [showCie10ContextModal, setShowCie10ContextModal] = useState(false);
  const [showFirmaAvanzada, setShowFirmaAvanzada] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showAuditDetails, setShowAuditDetails] = useState(false);
  const [showMacrosModal, setShowMacrosModal] = useState(false);
  const macrosDialogRef = useRef<HTMLDivElement | null>(null);
  const macrosCloseRef = useRef<HTMLButtonElement | null>(null);
  const [showNegFeedback, setShowNegFeedback] = useState(false);
  const [showInstitutionBar, setShowInstitutionBar] = useState(false);
  const [showRecordsPanel, setShowRecordsPanel] = useState(false);
  const [showClosedNotesPanel, setShowClosedNotesPanel] = useState(false);
  const [sideRailTab, setSideRailTab] = useState<'secciones' | 'signos' | 'asistente'>('secciones');
  const [sheetMargin, setSheetMargin] = useState<LetterMargin>(() => {
    try {
      const tid = tenantService.getActiveTenant().id || 'default';
      return (
        (localStorage.getItem(`mediswift_letter_margin:${tid}`) as LetterMargin) ||
        (localStorage.getItem('mediswift_letter_margin') as LetterMargin) ||
        'normal'
      );
    } catch {
      return 'normal';
    }
  });
  const [forceLetterPreview, setForceLetterPreview] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string>('sec-identificacion');
  const [lastFocusedField] = useState<keyof NotaMedicaNom004>('motivoConsulta');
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
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [confirmNew, setConfirmNew] = useState(() => peekForceNewNote(patient.id));
  const confirmOpenedRef = useRef(false);
  const [notes, setNotes] = useState<ClinicalNoteRecord[]>([]);
  const confirmDialogRef = useRef<HTMLDivElement>(null);
  const confirmCancelRef = useRef<HTMLButtonElement>(null);
  const formatSwitchDialogRef = useRef<HTMLDivElement>(null);
  const formatSwitchCancelRef = useRef<HTMLButtonElement>(null);
  const sectionMobileDrawerRef = useRef<HTMLDivElement>(null);
  const sectionMobileCloseRef = useRef<HTMLButtonElement>(null);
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
  const [isSectionRailPinned, setIsSectionRailPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mediswift_hc_rail_pinned_v2') === 'true';
    } catch {
      return false;
    }
  });
  const [isSectionRailHoverOpen, setIsSectionRailHoverOpen] = useState(false);
  const [isSectionMobileDrawerOpen, setIsSectionMobileDrawerOpen] = useState(false);
  const sectionHoverTimerRef = useRef<number | null>(null);

  const closeMoreMenu = useCallback(() => setMoreMenuOpen(false), []);
  useExclusiveOverlay('nota-mas-menu', moreMenuOpen, closeMoreMenu);
  useFocusTrap(moreMenuOpen, moreMenuRef, { onEscape: closeMoreMenu });

  const closeMacrosModal = useCallback(() => setShowMacrosModal(false), []);
  useExclusiveOverlay('hc-macros-modal', showMacrosModal, closeMacrosModal);
  useFocusTrap(showMacrosModal, macrosDialogRef, { onEscape: closeMacrosModal, initialFocusRef: macrosCloseRef });

  const closePendingFormatSwitch = useCallback(() => {
    setPendingFormatSwitch(null);
    setFormatSwitchError(null);
  }, []);
  useExclusiveOverlay('hc-format-switch-confirm', Boolean(pendingFormatSwitch), closePendingFormatSwitch);
  useFocusTrap(Boolean(pendingFormatSwitch), formatSwitchDialogRef, {
    onEscape: closePendingFormatSwitch,
    initialFocusRef: formatSwitchCancelRef,
  });

  useEffect(() => {
    const tid = tenantService.getActiveTenant().id || 'default';
    void idbGetSetting<LetterMargin>(`mediswift_letter_margin:${tid}`).then((val) => {
      if (val === 'compacto' || val === 'normal' || val === 'amplio') {
        setSheetMargin(val);
      }
    });
  }, []);

  const handleSheetMarginChange = (m: LetterMargin) => {
    setSheetMargin(m);
    try {
      const tid = tenantService.getActiveTenant().id || 'default';
      localStorage.setItem(`mediswift_letter_margin:${tid}`, m);
      localStorage.setItem('mediswift_letter_margin', m);
      void idbSetSetting(`mediswift_letter_margin:${tid}`, m);
    } catch {
      // Ignorar errores de almacenamiento local
    }
  };

  useEffect(() => {
    if (!moreMenuOpen) return;
    const updateMenuPos = () => {
      const rect = moreMenuBtnRef.current?.getBoundingClientRect();
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      if (!rect) return;
      const top = Math.max(8, Math.min(rect.bottom + 6, vh - 220));
      const right = Math.max(8, Math.min(vw - rect.right, vw - 240));
      const maxHeight = Math.max(200, vh - top - 12);
      setMoreMenuPos({ top, right, maxHeight });
    };
    updateMenuPos();
    window.addEventListener('resize', updateMenuPos);
    return () => window.removeEventListener('resize', updateMenuPos);
  }, [moreMenuOpen]);

  useEffect(() => {
    if (!isSectionRailHoverOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSectionRailHoverOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSectionRailHoverOpen]);

  useEffect(() => {
    const onToolsRailPinned = () => {
      if (window.innerWidth < 1440) {
        setIsSectionRailPinned(false);
        try {
          localStorage.setItem('mediswift_hc_rail_pinned_v2', 'false');
        } catch {
          // Ignorar errores de almacenamiento local
        }
      }
    };
    window.addEventListener('mediswift:tools-rail-pinned', onToolsRailPinned);
    return () => window.removeEventListener('mediswift:tools-rail-pinned', onToolsRailPinned);
  }, []);

  const openSectionRailHover = useCallback(() => {
    if (sectionHoverTimerRef.current) {
      window.clearTimeout(sectionHoverTimerRef.current);
      sectionHoverTimerRef.current = null;
    }
    setIsSectionRailHoverOpen(true);
  }, []);

  const closeSectionRailHover = useCallback(() => {
    if (sectionHoverTimerRef.current) window.clearTimeout(sectionHoverTimerRef.current);
    sectionHoverTimerRef.current = window.setTimeout(() => {
      setIsSectionRailHoverOpen(false);
    }, 200);
  }, []);

  const closeSectionMobileDrawer = useCallback(() => setIsSectionMobileDrawerOpen(false), []);
  useExclusiveOverlay('hc-sections-mobile', isSectionMobileDrawerOpen, closeSectionMobileDrawer);
  useFocusTrap(isSectionMobileDrawerOpen, sectionMobileDrawerRef, {
    onEscape: closeSectionMobileDrawer,
    initialFocusRef: sectionMobileCloseRef,
  });

  const toggleSectionRail = () => {
    const next = !isSectionRailPinned;
    setIsSectionRailPinned(next);
    try {
      localStorage.setItem('mediswift_hc_rail_pinned_v2', String(next));
    } catch {
      // Ignorar errores de almacenamiento local
    }
    setIsSectionRailHoverOpen(false);
    if (next) {
      window.dispatchEvent(new CustomEvent('mediswift:hc-rail-pinned'));
    }
  };

  const [toolbarDock, setToolbarDock] = useState<'bottom' | 'top'>(() => {
    try {
      const saved = localStorage.getItem('mediswift_toolbar_dock');
      return saved === 'top' || saved === 'bottom' ? saved : 'bottom';
    } catch {
      return 'bottom';
    }
  });

  const handleToggleToolbarDock = () => {
    setToolbarDock((prev) => {
      const next = prev === 'bottom' ? 'top' : 'bottom';
      try {
        localStorage.setItem('mediswift_toolbar_dock', next);
      } catch {
        // Ignorar errores de almacenamiento local
      }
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
  const lock = useSectionLock(hasData, readOnly, patient.id, { preferUnlocked: true });

  useExclusiveOverlay('nueva-nota-confirm', confirmNew, closeConfirmNew);
  useFocusTrap(confirmNew, confirmDialogRef, { onEscape: closeConfirmNew, initialFocusRef: confirmCancelRef });

  useEffect(() => subscribeClinicalNotes(patient.id, setNotes), [patient.id]);

  // Bitácora de auditoría al consultar expediente clínico
  const patientFolioSnap = displayFolio(patient);
  useEffect(() => {
    if (!patient.id) return;
    void logClinicalEvent(
      'read_sensitive_record',
      'historia_clinica',
      patient.id,
      { folio: patientFolioSnap, paciente: patient.nombre },
      profile,
    );
  }, [patient.id, patient.nombre, patientFolioSnap, profile]);

  // Nota: El autoguardado unificado (localStorage + Firestore patients + clinicalNotes) corre
  // en un único efecto debounced (1200ms) más abajo para evitar carreras entre dos autosaves.
  void useAutoSaveDraft;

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
  const closedNotes = useMemo(() => notes.filter((n) => n.status === 'cerrada'), [notes]);
  const [addendumNoteId, setAddendumNoteId] = useState<string>('');
  const [addendumText, setAddendumText] = useState<string>('');
  const [isSavingAddendum, setIsSavingAddendum] = useState<boolean>(false);

  const handleAppendAddendum = async () => {
    const targetId = addendumNoteId || closedNotes[0]?.id;
    if (!targetId || !addendumText.trim() || isSavingAddendum) return;
    setIsSavingAddendum(true);
    try {
      const actor = actorFromProfile(profile);
      await appendNoteAddendum({
        patientId: patient.id,
        noteId: targetId,
        texto: addendumText.trim(),
        autorUid: actor.actorUid || profile?.uid || 'anon',
        autorNombre: actor.actorNombre,
        authorRole: profile?.role || 'medico',
        autorCedula: actor.actorCedula,
      });
      setAddendumText('');
      triggerNotification({
        type: 'success',
        title: 'Adenda Clínica Registrada',
        message: 'La adenda ha sido sellada con hash SHA-256 e incorporada a la nota cerrada.',
      });
    } catch (err) {
      triggerNotification({
        type: 'error',
        title: 'Error al registrar adenda',
        message: err instanceof Error ? err.message : 'No se pudo anexar la adenda.',
      });
    } finally {
      setIsSavingAddendum(false);
    }
  };

  // Determina la modalidad clínica inicial según edad del paciente
  // Sincronizar si initialDocTipo cambia desde el padre (NotaMedicaTab)
  useEffect(() => {
    const resolved = resolveDocIdFromInitialTipo(initialDocTipo);
    if (!resolved) return;
    const timer = window.setTimeout(() => {
      setActiveDocumentId(resolved);
      if (resolved === 'nota_hc_ped') {
        setModalidad('pediatrico');
        setNota((prev) =>
          prev.tipoModalidad === 'pediatrico' ? prev : { ...prev, tipoModalidad: 'pediatrico' },
        );
      } else if (resolved === 'nota_hc_rn') {
        setModalidad('rn');
        setNota((prev) => (prev.tipoModalidad === 'rn' ? prev : { ...prev, tipoModalidad: 'rn' }));
      } else if (resolved === 'hc') {
        setModalidad('adulto');
        setNota((prev) =>
          prev.tipoModalidad === 'adulto' ? prev : { ...prev, tipoModalidad: 'adulto' },
        );
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialDocTipo]);

  void ClinicalEngine;

  // Esquema resuelto de format-core (MasterSchema de 184 campos + extensiones validadas R1-R7 de la clínica activa)
  const [resolvedSchema, setResolvedSchema] = useState<FormatResolvedSchema | null>(null);

  useEffect(() => {
    let isMounted = true;
    const loadResolvedSchema = async () => {
      try {
        const instId = activeInstitution.id || 'mediswift-flagship';
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
        const extCol = collection(targetDb, 'institutions', instId, 'format_extensions');
        const extSnap = await getDocs(extCol);
        const ops: ExtensionOp[] = [];
        extSnap.forEach((d) => {
          const data = d.data() as Partial<FormatExtension>;
          if (data.active !== false && Array.isArray(data.ops)) {
            ops.push(...data.ops);
          }
        });
        const resolved = await resolveSchema(HISTORIA_CLINICA_MASTER_SCHEMA, ops, {
          institutionId: instId,
        });
        if (isMounted) {
          setResolvedSchema(resolved);
        }
      } catch (err) {
        console.warn('[HistoriaClinicaSuite] Error al resolver esquema extendido:', err);
      }
    };
    void loadResolvedSchema();
    return () => {
      isMounted = false;
    };
  }, [activeInstitution.id]);

  // Ventana única de gracia NOM-004 de 30 minutos post-firma
  const [graceCheckNow, setGraceCheckNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setGraceCheckNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const signedAtTimestamp = useMemo(() => {
    const pExt = patient as Patient & { hcSignedAt?: unknown };
    const asExt = patient.acheSwift as (Patient['acheSwift'] & { signedAt?: unknown }) | undefined;
    const sa = pExt.hcSignedAt || asExt?.signedAt || (patient.notaCerrada ? patient.notaMedicaUpdatedAt : null);
    if (!sa || (typeof sa !== 'string' && typeof sa !== 'number' && !(sa instanceof Date))) return null;
    const t = new Date(sa).getTime();
    return isNaN(t) ? null : t;
  }, [patient]);

  const isGraceExpired = useMemo(() => {
    if (!signedAtTimestamp) return false;
    return graceCheckNow - signedAtTimestamp > NOM004_GRACE_PERIOD_MS;
  }, [signedAtTimestamp, graceCheckNow]);

  const fieldsLocked = lock.isLocked || isGraceExpired;

  // Documento nuevo / nota reabierta: no arrancar en edición bloqueada
  useEffect(() => {
    if (!readOnly && !patient.notaCerrada) {
      lock.startEdit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar paciente o estado de nota
  }, [patient.id, patient.notaCerrada, readOnly]);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'draft' | 'saved' | 'error'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const skipAutosave = useRef(false);
  const suppressAutosaveOnce = useRef(false);
  const cloudDraftIdRef = useRef<string | undefined>(draftNote?.id);
  const dirtyRef = useRef(false);
  const hydratedPatientRef = useRef<string | null>(null);
  const autosaveGen = useRef(0);
  const pendingPatientSave = useRef<{ id: string; patch: Partial<Patient> } | null>(null);
  const patientSaveTimer = useRef<number | null>(null);

  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  const queuePatientSave = useCallback((partial: Partial<Patient>) => {
    const id = patient.id;
    const prev = pendingPatientSave.current;
    pendingPatientSave.current = {
      id,
      patch: prev && prev.id === id ? { ...prev.patch, ...partial } : { ...partial },
    };
    if (patientSaveTimer.current != null) window.clearTimeout(patientSaveTimer.current);
    patientSaveTimer.current = window.setTimeout(() => {
      const queued = pendingPatientSave.current;
      pendingPatientSave.current = null;
      patientSaveTimer.current = null;
      if (!queued) return;
      void onSaveRef.current({ id: queued.id, ...queued.patch });
    }, 800);
  }, [patient.id]);

  useEffect(() => {
    return () => {
      if (patientSaveTimer.current != null) window.clearTimeout(patientSaveTimer.current);
      const queued = pendingPatientSave.current;
      pendingPatientSave.current = null;
      if (queued) void onSaveRef.current({ id: queued.id, ...queued.patch });
    };
  }, []);

  // La hoja nativa es la editora de este folio: evita que un postMessage legado
  // vuelva a persistir un payload AcheSwift encima del expediente abierto.
  useEffect(() => {
    AcheSwiftSyncService.setEmbedPatientId(patient.id);
    return () => {
      if (AcheSwiftSyncService.isEmbedPatient(patient.id)) {
        AcheSwiftSyncService.setEmbedPatientId(null);
      }
    };
  }, [patient.id]);

  useEffect(() => {
    const switchingPatient = hydratedPatientRef.current !== patient.id;
    if (switchingPatient) {
      hydratedPatientRef.current = patient.id;
      dirtyRef.current = false;
    } else if (dirtyRef.current) {
      return;
    }

    const ptSnap = patientSnapshotRef.current;
    let next = parseNotaHydratedFromPatient(
      {
        ...ptSnap,
        historiaClinicaNom004: patient.historiaClinicaNom004,
        hcAutosavedAt: patient.hcAutosavedAt,
      },
      legacyNota,
    );
    if (switchingPatient) {
      try {
        const raw = localStorage.getItem(`mediswift_draft_hc_${patient.id}`);
        if (raw) {
          const draft = JSON.parse(raw) as { nota?: NotaMedicaNom004; updatedAt?: number };
          const serverAt = typeof patient.hcAutosavedAt === 'number' ? patient.hcAutosavedAt : 0;
          if (draft.nota && typeof draft.updatedAt === 'number' && draft.updatedAt > serverAt) {
            next = parseNotaHydratedFromPatient(
              { ...ptSnap, historiaClinicaNom004: draft.nota },
              legacyNota,
            );
          }
        }
      } catch {
        /* borrador local ilegible */
      }
    }

    const timer = window.setTimeout(() => {
      setNota((prev) => {
        if (notasIguales(prev, next)) return prev;
        suppressAutosaveOnce.current = true;
        return next;
      });
      if (next.tipoModalidad) {
        setModalidad(next.tipoModalidad);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [patient.id, patient.historiaClinicaNom004, patient.hcAutosavedAt, legacyNota]);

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

  // Autoguardado: borrador local, expediente (historiaClinicaNom004) y clinicalNotes
  useEffect(() => {
    skipAutosave.current = true;
    const timer = window.setTimeout(() => {
      setAutosaveStatus('idle');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [patient.id]);

  const isActiveDocumentConfirmed = useMemo(() => {
    const docId = activeDocumentId || 'hc';
    if (confirmedFormatIds[docId]) return true;
    if (docId === 'hc' || docId === 'nota_hc_ped' || docId === 'nota_hc_rn') {
      const targetMod = docId === 'nota_hc_ped' ? 'pediatrico' : docId === 'nota_hc_rn' ? 'rn' : 'adulto';
      const persistedMod = patient.historiaClinicaNom004?.tipoModalidad || 'adulto';
      return Boolean(
        patient.historiaClinicaCompleta &&
          persistedMod === targetMod &&
          autosaveStatus !== 'draft' &&
          autosaveStatus !== 'saving',
      );
    }
    return Boolean(
      (patient.eventosClinicos ?? []).some((e) => !e.deleted && mapEventToTemplateId(e) === docId),
    );
  }, [
    activeDocumentId,
    autosaveStatus,
    confirmedFormatIds,
    patient.historiaClinicaCompleta,
    patient.historiaClinicaNom004?.tipoModalidad,
    patient.eventosClinicos,
  ]);

  // Sin creación ni guardado automático en nube: los cambios permanecen en pantalla hasta confirmar creación
  useEffect(() => {
    ++autosaveGen.current;
    if (skipAutosave.current) {
      skipAutosave.current = false;
      return;
    }
    if (suppressAutosaveOnce.current) {
      suppressAutosaveOnce.current = false;
      return;
    }
    if (fieldsLocked || readOnly) return;

    dirtyRef.current = true;
    const timer = window.setTimeout(() => {
      setConfirmBoxChecked(false);
      setAutosaveStatus('draft');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [nota, modalidad, patient.id, fieldsLocked, readOnly]);

  const updateField = (key: keyof NotaMedicaNom004, value: string) => {
    setNota((prev) => {
      historyRef.current = [...historyRef.current.slice(-19), prev];
      futureRef.current = [];
      return { ...prev, [key]: value };
    });
    setCanUndo(true);
    setCanRedo(false);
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

  // Autorellenar NEG estándar (niega únicamente antecedentes y sistemas vacíos sin inventar motivo/EF/dx/plan)
  const handleAutorellenarNeg = () => {
    if (fieldsLocked) return;
    void autorellenarNegados;
    setNota((prev) => autorellenarNegadosAcheSwift(prev, patient));
    setShowNegFeedback(true);
    setTimeout(() => setShowNegFeedback(false), 2500);
  };

  /** Resuelve el campo editable de destino cuando hay un formato distinto a HC abierto */
  const resolveActiveFormatTargetField = (
    preferredKeys: string[],
  ): { fieldId: string; currentVal: string } | null => {
    if (!activeTemplateDef) return null;
    const currentDoc = customFormatValues[activeDocumentId] || activeTemplateDef.defaultFields;
    const activeEl = document.activeElement;
    if (
      activeEl instanceof HTMLTextAreaElement ||
      activeEl instanceof HTMLInputElement
    ) {
      const candidateName = activeEl.getAttribute('name') || activeEl.getAttribute('data-field-id') || '';
      if (candidateName && activeTemplateDef.fields.some((f) => f.id === candidateName)) {
        return { fieldId: candidateName, currentVal: currentDoc[candidateName] || '' };
      }
    }
    for (const k of preferredKeys) {
      if (activeTemplateDef.fields.some((f) => f.id === k)) {
        return { fieldId: k, currentVal: currentDoc[k] || '' };
      }
    }
    const firstTextarea =
      activeTemplateDef.fields.find((f) => f.isMultiline) || activeTemplateDef.fields[0];
    if (firstTextarea) {
      return { fieldId: firstTextarea.id, currentVal: currentDoc[firstTextarea.id] || '' };
    }
    return null;
  };

  const handleApplyFormatting = (type: MarkdownFormat | 'upper' | 'h2' | 'h3') => {
    if (fieldsLocked) return;

    // Si estamos en un formato distinto a HC (Nota evolución, Egreso, etc.), aplicar al campo del formato activo
    if (activeTemplateDef) {
      const target = resolveActiveFormatTargetField(['evolucion', 'subjetivo', 'objetivo', 'plan', 'resumenClinico', 'estudios']);
      if (!target) return;
      const activeEl = document.activeElement;
      const textarea = activeEl instanceof HTMLTextAreaElement ? activeEl : null;
      const currentVal = target.currentVal;
      let start = 0;
      let end = currentVal.length;
      if (textarea && typeof textarea.selectionStart === 'number' && typeof textarea.selectionEnd === 'number') {
        start = textarea.selectionStart;
        end = textarea.selectionEnd;
      }

      if (type === 'upper') {
        if (!currentVal.trim()) return;
        const selected = currentVal.slice(start, end);
        const transformed = (selected || currentVal).toUpperCase();
        const nextVal = selected ? currentVal.slice(0, start) + transformed + currentVal.slice(end) : transformed;
        handleFormatValueChange(target.fieldId, nextVal);
        return;
      }
      if (type === 'h3') {
        const before = currentVal.slice(0, start);
        const selected = currentVal.slice(start, end);
        const after = currentVal.slice(end);
        const lines = (selected || currentVal).split('\n');
        const h3Lines = lines.map((l) => (l.startsWith('### ') ? l.slice(4) : `### ${l}`)).join('\n');
        handleFormatValueChange(target.fieldId, selected ? before + h3Lines + after : h3Lines);
        return;
      }
      const res = applyMarkdownFormat(currentVal, start, end, type === 'h2' ? 'heading' : type);
      handleFormatValueChange(target.fieldId, res.text);
      return;
    }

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

    // Si hay un formato no-HC activo, insertar directamente en el campo correspondiente del formato
    if (activeTemplateDef) {
      const preferred =
        fallback === 'tratamientoPlan'
          ? ['plan', 'prescripcion', 'planAlta', 'indicaciones', 'tratamiento']
          : ['exploracion', 'objetivo', 'evolucion', 'resumenClinico', 'subjetivo'];
      const target = resolveActiveFormatTargetField(preferred);
      if (!target) return;
      handleFormatValueChange(target.fieldId, appendClinicalBlock(target.currentVal, block));
      return;
    }

    const targetKey =
      typeof nota[lastFocusedField] === 'string' && lastFocusedField !== 'motivoConsulta'
        ? lastFocusedField
        : fallback;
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
    if (!prev) {
      setCanUndo(false);
      return;
    }
    futureRef.current.push(nota);
    setCanUndo(historyRef.current.length > 0);
    setCanRedo(true);
    setNota(prev);
  };

  const handleRedo = () => {
    const next = futureRef.current.pop();
    if (!next) {
      setCanRedo(false);
      return;
    }
    historyRef.current.push(nota);
    setCanUndo(true);
    setCanRedo(futureRef.current.length > 0);
    setNota(next);
  };

  const handleCie10Select = (codigo: string, diagnosticoLine: string) => {
    if (activeTemplateDef) {
      const target = resolveActiveFormatTargetField([
        'diagnostico',
        'diagnosticoPresuntivo',
        'diagnosticoIngreso',
        'diagnosticoEgreso',
        'sospechaDiagnostica',
        'analisis',
      ]);
      if (target) {
        const existingFmt = target.currentVal.trim();
        const nextFmtDiag = existingFmt ? `${existingFmt}\n${diagnosticoLine}` : diagnosticoLine;
        handleFormatValueChange(target.fieldId, nextFmtDiag);
      }
    }
    setNota((prev) => {
      const existing = (prev.acheSwiftData?.dx || prev.diagnostico || '').trim();
      const nextDiag = existing ? `${existing}\n${diagnosticoLine}` : diagnosticoLine;
      return {
        ...prev,
        codigoCie10: codigo,
        diagnostico: nextDiag,
        acheSwiftData: {
          ...(prev.acheSwiftData || {}),
          dx: nextDiag,
          cie10: prev.acheSwiftData?.cie10 || codigo,
        },
      };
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

  // Emergency Order Bundles handler (solo prellena en memoria hasta confirmar creación)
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
    const mergedLabs = Array.from(new Set([...curLabs, ...bundle.labStudies.map((s) => `• ${s}`)])).join('\n');
    const mergedImgs = Array.from(new Set([...curImgs, ...bundle.imagingStudies.map((s) => `• ${s}`)])).join('\n');

    setCustomFormatValues((prev) => ({
      ...prev,
      sol_lab: { ...(prev.sol_lab || {}), estudios: mergedLabs, indicacionesMuestra: bundle.defaultNotes },
      sol_imagen: { ...(prev.sol_imagen || {}), estudios: mergedImgs, regionAnatomica: bundle.defaultNotes },
    }));
  };

  // High-Frequency Rx Regimens handler (solo prellena en memoria hasta confirmar creación de la receta)
  const handleApplyRxTemplate = (template: RxTemplate) => {
    if (fieldsLocked) return;
    setNota((prev) => ({
      ...prev,
      tratamientoPlan: prev.tratamientoPlan
        ? `${prev.tratamientoPlan}\n\n[${template.title}]\n${template.plainText}`
        : `[${template.title}]\n${template.plainText}`,
    }));

    setCustomFormatValues((prev) => {
      const prevRx = String(prev.nota_receta?.prescripcion || '').trim();
      return {
        ...prev,
        nota_receta: {
          ...(prev.nota_receta || {}),
          prescripcion: prevRx ? `${prevRx}\n\n${template.plainText}` : template.plainText,
        },
      };
    });
  };

  // Smooth scroll to section inside the workspace container without shifting the outer app
  const scrollToSection = (id: string) => {
    setActiveSectionId(id);
    const container = mainScrollRef.current;
    if (!container) return;

    const el = document.getElementById(id);
    if (!el) return;

    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const targetScrollTop = container.scrollTop + (elRect.top - containerRect.top) - 16;
    container.scrollTo({
      top: Math.max(0, targetScrollTop),
      behavior: 'smooth',
    });
    highlightNativeSection(el);

    if (typeof window !== 'undefined' && window.scrollY !== 0) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  };

  // Two-way Scroll Spy inside mainScrollRef container (adaptado a modalidad activa)
  useEffect(() => {
    const sectionIds =
      modalidad === 'rn'
        ? [
            'sec-identificacion',
            'sec-rn-madre',
            'sec-rn-parto',
            'sec-rn-valoracion',
            'sec-rn-tamizajes',
            'sec-rn-cuidados',
            'sec-motivo',
            'sec-padecimiento',
            'sec-exploracion',
            'sec-gabinete',
            'sec-cie10',
            'sec-pronostico',
            'sec-plan',
            'sec-firma',
          ]
        : modalidad === 'pediatrico'
          ? [
              'sec-identificacion',
              'sec-tutor',
              'sec-motivo',
              'sec-padecimiento',
              'sec-ped-perinatales',
              'sec-ped-alimentacion',
              'sec-ped-vacunas',
              'sec-ahf',
              'sec-app',
              'sec-exploracion',
              'sec-gabinete',
              'sec-cie10',
              'sec-pronostico',
              'sec-plan',
              'sec-firma',
            ]
          : [
              'sec-identificacion',
              'sec-motivo',
              'sec-padecimiento',
              'sec-ahf',
              'sec-apnp',
              'sec-app',
              'sec-ago',
              'sec-ipas',
              'sec-exploracion',
              'sec-gabinete',
              'sec-cie10',
              'sec-pronostico',
              'sec-plan',
              'sec-firma',
            ];

    const container = mainScrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (typeof window !== 'undefined' && window.scrollY !== 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }

      const containerRect = container.getBoundingClientRect();
      const threshold = containerRect.top + 140;

      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const secId = sectionIds[i];
        const el = document.getElementById(secId);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= threshold) {
          setActiveSectionId(secId);
          break;
        }
      }
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, [activeDocumentId, modalidad]);

  const handleCie10Wrapper = () => {};
  void handleCie10Wrapper;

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

      cloudDraftIdRef.current = undefined;

      await onSavePatient({
        id: patient.id,
        historiaClinicaNom004: emptyNota,
        notaMedica: '',
        historiaClinicaCompleta: false,
        notaCerrada: false,
        acheSwift: {
          data: retainAcheSwiftFicha(patient.acheSwift?.data),
          rev: Date.now(),
          savedAt: new Date().toISOString(),
          source: 'medi-swift',
        },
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
      setCanUndo(false);
      setCanRedo(false);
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

  const handleSave = async (): Promise<boolean> => {
    if (isManualSaving || faltaNotaClinica()) return false;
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
      const savedAt = getNowTimestamp();
      const asData = mergeAcheSwiftForSave(patient, payload);
      const signosVitales = mergePatientSignos(
        {
          ...patient,
          acheSwift: {
            data: asData,
            rev: savedAt,
            savedAt: new Date(savedAt).toISOString(),
            source: patient.acheSwift?.source || 'medi-swift',
          },
        },
        payload,
      );

      const actor = actorFromProfile(profile);
      const hcSummary = [
        payload.motivoConsulta ? `Motivo: ${payload.motivoConsulta}` : '',
        payload.diagnostico ? `Dx: ${payload.diagnostico}` : '',
        payload.tratamientoPlan ? `Plan: ${payload.tratamientoPlan}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      const existingEvents = [...(patient.eventosClinicos ?? [])];
      const existingHcIdx = existingEvents.findIndex(
        (e) => e.type === 'historia_clinica' && !e.deleted,
      );
      let updatedEvents = existingEvents;
      if (existingHcIdx >= 0) {
        updatedEvents[existingHcIdx] = {
          ...updatedEvents[existingHcIdx],
          body: hcSummary || compiled.slice(0, 300),
          createdAt: new Date(savedAt).toISOString(),
          createdBy: actor.actorNombre,
        };
      } else {
        const hcEvent = makeClinicalEvent({
          type: 'historia_clinica',
          title: 'Historia Clínica / Nota Médica Inicial',
          body: hcSummary || compiled.slice(0, 300),
          createdBy: actor.actorNombre,
        });
        updatedEvents = appendClinicalEvent(patient, hcEvent);
      }

      const updatedBitacora = appendAudit(patient, {
        ...actor,
        action: 'edicion',
        detalle: 'Guardó Historia Clínica Oficial',
      });

      const rawExpVal = String(asData.expediente ?? '').trim();
      const syncedInsurerName = rawExpVal
        ? resolveInsurerDisplayName(rawExpVal) || rawExpVal
        : resolvePatientInsurerForFileName(patient, payload);

      const updatedPatient: Partial<Patient> & { id: string } = {
        id: patient.id,
        aseguradora: syncedInsurerName,
        historiaClinicaNom004: payload,
        notaMedica: compiled,
        notaMedicaUpdatedAt: new Date(savedAt).toISOString(),
        historiaClinicaCompleta: complete,
        signosVitales,
        eventosClinicos: updatedEvents,
        bitacora: updatedBitacora,
        acheSwift: stripUndefined({
          data: asData,
          rev: savedAt,
          savedAt: new Date(savedAt).toISOString(),
          source: patient.acheSwift?.source || 'medi-swift',
        }),
      };

      const mergedPatientForPrint: Patient = {
        ...patient,
        ...updatedPatient,
      };
      printDocumentWithData(mergedPatientForPrint, payload);

      await onSavePatient(updatedPatient);

      // Persistencia transaccional NOM-004 / NOM-024 con doble escritura y revisiones
      try {
        const instId = activeInstitution.id || 'mediswift-flagship';
        const asExt = patient.acheSwift as (Patient['acheSwift'] & { orphanedValues?: unknown }) | undefined;
        const createdAtObj = patient.createdAt as { toDate?: () => Date } | string | undefined;
        const docRecordToSave: ClinicalDocumentRecord = {
          id: 'historia_clinica',
          patientId: patient.id,
          institutionId: instId,
          formatId: 'hc_184',
          schemaVersion: 1,
          resolvedSchemaHash: resolvedSchema?.hash || 'sha256-master',
          values: asData as Record<string, unknown>,
          orphanedValues: (asExt?.orphanedValues || {}) as Record<string, unknown>,
          createdAt: typeof createdAtObj === 'string'
            ? createdAtObj
            : typeof createdAtObj === 'object' && createdAtObj?.toDate
              ? createdAtObj.toDate().toISOString()
              : new Date(savedAt).toISOString(),
          updatedAt: new Date(savedAt).toISOString(),
          createdByUid: actor.actorUid || 'system',
          createdByName: actor.actorNombre || 'Personal Médico',
          status: 'draft',
        };
        await saveClinicalDocument(
          instId,
          patient.id,
          docRecordToSave,
          {
            uid: actor.actorUid || 'system',
            name: actor.actorNombre || 'Personal Médico',
            role: profile?.role,
            cedula: profile?.cedulaProfesional,
          },
        );
      } catch (errPersist) {
        console.warn('[HistoriaClinicaSuite] Error al sincronizar documento clínico format-core:', errPersist);
      }

      // Sincronizar copia local del borrador
      try {
        localStorage.setItem(
          `mediswift_draft_hc_${patient.id}`,
          JSON.stringify({ nota: payload, updatedAt: getNowTimestamp() }),
        );
      } catch {
        // Ignorar errores de almacenamiento local
      }

      dirtyRef.current = false;
      const savedHcDocId = activeDocumentId || 'hc';
      setConfirmedFormatIds((prev) => ({ ...prev, [savedHcDocId]: true }));
      setConfirmBoxChecked(true);
      setAutosaveStatus('saved');
      setLastSavedAt(new Date());
      lock.lock();
      triggerNotification({
        type: 'success',
        title: 'Creación Confirmada',
        message: 'Historia clínica confirmada y registrada en el expediente.',
      });
      return true;
    } catch (err: unknown) {
      console.error('Error al guardar expediente:', err);
      const errorMsg = firestoreErrorMessage(err, 'Error al guardar en el servidor');
      setAutosaveStatus('error');
      triggerNotification({
        type: 'error',
        title: 'Error al Guardar',
        message: errorMsg,
      });
      return false;
    } finally {
      setIsManualSaving(false);
    }
  };

  const handleCancel = () => {
    suppressAutosaveOnce.current = true;
    dirtyRef.current = false;
    setAutosaveStatus('idle');
    setNota(parseNotaHydratedFromPatient(patient, legacyNota));
    lock.cancelEdit();
  };

  const faltaNotaClinica = () => {
    if (activeDocumentId && activeDocumentId !== 'hc') return false;
    const asd = (nota.acheSwiftData || {}) as Record<string, unknown>;
    const hasMotivo = Boolean(nota.motivoConsulta?.trim() || String(asd.motivo || '').trim());
    const hasEf = Boolean(
      nota.exploracionFisica?.trim() ||
        String(asd.habitus || '').trim() ||
        String(asd.ef_cabeza || '').trim() ||
        String(asd.ef_torax || '').trim() ||
        String(asd.ef_cv || '').trim() ||
        String(asd.ef_abd || '').trim() ||
        String(asd.ef_ext || '').trim() ||
        String(asd.ef_neuro || '').trim() ||
        String(asd.pa || '').trim() ||
        String(asd.fc || '').trim() ||
        String(asd.temp || '').trim(),
    );
    if (hasMotivo && hasEf) return false;
    triggerNotification({
      type: 'warning',
      title: 'La hoja está vacía',
      message: 'Escriba el motivo de consulta y la exploración física antes de guardar o imprimir.',
    });
    return true;
  };

  const printDocumentWithData = (
    overridePatient?: Patient,
    overrideNota?: NotaMedicaNom004,
  ) => {
    if (!overrideNota && faltaNotaClinica()) return;
    const targetPatient = overridePatient || patient;
    const targetNota = overrideNota || nota;
    const targetAseg = resolvePatientInsurerForFileName(targetPatient, targetNota);
    const enrichedPatient: Patient = {
      ...targetPatient,
      aseguradora: targetAseg,
    };
    const hcFecha = String(
      targetNota.acheSwiftData?.fecha_hc ||
        targetPatient.fechaAtencion ||
        targetPatient.fechaIngreso ||
        targetPatient.fecha ||
        '',
    );
    const hcDocType =
      modalidad === 'pediatrico'
        ? 'nota_hc_ped'
        : modalidad === 'rn'
          ? 'nota_hc_rn'
          : 'historia_clinica';

    const printFallbackByModalidad = () => {
      if (modalidad === 'pediatrico') {
        printAcheSwiftHcPed(enrichedPatient, targetNota, profile);
      } else if (modalidad === 'rn') {
        printAcheSwiftHcRn(enrichedPatient, targetNota, profile);
      } else {
        printAcheSwiftHistoriaClinica(enrichedPatient, targetNota, profile);
      }
    };

    if (activeDocumentId && activeDocumentId !== 'hc') {
      const currentVals = customFormatValues[activeDocumentId] || {};
      const success = printOfficialByTemplateId(enrichedPatient, activeDocumentId, currentVals, {
        profile,
        nota: targetNota,
      });
      const folioClinico = sanitizePrintFolio(enrichedPatient);
      if (
        !success &&
        !printNativeAcheSwiftSheet({
          title: `Historia Clínica — ${enrichedPatient.nombre || 'Paciente'}`,
          folio: folioClinico,
          patient: enrichedPatient,
          aseguradora: targetAseg,
          patientNombre: enrichedPatient.nombre,
          fecha: hcFecha,
          docType: hcDocType,
        })
      ) {
        printFallbackByModalidad();
      }
    } else if (
      !printNativeAcheSwiftSheet({
        title: `Historia Clínica — ${enrichedPatient.nombre || 'Paciente'}`,
        folio: sanitizePrintFolio(enrichedPatient),
        patient: enrichedPatient,
        aseguradora: targetAseg,
        patientNombre: enrichedPatient.nombre,
        fecha: hcFecha,
        docType: hcDocType,
      })
    ) {
      printFallbackByModalidad();
    }
  };

  const handlePrintCurrentDocument = () => {
    printDocumentWithData();
  };

  const handleSaveActiveFormat = (): boolean => {
    if (!activeTemplateDef) return false;
    const currentVals = customFormatValues[activeDocumentId] || activeTemplateDef.defaultFields;
    try {
      const actor = actorFromProfile(profile);
      const isEgreso = activeDocumentId === 'nota_egreso';
      const altaHospitalaria = isEgreso && requiresAltaNote(patient);
      const eventType = mapTemplateIdToEventType(activeDocumentId);
      const reqId =
        activeDocumentId === 'sol_lab' || activeDocumentId === 'sol_imagen'
          ? crypto.randomUUID()
          : undefined;
      const bodyPayload = {
        ...currentVals,
        __templateId: activeDocumentId,
        ...(reqId ? { __auxRequestId: reqId } : {}),
      };
      const event = makeClinicalEvent({
        type: eventType,
        title: activeTemplateDef.title || activeTemplateDef.headerTitle,
        body: JSON.stringify(bodyPayload),
        createdBy: actor.actorNombre,
      });

      const nextSolicitudes = { ...(patient.solicitudes || {}) };
      if (activeDocumentId === 'sol_lab') {
        nextSolicitudes.lab = currentVals.estudios || '';
        if (currentVals.indicacionesMuestra) {
          nextSolicitudes.labNotas = currentVals.indicacionesMuestra;
        }
      } else if (activeDocumentId === 'sol_imagen') {
        nextSolicitudes.imaging = currentVals.estudios || '';
        const imgNotes = [
          currentVals.regionAnatomica ? `Región: ${currentVals.regionAnatomica}` : '',
          currentVals.indicacionesPreparacion || '',
        ]
          .filter(Boolean)
          .join(' · ');
        if (imgNotes) nextSolicitudes.imagingNotas = imgNotes;
      } else if (activeDocumentId === 'sol_interconsulta') {
        if (currentVals.servicioConsultado) {
          nextSolicitudes.especialidad = currentVals.servicioConsultado;
        }
        if (currentVals.resumenClinico) {
          nextSolicitudes.motivoInterconsulta = currentVals.resumenClinico;
        }
      } else if (activeDocumentId === 'sol_consentimiento') {
        if (currentVals.procedimiento) {
          nextSolicitudes.procedimientoConsentimiento = currentVals.procedimiento;
        }
        if (currentVals.riesgos) {
          nextSolicitudes.riesgosConsentimiento = currentVals.riesgos;
        }
      }

      // === MediSwift Digital Orders Integration ===
      if ((activeDocumentId === 'sol_lab' || activeDocumentId === 'sol_imagen') && reqId) {
        const cleanList = parseCleanStudiesArray(currentVals.estudios);
        const tenant = tenantService.getActiveTenant();
        const tenantDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
        const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
        setDoc(doc(tenantDb, colName, reqId), {
          tenantId: tenant.id,
          clinicId: tenant.id,
          patientId: patient.id,
          patientNombre: patient.nombreCompleto || patient.nombre,
          type: activeDocumentId === 'sol_lab' ? 'laboratorio' : 'imagenologia',
          studies:
            cleanList.length > 0
              ? cleanList
              : [currentVals.estudios || 'Estudios según solicitud'],
          priority: currentVals.prioridad?.toLowerCase().includes('urgent') ? 'urgente' : 'rutina',
          status: 'pendiente',
          requestedBy: actor.actorNombre,
          requestedAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
          notes:
            currentVals.diagnostico ||
            currentVals.diagnosticoPresuntivo ||
            currentVals.regionAnatomica ||
            currentVals.indicacionesMuestra ||
            '',
        }).catch((e) => console.error('Error creating digital order:', e));
      }

      const updatedEvents = appendClinicalEvent(patient, event);
      const updatedBitacora = appendAudit(patient, {
        ...actor,
        action: 'edicion',
        detalle: isEgreso
          ? 'Confirmó nota de alta hospitalaria'
          : `Confirmó creación de documento clínico oficial: ${activeTemplateDef.title}`,
      });

      const payload: Partial<Patient> & { id: string } = {
        id: patient.id,
        eventosClinicos: updatedEvents,
        bitacora: updatedBitacora,
        solicitudes: nextSolicitudes,
      };
      if (activeDocumentId === 'nota_receta' && currentVals.prescripcion) {
        payload.receta = currentVals.prescripcion;
      }
      if (altaHospitalaria) {
        payload.estado = 'Alta';
      }

      try {
        localStorage.setItem(
          `mediswift_patient_formato_${patient.id}_${activeDocumentId}`,
          JSON.stringify(currentVals),
        );
        localStorage.removeItem(
          `mediswift_draft_formato_${patient.id}_${activeDocumentId}`,
        );
        localStorage.removeItem(
          `mediswift_wip_formato_${patient.id}_${activeDocumentId}`,
        );
      } catch {
        // Ignorar errores de almacenamiento local
      }

      onSave(payload);
      setConfirmedFormatIds((prev) => ({ ...prev, [activeDocumentId]: true }));
      setDirtyTemplateIds((prev) => ({ ...prev, [activeDocumentId]: false }));
      setConfirmBoxChecked(true);
      setAutosaveStatus('saved');
      setLastSavedAt(new Date());

      // Desplegar automáticamente la vista en un popup con botón de imprimir y reglas oficiales
      const currentAseg = resolvePatientInsurerForFileName(patient, nota);
      const patientForFormatPrint: Patient = {
        ...patient,
        aseguradora: currentAseg,
      };
      setTimeout(() => {
        try {
          printOfficialByTemplateId(patientForFormatPrint, activeDocumentId, currentVals, {
            profile,
            nota,
          });
        } catch (errPrint) {
          console.warn('Error al abrir popup de impresión:', errPrint);
        }
      }, 150);

      triggerNotification({
        type: 'success',
        title: altaHospitalaria ? 'Alta hospitalaria' : 'Creación Confirmada en Expediente',
        message: altaHospitalaria
          ? 'Nota de alta confirmada y guardada. El paciente queda en Alta.'
          : `«${activeTemplateDef.title}» confirmado y registrado con éxito.`,
      });
      return true;
    } catch (e) {
      console.error('Error al guardar formato en lienzo:', e);
      triggerNotification({
        type: 'error',
        title: 'Error al Guardar',
        message: 'No se pudo guardar el formato en el expediente.',
      });
      return false;
    }
  };

  const getFormatDisplayTitle = (formatId: string): string => {
    const normalized = formatId === 'nota_hc' ? 'hc' : formatId;
    if (normalized === 'hc') return 'Historia clínica (Adulto)';
    if (normalized === 'nota_hc_ped') return 'Historia clínica Pediátrica';
    if (normalized === 'nota_hc_rn') return 'Historia clínica Recién Nacido';
    return ALL_CLINICAL_TEMPLATES.find((t) => t.id === normalized)?.title || normalized;
  };

  const hasUnsavedCurrentDraft =
    ((activeDocumentId === 'hc' || isSpecializedHc) && autosaveStatus === 'draft') ||
    (Boolean(activeTemplateDef) && Boolean(dirtyTemplateIds[activeDocumentId]));

  const requestFormatSwitch = (
    formatId: string,
    initialVals?: Record<string, string>,
    options?: { bypassPrompt?: boolean },
  ) => {
    const normalized = formatId === 'nota_hc' ? 'hc' : formatId;
    if (normalized === activeDocumentId) {
      if (initialVals) {
        handleSelectFormatInCanvas(normalized, initialVals);
      }
      return;
    }
    if (!options?.bypassPrompt && hasUnsavedCurrentDraft && !fieldsLocked && !readOnly) {
      setFormatSwitchError(null);
      setPendingFormatSwitch({
        formatId: normalized,
        initialVals,
        label: getFormatDisplayTitle(normalized),
      });
      return;
    }
    handleSelectFormatInCanvas(normalized, initialVals);
  };

  const handleKeepDraftAndSwitchFormat = () => {
    if (!pendingFormatSwitch) return;
    setFormatSwitchError(null);
    if (activeDocumentId === 'hc' || isSpecializedHc) {
      try {
        localStorage.setItem(
          `mediswift_draft_hc_${patient.id}`,
          JSON.stringify({
            nota: { ...nota, tipoModalidad: modalidad },
            updatedAt: Date.now(),
          }),
        );
      } catch {
        // Ignorar errores de almacenamiento local
      }
    }
    const target = pendingFormatSwitch;
    setPendingFormatSwitch(null);
    handleSelectFormatInCanvas(target.formatId, target.initialVals);
  };

  const handleConfirmAndSwitchFormat = async () => {
    if (!pendingFormatSwitch) return;
    setFormatSwitchError(null);
    const target = pendingFormatSwitch;
    const ok = activeTemplateDef ? handleSaveActiveFormat() : await handleSave();
    if (!ok) {
      setFormatSwitchError(
        activeTemplateDef
          ? 'No se pudo confirmar el formato actual. Revise los datos o use «Conservar borrador y cambiar».'
          : 'Escriba el motivo de consulta y la exploración física antes de confirmar, o elija «Conservar borrador y cambiar».',
      );
      return;
    }
    setPendingFormatSwitch(null);
    handleSelectFormatInCanvas(target.formatId, target.initialVals);
  };

  const handlePrimarySave = () => {
    if (activeTemplateDef) {
      handleSaveActiveFormat();
      return;
    }
    void handleSave();
  };

  const handlePrimarySaveRef = useRef(handlePrimarySave);
  useEffect(() => {
    handlePrimarySaveRef.current = handlePrimarySave;
  });

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handlePrimarySaveRef.current();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const isFemenino = useMemo(() => {
    const pExt = patient as Patient & { genero?: unknown };
    const g = String(nota.acheSwiftData?.genero || patient.sexo || pExt.genero || '').trim().toUpperCase();
    return g === 'F' || g === 'FEMENINO' || g === 'MUJER';
  }, [nota.acheSwiftData?.genero, patient]);
  const isPedOrRn = modalidad === 'pediatrico' || modalidad === 'rn';

  // Secciones de la Historia Clínica adaptadas a la modalidad activa (cero enlaces muertos)
  const sectionNavList: SectionNavItem[] = useMemo(() => {
    const _nomSectionsCount = NOM004_SECTIONS.length;
    void _nomSectionsCount;
    const asd = (nota.acheSwiftData || {}) as Record<string, unknown>;
    const hasAny = (keys: string[]) => keys.some((k) => String(asd[k] ?? '').trim().length > 0);

    const hasMotivo = Boolean(nota.motivoConsulta?.trim() || String(asd.motivo ?? '').trim());
    const hasPad = Boolean(nota.padecimientoActual?.trim() || String(asd.padecimiento ?? '').trim());
    const hasAhf = Boolean(
      nota.antecedentesHeredofamiliares?.trim() ||
        hasAny(['ahf_dm', 'ahf_hta', 'ahf_cardio', 'ahf_tiroides', 'ahf_ca', 'ahf_nefro', 'ahf_mental', 'ahf_tb', 'ahf_asma', 'ahf_otros']),
    );
    const hasApnp = Boolean(
      nota.antecedentesPersonalesNoPatologicos?.trim() ||
        hasAny(['apnp_higiene', 'apnp_alim', 'apnp_bano', 'apnp_vivienda', 'apnp_tabaco', 'apnp_alcohol', 'apnp_drogas', 'apnp_otros']),
    );
    const hasApp = Boolean(
      nota.antecedentesPersonalesPatologicos?.trim() ||
        hasAny(['app_cirugias', 'app_hosp', 'app_dm', 'app_hta', 'app_alergias', 'app_trauma', 'app_transf', 'app_meds', 'app_otros']),
    );
    const hasAgo = Boolean(
      nota.antecedentesGinecoObstetricos?.trim() ||
        hasAny(['go_menarca', 'go_ciclos', 'go_fum', 'go_g', 'go_p', 'go_c', 'go_a', 'go_otros']),
    );
    const hasIpas = Boolean(
      nota.interrogatorioAparatosSistemas?.trim() ||
        hasAny(['dig_det', 'resp_det', 'cv_det', 'gu_det', 'sn_det', 'me_det', 'en_det', 'piel_det', 'hem_det']),
    );
    const hasEf = Boolean(
      nota.exploracionFisica?.trim() ||
        hasAny(['habitus', 'ef_cabeza', 'ef_torax', 'ef_cv', 'ef_abd', 'ef_ext', 'ef_neuro', 'ef_piel', 'pa', 'fc', 'fr', 'temp']),
    );
    const hasEstudios = Boolean(nota.estudiosAuxiliares?.trim() || String(asd.estudios ?? '').trim());
    const hasDx = Boolean(nota.diagnostico?.trim() || nota.codigoCie10?.trim() || String(asd.dx ?? '').trim());
    const hasPron = Boolean(nota.pronostico?.trim() || String(asd.pronostico ?? '').trim());
    const hasPlan = Boolean(nota.tratamientoPlan?.trim() || String(asd.plan ?? '').trim());
    const hasFirma = Boolean((asd.med_nombre || profile?.nombre) && (asd.med_cedula || profile?.cedulaProfesional));

    const items: Omit<SectionNavItem, 'num'>[] = [
      {
        id: 'sec-identificacion',
        label: 'Identificación y Ficha Clínica',
        shortLabel: 'Identificación',
        isComplete: true,
        isPartial: false,
        isVisible: true,
      },
    ];

    if (modalidad === 'rn') {
      items.push(
        {
          id: 'sec-rn-madre',
          label: 'Datos de la Madre',
          shortLabel: 'Madre',
          isComplete: hasAny(['rn_madre_nombre', 'rn_madre_edad', 'rn_gesta', 'rn_madre_grupo', 'rn_cpn']),
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-rn-parto',
          label: 'Parto y Nacimiento',
          shortLabel: 'Parto / Nacimiento',
          isComplete: hasAny(['rn_fecha_nac', 'rn_parto', 'rn_eg', 'rn_peso', 'rn_talla']),
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-rn-valoracion',
          label: 'Valoración Inmediata (APGAR / Silverman)',
          shortLabel: 'Valoración RN',
          isComplete: hasAny(['rn_apgar1', 'rn_apgar5', 'rn_silverman', 'rn_reanim']),
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-rn-tamizajes',
          label: 'Tamizajes y Profilaxis',
          shortLabel: 'Tamizajes',
          isComplete: hasAny(['rn_vitk', 'rn_oftal', 'rn_tamiz_met', 'rn_tamiz_aud', 'rn_tamiz_card']),
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-rn-cuidados',
          label: 'Alimentación y Cuidados RN',
          shortLabel: 'Alimentación RN',
          isComplete: hasAny(['rn_lactancia', 'rn_orina_mec', 'rn_cuidados']),
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-motivo',
          nomKey: 'motivoConsulta',
          label: 'Motivo de Consulta',
          shortLabel: 'Motivo',
          isComplete: hasMotivo,
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-padecimiento',
          nomKey: 'padecimientoActual',
          label: 'Padecimiento Actual',
          shortLabel: 'Padecimiento',
          isComplete: hasPad,
          isPartial: false,
          isVisible: true,
        },
      );
    } else if (modalidad === 'pediatrico') {
      items.push(
        {
          id: 'sec-tutor',
          label: 'Madre / Padre / Tutor',
          shortLabel: 'Tutor',
          isComplete: hasAny(['tutor_nombre', 'tutor_parentesco', 'tutor_tel']),
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-motivo',
          nomKey: 'motivoConsulta',
          label: 'Motivo de Consulta',
          shortLabel: 'Motivo',
          isComplete: hasMotivo,
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-padecimiento',
          nomKey: 'padecimientoActual',
          label: 'Padecimiento Actual',
          shortLabel: 'Padecimiento',
          isComplete: hasPad,
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-ped-perinatales',
          label: 'Antecedentes Perinatales',
          shortLabel: 'Perinatales',
          isComplete: hasAny(['ped_gesta', 'ped_cpn', 'ped_eg_sem', 'ped_parto', 'ped_peso_nacer', 'ped_apgar']),
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-ped-alimentacion',
          label: 'Alimentación y Desarrollo',
          shortLabel: 'Alimentación / Des.',
          isComplete: hasAny(['ped_alimentacion', 'ped_ablactacion', 'ped_desarrollo', 'ped_escuela', 'ped_sueno']),
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-ped-vacunas',
          label: 'Esquema de Vacunación',
          shortLabel: 'Vacunación',
          isComplete: hasAny(['ped_vacunas']),
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-ahf',
          nomKey: 'antecedentesHeredofamiliares',
          label: 'Heredofamiliares (AHF)',
          shortLabel: 'AHF',
          isComplete: hasAhf,
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-app',
          nomKey: 'antecedentesPersonalesPatologicos',
          label: 'Patológicos (APP)',
          shortLabel: 'APP',
          isComplete: hasApp,
          isPartial: false,
          isVisible: true,
        },
      );
    } else {
      items.push(
        {
          id: 'sec-motivo',
          nomKey: 'motivoConsulta',
          label: 'Motivo de Consulta',
          shortLabel: 'Motivo',
          isComplete: hasMotivo,
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-padecimiento',
          nomKey: 'padecimientoActual',
          label: 'Padecimiento Actual',
          shortLabel: 'Padecimiento',
          isComplete: hasPad,
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-ahf',
          nomKey: 'antecedentesHeredofamiliares',
          label: 'Heredofamiliares (AHF)',
          shortLabel: 'AHF',
          isComplete: hasAhf,
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-apnp',
          nomKey: 'antecedentesPersonalesNoPatologicos',
          label: 'No Patológicos (APNP)',
          shortLabel: 'APNP',
          isComplete: hasApnp,
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-app',
          nomKey: 'antecedentesPersonalesPatologicos',
          label: 'Patológicos (APP) & Alergias',
          shortLabel: 'APP & Alergias',
          isComplete: hasApp,
          isPartial: false,
          isVisible: true,
        },
        {
          id: 'sec-ago',
          nomKey: 'antecedentesGinecoObstetricos',
          label: 'Gineco-Obstétricos (AGO)',
          shortLabel: 'Gineco-Obstétricos',
          isComplete: isFemenino ? hasAgo : true,
          isPartial: false,
          isVisible: isFemenino && !isPedOrRn,
        },
        {
          id: 'sec-ipas',
          nomKey: 'interrogatorioAparatosSistemas',
          label: 'Aparatos y Sistemas (IPAS)',
          shortLabel: 'Aparatos y Sistemas',
          isComplete: hasIpas,
          isPartial: false,
          isVisible: true,
        },
      );
    }

    // Secciones compartidas finales
    items.push(
      {
        id: 'sec-exploracion',
        nomKey: 'exploracionFisica',
        label: 'Exploración Física y Vitales',
        shortLabel: 'Exploración Física',
        isComplete: hasEf,
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-gabinete',
        nomKey: 'estudiosAuxiliares',
        label: 'Estudios de Laboratorio y Gabinete',
        shortLabel: 'Gabinete / Lab',
        isComplete: hasEstudios,
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-cie10',
        nomKey: 'diagnostico',
        label: 'Diagnósticos y CIE-10',
        shortLabel: 'Diagnóstico',
        isComplete: hasDx,
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-pronostico',
        nomKey: 'pronostico',
        label: 'Pronóstico',
        shortLabel: 'Pronóstico',
        isComplete: hasPron,
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-plan',
        nomKey: 'tratamientoPlan',
        label: 'Plan Terapéutico',
        shortLabel: 'Plan de Tratamiento',
        isComplete: hasPlan,
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-firma',
        label: 'Cierre y Firma Médica',
        shortLabel: 'Firma Médica',
        isComplete: hasFirma,
        isPartial: Boolean((asd.med_nombre || profile?.nombre) || (asd.med_cedula || profile?.cedulaProfesional)),
        isVisible: true,
      },
    );

    return items.map((item, idx) => ({ ...item, num: idx + 1 }));
  }, [nota, isFemenino, isPedOrRn, modalidad, profile?.nombre, profile?.cedulaProfesional]);

  const activeNavItems = sectionNavList.filter((s) => s.isVisible);
  const completedCount = activeNavItems.filter((s) => s.isComplete).length;
  const completionPercentage = Math.round(
    (completedCount / Math.max(1, activeNavItems.length)) * 100,
  );

  const { text: alergiasTexto, isAlert: tieneAlergias } = allergyAlertText({
    alergias: patient.alergias,
    historiaClinicaNom004: { alergias: nota.alergias },
    acheSwift: patient.acheSwift,
  });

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

  const renderUnifiedSideRail = ({
    isMobile = false,
    allowPin = true,
  }: {
    isMobile?: boolean;
    allowPin?: boolean;
  }) => (
    <div className="flex flex-col h-full min-h-0 bg-[var(--ms-surface)] text-[var(--ms-text)]">
      <div className="shrink-0 flex items-center justify-between gap-1.5 px-2 py-1.5 bg-[var(--ms-surface-alt)] border-b border-[var(--ms-border)]">
        <div
          className="flex items-center gap-0.5 flex-1 min-w-0 p-0.5 rounded-lg bg-[var(--ms-surface)] border border-[var(--ms-border)]"
          role="tablist"
          aria-label="Paneles de apoyo clínico"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sideRailTab === 'secciones'}
            onClick={() => setSideRailTab('secciones')}
            className={`flex-1 min-w-0 px-2 py-1 rounded-md text-[11px] font-semibold transition flex items-center justify-center gap-1 min-h-[44px] lg:min-h-[30px] cursor-pointer ${
              sideRailTab === 'secciones'
                ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)]'
                : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
            }`}
          >
            <ListTree className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span className="truncate">Secciones</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sideRailTab === 'signos'}
            onClick={() => setSideRailTab('signos')}
            className={`flex-1 min-w-0 px-2 py-1 rounded-md text-[11px] font-semibold transition flex items-center justify-center gap-1 min-h-[44px] lg:min-h-[30px] cursor-pointer ${
              sideRailTab === 'signos'
                ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)]'
                : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
            }`}
          >
            <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span className="truncate">Signos</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sideRailTab === 'asistente'}
            onClick={() => setSideRailTab('asistente')}
            className={`flex-1 min-w-0 px-2 py-1 rounded-md text-[11px] font-semibold transition flex items-center justify-center gap-1 min-h-[44px] lg:min-h-[30px] cursor-pointer ${
              sideRailTab === 'asistente'
                ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)]'
                : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span className="truncate">Asistente</span>
          </button>
        </div>

        {isMobile ? (
          <button
            ref={sectionMobileCloseRef}
            type="button"
            onClick={closeSectionMobileDrawer}
            className="p-2 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-muted)] hover:text-[var(--ms-text)] min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Cerrar panel clínico"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        ) : allowPin ? (
          <button
            type="button"
            onClick={toggleSectionRail}
            className={`p-1.5 rounded-lg border transition min-h-[34px] min-w-[34px] flex items-center justify-center shrink-0 cursor-pointer ${
              isSectionRailPinned
                ? 'bg-[var(--ms-brand-soft)] border-[var(--ms-primary)] text-[var(--ms-primary)] dark:text-sky-300'
                : 'bg-[var(--ms-surface)] border-[var(--ms-border)] text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
            }`}
            title={isSectionRailPinned ? 'Desanclar panel lateral' : 'Fijar panel lateral'}
            aria-label={isSectionRailPinned ? 'Desanclar panel lateral' : 'Fijar panel lateral'}
            aria-pressed={isSectionRailPinned}
          >
            {isSectionRailPinned ? <PinOff className="w-3.5 h-3.5" aria-hidden /> : <Pin className="w-3.5 h-3.5" aria-hidden />}
          </button>
        ) : null}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-2.5">
        {sideRailTab === 'secciones' && (
          <>
            <ClinicalSectionNavRail
              sections={sectionNavList}
              activeSectionId={activeSectionId}
              onSectionClick={(secId) => {
                scrollToSection(secId);
                if (isMobile) closeSectionMobileDrawer();
              }}
              completedCount={completedCount}
              totalCount={activeNavItems.length}
              completionPercentage={completionPercentage}
              patient={patient}
              theme={theme}
              extraControls={null}
              pinned={isSectionRailPinned}
              onTogglePin={isMobile ? undefined : toggleSectionRail}
              compactRailMode={true}
            />
            <div className="pt-2 border-t border-[var(--ms-border)]">
              <Nom004AuditBadge patient={patient} nota={nota} modalidad={modalidad} />
            </div>
          </>
        )}

        {sideRailTab === 'signos' && (
          <TelemetryGlanceBar
            patient={patient}
            theme={theme}
            layout="rail"
            onOpenCalculators={() => {
              setShowCalculatorsModal(true);
              if (isMobile) closeSectionMobileDrawer();
            }}
          />
        )}

        {sideRailTab === 'asistente' && (
          <Suspense fallback={null}>
            <ClinicalCommandCenter
            patient={patient}
            theme={theme}
            readOnly={fieldsLocked}
            layout="rail"
            onApplySoapMacro={(m) => {
              handleApplySoapMacro(m);
              if (isMobile) closeSectionMobileDrawer();
            }}
            onApplyEmergencyBundle={(b) => {
              handleApplyEmergencyBundle(b);
              if (isMobile) closeSectionMobileDrawer();
            }}
            onApplyRxTemplate={(rx) => {
              handleApplyRxTemplate(rx);
              if (isMobile) closeSectionMobileDrawer();
            }}
            onOpenCalculators={() => {
              setShowCalculatorsModal(true);
              if (isMobile) closeSectionMobileDrawer();
            }}
            onOpenVademecum={() => {
              setShowVademecumModal(true);
              if (isMobile) closeSectionMobileDrawer();
            }}
          />
          </Suspense>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={`flex flex-col w-full min-h-0 h-full overflow-x-clip ${
        isFullScreen
          ? 'fixed inset-0 z-50 bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] overflow-hidden'
          : ''
      }`}
    >
      {/* =========================================================================
          BARRA STICKY ÚNICA DE DOCUMENTO (48px, Option A)
          ========================================================================= */}
      <header className="shrink-0 sticky top-0 z-30 min-h-[48px] bg-[var(--ms-surface)] text-[var(--ms-text)] border-b border-[var(--ms-border)] px-2 sm:px-3 py-1">
        <a
          href="#print-area"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-[var(--ms-primary)] focus:text-[var(--ms-on-primary)] focus:text-xs focus:font-semibold"
        >
          Saltar al formulario de historia clínica
        </a>

        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          {/* Bloque izquierdo: Modalidad, Selector de formato (con guardia de borrador), Confirmación + Candado */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
            <div
              className="inline-flex items-center p-0.5 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface-alt)] shrink-0"
              role="group"
              aria-label="Modalidad de historia clínica"
            >
              <button
                type="button"
                onClick={() => requestFormatSwitch('hc')}
                disabled={fieldsLocked}
                aria-pressed={modalidad === 'adulto' && activeDocumentId === 'hc'}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1 min-h-[44px] lg:min-h-[34px] cursor-pointer disabled:opacity-50 ${
                  modalidad === 'adulto' && !activeTemplateDef
                    ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] shadow-xs'
                    : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" aria-hidden />
                <span className="hidden sm:inline">Adulto</span>
              </button>
              <button
                type="button"
                onClick={() => requestFormatSwitch('nota_hc_ped')}
                disabled={fieldsLocked}
                aria-pressed={modalidad === 'pediatrico'}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1 min-h-[44px] lg:min-h-[34px] cursor-pointer disabled:opacity-50 ${
                  modalidad === 'pediatrico'
                    ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] shadow-xs'
                    : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                }`}
              >
                <Heart className="w-3.5 h-3.5 shrink-0" aria-hidden />
                <span className="hidden sm:inline">Ped</span>
              </button>
              <button
                type="button"
                onClick={() => requestFormatSwitch('nota_hc_rn')}
                disabled={fieldsLocked}
                aria-pressed={modalidad === 'rn'}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1 min-h-[44px] lg:min-h-[34px] cursor-pointer disabled:opacity-50 ${
                  modalidad === 'rn'
                    ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] shadow-xs'
                    : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                }`}
              >
                <Baby className="w-3.5 h-3.5 shrink-0" aria-hidden />
                <span className="hidden sm:inline">RN</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 min-w-0">
              <select
                aria-label="Formato de documento clínico"
                value={activeDocumentId}
                onChange={(e) => requestFormatSwitch(e.target.value)}
                className="text-xs font-medium py-1 px-2 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] focus:outline-none focus:ring-2 focus:ring-[var(--ms-primary)] min-h-[44px] lg:min-h-[34px] max-w-[150px] sm:max-w-[205px] md:max-w-[240px] truncate"
                title="Seleccionar formato clínico (conserva borrador sin autocrear documento)"
              >
                <option value="hc">Historia clínica</option>
                <option value="nota_evolucion">Nota de evolución</option>
                <option value="nota_egreso">Nota de egreso / alta</option>
                <optgroup label="Solicitudes">
                  {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'solicitudes').map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Notas">
                  {ALL_CLINICAL_TEMPLATES.filter(
                    (t) =>
                      t.category === 'notas' &&
                      !['hc', 'nota_hc', 'nota_evolucion', 'nota_egreso'].includes(t.id),
                  ).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
              </select>

              <label
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer select-none min-h-[44px] lg:min-h-[34px] shrink-0 ${
                  isActiveDocumentConfirmed
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-amber-500/45 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                }`}
                title="Confirmación de creación o registro del documento seleccionado"
              >
                <input
                  type="checkbox"
                  checked={isActiveDocumentConfirmed || confirmBoxChecked}
                  onChange={(e) => {
                    if (!isActiveDocumentConfirmed) setConfirmBoxChecked(e.target.checked);
                  }}
                  disabled={fieldsLocked || isActiveDocumentConfirmed}
                  className="rounded border-[var(--ms-border)] text-[var(--ms-primary)] focus:ring-[var(--ms-primary)]"
                />
                <span className="hidden md:inline">
                  {isActiveDocumentConfirmed ? 'Confirmado' : 'Sin confirmar'}
                </span>
              </label>
            </div>

            {/* Indicador compacto de autoguardado / borrador */}
            <div
              className="text-[11px] font-medium shrink-0"
              role="status"
              aria-live={autosaveStatus === 'error' ? 'assertive' : 'polite'}
              aria-atomic="true"
            >
              {autosaveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden />
                  <span className="hidden sm:inline">Guardando…</span>
                </span>
              )}
              {autosaveStatus === 'draft' && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300"
                  title="Cambios en borrador sin confirmar; presione Confirmar creación para registrar"
                >
                  Borrador
                </span>
              )}
              {autosaveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle className="w-3 h-3" aria-hidden />
                  <span className="hidden xl:inline">
                    Guardado
                    {lastSavedAt
                      ? ` ${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : ''}
                  </span>
                </span>
              )}
              {autosaveStatus === 'error' && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300"
                  title="Error al guardar datos en el servidor"
                >
                  <AlertTriangle className="w-3 h-3" aria-hidden />
                  Error
                </span>
              )}
            </div>

            {tieneAlergias && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 dark:text-red-200 bg-red-500/15 dark:bg-red-500/20 border border-red-500/35 px-2 py-0.5 rounded-md truncate max-w-[155px] sm:max-w-[200px]"
                role="status"
                title={`Alergias: ${alergiasTexto}`}
              >
                <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden />
                <span className="truncate">{alergiasTexto}</span>
              </span>
            )}
          </div>

          {/* Bloque derecho: Confirmar/Editar (único), Toggle panel apoyo, CTA Imprimir / PDF y Más ▾ */}
          <div className="flex items-center gap-1.5 shrink-0">
            <SectionLockActions
              isLocked={lock.isLocked}
              canEdit={lock.canEdit}
              editing={lock.editing}
              onEdit={lock.startEdit}
              onCancel={handleCancel}
              onSave={handlePrimarySave}
              saving={isManualSaving}
              saveLabel={
                isManualSaving
                  ? 'Confirmando…'
                  : activeDocumentId === 'nota_egreso' && requiresAltaNote(patient)
                    ? 'Confirmar y dar de alta'
                    : isActiveDocumentConfirmed
                      ? 'Actualizar'
                      : 'Confirmar creación'
              }
            />

            {!isSplitInsuranceOpen && (
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 1024) {
                    setIsSectionMobileDrawerOpen(true);
                  } else {
                    toggleSectionRail();
                  }
                }}
                aria-pressed={isSectionRailPinned}
                className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-[34px] cursor-pointer ${
                  isSectionRailPinned
                    ? 'bg-[var(--ms-brand-soft)] border-[var(--ms-primary)] text-[var(--ms-primary)] dark:text-sky-200'
                    : 'bg-[var(--ms-surface)] border-[var(--ms-border)] text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                }`}
                title="Abrir o fijar panel de secciones, signos y asistente"
              >
                <ListTree className="w-3.5 h-3.5 shrink-0" aria-hidden />
                <span className="hidden md:inline">Panel</span>
                <span className="text-[11px] font-mono tabular-nums text-[var(--ms-muted)]">
                  {completionPercentage}%
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrintCurrentDocument}
              className="his-btn-primary text-xs font-semibold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-[34px] shrink-0 cursor-pointer"
              title="Imprimir la hoja clínica abierta o generar PDF"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span>Imprimir / PDF</span>
            </button>

            <button
              ref={moreMenuBtnRef}
              type="button"
              onClick={() => setMoreMenuOpen((open) => !open)}
              className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1 min-h-[44px] lg:min-h-[34px] shrink-0 cursor-pointer transition ${
                moreMenuOpen
                  ? 'bg-[var(--ms-brand-soft)] border-[var(--ms-primary)] text-[var(--ms-primary)] dark:text-sky-200'
                  : 'bg-[var(--ms-surface)] border-[var(--ms-border)] text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
              }`}
              aria-expanded={moreMenuOpen}
              aria-haspopup="menu"
              title="Más acciones, herramientas, paneles y márgenes"
            >
              <MoreHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span className="hidden sm:inline">Más</span>
              <ChevronDown className="w-3 h-3 shrink-0 opacity-75" aria-hidden />
            </button>
          </div>
        </div>

        {/* Feedback temporal de Autorellenar NEG */}
        {showNegFeedback && (
          <div className="mt-1 p-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-medium text-center flex items-center justify-center gap-1.5">
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span>Antecedentes negativos aplicados correctamente en todas las secciones</span>
          </div>
        )}

        {/* Panel opcional de Auditoría detallada si el médico lo activa desde Más */}
        {showAuditDetails && (
          <div className="mt-1 pt-1 border-t border-[var(--ms-border)] flex items-center justify-between gap-2">
            <Nom004AuditBadge patient={patient} nota={nota} modalidad={modalidad} />
            <button
              type="button"
              onClick={() => setShowAuditDetails(false)}
              className="p-1.5 rounded-md text-[var(--ms-muted)] hover:text-[var(--ms-text)] min-h-[34px] cursor-pointer"
              aria-label="Ocultar detalle de auditoría"
            >
              <X className="w-3.5 h-3.5" aria-hidden />
            </button>
          </div>
        )}
      </header>

      {/* MENÚ PORTAL «MÁS ▾» CLAMPEADO AL VIEWPORT */}
      <OverlayPortal open={moreMenuOpen}>
        <div className="fixed inset-0 z-[115]">
          <button
            type="button"
            aria-label="Cerrar menú de acciones clínicas"
            className="fixed inset-0 bg-black/15 cursor-default"
            onClick={closeMoreMenu}
          />
          <div
            ref={moreMenuRef}
            role="menu"
            aria-label="Opciones adicionales de hoja clínica"
            style={{
              top: `${moreMenuPos.top}px`,
              right: `${moreMenuPos.right}px`,
              maxHeight: `${moreMenuPos.maxHeight}px`,
            }}
            className="fixed z-[116] w-72 max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] shadow-xl p-1.5 space-y-1.5"
          >
            <div className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ms-muted)]">
              Acciones de hoja
            </div>
            <div className="space-y-0.5">
              {!activeTemplateDef && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={fieldsLocked}
                  onClick={() => {
                    closeMoreMenu();
                    handleAutorellenarNeg();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center gap-2 min-h-[44px] lg:min-h-[36px] disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--ms-primary)] dark:text-sky-300 shrink-0" aria-hidden />
                  <span>Autorellenar NEG</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMoreMenu();
                  setIsSplitInsuranceOpen((open) => {
                    const next = !open;
                    if (next) setMobileSplitPane('insurance');
                    try {
                      localStorage.setItem(`mediswift_split_insurance_${patient.id}`, String(next));
                    } catch {
                      // Ignorar errores de almacenamiento local
                    }
                    return next;
                  });
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center justify-between gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-[var(--ms-primary)] dark:text-sky-300 shrink-0" aria-hidden />
                  <span>Informe médico aseguradora</span>
                </span>
                {isSplitInsuranceOpen && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:text-sky-300">
                    Abierto
                  </span>
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMoreMenu();
                  setIsFullScreen((prev) => !prev);
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                {isFullScreen ? (
                  <Minimize className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                ) : (
                  <Maximize className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                )}
                <span>{isFullScreen ? 'Salir de pantalla completa' : 'Pantalla completa (Focus)'}</span>
              </button>
            </div>

            <div className="border-t border-[var(--ms-border)] pt-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--ms-muted)]">
              Herramientas clínicas
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMoreMenu();
                  setShowCalculatorsModal(true);
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                <Info className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                <span>Calculadoras clínicas</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMoreMenu();
                  setShowVademecumModal(true);
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                <span>Vademécum</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMoreMenu();
                  setShowCie10ContextModal(true);
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                <span>Buscador CIE-10</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMoreMenu();
                  setShowResumenModal(true);
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                <span>Resumen SOAP</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMoreMenu();
                  setShowMacrosModal(true);
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                <span>Macros clínicas (.efnormal…)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeMoreMenu();
                  setShowFirmaAvanzada(true);
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden />
                <span>Firma Electrónica (e.firma SHA-256)</span>
              </button>
            </div>

            <div className="border-t border-[var(--ms-border)] pt-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--ms-muted)]">
              Paneles opcionales
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={showInstitutionBar}
                onClick={() => {
                  setShowInstitutionBar((v) => !v);
                  closeMoreMenu();
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center justify-between gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                  <span>Institución / membrete</span>
                </span>
                {showInstitutionBar && <Check className="w-3.5 h-3.5 text-[var(--ms-primary)] dark:text-sky-300" aria-hidden />}
              </button>

              {!isSplitInsuranceOpen && (
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={showRecordsPanel}
                  onClick={() => {
                    setShowRecordsPanel((v) => !v);
                    closeMoreMenu();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center justify-between gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <ClipboardList className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                    <span>Registros documentados</span>
                  </span>
                  {showRecordsPanel && <Check className="w-3.5 h-3.5 text-[var(--ms-primary)] dark:text-sky-300" aria-hidden />}
                </button>
              )}

              {closedNotes.length > 0 && (
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={showClosedNotesPanel}
                  onClick={() => {
                    setShowClosedNotesPanel((v) => !v);
                    closeMoreMenu();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center justify-between gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden />
                    <span>Notas firmadas ({closedNotes.length})</span>
                  </span>
                  {showClosedNotesPanel && <Check className="w-3.5 h-3.5 text-[var(--ms-primary)] dark:text-sky-300" aria-hidden />}
                </button>
              )}

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={showAuditDetails}
                onClick={() => {
                  setShowAuditDetails((v) => !v);
                  closeMoreMenu();
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center justify-between gap-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Info className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                  <span>Resumen de completitud</span>
                </span>
                {showAuditDetails && <Check className="w-3.5 h-3.5 text-[var(--ms-primary)] dark:text-sky-300" aria-hidden />}
              </button>

              {(device.isMobile || (device.isTablet && device.orientation === 'portrait')) && (
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={forceLetterPreview}
                  onClick={() => {
                    setForceLetterPreview((v) => !v);
                    closeMoreMenu();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium hover:bg-[var(--ms-surface-alt)] flex items-center justify-between gap-2 min-h-[44px] cursor-pointer"
                >
                  <span>Vista Hoja Carta</span>
                  {forceLetterPreview && <Check className="w-3.5 h-3.5 text-[var(--ms-primary)] dark:text-sky-300" aria-hidden />}
                </button>
              )}
            </div>

            <div className="border-t border-[var(--ms-border)] pt-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--ms-muted)]">
              Márgenes de hoja Carta
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--ms-surface-alt)] border border-[var(--ms-border)]">
              {(['compacto', 'normal', 'amplio'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSheetMarginChange(m)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold capitalize transition min-h-[44px] lg:min-h-[32px] cursor-pointer ${
                    sheetMargin === m
                      ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)]'
                      : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
      </OverlayPortal>

      {/* =========================================================================
          ESCRITORIO CLÍNICO Y LIENZO DE HOJA BLANCA (>= 80% ALTURA DISPONIBLE)
          ========================================================================= */}
      <main
        ref={mainScrollRef}
        className={`flex-1 min-h-0 ${
          isSplitInsuranceOpen
            ? 'overflow-y-auto lg:overflow-hidden flex flex-col p-1.5 sm:p-2.5'
            : 'overflow-y-auto p-1.5 sm:p-2.5 md:p-3 pb-24 md:pb-6'
        } w-full hc-desk bg-[var(--ms-bg-canvas)]`}
      >
        <div
          className={`w-full ${
            isSplitInsuranceOpen
              ? 'max-w-[1920px] flex-1 min-h-0 lg:h-full flex flex-col'
              : 'max-w-[1600px] flex flex-col lg:flex-row gap-3 items-start'
          } mx-auto min-w-0`}
        >
          {/* PANEL LATERAL COORDINADO (ESCRITORIO): SECCIONES / SIGNOS / ASISTENTE */}
          {!isSplitInsuranceOpen &&
            (isSectionRailPinned ? (
              <aside
                className="hidden lg:flex w-[288px] xl:w-[304px] shrink-0 sticky top-2 z-20 self-start max-h-[calc(100dvh-10.5rem)] rounded-xl bg-[var(--ms-surface)] border border-[var(--ms-border)] shadow-sm overflow-hidden flex-col"
                aria-label="Panel lateral de secciones, signos y asistente"
              >
                {renderUnifiedSideRail({ isMobile: false, allowPin: true })}
                <div className="sr-only">
                  {activeNavItems.map((sec) => (
                    <span key={sec.id}>
                      {sec.num}: {sec.shortLabel} {sec.isComplete && <CheckCircle />}
                    </span>
                  ))}
                </div>
              </aside>
            ) : (
              <aside
                className="hidden lg:block w-11 shrink-0 sticky top-2 z-30 self-start"
                aria-label="Panel clínico lateral colapsado"
                onMouseEnter={openSectionRailHover}
                onMouseLeave={closeSectionRailHover}
                onFocus={openSectionRailHover}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    closeSectionRailHover();
                  }
                }}
              >
                <button
                  type="button"
                  onClick={toggleSectionRail}
                  className="w-11 py-3 px-1.5 rounded-xl bg-[var(--ms-surface)] border border-[var(--ms-border)] shadow-xs hover:border-[var(--ms-primary)] text-[var(--ms-primary)] dark:text-sky-300 flex flex-col items-center gap-2 transition cursor-pointer"
                  title="Secciones, signos y asistente · pasa el cursor o clic para fijar"
                  aria-label="Desplegar panel de secciones, signos y asistente"
                >
                  <ListTree className="w-4 h-4 shrink-0" aria-hidden />
                  <span className="text-[10px] font-semibold font-mono px-1 py-0.5 rounded bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:text-sky-200 leading-none tabular-nums">
                    {completionPercentage}%
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-widest [writing-mode:vertical-rl] rotate-180 select-none text-[var(--ms-muted)]">
                    Asistente
                  </span>
                </button>

                {isSectionRailHoverOpen && (
                  <div className="absolute top-0 left-0 w-80 max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-9rem)] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] shadow-xl z-40 overflow-hidden flex flex-col animate-in fade-in slide-in-from-left-2 duration-150">
                    {renderUnifiedSideRail({ isMobile: false, allowPin: true })}
                  </div>
                )}

                <div className="sr-only">
                  {activeNavItems.map((sec) => (
                    <span key={sec.id}>
                      {sec.num}: {sec.shortLabel} {sec.isComplete && <CheckCircle />}
                    </span>
                  ))}
                </div>
              </aside>
            ))}

          {/* STRIP MÓVIL (< lg): BOTÓN PANEL CLÍNICO + PILLS DE SECCIÓN */}
          <div className="block lg:hidden w-full sticky top-0 z-20 bg-[var(--ms-bg-canvas)] pb-1.5 pt-0.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 px-1.5 bg-[var(--ms-surface)] rounded-xl border border-[var(--ms-border)] shadow-xs">
              <button
                type="button"
                onClick={() => setIsSectionMobileDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] text-xs font-semibold shrink-0 min-h-[44px] cursor-pointer"
                aria-label="Abrir panel de secciones, signos y asistente"
              >
                <ListTree className="w-3.5 h-3.5 shrink-0" aria-hidden />
                <span>
                  Panel ({completedCount}/{activeNavItems.length})
                </span>
              </button>
              {activeNavItems.map((sec, index) => {
                const isActive = activeSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 transition flex items-center gap-1 min-h-[44px] cursor-pointer ${
                      isActive
                        ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] shadow-xs'
                        : 'bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                    }`}
                  >
                    <span>{index + 1}.</span>
                    <span className="truncate max-w-[104px]">{sec.shortLabel}</span>
                    {sec.isComplete && (
                      <Check className="w-3 h-3 text-emerald-500 shrink-0 inline" aria-hidden />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <OverlayPortal open={isSectionMobileDrawerOpen}>
            <div
              className="lg:hidden fixed inset-0 z-[120] flex"
              role="dialog"
              aria-modal="true"
              aria-label="Panel de secciones, signos y asistente clínico"
            >
              <button
                type="button"
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
                aria-label="Cerrar panel clínico"
                onClick={closeSectionMobileDrawer}
              />
              <div
                ref={sectionMobileDrawerRef}
                tabIndex={-1}
                className="relative z-10 w-80 max-w-[88vw] h-full max-h-[100dvh] bg-[var(--ms-surface)] text-[var(--ms-text)] border-r border-[var(--ms-border)] shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-left duration-200"
              >
                {renderUnifiedSideRail({ isMobile: true, allowPin: false })}
              </div>
            </div>
          </OverlayPortal>

          {/* COLUMNA PRINCIPAL: HOJA CLÍNICA BLANCA (.hc-sheet / .as-doc) */}
          <LetterSheetHostProvider
            margin={sheetMargin}
            onChangeMargin={handleSheetMarginChange}
            hideMarginBar={true}
            forceLetterPreview={forceLetterPreview}
          >
            <div
              className={`${
                isSplitInsuranceOpen
                  ? 'flex-1 min-h-0 lg:h-full flex flex-col space-y-2'
                  : 'flex-1 min-w-0 space-y-2.5'
              } w-full`}
            >
              {!isSplitInsuranceOpen && showRecordsPanel && (
                <PatientDocumentedRecordsPanel
                  patient={patient}
                  profile={profile}
                  theme={theme}
                  onSavePatient={onSave}
                  onOpenFormat={(fmtId, initialVals) => {
                    requestFormatSwitch(fmtId, initialVals);
                    lock.startEdit();
                  }}
                  defaultExpanded={true}
                />
              )}

              {showClosedNotesPanel && closedNotes.length > 0 && (
                <section
                  aria-label="Notas firmadas y adendas"
                  className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] px-3 py-2.5 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden />
                      <span>Notas Firmadas ({closedNotes.length}) y Notas Aclaratorias</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowClosedNotesPanel(false)}
                      className="p-1.5 rounded-lg text-[var(--ms-muted)] hover:text-[var(--ms-text)] min-h-[34px] cursor-pointer"
                      aria-label="Cerrar notas firmadas"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-[11px] font-medium text-[var(--ms-muted)]">Nota cerrada:</label>
                    <select
                      value={addendumNoteId || closedNotes[0]?.id || ''}
                      onChange={(e) => setAddendumNoteId(e.target.value)}
                      className="text-xs px-2 py-1 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] min-h-[36px]"
                    >
                      {closedNotes.map((cn) => (
                        <option key={cn.id} value={cn.id}>
                          {cn.title} · Cerrada ({cn.autorNombre}) · SHA-256:{' '}
                          {(cn.hashIntegridad || 'sellada').slice(0, 10)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(() => {
                    const selectedClosed =
                      closedNotes.find((c) => c.id === (addendumNoteId || closedNotes[0]?.id)) ||
                      closedNotes[0];
                    return selectedClosed ? (
                      <div className="space-y-1.5">
                        {Array.isArray(selectedClosed.addenda) && selectedClosed.addenda.length > 0 && (
                          <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                            {selectedClosed.addenda.map((ad) => (
                              <div
                                key={ad.id}
                                className="p-2 rounded-lg bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-[11px]"
                              >
                                <div className="flex items-center justify-between text-[10px] text-[var(--ms-muted)] font-mono">
                                  <span>
                                    <strong>{ad.autorNombre}</strong> ({ad.authorRole || 'medico'}) · Céd.{' '}
                                    {ad.cedulaProfesional || ad.autorCedula || 'S/C'}
                                  </span>
                                  <span>SHA-256: {(ad.sha256Hash || '').slice(0, 12)}…</span>
                                </div>
                                <p className="mt-0.5 whitespace-pre-wrap text-[var(--ms-text)]">{ad.texto}</p>
                              </div>
                            ))}
                          </div>
                        )}
                        {!readOnly && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={addendumText}
                              onChange={(e) => setAddendumText(e.target.value)}
                              placeholder="Escribir nota aclaratoria…"
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] text-xs min-h-[38px]"
                            />
                            <button
                              type="button"
                              onClick={handleAppendAddendum}
                              disabled={!addendumText.trim() || isSavingAddendum}
                              className="his-btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50 shrink-0 min-h-[38px] cursor-pointer"
                            >
                              {isSavingAddendum ? 'Sellando…' : 'Anexar adenda'}
                            </button>
                          </div>
                        )}
                      </div>
                    ) : null;
                  })()}
                </section>
              )}

              {/* Barra de Herramientas de Edición Médica Contextual al Top (solo si médico fijó arriba) */}
              {toolbarDock === 'top' && Boolean(activeTemplateDef) && (
                <ClinicalEditorToolbar
                  activeFieldKey={lastFocusedField}
                  activeFieldLabel={activeSectionLabel}
                  readOnly={fieldsLocked}
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onApplyFormat={handleApplyFormatting}
                  onInsertVitals={handleInsertVitals}
                  onOpenCie10={() => setShowCie10ContextModal(true)}
                  onInsertEfNormal={handleInsertExamTemplate}
                  onInsertPrescription={handleInsertPrescriptionTable}
                  modalidad={modalidad}
                  dockPosition={toolbarDock}
                  onToggleDock={handleToggleToolbarDock}
                  theme={theme}
                />
              )}

              {isSplitInsuranceOpen && (
                <div className="flex lg:hidden items-center justify-between gap-2 p-1.5 rounded-xl bg-[var(--ms-surface)] border border-[var(--ms-border)] shadow-xs">
                  <div className="grid grid-cols-2 gap-1.5 flex-1">
                    <button
                      type="button"
                      onClick={() => setMobileSplitPane('hc')}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer ${
                        mobileSplitPane === 'hc'
                          ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] shadow-xs'
                          : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                      }`}
                    >
                      <span>Historia Clínica</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileSplitPane('insurance')}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer ${
                        mobileSplitPane === 'insurance'
                          ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] shadow-xs'
                          : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                      }`}
                    >
                      <span>Informe Aseguradora</span>
                    </button>
                  </div>
                </div>
              )}

              <div
                className={`grid grid-cols-1 ${
                  isSplitInsuranceOpen
                    ? 'lg:grid-cols-2 gap-3.5 flex-1 min-h-0 lg:h-full items-stretch'
                    : 'gap-3 items-start'
                }`}
              >
                <div
                  className={`min-w-0 w-full space-y-3 ${
                    isSplitInsuranceOpen
                      ? `${
                          mobileSplitPane === 'hc' ? 'block' : 'hidden lg:block'
                        } lg:h-full lg:overflow-y-auto lg:pr-2 overscroll-contain`
                      : ''
                  }`}
                >
                  {showInstitutionBar && (
                    <ClinicalInstitutionBar
                      activeInstitution={activeInstitution}
                      onInstitutionChange={handleInstitutionChange}
                      readOnly={fieldsLocked}
                    />
                  )}
                  {activeTemplateDef ? (
                    <ClinicalFormatFormView
                      template={activeTemplateDef}
                      values={customFormatValues[activeDocumentId] || activeTemplateDef.defaultFields}
                      patient={patient}
                      profile={profile}
                      onChange={handleFormatValueChange}
                      onSave={handleSaveActiveFormat}
                      onCancel={() => requestFormatSwitch('hc')}
                      readOnly={fieldsLocked}
                      isSaving={isManualSaving}
                    />
                  ) : (
                    <>
                      <AcheSwiftHistoriaClinicaSheet
                        key={patient.id}
                        patient={patient}
                        nota={nota}
                        modalidad={modalidad}
                        onChangeNota={(updater) => setNota(updater)}
                        onChange={updateField}
                        onSiniestroChange={updateSiniestroField}
                        onSavePatient={queuePatientSave}
                        profile={profile}
                        readOnly={fieldsLocked}
                        onAutorellenarNeg={handleAutorellenarNeg}
                        printPreviewMode={false}
                        institution={activeInstitution}
                      />
                      <div className="print:hidden mt-3 p-3.5 rounded-xl bg-[var(--ms-surface)] border border-[var(--ms-border)] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[var(--ms-muted)]">
                          {isActiveDocumentConfirmed
                            ? 'Creación confirmada en el expediente. Puede actualizar cambios cuando lo requiera.'
                            : 'La Historia Clínica no se crea automáticamente al seleccionar modalidad ni editar; confirme para registrarla.'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleSave()}
                          disabled={fieldsLocked || isManualSaving}
                          className="his-btn-primary px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0 min-h-[44px] lg:min-h-[38px]"
                        >
                          <Check className="w-4 h-4 shrink-0" aria-hidden />
                          <span>
                            {isManualSaving
                              ? 'Confirmando…'
                              : isActiveDocumentConfirmed
                                ? 'Confirmar actualización de HC'
                                : modalidad === 'pediatrico'
                                  ? 'Confirmar creación de HC Pediátrica'
                                  : modalidad === 'rn'
                                    ? 'Confirmar creación de HC Recién Nacido'
                                    : 'Confirmar creación de Historia Clínica'}
                          </span>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* COLUMNA DERECHA SPLIT SCREEN: Visor oficial de aseguradora */}
                {isSplitInsuranceOpen && (
                  <div
                    className={`min-w-0 w-full bg-[var(--ms-surface)] rounded-xl shadow-lg border border-[var(--ms-border)] flex-col overflow-hidden lg:h-full ${
                      mobileSplitPane === 'insurance' ? 'flex' : 'hidden lg:flex'
                    }`}
                  >
                    <ClinicalErrorBoundary fallbackTitle="No se pudo cargar el formato de aseguradora">
                      <Suspense fallback={<div className="p-6 text-xs text-[var(--ms-muted)]">Cargando visor de aseguradora…</div>}>
                        <SplitInsuranceLiveViewer
                          patient={patient}
                          nota={nota}
                          profile={profile}
                          onClose={() => setIsSplitInsuranceOpen(false)}
                          selectedAseguradora={patient.aseguradora || ''}
                        />
                      </Suspense>
                    </ClinicalErrorBoundary>
                  </div>
                )}
              </div>

              {/* Barra de Herramientas de Edición Médica Contextual anclada al Fondo */}
              {toolbarDock === 'bottom' && (
                <div className="sticky bottom-0 z-20">
                  <ClinicalEditorToolbar
                    activeFieldKey={lastFocusedField}
                    activeFieldLabel={activeSectionLabel}
                    readOnly={fieldsLocked}
                    canUndo={canUndo}
                    canRedo={canRedo}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    onApplyFormat={handleApplyFormatting}
                    onInsertVitals={handleInsertVitals}
                    onOpenCie10={() => setShowCie10ContextModal(true)}
                    onInsertEfNormal={handleInsertExamTemplate}
                    onInsertPrescription={handleInsertPrescriptionTable}
                    modalidad={modalidad}
                    dockPosition={toolbarDock}
                    onToggleDock={handleToggleToolbarDock}
                    theme={theme}
                  />
                </div>
              )}
            </div>
          </LetterSheetHostProvider>
        </div>
      </main>

      {/* MODALES CLÍNICOS (carga diferida bajo demanda) */}
      {showResumenModal && (
        <Suspense fallback={null}>
          <ResumenClinicoModal
            isOpen={showResumenModal}
            onClose={() => setShowResumenModal(false)}
            patient={patient}
            nota={nota}
            theme={theme}
            profile={profile}
          />
        </Suspense>
      )}

      {showFormatEditorModal && (
        <Suspense fallback={null}>
          <FormatoEditorModal
            isOpen={showFormatEditorModal}
            onClose={() => setShowFormatEditorModal(false)}
            patient={patient}
            theme={theme}
            profile={profile}
            nota={nota}
            initialFormatId={formatEditorId}
            onSavePatient={onSavePatient}
          />
        </Suspense>
      )}

      {showCalculatorsModal && (
        <Suspense fallback={null}>
          <ClinicalCalculatorsModal
            patient={patient}
            theme={theme}
            onClose={() => setShowCalculatorsModal(false)}
            onInsertIntoNote={(text) => {
              appendToField('exploracionFisica', text);
              setShowCalculatorsModal(false);
            }}
          />
        </Suspense>
      )}

      {showVademecumModal && (
        <Suspense fallback={null}>
          <VademecumViewerModal
            theme={theme}
            onClose={() => setShowVademecumModal(false)}
            onSelectDrug={(drugName) => {
              appendToField('tratamientoPlan', `${drugName} — posología según indicación`);
            }}
          />
        </Suspense>
      )}

      {/* Selector Contextual CIE-10 Flotante */}
      {showCie10ContextModal && (
        <Suspense fallback={null}>
          <Cie10ContextModal
            isOpen={showCie10ContextModal}
            onClose={() => setShowCie10ContextModal(false)}
            onSelect={handleCie10Select}
            theme={theme}
            targetFieldLabel={activeSectionLabel}
          />
        </Suspense>
      )}

      
      {showMacrosModal && (
        <OverlayPortal open={showMacrosModal}>
          <div
            className="fixed inset-0 z-[125] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
            id="ache-macros-modal-mediswift"
          >
            <button
              type="button"
              aria-label="Cerrar centro de plantillas"
              className="fixed inset-0 cursor-default"
              onClick={closeMacrosModal}
            />
            <div
              ref={macrosDialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Centro de plantillas por especialidad y macros clínicas"
              className="relative z-10 bg-[var(--ms-surface)] text-[var(--ms-text)] border border-[var(--ms-border)] rounded-xl shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden"
            >
              <div className="bg-[var(--ms-surface-alt)] border-b border-[var(--ms-border)] px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--ms-text)]">
                    Centro de Plantillas por Especialidad y Macros Clínicas
                  </h3>
                  <p className="text-[11px] text-[var(--ms-muted)]">
                    Aplique paquetes por especialidad o escriba el código + Espacio en la hoja
                  </p>
                </div>
                <button
                  ref={macrosCloseRef}
                  type="button"
                  onClick={closeMacrosModal}
                  className="px-3 py-1.5 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] text-xs font-medium min-h-[44px] lg:min-h-[34px] cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
              <div className="p-4 overflow-y-auto space-y-4 text-xs">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-primary)] dark:text-sky-300 mb-2">
                    1. Paquetes Clínicos por Especialidad
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SPECIALTY_TEMPLATES.map((spec) => (
                      <div
                        key={spec.id}
                        className="p-3 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface-alt)] flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[var(--ms-text)] truncate">{spec.name}</div>
                          <div className="text-[11px] text-[var(--ms-muted)] truncate">
                            Pre-llena interrogatorio, exploración y plan ({spec.service})
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={fieldsLocked}
                          onClick={() => {
                            setNota((prev) => ({
                              ...prev,
                              motivoConsulta: prev.motivoConsulta?.trim() ? `${prev.motivoConsulta}\n${spec.motivo}` : spec.motivo,
                              padecimientoActual: prev.padecimientoActual?.trim() ? `${prev.padecimientoActual}\n${spec.padecimiento}` : spec.padecimiento,
                              interrogatorioAparatosSistemas: prev.interrogatorioAparatosSistemas?.trim() ? `${prev.interrogatorioAparatosSistemas}\n${spec.interrogatorio}` : spec.interrogatorio,
                              exploracionFisica: prev.exploracionFisica?.trim() ? `${prev.exploracionFisica}\n${spec.exploracion}` : spec.exploracion,
                              tratamientoPlan: prev.tratamientoPlan?.trim() ? `${prev.tratamientoPlan}\n${spec.plan}` : spec.plan,
                              efStructured: {
                                ...(prev.efStructured || {}),
                                habitus: spec.habitus || prev.efStructured?.habitus,
                                torax: spec.ef_torax || prev.efStructured?.torax,
                                abdomen: spec.ef_abd || prev.efStructured?.abdomen,
                                extremidades: spec.ef_ext || prev.efStructured?.extremidades,
                                neurologico: spec.ef_neuro || prev.efStructured?.neurologico,
                              },
                            }));
                            closeMacrosModal();
                            triggerNotification({
                              type: 'success',
                              title: 'Especialidad Aplicada',
                              message: `Se cargó la plantilla de ${spec.name}.`,
                            });
                          }}
                          className="his-btn-primary px-3 py-1.5 rounded-lg font-semibold text-xs shrink-0 disabled:opacity-50 min-h-[44px] lg:min-h-[34px] cursor-pointer"
                        >
                          Aplicar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-primary)] dark:text-sky-300 mb-2">
                    2. Macros Rápidas / SmartPhrases (.código + Espacio)
                  </div>
                  <div className="space-y-2">
                    {CLINICAL_SMART_PHRASES_CATALOG.map((m) => (
                      <div
                        key={m.code}
                        className="p-3 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface-alt)] flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <code className="px-2 py-0.5 rounded bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] font-semibold text-[11px]">
                              {m.code}
                            </code>
                            <strong className="font-semibold text-[var(--ms-text)]">{m.title}</strong>
                          </div>
                          <p className="text-[var(--ms-muted)] leading-relaxed">{m.text}</p>
                        </div>
                        <button
                          type="button"
                          disabled={fieldsLocked}
                          onClick={() => {
                            appendToField(m.targetField, m.text);
                            closeMacrosModal();
                            triggerNotification({
                              type: 'success',
                              title: 'Macro Aplicada',
                              message: `Se insertó ${m.code} en la nota.`,
                            });
                          }}
                          className="his-btn-primary px-3 py-1.5 rounded-lg font-semibold text-xs shrink-0 disabled:opacity-50 min-h-[44px] lg:min-h-[34px] cursor-pointer"
                        >
                          Insertar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </OverlayPortal>
      )}

      {/* DIÁLOGO DE PROTECCIÓN DE BORRADOR AL CAMBIAR DE FORMATO */}
      <OverlayPortal open={Boolean(pendingFormatSwitch)}>
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4">
          <button
            type="button"
            className="fixed inset-0 cursor-default"
            aria-label="Cancelar cambio de formato"
            onClick={closePendingFormatSwitch}
          />
          <div
            ref={formatSwitchDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="hc-format-switch-title"
            aria-describedby="hc-format-switch-desc"
            className="relative z-10 max-w-md w-full rounded-xl p-5 shadow-2xl bg-[var(--ms-surface)] text-[var(--ms-text)] border border-[var(--ms-border)] space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden />
              <div>
                <h3 id="hc-format-switch-title" className="font-semibold text-sm text-[var(--ms-text)]">
                  Cambios sin confirmar en el documento actual
                </h3>
                <p id="hc-format-switch-desc" className="text-xs mt-1 text-[var(--ms-muted)] leading-relaxed">
                  Tiene ediciones sin confirmar antes de cambiar a{' '}
                  <strong className="font-semibold text-[var(--ms-text)]">
                    {pendingFormatSwitch?.label}
                  </strong>
                  . Elija cómo proceder para no perder su trabajo clínico.
                </p>
              </div>
            </div>
            {formatSwitchError && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-700 dark:text-rose-200 text-xs font-medium"
              >
                {formatSwitchError}
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                ref={formatSwitchCancelRef}
                type="button"
                onClick={closePendingFormatSwitch}
                className="px-3 py-2 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] text-xs font-medium min-h-[44px] cursor-pointer"
              >
                Seguir editando
              </button>
              <button
                type="button"
                onClick={handleKeepDraftAndSwitchFormat}
                className="px-3 py-2 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface-alt)] hover:bg-[var(--ms-brand-soft)] text-[var(--ms-text)] text-xs font-semibold min-h-[44px] cursor-pointer"
              >
                Conservar borrador y cambiar
              </button>
              <button
                type="button"
                disabled={isManualSaving || fieldsLocked}
                onClick={() => void handleConfirmAndSwitchFormat()}
                className="his-btn-primary px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[44px] cursor-pointer disabled:opacity-50"
              >
                {isManualSaving ? 'Confirmando…' : 'Confirmar y cambiar'}
              </button>
            </div>
          </div>
        </div>
      </OverlayPortal>

      {/* Modal de Firma Electrónica Avanzada */}
      {showFirmaAvanzada && (
      <Suspense fallback={null}>
      <FirmaAvanzadaModal
        isOpen={showFirmaAvanzada}
        onClose={() => setShowFirmaAvanzada(false)}
        patient={patient}
        theme={theme}
        profile={profile}
        nota={nota}
        onSignComplete={(seal) => {
          const signedAtMs = Date.now();
          const signedNota: NotaMedicaNom004 = {
            ...nota,
            tipoModalidad: modalidad,
            firmaDigital: seal.hashSha256,
            firmaDigitalAt: seal.timestamp,
          };
          setNota(signedNota);
          lock.lock();
          void (async () => {
            try {
              const actor = actorFromProfile(profile);
              const compiled = compileNotaMedicaText(signedNota);
              const asData = mergeAcheSwiftForSave(patient, signedNota);
              await onSavePatient({
                id: patient.id,
                historiaClinicaNom004: signedNota,
                notaMedica: compiled,
                notaMedicaUpdatedAt: seal.timestamp,
                historiaClinicaCompleta: compiled.trim().length > 0,
                notaCerrada: true,
                hcSignedAt: signedAtMs,
                acheSwift: stripUndefined({
                  data: asData,
                  rev: signedAtMs,
                  savedAt: seal.timestamp,
                  signedAt: seal.timestamp,
                  source: patient.acheSwift?.source || 'medi-swift',
                }) as Patient['acheSwift'],
                bitacora: appendAudit(patient, {
                  ...actor,
                  action: 'nota',
                  detalle: `Firmó y cerró expediente con sello digital SHA-256 (${seal.hashSha256.slice(0, 12)}…)`,
                }),
              } as Partial<Patient> & { id: string });

              if (draftNote) {
                await closeClinicalNote({
                  patientId: patient.id,
                  noteId: draftNote.id,
                  body: compiled || draftNote.body,
                  autorNombre: actor.actorNombre,
                  autorCedula: actor.actorCedula,
                  autorUid: actor.actorUid,
                });
              } else if (compiled.trim()) {
                await createClosedNote({
                  patientId: patient.id,
                  kind: noteKind,
                  title: 'Historia clínica',
                  body: compiled,
                  autorNombre: actor.actorNombre,
                  autorCedula: actor.actorCedula,
                  autorUid: actor.actorUid,
                });
              }

              dirtyRef.current = false;
              setAutosaveStatus('saved');
              setLastSavedAt(new Date());
            } catch (err) {
              console.error('[HistoriaClinicaSuite] Error al persistir firma avanzada:', err);
            }
          })();
          triggerNotification('Expediente firmado y bloqueado con sello digital SHA-256 e.firma', 'success');
        }}
      />
      </Suspense>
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
                Continuar en nota actual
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

      {/* Toast Flotante de Notificación de Persistencia (siempre sobre diálogos modales) */}
      <OverlayPortal open={Boolean(toastNotification)}>
        {toastNotification && (
          <div
            role="alert"
            className={`fixed top-4 right-4 z-[145] max-w-md p-3.5 rounded-lg shadow-xl border flex items-start gap-3 transition-all animate-in fade-in slide-in-from-top-2 ${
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
      </OverlayPortal>
    </div>
  );
}



