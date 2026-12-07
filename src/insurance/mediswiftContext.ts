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
import { patientSexo } from '../utils/pdfFormHelpers';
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
  ctx.ocupacion = pick(hc?.demograficos?.ocupacion, hcGet(patient, hc || undefined, 'ocupacion'), patient.ocupacion);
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

  // Causa de atención CHUBB 2026 (Embarazo / Enfermedad / Accidente)
  const causaExp = fold(pick(sin?.causaAtencion, hcGet(patient, hc || undefined, 'causa_atencion_chubb')));
  const causaBag = fold(
    [
      s(hc?.motivoConsulta),
      s(patient.mecanismo),
      s(hc?.diagnostico),
      typeof patient.diagnostico === 'string' ? patient.diagnostico : '',
      s(hc?.padecimientoActual),
      s(sin?.cinematica),
    ]
      .filter(Boolean)
      .join(' '),
  );
  let isCausaEmb = false;
  let isCausaEnf = false;
  let isCausaAcc = false;
  if (/embaraz/.test(causaExp)) isCausaEmb = true;
  else if (/acciden/.test(causaExp)) isCausaAcc = true;
  else if (/enferm/.test(causaExp)) isCausaEnf = true;
  else if (causaBag) {
    if (/embaraz|gesta|puerper|parto|cesarea|obstet/.test(causaBag)) isCausaEmb = true;
    else if (
      Boolean(cin) ||
      /accident|choque|colisi|atropell|volcad|caid|traumat|esguince|fractura|contusi|herida|lesion|vial|automov/.test(
        causaBag,
      )
    ) {
      isCausaAcc = true;
    } else {
      isCausaEnf = true;
    }
  }
  const hasCausa = isCausaEmb || isCausaEnf || isCausaAcc;
  ctx.causaAtencionEmbarazo = mark(isCausaEmb, hasCausa);
  ctx.causaAtencionEnfermedad = mark(isCausaEnf, hasCausa);
  ctx.causaAtencionAccidente = mark(isCausaAcc, hasCausa);

  // Plan de manejo
  const plan = fold(s(sin?.planTipo));
  const planKnown = /hospital|quirurg|medic/.test(plan);
  const hasPlanText = Boolean(s(hc?.tratamientoPlan) || s(hc?.pronostico));
  const planKey = planKnown ? (/hospital/.test(plan) ? 'h' : /quirurg/.test(plan) ? 'q' : 'm') : hasPlanText ? 'm' : '';
  ctx.planMedico = mark(planKey === 'm', Boolean(planKey));
  ctx.planHospitalario = mark(planKey === 'h', Boolean(planKey));
  ctx.planQuirurgico = mark(planKey === 'q', Boolean(planKey));

  // Tipo de padecimiento (sin dato: se respeta el prellenado de la plantilla)
  const tp = fold(pick(sin?.tipoPadecimiento, hcGet(patient, hc || undefined, 'tipo_padecimiento')));
  const tpKnown = /congen|adquir|agud|cronic/.test(tp);
  ctx.tipoPadecimientoCongenito = mark(/congen/.test(tp), tpKnown);
  ctx.tipoPadecimientoAdquirido = mark(/adquir/.test(tp), tpKnown);
  ctx.tipoPadecimientoAgudo = mark(/agud/.test(tp), tpKnown);
  ctx.tipoPadecimientoCronico = mark(/cronic/.test(tp), tpKnown);

  const rel = fold(pick(sin?.relacionadoOtro, hcGet(patient, hc || undefined, 'relacionado_otro')));
  const relYes = /^(si|true|1|yes)$/.test(rel);
  const relNo = /^(no|false|0)$/.test(rel);
  ctx.relacionadoOtroSi = mark(relYes, relYes || relNo);
  ctx.relacionadoOtroNo = mark(relNo, relYes || relNo);
  ctx.relacionadoOtroCual = pick(sin?.relacionadoOtroCual, hcGet(patient, hc || undefined, 'relacionado_otro_cual'));

  const refRaw = pick(sin?.referido, hcGet(patient, hc || undefined, 'referido'));
  const refFold = fold(refRaw);
  const refIsNo = /^(no|neg|negado|ninguno)$/.test(refFold);
  const refIsSi = Boolean(refRaw) && !refIsNo;
  ctx.referidoSi = mark(refIsSi, refIsSi || refIsNo);
  ctx.referidoNo = mark(refIsNo, refIsSi || refIsNo);
  ctx.referidoCual = refIsSi ? refRaw : '';
  ctx.referidoPor = refIsSi ? refRaw : '';

  // Resúmenes concisos de la HC nativa (misma prosa que ya usan los rellenadores v1 y la vista en vivo)
  const informe = buildInformeExportFromHc(patient, profile ?? null, hc || undefined);
  const isMale = patientSexo(patient) === 'M' || fold(s(hc?.demograficos?.genero)) === 'masculino';
  ctx.antecedentesPatologicosLinea = pick(informe.clinica.app, hc?.antecedentesPersonalesPatologicos);
  ctx.antecedentesNoPatologicosResumen = pick(informe.clinica.apnp, hc?.antecedentesPersonalesNoPatologicos);
  ctx.antecedentesGinecoObstetricosResumen = isMale ? '' : pick(informe.clinica.go, hc?.antecedentesGinecoObstetricos);
  if (isMale) ctx.antecedentesGinecoObstetricos = '';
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

  // Chubb — CPT, fecha de diagnóstico, complicaciones, inicio de tratamiento, incapacidad y hospitalización
  ctx.codigoCpt = pick(sin?.cpt, hcGet(patient, hc || undefined, 'cpt'));
  const atencion = calendarDateParts(hcGet(patient, hc || undefined, 'fecha_hc') || patient.fechaIngreso, false);
  const hasDx = Boolean(s(ctx.diagnostico) || s(ctx.codigoCie10));
  ctx.fechaDiagnosticoDd = hasDx ? atencion?.dd || '' : '';
  ctx.fechaDiagnosticoMm = hasDx ? atencion?.mm || '' : '';
  ctx.fechaDiagnosticoYyyy = hasDx ? atencion?.yyyy || '' : '';

  const pronRaw = s(hc?.pronostico);
  const compExplicit = pick(sin?.complicaciones, hcGet(patient, hc || undefined, 'complicaciones'));
  const hasAdvPron = /complicac|reservad|malo|grave|torpid|secuela|infecci|dehiscen|hemorrag/i.test(fold(pronRaw));
  ctx.complicaciones = compExplicit || (hasAdvPron ? pronRaw : '');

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

  // PEMEX / AMHI — Derechohabiencia, causas de atención, estancia, familiares y exploración
  ctx.claveAfiliacion = pick(
    hcGet(patient, hc || undefined, 'clave_afiliacion'),
    patient.poliza,
    sin?.nPoliza,
    patient.siniestro,
    sin?.nSiniestro,
  );
  const par = fold(pick(patient.parentesco, hcGet(patient, hc || undefined, 'parentesco'), hcGet(patient, hc || undefined, 'derechohabiente')));
  const isConyuge = /conyuge|espos/.test(par);
  const isHijo = /hijo|hija/.test(par);
  const isPadre = /padre|madre/.test(par);
  const isTitular = !isConyuge && !isHijo && !isPadre;
  ctx.derechohabienteTitular = mark(isTitular, Boolean(par) || Boolean(ctx.claveAfiliacion));
  ctx.derechohabienteConyuge = mark(isConyuge, Boolean(par));
  ctx.derechohabienteHijos = mark(isHijo, Boolean(par));
  ctx.derechohabientePadres = mark(isPadre, Boolean(par));

  const dom = s(hc?.demograficos?.direccion) || s(patient.direccion);
  const tel = s(patient.telefono) || s(patient.celular);
  ctx.domicilioTelefono = [dom, tel ? `Tel: ${tel}` : ''].filter(Boolean).join(' · ');

  const causaRaw = fold(pick(patient.mecanismo, hc?.motivoConsulta, patient.motivoConsulta));
  const isAccidente = Boolean(cin) || /accidente|trauma|choque|caida|golpe/.test(causaRaw);
  const isCirugia = planKey === 'q' || /cirug|qx|laparo|operac/.test(causaRaw);
  const isUrg = /urgenc/.test(causaRaw) || patient.servicio === 'Urgencias';
  const isAmbulancia = /ambulan/.test(causaRaw);
  const isOxigeno = /oxigen/.test(causaRaw);
  ctx.causaAmbulancia = mark(isAmbulancia, isAmbulancia);
  ctx.causaTxMedico = mark(!isCirugia && !isAccidente, true);
  ctx.causaCirugiaProgramada = mark(isCirugia && !isUrg, isCirugia);
  ctx.causaCirugiaUrgencia = mark(isCirugia && isUrg, isCirugia);
  ctx.causaOxigeno = mark(isOxigeno, isOxigeno);
  ctx.causaAccidente = mark(isAccidente, isAccidente);

  ctx.familiarResponsable = pick(
    patient.contactoEmergencia,
    hcGet(patient, hc || undefined, 'familiar_responsable'),
    hcGet(patient, hc || undefined, 'contacto_emergencia'),
  );
  ctx.familiarTelefono = pick(
    patient.telefonoEmergencia,
    hcGet(patient, hc || undefined, 'familiar_telefono'),
    hcGet(patient, hc || undefined, 'telefono_emergencia'),
  );

  ctx.exploracionEstudios = [
    s(hc?.exploracionFisica),
    s(hc?.estudiosAuxiliares) ? `ESTUDIOS AUXILIARES:\n${s(hc?.estudiosAuxiliares)}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const compText = s(hc?.pronostico);
  const hasComp = /complicac|reservad|malo|torpid/.test(fold(compText));
  ctx.complicacionesSi = mark(hasComp, Boolean(compText));
  ctx.complicacionesNo = mark(!hasComp && Boolean(compText), Boolean(compText));
  ctx.descripcionComplicaciones = hasComp ? compText : '';
  ctx.observaciones = pick(hcGet(patient, hc || undefined, 'observaciones'), hc?.interrogatorioAparatosSistemas);

  const isAmb = Boolean(patient.esAmbulatorio) || patient.tipoAtencion === 'Ambulatorio' || !hospitalized;
  ctx.estanciaUrgencia = mark(patient.servicio === 'Urgencias' || isUrg, true);
  ctx.estanciaHospitalaria = mark(hospitalized && !isAmb, true);
  ctx.estanciaAmbulatoria = mark(isAmb && patient.servicio !== 'Urgencias', true);

  // 4) Los 184 campos de la HC nativa (+ ficha): hc.<clave>
  for (const f of HC_FIELD_CATALOG) {
    ctx[hcCanonicalKey(f.key)] = resolveMappedHcValue(f.key, patient, profile, nota);
  }

  // 4b) Campos adicionales dinámicos del formato de aseguradora capturados en HC (aseg_dyn_*)
  const dynSources: Record<string, unknown> = {
    ...((patient.acheSwift?.data as Record<string, unknown>) || {}),
    ...((hc?.acheSwiftData as Record<string, unknown>) || {}),
  };
  for (const [k, rawVal] of Object.entries(dynSources)) {
    if (!k.startsWith('aseg_dyn_')) continue;
    const strVal = s(rawVal);
    if (strVal) {
      ctx[k] = strVal;
      ctx[`hc.${k}`] = strVal;
    }
  }

  // 5) Datos de póliza en STANDBY: no se llenan (punto de extensión: ver seguro.* en canonical.ts)
  return ctx;
}
