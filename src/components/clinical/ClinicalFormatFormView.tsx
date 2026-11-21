import React, { useCallback, useMemo } from 'react';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { ClinicalTemplateDef } from '../../constants/clinicalTemplates';
import {
  Check,
  ChevronLeft,
  FileText,
  FlaskConical,
  Activity,
  Printer,
  Sparkles,
  User,
  Clock,
} from '../../constants/icons';

interface Props {
  template: ClinicalTemplateDef;
  values: Record<string, string>;
  patient: Patient;
  profile?: UserProfile | null;
  onChange: (fieldId: string, value: string) => void;
  onSave: () => void;
  onCancel?: () => void;
  readOnly?: boolean;
  isSaving?: boolean;
}

const COMMON_LAB_STUDIES = [
  'Biometría Hemática Completa',
  'Química Sanguínea (6 elementos)',
  'Examen General de Orina (EGO)',
  'Tiempos de Coagulación (TP, TTPA, INR)',
  'Electrólitos Séricos (Na, K, Cl)',
  'Pruebas de Función Hepática (PFH)',
  'Grupo Sanguíneo y Factor Rh',
  'Glucosa Sérica / Capilar',
  'Perfil Lipídico Completo',
  'Hemoglobina Glucosilada (HbA1c)',
];

const COMMON_IMAGING_STUDIES = [
  'Radiografía de Tórax PA y Lateral',
  'Radiografía de Abdomen simple (de pie y decúbito)',
  'Ultrasonido Abdominal Completo',
  'Ultrasonido Renal y Vías Urinarias',
  'Tomografía Axial Computarizada (TAC) de Cráneo simple',
  'Tomografía Axial Computarizada (TAC) Abdomino-pélvica',
  'Electrocardiograma (ECG) de 12 derivaciones',
  'Radiografía de Extremidad afectada',
];

