/**
 * Motor Clínico Unificado para los Swifts (AcheSwift ↔ MediSwift)
 * Paridad 100% entre ambos sistemas:
 * - SmartPhrases (.efnormal, .faringo, .abdomen, .neuro, .cardio, .control, .trauma, .alta)
 * - Plantillas por Especialidad (Urgencias, Pediatría, Cirugía, Gineco-Obstetricia, Traumatología, Medicina Interna)
 * - Escalas Clínicas Automáticas en Signos Vitales (PAM, Índice de Choque, NEWS2, qSOFA, IMC OMS)
 * - Detector de Alergias Cruzadas e Interacciones Medicamentosas
 * - Comparador de Tendencias de Signos Vitales (↑ / ↓ / =)
 */

export interface SmartPhraseDef {
  code: string;
  title: string;
  targetField: 'exploracionFisica' | 'padecimientoActual' | 'tratamientoPlan' | 'interrogatorioAparatosSistemas';
  acheField: string;
  text: string;
}

export const CLINICAL_SMART_PHRASES_CATALOG: SmartPhraseDef[] = [
  {
    code: '.efnormal',
    title: 'Exploración Física General Normal',
    targetField: 'exploracionFisica',
    acheField: 'habitus',
    text: 'Paciente consciente, orientado en sus tres esferas neurológicas, normocéfalo, pupilas isocóricas y normorreflécticas. Cuello cilíndrico sin adenomegalias. Tórax simétrico, ruidos cardiacos rítmicos sin soplos, campos pulmonares bien ventilados sin estertores. Abdomen blando, depresible, no doloroso a la palpación, sin visceromegalias, peristalsis normoactiva. Extremidades íntegras, simétricas, pulsos periféricos presentes y llenado capilar inmediato.',
  },
  {
    code: '.faringo',
    title: 'Exploración Faríngea / Faringoamigdalitis',
    targetField: 'exploracionFisica',
    acheField: 'ef_cabeza',
    text: 'Faringe hiperémica con amígdalas eutróficas, presencia de exudado blanquecino no confluente, úvula central y simétrica, sin datos de compromiso de la vía aérea.',
  },
  {
    code: '.abdomen',
    title: 'Exploración Abdominal sin Irritación',
    targetField: 'exploracionFisica',
    acheField: 'ef_abd',
    text: 'Abdomen plano, blando, depresible, dolor leve a la palpación media en marco colónico, sin datos de irritación peritoneal, signos de Murphy y McBurney negativos, ruidos peristálticos presentes de buen tono y frecuencia.',
  },
  {
    code: '.neuro',
    title: 'Exploración Neurológica Íntegra (Glasgow 15)',
    targetField: 'exploracionFisica',
    acheField: 'ef_neuro',
    text: 'Alerta, orientado en persona, tiempo y espacio (Glasgow 15/15). Pares craneales I-XII íntegros. Fuerza muscular 5/5 y sensibilidad conservada en las 4 extremidades. Reflejos osteotendinosos normoactivos (++), sin signos meníngeos ni focalización neurológica.',
  },
  {
    code: '.cardio',
    title: 'Exploración Cardiopulmonar Normal',
    targetField: 'exploracionFisica',
    acheField: 'ef_cv',
    text: 'Ruidos cardiacos rítmicos de buen tono e intensidad, sin soplos, frotes ni galope. Campos pulmonares limpios y bien ventilados sin síndrome pleuropulmonar. Pulsos periféricos sincrónicos y simétricos, sin edema de miembros inferiores.',
  },
  {
    code: '.control',
    title: 'Nota de Control y Evolución Favorable',
    targetField: 'padecimientoActual',
    acheField: 'padecimiento',
    text: 'Paciente acude a consulta de control y seguimiento. Refiere evolución clínica favorable con apego terapéutico adecuado. Niega sintomatología agregada, datos de alarma o efectos adversos a medicamentos.',
  },
  {
    code: '.trauma',
    title: 'Valoración de Traumatismo Leve',
    targetField: 'exploracionFisica',
    acheField: 'ef_ext',
    text: 'Paciente consciente, alerta, escala de Glasgow 15 puntos. Sin compromiso cardiorrespiratorio evidente. Zona de contusión con dolor a la palpación, arcos de movilidad conservados, sin deformidades óseas evidentes, pulsos distales conservados.',
  },
  {
    code: '.alta',
    title: 'Plan de Egreso y Datos de Alarma',
    targetField: 'tratamientoPlan',
    acheField: 'plan',
    text: 'Paciente hemodinámicamente estable, afebril, tolerando vía oral y deambulando sin complicaciones. Se explican ampliamente datos de alarma para acudir a urgencias de inmediato y se entrega receta e indicaciones médicas por escrito.',
  },
];

