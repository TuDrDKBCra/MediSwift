import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import type { Patient } from '../../../types';
import type {
  NotaMedicaNom004,
  AhfStructured,
  ApnpStructured,
  AppStructured,
  AgoStructured,
  IpasStructured,
  EfStructured,
  SomatometriaInfo,
  SiniestroAseguradoraInfo,
  DemograficosExtra,
} from '../../../types/nom004';
import type { UserProfile } from '../../../types/auth';
import type { AcheSwiftHistoriaClinicaData } from './types';
import { SomatometryEngine } from '../../../services/clinicalEngine/somatometry';
import { HOSPITAL_NAME, HOSPITAL_ADDRESS } from '../../../constants/hospitalBranding';
import { ageFromBirthDate } from '../../../utils/datetime';
import {
  overlayNonEmpty,
  applyAcheSwiftIdentityGuards,
  mergePatientSignos,
  firstNonEmpty,
  firstVitalText,
} from '../../../utils/hydrateAcheSwiftSheet';
import { clinicalNameParts } from '../../../utils/pdfFormHelpers';
import { resolveClinicalDoctor } from '../../../utils/resolveClinicalDoctor';
import {
  clinicalInstitutionService,
  INSTITUTION_CHANGED_EVENT,
} from '../../../services/clinicalInstitutionService';
import {
  findCanonicalInsurerEntry,
  getAcheSwiftInsurerCatalog,
  getInsurerDisplayLabel,
} from '../../../constants/catalogs';


export const CLINICAL_SMART_PHRASES: Record<string, { title: string; text: string; targetField: keyof NotaMedicaNom004 }> = {
  '.efnormal': {
    title: 'Exploración Física General Normal',
    text: 'Paciente consciente, orientado en sus tres esferas neurológicas, normocéfalo, pupilas isocóricas y normorreflécticas. Cuello cilíndrico sin adenomegalias. Tórax simétrico, ruidos cardiacos rítmicos sin soplos, campos pulmonares bien ventilados sin estertores. Abdomen blando, depresible, no doloroso a la palpación, sin visceromegalias, peristalsis normoactiva. Extremidades íntegras, simétricas, pulsos periféricos presentes y llenado capilar inmediato.',
    targetField: 'exploracionFisica',
  },
  '.faringo': {
    title: 'Exploración Faríngea / Faringoamigdalitis',
    text: 'Faringe hiperémica con amígdalas eutróficas, presencia de exudado blanquecino no confluente, úvula central y simétrica, sin datos de compromiso de la vía aérea.',
    targetField: 'exploracionFisica',
  },
  '.abdomen': {
    title: 'Exploración Abdominal sin Irritación',
    text: 'Abdomen plano, blando, depresible, dolor leve a la palpación media en marco colónico, sin datos de irritación peritoneal, signos de Murphy y McBurney negativos, ruidos peristálticos presentes de buen tono y frecuencia.',
    targetField: 'exploracionFisica',
  },
  '.neuro': {
    title: 'Exploración Neurológica Íntegra (Glasgow 15)',
    text: 'Alerta, orientado en persona, tiempo y espacio (Glasgow 15/15). Pares craneales I-XII íntegros. Fuerza muscular 5/5 y sensibilidad conservada en las 4 extremidades. Reflejos osteotendinosos normoactivos (++), sin signos meníngeos ni focalización neurológica.',
    targetField: 'exploracionFisica',
  },
  '.cardio': {
    title: 'Exploración Cardiopulmonar Normal',
    text: 'Ruidos cardiacos rítmicos de buen tono e intensidad, sin soplos, frotes ni galope. Campos pulmonares limpios y bien ventilados sin síndrome pleuropulmonar. Pulsos periféricos sincrónicos y simétricos, sin edema de miembros inferiores.',
    targetField: 'exploracionFisica',
  },
  '.control': {
    title: 'Consulta de Control y Evolución Favorable',
    text: 'Paciente acude a consulta de control y seguimiento. Refiere evolución clínica favorable con apego terapéutico adecuado. Niega sintomatología agregada, datos de alarma o efectos adversos a medicamentos.',
    targetField: 'padecimientoActual',
  },
  '.trauma': {
    title: 'Valoración de Traumatismo Leve',
    text: 'Paciente consciente, alerta, escala de Glasgow 15 puntos. Sin compromiso cardiorrespiratorio evidente. Zona de contusión con dolor a la palpación, arcos de movilidad conservados, sin deformidades óseas evidentes, pulsos distales conservados.',
    targetField: 'exploracionFisica',
  },
  '.alta': {
    title: 'Plan de Egreso y Datos de Alarma',
    text: 'Paciente hemodinámicamente estable, afebril, tolerando vía oral y deambulando sin complicaciones. Se explican ampliamente datos de alarma para acudir a urgencias de inmediato y se entrega receta e indicaciones médicas por escrito.',
    targetField: 'tratamientoPlan',
  },
};

export function expandClinicalSmartPhrases(input: string): string {
  if (!input || !input.includes('.')) return input;
  let out = input;
  for (const [code, item] of Object.entries(CLINICAL_SMART_PHRASES)) {
    const escaped = code.replace('.', '\\.');
    const rx = new RegExp(escaped + '(?=\\s|$)', 'gi');
    if (rx.test(out)) {
      out = out.replace(rx, item.text);
    }
  }
  return out;
}

const setIfBlank = (curr: string | undefined | null, def: string): string =>
  curr != null && String(curr).trim() !== '' ? String(curr) : def;

/**
 * Función canónica de Autollenado Negativo No Destructivo para AcheSwift Historia Clínica
 */
