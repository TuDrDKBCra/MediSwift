import { ListFilter } from 'lucide-react';
import React, { useCallback, useMemo } from 'react';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { ClinicalTemplateDef } from '../../constants/clinicalTemplates';
import { displayFolio } from '../../utils/patientFolio';
import { LetterSheetCanvas } from './LetterSheetCanvas';
import { Cie10AutocompleteInput } from '../Cie10AutocompleteInput';
import {
  Check,
  ChevronLeft,
  FileText,
  FlaskConical,
  Activity,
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
    <div className="w-full max-w-5xl mx-auto space-y-3 p-1 sm:p-2">
      {/* Atajos de 1-click para estudios frecuentes (fuera de la hoja blanca de impresión) */}
      {isLab && !readOnly && (
        <div className="print:hidden p-3 rounded-xl bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200/80 dark:border-slate-700 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B2F64] dark:text-cyan-400">
            <ListFilter className="w-3.5 h-3.5" />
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
        <div className="print:hidden p-3 rounded-xl bg-blue-50/70 dark:bg-slate-800/80 border border-blue-200/80 dark:border-slate-700 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B2F64] dark:text-cyan-400">
            <ListFilter className="w-3.5 h-3.5" />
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

      {/* Documento clínico en hoja blanca oficial (LetterSheetCanvas + clases .as-doc) */}
      <LetterSheetCanvas
        id={`print-area-${template.id}`}
        docId={template.id}
        patientId={patient.id}
        enableInlineEdit={false}
        showMarginControls={true}
      >
        <div className="as-doc w-full bg-white text-slate-900 space-y-4">
          {/* Encabezado del documento en hoja blanca */}
          <div className="as-header pb-3 border-b-2 border-[#1F4E79] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#E8F0F7] text-[#1F4E79] flex items-center justify-center shrink-0">
                {isLab ? (
                  <FlaskConical className="w-5 h-5" />
                ) : isImaging ? (
                  <Activity className="w-5 h-5" />
                ) : (
                  <FileText className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 text-left">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#E8F0F7] text-[#0B2F64] border border-[#bcd]">
                    {template.category === 'solicitudes' ? 'Solicitud Médica' : 'Nota Clínica'}
                  </span>
                  <h2 className="!m-0 !text-base sm:!text-lg !font-bold !text-[#0B2F64] truncate">
                    {template.title}
                  </h2>
                </div>
                <p className="!m-0 !mt-0.5 text-xs text-slate-600 truncate">
                  {template.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Ficha sintética del paciente en la hoja blanca */}
          <div className="as-sec">FICHA DE IDENTIFICACIÓN DEL PACIENTE</div>
          <div className="as-grid as-g4 border-t-0 text-xs">
            <div className="as-field">
              <label>Paciente</label>
              <div className="as-val font-bold text-slate-900 truncate">
                {String(patient.nombreCompleto || (typeof patient.nombre === 'string' ? patient.nombre : 'Paciente'))}
              </div>
            </div>
            <div className="as-field">
              <label>Folio / Expediente</label>
              <div className="as-val font-mono font-bold text-slate-900">
                {displayFolio(patient)}
              </div>
            </div>
            <div className="as-field">
              <label>Edad / Sexo</label>
              <div className="as-val font-semibold text-slate-900">
                {patient.edad != null ? `${patient.edad} años` : '—'} · {String(patient.sexo || (patient as any).genero || '—')}
              </div>
            </div>
            <div className="as-field">
              <label>Tipo de estancia</label>
              <div className="as-val font-semibold text-slate-900">
                {patient.hospitalizado ? 'Hospitalizado' : 'Ambulatorio'} · {String(patient.camaLabel || patient.areaId || 'Sin cama')}
              </div>
            </div>
          </div>

          {/* Campos del formato dentro de la hoja blanca */}
          <div className="as-sec">CONTENIDO CLÍNICO DEL DOCUMENTO</div>
          <div className="space-y-3 pt-1">
            {template.fields.map((field) => {
              const val = resolvedValues[field.id] ?? field.defaultValue ?? '';
              const isMulti =
                Boolean(field.isMultiline) ||
                field.id.includes('estudios') ||
                field.id.includes('indicaciones') ||
                field.id.includes('resumen') ||
                field.id.includes('plan') ||
                field.id === 'evolucion_continua';

              if (field.id === 'titulo') return null;

              const fieldIdLow = field.id.toLowerCase();
              const isDxField = fieldIdLow.includes('diagnostico') || fieldIdLow === 'dx' || fieldIdLow.endsWith('_dx');

              return (
                <div key={field.id} className="space-y-1">
                  <label
                    htmlFor={`form-field-${field.id}`}
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#1a3a5c]"
                  >
                    {field.label}
                  </label>

                  {isDxField ? (
                    <Cie10AutocompleteInput
                      id={`form-field-${field.id}`}
                      name={field.id}
                      dataFieldId={field.id}
                      multiline={isMulti}
                      rows={field.id === 'evolucion_continua' ? 12 : 3}
                      value={val}
                      disabled={readOnly}
                      onChange={(nextVal) => onChange(field.id, nextVal)}
                      placeholder={`Escriba código o diagnóstico CIE-10...`}
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#1F4E79] focus:outline-none transition leading-relaxed"
                    />
                  ) : isMulti ? (
                    <textarea
                      id={`form-field-${field.id}`}
                      name={field.id}
                      data-field-id={field.id}
                      rows={field.id === 'evolucion_continua' ? 12 : field.id.includes('estudios') ? 5 : 3}
                      value={val}
                      disabled={readOnly}
                      onChange={(e) => onChange(field.id, e.target.value)}
                      placeholder={`Capture ${field.label.toLowerCase()}...`}
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#1F4E79] focus:outline-none transition leading-relaxed resize-y"
                    />
                  ) : field.id.toLowerCase().includes('prioridad') ? (
                    <select
                      id={`form-field-${field.id}`}
                      name={field.id}
                      data-field-id={field.id}
                      value={val || 'Ordinaria / Rutina'}
                      disabled={readOnly}
                      onChange={(e) => onChange(field.id, e.target.value)}
                      className="w-full p-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs sm:text-sm font-bold focus:ring-2 focus:ring-[#1F4E79] focus:outline-none transition"
                    >
                      <option value="Ordinaria / Rutina">Ordinaria / Rutina</option>
                      <option value="Urgente">Urgente</option>
                    </select>
                  ) : (
                    <input
                      id={`form-field-${field.id}`}
                      name={field.id}
                      data-field-id={field.id}
                      type="text"
                      value={val}
                      disabled={readOnly}
                      onChange={(e) => onChange(field.id, e.target.value)}
                      placeholder={`Capture ${field.label.toLowerCase()}...`}
                      className="w-full p-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#1F4E79] focus:outline-none transition"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </LetterSheetCanvas>

      {/* Barra única de pie de página (un control por acción, sin botones duplicados arriba/abajo) */}
      <div className="print:hidden p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <Clock className="w-4 h-4 text-[#0B2F64] dark:text-cyan-400 shrink-0" />
          <span>
            Modifique los campos necesarios y presione <strong>Guardar</strong> para registrar este formato en el expediente.
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Volver a HC</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={readOnly || isSaving}
            className="px-6 py-2 rounded-xl bg-[#0B2F64] hover:bg-blue-800 active:bg-blue-900 text-white text-sm font-bold shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4 text-cyan-300" />
            <span>{isSaving ? 'Guardando…' : `Guardar ${template.title}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