export const CLINICAL_SMART_PHRASES_MAP: Record<string, string> = Object.fromEntries(
  CLINICAL_SMART_PHRASES_CATALOG.map((item) => [item.code, item.text]),
);

export function expandClinicalSmartPhrases(val: string): string {
  if (!val || !val.includes('.')) return val;
  let out = val;
  for (const [code, expansion] of Object.entries(CLINICAL_SMART_PHRASES_MAP)) {
    const escaped = code.replace('.', '\\.');
    const regex = new RegExp(`(^|\\s)${escaped}(\\s|\\n|$)`, 'gi');
    if (regex.test(out)) {
      out = out.replace(regex, `$1${expansion}$2`);
    }
  }
  return out;
}

export interface SpecialtyTemplateDef {
  id: string;
  name: string;
  service: string;
  motivo: string;
  padecimiento: string;
  interrogatorio: string;
  habitus: string;
  exploracion: string;
  ef_torax?: string;
  ef_cv?: string;
  ef_abd?: string;
  ef_ext?: string;
  ef_neuro?: string;
  plan: string;
}

export const SPECIALTY_TEMPLATES: SpecialtyTemplateDef[] = [
  {
    id: 'urgencias',
    name: 'Urgencias Adulto (Valoración Inicial ABCDE)',
    service: 'Urgencias',
    motivo: 'Valoración médica en el servicio de Urgencias por cuadro agudo.',
    padecimiento: 'Inicia padecimiento actual de forma aguda; acude a valoración a Urgencias para estabilización sintomática y descarte de patología médico-quirúrgica de emergencia.',
    interrogatorio: 'Niega disnea en reposo, dolor torácico opresivo, síncope o pérdidas hemáticas activas. Resto de aparatos y sistemas interrogados y negados.',
    habitus: 'Consciente, orientado en 3 esferas (Glasgow 15/15), vía aérea permeable, hidratado, cooperador.',
    exploracion: 'Vía aérea permeable y mantenida. Campos pulmonares con murmullo vesicular simétrico sin estertores. Ruidos cardiacos rítmicos sin soplos. Abdomen blando, depresible, sin datos de irritación peritoneal. Extremidades con llenado capilar < 2 seg.',
    ef_torax: 'Campos pulmonares bien ventilados, murmullo vesicular simétrico, sin sibilancias ni estertores.',
    ef_abd: 'Blando, depresible, peristalsis normoactiva, signos de rebote (Blumberg) negativos.',
    ef_neuro: 'Glasgow 15/15, pupilas isocóricas normorreflécticas, sin focalización neurológica.',
    plan: '1. Control sintomático y vigilancia clínica.\n2. Hidratación oral / parenteral según tolerancia.\n3. Se explican signos de alarma para revaloración inmediata.',
  },
  {
    id: 'pediatria',
    name: 'Pediatría (Atención Pediátrica / Control)',
    service: 'Pediatría',
    motivo: 'Valoración pediátrica e interrogatorio indirecto a través de madre/padre o tutor.',
    padecimiento: 'Interrogatorio indirecto. Paciente pediátrico traído a valoración; se corrobora esquema de vacunación, hidratación, ingesta oral y patrón de diuresis/evacuaciones.',
    interrogatorio: 'Tolerando vía oral adecuadamente, diuresis presente, sin letargia, irritabilidad inconsolable ni crisis convulsivas.',
    habitus: 'Paciente pediátrico activo, reactivo al estímulo, llanto vigoroso con lágrimas presentes, mucosas bien hidratadas.',
    exploracion: 'Normocéfalo, otoscopia bilateral con membranas timpánicas íntegras, faringe sin compromiso obstructivo. Tórax simétrico sin tiraje intercostal, retracción xifoidea ni aleteo nasal (Silverman-Andersen 0). Abdomen blando, depresible, sin visceromegalias.',
    ef_torax: 'Sin datos de dificultad respiratoria (sin tiraje intercostal ni disociación toracoabdominal), campos pulmonares limpios.',
    ef_abd: 'Blando, depresible, no doloroso, peristalsis presente normal.',
    plan: '1. Cálculo ponderal de dosis terapéutica por kg de peso.\n2. Hidratación oral fraccionada (Vida Suero Oral a libre demanda si aplica).\n3. Datos de alarma pediátricos explicados al familiar responsable (fiebre persistente, rechazo a la vía oral, polipnea, letargia).',
  },
  {
    id: 'cirugia',
    name: 'Cirugía General (Abdomen Agudo / Quirúrgico)',
    service: 'Cirugía General',
    motivo: 'Valoración por Cirugía General por dolor abdominal en estudio.',
    padecimiento: 'Cuadro clínico caracterizado por dolor abdominal; se interroga cronología de Murphy, irradiación, relación con ingesta de colecistoquinéticos, náusea, vómito, fiebre y tránsito intestinal.',
    interrogatorio: 'Se interroga dirigidamente canalización de gases, características de evacuaciones y síntomas urinarios asociados.',
    habitus: 'Consciente, orientado, actitud libremente escogida o antiálgica según dolor abdominal.',
    exploracion: 'Abdomen globoso/plano a expensas de panículo adiposo, peristalsis valorada en los 4 cuadrantes. Palpación superficial y profunda valorando puntos dolorosos (McBurney, Murphy, Rovsing, Psoas, Obturador, Giordano) y maniobra de descompresión (Blumberg).',
    ef_abd: 'Se explora dirigidamente signos de Murphy, McBurney, Rovsing, Psoas, Obturador y Blumberg; anillos inguinales y cicatriz umbilical sin defectos herniarios complicados.',
    plan: '1. Ayuno hasta descartar resolución quirúrgica de urgencia (si aplica).\n2. Laboratorios preoperatorios (BH, QS, Tiempos de coagulación) y estudio de imagen abdominal.\n3. Analgesia controlada sin enmascarar cuadro peritoneal y revaloración quirúrgica con resultados.',
  },
  {
    id: 'gineco',
    name: 'Gineco-Obstetricia (Valoración Obstétrica / Ginecológica)',
    service: 'Ginecología y Obstetricia',
    motivo: 'Valoración gineco-obstétrica.',
    padecimiento: 'Se interroga Fecha de Última Menstruación (FUM), semanas de gestación (SDG), percepción de movimientos fetales, presencia o ausencia de actividad uterina, pérdidas transvaginales (hidrorrea, sangrado) y síntomas de vasoespasmo (cefalea, acúfenos, fosfenos, epigastralgia).',
    interrogatorio: 'Niega datos de vasoespasmo (cefalea frontal/occipital, acúfenos, fosfenos, amaurosis, dolor en barra en epigastrio).',
    habitus: 'Paciente consciente, orientada, hemodinámicamente estable, adecuada coloración tegumentaria.',
    exploracion: 'Cardiopulmonar sin compromiso. Abdomen con útero gestante (si aplica) acorde a edad gestacional, maniobras de Leopold, Frecuencia Cardiaca Fetal (FCF) dentro de parámetros normales (110-160 lpm), sin hipertonía uterina. Extremidades sin edema patológico ni hiperreflexia.',
    ef_abd: 'Valoración uterina / pélvica acorde a motivo de consulta, sin datos de irritación peritoneal.',
    plan: '1. Vigilancia de bienestar materno-fetal y curva tensional.\n2. Suplementación / manejo médico específico.\n3. Datos de alarma obstétricos por escrito (sangrado transvaginal, salida de líquido amniótico, disminución de movimientos fetales, datos de vasoespasmo).',
  },
  {
    id: 'traumatologia',
    name: 'Traumatología y Ortopedia (Lesión Músculo-Esquelética)',
    service: 'Traumatología y Ortopedia',
    motivo: 'Valoración ortopédica / traumatológica posterior a mecanismo de lesión.',
    padecimiento: 'Inicia posterior a mecanismo traumático (inversión/eversión, contusión directa, caída de su plano de sustentación o accidente vehicular). Refiere dolor localizado, aumento de volumen y limitación funcional parcial.',
    interrogatorio: 'Niega pérdida del estado de alerta, amnesia del evento, parestesias distales o compromiso de esfínteres.',
    habitus: 'Consciente, orientado (Glasgow 15/15), marcha o postura antiálgica de extremidad afectada.',
    exploracion: 'Extremidad afectada con aumento de volumen localizado, dolor a la palpación ósea/ligamentaria, arcos de movilidad activos y pasivos valorados, estabilidad articular conservada. Estado neurovascular distal íntegro: pulsos periféricos presentes (++), sensibilidad conservada y llenado capilar < 2 segundos.',
    ef_ext: 'Edema localizado sin deformidad ósea clínica evidente; pulsos distales simétricos, sensibilidad distal íntegra y llenado capilar inmediato (< 2 seg).',
    plan: '1. Estudio radiográfico en 2 proyecciones (AP y Lateral / Oblicua) de región afectada.\n2. Medidas físicas (reposo relativo, crioterapia local 15 min c/8h, elevación de extremidad).\n3. Inmovilización funcional y analgesia antiinflamatoria.',
  },
  {
    id: 'medicina_interna',
    name: 'Medicina Interna (Control Metabólico / Cardiovascular)',
    service: 'Medicina Interna',
    motivo: 'Valoración integral y control metabólico / cardiovascular por Medicina Interna.',
    padecimiento: 'Paciente que acude a valoración integral para ajuste terapéutico, evaluación de metas de control glucémico/tensional y tamizaje de daño a órgano blanco.',
    interrogatorio: 'Niega angina, ortopnea, disnea paroxística nocturna, claudicación intermitente, poliuria o sintomatología hipoglucémica.',
    habitus: 'Consciente, orientado, hidratado, sin ingurgitación yugular en decúbito a 45°.',
    exploracion: 'Fondo de ojo y cavidad oral sin alteraciones agudas. Cuello sin soplos carotídeos. Ruidos cardiacos rítmicos sin tercer ruido ni soplos. Campos pulmonares limpios sin estertores crepitantes basales. Abdomen sin hepatomegalia ni reflujo hepatoyugular. Extremidades inferiores sin edema godet, pulsos pedios y tibiales posteriores presentes, sensibilidad protectora conservada.',
    ef_cv: 'Ruidos cardiacos rítmicos, sin soplos ni galope; pulsos periféricos simétricos sin edema periférico.',
    plan: '1. Ajuste farmacológico basado en metas de guías clínicas vigentes.\n2. Solicitud de perfil metabólico (HbA1c, perfil lipídico, creatinina sérica / TFG, EGO).\n3. Plan nutricional cardioprotector, automonitoreo domiciliario y cita de control.',
  },
];

