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

export interface FormatoDef {
  id: string;
  category: 'solicitudes' | 'notas';
  title: string;
  subtitle: string;
  iconName: string;
  defaultFields: Record<string, string>;
}

export const FORMATOS_CATALOG: FormatoDef[] = [
  // 1. SOLICITUDES Y ÓRDENES
  {
    id: 'sol_lab',
    category: 'solicitudes',
    title: 'Solicitud de Laboratorio Clínico',
    subtitle: 'Química sanguínea, BH, EGO, electrolitos, tiempos y reactivos',
    iconName: 'flask',
    defaultFields: {
      titulo: 'SOLICITUD DE LABORATORIO CLÍNICO',
      estudios: 'Biometría Hemática Completa con Plaquetas\nQuímica Sanguínea de 6 Elementos (Glucosa, Urea, Creatinina, Ácido Úrico, Colesterol, Triglicéridos)\nExamen General de Orina (EGO)\nTiempos de Coagulación (TP, TTP, INR)\nElectrólitos Séricos (Na, K, Cl)',
      diagnostico: 'Sospecha diagnóstica / Control evolutivo hospitalario',
      indicacionesMuestra: 'Ayuno mínimo de 8 horas. Muestra matutina requerida.',
      prioridad: 'Rutina / Urgente según evolución',
    },
  },
  {
    id: 'sol_imagen',
    category: 'solicitudes',
    title: 'Solicitud de Imagenología y Rayos X',
    subtitle: 'Radiografías, ultrasonido Doppler, tomografía axial computada (TAC)',
    iconName: 'activity',
    defaultFields: {
      titulo: 'SOLICITUD DE ESTUDIOS DE IMAGENOLOGÍA Y RADIOLOGÍA',
      estudios: 'Radiografía de Tórax PA y Lateral\nUltrasonido Abdominal Completo\nTomografía Axial Computarizada (TAC) Simple y Contrastada',
      regionAnatomica: 'Tórax / Abdomen / Región indicada según cuadro',
      diagnosticoPresuntivo: 'Estudio de extensión y correlación clínico-radiológica',
      indicacionesPreparacion: 'Ayuno de 6 horas para ultrasonido/TAC contrastada. Creatinina previa para medio de contraste.',
    },
  },
  {
    id: 'sol_indicaciones',
    category: 'solicitudes',
    title: 'Hoja de Indicaciones Médicas (NOM-024)',
    subtitle: 'Dieta, actividad física, soluciones IV, medicamentos y cuidados de enfermería',
    iconName: 'clipboard',
    defaultFields: {
      titulo: 'HOJA DE INDICACIONES MÉDICAS HOSPITALARIAS',
      dieta: 'Dieta blanda / según tolerancia con adecuada hidratación oral.',
      actividad: 'Reposo relativo en cama con cabecera a 30 grados.',
      solucionesIV: 'Solución Fisiológica 0.9% 1000 ml para 24 horas (42 ml/h).',
      medicamentos: '1. Paracetamol 1g IV cada 8 horas por dolor o fiebre > 38°C\n2. Omeprazol 40mg IV cada 24 horas\n3. Metoclopramida 10mg IV cada 8 horas en caso de náusea',
      cuidadosEnfermeria: 'Monitoreo de signos vitales por turno. Vigilar datos de alarma y uresis horaria.',
      otrasIndicaciones: 'Reportar eventualidades o cambios en el estado hemodinámico.',
    },
  },
  {
    id: 'sol_interconsulta',
    category: 'solicitudes',
    title: 'Solicitud de Interconsulta Médica',
    subtitle: 'Interconsulta con formato oficial de especialidad NOM-024',
    iconName: 'stethoscope',
    defaultFields: {
      titulo: 'SOLICITUD DE INTERCONSULTA MÉDICA HOSPITALARIA',
      servicioSolicitante: 'Urgencias / Medicina Interna',
      servicioConsultado: 'Cirugía General / Especialidad Requerida',
      motivoInterconsulta: 'Se solicita valoración para coadyuvancia en diagnóstico de precisión y conducta terapéutica.',
      resumenClinico: 'Paciente ingresa por cuadro clínico agudo en estudio. Signos vitales y parámetros estables al momento.',
      preguntaEspecifica: '¿Se sugiere ajuste al esquema farmacológico o valoración para procedimiento invasivo?',
    },
  },
  {
    id: 'sol_consentimiento',
    category: 'solicitudes',
    title: 'Carta de Consentimiento Informado',
    subtitle: 'Autorización legal y bioética con testigos — NOM-004-SSA3-2012',
    iconName: 'shield',
    defaultFields: {
      titulo: 'CARTA DE CONSENTIMIENTO INFORMADO PARA ATENCIÓN HOSPITALARIA',
      procedimiento: 'Atención Médica Integral, Diagnóstico y Tratamiento Hospitalario',
      descripcion: 'Se realizarán procedimientos diagnósticos, toma de muestras sanguíneas, estudios de gabinete y administración de esquemas farmacológicos requeridos para el restablecimiento de la salud.',
      riesgos: 'Riesgos inherentes menores como dolor o hematomas en sitios de venopunción, reacciones secundarias a fármacos o alergias no manifestadas previamente.',
      beneficios: 'Estabilización hemodinámica, diagnóstico etiológico y mejoría clínica integral.',
      alternativas: 'Tratamiento ambulatorio o traslado a otra institución según voluntad del paciente o tutor.',
      declaracion: 'Habiendo sido informado ampliamente sobre mi estado de salud y aceptando libremente los procedimientos propuestos.',
    },
  },
  {
    id: 'sol_enfermeria',
    category: 'solicitudes',
    title: 'Hoja de Enfermería / Kardex',
    subtitle: 'Registro de turno, administración horaria y cuidados generales',
    iconName: 'file',
    defaultFields: {
      titulo: 'HOJA DE REGISTRO CLÍNICO DE ENFERMERÍA (KARDEX)',
      turno: 'Matutino / Vespertino / Nocturno',
      cuidadosGenerales: 'Baño de esponja / regadera, aseo bucal, cambios posturales cada 2 horas.',
      controlLiquidos: 'Ingresos y egresos cuantificados por turno. Control de diuresis y balance hídrico.',
      notasObservacion: 'Paciente tranquilo, consciente y orientado en sus tres esferas. Sin eventualidades durante el turno.',
    },
  },

  // 2. GENERACIÓN DE NOTAS CLÍNICAS
  {
    id: 'nota_evolucion',
    category: 'notas',
    title: 'Nota de Evolución Médica (SOAP)',
    subtitle: 'Seguimiento diario con estructura Subjetivo, Objetivo, Análisis y Plan',
    iconName: 'activity',
    defaultFields: {
      titulo: 'NOTA DE EVOLUCIÓN MÉDICA HOSPITALARIA (SOAP)',
      subjetivo: 'Paciente refiere mejoría clínica respecto a su ingreso, con adecuada tolerancia a la vía oral y disminución de la sintomatología inicial.',
      objetivo: 'Paciente consciente, orientado, con facies no dolorosa, campos pulmonares bien ventilados, ruidos cardíacos rítmicos, abdomen blando no doloroso.',
      analisis: 'Evolución clínica satisfactoria, respondiendo adecuadamente al manejo médico establecido.',
      plan: 'Continuar esquema de medicamentos indicado, vigilancia de signos vitales y valorar egreso según evolución.',
      pronostico: 'Bueno para la vida y función.',
    },
  },
  {
    id: 'nota_ingreso',
    category: 'notas',
    title: 'Nota de Valoración Inicial / Ingreso',
    subtitle: 'Historia clínica y valoración integral de primer contacto',
    iconName: 'user',
    defaultFields: {
      titulo: 'NOTA DE VALORACIÓN MÉDICA INICIAL / INGRESO',
      motivoIngreso: 'Ingreso al servicio hospitalario para estudio y tratamiento integral.',
      resumenPadecimiento: 'Inicia padecimiento actual previo a su ingreso con sintomatología característica que amerita hospitalización.',
      exploracionFisica: 'Habitus exterior acorde a edad cronológica, signos vitales dentro de parámetros estables, sin datos de compromiso hemodinámico agudo.',
      diagnosticoIngreso: 'Diagnóstico principal en estudio / estabilización.',
      planManejo: 'Hospitalización en área asignada, toma de paraclínicos complementarios e inicio de terapéutica.',
    },
  },
  {
    id: 'nota_egreso',
    category: 'notas',
    title: 'Nota de Egreso / Alta Hospitalaria',
    subtitle: 'Resumen de estancia, procedimientos realizados y recomendaciones de alta',
    iconName: 'heart',
    defaultFields: {
      titulo: 'NOTA DE EGRESO Y ALTA HOSPITALARIA',
      motivoEgreso: 'Máxima mejoría clínica / Curación.',
      diasEstancia: '1 a 3 días según evolución',
      diagnosticoFinal: 'Diagnóstico de egreso confirmado y resuelto.',
      resumenEstancia: 'Durante su internamiento presentó evolución favorable sin complicaciones agregadas.',
      medicamentosAlta: 'Tratamiento farmacológico prescrito en receta médica adjunta por los días señalados.',
      recomendacionesGenerales: 'Reposo relativo en domicilio, dieta saludable, acudir a valoración de control en 7 días.',
      datosAlarma: 'Acudir inmediatamente a urgencias en caso de fiebre > 38.5°C, dolor intenso o sangrado.',
    },
  },
  {
    id: 'nota_quirurgica',
    category: 'notas',
    title: 'Nota Quirúrgica / Preanestésica',
    subtitle: 'Clasificación ASA, cirujano, anestesiólogo, técnica y balance transoperatorio',
    iconName: 'activity',
    defaultFields: {
      titulo: 'NOTA MÉDICA QUIRÚRGICA Y PREANESTÉSICA',
      tipoNota: 'Nota Preoperatoria / Transoperatoria',
      procedimientoProgramado: 'Procedimiento quirúrgico programado según indicación',
      clasificacionAsa: 'ASA II (Paciente con enfermedad sistémica controlada)',
      tipoAnestesia: 'General balanceada / Bloqueo neuroaxial',
      hallazgosQuirurgicos: 'Estructuras anatómicas identificadas adecuadamente sin incidentes.',
      sangradoAproximado: '50 ml aproximadamente',
      cuentaGasas: 'Cuenta de gasas, compresas e instrumental completa y verificada.',
    },
  },
  {
    id: 'nota_receta',
    category: 'notas',
    title: 'Receta Médica Oficial membretada',
    subtitle: 'Formato membretado media carta institucional (2 por hoja)',
    iconName: 'file',
    defaultFields: {
      titulo: 'RECETA MÉDICA INSTITUCIONAL',
      prescripcion: '1. Paracetamol tabletas 500 mg — Tomar 1 tableta cada 8 horas por 3 a 5 días.\n2. Ibuprofeno tabletas 400 mg — Tomar 1 tableta cada 8 horas con alimentos si hay dolor.\n3. Omeprazol cápsulas 20 mg — Tomar 1 cápsula en ayunas cada 24 horas por 7 días.',
      indicacionesGenerales: 'Tomar abundantes líquidos, guardar reposo y evitar automedicación.',
      vigencia: 'Válida por 30 días naturales a partir de su emisión.',
    },
  },
  {
    id: 'nota_resumen',
    category: 'notas',
    title: 'Resumen Médico de Atención (Derechohabiencia)',
    subtitle: 'Constancia médica para aseguradora, empresa o derechohabiencia',
    iconName: 'file',
    defaultFields: {
      titulo: 'RESUMEN MÉDICO CLÍNICO DE ATENCIÓN HOSPITALARIA',
      destinatario: 'A QUIEN CORRESPONDA / ASEGURADORA / TRABAJO',
      cuerpoResumen: 'Por medio de la presente se hace constar que el paciente estuvo bajo atención y vigilancia médica en esta unidad hospitalaria, recibiendo manejo integral y alcanzando estabilidad hemodinámica.',
      diasReposo: 'Se recomiendan 3 a 5 días de reposo médico a partir de la fecha de expedición.',
      observaciones: 'Documento expedido a solicitud de la parte interesada para los fines legales o administrativos que convengan.',
    },
  },
  {
    id: 'nota_triage',
    category: 'notas',
    title: 'Evaluación Inicial de Triage',
    subtitle: 'Clasificación de gravedad, signos vitales, PAM e índice de choque',
    iconName: 'activity',
    defaultFields: {
      titulo: 'EVALUACIÓN CLÍNICA INICIAL DE TRIAGE Y RECEPCIÓN',
      nivelUrgencia: 'Nivel III — Urgencia Relativa / Amarillo (Atención < 30 min)',
      motivoConsultaTriage: 'Paciente acude por sintomatología aguda para valoración y clasificación.',
      signosVitales: 'T/A: 120/80 mmHg · FC: 78 lpm · FR: 18 rpm · Temp: 36.5 °C · SpO2: 98% · Glucosa: 95 mg/dL',
      evaluacionPrimaria: 'Vía aérea permeable, adecuada ventilación, pulsos periféricos presentes y simétricos, estado de alerta íntegro.',
      destinoAsignado: 'Consulta de Urgencias / Observación Adultos.',
    },
  },
];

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
