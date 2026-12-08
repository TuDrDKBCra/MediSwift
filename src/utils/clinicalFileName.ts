/**
 * clinicalFileName.ts
 *
 * Estandarización unificada de nombres de archivo y títulos de impresión para MediSwift y Ache-Swift:
 * Formato oficial: [tipo]_[aseguradora]_[nombre_completo]_[fecha_atencion]
 * Ej: IC-TyO_Qualitas_Juan_Carlos_Pérez_Rodríguez_26112026.pdf
 *
 * Mantiene paridad 1:1 absoluta con AcheClinicalFormat en Ache-Swift.
 */

import { isParticularInsurerRaw, resolveInsurerDisplayName } from '../constants/catalogs';

export interface ClinicalFileNameOptions {
  docType?: string | null;
  subType?: string | null;
  service?: string | null;
  servicio?: string | null;
  aseguradora?: any;
  expediente?: any;
  insurer?: any;
  data?: any;
  patientName?: any;
  patientNombre?: any;
  nombre?: any;
  paciente?: any;
  patient?: any;
  patientMeta?: any;
  fecha?: any;
  fechaAtencion?: any;
  createdAt?: any;
  extension?: string | null;
  withExtension?: boolean;
}

/**
 * Formatea una fecha estrictamente en 8 dígitos DDMMAAAA para autonombramiento.
 * Ej: 2026-11-26 -> 26112026
 */
export function formatDDMMAAAA(rawDate?: string | number | Date | null): string {
  if (rawDate == null || rawDate === '') {
    const now = new Date();
    return String(now.getDate()).padStart(2, '0') + String(now.getMonth() + 1).padStart(2, '0') + String(now.getFullYear());
  }
  if (rawDate instanceof Date) {
    if (!isNaN(rawDate.getTime())) {
      return String(rawDate.getDate()).padStart(2, '0') + String(rawDate.getMonth() + 1).padStart(2, '0') + String(rawDate.getFullYear());
    }
  }
  if (typeof rawDate === 'number' && isFinite(rawDate) && rawDate > 100000000000) {
    const dt = new Date(rawDate);
    if (!isNaN(dt.getTime())) {
      return String(dt.getDate()).padStart(2, '0') + String(dt.getMonth() + 1).padStart(2, '0') + String(dt.getFullYear());
    }
  }
  const s = String(rawDate).trim();
  if (!s || /^[-—]+$/.test(s)) {
    const now2 = new Date();
    return String(now2.getDate()).padStart(2, '0') + String(now2.getMonth() + 1).padStart(2, '0') + String(now2.getFullYear());
  }
  if (/^\d{8}$/.test(s)) return s;
  const ymd = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymd) {
    return String(ymd[3]).padStart(2, '0') + String(ymd[2]).padStart(2, '0') + ymd[1];
  }
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmy) {
    return String(dmy[1]).padStart(2, '0') + String(dmy[2]).padStart(2, '0') + dmy[3];
  }
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return String(parsed.getDate()).padStart(2, '0') + String(parsed.getMonth() + 1).padStart(2, '0') + String(parsed.getFullYear());
  }
  const nowDef = new Date();
  return String(nowDef.getDate()).padStart(2, '0') + String(nowDef.getMonth() + 1).padStart(2, '0') + String(nowDef.getFullYear());
}

/**
 * Sanitiza un fragmento de nombre de archivo conservando acentos y ñ (NOM / Windows seguro).
 * Elimina caracteres inválidos en sistemas de archivos: \ / : * ? " < > |
 */