export function autorellenarNegadosAcheSwift(
  nota: NotaMedicaNom004,
  patient?: Patient,
): NotaMedicaNom004 {
  const isMasculino =
    patient?.sexo === 'M' ||
    nota.demograficos?.genero === 'Masculino' ||
    (patient as any)?.genero === 'Masculino';

  // 1. AHF
  const currentAhf = nota.ahfStructured || {};
  const updatedAhf: AhfStructured = {
    dm: setIfBlank(currentAhf.dm, 'NEG'),
    hta: setIfBlank(currentAhf.hta, 'NEG'),
    cardio: setIfBlank(currentAhf.cardio, 'NEG'),
    tiroides: setIfBlank(currentAhf.tiroides, 'NEG'),
    ca: setIfBlank(currentAhf.ca, 'NEG'),
    nefro: setIfBlank(currentAhf.nefro, 'NEG'),
    mental: setIfBlank(currentAhf.mental, 'NEG'),
    tb: setIfBlank(currentAhf.tb, 'NEG'),
    asma: setIfBlank(currentAhf.asma, 'NEG'),
    otros: setIfBlank(currentAhf.otros, 'NEG'),
  };

  // 2. APNP
  const currentApnp = nota.apnpStructured || {};
  const updatedApnp: ApnpStructured = {
    higiene: setIfBlank(currentApnp.higiene, 'Adecuada'),
    alim: setIfBlank(currentApnp.alim, 'Adecuada'),
    bano: setIfBlank(currentApnp.bano, 'Diario'),
    dientes: setIfBlank(currentApnp.dientes, 'Adecuada'),
    ropa: setIfBlank(currentApnp.ropa, 'Adecuada'),
    vivienda: setIfBlank(currentApnp.vivienda, 'Adecuada'),
    hab: setIfBlank(currentApnp.hab, 'Buenos'),
    zona: setIfBlank(currentApnp.zona, 'Urbana'),
    tabaco: setIfBlank(currentApnp.tabaco, 'Niega'),
    alcohol: setIfBlank(currentApnp.alcohol, 'Niega'),
    drogas: setIfBlank(currentApnp.drogas, 'Niega'),
    otros: setIfBlank(currentApnp.otros, 'NEG'),
  };

  // 3. APP
  const currentApp = nota.appStructured || {};
  const updatedApp: AppStructured = {
    cirugias: setIfBlank(currentApp.cirugias, 'Niega'),
    hosp: setIfBlank(currentApp.hosp, 'Niega'),
    dm: setIfBlank(currentApp.dm, 'Niega'),
    hta: setIfBlank(currentApp.hta, 'Niega'),
    tiroides: setIfBlank(currentApp.tiroides, 'Niega'),
    ca: setIfBlank(currentApp.ca, 'Niega'),
    alergias: setIfBlank(currentApp.alergias, 'Niega'),
    trauma: setIfBlank(currentApp.trauma, 'Niega'),
    transf: setIfBlank(currentApp.transf, 'Niega'),
    infec: setIfBlank(currentApp.infec, 'Niega'),
    meds: setIfBlank(currentApp.meds, 'Niega'),
    otros: setIfBlank(currentApp.otros, 'Niega'),
  };

  // 4. AGO (Regla de Género Dinámica)
  const currentAgo = nota.agoStructured || {};
  let updatedAgo: AgoStructured;

  if (isMasculino) {
    updatedAgo = {
      menarca: 'No aplica',
      ciclos: 'No aplica',
      fum: 'No aplica',
      ivsa: 'No aplica',
      g: 'No aplica',
      p: 'No aplica',
      c: 'No aplica',
      a: 'No aplica',
      ect: 'No aplica',
      parejas: 'No aplica',
      mac: 'No aplica',
      meno: 'No aplica',
      pap: 'No aplica',
      papRes: 'No aplica',
      emb: 'No aplica',
      fpp: 'No aplica',
      otros: 'No aplica',
    };
  } else {
    updatedAgo = {
      menarca: setIfBlank(currentAgo.menarca, 'N/A'),
      ciclos: setIfBlank(currentAgo.ciclos, 'N/A'),
      fum: currentAgo.fum || '',
      ivsa: setIfBlank(currentAgo.ivsa, 'N/A'),
      g: setIfBlank(currentAgo.g, '0'),
      p: setIfBlank(currentAgo.p, '0'),
      c: setIfBlank(currentAgo.c, '0'),
      a: setIfBlank(currentAgo.a, '0'),
      ect: setIfBlank(currentAgo.ect, 'Niega'),
      parejas: setIfBlank(currentAgo.parejas, 'N/A'),
      mac: setIfBlank(currentAgo.mac, 'N/A'),
      meno: setIfBlank(currentAgo.meno, 'N/A'),
      pap: setIfBlank(currentAgo.pap, 'N/A'),
      papRes: setIfBlank(currentAgo.papRes, 'N/A'),
      emb: setIfBlank(currentAgo.emb, 'Niega'),
      fpp: currentAgo.fpp || '',
      otros: setIfBlank(currentAgo.otros, 'NEG'),
    };
  }

  // 5. IPAS Detalle
  const currentIpas = nota.ipasStructured || {};
  const updatedIpas: IpasStructured = {
    digestivo: setIfBlank(currentIpas.digestivo, 'NEGADO'),
    respiratorio: setIfBlank(currentIpas.respiratorio, 'NEGADO'),
    cardiovascular: setIfBlank(currentIpas.cardiovascular, 'NEGADO'),
    genitourinario: setIfBlank(currentIpas.genitourinario, 'NEGADO'),
    nervioso: setIfBlank(currentIpas.nervioso, 'NEGADO'),
    musculoEsqueletico: setIfBlank(currentIpas.musculoEsqueletico, 'NEGADO'),
    endocrino: setIfBlank(currentIpas.endocrino, 'NEGADO'),
    piel: setIfBlank(currentIpas.piel, 'NEGADO'),
    hematoLinfatico: setIfBlank(currentIpas.hematoLinfatico, 'NEGADO'),
  };

  // 6. Exploración Física Regional
  const currentEf = nota.efStructured || {};
  const updatedEf: EfStructured = {
    habitus: setIfBlank(
      currentEf.habitus,
      'Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno.',
    ),
    piel: setIfBlank(currentEf.piel, 'Sin alteraciones'),
    cabeza: setIfBlank(currentEf.cabeza, 'Sin alteraciones'),
    torax: setIfBlank(currentEf.torax, 'Sin alteraciones'),
    cardiovascular: setIfBlank(currentEf.cardiovascular, 'Sin alteraciones'),
    abdomen: setIfBlank(currentEf.abdomen, 'Sin alteraciones'),
    genitales: setIfBlank(currentEf.genitales, 'Sin alteraciones'),
    extremidades: setIfBlank(currentEf.extremidades, 'Sin alteraciones'),
    neurologico: setIfBlank(currentEf.neurologico, 'Sin alteraciones'),
    columna: setIfBlank(currentEf.columna, 'Sin alteraciones'),
  };

  // 7. Macros consolidados y conclusiones
  return {
    ...nota,
    ahfStructured: updatedAhf,
    apnpStructured: updatedApnp,
    appStructured: updatedApp,
    agoStructured: updatedAgo,
    ipasStructured: updatedIpas,
    efStructured: updatedEf,
    alergias: setIfBlank(nota.alergias, 'Negadas'),
    antecedentesHeredofamiliares: setIfBlank(
      nota.antecedentesHeredofamiliares,
      'Heredofamiliares interrogados y negados para diabetes mellitus, hipertensión arterial, cardiopatías, nefropatías, neoplasias o enfermedades infectocontagiosas de relevancia.',
    ),
    antecedentesPersonalesNoPatologicos: setIfBlank(
      nota.antecedentesPersonalesNoPatologicos,
      'Habitación con servicios básicos completos. Hábitos higiénico-dietéticos adecuados. Toxicomanías interrogadas y negadas (tabaquismo, alcoholismo, drogas ilícitas negados).',
    ),
    antecedentesPersonalesPatologicos: setIfBlank(
      nota.antecedentesPersonalesPatologicos,
      'Patologías crónico-degenerativas, quirúrgicos, traumáticos, alérgicos y transfusionales interrogados y negados.',
    ),
    antecedentesGinecoObstetricos: isMasculino
      ? 'No aplica · Paciente masculino'
      : setIfBlank(nota.antecedentesGinecoObstetricos, 'G:0 P:0 C:0 A:0. Sin antecedentes gineco-obstétricos patológicos.'),
    interrogatorioAparatosSistemas: setIfBlank(
      nota.interrogatorioAparatosSistemas,
      'Interrogatorio por aparatos y sistemas sin sintomatología aguda ni antecedentes de relevancia referidos (NEGADO en todos los sistemas).',
    ),
    exploracionFisica: setIfBlank(
      nota.exploracionFisica,
      'Habitus exterior: edad aparente igual a cronológica. Exploración física segmentaria sin alteraciones.',
    ),
    estudiosAuxiliares: setIfBlank(nota.estudiosAuxiliares, 'Ninguno por el momento'),
    diagnostico: setIfBlank(nota.diagnostico, 'Pendiente de integrar'),
    pronostico: setIfBlank(nota.pronostico, 'Bueno'),
    tratamientoPlan: setIfBlank(nota.tratamientoPlan, 'Medidas generales, vigilancia y revaloración'),
    acheSwiftData: {
      ...(nota.acheSwiftData || {}),
      pronostico_fund: setIfBlank(nota.acheSwiftData?.pronostico_fund, 'Según hallazgos clínicos actuales'),
      dig_det: updatedIpas.digestivo,
      resp_det: updatedIpas.respiratorio,
      cv_det: updatedIpas.cardiovascular,
      gu_det: updatedIpas.genitourinario,
      sn_det: updatedIpas.nervioso,
      me_det: updatedIpas.musculoEsqueletico,
      en_det: updatedIpas.endocrino,
      piel_det: updatedIpas.piel,
      hem_det: updatedIpas.hematoLinfatico,
    },
  };
}

