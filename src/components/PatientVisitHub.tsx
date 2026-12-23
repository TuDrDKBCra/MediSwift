import { useState, useMemo } from 'react';
import type { Patient, Theme, SignosVitales } from '../types';
import type { UserProfile } from '../types/auth';
import type { ClinicalEvent } from '../types/clinical';
import {
  FileText,
  FlaskConical,
  Activity,
  Pill,
  Printer,
  Edit3,
  Plus,
  Clock,
  ClipboardList,
  AlertTriangle,
  Folder,
  Lock,
  Heart,
  X,
  Check,
  Shield,
  Trash2,
} from '../constants/icons';
import {
  hasHistoriaClinicaInicial,
  summarizeClinicalEventBody,
  mapEventToTemplateId,
  extractEventTemplateValues,
} from '../utils/clinicalEvents';
import {
  buildRequestSoftDeletePatch,
  isDeletableClinicalRequestEvent,
} from '../utils/clinicalDeleteRequest';
import { buildStudyPrefillFromPatient } from '../utils/studyPrefill';
import {
  documentLockState,
  formatGraceRemaining,
} from '../utils/documentLock';
import {
  printOfficialByEventType,
  printOfficialByTemplateId,
  printAcheSwiftHistoriaClinica,
} from '../utils/clinicalPrint';
import { parseNotaFromPatient } from '../types/nom004';
import { ALL_CLINICAL_TEMPLATES } from '../constants/clinicalTemplates';
import { allergyAlertText } from '../utils/patientAllergies';
import { FormatoEditorModal } from './clinical/FormatoEditorModal';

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

