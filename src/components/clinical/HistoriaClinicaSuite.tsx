import { useState, useEffect, useMemo, useRef } from 'react';
import type { Patient, Theme, RecetaItem } from '../../types';
import type { UserProfile } from '../../types/auth';
import {
  compileNotaMedicaText,
  parseNotaFromPatient,
  type NotaMedicaNom004,
} from '../../types/nom004';
import { useSectionLock } from '../../hooks/useSectionLock';
import { hasNotaData } from '../../utils/sectionData';
import { HisPanel } from '../ui/HisPanel';
import { SectionLockActions } from '../SectionLockActions';
import { Cie10Search } from '../Cie10Search';
import { ResumenClinicoModal } from '../ResumenClinicoModal';
import { downloadHistoriaClinicaDocx } from '../../utils/historiaClinicaDocx';
import { ClinicalEngine } from '../../services/clinicalEngine';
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
  Activity,
  ChevronRight,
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
  const [showCalculatorsModal, setShowCalculatorsModal] = useState(false);
  const [showVademecumModal, setShowVademecumModal] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showAuditDetails, setShowAuditDetails] = useState(false);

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
    }
  };

  // Cálculo en vivo de IMC
  const pesoNum = parseFloat(nota.somatometria?.peso || '');
  const tallaNum = parseFloat(nota.somatometria?.talla || '');
  const imcInfo = useMemo(() => {
    if (!pesoNum || !tallaNum || tallaNum <= 0) return null;
    const tallaMetros = tallaNum > 3 ? tallaNum / 100 : tallaNum;
    const imc = pesoNum / (tallaMetros * tallaMetros);
    const imcFixed = imc.toFixed(1);
    let cat = 'Peso normal';
    let color = 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300';
    if (imc < 18.5) {
      cat = 'Bajo peso';
      color = 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 border-amber-300';
    } else if (imc >= 25 && imc < 30) {
      cat = 'Sobrepeso';
      color = 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 border-amber-300';
    } else if (imc >= 30 && imc < 35) {
      cat = 'Obesidad Grado I';
      color = 'text-orange-600 bg-orange-50 dark:bg-orange-950/40 border-orange-300';
    } else if (imc >= 35 && imc < 40) {
      cat = 'Obesidad Grado II';
      color = 'text-red-600 bg-red-50 dark:bg-red-950/40 border-red-300';
    } else if (imc >= 40) {
      cat = 'Obesidad Grado III (Mórbida)';
      color = 'text-red-700 bg-red-100 dark:bg-red-950/60 border-red-400';
    }
    return { val: imcFixed, cat, color };
  }, [pesoNum, tallaNum]);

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

  const handleGenerateSoapSummary = () => {
    setShowResumenModal(true);
  };

  const handleExportNom004Pdf = () => {
    ClinicalEngine.pdf.exportAndPreviewPdf(patient, nota, profile);
  };

  const isFemenino = patient.sexo === 'F';

  return (
    <div
      className={`space-y-4 max-w-7xl animate-in fade-in duration-200 ${
        isFullScreen
          ? 'fixed inset-0 z-50 bg-slate-900/95 overflow-y-auto p-4 md:p-8 backdrop-blur-md max-w-none shadow-2xl'
          : ''
      }`}
    >
      {/* 1. STICKY CLINICAL COMMAND CENTER (6 SOAP Macros, 4 Emergency Triggers, 5 Rx Regimens) */}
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

      {/* 3. FLOATING SECTION QUICK-JUMP PILLS */}
      <div className={`p-2 rounded-2xl border flex items-center justify-between gap-2 overflow-x-auto ${theme.panelAlt} ${theme.border} shadow-2xs`}>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`text-[11px] font-bold uppercase tracking-wider pl-2 ${theme.muted}`}>
            Ir a Sección:
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollToSection('sec-motivo')}
              className="px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-mdc-teal transition"
            >
              1. Motivo
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sec-antecedentes')}
              className="px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-mdc-teal transition"
            >
              2. Antecedentes
            </button>
            {(modalidad === 'pediatrico' || modalidad === 'rn') && (
              <button
                type="button"
                onClick={() => scrollToSection('sec-pediatria')}
                className="px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold bg-teal-50 dark:bg-teal-950/40 border border-teal-300 dark:border-teal-800 text-teal-700 dark:text-teal-300 hover:border-teal-500 transition"
              >
                3. Pediátrico
              </button>
            )}
            <button
              type="button"
              onClick={() => scrollToSection('sec-exploracion')}
              className="px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-mdc-teal transition"
            >
              3. Exploración / IMC
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sec-cie10')}
              className="px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-mdc-teal transition"
            >
              4. CIE-10 / Diag
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sec-plan')}
              className="px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-mdc-teal transition"
            >
              5. Plan / Pronóstico
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sec-auditoria')}
              className="px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500 transition"
            >
              6. Auditoría ({audit.score}%)
            </button>
          </div>
        </div>

        {/* Modalidad Selector Rápido */}
        <div className="inline-flex rounded-xl p-1 bg-slate-200/70 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700 shrink-0">
          <button
            type="button"
            onClick={() => setModalidad('adulto')}
            disabled={fieldsLocked}
            className={`px-2.5 py-1 min-h-[32px] text-xs font-bold rounded-lg transition flex items-center gap-1 ${
              modalidad === 'adulto'
                ? 'bg-mdc-blue text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Adulto
          </button>
          <button
            type="button"
            onClick={() => setModalidad('pediatrico')}
            disabled={fieldsLocked}
            className={`px-2.5 py-1 min-h-[32px] text-xs font-bold rounded-lg transition flex items-center gap-1 ${
              modalidad === 'pediatrico'
                ? 'bg-mdc-teal text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            Ped
          </button>
          <button
            type="button"
            onClick={() => setModalidad('rn')}
            disabled={fieldsLocked}
            className={`px-2.5 py-1 min-h-[32px] text-xs font-bold rounded-lg transition flex items-center gap-1 ${
              modalidad === 'rn'
                ? 'bg-pink-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Baby className="w-3.5 h-3.5" />
            RN
          </button>
        </div>
      </div>

      {/* 4. DUAL-PANE DESKTOP LAYOUT (Left: Note Forms, Right: Status & Decision Sidebar on >= 1280px) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* PANEL IZQUIERDO: FORMULARIO CLÍNICO NOM-004 (8 Cols en Desktop) */}
        <div className="xl:col-span-8 space-y-4">
          <HisPanel
            title="⚡ Ache-Swift — Historia Clínica NOM-004"
            subtitle={
              fieldsLocked && hasData
                ? 'Expediente clínico guardado — pulse Editar para modificar'
                : 'Captura estructurada asistida con Clinical Core API, negaciones inteligentes, somatometría y catálogo CIE-10'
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
                      onClick={handleGenerateSoapSummary}
                      className="his-btn-primary flex items-center gap-1.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-bold min-h-[44px]"
                      title="Genera automáticamente la síntesis estructurada SOAP con el motor clínico"
                    >
                      <Sparkles className="w-4 h-4" strokeWidth={2} />
                      <span>Síntesis SOAP</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowResumenModal(true)}
                      className="his-btn-print flex items-center gap-1.5 min-h-[44px]"
                      title="Abre el editor interactivo y generador del resumen narrativo SOAP"
                    >
                      <FileText className="w-4 h-4" strokeWidth={2} />
                      <span>Resumen SOAP</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportNom004Pdf}
                      className="his-btn-secondary flex items-center gap-1.5 font-bold min-h-[44px]"
                      title="Generar y previsualizar expediente clínico oficial NOM-004 en PDF"
                    >
                      <Printer className="w-4 h-4" strokeWidth={1.75} />
                      <span>PDF NOM-004</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadHistoriaClinicaDocx(
                          { ...patient, historiaClinicaNom004: nota },
                          profile,
                          nota,
                        )
                      }
                      className="his-btn-primary flex items-center gap-1.5 min-h-[44px]"
                      title="Descargar formato hospitalario en Microsoft Word (.docx)"
                    >
                      <Download className="w-4 h-4" strokeWidth={1.75} />
                      <span>HC Word</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFullScreen((prev) => !prev)}
                      className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition border border-slate-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
                      title={isFullScreen ? 'Salir de pantalla completa' : 'Modo Focus / Pantalla Completa'}
                    >
                      {isFullScreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                    </button>
                  </>
                }
              />
            }
          >
        {/* Banner de Auditoría NOM-004 en Vivo */}
        <div className={`p-3.5 rounded-xl border mb-4 bg-gradient-to-r ${
          audit.score >= 90
            ? 'from-emerald-950/40 via-slate-900 to-slate-900 border-emerald-500/40 text-emerald-300'
            : audit.score >= 75
            ? 'from-blue-950/40 via-slate-900 to-slate-900 border-blue-500/40 text-blue-300'
            : 'from-amber-950/40 via-slate-900 to-slate-900 border-amber-500/40 text-amber-300'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-xl border ${
                audit.score >= 75 ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400' : 'bg-amber-500/20 border-amber-500/40 text-amber-400'
              }`}>
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Auditoría NOM-004-SSA3 / NOM-024-SSA3
                  </span>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full font-extrabold ${
                    audit.aptoParaFirma ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}>
                    {audit.aptoParaFirma ? '✓ Apto para firma legal' : '⚠️ Campos requeridos pendientes'}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Cumplimiento del expediente: <b className="text-white">{audit.score}%</b> ({audit.items.filter(i => i.cumplido).length} de {audit.items.length} criterios normativos)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-28 bg-slate-800 rounded-full h-2.5 overflow-hidden border border-slate-700">
                <div
                  className={`h-full transition-all duration-500 ${
                    audit.score >= 90 ? 'bg-emerald-500' : audit.score >= 75 ? 'bg-blue-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${audit.score}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => setShowAuditDetails((prev) => !prev)}
                className="text-xs font-bold px-2.5 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition"
              >
                {showAuditDetails ? 'Ocultar Criterios' : 'Ver Criterios'}
              </button>
            </div>
          </div>

          {/* Panel Desplegable de Criterios y Sugerencias */}
          {showAuditDetails && (
            <div className="mt-3 pt-3 border-t border-slate-800 text-xs space-y-2 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {audit.items.map((item) => (
                  <div
                    key={item.id}
                    className={`p-2 rounded-lg border flex items-start gap-2 ${
                      item.cumplido
                        ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                        : 'bg-rose-950/20 border-rose-800/40 text-rose-300'
                    }`}
                  >
                    <span className="mt-0.5">{item.cumplido ? '✓' : '✗'}</span>
                    <div>
                      <div className="font-semibold text-[11px] leading-tight">{item.label}</div>
                      {item.observacion && (
                        <div className="text-[10px] text-slate-400 mt-0.5">{item.observacion}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {audit.sugerencias.length > 0 && (
                <div className="p-2 rounded-lg bg-blue-950/30 border border-blue-800/40 text-blue-300 flex items-center gap-2 mt-2">
                  <Info className="w-4 h-4 shrink-0 text-blue-400" />
                  <span><b>Sugerencia:</b> {audit.sugerencias.join(' ')}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Banner de Acceso a Formato Ache-Swift en ventana independiente */}
        <AcheSwiftLauncher patient={patient} profile={profile} variant="banner" className="mb-4" />

        {/* Barra Superior de Modalidad y Filtros de Sección */}
        <div className={`p-3 rounded-xl border mb-4 flex flex-wrap items-center justify-between gap-3 ${theme.border} ${theme.panelAlt}`}>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold uppercase tracking-wider ${theme.muted}`}>Modalidad Clínica:</span>
            <div className="inline-flex rounded-lg p-1 bg-slate-200/70 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setModalidad('adulto')}
                disabled={fieldsLocked}
                className={`px-3 py-1 text-xs font-bold rounded-md transition flex items-center gap-1 ${
                  modalidad === 'adulto'
                    ? 'bg-mdc-blue text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                Adulto / General
              </button>
              <button
                type="button"
                onClick={() => setModalidad('pediatrico')}
                disabled={fieldsLocked}
                className={`px-3 py-1 text-xs font-bold rounded-md transition flex items-center gap-1 ${
                  modalidad === 'pediatrico'
                    ? 'bg-mdc-teal text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                Pediátrico
              </button>
              <button
                type="button"
                onClick={() => setModalidad('rn')}
                disabled={fieldsLocked}
                className={`px-3 py-1 text-xs font-bold rounded-md transition flex items-center gap-1 ${
                  modalidad === 'rn'
                    ? 'bg-pink-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <Baby className="w-3.5 h-3.5" />
                Recién Nacido
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {/* Indicador en Vivo de Autoguardado Sincronizado */}
            {autosaveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 animate-pulse">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Guardando en nube y local…
              </span>
            )}
            {autosaveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="w-3.5 h-3.5" />
                ✓ Guardado en nube y local {lastSavedAt && `(${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`}
              </span>
            )}
            {autosaveStatus === 'idle' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-slate-500 dark:text-slate-400 text-[11px]">
                ☁️ Autoguardado activo
              </span>
            )}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {patient.nombre || 'Paciente'}
            </span>
            <span className={theme.muted}>({ageLabel(patient)})</span>
            {typeof patient.alergias === 'string' && patient.alergias.trim().length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 font-bold text-[11px] border border-red-300 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                {patient.alergias}
              </span>
            )}
          </div>
        </div>

        {/* CONTENEDOR PRINCIPAL DE SECCIONES */}
        <div className="space-y-6">
          {/* SECCIÓN 1: MOTIVO Y PADECIMIENTO ACTUAL */}
          <div id="sec-motivo" className={`p-4 rounded-xl border ${theme.border} ${theme.panel}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-mdc-blue dark:text-mdc-teal flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-mdc-blue/10 text-mdc-blue dark:text-mdc-teal flex items-center justify-center text-[11px]">1</span>
                Motivo de Consulta y Padecimiento Actual
              </h3>
              {!fieldsLocked && (
                <div className="flex flex-wrap gap-1 text-[11px]">
                  <span className={`text-[10px] uppercase font-bold self-center mr-1 ${theme.muted}`}>Sugerencias:</span>
                  {['Dolor precordial', 'Cervicalgia post-colisión', 'Dolor abdominal', 'Traumatismo / Caída', 'Fiebre / Disnea'].map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => appendToField('motivoConsulta', sug)}
                      className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-[10.5px] border border-slate-300/60 dark:border-slate-700"
                    >
                      + {sug}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                  Motivo de Ingreso / Atención
                </label>
                <textarea
                  value={nota.motivoConsulta}
                  onChange={(e) => updateField('motivoConsulta', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={2}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Ej. Dolor torácico opresivo de 2 horas de evolución"
                />
              </div>

              <div>
                <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                  Padecimiento Actual (Semiología y Cronología)
                </label>
                <textarea
                  value={nota.padecimientoActual}
                  onChange={(e) => updateField('padecimientoActual', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={3}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Inicio, evolución, características del síntoma, intensidad (EVA), síntomas acompañantes y tratamientos previos..."
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: ANTECEDENTES CON CHIPS RÁPIDOS (AHF, APNP, APP, ALERGIAS) */}
          <div id="sec-antecedentes" className={`p-4 rounded-xl border ${theme.border} ${theme.panel}`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-mdc-blue dark:text-mdc-teal flex items-center gap-2 mb-3">
              <span className="w-5 h-5 rounded-full bg-mdc-blue/10 text-mdc-blue dark:text-mdc-teal flex items-center justify-center text-[11px]">2</span>
              Antecedentes Clínicos (NOM-004)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* AHF */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className={`text-xs font-bold uppercase ${theme.text}`}>
                    Heredo-Familiares (AHF)
                  </label>
                  {!fieldsLocked && (
                    <button
                      type="button"
                      onClick={() => setFieldDirect('antecedentesHeredofamiliares', 'Negados')}
                      className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      [Todos Negados]
                    </button>
                  )}
                </div>
                <textarea
                  value={nota.antecedentesHeredofamiliares}
                  onChange={(e) => updateField('antecedentesHeredofamiliares', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={2}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Diabetes, HTA, Cardiopatías, Cáncer en línea directa..."
                />
                {!fieldsLocked && (
                  <div className="flex flex-wrap gap-1">
                    {[
                      { label: 'DM2', text: 'Madre/Padre con Diabetes Mellitus' },
                      { label: 'HTA', text: 'Carga genética para Hipertensión Arterial' },
                      { label: 'Cardiopatía', text: 'Cardiopatía isquémica en familiar de 1er grado' },
                      { label: 'Cáncer', text: 'Antecedente oncológico familiar' },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => appendToField('antecedentesHeredofamiliares', chip.text)}
                        className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] hover:bg-slate-200 border border-slate-300/50"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* APNP */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className={`text-xs font-bold uppercase ${theme.text}`}>
                    No Patológicos (APNP)
                  </label>
                  {!fieldsLocked && (
                    <button
                      type="button"
                      onClick={() => setFieldDirect('antecedentesPersonalesNoPatologicos', 'Negados')}
                      className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      [Todos Negados]
                    </button>
                  )}
                </div>
                <textarea
                  value={nota.antecedentesPersonalesNoPatologicos}
                  onChange={(e) => updateField('antecedentesPersonalesNoPatologicos', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={2}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Tabaquismo, Alcoholismo, Toxicomanías, Inmunizaciones..."
                />
                {!fieldsLocked && (
                  <div className="flex flex-wrap gap-1">
                    {[
                      { label: 'Tabaquismo (+)', text: 'Tabaquismo positivo' },
                      { label: 'Alcoholismo (+)', text: 'Alcoholismo ocasional/social' },
                      { label: 'Vacunas al día', text: 'Esquema de vacunación completo' },
                      { label: 'Sedentario', text: 'Sedentarismo' },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => appendToField('antecedentesPersonalesNoPatologicos', chip.text)}
                        className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] hover:bg-slate-200 border border-slate-300/50"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* APP */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className={`text-xs font-bold uppercase ${theme.text}`}>
                    Patológicos (APP)
                  </label>
                  {!fieldsLocked && (
                    <button
                      type="button"
                      onClick={() => setFieldDirect('antecedentesPersonalesPatologicos', 'Sin antecedentes patológicos crónicos ni quirúrgicos')}
                      className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      [Sin patología]
                    </button>
                  )}
                </div>
                <textarea
                  value={nota.antecedentesPersonalesPatologicos}
                  onChange={(e) => updateField('antecedentesPersonalesPatologicos', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={2}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Alergias, Cirugías, Traumatismos, DM2, HTA, Transfusiones..."
                />
                {!fieldsLocked && (
                  <div className="flex flex-wrap gap-1">
                    {[
                      { label: 'DM2 (+)', text: 'Diabetes Mellitus tipo 2 en tratamiento' },
                      { label: 'HTA (+)', text: 'Hipertensión Arterial en tratamiento' },
                      { label: 'Cirugías (+)', text: 'Quirúrgicos previos documentados' },
                      { label: 'Niega Alergias', text: 'Alergias medicamentosas negadas' },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => appendToField('antecedentesPersonalesPatologicos', chip.text)}
                        className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] hover:bg-slate-200 border border-slate-300/50"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Alergias Destacadas */}
            <div className="mt-4 p-3 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold uppercase text-red-800 dark:text-red-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  Alergias Conocidas (Medicamentosas / Alimentos / Otras)
                </label>
                {!fieldsLocked && (
                  <button
                    type="button"
                    onClick={() => updateField('alergias', 'Negadas')}
                    className="text-[10.5px] font-bold text-red-700 dark:text-red-400 hover:underline"
                  >
                    [Alergias Negadas]
                  </button>
                )}
              </div>
              <input
                type="text"
                value={nota.alergias || ''}
                onChange={(e) => updateField('alergias', e.target.value)}
                readOnly={fieldsLocked}
                className={`w-full px-3 py-1.5 border rounded-lg text-sm font-semibold text-red-900 dark:text-red-200 bg-white dark:bg-slate-900 border-red-300 dark:border-red-800`}
                placeholder="Ej. Penicilina, AINEs, Sulfas, Mariscos (o 'Negadas')"
              />
            </div>

            {/* SECCIÓN AGO: Condicional por Sexo Femenino */}
            {isFemenino && (
              <div className="mt-4 p-3.5 rounded-lg bg-pink-50/60 dark:bg-pink-950/30 border border-pink-200 dark:border-pink-900/40">
                <h4 className="text-xs font-bold uppercase text-pink-800 dark:text-pink-300 mb-2">
                  🌸 Antecedentes Gineco-Obstétricos (AGO)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className={`block text-[11px] font-bold uppercase mb-1 ${theme.text}`}>
                      Fórmula Obstétrica (Gesta, Para, Cesárea, Aborto, FUM, MPF)
                    </label>
                    <textarea
                      value={nota.antecedentesGinecoObstetricos || ''}
                      onChange={(e) => updateField('antecedentesGinecoObstetricos', e.target.value)}
                      readOnly={fieldsLocked}
                      rows={2}
                      className={`w-full px-3 py-1.5 border rounded-lg text-sm ${theme.input}`}
                      placeholder="Ej. G:2 P:1 C:1 A:0, FUM: 12/07/2026, Menarca: 12 años, MPF: DIU T de Cobre"
                    />
                  </div>
                  {!fieldsLocked && (
                    <div className="flex flex-col justify-center">
                      <span className={`text-[10px] font-bold uppercase mb-1 ${theme.muted}`}>Accesos rápidos:</span>
                      <div className="flex flex-wrap gap-1">
                        {['G:0 P:0 C:0 A:0 (Nuligesta)', 'FUM Regular', 'Papanicolau al día', 'Mastografía normal'].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => appendToField('antecedentesGinecoObstetricos', chip)}
                            className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 text-pink-700 dark:text-pink-300 text-[10.5px] border border-pink-300/70"
                          >
                            + {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* SECCIÓN 3: PEDIATRÍA Y RECIÉN NACIDO (Si modalidad ped / rn activa) */}
          {(modalidad === 'pediatrico' || modalidad === 'rn') && (
            <div id="sec-pediatria" className="p-4 rounded-xl border border-teal-300/80 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/20">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300 flex items-center gap-2 mb-3">
                <Baby className="w-4 h-4" />
                Módulo Clínico Pediátrico / Perinatal / Recién Nacido
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className={`block font-bold uppercase mb-1 ${theme.text}`}>Tutor Responsable / Parentesco</label>
                  <input
                    type="text"
                    value={nota.pediatrico?.tutorNombre || ''}
                    onChange={(e) =>
                      setNota((p) => ({
                        ...p,
                        pediatrico: { ...(p.pediatrico || {}), tutorNombre: e.target.value },
                      }))
                    }
                    readOnly={fieldsLocked}
                    className={`w-full px-3 py-1.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder="Ej. María López (Madre) - Tel: 686-..."
                  />
                </div>

                <div>
                  <label className={`block font-bold uppercase mb-1 ${theme.text}`}>Semanas Gestación / Tipo Parto</label>
                  <input
                    type="text"
                    value={nota.pediatrico?.semanasGestacion || ''}
                    onChange={(e) =>
                      setNota((p) => ({
                        ...p,
                        pediatrico: { ...(p.pediatrico || {}), semanasGestacion: e.target.value },
                      }))
                    }
                    readOnly={fieldsLocked}
                    className={`w-full px-3 py-1.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder="Ej. 39 SDG, Parto Eutócico / Cesárea"
                  />
                </div>

                <div>
                  <label className={`block font-bold uppercase mb-1 ${theme.text}`}>APGAR / Silverman / Peso Nacer</label>
                  <input
                    type="text"
                    value={nota.pediatrico?.apgar || ''}
                    onChange={(e) =>
                      setNota((p) => ({
                        ...p,
                        pediatrico: { ...(p.pediatrico || {}), apgar: e.target.value },
                      }))
                    }
                    readOnly={fieldsLocked}
                    className={`w-full px-3 py-1.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder="Ej. APGAR 8/9, Silverman 0, Peso: 3,250g"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className={`block font-bold uppercase mb-1 ${theme.text}`}>Alimentación, Vacunas y Desarrollo Psicomotor</label>
                  <input
                    type="text"
                    value={nota.pediatrico?.desarrolloPsicomotor || ''}
                    onChange={(e) =>
                      setNota((p) => ({
                        ...p,
                        pediatrico: { ...(p.pediatrico || {}), desarrolloPsicomotor: e.target.value },
                      }))
                    }
                    readOnly={fieldsLocked}
                    className={`w-full px-3 py-1.5 border rounded-lg text-sm ${theme.input}`}
                    placeholder="Ej. Seno materno exclusivo, esquema nacional de vacunación al corriente según edad..."
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECCIÓN 4: EXPLORACIÓN FÍSICA Y SOMATOMETRÍA / IMC */}
          <div id="sec-exploracion" className={`p-4 rounded-xl border ${theme.border} ${theme.panel}`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-mdc-blue dark:text-mdc-teal flex items-center gap-2 mb-3">
              <span className="w-5 h-5 rounded-full bg-mdc-blue/10 text-mdc-blue dark:text-mdc-teal flex items-center justify-center text-[11px]">3</span>
              Exploración Física & Somatometría
            </h3>

            {/* Barra de Somatometría con IMC en Vivo */}
            <div className={`p-3 rounded-lg border mb-4 bg-slate-50/70 dark:bg-slate-800/40 ${theme.border}`}>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 items-center">
                <div>
                  <label className={`block text-[10px] font-bold uppercase ${theme.muted}`}>Peso (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={nota.somatometria?.peso || ''}
                    onChange={(e) => handleSomatometriaChange('peso', e.target.value)}
                    readOnly={fieldsLocked}
                    className={`w-full px-2 py-1 border rounded text-sm font-bold ${theme.input}`}
                    placeholder="70.5"
                  />
                </div>

                <div>
                  <label className={`block text-[10px] font-bold uppercase ${theme.muted}`}>Talla (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={nota.somatometria?.talla || ''}
                    onChange={(e) => handleSomatometriaChange('talla', e.target.value)}
                    readOnly={fieldsLocked}
                    className={`w-full px-2 py-1 border rounded text-sm font-bold ${theme.input}`}
                    placeholder="170"
                  />
                </div>

                <div>
                  <label className={`block text-[10px] font-bold uppercase ${theme.muted}`}>Cintura / Abd (cm)</label>
                  <input
                    type="number"
                    value={nota.somatometria?.cintura || ''}
                    onChange={(e) => handleSomatometriaChange('cintura', e.target.value)}
                    readOnly={fieldsLocked}
                    className={`w-full px-2 py-1 border rounded text-sm ${theme.input}`}
                    placeholder="84"
                  />
                </div>

                <div className="col-span-2 flex flex-col justify-center">
                  <span className={`text-[10px] font-bold uppercase ${theme.muted}`}>Índice de Masa Corporal (IMC)</span>
                  {imcInfo ? (
                    <div className={`px-2.5 py-1 rounded-md border font-bold text-xs flex items-center justify-between gap-2 ${imcInfo.color}`}>
                      <span>IMC: {imcInfo.val} kg/m²</span>
                      <span className="text-[11px] font-normal">({imcInfo.cat})</span>
                    </div>
                  ) : (
                    <span className={`text-xs ${theme.muted}`}>Ingrese peso y talla para calcular IMC</span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                  Interrogatorio por Aparatos y Sistemas
                </label>
                <textarea
                  value={nota.interrogatorioAparatosSistemas}
                  onChange={(e) => updateField('interrogatorioAparatosSistemas', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={3}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Cardiovascular, respiratorio, digestivo, neurológico, músculo-esquelético..."
                />
              </div>

              <div>
                <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                  Exploración Física Segmentaria y General
                </label>
                <textarea
                  value={nota.exploracionFisica}
                  onChange={(e) => updateField('exploracionFisica', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={4}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Habitus exterior, cabeza/cuello, cardiopulmonar, abdomen, extremidades, estado neurológico..."
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 5: DIAGNÓSTICO, CIE-10 Y ESTUDIOS */}
          <div id="sec-cie10" className={`p-4 rounded-xl border ${theme.border} ${theme.panel}`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-mdc-blue dark:text-mdc-teal flex items-center gap-2 mb-3">
              <span className="w-5 h-5 rounded-full bg-mdc-blue/10 text-mdc-blue dark:text-mdc-teal flex items-center justify-center text-[11px]">4</span>
              Diagnósticos & Catálogo CIE-10
            </h3>

            <div className="space-y-3">
              <div>
                <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                  Diagnóstico(s) o Problema(s) Clínico(s)
                </label>
                <textarea
                  value={nota.diagnostico}
                  onChange={(e) => updateField('diagnostico', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={2}
                  className={`w-full px-3 py-2 border rounded-lg text-sm font-semibold ${theme.input}`}
                  placeholder="Describa el diagnóstico principal y secundarios..."
                />
              </div>

              <div className={`p-3 rounded-lg border bg-slate-50/60 dark:bg-slate-800/40 ${theme.border}`}>
                <Cie10Search
                  theme={theme}
                  readOnly={fieldsLocked}
                  codigoActual={nota.codigoCie10}
                  onSelect={handleCie10Select}
                />
                {nota.codigoCie10 && (
                  <p className={`text-[11px] mt-2 ${theme.muted}`}>
                    CIE-10 asignado:{' '}
                    <span className="font-mono font-bold text-mdc-blue dark:text-mdc-teal">
                      {nota.codigoCie10}
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                  Resultados de Estudios Auxiliares de Diagnóstico (Laboratorio / Imagen)
                </label>
                <textarea
                  value={nota.estudiosAuxiliares}
                  onChange={(e) => updateField('estudiosAuxiliares', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={2}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Reporte de biometría, química sanguínea, rayos X, TAC, ECG..."
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 6: PRONÓSTICO Y PLAN DE TRATAMIENTO */}
          <div id="sec-plan" className={`p-4 rounded-xl border ${theme.border} ${theme.panel}`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-mdc-blue dark:text-mdc-teal flex items-center gap-2 mb-3">
              <span className="w-5 h-5 rounded-full bg-mdc-blue/10 text-mdc-blue dark:text-mdc-teal flex items-center justify-center text-[11px]">5</span>
              Pronóstico & Plan Terapéutico
            </h3>

            <div className="space-y-4">
              {/* Pronóstico */}
              <div>
                <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                  Pronóstico Médico (Para la vida y para la función)
                </label>
                {!fieldsLocked && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      { label: 'Bueno', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' },
                      { label: 'Regular', color: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300' },
                      { label: 'Reservado a evolución', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' },
                      { label: 'Grave', color: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => updateField('pronostico', opt.label)}
                        className={`px-2.5 py-1 rounded text-xs font-bold border border-transparent transition ${opt.color} hover:opacity-90`}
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
                  readOnly={fieldsLocked}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Ej. Bueno para la vida y función / Reservado a evolución clínica"
                />
              </div>

              {/* Plan de Tratamiento */}
              <div>
                <label className={`block text-xs font-bold uppercase mb-1.5 ${theme.text}`}>
                  Plan de Manejo e Indicaciones Terapéuticas
                </label>
                <textarea
                  value={nota.tratamientoPlan}
                  onChange={(e) => updateField('tratamientoPlan', e.target.value)}
                  readOnly={fieldsLocked}
                  rows={4}
                  className={`w-full px-3.5 py-2.5 border rounded-xl text-sm ${theme.input}`}
                  placeholder="Tratamiento farmacológico, dosis, vía y frecuencia, reposo, signos de alarma y cita de control..."
                />
              </div>
            </div>
          </div>
        </div>
        </HisPanel>
      </div>

      {/* PANEL DERECHO: TELEMETRÍA, GAUGE DE AUDITORÍA Y HERRAMIENTAS DE DECISIÓN (4 Cols en Desktop) */}
      <div id="sec-auditoria" className="xl:col-span-4 space-y-4 xl:sticky xl:top-20">
        {/* Card de Auditoría NOM-004 */}
        <div
          className={`p-4 rounded-2xl border bg-gradient-to-r shadow-xs ${
            audit.score >= 90
              ? 'from-emerald-950/40 via-slate-900 to-slate-900 border-emerald-500/40 text-emerald-300'
              : audit.score >= 75
              ? 'from-blue-950/40 via-slate-900 to-slate-900 border-blue-500/40 text-blue-300'
              : 'from-amber-950/40 via-slate-900 to-slate-900 border-amber-500/40 text-amber-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <div className={`p-2 rounded-xl border ${
                audit.score >= 75 ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400' : 'bg-amber-500/20 border-amber-500/40 text-amber-400'
              }`}>
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-100">
                  Auditoría NOM-004
                </h4>
                <span className={`text-[10px] font-bold ${audit.aptoParaFirma ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {audit.aptoParaFirma ? '✓ Apto para firma legal' : '⚠️ Pendientes'}
                </span>
              </div>
            </div>
            <span className="text-lg font-black text-white font-mono">{audit.score}%</span>
          </div>

          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700 mb-3">
            <div
              className={`h-full transition-all duration-500 ${
                audit.score >= 90 ? 'bg-emerald-500' : audit.score >= 75 ? 'bg-blue-500' : 'bg-amber-500'
              }`}
              style={{ width: `${audit.score}%` }}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAuditDetails(!showAuditDetails)}
            className="w-full py-2 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition flex items-center justify-between min-h-[38px]"
          >
            <span>{showAuditDetails ? 'Ocultar Criterios' : 'Ver Criterios Normativos'}</span>
            <ChevronRight className={`w-4 h-4 transition-transform ${showAuditDetails ? 'rotate-90' : ''}`} />
          </button>

          {showAuditDetails && (
            <div className="mt-3 pt-3 border-t border-slate-800 text-xs space-y-1.5 animate-in fade-in">
              {audit.items.map((item) => (
                <div
                  key={item.id}
                  className={`p-2 rounded-lg border flex items-center justify-between text-[11px] ${
                    item.cumplido
                      ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                      : 'bg-rose-950/20 border-rose-800/40 text-rose-300 font-bold'
                  }`}
                >
                  <span>{item.label}</span>
                  <span>{item.cumplido ? '✓' : '✗'}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Card de Resumen de Somatometría & IMC */}
        <div className={`p-4 rounded-2xl border ${theme.panelAlt} ${theme.border} shadow-xs`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-mdc-blue" />
              Somatometría & Estado
            </span>
            {imcInfo && (
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-mdc-blue/10 text-mdc-blue dark:text-mdc-teal">
                {imcInfo.val} kg/m²
              </span>
            )}
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className={theme.muted}>Peso actual:</span>
              <span className="font-bold">{nota.somatometria?.peso ? `${nota.somatometria.peso} kg` : 'No registrado'}</span>
            </div>
            <div className="flex justify-between">
              <span className={theme.muted}>Talla:</span>
              <span className="font-bold">{nota.somatometria?.talla ? `${nota.somatometria.talla} cm` : 'No registrada'}</span>
            </div>
            <div className="flex justify-between">
              <span className={theme.muted}>Clasificación IMC:</span>
              <span className={`font-bold ${imcInfo ? imcInfo.color : ''}`}>
                {imcInfo ? imcInfo.cat : 'Pendiente'}
              </span>
            </div>
          </div>
        </div>

        {/* Card de Herramientas Rápidas de Decisión Clínica */}
        <div className={`p-4 rounded-2xl border ${theme.panelAlt} ${theme.border} space-y-2.5 shadow-xs`}>
          <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 block">
            Herramientas de Decisión
          </span>
          <button
            type="button"
            onClick={() => setShowCalculatorsModal(true)}
            className="w-full py-2.5 px-3 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-between transition shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Calculadoras Médicas</span>
            </div>
            <span className="text-[10px] text-slate-300">TFG, Alvarado, CURB-65</span>
          </button>
          <button
            type="button"
            onClick={() => setShowVademecumModal(true)}
            className="w-full py-2.5 px-3 min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center justify-between transition shadow-xs"
          >
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              <span>Vademécum Farmacológico</span>
            </div>
            <span className="text-[10px] text-teal-100">Fichas & Ajuste Renal</span>
          </button>
        </div>
      </div>
    </div>

    {/* Modal Interactivo de Resumen Clínico / Derechohabiencia (SOAP) */}
    <ResumenClinicoModal
      isOpen={showResumenModal}
      onClose={() => setShowResumenModal(false)}
      patient={patient}
      nota={nota}
      theme={theme}
      profile={profile}
    />

    {/* Modal de Calculadoras Médicas */}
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

    {/* Modal de Vademécum */}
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