/**
 * Hook para gestionar el estado integral de la Historia Clínica (184 campos)
 */
export function useHistoriaClinicaState(
  patient: Patient,
  nota: NotaMedicaNom004,
  onChangeNota?: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void,
  onChange?: (key: keyof NotaMedicaNom004, value: string) => void,
  onSiniestroChange?: (field: string, value: string) => void,
  onSavePatient?: (partial: Partial<Patient>) => void,
  profile?: UserProfile | null,
) {
  // Inicialización exhaustiva de los 184 campos
  const initialData = useMemo<AcheSwiftHistoriaClinicaData>(() => {
    const isM =
      patient.sexo === 'M' ||
      nota.demograficos?.genero === 'Masculino' ||
      (patient as any).genero === 'Masculino';

    const names = clinicalNameParts(patient);
    const mergedSv = mergePatientSignos(patient, nota, 'ms');
    const pApellidos = typeof (patient as any).apellidos === 'string' ? ((patient as any).apellidos as string) : '';
    const partsAp = pApellidos ? pApellidos.trim().split(/\s+/) : [];
    const apPat = names.apellidoPaterno || (partsAp.length > 0 ? partsAp[0] : '');
    const apMat = names.apellidoMaterno || (partsAp.length > 1 ? partsAp.slice(1).join(' ') : '');

    let nom004Defaults: Record<string, any> = {};
    if (typeof localStorage !== 'undefined') {
      try {
        nom004Defaults = JSON.parse(localStorage.getItem('hc_nom004_defaults') || '{}') || {};
      } catch {}
    }

    const docFirmante = resolveClinicalDoctor({
      patient,
      nota,
      acheData: (patient.acheSwift?.data || {}) as Record<string, unknown>,
      profile,
      defaultDate: new Date().toISOString().slice(0, 16),
    });

    const mapped: AcheSwiftHistoriaClinicaData = {
      // Sección 1
      apellido_paterno: apPat,
      apellido_materno: apMat,
      nombres: names.nombres,
      nombre: names.nombreCompleto || patient.nombre || '',
      expediente: patient.aseguradora || nota.siniestro?.aseguradora || 'particular',
      fecha_hc:
        nota.acheSwiftData?.fecha_hc ||
        patient.fechaIngreso?.slice(0, 10) ||
        new Date().toISOString().slice(0, 10),
      fnac: patient.fechaNacimiento || '',
      edad: patient.edad != null ? String(patient.edad) : '',
      curp: patient.curp || '',
      alergias_lista:
        nota.alergias ||
        (typeof (patient as any).alergias === 'string' ? (patient as any).alergias : '') ||
        '',
      n_siniestro: nota.siniestro?.nSiniestro || patient.siniestro || '',
      n_poliza: nota.siniestro?.nPoliza || patient.poliza || '',
      n_reporte: nota.siniestro?.nReporte || '',
      n_inciso: nota.siniestro?.nInciso || '',
      fecha_ocurrido: nota.siniestro?.fechaOcurrido || '',
      cinematica: nota.siniestro?.cinematica || '',
      plan_tipo: nota.siniestro?.planTipo || '',
      causa_atencion_chubb: nota.siniestro?.causaAtencion || '',
      tipo_padecimiento: nota.siniestro?.tipoPadecimiento || '',
      referido: nota.siniestro?.referido || '',
      cie10: nota.siniestro?.cie10 || nota.codigoCie10 || '',
      relacionado_otro: nota.siniestro?.relacionadoOtro || '',
      relacionado_otro_cual: nota.siniestro?.relacionadoOtroCual || '',
      cpt: nota.siniestro?.cpt || '',
      complicaciones: nota.siniestro?.complicaciones || '',
      incapacidad_tipo: nota.siniestro?.incapacidadTipo || '',
      incapacidad_inicio: nota.siniestro?.incapacidadInicio || '',
      incapacidad_termino: nota.siniestro?.incapacidadTermino || '',
      terapias_inicio: nota.siniestro?.terapiasInicio || '',
      genero: isM ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : typeof (patient as any).genero === 'string' ? (patient as any).genero : '',
      tel: typeof (patient as any).telefono === 'string' ? (patient as any).telefono : (nota.demograficos?.tel || ''),
      direccion: typeof (patient as any).direccion === 'string' ? (patient as any).direccion : (nota.demograficos?.direccion || ''),
      correo: typeof (patient as any).correo === 'string' ? (patient as any).correo : (nota.demograficos?.correo || ''),
      etnico: nota.demograficos?.etnico || '',
      origen: nota.demograficos?.origen || '',
      ocupacion: typeof (patient as any).ocupacion === 'string' ? (patient as any).ocupacion : (nota.demograficos?.ocupacion || ''),
      ecivil: typeof (patient as any).estadoCivil === 'string' ? (patient as any).estadoCivil : (nota.demograficos?.ecivil || ''),
      religion: typeof (patient as any).religion === 'string' ? (patient as any).religion : (nota.demograficos?.religion || ''),
      escolaridad: typeof (patient as any).escolaridad === 'string' ? (patient as any).escolaridad : (nota.demograficos?.escolaridad || ''),
      hemotipo: typeof (patient as any).grupoSanguineo === 'string' ? (patient as any).grupoSanguineo : (nota.demograficos?.hemotipo || ''),
      fuente: nota.demograficos?.fuente || 'Directa',
      servicio: patient.camaLabel || (typeof (patient as any).servicio === 'string' ? (patient as any).servicio : '') || 'Consulta Externa',

      // Sección 2
      motivo: nota.motivoConsulta || '',

      // Sección 3
      padecimiento: nota.padecimientoActual || '',
      padecimiento_informe: String(nota.acheSwiftData?.padecimiento_informe || ''),

      // Sección 4
      ahf_dm: nota.ahfStructured?.dm || '',
      ahf_hta: nota.ahfStructured?.hta || '',
      ahf_cardio: nota.ahfStructured?.cardio || '',
      ahf_tiroides: nota.ahfStructured?.tiroides || '',
      ahf_ca: nota.ahfStructured?.ca || '',
      ahf_nefro: nota.ahfStructured?.nefro || '',
      ahf_mental: nota.ahfStructured?.mental || '',
      ahf_tb: nota.ahfStructured?.tb || '',
      ahf_asma: nota.ahfStructured?.asma || '',
      ahf_otros: nota.ahfStructured?.otros || '',

      // Sección 5
      apnp_higiene: nota.apnpStructured?.higiene || '',
      apnp_alim: nota.apnpStructured?.alim || '',
      apnp_bano: nota.apnpStructured?.bano || '',
      apnp_dientes: nota.apnpStructured?.dientes || '',
      apnp_ropa: nota.apnpStructured?.ropa || '',
      apnp_vivienda: nota.apnpStructured?.vivienda || '',
      apnp_hab: nota.apnpStructured?.hab || '',
      apnp_zona: nota.apnpStructured?.zona || '',
      apnp_tabaco: nota.apnpStructured?.tabaco || '',
      apnp_alcohol: nota.apnpStructured?.alcohol || '',
      apnp_drogas: nota.apnpStructured?.drogas || '',
      apnp_otros: nota.apnpStructured?.otros || '',

      // Sección 6
      app_cirugias: nota.appStructured?.cirugias || '',
      app_hosp: nota.appStructured?.hosp || '',
      app_dm: nota.appStructured?.dm || '',
      app_hta: nota.appStructured?.hta || '',
      app_tiroides: nota.appStructured?.tiroides || '',
      app_ca: nota.appStructured?.ca || '',
      app_alergias: nota.appStructured?.alergias || '',
      app_trauma: nota.appStructured?.trauma || '',
      app_transf: nota.appStructured?.transf || '',
      app_infec: nota.appStructured?.infec || '',
      app_meds: nota.appStructured?.meds || '',
      app_otros: nota.appStructured?.otros || '',

      // Sección 7
      go_menarca: isM ? 'No aplica' : nota.agoStructured?.menarca || '',
      go_ciclos: isM ? 'No aplica' : nota.agoStructured?.ciclos || '',
      go_fum: isM ? 'No aplica' : nota.agoStructured?.fum || '',
      go_ivsa: isM ? 'No aplica' : nota.agoStructured?.ivsa || '',
      go_g: isM ? 'No aplica' : nota.agoStructured?.g || '',
      go_p: isM ? 'No aplica' : nota.agoStructured?.p || '',
      go_c: isM ? 'No aplica' : nota.agoStructured?.c || '',
      go_a: isM ? 'No aplica' : nota.agoStructured?.a || '',
      go_ect: isM ? 'No aplica' : nota.agoStructured?.ect || '',
      go_parejas: isM ? 'No aplica' : nota.agoStructured?.parejas || '',
      go_mac: isM ? 'No aplica' : nota.agoStructured?.mac || '',
      go_meno: isM ? 'No aplica' : nota.agoStructured?.meno || '',
      go_pap: isM ? 'No aplica' : nota.agoStructured?.pap || '',
      go_pap_res: isM ? 'No aplica' : nota.agoStructured?.papRes || '',
      go_emb: isM ? 'No aplica' : nota.agoStructured?.emb || '',
      go_fpp: isM ? 'No aplica' : nota.agoStructured?.fpp || '',
      go_otros: isM ? 'No aplica' : nota.agoStructured?.otros || '',

      // Sección 8 (Checkboxes e IPAS)
      dig_dolor: Boolean(nota.acheSwiftData?.dig_dolor),
      dig_naus: Boolean(nota.acheSwiftData?.dig_naus),
      dig_vom: Boolean(nota.acheSwiftData?.dig_vom),
      dig_diar: Boolean(nota.acheSwiftData?.dig_diar),
      dig_estr: Boolean(nota.acheSwiftData?.dig_estr),
      dig_agr: Boolean(nota.acheSwiftData?.dig_agr),
      dig_dist: Boolean(nota.acheSwiftData?.dig_dist),
      dig_mel: Boolean(nota.acheSwiftData?.dig_mel),
      dig_hem: Boolean(nota.acheSwiftData?.dig_hem),
      dig_det: nota.ipasStructured?.digestivo || nota.acheSwiftData?.dig_det || '',

      resp_tos: Boolean(nota.acheSwiftData?.resp_tos),
      resp_disn: Boolean(nota.acheSwiftData?.resp_disn),
      resp_dolor: Boolean(nota.acheSwiftData?.resp_dolor),
      resp_exp: Boolean(nota.acheSwiftData?.resp_exp),
      resp_hem: Boolean(nota.acheSwiftData?.resp_hem),
      resp_sib: Boolean(nota.acheSwiftData?.resp_sib),
      resp_det: nota.ipasStructured?.respiratorio || nota.acheSwiftData?.resp_det || '',

      cv_palp: Boolean(nota.acheSwiftData?.cv_palp),
      cv_dolor: Boolean(nota.acheSwiftData?.cv_dolor),
      cv_disn: Boolean(nota.acheSwiftData?.cv_disn),
      cv_edema: Boolean(nota.acheSwiftData?.cv_edema),
      cv_sinc: Boolean(nota.acheSwiftData?.cv_sinc),
      cv_clau: Boolean(nota.acheSwiftData?.cv_clau),
      cv_det: nota.ipasStructured?.cardiovascular || nota.acheSwiftData?.cv_det || '',

      gu_disu: Boolean(nota.acheSwiftData?.gu_disu),
      gu_pola: Boolean(nota.acheSwiftData?.gu_pola),
      gu_hem: Boolean(nota.acheSwiftData?.gu_hem),
      gu_sec: Boolean(nota.acheSwiftData?.gu_sec),
      gu_inc: Boolean(nota.acheSwiftData?.gu_inc),
      gu_lumb: Boolean(nota.acheSwiftData?.gu_lumb),
      gu_disp: Boolean(nota.acheSwiftData?.gu_disp),
      gu_det: nota.ipasStructured?.genitourinario || nota.acheSwiftData?.gu_det || '',

      sn_cef: Boolean(nota.acheSwiftData?.sn_cef),
      sn_mar: Boolean(nota.acheSwiftData?.sn_mar),
      sn_ver: Boolean(nota.acheSwiftData?.sn_ver),
      sn_conv: Boolean(nota.acheSwiftData?.sn_conv),
      sn_par: Boolean(nota.acheSwiftData?.sn_par),
      sn_deb: Boolean(nota.acheSwiftData?.sn_deb),
      sn_vis: Boolean(nota.acheSwiftData?.sn_vis),
      sn_det: nota.ipasStructured?.nervioso || nota.acheSwiftData?.sn_det || '',

      me_mia: Boolean(nota.acheSwiftData?.me_mia),
      me_art: Boolean(nota.acheSwiftData?.me_art),
      me_rig: Boolean(nota.acheSwiftData?.me_rig),
      me_lim: Boolean(nota.acheSwiftData?.me_lim),
      me_con: Boolean(nota.acheSwiftData?.me_con),
      me_dol: Boolean(nota.acheSwiftData?.me_dol),
      me_det: nota.ipasStructured?.musculoEsqueletico || nota.acheSwiftData?.me_det || '',

      en_poliu: Boolean(nota.acheSwiftData?.en_poliu),
      en_polid: Boolean(nota.acheSwiftData?.en_polid),
      en_polif: Boolean(nota.acheSwiftData?.en_polif),
      en_peso: Boolean(nota.acheSwiftData?.en_peso),
      en_temp: Boolean(nota.acheSwiftData?.en_temp),
      en_det: nota.ipasStructured?.endocrino || nota.acheSwiftData?.en_det || '',

      piel_pru: Boolean(nota.acheSwiftData?.piel_pru),
      piel_eru: Boolean(nota.acheSwiftData?.piel_eru),
      piel_ulc: Boolean(nota.acheSwiftData?.piel_ulc),
      piel_col: Boolean(nota.acheSwiftData?.piel_col),
      piel_cab: Boolean(nota.acheSwiftData?.piel_cab),
      piel_det: nota.ipasStructured?.piel || nota.acheSwiftData?.piel_det || '',

      hem_sang: Boolean(nota.acheSwiftData?.hem_sang),
      hem_equ: Boolean(nota.acheSwiftData?.hem_equ),
      hem_pet: Boolean(nota.acheSwiftData?.hem_pet),
      hem_ade: Boolean(nota.acheSwiftData?.hem_ade),
      hem_det: nota.ipasStructured?.hematoLinfatico || nota.acheSwiftData?.hem_det || '',

      // Sección 9 — signos de la pestaña MediSwift y de AcheSwift, unidos
      peso: firstVitalText(nota.somatometria?.peso, mergedSv.peso),
      talla: firstVitalText(nota.somatometria?.talla, mergedSv.talla),
      imc:
        nota.somatometria?.imc ||
        (mergedSv.peso && mergedSv.talla
          ? String(SomatometryEngine.calculateImc(mergedSv.peso, mergedSv.talla).imc || '')
          : ''),
      pa: firstNonEmpty(mergedSv.ta, nota.acheSwiftData?.pa),
      fc: firstNonEmpty(mergedSv.fc, nota.acheSwiftData?.fc),
      fr: firstNonEmpty(mergedSv.fr, nota.acheSwiftData?.fr),
      temp: firstNonEmpty(mergedSv.temp, nota.acheSwiftData?.temp),
      sato2: firstNonEmpty(mergedSv.satO2, nota.acheSwiftData?.sato2),

      habitus: nota.efStructured?.habitus || nom004Defaults.habitus || '',
      ef_piel: nota.efStructured?.piel || nom004Defaults.ef_piel || '',
      ef_cabeza: nota.efStructured?.cabeza || nom004Defaults.ef_cabeza || '',
      ef_torax: nota.efStructured?.torax || nom004Defaults.ef_torax || '',
      ef_cv: nota.efStructured?.cardiovascular || nom004Defaults.ef_cv || '',
      ef_abd: nota.efStructured?.abdomen || nom004Defaults.ef_abd || '',
      ef_gen: nota.efStructured?.genitales || nom004Defaults.ef_gen || '',
      ef_ext: nota.efStructured?.extremidades || nom004Defaults.ef_ext || '',
      ef_neuro: nota.efStructured?.neurologico || nom004Defaults.ef_neuro || '',
      ef_columna: nota.efStructured?.columna || nom004Defaults.ef_columna || '',

      // Sección 10
      estudios: nota.estudiosAuxiliares || nom004Defaults.estudios || '',

      // Sección 11
      dx: nota.diagnostico || '',

      // Sección 12
      pronostico: nota.pronostico || nom004Defaults.pronostico || 'Bueno',
      pronostico_fund: nota.acheSwiftData?.pronostico_fund || nom004Defaults.pronostico_fund || '',

      // Sección 13
      plan: nota.tratamientoPlan || nom004Defaults.plan || '',

      // Sección 14: Médico tratante e Institución Activa (nunca mezclar hospital al cambiar de paciente)
      med_firmante_id: (nota.acheSwiftData?.med_firmante_id as string) || docFirmante.id || nom004Defaults.med_firmante_id || '',
      med_nombre: (nota.acheSwiftData?.med_nombre as string) || (docFirmante.nombre !== 'Médico Tratante' ? docFirmante.nombre : '') || nom004Defaults.med_nombre || '',
      med_cedula: (nota.acheSwiftData?.med_cedula as string) || (docFirmante.cedula !== '—' ? docFirmante.cedula : '') || nom004Defaults.med_cedula || '',
      med_universidad: (nota.acheSwiftData?.med_universidad as string) || docFirmante.universidad || nom004Defaults.med_universidad || '',
      med_caracter: (nota.acheSwiftData?.med_caracter as string) || docFirmante.especialidad || nom004Defaults.med_caracter || '',
      med_firma: nota.acheSwiftData?.med_firma || nom004Defaults.med_firma || '________________________',
      med_fecha: nota.acheSwiftData?.med_fecha || new Date().toISOString().slice(0, 16),
      med_estab: clinicalInstitutionService.getActiveInstitution()?.name || HOSPITAL_NAME,
      med_dom: clinicalInstitutionService.getActiveInstitution()?.address ?? HOSPITAL_ADDRESS,
      med_sello: (nota.acheSwiftData?.med_sello && !nota.acheSwiftData.med_sello.toLowerCase().includes('espacio para sello')) ? nota.acheSwiftData.med_sello : (nom004Defaults.med_sello && !nom004Defaults.med_sello.toLowerCase().includes('espacio para sello') ? nom004Defaults.med_sello : ''),
    };

    const activeInst = clinicalInstitutionService.getActiveInstitution();
    const guarded = applyAcheSwiftIdentityGuards(
      overlayNonEmpty(
        overlayNonEmpty(
          mapped as Record<string, unknown>,
          (nota.acheSwiftData || {}) as Record<string, unknown>,
        ),
        patient.acheSwift?.data,
      ),
      patient,
      [nota.motivoConsulta, patient.mecanismo],
    ) as AcheSwiftHistoriaClinicaData;

    // Blindar siempre los datos de la institución activa frente a registros históricos de pacientes
    guarded.apellido_paterno = apPat;
    guarded.apellido_materno = apMat;
    guarded.nombres = names.nombres;
    guarded.nombre = names.nombreCompleto || patient.nombre || '';
    guarded.med_estab = activeInst?.name || HOSPITAL_NAME;
    guarded.med_dom = activeInst?.address !== undefined ? activeInst.address : HOSPITAL_ADDRESS;
    if (activeInst?.clues !== undefined) {
      guarded.med_clues = activeInst.clues;
    }
    return guarded;
  }, [patient, nota, profile]);

  const [data, setData] = useState<AcheSwiftHistoriaClinicaData>(initialData);
  /** Nota que este hook acaba de emitir. Si `nota` es ese mismo objeto, el cambio es local y no se rehidrata. */
  const appliedNotaRef = useRef<NotaMedicaNom004 | null>(null);
  const boundPatientIdRef = useRef(patient.id);

  // Hidrata desde la nota externa (otro paciente, borrador, autollenado del padre).
  // Las ediciones locales ya escribieron `data` y devolverían el mismo objeto de nota.
  useEffect(() => {
    if (appliedNotaRef.current === nota && boundPatientIdRef.current === patient.id) {
      return;
    }
    boundPatientIdRef.current = patient.id;
    setData(initialData);
  }, [initialData, nota, patient.id]);

  // Actualizar inmediatamente establecimiento y domicilio en la hoja al cambiar de institución
  useEffect(() => {
    const onInstChanged = () => {
      const inst = clinicalInstitutionService.getActiveInstitution();
      if (!inst) return;
      setData((prev) => ({
        ...prev,
        med_estab: inst.name || HOSPITAL_NAME,
        med_dom: inst.address !== undefined ? inst.address : '',
        ...(inst.clues !== undefined ? { med_clues: inst.clues } : {}),
      }));
    };
    window.addEventListener(INSTITUTION_CHANGED_EVENT, onInstChanged);
    return () => window.removeEventListener(INSTITUTION_CHANGED_EVENT, onInstChanged);
  }, []);

  // Signos de la pestaña MediSwift entran a la hoja; AcheSwift llena huecos.
  useEffect(() => {
    const ms = patient.signosVitales || {};
    const sv = mergePatientSignos(patient, nota);
    setData((prev) => {
      const next = { ...prev };
      let changed = false;
      const put = (key: 'pa' | 'fc' | 'fr' | 'temp' | 'sato2' | 'peso' | 'talla', preferred: string, fallback: string) => {
        const val = firstNonEmpty(preferred, firstNonEmpty(prev[key]) ? '' : fallback);
        if (!val || firstNonEmpty(prev[key]) === val) return;
        if (preferred) {
          next[key] = preferred;
          changed = true;
          return;
        }
        if (!firstNonEmpty(prev[key]) && fallback) {
          next[key] = fallback;
          changed = true;
        }
      };
      put('pa', ms.ta || '', sv.ta || '');
      put('fc', ms.fc || '', sv.fc || '');
      put('fr', ms.fr || '', sv.fr || '');
      put('temp', ms.temp || '', sv.temp || '');
      put('sato2', ms.satO2 || '', sv.satO2 || '');
      put('peso', ms.peso || '', sv.peso || '');
      put('talla', ms.talla || '', sv.talla || '');
      if (changed && next.peso && next.talla) {
        const imcRes = SomatometryEngine.calculateImc(next.peso, next.talla);
        if (imcRes.imc != null) next.imc = String(imcRes.imc);
      }
      return changed ? next : prev;
    });
  }, [patient.id, patient.signosVitales, patient.acheSwift?.rev]);

  // Regla de Género Masculino reactiva
  const isMale = useMemo(() => {
    if (patient.sexo === 'M') return true;
    if (data.genero === 'Masculino') return true;
    if ((patient as any).genero === 'Masculino') return true;
    return false;
  }, [patient.sexo, data.genero, (patient as any).genero]);

  // Cambio de campo atómico con sincronización hacia nota y patient
  const handleChangeField = useCallback(
    (key: keyof AcheSwiftHistoriaClinicaData, rawValue: any) => {
      let value = rawValue;

      // 1. Formateo de Presión Arterial (e.g. "12080" -> "120/80")
      if (key === 'pa' && typeof value === 'string') {
        const digits = value.replace(/\D/g, '');
        if (digits.length === 5 && !value.includes('/')) {
          value = `${digits.slice(0, 3)}/${digits.slice(3)}`;
        } else if (digits.length === 6 && !value.includes('/')) {
          value = `${digits.slice(0, 3)}/${digits.slice(3)}`;
        }
      }

      setData((prev) => {
        const updated: AcheSwiftHistoriaClinicaData = {
          ...prev,
          [key]: value,
        };

        // 1b. Sincronización atómica de Nombre y Apellidos del paciente sin mezclar datos
        if (key === 'apellido_paterno' || key === 'apellido_materno' || key === 'nombres') {
          const apPat = String(key === 'apellido_paterno' ? value : updated.apellido_paterno || '').trim();
          const apMat = String(key === 'apellido_materno' ? value : updated.apellido_materno || '').trim();
          const noms = String(key === 'nombres' ? value : updated.nombres || '').trim();
          const full = [noms, apPat, apMat].filter(Boolean).join(' ').trim();
          updated.nombre = full;
          if (onSavePatient && (noms || apPat)) {
            const nomParts = noms.split(/\s+/).filter(Boolean);
            onSavePatient({
              primerNombre: nomParts[0] || '',
              segundoNombre: nomParts.slice(1).join(' '),
              apellidoPaterno: apPat,
              apellidoMaterno: apMat,
              apellidos: [apPat, apMat].filter(Boolean).join(' '),
              nombre: full,
            });
          }
        }

        // 2. Cálculo reactivo de Edad al cambiar Fecha de Nacimiento
        if (key === 'fnac' && typeof value === 'string' && value.trim()) {
          const calculatedAge = ageFromBirthDate(value);
          if (calculatedAge != null && !isNaN(calculatedAge)) {
            updated.edad = String(calculatedAge);
            if (onSavePatient) {
              onSavePatient({ fechaNacimiento: value, edad: calculatedAge });
            }
          }
        }

        // 3. Cálculo reactivo de IMC al cambiar Peso o Talla
        if (key === 'peso' || key === 'talla') {
          const currentPeso = key === 'peso' ? value : updated.peso;
          const currentTalla = key === 'talla' ? value : updated.talla;
          const imcRes = SomatometryEngine.calculateImc(currentPeso, currentTalla);
          if (imcRes.imc != null) {
            updated.imc = String(imcRes.imc);
          }
        }

        // 4. Regla reactiva de Género
        if (key === 'genero') {
          if (value === 'Masculino') {
            updated.go_menarca = 'No aplica';
            updated.go_ciclos = 'No aplica';
            updated.go_fum = 'No aplica';
            updated.go_ivsa = 'No aplica';
            updated.go_g = 'No aplica';
            updated.go_p = 'No aplica';
            updated.go_c = 'No aplica';
            updated.go_a = 'No aplica';
            updated.go_ect = 'No aplica';
            updated.go_parejas = 'No aplica';
            updated.go_mac = 'No aplica';
            updated.go_meno = 'No aplica';
            updated.go_pap = 'No aplica';
            updated.go_pap_res = 'No aplica';
            updated.go_emb = 'No aplica';
            updated.go_fpp = 'No aplica';
            updated.go_otros = 'No aplica';
          } else if (value === 'Femenino' && prev.genero === 'Masculino') {
            // Limpiar "No aplica"
            [
              'go_menarca',
              'go_ciclos',
              'go_fum',
              'go_ivsa',
              'go_g',
              'go_p',
              'go_c',
              'go_a',
              'go_ect',
              'go_parejas',
              'go_mac',
              'go_meno',
              'go_pap',
              'go_pap_res',
              'go_emb',
              'go_fpp',
              'go_otros',
            ].forEach((k) => {
              if (updated[k] === 'No aplica') updated[k] = '';
            });
          }
        }

        return updated;
      });

      // Sincronizar hacia `nota`
      if (onChangeNota) {
        onChangeNota((prevNota) => {
          const nextNota: NotaMedicaNom004 = {
            ...prevNota,
            acheSwiftData: {
              ...(prevNota.acheSwiftData || {}),
              [key]: value,
            },
          };

          // Mapear campos canónicos a subestructuras NOM-004
          switch (key) {
            // Sección 1
            case 'motivo':
              nextNota.motivoConsulta = value;
              break;
            case 'padecimiento':
              nextNota.padecimientoActual = value;
              break;
            case 'padecimiento_informe':
              if (!String(prevNota.padecimientoActual || '').trim()) {
                nextNota.padecimientoActual = value;
                nextNota.acheSwiftData = {
                  ...(nextNota.acheSwiftData || {}),
                  padecimiento_informe: value,
                  padecimiento: value,
                };
              }
              break;
            case 'alergias_lista':
              nextNota.alergias = value;
              break;
            case 'cie10':
              nextNota.codigoCie10 = value;
              nextNota.siniestro = {
                ...(prevNota.siniestro || {}),
                cie10: value,
              };
              break;
            case 'estudios':
              nextNota.estudiosAuxiliares = value;
              break;
            case 'dx':
              nextNota.diagnostico = value;
              break;
            case 'pronostico':
              nextNota.pronostico = value;
              break;
            case 'plan':
              nextNota.tratamientoPlan = value;
              break;

            // Demográficos CHUBB / Ficha
            case 'ocupacion':
            case 'tel':
            case 'direccion':
            case 'correo': {
              const demograficos: DemograficosExtra = {
                ...(prevNota.demograficos || {}),
                [key]: value,
              };
              nextNota.demograficos = demograficos;
              break;
            }

            // Siniestro
            case 'expediente':
            case 'n_siniestro':
            case 'n_poliza':
            case 'n_reporte':
            case 'n_inciso':
            case 'fecha_ocurrido':
            case 'cinematica':
            case 'plan_tipo':
            case 'causa_atencion_chubb':
            case 'tipo_padecimiento':
            case 'referido':
            case 'relacionado_otro':
            case 'relacionado_otro_cual':
            case 'cpt':
            case 'complicaciones':
            case 'incapacidad_tipo':
            case 'incapacidad_inicio':
            case 'incapacidad_termino':
            case 'terapias_inicio': {
              const siniestro: SiniestroAseguradoraInfo = {
                ...(prevNota.siniestro || {}),
                aseguradora: key === 'expediente' ? value : prevNota.siniestro?.aseguradora,
                nSiniestro: key === 'n_siniestro' ? value : prevNota.siniestro?.nSiniestro,
                nPoliza: key === 'n_poliza' ? value : prevNota.siniestro?.nPoliza,
                nReporte: key === 'n_reporte' ? value : prevNota.siniestro?.nReporte,
                nInciso: key === 'n_inciso' ? value : prevNota.siniestro?.nInciso,
                fechaOcurrido: key === 'fecha_ocurrido' ? value : prevNota.siniestro?.fechaOcurrido,
                cinematica: key === 'cinematica' ? value : prevNota.siniestro?.cinematica,
                planTipo: key === 'plan_tipo' ? value : prevNota.siniestro?.planTipo,
                causaAtencion: key === 'causa_atencion_chubb' ? value : prevNota.siniestro?.causaAtencion,
                tipoPadecimiento: key === 'tipo_padecimiento' ? value : prevNota.siniestro?.tipoPadecimiento,
                referido: key === 'referido' ? value : prevNota.siniestro?.referido,
                relacionadoOtro: key === 'relacionado_otro' ? value : prevNota.siniestro?.relacionadoOtro,
                relacionadoOtroCual: key === 'relacionado_otro_cual' ? value : prevNota.siniestro?.relacionadoOtroCual,
                cpt: key === 'cpt' ? value : prevNota.siniestro?.cpt,
                complicaciones: key === 'complicaciones' ? value : prevNota.siniestro?.complicaciones,
                incapacidadTipo: key === 'incapacidad_tipo' ? value : prevNota.siniestro?.incapacidadTipo,
                incapacidadInicio: key === 'incapacidad_inicio' ? value : prevNota.siniestro?.incapacidadInicio,
                incapacidadTermino: key === 'incapacidad_termino' ? value : prevNota.siniestro?.incapacidadTermino,
                terapiasInicio: key === 'terapias_inicio' ? value : prevNota.siniestro?.terapiasInicio,
              };
              nextNota.siniestro = siniestro;
              break;
            }

            // Somatometría
            case 'peso':
            case 'talla':
            case 'imc': {
              const currentPeso = key === 'peso' ? value : prevNota.somatometria?.peso;
              const currentTalla = key === 'talla' ? value : prevNota.somatometria?.talla;
              const calc = SomatometryEngine.calculateImc(currentPeso, currentTalla);
              const somatometria: SomatometriaInfo = {
                ...(prevNota.somatometria || {}),
                peso: key === 'peso' ? value : prevNota.somatometria?.peso,
                talla: key === 'talla' ? value : prevNota.somatometria?.talla,
                imc: calc.imc != null ? String(calc.imc) : prevNota.somatometria?.imc,
              };
              nextNota.somatometria = somatometria;
              break;
            }

            // AHF
            case 'ahf_dm':
            case 'ahf_hta':
            case 'ahf_cardio':
            case 'ahf_tiroides':
            case 'ahf_ca':
            case 'ahf_nefro':
            case 'ahf_mental':
            case 'ahf_tb':
            case 'ahf_asma':
            case 'ahf_otros': {
              const ahfKey = key.replace('ahf_', '');
              nextNota.ahfStructured = {
                ...(prevNota.ahfStructured || {}),
                [ahfKey]: value,
              };
              break;
            }

            // APNP
            case 'apnp_higiene':
            case 'apnp_alim':
            case 'apnp_bano':
            case 'apnp_dientes':
            case 'apnp_ropa':
            case 'apnp_vivienda':
            case 'apnp_hab':
            case 'apnp_zona':
            case 'apnp_tabaco':
            case 'apnp_alcohol':
            case 'apnp_drogas':
            case 'apnp_otros': {
              const apnpKey = key.replace('apnp_', '');
              nextNota.apnpStructured = {
                ...(prevNota.apnpStructured || {}),
                [apnpKey]: value,
              };
              break;
            }

            // APP
            case 'app_cirugias':
            case 'app_hosp':
            case 'app_dm':
            case 'app_hta':
            case 'app_tiroides':
            case 'app_ca':
            case 'app_alergias':
            case 'app_trauma':
            case 'app_transf':
            case 'app_infec':
            case 'app_meds':
            case 'app_otros': {
              const appKey = key.replace('app_', '');
              nextNota.appStructured = {
                ...(prevNota.appStructured || {}),
                [appKey]: value,
              };
              break;
            }

            // AGO
            case 'go_menarca':
            case 'go_ciclos':
            case 'go_fum':
            case 'go_ivsa':
            case 'go_g':
            case 'go_p':
            case 'go_c':
            case 'go_a':
            case 'go_ect':
            case 'go_parejas':
            case 'go_mac':
            case 'go_meno':
            case 'go_pap':
            case 'go_pap_res':
            case 'go_emb':
            case 'go_fpp':
            case 'go_otros': {
              const agoKey = key === 'go_pap_res' ? 'papRes' : key.replace('go_', '');
              nextNota.agoStructured = {
                ...(prevNota.agoStructured || {}),
                [agoKey]: value,
              };
              break;
            }

            // IPAS detalle
            case 'dig_det':
            case 'resp_det':
            case 'cv_det':
            case 'gu_det':
            case 'sn_det':
            case 'me_det':
            case 'en_det':
            case 'piel_det':
            case 'hem_det': {
              const map: Record<string, keyof IpasStructured> = {
                dig_det: 'digestivo',
                resp_det: 'respiratorio',
                cv_det: 'cardiovascular',
                gu_det: 'genitourinario',
                sn_det: 'nervioso',
                me_det: 'musculoEsqueletico',
                en_det: 'endocrino',
                piel_det: 'piel',
                hem_det: 'hematoLinfatico',
              };
              const ipasField = map[key];
              if (ipasField) {
                nextNota.ipasStructured = {
                  ...(prevNota.ipasStructured || {}),
                  [ipasField]: value,
                };
              }
              break;
            }

            // EF
            case 'habitus':
            case 'ef_piel':
            case 'ef_cabeza':
            case 'ef_torax':
            case 'ef_cv':
            case 'ef_abd':
            case 'ef_gen':
            case 'ef_ext':
            case 'ef_neuro':
            case 'ef_columna': {
              const efField = key === 'habitus' ? 'habitus' : key === 'ef_cv' ? 'cardiovascular' : key === 'ef_abd' ? 'abdomen' : key === 'ef_gen' ? 'genitales' : key === 'ef_ext' ? 'extremidades' : key === 'ef_neuro' ? 'neurologico' : key === 'ef_columna' ? 'columna' : key === 'ef_torax' ? 'torax' : key.replace('ef_', '');
              nextNota.efStructured = {
                ...(prevNota.efStructured || {}),
                [efField]: value,
              };
              break;
            }

            default:
              break;
          }

          appliedNotaRef.current = nextNota;
          return nextNota;
        });
      } else {
        // Soporte de compatibilidad para onChange individual
        if (key === 'motivo' && onChange) onChange('motivoConsulta', value);
        else if (key === 'padecimiento' && onChange) onChange('padecimientoActual', value);
        else if (key === 'dx' && onChange) onChange('diagnostico', value);
        else if (key === 'plan' && onChange) onChange('tratamientoPlan', value);
        else if (key === 'estudios' && onChange) onChange('estudiosAuxiliares', value);

        if (onSiniestroChange && String(key).startsWith('n_')) {
          onSiniestroChange(String(key), value);
        }
      }

      // Sincronizar datos sociodemográficos en `patient`
      if (onSavePatient) {
        if (key === 'expediente') {
          const catalogMatch = findCanonicalInsurerEntry(value, getAcheSwiftInsurerCatalog());
          const nextAseguradora = catalogMatch
            ? getInsurerDisplayLabel(catalogMatch)
            : String(value || '').trim() || 'Particular';
          onSavePatient({ aseguradora: nextAseguradora });
        } else if (key === 'n_poliza') {
          onSavePatient({ poliza: String(value || '').trim() });
        } else if (key === 'n_siniestro') {
          onSavePatient({ siniestro: String(value || '').trim() });
        } else if (key === 'med_nombre' && typeof value === 'string' && value.trim()) {
          onSavePatient({ medicoAtencion: value.trim(), medicoTratante: value.trim() });
        } else if (key === 'curp') onSavePatient({ curp: value });
        else if (key === 'tel') onSavePatient({ telefono: value });
        else if (key === 'direccion') onSavePatient({ direccion: value });
        else if (key === 'correo') onSavePatient({ correo: value });
        else if (key === 'ocupacion') onSavePatient({ ocupacion: value });
        else if (key === 'ecivil') onSavePatient({ estadoCivil: value });
        else if (key === 'religion') onSavePatient({ religion: value });
        else if (key === 'escolaridad') onSavePatient({ escolaridad: value });
        else if (key === 'hemotipo') onSavePatient({ grupoSanguineo: value });
        else if (key === 'alergias_lista') (onSavePatient as any)({ alergias: value });
        else if (key === 'genero') onSavePatient({ sexo: value === 'Masculino' ? 'M' : value === 'Femenino' ? 'F' : '' });
      }
    },
    [onChangeNota, onChange, onSiniestroChange, onSavePatient],
  );

  // Ejecución de Autollenado Negativo No Destructivo
  const handleAutorellenarNegativo = useCallback(() => {
    if (onChangeNota) {
      onChangeNota((prevNota) => {
        const updatedNota = autorellenarNegadosAcheSwift(prevNota, patient);
        appliedNotaRef.current = updatedNota;

        // Actualizar estado local reflejando los campos rellenados
        setData((prev) => {
          const filled: AcheSwiftHistoriaClinicaData = { ...prev };

          // AHF
          if (!filled.ahf_dm) filled.ahf_dm = 'NEG';
          if (!filled.ahf_hta) filled.ahf_hta = 'NEG';
          if (!filled.ahf_cardio) filled.ahf_cardio = 'NEG';
          if (!filled.ahf_tiroides) filled.ahf_tiroides = 'NEG';
          if (!filled.ahf_ca) filled.ahf_ca = 'NEG';
          if (!filled.ahf_nefro) filled.ahf_nefro = 'NEG';
          if (!filled.ahf_mental) filled.ahf_mental = 'NEG';
          if (!filled.ahf_tb) filled.ahf_tb = 'NEG';
          if (!filled.ahf_asma) filled.ahf_asma = 'NEG';
          if (!filled.ahf_otros) filled.ahf_otros = 'NEG';

          // APNP
          if (!filled.apnp_higiene) filled.apnp_higiene = 'Adecuada';
          if (!filled.apnp_alim) filled.apnp_alim = 'Adecuada';
          if (!filled.apnp_bano) filled.apnp_bano = 'Diario';
          if (!filled.apnp_dientes) filled.apnp_dientes = 'Adecuada';
          if (!filled.apnp_ropa) filled.apnp_ropa = 'Adecuada';
          if (!filled.apnp_vivienda) filled.apnp_vivienda = 'Adecuada';
          if (!filled.apnp_hab) filled.apnp_hab = 'Buenos';
          if (!filled.apnp_zona) filled.apnp_zona = 'Urbana';
          if (!filled.apnp_tabaco) filled.apnp_tabaco = 'Niega';
          if (!filled.apnp_alcohol) filled.apnp_alcohol = 'Niega';
          if (!filled.apnp_drogas) filled.apnp_drogas = 'Niega';
          if (!filled.apnp_otros) filled.apnp_otros = 'NEG';

          // APP
          if (!filled.app_cirugias) filled.app_cirugias = 'Niega';
          if (!filled.app_hosp) filled.app_hosp = 'Niega';
          if (!filled.app_dm) filled.app_dm = 'Niega';
          if (!filled.app_hta) filled.app_hta = 'Niega';
          if (!filled.app_tiroides) filled.app_tiroides = 'Niega';
          if (!filled.app_ca) filled.app_ca = 'Niega';
          if (!filled.app_alergias) filled.app_alergias = 'Niega';
          if (!filled.app_trauma) filled.app_trauma = 'Niega';
          if (!filled.app_transf) filled.app_transf = 'Niega';
          if (!filled.app_infec) filled.app_infec = 'Niega';
          if (!filled.app_meds) filled.app_meds = 'Niega';
          if (!filled.app_otros) filled.app_otros = 'Niega';

          // AGO
          if (isMale) {
            filled.go_menarca = 'No aplica';
            filled.go_ciclos = 'No aplica';
            filled.go_fum = 'No aplica';
            filled.go_ivsa = 'No aplica';
            filled.go_g = 'No aplica';
            filled.go_p = 'No aplica';
            filled.go_c = 'No aplica';
            filled.go_a = 'No aplica';
            filled.go_ect = 'No aplica';
            filled.go_parejas = 'No aplica';
            filled.go_mac = 'No aplica';
            filled.go_meno = 'No aplica';
            filled.go_pap = 'No aplica';
            filled.go_pap_res = 'No aplica';
            filled.go_emb = 'No aplica';
            filled.go_fpp = 'No aplica';
            filled.go_otros = 'No aplica';
          } else {
            if (!filled.go_menarca) filled.go_menarca = 'N/A';
            if (!filled.go_ciclos) filled.go_ciclos = 'N/A';
            if (!filled.go_ivsa) filled.go_ivsa = 'N/A';
            if (!filled.go_g) filled.go_g = '0';
            if (!filled.go_p) filled.go_p = '0';
            if (!filled.go_c) filled.go_c = '0';
            if (!filled.go_a) filled.go_a = '0';
            if (!filled.go_ect) filled.go_ect = 'Niega';
            if (!filled.go_parejas) filled.go_parejas = 'N/A';
            if (!filled.go_mac) filled.go_mac = 'N/A';
            if (!filled.go_meno) filled.go_meno = 'N/A';
            if (!filled.go_pap) filled.go_pap = 'N/A';
            if (!filled.go_pap_res) filled.go_pap_res = 'N/A';
            if (!filled.go_emb) filled.go_emb = 'Niega';
            if (!filled.go_otros) filled.go_otros = 'NEG';
          }

          // IPAS Detalle
          if (!filled.dig_det) filled.dig_det = 'NEGADO';
          if (!filled.resp_det) filled.resp_det = 'NEGADO';
          if (!filled.cv_det) filled.cv_det = 'NEGADO';
          if (!filled.gu_det) filled.gu_det = 'NEGADO';
          if (!filled.sn_det) filled.sn_det = 'NEGADO';
          if (!filled.me_det) filled.me_det = 'NEGADO';
          if (!filled.en_det) filled.en_det = 'NEGADO';
          if (!filled.piel_det) filled.piel_det = 'NEGADO';
          if (!filled.hem_det) filled.hem_det = 'NEGADO';

          // EF
          if (!filled.habitus)
            filled.habitus =
              'Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno.';
          if (!filled.ef_piel) filled.ef_piel = 'Sin alteraciones';
          if (!filled.ef_cabeza) filled.ef_cabeza = 'Sin alteraciones';
          if (!filled.ef_torax) filled.ef_torax = 'Sin alteraciones';
          if (!filled.ef_cv) filled.ef_cv = 'Sin alteraciones';
          if (!filled.ef_abd) filled.ef_abd = 'Sin alteraciones';
          if (!filled.ef_gen) filled.ef_gen = 'Sin alteraciones';
          if (!filled.ef_ext) filled.ef_ext = 'Sin alteraciones';
          if (!filled.ef_neuro) filled.ef_neuro = 'Sin alteraciones';
          if (!filled.ef_columna) filled.ef_columna = 'Sin alteraciones';

          if (!filled.alergias_lista) filled.alergias_lista = 'Negadas';
          if (!filled.estudios) filled.estudios = 'Ninguno por el momento';
          if (!filled.dx) filled.dx = 'Pendiente de integrar';
          if (!filled.pronostico) filled.pronostico = 'Bueno';
          if (!filled.pronostico_fund) filled.pronostico_fund = 'Según hallazgos clínicos actuales';
          if (!filled.plan) filled.plan = 'Medidas generales, vigilancia y revaloración';
          if (!filled.fuente) filled.fuente = 'Directa';

          return filled;
        });

        return updatedNota;
      });
    }
  }, [onChangeNota, patient, isMale]);

  return {
    data,
    setData,
    isMale,
    handleChangeField,
    handleAutorellenarNegativo,
  };
}