interface UnifiedDocumentRow {
  id: string;
  type: string;
  templateId?: string;
  title: string;
  createdAt: string;
  createdBy?: string;
  summary: string;
  colorClass: string;
  icon: typeof FileText;
  event?: ClinicalEvent;
  isInitialHc?: boolean;
  isDirectSolicitud?: boolean;
  isDraft?: boolean;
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

export function PatientVisitHub({
  patient,
  theme,
  readOnly: _readOnly = false,
  onOpenTab,
  onSave,
  profile,
}: Props) {
  const missingHc = !hasHistoriaClinicaInicial(patient);
  const { text: alergiasTexto, isAlert: tieneAlergias } = allergyAlertText(patient);

  // Estados para modales de creación/edición de formatos y signos
  const [isFormatModalOpen, setIsFormatModalOpen] = useState(false);
  const [selectedFormatId] = useState<string>('sol_lab');
  const [showVitalsModal, setShowVitalsModal] = useState(false);

  // Estado local para captura rápida de signos vitales
  const [vitalsDraft, setVitalsDraft] = useState<SignosVitales>(() => ({
    ta: patient.signosVitales?.ta || '',
    fc: patient.signosVitales?.fc || '',
    fr: patient.signosVitales?.fr || '',
    temp: patient.signosVitales?.temp || '',
    satO2: patient.signosVitales?.satO2 || '',
    glucosa: patient.signosVitales?.glucosa || '',
    peso: patient.signosVitales?.peso || '',
    talla: patient.signosVitales?.talla || '',
  }));

  const [showOtherFormatsPicker, setShowOtherFormatsPicker] = useState(false);
  const [softDeleteTarget, setSoftDeleteTarget] = useState<{
    title: string;
    event?: ClinicalEvent;
    directKind?: 'lab' | 'imaging';
  } | null>(null);
  const [softDeleteReason, setSoftDeleteReason] = useState<string>('Solicitud o registro cancelado por el médico');

  const handleConfirmSoftDelete = () => {
    if (!softDeleteTarget) return;
    const patch = buildRequestSoftDeletePatch({
      patient,
      profile,
      event: softDeleteTarget.event,
      directSolicitudKind: softDeleteTarget.directKind,
      motivo: softDeleteReason,
    });
    onSave(patch);
    setSoftDeleteTarget(null);
  };

  const handleSelectFormatForScreen = (formatId: string, initialValues?: Record<string, string>) => {
    setShowOtherFormatsPicker(false);
    if (initialValues) {
      try {
        localStorage.setItem(
          `mediswift_wip_formato_${patient.id}_${formatId}`,
          JSON.stringify(initialValues),
        );
      } catch {}
    }
    try {
      localStorage.setItem(`mediswift_active_format_${patient.id}`, formatId);
    } catch {}

    // 1. Navegar a la pantalla del expediente clínico
    onOpenTab('nota');

    // 2. Notificar a HistoriaClinicaSuite para reemplazar el documento activo de inmediato
    setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent('mediswift:open-format', {
          detail: {
            patientId: patient.id,
            formatId,
            initialValues,
          },
        }),
      );
    }, 50);
  };

  const handleOpenFormatModal = (formatId: string, initialValues?: Record<string, string>) => {
    handleSelectFormatForScreen(formatId, initialValues);
  };

  const handleSaveVitals = () => {
    onSave({
      id: patient.id,
      signosVitales: vitalsDraft,
    });
    setShowVitalsModal(false);
  };

  const hcNota = useMemo(
    () =>
      parseNotaFromPatient(
        patient.historiaClinicaNom004,
        typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
      ),
    [patient.historiaClinicaNom004, patient.notaMedica],
  );

  // Cálculos hemodinámicos y antropométricos (PAM, IMC, Índice de Choque)
  const { pam, imc, choque } = useMemo(() => {
    const sv = patient.signosVitales;
    if (!sv) return { pam: null, imc: null, choque: null };

    let pamVal: number | null = null;
    let choqueVal: number | null = null;
    let imcVal: number | null = null;

    if (sv.ta) {
      const parts = sv.ta.split(/[/|-]/).map((p) => parseFloat(p.trim())).filter((n) => !isNaN(n));
      if (parts.length >= 2) {
        const pas = parts[0];
        const pad = parts[1];
        pamVal = Math.round(pad + (pas - pad) / 3);

        const fc = parseFloat(sv.fc || '');
        if (!isNaN(fc) && pas > 0) {
          choqueVal = parseFloat((fc / pas).toFixed(2));
        }
      }
    }

    const peso = parseFloat(sv.peso || '');
    let talla = parseFloat(sv.talla || '');
    if (!isNaN(peso) && !isNaN(talla) && talla > 0 && peso > 0) {
      if (talla > 3) talla = talla / 100;
      imcVal = parseFloat((peso / (talla * talla)).toFixed(1));
    }

    return { pam: pamVal, imc: imcVal, choque: choqueVal };
  }, [patient.signosVitales]);

  const { modalPam, modalImc, modalChoque } = useMemo(() => {
    let pamVal: number | null = null;
    let choqueVal: number | null = null;
    let imcVal: number | null = null;

    if (vitalsDraft.ta) {
      const parts = vitalsDraft.ta.split(/[/|-]/).map((p) => parseFloat(p.trim())).filter((n) => !isNaN(n));
      if (parts.length >= 2) {
        const pas = parts[0];
        const pad = parts[1];
        pamVal = Math.round(pad + (pas - pad) / 3);

        const fc = parseFloat(vitalsDraft.fc || '');
        if (!isNaN(fc) && pas > 0) {
          choqueVal = parseFloat((fc / pas).toFixed(2));
        }
      }
    }

    const peso = parseFloat(vitalsDraft.peso || '');
    let talla = parseFloat(vitalsDraft.talla || '');
    if (!isNaN(peso) && !isNaN(talla) && talla > 0 && peso > 0) {
      if (talla > 3) talla = talla / 100;
      imcVal = parseFloat((peso / (talla * talla)).toFixed(1));
    }

    return { modalPam: pamVal, modalImc: imcVal, modalChoque: choqueVal };
  }, [vitalsDraft]);

  // Unificación de todos los documentos, solicitudes y notas en orden cronológico descendente
  const unifiedDocuments = useMemo<UnifiedDocumentRow[]>(() => {
    const rows: UnifiedDocumentRow[] = [];

    // 1. Eventos clínicos registrados
    const events = (patient.eventosClinicos || []).filter((e) => !e.deleted);
    for (const ev of events) {
      const tplId = mapEventToTemplateId(ev) || '';
      const summary = summarizeClinicalEventBody(ev);
      let colorClass = 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700';
      let icon = FileText;

      if (ev.type === 'solicitud_laboratorio' || tplId === 'sol_lab') {
        colorClass = 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800';
        icon = FlaskConical;
      } else if (ev.type === 'solicitud_radiologia' || tplId === 'sol_imagen') {
        colorClass = 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300 dark:border-sky-800';
        icon = Activity;
      } else if (ev.type === 'receta' || tplId === 'nota_receta') {
        colorClass = 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-300 dark:border-purple-800';
        icon = Pill;
      } else if (ev.type === 'nota_evolucion' || tplId === 'nota_evolucion') {
        colorClass = 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300 dark:border-blue-800';
        icon = FileText;
      } else if (ev.type === 'historia_clinica' || tplId === 'hc' || tplId === 'nota_hc') {
        colorClass = 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800';
        icon = ClipboardList;
      }

      rows.push({
        id: ev.id,
        type: ev.type,
        templateId: tplId,
        title: ev.title || 'Documento Clínico',
        createdAt: ev.createdAt,
        createdBy: ev.createdBy,
        summary: summary || 'Documento registrado en el expediente clínico.',
        colorClass,
        icon,
        event: ev,
      });
    }

    // 2. Historia Clínica inicial (si no está duplicada en los eventos clínicos)
    const hasHcInEvents = rows.some((r) => r.type === 'historia_clinica' || r.templateId === 'hc' || r.templateId === 'nota_hc');
    if (!hasHcInEvents && !missingHc) {
      const summaryHc = [
        hcNota.motivoConsulta ? `Motivo: ${hcNota.motivoConsulta}` : '',
        hcNota.diagnostico || patient.diagnostico ? `Dx: ${hcNota.diagnostico || patient.diagnostico}` : '',
        hcNota.tratamientoPlan ? `Plan: ${hcNota.tratamientoPlan}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      rows.push({
        id: 'initial-hc',
        type: 'historia_clinica',
        templateId: 'nota_hc',
        title: 'Historia Clínica Oficial',
        createdAt: patient.notaMedicaUpdatedAt || patient.fechaIngreso || new Date().toISOString(),
        summary: summaryHc || 'Historia clínica inicial registrada.',
        colorClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800',
        icon: ClipboardList,
        isInitialHc: true,
      });
    }

    // 3. Solicitud directa de Laboratorio (si existe en patient.solicitudes.lab y no está en eventos)
    const hasLabInEvents = rows.some((r) => r.type === 'solicitud_laboratorio' || r.templateId === 'sol_lab');
    if (!hasLabInEvents && patient.solicitudes?.lab) {
      rows.push({
        id: 'direct-sol-lab',
        type: 'solicitud_laboratorio',
        templateId: 'sol_lab',
        title: 'Solicitud de Laboratorio',
        createdAt: patient.fechaIngreso || new Date().toISOString(),
        summary: `Estudios: ${patient.solicitudes.lab}${patient.solicitudes.labNotas ? ` · Indicaciones: ${patient.solicitudes.labNotas}` : ''}`,
        colorClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
        icon: FlaskConical,
        isDirectSolicitud: true,
      });
    }

    // 4. Solicitud directa de Imagenología (si existe en patient.solicitudes.imaging y no está en eventos)
    const hasImgInEvents = rows.some((r) => r.type === 'solicitud_radiologia' || r.templateId === 'sol_imagen');
    if (!hasImgInEvents && patient.solicitudes?.imaging) {
      rows.push({
        id: 'direct-sol-imaging',
        type: 'solicitud_radiologia',
        templateId: 'sol_imagen',
        title: 'Solicitud de Imagenología',
        createdAt: patient.fechaIngreso || new Date().toISOString(),
        summary: `Estudios: ${patient.solicitudes.imaging}${patient.solicitudes.imagingNotas ? ` · Notas: ${patient.solicitudes.imagingNotas}` : ''}`,
        colorClass: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300 dark:border-sky-800',
        icon: Activity,
        isDirectSolicitud: true,
      });
    }

    // Ordenar de forma estrictamente cronológica descendente (lo más nuevo al principio)
    return rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [patient, missingHc, hcNota]);

  const handlePrintDocument = (row: UnifiedDocumentRow) => {
    if (row.isInitialHc) {
      printAcheSwiftHistoriaClinica(patient, hcNota, profile);
      return;
    }
    if (row.event) {
      printOfficialByEventType(patient, row.event.type, { profile, event: row.event });
      return;
    }
    if (row.templateId) {
      const vals: Record<string, string> = {};
      if (row.templateId === 'sol_lab' && patient.solicitudes?.lab) {
        vals.estudios = patient.solicitudes.lab;
        vals.indicacionesMuestra = patient.solicitudes.labNotas || '';
      } else if (row.templateId === 'sol_imagen' && patient.solicitudes?.imaging) {
        vals.estudios = patient.solicitudes.imaging;
        vals.indicacionesPreparacion = patient.solicitudes.imagingNotas || '';
      }
      printOfficialByTemplateId(patient, row.templateId, vals, { profile, nota: hcNota });
    }
  };

  const handleEditDocument = (row: UnifiedDocumentRow) => {
    if (row.isInitialHc) {
      onOpenTab('nota');
      return;
    }
    if (row.event) {
      const tplId = mapEventToTemplateId(row.event) || 'sol_lab';
      const vals = extractEventTemplateValues(row.event);
      handleSelectFormatForScreen(tplId, vals || undefined);
      return;
    }
    if (row.templateId) {
      handleSelectFormatForScreen(row.templateId);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Alerta de Historia Clínica Inicial Faltante */}
      {missingHc && (
        <div
          className="px-4 py-3 bg-amber-500 text-slate-950 text-sm font-semibold flex flex-wrap items-center justify-between gap-2 rounded-2xl shadow-sm animate-in fade-in motion-reduce:animate-none"
          role="alert"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" strokeWidth={2} />
            Falta la nota médica inicial (historia clínica). Debe completarse para el expediente.
          </span>
          <button
            type="button"
            onClick={() => onOpenTab('nota')}
            className="px-3 py-1.5 rounded-xl bg-slate-950 text-white text-xs font-bold hover:bg-slate-800 transition"
          >
            Llenar Historia Clínica
          </button>
        </div>
      )}

      {/* Encabezado del Paciente */}
      <div className={`p-4 md:p-5 rounded-3xl border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 ${theme.panel}`}>
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <h1 className={`text-xl md:text-2xl font-black ${theme.text} tracking-tight truncate`}>
            {patient.nombre || 'Paciente'}
          </h1>
          <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 dark:bg-blue-950/80 dark:text-blue-200 text-xs font-black uppercase border border-blue-300 dark:border-blue-800">
            {patient.estado || 'Ambulatorio'}
          </span>
          {patient.id && (
            <span className={`text-xs font-mono font-bold ${theme.muted}`}>
              Folio: {patient.id.slice(0, 8).toUpperCase()}
            </span>
          )}
        </div>

        {/* Botón para abrir el Expediente Completo */}
        <button
          type="button"
          onClick={() => onOpenTab('nota')}
          className="px-4 py-2.5 rounded-2xl bg-[#0B2F64] hover:bg-blue-800 active:bg-blue-900 text-white font-black text-xs shadow-md transition flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <FileText className="w-4 h-4 text-cyan-300" />
          <span>Expediente Completo</span>
        </button>
      </div>

      {/* Menú de Solicitudes y Formatos */}
      <div className={`p-4 md:p-5 rounded-3xl border shadow-sm ${theme.panelAlt}`}>
        <div className="mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0B2F64] dark:text-cyan-400 flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            Nueva Solicitud
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
          <button
            type="button"
            onClick={() =>
              handleOpenFormatModal('sol_lab', buildStudyPrefillFromPatient(patient, hcNota, 'sol_lab'))
            }
            className="group p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-500 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-1.5 shadow-xs hover:shadow-md transition-colors duration-150 cursor-pointer text-center min-h-[58px]"
          >
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 transition-colors">
              <FlaskConical className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold">Laboratorio</span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleOpenFormatModal('sol_imagen', buildStudyPrefillFromPatient(patient, hcNota, 'sol_imagen'))
            }
            className="group p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-500 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-1.5 shadow-xs hover:shadow-md transition-colors duration-150 cursor-pointer text-center min-h-[58px]"
          >
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-sky-50 dark:group-hover:bg-sky-950/60 flex items-center justify-center text-sky-600 dark:text-sky-400 transition-colors">
              <Activity className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold">Imagenología</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenFormatModal('nota_receta')}
            className="group p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-500 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-1.5 shadow-xs hover:shadow-md transition-colors duration-150 cursor-pointer text-center min-h-[58px]"
          >
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-cyan-50 dark:group-hover:bg-cyan-950/60 flex items-center justify-center text-cyan-600 dark:text-cyan-300 transition-colors">
              <Pill className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold">Receta Médica</span>
          </button>

          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem(`mediswift_split_insurance_${patient.id}`, 'true');
              } catch {}
              onOpenTab('nota');
              setTimeout(() => {
                window.dispatchEvent(
                  new CustomEvent('mediswift:open-split-insurance', {
                    detail: { patientId: patient.id },
                  }),
                );
              }, 60);
            }}
            className="group p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-500 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-1.5 shadow-xs hover:shadow-md transition-colors duration-150 cursor-pointer text-center min-h-[58px]"
            title="Abrir visor en vivo del Informe Médico de Aseguradora"
          >
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-50 dark:group-hover:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400 transition-colors">
              <Shield className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold">Informe Médico</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenFormatModal('nota_evolucion')}
            className="group p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-500 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-1.5 shadow-xs hover:shadow-md transition-colors duration-150 cursor-pointer text-center min-h-[58px]"
          >
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 transition-colors">
              <FileText className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold">Nota Evolución</span>
          </button>

          <button
            type="button"
            onClick={() => setShowOtherFormatsPicker(true)}
            className="group p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-500 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-1.5 shadow-xs hover:shadow-md transition-colors duration-150 cursor-pointer text-center min-h-[58px]"
          >
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-slate-200 dark:group-hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors">
              <Folder className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold">Otros Formatos</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setVitalsDraft({
                ta: patient.signosVitales?.ta || '',
                fc: patient.signosVitales?.fc || '',
                fr: patient.signosVitales?.fr || '',
                temp: patient.signosVitales?.temp || '',
                satO2: patient.signosVitales?.satO2 || '',
                glucosa: patient.signosVitales?.glucosa || '',
                peso: patient.signosVitales?.peso || '',
                talla: patient.signosVitales?.talla || '',
              });
              setShowVitalsModal(true);
            }}
            className="p-3 rounded-[2px] bg-[var(--ms-primary)] hover:opacity-90 text-[var(--ms-on-primary,#ffffff)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark,#0D1F1B)] flex flex-col items-center justify-center gap-1.5 shadow-sm transition-opacity duration-150 cursor-pointer text-center min-h-[58px]"
          >
            <Heart className="w-5 h-5" aria-hidden="true" />
            <span className="text-xs font-bold">Signos Vitales</span>
          </button>
        </div>
      </div>

      {/* Tarjetas Compactas: Signos Vitales, Alergias y Ubicación */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Tarjeta 1: Signos Vitales */}
        <div className={`p-4 rounded-2xl border ${theme.panelAlt} flex flex-col justify-between gap-3 shadow-xs`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
              <Activity className="w-4 h-4" />
              Signos Vitales Actuales
            </span>
            <button
              type="button"
              onClick={() => {
                setVitalsDraft({
                  ta: patient.signosVitales?.ta || '',
                  fc: patient.signosVitales?.fc || '',
                  fr: patient.signosVitales?.fr || '',
                  temp: patient.signosVitales?.temp || '',
                  satO2: patient.signosVitales?.satO2 || '',
                  glucosa: patient.signosVitales?.glucosa || '',
                  peso: patient.signosVitales?.peso || '',
                  talla: patient.signosVitales?.talla || '',
                });
                setShowVitalsModal(true);
              }}
              className="text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer flex items-center gap-1"
            >
              <Edit3 className="w-3 h-3" /> Registrar
            </button>
          </div>
          {patient.signosVitales ? (
            <div className={`text-xs font-bold tabular-nums ${theme.text} grid grid-cols-3 gap-2`}>
              <div className="p-1.5 rounded-lg bg-white/60 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center">
                <span className={`block text-[10px] ${theme.muted}`}>T/A</span>
                <span>{patient.signosVitales.ta || '--'}</span>
              </div>
              <div className="p-1.5 rounded-lg bg-white/60 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center">
                <span className={`block text-[10px] ${theme.muted}`}>FC</span>
                <span>{patient.signosVitales.fc || '--'} bpm</span>
              </div>
              <div className="p-1.5 rounded-lg bg-white/60 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center">
                <span className={`block text-[10px] ${theme.muted}`}>FR</span>
                <span>{patient.signosVitales.fr || '--'} rpm</span>
              </div>
              <div className="p-1.5 rounded-lg bg-white/60 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center">
                <span className={`block text-[10px] ${theme.muted}`}>Temp</span>
                <span>{patient.signosVitales.temp ? `${patient.signosVitales.temp} °C` : '--'}</span>
              </div>
              <div className="p-1.5 rounded-lg bg-white/60 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center">
                <span className={`block text-[10px] ${theme.muted}`}>SpO2</span>
                <span>{patient.signosVitales.satO2 ? `${patient.signosVitales.satO2} %` : '--'}</span>
              </div>
              <div className="p-1.5 rounded-lg bg-white/60 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center">
                <span className={`block text-[10px] ${theme.muted}`}>Glucosa</span>
                <span>{patient.signosVitales.glucosa ? `${patient.signosVitales.glucosa} mg` : '--'}</span>
              </div>
              <div className="p-1.5 rounded-lg bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200/60 dark:border-teal-800/60 text-center">
                <span className={`block text-[10px] ${theme.muted}`}>PAM</span>
                <span className="text-teal-700 dark:text-teal-300 font-black">{pam ? `${pam} mmHg` : '--'}</span>
              </div>
              <div className="p-1.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/60 text-center">
                <span className={`block text-[10px] ${theme.muted}`}>IMC</span>
                <span className="text-blue-700 dark:text-blue-300 font-black">{imc ? `${imc} kg/m²` : '--'}</span>
              </div>
              <div className="p-1.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/60 text-center">
                <span className={`block text-[10px] ${theme.muted}`}>Índice Choque</span>
                <span className={`font-black ${choque && choque > 0.9 ? 'text-red-600 dark:text-red-400' : 'text-amber-700 dark:text-amber-300'}`}>{choque ? choque : '--'}</span>
              </div>
            </div>
          ) : (
            <div className={`text-xs italic ${theme.muted}`}>Sin signos vitales registrados aún.</div>
          )}
        </div>

        {/* Tarjeta 2: Alergias */}
        <div className={`p-4 rounded-2xl border ${tieneAlergias ? 'bg-red-50/80 border-red-200 dark:bg-red-950/20 dark:border-red-800/50' : theme.panelAlt} flex flex-col justify-between gap-3 shadow-xs`}>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${tieneAlergias ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
              <AlertTriangle className="w-4 h-4" />
              Alergias y Contraindicaciones
            </span>
          </div>
          <p className={`text-sm font-bold ${tieneAlergias ? 'text-red-800 dark:text-red-200' : theme.text} break-words`}>
            {tieneAlergias ? alergiasTexto : 'Sin alergias conocidas'}
          </p>
          <span className={`text-[11px] ${theme.muted}`}>
            {tieneAlergias ? 'Precaución extrema al prescribir medicamentos.' : 'Expediente verificado.'}
          </span>
        </div>

        {/* Tarjeta 3: Ubicación y Estado */}
        <div className={`p-4 rounded-2xl border ${theme.panelAlt} flex flex-col justify-between gap-3 shadow-xs`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0B2F64] dark:text-cyan-400 flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4" />
              Ubicación y Estado Clínico
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 font-bold">
              ID: {patient.id.slice(0, 8)}
            </span>
          </div>
          <div className="space-y-1">
            <div className={`text-base font-black ${theme.text}`}>
              {patient.camaLabel || patient.areaId ? `Cama: ${patient.camaLabel || patient.areaId}` : 'Sin cama asignada'}
            </div>
            <div className={`text-xs font-semibold ${theme.muted}`}>
              Modalidad: {patient.hospitalizado ? 'Hospitalizado' : 'Ambulatorio'} · Estado: {patient.estado}
            </div>
          </div>
          <div className={`text-[11px] ${theme.muted}`}>
            Ingreso: {formatDateTimeShort(patient.fechaIngreso)}
          </div>
        </div>
      </div>

      {/* Tabla de Solicitudes y Notas */}
      <div className={`rounded-3xl border shadow-sm overflow-hidden ${theme.panel}`}>
        <div className="p-4 sm:px-6 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h2 className={`text-sm font-black ${theme.text} flex items-center gap-2`}>
            <Clock className="w-4 h-4 text-[#0B2F64] dark:text-cyan-400" />
            Solicitudes y Notas
          </h2>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#0B2F64]/10 dark:bg-white/10 text-[#0B2F64] dark:text-cyan-300">
            {unifiedDocuments.length} documento{unifiedDocuments.length === 1 ? '' : 's'}
          </span>
        </div>

        {unifiedDocuments.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className={`text-sm font-bold ${theme.muted}`}>
              Sin solicitudes o notas registradas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 font-black">
                  <th scope="col" className="py-3 px-4 w-[180px]">
                    Fecha y Hora
                  </th>
                  <th scope="col" className="py-3 px-4 w-[210px]">
                    Documento
                  </th>
                  <th scope="col" className="py-3 px-4">
                    Detalle
                  </th>
                  <th scope="col" className="py-3 px-4 w-[190px] text-right">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {unifiedDocuments.map((row) => {
                  const BadgeIcon = row.icon;
                  const isLocked = row.event ? documentLockState(row.event.createdAt) === 'locked' : false;

                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* 1. Fecha y Hora */}
                      <td className="py-3 px-4 align-top">
                        <div className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatDateTimeShort(row.createdAt)}
                        </div>
                        {row.event ? (
                          <div className="text-[10px] mt-0.5 font-bold">
                            {isLocked ? (
                              <span className="text-slate-400 flex items-center gap-0.5">
                                <Lock className="w-2.5 h-2.5" /> Firmado
                              </span>
                            ) : (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                {formatGraceRemaining(row.event.createdAt)}
                              </span>
                            )}
                          </div>
                        ) : null}
                        {row.createdBy && (
                          <div className={`text-[10px] truncate max-w-[150px] ${theme.muted}`}>
                            {row.createdBy}
                          </div>
                        )}
                      </td>

                      {/* 2. Tipo de Documento */}
                      <td className="py-3 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-black uppercase border ${row.colorClass}`}
                        >
                          <BadgeIcon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{row.title}</span>
                        </span>
                      </td>

                      {/* 3. Resumen de Contenido */}
                      <td className="py-3 px-4 align-top">
                        <p className={`font-medium line-clamp-3 leading-relaxed ${theme.text}`}>
                          {row.summary}
                        </p>
                      </td>

                      {/* 4. Acciones */}
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => handlePrintDocument(row)}
                            className="px-2.5 py-1.5 rounded-xl bg-[#0B2F64] hover:bg-blue-900 text-white font-bold text-xs flex items-center gap-1 shadow-xs transition active:scale-95 cursor-pointer"
                            title="Imprimir formato"
                          >
                            <Printer className="w-3.5 h-3.5 text-cyan-300" />
                            <span>Ver / Imprimir</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEditDocument(row)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1 shadow-xs transition active:scale-95 cursor-pointer"
                            title="Abrir formato para editar"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>

                          {(row.isDirectSolicitud ||
                            isDeletableClinicalRequestEvent(row.event) ||
                            (row.event && !row.event.deleted && !isLocked)) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSoftDeleteReason('Solicitud o documento cancelado por el médico');
                                if (row.isDirectSolicitud) {
                                  setSoftDeleteTarget({
                                    title: row.title,
                                    directKind: row.templateId === 'sol_lab' ? 'lab' : 'imaging',
                                  });
                                } else if (row.event) {
                                  setSoftDeleteTarget({
                                    title: row.title,
                                    event: row.event,
                                  });
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 font-bold text-xs flex items-center gap-1 shadow-xs transition active:scale-95 cursor-pointer"
                              title="Eliminar solicitud o documento creado"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Eliminar</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Editor de Formatos Clínicos Oficiales */}
      <FormatoEditorModal
        isOpen={isFormatModalOpen}
        onClose={() => setIsFormatModalOpen(false)}
        patient={patient}
        profile={profile}
        nota={hcNota}
        theme={theme}
        initialFormatId={selectedFormatId}
        onSavePatient={(patch) => {
          onSave(patch);
          setIsFormatModalOpen(false);
        }}
      />

      {/* Modal Selector de Formatos de Solicitud (Picker Limpio) */}
      {showOtherFormatsPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Folder className="w-5 h-5 text-[#0B2F64] dark:text-cyan-400" />
                <h3 className={`font-black text-base ${theme.text}`}>Seleccione el Formato Clínico</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOtherFormatsPicker(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2F64] dark:text-cyan-400 block mb-2">
                  Solicitudes y Órdenes Diagnósticas
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'solicitudes').map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectFormatForScreen(tpl.id)}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-slate-800 hover:border-blue-300 dark:hover:border-cyan-600 transition text-left cursor-pointer flex flex-col gap-1"
                    >
                      <span className="text-xs font-black text-slate-900 dark:text-white">{tpl.title}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{tpl.subtitle}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#0B2F64] dark:text-cyan-400 block mb-2">
                  Notas Clínicas Oficiales
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === 'notas').map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectFormatForScreen(tpl.id)}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-slate-800 hover:border-blue-300 dark:hover:border-cyan-600 transition text-left cursor-pointer flex flex-col gap-1"
                    >
                      <span className="text-xs font-black text-slate-900 dark:text-white">{tpl.title}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{tpl.subtitle}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowOtherFormatsPicker(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Rápido de Captura de Signos Vitales */}
      {showVitalsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5 text-teal-600" />
                <h3 className={`font-black text-base ${theme.text}`}>Signos Vitales</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVitalsModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>T/A (Tensión Arterial)</label>
                <input
                  type="text"
                  placeholder=""
                  value={vitalsDraft.ta || ''}
                  onChange={(e) => setVitalsDraft({ ...vitalsDraft, ta: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>FC (Frecuencia Cardíaca)</label>
                <input
                  type="text"
                  placeholder=""
                  value={vitalsDraft.fc || ''}
                  onChange={(e) => setVitalsDraft({ ...vitalsDraft, fc: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>FR (Frecuencia Respiratoria)</label>
                <input
                  type="text"
                  placeholder=""
                  value={vitalsDraft.fr || ''}
                  onChange={(e) => setVitalsDraft({ ...vitalsDraft, fr: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>Temperatura (°C)</label>
                <input
                  type="text"
                  placeholder=""
                  value={vitalsDraft.temp || ''}
                  onChange={(e) => setVitalsDraft({ ...vitalsDraft, temp: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>SpO2 (Sat. Oxígeno %)</label>
                <input
                  type="text"
                  placeholder=""
                  value={vitalsDraft.satO2 || ''}
                  onChange={(e) => setVitalsDraft({ ...vitalsDraft, satO2: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>Glucosa Capilar (mg/dL)</label>
                <input
                  type="text"
                  placeholder=""
                  value={vitalsDraft.glucosa || ''}
                  onChange={(e) => setVitalsDraft({ ...vitalsDraft, glucosa: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>Peso (kg)</label>
                <input
                  type="text"
                  placeholder=""
                  value={vitalsDraft.peso || ''}
                  onChange={(e) => setVitalsDraft({ ...vitalsDraft, peso: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>Talla (cm)</label>
                <input
                  type="text"
                  placeholder=""
                  value={vitalsDraft.talla || ''}
                  onChange={(e) => setVitalsDraft({ ...vitalsDraft, talla: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>
            </div>

            {/* Indicadores calculados automáticamente */}
            <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-center text-xs">
              <div>
                <span className="block text-[10px] text-slate-500 font-bold uppercase">PAM Calculada</span>
                <span className="font-black text-teal-700 dark:text-teal-300">{modalPam ? `${modalPam} mmHg` : '—'}</span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500 font-bold uppercase">IMC Calculado</span>
                <span className="font-black text-blue-700 dark:text-blue-300">{modalImc ? `${modalImc} kg/m²` : '—'}</span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500 font-bold uppercase">Índice Choque</span>
                <span className={`font-black ${modalChoque && modalChoque > 0.9 ? 'text-red-600' : 'text-slate-800 dark:text-slate-200'}`}>
                  {modalChoque ? modalChoque : '—'}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowVitalsModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={handleSaveVitals}
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-md flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Guardar</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
              Eliminar solicitud o documento creado
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              «{softDeleteTarget.title}» se eliminará de la lista activa y conservará el registro de auditoría en la bitácora del expediente.
            </p>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Motivo de eliminación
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
                Confirmar eliminación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
