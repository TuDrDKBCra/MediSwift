import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import type { InsuranceTemplate, InsuranceTemplateField } from '../types/insuranceTemplate';
import { findHcCatalogField } from '../constants/hcFieldCatalog';
import { BRAND_LOCATION, BRAND_NAME } from '../constants/brandMeta';
import { HOSPITAL_NAME } from '../constants/hospitalBranding';
import { resolveActivePrintBranding } from '../types/printConfig';
import { formatPatientFullName } from './pdfFormHelpers';

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
}

export function stringifyHcValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'boolean') return val ? 'Sí' : '';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '';
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val)) return val.map(stringifyHcValue).filter(Boolean).join(', ');
  const rec = asRecord(val);
  if (typeof rec.texto === 'string') return rec.texto.trim();
  if (typeof rec.text === 'string') return rec.text.trim();
  if (typeof rec.descripcion === 'string') return rec.descripcion.trim();
  if (typeof rec.label === 'string') return rec.label.trim();
  return '';
}

function pick(...vals: unknown[]): string {
  for (const v of vals) {
    const s = stringifyHcValue(v);
    if (s) return s;
  }
  return '';
}

function nativeBag(patient: Patient, nota?: NotaMedicaNom004 | null): Record<string, unknown> {
  return {
    ...asRecord(patient.acheSwift?.data),
    ...asRecord(nota?.acheSwiftData),
  };
}

/** Puentes NOM-004 / ficha HIS → clave nativa, sin renombrar las claves internas. */
function fromNom004AndFicha(
  key: string,
  patient: Patient,
  profile: UserProfile | null | undefined,
  nota?: NotaMedicaNom004 | null,
): string {
  const hc = nota || patient.historiaClinicaNom004;
  const fullName = formatPatientFullName(patient) || patient.nombre || '';

  switch (key) {
    case 'nombres':
    case 'nombre':
      return pick(fullName, patient.nombre);
    case 'apellido_paterno':
      return pick(patient.apellidoPaterno);
    case 'apellido_materno':
      return pick(patient.apellidoMaterno);
    case 'expediente':
    case 'ficha_folio':
      return pick(patient.id);
    case 'edad':
      return pick(patient.edad);
    case 'fnac':
      return pick(patient.fechaNacimiento);
    case 'genero':
      return patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : pick(patient.sexo);
    case 'curp':
      return pick(patient.curp);
    case 'ocupacion':
      return pick(hc?.demograficos?.ocupacion, patient.ocupacion);
    case 'n_poliza':
      return pick(hc?.siniestro?.nPoliza, patient.poliza, patient['aseguradoraPoliza']);
    case 'n_siniestro':
      return pick(hc?.siniestro?.nSiniestro, patient.siniestro, patient['aseguradoraSiniestro']);
    case 'n_reporte':
      return pick(hc?.siniestro?.nReporte, patient['aseguradoraReporte'], patient['reporte']);
    case 'n_inciso':
      return pick(hc?.siniestro?.nInciso);
    case 'fecha_ocurrido':
      return pick(hc?.siniestro?.fechaOcurrido);
    case 'cinematica':
      return pick(hc?.siniestro?.cinematica, patient.mecanismo);
    case 'plan_tipo':
      return pick(hc?.siniestro?.planTipo);
    case 'causa_atencion_chubb':
      return pick(hc?.siniestro?.causaAtencion);
    case 'tipo_padecimiento':
      return pick(hc?.siniestro?.tipoPadecimiento);
    case 'referido':
      return pick(hc?.siniestro?.referido);
    case 'relacionado_otro':
      return pick(hc?.siniestro?.relacionadoOtro);
    case 'relacionado_otro_cual':
      return pick(hc?.siniestro?.relacionadoOtroCual);
    case 'cpt':
      return pick(hc?.siniestro?.cpt);
    case 'complicaciones':
      return pick(hc?.siniestro?.complicaciones);
    case 'incapacidad_tipo':
      return pick(hc?.siniestro?.incapacidadTipo);
    case 'incapacidad_inicio':
      return pick(hc?.siniestro?.incapacidadInicio);
    case 'incapacidad_termino':
      return pick(hc?.siniestro?.incapacidadTermino);
    case 'terapias_inicio':
      return pick(hc?.siniestro?.terapiasInicio);
    case 'cie10':
      return pick(hc?.codigoCie10);
    case 'motivo':
      return pick(hc?.motivoConsulta, patient.mecanismo);
    case 'padecimiento':
      return pick(hc?.padecimientoActual);
    case 'dx':
      return pick(hc?.diagnostico, typeof patient.diagnostico === 'string' ? patient.diagnostico : '');
    case 'estudios':
      return pick(hc?.estudiosAuxiliares);
    case 'plan':
      return pick(hc?.tratamientoPlan);
    case 'pronostico':
      return pick(hc?.pronostico);
    case 'alergias_lista':
      return pick(hc?.alergias);
    case 'ahf_otros':
      return pick(hc?.antecedentesHeredofamiliares);
    case 'apnp_otros':
      return pick(hc?.antecedentesPersonalesNoPatologicos);
    case 'app_otros':
      return pick(hc?.antecedentesPersonalesPatologicos);
    case 'go_otros':
      return pick(hc?.antecedentesGinecoObstetricos);
    case 'habitus':
    case 'ef_columna':
      return pick(hc?.exploracionFisica);
    case 'pa':
      return pick(patient.signosVitales?.ta);
    case 'fc':
      return pick(patient.signosVitales?.fc);
    case 'fr':
      return pick(patient.signosVitales?.fr);
    case 'temp':
      return pick(patient.signosVitales?.temp);
    case 'sato2':
      return pick(patient.signosVitales?.satO2);
    case 'med_nombre':
    case 'ficha_medico_sesion':
      return pick(profile?.nombre);
    case 'med_cedula':
      return pick(profile?.cedulaProfesional);
    case 'med_caracter':
      return pick(profile?.especialidad, 'Médico General');
    case 'med_estab':
    case 'ficha_hospital': {
      const b = resolveActivePrintBranding();
      return b.name || (b.isFlagship ? pick(HOSPITAL_NAME, BRAND_NAME) : '');
    }
    case 'ficha_lugar': {
      const b = resolveActivePrintBranding();
      return b.address || (b.isFlagship ? pick(BRAND_LOCATION) : '');
    }
    case 'ficha_nombre_completo':
      return fullName;
    default:
      return '';
  }
}

export function resolveMappedHcValue(
  mappedHcField: string | null | undefined,
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
): string {
  if (!mappedHcField) return '';
  const catalog = findHcCatalogField(mappedHcField);
  const bag = nativeBag(patient, nota);
  const native = stringifyHcValue(bag[mappedHcField]);
  if (native) return native;
  const bridged = fromNom004AndFicha(mappedHcField, patient, profile, nota);
  if (bridged) return bridged;
  if (catalog?.kind === 'boolean') {
    return stringifyHcValue(bag[mappedHcField]);
  }
  return '';
}

export function fillTemplateField(
  field: InsuranceTemplateField,
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
): string {
  return resolveMappedHcValue(field.mappedHcField, patient, profile, nota) || field.defaultValue || '';
}

export function fillTemplateValues(
  template: InsuranceTemplate,
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of template.fields) {
    out[field.id] = fillTemplateField(field, patient, profile, nota);
  }
  return out;
}
