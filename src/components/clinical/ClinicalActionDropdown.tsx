import { useState, useRef, useEffect } from 'react';
import type { Patient, Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import {
  FileText,
  ChevronDown,
  ClipboardList,
  Download,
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
  printSolicitudLaboratorio,
  printSolicitudImagenologia,
  physicianFromProfile,
} from '../../utils/print';
import { openAcheSwiftWindow } from './AcheSwiftLauncher';
import { ALL_CLINICAL_TEMPLATES } from '../../constants/clinicalTemplates';
import { DgisXmlService, type DgisPackageType } from '../../services/dgisXmlService';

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
      case 'sol_lab':
        printSolicitudLaboratorio(
          patient,
          {
            estudios: patient.solicitudes?.lab,
            diagnostico: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined),
            notas: patient.solicitudes?.labNotas,
            prioridad: 'Rutina / Urgente según estado clínico',
            indicacionesMuestra: 'Ayuno mínimo de 8 horas. Muestra matutina requerida.',
          },
          undefined,
          physician,
        );
        break;

      case 'sol_imagen':
        printSolicitudImagenologia(
          patient,
          {
            estudios: patient.solicitudes?.imaging,
            diagnosticoPresuntivo: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined),
            notas: patient.solicitudes?.imagingNotas,
            regionAnatomica: 'Según indicación clínica',
            indicacionesPreparacion: 'Ayuno de 6 a 8 horas si requiere medio de contraste.',
          },
          undefined,
          physician,
        );
        break;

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

      // 2. NOTAS CLÍNICAS Y FORMATOS OFICIALES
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

      // 4. MODAL DE FORMATOS CLÍNICOS Y EDITOR
      case 'open_nom024_modal':
        if (onOpenNom024Modal) onOpenNom024Modal();
        break;

      case 'open_format_editor':
        if (onOpenFormatEditor) onOpenFormatEditor();
        break;

      default:
        if (onOpenFormatEditor && ALL_CLINICAL_TEMPLATES.some((t) => t.id === actionKey)) {
          onOpenFormatEditor(actionKey);
        }
        break;
    }
  };

  const openDocument = (templateId: string) => {
    setIsOpen(false);
    if (onOpenFormatEditor) {
      onOpenFormatEditor(templateId);
      return;
    }
    handleAction(templateId);
  };

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      {/* Botón Principal Desplegable */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="his-btn-primary py-2 px-3.5 rounded-lg text-xs font-bold flex items-center gap-2 min-h-[38px]"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <ClipboardList className="w-4 h-4 text-cyan-300 shrink-0" />
        <span>{buttonLabel}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-blue-200 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Menú Flotante Categorizado */}
      {isOpen && (
        <div className="absolute right-0 sm:left-0 sm:right-auto mt-2 w-80 md:w-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl z-[100] overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-150 max-h-[85vh] overflow-y-auto">
          
          {/* Header del menú único */}
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between sticky top-0 z-10">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400">
              Documentos clínicos
            </span>
            <span className="text-[10px] font-medium text-slate-400">{ALL_CLINICAL_TEMPLATES.length} formatos</span>
          </div>

          {/* Formato base: Historia Clínica NOM-004 */}
          <div className="p-2 pb-0">
            <button
              type="button"
              onClick={() => openDocument('hc')}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-[#1F4E79] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition border border-blue-100 dark:border-slate-700 bg-blue-50/50 dark:bg-slate-800/40"
            >
              <div className="p-1.5 rounded-lg bg-[#1F4E79] text-white">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-black">Historia Clínica NOM-004</div>
                <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400 truncate">Formato integral de valoración médica</div>
              </div>
            </button>
          </div>

          {(['solicitudes', 'notas'] as const).map((category) => (
          <div key={category} className="p-2 space-y-1">
            <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {category === 'solicitudes' ? 'Solicitudes y órdenes' : 'Notas clínicas'}
            </div>
            {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === category).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => openDocument(tpl.id)}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
            >
              <div className="p-1.5 rounded-lg bg-[#1F4E79]/10 text-[#1F4E79] dark:text-blue-300">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate">{tpl.title}</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">{tpl.subtitle}</div>
              </div>
            </button>
            ))}
          </div>
          ))}

          {/* Sección de Exportación Oficial DGIS */}
          <div className="p-2 space-y-1 bg-slate-50/60 dark:bg-slate-800/40">
            <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
              <span>Exportación Oficial DGIS</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">NOM-024</span>
            </div>
            <div className="grid grid-cols-1 gap-1">
              {[
                { type: 'GIIS-B014' as DgisPackageType, label: 'Urgencias y Triage (GIIS-B014)', desc: 'Dataset de triage Manchester y estabilización' },
                { type: 'GIIS-B001' as DgisPackageType, label: 'Consulta Externa (GIIS-B001)', desc: 'Dataset de atención ambulatoria y valoración' },
                { type: 'GIIS-B002' as DgisPackageType, label: 'Egreso Hospitalario (GIIS-B002)', desc: 'Dataset de cama, alta y estancia hospitalaria' },
              ].map((pkg) => (
                <button
                  key={pkg.type}
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    DgisXmlService.downloadXml(pkg.type, patient, nota);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 flex items-center gap-2 transition"
                >
                  <div className="p-1 rounded bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Download className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px]">{pkg.label}</div>
                    <div className="text-[9px] font-normal text-slate-400 truncate">{pkg.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
