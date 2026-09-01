import { useState, useRef, useEffect } from 'react';
import type { Patient, Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import {
  FileText,
  Printer,
  ChevronDown,
  Stethoscope,
  FlaskConical,
  Activity,
  Heart,
  Baby,
  User,
  ShieldCheck,
  ClipboardList,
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
  printResumenDerechohabiencia,
  printRecetaMedica,
  printTriageSheet,
  printClinicalDocument,
  physicianFromProfile,
  escapeHtml,
} from '../../utils/print';
import { openAcheSwiftWindow } from './AcheSwiftLauncher';

interface Props {
  patient: Patient;
  profile?: UserProfile | null;
  nota?: NotaMedicaNom004;
  theme?: Theme;
  onOpenNom024Modal?: () => void;
  onOpenFormatEditor?: (formatId?: string) => void;
  className?: string;
  buttonLabel?: string;
}

export function ClinicalActionDropdown({
  patient,
  profile,
  nota,
  onOpenNom024Modal,
  onOpenFormatEditor,
  className = '',
  buttonLabel = 'Solicitudes y Notas',
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const physician = physicianFromProfile(profile);

  // Cerrar al hacer clic afuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Manejadores de generación
  const handleAction = (actionKey: string) => {
    setIsOpen(false);

    switch (actionKey) {
      // 1. SOLICITUDES Y ÓRDENES
      case 'sol_lab': {
        const labStudies = patient.solicitudes?.lab || 'Estudios de Laboratorio Solicitados';
        const labNotes = patient.solicitudes?.labNotas || '';
        const content = `
          <div class="section">
            <div class="section-title">Estudios de Laboratorio Solicitados</div>
            <div class="notes" style="font-size:10pt;font-weight:600;min-height:80px;background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
              ${escapeHtml(labStudies).replace(/\n/g, '<br />')}
            </div>
          </div>
          ${labNotes ? `
          <div class="section">
            <div class="section-title">Indicaciones Clínicas / Diagnóstico</div>
            <div class="notes" style="font-size:9.5pt;background:#f8fafc;padding:10px;border:1px solid #cbd5e1;border-radius:6px;">
              ${escapeHtml(labNotes)}
            </div>
          </div>` : ''}
          <div class="section">
            <div class="section-title">Datos Clínicos del Paciente</div>
            <div class="grid">
              <div class="field"><span class="label">Paciente:</span><span class="value">${escapeHtml(patient.nombre)}</span></div>
              <div class="field"><span class="label">Folio:</span><span class="value">${escapeHtml(patient.id)}</span></div>
              <div class="field"><span class="label">Edad / Sexo:</span><span class="value">${patient.edad || '—'} años · ${patient.sexo || '—'}</span></div>
              <div class="field"><span class="label">Diagnóstico:</span><span class="value">${escapeHtml(nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : '—'))}</span></div>
            </div>
          </div>
        `;
        printClinicalDocument('Solicitud de Laboratorio Clínico', content, undefined, physician);
        break;
      }

      case 'sol_imagen': {
        const imgStudies = patient.solicitudes?.imaging || 'Estudios de Imagenología / Rayos X Solicitados';
        const imgNotes = patient.solicitudes?.imagingNotas || '';
        const content = `
          <div class="section">
            <div class="section-title">Estudios de Imagenología y Radiología Solicitados</div>
            <div class="notes" style="font-size:10pt;font-weight:600;min-height:80px;background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
              ${escapeHtml(imgStudies).replace(/\n/g, '<br />')}
            </div>
          </div>
          ${imgNotes ? `
          <div class="section">
            <div class="section-title">Región Anatómica / Sospecha Diagnóstica</div>
            <div class="notes" style="font-size:9.5pt;background:#f8fafc;padding:10px;border:1px solid #cbd5e1;border-radius:6px;">
              ${escapeHtml(imgNotes)}
            </div>
          </div>` : ''}
          <div class="section">
            <div class="section-title">Datos Clínicos del Paciente</div>
            <div class="grid">
              <div class="field"><span class="label">Paciente:</span><span class="value">${escapeHtml(patient.nombre)}</span></div>
              <div class="field"><span class="label">Folio:</span><span class="value">${escapeHtml(patient.id)}</span></div>
              <div class="field"><span class="label">Edad / Sexo:</span><span class="value">${patient.edad || '—'} años · ${patient.sexo || '—'}</span></div>
              <div class="field"><span class="label">Diagnóstico:</span><span class="value">${escapeHtml(nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : '—'))}</span></div>
            </div>
          </div>
        `;
        printClinicalDocument('Solicitud de Imagenología y Radiología', content, undefined, physician);
        break;
      }

      case 'sol_indicaciones': {
        let meds: Array<{ medicamento: string; dosis: string; via: string; frecuencia: string }> = [];
        if (Array.isArray(patient.receta)) {
          meds = patient.receta.map((r) => ({
            medicamento: r.medicamento || '',
            dosis: 'Según indicación',
            via: 'VO',
            frecuencia: r.indicacion || '',
          }));
        } else if (typeof patient.receta === 'string' && patient.receta.trim()) {
          meds = patient.receta.split('\n').filter(Boolean).map((line) => ({
            medicamento: line,
            dosis: 'Según indicación',
            via: 'VO',
            frecuencia: 'Según indicación',
          }));
        }
        printHojaIndicaciones(
          patient,
          {
            diagnostico: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined),
            dieta: 'Dieta normal / según tolerancia (evaluar restricciones)',
            actividad: 'Reposo relativo en cama',
            medicamentos: meds,
            laboratorio: patient.solicitudes?.lab || undefined,
            gabinete: patient.solicitudes?.imaging || undefined,
            cuidadosEnfermeria: 'Monitorización de signos vitales por turno, vigilar datos de alarma.',
            otrasIndicaciones: nota?.tratamientoPlan || undefined,
            blankRows: 4,
          },
          undefined,
          physician,
        );
        break;
      }

      case 'sol_interconsulta': {
        printNotaInterconsulta(
          patient,
          {
            servicioSolicitante: 'Urgencias / Medicina Interna',
            servicioConsultado: patient.solicitudes?.especialidad || 'Especialidad Requerida',
            motivoInterconsulta: patient.solicitudes?.labNotas || 'Se solicita valoración para coadyuvancia en diagnóstico y tratamiento.',
            resumenClinico: nota?.padecimientoActual || (typeof patient.notaMedica === 'string' ? patient.notaMedica : undefined),
            estudiosResultados: [
              patient.solicitudes?.lab ? `Labs: ${patient.solicitudes.lab}` : '',
              patient.solicitudes?.imaging ? `Imagen: ${patient.solicitudes.imaging}` : '',
            ].filter(Boolean).join(' | '),
            preguntaConsulta: '¿Se sugiere ajuste farmacológico o conducta quirúrgica?',
          },
          undefined,
          physician,
        );
        break;
      }

      case 'sol_consentimiento': {
        printConsentimientoInformado(
          patient,
          {
            procedimiento: 'Atención Médica Hospitalaria, Procedimientos Diagnósticos y Terapéuticos',
            descripcion: 'Se realizarán procedimientos clínicos, tomas de muestras de laboratorio, estudios de gabinete y administración de medicamentos requeridos para el restablecimiento de su salud.',
            riesgos: 'Reacciones secundarias menores, hematomas en sitios de punción, alergias no conocidas previamente.',
            beneficios: 'Estabilización de cuadro clínico, diagnóstico de precisión y mejoría del estado de salud.',
            alternativas: 'Manejo ambulatorio o traslado a otra unidad médica si así lo decide el paciente.',
            nombreResponsable: patient.nombre,
          },
          undefined,
          physician,
        );
        break;
      }

      case 'sol_enfermeria': {
        printHojaEnfermeria(
          patient,
          {
            turno: 'Matutino',
            diagnostico: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined),
            indicacionesMedicas: nota?.tratamientoPlan || 'Monitoreo de signos vitales, administración de medicamentos según horario.',
            blankRows: 12,
          },
          undefined,
          physician,
        );
        break;
      }

      // 2. NOTAS CLÍNICAS NOM-004 / NOM-024
      case 'nota_evolucion': {
        printNotaEvolucion(
          patient,
          {
            subjetivo: nota?.padecimientoActual || 'Paciente refiere adecuada tolerancia y evolución clínica estable.',
            objetivo: nota?.exploracionFisica || undefined,
            analisis: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined),
            codigoCie10: nota?.codigoCie10 || undefined,
            plan: nota?.tratamientoPlan || undefined,
            pronostico: nota?.pronostico || 'Bueno para la vida y función',
          },
          undefined,
          physician,
        );
        break;
      }

      case 'nota_ingreso': {
        printNotaValoracion(patient, nota, undefined, physician);
        break;
      }

      case 'nota_egreso': {
        printNotaEgreso(
          patient,
          {
            diasEstancia: '1 día(s)',
            diagnosticoEgreso: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined),
            condicionEgreso: 'Mejoría',
            resumenEvolucion: 'Evolución clínica satisfactoria sin complicaciones durante su estancia hospitalaria.',
            procedimientos: 'Manejo médico integral y estabilización hemodinámica.',
            medicamentosAlta: typeof patient.receta === 'string' ? patient.receta : 'Continuar esquema prescrito.',
            indicacionesAlta: 'Reposo en casa, datos de alarma explicados al paciente y familiar responsable.',
            citas: 'Cita en consulta externa en 7 días.',
          },
          undefined,
          physician,
        );
        break;
      }

      case 'nota_quirurgica': {
        printNotaQuirurgica(
          patient,
          {
            tipo: 'Prequirúrgica',
            cirugiaProgramada: 'Procedimiento quirúrgico programado',
            diagnosticoPreoperatorio: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined),
            clasificacionAsa: 'ASA II',
            tipoAnestesia: 'General balanceada',
            duracion: '60 min',
            sangrado: '50 ml',
            liquidos: '500 ml Hartman',
            diuresis: '100 ml',
          },
          undefined,
          physician,
        );
        break;
      }

      case 'nota_receta': {
        const rxText = typeof patient.receta === 'string' && patient.receta.trim()
          ? patient.receta
          : Array.isArray(patient.receta) && patient.receta.length > 0
            ? patient.receta.map((r) => `${r.medicamento} — ${r.indicacion}`).join('\n')
            : (nota?.tratamientoPlan || 'Indicaciones generales según evolución');
        printRecetaMedica(patient, rxText, undefined, physician);
        break;
      }

      case 'nota_resumen': {
        printResumenDerechohabiencia(patient, undefined, physician);
        break;
      }

      case 'nota_triage': {
        printTriageSheet(patient, undefined, physician);
        break;
      }

      // 3. ACHE-SWIFT LAUNCHERS
      case 'ache_hc_adulto':
        openAcheSwiftWindow(patient, profile, 'hc');
        break;
      case 'ache_hc_ped':
        openAcheSwiftWindow(patient, profile, 'hc_ped');
        break;
      case 'ache_hc_rn':
        openAcheSwiftWindow(patient, profile, 'hc_rn');
        break;
      case 'ache_evol':
        openAcheSwiftWindow(patient, profile, 'evol');
        break;
      case 'ache_inter':
        openAcheSwiftWindow(patient, profile, 'interconsulta');
        break;

      // 4. MODAL NOM-024 Y EDITOR DE FORMATOS
      case 'open_nom024_modal':
        if (onOpenNom024Modal) onOpenNom024Modal();
        break;

      case 'open_format_editor':
        if (onOpenFormatEditor) onOpenFormatEditor();
        break;

      default:
        break;
    }
  };

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      {/* Botón Principal Desplegable */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="his-btn-primary py-2 px-3.5 rounded-xl text-xs font-black flex items-center gap-2 shadow-md bg-gradient-to-r from-[#0B2F64] via-[#1F4E79] to-[#2563eb] hover:from-[#1F4E79] hover:to-[#1e40af] text-white transition active:scale-95 min-h-[38px]"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <ClipboardList className="w-4 h-4 text-cyan-300 shrink-0" />
        <span>{buttonLabel}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-blue-200 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Menú Flotante Categorizado */}
      {isOpen && (
        <div className="absolute right-0 sm:left-0 sm:right-auto mt-2 w-80 md:w-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl z-50 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-150 max-h-[85vh] overflow-y-auto">
          
          {/* Header del menú */}
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between sticky top-0 z-10">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400">
              Generador de Solicitudes y Notas
            </span>
            <span className="text-[10px] font-mono text-slate-400">NOM-004 · NOM-024</span>
          </div>

          {/* Grupo 1: SOLICITUDES Y ÓRDENES MÉDICAS */}
          <div className="p-2 space-y-1">
            <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
              🔬 Solicitudes y Órdenes Diagnósticas
            </div>
            
            <button
              type="button"
              onClick={() => handleAction('sol_lab')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <FlaskConical className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Solicitud de Laboratorio Clínico</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Muestras, química, BH, examen de orina</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('sol_imagen')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <Activity className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Solicitud de Imagenología y Rayos X</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Radiografías, ultrasonido, tomografía TAC</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('sol_indicaciones')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <ClipboardList className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Hoja de Indicaciones Médicas</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Dieta, soluciones, medicamentos y cuidados</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('sol_interconsulta')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
                <Stethoscope className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Solicitud de Interconsulta Médica</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Interconsulta con formato oficial NOM-024</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('sol_consentimiento')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Carta de Consentimiento Informado</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Autorización legal y bioética con testigos</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('sol_enfermeria')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Hoja de Enfermería / Kardex</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Control de turno y registro de horarios</div>
              </div>
            </button>
          </div>

          {/* Grupo 2: GENERACIÓN DE NOTAS MÉDICAS */}
          <div className="p-2 space-y-1">
            <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
              📄 Notas Clínicas y Expediente
            </div>

            <button
              type="button"
              onClick={() => handleAction('nota_evolucion')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Activity className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Nota de Evolución Médica (SOAP)</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Seguimiento diario con CIE-10 y plan</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('nota_ingreso')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Nota de Valoración Inicial / Ingreso</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Historia clínica completa de ingreso</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('nota_egreso')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Heart className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Nota de Egreso / Alta Hospitalaria</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Resumen de estancia y recomendaciones</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('nota_quirurgica')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <Activity className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Nota Quirúrgica / Preanestésica</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Clasificación ASA, cirujano y anestesiólogo</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('nota_receta')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Receta Médica Oficial</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Formato membretado media carta (2 por hoja)</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('nota_resumen')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Resumen Médico de Atención</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Derechohabiencia / A quien corresponda</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleAction('nota_triage')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                <Activity className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">Evaluación Inicial de Triage</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">Signos vitales, PAM, índice de choque</div>
              </div>
            </button>
          </div>

          {/* Grupo 3: ACHE-SWIFT EN VENTANA DEDICADA */}
          <div className="p-2 space-y-1">
            <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center justify-between">
              <span>🌐 Web App Ache-Swift (Pop-out)</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-500 font-extrabold">DIRECTO</span>
            </div>

            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => handleAction('ache_hc_adulto')}
                className="text-left p-2 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 truncate transition"
              >
                <User className="w-3.5 h-3.5 text-[#0B2F64] dark:text-blue-400 shrink-0" />
                <span className="truncate">HC Adulto</span>
              </button>

              <button
                type="button"
                onClick={() => handleAction('ache_hc_ped')}
                className="text-left p-2 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 truncate transition"
              >
                <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span className="truncate">HC Pediátrica</span>
              </button>

              <button
                type="button"
                onClick={() => handleAction('ache_hc_rn')}
                className="text-left p-2 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 truncate transition"
              >
                <Baby className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="truncate">HC Recién Nacido</span>
              </button>

              <button
                type="button"
                onClick={() => handleAction('ache_evol')}
                className="text-left p-2 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 truncate transition"
              >
                <Activity className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span className="truncate">Evolución SOAP</span>
              </button>
            </div>
          </div>

          {/* Footer del menú con acceso a modal completo y editor de formatos */}
          <div className="p-2 bg-slate-50 dark:bg-slate-800/60 sticky bottom-0 space-y-1.5">
            {onOpenFormatEditor && (
              <button
                type="button"
                onClick={() => handleAction('open_format_editor')}
                className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-xs transition"
              >
                <ClipboardList className="w-4 h-4" />
                <span>⚙️ Editor de Plantillas y Textos (13 Formatos)</span>
              </button>
            )}

            {onOpenNom024Modal && (
              <button
                type="button"
                onClick={() => handleAction('open_nom024_modal')}
                className="w-full py-2 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#0B2F64] dark:text-blue-400 border border-slate-200 dark:border-slate-700 text-xs font-black flex items-center justify-center gap-2 shadow-xs transition"
              >
                <Printer className="w-4 h-4" />
                <span>Explorar Todos los Formatos NOM-024 (8 Docs)</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
