/**
 * Swifts Clinical Core v2 — Motor Clínico Compartido (AcheSwift ↔ MediSwift)
 * Incluye:
 * 1. SmartPhrases (.efnormal, .faringo, .abdomen, .neuro, .cardio, .control, .trauma, .alta)
 * 2. Plantillas de Especialidad en 1 clic (Urgencias, Pediatría, Cirugía, Gineco-Obstetricia, Traumatología, Medicina Interna)
 * 3. Escalas Clínicas Automáticas en Signos Vitales (PAM, Índice de Choque, NEWS2, qSOFA, Categoría IMC)
 * 4. Comparador Histórico de Signos Vitales (Tendencias ↑ / ↓ / = vs. visita previa)
 * 5. Detector en vivo de Alergias Cruzadas e Interacciones Medicamentosas en Plan / Receta
 * 6. Puente v2 (Deduplicación de eco por rev y badge de estado de sincronización)
 */
(function (global) {
  'use strict';

  var SMART_PHRASES = [
    {
      code: '.efnormal',
      title: 'Exploración Física General Normal',
      acheField: 'habitus',
      text: 'Paciente consciente, orientado en sus tres esferas neurológicas, normocéfalo, pupilas isocóricas y normorreflécticas. Cuello cilíndrico sin adenomegalias. Tórax simétrico, ruidos cardiacos rítmicos sin soplos, campos pulmonares bien ventilados sin estertores. Abdomen blando, depresible, no doloroso a la palpación, sin visceromegalias, peristalsis normoactiva. Extremidades íntegras, simétricas, pulsos periféricos presentes y llenado capilar inmediato.'
    },
    {
      code: '.faringo',
      title: 'Exploración Faríngea / Faringoamigdalitis',
      acheField: 'ef_cabeza',
      text: 'Faringe hiperémica con amígdalas eutróficas, presencia de exudado blanquecino no confluente, úvula central y simétrica, sin datos de compromiso de la vía aérea.'
    },
    {
      code: '.abdomen',
      title: 'Exploración Abdominal sin Irritación',
      acheField: 'ef_abd',
      text: 'Abdomen plano, blando, depresible, dolor leve a la palpación media en marco colónico, sin datos de irritación peritoneal, signos de Murphy y McBurney negativos, ruidos peristálticos presentes de buen tono y frecuencia.'
    },
    {
      code: '.neuro',
      title: 'Exploración Neurológica Íntegra (Glasgow 15)',
      acheField: 'ef_neuro',
      text: 'Alerta, orientado en persona, tiempo y espacio (Glasgow 15/15). Pares craneales I-XII íntegros. Fuerza muscular 5/5 y sensibilidad conservada en las 4 extremidades. Reflejos osteotendinosos normoactivos (++), sin signos meníngeos ni focalización neurológica.'
    },
    {
      code: '.cardio',
      title: 'Exploración Cardiopulmonar Normal',
      acheField: 'ef_cv',
      text: 'Ruidos cardiacos rítmicos de buen tono e intensidad, sin soplos, frotes ni galope. Campos pulmonares limpios y bien ventilados sin síndrome pleuropulmonar. Pulsos periféricos sincrónicos y simétricos, sin edema de miembros inferiores.'
    },
    {
      code: '.control',
      title: 'Nota de Control y Evolución Favorable',
      acheField: 'padecimiento',
      text: 'Paciente acude a consulta de control y seguimiento. Refiere evolución clínica favorable con apego terapéutico adecuado. Niega sintomatología agregada, datos de alarma o efectos adversos a medicamentos.'
    },
    {
      code: '.trauma',
      title: 'Valoración de Traumatismo Leve',
      acheField: 'ef_ext',
      text: 'Paciente consciente, alerta, escala de Glasgow 15 puntos. Sin compromiso cardiorrespiratorio evidente. Zona de contusión con dolor a la palpación, arcos de movilidad conservados, sin deformidades óseas evidentes, pulsos distales conservados.'
    },
    {
      code: '.alta',
      title: 'Plan de Egreso y Datos de Alarma',
      acheField: 'plan',
      text: 'Paciente hemodinámicamente estable, afebril, tolerando vía oral y deambulando sin complicaciones. Se explican ampliamente datos de alarma para acudir a urgencias de inmediato y se entrega receta e indicaciones médicas por escrito.'
    }
  ];

  var SPECIALTY_TEMPLATES = [
    {
      id: 'urgencias',
      name: 'Urgencias Adulto (Valoración ABCDE)',
      service: 'Urgencias',
      fields: {
        motivo: 'Valoración médica en el servicio de Urgencias por cuadro agudo.',
        padecimiento: 'Inicia padecimiento actual de forma aguda; acude a valoración a Urgencias para estabilización sintomática y descarte de patología médico-quirúrgica de emergencia.',
        habitus: 'Consciente, orientado en 3 esferas (Glasgow 15/15), vía aérea permeable, hidratado, cooperador.',
        ef_torax: 'Campos pulmonares bien ventilados, murmullo vesicular simétrico, sin sibilancias ni estertores.',
        ef_cv: 'Ruidos cardiacos rítmicos de buen tono e intensidad, sin soplos.',
        ef_abd: 'Blando, depresible, peristalsis normoactiva, signos de rebote (Blumberg) negativos.',
        ef_neuro: 'Glasgow 15/15, pupilas isocóricas normorreflécticas, sin focalización neurológica.',
        plan: '1. Control sintomático y vigilancia clínica.\n2. Hidratación oral / parenteral según tolerancia.\n3. Se explican signos de alarma para revaloración inmediata.'
      }
    },
    {
      id: 'pediatria',
      name: 'Pediatría (Atención Pediátrica / Control)',
      service: 'Pediatría',
      fields: {
        motivo: 'Valoración pediátrica e interrogatorio indirecto a través de madre/padre o tutor.',
        padecimiento: 'Interrogatorio indirecto. Paciente pediátrico traído a valoración; se corrobora esquema de vacunación, hidratación, ingesta oral y patrón de diuresis/evacuaciones.',
        habitus: 'Paciente pediátrico activo, reactivo al estímulo, llanto vigoroso con lágrimas presentes, mucosas bien hidratadas.',
        ef_cabeza: 'Normocéfalo, otoscopia bilateral con membranas timpánicas íntegras, faringe sin compromiso obstructivo.',
        ef_torax: 'Sin datos de dificultad respiratoria (sin tiraje intercostal ni disociación toracoabdominal), campos pulmonares limpios.',
        ef_abd: 'Blando, depresible, no doloroso, peristalsis presente normal.',
        plan: '1. Cálculo ponderal de dosis terapéutica por kg de peso.\n2. Hidratación oral fraccionada (Vida Suero Oral a libre demanda si aplica).\n3. Datos de alarma pediátricos explicados al familiar responsable (fiebre persistente, rechazo a la vía oral, polipnea, letargia).'
      }
    },
    {
      id: 'cirugia',
      name: 'Cirugía General (Abdomen Agudo / Quirúrgico)',
      service: 'Cirugía General',
      fields: {
        motivo: 'Valoración por Cirugía General por dolor abdominal en estudio.',
        padecimiento: 'Cuadro clínico caracterizado por dolor abdominal; se interroga cronología de Murphy, irradiación, relación con ingesta de colecistoquinéticos, náusea, vómito, fiebre y tránsito intestinal.',
        habitus: 'Consciente, orientado, actitud libremente escogida o antiálgica según dolor abdominal.',
        ef_abd: 'Se explora dirigidamente signos de Murphy, McBurney, Rovsing, Psoas, Obturador y Blumberg; anillos inguinales y cicatriz umbilical sin defectos herniarios complicados.',
        plan: '1. Ayuno hasta descartar resolución quirúrgica de urgencia (si aplica).\n2. Laboratorios preoperatorios (BH, QS, Tiempos de coagulación) y estudio de imagen abdominal.\n3. Analgesia controlada sin enmascarar cuadro peritoneal y revaloración quirúrgica con resultados.'
      }
    },
    {
      id: 'gineco',
      name: 'Gineco-Obstetricia (Valoración Obstétrica / Ginecológica)',
      service: 'Ginecología y Obstetricia',
      fields: {
        motivo: 'Valoración gineco-obstétrica.',
        padecimiento: 'Se interroga Fecha de Última Menstruación (FUM), semanas de gestación (SDG), percepción de movimientos fetales, presencia o ausencia de actividad uterina, pérdidas transvaginales y síntomas de vasoespasmo (cefalea, acúfenos, fosfenos, epigastralgia).',
        habitus: 'Paciente consciente, orientada, hemodinámicamente estable, adecuada coloración tegumentaria.',
        ef_abd: 'Valoración uterina / pélvica acorde a motivo de consulta, sin datos de irritación peritoneal.',
        ef_ext: 'Extremidades sin edema patológico ni hiperreflexia.',
        plan: '1. Vigilancia de bienestar materno-fetal y curva tensional.\n2. Suplementación / manejo médico específico.\n3. Datos de alarma obstétricos por escrito (sangrado transvaginal, salida de líquido amniótico, disminución de movimientos fetales, datos de vasoespasmo).'
      }
    },
    {
      id: 'traumatologia',
      name: 'Traumatología y Ortopedia (Lesión Músculo-Esquelética)',
      service: 'Traumatología y Ortopedia',
      fields: {
        motivo: 'Valoración ortopédica / traumatológica posterior a mecanismo de lesión.',
        padecimiento: 'Inicia posterior a mecanismo traumático. Refiere dolor localizado, aumento de volumen y limitación funcional parcial.',
        habitus: 'Consciente, orientado (Glasgow 15/15), marcha o postura antiálgica de extremidad afectada.',
        ef_ext: 'Edema localizado sin deformidad ósea clínica evidente; arcos de movilidad valorados, pulsos distales simétricos, sensibilidad distal íntegra y llenado capilar inmediato (< 2 seg).',
        ef_columna: 'Alineación vertebral conservada, sin dolor a la dígito-presión de apófisis espinosas.',
        plan: '1. Estudio radiográfico en 2 proyecciones (AP y Lateral / Oblicua) de región afectada.\n2. Medidas físicas (reposo relativo, crioterapia local 15 min c/8h, elevación de extremidad).\n3. Inmovilización funcional y analgesia antiinflamatoria.'
      }
    },
    {
      id: 'medicina_interna',
      name: 'Medicina Interna (Control Metabólico / Cardiovascular)',
      service: 'Medicina Interna',
      fields: {
        motivo: 'Valoración integral y control metabólico / cardiovascular por Medicina Interna.',
        padecimiento: 'Paciente que acude a valoración integral para ajuste terapéutico, evaluación de metas de control glucémico/tensional y tamizaje de daño a órgano blanco.',
        habitus: 'Consciente, orientado, hidratado, sin ingurgitación yugular en decúbito a 45°.',
        ef_cv: 'Ruidos cardiacos rítmicos, sin tercer ruido ni soplos; pulsos periféricos simétricos sin edema periférico.',
        ef_torax: 'Campos pulmonares limpios sin estertores crepitantes basales.',
        plan: '1. Ajuste farmacológico basado en metas de guías clínicas vigentes.\n2. Solicitud de perfil metabólico (HbA1c, perfil lipídico, creatinina sérica / TFG, EGO).\n3. Plan nutricional cardioprotector, automonitoreo domiciliario y cita de control.'
      }
    }
  ];

  var DRUG_FAMILIES = [
    {
      family: 'Penicilinas / Betalactámicos',
      allergyKeywords: ['penicilina', 'penicilinas', 'betalactamico', 'betalactamicos', 'amoxicilina', 'ampicilina', 'cefalosporina', 'ceftriaxona', 'cefalexina'],
      drugKeywords: ['penicilina', 'amoxicilina', 'ampicilina', 'dicloxacilina', 'piperacilina', 'ceftriaxona', 'cefalexina', 'cefuroxima', 'cefixima', 'cefotaxima', 'augmentin']
    },
    {
      family: 'AINEs / Salicilatos',
      allergyKeywords: ['aine', 'aines', 'aspirina', 'acido acetilsalicilico', 'ketorolaco', 'ibuprofeno', 'naproxeno', 'diclofenaco', 'metamizol', 'dipirona', 'celecoxib', 'meloxicam'],
      drugKeywords: ['ketorolaco', 'ibuprofeno', 'naproxeno', 'diclofenaco', 'meloxicam', 'celecoxib', 'indometacina', 'aspirina', 'acido acetilsalicilico', 'metamizol', 'clonixinato', 'dexketoprofeno', 'etoricoxib']
    },
    {
      family: 'Sulfas / Sulfonamidas',
      allergyKeywords: ['sulfa', 'sulfas', 'sulfonamida', 'sulfametoxazol', 'trimetoprima', 'bactrim'],
      drugKeywords: ['sulfametoxazol', 'trimetoprima', 'bactrim', 'sulfadiazina', 'sulfasalazina', 'celecoxib']
    },
    {
      family: 'Quinolonas / Fluoroquinolonas',
      allergyKeywords: ['quinolona', 'quinolonas', 'ciprofloxacino', 'levofloxacino', 'moxifloxacino'],
      drugKeywords: ['ciprofloxacino', 'levofloxacino', 'moxifloxacino', 'norfloxacino', 'ofloxacino']
    },
    {
      family: 'Macrólidos',
      allergyKeywords: ['macrolido', 'macrolidos', 'azitromicina', 'claritromicina', 'eritromicina'],
      drugKeywords: ['azitromicina', 'claritromicina', 'eritromicina']
    }
  ];

  // Pre-compilar expresiones regulares una sola vez al cargar el módulo
  var DRUG_FAMILIES_COMPILED = DRUG_FAMILIES.map(function (group) {
    return {
      family: group.family,
      allergyKeywords: group.allergyKeywords,
      drugMatchers: group.drugKeywords.map(function (drug) {
        return { drug: drug, rx: new RegExp('\\b' + drug, 'i') };
      })
    };
  });
  var NSAID_MATCHERS = [
    'ketorolaco', 'ibuprofeno', 'naproxeno', 'diclofenaco', 'meloxicam',
    'celecoxib', 'indometacina', 'dexketoprofeno', 'etoricoxib'
  ].map(function (d) {
    return { drug: d, rx: new RegExp('\\b' + d, 'i') };
  });
  var NEGATED_ALLERGY_RX = /^(negad[oa]s?|ningun[oa]|sin alergias|no refiere|n\/a|-)$/i;
  var CUSTOM_ALLERGY_PREFIX_RX = /alergi[ca]o?\s+a\s+/g;
  var CUSTOM_ALLERGY_SKIP = { negado: 1, negados: 1, ninguna: 1, ninguno: 1, polvo: 1, polen: 1, alimentos: 1, humo: 1, mariscos: 1 };
  var _customTokenRxCache = Object.create(null);

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function evaluateVitalsScores(input) {
    input = input || {};
    var peso = parseFloat(String(input.peso || '').replace(',', '.'));
    var tallaClean = String(input.talla || '').replace(',', '.');
    var tallaRaw = parseFloat(tallaClean);
    var imc = null;
    var imcCategory = null;
    if (peso > 0 && tallaRaw > 0) {
      var tallaM = tallaRaw > 3 ? tallaRaw / 100 : tallaRaw;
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

    var rawPa = String(input.pa || input.ta || '').trim();
    var paMatch = rawPa.match(/(\d{2,3})\s*[/\-]\s*(\d{2,3})/);
    var pas = paMatch ? parseFloat(paMatch[1]) : NaN;
    var pad = paMatch ? parseFloat(paMatch[2]) : NaN;

    var pam = null;
    var pamStatus = null;
    if (!isNaN(pas) && !isNaN(pad) && pas > 0 && pad > 0) {
      pam = Math.round((pas + 2 * pad) / 3);
      if (pam < 65) pamStatus = 'low';
      else if (pam > 105) pamStatus = 'high';
      else pamStatus = 'normal';
    }

    var fc = parseFloat(String(input.fc || ''));
    var fr = parseFloat(String(input.fr || ''));
    var temp = parseFloat(String(input.temp || ''));
    var sato2 = parseFloat(String(input.sato2 || input.satO2 || ''));

    var shockIndex = null;
    var shockRisk = false;
    if (fc > 0 && !isNaN(pas) && pas > 0) {
      shockIndex = Math.round((fc / pas) * 100) / 100;
      shockRisk = shockIndex > 0.9;
    }

    var news2Score = 0;
    var news2Triggers = [];
    if (!isNaN(fr) && fr > 0) {
      if (fr <= 8) { news2Score += 3; news2Triggers.push('FR ' + fr + ' (3p)'); }
      else if (fr <= 11) { news2Score += 1; news2Triggers.push('FR ' + fr + ' (1p)'); }
      else if (fr <= 20) {}
      else if (fr <= 24) { news2Score += 2; news2Triggers.push('FR ' + fr + ' (2p)'); }
      else { news2Score += 3; news2Triggers.push('FR ' + fr + ' (3p)'); }
    }
    if (!isNaN(sato2) && sato2 > 0) {
      if (sato2 <= 91) { news2Score += 3; news2Triggers.push('SatO2 ' + sato2 + '% (3p)'); }
      else if (sato2 <= 93) { news2Score += 2; news2Triggers.push('SatO2 ' + sato2 + '% (2p)'); }
      else if (sato2 <= 95) { news2Score += 1; news2Triggers.push('SatO2 ' + sato2 + '% (1p)'); }
    }
    if (!isNaN(pas) && pas > 0) {
      if (pas <= 90) { news2Score += 3; news2Triggers.push('PAS ' + pas + ' (3p)'); }
      else if (pas <= 100) { news2Score += 2; news2Triggers.push('PAS ' + pas + ' (2p)'); }
      else if (pas <= 110) { news2Score += 1; news2Triggers.push('PAS ' + pas + ' (1p)'); }
      else if (pas >= 220) { news2Score += 3; news2Triggers.push('PAS ' + pas + ' (3p)'); }
    }
    if (!isNaN(fc) && fc > 0) {
      if (fc <= 40) { news2Score += 3; news2Triggers.push('FC ' + fc + ' (3p)'); }
      else if (fc <= 50) { news2Score += 1; news2Triggers.push('FC ' + fc + ' (1p)'); }
      else if (fc <= 90) {}
      else if (fc <= 110) { news2Score += 1; news2Triggers.push('FC ' + fc + ' (1p)'); }
      else if (fc <= 130) { news2Score += 2; news2Triggers.push('FC ' + fc + ' (2p)'); }
      else { news2Score += 3; news2Triggers.push('FC ' + fc + ' (3p)'); }
    }
    if (!isNaN(temp) && temp > 0) {
      if (temp <= 35.0) { news2Score += 3; news2Triggers.push('Temp ' + temp + ' (3p)'); }
      else if (temp <= 36.0) { news2Score += 1; news2Triggers.push('Temp ' + temp + ' (1p)'); }
      else if (temp <= 38.0) {}
      else if (temp <= 39.0) { news2Score += 1; news2Triggers.push('Temp ' + temp + ' (1p)'); }
      else { news2Score += 2; news2Triggers.push('Temp ' + temp + ' (2p)'); }
    }

    var news2Level = 'Bajo';
    if (news2Score >= 7) news2Level = 'Alto / Crítico';
    else if (news2Score >= 5) news2Level = 'Medio';

    var qsofaScore = 0;
    if (!isNaN(fr) && fr >= 22) qsofaScore += 1;
    if (!isNaN(pas) && pas > 0 && pas <= 100) qsofaScore += 1;
    var gcs = parseFloat(String(input.gcs || input.glasgow || input.glasgowScore || ''));
    if (!isNaN(gcs) && gcs > 0 && gcs < 15) {
      qsofaScore += 1;
    } else if (input.alteracionMental === true || input.estadoMentalAlterado === true || input.mentalAltered === true) {
      qsofaScore += 1;
    }

    return {
      imc: imc,
      imcCategory: imcCategory,
      pam: pam,
      pamStatus: pamStatus,
      shockIndex: shockIndex,
      shockRisk: shockRisk,
      news2Score: news2Score,
      news2Level: news2Level,
      news2Triggers: news2Triggers,
      qsofaScore: qsofaScore,
      qsofaAlert: qsofaScore >= 2
    };
  }

  function checkMedicationSafety(alergiasRaw, planRaw) {
    var alerts = [];
    var alergias = normalizeText(alergiasRaw);
    var plan = normalizeText(planRaw);
    if (!plan || plan.length < 3) return alerts;

    var isNegated = !alergias || NEGATED_ALLERGY_RX.test(alergias.trim());

    if (!isNegated) {
      for (var i = 0; i < DRUG_FAMILIES_COMPILED.length; i++) {
        var group = DRUG_FAMILIES_COMPILED[i];
        var hasAllergy = false;
        for (var ak = 0; ak < group.allergyKeywords.length; ak++) {
          if (alergias.indexOf(group.allergyKeywords[ak]) !== -1) {
            hasAllergy = true;
            break;
          }
        }
        if (hasAllergy) {
          var matched = [];
          for (var dm = 0; dm < group.drugMatchers.length; dm++) {
            if (group.drugMatchers[dm].rx.test(plan)) {
              matched.push(group.drugMatchers[dm].drug);
            }
          }
          if (matched.length > 0) {
            alerts.push({
              level: 'critical',
              title: 'Alerta de Alergia Cruzada (' + group.family + ')',
              detail: 'Alergia registrada (' + String(alergiasRaw).trim() + ') — fármaco detectado en el plan: ' + matched.join(', ').toUpperCase()
            });
          }
        }
      }

      // Cruce directo por token de alergia personalizada (ej. "Tramadol", "Metronidazol", "Vancomicina", "Clindamicina", "Paracetamol")
      var customTokens = alergias
        .split(/[,;./\n]+/)
        .map(function (s) { return s.replace(CUSTOM_ALLERGY_PREFIX_RX, '').trim(); })
        .filter(function (s) {
          return s.length >= 4 && !CUSTOM_ALLERGY_SKIP[s];
        });

      for (var k = 0; k < customTokens.length; k++) {
        var token = customTokens[k];
        var tokenRx = _customTokenRxCache[token];
        if (!tokenRx) {
          var safeToken = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          tokenRx = new RegExp('\\b' + safeToken, 'i');
          _customTokenRxCache[token] = tokenRx;
        }
        var alreadyReported = alerts.some(function (a) {
          return normalizeText(a.detail).indexOf(token) !== -1;
        });
        if (tokenRx.test(plan) && !alreadyReported) {
          alerts.push({
            level: 'critical',
            title: 'Medicamento Contraindicado por Alergia',
            detail: 'El paciente reporta alergia a «' + token.toUpperCase() + '» y aparece indicado en el plan de manejo.'
          });
        }
      }
    }

    var foundNsaids = [];
    for (var ni = 0; ni < NSAID_MATCHERS.length; ni++) {
      if (NSAID_MATCHERS[ni].rx.test(plan)) {
        foundNsaids.push(NSAID_MATCHERS[ni].drug);
      }
    }
    if (foundNsaids.length >= 2) {
      alerts.push({
        level: 'warning',
        title: 'Duplicidad Terapéutica de AINEs',
        detail: 'Se detectaron ' + foundNsaids.length + ' AINEs simultáneos (' + foundNsaids.join(' + ').toUpperCase() + '). Mayor riesgo nefrotóxico y gastrointestinal.'
      });
    }

    return alerts;
  }

  function getActiveClinicalPanel() {
    var candidates = ['doc_hc_ped', 'doc_hc_rn', 'doc_hc'];
    for (var i = 0; i < candidates.length; i++) {
      var el = document.getElementById(candidates[i]);
      if (el && !el.hidden && !el.hasAttribute('hidden')) return el;
    }
    return document.getElementById('doc_hc') || document;
  }

  var _prevVitalsCache = {
    fullName: '',
    curId: '',
    histLen: -1,
    firstId: '',
    data: null
  };

  function invalidatePrevVitalsCache() {
    _prevVitalsCache.histLen = -1;
    _prevVitalsCache.fullName = '';
    _prevVitalsCache.curId = '';
    _prevVitalsCache.firstId = '';
    _prevVitalsCache.data = null;
  }

  function getPreviousVisitVitalsForActivePatient() {
    try {
      var panel = getActiveClinicalPanel();
      var nombreInput = panel.querySelector('[name="nombres"]') || document.querySelector('#doc_hc [name="nombres"]');
      var apPatInput = panel.querySelector('[name="apellido_paterno"]') || document.querySelector('#doc_hc [name="apellido_paterno"]');
      var apMatInput = panel.querySelector('[name="apellido_materno"]') || document.querySelector('#doc_hc [name="apellido_materno"]');
      var fullName = [apPatInput && apPatInput.value, apMatInput && apMatInput.value, nombreInput && nombreInput.value]
        .filter(Boolean)
        .join(' ')
        .trim()
        .toLowerCase();
      if (!fullName || typeof global.getHistorial !== 'function') return null;
      var hist = global.getHistorial() || [];
      var curId = global.currentDocHistorialId != null
        ? String(global.currentDocHistorialId)
        : (global.currentEditingId != null ? String(global.currentEditingId) : '');
      var firstId = hist.length && hist[0] ? String(hist[0].id || '') : '';
      if (
        _prevVitalsCache.histLen === hist.length &&
        _prevVitalsCache.fullName === fullName &&
        _prevVitalsCache.curId === curId &&
        _prevVitalsCache.firstId === firstId
      ) {
        return _prevVitalsCache.data;
      }
      var foundData = null;
      for (var i = 0; i < hist.length; i++) {
        var h = hist[i];
        if (!h || h.papelera) continue;
        if (curId && String(h.id) === curId) continue;
        var hd = h.data || {};
        var hName = [hd.apellido_paterno, hd.apellido_materno, hd.nombres].filter(Boolean).join(' ').trim().toLowerCase()
          || String(h.nombre || '').trim().toLowerCase();
        // NOM-024: Coincidencia exacta obligatoria. Prohibido préstamo de datos por substring entre homónimos o pacientes con 1 apellido.
        if (hName && hName === fullName) {
          foundData = h.data || null;
          break;
        }
      }
      _prevVitalsCache.fullName = fullName;
      _prevVitalsCache.curId = curId;
      _prevVitalsCache.histLen = hist.length;
      _prevVitalsCache.firstId = firstId;
      _prevVitalsCache.data = foundData;
      return foundData;
    } catch (e) {}
    return null;
  }

  function renderAcheSwiftVitalsBar() {
    var panel = getActiveClinicalPanel();
    var panelId = (panel && panel.id) || 'doc_hc';
    var secSignosId = panelId === 'doc_hc_ped'
      ? 'as_ped_sec_signos'
      : (panelId === 'doc_hc_rn' ? 'as_rn_sec_signos' : 'as_sec_signos');
    var secSignos = document.getElementById(secSignosId);
    if (!secSignos) return;
    var grid = secSignos.nextElementSibling;
    if (!grid) return;

    var barId = panelId === 'doc_hc' ? 'as_vitals_clinical_scores_bar' : ('as_vitals_clinical_scores_bar_' + panelId);
    var bar = document.getElementById(barId);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = barId;
      bar.className = 'no-print';
      bar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:7px 10px;margin:4px 0 8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;color:#1e293b;';
      grid.parentNode.insertBefore(bar, grid.nextSibling);
    }

    var getVal = function (name) {
      var el = panel.querySelector('[name="' + name + '"]');
      return el ? el.value : '';
    };

    var currentVitals = {
      peso: getVal('peso'),
      talla: getVal('talla'),
      imc: getVal('imc'),
      pa: getVal('pa'),
      fc: getVal('fc'),
      fr: getVal('fr'),
      temp: getVal('temp'),
      sato2: getVal('sato2')
    };

    var res = evaluateVitalsScores(currentVitals);
    var badges = [];

    if (res.pam !== null) {
      var pamColor = res.pamStatus === 'normal' ? '#047857' : '#b91c1c';
      var pamBg = res.pamStatus === 'normal' ? '#ecfdf5' : '#fef2f2';
      badges.push('<span style="padding:2px 8px;border-radius:99px;font-weight:700;background:' + pamBg + ';color:' + pamColor + ';border:1px solid currentColor;">PAM: ' + res.pam + ' mmHg</span>');
    }

    if (res.imc !== null && res.imcCategory) {
      badges.push('<span style="padding:2px 8px;border-radius:99px;font-weight:700;background:#eff6ff;color:#1d4ed8;border:1px solid #93c5fd;">IMC: ' + res.imc + ' (' + res.imcCategory + ')</span>');
    }

    if (res.shockIndex !== null) {
      var siBg = res.shockRisk ? '#fef2f2' : '#f1f5f9';
      var siCol = res.shockRisk ? '#dc2626' : '#334155';
      badges.push('<span style="padding:2px 8px;border-radius:99px;font-weight:700;background:' + siBg + ';color:' + siCol + ';border:1px solid #cbd5e1;" title="Índice de Choque = FC / PAS (Normal < 0.9)">Índ. Choque: ' + res.shockIndex + (res.shockRisk ? ' (ALERTA)' : '') + '</span>');
    }

    var hasAnyVital = Boolean(currentVitals.pa || currentVitals.fc || currentVitals.fr || currentVitals.temp || currentVitals.sato2);
    if (hasAnyVital) {
      var nBg = res.news2Score >= 7 ? '#fef2f2' : res.news2Score >= 5 ? '#fffbeb' : '#f0fdf4';
      var nCol = res.news2Score >= 7 ? '#b91c1c' : res.news2Score >= 5 ? '#b45309' : '#15803d';
      badges.push('<span style="padding:2px 8px;border-radius:99px;font-weight:800;background:' + nBg + ';color:' + nCol + ';border:1px solid currentColor;" title="' + (res.news2Triggers.join(', ') || 'Parámetros fisiológicos estables') + '">NEWS2: ' + res.news2Score + ' pts (' + res.news2Level + ')</span>');

      if (res.qsofaScore > 0) {
        var qBg = res.qsofaAlert ? '#fef2f2' : '#fffbeb';
        var qCol = res.qsofaAlert ? '#b91c1c' : '#b45309';
        badges.push('<span style="padding:2px 8px;border-radius:99px;font-weight:800;background:' + qBg + ';color:' + qCol + ';border:1px solid currentColor;">qSOFA: ' + res.qsofaScore + '/3</span>');
      }
    }

    // Comparador de tendencias con visita previa
    var prevData = getPreviousVisitVitalsForActivePatient();
    if (prevData) {
      var trendKeys = [
        { k: 'peso', label: 'Peso', unit: 'kg' },
        { k: 'fc', label: 'FC', unit: '' },
        { k: 'temp', label: 'Temp', unit: '°' }
      ];
      var trendParts = [];
      for (var t = 0; t < trendKeys.length; t++) {
        var tk = trendKeys[t];
        var cV = parseFloat(String(currentVitals[tk.k] || ''));
        var pV = parseFloat(String(prevData[tk.k] || ''));
        if (!isNaN(cV) && cV > 0 && !isNaN(pV) && pV > 0) {
          var d = Math.round((cV - pV) * 10) / 10;
          var sym = d > 0 ? '↑' : d < 0 ? '↓' : '=';
          trendParts.push(tk.label + ' ' + sym + (d > 0 ? '+' + d : d) + tk.unit);
        }
      }
      if (trendParts.length > 0) {
        badges.push('<span style="padding:2px 8px;border-radius:99px;font-weight:700;background:#f5f3ff;color:#6d28d9;border:1px solid #c4b5fd;">Tendencia vs previa: ' + trendParts.join(' · ') + '</span>');
      }
    }

    var nextHtml = badges.length === 0
      ? '<span style="font-weight:700;color:#475569;">Escalas Clínicas en Vivo (PAM · NEWS2 · qSOFA · IMC):</span> <span style="color:#64748b;">Capture signos vitales para calcular escalas de alerta temprana automáticamente.</span>'
      : '<strong style="color:#0B2F64;margin-right:4px;">Escalas en Vivo:</strong>' + badges.join('');
    if (bar._lastHtml !== nextHtml) {
      bar._lastHtml = nextHtml;
      bar.innerHTML = nextHtml;
    }
  }

  function renderAcheSwiftMedicationSafety() {
    var panel = getActiveClinicalPanel();
    var panelId = (panel && panel.id) || 'doc_hc';
    var secPlanId = panelId === 'doc_hc_ped'
      ? 'as_ped_sec_plan'
      : (panelId === 'doc_hc_rn' ? 'as_rn_sec_plan' : 'as_sec_plan');
    var secPlan = document.getElementById(secPlanId);
    if (!secPlan) return;
    var boxId = panelId === 'doc_hc' ? 'as_plan_safety_alerts' : ('as_plan_safety_alerts_' + panelId);
    var box = document.getElementById(boxId);
    if (!box) {
      box = document.createElement('div');
      box.id = boxId;
      box.className = 'no-print';
      secPlan.parentNode.insertBefore(box, secPlan.nextSibling);
    }

    var alergiasInput = panel.querySelector('[name="alergias_lista"]');
    var appAlergiasInput = panel.querySelector('[name="app_alergias_det"]');
    var planInput = panel.querySelector('[name="plan"]');

    var alergiasRaw = [alergiasInput && alergiasInput.value, appAlergiasInput && appAlergiasInput.value].filter(Boolean).join('; ');
    var planRaw = planInput ? planInput.value : '';

    var alerts = checkMedicationSafety(alergiasRaw, planRaw);
    if (alerts.length === 0) {
      if (box._lastHtml !== '') {
        box._lastHtml = '';
        box.innerHTML = '';
        box.style.display = 'none';
      }
      return;
    }

    var nextBoxHtml = alerts.map(function (a) {
      var isCrit = a.level === 'critical';
      var bg = isCrit ? '#fef2f2' : '#fffbeb';
      var border = isCrit ? '#ef4444' : '#f59e0b';
      var col = isCrit ? '#991b1b' : '#92400e';
      return '<div style="margin:6px 0;padding:8px 12px;border-radius:6px;background:' + bg + ';border:1.5px solid ' + border + ';color:' + col + ';font-size:12px;line-height:1.4;">' +
        '<div style="font-weight:800;text-transform:uppercase;letter-spacing:0.2px;">' + a.title + '</div>' +
        '<div style="margin-top:2px;">' + a.detail + '</div>' +
        '</div>';
    }).join('');
    if (box._lastHtml !== nextBoxHtml) {
      box._lastHtml = nextBoxHtml;
      box.style.display = 'block';
      box.innerHTML = nextBoxHtml;
    }
  }

  function applySpecialtyTemplateInAcheSwift(templateId) {
    var tpl = null;
    for (var i = 0; i < SPECIALTY_TEMPLATES.length; i++) {
      if (SPECIALTY_TEMPLATES[i].id === templateId) {
        tpl = SPECIALTY_TEMPLATES[i];
        break;
      }
    }
    if (!tpl) return;
    var panel = getActiveClinicalPanel();
    var fields = tpl.fields || {};
    Object.keys(fields).forEach(function (fieldName) {
      var el = panel.querySelector('[name="' + fieldName + '"]') || document.querySelector('#doc_hc [name="' + fieldName + '"]');
      if (el) {
        var cur = (el.value || '').trim();
        el.value = cur ? cur + '\n' + fields[fieldName] : fields[fieldName];
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    if (typeof global.toast === 'function') {
      global.toast('Plantilla aplicada: ' + tpl.name);
    }
  }

  var _activeMacrosEscHandler = null;
  function openUnifiedMacrosModal() {
    var existing = document.getElementById('ache_snippets_modal_backdrop');
    if (existing) {
      if (_activeMacrosEscHandler) {
        document.removeEventListener('keydown', _activeMacrosEscHandler);
        _activeMacrosEscHandler = null;
      }
      existing.remove();
    }

    var backdrop = document.createElement('div');
    backdrop.id = 'ache_snippets_modal_backdrop';
    backdrop.className = 'publish-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Centro de Plantillas por Especialidad y Macros Clínicas');
    backdrop.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:1480;display:flex;align-items:center;justify-content:center;padding:16px;';

    var specHtml = SPECIALTY_TEMPLATES.map(function (s) {
      return '<div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;background:#f0f9ff;display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
        '<div>' +
          '<div style="font-weight:800;color:#0B2F64;font-size:12.5px;">' + s.name + '</div>' +
          '<div style="font-size:11px;color:#475569;">Pre-llena interrogatorio, exploración dirigida y plan de ' + s.service + '</div>' +
        '</div>' +
        '<button type="button" data-specialty-id="' + s.id + '" style="background:#0284c7;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">Aplicar Especialidad</button>' +
      '</div>';
    }).join('');

    var rowsHtml = SMART_PHRASES.map(function (it) {
      return '<div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;margin-bottom:8px;background:#f8fafc;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">' +
        '<div style="flex:1;">' +
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">' +
            '<code style="background:#0B2F64;color:#fff;padding:2px 7px;border-radius:4px;font-weight:800;font-size:12px;">' + it.code + '</code>' +
            '<strong style="font-size:12.5px;color:#0f172a;">' + it.title + '</strong>' +
          '</div>' +
          '<div style="font-size:11.5px;color:#475569;line-height:1.4;">' + it.text + '</div>' +
        '</div>' +
        '<button type="button" data-macro-code="' + it.code + '" style="background:#1F4E79;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">Insertar</button>' +
      '</div>';
    }).join('');

    backdrop.innerHTML =
      '<div style="background:#fff;border-radius:12px;max-width:740px;width:100%;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 20px 45px rgba(0,0,0,0.28);overflow:hidden;">' +
        '<div style="background:linear-gradient(135deg,#0B2F64,#1F4E79);color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;">' +
          '<div>' +
            '<h3 style="margin:0;font-size:15px;font-weight:800;">Centro de Plantillas por Especialidad y Macros Clínicas</h3>' +
            '<div style="font-size:11px;opacity:0.88;margin-top:2px;">Escriba el código + Espacio en cualquier campo o aplique paquetes completos por especialidad</div>' +
          '</div>' +
          '<button type="button" id="ache_snippets_close_btn" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:6px;padding:5px 10px;cursor:pointer;font-weight:700;">Cerrar</button>' +
        '</div>' +
        '<div style="padding:14px 18px;overflow-y:auto;flex:1;">' +
          '<div style="font-size:11px;font-weight:800;color:#0369a1;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:8px;">1. Paquetes Clínicos por Especialidad</div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:8px;margin-bottom:16px;">' + specHtml + '</div>' +
          '<div style="font-size:11px;font-weight:800;color:#0B2F64;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:8px;">2. Macros Rápidas / SmartPhrases (.código + Espacio)</div>' +
          rowsHtml +
        '</div>' +
      '</div>';

    document.body.appendChild(backdrop);

    function closeMacrosModal() {
      if (_activeMacrosEscHandler) {
        document.removeEventListener('keydown', _activeMacrosEscHandler);
        _activeMacrosEscHandler = null;
      }
      if (backdrop.parentNode) backdrop.remove();
    }
    function onEscMacros(ev) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeMacrosModal();
      }
    }
    _activeMacrosEscHandler = onEscMacros;
    document.addEventListener('keydown', onEscMacros);

    backdrop.addEventListener('click', function (ev) {
      if (ev.target === backdrop || ev.target.id === 'ache_snippets_close_btn') {
        closeMacrosModal();
        return;
      }
      var specBtn = ev.target.closest('[data-specialty-id]');
      if (specBtn) {
        applySpecialtyTemplateInAcheSwift(specBtn.getAttribute('data-specialty-id'));
        closeMacrosModal();
        return;
      }
      var btn = ev.target.closest('[data-macro-code]');
      if (btn) {
        var code = btn.getAttribute('data-macro-code');
        var found = SMART_PHRASES.find(function (x) { return x.code === code; });
        if (found) {
          var panel = getActiveClinicalPanel();
          var lastEl = global._lastFocusedClinicalInput;
          var validLast = lastEl && document.contains(lastEl) && !lastEl.disabled && !lastEl.readOnly && (!lastEl.closest('.doc-panel') || !lastEl.closest('.doc-panel').hasAttribute('hidden'));
          var targetEl = (validLast ? lastEl : null) || panel.querySelector('[name="' + found.acheField + '"]') || document.querySelector('#doc_hc [name="' + found.acheField + '"]');
          if (targetEl) {
            var cur = targetEl.value ? targetEl.value.trim() + '\n' : '';
            targetEl.value = cur + found.text;
            targetEl.dispatchEvent(new Event('input', { bubbles: true }));
            targetEl.dispatchEvent(new Event('change', { bubbles: true }));
            if (typeof global.toast === 'function') global.toast('Macro ' + found.code + ' insertada');
          }
        }
        closeMacrosModal();
      }
    });
  }

  var VITALS_FIELD_SET = { peso: 1, talla: 1, imc: 1, pa: 1, fc: 1, fr: 1, temp: 1, sato2: 1 };
  var SAFETY_FIELD_SET = { plan: 1, alergias_lista: 1, app_alergias_det: 1 };
  var _vitalsDebounceT = null;
  var _safetyDebounceT = null;

  function scheduleVitalsBarRender() {
    clearTimeout(_vitalsDebounceT);
    _vitalsDebounceT = setTimeout(function () {
      _vitalsDebounceT = null;
      renderAcheSwiftVitalsBar();
    }, 180);
  }

  function scheduleMedicationSafetyRender() {
    clearTimeout(_safetyDebounceT);
    _safetyDebounceT = setTimeout(function () {
      _safetyDebounceT = null;
      renderAcheSwiftMedicationSafety();
    }, 220);
  }

  function initAcheSwiftEnhancements() {
    if (typeof document === 'undefined') return;
    global.mostrarModalSnippets = openUnifiedMacrosModal;

    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t || !t.name) return;
      if (VITALS_FIELD_SET[t.name]) {
        scheduleVitalsBarRender();
      } else if (SAFETY_FIELD_SET[t.name]) {
        scheduleMedicationSafetyRender();
      }
    });

    document.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.name) return;
      if (VITALS_FIELD_SET[t.name]) {
        clearTimeout(_vitalsDebounceT);
        _vitalsDebounceT = null;
        renderAcheSwiftVitalsBar();
      } else if (SAFETY_FIELD_SET[t.name]) {
        clearTimeout(_safetyDebounceT);
        _safetyDebounceT = null;
        renderAcheSwiftMedicationSafety();
      }
    });

    setTimeout(function () {
      renderAcheSwiftVitalsBar();
      renderAcheSwiftMedicationSafety();
    }, 500);
  }

  global.SwiftsClinicalCore = {
    version: '2.0.0',
    SMART_PHRASES: SMART_PHRASES,
    SPECIALTY_TEMPLATES: SPECIALTY_TEMPLATES,
    evaluateVitalsScores: evaluateVitalsScores,
    checkMedicationSafety: checkMedicationSafety,
    applySpecialtyTemplateInAcheSwift: applySpecialtyTemplateInAcheSwift,
    invalidateVitalsCache: invalidatePrevVitalsCache,
    refreshClinicalPanels: function () {
      invalidatePrevVitalsCache();
      clearTimeout(_vitalsDebounceT);
      clearTimeout(_safetyDebounceT);
      renderAcheSwiftVitalsBar();
      renderAcheSwiftMedicationSafety();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAcheSwiftEnhancements);
  } else {
    initAcheSwiftEnhancements();
  }
})(typeof window !== 'undefined' ? window : this);
