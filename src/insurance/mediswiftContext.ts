/**
 * Adaptador MediSwift del motor de aseguradoras: Patient/Nota/Perfil → CanonicalContext plano.
 * (AcheSwift aporta su propio adaptador con `data.paciente/clinica/aseguradora/medico`; ver
 * docs/insurer-engine/ADAPTADOR-ACHESWIFT.md.)
 *
 * Las claves heredadas (HcSourceKey) conservan el valor de `resolveHcValue` salvo las
 * correcciones declaradas en LEGACY_KEY_CORRECTIONS.
 */
import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import { HC_SOURCE_OPTIONS, resolveHcValue } from '../utils/informeHcMap';
import { buildPadecimientoText, buildResumenMedico, clinicalNamePartsFor } from './nameHelpers';
import { calendarDateParts } from '../utils/datetime';
import { buildInformeExportFromHc, generateSoapSummaryFromHc } from '../utils/informeAcheSwiftParity';
import { resolveMappedHcValue } from '../utils/resolveMappedHcValue';
import { BRAND_ADDRESS } from '../constants/brandMeta';
import { HC_FIELD_CATALOG } from '../constants/hcFieldCatalog';
import { hcCanonicalKey } from '../engine/insurance/canonical-hc';
import { MARK_OFF, MARK_ON } from '../engine/insurance/transforms';
import { stripAutoTexts } from './autoText';
import { hcGet } from '../utils/informeAcheSwiftParity';
import type { CanonicalContext } from '../engine/insurance/schema';

/** Claves heredadas cuyo valor se CORRIGE respecto de resolveHcValue (v1). */
export const LEGACY_KEY_CORRECTIONS = ['resumenMedico', 'siniestro', 'poliza'] as const;

