import { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { OverlayPortal } from '../ui/OverlayPortal';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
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
  buttonLabel = 'Formatos / Imprimir',
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 320 });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const physician = physicianFromProfile(profile);

  const close = useCallback(() => setIsOpen(false), []);

  const openMenu = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setIsOpen(true);
  }, []);

  const scheduleClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setIsOpen(false), 160);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);
  useExclusiveOverlay('clinical-formats', isOpen, close);
  useFocusTrap(isOpen, panelRef, { onEscape: close });

  const updateCoords = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const panelW = Math.min(384, window.innerWidth - 16);
    const gap = 6;
    let left = r.left - panelW - gap;
    if (left < 8) {
      left = r.right + gap;
      if (left + panelW > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - panelW - 8);
      }
    }
    const top = Math.max(8, Math.min(r.top, window.innerHeight - 24));
    setCoords({ top, left, width: panelW });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updateCoords();
  }, [isOpen, updateCoords]);

  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => updateCoords();
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      close();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    document.addEventListener('mousedown', onDoc);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
      document.removeEventListener('mousedown', onDoc);
    };
  }, [isOpen, close, updateCoords]);

  const handleAction = (actionKey: string) => {
    setIsOpen(false);
    switch (actionKey) {
      case 'sol_lab':
        printSolicitudLaboratorio(patient, { estudios: patient.solicitudes?.lab, diagnostico: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined), notas: patient.solicitudes?.labNotas, prioridad: 'Rutina / Urgente según estado clínico', indicacionesMuestra: 'Ayuno mínimo de 8 horas. Muestra matutina requerida.' }, undefined, physician);
        break;
      case 'sol_imagen':
        printSolicitudImagenologia(patient, { estudios: patient.solicitudes?.imaging, diagnosticoPresuntivo: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined), notas: patient.solicitudes?.imagingNotas, regionAnatomica: 'Según indicación clínica', indicacionesPreparacion: 'Ayuno de 6 a 8 horas si requiere medio de contraste.' }, undefined, physician);
        break;
      case 'sol_indicaciones': {
        let meds: Array<{ medicamento: string; dosis: string; via: string; frecuencia: string }> = [];
        if (Array.isArray(patient.receta)) {
          meds = patient.receta.map((r) => ({ medicamento: r.medicamento || '', dosis: 'Según indicación', via: 'VO', frecuencia: r.indicacion || '' }));
        } else if (typeof patient.receta === 'string' && patient.receta.trim()) {
          meds = patient.receta.split('\n').filter(Boolean).map((line) => ({ medicamento: line, dosis: 'Según indicación', via: 'VO', frecuencia: 'Según indicación' }));
        }
        printHojaIndicaciones(patient, { diagnostico: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined), dieta: 'Dieta normal / según tolerancia (evaluar restricciones)', actividad: 'Reposo relativo en cama', medicamentos: meds, laboratorio: patient.solicitudes?.lab || undefined, gabinete: patient.solicitudes?.imaging || undefined, cuidadosEnfermeria: 'Monitorización de signos vitales por turno, vigilar datos de alarma.', otrasIndicaciones: nota?.tratamientoPlan || undefined, blankRows: 4 }, undefined, physician);
        break;
      }
      case 'sol_interconsulta': {
        printNotaInterconsulta(patient, { servicioSolicitante: 'Urgencias / Medicina Interna', servicioConsultado: patient.solicitudes?.especialidad || 'Especialidad Requerida', motivoInterconsulta: patient.solicitudes?.labNotas || 'Se solicita valoración para coadyuvancia en diagnóstico y tratamiento.', resumenClinico: nota?.padecimientoActual || (typeof patient.notaMedica === 'string' ? patient.notaMedica : undefined), estudiosResultados: [patient.solicitudes?.lab ? `Labs: ${patient.solicitudes.lab}` : '', patient.solicitudes?.imaging ? `Imagen: ${patient.solicitudes.imaging}` : ''].filter(Boolean).join(' | '), preguntaConsulta: '¿Se sugiere ajuste farmacológico o conducta quirúrgica?' }, undefined, physician);
        break;
      }
      case 'sol_consentimiento': {
        printConsentimientoInformado(patient, { procedimiento: 'Atención Médica Hospitalaria, Procedimientos Diagnósticos y Terapéuticos', descripcion: 'Se realizarán procedimientos clínicos, tomas de muestras de laboratorio, estudios de gabinete y administración de medicamentos requeridos para el restablecimiento de su salud.', riesgos: 'Reacciones secundarias menores, hematomas en sitios de punción, alergias no conocidas previamente.', beneficios: 'Estabilización de cuadro clínico, diagnóstico de precisión y mejoría del estado de salud.', alternativas: 'Manejo ambulatorio o traslado a otra unidad médica si así lo decide el paciente.', nombreResponsable: patient.nombre }, undefined, physician);
        break;
      }
      case 'sol_enfermeria': {
        printHojaEnfermeria(patient, { turno: 'Matutino', diagnostico: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined), indicacionesMedicas: nota?.tratamientoPlan || 'Monitoreo de signos vitales, administración de medicamentos según horario.', blankRows: 12 }, undefined, physician);
        break;
      }
      case 'nota_evolucion': {
        printNotaEvolucion(patient, { subjetivo: nota?.padecimientoActual || 'Paciente refiere adecuada tolerancia y evolución clínica estable.', objetivo: nota?.exploracionFisica || undefined, analisis: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined), codigoCie10: nota?.codigoCie10 || undefined, plan: nota?.tratamientoPlan || undefined, pronostico: nota?.pronostico || 'Bueno para la vida y función' }, undefined, physician);
        break;
      }
      case 'nota_ingreso': {
        printNotaValoracion(patient, nota, undefined, physician);
        break;
      }
      case 'nota_egreso': {
        printNotaEgreso(patient, { diasEstancia: '1 día(s)', diagnosticoEgreso: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined), condicionEgreso: 'Mejoría', resumenEvolucion: 'Evolución clínica satisfactoria sin complicaciones durante su estancia hospitalaria.', procedimientos: 'Manejo médico integral y estabilización hemodinámica.', medicamentosAlta: typeof patient.receta === 'string' ? patient.receta : 'Continuar esquema prescrito.', indicacionesAlta: 'Reposo en casa, datos de alarma explicados al paciente y familiar responsable.', citas: 'Cita en consulta externa en 7 días.' }, undefined, physician);
        break;
      }
      case 'nota_quirurgica': {
        printNotaQuirurgica(patient, { tipo: 'Prequirúrgica', cirugiaProgramada: 'Procedimiento quirúrgico programado', diagnosticoPreoperatorio: nota?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : undefined), clasificacionAsa: 'ASA II', tipoAnestesia: 'General balanceada', duracion: '60 min', sangrado: '50 ml', liquidos: '500 ml Hartman', diuresis: '100 ml' }, undefined, physician);
        break;
      }
      case 'nota_receta': {
        const rxText = typeof patient.receta === 'string' && patient.receta.trim() ? patient.receta : Array.isArray(patient.receta) && patient.receta.length > 0 ? patient.receta.map((r) => `${r.medicamento} — ${r.indicacion}`).join('\n') : (nota?.tratamientoPlan || 'Indicaciones generales según evolución');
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
    <div
      className={`relative inline-block text-left ${className}`}
      ref={dropdownRef}
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
    >
      <button
        ref={btnRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        onFocus={openMenu}
        className={`his-btn-primary w-full rounded-lg text-xs font-bold flex items-center justify-center min-h-[44px] ${
          buttonLabel ? 'gap-2 py-2 px-3.5' : 'p-2'
        }`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Formatos / Imprimir"
        title="Formatos / Imprimir"
      >
        <ClipboardList className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden />
        {buttonLabel ? <span className="truncate">{buttonLabel}</span> : null}
        {buttonLabel ? (
          <ChevronDown className={`w-3.5 h-3.5 text-blue-200 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
        ) : null}
      </button>

      <OverlayPortal open={isOpen}>
        <div
          ref={panelRef}
          tabIndex={-1}
          className="fixed z-[80] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-150 max-h-[min(85vh,calc(100dvh-4rem))] overflow-y-auto overscroll-contain"
          style={{ top: coords.top, left: coords.left, width: coords.width }}
          role="menu"
          aria-label="Formatos clínicos"
          onMouseEnter={openMenu}
          onMouseLeave={scheduleClose}
        >
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between sticky top-0 z-10">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#0B2F64] dark:text-blue-400">Documentos clínicos</span>
            <span className="text-[10px] font-medium text-slate-400">{ALL_CLINICAL_TEMPLATES.length} formatos</span>
          </div>

          <div className="p-2 pb-0">
            <button type="button" role="menuitem" onClick={() => openDocument('hc')} className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-[#1F4E79] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition border border-blue-100 dark:border-slate-700 bg-blue-50/50 dark:bg-slate-800/40">
              <div className="p-1.5 rounded-lg bg-[#1F4E79] text-white"><FileText className="w-4 h-4" /></div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-black">Historia Clínica</div>
                <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400 truncate">Formato integral de valoración médica</div>
              </div>
            </button>
          </div>

          {(['solicitudes', 'notas'] as const).map((category) => (
          <div key={category} className="p-2 space-y-1">
            <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">{category === 'solicitudes' ? 'Solicitudes y órdenes' : 'Notas clínicas'}</div>
            {ALL_CLINICAL_TEMPLATES.filter((t) => t.category === category).map((tpl) => (
            <button role="menuitem" key={tpl.id} type="button" onClick={() => openDocument(tpl.id)} className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition">
              <div className="p-1.5 rounded-lg bg-[#1F4E79]/10 text-[#1F4E79] dark:text-blue-300"><FileText className="w-4 h-4" /></div>
              <div className="min-w-0 flex-1">
                <div className="truncate">{tpl.title}</div>
                <div className="text-[10px] font-normal text-slate-400 truncate">{tpl.subtitle}</div>
              </div>
            </button>
            ))}
          </div>
          ))}

          <div className="p-2 space-y-1 bg-slate-50/60 dark:bg-slate-800/40">
            <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Exportación DGIS</div>
            <div className="grid grid-cols-1 gap-1">
              {[
                { type: 'GIIS-B014' as DgisPackageType, label: 'Urgencias y Triage (GIIS-B014)', desc: 'Dataset de triage Manchester y estabilización' },
                { type: 'GIIS-B001' as DgisPackageType, label: 'Consulta Externa (GIIS-B001)', desc: 'Dataset de atención ambulatoria y valoración' },
                { type: 'GIIS-B002' as DgisPackageType, label: 'Egreso Hospitalario (GIIS-B002)', desc: 'Dataset de cama, alta y estancia hospitalaria' },
              ].map((pkg) => (
                <button role="menuitem" key={pkg.type} type="button" onClick={() => { setIsOpen(false); DgisXmlService.downloadXml(pkg.type, patient, nota); }} className="w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 flex items-center gap-2 transition">
                  <div className="p-1 rounded bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 shrink-0"><Download className="w-3.5 h-3.5" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px]">{pkg.label}</div>
                    <div className="text-[9px] font-normal text-slate-400 truncate">{pkg.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {onOpenNom024Modal && (
            <div className="p-2">
              <button type="button" role="menuitem" onClick={() => { setIsOpen(false); onOpenNom024Modal(); }} className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                Ver catálogo de formatos…
              </button>
            </div>
          )}
        </div>
      </OverlayPortal>
    </div>
  );
}
