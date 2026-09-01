import { useState, useEffect, useMemo, useRef } from 'react';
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
import { HisPanel } from '../ui/HisPanel';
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
  ChevronRight,
  Trash2,
  Check,
} from '../../constants/icons';
import { AcheSwiftLauncher } from './AcheSwiftLauncher';
import { AcheSwiftSyncService } from '../../services/acheSwiftSyncService';
import { acheSwiftToNom004 } from '../../utils/acheSwiftAdapter';
import { ClinicalCommandCenter } from './ClinicalCommandCenter';
import { TelemetryGlanceBar } from './TelemetryGlanceBar';
import { ClinicalCalculatorsModal } from './ClinicalCalculatorsModal';
import { VademecumViewerModal } from '../pharmacy/VademecumViewerModal';
import type {
  SoapMacro,
  EmergencyBundle,
  RxTemplate,
} from '../../constants/clinicalMacros';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

interface SectionNavItem {
  id: string;
  nomKey?: keyof NotaMedicaNom004;
  num: number;
  label: string;
  shortLabel: string;
  isComplete: boolean;
  isPartial: boolean;
  isVisible: boolean;
}

export function HistoriaClinicaSuite({
  patient,
  onSave,
  theme,
  readOnly,
  profile,
}: Props) {
  const [nota, setNota] = useState<NotaMedicaNom004>(() =>
    parseNotaFromPatient(
      patient.historiaClinicaNom004,
      typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
    ),
  );
  const [showResumenModal, setShowResumenModal] = useState(false);
  const [showNom024Modal, setShowNom024Modal] = useState(false);
  const [showCalculatorsModal, setShowCalculatorsModal] = useState(false);
  const [showVademecumModal, setShowVademecumModal] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showAuditDetails, setShowAuditDetails] = useState(false);
  const [showNegFeedback, setShowNegFeedback] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string>('sec-identificacion');
  const [lastFocusedField, setLastFocusedField] = useState<keyof NotaMedicaNom004>('motivoConsulta');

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

  // Auditoría NOM-004 en tiempo real mediante ClinicalEngine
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
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const isFirstRender = useRef(true);

  // Autoguardado continuo en la nube y almacenamiento local
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (fieldsLocked) return;

    setAutosaveStatus('saving');
    const timer = setTimeout(async () => {
      try {
        const compiled = compileNotaMedicaText(nota);
        const complete = Object.values(nota).some((v) =>
          typeof v === 'string' ? v.trim().length > 0 : Boolean(v),
        );
        const payload: NotaMedicaNom004 = {
          ...nota,
          tipoModalidad: modalidad,
        };

        // 1. Guardar copia local del borrador
        try {
          localStorage.setItem(
            `mediswift_draft_hc_${patient.id}`,
            JSON.stringify({ nota: payload, updatedAt: Date.now() }),
          );
        } catch (e) {}

        // 2. Sincronizar en Firestore
        await onSave({
          id: patient.id,
          historiaClinicaNom004: payload,
          notaMedica: compiled,
          historiaClinicaCompleta: complete,
        });

        // 3. Sincronizar payload compartido para Ache-Swift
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
          };
          localStorage.setItem('ache_swift_patient_payload', JSON.stringify(asPayload));
          sessionStorage.setItem('ache_swift_patient_payload', JSON.stringify(asPayload));
        } catch (e) {}

        setAutosaveStatus('saved');
        setLastSavedAt(new Date());
      } catch (err) {
        console.error('Error en autoguardado en nube:', err);
        setAutosaveStatus('error');
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [nota, modalidad, patient.id, fieldsLocked, onSave]);

  const updateField = (key: keyof NotaMedicaNom004, value: string) => {
    setNota((prev) => ({ ...prev, [key]: value }));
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

  const clearSection = (key: keyof NotaMedicaNom004) => {
    if (fieldsLocked) return;
    setNota((prev) => ({ ...prev, [key]: '' }));
  };

  // 1-Click Maestro «Autorellenar NEG»
  const handleAutorellenarNeg = () => {
    if (fieldsLocked) return;
    setNota((prev) => autorellenarNegados(prev));
    setShowNegFeedback(true);
    setTimeout(() => setShowNegFeedback(false), 2500);
  };

  // Atajos de formato para el campo activo
  const handleApplyFormatting = (type: 'bold' | 'bullet' | 'upper') => {
    if (fieldsLocked) return;
    const targetKey = lastFocusedField;
    const currentVal = (nota[targetKey] as string) || '';
    if (!currentVal.trim()) return;

    let nextVal = currentVal;
    if (type === 'bold') {
      nextVal = currentVal.startsWith('**') && currentVal.endsWith('**')
        ? currentVal.slice(2, -2)
        : `**${currentVal}**`;
    } else if (type === 'bullet') {
      const lines = currentVal.split('\n');
      nextVal = lines
        .map((l) => (l.trim().startsWith('•') ? l : `• ${l}`))
        .join('\n');
    } else if (type === 'upper') {
      nextVal = currentVal.toUpperCase();
    }
    updateField(targetKey, nextVal);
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

  // Smooth scroll to section
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveSectionId(id);
    }
  };

  // Two-way Scroll Spy with IntersectionObserver / scroll listener
  useEffect(() => {
    const sectionIds = [
      'sec-identificacion',
      'sec-motivo',
      'sec-ahf',
      'sec-apnp',
      'sec-app',
      'sec-antecedentes',
      'sec-ago',
      'sec-pediatria',
      'sec-ipas',
      'sec-exploracion',
      'sec-cie10',
      'sec-plan',
      'sec-auditoria',
    ];

    const handleScroll = () => {
      const scrollPos = window.scrollY + 180;
      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const el = document.getElementById(sectionIds[i]);
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY;
          if (scrollPos >= top) {
            setActiveSectionId(sectionIds[i]);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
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

  const handleSave = () => {
    const compiled = compileNotaMedicaText(nota);
    const complete = Object.values(nota).some((v) =>
      typeof v === 'string' ? v.trim().length > 0 : Boolean(v),
    );
    const payload: NotaMedicaNom004 = {
      ...nota,
      tipoModalidad: modalidad,
    };
    onSave({
      id: patient.id,
      historiaClinicaNom004: payload,
      notaMedica: compiled,
      historiaClinicaCompleta: complete,
    });
    lock.lock();
  };

  const handleCancel = () => {
    setNota(parseNotaFromPatient(patient.historiaClinicaNom004, legacyNota));
    lock.cancelEdit();
  };

  const isFemenino = patient.sexo === 'F';
  const isPedOrRn = modalidad === 'pediatrico' || modalidad === 'rn';

  // 11 Secciones de la Historia Clínica NOM-004 con estado dinámico de llenado
  const sectionNavList: SectionNavItem[] = useMemo(() => {
    // Referencia al array de NOM004_SECTIONS para auditoría estricta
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
        shortLabel: 'Motivo / Padecimiento',
        isComplete: Boolean(nota.motivoConsulta?.trim() && nota.padecimientoActual?.trim()),
        isPartial: Boolean(nota.motivoConsulta?.trim() || nota.padecimientoActual?.trim()),
        isVisible: true,
      },
      {
        id: 'sec-ahf',
        nomKey: 'antecedentesHeredofamiliares',
        num: 3,
        label: 'Heredofamiliares (AHF)',
        shortLabel: 'AHF',
        isComplete: Boolean(nota.antecedentesHeredofamiliares?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-apnp',
        nomKey: 'antecedentesPersonalesNoPatologicos',
        num: 4,
        label: 'No Patológicos (APNP)',
        shortLabel: 'APNP',
        isComplete: Boolean(nota.antecedentesPersonalesNoPatologicos?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-app',
        nomKey: 'antecedentesPersonalesPatologicos',
        num: 5,
        label: 'Patológicos (APP) & Alergias',
        shortLabel: 'APP & Alergias',
        isComplete: Boolean(nota.antecedentesPersonalesPatologicos?.trim() && (nota.alergias || '').trim()),
        isPartial: Boolean(nota.antecedentesPersonalesPatologicos?.trim() || (nota.alergias || '').trim()),
        isVisible: true,
      },
      {
        id: 'sec-ago',
        nomKey: 'antecedentesGinecoObstetricos',
        num: 6,
        label: 'Gineco-Obstétricos (AGO)',
        shortLabel: 'Gineco-Obstétricos',
        isComplete: isFemenino ? Boolean(nota.antecedentesGinecoObstetricos?.trim()) : true,
        isPartial: isFemenino && Boolean(nota.antecedentesGinecoObstetricos?.trim()),
        isVisible: isFemenino,
      },
      {
        id: 'sec-pediatria',
        num: 7,
        label: modalidad === 'rn' ? 'Recién Nacido & Perinatal' : 'Pediátrico & Perinatal',
        shortLabel: modalidad === 'rn' ? 'Recién Nacido (RN)' : 'Pediátrico',
        isComplete: isPedOrRn
          ? Boolean(
              nota.pediatrico?.tutorNombre?.trim() ||
              nota.pediatrico?.semanasGestacion?.trim() ||
              nota.pediatrico?.apgar?.trim(),
            )
          : true,
        isPartial: isPedOrRn && Boolean(nota.pediatrico && Object.values(nota.pediatrico).some((v) => Boolean(v?.trim()))),
        isVisible: isPedOrRn,
      },
      {
        id: 'sec-ipas',
        nomKey: 'interrogatorioAparatosSistemas',
        num: 8,
        label: 'Aparatos y Sistemas (IPAS)',
        shortLabel: 'Aparatos y Sistemas',
        isComplete: Boolean(nota.interrogatorioAparatosSistemas?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-exploracion',
        nomKey: 'exploracionFisica',
        num: 9,
        label: 'Exploración Física & Somatometría',
        shortLabel: 'Exploración / Somatometría',
        isComplete: Boolean(nota.exploracionFisica?.trim() && (nota.somatometria?.peso || nota.somatometria?.talla)),
        isPartial: Boolean(nota.exploracionFisica?.trim() || nota.somatometria?.peso || nota.somatometria?.talla),
        isVisible: true,
      },
      {
        id: 'sec-cie10',
        nomKey: 'diagnostico',
        num: 10,
        label: 'Diagnósticos, CIE-10 & Auxiliares',
        shortLabel: 'Diagnóstico & CIE-10',
        isComplete: Boolean(nota.diagnostico?.trim() || nota.codigoCie10?.trim()),
        isPartial: false,
        isVisible: true,
      },
      {
        id: 'sec-plan',
        nomKey: 'tratamientoPlan',
        num: 11,
        label: 'Pronóstico & Plan Terapéutico',
        shortLabel: 'Pronóstico & Plan',
        isComplete: Boolean(nota.tratamientoPlan?.trim() && nota.pronostico?.trim()),
        isPartial: Boolean(nota.tratamientoPlan?.trim() || nota.pronostico?.trim()),
        isVisible: true,
      },
    ];
  }, [nota, isFemenino, isPedOrRn, modalidad]);

  const activeNavItems = sectionNavList.filter((s) => s.isVisible);
  const completedCount = activeNavItems.filter((s) => s.isComplete).length;
  const completionPercentage = Math.round((completedCount / activeNavItems.length) * 100);

  const alergiasTexto = typeof patient.alergias === 'string' ? patient.alergias : (nota.alergias || '');

  return (
    <div
      className={`space-y-4 max-w-7xl animate-in fade-in duration-200 ${
        isFullScreen
          ? 'fixed inset-0 z-50 bg-slate-900/95 overflow-y-auto p-4 md:p-8 backdrop-blur-md max-w-none shadow-2xl'
          : ''
      }`}
    >
      {/* 1. STICKY CLINICAL COMMAND CENTER (SOAP Macros, Emergency Triggers, Rx Regimens) */}
      <ClinicalCommandCenter
        patient={patient}
        theme={theme}
        readOnly={fieldsLocked}
        onApplySoapMacro={handleApplySoapMacro}
        onApplyEmergencyBundle={handleApplyEmergencyBundle}
        onApplyRxTemplate={handleApplyRxTemplate}
        onOpenCalculators={() => setShowCalculatorsModal(true)}
        onOpenVademecum={() => setShowVademecumModal(true)}
      />

      {/* 2. PERSISTENT TELEMETRY GLANCE BAR */}
      <TelemetryGlanceBar
        patient={patient}
        theme={theme}
        onOpenCalculators={() => setShowCalculatorsModal(true)}
      />

      {/* 3. RESPONSIVE DUAL-PANE LAYOUT: LEFT SIDEBAR (3 COLS) + MAIN FORMS (9 COLS) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        
        {/* =========================================================================
            PANEL LATERAL IZQUIERDO DE NAVEGACIÓN Y ACCIONES RÁPIDAS (3 COLS)
            ========================================================================= */}
        <aside className="xl:col-span-3 space-y-3 xl:sticky xl:top-2 xl:max-h-[calc(100vh-5rem)] xl:overflow-y-auto pr-1">
          
          {/* Card 1: Ficha Demográfica del Paciente */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0B2F64]/10 dark:bg-blue-900/30 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center font-bold text-sm shrink-0 border border-blue-200 dark:border-blue-800">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-black text-slate-900 dark:text-white leading-tight truncate" title={patient.nombre}>
                  {patient.nombre || 'Paciente sin nombre'}
                </h2>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5 font-medium">
                  <span>{ageLabel(patient)}</span>
                  <span>•</span>
                  <span>{patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : 'Sexo N/E'}</span>
                  {(patient as any).tipoSangre && (
                    <>
                      <span>•</span>
                      <span className="font-bold text-[#0B2F64] dark:text-blue-400">{(patient as any).tipoSangre}</span>
                    </>
                  )}
                </div>
                <div className="text-[10.5px] text-slate-600 dark:text-slate-300 mt-1 font-semibold flex items-center gap-1">
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    {patient.aseguradora || 'Particular'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">Folio: {patient.id}</span>
                </div>
              </div>
            </div>

            {/* Chip de Alerta de Alergias */}
            {alergiasTexto.trim().length > 0 && (
              <div className="mt-3 p-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span className="truncate">Alergias: {alergiasTexto}</span>
              </div>
            )}
          </div>

          {/* Card 2: Conmutador de Modalidad (Adulto | Pediátrico | Recién Nacido) */}
          <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block px-1">
              Modalidad Clínica NOM-004
            </span>
            <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setModalidad('adulto')}
                disabled={fieldsLocked}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
                  modalidad === 'adulto'
                    ? 'bg-[#0B2F64] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Adulto</span>
              </button>
              <button
                type="button"
                onClick={() => setModalidad('pediatrico')}
                disabled={fieldsLocked}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
                  modalidad === 'pediatrico'
                    ? 'bg-[#1F4E79] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                <span>Ped</span>
              </button>
              <button
                type="button"
                onClick={() => setModalidad('rn')}
                disabled={fieldsLocked}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
                  modalidad === 'rn'
                    ? 'bg-[#2563eb] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Baby className="w-3.5 h-3.5" />
                <span>RN</span>
              </button>
            </div>
          </div>

          {/* Card 3: Botón Destacado «Autorellenar NEG (Interrogados y Negados)» */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleAutorellenarNeg}
              disabled={fieldsLocked}
              className="w-full py-3 px-3.5 rounded-2xl bg-gradient-to-r from-[#0B2F64] via-[#1F4E79] to-[#2563eb] hover:from-[#1F4E79] hover:to-[#1e40af] text-white font-black text-xs flex items-center justify-center gap-2 shadow-md transition transform active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed min-h-[46px]"
              title="Rellena en 1-click AHF, APNP, APP, Alergias e Interrogatorio con antecedentes negativos estándar sin sobreescribir datos existentes"
            >
              <Sparkles className="w-4 h-4 text-blue-200" />
              <span>Autorellenar NEG (Negados)</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNom024Modal(true)}
              className="w-full py-2.5 px-3.5 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0B2F64] dark:text-blue-400 font-bold text-xs flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 shadow-xs transition transform active:scale-98 min-h-[42px]"
              title="Imprimir cualquiera de los 8 documentos clínicos NOM-024 (Indicaciones, Evolución, Interconsulta, Egreso, etc.)"
            >
              <Printer className="w-4 h-4 text-[#0B2F64] dark:text-blue-400" />
              <span>Formatos NOM-024 (8 Docs)</span>
            </button>
            {showNegFeedback && (
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold text-center animate-in fade-in flex items-center justify-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                <span>Antecedentes negativos aplicados correctamente</span>
              </div>
            )}
          </div>

          {/* Card 4: Barra Global de Progreso NOM-004 & Auditoría */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#0B2F64] dark:text-blue-400" />
                Progreso NOM-004
              </span>
              <span className="text-xs font-mono font-black text-[#0B2F64] dark:text-blue-400">
                {completedCount}/{activeNavItems.length} completas · {completionPercentage}%
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-200 dark:border-slate-700">
              <div
                className={`h-full transition-all duration-500 ${
                  completionPercentage >= 90
                    ? 'bg-emerald-500'
                    : completionPercentage >= 50
                    ? 'bg-blue-600'
                    : 'bg-amber-500'
                }`}
                style={{ width: `${completionPercentage}%` }}
              />
            </div>

            {/* Score de Auditoría con Botón de Detalle */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-semibold">Cumplimiento Legal:</span>
              <button
                type="button"
                onClick={() => setShowAuditDetails((prev) => !prev)}
                className="text-xs font-bold text-[#0B2F64] dark:text-blue-400 hover:underline flex items-center gap-1"
              >
                <span>{audit.score}% ({audit.aptoParaFirma ? '✓ Apto' : '⚠️ Pendiente'})</span>
                <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showAuditDetails ? 'rotate-90' : ''}`} />
              </button>
            </div>

            {showAuditDetails && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px] animate-in fade-in">
                {audit.items.slice(0, 6).map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span className="truncate pr-2">{item.label}</span>
                    <span className={item.cumplido ? 'text-emerald-600 font-bold' : 'text-rose-600'}>
                      {item.cumplido ? '✓' : '✗'}
                    </span>
                  </div>
                ))}
                {audit.sugerencias.length > 0 && (
                  <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10.5px] flex items-center gap-1 mt-1">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{audit.sugerencias[0]}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Card 5: Menú Vertical de 11 Secciones Clínicas con Scroll Spy */}
          <nav className="p-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
            <div className="px-3 py-1.5 text-[10.5px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center justify-between">
              <span>Secciones Clínicas</span>
              <span>11 Secciones</span>
            </div>
            <div className="space-y-0.5">
              {activeNavItems.map((sec) => {
                const isActive = activeSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition flex items-center justify-between group min-h-[38px] ${
                      isActive
                        ? 'bg-[#0B2F64] text-white shadow-sm font-bold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}>
                        {sec.num}
                      </span>
                      <span className="truncate">{sec.shortLabel}</span>
                    </div>

                    <div className="shrink-0 ml-1.5">
                      {sec.isComplete ? (
                        <CheckCircle className={`w-4 h-4 ${isActive ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'}`} />
                      ) : sec.isPartial ? (
                        <div className={`w-2.5 h-2.5 rounded-full ${isActive ? 'bg-amber-300' : 'bg-amber-500'}`} />
                      ) : (
                        <div className={`w-2.5 h-2.5 rounded-full border ${isActive ? 'border-slate-300' : 'border-slate-300 dark:border-slate-600'}`} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Card 6: Accesos a Herramientas y Exportaciones */}
          <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block px-1">
              Herramientas Clínicas
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setShowCalculatorsModal(true)}
                className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 transition"
              >
                <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">Calculadoras</span>
              </button>
              <button
                type="button"
                onClick={() => setShowVademecumModal(true)}
                className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 transition"
              >
                <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="truncate">Vademécum</span>
              </button>
              <button
                type="button"
                onClick={() => setShowResumenModal(true)}
                className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 transition"
              >
                <FileText className="w-3.5 h-3.5 text-[#0B2F64] dark:text-blue-400 shrink-0" />
                <span className="truncate">Resumen SOAP</span>
              </button>
              <button
                type="button"
                onClick={() => downloadHistoriaClinicaDocx({ ...patient, historiaClinicaNom004: nota }, profile, nota)}
                className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 transition"
              >
                <Download className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                <span className="truncate">Docx Word</span>
              </button>
            </div>
          </div>
        </aside>

        {/* =========================================================================
            PANEL PRINCIPAL: FORMULARIOS CLÍNICOS ESTRUCTURADOS (9 COLS)
            ========================================================================= */}
        <main className="xl:col-span-9 space-y-5">
          <HisPanel
            title="Hospital Médica de la Ciudad — Historia Clínica NOM-004"
            subtitle={
              fieldsLocked && hasData
                ? 'Expediente clínico guardado — pulse Editar para modificar'
                : 'Captura estructurada asistida con paridad visual institucional Ache-Swift y sincronización en vivo'
            }
            actions={
              <SectionLockActions
                isLocked={lock.isLocked}
                canEdit={lock.canEdit}
                editing={lock.editing}
                onEdit={lock.startEdit}
                onCancel={handleCancel}
                onSave={handleSave}
                extra={
                  <>
                    <button
                      type="button"
                      onClick={() => setShowResumenModal(true)}
                      className="his-btn-primary flex items-center gap-1.5 bg-[#0B2F64] hover:bg-[#1F4E79] text-white font-bold min-h-[42px] px-3 py-2 rounded-xl shadow-xs"
                      title="Genera la síntesis estructurada SOAP con el motor clínico"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Síntesis SOAP</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => ClinicalEngine.pdf.exportAndPreviewPdf(patient, nota, profile)}
                      className="his-btn-secondary flex items-center gap-1.5 font-bold min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
                      title="Generar y previsualizar expediente clínico oficial NOM-004 en PDF"
                    >
                      <Printer className="w-4 h-4" />
                      <span>PDF Oficial</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFullScreen((prev) => !prev)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition border border-slate-300 dark:border-slate-700 min-h-[42px] min-w-[42px] flex items-center justify-center"
                      title={isFullScreen ? 'Salir de pantalla completa' : 'Modo Focus / Pantalla Completa'}
                    >
                      {isFullScreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                    </button>
                  </>
                }
              />
            }
          >
            {/* Banner de Acceso a Formato Ache-Swift */}
            <AcheSwiftLauncher patient={patient} profile={profile} variant="banner" className="mb-4" />

            {/* Barra de Estado y Autoguardado Sincronizado */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 font-medium">
                <span className="text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10.5px]">
                  Estado del Expediente:
                </span>
                {autosaveStatus === 'saving' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 animate-pulse">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Sincronizando con nube y local…
                  </span>
                )}
                {autosaveStatus === 'saved' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Sincronizado {lastSavedAt && `(${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`}
                  </span>
                )}
                {autosaveStatus === 'idle' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-slate-500 text-[11px]">
                    ☁️ Autoguardado activo
                  </span>
                )}
              </div>

              {/* Botones de Atajos de Edición para Textarea */}
              {!fieldsLocked && (
                <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 font-bold px-1 uppercase">Formato:</span>
                  <button
                    type="button"
                    onClick={() => handleApplyFormatting('bold')}
                    className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-black text-xs"
                    title="Negritas (**texto**)"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyFormatting('bullet')}
                    className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs"
                    title="Viñetas (• )"
                  >
                    • Lista
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyFormatting('upper')}
                    className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-black"
                    title="MAYÚSCULAS"
                  >
                    AA
                  </button>
                </div>
              )}
            </div>

            {/* CONTENEDOR DE LAS 11 SECCIONES CLÍNICAS */}
            <div className="space-y-6">

              {/* =================================================================
                  SECCIÓN 1: IDENTIFICACIÓN Y FICHA CLÍNICA
                  ================================================================= */}
              <section id="sec-identificacion" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3 scroll-mt-20">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center text-xs font-black">1</span>
                    Identificación del Paciente & Ficha Clínica
                  </h3>
                  <span className="text-xs font-mono text-slate-400 font-semibold">Folio: {patient.id}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Nombre Completo</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">{patient.nombre || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Edad y Sexo</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">{ageLabel(patient)} · {patient.sexo || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Aseguradora / Empresa</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">{patient.aseguradora || 'Particular'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Póliza / Siniestro</span>
                    <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                      {patient.poliza || patient.siniestro ? `${patient.poliza || '—'} / ${patient.siniestro || '—'}` : 'N/A'}
                    </span>
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 2: MOTIVO Y PADECIMIENTO ACTUAL
                  ================================================================= */}
              <section id="sec-motivo" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4 scroll-mt-20">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center text-xs font-black">2</span>
                    Motivo de Consulta y Padecimiento Actual
                  </h3>
                  {!fieldsLocked && (
                    <button
                      type="button"
                      onClick={() => clearSection('motivoConsulta')}
                      className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Limpiar</span>
                    </button>
                  )}
                </div>

                {!fieldsLocked && (
                  <div className="flex flex-wrap items-center gap-1 text-[11px]">
                    <span className="text-[10px] uppercase font-bold text-slate-400 mr-1">Sugerencias rápidas:</span>
                    {['Dolor precordial', 'Cervicalgia post-colisión', 'Dolor abdominal agudo', 'Traumatismo / Caída', 'Fiebre / Disnea'].map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => appendToField('motivoConsulta', sug)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-xs border border-slate-200 dark:border-slate-700 transition"
                      >
                        + {sug}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                      Motivo de Consulta / Ingreso
                    </label>
                    <textarea
                      value={nota.motivoConsulta}
                      onChange={(e) => updateField('motivoConsulta', e.target.value)}
                      onFocus={() => setLastFocusedField('motivoConsulta')}
                      readOnly={fieldsLocked}
                      rows={2}
                      className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input} transition focus:ring-2 focus:ring-[#0B2F64]/30`}
                      placeholder="Ej. Dolor torácico opresivo de 2 horas de evolución"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                      Padecimiento Actual (Semiología, Cronología y EVA)
                    </label>
                    <textarea
                      value={nota.padecimientoActual}
                      onChange={(e) => updateField('padecimientoActual', e.target.value)}
                      onFocus={() => setLastFocusedField('padecimientoActual')}
                      readOnly={fieldsLocked}
                      rows={3}
                      className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input} transition focus:ring-2 focus:ring-[#0B2F64]/30`}
                      placeholder="Inicio, evolución, características del síntoma, intensidad (EVA), síntomas acompañantes y tratamientos previos..."
                    />
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 3: ANTECEDENTES HEREDOFAMILIARES (AHF)
                  ================================================================= */}
              <section id="sec-ahf" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3 scroll-mt-20">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center text-xs font-black">3</span>
                    Antecedentes Heredofamiliares (AHF)
                  </h3>
                  {!fieldsLocked && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFieldDirect('antecedentesHeredofamiliares', 'Heredofamiliares interrogados y negados para diabetes mellitus, hipertensión arterial, cardiopatías, nefropatías, neoplasias o enfermedades infectocontagiosas de relevancia.')}
                        className="text-xs font-bold text-[#0B2F64] dark:text-blue-400 hover:underline"
                      >
                        [Llenar Negados]
                      </button>
                      <button
                        type="button"
                        onClick={() => clearSection('antecedentesHeredofamiliares')}
                        className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition"
                      >
                        [Limpiar]
                      </button>
                    </div>
                  )}
                </div>

                <textarea
                  value={nota.antecedentesHeredofamiliares}
                  onChange={(e) => updateField('antecedentesHeredofamiliares', e.target.value)}
                  onFocus={() => setLastFocusedField('antecedentesHeredofamiliares')}
                  readOnly={fieldsLocked}
                  rows={2}
                  className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                  placeholder="Diabetes, HTA, Cardiopatías, Cáncer, Nefropatías en línea directa..."
                />

                {!fieldsLocked && (
                  <div className="flex flex-wrap gap-1">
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
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs hover:bg-slate-200 border border-slate-200 dark:border-slate-700 transition"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* =================================================================
                  SECCIÓN 4: ANTECEDENTES PERSONALES NO PATOLÓGICOS (APNP)
                  ================================================================= */}
              <section id="sec-apnp" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3 scroll-mt-20">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center text-xs font-black">4</span>
                    Antecedentes Personales No Patológicos (APNP)
                  </h3>
                  {!fieldsLocked && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFieldDirect('antecedentesPersonalesNoPatologicos', 'Habitación con servicios básicos completos. Hábitos higiénico-dietéticos adecuados. Toxicomanías interrogadas y negadas (tabaquismo, alcoholismo, drogas ilícitas negados).')}
                        className="text-xs font-bold text-[#0B2F64] dark:text-blue-400 hover:underline"
                      >
                        [Llenar Negados]
                      </button>
                      <button
                        type="button"
                        onClick={() => clearSection('antecedentesPersonalesNoPatologicos')}
                        className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition"
                      >
                        [Limpiar]
                      </button>
                    </div>
                  )}
                </div>

                <textarea
                  value={nota.antecedentesPersonalesNoPatologicos}
                  onChange={(e) => updateField('antecedentesPersonalesNoPatologicos', e.target.value)}
                  onFocus={() => setLastFocusedField('antecedentesPersonalesNoPatologicos')}
                  readOnly={fieldsLocked}
                  rows={2}
                  className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                  placeholder="Vivienda y servicios, higiene, dieta, tabaquismo, alcoholismo, toxicomanías..."
                />

                {!fieldsLocked && (
                  <div className="flex flex-wrap gap-1">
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
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs hover:bg-slate-200 border border-slate-200 dark:border-slate-700 transition"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* =================================================================
                  SECCIÓN 5: ANTECEDENTES PERSONALES PATOLÓGICOS (APP) & ALERGIAS
                  ================================================================= */}
              <section id="sec-app" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4 scroll-mt-20">
                {/* Ancla secundaria para tests */}
                <div id="sec-antecedentes" className="sr-only" />

                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center text-xs font-black">5</span>
                    Antecedentes Personales Patológicos (APP) & Alergias
                  </h3>
                  {!fieldsLocked && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFieldDirect('antecedentesPersonalesPatologicos', 'Patologías crónico-degenerativas, quirúrgicos, traumáticos, alérgicos y transfusionales interrogados y negados.')}
                        className="text-xs font-bold text-[#0B2F64] dark:text-blue-400 hover:underline"
                      >
                        [Llenar Negados]
                      </button>
                      <button
                        type="button"
                        onClick={() => clearSection('antecedentesPersonalesPatologicos')}
                        className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition"
                      >
                        [Limpiar]
                      </button>
                    </div>
                  )}
                </div>

                <textarea
                  value={nota.antecedentesPersonalesPatologicos}
                  onChange={(e) => updateField('antecedentesPersonalesPatologicos', e.target.value)}
                  onFocus={() => setLastFocusedField('antecedentesPersonalesPatologicos')}
                  readOnly={fieldsLocked}
                  rows={2}
                  className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                  placeholder="Enfermedades crónicas (DM2, HTA), quirúrgicos, traumatismos, transfusiones..."
                />

                {!fieldsLocked && (
                  <div className="flex flex-wrap gap-1">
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
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs hover:bg-slate-200 border border-slate-200 dark:border-slate-700 transition"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Tarjeta Destacada de Alergias */}
                <div className="p-3.5 rounded-xl bg-red-50/80 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase text-red-800 dark:text-red-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-red-600" />
                      Alergias Medicamentosas y Alimentarias
                    </label>
                    {!fieldsLocked && (
                      <button
                        type="button"
                        onClick={() => updateField('alergias', 'Negadas (alergias a medicamentos, alimentos y sustancias de contacto interrogadas y negadas).')}
                        className="text-xs font-bold text-red-700 dark:text-red-400 hover:underline"
                      >
                        [Alergias Negadas]
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={nota.alergias || ''}
                    onChange={(e) => updateField('alergias', e.target.value)}
                    onFocus={() => setLastFocusedField('alergias')}
                    readOnly={fieldsLocked}
                    className="w-full px-3 py-2 border rounded-xl text-sm font-semibold text-red-900 dark:text-red-200 bg-white dark:bg-slate-900 border-red-300 dark:border-red-800"
                    placeholder="Ej. Penicilina, AINEs, Sulfas, Mariscos (o 'Negadas')"
                  />
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 6: ANTECEDENTES GINECO-OBSTÉTRICOS (AGO)
                  ================================================================= */}
              {isFemenino && (
                <section id="sec-ago" className="p-5 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/30 dark:bg-blue-950/20 shadow-sm space-y-4 scroll-mt-20">
                  <div className="flex items-center justify-between border-b border-blue-200/60 dark:border-blue-900/60 pb-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-300 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/15 text-[#0B2F64] dark:text-blue-300 flex items-center justify-center text-xs font-black">6</span>
                      Antecedentes Gineco-Obstétricos (AGO)
                    </h3>
                    {!fieldsLocked && (
                      <button
                        type="button"
                        onClick={() => clearSection('antecedentesGinecoObstetricos')}
                        className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition"
                      >
                        [Limpiar]
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                        Fórmula Obstétrica & Antecedentes Ginecológicos
                      </label>
                      <textarea
                        value={nota.antecedentesGinecoObstetricos || ''}
                        onChange={(e) => updateField('antecedentesGinecoObstetricos', e.target.value)}
                        onFocus={() => setLastFocusedField('antecedentesGinecoObstetricos')}
                        readOnly={fieldsLocked}
                        rows={2}
                        className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                        placeholder="Ej. G:2 P:1 C:1 A:0, FUM: 12/07/2026, Menarca: 12 años, MPF: DIU T de Cobre, Papanicolau al día..."
                      />
                    </div>

                    {!fieldsLocked && (
                      <div className="flex flex-col justify-center space-y-1.5">
                        <span className="text-[10.5px] font-bold uppercase text-slate-500 dark:text-slate-400">Accesos rápidos:</span>
                        <div className="flex flex-wrap gap-1">
                          {['G:0 P:0 C:0 A:0 (Nuligesta)', 'FUM Regular', 'Papanicolau normal', 'Mastografía normal'].map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => appendToField('antecedentesGinecoObstetricos', chip)}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-[#0B2F64] dark:text-blue-300 text-xs border border-blue-200 dark:border-blue-800 hover:bg-blue-50 transition"
                            >
                              + {chip}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* =================================================================
                  SECCIÓN 7: MÓDULO ESPECIALIZADO PEDIÁTRICO / RECIÉN NACIDO (RN)
                  ================================================================= */}
              {isPedOrRn && (
                <section id="sec-pediatria" className="p-5 rounded-2xl border border-blue-300 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 shadow-sm space-y-4 scroll-mt-20">
                  <div className="flex items-center justify-between border-b border-blue-200 dark:border-blue-900/60 pb-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-300 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/15 text-[#0B2F64] dark:text-blue-300 flex items-center justify-center text-xs font-black">7</span>
                      {modalidad === 'rn' ? 'Módulo Clínico de Recién Nacido (RN) & Perinatal' : 'Módulo Clínico Pediátrico & Desarrollo'}
                    </h3>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400">
                      {modalidad === 'rn' ? 'Recién Nacido' : 'Pediátrico'}
                    </span>
                  </div>

                  {/* Campos para Modalidad Pediátrica */}
                  {modalidad === 'pediatrico' && (
                    <div className="space-y-4 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Tutor Legal / Responsable</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.tutorNombre || ''}
                            onChange={(e) => updatePediatricoField('tutorNombre', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. María Elena Sánchez"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Parentesco del Tutor</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.tutorParentesco || ''}
                            onChange={(e) => updatePediatricoField('tutorParentesco', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. Madre / Padre / Tutor legal"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Teléfono de Contacto</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.tutorTel || ''}
                            onChange={(e) => updatePediatricoField('tutorTel', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. 686-1234567"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Semanas Gestación / Parto</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.semanasGestacion || ''}
                            onChange={(e) => updatePediatricoField('semanasGestacion', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. 39.2 SDG, Eutócico"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Peso y Talla al Nacer</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.pesoNacer ? `${nota.pediatrico.pesoNacer}g / ${nota.pediatrico.tallaNacer || '-'}cm` : ''}
                            onChange={(e) => updatePediatricoField('pesoNacer', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. 3,250g, 50cm"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">APGAR / Silverman</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.apgar || ''}
                            onChange={(e) => updatePediatricoField('apgar', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. APGAR 8/9, Silverman 0"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Alimentación & Ablactación</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.alimentacion || ''}
                            onChange={(e) => updatePediatricoField('alimentacion', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. Seno materno hasta los 6 meses, ablactación adecuada"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Esquema de Vacunación & Hitos Psicomotores</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.desarrolloPsicomotor || ''}
                            onChange={(e) => updatePediatricoField('desarrolloPsicomotor', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. Cartilla al corriente según edad, sostén cefálico a los 3m, bipedestación 12m"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Campos para Modalidad Recién Nacido (RN) */}
                  {modalidad === 'rn' && (
                    <div className="space-y-4 text-xs">
                      {/* Datos Maternos y Nacimiento */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Datos Maternos & Rh</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.maternoGrupoyRh || ''}
                            onChange={(e) => updatePediatricoField('maternoGrupoyRh', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. Madre 28a, O+, CPN 8 consultas"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Tipo de Parto & Líquido Amniótico</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.tipoParto || ''}
                            onChange={(e) => updatePediatricoField('tipoParto', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. Cesárea por cesárea previa, Líquido claro"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Capurro / Semanas Gestación</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.semanasGestacion || ''}
                            onChange={(e) => updatePediatricoField('semanasGestacion', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. 39.0 SDG (Capurro 39 sem), AEG"
                          />
                        </div>
                      </div>

                      {/* Valoración Inmediata (APGAR 1/5/10, Silverman, Somatometría RN) */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">APGAR 1' / 5' / 10'</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.apgar || ''}
                            onChange={(e) => updatePediatricoField('apgar', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. 8/10/10"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Silverman-Andersen Score</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.silverman || ''}
                            onChange={(e) => updatePediatricoField('silverman', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. 0 (Sin dificultad respiratoria)"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Peso / Talla / PC</label>
                          <input
                            type="text"
                            value={nota.pediatrico?.pesoNacer ? `${nota.pediatrico.pesoNacer}g` : ''}
                            onChange={(e) => updatePediatricoField('pesoNacer', e.target.value)}
                            readOnly={fieldsLocked}
                            className={`w-full px-3 py-2 border rounded-xl text-sm ${theme.input}`}
                            placeholder="Ej. 3,450g, 50cm, PC 35cm"
                          />
                        </div>
                      </div>

                      {/* Profilaxis, Tamizajes y Cuidados Inmediatos */}
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                        <label className="block font-bold uppercase text-[#0B2F64] dark:text-blue-400">
                          Profilaxis Inmediata & Tamizajes Neonatales
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                          <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              defaultChecked={true}
                              disabled={fieldsLocked}
                              className="rounded text-[#0B2F64] focus:ring-[#0B2F64]"
                            />
                            <span>Vit K 1mg IM</span>
                          </label>
                          <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              defaultChecked={true}
                              disabled={fieldsLocked}
                              className="rounded text-[#0B2F64] focus:ring-[#0B2F64]"
                            />
                            <span>Profilaxis Oftálmica</span>
                          </label>
                          <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              defaultChecked={true}
                              disabled={fieldsLocked}
                              className="rounded text-[#0B2F64] focus:ring-[#0B2F64]"
                            />
                            <span>Vacunas BCG / Hep B</span>
                          </label>
                          <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              defaultChecked={true}
                              disabled={fieldsLocked}
                              className="rounded text-[#0B2F64] focus:ring-[#0B2F64]"
                            />
                            <span>Tamiz Metabólico</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* =================================================================
                  SECCIÓN 8: INTERROGATORIO POR APARATOS Y SISTEMAS (IPAS)
                  ================================================================= */}
              <section id="sec-ipas" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3 scroll-mt-20">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center text-xs font-black">8</span>
                    Interrogatorio por Aparatos y Sistemas (IPAS)
                  </h3>
                  {!fieldsLocked && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFieldDirect('interrogatorioAparatosSistemas', 'Interrogatorio por aparatos y sistemas sin sintomatología aguda ni antecedentes de relevancia referidos.')}
                        className="text-xs font-bold text-[#0B2F64] dark:text-blue-400 hover:underline"
                      >
                        [Llenar Negados]
                      </button>
                      <button
                        type="button"
                        onClick={() => clearSection('interrogatorioAparatosSistemas')}
                        className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition"
                      >
                        [Limpiar]
                      </button>
                    </div>
                  )}
                </div>

                <textarea
                  value={nota.interrogatorioAparatosSistemas}
                  onChange={(e) => updateField('interrogatorioAparatosSistemas', e.target.value)}
                  onFocus={() => setLastFocusedField('interrogatorioAparatosSistemas')}
                  readOnly={fieldsLocked}
                  rows={3}
                  className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                  placeholder="Cardiovascular, respiratorio, digestivo, neurológico, genitourinario, músculo-esquelético..."
                />
              </section>

              {/* =================================================================
                  SECCIÓN 9: EXPLORACIÓN FÍSICA & SOMATOMETRÍA / IMC / PAM
                  ================================================================= */}
              <section id="sec-exploracion" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4 scroll-mt-20">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center text-xs font-black">9</span>
                    Exploración Física & Somatometría / IMC / PAM
                  </h3>
                  {!fieldsLocked && (
                    <button
                      type="button"
                      onClick={() => clearSection('exploracionFisica')}
                      className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Limpiar</span>
                    </button>
                  )}
                </div>

                {/* Barra de Somatometría en Vivo */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 items-center">
                    <div>
                      <label className="block text-[10.5px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">Peso (kg)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={nota.somatometria?.peso || ''}
                        onChange={(e) => handleSomatometriaChange('peso', e.target.value)}
                        readOnly={fieldsLocked}
                        className={`w-full px-2.5 py-1.5 border rounded-lg text-sm font-bold ${theme.input}`}
                        placeholder="70.5"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">Talla (cm)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={nota.somatometria?.talla || ''}
                        onChange={(e) => handleSomatometriaChange('talla', e.target.value)}
                        readOnly={fieldsLocked}
                        className={`w-full px-2.5 py-1.5 border rounded-lg text-sm font-bold ${theme.input}`}
                        placeholder="170"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">Cintura (cm)</label>
                      <input
                        type="number"
                        value={nota.somatometria?.cintura || ''}
                        onChange={(e) => handleSomatometriaChange('cintura', e.target.value)}
                        readOnly={fieldsLocked}
                        className={`w-full px-2.5 py-1.5 border rounded-lg text-sm ${theme.input}`}
                        placeholder="84"
                      />
                    </div>

                    <div className="col-span-2 flex flex-col justify-center">
                      <span className="text-[10.5px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                        Índice de Masa Corporal (IMC)
                      </span>
                      {imcResult.imc ? (
                        <div className="px-3 py-1 rounded-lg border font-bold text-xs flex items-center justify-between gap-2 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-[#0B2F64] dark:text-blue-300">
                          <span>IMC: {imcResult.imc} kg/m²</span>
                          <span className="text-[11px] font-medium">({imcResult.clasificacion})</span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 font-medium">Ingrese peso y talla para calcular</span>
                      )}
                    </div>
                  </div>

                  {/* Telemetría Adicional: Presión Arterial Media (PAM) y Shock Index */}
                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                    <div className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <span className="text-slate-500 dark:text-slate-400 font-bold">PA Media (PAM):</span>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {pamResult.pam ? `${pamResult.pam} mmHg (${pamResult.rango})` : 'N/E'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <span className="text-slate-500 dark:text-slate-400 font-bold">Índice de Choque (FC/PAS):</span>
                      <span className={`font-mono font-bold ${shockIndex?.isShockRisk ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-200'}`}>
                        {shockIndex ? shockIndex.val : 'N/E'}
                      </span>
                    </div>

                    {shockIndex?.isShockRisk && (
                      <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 font-bold flex items-center gap-1.5 text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Alerta: Índice de choque &gt; 0.9</span>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                    Exploración Física Segmentaria y General
                  </label>
                  <textarea
                    value={nota.exploracionFisica}
                    onChange={(e) => updateField('exploracionFisica', e.target.value)}
                    onFocus={() => setLastFocusedField('exploracionFisica')}
                    readOnly={fieldsLocked}
                    rows={4}
                    className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                    placeholder="Habitus exterior, cabeza/cuello, cardiopulmonar, abdomen, extremidades, estado neurológico..."
                  />
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 10: DIAGNÓSTICOS, CATÁLOGO CIE-10 & ESTUDIOS AUXILIARES
                  ================================================================= */}
              <section id="sec-cie10" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4 scroll-mt-20">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center text-xs font-black">10</span>
                    Diagnósticos, Catálogo CIE-10 & Estudios Auxiliares
                  </h3>
                  {!fieldsLocked && (
                    <button
                      type="button"
                      onClick={() => clearSection('diagnostico')}
                      className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Limpiar</span>
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                      Diagnóstico(s) o Problema(s) Clínico(s)
                    </label>
                    <textarea
                      value={nota.diagnostico}
                      onChange={(e) => updateField('diagnostico', e.target.value)}
                      onFocus={() => setLastFocusedField('diagnostico')}
                      readOnly={fieldsLocked}
                      rows={2}
                      className={`w-full px-3.5 py-2.5 border rounded-xl text-sm font-semibold ${theme.input}`}
                      placeholder="Describa el diagnóstico principal y secundarios..."
                    />
                  </div>

                  {/* Buscador CIE-10 */}
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40">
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

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                      Resultados de Estudios Auxiliares de Diagnóstico (Laboratorio / Imagenología)
                    </label>
                    <textarea
                      value={nota.estudiosAuxiliares}
                      onChange={(e) => updateField('estudiosAuxiliares', e.target.value)}
                      onFocus={() => setLastFocusedField('estudiosAuxiliares')}
                      readOnly={fieldsLocked}
                      rows={2}
                      className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                      placeholder="Reporte de biometría hemática, química sanguínea, rayos X, TAC, ultrasonido, ECG..."
                    />
                  </div>
                </div>
              </section>

              {/* =================================================================
                  SECCIÓN 11: PRONÓSTICO & PLAN TERAPÉUTICO
                  ================================================================= */}
              <section id="sec-plan" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4 scroll-mt-20">
                {/* Ancla secundaria de auditoría para tests */}
                <div id="sec-auditoria" className="sr-only" />

                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0B2F64]/10 text-[#0B2F64] dark:text-blue-400 flex items-center justify-center text-xs font-black">11</span>
                    Pronóstico & Plan Terapéutico
                  </h3>
                  {!fieldsLocked && (
                    <button
                      type="button"
                      onClick={() => clearSection('tratamientoPlan')}
                      className="text-[11px] font-bold text-slate-400 hover:text-red-600 transition flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Limpiar</span>
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  {/* Pronóstico */}
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                      Pronóstico Médico (Para la vida y para la función)
                    </label>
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
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${opt.color} hover:opacity-90`}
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
                      className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                      placeholder="Ej. Bueno para la vida y función / Reservado a evolución clínica"
                    />
                  </div>

                  {/* Plan de Manejo */}
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5">
                      Plan de Manejo e Indicaciones Terapéuticas
                    </label>
                    <textarea
                      value={nota.tratamientoPlan}
                      onChange={(e) => updateField('tratamientoPlan', e.target.value)}
                      onFocus={() => setLastFocusedField('tratamientoPlan')}
                      readOnly={fieldsLocked}
                      rows={4}
                      className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                      placeholder="Tratamiento farmacológico, dosis, vía y frecuencia, reposo, signos de alarma y cita de control..."
                    />
                  </div>

                  {/* Firma Digital y Responsiva Médica */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-black text-slate-900 dark:text-white uppercase block">
                        {profile?.nombre || 'Médico Tratante'}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-medium">
                        Cédula: {profile?.cedulaProfesional || '—'} · Especialidad: {profile?.especialidad || 'Medicina General'}
                      </span>
                    </div>
                    <div className="text-right font-mono text-[11px] text-slate-400">
                      NOM-004-SSA3-2012 / NOM-024-SSA3-2012
                    </div>
                  </div>
                </div>
              </section>

            </div>
          </HisPanel>
        </main>
      </div>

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
    </div>
  );
}