export interface VitalsScoreEvaluation {
  imc: number | null;
  imcCategory: string | null;
  pam: number | null;
  pamStatus: 'normal' | 'low' | 'high' | null;
  shockIndex: number | null;
  shockRisk: boolean;
  news2Score: number;
  news2Level: 'Bajo' | 'Medio' | 'Alto / Crítico';
  news2Triggers: string[];
  qsofaScore: number;
  qsofaAlert: boolean;
}

export function evaluateVitalsScores(input: {
  pa?: string | number;
  ta?: string | number;
  fc?: string | number;
  fr?: string | number;
  temp?: string | number;
  sato2?: string | number;
  satO2?: string | number;
  peso?: string | number;
  talla?: string | number;
  gcs?: string | number;
  glasgow?: string | number;
  glasgowScore?: string | number;
  alteracionMental?: boolean;
  estadoMentalAlterado?: boolean;
  mentalAltered?: boolean;
}): VitalsScoreEvaluation {
  const peso = parseFloat(String(input.peso ?? '').replace(',', '.'));
  const tallaClean = String(input.talla ?? '').replace(',', '.');
  const tallaRaw = parseFloat(tallaClean);
  let imc: number | null = null;
  let imcCategory: string | null = null;
  if (peso > 0 && tallaRaw > 0) {
    const tallaM = tallaRaw > 3 ? tallaRaw / 100 : tallaRaw;
    if (tallaM > 0.3 && tallaM < 2.6) {
      imc = Math.round((peso / (tallaM * tallaM)) * 10) / 10;
      if (imc < 18.5) imcCategory = 'Bajo peso';
      else if (imc < 25) imcCategory = 'Normal';
      else if (imc < 30) imcCategory = 'Sobrepeso';
      else if (imc < 35) imcCategory = 'Obesidad I';
      else if (imc < 40) imcCategory = 'Obesidad II';
      else imcCategory = 'Obesidad III';
    }
  }

  const rawPa = String(input.pa ?? input.ta ?? '').trim();
  const paMatch = rawPa.match(/(\d{2,3})\s*[/\-]\s*(\d{2,3})/);
  const pas = paMatch ? parseFloat(paMatch[1]) : NaN;
  const pad = paMatch ? parseFloat(paMatch[2]) : NaN;

  let pam: number | null = null;
  let pamStatus: 'normal' | 'low' | 'high' | null = null;
  if (!isNaN(pas) && !isNaN(pad) && pas > 0 && pad > 0) {
    pam = Math.round((pas + 2 * pad) / 3);
    if (pam < 65) pamStatus = 'low';
    else if (pam > 105) pamStatus = 'high';
    else pamStatus = 'normal';
  }

  const fc = parseFloat(String(input.fc ?? ''));
  const fr = parseFloat(String(input.fr ?? ''));
  const temp = parseFloat(String(input.temp ?? ''));
  const sato2 = parseFloat(String(input.sato2 ?? input.satO2 ?? ''));

  let shockIndex: number | null = null;
  let shockRisk = false;
  if (fc > 0 && !isNaN(pas) && pas > 0) {
    shockIndex = Math.round((fc / pas) * 100) / 100;
    shockRisk = shockIndex > 0.9;
  }

  // NEWS2 calculation
  let news2Score = 0;
  const news2Triggers: string[] = [];

  if (!isNaN(fr) && fr > 0) {
    if (fr <= 8) { news2Score += 3; news2Triggers.push(`FR ${fr} (3pts)`); }
    else if (fr <= 11) { news2Score += 1; news2Triggers.push(`FR ${fr} (1pt)`); }
    else if (fr <= 20) { /* 0 */ }
    else if (fr <= 24) { news2Score += 2; news2Triggers.push(`FR ${fr} (2pts)`); }
    else { news2Score += 3; news2Triggers.push(`FR ${fr} (3pts)`); }
  }

  if (!isNaN(sato2) && sato2 > 0) {
    if (sato2 <= 91) { news2Score += 3; news2Triggers.push(`SatO₂ ${sato2}% (3pts)`); }
    else if (sato2 <= 93) { news2Score += 2; news2Triggers.push(`SatO₂ ${sato2}% (2pts)`); }
    else if (sato2 <= 95) { news2Score += 1; news2Triggers.push(`SatO₂ ${sato2}% (1pt)`); }
  }

  if (!isNaN(pas) && pas > 0) {
    if (pas <= 90) { news2Score += 3; news2Triggers.push(`PAS ${pas} (3pts)`); }
    else if (pas <= 100) { news2Score += 2; news2Triggers.push(`PAS ${pas} (2pts)`); }
    else if (pas <= 110) { news2Score += 1; news2Triggers.push(`PAS ${pas} (1pt)`); }
    else if (pas >= 220) { news2Score += 3; news2Triggers.push(`PAS ${pas} (3pts)`); }
  }

  if (!isNaN(fc) && fc > 0) {
    if (fc <= 40) { news2Score += 3; news2Triggers.push(`FC ${fc} (3pts)`); }
    else if (fc <= 50) { news2Score += 1; news2Triggers.push(`FC ${fc} (1pt)`); }
    else if (fc <= 90) { /* 0 */ }
    else if (fc <= 110) { news2Score += 1; news2Triggers.push(`FC ${fc} (1pt)`); }
    else if (fc <= 130) { news2Score += 2; news2Triggers.push(`FC ${fc} (2pts)`); }
    else { news2Score += 3; news2Triggers.push(`FC ${fc} (3pts)`); }
  }

  if (!isNaN(temp) && temp > 0) {
    if (temp <= 35.0) { news2Score += 3; news2Triggers.push(`Temp ${temp}°C (3pts)`); }
    else if (temp <= 36.0) { news2Score += 1; news2Triggers.push(`Temp ${temp}°C (1pt)`); }
    else if (temp <= 38.0) { /* 0 */ }
    else if (temp <= 39.0) { news2Score += 1; news2Triggers.push(`Temp ${temp}°C (1pt)`); }
    else { news2Score += 2; news2Triggers.push(`Temp ${temp}°C (2pts)`); }
  }

  let news2Level: 'Bajo' | 'Medio' | 'Alto / Crítico' = 'Bajo';
  if (news2Score >= 7) news2Level = 'Alto / Crítico';
  else if (news2Score >= 5) news2Level = 'Medio';

  // qSOFA (FR >= 22, PAS <= 100, GCS < 15 o alteración mental)
  let qsofaScore = 0;
  if (!isNaN(fr) && fr >= 22) qsofaScore += 1;
  if (!isNaN(pas) && pas > 0 && pas <= 100) qsofaScore += 1;
  const gcs = parseFloat(String(input.gcs ?? input.glasgow ?? input.glasgowScore ?? ''));
  if (!isNaN(gcs) && gcs > 0 && gcs < 15) {
    qsofaScore += 1;
  } else if (input.alteracionMental === true || input.estadoMentalAlterado === true || input.mentalAltered === true) {
    qsofaScore += 1;
  }

  return {
    imc,
    imcCategory,
    pam,
    pamStatus,
    shockIndex,
    shockRisk,
    news2Score,
    news2Level,
    news2Triggers,
    qsofaScore,
    qsofaAlert: qsofaScore >= 2,
  };
}

