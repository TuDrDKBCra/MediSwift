import { useState, useEffect, useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import {
  FileText,
  X,
  Edit3,
  Check,
  RotateCcw,
  FlaskConical,
  Activity,
  User,
  Eye,
} from '../../constants/icons';
import {
  printHojaIndicaciones,
  printNotaEvolucion,
  printNotaInterconsulta,
  printNotaValoracion,
  printNotaEgreso,
  printConsentimientoInformado,
  printHojaEnfermeria,
  printNotaQuirurgica,
  printRecetaMedica,
  printClinicalDocument,
  physicianFromProfile,
  escapeHtml,
} from '../../utils/print';

import {
  ALL_CLINICAL_TEMPLATES,
  type ClinicalTemplateDef,
} from '../../constants/clinicalTemplates';

export const FORMATOS_CATALOG: ClinicalTemplateDef[] = ALL_CLINICAL_TEMPLATES;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  profile?: UserProfile | null;
  nota?: NotaMedicaNom004;
  theme?: Theme;
  initialFormatId?: string;
}

export function FormatoEditorModal({
  isOpen,
  onClose,
  patient,
  profile,
  nota,
  initialFormatId = 'sol_lab',
}: Props) {
  const [selectedFormatId, setSelectedFormatId] = useState<string>(initialFormatId);
  const [formatData, setFormatData] = useState<Record<string, Record<string, string>>>({});
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  const physician = physicianFromProfile(profile);

  // Inicializar o cargar plantillas guardadas en localStorage
  useEffect(() => {
    const loadedData: Record<string, Record<string, string>> = {};
    FORMATOS_CATALOG.forEach((f) => {
      try {
        const stored = localStorage.getItem(`mediswift_formato_custom_${f.id}`);
        if (stored) {
          loadedData[f.id] = JSON.parse(stored);
        } else {
          loadedData[f.id] = { ...f.defaultFields };
        }
      } catch {
        loadedData[f.id] = { ...f.defaultFields };
      }
    });
    setFormatData(loadedData);
  }, []);

  const currentDef = useMemo(
    () => FORMATOS_CATALOG.find((f) => f.id === selectedFormatId) || FORMATOS_CATALOG[0],
    [selectedFormatId],
  );

  const currentValues = useMemo(
    () => formatData[currentDef.id] || currentDef.defaultFields,
    [formatData, currentDef],
  );

  const handleFieldChange = (key: string, value: string) => {
    setFormatData((prev) => ({
      ...prev,
      [currentDef.id]: {
        ...(prev[currentDef.id] || currentDef.defaultFields),
        [key]: value,
      },
    }));
  };

  const handleSaveCustomTemplate = () => {
    try {
      localStorage.setItem(
        `mediswift_formato_custom_${currentDef.id}`,
        JSON.stringify(currentValues),
      );
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (e) {
      console.error('Error saving format template:', e);
    }
  };

  const handleResetDefault = () => {
    try {
      localStorage.removeItem(`mediswift_formato_custom_${currentDef.id}`);
      setFormatData((prev) => ({
        ...prev,
        [currentDef.id]: { ...currentDef.defaultFields },
      }));
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
    } catch (e) {
      console.error('Error resetting format template:', e);
    }
  };

  // Lanzar en ventana dedicada con toolbar interactivo y edición en vivo
  const handleOpenWindow = () => {
    const vals = currentValues;
    let contentHtml = '';

    switch (currentDef.id) {
      case 'sol_lab':
        contentHtml = `
          <div class="section">
            <div class="section-title">Estudios de Laboratorio Solicitados</div>
            <div class="notes" style="font-size:10pt;font-weight:600;min-height:80px;background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
              ${escapeHtml(vals.estudios || '').replace(/\n/g, '<br />')}
            </div>
          </div>
          <div class="section">
            <div class="section-title">Diagnóstico e Indicaciones Clínicas</div>
            <div class="notes" style="font-size:9.5pt;background:#f8fafc;padding:10px;border:1px solid #cbd5e1;border-radius:6px;">
              <strong>Diagnóstico:</strong> ${escapeHtml(vals.diagnostico || '')}<br/>
              <strong>Muestra:</strong> ${escapeHtml(vals.indicacionesMuestra || '')}<br/>
              <strong>Prioridad:</strong> ${escapeHtml(vals.prioridad || '')}
            </div>
          </div>
        `;
        break;

      case 'sol_imagen':
        contentHtml = `
          <div class="section">
            <div class="section-title">Estudios de Imagenología Solicitados</div>
            <div class="notes" style="font-size:10pt;font-weight:600;min-height:80px;background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
              ${escapeHtml(vals.estudios || '').replace(/\n/g, '<br />')}
            </div>
          </div>
          <div class="section">
            <div class="section-title">Región Anatómica y Preparación</div>
            <div class="notes" style="font-size:9.5pt;background:#f8fafc;padding:10px;border:1px solid #cbd5e1;border-radius:6px;">
              <strong>Región:</strong> ${escapeHtml(vals.regionAnatomica || '')}<br/>
              <strong>Sospecha diagnóstica:</strong> ${escapeHtml(vals.diagnosticoPresuntivo || '')}<br/>
              <strong>Preparación:</strong> ${escapeHtml(vals.indicacionesPreparacion || '')}
            </div>
          </div>
        `;
        break;

      case 'sol_indicaciones':
        printHojaIndicaciones(
          patient,
          {
            diagnostico: nota?.diagnostico || 'Diagnóstico de ingreso / evolución',
            dieta: vals.dieta,
            actividad: vals.actividad,
            cuidadosEnfermeria: vals.cuidadosEnfermeria,
            otrasIndicaciones: `${vals.solucionesIV}\n${vals.medicamentos}\n${vals.otrasIndicaciones}`,
          },
          undefined,
          physician,
        );
        return;

      case 'sol_interconsulta':
        printNotaInterconsulta(
          patient,
          {
            servicioSolicitante: vals.servicioSolicitante,
            servicioConsultado: vals.servicioConsultado,
            motivoInterconsulta: vals.motivoInterconsulta,
            resumenClinico: vals.resumenClinico,
            preguntaConsulta: vals.preguntaEspecifica,
          },
          undefined,
          physician,
        );
        return;

      case 'sol_consentimiento':
        printConsentimientoInformado(
          patient,
          {
            procedimiento: vals.procedimiento,
            descripcion: vals.descripcion,
            riesgos: vals.riesgos,
            beneficios: vals.beneficios,
            alternativas: vals.alternativas,
            nombreResponsable: patient.nombre,
          },
          undefined,
          physician,
        );
        return;

      case 'sol_enfermeria':
        printHojaEnfermeria(
          patient,
          {
            turno: vals.turno,
            diagnostico: nota?.diagnostico || 'Diagnóstico activo',
            indicacionesMedicas: `${vals.cuidadosGenerales}\n${vals.controlLiquidos}\n${vals.notasObservacion}`,
          },
          undefined,
          physician,
        );
        return;

      case 'nota_evolucion':
        printNotaEvolucion(
          patient,
          {
            subjetivo: vals.subjetivo,
            objetivo: vals.objetivo,
            analisis: vals.analisis,
            plan: vals.plan,
            pronostico: vals.pronostico,
          },
          undefined,
          physician,
        );
        return;

      case 'nota_ingreso':
        printNotaValoracion(patient, nota, undefined, physician);
        return;

      case 'nota_egreso':
        printNotaEgreso(
          patient,
          {
            diasEstancia: vals.diasEstancia,
            diagnosticoEgreso: vals.diagnosticoFinal,
            condicionEgreso: vals.motivoEgreso,
            resumenEvolucion: vals.resumenEstancia,
            medicamentosAlta: vals.medicamentosAlta,
            indicacionesAlta: `${vals.recomendacionesGenerales}\n${vals.datosAlarma}`,
          },
          undefined,
          physician,
        );
        return;

      case 'nota_quirurgica':
        printNotaQuirurgica(
          patient,
          {
            tipo: vals.tipoNota,
            cirugiaProgramada: vals.procedimientoProgramado,
            clasificacionAsa: vals.clasificacionAsa,
            tipoAnestesia: vals.tipoAnestesia,
            hallazgosTransoperatorios: vals.hallazgosQuirurgicos,
            sangrado: vals.sangradoAproximado,
          },
          undefined,
          physician,
        );
        return;

      case 'nota_receta':
        printRecetaMedica(patient, `${vals.prescripcion}\n\nIndicaciones: ${vals.indicacionesGenerales}`, undefined, physician);
        return;

      case 'nota_resumen':
        contentHtml = `
          <div class="section">
            <div class="section-title">Destinatario</div>
            <div style="font-weight:700;font-size:11pt;margin-bottom:12px;">${escapeHtml(vals.destinatario || '')}</div>
            <div class="notes" style="font-size:10pt;line-height:1.6;background:#f8fafc;padding:14px;border:1px solid #cbd5e1;border-radius:6px;">
              ${escapeHtml(vals.cuerpoResumen || '').replace(/\n/g, '<br />')}
            </div>
          </div>
          <div class="section">
            <div class="section-title">Recomendaciones y Reposo Médico</div>
            <div class="notes" style="font-size:9.5pt;background:#f8fafc;padding:10px;border:1px solid #cbd5e1;border-radius:6px;">
              <strong>Reposo:</strong> ${escapeHtml(vals.diasReposo || '')}<br/>
              <strong>Observaciones:</strong> ${escapeHtml(vals.observaciones || '')}
            </div>
          </div>
        `;
        break;

      case 'nota_triage':
        contentHtml = `
          <div class="section">
            <div class="section-title">Clasificación y Evaluación de Triage</div>
            <div style="font-weight:800;font-size:11pt;color:#b45309;background:#fef3c7;padding:8px 12px;border-radius:6px;margin-bottom:12px;">
              ${escapeHtml(vals.nivelUrgencia || '')}
            </div>
            <div class="notes" style="font-size:10pt;background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
              <strong>Motivo de Consulta:</strong> ${escapeHtml(vals.motivoConsultaTriage || '')}<br/>
              <strong>Signos Vitales:</strong> ${escapeHtml(vals.signosVitales || '')}<br/>
              <strong>Evaluación Primaria:</strong> ${escapeHtml(vals.evaluacionPrimaria || '')}<br/>
              <strong>Destino Asignado:</strong> ${escapeHtml(vals.destinoAsignado || '')}
            </div>
          </div>
        `;
        break;

      default:
        break;
    }

    if (contentHtml) {
      printClinicalDocument(vals.titulo || currentDef.title, contentHtml, undefined, physician);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        
        {/* Encabezado del Modal */}
        <div className="p-4 sm:px-6 bg-gradient-to-r from-[#0B2F64] via-[#1F4E79] to-[#0B2F64] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shrink-0">
              <Edit3 className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-black text-white tracking-tight truncate">
                  Editor y Visor de Formatos Clínicos Oficiales
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-extrabold uppercase border border-cyan-400/30">
                  13 Formatos NOM-004 / NOM-024
                </span>
              </div>
              <p className="text-xs text-slate-300 truncate">
                Visualice el diseño oficial de cada documento y personalice los textos, párrafos y cláusulas a su gusto.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition shrink-0"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo Principal Dividido: Lista de Formatos (Izquierda) + Editor y Vista Previa (Derecha) */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
          
          {/* Panel Izquierdo: Catálogo de 13 Formatos */}
          <aside className="w-full md:w-80 lg:w-96 p-3 overflow-y-auto shrink-0 bg-slate-50/80 dark:bg-slate-900/80 space-y-3">
            
            {/* Sección 1: Solicitudes y Órdenes Diagnósticas */}
            <div>
              <div className="px-2 py-1 text-[10.5px] font-black uppercase tracking-wider text-[#0B2F64] dark:text-cyan-400 flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5" />
                <span>🔬 Solicitudes y Órdenes Diagnósticas</span>
              </div>
              <div className="space-y-1 mt-1">
                {FORMATOS_CATALOG.filter((f) => f.category === 'solicitudes').map((f) => {
                  const isActive = f.id === selectedFormatId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFormatId(f.id)}
                      className={`w-full text-left p-2.5 rounded-2xl transition flex items-start gap-2.5 ${
                        isActive
                          ? 'bg-[#0B2F64] text-white shadow-md font-bold'
                          : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80'
                      }`}
                    >
                      <div className={`p-1.5 rounded-xl shrink-0 ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-[#0B2F64] dark:text-cyan-400'
                      }`}>
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black truncate">{f.title}</div>
                        <div className={`text-[10px] truncate ${isActive ? 'text-blue-200' : 'text-slate-400'}`}>
                          {f.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sección 2: Notas Clínicas */}
            <div>
              <div className="px-2 py-1 text-[10.5px] font-black uppercase tracking-wider text-[#0B2F64] dark:text-cyan-400 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                <span>📄 Generación de Notas Clínicas</span>
              </div>
              <div className="space-y-1 mt-1">
                {FORMATOS_CATALOG.filter((f) => f.category === 'notas').map((f) => {
                  const isActive = f.id === selectedFormatId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFormatId(f.id)}
                      className={`w-full text-left p-2.5 rounded-2xl transition flex items-start gap-2.5 ${
                        isActive
                          ? 'bg-[#0B2F64] text-white shadow-md font-bold'
                          : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80'
                      }`}
                    >
                      <div className={`p-1.5 rounded-xl shrink-0 ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-[#0B2F64] dark:text-cyan-400'
                      }`}>
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black truncate">{f.title}</div>
                        <div className={`text-[10px] truncate ${isActive ? 'text-blue-200' : 'text-slate-400'}`}>
                          {f.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Panel Derecho: Editor del Formato Seleccionado y Acciones */}
          <main className="flex-1 flex flex-col overflow-hidden min-h-0 bg-white dark:bg-slate-900">
            
            {/* Barra de herramientas del formato activo */}
            <div className="p-3 sm:px-6 bg-slate-100/90 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="text-xs font-black text-slate-900 dark:text-white block truncate">
                  {currentDef.title}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate block">
                  {currentDef.subtitle}
                </span>
              </div>

              {/* Botones de acción directa para el formato */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleSaveCustomTemplate}
                  className="py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition active:scale-95 min-h-[36px]"
                  title="Guardar como texto predeterminado para este formato"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar Plantilla</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenWindow}
                  className="py-1.5 px-3 rounded-xl bg-[#0B2F64] hover:bg-blue-800 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition active:scale-95 min-h-[36px]"
                  title="Abrir formato listo para ver, editar en vivo o imprimir"
                >
                  <Eye className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Visualizar en Ventana</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="p-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold transition"
                  title="Restaurar textos predeterminados institucionales"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Alerta de guardado exitoso */}
            {savedSuccess && (
              <div className="p-2.5 mx-4 mt-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 animate-in fade-in">
                <Check className="w-4 h-4" />
                <span>Plantilla personalizada guardada con éxito. Se usará este texto en futuras generaciones.</span>
              </div>
            )}

            {/* Formulario Editable de Campos del Documento */}
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4">
              <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-blue-800 dark:text-blue-300 text-xs flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>
                  Modifique libremente cualquier texto o sección abajo. Al pulsar <strong>«Visualizar en Ventana»</strong> se generará con estos datos exactos y podrá realizar ajustes de última hora en el visor.
                </span>
              </div>

              <div className="space-y-4">
                {Object.entries(currentValues).map(([key, val]) => {
                  const isLong = val.length > 50 || val.includes('\n');
                  const label = key
                    .replace(/([A-Z])/g, ' $1')
                    .replace(/^./, (str) => str.toUpperCase());

                  return (
                    <div key={key} className="space-y-1.5">
                      <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center justify-between">
                        <span>{label}</span>
                        <span className="text-[10px] font-mono text-slate-400 lowercase">{key}</span>
                      </label>

                      {isLong ? (
                        <textarea
                          value={val}
                          onChange={(e) => handleFieldChange(key, e.target.value)}
                          rows={Math.min(Math.max(val.split('\n').length + 1, 3), 8)}
                          className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-[#0B2F64] dark:focus:ring-cyan-400 focus:outline-none transition leading-relaxed"
                          placeholder={`Escriba el texto para ${label}...`}
                        />
                      ) : (
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => handleFieldChange(key, e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-[#0B2F64] dark:focus:ring-cyan-400 focus:outline-none transition"
                          placeholder={`Escriba el texto para ${label}...`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer con paciente activo y botón de visualización rápida */}
            <div className="p-3 sm:px-6 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <User className="w-3.5 h-3.5 text-[#0B2F64] dark:text-cyan-400" />
                <span>Paciente activo: <strong>{patient.nombre || 'Paciente sin nombre'}</strong> ({patient.id})</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2 px-4 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={handleOpenWindow}
                  className="py-2 px-4 rounded-xl bg-[#0B2F64] hover:bg-blue-800 text-white text-xs font-black flex items-center gap-2 shadow-md transition active:scale-95"
                >
                  <Eye className="w-4 h-4 text-cyan-300" />
                  <span>Visualizar Formato</span>
                </button>
              </div>
            </div>

          </main>
        </div>
      </div>
    </div>
  );
}