function s(v: unknown): string {
  return String(v ?? '').trim();
}
function pick(...vals: unknown[]): string {
  for (const v of vals) {
    const t = s(v);
    if (t) return t;
  }
  return '';
}
function fold(raw: string): string {
  return raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function mark(on: boolean, decided: boolean): string {
  if (!decided) return '';
  return on ? MARK_ON : MARK_OFF;
}

export function buildCanonicalContext(
  patientIn: Patient,
  profile?: UserProfile | null,
  notaIn?: NotaMedicaNom004 | null,
): CanonicalContext {
  // Los textos automáticos de la HC («Pendiente de integrar», «Bueno»…) no llegan al informe.
  const { patient, nota } = stripAutoTexts(patientIn, notaIn);
  const hc = nota || patient.historiaClinicaNom004;
  const sin = hc?.siniestro;
  const ctx: Record<string, string> = {};

  // 1) Claves heredadas — mismo valor que la v1
  for (const o of HC_SOURCE_OPTIONS) {
    if (o.key) ctx[o.key] = resolveHcValue(o.key, patient, profile);
  }

  // 2) Correcciones sobre claves heredadas
  // siniestro/póliza: HC nativa (siniestro.* y bolsa AcheSwift) primero, luego los campos del paciente
  ctx.siniestro = pick(sin?.nSiniestro, hcGet(patient, hc || undefined, 'n_siniestro'), patient.siniestro);
  ctx.poliza = pick(sin?.nPoliza, hcGet(patient, hc || undefined, 'n_poliza'), patient.poliza);
  ctx.resumenMedico = buildResumenMedico(patient, hc || undefined); // la v1 duplicaba los signos vitales

  // 3) Claves nuevas
  const parts = clinicalNamePartsFor(patient);
  ctx.apellidos = [parts.apellidoPaterno, parts.apellidoMaterno].filter(Boolean).join(' ');
  ctx.nombres = parts.nombres;
  ctx.residenciaPaciente = s(hc?.demograficos?.direccion);
  ctx.reporte = pick(sin?.nReporte, hcGet(patient, hc || undefined, 'n_reporte'));
  ctx.inciso = pick(sin?.nInciso, hcGet(patient, hc || undefined, 'n_inciso'));

  const ocu = calendarDateParts(sin?.fechaOcurrido, false);
  ctx.fechaOcurridoDd = ocu?.dd || '';
  ctx.fechaOcurridoMm = ocu?.mm || '';
  ctx.fechaOcurridoYyyy = ocu?.yyyy || '';
  const ini = ocu || calendarDateParts(patient.fechaIngreso);
  ctx.fechaInicioDd = ini?.dd || '';
  ctx.fechaInicioMm = ini?.mm || '';
  ctx.fechaInicioYyyy = ini?.yyyy || '';
  ctx.fechaInicio = ini ? `${ini.dd}/${ini.mm}/${ini.yyyy}` : '';

  // Cinemática: si hay texto, marca la que coincide y apaga las demás; sin dato no marca nada.
  const cin = fold(s(sin?.cinematica));
  const cinKnown: Array<[string, RegExp]> = [
    ['cinematicaColision', /colisi/], ['cinematicaAtropello', /atrop/], ['cinematicaVolcadura', /volc/],
    ['cinematicaCaida', /caid/], ['cinematicaRobo', /robo/],
  ];
  const anyCin = cinKnown.some(([, re]) => re.test(cin));
  for (const [k, re] of cinKnown) ctx[k] = mark(re.test(cin), Boolean(cin));
  ctx.cinematicaOtro = mark(Boolean(cin) && !anyCin, Boolean(cin));

  // Plan de manejo
  const plan = fold(s(sin?.planTipo));
  const planKnown = /hospital|quirurg|medic/.test(plan);
  const hasPlanText = Boolean(s(hc?.tratamientoPlan) || s(hc?.pronostico));
  const planKey = planKnown ? (/hospital/.test(plan) ? 'h' : /quirurg/.test(plan) ? 'q' : 'm') : hasPlanText ? 'm' : '';
  ctx.planMedico = mark(planKey === 'm', Boolean(planKey));
  ctx.planHospitalario = mark(planKey === 'h', Boolean(planKey));
  ctx.planQuirurgico = mark(planKey === 'q', Boolean(planKey));

  // Tipo de padecimiento (sin dato: se respeta el prellenado de la plantilla)
  const tp = fold(s(sin?.tipoPadecimiento));
  const tpKnown = /congen|adquir|agud|cronic/.test(tp);
  ctx.tipoPadecimientoCongenito = mark(/congen/.test(tp), tpKnown);
  ctx.tipoPadecimientoAdquirido = mark(/adquir/.test(tp), tpKnown);
  ctx.tipoPadecimientoAgudo = mark(/agud/.test(tp), tpKnown);
  ctx.tipoPadecimientoCronico = mark(/cronic/.test(tp), tpKnown);

  const rel = fold(s(sin?.relacionadoOtro));
  const relYes = /^(si|true|1|yes)$/.test(rel);
  const relNo = /^(no|false|0)$/.test(rel);
  ctx.relacionadoOtroSi = mark(relYes, relYes || relNo);
  ctx.relacionadoOtroNo = mark(relNo, relYes || relNo);
  ctx.referidoPor = s(sin?.referido);

  // Resúmenes concisos de la HC nativa (misma prosa que ya usan los rellenadores v1 y la vista en vivo)
  const informe = buildInformeExportFromHc(patient, profile ?? null, hc || undefined);
  ctx.antecedentesPatologicosLinea = pick(informe.clinica.app, hc?.antecedentesPersonalesPatologicos);
  ctx.antecedentesNoPatologicosResumen = pick(informe.clinica.apnp, hc?.antecedentesPersonalesNoPatologicos);
  ctx.antecedentesGinecoObstetricosResumen = pick(informe.clinica.go, hc?.antecedentesGinecoObstetricos);
  ctx.resumenNarrativo = generateSoapSummaryFromHc(patient, hc || undefined).join('\n\n');
  const ped = hc?.pediatrico;
  const perinatal: Array<[string, unknown]> = [
    ['Gesta', ped?.gesta], ['CPN', ped?.cpn], ['Semanas de gestación', ped?.semanasGestacion],
    ['Tipo de parto', ped?.tipoParto], ['Apgar', ped?.apgar], ['Silverman', ped?.silverman],
    ['Peso al nacer', ped?.pesoNacer], ['Talla al nacer', ped?.tallaNacer],
    ['Complicaciones', ped?.complicacionesPerinatales],
  ];
  ctx.antecedentesPerinatales = perinatal.filter(([, v]) => s(v)).map(([k, v]) => `${k}: ${s(v)}`).join('. ');
  ctx.signosYSintomas = buildPadecimientoText(patient, hc || undefined);
  ctx.hospitalDireccion = BRAND_ADDRESS;
  ctx.medicoRfc = pick(profile?.rfc, hcGet(patient, hc || undefined, 'med_rfc'));
  ctx.medicoCelular = pick(profile?.celular, hcGet(patient, hc || undefined, 'med_celular'));

  // Chubb pág. 2 — CPT, inicio de tratamiento, incapacidad y hospitalización (vacío si no hay dato)
  ctx.codigoCpt = pick(sin?.cpt, hcGet(patient, hc || undefined, 'cpt'));
  const atencion = calendarDateParts(patient.fechaIngreso, false);
  const hasTreatment = Boolean(s(hc?.tratamientoPlan));
  ctx.tratamientoInicioDd = hasTreatment ? atencion?.dd || '' : '';
  ctx.tratamientoInicioMm = hasTreatment ? atencion?.mm || '' : '';
  ctx.tratamientoInicioYyyy = hasTreatment ? atencion?.yyyy || '' : '';

  const incTipo = fold(pick(sin?.incapacidadTipo, hcGet(patient, hc || undefined, 'incapacidad_tipo')));
  ctx.incapacidadTemporal = mark(/temporal/.test(incTipo), /temporal|permanente/.test(incTipo));
  ctx.incapacidadPermanente = mark(/permanente/.test(incTipo), /temporal|permanente/.test(incTipo));
  const setDate = (prefix: string, raw: string) => {
    const p = calendarDateParts(raw, false);
    ctx[`${prefix}Dd`] = p?.dd || ''; ctx[`${prefix}Mm`] = p?.mm || ''; ctx[`${prefix}Yyyy`] = p?.yyyy || '';
  };
  setDate('incapacidadInicio', pick(sin?.incapacidadInicio, hcGet(patient, hc || undefined, 'incapacidad_inicio')));
  setDate('incapacidadTermino', pick(sin?.incapacidadTermino, hcGet(patient, hc || undefined, 'incapacidad_termino')));
  setDate('terapiasInicio', pick(sin?.terapiasInicio, hcGet(patient, hc || undefined, 'terapias_inicio')));

  // Hospitalización: solo si hubo internamiento (no ambulatorio)
  const stays = (patient.hospitalizaciones ?? []).filter((h) => !h.ambulatorio && h.fechaIngreso);
  const stay = [...stays].sort((a, b) => String(b.fechaIngreso).localeCompare(String(a.fechaIngreso)))[0];
  const hospitalized = Boolean(stay) || patient.estado === 'Hospitalizado' || (patient.hospitalizado === true && !patient.esAmbulatorio);
  const timeOf = (raw?: string): { hh: string; mi: string } => {
    const m = String(raw ?? '').match(/(?:T|\s)(\d{2}):(\d{2})/) || String(raw ?? '').match(/^(\d{1,2}):(\d{2})/);
    return m ? { hh: m[1].padStart(2, '0'), mi: m[2] } : { hh: '', mi: '' };
  };
  const ingresoRaw = stay?.fechaIngreso || (hospitalized ? patient.fechaIngreso : '');
  const ingresoDate = calendarDateParts(ingresoRaw, false);
  const ingresoTime = timeOf(ingresoRaw).hh ? timeOf(ingresoRaw) : timeOf(patient.horaRecepcion);
  ctx.hospIngresoDd = ingresoDate?.dd || ''; ctx.hospIngresoMm = ingresoDate?.mm || ''; ctx.hospIngresoYyyy = ingresoDate?.yyyy || '';
  ctx.hospIngresoHora = ingresoDate ? ingresoTime.hh : ''; ctx.hospIngresoMin = ingresoDate ? ingresoTime.mi : '';
  const egresoDate = calendarDateParts(stay?.fechaEgreso, false);
  const egresoTime = timeOf(stay?.fechaEgreso);
  ctx.hospEgresoDd = egresoDate?.dd || ''; ctx.hospEgresoMm = egresoDate?.mm || ''; ctx.hospEgresoYyyy = egresoDate?.yyyy || '';
  ctx.hospEgresoHora = egresoDate ? egresoTime.hh : ''; ctx.hospEgresoMin = egresoDate ? egresoTime.mi : '';

  // 4) Los 184 campos de la HC nativa (+ ficha): hc.<clave>
  for (const f of HC_FIELD_CATALOG) {
    ctx[hcCanonicalKey(f.key)] = resolveMappedHcValue(f.key, patient, profile, nota);
  }

  // 5) Datos de póliza en STANDBY: no se llenan (punto de extensión: ver seguro.* en canonical.ts)
  return ctx;
}
