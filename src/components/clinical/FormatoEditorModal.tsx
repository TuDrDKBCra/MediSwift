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
  Folder,
} from '../../constants/icons';
import { printOfficialByTemplateId } from '../../utils/clinicalPrint';
import { AcheSwiftDocumentSheet } from './AcheSwiftDocumentSheet';
import { parseNotaFromPatient } from '../../types/nom004';
import { generateSoapSummary } from '../../utils/generateSoapSummary';

import {
  ALL_CLINICAL_TEMPLATES,
  type ClinicalTemplateDef,
} from '../../constants/clinicalTemplates';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  mapTemplateIdToEventType,
  parseCleanStudiesArray,
} from '../../utils/clinicalEvents';
import { appendAudit, actorFromProfile } from '../../utils/auditLog';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';

export const FORMATOS_CATALOG: ClinicalTemplateDef[] = ALL_CLINICAL_TEMPLATES;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  profile?: UserProfile | null;
  nota?: NotaMedicaNom004;
  theme?: Theme;
  initialFormatId?: string;
  onSavePatient?: (patch: Partial<Patient> & { id: string }) => void;
}

export function FormatoEditorModal({
  isOpen,
  onClose,
  patient,
  profile,
  nota,
  initialFormatId = 'sol_lab',
  onSavePatient,
}: Props) {
  const [selectedFormatId, setSelectedFormatId] = useState<string>(initialFormatId);
  const [formatData, setFormatData] = useState<Record<string, Record<string, string>>>({});
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [savedSuccessMsg, setSavedSuccessMsg] = useState<string>('');

  // Inicializar o cargar plantillas guardadas en localStorage
  useEffect(() => {
    setSelectedFormatId(initialFormatId);
  }, [initialFormatId, isOpen]);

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
    const hc = parseNotaFromPatient(
      patient.historiaClinicaNom004,
      typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
    );
    const as = (patient.acheSwift?.data || {}) as Record<string, unknown>;
    const asStr = (k: string) => {
      const raw = as[k];
      return typeof raw === 'string' ? raw.trim() : '';
    };
    const recetaTxt =
      typeof patient.receta === 'string'
        ? patient.receta
        : Array.isArray(patient.receta)
          ? patient.receta.map((r) => `${r.medicamento} — ${r.indicacion}`).join('\n')
          : '';
    const sv = patient.signosVitales;
    const vitalsLine = [
      sv?.ta ? `T/A ${sv.ta}` : '',
      sv?.fc ? `FC ${sv.fc}` : '',
      sv?.fr ? `FR ${sv.fr}` : '',
      sv?.temp ? `Temp ${sv.temp}` : '',
      sv?.satO2 ? `SpO2 ${sv.satO2}` : '',
      sv?.glucosa ? `Glucosa ${sv.glucosa}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const pick = (...cands: (string | undefined)[]) => cands.find((c) => (c || '').trim()) || '';
    loadedData.nota_hc = {
      ...loadedData.nota_hc,
      motivoConsulta: pick(asStr('motivo'), hc.motivoConsulta, loadedData.nota_hc?.motivoConsulta),
      padecimientoActual: pick(asStr('padecimiento'), hc.padecimientoActual, loadedData.nota_hc?.padecimientoActual),
      antecedentesHeredofamiliares: pick(hc.antecedentesHeredofamiliares, loadedData.nota_hc?.antecedentesHeredofamiliares),
      antecedentesPersonalesNoPatologicos: pick(
        hc.antecedentesPersonalesNoPatologicos,
        loadedData.nota_hc?.antecedentesPersonalesNoPatologicos,
      ),
      antecedentesPersonalesPatologicos: pick(
        hc.antecedentesPersonalesPatologicos,
        loadedData.nota_hc?.antecedentesPersonalesPatologicos,
      ),
      interrogatorioAparatosSistemas: pick(
        hc.interrogatorioAparatosSistemas,
        loadedData.nota_hc?.interrogatorioAparatosSistemas,
      ),
      exploracionFisica: pick(hc.exploracionFisica, loadedData.nota_hc?.exploracionFisica),
      estudiosAuxiliares: pick(asStr('estudios'), hc.estudiosAuxiliares, loadedData.nota_hc?.estudiosAuxiliares),
      diagnostico: pick(asStr('dx'), hc.diagnostico, loadedData.nota_hc?.diagnostico),
      tratamientoPlan: pick(asStr('plan'), hc.tratamientoPlan, loadedData.nota_hc?.tratamientoPlan),
    };
    loadedData.nota_evolucion = {
      ...loadedData.nota_evolucion,
      subjetivo: pick(asStr('ne_evolucion'), hc.padecimientoActual, loadedData.nota_evolucion?.subjetivo),
      objetivo: pick(asStr('ne_labs'), hc.exploracionFisica, loadedData.nota_evolucion?.objetivo),
      analisis: pick(asStr('ne_dx'), hc.diagnostico, loadedData.nota_evolucion?.analisis),
      plan: pick(asStr('ne_tratamiento'), hc.tratamientoPlan, loadedData.nota_evolucion?.plan),
      pronostico: pick(asStr('ne_pronostico'), hc.pronostico, loadedData.nota_evolucion?.pronostico),
    };
    loadedData.nota_ingreso = {
      ...loadedData.nota_ingreso,
      motivoIngreso: pick(asStr('motivo'), hc.motivoConsulta, loadedData.nota_ingreso?.motivoIngreso),
      resumenPadecimiento: pick(asStr('padecimiento'), hc.padecimientoActual, loadedData.nota_ingreso?.resumenPadecimiento),
      exploracionFisica: pick(hc.exploracionFisica, loadedData.nota_ingreso?.exploracionFisica),
      diagnosticoIngreso: pick(asStr('dx'), hc.diagnostico, loadedData.nota_ingreso?.diagnosticoIngreso),
      planManejo: pick(asStr('plan'), hc.tratamientoPlan, loadedData.nota_ingreso?.planManejo),
    };
    loadedData.nota_egreso = {
      ...loadedData.nota_egreso,
      diagnosticoFinal: pick(hc.diagnostico, loadedData.nota_egreso?.diagnosticoFinal),
      medicamentosAlta: pick(recetaTxt, hc.tratamientoPlan, loadedData.nota_egreso?.medicamentosAlta),
    };
    loadedData.nota_triage = {
      ...loadedData.nota_triage,
      signosVitales: vitalsLine || loadedData.nota_triage?.signosVitales || '',
      motivoConsultaTriage: pick(
        sv?.notasTriage,
        hc.motivoConsulta,
        loadedData.nota_triage?.motivoConsultaTriage,
      ),
    };
    loadedData.nota_receta = {
      ...loadedData.nota_receta,
      prescripcion: pick(recetaTxt, loadedData.nota_receta?.prescripcion),
    };
    loadedData.sol_lab = {
      ...loadedData.sol_lab,
      estudios: (patient.solicitudes?.lab || '').trim(),
      diagnostico: pick(hc.diagnostico, loadedData.sol_lab?.diagnostico),
      indicacionesMuestra: pick(
        patient.solicitudes?.labNotas,
        loadedData.sol_lab?.indicacionesMuestra,
      ),
    };
    loadedData.sol_imagen = {
      ...loadedData.sol_imagen,
      estudios: (patient.solicitudes?.imaging || '').trim(),
      diagnosticoPresuntivo: pick(hc.diagnostico, loadedData.sol_imagen?.diagnosticoPresuntivo),
      regionAnatomica: pick(
        patient.solicitudes?.imagingNotas,
        loadedData.sol_imagen?.regionAnatomica,
      ),
    };
    loadedData.sol_interconsulta = {
      ...loadedData.sol_interconsulta,
      servicioConsultado: pick(patient.solicitudes?.especialidad, asStr('ic_servicio_interconsultado'), loadedData.sol_interconsulta?.servicioConsultado),
      resumenClinico: pick(patient.solicitudes?.motivoInterconsulta, asStr('ic_resumen_clinico'), loadedData.sol_interconsulta?.resumenClinico),
      diagnosticoPresuntivo: pick(asStr('ic_diagnostico'), hc.diagnostico, loadedData.sol_interconsulta?.diagnosticoPresuntivo),
      prioridadConsulta: pick(patient.prioridad, asStr('ic_prioridad'), loadedData.sol_interconsulta?.prioridadConsulta) || 'URGENTE',
    };
    const resumenParas = generateSoapSummary(patient);
    loadedData.nota_resumen = {
      ...loadedData.nota_resumen,
      cuerpoResumen: pick(asStr('rm_texto'), resumenParas.join('\n\n'), loadedData.nota_resumen?.cuerpoResumen),
    };
    // Cargar borrador no publicado específico de este paciente si existe, o plantilla general
    FORMATOS_CATALOG.forEach((f) => {
      try {
        const patientDraft = localStorage.getItem(`mediswift_draft_formato_${patient.id}_${f.id}`);
        if (patientDraft) {
          loadedData[f.id] = { ...loadedData[f.id], ...JSON.parse(patientDraft) };
        }
      } catch {}
    });

    setFormatData(loadedData);
  }, [patient]);

  const currentDef = useMemo(
    () => FORMATOS_CATALOG.find((f) => f.id === selectedFormatId) || FORMATOS_CATALOG[0],
    [selectedFormatId],
  );

  const currentValues = useMemo(
    () => formatData[currentDef.id] || currentDef.defaultFields,
    [formatData, currentDef],
  );

  const handleFieldChange = (key: string, value: string) => {
    setFormatData((prev) => {
      const nextFormatValues = {
        ...(prev[currentDef.id] || currentDef.defaultFields),
        [key]: value,
      };

      // Guardar borrador local automáticamente (no publicado en el expediente hasta presionar guardar)
      try {
        localStorage.setItem(
          `mediswift_draft_formato_${patient.id}_${currentDef.id}`,
          JSON.stringify(nextFormatValues),
        );
      } catch {}

      return {
        ...prev,
        [currentDef.id]: nextFormatValues,
      };
    });
  };

  const handleSaveCustomTemplate = () => {
    try {
      localStorage.setItem(
        `mediswift_formato_custom_${currentDef.id}`,
        JSON.stringify(currentValues),
      );
      setSavedSuccessMsg('Plantilla personalizada guardada con éxito. Se usará este texto predeterminado en futuras generaciones.');
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (e) {
      console.error('Error saving format template:', e);
    }
  };

  const handleOpenWindow = () => {
    printOfficialByTemplateId(patient, currentDef.id, currentValues, { profile, nota });
  };

  const handleSaveToPatientRecord = () => {
    if (!onSavePatient) return;
    try {
      const actor = actorFromProfile(profile);
      const eventType = mapTemplateIdToEventType(currentDef.id);
      const bodyPayload = {
        ...currentValues,
        __templateId: currentDef.id,
      };
      const event = makeClinicalEvent({
        type: eventType,
        title: currentDef.title || currentDef.headerTitle,
        body: JSON.stringify(bodyPayload),
        createdBy: actor.actorNombre,
      });
      const updatedEvents = appendClinicalEvent(patient, event);
      const updatedBitacora = appendAudit(patient, {
        ...actor,
        action: 'edicion',
        detalle: `Registró documento clínico oficial: ${currentDef.title}`,
      });

      const nextSolicitudes = { ...(patient.solicitudes || {}) };
      if (currentDef.id === 'sol_lab') {
        nextSolicitudes.lab = currentValues.estudios || '';
        if (currentValues.indicacionesMuestra) {
          nextSolicitudes.labNotas = currentValues.indicacionesMuestra;
        }
      } else if (currentDef.id === 'sol_imagen') {
        nextSolicitudes.imaging = currentValues.estudios || '';
        const imgNotes = [
          currentValues.regionAnatomica ? `Región: ${currentValues.regionAnatomica}` : '',
          currentValues.indicacionesPreparacion || '',
        ]
          .filter(Boolean)
          .join(' · ');
        if (imgNotes) nextSolicitudes.imagingNotas = imgNotes;
      } else if (currentDef.id === 'sol_interconsulta') {
        if (currentValues.servicioConsultado) {
          nextSolicitudes.especialidad = currentValues.servicioConsultado;
        }
        if (currentValues.resumenClinico) {
          nextSolicitudes.motivoInterconsulta = currentValues.resumenClinico;
        }
      } else if (currentDef.id === 'sol_consentimiento') {
        if (currentValues.procedimiento) {
          nextSolicitudes.procedimientoConsentimiento = currentValues.procedimiento;
        }
        if (currentValues.riesgos) {
          nextSolicitudes.riesgosConsentimiento = currentValues.riesgos;
        }
      }

      // Crear orden digital en auxiliary_requests cuando es Laboratorio o Imagenología
      if (currentDef.id === 'sol_lab' || currentDef.id === 'sol_imagen') {
        const cleanList = parseCleanStudiesArray(currentValues.estudios);
        const reqId = crypto.randomUUID();
        setDoc(doc(db, 'auxiliary_requests', reqId), {
          patientId: patient.id,
          patientNombre: patient.nombreCompleto || patient.nombre,
          type: currentDef.id === 'sol_lab' ? 'laboratorio' : 'imagenologia',
          studies: cleanList.length > 0 ? cleanList : [currentValues.estudios || 'Estudios según solicitud'],
          priority: currentValues.prioridad?.toLowerCase().includes('urgent') ? 'urgente' : 'rutina',
          status: 'pendiente',
          requestedBy: actor.actorNombre,
          requestedAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
          notes:
            currentValues.diagnostico ||
            currentValues.diagnosticoPresuntivo ||
            currentValues.regionAnatomica ||
            currentValues.indicacionesMuestra ||
            '',
        }).catch((err) => console.error('Error creating digital order:', err));
      }

      const patch: Partial<Patient> & { id: string } = {
        id: patient.id,
        eventosClinicos: updatedEvents,
        bitacora: updatedBitacora,
        solicitudes: nextSolicitudes,
      };

      if (currentDef.id === 'nota_receta' && currentValues.prescripcion) {
        patch.receta = currentValues.prescripcion;
      }

      // 1. Guardar definitivamente en el expediente del paciente
      onSavePatient(patch);

      // 2. Guardar copia por paciente y limpiar borrador temporal
      try {
        localStorage.setItem(
          `mediswift_patient_formato_${patient.id}_${currentDef.id}`,
          JSON.stringify(currentValues),
        );
        localStorage.removeItem(`mediswift_draft_formato_${patient.id}_${currentDef.id}`);
      } catch {}

      setSavedSuccessMsg(`¡Documento «${currentDef.title}» registrado y guardado exitosamente en el expediente!`);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);

      // 3. Abrir automáticamente ventana pop-up con la hoja membretada lista para Ctrl+P
      setTimeout(() => {
        handleOpenWindow();
      }, 300);
    } catch (e) {
      console.error('Error al guardar documento en el expediente:', e);
    }
  };

  const handleResetDefault = () => {
    try {
      localStorage.removeItem(`mediswift_formato_custom_${currentDef.id}`);
      localStorage.removeItem(`mediswift_draft_formato_${patient.id}_${currentDef.id}`);
      setFormatData((prev) => ({
        ...prev,
        [currentDef.id]: { ...currentDef.defaultFields },
      }));
      setSavedSuccessMsg('Textos institucionales predeterminados restaurados.');
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
    } catch (e) {
      console.error('Error resetting format template:', e);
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
                  {FORMATOS_CATALOG.length} Formatos Oficiales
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
          
          {/* Panel Izquierdo: Catálogo de formatos */}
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
                        <div className={`text-[10px] truncate ${isActive ? 'text-blue-100' : 'text-slate-600 dark:text-slate-300'}`}>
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
                        <div className={`text-[10px] truncate ${isActive ? 'text-blue-100' : 'text-slate-600 dark:text-slate-300'}`}>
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
                {onSavePatient && (
                  <button
                    type="button"
                    onClick={handleSaveToPatientRecord}
                    className="py-1.5 px-3 rounded-xl bg-gradient-to-r from-blue-600 to-teal-600 hover:from-blue-700 hover:to-teal-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition active:scale-95 min-h-[36px]"
                    title="Guardar y asentar este documento en el expediente del paciente"
                  >
                    <Folder className="w-3.5 h-3.5 text-cyan-200" />
                    <span>Guardar en Expediente</span>
                  </button>
                )}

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
                <span>{savedSuccessMsg || 'Operación guardada con éxito.'}</span>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto hc-desk bg-slate-100 dark:bg-slate-950 p-3 sm:p-4">
              <AcheSwiftDocumentSheet
                template={currentDef}
                values={currentValues}
                patient={patient}
                profile={profile}
                onChange={handleFieldChange}
              />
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
                {onSavePatient && (
                  <button
                    type="button"
                    onClick={handleSaveToPatientRecord}
                    className="py-2 px-4 rounded-xl bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white text-xs font-black flex items-center gap-2 shadow-md transition active:scale-95"
                  >
                    <Folder className="w-4 h-4 text-teal-200" />
                    <span>Guardar en Expediente</span>
                  </button>
                )}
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