export interface MedicationSafetyAlert {
  level: 'critical' | 'warning';
  title: string;
  detail: string;
}

const DRUG_FAMILIES = [
  {
    family: 'Penicilinas / Betalactámicos',
    allergyKeywords: ['penicilina', 'penicilinas', 'betalactamico', 'betalactamicos', 'amoxicilina', 'ampicilina', 'cefalosporina', 'ceftriaxona', 'cefalexina'],
    drugKeywords: ['penicilina', 'amoxicilina', 'ampicilina', 'dicloxacilina', 'piperacilina', 'ceftriaxona', 'cefalexina', 'cefuroxima', 'cefixima', 'cefotaxima', 'augmentin'],
  },
  {
    family: 'AINEs / Salicilatos',
    allergyKeywords: ['aine', 'aines', 'aspirina', 'acido acetilsalicilico', 'ketorolaco', 'ibuprofeno', 'naproxeno', 'diclofenaco', 'metamizol', 'dipirona', 'celecoxib', 'meloxicam'],
    drugKeywords: ['ketorolaco', 'ibuprofeno', 'naproxeno', 'diclofenaco', 'meloxicam', 'celecoxib', 'indometacina', 'aspirina', 'acido acetilsalicilico', 'metamizol', 'clonixinato', 'dexketoprofeno', 'etoricoxib'],
  },
  {
    family: 'Sulfas / Sulfonamidas',
    allergyKeywords: ['sulfa', 'sulfas', 'sulfonamida', 'sulfametoxazol', 'trimetoprima', 'bactrim'],
    drugKeywords: ['sulfametoxazol', 'trimetoprima', 'bactrim', 'sulfadiazina', 'sulfasalazina', 'celecoxib'],
  },
  {
    family: 'Quinolonas / Fluoroquinolonas',
    allergyKeywords: ['quinolona', 'quinolonas', 'ciprofloxacino', 'levofloxacino', 'moxifloxacino'],
    drugKeywords: ['ciprofloxacino', 'levofloxacino', 'moxifloxacino', 'norfloxacino', 'ofloxacino'],
  },
  {
    family: 'Macrólidos',
    allergyKeywords: ['macrolido', 'macrolidos', 'azitromicina', 'claritromicina', 'eritromicina'],
    drugKeywords: ['azitromicina', 'claritromicina', 'eritromicina'],
  },
];

