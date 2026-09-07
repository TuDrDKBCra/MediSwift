import { useState } from 'react';
import type { Patient, Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import {
  FileText,
  Printer,
  X,
  Sparkles,
  ClipboardList,
  Activity,
  User,
  Stethoscope,
  Heart,
  Search,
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
  physicianFromProfile,
} from '../../utils/print';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  theme: Theme;
  profile?: UserProfile | null;
  nota?: NotaMedicaNom004;
}

interface NomDocItem {
  id: string;
  title: string;
  badge: string;
  nomCode: string;
  description: string;
  icon: typeof FileText;
  onPrintPreFilled: () => void;
  onPrintBlank: () => void;
}

export function Nom024PrintModal({
  isOpen,
  onClose,
  patient,
  theme,
  profile,
  nota,
}: Props) {
  const [searchTerm, setSearchTerm] = useState('');
  const physician = physicianFromProfile(profile);

  if (!isOpen) return null;

  // Lista de formatos clínicos oficiales con sus manejadores
  const documents: NomDocItem[] = [
    {
      id: 'indicaciones',
      title: 'Hoja de Indicaciones Médicas',
      badge: 'Hospitalización / Piso',
      nomCode: 'Formato · Hospitalización',
      description: 'Dieta, actividad, soluciones, tabla de medicamentos, laboratorio y cuidados de enfermería.',
      icon: ClipboardList,
      onPrintPreFilled: () => {
        // Extraer medicamentos de receta si existen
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
      },
      onPrintBlank: () => {
        printHojaIndicaciones(patient, { blankRows: 8 }, undefined, physician);
      },
    },
    {
      id: 'evolucion',
      title: 'Nota de Evolución Médica (SOAP)',
      badge: 'Seguimiento Diario',
      nomCode: 'Formato · Seguimiento',
      description: 'Subjetivo, Objetivo, Análisis con CIE-10, Plan terapéutico y Pronóstico.',
      icon: Activity,
      onPrintPreFilled: () => {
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
      },
      onPrintBlank: () => {
        printNotaEvolucion(patient, {}, undefined, physician);
      },
    },
    {
      id: 'interconsulta',
      title: 'Nota de Interconsulta Médica',
      badge: 'Especialidades',
      nomCode: 'Formato · Especialidad',
      description: 'Solicitud formal por especialidad médica y espacio delimitado para la respuesta del interconsultante.',
      icon: Stethoscope,
      onPrintPreFilled: () => {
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
      },
      onPrintBlank: () => {
        printNotaInterconsulta(patient, {}, undefined, physician);
      },
    },
    {
      id: 'valoracion',
      title: 'Nota de Valoración Inicial / Ingreso',
      badge: 'Historia Clínica',
      nomCode: 'Formato · Valoración',
      description: 'Historia clínica completa: AHF, APNP, APP, IPAS, somatometría y exploración segmentaria.',
      icon: User,
      onPrintPreFilled: () => {
        printNotaValoracion(patient, nota, undefined, physician);
      },
      onPrintBlank: () => {
        printNotaValoracion(patient, undefined, undefined, physician);
      },
    },
    {
      id: 'egreso',
      title: 'Nota de Egreso / Alta Hospitalaria',
      badge: 'Alta Hospitalaria',
      nomCode: 'Formato · Egreso',
      description: 'Resumen de estancia, condición al alta, recomendaciones domiciliarias y cita de control.',
      icon: Heart,
      onPrintPreFilled: () => {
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
      },
      onPrintBlank: () => {
        printNotaEgreso(patient, {}, undefined, physician);
      },
    },
    {
      id: 'consentimiento',
      title: 'Carta de Consentimiento Informado',
      badge: 'Legal & Bioética',
      nomCode: 'Formato · Consentimiento',
      description: 'Autorización de procedimientos médicos, riesgos, beneficios y firmas de paciente + 2 testigos.',
      icon: FileText,
      onPrintPreFilled: () => {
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
      },
      onPrintBlank: () => {
        printConsentimientoInformado(patient, {}, undefined, physician);
      },
    },
    {
      id: 'enfermeria',
      title: 'Hoja de Enfermería · Kardex',
      badge: 'Enfermería Hospitalaria',
      nomCode: 'Formato · Enfermería',
      description: 'Control de turno, indicaciones vigentes y 14 filas de registro horario de actividades.',
      icon: ClipboardList,
      onPrintPreFilled: () => {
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
      },
      onPrintBlank: () => {
        printHojaEnfermeria(patient, { blankRows: 14 }, undefined, physician);
      },
    },
    {
      id: 'quirurgica',
      title: 'Nota Quirúrgica / Preanestésica',
      badge: 'Quirófano & Anestesia',
      nomCode: 'Formato · Quirófano',
      description: 'Clasificación ASA (I–V), tipo de anestesia, balance hídrico y firmas de cirujano y anestesiólogo.',
      icon: Activity,
      onPrintPreFilled: () => {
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
      },
      onPrintBlank: () => {
        printNotaQuirurgica(patient, {}, undefined, physician);
      },
    },
  ];

  const filteredDocs = documents.filter(
    (d) =>
      d.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.badge.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.nomCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.description.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        className={`relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${theme.panel} ${theme.border}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="formatos-clinicos-modal-title"
      >
        {/* Header con identidad institucional */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-gradient-to-r from-[#0B2F64] to-[#1F4E79] text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white/10 text-white shadow-inner">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 id="formatos-clinicos-modal-title" className="text-base font-black uppercase tracking-wide">
                Documentos Clínicos y Formatos Médicos Oficiales
              </h2>
              <p className="text-xs text-blue-100/90 font-medium">
                Hospital Médica de la Ciudad · Expediente de {patient.nombre} (Folio: {patient.id})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Buscador de formatos */}
        <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar formato (ej. indicaciones, evolución, interconsulta, alta, consentimiento, enfermería)..."
            className="w-full text-xs bg-transparent border-none outline-hidden text-slate-800 dark:text-slate-200 placeholder-slate-400"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1"
            >
              Limpiar
            </button>
          )}
        </div>

        {/* Grid con los 8 documentos */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredDocs.map((doc) => {
              const Icon = doc.icon;
              return (
                <div
                  key={doc.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${theme.panelAlt} ${theme.border} hover:border-[#1F4E79] dark:hover:border-blue-500 shadow-xs`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-[#0B2F64]/10 dark:bg-blue-900/30 text-[#0B2F64] dark:text-blue-400">
                          <Icon className="w-4 h-4" />
                        </div>
                        <h3 className={`text-sm font-black ${theme.text}`}>{doc.title}</h3>
                      </div>
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-[#0B2F64] dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
                        {doc.badge}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                      {doc.nomCode}
                    </p>
                    <p className={`text-xs ${theme.muted} leading-relaxed`}>{doc.description}</p>
                  </div>

                  {/* Acciones de visualización y generación */}
                  <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        doc.onPrintPreFilled();
                        onClose();
                      }}
                      className="py-2 px-2.5 rounded-lg bg-[#0B2F64] hover:bg-[#1F4E79] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition active:scale-98"
                      title="Muestra la ventana del documento generado con los datos actuales del paciente"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-blue-200" />
                      <span>Ver Prellenado</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        doc.onPrintBlank();
                        onClose();
                      }}
                      className={`py-2 px-2.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-98 ${theme.border} ${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`}
                      title="Muestra la ventana del formato oficial en blanco para llenado manual"
                    >
                      <Printer className="w-3.5 h-3.5 text-slate-500" />
                      <span>En blanco</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer del modal */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Membrete institucional oficial de Hospital Médica de la Ciudad</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