export function sanitizeFileNamePart(str?: string | null, fallback = ''): string {
  if (str == null) return fallback;
  let s = String(str).trim().replace(/\s+/g, '_');
  s = s.replace(/[/\\?%*:|"<>]/g, '');
  s = s.replace(/[^a-zA-Z0-9_áéíóúÁÉÍÓÚñÑüÜ-]/g, '');
  s = s.replace(/_+/g, '_').replace(/^_|_$/g, '');
  return s || fallback;
}

/**
 * Resuelve el prefijo abreviado normativo según el tipo de documento y subespecialidad.
 */
export function resolveDocTypePrefix(docType?: string | null, subType?: string | null): string {
  const dt = String(docType || '').toLowerCase().trim();
  const sub = String(subType || '').toLowerCase().trim();

  // Interconsulta
  if (dt === 'interconsulta' || dt === 'sol_interconsulta' || dt === 'interconsulta_medica' || dt.includes('interconsulta')) {
    if (/trauma|ortop|t[ye]o/i.test(sub)) return 'IC-TyO';
    if (/cirug|qu[ií]r/i.test(sub)) return 'IC-Cirugia';
    if (/radio|imagen|gabinete/i.test(sub)) return 'IC-Radiologia';
    if (/uro/i.test(sub)) return 'IC-Urologia';
    if (/gine|obst/i.test(sub)) return 'IC-Gineco';
    if (/oftal/i.test(sub)) return 'IC-Oftalmologia';
    if (/interna/i.test(sub)) return 'IC-MedInterna';
    if (/cardio/i.test(sub)) return 'IC-Cardiologia';
    if (/pediat/i.test(sub)) return 'IC-Pediatria';
    if (/neuro/i.test(sub)) return 'IC-Neurologia';
    if (/urgenc|intensiv|uci|uti/i.test(sub)) return 'IC-Urgencias';
    if (/otorrino|orl/i.test(sub)) return 'IC-ORL';
    if (/anest/i.test(sub)) return 'IC-Anestesia';
    if (sub) {
      const cleanSub = sanitizeFileNamePart(sub).slice(0, 15);
      if (cleanSub) return 'IC-' + cleanSub;
    }
    return 'IC';
  }

  // Historia Clínica
  if (dt === 'hc_ped' || dt === 'nota_hc_ped' || dt === 'historia_clinica_pediatrica' || dt.includes('pediat')) return 'HC-Ped';
  if (dt === 'hc_rn' || dt === 'nota_hc_rn' || dt === 'historia_clinica_rn' || dt.includes('recien_nacido') || dt === 'rn') return 'HC-RN';
  if (dt === 'hc' || dt === 'nota_hc' || dt === 'historia_clinica' || dt === 'historia_clinica_general' || dt.includes('historia')) return 'HC';

  // Nota de Evolución
  if (dt === 'evol' || dt === 'ne' || dt === 'nota_evolucion' || dt === 'nota_evol' || dt.includes('evol')) return 'NE';

  // Receta Médica
  if (dt === 'receta' || dt === 'rx' || dt === 'nota_receta' || dt === 'receta_medica' || dt.includes('receta')) return 'Rx';

  // Resumen Médico
  if (dt === 'resumen' || dt === 'rm' || dt === 'nota_resumen' || dt === 'resumen_medico' || dt === 'resumen_clinico' || dt.includes('resumen')) return 'RM';

  // Laboratorio
  if (dt === 'sol_lab' || dt === 'solicitud_laboratorio') return 'Sol-Lab';
  if (dt === 'lab' || dt === 'resultado_laboratorio' || dt === 'reporte_laboratorio' || dt.includes('laboratorio')) return 'Lab';

  // Imagenología
  if (dt === 'sol_imagen' || dt === 'sol_img' || dt === 'solicitud_imagenologia') return 'Sol-Img';
  if (dt === 'imagen' || dt === 'img' || dt === 'interpretacion_imagenologia' || dt.includes('imagen')) return 'Img';

  // Consentimiento Informado
  if (dt === 'consent' || dt === 'ci' || dt === 'consentimiento' || dt === 'sol_consentimiento' || dt === 'consentimiento_informado' || dt.includes('consent')) return 'CI';

  // Formatos Hospitalarios Canónicos
  if (dt === 'nota_ingreso' || dt === 'ingreso' || dt.includes('ingreso')) return 'Ing';
  if (dt === 'nota_egreso' || dt === 'egreso' || dt.includes('egreso') || dt.includes('alta')) return 'Egr';
  if (dt === 'nota_quirurgica' || dt === 'quirurgica' || dt.includes('quirurg') || dt === 'qx') return 'Qx';
  if (dt === 'sol_indicaciones' || dt === 'indicaciones' || dt.includes('indicaciones')) return 'Ind';
  if (dt === 'sol_enfermeria' || dt === 'enfermeria' || dt.includes('enfermer')) return 'Enf';
  if (dt === 'nota_triage' || dt === 'triage') return 'Triage';

  // Finanzas
  if (dt === 'estado_cuenta' || dt.includes('cuenta')) return 'EdoCuenta';
  if (dt === 'recibo_cobro' || dt === 'recibo' || dt.includes('recibo')) return 'Recibo';

  // Informes de Aseguradora
  if (dt === 'informe' || dt === 'inf' || dt === 'informe_aseguradora' || dt.includes('informe')) return 'Inf';

  // Paquete
  if (dt === 'paquete' || dt.includes('paquete')) return 'Paquete';

  const cleanFallback = sanitizeFileNamePart(docType).slice(0, 10);
  return cleanFallback || 'Doc';
}

export function isParticularInsurerValue(raw?: unknown): boolean {
  if (raw == null) return true;
  return isParticularInsurerRaw(String(raw));
}

export function resolvePatientInsurerForFileName(
  patient?: any,
  notaOrData?: any,
  explicitOverride?: unknown,
): string {
  const n = notaOrData && typeof notaOrData === 'object' ? notaOrData : null;
  const p = patient && typeof patient === 'object' ? patient : null;

  const liveField = String(n?.acheSwiftData?.expediente ?? n?.expediente ?? '').trim();
  if (liveField && !isParticularInsurerValue(liveField)) {
    return resolveInsurerDisplayName(liveField) || liveField;
  }

  const candidates = [
    explicitOverride,
    n?.acheSwiftData?.expediente,
    n?.expediente,
    n?.aseguradora,
    p?.historiaClinicaNom004?.acheSwiftData?.expediente,
    p?.acheSwift?.data?.expediente,
    p?.aseguradora,
    p?.expediente,
  ]
    .map((v) => String(v ?? '').trim())
    .filter((v) => v && !/^[-—]+$/.test(v));

  if (candidates.length === 0) {
    return resolveInsurerDisplayName('particular') || 'Particular';
  }

  const nonParticular = candidates.find((c) => !isParticularInsurerValue(c));
  // Si el usuario eligió explícitamente 'particular' en el formulario vivo (liveField)
  // y además explicitOverride coincide (o no viene un seguro distinto explícito), respetar particular.
  if (liveField && isParticularInsurerValue(liveField)) {
    const expStr = String(explicitOverride ?? '').trim();
    if (!expStr || isParticularInsurerValue(expStr)) {
      return resolveInsurerDisplayName('particular') || 'Particular';
    }
  }

  if (nonParticular) {
    return resolveInsurerDisplayName(nonParticular) || nonParticular;
  }
  return resolveInsurerDisplayName('particular') || 'Particular';
}

/**
 * Construye el nombre estandarizado para guardado y exportación de archivos:
 * [tipo]_[aseguradora]_[nombre_completo]_[fecha_atencion].[extension]
 * Ej: IC-TyO_Qualitas_Juan_Carlos_Pérez_Rodríguez_26112026.pdf
 */
export function buildClinicalFileName(opts: ClinicalFileNameOptions = {}): string {
  const prefix = resolveDocTypePrefix(opts.docType, opts.subType || opts.service || opts.servicio);

  const resolvedAseg = resolvePatientInsurerForFileName(
    opts.patient,
    opts.data,
    opts.aseguradora || opts.expediente || opts.insurer,
  );
  const cleanAseg = sanitizeFileNamePart(resolvedAseg, 'Particular');

  const p = opts.patient || {};
  const rawNom = opts.patientNombre || opts.patientName || opts.nombre || opts.paciente || p.nombre || [p.apellido_paterno || p.apellidoPaterno, p.apellido_materno || p.apellidoMaterno, p.nombres || p.nombre].filter(Boolean).join(' ') || 'Paciente';
  const cleanNom = sanitizeFileNamePart(rawNom, 'Paciente');

  const rawFecha = opts.fecha || opts.fechaAtencion || (opts.patientMeta && opts.patientMeta.fecha) || p.fecha || p.fechaIngreso || opts.createdAt || '';
  const cleanFecha = formatDDMMAAAA(rawFecha);

  const base = `${prefix}_${cleanAseg}_${cleanNom}_${cleanFecha}`;
  if (opts.extension) {
    return `${base}.${String(opts.extension).replace(/^\./, '')}`;
  }
  return base;
}

/**
 * Construye el título del documento para la ventana de impresión (sin extensión .pdf):
 * [tipo]_[aseguradora]_[nombre_completo]_[fecha_atencion]
 * El diálogo nativo de Guardar como PDF del sistema operativo toma este título como nombre predeterminado.
 */
export function buildClinicalDocTitle(opts: ClinicalFileNameOptions = {}): string {
  return buildClinicalFileName({ ...opts, extension: null });
}

/**
 * Función de conveniencia equivalente a obtenerNombreArchivoFormato en Ache-Swift.
 */
export function obtenerNombreArchivoFormato(opts: ClinicalFileNameOptions = {}): string {
  const withExt = opts.withExtension !== false && (opts.extension != null || opts.withExtension === true);
  return buildClinicalFileName({
    ...opts,
    extension: withExt ? (opts.extension || 'pdf') : null
  });
}