function normalizeClinicalSearchText(str: string): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function checkMedicationSafety(alergiasRaw: string, planRaw: string): MedicationSafetyAlert[] {
  const alerts: MedicationSafetyAlert[] = [];
  const alergias = normalizeClinicalSearchText(alergiasRaw);
  const plan = normalizeClinicalSearchText(planRaw);
  if (!plan || plan.length < 3) return alerts;

  const isNegatedAllergy =
    !alergias ||
    /^(negad[oa]s?|ningun[oa]|sin alergias|no refiere|n\/a|-)$/i.test(alergias.trim());

  // 1. Cruce de alergias documentadas contra medicamentos en el Plan
  if (!isNegatedAllergy) {
    for (const group of DRUG_FAMILIES) {
      const hasAllergy = group.allergyKeywords.some((kw) => alergias.includes(kw));
      if (hasAllergy) {
        const matchedDrugs = group.drugKeywords.filter((drug) => {
          const rx = new RegExp(`\\b${drug}`, 'i');
          return rx.test(plan);
        });
        if (matchedDrugs.length > 0) {
          alerts.push({
            level: 'critical',
            title: `Alerta de Alergia Cruzada (${group.family})`,
            detail: `El paciente tiene alergia registrada (${alergiasRaw.trim()}) y el plan terapéutico incluye: ${matchedDrugs.join(', ').toUpperCase()}.`,
          });
        }
      }
    }

    // Cruce directo por token de alergia personalizada (ej. "Tramadol", "Metoclopramida")
    const customTokens = alergias
      .split(/[,;./\n]+/)
      .map((s) => s.replace(/alergi[ca]o?\s+a\s+/g, '').trim())
      .filter((s) => s.length >= 4 && !['negado', 'negados', 'ninguna', 'ninguno', 'polvo', 'polen', 'alimentos', 'humo', 'mariscos'].includes(s));

    for (const token of customTokens) {
      const rx = new RegExp(`\\b${token}`, 'i');
      if (rx.test(plan) && !alerts.some((a) => normalizeClinicalSearchText(a.detail).includes(token))) {
        alerts.push({
          level: 'critical',
          title: 'Medicamento Contraindicado por Alergia',
          detail: `El paciente reporta alergia a «${token.toUpperCase()}» y aparece indicado en el plan de manejo.`,
        });
      }
    }
  }

  // 2. Duplicidad terapéutica de AINEs (ej. Ketorolaco + Ibuprofeno/Naproxeno/Diclofenaco)
  const nsaidList = ['ketorolaco', 'ibuprofeno', 'naproxeno', 'diclofenaco', 'meloxicam', 'celecoxib', 'indometacina', 'dexketoprofeno', 'etoricoxib'];
  const foundNsaids = nsaidList.filter((d) => new RegExp(`\\b${d}`, 'i').test(plan));
  if (foundNsaids.length >= 2) {
    alerts.push({
      level: 'warning',
      title: 'Duplicidad Terapéutica de AINEs',
      detail: `Se detectaron ${foundNsaids.length} AINEs simultáneos en el plan (${foundNsaids.join(' + ').toUpperCase()}). Incrementa el riesgo de lesión renal aguda y sangrado gastrointestinal.`,
    });
  }

  return alerts;
}