export function ClinicalFormatFormView({
  template,
  values,
  patient,
  profile: _profile,
  onChange,
  onSave,
  onCancel,
  readOnly = false,
  isSaving = false,
}: Props) {
  const isLab = template.id === 'sol_lab';
  const isImaging = template.id === 'sol_imagen';

  const resolvedValues = useMemo(() => {
    if (template.id === 'nota_evolucion' && !values['evolucion_continua']) {
      const parts: string[] = [];
      if (values['subjetivo'] || values['ne_evolucion']) {
        parts.push(`1. EVOLUCIÓN Y CUADRO CLÍNICO:\n${values['subjetivo'] || values['ne_evolucion']}`);
      }
      if (values['objetivo'] || values['ne_labs']) {
        parts.push(`2. EXPLORACIÓN FÍSICA Y ESTUDIOS:\n${values['objetivo'] || values['ne_labs']}`);
      }
      if (values['analisis'] || values['ne_dx']) {
        parts.push(`3. DIAGNÓSTICO(S):\n${values['analisis'] || values['ne_dx']}`);
      }
      if (values['plan'] || values['ne_tratamiento']) {
        parts.push(`4. TRATAMIENTO E INDICACIONES:\n${values['plan'] || values['ne_tratamiento']}`);
      }
      if (values['pronostico'] || values['ne_pronostico']) {
        parts.push(`5. PRONÓSTICO:\n${values['pronostico'] || values['ne_pronostico']}`);
      }
      if (parts.length > 0) {
        return { ...values, evolucion_continua: parts.join('\n\n') };
      }
    }
    return values;
  }, [template.id, values]);

  const appendStudy = useCallback(
    (fieldId: string, study: string) => {
      const current = (values[fieldId] || '').trim();
      if (current.toLowerCase().includes(study.toLowerCase())) return;
      const next = current ? `${current}\n• ${study}` : `• ${study}`;
      onChange(fieldId, next);
    },
    [values, onChange],
  );

  return (
    <div className="w-full max-w-5xl mx-auto space-y-4 p-2 sm:p-4">
      {/* Barra superior de encabezado y acciones del formato activo */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0B2F64]/10 dark:bg-cyan-500/10 text-[#0B2F64] dark:text-cyan-400 flex items-center justify-center shrink-0">
            {isLab ? (
              <FlaskConical className="w-5 h-5" />
            ) : isImaging ? (
              <Activity className="w-5 h-5" />
            ) : (
              <FileText className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-100 text-[#0B2F64] dark:bg-blue-950 dark:text-cyan-300 border border-blue-200 dark:border-blue-800">
                {template.category === 'solicitudes' ? 'Solicitud Médica' : 'Nota Clínica'}
              </span>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {template.title}
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {template.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer min-h-[38px]"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Volver a HC</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={readOnly || isSaving}
            className="px-5 py-2 rounded-xl bg-[#0B2F64] hover:bg-blue-800 active:bg-blue-900 text-white text-xs font-black shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50 min-h-[38px]"
            title="Guardar solicitud y mostrar vista de impresión oficial"
          >
            <Check className="w-4 h-4 text-cyan-300" />
            <span>{isSaving ? 'Guardando…' : 'Guardar y Emitir'}</span>
          </button>
        </div>
      </div>

      {/* Ficha sintética del paciente para contexto clínico inmediato */}
      <div className="p-3 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Paciente
            </span>
            <span className="font-black text-slate-900 dark:text-white truncate block">
              {String(patient.nombreCompleto || (typeof patient.nombre === 'string' ? patient.nombre : 'Paciente'))}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Folio / Exp.
            </span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              {String(patient.id || '').slice(0, 8).toUpperCase()}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Edad / Sexo
            </span>
            <span className="font-bold text-slate-900 dark:text-white">
              {patient.edad ? `${patient.edad} años` : '—'} · {String(patient.sexo || patient.genero || '—')}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Modalidad
            </span>
            <span className="font-bold text-slate-900 dark:text-white">
              {patient.hospitalizado ? 'Hospitalizado' : 'Ambulatorio'} · {String(patient.camaLabel || patient.areaId || 'Sin cama')}
            </span>
          </div>
        </div>
      </div>

      {/* Atajos de 1-click para estudios frecuentes (Laboratorio / Imagenología) */}
      {isLab && !readOnly && (
        <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200/80 dark:border-slate-700 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B2F64] dark:text-cyan-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Estudios frecuentes de Laboratorio Clínico:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_LAB_STUDIES.map((study) => (
              <button
                key={study}
                type="button"
                onClick={() => appendStudy('estudios', study)}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700/80 hover:bg-blue-100 dark:hover:bg-slate-600 text-[11px] font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 shadow-2xs transition cursor-pointer"
              >
                + {study}
              </button>
            ))}
          </div>
        </div>
      )}

      {isImaging && !readOnly && (
        <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200/80 dark:border-slate-700 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B2F64] dark:text-cyan-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Estudios frecuentes de Imagenología y Rayos X:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_IMAGING_STUDIES.map((study) => (
              <button
                key={study}
                type="button"
                onClick={() => appendStudy('estudios', study)}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700/80 hover:bg-blue-100 dark:hover:bg-slate-600 text-[11px] font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 shadow-2xs transition cursor-pointer"
              >
                + {study}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Formulario limpio de captura en pantalla */}
      <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        {template.fields.map((field) => {
          const val = resolvedValues[field.id] ?? field.defaultValue ?? '';
          const isMulti = Boolean(field.isMultiline) || field.id.includes('estudios') || field.id.includes('indicaciones') || field.id.includes('resumen') || field.id.includes('plan') || field.id === 'evolucion_continua';

          // Ocultar campo redundante de título si no es necesario en pantalla
          if (field.id === 'titulo') return null;

          return (
            <div key={field.id} className="space-y-1.5">
              <label
                htmlFor={`form-field-${field.id}`}
                className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300"
              >
                {field.label}
              </label>

              {isMulti ? (
                <textarea
                  id={`form-field-${field.id}`}
                  rows={field.id === 'evolucion_continua' ? 12 : field.id.includes('estudios') ? 5 : 3}
                  value={val}
                  disabled={readOnly}
                  onChange={(e) => onChange(field.id, e.target.value)}
                  placeholder={`Capture ${field.label.toLowerCase()}...`}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#0B2F64] dark:focus:ring-cyan-500 focus:outline-none transition leading-relaxed resize-y"
                />
              ) : field.id.toLowerCase().includes('prioridad') ? (
                <select
                  id={`form-field-${field.id}`}
                  value={val || 'Ordinaria / Rutina'}
                  disabled={readOnly}
                  onChange={(e) => onChange(field.id, e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm font-bold focus:ring-2 focus:ring-[#0B2F64] dark:focus:ring-cyan-500 focus:outline-none transition"
                >
                  <option value="Ordinaria / Rutina">Ordinaria / Rutina</option>
                  <option value="Urgente">Urgente</option>
                </select>
              ) : (
                <input
                  id={`form-field-${field.id}`}
                  type="text"
                  value={val}
                  disabled={readOnly}
                  onChange={(e) => onChange(field.id, e.target.value)}
                  placeholder={`Capture ${field.label.toLowerCase()}...`}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#0B2F64] dark:focus:ring-cyan-500 focus:outline-none transition"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Barra de pie de página para guardar con botón de impresión */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Clock className="w-4 h-4 text-[#0B2F64] dark:text-cyan-400" />
          <span>Al presionar <strong>Guardar y Emitir</strong>, el formato se asienta en el expediente y se despliega la vista oficial de impresión con temporizador de edición.</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Volver a HC</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={readOnly || isSaving}
            className="px-6 py-2.5 rounded-xl bg-[#0B2F64] hover:bg-blue-800 active:bg-blue-900 text-white text-sm font-black shadow-lg transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4 text-cyan-300" />
            <span>{isSaving ? 'Guardando…' : 'Guardar y Emitir'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