export interface VitalTrendItem {
  key: string;
  label: string;
  current: string;
  previous: string;
  deltaText: string;
  direction: 'up' | 'down' | 'same';
}

export function computeVitalsTrends(
  current: Record<string, string | number | undefined>,
  previous?: Record<string, string | number | undefined> | null,
): VitalTrendItem[] {
  if (!previous) return [];
  const fields: { key: string; altKey?: string; label: string; unit: string }[] = [
    { key: 'peso', label: 'Peso', unit: 'kg' },
    { key: 'imc', label: 'IMC', unit: 'kg/m²' },
    { key: 'fc', label: 'FC', unit: 'lpm' },
    { key: 'fr', label: 'FR', unit: 'rpm' },
    { key: 'temp', label: 'Temp', unit: '°C' },
    { key: 'sato2', altKey: 'satO2', label: 'SatO₂', unit: '%' },
  ];

  const items: VitalTrendItem[] = [];
  for (const f of fields) {
    const curVal = parseFloat(String(current[f.key] ?? (f.altKey ? current[f.altKey] : '') ?? ''));
    const prevVal = parseFloat(String(previous[f.key] ?? (f.altKey ? previous[f.altKey] : '') ?? ''));
    if (!isNaN(curVal) && curVal > 0 && !isNaN(prevVal) && prevVal > 0) {
      const diff = Math.round((curVal - prevVal) * 10) / 10;
      const direction: 'up' | 'down' | 'same' = diff > 0 ? 'up' : diff < 0 ? 'down' : 'same';
      const symbol = diff > 0 ? '↑' : diff < 0 ? '↓' : '=';
      items.push({
        key: f.key,
        label: f.label,
        current: `${curVal}${f.unit}`,
        previous: `${prevVal}${f.unit}`,
        deltaText: `${symbol} ${diff > 0 ? `+${diff}` : diff === 0 ? '0' : diff}${f.unit} (prev: ${prevVal})`,
        direction,
      });
    }
  }
  return items;
}
